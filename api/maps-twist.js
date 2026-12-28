// /api/maps-twist · three small map answers for the Ask boxes on aivoiceagency.ai, ai100x.ai and
// aichauffeur.ai. Plain Node, no packages. It only looks things up: it never sends, calls or books.
//
//   POST { action: 'places', input: 'Northside Heating Milwaukee' }
//        -> the shop's name, address and kind, so the box can answer "as your shop"
//   POST { action: 'matrix', preset: 'milwaukee' | 'madison' | 'green-bay' | 'phoenix' }  or  { address }
//        -> nearest demo hub, backup hub, drive miles and minutes, and the caller's time zone
//   POST { action: 'solar', preset: 'wi-ranch' | ... }  or  { address }
//        -> roof area, roofing squares, main pitch, sunshine hours and panel fit for one building
//        Every roof answer carries a state (Dec 27 2026), so a page never credits Google for numbers Google did not give:
//          example            a preset, or a typed lookup that could not run (then fallback: true). live: false. No credit.
//          matched            live, the building is the one asked for, with a panel layout. source is set.
//          matched_no_panels  live, the building is the one asked for, Google placed no panels. No maxPanels. source is set.
//          check_building     live, but the closest building may be a neighbor. NO roof numbers are sent.
//
// $0 by default. With no GOOGLE_MAPS_SERVER_KEY in the project it never calls Google and answers at once
// from a preset, marked example: true. A preset is a typical example, never a claim about the visitor's
// real business or roof. With a key, it calls only:
//   places  Places API autocomplete + Place Details (Essentials field mask)        cap 250 a day
//   matrix  Geocoding (typed address only) + Routes computeRouteMatrix + Time Zone  cap 45 matrix ELEMENTS a day
//           (a hub check asks 7 elements, a four-shop group check asks 4), and 21 elements a visitor a day
//   solar   Geocoding (typed address only) + Solar buildingInsights:findClosest     cap 150 a day
// Geocoding (cap 160 a day) and Time Zone (cap 45 a day) are set aside in the same step as the check that needs them.
// Plus 20 live lookups per IP per 10 minutes. The daily quotas set in Google Cloud Console stay the hard stop.
//
// BOX-001 (Dec 21 2026):
//   POST { action: 'places', mode: 'suggest', input: 'no', session: '<16 to 36 letters, numbers, - or _>' }
//        -> up to 5 suggestions { placeId, text, secondary, category, roofCheck }. Spends 0 of the places cap.
//   POST { action: 'places', mode: 'pick', placeId, session }   (the same session the typing used)
//        -> ONE Place Details call: address, city, state, lat, lng. Spends 1 of the places cap.
//   POST { action: 'solar', lat, lng }  -> the roof at that map point, with no geocode call first.
// SHARED COUNT (Dec 22 2026). Every unit is set aside in ONE shared count before Google is called: api/_maps/counter.js,
// the same count api/maps-quote.js and api/google-pro-suite.js use. The room for a Pacific day is the stricter of the
// daily cap here and floor(max(0, 5,000 a month - used this month - reserve) / days left in the month). No shared store,
// a store that does not answer, or no room left all mean the same thing: the example shows and Google is not called.
// Every Places Autocomplete request (typing, and the one inside the older typed-name lookup) also counts against a
// separate safety breaker of 300 a day, plus 6 requests a visit and 24 per IP per 10 minutes.
// Place Details asks only id, formattedAddress and location. Those are Essentials fields.
// The business name and kind come from the autocomplete answer itself. displayName and primaryTypeDisplayName are Pro
// fields, so they are not asked.
// Every input is checked before anything is counted: a bad one answers 400 and spends 0 units.
// Nothing a visitor types or picks is written to a log or to the store. The store holds daily counts only.
'use strict';

const ALLOW = ['aivoiceagency.ai', 'www.aivoiceagency.ai', 'ai100x.ai', 'www.ai100x.ai', 'aichauffeur.ai', 'www.aichauffeur.ai'];
const CAPS = { places: 250, matrix: 45, solar: 150 };  // matrix = 45 ELEMENTS a day (7 a hub check, 4 a four-shop group check)
const HELPERS = { geocode: 160, timezone: 45 };         // the small lookups that go with a typed address and a hub check
const MATRIX_IP_DAY = 21;                               // elements one visitor may use a day: 3 hub checks or 5 four-shop checks
const SUGGEST_CAP = 300;                                // safety breaker for Places Autocomplete requests, not a places cap unit
const IP_MAX = 20, IP_WINDOW = 600000;
const SUG_IP_MAX = 24, SUG_VISIT_MAX = 6;
const ZONE_MILES = 25;
const hits = new Map(), sugHits = new Map(), visits = new Map(), mxHits = new Map();
const LABEL = 'Typical example';
const DETAILS_MASK = 'id,formattedAddress,location';

