// /api/maps-quote — one small relay for the "Test Live Route & Rate Quote" box
// (aichauffeur.ai) and the "Test Live Service-Zone & Address Check" box
// (aivoiceagency.ai, ai100x.ai). The other two sites call this one URL.
//
// $0 by default: with no GOOGLE_MAPS_SERVER_KEY set it never calls Google and
// answers from built-in presets. With a key it calls only:
//   Routes API computeRoutes (TRAFFIC_UNAWARE, 3-field mask)  -> Essentials SKU
//   the same call with traffic=1 (Quick-Trips dock, Dec 20 2026: TRAFFIC_AWARE)  -> own sub-cap of 150 a day, always inside
//   the 300 route cap (150 x 30 = 4,500 a month < 5,000 free). Past it the answer is the typical drive time.
//   Address Validation (zone mode only)                       -> one call per check
// Guards: origin allow-list, 15 live checks per IP per hour (per server instance),
// 120-character inputs, ONE shared daily count per Pacific day across every server instance (CAPS, in Google
// requests: routes 300, validate 160, live-traffic routes 150) held to the monthly free calls by
// api/_maps/counter.js, and the daily quota caps set in Google Cloud Console, which stay the hard stop.
//
// BOX-001 (Dec 21 2026), zone mode:
//   miles to one decimal · drive time asked with live traffic when a traffic unit is free (the same 150 a day,
//   inside the 300 routes) · timeLabel says "in current traffic" only when the answer carried live traffic,
//   else "typical drive time" · zoneLabel "Inside Priority Service Zone" or "Outside the zone" plus the rule line ·
//   optional shop=<the owner's own address>: one more address check, and the miles are measured from that shop.
// Every input is checked before anything is counted: a bad one answers 400 and spends 0 units.
// With no key, at a daily cap, when the shared counter cannot be reached or when Google fails, the answer carries
// example:true, label "Typical example" and a built-in example in fallback. It never calls Google in those cases.

const ALLOW = ['aivoiceagency.ai', 'www.aivoiceagency.ai', 'ai100x.ai', 'www.ai100x.ai', 'aichauffeur.ai', 'www.aichauffeur.ai'];
const LIMIT = 15, WINDOW = 3600e3;
const hits = new Map();
// Daily $0 breaker, in Google requests per Pacific day: routes 300, address checks 160, live-traffic routes 150 (inside the 300).
const CAPS = { routes: 300, validate: 160 };
const TRAFFIC_CAP = 150;
const memo = new Map(); // quick-trip answers, ten minutes per warm instance
// Dec 22 2026: ONE shared count across every server instance, kept by api/_maps/counter.js in the private file store
// hosting already runs (counts only). A unit is set aside there before Google is asked, all of a request or none of it.
// The room for a day is the stricter of the cap above and
//   floor(max(0, free a month - used so far this month - reserve) / days left in the month)   (Pacific days and months).
// No store, a store that does not answer, a used-up cap or a used-up month: take() answers false, the labeled
// "Typical example" shows and Google is not called. There is no per-instance fallback count any more.
const meter = require('./_maps/counter').create('q', { routes: CAPS.routes, validate: CAPS.validate, traffic: TRAFFIC_CAP });
const take = (need, also) => meter.take(need, also);

const RATE = { base: 60, perMile: 4, min: 95, vehicle: 'Sedan' };
const SHOP = { label: 'Milwaukee, WI', address: 'Milwaukee, WI 53202', radius: 25 };

const PRESETS = {
  trip: {
    scottsdale: { from: 'PHX Sky Harbor Airport', to: 'Scottsdale, AZ', miles: 22, minutes: 26 },
    tempe: { from: 'PHX Sky Harbor Airport', to: 'Tempe, AZ', miles: 7, minutes: 13 },
    mesa: { from: 'PHX Sky Harbor Airport', to: 'Mesa, AZ', miles: 18, minutes: 22 },
    glendale: { from: 'PHX Sky Harbor Airport', to: 'Glendale, AZ', miles: 20, minutes: 24 }
  },
  zone: {
    brookfield: { addr: 'Brookfield, WI', miles: 15, minutes: 21 },
    waukesha: { addr: 'Waukesha, WI', miles: 19, minutes: 25 },
    racine: { addr: 'Racine, WI', miles: 29, minutes: 35 },
    madison: { addr: 'Madison, WI', miles: 79, minutes: 80 }
  }
};

