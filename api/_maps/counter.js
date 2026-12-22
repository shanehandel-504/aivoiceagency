// api/_maps/counter.js · ONE shared count for every Google Maps request the three relays make
// (api/maps-quote.js, api/maps-twist.js, api/google-pro-suite.js). Dec 22 2026.
// Not a function file: the leading underscore on the folder keeps api/ at 12 functions. No packages.
//
// WHY. Each relay used to count in its own server's memory, so two servers could each spend a full daily cap.
// Now every server sets its units aside in one small file in the private file store hosting already runs
// (the same store as the /hq/ Pulse feed and the consent receipts, BLOB_READ_WRITE_TOKEN). The file holds counts only.
// Nothing a visitor types, no address, no session and no place id is ever written to it.
//
// HOW A UNIT IS SET ASIDE (so two servers can never both take the last one).
//   1. Read the file from origin storage (never a cached copy). The answer carries a version tag.
//   2. Add the units and write the file back with that tag as a condition. If another server wrote in between,
//      the store refuses the write. Then this server reads again and retries (4 tries at most).
//   3. Only a write the store accepted puts units in this server's hand. Those units are then spent locally, one
//      Google request each, with no further store call.
//
// HOW MANY A DAY. For each price line the room for a Pacific day is the STRICTER of
//      the daily cap in code                                  and
//      floor(max(0, free a month - used so far this month - reserve) / days left in the month)
//   "free a month" is 5,000 units a line (Shane's ceiling, Dec 21 2026), or Google's own free amount where that is lower.
//   "used so far this month" = units set aside on the earlier days of this Pacific month. Units a server set aside
//   and never spent still count as used, so the count can only run high, never low.
//   A count file made in the middle of a month (the first one ever, or a new one after the old one was lost) books every
//   earlier day of that month as a full-cap day, and gives nothing out until the next Pacific day, because what was already
//   used that day is not known. So a lost file can only lower the room, never hand a day or a month out twice.
//
// FAIL CLOSED. No store, a store that does not answer, a file that cannot be read, a refused write, a used-up cap or
// a used-up store-write budget all mean take() answers false. The relay then shows its labeled "Typical example" and
// makes 0 Google calls. There is no in-memory fallback any more.
//
// STORE BUDGET. Store writes are metered too ("_w": 160 a day, 5,000 a month, the same formula), so this file stays a
// small user of the store. The hosting plan is Pro, where writes are paid from the plan's monthly credit: 5,000 is about
// 2.5 cents. The day's writes are shared out: the address and trip checks a phone call leans on may use all of them,
// typing, roofs and hubs stop at 70 of every 100, weather and tolls at 50, so page traffic can never switch a call's check
// off. A write the store refused in a race is booked with that server's next good write (8 at most), so on a very busy
// day the true number can sit a little above the meter; 300 good reads a server a day is the hard stop.
// A server's first lease is what the request needs (or the small block its relay names). Each later lease by the same warm server is 4 times its last one, never more than an
// eighth of the daily cap and never past the room left, so a busy day needs few writes and strands few units.
// Every lease starts with a fresh read of the file, so a write is refused only when two servers truly race.
//
// TIME. A request waits 2.5 seconds at most for its units, the wait behind other requests included. After that it is a "no".
// No store call is started with less than 0.7 seconds left, so a request that ran out of time never makes a good store look
// down. A store that really fails is left alone for 15 seconds, then 30, 60 and 120, until it answers again.
//
// WHAT "SHARED" MEANS. shared() is true only on evidence: this server reached the count file, the file is good and the
// weekly proof in it has passed in the last 14 days. The status answers call check() first, one plain read a minute at
// most (one every 5 minutes after the first 60 in a day) and never a write.
//
// WEEKLY PROOF. Once every 7 days the store has to refuse a write that carries a wrong version tag. If it ever
// accepts one, conditional writes cannot be trusted, and this server stops going live until it restarts.
'use strict';

