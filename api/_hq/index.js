// api/_hq/index.js · the server side of the AVA HQ owner app (aivoiceagency.ai/hq/). Dec 16 2026.
// Served at /api/hq through /api/analytics?fn=hq (vercel.json rewrite), so the project keeps its function count.
// Plain Node, no packages. Read only: it never sends a text or email, never places a call and never spends.
//
//   GET  /api/hq?op=state                      -> { ok, configured }               (no passcode needed, says nothing else)
//   POST /api/hq?op=unlock { passcode, remember } -> { ok, token, exp, config }    (checks the passcode on the server; a wrong try is 200 { ok:false })
//   GET  /api/hq?op=boot    Authorization: Bearer <token> -> { ok, config }
//   GET  /api/hq?op=pulse   Authorization: Bearer <token> -> { ok, sites, callback, counters, n8n, at }
//   POST /api/hq?op=visit   text/plain JSON beacon from the high-intent pages (public, no PII kept) -> { ok, clarity }
//   GET  /api/hq?op=board   Authorization: Bearer <token> -> { ok, html, at }  (the full Command Board, private store)
//        with &part=links -> { ok, rooms, deals, more }  (the private room links for /look/ and All My Links)
//   GET  /api/hq?op=visits  Authorization: Bearer <token> -> { ok, items, today, stored, clarity }  (LIVE VISITOR & ROOM OPENS)
//   Usage (api/_hq/usage.js). Owner token: GET and POST usage. Feed secret: POST usage-ingest (a reading, or { action:'read' })
//   Inbox (api/_hq/inbox.js). Owner token: GET responder-feed · POST responder-review { id, action } · POST responder-approve { id }
//     Feed secret: POST responder-ingest (a card) · responder-claim { id, aid } · responder-sent { id, aid, ok, … } · responder-desk { stage, … }
//     responder-approve is the only door that can start a customer message: one owner tap, one card, one send. This file still sends
//     nothing itself: the tap marks the card and tells the sender, and the sender takes the card once. The feed secret cannot approve,
//     and neither can a sign-in made with the board's read token: the tap works only when HQ_PASSCODE_HASH is set.
//   Voice recorder (api/_hq/voice-recorder.js): GET voice_status · POST voice_chunk (a 30-second bundle) · POST voice_finalize (one file in
//     Drive). Owner token, or the send-only key below. ?action= works as well as ?op= for these three. unlock and boot also answer
//     { voice }: a key that can add voice notes and open nothing else, good for as long as that sign-in. This phone's own cookie is not
//     a way in: it only says which phone is asking, so a key cannot be used from another one.
//
// Passcode: the hosting env holds HQ_PASSCODE_HASH = "pbkdf2$<rounds>$<salt hex>$<hash hex>" (PBKDF2-SHA256).
// The passcode itself is never in the repo, the env or the page. If that key is missing, the existing board
// read token (ANALYTICS_BRIDGE_TOKEN) unlocks the app instead. With neither set the app stays locked.
// The session token is signed with a key derived from that same env value, so changing the passcode signs
// every device out.
//
// Wrong tries (Dec 22 2026) are slowed and held to one shared count, the same for every copy of the server (see "wrong tries" below).
//     GET/POST sign-in-tries   Authorization: Bearer <owner token>   how many wrong tries, and { link: true } to make a sign-in link
'use strict';

const crypto = require('crypto');
const net = require('net');
const tls = require('tls');
const cfg = require('./config.js');
const closer = require('./closer.js');
const scope = require('./scope.js');
const visits = require('./visits.js');
const bookings = require('./bookings.js');
const inbox = require('./inbox.js');
const checks = require('./checks.js');
const usage = require('./usage.js');
const recorder = require('./voice-recorder.js');
const boardStore = require('./board.js');
const pulseLib = require('../_analytics/ai-pulse.js');

const LONG = 90 * 86400000;   // "remember this device"
const SHORT = 12 * 3600000;   // this visit only
let pulseCache = { t: 0, v: null };
const askHits = new Map();   // ip -> [t] for the public room-ask

