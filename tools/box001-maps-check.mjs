// node tools/box001-maps-check.mjs · BOX-001 step 2 (Dec 21 2026) · shared count in the file store since Dec 22 2026
// Runs api/maps-quote.js, api/maps-twist.js and api/google-pro-suite.js against a stand-in for fetch and for the store
// (tools/store-stand-in.js). The clock is held at noon Pacific on Dec 22 2026. No network, no Google call, no send, $0.
// It proves: a bad input answers 400 and spends 0 units · the daily caps hold, alone and shared across instances ·
// a cap, a missing key, no store, a store outage or a Google error answers with a labeled example · 24.99 miles is in a
// 25.0-mile zone and 25.01 is not · typing spends 0 places units and a pick spends exactly 1 · maps-quote takes the same fields by POST body as by GET query ·
// nothing a visitor types reaches a log or the counter store.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { readdirSync } from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { standIn, TOKEN } = require('./store-stand-in.js');
const NOON = Date.UTC(2026, 11, 22, 20, 0, 0), T0 = performance.now();   // noon Pacific, Dec 22 2026: every room is at its daily cap
Date.now = () => NOON + (performance.now() - T0);
const DAY = '2026-12-22';
const SESSION = 'b1f0c2a4-7d3e-4c1a-9a55-0e2f6c7d8a91';
const SECRET_NAME = 'Zebrafinch Roofing', SECRET_ADDR = '742 Evergreen Terrace, Springfield, IL';

let S = null, calls = {}, opt = {}, seen = {};
const logged = [], kvBodies = [];
for (const k of ['log', 'info', 'warn', 'error', 'debug']) console[k] = (...a) => { logged.push(a.map(String).join(' ')); };
const say = (s) => process.stdout.write(s + '\n');

function world(o) {
  opt = Object.assign({ kv: 'ok', google: 'ok', meters: 22853 }, o || {});
  S = standIn({ mode: opt.kv }); S.seed({ v: 1, id: 'seeded', from: '2026-11-30', month: DAY.slice(0, 7), day: DAY, seq: 0, used: {}, today: {}, proof: DAY });
  calls = { kv: 0, trafficRoutes: 0, validate: 0, routes: 0, autocomplete: 0, details: 0, geocode: 0, solar: 0, matrix: 0, timezone: 0, googleWeather: 0, aerial: 0, other: 0 };
  seen = { route: null, autocomplete: null, detailsUrl: '', detailsMask: '' };
  process.env.BLOB_READ_WRITE_TOKEN = TOKEN; process.env.GOOGLE_MAPS_SERVER_KEY = 'test-key-not-real';
  if (opt.noKey) delete process.env.GOOGLE_MAPS_SERVER_KEY;
  if (opt.noStore) delete process.env.BLOB_READ_WRITE_TOKEN;
}
const google = () => Object.keys(calls).filter((k) => k !== 'kv' && k !== 'trafficRoutes').reduce((n, k) => n + calls[k], 0);
// Units set aside in the store today. A server sets a small block aside at a time, so this can sit a little above what it
// has spent so far and can never sit below it.
const unit = (k) => S.doc().today[k] || 0;
const Q = (k) => unit('q.' + k), T = (k) => unit('t.' + k), P = (k) => unit('p.' + k);
const put = (k, v) => { const d = S.doc(); d.today[k] = v; S.seed(d); };
const setQ = (k, v) => put('q.' + k, v), setT = (k, v) => put('t.' + k, v), setP = (k, v) => put('p.' + k, v);
const none = () => Object.keys(S.doc().today).length === 0;
const units = () => JSON.stringify(S.doc().today);
const J = (o) => ({ ok: true, status: 200, json: async () => o });
const DOWN = { ok: false, status: 500, json: async () => ({}) };

globalThis.fetch = async (url, init = {}) => {
  url = String(url); const body = typeof init.body === 'string' ? init.body : '';
  if (S.is(url)) { calls.kv++; kvBodies.push(url + ' ' + body); return S.fetch(url, init); }
  if (url.includes('addressvalidation.googleapis.com')) {
    calls.validate++; if (opt.google === 'down') return DOWN;
    if (opt.google === 'stall') return new Promise((_, no) => { if (init.signal) init.signal.addEventListener('abort', () => no(new Error('aborted'))); });
    const addr = JSON.parse(body).address.addressLines[0];
    return J({ result: { verdict: { addressComplete: !/nowhere/i.test(addr) }, address: { formattedAddress: addr + ', USA' } } });
  }
  if (url.includes('directions/v2:computeRoutes')) {
    calls.routes++; seen.route = JSON.parse(body); if (seen.route.routingPreference === 'TRAFFIC_AWARE') calls.trafficRoutes++; if (opt.google === 'down' || opt.routeDown) return DOWN;
    if (opt.google === 'stall') return new Promise((_, no) => { if (init.signal) init.signal.addEventListener('abort', () => no(new Error('aborted'))); });
    if (seen.route.intermediates) return J({ routes: [{ duration: '6000s', staticDuration: '5400s', legs: [1, 2, 3].map((i) => ({ distanceMeters: 16093 * i, duration: 900 * i + 's' })), travelAdvisory: { tollInfo: { estimatedPrice: [{ currencyCode: 'USD', units: '4', nanos: 100000000 }] } } }] });
    const x = { distanceMeters: opt.meters, duration: '1140s', polyline: { encodedPolyline: 'abc' } };
    if (String((init.headers || {})['X-Goog-FieldMask']).includes('staticDuration')) x.staticDuration = '1020s';
    return J({ routes: [x] });
  }
  if (url.includes('places:autocomplete')) {
    calls.autocomplete++; seen.autocomplete = JSON.parse(body); if (opt.google === 'down') return DOWN;
    return J({ suggestions: [1, 2, 3, 4, 5, 6, 7].map((i) => ({ placePrediction: { placeId: 'ChIJexample_place-' + i + 'AAAA', text: { text: 'Example Roofing ' + i + ', Milwaukee, WI, USA' },
      structuredFormat: { mainText: { text: 'Example Roofing ' + i }, secondaryText: { text: 'Milwaukee, WI, USA' } }, types: ['roofing_contractor', 'point_of_interest', 'establishment'] } })) });
  }
  if (url.includes('places.googleapis.com/v1/places/')) {
    calls.details++; seen.detailsUrl = url; seen.detailsMask = (init.headers || {})['X-Goog-FieldMask'] || ''; if (opt.google === 'down') return DOWN;
    return J({ id: 'ChIJexample', formattedAddress: '2100 N Example Ave, Milwaukee, WI 53202, USA', location: { latitude: 43.05, longitude: -87.9 } });
  }
  if (url.includes('/geocode/json')) { calls.geocode++; if (opt.google === 'down') return DOWN; return J({ results: [{ geometry: { location: { lat: 43.04, lng: -87.91 } }, formatted_address: 'Geocoded Address, WI, USA' }] }); }
  if (url.includes('solar.googleapis.com')) { calls.solar++; if (opt.google === 'down') return DOWN; return J({ name: 'buildings/ChIJexample_building', center: { latitude: 43.05, longitude: -87.9 },   // the building's outline box holds the picked point (43.05, -87.9)
    boundingBox: { sw: { latitude: 43.0499, longitude: -87.9001 }, ne: { latitude: 43.0501, longitude: -87.8999 } }, imageryDate: { year: 2024, month: 6, day: 1 },
    solarPotential: { wholeRoofStats: { areaMeters2: 250 }, roofSegmentStats: [{ pitchDegrees: 26.5, stats: { areaMeters2: 120 } }], maxSunshineHoursPerYear: 1500, maxArrayPanelsCount: 30, solarPanelConfigs: [{ panelsCount: 30 }] } }); }
  if (url.includes('computeRouteMatrix')) {
    calls.matrix++; if (opt.google === 'down') return DOWN;
    return J(JSON.parse(body).destinations.map((d, i) => ({ originIndex: 0, destinationIndex: i, condition: 'ROUTE_EXISTS', distanceMeters: 8000 * (i + 1), duration: 600 * (i + 1) + 's' })));
  }
  if (url.includes('/timezone/json')) { calls.timezone++; return J({ timeZoneId: 'America/Chicago' }); }
  if (url.includes('weather.googleapis.com')) { calls.googleWeather++; return DOWN; }
  if (url.includes('aerialview.googleapis.com')) { calls.aerial++; return DOWN; }
  if (url.includes('api.weather.gov')) return DOWN;   // the free weather backup, not a Google call
  calls.other++; return DOWN;
};

