// node --test tools/tests/hq-usage.test.mjs · Dec 28 2026 · the Usage tab's API. No browser, no network, made-up numbers and keys.
import test from 'node:test'; import assert from 'node:assert/strict'; import crypto from 'node:crypto'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), HOUR = 36e5, DAY = 24 * HOUR;
for (const k of ['BLOB_READ_WRITE_TOKEN', 'HQ_FEED_SECRET_SHA256', 'ANALYTICS_BRIDGE_TOKEN']) delete process.env[k];
const FEED = crypto.randomBytes(24).toString('hex'), PASS = crypto.randomBytes(9).toString('base64url'); process.env.HQ_FEED_SECRET = FEED;
const hq = require('../../api/_hq/index.js'), U = require('../../api/_hq/usage.js'); process.env.HQ_PASSCODE_HASH = hq.hashFor(PASS);
const go = async (method, op, key, body) => { let out; const res = { statusCode: 0, setHeader() {}, end(s) { out = JSON.parse(s); } };
  await hq.handler({ method, url: '/api/hq?op=' + op, headers: Object.assign({ 'x-forwarded-for': '203.0.113.9' }, key ? { authorization: 'Bearer ' + key } : {}), body }, res, async () => { throw new Error('no outside calls'); });
  return { s: res.statusCode, j: out }; };
const owner = async () => (await go('POST', 'unlock', '', { passcode: PASS })).j.token, of = (j, id) => j.accounts.find(a => a.id === id), iso = ms => new Date(ms).toISOString();

test('both doors are shut without the right key', async () => {
  const T = await owner();
  assert.equal((await go('GET', 'usage')).s, 401); assert.equal((await go('GET', 'usage', FEED)).s, 401); assert.equal((await go('POST', 'usage', '', { account: 'a1', week: 5 })).s, 401);
  assert.equal((await go('POST', 'usage-ingest', '', { account: 'a1', week: 5 })).s, 401); assert.equal((await go('POST', 'usage-ingest', T, { account: 'a1', week: 5 })).s, 401);
  assert.equal((await go('POST', 'usage-ingest', '', { action: 'read' })).s, 401); assert.equal((await go('GET', 'usage-ingest', FEED)).s, 405);
});
test('nothing saved: both accounts say so, and no number is made up', async () => {
  hq._reset(); const j = (await go('GET', 'usage', await owner())).j;
  assert.deepEqual(j.accounts.map(a => [a.id, a.state, a.week, a.resets]), [['a1', 'none', null, null], ['a2', 'none', null, null]]); assert.equal(j.recent.length, 0);
});
test('the owner saves one, a room saves one, and each says where it came from', async () => {
  hq._reset(); const T = await owner();
  assert.equal((await go('POST', 'usage', T, { account: 'a1', week: 12, src: 'auto' })).s, 200);
  const r = await go('POST', 'usage-ingest', FEED, { account: 'a2', week: '81', model: 40, resets: iso(Date.now() + DAY) });
  assert.equal(of(r.j, 'a1').src, 'hand'); assert.equal(of(r.j, 'a2').src, 'room'); assert.equal(of(r.j, 'a2').state, 'ready'); assert.equal(of(r.j, 'a2').model, 40);
  assert.deepEqual((await go('POST', 'usage-ingest', FEED, { action: 'read' })).j.accounts, (await go('GET', 'usage', T)).j.accounts);
});
test('a reading that cannot be true is refused', async () => {
  hq._reset(); const n = Date.now(), bad = async (b, why) => { const r = await go('POST', 'usage-ingest', FEED, b); assert.equal(r.s, 400, JSON.stringify(b)); assert.equal(r.j.reason, why); };
  await bad({ account: 'a3', week: 5 }, 'account'); for (const w of [-1, 101, 'x', '', null, undefined, true, [5], NaN]) await bad({ account: 'a1', week: w }, 'week');
  await bad({ account: 'a1', week: 5, model: 120 }, 'model'); await bad({ account: 'a1', week: 5, read: iso(n + HOUR) }, 'read'); await bad({ account: 'a1', week: 5, read: iso(n - 9 * DAY) }, 'read');
  await bad({ account: 'a1', week: 5, resets: iso(n - HOUR) }, 'resets'); await bad({ account: 'a1', week: 5, resets: iso(n + 9 * DAY) }, 'resets');
  await bad({ account: 'a1', week: 5, resets: '2026-12-31T10:00' }, 'resets');   // no zone named
  assert.equal((await go('POST', 'usage-ingest', FEED, { action: 'read' })).j.recent.length, 0);
});
test('80 is a warning, 95 is the switch', () => {
  const n = Date.now(), s = week => U.state({ week, read: n, resets: n + DAY }, n + DAY, n); assert.deepEqual([79, 80, 94, 95, 100].map(s), ['ok', 'ready', 'ready', 'switch', 'switch']);
});
test('the newest read time wins, not the last one to arrive, and the same one twice is one', async () => {
  hq._reset(); const n = Date.now(); await go('POST', 'usage-ingest', FEED, { account: 'a1', week: 60, read: iso(n - HOUR) });
  const late = { account: 'a1', week: 40, read: iso(n - 5 * HOUR) }; await go('POST', 'usage-ingest', FEED, late); const j = (await go('POST', 'usage-ingest', FEED, late)).j;
  assert.equal(of(j, 'a1').week, 60); assert.equal(j.recent.length, 2);
});
test('an old number says it is old, and a finished week clears it', async () => {
  hq._reset(); const n = Date.now(); await go('POST', 'usage-ingest', FEED, { account: 'a1', week: 60, read: iso(n - 3 * HOUR), resets: iso(n + HOUR) });
  let j = (await go('POST', 'usage-ingest', FEED, { account: 'a2', week: 97, read: iso(n - 2 * DAY), resets: iso(n - HOUR) })).j;
  assert.equal(of(j, 'a1').old, true); assert.equal(of(j, 'a1').state, 'ok');
  assert.equal(of(j, 'a2').state, 'reset'); assert.equal(of(j, 'a2').old, false); assert.equal(of(j, 'a2').resets, Date.parse(iso(n - HOUR)) + 7 * DAY);
  // a new number with no reset time keeps the known weekly clock
  j = (await go('POST', 'usage-ingest', FEED, { account: 'a2', week: 3 })).j; assert.equal(of(j, 'a2').state, 'ok'); assert.equal(of(j, 'a2').resets, Date.parse(iso(n - HOUR)) + 7 * DAY);
});
test('a save that did not land is never called saved', async () => {
  process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_TESTSTORE_abcdef';
  const r = await U.save(async (u, q = {}) => (q.method === 'PUT' ? { ok: false, status: 500 } : { ok: false, status: 404 }), { account: 'a1', week: 5 }, 'hand'); delete process.env.BLOB_READ_WRITE_TOKEN;
  assert.equal(r.code, 503); assert.equal(r.body.ok, false);
});