function send(res, code, obj) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(obj));
}
function secretSource() {
  const h = String(process.env.HQ_PASSCODE_HASH || '').trim();
  if (h) return { kind: 'hash', v: h };
  const t = String(process.env.ANALYTICS_BRIDGE_TOKEN || '').trim();
  if (t.length >= 12) return { kind: 'token', v: t };
  return null;
}
function signKey(src) { return crypto.createHmac('sha256', src.v).update('ava-hq-session-v1').digest(); }
function b64u(buf) { return Buffer.from(buf).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_'); }
function mint(src, ttl) {
  const exp = Date.now() + ttl;
  const body = 'v1.' + exp;
  return { token: body + '.' + b64u(crypto.createHmac('sha256', signKey(src)).update(body).digest()), exp };
}
function tokenOk(src, raw) {
  const m = /^(v1\.(\d{10,16}))\.([A-Za-z0-9_-]{20,})$/.exec(String(raw || ''));
  if (!m || Number(m[2]) < Date.now()) return false;
  const want = Buffer.from(b64u(crypto.createHmac('sha256', signKey(src)).update(m[1]).digest()));
  const got = Buffer.from(m[3]);
  return want.length === got.length && crypto.timingSafeEqual(want, got);
}
function passOk(src, pass) {
  const p = String(pass == null ? '' : pass);
  if (!p || p.length > 200) return false;
  if (src.kind === 'hash') {
    const parts = src.v.split('$');
    if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
    const rounds = parseInt(parts[1], 10);
    if (!(rounds >= 1000 && rounds <= 2000000) || !/^[0-9a-f]{16,}$/i.test(parts[2]) || !/^[0-9a-f]{32,}$/i.test(parts[3])) return false;
    const want = Buffer.from(parts[3], 'hex');
    const got = crypto.pbkdf2Sync(p, Buffer.from(parts[2], 'hex'), rounds, want.length, 'sha256');
    return crypto.timingSafeEqual(want, got);
  }
  const a = crypto.createHash('sha256').update(p).digest();
  const b = crypto.createHash('sha256').update(src.v).digest();
  return crypto.timingSafeEqual(a, b);
}
function ipOf(req) { return String((req.headers && (req.headers['x-forwarded-for'] || req.headers['x-real-ip'])) || '').split(',')[0].trim() || 'na'; }

// ---- wrong tries --------------------------------------------------------------------------------------------
// One list in the private store that the Inbox uses, so every copy of the server sees the same count and a restart forgets nothing.
//   1. A try is written down BEFORE the passcode is looked at. A thousand tries in the same second cannot slip past the count.
//   2. A device that signed in with "Remember this device" on carries a signed mark: a cookie no page script can read. It has a count of
//      its own, so a stranger who keeps guessing never shuts the owner out on it. The mark lives on after a new passcode, but all marks
//      from an older passcode share one count until that device signs in again.
//   3. All new devices together share one count, so guessing from many addresses at once is as slow as guessing from one.
//   4. While new devices are held off, a signed-in device can make a sign-in link: ten minutes long, five a day, with a count of its own.
//      The link does not open the app. The right passcode still has to be typed on the new device.
// The right passcode takes that caller's tries off the list. A new passcode starts every count again. Nothing else clears the list.
// The list holds times and fingerprints only: no address, no passcode.
const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR, WEEK = 7 * DAY;
const CAPS = {   // [time, tries]
  caller: [[15 * MIN, 6]],                               // one new device or address: a short wait after six wrong tries
  device: [[15 * MIN, 8], [DAY, 40]],                    // one device we know, or one sign-in link
  strangers: [[HOUR, 15], [DAY, 40], [WEEK, 120]],       // all new devices together
  links: [[DAY, 5]],                                     // sign-in links made
  local: [[15 * MIN, 3], [DAY, 12]],                     // one device we know or one link, in one copy of the server, only while the store does not answer
};
const tries = inbox._store('hq/sign-in-tries.json', 900);   // rows { t: when, w: who, d: 0 new device · 1 known device or link · 2 a link was made, k: which passcode }, newest first
const held = new Map();       // who (or * for all new devices) -> { t, until, why }. A short memory of "wait", so a flood of tries is turned away without reading the store
const local = new Map();      // who -> rows, used only while the store does not answer
const flying = new Map();     // who -> { n: tries being written down right now in this copy, many: more than one at the same time }
const mac = (key, text) => crypto.createHmac('sha256', key).update(text).digest();
const same = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const codeKey = src => mac(src.v, 'ava-hq-tries-v1');     // changes with the passcode: counts and sign-in links
const markKey = src => mac(String(process.env.BLOB_READ_WRITE_TOKEN || '').trim() || src.v, 'ava-hq-device-v1');   // does not: device marks
const eraOf = src => mac(codeKey(src), 'era').toString('hex').slice(0, 8);   // which passcode a row or a mark belongs to
const MARK = 'ava_hq_d', MARK_DAYS = 400;
const signMark = (src, id) => 'd1.' + id + '.' + b64u(mac(markKey(src), 'd1.' + id));
function deviceOf(src, req) {   // the id of a device we know, 'old' for a mark from an older passcode, or ''
  const m = new RegExp('(?:^|;\\s*)' + MARK + '=(d1\\.([0-9a-f]{8}[A-Za-z0-9_-]{24})\\.[A-Za-z0-9_-]{43})(?:;|$)').exec(String((req.headers && req.headers.cookie) || '').slice(0, 4000));
  if (!m || !same(signMark(src, m[2]), m[1])) return '';
  return m[2].startsWith(eraOf(src)) ? m[2] : 'old';
}
const freshMark = src => eraOf(src) + b64u(crypto.randomBytes(18));
function markDevice(res, src, id) {
  res.setHeader('Set-Cookie', MARK + '=' + signMark(src, id) + '; Path=/api/hq; Max-Age=' + MARK_DAYS * 86400 + '; HttpOnly; Secure; SameSite=Strict');
}
// A device that is already signed in and remembered gets its mark when it opens the app or the board, so nobody has to sign in again for
// it. The mark is worked out from the sign-in itself: one sign-in can only ever make one mark.
function markSignedIn(req, res, src, auth) {   // -> this device's recorder key
  const exp = auth.replace(/^Bearer\s+/i, '').split('.')[1]; let dev = deviceOf(src, req);
  if (dev === 'old') dev = '';
  if (!dev && Number(exp) - Date.now() > SHORT) markDevice(res, src, dev = eraOf(src) + b64u(mac(markKey(src), 'signed-in|' + eraOf(src) + exp)).slice(0, 24));
  return recorder.key(src, dev, exp);
}
const signLink = (src, body) => 'n1.' + body + '.' + b64u(mac(codeKey(src), 'link|' + body)).slice(0, 32);
function linkOf(src, raw) {   // the id of a sign-in link that is real and still good, or ''
  const m = /^n1\.((\d{13})\.([A-Za-z0-9_-]{12}))\.[A-Za-z0-9_-]{32}$/.exec(String(raw || '').slice(0, 200));
  return m && Number(m[2]) > Date.now() && same(signLink(src, m[1]), m[0]) ? m[3] : '';
}
// One home or phone often holds a whole block of long addresses, so those count by block.
function netOf(ip) {
  const v4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip); if (v4) return v4[1];
  if (net.isIP(ip) !== 6) return ip;
  const [a, b] = ip.toLowerCase().split('%')[0].split('::'), l = a ? a.split(':') : [], r = b ? b.split(':') : [];
  const all = b === undefined ? l : l.concat(Array(Math.max(0, 8 - l.length - r.length)).fill('0'), r);
  return all.slice(0, 4).map(x => x.replace(/^0+(?=.)/, '')).join(':');
}
const callerMark = (src, ip) => 'i' + mac(codeKey(src), 'from|' + netOf(ip)).toString('hex').slice(0, 24);
function fullUntil(rows, caps) {   // rows newest first -> when there is room again, or 0 when there is room now
  const now = Date.now();
  return caps.reduce((end, [span, max]) => { const x = rows.filter(r => now - r.t < span); return x.length >= max ? Math.max(end, x[max - 1].t + span) : end; }, 0);
}
function within(p, ms) {   // the answer, or { ok: false, late: true } when it takes longer
  let t; return Promise.race([p, new Promise(r => { t = setTimeout(() => r({ ok: false, late: true }), ms); })]).finally(() => clearTimeout(t));
}
const recent = list => list.filter(r => r && Date.now() - r.t < WEEK);   // rows worth keeping, whichever passcode they belong to
const counted = (list, src) => { const k = eraOf(src), now = Date.now(); return recent(list).filter(r => r.k === k && r.t <= now + MIN); };   // rows that count against the passcode in use
const strangersOf = rows => rows.filter(r => r.d === 0);
// -> { who, dev } when this caller may try now, or { until, why } when it has to wait. why: slow | paused | busy
// A caller can have up to three ways in, each with its own count: the mark on this device, a sign-in link, and as a new device. The first
// way with room is used, so a full count on one never blocks the others.
async function admit(f, src, req, link) {
  const dev = deviceOf(src, req), pass = linkOf(src, link), t0 = Date.now(), waits = [];
  const ways = [dev && { w: 'd' + dev, d: 1, dev }, pass && { w: 'n' + pass, d: 1 }, { w: callerMark(src, ipOf(req)), d: 0 }].filter(Boolean).filter(x => {
    const h = [held.get(x.w), x.d ? null : held.get('*')].filter(y => y && y.t > t0).sort((y, z) => z.until - y.until)[0]; if (h) waits.push(h); return !h;
  });
  const later = () => { const h = waits.sort((y, z) => y.until - z.until)[0]; return { until: h.until, why: h.why }; };   // every way is full: say the shortest wait
  if (!ways.length) return later();
  const known = ways.filter(x => x.d && x.dev !== 'old');   // a mark from an older passcode counts in the store only
  let way = null, shut = [], read = false, gone = false;
  for (const x of known) { x.g = flying.get(x.w) || { n: 0, many: false }; x.g.many = ++x.g.n > 1 || x.g.many; flying.set(x.w, x.g); }
  try {
    const write = tries.change(f, list => {
      if (gone) return null;   // this caller already has its answer
      const now = Date.now(), rows = counted(list, src); read = true; way = null; shut = [];
      for (const x of ways) {
        const own = rows.filter(r => r.w === x.w), mine = fullUntil(own, x.d ? CAPS.device : CAPS.caller), all = x.d ? 0 : fullUntil(strangersOf(rows), CAPS.strangers);
        if (!mine && !all) { way = x; break; }
        shut.push({ w: all > mine ? '*' : x.w, until: Math.max(mine, all), why: all > mine ? 'paused' : 'slow' });
      }
      return way ? [{ t: now, w: way.w, d: way.d, k: eraOf(src) }].concat(recent(list)) : null;
    }, true);
    // A device we know does not sit through a store that is silent for 3 seconds. Once the store has shown the list, everybody waits for the
    // write, nine seconds at most, so many tries sent to many copies of the server at once are all on the one list before any is looked at.
    let wrote = await within(write, known.length ? 3000 : 9000);
    if (wrote.late && known.length && read) wrote = await within(write, 6000);
    gone = true;
    if (held.size > 5000) held.clear();
    for (const x of shut) held.set(x.w, { t: Math.min(x.until, Date.now() + 20000), until: x.until, why: x.why });
    if (read && !way) { waits.push(...shut); return later(); }
    if (wrote.ok) return { who: way.w, dev: way.dev };
    // The store did not take the try, so a new device waits a minute, and so does a mark from an older passcode. A device or link we know may
    // still try when the store is down or silent, held to a small count in this copy of the server, but not when it sends many at once while
    // the store is silent: a person sends one at a time.
    const slow = wrote.late || wrote.reason === 'store-busy'; let end = 0;
    if (!(slow && read)) for (const x of known) {
      if (shut.some(y => y.w === x.w) || (slow && x.g.many)) continue;
      const mine = (local.get(x.w) || []).filter(r => Date.now() - r.t < DAY), full = fullUntil(mine, CAPS.local);
      if (full) { end = end ? Math.min(end, full) : full; continue; }
      if (local.size > 500) local.clear(); local.set(x.w, [{ t: Date.now() }].concat(mine));
      return { who: x.w, dev: x.dev };
    }
    return end ? { until: end, why: 'slow' } : { until: Date.now() + MIN, why: 'busy' };
  } finally { for (const x of known) if (!--x.g.n) flying.delete(x.w); }
}
async function forgive(f, who) {   // the right passcode: this caller starts clean
  held.delete(who); local.delete(who);
  await within(tries.change(f, list => (list.some(r => r && r.w === who) ? list.filter(r => r && r.w !== who) : null)), 1000).catch(() => {});
}
async function makeLink(f, src) {   // -> { ok, link, until } or { ok: false, reason: 'enough' | 'busy' }
  let full = 0, gone = false;
  const w = await within(tries.change(f, list => {
    if (gone) return null; full = fullUntil(counted(list, src).filter(r => r.d === 2), CAPS.links); return full ? null : [{ t: Date.now(), w: 'link', d: 2, k: eraOf(src) }].concat(recent(list));
  }, true), 9000);
  gone = true; if (full || !w.ok) return { ok: false, reason: full ? 'enough' : 'busy' };
  const until = Date.now() + 10 * MIN;
  return { ok: true, link: signLink(src, until + '.' + b64u(crypto.randomBytes(9))), until };
}
function waitWords(a, link) {
  const m = Math.max(1, Math.ceil((a.until - Date.now()) / MIN)), t = m < 90 ? m + (m === 1 ? ' minute' : ' minutes') : Math.ceil(m / 60) + ' hours';
  return a.why === 'busy' ? 'Sign-in is busy. Try again in a minute.'
    : a.why === 'paused' ? (link ? 'That sign-in link has run out. Make a new one, or try again in ' : 'New devices are paused after too many wrong tries. Use a device that remembers you, or try again in ') + t + '.'
      : 'Too many tries. Try again in ' + t + '.';
}
async function readJson(req, max) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  const chunks = []; let len = 0;
  for await (const c of req) { len += c.length; if (len > (max || 2000)) throw new Error('too big'); chunks.push(c); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}
