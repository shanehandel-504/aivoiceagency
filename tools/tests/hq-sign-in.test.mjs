// node --test tools/tests/hq-sign-in.test.mjs · Dec 22 2026 · the /hq/ sign-in: one shared count of wrong tries, a mark for devices that
// signed in before, and the owner's sign-in link for a new device. No browser and no network: the store is a small stand-in here, and
// every passcode is made up fresh on each run.
import test from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module'; import crypto, { pbkdf2Sync, randomBytes } from 'node:crypto';
const require = createRequire(import.meta.url), IDX = require.resolve('../../api/_hq/index.js'), FILE = 'hq/sign-in-tries.json', MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_TESTSTORE_abcdef'; delete process.env.ANALYTICS_BRIDGE_TOKEN;
const word = () => randomBytes(9).toString('base64url'), hash = (p) => { const s = randomBytes(16); return 'pbkdf2$100000$' + s.toString('hex') + '$' + pbkdf2Sync(p, s, 100000, 32, 'sha256').toString('hex'); };
let GOOD = ''; const setCode = () => { GOOD = word(); process.env.HQ_PASSCODE_HASH = hash(GOOD); };
const tick = (ms) => new Promise((r) => setTimeout(r, ms));

function store(o = {}) {   // the private store: a write that carries an old version mark is refused, so racing copies really do cross
  const S = { files: {}, tags: {}, reads: 0, writes: 0, crossed: 0, down: false, noWrite: false, bodies: [] };
  S.f = async (url, q = {}) => {
    const u = new URL(url), put = q.method === 'PUT', p = put ? u.searchParams.get('pathname') : u.pathname.slice(1);
    assert.match(u.hostname, /(^vercel\.com$)|(blob\.vercel-storage\.com$)/, 'sign-in called something that is not the store'); if (o.slow) await tick(Math.random() * o.slow); if (S.lag) await tick(S.lag);
    if (S.down) return { ok: false, status: 503 }; if (S.hang) return new Promise(() => {});
    if (put) { if (S.noWrite) return { ok: false, status: 500 }; const m = q.headers['x-if-match']; if (S.stuck) return { ok: false, status: 412 };
      if ((m && m !== String(S.tags[p])) || (S.tags[p] && q.headers['x-allow-overwrite'] === '0')) { S.crossed++; return { ok: false, status: 412 }; }
      S.bodies.push(q.body); S.files[p] = JSON.parse(q.body).items; S.tags[p] = (S.tags[p] || 0) + 1; S.writes++; return { ok: true, status: 200 }; }
    S.reads++; if (!S.tags[p]) return { ok: false, status: 404 };
    const items = JSON.parse(JSON.stringify(S.files[p])), tag = o.noTag ? '' : String(S.tags[p]); return { ok: true, status: 200, headers: { get: () => tag }, json: async () => ({ items }) };
  };
  S.rows = () => S.files[FILE] || []; S.age = (ms, pick = () => true) => { S.files[FILE] = S.rows().map((r) => (pick(r) ? Object.assign({}, r, { t: r.t - ms }) : r)); S.tags[FILE]++; };
  return S;
}
function copy(S) {   // one copy of the server with a memory of its own
  for (const k of Object.keys(require.cache)) if (/[\\/]api[\\/]_hq[\\/]/.test(k)) delete require.cache[k];
  const x = require(IDX);
  const go = async (op, o = {}) => { const set = {}; let out; const res = { statusCode: 0, setHeader(k, v) { set[k.toLowerCase()] = v; }, end(s) { out = JSON.parse(s); } };
    await x.handler({ method: o.method || 'POST', url: '/api/hq?op=' + op, headers: Object.assign({ 'x-forwarded-for': o.ip || '203.0.113.9' }, o.cookie ? { cookie: o.cookie } : {}, o.token ? { authorization: 'Bearer ' + o.token } : {}), body: o.body }, res, S.f);
    return { s: res.statusCode, j: out, set: set['set-cookie'] || '' }; };
  const tryIt = (pass, o = {}) => go('unlock', Object.assign({ body: Object.assign({ passcode: pass }, o.keep === undefined ? {} : { remember: o.keep }, o.link === undefined ? {} : { link: o.link }) }, o));
  return { x, go, tryIt, bad: (n, o = {}) => Promise.all(Array.from({ length: n }, (_, i) => tryIt(word(), typeof o === 'function' ? o(i) : o))) };
}
const jar = (r) => r.set.split(';')[0], ip = (i) => '198.51.100.' + (i % 250), looked = (a) => a.filter((r) => r.j.reason === 'wrong').length;

