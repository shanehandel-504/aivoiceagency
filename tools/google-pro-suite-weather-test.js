// tools/google-pro-suite-weather-test.js · local test for the weather primary + $0 backup in api/google-pro-suite.js,
// plus the Box #2 pill aliases, the GET status (browserMaps / browserKey) and CORS.
// Plain Node 18+, no packages, no network: global fetch is mocked. Run: node tools/google-pro-suite-weather-test.js
'use strict';
const assert = require('assert');
const path = require('path');
const MOD = path.join(__dirname, '..', 'api', 'google-pro-suite.js');
// Since Dec 22 2026 a live lookup needs the shared count first (api/_maps/counter.js). This is its stand-in store.
const { standIn, TOKEN } = require('./store-stand-in.js');
const C = require('../api/_maps/counter.js');
let store = standIn(); process.env.BLOB_READ_WRITE_TOKEN = TOKEN;

function fresh() { delete require.cache[require.resolve(MOD)]; return require(MOD); }
function reply(status, body) { return Promise.resolve({ status, ok: status >= 200 && status < 300, json: async () => body }); }

const NWS_POINT = { properties: { gridId: 'MKX', gridX: 88, gridY: 65,
  forecastHourly: 'https://api.weather.gov/gridpoints/MKX/88,65/forecast/hourly',
  observationStations: 'https://api.weather.gov/gridpoints/MKX/88,65/stations',
  relativeLocation: { properties: { city: 'Milwaukee', state: 'WI' } } } };
const NWS_STATIONS = { features: [{ id: 'https://api.weather.gov/stations/KMKE' }] };
const NWS_OBS = { properties: { temperature: { value: -5, unitCode: 'wmoUnit:degC' }, textDescription: 'Light Snow',
  windChill: { value: -12, unitCode: 'wmoUnit:degC' }, windSpeed: { value: 20, unitCode: 'wmoUnit:km_h-1' }, windGust: { value: 56, unitCode: 'wmoUnit:km_h-1' } } };
const NWS_HOURLY = { properties: { periods: [1, 2, 3, 4, 5].map(i => ({ startTime: '2026-12-13T1' + i + ':00:00-06:00', temperature: 22 + i, temperatureUnit: 'F',
  shortForecast: 'Snow Showers', probabilityOfPrecipitation: { value: 40 + i } })) } };
const NWS_ALERTS = { features: ['Winter Storm Warning', 'Wind Chill Advisory', 'Special Weather Statement', 'Hazardous Weather Outlook']
  .map(e => ({ properties: { event: e, severity: 'Moderate', headline: e + ' issued for the area' } })) };
const GOOGLE_CUR = { temperature: { degrees: 30.4 }, feelsLikeTemperature: { degrees: 25 }, weatherCondition: { type: 'CLOUDY', description: { text: 'Cloudy' } },
  wind: { speed: { value: 8 }, gust: { value: 12 } } };

// Mock: mode controls Google ('ok' | '403') and NWS ('ok' | 'down' | '404'). Logs every call.
function mockFetch(mode) {
  const calls = []; store = standIn(); store.seedDay(C.pday(Date.now()));
  global.fetch = (url, opts) => {
    if (store.is(url)) return store.fetch(url, opts);
    calls.push({ url: String(url), headers: (opts && opts.headers) || {} });
    const u = String(url);
    if (u.startsWith('https://weather.googleapis.com/')) {
      if (mode.google === '403') return reply(403, { error: { status: 'PERMISSION_DENIED' } });
      return u.includes('publicAlerts') ? reply(200, { weatherAlerts: [] }) : reply(200, GOOGLE_CUR);
    }
    if (u.startsWith('https://api.weather.gov/')) {
      if (mode.nws === 'down') return Promise.reject(new Error('network down'));
      if (mode.nws === '404' && u.includes('/points/')) return reply(404, { title: 'Data Unavailable For Requested Point' });
      if (u.includes('/points/')) return reply(200, NWS_POINT);
      if (u.endsWith('/stations')) return reply(200, NWS_STATIONS);
      if (u.includes('/observations/latest')) return reply(200, NWS_OBS);
      if (u.includes('/forecast/hourly')) return reply(200, NWS_HOURLY);
      if (u.includes('/alerts/active')) return reply(200, mode.nws === '404' ? { features: [] } : NWS_ALERTS);
    }
    return reply(500, null);
  };
  return calls;
}