const API = 'https://vercel.com/api/blob/';
const DOC = 'gcounters/v1/state.json';
const PROOF = 'gcounters/v1/proof.json';

// [units a month we plan inside, reserve we never touch] per Google price line.
// The first number is Shane's ceiling of 5,000 units a month (Dec 21 2026), or Google's own free amount where Google's
// is lower. Google's free amounts were read on Google's own price list on Dec 22 2026 and are noted on each line.
const CEILING = 5000;
const BUDGET = {
  'q.routes': [CEILING, 250],   // Compute Routes Essentials, Google free 10,000 (every route call counts here, traffic or not)
  'q.traffic': [CEILING, 250],  // Compute Routes Pro, Google free 5,000 (a route asked with live traffic)
  'q.validate': [CEILING, 250], // Address Validation Pro, Google free 5,000
  't.places': [CEILING, 250],   // Place Details Essentials, Google free 10,000
  't.suggest': [CEILING, 250],  // Autocomplete Requests, Google free 10,000 (the live dock in the browser bills on the same line)
  't.matrix': [CEILING, 250],   // Compute Route Matrix Essentials, Google free 10,000, counted in elements
  't.solar': [CEILING, 250],    // Solar building insights, Google free 10,000
  't.geocode': [CEILING, 250],  // Geocoding, Google free 10,000 (a typed address before a roof, hub or four-shop check)
  't.timezone': [CEILING, 250], // Time Zone, Google free 10,000 (one with each hub check)
  'p.routes': [1000, 50],       // Compute Routes Enterprise, Google free 1,000: LOWER than the ceiling, so 1,000 rules
  'p.weather': [CEILING, 250],  // Weather, Google free 5,000 on its smaller line
  'p.aerial': [CEILING, 250],   // Aerial View, Google free 5,000
  _w: [5000, 0]                 // this file's own store writes
};
const WRITES_A_DAY = 160;
const WRITE_SHARE = { q: 1, t: 0.7, p: 0.5 }; // how much of the day's write room each relay may see used before it stops
const READS_A_DAY = 300;       // store reads one server may make in a day
const LOOKS_FAST = 60;         // status answers: the first 60 plain reads of a day are 1 minute apart, the rest 5 minutes
const TAKE_MS = 2500;          // the longest a request waits for its units
const START_MS = 700;          // no store call is started with less time than this left
const EXTRA_MAX = 8;           // the most unbooked writes one server carries over
const GROW = 4;
const PROOF_EVERY_DAYS = 7;
const KEYS_LIVE = '2026-12-19'; // the first day Google could be asked at all. Days before it need no booking.
const STARTED = '2026-12-21';   // the Pacific day this counter went live: the only day on which a new file gives units out at once

function pday(ms) { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date(ms)); }
function utc(day) { return Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10)); }
function dayAfter(day) { return new Date(utc(day) + 864e5).toISOString().slice(0, 10); }
function daysLeft(day) { return new Date(Date.UTC(+day.slice(0, 4), +day.slice(5, 7), 0)).getUTCDate() - (+day.slice(8, 10)) + 1; }
// Days of doc.month this file did not see: from the 1st (or the day the keys went live) to the day the file was made,
// that day included. They are booked as full-cap days. 0 from the next month on.
function uncounted(doc) {
  if (doc.from.slice(0, 7) !== doc.month) return 0;
  const first = doc.month + '-01', start = KEYS_LIVE > first ? KEYS_LIVE : first;
  return doc.from < start ? 0 : Math.round((utc(doc.from) - utc(start)) / 864e5) + 1;
}
function isDay(s) { return typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(utc(s)); }

// The room a price line has on doc.day: the stricter of the daily cap and the monthly free-tier formula.
function allowance(key, cap, doc) {
  const b = BUDGET[key];
  if (doc.from === doc.day && doc.from > STARTED && key.charAt(0) !== '_') return 0;   // the old file was lost today
  if (!b) return cap;
  const before = (doc.used[key] || 0) + (key.charAt(0) === '_' ? 0 : uncounted(doc) * cap);
  return Math.min(cap, Math.floor(Math.max(0, b[0] - before - b[1]) / daysLeft(doc.day)));
}