// Demo company hubs (a typical multi-location setup, used for every matrix answer).
const HUBS = [
  { name: 'Milwaukee Hub', lat: 43.0389, lng: -87.9065 },
  { name: 'West Bend Hub', lat: 43.4253, lng: -88.1834 },
  { name: 'Waukesha Hub', lat: 43.0117, lng: -88.2315 },
  { name: 'Madison Hub', lat: 43.0731, lng: -89.4012 },
  { name: 'Green Bay Hub', lat: 44.5133, lng: -88.0133 },
  { name: 'Phoenix Hub', lat: 33.4484, lng: -112.074 },
  { name: 'Scottsdale Hub', lat: 33.4942, lng: -111.9261 }
];
// Quick-Trips dock (Dec 20 2026): one demo company with four shops. Four elements a lookup, inside the same 45-a-day matrix cap.
const GROUPS = {
  sewi: [
    { name: 'West Bend', lat: 43.4253, lng: -88.1834 },
    { name: 'Waukesha', lat: 43.0117, lng: -88.2315 },
    { name: 'Milwaukee', lat: 43.0389, lng: -87.9065 },
    { name: 'Fond du Lac', lat: 43.7730, lng: -88.4470 }
  ]
};
const groupMemo = new Map();
const MATRIX_PRESETS = {
  milwaukee: { label: 'Milwaukee, WI', closest: { name: 'Milwaukee Hub', miles: '4.2', minutes: 11 }, backup: { name: 'Waukesha Hub', miles: '19.6', minutes: 26 }, timeZoneId: 'America/Chicago' },
  madison: { label: 'Madison, WI', closest: { name: 'Madison Hub', miles: '3.8', minutes: 10 }, backup: { name: 'Waukesha Hub', miles: '62.4', minutes: 64 }, timeZoneId: 'America/Chicago' },
  'green-bay': { label: 'Green Bay, WI', closest: { name: 'Green Bay Hub', miles: '2.9', minutes: 8 }, backup: { name: 'West Bend Hub', miles: '84.7', minutes: 82 }, timeZoneId: 'America/Chicago' },
  phoenix: { label: 'Phoenix-Scottsdale, AZ', closest: { name: 'Scottsdale Hub', miles: '6.1', minutes: 14 }, backup: { name: 'Phoenix Hub', miles: '11.8', minutes: 19 }, timeZoneId: 'America/Phoenix' }
};
const SOLAR_PRESETS = {
  'wi-ranch': { label: 'Ranch home · Wisconsin', roofSqFt: 2840, roofingSquares: '28.4', pitchLabel: '6/12', sunshineHours: 1520, maxPanels: 38 },
  'wi-two-story': { label: 'Two-story home · Wisconsin', roofSqFt: 2210, roofingSquares: '22.1', pitchLabel: '8/12', sunshineHours: 1460, maxPanels: 30 },
  'az-tile': { label: 'Tile-roof home · Arizona', roofSqFt: 3120, roofingSquares: '31.2', pitchLabel: '4/12', sunshineHours: 2380, maxPanels: 44 },
  'tx-hip': { label: 'Hip-roof home · Texas', roofSqFt: 2650, roofingSquares: '26.5', pitchLabel: '6/12', sunshineHours: 1990, maxPanels: 34 },
  // Solar showroom presets (ai100x.ai/for/solar-phone-rooms/). Typical examples per region, not real roofs.
  'scottsdale': { label: 'Tile-roof home · Scottsdale, AZ', roofSqFt: 3420, roofingSquares: '34.2', pitchLabel: '4/12', sunshineHours: 1960, maxPanels: 46, kind: 'home' },
  'addison': { label: 'Storm-area home · Addison, TX', roofSqFt: 2980, roofingSquares: '29.8', pitchLabel: '7/12', sunshineHours: 1780, maxPanels: 38, kind: 'home' },
  'san-diego': { label: 'Coastal home · San Diego, CA', roofSqFt: 2640, roofingSquares: '26.4', pitchLabel: '5/12', sunshineHours: 1890, maxPanels: 34, kind: 'home' },
  'denver': { label: 'Hail-area home · Denver, CO', roofSqFt: 3150, roofingSquares: '31.5', pitchLabel: '8/12', sunshineHours: 1720, maxPanels: 40, kind: 'home' },
  'milwaukee-ci': { label: 'Flat-roof business building · Milwaukee, WI', roofSqFt: 44800, roofingSquares: '448.0', pitchLabel: 'Flat', sunshineHours: 1540, maxPanels: 620, kind: 'business' }
};
const EXAMPLE_NOTE = 'Example only · No live lookup';
const SOLAR_SOURCE = 'Includes solar data from Google';   // printed only beside a live, matched roof answer