test('the right passcode signs in, and the count is empty again', async () => {
  setCode(); const S = store(), A = copy(S); await A.bad(3); assert.equal(S.rows().length, 3);
  const r = await A.tryIt(GOOD); assert.equal(r.s, 200); assert.equal(r.j.ok, true); assert.ok(r.j.token); assert.equal(S.rows().length, 0);
});
test('one new device: six wrong tries, then a short wait it is told about, then it may try again', async () => {
  setCode(); const S = store(), A = copy(S); const six = await A.bad(6); assert.equal(looked(six), 6);
  const no = await A.tryIt(GOOD); assert.equal(no.s, 429); assert.equal(no.j.reason, 'slow'); assert.match(no.j.msg, /^Too many tries\. Try again in 1[45] minutes\.$/);
  const other = copy(S); assert.equal((await other.tryIt(GOOD)).s, 429, 'another copy of the server holds the same count'); assert.equal((await other.tryIt(GOOD, { ip: ip(1) })).j.ok, true, 'a second address is not held by the first');
  S.age(15 * MIN + 1000); assert.equal((await copy(S).tryIt(GOOD)).j.ok, true);
});
test('guesses fired at the same moment at many copies of the server cannot slip past the count', async () => {
  setCode(); const S = store({ slow: 6 }), copies = Array.from({ length: 6 }, () => copy(S));
  const all = (await Promise.all(copies.map((c) => c.bad(8)))).flat(); assert.ok(S.crossed > 0, 'the copies did race'); assert.ok(looked(all) <= 6, 'looked at ' + looked(all)); assert.equal(S.rows().length, looked(all));
});
test('guessing from many addresses is held by one count for all new devices: 15 an hour, 40 a day, 120 a week', async () => {
  setCode(); const S = store(); assert.equal(looked(await copy(S).bad(40, (i) => ({ ip: ip(i) }))), 15);
  const no = await copy(S).tryIt(GOOD, { ip: ip(99) }); assert.equal(no.s, 429); assert.equal(no.j.reason, 'paused'); assert.match(no.j.msg, /^New devices are paused .* or try again in \d+ minutes\.$/);
  S.age(HOUR); assert.equal(looked(await copy(S).bad(40, (i) => ({ ip: ip(i + 50) }))), 15); S.age(HOUR); assert.equal(looked(await copy(S).bad(40, (i) => ({ ip: ip(i + 100) }))), 10); S.age(HOUR);
  assert.match((await copy(S).tryIt(GOOD, { ip: ip(200) })).j.msg, /try again in 2[0-2] hours\.$/);
  const row = S.rows()[0]; S.files[FILE] = Array.from({ length: 120 }, (_, i) => Object.assign({}, row, { w: 'i' + i, t: Date.now() - 2 * DAY - i * MIN })); S.tags[FILE]++;
  assert.equal((await copy(S).tryIt(GOOD, { ip: ip(201) })).j.reason, 'paused'); S.age(5 * DAY); assert.equal((await copy(S).tryIt(GOOD, { ip: ip(201) })).j.ok, true);
});
test('strangers who fill the count never hold a device that signed in before', async () => {
  setCode(); const S = store(), A = copy(S), first = await A.tryIt(GOOD), mark = jar(first);
  assert.match(first.set, /^ava_hq_d=d1\.[\w-]+\.[\w-]+; Path=\/api\/hq; Max-Age=\d+; HttpOnly; Secure; SameSite=Strict$/); assert.ok(!first.set.includes(GOOD) && !first.set.includes(process.env.HQ_PASSCODE_HASH));
  await A.bad(30, (i) => ({ ip: ip(i) })); assert.equal((await A.tryIt(GOOD, { ip: ip(77) })).j.reason, 'paused');
  const own = await A.tryIt(GOOD, { ip: ip(77), cookie: 'x=1; ' + mark + '; y=2' }); assert.equal(own.j.ok, true); assert.equal(jar(own), mark, 'the same device keeps its mark');
});
test('a device that signed in before has a count of its own, and a full one leaves it the way every new device has', async () => {
  setCode(); const S = store(), A = copy(S), mark = jar(await A.tryIt(GOOD)), mine = { cookie: mark, ip: ip(1) }; assert.equal(looked(await A.bad(30, mine)), 14, 'eight as itself, then six as a new device'); assert.equal(S.rows().filter((r) => r.d === 1).length, 8);
  const no = await copy(S).tryIt(GOOD, mine); assert.equal(no.j.reason, 'slow'); assert.match(no.j.msg, /^Too many tries\. Try again in 1[45] minutes\.$/); const yes = await copy(S).tryIt(GOOD, { cookie: mark, ip: ip(5) }); assert.equal(yes.j.ok, true); assert.notEqual(jar(yes), mark, 'it gets a fresh mark, with an empty count');
  S.age(15 * MIN + 1000); const own = await copy(S).tryIt(GOOD, mine); assert.equal(own.j.ok, true); assert.equal(jar(own), mark); assert.equal(S.rows().filter((r) => r.d === 1).length, 0, 'the right passcode empties its count');
});
test('someone who guesses on a lost phone never shuts the owner out on another device after a passcode change', async () => {
  setCode(); const S = store(), A = copy(S), lost = jar(await A.tryIt(GOOD)), desk = await A.tryIt(GOOD, { ip: ip(3) }); setCode(); const B = copy(S); await B.bad(20, { cookie: lost, ip: ip(1) });
  const yes = await B.tryIt(GOOD, { cookie: jar(desk), ip: ip(3) }); assert.equal(yes.j.ok, true); await B.bad(30, (i) => ({ ip: ip(i + 20) })); const phone = { cookie: lost, ip: ip(4) }; assert.equal((await B.tryIt(GOOD, phone)).s, 429, 'new devices are paused and the older marks are full');
  const { link } = (await B.go('sign-in-tries', { token: yes.j.token, body: { link: true } })).j; assert.equal((await copy(S).tryIt(GOOD, Object.assign({ link }, phone))).j.ok, true, 'a sign-in link still opens the way');
});
test('many tries at once with one mark or one link while the store is slow are held to the count', async () => {
  setCode(); const S = store(), A = copy(S), me = await A.tryIt(GOOD), cookie = jar(me), { link } = (await A.go('sign-in-tries', { token: me.j.token, body: { link: true } })).j; await A.bad(16, (i) => ({ ip: ip(i) })); S.lag = 600;
  for (const o of [{ cookie }, { link }]) { const all = (await Promise.all(Array.from({ length: 5 }, () => copy(S).bad(8, o)))).flat(); assert.ok(looked(all) <= 8, 'looked at ' + looked(all)); await tick(4500); }
  S.lag = 0;
});
test('one mark sent once to each of many copies while the store is slow is held to the count', async () => {
  setCode(); const S = store(), A = copy(S), cookie = jar(await A.tryIt(GOOD)), copies = Array.from({ length: 16 }, () => copy(S)); let n = 0; S.lag = 1100;
  for (let i = 0; i < 2; i++) n += looked(await Promise.all(copies.map((c) => c.tryIt(word(), { cookie })))); S.lag = 0; assert.ok(n <= 14, 'looked at ' + n); assert.ok(S.rows().length <= 14);
});
test('the owner with a full mark still gets in while the store is slow, and a store that never settles says busy in time', async () => {
  setCode(); const S = store(), A = copy(S), mark = jar(await A.tryIt(GOOD)); await A.bad(8, { cookie: mark }); S.lag = 1600; const yes = await copy(S).tryIt(GOOD, { cookie: mark, ip: ip(6) }); assert.equal(yes.j.ok, true); S.lag = 0;
  const cookie = jar(yes); S.stuck = true; const t0 = Date.now(); assert.equal((await copy(S).tryIt(GOOD, { cookie })).j.reason, 'busy'); assert.ok(Date.now() - t0 < 10000);
});
test('a store that hangs: a new device and a link are told in under ten seconds, also the second in line, and a late write never counts them', async () => {
  setCode(); const S = store(), A = copy(S), token = (await A.tryIt(GOOD)).j.token; S.hang = true; const t0 = Date.now(), one = A.tryIt(GOOD, { ip: ip(1) }); await tick(200);
  const [x, y, z] = await Promise.all([one, A.tryIt(GOOD, { ip: ip(2) }), A.go('sign-in-tries', { token, body: { link: true } })]); assert.deepEqual([x.j.reason, y.j.reason, z.j.reason], ['busy', 'busy', 'busy']); assert.ok(Date.now() - t0 < 10000, 'took ' + (Date.now() - t0));
});
test('with the store down, a mark from an older passcode gets no tries and a good link still works on that device', async () => {
  setCode(); const S = store(), old = jar(await copy(S).tryIt(GOOD)); setCode(); const A = copy(S), token = (await A.tryIt(GOOD)).j.token, { link } = (await A.go('sign-in-tries', { token, body: { link: true } })).j; S.down = true;
  assert.equal(looked(await A.bad(8, { cookie: old })), 0); assert.equal((await A.tryIt(GOOD, { cookie: old })).j.reason, 'busy'); assert.equal((await A.tryIt(GOOD, { cookie: old, link })).j.ok, true);
});
test('a wrong try is answered slowly', async () => { setCode(); const A = copy(store()), t0 = Date.now(); assert.equal((await A.tryIt(word())).j.reason, 'wrong'); assert.ok(Date.now() - t0 >= 690); });
test('a made-up, changed or borrowed mark is worth nothing', async () => {
  setCode(); const S = store(), A = copy(S), mark = jar(await A.tryIt(GOOD)); await A.bad(30, (i) => ({ ip: ip(i) }));
  const [, id, sig] = mark.split('=')[1].split('.'), flip = (x, i) => x.slice(0, i) + (x[i] === 'A' ? 'B' : 'A') + x.slice(i + 1), made = (i, g) => 'ava_hq_d=d1.' + i + '.' + g;
  for (const cookie of [made('a'.repeat(32), 'b'.repeat(43)), made(id, flip(sig, 5)), made(flip(id, 20), sig), made('0'.repeat(8) + id.slice(8), sig), 'not_ava_hq_d' + mark.slice(8), 'ava_hq_d=']) assert.equal((await A.tryIt(GOOD, { cookie, ip: ip(9) })).j.reason, 'paused', cookie.slice(0, 20));
  const was = process.env.BLOB_READ_WRITE_TOKEN; process.env.BLOB_READ_WRITE_TOKEN = was + 'x'; try { const S2 = store(), B = copy(S2); await B.bad(16, (i) => ({ ip: ip(i) })); assert.equal((await B.tryIt(GOOD, { cookie: mark, ip: ip(9) })).j.reason, 'paused', 'a mark signed with another key'); } finally { process.env.BLOB_READ_WRITE_TOKEN = was; }
});
test('a new passcode starts the count again, and the owner devices still get in while strangers keep guessing', async () => {
  setCode(); const S = store(), A = copy(S), phone = jar(await A.tryIt(GOOD)), desk = jar(await A.tryIt(GOOD, { ip: ip(3) })); await A.bad(30, (i) => ({ ip: ip(i) })); const before = S.rows();
  setCode(); const B = copy(S); assert.equal(looked(await B.bad(30, (i) => ({ ip: ip(i) }))), 15, 'the count for strangers starts again'); assert.equal(S.rows().length, before.length + 15, 'tries against the older passcode are kept, not counted'); assert.equal((await B.tryIt(GOOD, { ip: ip(9) })).j.reason, 'paused');
  const one = await B.tryIt(GOOD, { cookie: phone, ip: ip(9) }); assert.equal(one.j.ok, true); assert.notEqual(jar(one), phone, 'and gets a fresh mark'); assert.equal((await B.tryIt(GOOD, { cookie: jar(one), ip: ip(9) })).set.split(';')[0], jar(one));
  assert.equal(looked([...await B.bad(10, { cookie: phone }), ...await B.bad(10, { cookie: desk })]), 8, 'marks from an older passcode share one count'); assert.equal((await B.tryIt(GOOD, { cookie: jar(one), ip: ip(9) })).j.ok, true, 'which never touches a fresh mark');
});
test('"this visit only" leaves no mark, and a signed-in device gets one without signing in again', async () => {
  setCode(); const S = store(), A = copy(S), visit = await A.tryIt(GOOD, { keep: false }); assert.equal(visit.j.ok, true); assert.equal(visit.set, ''); assert.equal((await A.go('boot', { method: 'GET', token: visit.j.token })).set, '');
  const long = await A.tryIt(GOOD), boot = await A.go('boot', { method: 'GET', token: long.j.token }); assert.equal(boot.j.ok, true); assert.match(boot.set, /^ava_hq_d=d1\..*Max-Age=34560000;/);
  assert.equal((await copy(S).go('boot', { method: 'GET', token: long.j.token })).set, boot.set, 'one sign-in can only make one mark'); assert.equal((await A.go('board', { method: 'GET', token: long.j.token })).set, boot.set, 'the board hands out the same one'); assert.equal((await A.go('board', { method: 'GET', token: visit.j.token })).set, '');
  await A.bad(30, (i) => ({ ip: ip(i) })); assert.equal((await A.tryIt(GOOD, { ip: ip(9), cookie: jar(boot) })).j.ok, true, 'and it is a real one');
  assert.equal((await A.go('boot', { method: 'GET', token: long.j.token, cookie: jar(boot) })).set, '', 'one mark is enough'); assert.equal((await A.go('boot', { method: 'GET', token: 'nope' })).set, '');
});
test('when the store does not answer, a new device waits and a device we know still gets in, within its count', async () => {
  setCode(); for (const how of ['down', 'noWrite']) { const S = store(), A = copy(S), cookie = jar(await A.tryIt(GOOD)); S[how] = true;
    const no = await A.tryIt(GOOD, { ip: ip(1) }); assert.equal(no.s, 429, how); assert.equal(no.j.reason, 'busy'); assert.equal(no.j.msg, 'Sign-in is busy. Try again in a minute.');
    assert.equal(looked(await A.bad(12, { cookie })), 3, how); assert.match((await A.tryIt(GOOD, { cookie })).j.reason, /^(slow|busy)$/); const B = copy(S); assert.equal((await B.tryIt(GOOD, { cookie })).j.ok, true, how); }
});
test('an empty, giant or odd passcode is turned away and never counted', async () => {
  setCode(); const S = store(), A = copy(S); for (const p of ['', null, undefined, 'x'.repeat(201), {}, { toString: 1 }, ['1'], true]) assert.equal((await A.tryIt(p)).s, 400); assert.equal((await A.go('unlock', { body: [] })).s, 400); assert.equal(S.rows().length, 0);
  assert.equal((await A.go('unlock', { method: 'GET' })).s, 405);
});
test('the list holds no address, no typed try and no key', async () => {
  setCode(); const S = store(), A = copy(S), typed = Array.from({ length: 4 }, word), from = ['203.0.113.77', '2001:db8:1:2:3:4:5:6', '::ffff:198.51.100.7', '2001:db8:1:2::9'];
  for (let i = 0; i < 4; i++) await A.tryIt(typed[i], { ip: from[i] }); const all = S.bodies.join('\n'); for (const s of [...typed, ...from, '198.51.100.7', GOOD, process.env.HQ_PASSCODE_HASH.split('$')[3]]) assert.ok(!all.includes(s));
  assert.deepEqual(Object.keys(S.rows()[0]).sort(), ['d', 'k', 't', 'w']); assert.equal(S.rows()[0].w, S.rows()[2].w, 'one home block of long addresses is one caller'); assert.equal(new Set(S.rows().map((r) => r.w)).size, 3);
});
test('the owner sees the count, wrong tries on known devices too; nobody else does', async () => {
  setCode(); const S = store(), A = copy(S), me = await A.tryIt(GOOD), token = me.j.token, cookie = jar(me); await A.bad(2, { cookie }); await A.bad(30, (i) => ({ ip: ip(i) }));
  for (const o of [{}, { token: 'nope' }, { token: process.env.BLOB_READ_WRITE_TOKEN }]) { assert.equal((await A.go('sign-in-tries', Object.assign({ method: 'GET' }, o))).s, 401); assert.equal((await A.go('sign-in-tries', Object.assign({ body: { link: true } }, o))).s, 401); }
  assert.deepEqual((await A.go('sign-in-tries', { method: 'GET', token })).j, { ok: true, day: 17, paused: true }); assert.equal((await A.go('sign-in-tries', { token, method: 'PUT' })).s, 405);
  for (const body of [{}, { clear: true }, { link: 1 }, null]) assert.equal((await A.go('sign-in-tries', { token, body })).s, 400); assert.equal(S.rows().length, 17, 'nothing the owner taps takes a try off the list');
  S.age(DAY + MIN); assert.deepEqual((await copy(S).go('sign-in-tries', { method: 'GET', token })).j, { ok: true, day: 0, paused: false }, 'the count is for one day'); S.down = true; assert.deepEqual((await A.go('sign-in-tries', { method: 'GET', token })).j, { ok: false });
});
test('a sign-in link lets one new device type the passcode while strangers keep guessing', async () => {
  setCode(); const S = store(), A = copy(S), B = copy(S), token = (await A.tryIt(GOOD)).j.token; await B.bad(30, (i) => ({ ip: ip(i) })); assert.equal((await B.tryIt(GOOD, { ip: ip(88) })).j.reason, 'paused');
  const made = (await A.go('sign-in-tries', { token, body: { link: true } })).j; assert.equal(made.ok, true); assert.match(made.link, /^n1\.\d{13}\.[\w-]{12}\.[\w-]{32}$/); assert.ok(Math.abs(made.until - Date.now() - 10 * MIN) < 5000); assert.ok(!S.bodies.some((x) => x.includes(made.link.split('.')[2])), 'the link itself is not on the list before it is used');
  for (const t of [made.link, made.link.replace('n1.', 'v1.')]) { assert.deepEqual((await A.go('boot', { method: 'GET', token: t })).j, { ok: false, reason: 'locked' }, 'the link alone opens nothing'); assert.equal((await A.go('board', { method: 'GET', token: t })).s, 401); } assert.equal((await B.tryIt(word(), { ip: ip(88), link: made.link })).j.reason, 'wrong', 'the passcode is still checked');
  const [more, yes] = await Promise.all([B.bad(20, (i) => ({ ip: ip(i + 30) })), B.tryIt(GOOD, { ip: ip(88), link: made.link })]); assert.equal(looked(more), 0, 'new devices stay paused'); assert.equal(yes.j.ok, true); assert.match(yes.set, /^ava_hq_d=d1\./, 'and the new device is known from now on');
  assert.equal((await copy(S).go('sign-in-tries', { method: 'GET', token })).j.paused, true, 'making or using a link never clears the count');
});
test('a sign-in link runs out, cannot be made up, has a count of its own and ends with the passcode', async (t) => {
  setCode(); const S = store(), A = copy(S), token = (await A.tryIt(GOOD)).j.token; await A.bad(16, (i) => ({ ip: ip(i) })); const get = async () => (await A.go('sign-in-tries', { token, body: { link: true } })).j, one = (await get()).link, [v, t0, id, sig] = one.split('.');
  for (const link of [[v, String(Number(t0) + 9e6), id, sig].join('.'), [v, t0, id.slice(1) + (id[0] === 'A' ? 'B' : 'A'), sig].join('.'), [v, t0, id, 'A'.repeat(32)].join('.'), 'n1.x', { a: 1 }, ['n1'], 'x'.repeat(5000)]) assert.equal((await A.tryIt(GOOD, { ip: ip(70), link })).j.reason, 'paused');
  assert.equal(looked(await A.bad(12, (i) => ({ link: one, ip: ip(i) }))), 8); assert.equal((await A.tryIt(GOOD, { link: one })).j.reason, 'slow');
  const two = (await get()).link; assert.equal((await A.tryIt(GOOD, { ip: ip(71), link: two })).j.ok, true, 'the next link has its own count');
  const real = Date.now; Date.now = () => real() + 10 * MIN + 1000; try { const no = await A.tryIt(GOOD, { ip: ip(72), link: two }); assert.equal(no.j.reason, 'paused'); assert.match(no.j.msg, /^That sign-in link has run out\. Make a new one, or try again in \d+ minutes\.$/); } finally { Date.now = real; }
  for (let i = 0; i < 3; i++) assert.equal((await get()).ok, true); assert.deepEqual(await get(), { ok: false, reason: 'enough' }, 'five a day'); S.age(DAY + MIN, (r) => r.d === 2); const six = await get(); assert.equal(six.ok, true);
  setCode(); const C = copy(S); await C.bad(16, (i) => ({ ip: ip(i) })); assert.equal((await C.tryIt(GOOD, { ip: ip(73), link: six.link })).j.reason, 'paused', 'a new passcode ends every link'); S.down = true; assert.equal((await A.go('sign-in-tries', { token, body: { link: true } })).s, 401);
});
test('no link is made when the store does not take it', async () => {
  setCode(); const S = store(), A = copy(S), token = (await A.tryIt(GOOD)).j.token; S.noWrite = true; assert.deepEqual((await A.go('sign-in-tries', { token, body: { link: true } })).j, { ok: false, reason: 'busy' });
});
test('a known device gets forty tries a day, and twelve in one copy of the server while the store is down', async () => {
  setCode(); const S = store(), A = copy(S), cookie = jar(await A.tryIt(GOOD)); await A.bad(30, (i) => ({ ip: ip(i) })); let n = 0; for (let i = 0; i < 7; i++) { n += looked(await copy(S).bad(9, { cookie })); S.age(15 * MIN + 1000, (r) => r.d === 1); } assert.equal(n, 40);
  S.down = true; const B = copy(S), real = Date.now; let m = 0, late = 0; Date.now = () => real() + late; try { for (let i = 0; i < 7; i++) { m += looked(await B.bad(9, { cookie })); late += 15 * MIN + 1000; } } finally { Date.now = real; } assert.equal(m, 12, 'and twelve in one copy of the server while the store is down');
});
test('a store that gives no version mark never lets a second new device try', async () => {
  setCode(); const S = store({ noTag: true }), A = copy(S); assert.equal((await A.tryIt(word())).j.reason, 'wrong'); assert.equal((await A.tryIt(GOOD, { ip: ip(3) })).j.reason, 'busy'); assert.equal(S.rows().length, 1);
});
test('the list is long enough for the week limit', async () => {
  setCode(); const S = store(), A = copy(S); await A.tryIt(word()); const row = S.rows()[0]; S.files[FILE] = Array.from({ length: 119 }, (_, i) => Object.assign({}, row, { w: 'i' + i, t: Date.now() - 2 * DAY - i * MIN })); S.tags[FILE]++;
  assert.equal((await copy(S).tryIt(word(), { ip: ip(1) })).j.reason, 'wrong'); assert.equal(S.rows().length, 120); assert.equal((await copy(S).tryIt(GOOD, { ip: ip(2) })).j.reason, 'paused');
});
test('a try that has to wait never reaches the passcode check', async () => {
  setCode(); const S = store(), A = copy(S); await A.bad(6); const was = crypto.pbkdf2Sync; let n = 0; crypto.pbkdf2Sync = (...a) => { n++; return was(...a); };
  try { assert.equal((await A.tryIt(GOOD)).s, 429); assert.equal(n, 0); } finally { crypto.pbkdf2Sync = was; }
});
test('a store that hangs holds a known device for about four seconds, not longer', async () => {
  setCode(); const S = store(), A = copy(S), cookie = jar(await A.tryIt(GOOD)), t0 = Date.now(); S.hang = true; assert.equal((await A.tryIt(GOOD, { cookie })).j.ok, true); assert.ok(Date.now() - t0 < 5000, 'took ' + (Date.now() - t0));
});
test('a flood while new devices are paused does not turn into a flood of store calls', async () => {
  setCode(); const S = store(), A = copy(S); await A.bad(16, (i) => ({ ip: ip(i) })); const was = S.reads + S.writes; for (let i = 0; i < 200; i++) assert.equal((await A.tryIt(word(), { ip: '192.0.2.' + i })).s, 429); assert.ok(S.reads + S.writes - was <= 1);
});
test('with no store connected (a computer of our own) the count still works in memory', async () => {
  const keep = process.env.BLOB_READ_WRITE_TOKEN; delete process.env.BLOB_READ_WRITE_TOKEN; try { setCode(); const S = store(), A = copy(S); assert.equal(looked(await A.bad(9)), 6); assert.equal(S.reads + S.writes, 0); } finally { process.env.BLOB_READ_WRITE_TOKEN = keep; }
});
