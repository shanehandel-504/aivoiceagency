// /api/maps-twist · three small map answers for the Ask boxes on aivoiceagency.ai, ai100x.ai and
// aichauffeur.ai. Plain Node, no packages. It only looks things up: it never sends, calls or books.
//
//   POST { action: 'places', input: 'Northside Heating Milwaukee' }
//        -> the shop's name, address and kind, so the box can answer "as your shop"
//   POST { action: 'matrix', preset: 'milwaukee' | 'madison' | 'green-bay' | 'phoenix' }  or  { address }
//        -> nearest demo hub, backup hub, drive miles and minutes, and the caller's time zone
//   POST { action: 'solar', preset: 'wi-ranch' | ... }  or  { address }
//        -> roof area, roofing squares, main pitch, sunshine hours and panel fit for one building
//
// $0 by default. With no GOOGLE_MAPS_SERVER_KEY in the project it never calls Google and answers at once
// from a preset, marked example: true. A preset is a typical example, never a claim about the visitor's
// real business or roof. With a key, it calls only:
//   places  Places API autocomplete + Place Details (Essentials field mask)        cap 250 a day
//   matrix  Geocoding (typed address only) + Routes computeRouteMatrix + Time Zone  cap 45 a day
//   solar   Geocoding (typed address only) + Solar buildingInsights:findClosest     cap 150 a day
// The caps count in the function's memory (per warm instance, reset each Pacific day), plus 20 live
// lookups per IP per 10 minutes. The daily quotas set in Google Cloud Console stay the hard stop.
'use strict';

const ALLOW = ['aivoiceagency.ai', 'www.aivoiceagency.ai', 'ai100x.ai', 'www.ai100x.ai', 'aichauffeur.ai', 'www.aichauffeur.ai'];
const CAPS = { places: 250, matrix: 45, solar: 150 };  // matrix 45/day x 7 hubs x 30 = 9,450 < 10,000 free Essentials elements a month (v7.1)
const usage = { day: '', places: 0, matrix: 0, solar: 0 };
const IP_MAX = 20, IP_WINDOW = 600000;
const hits = new Map();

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
const EXAMPLE_NOTE = 'Typical example for a demo. Live lookups answer for the real address once the map service is switched on.';

function hostOf(v) { try { return new URL(v).hostname; } catch (e) { return ''; } }
function allowedOrigin(req) { const h = hostOf(req.headers.origin || req.headers.referer || ''); return ALLOW.includes(h) ? h : ''; }
function pacificDay() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date()); }
function take(sku) {
  const d = pacificDay();
  if (usage.day !== d) { usage.day = d; usage.places = 0; usage.matrix = 0; usage.solar = 0; }
  if (usage[sku] >= CAPS[sku]) return false;
  usage[sku] += 1; return true;
}
function ipOk(ip) {
  const now = Date.now(); const rec = hits.get(ip) || { n: 0, t: now };
  if (now - rec.t > IP_WINDOW) { rec.n = 0; rec.t = now; }
  rec.n += 1; hits.set(ip, rec); if (hits.size > 5000) hits.clear();
  return rec.n <= IP_MAX;
}
const clean = (s, n) => String(s || '').replace(/[<>{}\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n || 90);
const titleCase = s => s.replace(/\b([a-z])/g, m => m.toUpperCase());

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
  return r ? { lat: r.geometry.location.lat, lng: r.geometry.location.lng, formatted: r.formatted_address } : null;
}

// ---- presets ($0, instant)
function presetPlaces(input) {
  const name = titleCase(clean(input, 60)) || 'Your Business';
  return { ok: true, mode: 'preset', example: true, live: false, shopName: name, address: '', category: 'Local business', note: 'Shown on this page only. The map fly-in over your building runs once the map service is switched on.' };
}
function presetMatrix(key) {
  const p = MATRIX_PRESETS[key] || MATRIX_PRESETS.milwaukee;
  return Object.assign({ ok: true, mode: 'preset', example: true, live: false, note: EXAMPLE_NOTE }, p);
}
function presetSolar(key) {
  const p = SOLAR_PRESETS[key] || SOLAR_PRESETS['wi-ranch'];
  return Object.assign({ ok: true, mode: 'preset', example: true, live: false, note: EXAMPLE_NOTE }, p);
}