function call(handler, body, origin) {
  return new Promise(resolve => {
    const req = { method: 'POST', body, headers: Object.assign({ 'x-forwarded-for': '10.0.0.' + Math.floor(Math.random() * 200) }, origin ? { origin } : {}) };
    const res = { statusCode: 200, headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(s) { resolve({ status: this.statusCode, json: s ? JSON.parse(s) : null }); } };
    handler(req, res);
  });
}

const SHAPE = ['ok', 'action', 'mode', 'live', 'example', 'attribution', 'label', 'temperatureF', 'feelsLikeF', 'conditionType', 'conditionText',
  'rain', 'snow', 'wind', 'windGustMph', 'alerts', 'alertTitles', 'say', 'source'];
const VENDOR = /google|weather\.gov|national weather|nws|noaa/i;
function shapeOk(j) { SHAPE.forEach(k => assert.ok(k in j, 'missing field ' + k)); assert.ok(!VENDOR.test(j.say), 'vendor name in say: ' + j.say); }

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

test('Google OK path -> source google, NWS never called', async () => {
  process.env.GOOGLE_MAPS_SERVER_KEY = 'test-key-not-real';
  const h = fresh(); const calls = mockFetch({ google: 'ok', nws: 'ok' });
  const r = await call(h, { action: 'weather', metro: 'milwaukee' }, 'https://aivoiceagency.ai');
  assert.strictEqual(r.status, 200); shapeOk(r.json);
  assert.strictEqual(r.json.source, 'google'); assert.strictEqual(r.json.temperatureF, 30); assert.strictEqual(r.json.attribution, 'Google Maps');
  assert.ok(!calls.some(c => c.url.includes('api.weather.gov')), 'NWS should not be called');
});

test('Key set but no shared store -> NWS path, 0 Google calls (fail closed)', async () => {
  process.env.GOOGLE_MAPS_SERVER_KEY = 'test-key-not-real'; delete process.env.BLOB_READ_WRITE_TOKEN;
  try {
    const calls = mockFetch({ google: 'ok', nws: 'ok' });
    const r = await call(fresh(), { action: 'weather', metro: 'milwaukee' }, 'https://aivoiceagency.ai');
    assert.strictEqual(r.json.source, 'nws'); assert.ok(!calls.some(c => c.url.includes('googleapis.com')), 'Google was called with no shared count');
  } finally { process.env.BLOB_READ_WRITE_TOKEN = TOKEN; }
});

test('Google 403 / PERMISSION_DENIED -> NWS path', async () => {
  process.env.GOOGLE_MAPS_SERVER_KEY = 'test-key-not-real';
  const h = fresh(); const calls = mockFetch({ google: '403', nws: 'ok' });
  const r = await call(h, { action: 'weather', metro: 'milwaukee' }, 'https://aivoiceagency.ai');
  assert.strictEqual(r.status, 200); shapeOk(r.json);
  const j = r.json;
  assert.strictEqual(j.source, 'nws'); assert.strictEqual(j.live, true); assert.strictEqual(j.example, false);
  assert.strictEqual(j.attribution, 'National Weather Service');
  assert.strictEqual(j.temperatureF, 23); // -5 C
  assert.strictEqual(j.feelsLikeF, 10);   // wind chill -12 C
  assert.strictEqual(j.windGustMph, 35);  // 56 km/h
  assert.strictEqual(j.snow, true); assert.strictEqual(j.wind, true); assert.strictEqual(j.alerts.freeze, true);
  assert.strictEqual(j.alertList.length, 3); assert.deepStrictEqual(Object.keys(j.alertList[0]), ['event', 'severity', 'headline']);
  assert.strictEqual(j.hourly.length, 4); assert.strictEqual(j.hourly[0].precipChance, 41);
  assert.strictEqual(j.label, 'Milwaukee, WI');
  const nws = calls.filter(c => c.url.includes('api.weather.gov'));
  assert.ok(nws.length >= 5, 'expected points, stations, obs, hourly, alerts');
  nws.forEach(c => { assert.strictEqual(c.headers['User-Agent'], 'AIVoiceAgency/2027'); assert.strictEqual(c.headers.Accept, 'application/geo+json'); });
  assert.ok(nws.some(c => c.url === 'https://api.weather.gov/points/43.04,-87.91'));
  assert.ok(nws.some(c => c.url === 'https://api.weather.gov/alerts/active?point=43.04,-87.91'));
});

