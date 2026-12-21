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
// 120-character inputs, an in-code daily breaker per Pacific day (CAPS, in Google
// requests: routes 300, validate 160, inside the free monthly calls), and the
// daily quota caps set in Google Cloud Console, which stay the hard stop.

const ALLOW = ['aivoiceagency.ai', 'www.aivoiceagency.ai', 'ai100x.ai', 'www.ai100x.ai', 'aichauffeur.ai', 'www.aichauffeur.ai'];
const LIMIT = 15, WINDOW = 3600e3;
const hits = new Map();
// Daily $0 breaker: 300 x 30 = 9,000 route calls a month (< 10,000 free Essentials),
// 160 x 30 = 4,800 address checks a month (< 5,000 free Pro). Over the cap -> 429, no Google call.
const CAPS = { routes: 300, validate: 160 };
const TRAFFIC_CAP = 150;
const usage = { day: '', routes: 0, validate: 0, traffic: 0 };
const memo = new Map(); // quick-trip answers, ten minutes per warm instance
function pacificDay() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date()); }
// Dec 20 2026: the daily count is shared across instances through the same Upstash REST pattern as
// api/google-pro-suite.js (KV_REST_API_URL + KV_REST_API_TOKEN). Without KV it falls back to this instance's memory.
// One script checks every counter first and adds to them only when all of them have room, so a check the address cap turns away
// never uses up a route. Returns true, false, or null when the shared store is not there.
const RESERVE = "for i=1,#KEYS do if (tonumber(redis.call('GET',KEYS[i]) or '0')+tonumber(ARGV[i*2-1]))>tonumber(ARGV[i*2]) then return 0 end end for i=1,#KEYS do redis.call('INCRBY',KEYS[i],ARGV[i*2-1]) redis.call('EXPIRE',KEYS[i],172800) end return 1";
async function kvReserve(d, need, cap) {
  const url = process.env.KV_REST_API_URL, tok = process.env.KV_REST_API_TOKEN;
  if (!url || !tok) return null;
  const names = Object.keys(need), args = [];
  names.forEach(k => args.push(String(need[k]), String(cap(k))));
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 1500);
  try {
    const r = await fetch(url.replace(/\/$/, ''), {
      method: 'POST', signal: ctl.signal, headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' },
      body: JSON.stringify(['EVAL', RESERVE, String(names.length)].concat(names.map(k => 'ava_mquote:' + d + ':' + k), args))
    });
    const j = r.ok ? await r.json() : null;
    return j && (j.result === 1 || j.result === 0) ? j.result === 1 : null;
  } catch (e) { return null; } finally { clearTimeout(t); }
}
async function take(need) {
  const d = pacificDay();
  if (usage.day !== d) { usage.day = d; usage.routes = 0; usage.validate = 0; usage.traffic = 0; }
  const cap = k => (k === 'traffic' ? TRAFFIC_CAP : CAPS[k]), names = Object.keys(need);
  if (names.some(k => usage[k] + need[k] > cap(k))) return false; // this instance alone is at the cap
  names.forEach(k => { usage[k] += need[k]; });
  if ((await kvReserve(d, need, cap)) === false) { if (usage.day === d) names.forEach(k => { usage[k] -= need[k]; }); return false; }
  return true;
}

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

// "43.0389,-87.9065" (a phone's own location, sent after the visitor taps the button) goes to Google as a point, not as text.
function point(v) {
  const m = /^(-?\d{1,2}(?:\.\d{1,6})?),\s*(-?\d{1,3}(?:\.\d{1,6})?)$/.exec(v);
  return m && Math.abs(+m[1]) <= 90 && Math.abs(+m[2]) <= 180 ? { location: { latLng: { latitude: +m[1], longitude: +m[2] } } } : { address: v };
}

async function route(key, from, to, traffic) {
  const r = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': key,
      'X-Goog-FieldMask': 'routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline' + (traffic ? ',routes.staticDuration' : '')
    },
    body: JSON.stringify({ origin: point(from), destination: point(to), travelMode: 'DRIVE', routingPreference: traffic ? 'TRAFFIC_AWARE' : 'TRAFFIC_UNAWARE', units: 'IMPERIAL' })
  });
  if (!r.ok) throw new Error('route ' + r.status);
  const j = await r.json();
  const x = j.routes && j.routes[0];
  if (!x) throw new Error('no route');
  return {
    miles: Math.round((x.distanceMeters || 0) / 1609.344),
    minutes: Math.max(1, Math.round(parseInt(String(x.duration || '0').replace('s', ''), 10) / 60)),
    typical: x.staticDuration ? Math.max(1, Math.round(parseInt(x.staticDuration, 10) / 60)) : undefined,
    polyline: x.polyline && x.polyline.encodedPolyline
  };
}