// from = the day this file was made · id = a random name for this file, so its sequence is never compared with another file's
function fresh(day) { return { v: 1, id: Math.random().toString(36).slice(2, 10) || 'a', from: day, month: day.slice(0, 7), day, seq: 0, used: {}, today: {}, proof: '' }; }
function counts(o) { return !!o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).every(k => Number.isFinite(o[k]) && o[k] >= 0); }
// A file this code can trust: the right shape, counts only, and a day that is not ahead of this server's clock by more than one.
function valid(j, day) { return !!j && j.v === 1 && isDay(j.day) && j.month === j.day.slice(0, 7) && isDay(j.from) && j.from <= j.day && typeof j.id === 'string' && /^[a-z0-9]{1,12}$/.test(j.id) && counts(j.used) && counts(j.today) && j.day <= dayAfter(day); }
// A copy of the file moved forward to `day` (never back): yesterday's units join the month, a new month starts at zero.
function advance(old, day) {
  const d = old.day > day ? old.day : day;
  const doc = { v: 1, id: old.id, from: old.from, month: old.month, day: old.day, seq: old.seq || 0, used: Object.assign({}, old.used), today: Object.assign({}, old.today), proof: isDay(old.proof) ? old.proof : '' };
  if (old.last) doc.last = old.last;
  if (d !== doc.day) {
    Object.keys(doc.today).forEach(k => { doc.used[k] = (doc.used[k] || 0) + doc.today[k]; });
    if (d.slice(0, 7) !== doc.month) { doc.last = { month: doc.month, used: doc.used }; doc.month = d.slice(0, 7); doc.used = {}; }
    doc.today = {}; doc.day = d;
  }
  return doc;
}

function token() { const t = String(process.env.BLOB_READ_WRITE_TOKEN || '').trim(); return /^vercel_blob_rw_[A-Za-z0-9]+_/.test(t) ? t : ''; }
function storeId(t) { return t.split('_')[3] || ''; }