function quote(miles) {
  const total = Math.max(RATE.min, Math.round(RATE.base + RATE.perMile * miles));
  return { vehicle: RATE.vehicle, base: RATE.base, perMile: RATE.perMile, total };
}

// Zone words (BOX-001). One rule line per outcome, in plain owner words.
const LABEL = 'Typical example';
const ZONE_WORDS = {
  inside: { zoneLabel: 'Inside Priority Service Zone', ruleChip: 'Book the Next Open Time', rule: 'AVA books the next open time.' },
  outside: { zoneLabel: 'Outside the zone', ruleChip: 'Take a Message', rule: 'AVA tells the caller plainly. Then it takes a message or makes a Live Transfer.' }
};
// traffic is true only when the drive time in the answer was asked from Google with live traffic and came back.
// Dec 22 2026: the zone is decided on the raw distance, before any rounding (25.04 miles is outside a 25.00-mile zone).
// The miles are rounded for the screen after that. A drive just past the line rounds up, so the words and the number agree.
function zoneFields(miles, minutes, traffic, radius, rawMiles) {
  const exact = typeof rawMiles === 'number' && isFinite(rawMiles) ? rawMiles : miles;
  const inside = exact <= radius, w = ZONE_WORDS[inside ? 'inside' : 'outside'];
  let shown = Math.round(exact * 10) / 10;
  if (!inside && shown <= radius) shown = Math.ceil(exact * 10) / 10;
  const milesText = shown.toFixed(1), timeLabel = traffic ? 'in current traffic' : 'typical drive time';
  return {
    miles: shown, milesText, traffic: !!traffic, timeLabel, radius, inside, zoneLabel: w.zoneLabel, ruleChip: w.ruleChip, rule: w.rule,
    line: milesText + ' miles · ' + minutes + (minutes === 1 ? ' min ' : ' mins ') + timeLabel + ' · ' + w.zoneLabel
  };
}
function presetAnswer(mode, p) {
  return mode === 'trip'
    ? { ok: true, mode, live: false, example: true, label: LABEL, exampleLabel: LABEL, from: p.from, to: p.to, miles: p.miles, minutes: p.minutes, quote: quote(p.miles) }
    : Object.assign({ ok: true, mode, live: false, example: true, label: LABEL, exampleLabel: LABEL, shop: SHOP.label, shopCustom: false, addr: p.addr, formatted: p.addr, verified: true, miles: p.miles, minutes: p.minutes }, zoneFields(p.miles, p.minutes, false, SHOP.radius));
}
// No key, a daily cap, a counter outage or a Google error: the older pages still read ok:false + reason,
// the BOX-001 widgets read example:true + label and may paint fallback (a built-in example, never the typed address).
function example(mode, reason, extra) {
  return Object.assign({ ok: false, reason, mode, live: false, example: true, label: LABEL, exampleLabel: LABEL,
    fallback: presetAnswer(mode, mode === 'trip' ? PRESETS.trip.scottsdale : PRESETS.zone.brookfield) }, extra || {});
}

function hostOf(v) { try { return new URL(v).hostname; } catch (e) { return ''; } }

function allowed(req) {
  const o = hostOf(req.headers.origin || '') || hostOf(req.headers.referer || '');
  return ALLOW.includes(o) ? o : '';
}

function limited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter(t => now - t < WINDOW);
  if (list.length >= LIMIT) { hits.set(ip, list); return true; }
  list.push(now); hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return false;
}

function clean(v) { return String(v || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 120); }

