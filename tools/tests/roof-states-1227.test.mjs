// node --test tools/tests/roof-states-1227.test.mjs · Dec 27 2026
// The roof card answer (api/maps-twist.js, action "solar") in every state, against stand-ins for Google and for the
// counter store. No network, no Google call, $0. It proves the card can never credit Google for numbers Google did not
// give: a preset and a failed lookup are examples with no source line, a neighbor's roof sends no numbers at all, and
// only a matched building carries "Includes solar data from Google".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { standIn, TOKEN } = require('../store-stand-in.js');
const C = require('../../api/_maps/counter.js');
const MOD = require.resolve('../../api/maps-twist.js');
const SOURCE = 'Includes solar data from Google';
const POINT = { lat: 43.05, lng: -87.9 };

let store, calls, G;
const J = (o) => ({ ok: true, status: 200, json: async () => o });
const NO = (status) => ({ ok: false, status, json: async () => ({}) });
// One Google building. box: 'on' holds the asked point, 'off' is the house next door.
function building(o) {
  const mid = o.box === 'off' ? { latitude: 43.0504, longitude: -87.9 } : { latitude: 43.05, longitude: -87.9 };
  const b = { name: 'buildings/' + (o.id || 'ChIJ_other_building'), center: mid, imageryDate: { year: 2024, month: 6, day: 14 }, imageryQuality: 'HIGH',
    boundingBox: { sw: { latitude: mid.latitude - 0.0001, longitude: mid.longitude - 0.0001 }, ne: { latitude: mid.latitude + 0.0001, longitude: mid.longitude + 0.0001 } },
    solarPotential: { wholeRoofStats: { areaMeters2: 250 }, roofSegmentStats: [{ pitchDegrees: o.pitch == null ? 26.5 : o.pitch, stats: { areaMeters2: 120 } }], maxSunshineHoursPerYear: 1500 } };
  if (o.panels !== false) { b.solarPotential.maxArrayPanelsCount = 30; b.solarPotential.solarPanelConfigs = [{ panelsCount: 30 }]; }
  if (o.noBox) delete b.boundingBox;
  if (o.bare) b.solarPotential = { roofSegmentStats: [] };
  return b;
}
function world(o) {
  G = Object.assign({ key: true, solar: 'ok', geo: { place_id: 'ChIJ_typed_address', type: 'ROOFTOP' } }, o || {});
  store = standIn(); store.seedDay(C.pday(Date.now()));
  process.env.BLOB_READ_WRITE_TOKEN = TOKEN;
  if (G.key) process.env.GOOGLE_MAPS_SERVER_KEY = 'test-key-not-real'; else delete process.env.GOOGLE_MAPS_SERVER_KEY;
  calls = { geocode: 0, solar: 0, other: 0 };
  globalThis.fetch = async (url, init) => {
    url = String(url);
    if (store.is(url)) return store.fetch(url, init);
    if (url.includes('/geocode/json')) {
      calls.geocode++;
      return J({ results: [{ place_id: G.geo.place_id, formatted_address: '2100 N Example Ave, Milwaukee, WI 53202, USA', geometry: { location: { lat: POINT.lat, lng: POINT.lng }, location_type: G.geo.type } }] });
    }
    if (url.includes('solar.googleapis.com')) { calls.solar++; return G.solar === 'ok' ? J(building(G)) : NO(G.solar === 'none' ? 404 : 500); }
    calls.other++; return NO(500);
  };
  delete require.cache[MOD];
  return require(MOD);
}
let ipN = 0;
function post(handler, body) {
  return new Promise((resolve) => {
    const req = { method: 'POST', body, headers: { origin: 'https://aivoiceagency.ai', 'x-forwarded-for': '10.9.0.' + (++ipN) } };
    const res = { statusCode: 200, setHeader() {}, end(s) { resolve({ status: this.statusCode, json: s ? JSON.parse(s) : null }); } };
    handler(req, res);
  });
}
const NUMBERS = ['roofSqFt', 'roofingSquares', 'pitchLabel', 'sunshineHours', 'maxPanels'];
const noCredit = (j) => { assert.equal(j.source, undefined); assert.equal(JSON.stringify(j).includes('solar data from Google'), false); };