function hostOf(v) { try { return new URL(v).hostname; } catch (e) { return ''; } }
function allowedOrigin(req) { const h = hostOf(req.headers.origin || req.headers.referer || ''); return ALLOW.includes(h) ? h : ''; }
// The ONE shared count (api/_maps/counter.js). take() answers true only when every unit asked for is set aside in the
// shared store; anything else (no store, no answer, no room) answers false and the caller shows its labeled example.
// A visit's first typed letter leases the visit's 6 suggestion requests in one store write, and the pick rides along.
const counter = require('./_maps/counter');
const meter = counter.create('t',
  { places: CAPS.places, matrix: CAPS.matrix, solar: CAPS.solar, suggest: SUGGEST_CAP, geocode: HELPERS.geocode, timezone: HELPERS.timezone }, { min: { suggest: SUG_VISIT_MAX } });
const take = (need, also) => meter.take(need, also);
function ipOk(ip) {
  const now = Date.now(); const rec = hits.get(ip) || { n: 0, t: now };
  if (now - rec.t > IP_WINDOW) { rec.n = 0; rec.t = now; }
  rec.n += 1; hits.set(ip, rec); if (hits.size > 5000) hits.clear();
  return rec.n <= IP_MAX;
}
// Matrix guard: one visitor may use 21 elements a Pacific day, so no single visitor can use up the day's 45.
function matrixOk(ip, n) {
  const day = counter.pday(Date.now()); let rec = mxHits.get(ip); if (!rec || rec.day !== day) rec = { day, n: 0 };
  if (rec.n + n > MATRIX_IP_DAY) return false;
  rec.n += n; mxHits.set(ip, rec); if (mxHits.size > 5000) mxHits.clear();
  return true;
}
// Typing guard: 6 suggestion requests a visit (one session), 24 per IP per 10 minutes. Returns how many are left, or -1.
function sugLeft(ip, session) {
  const now = Date.now(); const rec = sugHits.get(ip) || { n: 0, t: now };
  if (now - rec.t > IP_WINDOW) { rec.n = 0; rec.t = now; }
  const n = visits.get(session) || 0;
  if (rec.n >= SUG_IP_MAX || n >= SUG_VISIT_MAX) return -1;
  rec.n += 1; sugHits.set(ip, rec); visits.set(session, n + 1);
  if (sugHits.size > 5000) sugHits.clear(); if (visits.size > 5000) visits.clear();
  return SUG_VISIT_MAX - n - 1;
}
const clean = (s, n) => String(s || '').replace(/[<>{}\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n || 90);
const titleCase = s => s.replace(/\b([a-z])/g, m => m.toUpperCase());

// ---- input checks (run before any unit is counted)
// One typed field. '' = not sent. null = not usable: not text, under 2 characters or over the limit, no letter or number,
// or it holds a control character or one of < > { } [ ] \ | ^ ` ~ (letters in any language and normal punctuation pass).
const DENY = /[\u0000-\u001f\u007f<>{}\[\]\\|^`~]/;
function textIn(v, max) {
  if (v == null || v === '') return '';
  if (typeof v !== 'string' || DENY.test(v)) return null;
  const s = v.replace(/\s+/g, ' ').trim();
  if (!s) return '';
  return s.length >= 2 && s.length <= (max || 120) && /[\p{L}\p{N}]/u.test(s) ? s : null;
}
const sessionIn = v => (typeof v === 'string' && /^[A-Za-z0-9_-]{16,36}$/.test(v) ? v : '');
const placeIdIn = v => (typeof v === 'string' && /^[A-Za-z0-9_-]{10,300}$/.test(v) ? v : '');
// A map point. null = not sent. false = sent but not a real latitude and longitude.
function pointIn(lat, lng) {
  if (lat == null && lng == null) return null;
  const ok = v => (typeof v === 'number' || (typeof v === 'string' && /^-?\d{1,3}(\.\d{1,8})?$/.test(v)));
  const a = Number(lat), b = Number(lng);
  return ok(lat) && ok(lng) && Number.isFinite(a) && Number.isFinite(b) && Math.abs(a) <= 90 && Math.abs(b) <= 180 ? { lat: +a.toFixed(5), lng: +b.toFixed(5) } : false;
}

async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  const chunks = []; let len = 0;
  for await (const c of req) { len += c.length; if (len > 4000) throw new Error('too big'); chunks.push(c); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}
function send(res, code, obj) { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(obj)); }
async function getJson(url, opts) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 6000);
  try { const r = await fetch(url, Object.assign({ signal: ctl.signal }, opts || {})); return r.ok ? await r.json() : null; }
  catch (e) { return null; } finally { clearTimeout(t); }
}
async function geocode(address, key) {
  const j = await getJson('https://maps.googleapis.com/maps/api/geocode/json?region=us&address=' + encodeURIComponent(address) + '&key=' + encodeURIComponent(key));
  const r = j && j.results && j.results[0];
  return r ? { lat: r.geometry.location.lat, lng: r.geometry.location.lng, formatted: r.formatted_address,
    placeId: typeof r.place_id === 'string' ? r.place_id : '', rooftop: r.geometry.location_type === 'ROOFTOP' } : null;
}

// ---- presets ($0, instant)
function presetPlaces(input) {
  const name = titleCase(clean(input, 60)) || 'Your Business';
  return { ok: true, mode: 'preset', example: true, live: false, label: LABEL, exampleLabel: LABEL, shopName: name, address: '', category: 'Local business', note: EXAMPLE_NOTE };
}
function presetMatrix(key) {
  const p = (Object.prototype.hasOwnProperty.call(MATRIX_PRESETS, key) && MATRIX_PRESETS[key]) || MATRIX_PRESETS.milwaukee;
  return Object.assign({ ok: true, mode: 'preset', example: true, live: false, note: EXAMPLE_NOTE }, p, { exampleLabel: LABEL });
}
// fallback = a typed address or a map point was asked for and could not be looked up. The page shows "We couldn't check that"
// and puts an example on screen only after a tap, so a neighbor's or a made-up roof never reads as the visitor's own.
function presetSolar(key, fallback) {
  const p = (Object.prototype.hasOwnProperty.call(SOLAR_PRESETS, key) && SOLAR_PRESETS[key]) || SOLAR_PRESETS['wi-ranch'];
  return Object.assign({ ok: true, mode: 'preset', example: true, live: false, state: 'example', note: EXAMPLE_NOTE }, p, { exampleLabel: LABEL }, fallback ? { fallback: true } : null);
}
// Typing or a pick that cannot go live (no key, a cap, the breaker, a counter outage, a Google error): the page keeps its own example.
function noSuggest(reason) { return { ok: true, mode: 'preset', example: true, live: false, label: LABEL, exampleLabel: LABEL, reason, suggestions: [] }; }
function noPick(placeId) { return { ok: true, mode: 'preset', example: true, live: false, label: LABEL, exampleLabel: LABEL, placeId, note: EXAMPLE_NOTE }; }

// ---- live lookups
// The kind of business, in plain words, from the type list the autocomplete answer already carries (no extra call, no Pro field).
const GENERIC = ['establishment', 'point_of_interest', 'premise', 'subpremise', 'street_address', 'geocode', 'political', 'route', 'locality', 'store'];
function kindOf(types, name) {
  const list = Array.isArray(types) ? types.filter(t => typeof t === 'string') : [];
  const t = list.filter(x => GENERIC.indexOf(x) < 0)[0] || '';
  return { category: t ? (t.charAt(0).toUpperCase() + t.slice(1)).replace(/_/g, ' ') : 'Local business', roofCheck: /roof|solar/i.test(list.join(' ') + ' ' + (name || '')) };
}
// One Places Autocomplete request. null = Google did not answer. [] = it answered with no match.
async function autocomplete(input, key, session) {
  const body = { input, includedRegionCodes: ['us'] }; if (session) body.sessionToken = session;
  const ac = await getJson('https://places.googleapis.com/v1/places:autocomplete', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key }, body: JSON.stringify(body)
  });
  if (!ac) return null;
  return (Array.isArray(ac.suggestions) ? ac.suggestions : []).map(s => s && s.placePrediction).filter(p => p && p.placeId).slice(0, 5).map(p => {
    const sf = p.structuredFormat || {}, name = (sf.mainText && sf.mainText.text) || (p.text && p.text.text) || '';
    return Object.assign({ placeId: p.placeId, text: name, secondary: (sf.secondaryText && sf.secondaryText.text) || '' }, kindOf(p.types, name));
  });
}
// One Place Details request, Essentials fields only. With a session it closes the typing session it belongs to.
function details(placeId, key, session) {
  return getJson('https://places.googleapis.com/v1/places/' + encodeURIComponent(placeId) + (session ? '?sessionToken=' + encodeURIComponent(session) : ''), {
    headers: { 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': DETAILS_MASK }
  });
}
function where(d) {
  const address = d.formattedAddress || '', parts = address.split(',').map(x => x.trim()).filter(Boolean);
  if (parts.length && /^(USA|United States)$/i.test(parts[parts.length - 1])) parts.pop();
  const st = /^([A-Z]{2})\b/.exec(parts[parts.length - 1] || '');
  return { address, city: (st && parts.length > 1 ? parts[parts.length - 2] : '') || '', state: st ? st[1] : '', lat: d.location && d.location.latitude, lng: d.location && d.location.longitude };
}
// The older typed-name lookup: the first match for the typed words, then its address. Same answer shape as before.
async function livePlaces(input, key) {
  const list = await autocomplete(input, key); const top = list && list[0];
  if (!top) return null;
  const d = await details(top.placeId, key);
  if (!d) return null;
  return Object.assign({ ok: true, mode: 'live', example: false, live: true, shopName: top.text || titleCase(input), category: top.category, roofCheck: top.roofCheck, placeId: top.placeId }, where(d));
}
async function liveMatrix(address, key) {
  const g = await geocode(address, key); if (!g) return null;
  const [rows, tz] = await Promise.all([
    getJson('https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'originIndex,destinationIndex,duration,distanceMeters,condition' },
      body: JSON.stringify({
        origins: [{ waypoint: { location: { latLng: { latitude: g.lat, longitude: g.lng } } } }],
        destinations: HUBS.map(h => ({ waypoint: { location: { latLng: { latitude: h.lat, longitude: h.lng } } } })),
        travelMode: 'DRIVE'
      })
    }),
    getJson('https://maps.googleapis.com/maps/api/timezone/json?location=' + g.lat + ',' + g.lng + '&timestamp=' + Math.floor(Date.now() / 1000) + '&key=' + encodeURIComponent(key))
  ]);
  const ranked = (Array.isArray(rows) ? rows : []).filter(r => r.condition === 'ROUTE_EXISTS' || r.distanceMeters)
    .map(r => ({ name: HUBS[r.destinationIndex || 0].name, miles: ((r.distanceMeters || 0) / 1609.344).toFixed(1), minutes: Math.max(1, Math.round(parseInt(String(r.duration || '0s'), 10) / 60)) }))
    .sort((a, b) => a.minutes - b.minutes);
  if (!ranked.length) return null;
  return { ok: true, mode: 'live', example: false, live: true, label: g.formatted, closest: ranked[0], backup: ranked[1] || null,
    timeZoneId: (tz && tz.timeZoneId) || 'America/Chicago' };
}
// Miles for the screen, one decimal. The 25-mile zone is decided on the raw distance, so a shop just past the line
// (25.04) rounds up to 25.1 and never reads as 25.0.
function zoneMiles(raw) { const s = raw.toFixed(1); return raw > ZONE_MILES && Number(s) <= ZONE_MILES ? (Math.ceil(raw * 10) / 10).toFixed(1) : s; }
async function liveGroup(name, at, address, key) {
  const hubs = GROUPS[name]; const g = at || await geocode(address, key); if (!g) return null;
  const rows = await getJson('https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'originIndex,destinationIndex,duration,distanceMeters,condition' },
    body: JSON.stringify({ origins: [{ waypoint: { location: { latLng: { latitude: g.lat, longitude: g.lng } } } }],
      destinations: hubs.map(h => ({ waypoint: { location: { latLng: { latitude: h.lat, longitude: h.lng } } } })), travelMode: 'DRIVE' })
  });
  const all = (Array.isArray(rows) ? rows : []).filter(r => r.condition === 'ROUTE_EXISTS')
    .map(r => { const raw = (r.distanceMeters || 0) / 1609.344; return { raw, name: hubs[r.destinationIndex || 0].name, miles: zoneMiles(raw), inside: raw <= ZONE_MILES, minutes: Math.max(1, Math.round(parseInt(String(r.duration || '0s'), 10) / 60)) }; })
    .sort((a, b) => a.raw - b.raw).map(({ raw, ...row }) => row);
  return all.length ? { ok: true, mode: 'live', example: false, live: true, label: g.formatted || '', lat: g.lat, lng: g.lng, all } : null;
}
// Is the building Google sent back the one that was asked for? findClosest answers with the building whose center is
// nearest the point, which can be the house next door. Google's own check is the place id: a building is named
// "buildings/<place id>", so a typed address whose place id matches is the same building. Without a matching id, the asked
// point has to sit inside the building's own outline box, and a typed address also has to be a rooftop-level match.
const BOX_PAD = 0.00002;   // about 2 meters of slack on the outline box
function sameBuilding(s, g, picked) {
  if (g.placeId && s.name === 'buildings/' + g.placeId) return true;
  const b = s.boundingBox || {}, sw = b.sw || {}, ne = b.ne || {};
  const box = [sw.latitude, sw.longitude, ne.latitude, ne.longitude];
  if (!box.every(v => typeof v === 'number' && Number.isFinite(v))) return false;
  const inside = g.lat >= box[0] - BOX_PAD && g.lat <= box[2] + BOX_PAD && g.lng >= box[1] - BOX_PAD && g.lng <= box[3] + BOX_PAD;
  return inside && (picked || g.rooftop === true);
}
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// at = a map point the page already holds (from a pick): the geocode call is skipped.
// null = Google did not answer or found no building there. A value Google did not send is left out, never filled with 0.
async function liveSolar(at, address, key) {
  const g = at || await geocode(address, key); if (!g) return null;
  const s = await getJson('https://solar.googleapis.com/v1/buildingInsights:findClosest?location.latitude=' + g.lat + '&location.longitude=' + g.lng + '&requiredQuality=MEDIUM&key=' + encodeURIComponent(key));
  const sp = s && s.solarPotential; if (!sp) return null;
  const out = { ok: true, mode: 'live', example: false, live: true, label: g.formatted || '', lat: g.lat, lng: g.lng };
  if (!sameBuilding(s, g, !!at)) return Object.assign(out, { state: 'check_building' });
  const area = sp.wholeRoofStats ? Number(sp.wholeRoofStats.areaMeters2) : 0;
  if (area > 0) { out.roofSqFt = Math.round(area * 10.7639); out.roofingSquares = (out.roofSqFt / 100).toFixed(1); }   // squares = our math on Google's area
  const seg = (Array.isArray(sp.roofSegmentStats) ? sp.roofSegmentStats : []).filter(x => x && typeof x.pitchDegrees === 'number')
    .sort((a, b) => ((b.stats || {}).areaMeters2 || 0) - ((a.stats || {}).areaMeters2 || 0))[0];
  if (seg) { const rise = Math.round(Math.tan((seg.pitchDegrees * Math.PI) / 180) * 12); out.pitchLabel = rise < 1 ? 'Flat' : rise + '/12'; }
  if (Number(sp.maxSunshineHoursPerYear) > 0) out.sunshineHours = Math.round(sp.maxSunshineHoursPerYear);
  const d = s.imageryDate; if (d && d.year >= 2000 && d.month >= 1 && d.month <= 12) out.imageryDate = MONTHS[d.month - 1] + ' ' + d.year;
  const panels = Array.isArray(sp.solarPanelConfigs) && sp.solarPanelConfigs.length > 0 && Number(sp.maxArrayPanelsCount) > 0;
  if (panels) out.maxPanels = Number(sp.maxArrayPanelsCount);
  return Object.assign(out, { state: panels ? 'matched' : 'matched_no_panels', source: SOLAR_SOURCE });
}

module.exports = async function handler(req, res) {
  const origin = allowedOrigin(req);
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', 'https://' + origin); res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  const key = process.env.GOOGLE_MAPS_SERVER_KEY || '';
  if (req.method === 'GET') {
    await meter.check();
    return send(res, 200, { ok: true, live: !!key, caps: CAPS, breakers: { suggest: SUGGEST_CAP }, helpers: HELPERS,
      matrixUnit: 'elements', sharedCounter: meter.shared(), counterState: meter.state() });
  }
  if (req.method !== 'POST') return send(res, 405, { ok: false });

  let body;
  try { body = await readJson(req); } catch (e) { return send(res, 400, { ok: false }); }
  // Every field is checked here, before any counter moves. A bad one answers 400 and spends nothing.
  const bad = () => send(res, 400, { ok: false, reason: 'input' });
  if (!body || typeof body !== 'object' || Array.isArray(body) || typeof body.action !== 'string') return bad();
  const action = body.action;
  if (body.preset != null && typeof body.preset !== 'string') return bad();
  const preset = clean(body.preset, 20).toLowerCase();
  const text = textIn(body.input != null && body.input !== '' ? body.input : body.address, 120);
  if (text === null) return bad();
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';

  if (action === 'places') {
    const pmode = body.mode == null ? '' : body.mode;
    if (pmode === 'suggest') {
      const session = sessionIn(body.session);
      if (!text || text.length > 80 || !session) return bad();
      if (key && origin) {
        const left = sugLeft(ip, session);
        if (left < 0) return send(res, 200, noSuggest('budget'));
        if (await take({ suggest: 1 }, { places: 1 })) { const list = await autocomplete(text, key, session); if (list) return send(res, 200, { ok: true, mode: 'live', example: false, live: true, suggestions: list, left }); }
      }
      return send(res, 200, noSuggest('example'));
    }
    if (pmode === 'pick') {
      const session = sessionIn(body.session), pid = placeIdIn(body.placeId);
      if (!pid || !session) return bad();
      if (key && origin && ipOk(ip) && await take({ places: 1 })) {
        const d = await details(pid, key, session);
        if (d) return send(res, 200, Object.assign({ ok: true, mode: 'live', example: false, live: true, placeId: pid }, where(d)));
      }
      return send(res, 200, noPick(pid));
    }
    if (pmode !== '') return bad();
    if (!text) return bad();
    // The older typed-name lookup: one autocomplete request (counted on the breaker) and one Place Details (one places unit).
    if (key && origin && ipOk(ip) && await take({ places: 1, suggest: 1 })) { const r = await livePlaces(text, key); if (r) return send(res, 200, r); }
    return send(res, 200, presetPlaces(text));
  }
  if (action === 'matrix' && body.group) {
    const name = String(body.group); if (!Object.prototype.hasOwnProperty.call(GROUPS, name)) return bad();
    const lat = Number(body.lat), lng = Number(body.lng);
    const at = body.lat != null && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat: +lat.toFixed(3), lng: +lng.toFixed(3) } : null;
    if (!at && !text) return bad();
    const mk = name + '|' + (at ? at.lat + ',' + at.lng : text.toLowerCase()); const m = groupMemo.get(mk);
    if (origin && m && Date.now() - m.t < 600000) return send(res, 200, m.v);
    if (key && origin && ipOk(ip) && matrixOk(ip, GROUPS[name].length) && await take(Object.assign({ matrix: GROUPS[name].length }, at ? null : { geocode: 1 }))) {   // one element per shop
      const r = await liveGroup(name, at, text, key);
      if (r) { if (groupMemo.size > 300) groupMemo.clear(); groupMemo.set(mk, { t: Date.now(), v: r }); return send(res, 200, r); }
    }
    return send(res, 200, { ok: false, reason: 'estimate', live: false, example: true, label: LABEL, exampleLabel: LABEL });
  }
  if (action === 'matrix') {
    if (!preset && text && key && origin && ipOk(ip) && matrixOk(ip, HUBS.length) && await take({ matrix: HUBS.length, geocode: 1, timezone: 1 })) { const r = await liveMatrix(text, key); if (r) return send(res, 200, r); }
    return send(res, 200, presetMatrix(preset));
  }
  if (action === 'solar') {
    const at = pointIn(body.lat, body.lng);
    if (at === false) return bad();
    const asked = !preset && !!(at || text);   // a real roof was asked for, not one of the labeled examples
    if (asked && key && origin && ipOk(ip) && await take(at ? { solar: 1 } : { solar: 1, geocode: 1 })) { const r = await liveSolar(at, text, key); if (r) return send(res, 200, r); }
    return send(res, 200, presetSolar(preset, asked));
  }
  return send(res, 400, { ok: false, error: 'unknown action' });
};
module.exports.CAPS = CAPS;