// One typed field. '' = not sent. null = not usable: not text, under 2 or over 120 characters, no letter or number,
// or it holds a control character or one of < > { } [ ] \ | ^ ` ~ (letters in any language and normal punctuation pass).
const DENY = /[\u0000-\u001f\u007f<>{}\[\]\\|^`~]/;
function textIn(v) {
  if (v == null || v === '') return '';
  if (typeof v !== 'string' || DENY.test(v)) return null;
  const s = v.replace(/\s+/g, ' ').trim();
  if (!s) return '';
  return s.length >= 2 && s.length <= 120 && /[\p{L}\p{N}]/u.test(s) ? s : null;
}

// The JSON body of a POST, however the host hands it over (already parsed, a string, or a stream). 4,000 bytes at most.
async function readJson(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === 'string' || Buffer.isBuffer(req.body)) { if (req.body.length > 4000) throw new Error('too big'); return JSON.parse(String(req.body) || '{}'); }
  const chunks = []; let len = 0;
  for await (const c of req) { len += c.length; if (len > 4000) throw new Error('too big'); chunks.push(c); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

// "43.0389,-87.9065" (a phone's own location, sent after the visitor taps the button) goes to Google as a point, not as text.
function point(v) {
  const m = /^(-?\d{1,2}(?:\.\d{1,6})?),\s*(-?\d{1,3}(?:\.\d{1,6})?)$/.exec(v);
  return m && Math.abs(+m[1]) <= 90 && Math.abs(+m[2]) <= 180 ? { location: { latLng: { latitude: +m[1], longitude: +m[2] } } } : { address: v };
}

// One Google request, 6 seconds at most (the same limit as the other two helpers), so a stalled answer still ends in the labeled example.
async function google(name, url, init) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 6000);
  try {
    const r = await fetch(url, Object.assign({ signal: ctl.signal }, init));
    if (!r.ok) throw new Error(name + ' ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

async function route(key, from, to, traffic) {
  const j = await google('route', 'https://routes.googleapis.com/directions/v2:computeRoutes', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': key,
      'X-Goog-FieldMask': 'routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline' + (traffic ? ',routes.staticDuration' : '')
    },
    body: JSON.stringify({ origin: point(from), destination: point(to), travelMode: 'DRIVE', routingPreference: traffic ? 'TRAFFIC_AWARE' : 'TRAFFIC_UNAWARE', units: 'IMPERIAL' })
  });
  const x = j.routes && j.routes[0];
  if (!x) throw new Error('no route');
  return {
    miles: Math.round((x.distanceMeters || 0) / 1609.344),
    miles1: Math.round((x.distanceMeters || 0) / 160.9344) / 10,
    milesRaw: (x.distanceMeters || 0) / 1609.344,
    minutes: Math.max(1, Math.round(parseInt(String(x.duration || '0').replace('s', ''), 10) / 60)),
    typical: x.staticDuration ? Math.max(1, Math.round(parseInt(x.staticDuration, 10) / 60)) : undefined,
    polyline: x.polyline && x.polyline.encodedPolyline
  };
}

async function validate(key, addr) {
  const j = await google('validate', 'https://addressvalidation.googleapis.com/v1:validateAddress?key=' + encodeURIComponent(key), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ address: { regionCode: 'US', addressLines: [addr] } })
  });
  const res = j.result || {};
  const v = res.verdict || {};
  return {
    verified: !!(v.addressComplete || v.validationGranularity === 'PREMISE' || v.validationGranularity === 'SUB_PREMISE' || v.validationGranularity === 'LOCALITY'),
    formatted: (res.address && res.address.formattedAddress) || addr
  };
}

module.exports = async (req, res) => {
  const origin = allowed(req);
  if (origin) { res.setHeader('Access-Control-Allow-Origin', 'https://' + origin); res.setHeader('Vary', 'Origin'); }
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  // BOX-001: POST with a JSON body carries the same fields as the GET query (mode, preset, from, to, addr, shop, traffic),
  // so a typed address never has to sit in a URL. POST and Content-Type are allowed in the preflight for our three sites only.
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', origin ? 'GET, POST, OPTIONS' : 'GET');
    if (origin) res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    return res.status(204).end();
  }
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ ok: false });

  let q = req.query || {};
  if (req.method === 'POST') {
    try { q = await readJson(req); } catch (e) { q = null; }
    if (!q || typeof q !== 'object' || Array.isArray(q)) return res.status(400).json({ ok: false, reason: 'input' });
  }
  const wantTraffic = req.method === 'POST' ? (q.traffic === true || q.traffic === 1 || q.traffic === '1') : !!q.traffic;
  const key = process.env.GOOGLE_MAPS_SERVER_KEY || '';

  if (q.config) {
    await meter.check();
    const out = { ok: true, live: !!key, caps: { routes: CAPS.routes, validate: CAPS.validate, traffic: TRAFFIC_CAP }, shop: SHOP, rate: RATE,
      sharedCounter: meter.shared(), counterState: meter.state() };
    if (origin && process.env.GOOGLE_MAPS_BROWSER_KEY) {
      out.browserKey = process.env.GOOGLE_MAPS_BROWSER_KEY; // restricted to our three sites in Google Cloud
      out.mapId = process.env.GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID';
    }
    return res.status(200).json(out);
  }

  const mode = q.mode === 'zone' ? 'zone' : 'trip';
  const pk = typeof q.preset === 'string' ? clean(q.preset) : '';
  if (pk && Object.prototype.hasOwnProperty.call(PRESETS[mode], pk)) return res.status(200).json(presetAnswer(mode, PRESETS[mode][pk]));

  // Every input is checked BEFORE anything is counted, so a bad request never spends a daily unit (and never reaches Google).
  const from = textIn(q.from), to = textIn(q.to), addr = textIn(q.addr), shop = textIn(q.shop);
  if (mode === 'trip' ? (!from || !to) : (!addr || shop === null)) return res.status(400).json({ ok: false, reason: 'input' });

  if (!key) return res.status(200).json(example(mode, 'presets-only'));
  if (!origin) return res.status(403).json({ ok: false, reason: 'origin' });
  const mk = mode === 'trip' ? 'trip|' + from.toLowerCase() + '|' + to.toLowerCase() : 'zone|' + addr.toLowerCase() + '|' + shop.toLowerCase();
  if (mode === 'zone' || wantTraffic) { const m = memo.get(mk); if (m && Date.now() - m.t < 600000) return res.status(200).json(Object.assign({}, m.v, { cached: true })); }
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
  if (limited(ip)) return res.status(429).json(example(mode, 'rate', { limit: 'visitor' }));
  // A zone check from the owner's own shop is two address checks. All of it is set aside in one step, or none of it.
  // The live-traffic unit the same check is about to ask for is leased in the same store write (it is spent only when a route is asked).
  if (!(await take(mode === 'trip' ? { routes: 1 } : { routes: 1, validate: shop ? 2 : 1 }, mode === 'zone' || wantTraffic ? { traffic: 1 } : null))) return res.status(200).json(example(mode, 'rate', { limit: 'day' }));

  try {
    if (mode === 'trip') {
      const traffic = wantTraffic && await take({ traffic: 1 });
      const r = await route(key, from, to, traffic);
      const out = { ok: true, mode, live: true, from, to, miles: r.miles, minutes: r.minutes, polyline: r.polyline, quote: quote(r.miles),
        inZone: r.milesRaw <= SHOP.radius };  // decided on the raw distance, before any rounding (24.99 in, 25.01 out)
      if (wantTraffic) {
        out.traffic = traffic; if (r.typical) out.typical = r.typical;
        if (memo.size > 300) memo.clear(); memo.set(mk, { t: Date.now(), v: out });
      }
      return res.status(200).json(out);
    }
    const pair = await Promise.all([validate(key, addr), shop ? validate(key, shop) : null]);
    const v = pair[0], s = pair[1];
    if (!v.verified) return res.status(200).json({ ok: true, mode, live: true, addr, formatted: v.formatted, verified: false });
    if (s && !s.verified) return res.status(200).json({ ok: true, mode, live: true, addr, formatted: v.formatted, verified: true, shopCustom: true, shopVerified: false, shopFormatted: s.formatted });
    // The traffic unit is taken only now, when a route is really about to be asked. No unit free = typical drive time.
    const traffic = await take({ traffic: 1 });
    const r = await route(key, s ? s.formatted : SHOP.address, v.formatted, traffic);
    const out = Object.assign({ ok: true, mode, live: true, example: false, shop: s ? s.formatted : SHOP.label, shopCustom: !!s, addr, formatted: v.formatted, verified: true,
      miles: r.miles1, minutes: r.minutes, polyline: r.polyline }, zoneFields(r.miles1, r.minutes, traffic, SHOP.radius, r.milesRaw));
    if (s) out.shopVerified = true;
    if (traffic && r.typical) out.typical = r.typical;
    if (memo.size > 300) memo.clear(); memo.set(mk, { t: Date.now(), v: out });
    return res.status(200).json(out);
  } catch (e) {
    return res.status(200).json(example(mode, 'lookup'));
  }
};
module.exports.CAPS = CAPS;