test('state 1 · preset: an example, live false, no Google source, 0 Google calls', async () => {
  const j = (await post(world(), { action: 'solar', preset: 'az-tile' })).json;
  assert.deepEqual([j.state, j.example, j.live, j.fallback], ['example', true, false, undefined]);
  assert.equal(j.note, 'Example only · No live lookup'); assert.equal(j.label, 'Tile-roof home · Arizona');
  noCredit(j); assert.deepEqual(calls, { geocode: 0, solar: 0, other: 0 });
});

test('state 2 · matched building with estimates: the numbers and the source line', async () => {
  const j = (await post(world(), { action: 'solar', lat: POINT.lat, lng: POINT.lng })).json;
  assert.deepEqual([j.state, j.example, j.live, j.source], ['matched', false, true, SOURCE]);
  assert.deepEqual([j.roofSqFt, j.roofingSquares, j.pitchLabel, j.sunshineHours, j.maxPanels, j.imageryDate], [2691, '26.9', '6/12', 1500, 30, 'June 2024']);
  assert.deepEqual(calls, { geocode: 0, solar: 1, other: 0 });
});

test('state 3 · matched building, no panel layout: no panel count is sent', async () => {
  const j = (await post(world({ panels: false }), { action: 'solar', lat: POINT.lat, lng: POINT.lng })).json;
  assert.deepEqual([j.state, j.live, j.source], ['matched_no_panels', true, SOURCE]);
  assert.equal('maxPanels' in j, false); assert.equal(j.roofSqFt, 2691);
});

test('state 4 · the closest roof is next door: "check_building", 0 roof numbers, no source', async () => {
  const j = (await post(world({ box: 'off' }), { action: 'solar', lat: POINT.lat, lng: POINT.lng })).json;
  assert.deepEqual([j.state, j.live, j.example], ['check_building', true, false]);
  for (const k of NUMBERS) assert.equal(k in j, false, k);
  noCredit(j);
});

test('typed address · the same place id is a match, even with no outline box', async () => {
  const j = (await post(world({ id: 'ChIJ_typed_address', noBox: true, geo: { place_id: 'ChIJ_typed_address', type: 'RANGE_INTERPOLATED' } }), { action: 'solar', address: '2100 N Example Ave, Milwaukee' })).json;
  assert.deepEqual([j.state, j.source, calls.geocode, calls.solar], ['matched', SOURCE, 1, 1]);
});

test('typed address · a rooftop match inside the outline box is a match', async () => {
  const j = (await post(world(), { action: 'solar', address: '2100 N Example Ave, Milwaukee' })).json;
  assert.equal(j.state, 'matched');
});

test('typed address · a street-level guess is not a match, even inside the box', async () => {
  const j = (await post(world({ geo: { place_id: 'ChIJ_typed_address', type: 'RANGE_INTERPOLATED' } }), { action: 'solar', address: '2100 N Example Ave, Milwaukee' })).json;
  assert.equal(j.state, 'check_building'); for (const k of NUMBERS) assert.equal(k in j, false, k); noCredit(j);
});

test('no outline box and no matching id · not a match', async () => {
  const j = (await post(world({ noBox: true }), { action: 'solar', lat: POINT.lat, lng: POINT.lng })).json;
  assert.equal(j.state, 'check_building'); noCredit(j);
});

test('a flat roof reads "Flat", and a value Google did not send is left out, never 0', async () => {
  const flat = (await post(world({ pitch: 1.5 }), { action: 'solar', lat: POINT.lat, lng: POINT.lng })).json;
  assert.equal(flat.pitchLabel, 'Flat');
  const bare = (await post(world({ bare: true }), { action: 'solar', lat: POINT.lat, lng: POINT.lng })).json;
  assert.equal(bare.state, 'matched_no_panels');
  for (const k of NUMBERS) assert.equal(k in bare, false, k);
  assert.equal(JSON.stringify(bare).includes(':0'), false);
});

for (const [name, o] of [['Google is down', { solar: 'down' }], ['Google finds no building', { solar: 'none' }], ['no key in the project', { key: false }]]) {
  test('failed lookup · ' + name + ': a fallback example, live false, no source', async () => {
    const j = (await post(world(o), { action: 'solar', address: '2100 N Example Ave, Milwaukee' })).json;
    assert.deepEqual([j.state, j.example, j.live, j.fallback], ['example', true, false, true]);
    noCredit(j);
    if (!o.key && o.key === false) assert.deepEqual(calls, { geocode: 0, solar: 0, other: 0 });
  });
}