// The same for the Inbox doors (responder-*), with the size cap always held: the announced size first, then the real one, also when the
// host has already read or parsed the body for us. Throws { big: true } when it is too big. Call it only after the caller's key was checked.
async function readCapped(req, max) {
  const big = () => Object.assign(new Error('too big'), { big: true });
  if (Number((req.headers || {})['content-length'] || 0) > max) throw big();
  let raw = req.body;
  if (raw && typeof raw === 'object' && !Buffer.isBuffer(raw)) { if (Buffer.byteLength(JSON.stringify(raw)) > max) throw big(); return raw; }
  if (raw == null) { const chunks = []; let len = 0; for await (const c of req) { len += c.length; if (len > max) throw big(); chunks.push(c); } raw = Buffer.concat(chunks); }
  if (Buffer.byteLength(raw) > max) throw big();
  return JSON.parse(raw.toString('utf8') || '{}');
}
const badBody = (res, e) => (e && e.big ? send(res, 413, { ok: false, reason: 'too-big' }) : send(res, 400, { ok: false }));
const wait = ms => new Promise(r => setTimeout(r, ms));

function publicConfig() {
  const c = JSON.parse(JSON.stringify(cfg));
  const line = String(process.env.HQ_RECORDED_LINE || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
  if (line.length === 10) {
    c.dialers.push({ key: 'rec', label: 'Recorded LeadConnector line', line: line.slice(0, 3) + '-' + line.slice(3, 6) + '-' + line.slice(6),
      tel: '+1' + line, note: c.recordedNote, recorded: true });
  }
  delete c.recordedNote; delete c.callbackUrl; delete c.sites;
  return c;
}

// ---- Pulse checks -------------------------------------------------------------------------------------------
async function siteStatus(host, f) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 7000);
  const t0 = Date.now();
  try {
    const r = await f('https://' + host + '/', { method: 'GET', redirect: 'follow', signal: ctl.signal, headers: { 'User-Agent': 'ava-hq-watchdog/1' } });
    return { status: r.status, ms: Date.now() - t0 };
  } catch (e) { return { status: 0, ms: Date.now() - t0 }; } finally { clearTimeout(timer); }
}
function certDays(host) {
  return new Promise(resolve => {
    let done = false;
    const end = v => { if (!done) { done = true; try { sock.destroy(); } catch (e) {} resolve(v); } };
    let sock;
    try {
      sock = tls.connect({ host, port: 443, servername: host, timeout: 6000 }, () => {
        const c = sock.getPeerCertificate();
        const until = c && c.valid_to ? Date.parse(c.valid_to) : NaN;
        end(Number.isFinite(until) ? { days: Math.floor((until - Date.now()) / 86400000), until: new Date(until).toISOString().slice(0, 10), trusted: !!sock.authorized } : null);
      });
      sock.on('error', () => end(null));
      sock.on('timeout', () => end(null));
    } catch (e) { end(null); }
  });
}
async function callbackStatus(f) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 6000);
  try {
    // GET only. A POST here would ring a phone, so this code never sends one.
    const r = await f(cfg.callbackUrl, { method: 'GET', signal: ctl.signal });
    const j = await r.json().catch(() => ({}));
    return { status: r.status, live: !!(r.ok && j && j.ok && j.live) };
  } catch (e) { return { status: 0, live: false }; } finally { clearTimeout(timer); }
}
async function counters() {
  const prop = process.env.GA4_PROPERTY_ID;
  let tok = '';
  try { tok = await pulseLib.bearer(); } catch (e) { tok = ''; }
  if (!tok || !prop) return { configured: false };
  const tot = r => (r && r.ok ? r.rows.reduce((a, x) => a + x.count, 0) : null);
  const q = (start, ev) => pulseLib.ga4(tok, prop, start, 'today', ['eventName'], ev);
  const [calls, cb1, cb7, wh1, wh7] = await Promise.all([
    q('today', 'call_live_tap'), q('today', 'portal_trick1_done'), q('7daysAgo', 'portal_trick1_done'),
    q('today', 'portal_trick2_whale'), q('7daysAgo', 'portal_trick2_whale')]);
  return { configured: true, callsToday: tot(calls), callbacksToday: tot(cb1), callbacks7: tot(cb7), whalesToday: tot(wh1), whales7: tot(wh7) };
}
function n8nBudget() {
  // Central time day of month. An estimate from the last audit, labeled as one on the screen.
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(new Date());
  const get = k => Number((parts.find(p => p.type === k) || {}).value);
  const day = get('day'), dim = new Date(get('year'), get('month'), 0).getDate();
  const n = cfg.n8n;
  return { budget: n.budget, perDay: n.perDay, asOf: n.asOf, console: n.console, day, daysInMonth: dim,
    usedEst: Math.min(n.budget, n.perDay * day), monthEst: n.perDay * dim, estimate: true };
}
// The two Google cards on Pulse, read live (28 days, read only) once the service account is in hosting. Any miss keeps the saved snapshot row.
// Both ways in (a saved sign-in and a typed passcode) get the same numbers. Neither waits long on Google: after 4 seconds the saved snapshot shows.
async function freshConfig() {
  const config = publicConfig();
  if (config.aiSearch) config.aiSearch = await Promise.race([liveSearch(config.aiSearch).catch(() => config.aiSearch), new Promise(r => setTimeout(r, 4000, config.aiSearch).unref())]);
  return config;
}
let searchCache = { t: 0, v: null };
async function liveSearch(list) {
  if (searchCache.v && Date.now() - searchCache.t < 3600000) return searchCache.v;
  let tok = ''; try { tok = await pulseLib.bearer(); } catch (e) { tok = ''; }
  if (!tok) return list;
  const ymd = d => d.toISOString().slice(0, 10), word = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });
  const end = ymd(new Date(Date.now() - 2 * 864e5)), start = ymd(new Date(Date.now() - 29 * 864e5));
  const read = new Date().toLocaleDateString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', year: 'numeric' }).replace(',', '');
  const range = word(start) + ' to ' + word(end) + ' ' + end.slice(0, 4);
  let hit = 0;
  const v = await Promise.all(list.map(async src => {
    if (src.key !== 'web' && src.key !== 'google') return src;
    const rows = await Promise.all(src.rows.map(async r => {
      const site = pulseLib.SITES.find(s => s.brand === r.key), n = site ? await pulseLib.gsc(tok, site.siteUrl, start, end, src.key === 'google' ? 'generativeAi' : undefined) : null;
      if (!n || !n.ok) return r;
      hit++; return { key: r.key, name: r.name, read, range, figs: [['Clicks', n.clicks], ['Views', n.impressions]] };
    }));
    return Object.assign({}, src, { rows });
  }));
  if (hit) searchCache = { t: Date.now(), v };
  return v;
}
async function pulse(f) {
  if (pulseCache.v && Date.now() - pulseCache.t < 45000) return pulseCache.v;
  const [sites, callback, count, booked] = await Promise.all([
    Promise.all(cfg.sites.map(async s => {
      const [st, cert] = await Promise.all([siteStatus(s.host, f), (module.exports._cert || certDays)(s.host)]);
      return { key: s.key, name: s.name, host: s.host, status: st.status, ms: st.ms, cert };
    })),
    callbackStatus(f),
    counters().catch(() => ({ configured: false })),
    bookings.readBookings(f).catch(() => ({ configured: true, ok: false }))
  ]);
  const v = { ok: true, at: new Date().toISOString(), sites, callback, counters: count, bookings: booked, n8n: n8nBudget() };
  pulseCache = { t: Date.now(), v };
  return v;
}