test('No key at all -> NWS path (no Google call)', async () => {
  delete process.env.GOOGLE_MAPS_SERVER_KEY;
  const h = fresh(); const calls = mockFetch({ google: 'ok', nws: 'ok' });
  const r = await call(h, { action: 'weather', lat: 43.0389, lng: -87.9065 });
  assert.strictEqual(r.status, 200); shapeOk(r.json); assert.strictEqual(r.json.source, 'nws');
  assert.strictEqual(r.json.label, 'Milwaukee, WI');
  assert.ok(!calls.some(c => c.url.includes('googleapis')));
  assert.ok(calls.some(c => c.url === 'https://api.weather.gov/points/43.0389,-87.9065'));
});

test('Google 403 + NWS down -> safe $0 preset, HTTP 200', async () => {
  process.env.GOOGLE_MAPS_SERVER_KEY = 'test-key-not-real';
  const h = fresh(); mockFetch({ google: '403', nws: 'down' });
  const r = await call(h, { action: 'weather', metro: 'chicago' }, 'https://aivoiceagency.ai');
  assert.strictEqual(r.status, 200); shapeOk(r.json);
  assert.strictEqual(r.json.source, 'preset'); assert.strictEqual(r.json.example, true); assert.strictEqual(r.json.mode, 'preset');
});

test('Non-US point (NWS 404) -> preset as before', async () => {
  delete process.env.GOOGLE_MAPS_SERVER_KEY;
  const h = fresh(); mockFetch({ google: 'ok', nws: '404' });
  const r = await call(h, { action: 'weather', lat: 51.5072, lng: -0.1276 });
  assert.strictEqual(r.status, 200); assert.strictEqual(r.json.source, 'preset');
});

test('Cache hit within 20 min -> no new fetches, cached: true', async () => {
  process.env.GOOGLE_MAPS_SERVER_KEY = 'test-key-not-real';
  const h = fresh(); const calls = mockFetch({ google: '403', nws: 'ok' });
  const a = await call(h, { action: 'weather', metro: 'madison' }, 'https://aivoiceagency.ai');
  const n = calls.length;
  const realNow = Date.now; Date.now = () => realNow() + 19 * 60000; // 19 minutes later
  try {
    const b = await call(h, { action: 'weather', metro: 'madison' }, 'https://aivoiceagency.ai');
    assert.strictEqual(calls.length, n, 'cache hit must not fetch');
    assert.strictEqual(b.json.cached, true); assert.strictEqual(b.json.source, 'nws'); assert.strictEqual(b.json.temperatureF, a.json.temperatureF);
  } finally { Date.now = realNow; }
  Date.now = () => realNow() + 21 * 60000; // past 20 minutes: weather refetches
  try { await call(h, { action: 'weather', metro: 'madison' }, 'https://aivoiceagency.ai'); assert.ok(calls.length > n, 'expired cache must refetch'); }
  finally { Date.now = realNow; }
});

// ---- Box #2 pill aliases, GET status, CORS (added Dec 14 2026, Lane 1)
function get(handler, url, origin, method) {
  return new Promise(resolve => {
    const req = { method: method || 'GET', url, headers: Object.assign({ 'x-forwarded-for': '10.1.0.' + Math.floor(Math.random() * 200) }, origin ? { origin } : {}) };
    const res = { statusCode: 200, headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(s) { resolve({ status: this.statusCode, headers: this.headers, json: s ? JSON.parse(s) : null }); } };
    handler(req, res);
  });
}

test('Pill aliases map to the canonical actions (no key -> instant presets)', async () => {
  delete process.env.GOOGLE_MAPS_SERVER_KEY;
  const h = fresh(); const calls = mockFetch({ google: 'ok', nws: 'down' });
  const a = await call(h, { action: 'aerial_drone_view', address: 'Brookfield, WI' }, 'https://aivoiceagency.ai');
  assert.strictEqual(a.json.action, 'aerial'); assert.strictEqual(a.json.pill, 'aerial_drone_view'); assert.strictEqual(a.json.example, true);
  assert.strictEqual(a.json.caption, 'Photorealistic aerial view of Brookfield, WI provided by Google Maps.');
  const t = await call(h, { action: 'tolls_and_deadhead', garage: 'A', pickup: 'B', drop: 'C' }, 'https://aichauffeur.ai');
  assert.strictEqual(t.json.action, 'routes'); assert.strictEqual(t.json.pill, 'tolls_and_deadhead'); assert.ok(t.json.deadheadMiles > 0);
  const w = await call(h, { action: 'weather_surge', metro: 'milwaukee' }, 'https://aivoiceagency.ai');
  assert.strictEqual(w.json.action, 'weather'); assert.strictEqual(w.json.pill, 'weather_surge'); assert.strictEqual(w.json.source, 'preset');
  const s = await call(h, { action: 'shop_speed_leak', url: 'https://example.com' }, 'https://ai100x.ai');
  assert.strictEqual(s.json.action, 'speed'); assert.strictEqual(s.json.pill, 'shop_speed_leak');
  const old = await call(h, { action: 'aerial', address: 'Madison, WI' });
  assert.strictEqual(old.json.action, 'aerial'); assert.ok(!('pill' in old.json), 'old names answer unchanged');
  assert.ok(!calls.some(c => c.url.includes('googleapis')), 'no Google call without a key');
  const bad = await call(h, { action: 'nope' }); assert.strictEqual(bad.status, 400);
});