// ---- live lookups
async function livePlaces(input, key) {
  const ac = await getJson('https://places.googleapis.com/v1/places:autocomplete', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key },
    body: JSON.stringify({ input, includedRegionCodes: ['us'] })
  });
  const pid = ac && ac.suggestions && ac.suggestions[0] && ac.suggestions[0].placePrediction && ac.suggestions[0].placePrediction.placeId;
  if (!pid) return null;
  const d = await getJson('https://places.googleapis.com/v1/places/' + encodeURIComponent(pid), {
    headers: { 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'id,displayName,formattedAddress,location,primaryTypeDisplayName' }
  });
  if (!d) return null;
  return { ok: true, mode: 'live', example: false, live: true, shopName: (d.displayName && d.displayName.text) || titleCase(input),
    address: d.formattedAddress || '', category: (d.primaryTypeDisplayName && d.primaryTypeDisplayName.text) || 'Local business',
    lat: d.location && d.location.latitude, lng: d.location && d.location.longitude };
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
    .map(r => ({ name: HUBS[r.destinationIndex].name, miles: ((r.distanceMeters || 0) / 1609.344).toFixed(1), minutes: Math.max(1, Math.round(parseInt(String(r.duration || '0s'), 10) / 60)) }))
    .sort((a, b) => a.minutes - b.minutes);
  if (!ranked.length) return null;
  return { ok: true, mode: 'live', example: false, live: true, label: g.formatted, closest: ranked[0], backup: ranked[1] || null,
    timeZoneId: (tz && tz.timeZoneId) || 'America/Chicago' };
}
async function liveGroup(name, at, address, key) {
  const hubs = GROUPS[name]; const g = at || await geocode(address, key); if (!g) return null;
  const rows = await getJson('https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'originIndex,destinationIndex,duration,distanceMeters,condition' },
    body: JSON.stringify({ origins: [{ waypoint: { location: { latLng: { latitude: g.lat, longitude: g.lng } } } }],
      destinations: hubs.map(h => ({ waypoint: { location: { latLng: { latitude: h.lat, longitude: h.lng } } } })), travelMode: 'DRIVE' })
  });
  const all = (Array.isArray(rows) ? rows : []).filter(r => r.condition === 'ROUTE_EXISTS')
    .map(r => ({ name: hubs[r.destinationIndex || 0].name, miles: ((r.distanceMeters || 0) / 1609.344).toFixed(1), minutes: Math.max(1, Math.round(parseInt(String(r.duration || '0s'), 10) / 60)) }))
    .sort((a, b) => a.miles - b.miles);
  return all.length ? { ok: true, mode: 'live', example: false, live: true, label: g.formatted || '', lat: g.lat, lng: g.lng, all } : null;
}
async function liveSolar(address, key) {
  const g = await geocode(address, key); if (!g) return null;
  const s = await getJson('https://solar.googleapis.com/v1/buildingInsights:findClosest?location.latitude=' + g.lat + '&location.longitude=' + g.lng + '&requiredQuality=MEDIUM&key=' + encodeURIComponent(key));
  const sp = s && s.solarPotential; if (!sp || !sp.wholeRoofStats) return null;
  const roofSqFt = Math.round((sp.wholeRoofStats.areaMeters2 || 0) * 10.7639);
  const seg = (sp.roofSegmentStats || []).slice().sort((a, b) => ((b.stats || {}).areaMeters2 || 0) - ((a.stats || {}).areaMeters2 || 0))[0] || {};
  const rise = Math.max(1, Math.round(Math.tan(((seg.pitchDegrees || 0) * Math.PI) / 180) * 12));
  return { ok: true, mode: 'live', example: false, live: true, label: g.formatted, lat: g.lat, lng: g.lng, roofSqFt, roofingSquares: (roofSqFt / 100).toFixed(1),
    pitchLabel: rise + '/12', sunshineHours: Math.round(sp.maxSunshineHoursPerYear || 0), maxPanels: sp.maxArrayPanelsCount || 0 };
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
  if (req.method === 'GET') return send(res, 200, { ok: true, live: !!key, caps: CAPS });
  if (req.method !== 'POST') return send(res, 405, { ok: false });

  let body;
  try { body = await readJson(req); } catch (e) { return send(res, 400, { ok: false }); }
  const action = String((body && body.action) || '');
  const preset = clean(body.preset, 20).toLowerCase();
  const text = clean(body.input || body.address, 120);
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';

  if (action === 'places') {
    if (!text) return send(res, 400, { ok: false });
    if (key && origin && ipOk(ip) && take('places')) { const r = await livePlaces(text, key); if (r) return send(res, 200, r); }
    return send(res, 200, presetPlaces(text));
  }
  if (action === 'matrix' && body.group) {
    const name = String(body.group); if (!Object.prototype.hasOwnProperty.call(GROUPS, name)) return send(res, 400, { ok: false });
    const lat = Number(body.lat), lng = Number(body.lng);
    const at = body.lat != null && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat: +lat.toFixed(3), lng: +lng.toFixed(3) } : null;
    if (!at && !text) return send(res, 400, { ok: false });
    const mk = name + '|' + (at ? at.lat + ',' + at.lng : text.toLowerCase()); const m = groupMemo.get(mk);
    if (origin && m && Date.now() - m.t < 600000) return send(res, 200, m.v);
    if (key && origin && ipOk(ip) && take('matrix')) {
      const r = await liveGroup(name, at, text, key);
      if (r) { if (groupMemo.size > 300) groupMemo.clear(); groupMemo.set(mk, { t: Date.now(), v: r }); return send(res, 200, r); }
    }
    return send(res, 200, { ok: false, reason: 'estimate' });
  }
  if (action === 'matrix') {
    if (!preset && text && key && origin && ipOk(ip) && take('matrix')) { const r = await liveMatrix(text, key); if (r) return send(res, 200, r); }
    return send(res, 200, presetMatrix(preset));
  }
  if (action === 'solar') {
    if (!preset && text && key && origin && ipOk(ip) && take('solar')) { const r = await liveSolar(text, key); if (r) return send(res, 200, r); }
    return send(res, 200, presetSolar(preset));
  }
  return send(res, 400, { ok: false, error: 'unknown action' });
};
