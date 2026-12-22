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
//   Inbox (api/_hq/inbox.js). Owner token: GET responder-feed · POST responder-review { id, action } · POST responder-approve { id }
//     Feed secret: POST responder-ingest (a card) · responder-claim { id, aid } · responder-sent { id, aid, ok, … } · responder-desk { stage, … }
//     responder-approve is the only door that can start a customer message: one owner tap, one card, one send. This file still sends
//     nothing itself: the tap marks the card and tells the sender, and the sender takes the card once. The feed secret cannot approve,
//     and neither can a sign-in made with the board's read token: the tap works only when HQ_PASSCODE_HASH is set.
//
// Passcode: the hosting env holds HQ_PASSCODE_HASH = "pbkdf2$<rounds>$<salt hex>$<hash hex>" (PBKDF2-SHA256).
// The passcode itself is never in the repo, the env or the page. If that key is missing, the existing board
// read token (ANALYTICS_BRIDGE_TOKEN) unlocks the app instead. With neither set the app stays locked.
// The session token is signed with a key derived from that same env value, so changing the passcode signs
// every device out. Wrong tries are slowed and capped per visitor and per instance.
'use strict';

const crypto = require('crypto');
const tls = require('tls');
const cfg = require('./config.js');
const closer = require('./closer.js');
const scope = require('./scope.js');
const visits = require('./visits.js');
const inbox = require('./inbox.js');
const checks = require('./checks.js');
const boardStore = require('./board.js');
const pulseLib = require('../_analytics/ai-pulse.js');

const LONG = 90 * 86400000;   // "remember this device"
const SHORT = 12 * 3600000;   // this visit only
const WINDOW = 15 * 60000;
const fails = new Map();      // ip -> [t]
let allFails = [];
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
function blocked(ip) {
  const now = Date.now();
  allFails = allFails.filter(t => now - t < WINDOW);
  const mine = (fails.get(ip) || []).filter(t => now - t < WINDOW);
  fails.set(ip, mine);
  return mine.length >= 6 || allFails.length >= 40;
}
function noteFail(ip) {
  const now = Date.now();
  allFails.push(now);
  fails.set(ip, (fails.get(ip) || []).concat(now));
  if (fails.size > 5000) fails.clear();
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
async function pulse(f) {
  if (pulseCache.v && Date.now() - pulseCache.t < 45000) return pulseCache.v;
  const [sites, callback, count] = await Promise.all([
    Promise.all(cfg.sites.map(async s => {
      const [st, cert] = await Promise.all([siteStatus(s.host, f), (module.exports._cert || certDays)(s.host)]);
      return { key: s.key, name: s.name, host: s.host, status: st.status, ms: st.ms, cert };
    })),
    callbackStatus(f),
    counters().catch(() => ({ configured: false }))
  ]);
  const v = { ok: true, at: new Date().toISOString(), sites, callback, counters: count, n8n: n8nBudget() };
  pulseCache = { t: Date.now(), v };
  return v;
}

async function handler(req, res, fetchImpl) {
  const f = fetchImpl || module.exports._fetch || fetch;
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  const op = new URL(req.url, 'https://x.local').searchParams.get('op') || (req.query && req.query.op) || '';
  const src = secretSource();

  if (op === 'state' && req.method === 'GET') return send(res, 200, { ok: true, configured: !!src });

  if (op === 'unlock') {
    if (req.method !== 'POST') return send(res, 405, { ok: false });
    if (!src) return send(res, 503, { ok: false, reason: 'unset', msg: 'The passcode is not set up yet.' });
    const ip = ipOf(req);
    if (blocked(ip)) return send(res, 429, { ok: false, reason: 'slow', msg: 'Too many tries. Wait 15 minutes.' });
    let body;
    try { body = await readJson(req); } catch (e) { return send(res, 400, { ok: false }); }
    if (!passOk(src, body && body.passcode)) {
      noteFail(ip);
      await wait(700);
      // 200 on purpose: a wrong try is an answer, not a transport error, so the browser console stays clean.
      return send(res, 200, { ok: false, reason: 'wrong', msg: 'That passcode did not match.' });
    }
    const s = mint(src, body && body.remember === false ? SHORT : LONG);
    return send(res, 200, { ok: true, token: s.token, exp: s.exp, config: publicConfig() });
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
    if (op === 'boot') return send(res, 200, { ok: true, config: publicConfig() });
    return send(res, 200, await pulse(f));
  }
  return send(res, 404, { ok: false });
}

module.exports = (req, res) => handler(req, res);
module.exports.handler = handler;
module.exports._reset = () => { visits._reset(); inbox._reset(); fails.clear(); allFails = []; pulseCache = { t: 0, v: null }; };
// Make the env value for a new passcode (run on a private machine, never commit the output):
//   node -e "console.log(require('./api/_hq/index.js').hashFor(process.argv[1]))" 123456
module.exports.hashFor = pass => {
  const salt = crypto.randomBytes(16), rounds = 210000;
  return 'pbkdf2$' + rounds + '$' + salt.toString('hex') + '$' + crypto.pbkdf2Sync(String(pass), salt, rounds, 32, 'sha256').toString('hex');
};