test('GET status: browserMaps false and no browserKey without the env var', async () => {
  delete process.env.GOOGLE_MAPS_BROWSER_KEY; process.env.GOOGLE_MAPS_SERVER_KEY = 'server-secret-not-real'; process.env.GEMINI_API_KEY = 'gemini-secret-not-real';
  const h = fresh();
  const r = await get(h, '/api/google-pro-suite', 'https://aichauffeur.ai');
  assert.strictEqual(r.status, 200); assert.strictEqual(r.json.browserMaps, false); assert.ok(!('browserKey' in r.json));
  assert.strictEqual(r.json.aliases.weather_surge, 'weather');
  const raw = JSON.stringify(r.json); assert.ok(!raw.includes('server-secret') && !raw.includes('gemini-secret'), 'server keys never leave');
  delete process.env.GEMINI_API_KEY;
});

test('GET status: browserMaps true carries the browser key only; GET pill action works', async () => {
  process.env.GOOGLE_MAPS_BROWSER_KEY = 'browser-key-not-real'; process.env.GOOGLE_MAPS_SERVER_KEY = 'server-secret-not-real';
  const h = fresh(); mockFetch({ google: 'ok', nws: 'down' });
  const r = await get(h, '/api/google-pro-suite', 'https://aivoiceagency.ai');
  assert.strictEqual(r.json.browserMaps, true); assert.strictEqual(r.json.browserKey, 'browser-key-not-real');
  assert.ok(!JSON.stringify(r.json).includes('server-secret'));
  delete process.env.GOOGLE_MAPS_SERVER_KEY;
  const g = await get(h, '/api/google-pro-suite?action=aerial_drone_view&address=Waukesha%2C%20WI', 'https://ai100x.ai');
  assert.strictEqual(g.json.action, 'aerial'); assert.strictEqual(g.json.place, 'Waukesha, WI');
  delete process.env.GOOGLE_MAPS_BROWSER_KEY;
});

test('CORS: aichauffeur.ai gets its exact origin back, preflight 204, strangers 403', async () => {
  delete process.env.GOOGLE_MAPS_SERVER_KEY;
  const h = fresh(); mockFetch({ google: 'ok', nws: 'down' });
  const pre = await get(h, '/api/google-pro-suite', 'https://aichauffeur.ai', 'OPTIONS');
  assert.strictEqual(pre.status, 204);
  assert.strictEqual(pre.headers['Access-Control-Allow-Origin'], 'https://aichauffeur.ai');
  assert.ok(/GET/.test(pre.headers['Access-Control-Allow-Methods']) && /POST/.test(pre.headers['Access-Control-Allow-Methods']));
  assert.ok(/Content-Type/.test(pre.headers['Access-Control-Allow-Headers']));
  assert.strictEqual(pre.headers.Vary, 'Origin');
  const g = await get(h, '/api/google-pro-suite?action=tolls_and_deadhead&preset=phoenix', 'https://www.aichauffeur.ai');
  assert.strictEqual(g.status, 200); assert.strictEqual(g.headers['Access-Control-Allow-Origin'], 'https://www.aichauffeur.ai');
  const no = await get(h, '/api/google-pro-suite', 'https://evil.example');
  assert.strictEqual(no.status, 403); assert.ok(!no.headers['Access-Control-Allow-Origin']);
});

(async () => {
  let pass = 0, fail = 0;
  for (const t of tests) {
    try { await t.fn(); pass++; console.log('PASS', t.name); }
    catch (e) { fail++; console.log('FAIL', t.name, '\n   ', e.message); }
  }
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