async function handler(req, res, fetchImpl) {
  const f = fetchImpl || module.exports._fetch || fetch;
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  const asked = k => new URL(req.url, 'https://x.local').searchParams.get(k) || (req.query && req.query[k]) || '', act = asked('action');
  const op = asked('op') || (/^voice_/.test(act) ? act : '');
  const src = secretSource();

  if (op === 'state' && req.method === 'GET') return send(res, 200, { ok: true, configured: !!src });

  if (op === 'unlock') {
    if (req.method !== 'POST') return send(res, 405, { ok: false });
    if (!src) return send(res, 503, { ok: false, reason: 'unset', msg: 'The passcode is not set up yet.' });
    let body;
    try { body = await readJson(req); } catch (e) { return send(res, 400, { ok: false }); }
    const typed = body && /^(?:string|number)$/.test(typeof body.passcode) ? String(body.passcode) : '';
    if (!typed || typed.length > 200) return send(res, 400, { ok: false });
    const link = typeof body.link === 'string' ? body.link : '', a = await admit(f, src, req, link);
    if (!a.who) return send(res, 429, { ok: false, reason: a.why, msg: waitWords(a, link) });
    if (!passOk(src, typed)) {
      await wait(700);
      // 200 on purpose: a wrong try is an answer, not a transport error, so the browser console stays clean.
      return send(res, 200, { ok: false, reason: 'wrong', msg: 'That passcode did not match.' });
    }
    await forgive(f, a.who);
    const dev = body.remember === false ? '' : a.dev && a.dev !== 'old' ? a.dev : freshMark(src);   // let in another way than by its mark: a fresh mark, with an empty count
    if (dev) markDevice(res, src, dev);
    const s = mint(src, body.remember === false ? SHORT : LONG);
    return send(res, 200, { ok: true, token: s.token, exp: s.exp, voice: recorder.key(src, dev, s.exp), config: await freshConfig() });
  }

  // The owner's look at the wrong tries, and the tap that makes a sign-in link for a new device while strangers are held off.
  if (op === 'sign-in-tries') {
    const auth = String((req.headers && req.headers.authorization) || '');
    if (!src || !tokenOk(src, auth.replace(/^Bearer\s+/i, ''))) return send(res, 401, { ok: false, reason: 'locked' });
    if (req.method === 'POST') {
      let body; try { body = await readJson(req); } catch (e) { return send(res, 400, { ok: false }); }
      if (!body || body.link !== true) return send(res, 400, { ok: false });
      return send(res, 200, await makeLink(f, src));
    }
    if (req.method !== 'GET') return send(res, 405, { ok: false });
    const cur = await tries.load(f); if (cur.state === 'failed') return send(res, 200, { ok: false });
    const rows = counted(cur.list, src);
    return send(res, 200, { ok: true, day: rows.filter(r => r.d !== 2 && Date.now() - r.t < DAY).length, paused: fullUntil(strangersOf(rows), CAPS.strangers) > 0 });
  }

  // Public deal-room reads (v1.2). They never return notes: only unlock state, the scoped setup when unlocked,
  // the caller's own call summary (?c=) and short cleaned lines that answer a question.
  if (op === 'room' && req.method === 'GET') return send(res, 200, await closer.room(f, new URL(req.url, 'https://x.local').searchParams));
  if (op === 'room-ask') {
    if (req.method !== 'POST') return send(res, 405, { ok: false });
    const ip = ipOf(req), now = Date.now();
    const mine = (askHits.get(ip) || []).filter(t => now - t < 600000);
    if (mine.length >= 30) return send(res, 429, { ok: false });
    mine.push(now); askHits.set(ip, mine); if (askHits.size > 5000) askHits.clear();
    let body; try { body = await readJson(req, 4000); } catch (e) { return send(res, 400, { ok: false }); }
    return send(res, 200, await closer.ask(f, body || {}));
  }
  // Public visit beacon (enter / beat / exit) from /for/<slug>, /your-call, /trip, /your-plan, /pricing, /book.
  if (op === 'visit') {
    if (req.method !== 'POST') return send(res, 405, { ok: false });
    let body; try { body = await readJson(req, 2000); } catch (e) { return send(res, 200, { ok: false }); }
    return send(res, 200, await visits.record(f, req, body, ipOf(req)));
  }
  if (op === 'visits') {
    if (req.method !== 'GET') return send(res, 405, { ok: false });
    const auth = String((req.headers && req.headers.authorization) || '');
    if (!src || !tokenOk(src, auth.replace(/^Bearer\s+/i, ''))) return send(res, 401, { ok: false, reason: 'locked' });
    return send(res, 200, await visits.feed(f));
  }
  // Inbox / Drafts (Dec 20 2026): the automation posts staged replies and Gmail-draft cards; the owner reads and marks them.
  if (op === 'responder-ingest') {
    if (req.method !== 'POST') return send(res, 405, { ok: false });
    // The feed key first. Without it the body is never read: ingest() answers 401 (or 503 when no key is set up) before it looks at a card.
    let body = null; if (inbox.ingestOk(req)) { try { body = await readCapped(req, 12000); } catch (e) { return badBody(res, e); } }
    const out = await inbox.ingest(f, req, body, ipOf(req));
    return send(res, out.code, out.body);
  }
  // Live Google checks run during a call (Dec 20 2026): the automation posts finished rows, the owner reads them on Pulse.
  if (op === 'check-ingest') {
    if (req.method !== 'POST') return send(res, 405, { ok: false });
    let body; try { body = await readJson(req, 4000); } catch (e) { return send(res, 400, { ok: false }); }
    const out = await checks.ingest(f, req, body);
    return send(res, out.code, out.body);
  }
  if (op === 'live-checks') {
    if (req.method !== 'GET') return send(res, 405, { ok: false });
    const auth = String((req.headers && req.headers.authorization) || '');
    if (!src || !tokenOk(src, auth.replace(/^Bearer\s+/i, ''))) return send(res, 401, { ok: false, reason: 'locked' });
    return send(res, 200, await checks.feed(f));
  }
  // Usage (Dec 28 2026): how much of the week each AI account has used. The owner types a number in, or a room or reader posts one.
  if (op === 'usage') {
    const auth = String((req.headers && req.headers.authorization) || '');
    if (!src || !tokenOk(src, auth.replace(/^Bearer\s+/i, ''))) return send(res, 401, { ok: false, reason: 'locked' });
    if (req.method === 'GET') return send(res, 200, await usage.feed(f));
    if (req.method !== 'POST') return send(res, 405, { ok: false });
    let body; try { body = await readCapped(req, 1000); } catch (e) { return badBody(res, e); }
    const out = await usage.save(f, body, 'hand');
    return send(res, out.code, out.body);
  }
  if (op === 'usage-ingest') {
    if (req.method !== 'POST') return send(res, 405, { ok: false });
    if (!inbox.ingestOk(req)) return send(res, 401, { ok: false, reason: 'unauthorized' });
    if (!inbox.limit('usage|' + ipOf(req), 120)) return send(res, 429, { ok: false, reason: 'slow' });
    let body; try { body = await readCapped(req, 1000); } catch (e) { return badBody(res, e); }
    const out = await usage.ingest(f, req, body);
    return send(res, out.code, out.body);
  }
  if (op === 'responder-feed' || op === 'responder-review') {
    const auth = String((req.headers && req.headers.authorization) || '');
    if (!src || !tokenOk(src, auth.replace(/^Bearer\s+/i, ''))) return send(res, 401, { ok: false, reason: 'locked' });
    if (op === 'responder-feed') return req.method === 'GET' ? send(res, 200, await inbox.feed(f)) : send(res, 405, { ok: false });
    if (req.method !== 'POST') return send(res, 405, { ok: false });
    let body; try { body = await readCapped(req, 2000); } catch (e) { return badBody(res, e); }
    return send(res, 200, await inbox.review(f, body || {}));
  }
  // Approve & Send (Dec 21 2026): the owner's tap. Only the owner token opens it. The answer never carries the approval's id.
  if (op === 'responder-approve') {
    const auth = String((req.headers && req.headers.authorization) || '');
    if (!src || !tokenOk(src, auth.replace(/^Bearer\s+/i, ''))) return send(res, 401, { ok: false, reason: 'locked' });
    if (req.method !== 'POST') return send(res, 405, { ok: false });
    // A tap here sends a message, so it takes the owner's own passcode. The board's read key (used when no passcode is set) opens the screen only.
    if (src.kind !== 'hash') return send(res, 403, { ok: false, reason: 'guard-not-set' });
    if (!inbox.limit('approve|' + ipOf(req), 60)) return send(res, 429, { ok: false, reason: 'slow' });
    let body; try { body = await readCapped(req, 2000); } catch (e) { return badBody(res, e); }
    return send(res, 200, await inbox.approve(f, body || {}));
  }
  // The sender takes an approved card once, then reports. The desk runs the responder's own steps on this server. Feed secret only.
  if (op === 'responder-claim' || op === 'responder-sent' || op === 'responder-desk') {
    const desk = op === 'responder-desk', cap = desk ? 200000 : 4000;
    if (req.method !== 'POST') return send(res, 405, { ok: false });
    if (!inbox.ingestOk(req)) return send(res, 401, { ok: false, reason: 'unauthorized' });
    if (!inbox.limit(op + '|' + ipOf(req), desk ? 900 : 120)) return send(res, 429, { ok: false, reason: 'slow' });
    let body; try { body = await readCapped(req, cap); } catch (e) { return badBody(res, e); }
    let out;
    try { out = desk ? await require('./responder-desk.js').handle(req, body || {}, { f, inbox }) : await inbox[op === 'responder-claim' ? 'claim' : 'sent'](f, req, body || {}); }
    catch (e) { return send(res, 500, { ok: false, reason: desk ? 'desk-offline' : 'error' }); }   // never the error's own words: they could quote a customer
    return out && out.body && typeof out.code === 'number' ? send(res, out.code, out.body) : send(res, 200, out || { ok: false });
  }
  // The full Command Board (private store, owner token only). Dec 22 2026.
  if (op === 'board') {
    if (req.method !== 'GET') return send(res, 405, { ok: false });
    const auth = String((req.headers && req.headers.authorization) || '');
    if (!src || !tokenOk(src, auth.replace(/^Bearer\s+/i, ''))) return send(res, 401, { ok: false, reason: 'locked' });
    markSignedIn(req, res, src, auth);
    const part = new URL(req.url, 'https://x.local').searchParams.get('part');
    return send(res, 200, part === 'links' ? await boardStore.links(f) : await boardStore.get(f));
  }
  if (op === 'closer-list' || op === 'closer-get' || op === 'closer-save' || op === 'closer-deals' || op === 'closer-scope') {
    const auth = String((req.headers && req.headers.authorization) || '');
    if (!src || !tokenOk(src, auth.replace(/^Bearer\s+/i, ''))) return send(res, 401, { ok: false, reason: 'locked' });
    if (op === 'closer-scope') return req.method === 'GET' ? send(res, 200, await scope.payload(f)) : send(res, 405, { ok: false });
    if (op === 'closer-list') return send(res, 200, await closer.list(f));
    if (op === 'closer-deals') return req.method === 'GET' ? send(res, 200, await closer.deals(f)) : send(res, 405, { ok: false });
    if (op === 'closer-get') return send(res, 200, await closer.get(f, new URL(req.url, 'https://x.local').searchParams.get('slug')));
    if (req.method !== 'POST') return send(res, 405, { ok: false });
    let body; try { body = await readJson(req, 40000); } catch (e) { return send(res, 400, { ok: false, msg: 'Notes are too long.' }); }
    return send(res, 200, await closer.save(f, body || {}));
  }

  if (op === 'boot' || op === 'pulse') {
    if (req.method !== 'GET') return send(res, 405, { ok: false });
    const auth = String((req.headers && req.headers.authorization) || '');
    if (!src || !tokenOk(src, auth.replace(/^Bearer\s+/i, ''))) return send(res, op === 'boot' ? 200 : 401, { ok: false, reason: 'locked' });
    if (op === 'boot') {
      const voice = markSignedIn(req, res, src, auth);
      return send(res, 200, { ok: true, voice, config: await freshConfig() });
    }
    return send(res, 200, await pulse(f));
  }

  if (op === 'voice_status' || op === 'voice_chunk' || op === 'voice_finalize') {
    const h = req.headers || {}, allowed = !!src && (tokenOk(src, String(h.authorization || '').replace(/^Bearer\s+/i, '')) || recorder.keyOk(src, h['x-hq-voice'], deviceOf(src, req)));
    const r = await recorder.handle(op, req, { f, allowed, limit: (kind, max) => inbox.limit('voice-' + kind + ':' + ipOf(req), max) });
    return send(res, r.code, r.body);
  }
  return send(res, 404, { ok: false });
}

module.exports = (req, res) => handler(req, res);
module.exports.handler = handler;
module.exports._reset = () => { visits._reset(); inbox._reset(); usage._reset(); tries._reset(); recorder._reset(); held.clear(); local.clear(); flying.clear(); pulseCache = { t: 0, v: null }; searchCache = { t: 0, v: null }; };
// Make the env value for a new passcode (run on a private machine, never commit the output):
//   node -e "console.log(require('./api/_hq/index.js').hashFor(process.argv[1]))" "the new passcode"
module.exports.hashFor = pass => {
  const salt = crypto.randomBytes(16), rounds = 210000;
  return 'pbkdf2$' + rounds + '$' + salt.toString('hex') + '$' + crypto.pbkdf2Sync(String(pass), salt, rounds, 32, 'sha256').toString('hex');
};
