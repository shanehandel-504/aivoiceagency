// node tools/google-counter-check.mjs · the shared Google Maps counter (api/_maps/counter.js), Dec 22 2026
// Stand-in store, stand-in clock. No network, no Google call, no send, $0.
// It proves: the room for a day is the stricter of the daily cap and the monthly free-tier formula · a request gets
// every unit it asked for or none · many servers at once can never take more than the room · every failure of the
// store answers "no" (the relay then shows its labeled example) · the store holds counts only.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const C = require(path.join(ROOT, 'api', '_maps', 'counter.js'));
const { standIn, TOKEN } = require('./store-stand-in.js');

const say = (s) => process.stdout.write(s + '\n');
let pass = 0, fail = 0;
function check(name, cond, detail) { if (cond) { pass++; say('PASS  ' + name); } else { fail++; say('FAIL  ' + name + (detail !== undefined ? '  ->  ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : '')); } }

const noon = (y, m, d) => Date.UTC(y, m - 1, d, 20, 0, 0);          // 12:00 Pacific standard time
const DAYMS = 864e5;
const Q = { routes: 300, validate: 160, traffic: 150 };
const T = { places: 250, matrix: 45, solar: 150, suggest: 300, geocode: 160, timezone: 45 };
const P = { weather: 250, routes: 30, aerial: 150, speed: 250 };
function mk(ns, caps, S, clock, more) { return C.create(ns, caps, Object.assign({ fetch: S.fetch, now: () => clock.t }, more || {})); }
function on() { process.env.BLOB_READ_WRITE_TOKEN = TOKEN; }
function off() { delete process.env.BLOB_READ_WRITE_TOKEN; }
const doc0 = (day, today, used, extra) => Object.assign({ v: 1, id: 'seeded', from: '2026-11-30', month: day.slice(0, 7), day, seq: 0, used: used || {}, today: today || {}, proof: day }, extra || {});
async function drain(m, need, max) { let n = 0; for (let i = 0; i < max; i++) if (await m.take(need)) n++; return n; }

// ───────────────────────── 1 · the formula ─────────────────────────
say('— the room for a day = the stricter of the daily cap and the monthly formula');
{
  const jan1 = doc0('2027-01-01'), feb1 = doc0('2027-02-01'), dec21 = C.fresh('2026-12-21');
  const A = (k, cap, d) => C.allowance(k, cap, d);
  check('Jan 1 (31 days) · routes: floor((5000 - 0 - 250) / 31) = 153, under the cap of 300', A('q.routes', 300, jan1) === 153);
  check('Jan 1 · address checks 153 (cap 160) · places 153 (cap 250) · typing 153 (cap 300) · weather 153 (cap 250)', A('q.validate', 160, jan1) === 153 && A('t.places', 250, jan1) === 153 && A('t.suggest', 300, jan1) === 153 && A('p.weather', 250, jan1) === 153);
  check('Jan 1 · the daily cap rules where it is the stricter one: traffic 150, matrix 45, solar 150, aerial 150', A('q.traffic', 150, jan1) === 150 && A('t.matrix', 45, jan1) === 45 && A('t.solar', 150, jan1) === 150 && A('p.aerial', 150, jan1) === 150);
  check('Jan 1 · toll routes use Google\'s own lower free amount (1,000): floor((1000 - 50) / 31) = 30', A('p.routes', 30, jan1) === 30 && C.BUDGET['p.routes'][0] === 1000 && C.CEILING === 5000);
  check('Feb 1 (28 days) · routes floor(4750 / 28) = 169', A('q.routes', 300, feb1) === 169);
  const mid = doc0('2027-01-16', {}, { 'q.routes': 4000 });
  check('Jan 16 with 4,000 used · routes floor((5000 - 4000 - 250) / 16) = 46', A('q.routes', 300, mid) === 46);
  const spent = doc0('2027-01-16', {}, { 'q.routes': 4750 }), over = doc0('2027-01-16', {}, { 'q.routes': 9999 });
  check('the reserve of 250 is never touched: 4,750 used leaves 0, and so does anything above it', A('q.routes', 300, spent) === 0 && A('q.routes', 300, over) === 0);
  const last = doc0('2027-01-31', {}, { 'q.routes': 4600 });
  check('last day of the month · what is left above the reserve, never more than the cap', A('q.routes', 300, last) === 150 && C.daysLeft('2027-01-31') === 1 && C.daysLeft('2028-02-01') === 29);
  check('Dec 21 2026 · the 3 days before this counter existed are booked as full-cap days: routes floor((5000 - 900 - 250) / 11) = 350, so the cap of 300 rules', A('q.routes', 300, dec21) === 300 && C.uncounted(dec21) === 3 && C.STARTED === '2026-12-21');
  const lost = C.fresh('2027-01-20');
  check('a file made on Jan 20 (the old one was lost) gives out 0 units that day on every price line and books 20 full-cap days: routes 20 x 300 leaves 0 on Jan 21, matrix 20 x 45 leaves 45 a day from Jan 21, and Feb 1 starts clean', C.uncounted(lost) === 20 && Object.keys(C.BUDGET).concat('p.speed').every((k) => k === '_w' || A(k, 250, lost) === 0) && A('_w', 160, lost) > 0 && A('q.routes', 300, C.advance(lost, '2027-01-21')) === 0 && A('t.matrix', 45, C.advance(lost, '2027-01-21')) === 45 && A('q.routes', 300, C.advance(lost, '2027-02-01')) === 169 && C.uncounted(C.advance(lost, '2027-02-01')) === 0, [C.uncounted(lost), A('q.routes', 300, lost)]);
  check('Dec 21 2026 · toll routes floor((1000 - 90 - 50) / 11) = 78, so the cap of 30 rules', A('p.routes', 30, dec21) === 30);
  check('store writes · 160 a day, 5,000 a month, by the same formula', A('_w', C.WRITES_A_DAY, jan1) === 160 && C.WRITES_A_DAY === 160 && C.BUDGET._w[0] === 5000 && A('_w', 160, doc0('2027-01-31', {}, { _w: 4990 })) === 10);
  const all = Object.keys(C.BUDGET).filter((k) => k !== '_w');
  check('every counted price line plans inside 5,000 a month or less (' + all.length + ' lines)', all.every((k) => C.BUDGET[k][0] <= 5000 && C.BUDGET[k][1] > 0), C.BUDGET);
}

// ───────────────────────── 2 · one server ─────────────────────────
say('— one server');
{
  on(); const S = standIn(), clock = { t: noon(2026, 12, 21) }, m = mk('q', Q, S, clock);
  check('before anything is asked · sharedCounter false (no evidence yet), state "ready", 0 store calls', m.shared() === false && m.state() === 'ready' && S.log.urls.length === 0);
  check('a status look before the first lookup ever · one read, no write, state "new", sharedCounter still false', (await m.check()) === false && m.state() === 'new' && S.log.reads === 1 && S.log.writes === 0);
  const ok = await m.take({ routes: 1, validate: 1 }, { traffic: 1 });
  const d = S.doc();
  check('first ever request · makes the file, runs the proof, sets the units aside', ok === true && d && d.day === '2026-12-21' && d.month === '2026-12' && d.today['q.routes'] === 1 && d.today['q.validate'] === 1 && d.today['q.traffic'] === 1, d);
  check('the proof ran and the store refused the wrong tag · file stamped with the proof day', d.proof === '2026-12-21' && S.files.has(C.PROOF) && S.log.refused === 1 && m.state() === 'ok' && m.shared() === true);
  check('every store write is booked: 4 writes made, 4 on the meter', d.today._w === 4 && S.log.writes === 4, { w: d.today._w, writes: S.log.writes });
  const before = S.log.urls.length; const t1 = await m.take({ traffic: 1 });
  check('the unit that rode along is spent with no store call', t1 === true && S.log.urls.length === before);
  await m.take({ routes: 1 }); await m.take({ routes: 1 }); await m.take({ routes: 1 }); await m.take({ routes: 1 });
  const w2 = S.log.writes; await m.take({ routes: 1 });
  const d2 = S.doc();
  check('a warm server leases 1, then 4, then 16: the 6th route is the third write', d2.today['q.routes'] === 21 && S.log.writes === w2 + 1, d2.today);
}
{
  on(); const S = standIn(), clock = { t: noon(2026, 12, 21) }, m = mk('t', T, S, clock);
  const n = await drain(m, { matrix: 1 }, 80), d = S.doc();
  check('daily cap · 80 single matrix units asked, exactly 45 given, 45 in the store', n === 45 && d.today['t.matrix'] === 45, { n, d: d.today });
  check('a lease never passes an eighth of the cap (6 of 45) once the server is warm', S.log.bodies.filter((b) => b.path === C.DOC).length >= 8);
  const w = S.log.writes, r = S.log.reads; const no = await m.take({ matrix: 1 });
  check('once the room is gone a "no" costs 0 store calls', no === false && S.log.writes === w && S.log.reads === r);
  const places = await m.take({ places: 1 });
  check('another price line on the same server still goes live', places === true);
}
{
  on(); const S = standIn(), clock = { t: noon(2026, 12, 21) };
  S.seed(doc0('2026-12-21', { 'q.validate': 159 }));
  const m = mk('q', Q, S, clock); const w = S.log.writes;
  const two = await m.take({ routes: 1, validate: 2 });
  check('all or nothing · 2 address units asked with 1 left: no, and nothing is written (no route unit used up)', two === false && S.log.writes === w && S.doc().today['q.routes'] === undefined && S.doc().today['q.validate'] === 159);
  const one = await m.take({ routes: 1, validate: 1 });
  check('the last address unit still goes to a request that fits', one === true && S.doc().today['q.validate'] === 160);
  check('a bad ask is a "no": unknown name, zero, negative, not a number, empty', (await m.take({ nope: 1 })) === false && (await m.take({ routes: 0 })) === false && (await m.take({ routes: -1 })) === false && (await m.take({ routes: NaN })) === false && (await m.take({})) === false && (await m.take()) === false);
}

// ───────────────────────── 3 · the month ─────────────────────────
say('— a whole month, day by day');
{
  on(); const S = standIn(), clock = { t: noon(2027, 1, 1) }; let total = 0; const perDay = []; S.seed(doc0('2026-12-31'));
  for (let day = 1; day <= 31; day++) {
    clock.t = noon(2027, 1, day);
    const m = mk('q', Q, S, clock);                       // a new server each day, asking far more than the room
    const n = await drain(m, { routes: 1 }, 320); perDay.push(n); total += n;
  }
  const d = S.doc();
  // floor() leaves a few units over each day; the formula hands them back late in the month, so the last days read 154.
  check('January · every day gives 153 or 154 routes (the monthly formula), never the 300 cap', perDay.every((n) => n === 153 || n === 154), perDay);
  check('January total 4,750 exactly · 5,000 minus the 250 reserve, never a unit more', total === 4750 && (d.used['q.routes'] || 0) + d.today['q.routes'] === 4750, { total, used: d.used['q.routes'], today: d.today['q.routes'] });
  clock.t = noon(2027, 2, 1); const m = mk('q', Q, S, clock); const n = await drain(m, { routes: 1 }, 320), f = S.doc();
  check('Feb 1 · the month starts again at zero: 169 routes, January kept as "last"', n === 169 && f.month === '2027-02' && f.used['q.routes'] === undefined && f.last && f.last.month === '2027-01' && f.last.used['q.routes'] === 4750, { n, f });
}
{
  on(); const S = standIn(), clock = { t: noon(2027, 1, 10) };
  S.seed(doc0('2027-01-10', {}, { 'q.routes': 4700 }));
  const m = mk('q', Q, S, clock); const n = await drain(m, { routes: 1 }, 20);
  check('a heavy month · 4,700 used by Jan 10 leaves floor(50 / 22) = 2 routes a day', n === 2, n);
  S.seed(doc0('2027-01-10', {}, { 'q.routes': 4750 })); const m2 = mk('q', Q, S, clock);
  check('free amount used up to the reserve · 0 routes, every request shows the example', (await m2.take({ routes: 1 })) === false && S.doc().today['q.routes'] === undefined);
}
{
  on(); const S = standIn(), clock = { t: noon(2026, 12, 21) }, m = mk('q', Q, S, clock);
  for (let i = 0; i < 6; i++) await m.take({ routes: 1 });      // leases 1 + 4 + 16 = 21, spends 6
  clock.t += DAYMS;
  const w = S.log.writes; const ok = await m.take({ routes: 1 }), d = S.doc();
  check('midnight Pacific · units leased yesterday are not spendable today; they join the month as used', ok === true && S.log.writes === w + 1 && d.day === '2026-12-22' && d.used['q.routes'] === 21 && d.today['q.routes'] === 1, d);
  check('yesterday\'s store writes join the month too', d.used._w >= 6 && d.today._w === 1, d);
}

// ───────────────────────── 4 · fail closed ─────────────────────────
say('— every failure answers "no" (the relay then shows its labeled example)');
{
  off(); const S = standIn(), clock = { t: noon(2026, 12, 21) }, m = mk('q', Q, S, clock);
  check('no store set up · no, 0 store calls, sharedCounter false, state "off"', (await m.take({ routes: 1 })) === false && S.log.urls.length === 0 && m.shared() === false && m.state() === 'off');
  process.env.BLOB_READ_WRITE_TOKEN = 'not-a-store-token'; check('a token of the wrong shape counts as no store', (await m.take({ routes: 1 })) === false && S.log.urls.length === 0 && m.shared() === false);
}
for (const mode of ['down', 'throw', 'garbage']) {
  on(); const S = standIn({ mode }), clock = { t: noon(2026, 12, 21) };
  if (mode === 'garbage') S.seed(doc0('2026-12-21'));
  const m = mk('q', Q, S, clock);
  const a = await m.take({ routes: 1 }); const calls = S.log.urls.length; const b = await m.take({ routes: 1 });
  check('store ' + (mode === 'down' ? 'answers HTTP 500' : mode === 'throw' ? 'is unreachable' : 'returns something that is not the file') + ' · no, state "retry", and no second store call for 15 seconds', a === false && b === false && S.log.urls.length === calls && m.state() === 'retry' && S.log.writes === 0, { a, b, s: m.state() });
  S.mode = 'ok'; if (mode !== 'garbage') S.files.clear(); clock.t += 16000;
  check('  ...and it goes live again by itself once the store answers', (await m.take({ routes: 1 })) === true && m.state() === 'ok');
}
{
  on(); const S = standIn({ mode: 'hang' }), clock = { t: noon(2026, 12, 21) }, m = mk('q', Q, S, clock);
  const t0 = performance.now(); const a = await m.take({ routes: 1 }); const ms = performance.now() - t0;
  check('store never answers · the request gives up in about 1.5 seconds and answers no', a === false && ms < 2500 && m.state() === 'retry', Math.round(ms));
}
{
  on(); const clock = { t: noon(2026, 12, 21) }; const bad = [];
  for (const [name, d] of [
    ['a file dated two days ahead', doc0('2026-12-23')], ['a negative count', doc0('2026-12-21', { 'q.routes': -5 })], ['a count that is not a number', doc0('2026-12-21', { 'q.routes': '12' })],
    ['a month that does not match its day', Object.assign(doc0('2026-12-21'), { month: '2026-11' })], ['a wrong version', Object.assign(doc0('2026-12-21'), { v: 2 })],
    ['a list where the counts belong', Object.assign(doc0('2026-12-21'), { today: [] })], ['a day that is not a date', Object.assign(doc0('2026-12-21'), { day: 'tomorrow' })],
    ['a file made after its own day', doc0('2026-12-21', {}, {}, { from: '2026-12-22' })], ['a file with no making day', doc0('2026-12-21', {}, {}, { from: undefined })], ['a file with no name', doc0('2026-12-21', {}, {}, { id: 7 })]]) {
    const S = standIn(); S.seed(d); const m = mk('q', Q, S, clock);
    if ((await m.take({ routes: 1 })) !== false || S.log.writes !== 0) bad.push(name);
  }
  check('a file this code cannot trust (10 kinds) · no, and it is never written over', bad.length === 0, bad);
  const S = standIn(); S.seed(doc0('2026-12-22')); const m = mk('q', Q, S, clock);
  check('a file one day ahead (another server\'s clock just passed midnight) is followed, not fought', (await m.take({ routes: 1 })) === true && S.doc().day === '2026-12-22' && S.doc().today['q.routes'] === 1);
}
{
  on(); const S = standIn(), clock = { t: noon(2026, 12, 21) }; S.seed(doc0('2026-12-21')); S.failWrites = 1;
  const m = mk('q', Q, S, clock); const a = await m.take({ routes: 1 });
  check('a write the store did not confirm · no, nothing is added to the server\'s hand', a === false && m._st.lease.routes === undefined && m.state() === 'retry');
  clock.t += 16000; const b = await m.take({ routes: 1 });
  check('  ...the unconfirmed write is still booked on the meter with the next one (2 writes for 1 lease)', b === true && S.doc().today._w === 2, S.doc().today);
}
{
  on(); const S = standIn({ mode: 'accepts-anything' }), clock = { t: noon(2026, 12, 21) }, m = mk('q', Q, S, clock);
  const a = await m.take({ routes: 1 }); const calls = S.log.urls.length; const b = await m.take({ routes: 1 });
  check('a store that accepts a write with the wrong tag fails the proof · no, held, sharedCounter false, no more store calls', a === false && b === false && m.state() === 'held' && m.shared() === false && S.log.urls.length === calls && (S.doc().today['q.routes'] === undefined));
}
{
  on(); const S = standIn(), clock = { t: noon(2026, 12, 21) }; S.seed(doc0('2026-12-21', { _w: 160 }));
  const m = mk('q', Q, S, clock); const a = await m.take({ routes: 1 }); const calls = S.log.urls.length; const b = await m.take({ routes: 1 });
  check('today\'s store-write budget used up (160) · no, state "budget", 0 writes, no further store calls today', a === false && b === false && S.log.writes === 0 && S.log.urls.length === calls && m.state() === 'budget');
  clock.t += DAYMS; check('  ...and it is live again the next Pacific day', (await m.take({ routes: 1 })) === true);
  const S2 = standIn(); S2.seed(doc0('2026-12-10', { _w: 158 })); const m2 = mk('q', Q, S2, { t: noon(2026, 12, 21) });   // proof due: needs 3 writes, 2 left... on a new day there is room
  check('an old file (12 days) · the weekly proof runs again before the first lease', (await m2.take({ routes: 1 })) === true && S2.doc().proof === '2026-12-21' && S2.log.refused >= 1);
}
{
  on(); const clock = { t: noon(2026, 12, 21) };
  const S = standIn({ mode: 'no-tag' }); S.seed(doc0('2026-12-21')); const m = mk('q', Q, S, clock); const a = await m.take({ routes: 1 });
  check('a file answer with no version tag · no, and nothing is written', a === false && S.log.writes === 0 && m.state() === 'retry' && (await m.check()) === false);
  const S2 = standIn({ mode: 'weak-tag' }); S2.seed(doc0('2026-12-21')); const m2 = mk('q', Q, S2, clock); const b = await drain(m2, { routes: 1 }, 30);
  check('a tag marked weak (W/"...", what a compressed answer carries) · its strong form is used, 30 of 30 leased', b === 30 && S2.log.refused === 0);
  const S3 = standIn({ mode: 'other-tag' }); S3.seed(doc0('2026-12-21', { 'q.routes': 3 })); const m3 = mk('q', Q, S3, clock); const c = await m3.take({ routes: 1 }), w = S3.log.writes; const again = await m3.take({ routes: 1 });
  check('a store that refuses the very tag it hands out · no after one try, sharedCounter false, then left alone', c === false && again === false && w === 1 && S3.log.writes === 1 && m3.shared() === false && m3.state() === 'retry' && S3.doc().today['q.routes'] === 3, { w, s: m3.state() });
}

// ───────────────────────── 5 · many servers at once ─────────────────────────
say('— many servers at once (one process, real interleaving through a slow stand-in store)');
{
  on(); const S = standIn({ delay: () => Math.floor(Math.random() * 6) }), clock = { t: noon(2026, 12, 21) };
  const servers = Array.from({ length: 8 }, () => mk('t', T, S, clock));
  const asks = []; for (let i = 0; i < 400; i++) asks.push(servers[i % 8].take({ matrix: 1 }));
  let got = (await Promise.all(asks)).filter(Boolean).length;
  const mid = S.doc().today['t.matrix'] || 0;
  check('8 servers, 400 asks at the same moment for a room of 45 · never more than 45 given', got <= 45 && mid <= 45, { got, mid });
  for (let round = 0; round < 6; round++) for (const s of servers) got += await drain(s, { matrix: 1 }, 12);
  const d = S.doc(), held = servers.reduce((n, s) => n + (s._st.lease.matrix || 0), 0);
  check('...then asked until dry · exactly 45 given in all, 45 in the store, 0 left in any hand', got === 45 && d.today['t.matrix'] === 45 && held === 0, { got, store: d.today['t.matrix'], held });
  check('the store refused the racing writes (' + S.log.refused + ') and every write is on the meter', S.log.refused > 1 && d.today._w <= S.log.writes && d.today._w >= S.log.bodies.filter((b) => b.path === C.DOC).length, { w: d.today._w, writes: S.log.writes });
}
{
  on(); const S = standIn({ delay: () => Math.floor(Math.random() * 4) }), clock = { t: noon(2027, 1, 5) }; S.seed(doc0('2027-01-04'));
  const quote = [0, 1, 2].map(() => mk('q', Q, S, clock)), twist = [0, 1, 2].map(() => mk('t', T, S, clock)), suite = [0, 1].map(() => mk('p', P, S, clock));
  const given = {}; const add = (k, n) => { given[k] = (given[k] || 0) + n; };
  const jobs = [];
  for (let i = 0; i < 900; i++) {
    const r = i % 3;
    if (r === 0) { const shop = i % 2 ? 2 : 1; jobs.push(quote[i % 3].take({ routes: 1, validate: shop }, { traffic: 1 }).then((ok) => { if (ok) { add('q.routes', 1); add('q.validate', shop); } })); }
    else if (r === 1) { const el = i % 2 ? 7 : 4; jobs.push(twist[i % 3].take({ matrix: el }).then((ok) => { if (ok) add('t.matrix', el); })); jobs.push(twist[(i + 1) % 3].take({ places: 1, suggest: 1 }).then((ok) => { if (ok) { add('t.places', 1); add('t.suggest', 1); } })); }
    else { jobs.push(suite[i % 2].take({ routes: 1 }).then((ok) => { if (ok) add('p.routes', 1); })); jobs.push(suite[(i + 1) % 2].take({ weather: 2 }).then((ok) => { if (ok) add('p.weather', 2); })); }
    if (i % 60 === 59) { await Promise.all(jobs.splice(0)); }
  }
  await Promise.all(jobs);
  const d = S.doc(), caps = { 'q.routes': 300, 'q.validate': 160, 'q.traffic': 150, 't.matrix': 45, 't.places': 250, 't.suggest': 300, 'p.routes': 30, 'p.weather': 250 };
  const bad = Object.keys(caps).filter((k) => { const room = C.allowance(k, caps[k], d); return (given[k] || 0) > room || (d.today[k] || 0) > room || (given[k] || 0) > (d.today[k] || 0); });
  check('8 servers of all three relays on one file, mixed asks, Jan 5 · no price line passes its room, and nothing is given that the store did not set aside', bad.length === 0, { bad, given, today: d.today });
  check('...and the caps really were reached: address checks ' + given['q.validate'] + ' of ' + C.allowance('q.validate', 160, d) + ', matrix ' + given['t.matrix'] + ' of 45, toll routes ' + given['p.routes'] + ' of 30', given['q.validate'] >= 140 && given['t.matrix'] >= 38 && given['p.routes'] === 30, given);
}

// ───────────────────────── 5b · what the independent review asked for ─────────────────────────
say('— the points an independent review raised, each with its own test');
{ // sharedCounter is evidence, not a setting
  on(); const S = standIn(), clock = { t: noon(2026, 12, 21) }; S.seed(doc0('2026-12-21', { 'q.routes': 12 }));
  const m = mk('q', Q, S, clock); const seen = [];
  for (let i = 0; i < 30; i++) seen.push(await m.check());
  check('status look at a good, proven count file · true, and 30 looks in a minute make 1 read and 0 writes', seen.every(Boolean) && m.state() === 'ok' && S.log.reads === 1 && S.log.writes === 0 && S.doc().today['q.routes'] === 12, { r: S.log.reads, w: S.log.writes });
  S.mode = 'down'; clock.t += 61000;
  check('the store goes down · the next look says false, state "retry"', (await m.check()) === false && m.state() === 'retry');
  S.mode = 'ok'; clock.t += 61000;
  check('...and true again by itself once it answers', (await m.check()) === true && m.state() === 'ok');
  const S2 = standIn(), c2 = { t: noon(2026, 12, 21) - 12 * 36e5 + 1000 }, m2 = mk('q', Q, S2, c2); S2.seed(doc0('2026-12-21')); let oldest = 0, day = 0;
  for (; C.pday(c2.t) === '2026-12-21'; c2.t += 30000, day++) { await m2.check(); oldest = Math.max(oldest, c2.t - m2._st.seenAt); }
  check('a status page asked every 30 seconds all day (' + day + ' times) · ' + S2.log.reads + ' reads, 0 writes, and the evidence is never more than 5 minutes old', day === 2880 && S2.log.reads <= 340 && S2.log.writes === 0 && oldest <= 300000, { reads: S2.log.reads, oldest });
  const S4 = standIn({ delay: 5 }), m4 = mk('q', Q, S4, { t: noon(2026, 12, 21) }); S4.seed(doc0('2026-12-21')); const all = await Promise.all(Array.from({ length: 200 }, () => m4.check()));
  check('200 status requests at the same moment share 1 read, and all 200 say true', all.every(Boolean) && S4.log.reads === 1, S4.log.reads);
  const aged = async (proof) => { const s = standIn(); s.seed(doc0('2027-03-24', {}, {}, { proof })); const x = mk('q', Q, s, { t: noon(2027, 3, 24) }); return [await x.check(), x.state()].join(); };
  check('the weekly proof has to be recent · 14 days old still counts, 15 days or 82 days or none does not', (await aged('2027-03-10')) === 'true,ok' && (await aged('2027-03-09')) === 'false,new' && (await aged('2027-01-01')) === 'false,new' && (await aged('')) === 'false,new');
  const S3 = standIn({ mode: 'down' }), m3 = mk('q', Q, S3, { t: noon(2026, 12, 21) }); await m3.take({ routes: 1 });
  check('a lookup that found the store down also turns sharedCounter false', m3.shared() === false && m3.state() === 'retry');
}
{ // midnight passes while the weekly proof is running
  on(); const clock = { t: Date.UTC(2026, 11, 22, 7, 59, 59, 500) }, S = standIn(); S.seed(Object.assign(doc0('2026-12-21', { 'q.routes': 40 }), { proof: '2026-12-10' }));
  const real = S.fetch; let writes = 0; S.fetch = async (u, i) => { if (i && i.method === 'PUT' && ++writes === 1) clock.t += 900; return real(u, i); };
  const m = mk('q', Q, S, clock); const both = await Promise.all([m.take({ routes: 1 }), m.take({ routes: 1, validate: 1 })]); const d = S.doc();
  check('midnight passes during the proof · both requests answered, the new day is right, no empty or broken number is written', both.every((x) => typeof x === 'boolean') && both[0] === true && d.day === '2026-12-22' && d.used['q.routes'] === 40 && C.valid(d, '2026-12-22') && S.log.bodies.every((b) => !/null|NaN/.test(b.body)), { both, d });
}
{ // one relay's traffic cannot switch the others off
  on(); const clock = { t: noon(2027, 1, 5) }; const at = async (ns, caps, need, w) => { const S = standIn(); S.seed(doc0('2027-01-05', { _w: w })); return mk(ns, caps, S, clock).take(need); };
  const r = [await at('t', T, { solar: 1 }, 111), await at('t', T, { solar: 1 }, 112), await at('p', P, { weather: 2 }, 79), await at('p', P, { weather: 2 }, 80), await at('q', Q, { routes: 1 }, 112), await at('q', Q, { routes: 1 }, 159), await at('q', Q, { routes: 1 }, 160)];
  check('store writes are shared out · roofs and hubs stop at 112 of 160, weather and tolls at 80, address and trip checks may use all 160', JSON.stringify(r) === JSON.stringify([true, false, true, false, true, true, false]), r);
}
{ // a slow store: the whole wait has one limit
  on(); const S = standIn({ delay: 900 }), m = C.create('q', Q, { fetch: S.fetch }); S.seed(doc0(C.pday(Date.now())));
  const t0 = performance.now(); const rs = await Promise.all([1, 2, 3, 4, 5].map(() => m.take({ routes: 60 }).then((ok) => ({ ok, ms: performance.now() - t0 }))));
  const worst = Math.max(...rs.map((x) => x.ms));
  check('slow store (0.9 seconds a call), 5 requests in a row · every one is answered inside ' + C.TAKE_MS / 1000 + ' seconds, the queue included (' + (worst / 1000).toFixed(2) + ')', worst < C.TAKE_MS + 250 && rs.some((x) => !x.ok), rs);
}
{ // a file that cannot be made is tried once, then left alone
  on(); const S = standIn(), clock = { t: noon(2026, 12, 21) }; S.failWrites = 99; const m = mk('q', Q, S, clock);
  const a = await m.take({ routes: 1 }), w = S.log.writes, b = await m.take({ routes: 1 });
  check('the first file cannot be made · one write tried, then 15 quiet seconds', a === false && b === false && w === 1 && S.log.writes === 1 && m.state() === 'retry', { w, now: S.log.writes });
  for (let i = 0; i < 30; i++) { clock.t += 121000; await m.take({ routes: 1 }); }
  check('30 failed writes · at most 8 are carried over to the meter', m._st.extra === 8, m._st.extra);
  S.failWrites = 0; clock.t += 121000; check('...and the next good write books them', (await m.take({ routes: 1 })) === true && S.doc().today._w >= 9 && m._st.extra === 0, S.doc() && S.doc().today);
  const S2 = standIn(), c2 = { t: noon(2026, 12, 21) }; S2.seed(doc0('2026-12-21')); S2.failWrites = 3; const m2 = mk('q', Q, S2, c2); for (let i = 0; i < 3; i++) { await m2.take({ routes: 1 }); c2.t += 121000; }
  const had = m2._st.extra; c2.t += DAYMS; await m2.take({ routes: 1 }); check('carried writes do not cross midnight', had === 3 && S2.doc().today._w === 1, { had, w: S2.doc().today._w });
}
{ // never build on an older copy of the file than one already seen
  on(); const S = standIn(), clock = { t: noon(2026, 12, 21) }, m = mk('q', Q, S, clock); await m.take({ routes: 1 }); const old = S.doc(); await m.take({ routes: 1 }); const w = S.log.writes;
  for (let i = 0; i < 4; i++) await m.take({ routes: 1 }); S.seed(old); const no = await m.take({ routes: 60 });
  check('the store hands back an older copy of the file · no, and it is not written over', no === false && S.log.writes <= w + 1 && S.doc().seq === old.seq && m.state() === 'retry', { no, s: m.state() });
}

{ // a long outage does not use up the day
  on(); const S = standIn({ mode: 'down' }), clock = { t: noon(2026, 12, 21) }, m = mk('q', Q, S, clock); S.seed(doc0('2026-12-21'));
  for (let i = 0; i < 456; i++) { await m.take({ routes: 1 }); clock.t += 10000; }      // 76 minutes, one visitor every 10 seconds
  const tries = S.log.reads + S.log.urls.length; S.mode = 'ok'; let wait = 0; while (!(await m.take({ routes: 1 })) && wait < 600) { clock.t += 5000; wait += 5; }
  check('the store is down for 76 minutes · tried ' + S.log.urls.length + ' times, never hammered, and live again within 2 minutes of its return (' + wait + ' seconds)', tries < 100 && wait <= 120 && m.state() === 'ok', { tries, wait });
}
{ // a slow but healthy store is never called down by requests that ran out of time
  on(); const S = standIn({ delay: (method) => (method === 'PUT' ? 350 : 120) }), m = C.create('q', Q, { fetch: S.fetch }); const today = C.pday(Date.now()); S.seed(doc0(today, {}, {}, { from: today.slice(0, 7) + '-01', proof: '' }));
  const rs = await Promise.all(Array.from({ length: 12 }, () => m.take({ routes: 12 }))); const n = rs.filter(Boolean).length;
  check('12 requests wait in line at a slow, healthy store with the proof due · ' + n + ' go live, the rest get the example, and the store is never marked down', n >= 1 && n < 12 && m._st.downUntil === 0 && m._st.fails === 0 && m.shared() === true, { n, st: m.state(), note: m._st.note });
}
{ // the count file disappears in the middle of a month
  on(); const S = standIn(), clock = { t: noon(2027, 1, 10) }; S.seed(doc0('2027-01-10', {}, { 't.solar': 900 }, { seq: 500 }));
  const a = mk('t', T, S, clock), b = mk('t', T, S, clock), used = await drain(a, { matrix: 1 }, 80); await b.take({ solar: 1 }); S.files.delete(C.DOC);
  const c = mk('t', T, S, clock); let more = 0; for (const x of [a, b, c]) more += await drain(x, { matrix: 1 }, 60); const d = S.doc();
  check('the count file is lost on Jan 10 after all 45 matrix units were used · 3 servers ask 180 more times that day and get 0', used === 45 && more === 0 && d.from === '2027-01-10' && d.id !== 'seeded' && !d.today['t.matrix'] && C.uncounted(d) === 10, { used, more, d });
  S.files.delete(C.DOC); const e = mk('t', T, S, clock); check('...lost a second time the same day · still 0', (await drain(e, { matrix: 1 }, 20)) === 0 && (await drain(a, { matrix: 1 }, 20)) === 0);
  check('...and the status says false that day (nothing proven yet on the new file)', (await e.check()) === false && e.state() === 'new');
  clock.t += DAYMS; let next = 0; for (const x of [a, b, c, e]) next += await drain(x, { matrix: 1 }, 60); const n = S.doc();
  check('...the next Pacific day every server goes live again on the new file · exactly 45, with 10 full-cap days booked', next === 45 && n.from === '2027-01-10' && n.today['t.matrix'] === 45 && C.uncounted(n) === 10 && C.allowance('t.solar', 150, n) === 150 && (await e.check()) === true, { next, n, solar: C.allowance('t.solar', 150, n) });
  check('...while the lines whose full-cap days fill the month stay low until the 1st', C.allowance('t.suggest', 300, C.advance(n, '2027-01-25')) === Math.floor((5000 - 3000 - 250) / 7));
}

// ───────────────────────── 6 · what the store holds ─────────────────────────
say('— the store holds counts only');
{
  on(); const S = standIn(), clock = { t: noon(2026, 12, 21) };
  const q = mk('q', Q, S, clock), t = mk('t', T, S, clock), p = mk('p', P, S, clock);
  for (let i = 0; i < 40; i++) { await q.take({ routes: 1, validate: 1 }, { traffic: 1 }); await t.take({ suggest: 1 }, { places: 1 }); await t.take({ matrix: 7, geocode: 1, timezone: 1 }); await t.take({ solar: 1 }); await p.take({ weather: 2 }); await p.take({ routes: 1 }); await p.take({ aerial: 1 }); await p.take({ speed: 1 }); }
  const KEY = /^(q\.(routes|validate|traffic)|t\.(places|matrix|solar|suggest|geocode|timezone)|p\.(weather|routes|aerial|speed)|_w)$/;
  const okDoc = (j) => Object.keys(j).every((k) => ['v', 'id', 'from', 'month', 'day', 'seq', 'used', 'today', 'proof', 'last'].includes(k)) && j.v === 1 && /^[a-z0-9]{1,12}$/.test(j.id) && /^\d{4}-\d\d-\d\d$/.test(j.from) && /^\d{4}-\d\d$/.test(j.month) && /^\d{4}-\d\d-\d\d$/.test(j.day) && Number.isInteger(j.seq) &&
    ['used', 'today'].every((g) => Object.keys(j[g]).every((k) => KEY.test(k) && Number.isInteger(j[g][k]) && j[g][k] >= 0)) && (j.proof === '' || /^\d{4}-\d\d-\d\d$/.test(j.proof));
  const docs = S.log.bodies.filter((b) => b.path === C.DOC), other = S.log.bodies.filter((b) => b.path !== C.DOC);
  check('every write to the count file (' + docs.length + ') is version, a random file name, dates, a sequence number and whole-number counts by price line, nothing else', docs.length > 10 && docs.every((b) => okDoc(JSON.parse(b.body))));
  check('the only other file is the proof stand-in, and it holds {"v":1}', other.every((b) => b.path === C.PROOF && b.body === '{"v":1}'));
  check('store addresses carry the two fixed file names only (no query text from a visitor)', S.log.urls.every((u) => /^(GET https:\/\/standin0store\.private\.blob\.vercel-storage\.com\/gcounters\/v1\/state\.json\?cache=0|PUT https:\/\/vercel\.com\/api\/blob\/\?pathname=gcounters%2Fv1%2F(state|proof)\.json)$/.test(u)), S.log.urls.find((u) => !/gcounters/.test(u)));
}

say('');
say(fail ? 'RESULT  ' + fail + ' FAILED, ' + pass + ' passed' : 'RESULT  all ' + pass + ' checks passed · 0 network calls · $0');
process.exit(fail ? 1 : 0);