async function validate(key, addr) {
  const r = await fetch('https://addressvalidation.googleapis.com/v1:validateAddress?key=' + encodeURIComponent(key), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ address: { regionCode: 'US', addressLines: [addr] } })
  });
  if (!r.ok) throw new Error('validate ' + r.status);
  const j = await r.json();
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
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Allow-Methods', 'GET'); return res.status(204).end(); }
  if (req.method !== 'GET') return res.status(405).json({ ok: false });

  const q = req.query || {};
  const key = process.env.GOOGLE_MAPS_SERVER_KEY || '';

  if (q.config) {
    const out = { ok: true, live: !!key, caps: CAPS, shop: SHOP, rate: RATE };
    if (origin && process.env.GOOGLE_MAPS_BROWSER_KEY) {
      out.browserKey = process.env.GOOGLE_MAPS_BROWSER_KEY; // restricted to our three sites in Google Cloud
      out.mapId = process.env.GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID';
    }
    return res.status(200).json(out);
  }

  const mode = q.mode === 'zone' ? 'zone' : 'trip';
  const p = PRESETS[mode][clean(q.preset)];
  if (p) {
    const base = mode === 'trip'
      ? { mode, live: false, from: p.from, to: p.to, miles: p.miles, minutes: p.minutes, quote: quote(p.miles) }
      : { mode, live: false, shop: SHOP.label, addr: p.addr, formatted: p.addr, verified: true, miles: p.miles, minutes: p.minutes, radius: SHOP.radius, inside: p.miles <= SHOP.radius };
    return res.status(200).json(Object.assign({ ok: true }, base));
  }

  if (!key) return res.status(200).json({ ok: false, reason: 'presets-only' });
  if (!origin) return res.status(403).json({ ok: false, reason: 'origin' });
  const mk = mode + '|' + clean(q.from).toLowerCase() + '|' + clean(q.to).toLowerCase();
  if (mode === 'trip' && q.traffic) { const m = memo.get(mk); if (m && Date.now() - m.t < 600000) return res.status(200).json(Object.assign({}, m.v, { cached: true })); }
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
  if (limited(ip)) return res.status(429).json({ ok: false, reason: 'rate' });
  // Dec 20 2026: required inputs are checked BEFORE take(), so a bad request never spends a daily unit.
  const from = clean(q.from), to = clean(q.to), addr = clean(q.addr);
  if (mode === 'trip' ? (!from || !to) : !addr) return res.status(400).json({ ok: false, reason: 'input' });
  if (!(await take(mode === 'trip' ? { routes: 1 } : { routes: 1, validate: 1 }))) return res.status(429).json({ ok: false, reason: 'rate' });

  try {
    if (mode === 'trip') {
      const traffic = !!q.traffic && await take({ traffic: 1 });
      const r = await route(key, from, to, traffic);
      const out = { ok: true, mode, live: true, from, to, miles: r.miles, minutes: r.minutes, polyline: r.polyline, quote: quote(r.miles) };
      if (q.traffic) {
        out.traffic = traffic; if (r.typical) out.typical = r.typical;
        if (memo.size > 300) memo.clear(); memo.set(mk, { t: Date.now(), v: out });
      }
      return res.status(200).json(out);
    }
    const v = await validate(key, addr);
    if (!v.verified) return res.status(200).json({ ok: true, mode, live: true, addr, formatted: v.formatted, verified: false });
    const r = await route(key, SHOP.address, v.formatted);
    return res.status(200).json({ ok: true, mode, live: true, shop: SHOP.label, addr, formatted: v.formatted, verified: true, miles: r.miles, minutes: r.minutes, polyline: r.polyline, radius: SHOP.radius, inside: r.miles <= SHOP.radius });
  } catch (e) {
    return res.status(200).json({ ok: false, reason: 'lookup' });
  }
};
module.exports.CAPS = CAPS;