// create('q', { routes: 300, validate: 160, traffic: 150 }, { min: { ... } }) -> { take, check, shared, state }
// One call per relay module, so every server instance holds its own leases.
function create(ns, caps, opts) {
  opts = opts || {};
  const now = opts.now || Date.now;
  const fetchFn = (url, init) => (opts.fetch || globalThis.fetch)(url, init);
  const min = opts.min || {};
  const full = k => ns + '.' + k;
  const st = { day: '', lease: {}, last: {}, room: {}, noWrites: false, reads: 0, looks: 0, looking: null, downUntil: 0, fails: 0, held: false, provedAt: 0, proofFile: false, extra: 0, id: '', seq: 0, seen: '', seenAt: 0, note: '', chain: Promise.resolve() };

  function setDay(d) { if (d > st.day) { st.day = d; st.lease = {}; st.last = {}; st.room = {}; st.noWrites = false; st.reads = 0; st.looks = 0; st.extra = 0; } }
  // Spend from this server's own lease. All of the request or none of it, in one step with no await.
  function grab(need) {
    setDay(pday(now()));
    const names = Object.keys(need);
    if (names.some(k => (st.lease[k] || 0) < need[k])) return false;
    names.forEach(k => { st.lease[k] -= need[k]; });
    return true;
  }
  // What the last contact with the store showed: 'ok' a good, proven count file · 'new' it answers, no file yet · 'bad'.
  function saw(what) { st.seen = what; st.seenAt = now(); }
  function down(ms, note) { st.downUntil = now() + ms; st.note = note; saw('bad'); return false; }
  // The store did not do its job: leave it alone for 15 seconds, longer each time in a row (2 minutes at most).
  function fail(note) { st.fails++; return down(Math.min(120000, 15000 * Math.pow(2, Math.min(st.fails, 5) - 1)), note); }
  function owe(n) { st.extra = Math.min(EXTRA_MAX, st.extra + n); }

  async function http(url, init, ms, until) {
    ms = Math.max(1, Math.min(ms, until - now()));
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), ms);
    try {
      const r = await fetchFn(url, Object.assign({ signal: ctl.signal }, init));
      const text = await r.text();
      return { status: r.status, ok: !!r.ok, etag: (r.headers && typeof r.headers.get === 'function' && r.headers.get('etag')) || '', text };
    } finally { clearTimeout(timer); }
  }
  function parse(s) { try { return JSON.parse(s); } catch (e) { return null; } }

  // -> { doc, etag } · null when the file is not there · undefined when the store did not give a usable answer
  async function read(t, until, look) {
    const had = { id: st.id, seq: st.seq };
    if (!look && st.reads >= READS_A_DAY) { st.note = 'read budget'; return undefined; }
    try {
      const r = await http('https://' + storeId(t) + '.private.blob.vercel-storage.com/' + DOC + '?cache=0', { headers: { authorization: 'Bearer ' + t, 'accept-encoding': 'identity' } }, 1500, until);
      if (r.status === 404) { if (!look) st.reads++; return null; }
      if (!r.ok) { st.note = 'read ' + r.status; return undefined; }
      if (!look) st.reads++;                                                   // only a read the store answered counts toward the day's 300
      const doc = parse(r.text), tag = r.etag.replace(/^W\//, '');              // the store compares the strong form of the tag
      if (!valid(doc, pday(now()))) { st.note = 'file'; return undefined; }
      if (!tag) { st.note = 'no tag'; return undefined; }                      // a file without its own version tag cannot be written safely
      if (doc.id === had.id && (doc.seq || 0) < had.seq) { st.note = 'old copy'; return undefined; }   // older than a copy this server already had: never build on it
      if (doc.id !== st.id) { st.id = doc.id; st.seq = doc.seq || 0; } else st.seq = Math.max(st.seq, doc.seq || 0);
      return { doc, etag: tag };
    } catch (e) { st.note = 'read timeout'; return undefined; }
  }
  // cond.etag = write only if the file still carries this tag · cond.create = write only if there is no file yet
  // -> { ok, etag } · { conflict: true } when the store refused the condition · { ok: false } on anything else
  async function write(t, path, body, cond, until) {
    const headers = { authorization: 'Bearer ' + t, 'x-api-version': '13', 'x-vercel-blob-store-id': storeId(t), 'x-vercel-blob-access': 'private',
      'x-content-type': 'application/json', 'x-add-random-suffix': '0', 'x-cache-control-max-age': '60', 'x-allow-overwrite': cond.create ? '0' : '1' };
    if (cond.etag) headers['x-if-match'] = cond.etag;
    try {
      const r = await http(API + '?' + new URLSearchParams({ pathname: path }).toString(), { method: 'PUT', body, headers }, 2000, until);
      const j = parse(r.text), code = (j && j.error && j.error.code) || '';
      if (r.ok) return { ok: true, etag: (j && j.etag) ? String(j.etag) : '' };
      if (r.status === 412 || code === 'precondition_failed') return { conflict: true };
      return { ok: false, note: 'write ' + r.status + (code ? ' ' + code : '') };
    } catch (e) { return { ok: false, note: 'write timeout' }; }
  }
  // The weekly proof. true = the store refused the wrong tag, as it must.
  async function proof(t, until) {
    if (!st.proofFile) {                                                       // makes the stand-in file the first time; the store says no after that
      const c = await write(t, PROOF, '{"v":1}', { create: true }, until);
      owe(1); st.proofFile = c.note !== 'write timeout';
    }
    const r = await write(t, PROOF, '{"v":1}', { etag: '"0-this-tag-never-matches"' }, until);
    owe(1);
    if (r.ok) { st.held = true; st.note = 'proof failed'; return false; }      // the store took a write it had to refuse
    if (!r.conflict) { if (r.note !== 'write timeout') st.proofFile = false; return fail('proof ' + (r.note || '')); }
    return true;
  }

  async function refill(t, need, also, until) {
    const names = Object.keys(need), left = () => until - now(), late = () => left() < START_MS;
    let refusedTag = '', tried = '', mine = null;                               // mine: the empty file this call just made (needs no read)
    for (let i = 0; i < 4; i++) {
      if (grab(need)) return true;                                             // an earlier request on this server already topped up
      if (st.held || st.noWrites || now() < st.downUntil || late()) return false;
      // Known since the last look at the file: room only shrinks during a day, so a "no" needs no store call.
      if (names.some(k => st.room[k] !== undefined && need[k] - (st.lease[k] || 0) > st.room[k])) return false;
      let snap = mine; mine = null;
      if (!snap) {
        snap = await read(t, until);
        if (snap === undefined) return fail(st.note);
        if (snap === null) {                                                   // no file: make an empty one, then go round again
          if (tried) return fail(tried);                                       // tried once and it is still not there
          if (late()) return false;
          const first = fresh(pday(now()));
          const c = await write(t, DOC, JSON.stringify(first), { create: true }, until);
          owe(1); tried = c.note || 'create';
          if (c.ok && c.etag) { mine = { doc: first, etag: c.etag }; st.id = first.id; st.seq = 0; }
          continue;
        }
        // The store refused this very tag a moment ago, and no other server has written since: its tags do not work here.
        if (snap.etag === refusedTag) return fail('tag');
      }
      const doc = advance(snap.doc, pday(now()));
      setDay(doc.day);
      // This call works on its own copy of the room: another request may start a new day on this server while the proof runs.
      const room = {};
      Object.keys(caps).forEach(k => { room[k] = Math.max(0, allowance(full(k), caps[k], doc) - (doc.today[full(k)] || 0)); });
      st.room = Object.assign({}, room);
      const short = {};
      names.forEach(k => { const s = need[k] - (st.lease[k] || 0); if (s > 0) short[k] = s; });
      if (!Object.keys(short).length) continue;
      if (Object.keys(short).some(k => short[k] > room[k])) return false;
      const wroom = Math.max(0, Math.floor(allowance('_w', WRITES_A_DAY, doc) * (WRITE_SHARE[ns] || 0.5)) - (doc.today._w || 0));
      const due = !doc.proof || utc(doc.day) - utc(doc.proof) >= PROOF_EVERY_DAYS * 864e5;
      if (due && !(st.provedAt && now() - st.provedAt < 864e5)) {
        if (wroom < 3 + st.extra) { st.noWrites = true; return false; }
        if (left() < 2 * START_MS) return false;
        if (!(await proof(t, until))) return false;
        st.provedAt = now();
        if (pday(now()) > doc.day) continue;                                   // midnight passed while the proof ran: start over on the new day
      }
      const ops = 1 + st.extra;                                                // this write, plus store writes not booked yet
      if (wroom < ops) { st.noWrites = true; return false; }
      if (due) doc.proof = doc.day;
      const add = {};
      // The block a lease asks for beyond the bare need: the relay's small first block, then 4 times the last lease,
      // never more than an eighth of the daily cap, so one server can never strand a big share of a day.
      const block = k => Math.max(min[k] || 1, Math.min((st.last[k] || 0) * GROW, Math.ceil(caps[k] / 8)));
      Object.keys(short).forEach(k => { add[k] = Math.min(room[k], Math.max(short[k], block(k))); });
      // Units the same visit is about to ask for ride along in this write, so they need no write of their own.
      Object.keys(also || {}).forEach(k => {
        if (caps[k] === undefined || add[k] !== undefined || (st.lease[k] || 0) > 0 || !(room[k] > 0)) return;
        if (!(Number.isInteger(also[k]) && also[k] > 0)) return;
        add[k] = Math.min(room[k], Math.max(also[k], block(k)));
      });
      Object.keys(add).forEach(k => { doc.today[full(k)] = (doc.today[full(k)] || 0) + add[k]; });
      doc.today._w = (doc.today._w || 0) + ops; doc.seq++;
      // Never store a file this code would later refuse to read, and never start a write there is no time to finish.
      if (!valid(doc, pday(now())) || Object.keys(add).some(k => !(Number.isInteger(add[k]) && add[k] > 0))) return fail('sum');
      if (late()) return false;
      const r = await write(t, DOC, JSON.stringify(doc), { etag: snap.etag }, until);
      if (r.ok) {
        st.extra = 0; st.fails = 0; st.note = ''; st.seq = Math.max(st.seq, doc.seq); saw('ok');
        if (st.day === doc.day) Object.keys(add).forEach(k => { st.lease[k] = (st.lease[k] || 0) + add[k]; st.last[k] = add[k]; st.room[k] -= add[k]; });
        continue;                                                              // the top of the loop spends it
      }
      owe(1);                                                                  // a refused or unsure write may still be billed by the store: book it with the next one
      if (r.conflict) {
        refusedTag = snap.etag;                                                // another server wrote first: read again
        st.note = 'busy'; await new Promise(res => setTimeout(res, 25 + Math.floor(Math.random() * 100))); continue;
      }
      return fail(r.note || 'write');                                          // not known whether it landed: nothing is added to the lease
    }
    return grab(need);
  }

  // take({ routes: 1, validate: 2 }) -> true when every unit is set aside (all or nothing), false otherwise.
  // take(need, { traffic: 1 }) also leases the second map, when a store write happens anyway, without spending it.
  async function take(need, also) {
    const names = Object.keys(need || {});
    if (!names.length || names.some(k => caps[k] === undefined || !(Number.isInteger(need[k]) && need[k] > 0))) return false;
    if (grab(need)) return true;
    const t = token();
    if (!t) return false;
    const until = now() + TAKE_MS;                                             // the wait behind other requests counts too
    const run = st.chain.then(() => refill(t, need, also, until));             // one refill at a time per server
    st.chain = run.then(() => {}, () => {});
    try { return await run; } catch (e) { return fail('error'); }
  }
  function shared() { return !!token() && !st.held && st.seen === 'ok' && now() >= st.downUntil; }
  // For the status answers: look at the count file when this server has not touched the store in the last minute, then
  // answer shared(). It reads only. It never writes, never sets a unit aside and never holds up a lookup.
  // Many status requests at once share one read.
  async function check() {
    const t = token();
    if (!t || st.held || now() < st.downUntil) return shared();
    setDay(pday(now()));
    if (st.looking) { await st.looking; return shared(); }
    if (st.seen && now() - st.seenAt < (st.looks < LOOKS_FAST ? 60000 : 300000)) return shared();
    st.looks++;
    st.looking = read(t, now() + 1000, true).then(snap => {
      if (now() < st.downUntil) return;                                        // a lookup found the store down in the meantime
      const day = pday(now()), proven = !!snap && !!snap.doc.proof && utc(day) - utc(snap.doc.proof) <= 2 * PROOF_EVERY_DAYS * 864e5;
      saw(snap === undefined ? 'bad' : proven ? 'ok' : 'new');
    }).catch(() => { saw('bad'); });
    try { await st.looking; } finally { st.looking = null; }
    return shared();
  }
  // off = no store · held = the weekly proof failed · retry = the store did not answer, trying again shortly ·
  // budget = today's store writes are used up · ok = the count file is good and proven · new = the store answers, the
  // next lookup will make or prove the file · ready = nothing asked yet
  function state() {
    return !token() ? 'off' : st.held ? 'held' : (now() < st.downUntil || st.seen === 'bad') ? 'retry' : st.noWrites ? 'budget' : st.seen === 'ok' ? 'ok' : st.seen === 'new' ? 'new' : 'ready';
  }
  return { take, check, shared, state, _st: st };
}

module.exports = { create, allowance, advance, valid, fresh, daysLeft, pday, BUDGET, CEILING, WRITES_A_DAY, WRITE_SHARE, LOOKS_FAST, TAKE_MS, KEYS_LIVE, STARTED, uncounted, DOC, PROOF };