function load(name) { const id = require.resolve(path.join(ROOT, 'api', name)); delete require.cache[id]; return require(id); }
function call(handler, o) {
  o = Object.assign({ method: 'GET', query: {}, ip: '203.0.113.7', origin: 'https://aivoiceagency.ai' }, o);
  return new Promise((resolve) => {
    const res = { statusCode: 200, headers: {}, setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, status(c) { this.statusCode = c; return this; },
      json(b) { resolve({ status: this.statusCode, body: b, headers: this.headers }); },
      end(s) { resolve({ status: this.statusCode, body: s ? JSON.parse(s) : null, headers: this.headers }); } };
    const req = { method: o.method, url: o.url || '/', query: o.query, body: o.body, headers: { origin: o.origin, 'x-forwarded-for': o.ip } };
    Promise.resolve().then(() => handler(req, res)).catch((e) => resolve({ status: 0, body: { thrown: String(e && e.message) }, headers: {} }));
  });
}
const zone = (h, q, o) => call(h, Object.assign({ query: Object.assign({ mode: 'zone' }, q) }, o));
const post = (h, body, o) => call(h, Object.assign({ method: 'POST', body }, o));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

let pass = 0, fail = 0;
function check(name, cond, detail) { if (cond) { pass++; say('PASS  ' + name); } else { fail++; say('FAIL  ' + name + (detail !== undefined ? '  ->  ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : '')); } }

// ───────────────────────── api/maps-quote.js ─────────────────────────
say('— api/maps-quote.js');
{
  world(); const h = load('maps-quote.js'); const out = [];
  for (const q of [{ addr: '<script>alert(1)</script>' }, { addr: 'x'.repeat(121) }, {}, { addr: ['a st', 'b st'] }, { addr: '12 Main St, Racine, WI', shop: 'bad{shop}' }, { addr: '!!!' }]) out.push((await zone(h, q)).status);
  out.push((await call(h, { query: { mode: 'trip', from: 'MKE Airport' } })).status);
  check('quote · 7 bad inputs answer 400', out.every((s) => s === 400), out);
  check('quote · bad inputs spend 0 units and make 0 calls', calls.kv === 0 && google() === 0 && none(), calls);
}
{
  world(); const h = load('maps-quote.js');
  const a = (await zone(h, { preset: 'brookfield' })).body, b = (await zone(h, { preset: 'madison' })).body;
  check('zone preset · 0 fetch calls of any kind', calls.kv === 0 && google() === 0, calls);
  check('zone preset · example:true + label "Typical example"', a.ok === true && a.live === false && a.example === true && a.label === 'Typical example' && a.exampleLabel === 'Typical example', a);
  check('zone preset · new fields (milesText, timeLabel, zoneLabel, rule, line)', a.milesText === '15.0' && a.traffic === false && a.timeLabel === 'typical drive time' && a.inside === true && a.zoneLabel === 'Inside Priority Service Zone' && a.ruleChip === 'Book the Next Open Time' && /next open time/.test(a.rule) && a.line === '15.0 miles · 21 mins typical drive time · Inside Priority Service Zone', a);
  check('zone preset · older fields kept (shop, addr, formatted, verified, miles, minutes, radius)', a.shop === 'Milwaukee, WI' && a.addr === 'Brookfield, WI' && a.formatted === 'Brookfield, WI' && a.verified === true && a.miles === 15 && a.minutes === 21 && a.radius === 25, a);
  check('zone preset · Madison reads "Outside the zone" with the rule line', b.inside === false && b.zoneLabel === 'Outside the zone' && b.ruleChip === 'Take a Message' && /Live Transfer/.test(b.rule), b);
  const c = (await zone(h, { preset: 'constructor', addr: '' })).status;
  check('zone preset · an unknown preset name is not treated as a preset', c === 400, c);
}
{
  world(); const h = load('maps-quote.js');
  const r = await zone(h, { addr: SECRET_ADDR }); const a = r.body;
  check('typed zone, demo shop · 1 address check + 1 route', calls.validate === 1 && calls.routes === 1 && google() === 2, calls);
  check('typed zone, demo shop · units: routes 1, validate 1, traffic 1', Q('routes') === 1 && Q('validate') === 1 && Q('traffic') === 1, S.doc().today);
  check('typed zone · miles to one decimal (14.2)', a.miles === 14.2 && a.milesText === '14.2', a);
  check('typed zone · traffic:true reads "in current traffic"', a.live === true && a.example === false && a.traffic === true && a.timeLabel === 'in current traffic' && a.typical === 17 && seen.route.routingPreference === 'TRAFFIC_AWARE', a);
  check('typed zone · line reads as the blueprint line', a.line === '14.2 miles · 19 mins in current traffic · Inside Priority Service Zone', a.line);
  check('typed zone · measured from the demo shop', seen.route.origin.address === 'Milwaukee, WI 53202' && a.shop === 'Milwaukee, WI' && a.shopCustom === false, seen.route.origin);
  const before = google(); const again = (await zone(h, { addr: SECRET_ADDR })).body;
  check('typed zone · the same check within 10 minutes is answered from memory at 0 calls', again.cached === true && google() === before && Q('routes') === 1, calls);
}
{
  world(); const h = load('maps-quote.js');
  const a = (await zone(h, { addr: '12 Main St, Racine, WI', shop: '500 W Shop Rd, Waukesha, WI' })).body;
  check('typed zone, own shop · 2 address checks + 1 route', calls.validate === 2 && calls.routes === 1, calls);
  check('typed zone, own shop · units: validate 2, routes 1, traffic 1', Q('validate') === 2 && Q('routes') === 1 && Q('traffic') === 1, S.doc().today);
  check('typed zone, own shop · measured from that shop', seen.route.origin.address === '500 W Shop Rd, Waukesha, WI, USA' && a.shopCustom === true && a.shopVerified === true && a.shop === '500 W Shop Rd, Waukesha, WI, USA', a);
  world(); const h2 = load('maps-quote.js');
  const b = (await zone(h2, { addr: '12 Main St, Racine, WI', shop: 'Nowhere Lane' })).body;
  check('typed zone, shop not verified · says so, asks no route', b.shopVerified === false && calls.routes === 0, b);
  const kv = calls.kv, c = (await zone(h2, { addr: '14 Main St, Racine, WI', shop: '500 W Shop Rd, Waukesha, WI' })).body;
  check('  ...and the traffic unit it did not need is still there for the next check', c.live === true && c.traffic === true && Q('traffic') === 1 && calls.kv > kv, S.doc().today);
}
{
  world(); setQ('traffic', 150); const h = load('maps-quote.js');
  const a = (await zone(h, { addr: '12 Main St, Racine, WI' })).body;
  check('traffic cap used up · traffic:false reads "typical drive time"', a.live === true && a.traffic === false && a.timeLabel === 'typical drive time' && a.typical === undefined && seen.route.routingPreference === 'TRAFFIC_UNAWARE' && Q('traffic') === 150, a);
  world({ meters: 48280 }); const h2 = load('maps-quote.js');
  const b = (await zone(h2, { addr: '900 Far Rd, Sheboygan, WI' })).body;
  check('typed zone · 30.0 miles reads "Outside the zone"', b.miles === 30 && b.milesText === '30.0' && b.inside === false && b.zoneLabel === 'Outside the zone', b);
}
{
  world(); setQ('validate', 160); const h = load('maps-quote.js');
  const r = await zone(h, { addr: '12 Main St, Racine, WI' });
  check('address cap hit · 200 with example:true + "Typical example" + a built-in example', r.status === 200 && r.body.ok === false && r.body.reason === 'rate' && r.body.limit === 'day' && r.body.example === true && r.body.label === 'Typical example' && r.body.fallback && r.body.fallback.zoneLabel === 'Inside Priority Service Zone', r);
  check('address cap hit · 0 Google calls and no route unit used up', google() === 0 && Q('routes') === 0 && Q('validate') === 160, S.doc().today);
  world(); setQ('validate', 159); const h2 = load('maps-quote.js');
  const b = await zone(h2, { addr: '12 Main St, Racine, WI', shop: '500 W Shop Rd, Waukesha, WI' });
  check('own-shop check needs 2 address units · with 1 left it shows the example and spends nothing', b.body.example === true && google() === 0 && Q('validate') === 159 && Q('routes') === 0, S.doc().today);
  world(); setQ('routes', 300); const h3 = load('maps-quote.js');
  const c = await call(h3, { query: { mode: 'trip', traffic: '1', from: 'MKE Airport', to: 'Lake Geneva, WI' } });
  check('route cap hit (trip) · example:true, reason "rate" for the live dock, 0 Google calls', c.status === 200 && c.body.ok === false && c.body.reason === 'rate' && c.body.example === true && c.body.fallback.quote.total > 0 && google() === 0, c);
}
{
  world({ noKey: true }); const h = load('maps-quote.js');
  const r = await zone(h, { addr: '12 Main St, Racine, WI' });
  check('no key · example:true, reason "presets-only", 0 fetch calls', r.status === 200 && r.body.reason === 'presets-only' && r.body.example === true && r.body.label === 'Typical example' && calls.kv === 0 && google() === 0, r);
  world({ kv: 'down' }); const h2 = load('maps-quote.js');
  const a = await zone(h2, { addr: '12 Main St, Racine, WI' });
  const g1 = google();
  world({ kv: 'throw' }); const h3 = load('maps-quote.js');
  const b = await zone(h3, { addr: '12 Main St, Racine, WI' });
  check('counter store down (500 or unreachable) · example:true, 0 Google calls', a.body.example === true && b.body.example === true && g1 === 0 && google() === 0, [a.body.reason, b.body.reason]);
  world({ noStore: true }); const h4 = load('maps-quote.js');
  const c = await zone(h4, { addr: '12 Main St, Racine, WI' });
  check('no counter store set up · example:true, 0 Google calls (no count kept in memory any more)', c.body.example === true && c.body.live === false && c.body.label === 'Typical example' && calls.kv === 0 && google() === 0, c.body);
  const off = (await call(h4, { query: { config: '1' } })).body;
  check('  ...and the read-back says sharedCounter false', off.sharedCounter === false && off.counterState === 'off', off);
  world({ google: 'stall' }); const hs = load('maps-quote.js'); const ts = performance.now();
  const [s1, s2] = await Promise.all([post(hs, { from: '1 A St, Milwaukee, WI', to: '2 B St, Racine, WI' }, { ip: '10.7.0.1' }), zone(hs, { addr: '3 C St, Racine, WI' })]); const took = (performance.now() - ts) / 1000;
  check('Google never answers · a trip and an address check both end inside 7 seconds (' + took.toFixed(1) + ') with nothing called live', took > 5 && took < 7 && calls.routes === 1 && calls.validate >= 1 && s1.body.live !== true && s2.body.live !== true && s2.body.mode !== 'live', [s1.status, s1.body, s2.status, s2.body]);
  world({ routeDown: true }); const h5 = load('maps-quote.js');
  const d = await zone(h5, { addr: '12 Main St, Racine, WI' });
  check('Google error · example:true, reason "lookup"', d.status === 200 && d.body.ok === false && d.body.reason === 'lookup' && d.body.example === true && d.body.label === 'Typical example', d);
}
{
  world(); const h = load('maps-quote.js');
  const c = (await call(h, { query: { config: '1' } })).body;
  check('config read-back · sharedCounter true, on one plain read of the count file and no write', c.sharedCounter === true && c.counterState === 'ok' && calls.kv === 1 && S.log.writes === 0 && none(), c);
  await call(h, { query: { config: '1' } }); check('  ...and asking again within a minute makes no store call', calls.kv === 1, calls.kv);
  { world({ kv: 'down' }); const x = (await call(load('maps-quote.js'), { query: { config: '1' } })).body; world(); S.files.clear(); const y = (await call(load('maps-quote.js'), { query: { config: '1' } })).body;
    check('  ...a store that is down, or has no count file yet, reads sharedCounter false', x.sharedCounter === false && x.counterState === 'retry' && x.ok === true && y.sharedCounter === false && y.counterState === 'new' && S.log.writes === 0, [x.counterState, y.counterState]); world(); }
  check('config read-back · caps routes 300, validate 160, traffic 150', c.ok === true && c.live === true && c.caps.routes === 300 && c.caps.validate === 160 && c.caps.traffic === 150 && Object.keys(c.caps).length === 3, c.caps);
  check('exported caps unchanged · routes 300, validate 160', h.CAPS.routes === 300 && h.CAPS.validate === 160, h.CAPS);
  const t = (await call(h, { query: { mode: 'trip', traffic: '1', from: 'MKE Airport, Milwaukee, WI', to: 'Lake Geneva, WI' } })).body;
  check('trip mode by GET (live dock contract) · ok, live, whole miles, minutes, traffic, typical, polyline, quote.total', t.ok === true && t.live === true && t.miles === 14 && t.minutes === 19 && t.traffic === true && t.typical === 17 && t.polyline === 'abc' && t.quote.total === 116, t);
  check('trip mode · units: routes 1, traffic 1, validate 0', Q('routes') === 1 && Q('traffic') === 1 && Q('validate') === 0, S.doc().today);
  const p = (await call(h, { query: { mode: 'trip', from: '43.0389,-87.9065', to: '43.4253,-88.1834' } })).body;
  check('trip mode · a phone location point still passes the input check', p.ok === true && p.live === true && seen.route.origin.location.latLng.latitude === 43.0389, p);
  const o = await zone(h, { addr: '12 Main St, Racine, WI' }, { origin: 'https://example.com' });
  check('other site · 403, no Google call for it', o.status === 403 && o.body.reason === 'origin', o);
}
{
  world(); const h = load('maps-quote.js'); const st = [];
  for (let i = 0; i < 16; i++) st.push((await zone(h, { addr: (100 + i) + ' Main St, Racine, WI' }, { ip: '198.51.100.9' })).status);
  check('visitor guard · 15 live checks an hour, the 16th answers 429', st.slice(0, 15).every((s) => s === 200) && st[15] === 429 && calls.routes === 15 && Q('routes') >= 15, st);
}
{
  world(); const A = load('maps-quote.js'), B = load('maps-quote.js'); let live = 0;
  for (let i = 0; i < 400; i++) { const r = await zone(i % 2 ? A : B, { addr: (1000 + i) + ' Oak St, Kenosha, WI' }, { ip: '10.0.' + (i % 250) + '.' + (i % 199) }); if (r.body.live) live++; }
  check('two instances, one shared count · exactly 160 address checks go live out of 400, then examples', live === 160 && Q('validate') === 160 && calls.validate === 160 && calls.routes === 160, { live, v: Q('validate'), r: calls.routes });
  check('live-traffic routes stay inside 150 of them (' + calls.trafficRoutes + ' asked)', Q('traffic') <= 150 && calls.trafficRoutes <= 150 && calls.trafficRoutes >= 130, { set: Q('traffic'), asked: calls.trafficRoutes });
}
// The zone line is decided on the raw distance, before any rounding (Dec 22 2026)
{
  const at = async (meters) => { world({ meters }); const h = load('maps-quote.js'); return (await zone(h, { addr: '12 Main St, Racine, WI' })).body; };
  const M = 1609.344, a = await at(Math.floor(24.99 * M)), b = await at(Math.ceil(25.01 * M));
  check('24.99 miles · inside the 25.0-mile zone, books', a.inside === true && a.zoneLabel === 'Inside Priority Service Zone' && a.ruleChip === 'Book the Next Open Time', a);
  check('25.01 miles · outside, and the rule line names the Live Transfer', b.inside === false && b.zoneLabel === 'Outside the zone' && /Live Transfer/.test(b.rule), b);
  const c = await at(40233), d = await at(40234);   // 24.99963 and 25.00025 miles: one meter apart, across the line
  check('one meter apart across the line (24.9996 and 25.0002 miles) · inside, then outside', c.inside === true && c.milesText === '25.0' && d.inside === false && d.milesText === '25.1', [c.milesText, c.inside, d.milesText, d.inside]);
  // the trip answer is what the phone's live check reads: whole miles for the screen, the zone from the raw distance
  const trip = async (meters) => { world({ meters }); const h = load('maps-quote.js'); return (await call(h, { query: { mode: 'trip', from: 'Milwaukee, WI 53202', to: '12 Main St, Racine, WI' } })).body; };
  const t1 = await trip(Math.floor(24.99 * M)), t2 = await trip(Math.ceil(25.01 * M)), t3 = await trip(40233), t4 = await trip(40234);
  check('trip answer · 24.99 and 25.01 both show 25 miles, inZone tells them apart (true, false), and so does one meter', t1.miles === 25 && t2.miles === 25 && t1.inZone === true && t2.inZone === false && t3.inZone === true && t4.inZone === false, [t1, t2]);
}
// POST body = the same fields as the GET query (so a typed address never sits in a URL)
{
  world(); const g = load('maps-quote.js'); const viaGet = (await zone(g, { addr: SECRET_ADDR, shop: '500 W Shop Rd, Waukesha, WI' })).body; const getCalls = JSON.stringify(calls), getKv = units();
  world(); const h = load('maps-quote.js'); const r = await post(h, { mode: 'zone', addr: SECRET_ADDR, shop: '500 W Shop Rd, Waukesha, WI' }, { query: {} });
  check('POST zone · the same answer as GET, field for field', r.status === 200 && same(r.body, viaGet), r.body);
  check('POST zone · the same calls and the same units as GET', JSON.stringify(calls) === getCalls && units() === getKv && Q('validate') === 2 && Q('routes') === 1, { calls, units: units() });
  const s = await post(h, JSON.stringify({ mode: 'zone', addr: '77 String Body Rd, Racine, WI' }));
  check('POST zone · a JSON body sent as text is read the same way', s.status === 200 && s.body.live === true && s.body.milesText === '14.2', s.body);
}
{
  world(); const h = load('maps-quote.js'); const st = [];
  for (const b of [{ mode: 'zone', addr: '<img src=x>' }, { mode: 'zone', addr: 'x'.repeat(121) }, { mode: 'zone' }, { mode: 'zone', addr: 12345 }, { mode: 'zone', addr: { a: 1 } }, { mode: 'zone', addr: '12 Main St', shop: ['x'] },
    { mode: 'trip', from: 'MKE Airport' }, ['zone'], 'not json {', null]) st.push((await post(h, b)).status);
  check('POST · 10 bad bodies answer 400', st.every((x) => x === 400), st);
  check('POST · bad bodies spend 0 units and make 0 calls', calls.kv === 0 && google() === 0 && none(), calls);
  const p = await post(h, { mode: 'zone', preset: 'waukesha' });
  check('POST preset · the built-in example at 0 calls', p.status === 200 && p.body.example === true && p.body.addr === 'Waukesha, WI' && p.body.milesText === '19.0' && calls.kv === 0 && google() === 0, p.body);
  const t = (await post(h, { mode: 'trip', traffic: true, from: 'MKE Airport, Milwaukee, WI', to: 'Lake Geneva, WI' })).body;
  check('POST trip with traffic:true · live answer, units routes 1 + traffic 1', t.ok === true && t.live === true && t.traffic === true && t.miles === 14 && t.quote.total === 116 && Q('routes') === 1 && Q('traffic') === 1, t);
  const t2 = (await post(h, { mode: 'trip', traffic: false, from: 'MKE Airport, Milwaukee, WI', to: 'Kenosha, WI' })).body;
  check('POST trip with traffic:false · no traffic unit taken', t2.live === true && t2.traffic === undefined && Q('traffic') === 1 && seen.route.routingPreference === 'TRAFFIC_UNAWARE', t2);
  world(); setQ('validate', 160); const h2 = load('maps-quote.js');
  const c = await post(h2, { mode: 'zone', addr: '12 Main St, Racine, WI' });
  check('POST at the address cap · example:true + "Typical example", 0 Google calls', c.status === 200 && c.body.example === true && c.body.label === 'Typical example' && google() === 0, c.body);
  const o = await post(h2, { mode: 'zone', addr: '12 Main St, Racine, WI' }, { origin: 'https://example.com' });
  check('POST from another site · 403', o.status === 403, o);
}
{
  world(); const h = load('maps-quote.js');
  const a = await call(h, { method: 'OPTIONS', origin: 'https://ai100x.ai' }), b = await call(h, { method: 'OPTIONS', origin: 'https://example.com' }), c = await call(h, { method: 'OPTIONS', origin: 'https://www.aichauffeur.ai' });
  check('preflight from our sites · allows POST and Content-Type', a.status === 204 && a.headers['access-control-allow-origin'] === 'https://ai100x.ai' && /POST/.test(a.headers['access-control-allow-methods']) && a.headers['access-control-allow-headers'] === 'Content-Type' && c.headers['access-control-allow-origin'] === 'https://www.aichauffeur.ai' && /POST/.test(c.headers['access-control-allow-methods']), a.headers);
  check('preflight from another site · no allow-origin, no POST, no Content-Type', b.status === 204 && !b.headers['access-control-allow-origin'] && !/POST/.test(b.headers['access-control-allow-methods'] || '') && !b.headers['access-control-allow-headers'], b.headers);
  const d = await call(h, { method: 'PUT' }), e = await call(h, { method: 'DELETE' });
  check('any other method · 405', d.status === 405 && e.status === 405, [d.status, e.status]);
}

// ───────────────────────── api/maps-twist.js ─────────────────────────
say('— api/maps-twist.js');
{
  world(); const h = load('maps-twist.js'); const st = [];
  for (const b of [
    { action: 'places', mode: 'suggest', input: 'z', session: SESSION }, { action: 'places', mode: 'suggest', input: 'ze' }, { action: 'places', mode: 'suggest', input: 'ze', session: 'short' },
    { action: 'places', mode: 'suggest', input: 'x'.repeat(81), session: SESSION }, { action: 'places', mode: 'pick', placeId: 'bad id!', session: SESSION }, { action: 'places', mode: 'pick', placeId: 'ChIJexample_place-1AAAA' },
    { action: 'places', mode: 'other', input: 'Zed Heating' }, { action: 'places', input: '<b>Zed Heating</b>' }, { action: 'places', input: 12345 }, { action: 'places' },
    { action: 'solar', lat: 999, lng: -87.9 }, { action: 'solar', lat: 'north', lng: 'west' }, { action: 'solar', address: 'x'.repeat(121) }, { action: 'matrix', group: 'nope', address: 'Racine, WI' },
    { action: 'matrix', preset: { a: 1 } }, { input: 'no action' }, ['places'], { action: 'unknown' }
  ]) st.push((await post(h, b)).status);
  check('twist · 18 bad inputs answer 400', st.every((s) => s === 400), st);
  check('twist · bad inputs spend 0 units and make 0 calls', calls.kv === 0 && google() === 0 && none(), calls);
}
{
  world(); const h = load('maps-twist.js');
  const a = (await post(h, { action: 'places', mode: 'suggest', input: SECRET_NAME.slice(0, 2), session: SESSION })).body;
  check('suggest · 1 autocomplete request carrying the session token, 0 Place Details', calls.autocomplete === 1 && calls.details === 0 && seen.autocomplete.sessionToken === SESSION && seen.autocomplete.input === 'Ze', calls);
  check('suggest · asks Google for 0 Place Details; the 6 typing requests a visit may make are set aside in one store write', calls.details === 0 && T('suggest') === 6 && T('places') === 1, S.doc().today);
  const kvAfterTyping = calls.kv;
  check('suggest · at most 5 suggestions as { placeId, text, secondary }', a.ok === true && a.live === true && a.suggestions.length === 5 && a.suggestions.every((s) => s.placeId && s.text && typeof s.secondary === 'string'), a);
  check('suggest · each carries the kind of business and the roof flag, at no extra call', a.suggestions[0].category === 'Roofing contractor' && a.suggestions[0].roofCheck === true && a.left === 5, a.suggestions[0]);
  const p = (await post(h, { action: 'places', mode: 'pick', placeId: a.suggestions[0].placeId, session: SESSION })).body;
  check('pick · exactly 1 Place Details call, 0 more autocomplete', calls.details === 1 && calls.autocomplete === 1 && google() === 2, calls);
  check('pick · exactly 1 places cap unit, the one set aside while typing (0 more store calls)', T('places') === 1 && T('suggest') === 6 && calls.kv === kvAfterTyping, S.doc().today);
  check('pick · same session token on the Place Details call', seen.detailsUrl.includes('sessionToken=' + SESSION) && seen.detailsUrl.includes(a.suggestions[0].placeId), seen.detailsUrl);
  check('pick · Essentials fields only (id, formattedAddress, location)', seen.detailsMask === 'id,formattedAddress,location', seen.detailsMask);
  check('pick · answer: address, city, state, lat, lng, placeId', p.ok === true && p.live === true && p.example === false && p.address === '2100 N Example Ave, Milwaukee, WI 53202, USA' && p.city === 'Milwaukee' && p.state === 'WI' && p.lat === 43.05 && p.lng === -87.9 && p.placeId === a.suggestions[0].placeId, p);
}
{
  world(); const h = load('maps-twist.js');
  const a = (await post(h, { action: 'places', input: SECRET_NAME + ' Milwaukee' })).body;
  check('older typed-name lookup still works · same shape (shopName, address, category, lat, lng)', a.ok === true && a.mode === 'live' && a.live === true && a.example === false && a.shopName === 'Example Roofing 1' && a.address && a.category === 'Roofing contractor' && a.lat === 43.05 && a.lng === -87.9, a);
  check('older typed-name lookup · 1 autocomplete + 1 Place Details · units: places 1, typing block 6', calls.autocomplete === 1 && calls.details === 1 && T('places') === 1 && T('suggest') === 6 && !('sessionToken' in seen.autocomplete), calls);
}
{
  world(); const h = load('maps-twist.js');
  const a = (await post(h, { action: 'solar', lat: 43.05, lng: -87.9 })).body;
  check('solar with lat/lng · 0 geocode calls, 1 roof call, 1 solar unit', calls.geocode === 0 && calls.solar === 1 && google() === 1 && T('solar') === 1, calls);
  check('solar with lat/lng · live roof answer', a.ok === true && a.live === true && a.roofSqFt === 2691 && a.pitchLabel === '6/12' && a.sunshineHours === 1500 && a.maxPanels === 30 && a.lat === 43.05, a);
  const b = (await post(h, { action: 'solar', address: SECRET_ADDR })).body;
  check('solar with a typed address · still 1 geocode + 1 roof call', calls.geocode === 1 && calls.solar === 2 && b.live === true && T('solar') >= 2, calls);
  const c = (await post(h, { action: 'solar', preset: 'scottsdale' })).body;
  check('solar preset · example:true, place label kept, 0 calls', c.example === true && c.label === 'Tile-roof home · Scottsdale, AZ' && c.exampleLabel === 'Typical example' && calls.solar === 2, c);
}
{
  world(); setT('places', 250); const h = load('maps-twist.js');
  const a = (await post(h, { action: 'places', mode: 'pick', placeId: 'ChIJexample_place-1AAAA', session: SESSION })).body;
  const b = (await post(h, { action: 'places', input: 'Zed Heating Milwaukee' })).body;
  check('places cap hit (250) · pick and typed-name lookup answer example:true + "Typical example"', a.ok === true && a.example === true && a.live === false && a.label === 'Typical example' && b.example === true && b.mode === 'preset' && b.label === 'Typical example' && b.shopName === 'Zed Heating Milwaukee', [a, b]);
  check('places cap hit · 0 Google calls, breaker not used up', google() === 0 && T('places') === 250 && T('suggest') === 0, S.doc().today);
  world(); setT('suggest', 300); const h2 = load('maps-twist.js');
  const c = (await post(h2, { action: 'places', mode: 'suggest', input: 'ze', session: SESSION })).body;
  check('typing breaker hit (300) · example:true, no suggestions, 0 Google calls', c.ok === true && c.example === true && c.label === 'Typical example' && c.suggestions.length === 0 && google() === 0, c);
  world(); setT('solar', 150); const h3 = load('maps-twist.js');
  const d = (await post(h3, { action: 'solar', lat: 43.05, lng: -87.9 })).body;
  check('solar cap hit (150) · example:true, 0 Google calls', d.example === true && d.live === false && google() === 0, d);
}
{
  world(); const h = load('maps-twist.js'); const r = [];
  for (let i = 0; i < 7; i++) r.push((await post(h, { action: 'places', mode: 'suggest', input: 'zeb' + 'r'.repeat(i), session: SESSION })).body);
  check('typing guard · 6 requests a visit, the 7th is turned away at 0 calls', r.slice(0, 6).every((x) => x.live) && r[5].left === 0 && r[6].example === true && r[6].reason === 'budget' && calls.autocomplete === 6 && T('suggest') === 6, r.map((x) => x.reason || x.left));
}
{
  world(); const h = load('maps-twist.js');
  const a = (await post(h, { action: 'matrix', group: 'sewi', lat: 43.0389, lng: -87.9065 })).body;
  check('four-shop check (live dock contract) · ok, all[4] { name, miles, minutes }, lat, lng', a.ok === true && a.live === true && a.all.length === 4 && a.all[0].name === 'West Bend' && a.all[0].miles === '5.0' && a.all[0].minutes === 10 && a.lat === 43.039, a);
  check('four-shop check · 1 matrix call, 0 geocode, 4 matrix units (one element a shop, the way Google counts)', calls.matrix === 1 && calls.geocode === 0 && T('matrix') === 4, S.doc().today);
  const b = (await post(h, { action: 'matrix', address: SECRET_ADDR })).body;
  check('typed hub check · 1 geocode + 1 matrix + 1 time zone, closest and backup, 7 matrix units', b.live === true && b.closest.name === 'Milwaukee Hub' && b.backup && b.timeZoneId === 'America/Chicago' && calls.geocode === 1 && calls.matrix === 2 && calls.timezone === 1 && T('matrix') === 11, b);
  const c = (await post(h, { action: 'matrix', preset: 'phoenix' })).body;
  check('hub preset · example:true, place label kept', c.example === true && c.label === 'Phoenix-Scottsdale, AZ' && c.exampleLabel === 'Typical example' && c.closest.name === 'Scottsdale Hub', c);
  check('  ...and the address and time zone lookups that went with it are counted too', T('geocode') === 1 && T('timezone') === 1, S.doc().today);
  world(); setT('matrix', 45); const h2 = load('maps-twist.js');
  const d = (await post(h2, { action: 'matrix', group: 'sewi', lat: 43.2, lng: -88.0 })).body, e = (await post(h2, { action: 'matrix', address: 'Racine, WI' })).body;
  check('matrix cap hit (45) · dock gets reason "estimate" + example:true, hub check gets the example, 0 Google calls', d.ok === false && d.reason === 'estimate' && d.example === true && d.label === 'Typical example' && e.example === true && google() === 0, [d, e]);
}
{
  let live = 0;
  world(); setT('geocode', 160); const G = load('maps-twist.js'); const g1 = (await post(G, { action: 'solar', address: SECRET_ADDR }, { ip: '10.3.0.1' })).body, g2 = (await post(G, { action: 'solar', lat: 43.05, lng: -87.9 }, { ip: '10.3.0.1' })).body;
  check('address lookups used up (160) · a typed roof check shows the example, a picked one still goes live', g1.example === true && g2.live === true && calls.geocode === 0 && calls.solar === 1, [g1.example, g2.live]);
  world(); const V = load('maps-twist.js'); const mine = []; for (let i = 0; i < 5; i++) mine.push((await post(V, { action: 'matrix', address: (10 + i) + ' Main St, Racine, WI' }, { ip: '10.4.0.1' })).body.live === true);
  const other = (await post(V, { action: 'matrix', address: '99 Main St, Racine, WI' }, { ip: '10.4.0.2' })).body.live === true;
  check('one visitor may use 21 matrix elements a day · 3 hub checks go live, the 4th shows the example, the next visitor is live', JSON.stringify(mine) === '[true,true,true,false,false]' && other && calls.matrix === 4, { mine, other });
  { const M = 1609.344, near = globalThis.fetch, ms = [Math.floor(24.99 * M), Math.ceil(25.04 * M), Math.round(9.96 * M), Math.round(30 * M)]; world(); const Z = load('maps-twist.js');
    globalThis.fetch = async (u, i) => (String(u).includes('computeRouteMatrix') ? J(ms.map((m, k) => ({ originIndex: 0, destinationIndex: k, condition: 'ROUTE_EXISTS', distanceMeters: m, duration: '900s' }))) : near(u, i));
    const z = (await post(Z, { action: 'matrix', group: 'sewi', lat: 43.0389, lng: -87.9065 }, { ip: '10.5.0.1' })).body; globalThis.fetch = near;
    check('four-shop check · 24.99 inside, 25.04 outside and shown as 25.1, sorted on the raw miles', same(z.all.map((r) => [r.miles, r.inside]), [['10.0', true], ['25.0', true], ['25.1', false], ['30.0', false]]) && !z.all.some((r) => 'raw' in r), z.all); }
  world(); { const A = load('maps-twist.js'), B = load('maps-twist.js'); live = 0; for (let i = 0; i < 50; i++) { const r = await post(i % 2 ? A : B, { action: 'matrix', group: 'sewi', lat: 43 + i / 100, lng: -88 }, { ip: '10.1.0.' + i }); if (r.body.live) live++; } }
  check('two instances, one shared count · four-shop checks stop inside 45 elements (' + live + ' checks, ' + live * 4 + ' elements)', live * 4 <= 45 && live >= 9 && T('matrix') <= 45 && calls.matrix === live, { live, m: T('matrix') });
  world({ noStore: true }); const C = load('maps-twist.js'); live = 0;
  for (let i = 0; i < 5; i++) { const r = await post(C, { action: 'matrix', group: 'sewi', lat: 43 + i / 100, lng: -88 }, { ip: '10.2.0.' + i }); if (r.body.live) live++; }
  check('no counter store set up · 0 live, 0 Google calls', live === 0 && calls.kv === 0 && google() === 0, { live });
}
{ // Google leaves a zero out of its answer: the first hub or shop in the list then has no destinationIndex
  const near = globalThis.fetch; world(); const Z = load('maps-twist.js');
  globalThis.fetch = async (u, i) => (String(u).includes('computeRouteMatrix') ? J(JSON.parse(i.body).destinations.map((_, k) => Object.assign({ condition: 'ROUTE_EXISTS', distanceMeters: 8000 * (k + 1), duration: 600 * (k + 1) + 's' }, k ? { destinationIndex: k } : {}))) : near(u, i));
  const hub = (await post(Z, { action: 'matrix', address: 'Racine, WI' }, { ip: '10.6.0.1' })).body, shops = (await post(Z, { action: 'matrix', group: 'sewi', lat: 43.03, lng: -87.9 }, { ip: '10.6.0.2' })).body; globalThis.fetch = near;
  check('Google leaves out a zero index · both the hub check and the four-shop check stay live and name the first place', hub.live === true && !!hub.closest.name && hub.closest.miles === '5.0' && shops.live === true && shops.all.length === 4, [hub, shops.live]);
}
{
  world({ noKey: true }); const h = load('maps-twist.js');
  const a = (await post(h, { action: 'places', input: 'Zed Heating' })).body, b = (await post(h, { action: 'places', mode: 'suggest', input: 'ze', session: SESSION })).body,
    c = (await post(h, { action: 'places', mode: 'pick', placeId: 'ChIJexample_place-1AAAA', session: SESSION })).body, d = (await post(h, { action: 'solar', lat: 43.05, lng: -87.9 })).body;
  check('no key · every action answers example:true with 0 fetch calls', [a, b, c, d].every((x) => x.ok === true && x.example === true && x.live === false) && calls.kv === 0 && google() === 0, [a, b, c, d]);
  world({ kv: 'down' }); const h2 = load('maps-twist.js');
  const e = (await post(h2, { action: 'places', mode: 'pick', placeId: 'ChIJexample_place-1AAAA', session: SESSION })).body, f = (await post(h2, { action: 'places', mode: 'suggest', input: 'ze', session: SESSION })).body;
  check('counter store down · example:true, 0 Google calls', e.example === true && f.example === true && google() === 0, [e, f]);
  world({ noStore: true }); const h3 = load('maps-twist.js');
  const g = (await post(h3, { action: 'places', mode: 'pick', placeId: 'ChIJexample_place-1AAAA', session: SESSION })).body;
  check('no counter store set up · pick answers example:true, 0 Google calls', g.example === true && g.live === false && calls.kv === 0 && calls.details === 0, g);
  world({ google: 'down' }); const h4 = load('maps-twist.js');
  const i = (await post(h4, { action: 'places', mode: 'pick', placeId: 'ChIJexample_place-1AAAA', session: SESSION })).body, j = (await post(h4, { action: 'places', mode: 'suggest', input: 'ze', session: SESSION })).body;
  check('Google error · example:true + "Typical example"', i.example === true && i.label === 'Typical example' && j.example === true && j.suggestions.length === 0, [i, j]);
  world(); const h5 = load('maps-twist.js');
  const k = await post(h5, { action: 'places', mode: 'pick', placeId: 'ChIJexample_place-1AAAA', session: SESSION }, { origin: 'https://example.com' });
  check('other site · example only, 0 Google calls, 0 units', k.body.example === true && google() === 0 && T('places') === 0, k);
  const g2 = (await call(h5, { method: 'GET' })).body;
  check('read-back · caps places 250, matrix 45, solar 150 · typing breaker 300', g2.ok === true && g2.caps.places === 250 && g2.caps.matrix === 45 && g2.caps.solar === 150 && Object.keys(g2.caps).length === 3 && g2.breakers.suggest === 300, g2);
  check('read-back · sharedCounter true, matrix counted in elements', g2.sharedCounter === true && g2.matrixUnit === 'elements' && g2.helpers.geocode === 160 && g2.helpers.timezone === 45, g2);
}

// ───────────────────────── api/google-pro-suite.js ─────────────────────────
say('— api/google-pro-suite.js');
{
  const trip = { action: 'routes', garage: '1 Garage Rd, Racine, WI', pickup: 'MKE Airport', drop: 'Lake Geneva, WI' };
  world(); const h = load('google-pro-suite.js');
  const st = (await call(h, { method: 'GET', url: '/' })).body;
  check('status · sharedCounter true, caps weather 250, routes 30, aerial 150, speed 250', st.sharedCounter === true && st.caps.weather === 250 && st.caps.routes === 30 && st.caps.aerial === 150 && st.caps.speed === 250 && st.counterState === 'ok' && calls.kv === 1 && S.log.writes === 0, st);
  const odd = await post(h, { action: 'routes', preset: 'constructor' }), odd2 = await post(h, { action: 'weather', metro: 'constructor' });
  check('a preset or metro name that is not one of ours ("constructor") answers the example, no crash', odd.status === 200 && odd.body.example === true && odd2.status !== 0 && !odd2.body.thrown, [odd, odd2]);
  const a = (await post(h, trip)).body;
  check('toll and empty-mile check · 1 Google call, 1 unit', a.live === true && calls.routes === 1 && P('routes') === 1, a);
  check('tolls come as their own labeled estimate, marked as not in the fare', a.tollsUsd === 4.1 && a.tollsBasis === 'passenger-car estimate' && a.tollsInFare === false && /own line/.test(a.tollsNote) && !Object.keys(a).some((k) => !/^tolls/.test(k) && /usd|fare|price|quote/i.test(k)), a);
  const b = (await post(h, { action: 'routes', preset: 'chicago' })).body;
  check('the preset carries the same toll facts, at 0 calls', b.example === true && b.tollsInFare === false && b.tollsBasis === 'passenger-car estimate' && calls.routes === 1, b);
  setP('routes', 30); const h2 = load('google-pro-suite.js'); const n = calls.routes, c = (await post(h2, trip)).body;
  check('toll cap hit (30) · example:true, 0 more Google calls', c.example === true && c.live === false && calls.routes === n, c);
  for (const [name, o] of [['no store set up', { noStore: true }], ['store down', { kv: 'down' }], ['store unreachable', { kv: 'throw' }]]) {
    world(o); const x = load('google-pro-suite.js'); const r = (await post(x, trip)).body, v = (await post(x, { action: 'aerial', address: '1 Main St, Racine, WI' })).body, w = (await post(x, { action: 'weather', metro: 'milwaukee' })).body;
    check(name + ' · route, aerial and weather all answer without a Google call', r.example === true && v.example === true && w.source !== 'google' && calls.googleWeather === 0 && calls.routes === 0 && calls.aerial === 0, { r: r.mode, v: v.mode, w: w.source, calls });
  }
}

// ───────────────────────── privacy + function count ─────────────────────────
say('— privacy and function count');
{
  const typed = [SECRET_NAME, SECRET_ADDR, 'Zed Heating', 'Evergreen', 'Zebrafinch', 'Main St', 'Oak St', 'Shop Rd', SESSION, 'ChIJexample'];
  check('nothing was written to a log by either endpoint (' + logged.length + ' lines)', logged.length === 0, logged.slice(0, 3));
  const ADDRESS = /^https:\/\/(standin0store\.private\.blob\.vercel-storage\.com\/gcounters\/v1\/state\.json\?cache=0|vercel\.com\/api\/blob\/\?pathname=gcounters%2Fv1%2F(state|proof)\.json) /;
  const KEY = /^(q\.(routes|validate|traffic)|t\.(places|matrix|solar|suggest|geocode|timezone)|p\.(weather|routes|aerial|speed)|_w)$/;
  const onlyCounts = kvBodies.every((b) => { if (!ADDRESS.test(b)) return false; const t = b.slice(b.indexOf(' ') + 1); if (!t) return true;
    const j = JSON.parse(t); return ['used', 'today'].every((g) => Object.keys(j[g] || {}).every((k) => KEY.test(k) && Number.isInteger(j[g][k]))); });
  check('the counter store was sent counts only (' + kvBodies.length + ' requests · 0 with typed words, a session or a place id)', kvBodies.length > 100 && onlyCounts && !kvBodies.some((b) => typed.some((t) => b.includes(t))));
  const fns = readdirSync(path.join(ROOT, 'api')).filter((f) => f.endsWith('.js'));
  check('api/ still holds 12 function files', fns.length === 12, fns);
}
say('');
say(fail ? 'RESULT  ' + fail + ' FAILED, ' + pass + ' passed' : 'RESULT  all ' + pass + ' checks passed · 0 network calls · $0');
process.exit(fail ? 1 : 0);
