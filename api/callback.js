// /api/callback · the "Call Me Back" demo ring on aivoiceagency.ai, ai100x.ai and aichauffeur.ai.
// Plain Node, no packages. Dec 14 2026, anti-spam shield Dec 15 2026.
//
// What it does:
//   1. Takes { phone, consent: true, brand, page, hp, ms } from the page.
//   2. Shield, in this order (a bot never learns which check stopped it):
//      - origin check: a POST must come from one of our 3 sites (browsers always send Origin on POST).
//      - honeypot: the hidden "hp" field must be empty, and the form must have been open at least 1.2 s ("ms").
//        A trap hit gets a calm "queued" answer and nothing is passed on.
//      - number check: a real US / Canada +1 number. No 911-style N11 codes, no toll-free (800 833 844 855 866
//        877 888), no 900 / 976 premium, no 555-01xx, no non-geographic codes.
//      - limits: 4 demo calls per number and 4 per visitor (IP) per 24 hours here, and again in the automation,
//        which also holds a 60-a-day cap for all three sites together.
//   3. If CALLBACK_WEBHOOK_URL is set in the Vercel project, the request is passed to it (the automation that
//      places the one demo call, max 3 minutes, call_channel "web_callback") with the X-AVA-Callback-Secret header.
//      The visitor's IP is sent only as a short one-way hash, never as the IP itself.
//      If it is not set, or the hand-off fails, the page gets mode "ring": a 1-tap button that rings the live AI
//      phone agent. Nothing is stored and nobody is called in that mode.
// It never sends a text or email and never calls anyone but the number the visitor typed and ticked consent for.
//
// Reply: { ok, mode: "queued" | "ring", phone: "(414) 555-0123", line, tel, ring_in: 5, msg }
//
// BOX-008 (Dec 21 2026), all additive. A page that sends only the fields above gets the same answer as before.
//   - Optional "consent_followup" (true / false): the second, optional consent box (up to 2 follow-up texts or emails).
//     Passed on as followup_consent. It never changes whether the one demo call is placed.
//   - Optional "ctx" { brand, selected_chip, utm }: what the visitor tapped. It is cleaned, passed on, and handed back
//     as a short-lived signed "ctx" token (30 minutes) so the after-call page can show the matching plan.
//   - A "queued" answer also carries a "status" token and "poll_ms". GET /api/callback?status=<token> answers
//     { ok, state: "dialing" | "ringing" | "connected" | "ended" | "unreached", verified }. "verified" is true only when
//     the state was read from the status lane (CALLBACK_STATUS_URL). With no status lane the answer stays
//     { state: "dialing", verified: false }: the page never shows a step nobody checked.
//   - GET /api/callback?ctx=<token> checks a ctx token and answers its cleaned fields.
// A status poll never places a call. Only a POST with consent can do that, and the page sends one POST per request.
//   - Optional "consent_receipt" { v, at, call_text, followup, followup_text, page } (Dec 22 2026): the exact words of the two
//     consent boxes as the visitor saw them. The endpoint stamps its own time, the seller name and the callback number from
//     its own table (never from the page), the number, the page and a short visitor hash, passes the receipt on with the
//     ring request, and saves one JSON file per request in the private store (consent/callback/<day>/...). A page that
//     sends no receipt changes nothing: no file is written and nothing new is passed on.
'use strict';

const crypto = require('crypto');

const ORIGINS = ['https://aivoiceagency.ai', 'https://www.aivoiceagency.ai', 'https://ai100x.ai', 'https://www.ai100x.ai',
  'https://aichauffeur.ai', 'https://www.aichauffeur.ai'];
const LINES = {
  ava: { line: '414-240-8930', tel: '+14142408930', name: 'AVA' },
  ai100x: { line: '414-240-8930', tel: '+14142408930', name: 'our AI phone agent' },
  aic: { line: '(414) 775-0019', tel: '+14147750019', name: 'AI Chauffeur' }
};
const SELLERS = { ava: 'AI Voice Agency', ai100x: 'AI100X', aic: 'AI Chauffeur' };   // the seller a consent box names
const DAY = 86400000;
const DAY_LIMIT = 4;   // Dec 22 2026 (Shane, BOX-027 2B): was 2. The automation holds the same 4, plus 60 a day for all 3 sites.
// Dec 15 2026 wave 2: with no CALLBACK_WEBHOOK_URL in the project, the ring goes to the live automation's public site lane.
// No secret travels: the automation accepts that lane only with X-AVA-Lane + one of our 3 site Origins, and holds its own
// hard caps (4 per number and 4 per visitor per 24 h, 60 a day for all 3 sites).
const DEFAULT_RING_URL = 'https://circulant.app.n8n.cloud/webhook/ava-instant-callback-ring-v1';
const ringUrl = () => { const e = String(process.env.CALLBACK_WEBHOOK_URL || '').trim(); return /^https:\/\//.test(e) ? e : DEFAULT_RING_URL; };
const STATUS_TTL = 180000;  // a status token is good for 3 minutes (one demo call is capped at 3)
const CTX_TTL = 1800000;    // a ctx token is good for 30 minutes
const CHIPS = /^[a-z0-9][a-z0-9-]{0,39}$/;
const polls = new Map();    // token id -> { n, reads, at, state } per instance: at most 90 polls
// The status lane takes 12 reads a ring. They are spread over the first 42 seconds, so a phone picked up late still shows Connected.
const READ_MAX = 12, readGap = (reads) => (reads < 4 ? 900 : reads < 9 ? 2800 : 7800);
const hits = new Map(); // soft limit: 4 demo calls per IP and 4 per number per 24 hours, per instance (the automation holds the hard one)
const BLOCKED_AREA = /^(?:[2-9]11|800|833|844|855|866|877|888|822|880|881|882|883|884|885|886|887|889|900|456|500|521|522|523|524|525|526|527|528|529|530|531|532|533|544|566|577|588|600|622|700|710)$/;

function clean(raw) {
  let d = String(raw == null ? '' : raw).replace(/\D/g, '');
  if (d.length === 11 && d[0] === '1') d = d.slice(1);
  if (d.length !== 10) return null;
  if (!/^[2-9]\d{2}[2-9]\d{6}$/.test(d)) return null; // US area code and exchange never start with 0 or 1
  if (BLOCKED_AREA.test(d.slice(0, 3))) return null;    // 911-style, toll-free, premium and non-geographic codes
  const ex = d.slice(3, 6);
  if (/^[2-9]11$/.test(ex) || ex === '976' || (ex === '555' && /^01/.test(d.slice(6)))) return null;
  return { e164: '+1' + d, pretty: '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6) };
}

function allowed(key) {
  const now = Date.now();
  const kept = (hits.get(key) || []).filter(t => now - t < DAY);
  if (kept.length >= DAY_LIMIT) { hits.set(key, kept); return false; }
  kept.push(now); hits.set(key, kept);
  if (hits.size > 5000) hits.clear();
  return true;
}

// ----- BOX-008 tokens: signed ctx (readable), sealed status (the call reference never reaches the page in the clear) -----
const b64u = b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64');
function secretOf() {
  const e = process.env;
  return String(e.CALLBACK_TOKEN_SECRET || e.CALLBACK_WEBHOOK_SECRET || e.HQ_FEED_SECRET || e.BLOB_READ_WRITE_TOKEN || '').trim();
}
// With no secret in the project the key is a fixed label: the token is then tamper-evident only, and no call reference is sealed.
const laneSecret = () => String(process.env.CALLBACK_WEBHOOK_SECRET || '').trim();   // a line end saved with the value never travels
const keyOf = () => crypto.createHash('sha256').update('box008|callback-token|' + (secretOf() || 'site-lane')).digest();
function sign(obj) {
  const body = b64u(JSON.stringify(obj));
  return 'v1.' + body + '.' + b64u(crypto.createHmac('sha256', keyOf()).update(body).digest().subarray(0, 16));
}
function unsign(tok) {
  const m = /^v1\.([A-Za-z0-9_-]{8,900})\.([A-Za-z0-9_-]{16,32})$/.exec(String(tok || ''));
  if (!m) return null;
  const want = b64u(crypto.createHmac('sha256', keyOf()).update(m[1]).digest().subarray(0, 16));
  const a = Buffer.from(want), b = Buffer.from(m[2]);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try { return JSON.parse(unb64u(m[1]).toString('utf8')); } catch (e) { return null; }
}
function seal(obj) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', keyOf(), iv);
  const ct = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return 's1.' + b64u(Buffer.concat([iv, c.getAuthTag(), ct]));
}
function unseal(tok) {
  const m = /^s1\.([A-Za-z0-9_-]{40,700})$/.exec(String(tok || ''));
  if (!m) return null;
  try {
    const raw = unb64u(m[1]), d = crypto.createDecipheriv('aes-256-gcm', keyOf(), raw.subarray(0, 12));
    d.setAuthTag(raw.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8'));
  } catch (e) { return null; }
}
const word = (v, n) => String(v == null ? '' : v).replace(/[^A-Za-z0-9_.-]/g, '').slice(0, n);
// ctx from the page: only a known brand, one short chip name and three short utm words survive
function cleanCtx(raw, brand) {
  if (!raw || typeof raw !== 'object') return null;
  const out = { brand };
  const chip = String(raw.selected_chip == null ? '' : raw.selected_chip).toLowerCase();
  if (CHIPS.test(chip)) out.selected_chip = chip;
  const u = raw.utm && typeof raw.utm === 'object' ? raw.utm : null;
  if (u) {
    const utm = {};
    ['source', 'medium', 'campaign'].forEach(k => { const v = word(u[k], 60); if (v) utm[k] = v; });
    if (Object.keys(utm).length) out.utm = utm;
  }
  return out;
}
// ----- BOX-008 consent receipt: what the visitor ticked, when, and the exact words on the two boxes -----
const BLOB_API = 'https://vercel.com/api/blob/';
const blobToken = () => { const t = String(process.env.BLOB_READ_WRITE_TOKEN || '').trim(); return /^vercel_blob_rw_[A-Za-z0-9]+_/.test(t) ? t : ''; };
const line = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
// Seller, callback number, time and phone come from this endpoint. Only the shown words, the page and the page's own clock come from the page.
function cleanReceipt(raw, o) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const atPage = line(raw.at, 30);
  return { id: crypto.randomBytes(8).toString('hex'), version: word(raw.v, 24) || 'unversioned', at: new Date().toISOString(),
    at_page: /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{1,3})?Z$/.test(atPage) ? atPage : '',
    brand: o.brand, seller: SELLERS[o.brand], callback_number: o.line, phone: o.phone,
    consent_call: true, consent_call_text: line(raw.call_text, 260),
    consent_followup: o.followup === true, consent_followup_text: line(raw.followup_text, 260),
    page: line(raw.page, 160), source_domain: o.source_domain, visitor: o.visitor, user_agent: line(o.ua, 160) };
}
// One small JSON file per request in the private store. A miss never blocks or changes the demo call.
async function saveReceipt(rc, fetchImpl) {
  const t = blobToken();
  if (!t || !rc) return false;
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), 4000) : null;
  try {
    const path = 'consent/callback/' + rc.at.slice(0, 10) + '/' + rc.at.replace(/\D/g, '') + '-' + rc.id + '.json';
    const r = await fetchImpl(BLOB_API + '?' + new URLSearchParams({ pathname: path }).toString(), {
      method: 'PUT', body: JSON.stringify(rc), signal: ctl ? ctl.signal : undefined,
      headers: { authorization: 'Bearer ' + t, 'x-api-version': '13', 'x-vercel-blob-store-id': t.split('_')[3] || '', 'x-vercel-blob-access': 'private',
        'x-content-type': 'application/json', 'x-add-random-suffix': '0', 'x-allow-overwrite': '1', 'x-cache-control-max-age': '60' }
    });
    return !!(r && r.ok);
  } catch (e) { return false; } finally { if (timer) clearTimeout(timer); }
}
const LANE_STATES = { registered: 'dialing', dialing: 'dialing', ringing: 'ringing', ongoing: 'connected', connected: 'connected',
  ended: 'ended', not_connected: 'unreached', error: 'unreached' };
const statusUrl = () => { const e = String(process.env.CALLBACK_STATUS_URL || '').trim(); return /^https:\/\//.test(e) ? e : ''; };

// GET ?status=<token>: the real state of one requested demo call. Never places a call.
async function statusOf(tok, fetchImpl) {
  const t = unseal(tok), now = Date.now();
  if (!t || !t.id || !Number.isFinite(t.t) || now - t.t > STATUS_TTL || now < t.t - 5000) return { code: 410, body: { ok: false, state: 'expired' } };
  const rec = polls.get(t.id) || { n: 0, reads: 0, at: 0, state: 'dialing', verified: false };
  rec.n += 1; polls.set(t.id, rec);
  if (polls.size > 5000) polls.clear();
  const age = now - t.t;
  if (rec.n > 90) return { code: 429, body: { ok: false, state: rec.state, verified: rec.verified, age_ms: age } };
  const url = statusUrl(), secret = secretOf();
  if (url && secret && t.r && rec.reads < READ_MAX && now - rec.at >= readGap(rec.reads) && rec.state !== 'ended' && rec.state !== 'unreached') {
    rec.at = now; rec.reads += 1;
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), 2500) : null;
    try {
      const r = await fetchImpl(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-AVA-Callback-Secret': laneSecret() || secret },
        body: JSON.stringify({ ref: t.r }), signal: ctl ? ctl.signal : undefined });
      const j = r && r.ok ? await r.json().catch(() => null) : null;
      const s = j && LANE_STATES[String(j.state || '')];
      if (s) { rec.state = s; rec.verified = true; }
    } catch (e) { /* keep the last known state */ } finally { if (timer) clearTimeout(timer); }
  }
  return { code: 200, body: { ok: true, state: rec.state, verified: rec.verified, age_ms: age } };
}

async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  const chunks = []; let len = 0;
  for await (const c of req) { len += c.length; if (len > 4000) throw new Error('too big'); chunks.push(c); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

function send(res, code, obj) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(obj));
}

function brandOf(body, req) {
  if (body && ['ava', 'ai100x', 'aic'].includes(body.brand)) return body.brand;
  const h = String(req.headers.origin || req.headers.host || '');
  return /aichauffeur/.test(h) ? 'aic' : /ai100x/.test(h) ? 'ai100x' : 'ava';
}

async function handOff(url, payload, fetchImpl, secret, site) {
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const t = ctl ? setTimeout(() => ctl.abort(), 9000) : null;
  try {
    const r = await fetchImpl(url, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, secret ? { 'X-AVA-Callback-Secret': secret } : { 'X-AVA-Lane': 'site-api-v1', 'X-AVA-Site-Origin': site || '' }), body: JSON.stringify(payload), signal: ctl ? ctl.signal : undefined });
    if (!r || !r.ok) return false;
    let ref = '';
    try { const j = await r.json(); if (j && typeof j.ref === 'string' && /^[A-Za-z0-9_-]{8,80}$/.test(j.ref)) ref = j.ref; } catch (e) { /* an empty or non-JSON answer still means the ring was accepted */ }
    return { ref };
  } catch (e) { return false; } finally { if (t) clearTimeout(t); }
}

async function handler(req, res) {
  const origin = req.headers.origin;
  if (origin && ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Max-Age', '600');
  }
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  if (req.method === 'GET') {
    const q = req.query && typeof req.query === 'object' ? req.query : Object.fromEntries(new URL(req.url || '/', 'https://x').searchParams);
    if (q.status) { const s = await statusOf(q.status, module.exports._fetch || fetch); return send(res, s.code, s.body); }
    if (q.ctx) {
      const c = unsign(q.ctx);
      if (!c || !Number.isFinite(c.x) || Date.now() > c.x) return send(res, 410, { ok: false });
      return send(res, 200, { ok: true, ctx: { brand: c.b, selected_chip: c.c || '', utm: c.u || {} } });
    }
    return send(res, 200, { ok: true, live: /^https:\/\//.test(ringUrl()) });
  }
  if (req.method !== 'POST') return send(res, 405, { ok: false });
  if (!origin || !ORIGINS.includes(origin)) return send(res, 403, { ok: false, msg: 'Please use the Call Me Back box on our website.' });

  let body;
  try { body = await readJson(req); } catch (e) { return send(res, 400, { ok: false, msg: 'Something went wrong. Please try again.' }); }
  const brand = brandOf(body, req), L = LINES[brand];
  const base = { line: L.line, tel: L.tel };
  if (!body || body.consent !== true) return send(res, 400, Object.assign({ ok: false, msg: 'Tick the box first. We only call when you ask.' }, base));
  const p = clean(body.phone);
  if (!p) return send(res, 400, Object.assign({ ok: false, msg: 'Type a 10-digit US or Canada mobile number, like 414-555-0123.' }, base));

  const dial = '(' + L.tel.slice(2, 5) + ') ' + L.tel.slice(5, 8) + '-' + L.tel.slice(8);
  const ctx = cleanCtx(body.ctx, brand);
  const extra = ref => {
    const o = { poll_ms: 1000, status: seal({ id: crypto.randomBytes(9).toString('hex'), t: Date.now(), r: ref && secretOf() ? ref : '' }) };
    if (ctx) o.ctx = sign({ b: ctx.brand, c: ctx.selected_chip || '', u: ctx.utm || {}, x: Date.now() + CTX_TTL });
    return o;
  };
  const queued = ref => send(res, 200, Object.assign({ ok: true, mode: 'queued', phone: p.pretty, ring_in: 5, from: dial,
    msg: 'Ringing your phone now from ' + dial + '. Keep your phone close.' }, base, extra(ref)));
  // honeypot + speed trap: a calm answer, nothing passed on
  const ms = Number(body.ms);
  if ((body.hp != null && String(body.hp).trim() !== '') || (Number.isFinite(ms) && ms < 1200)) return queued();

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  const ring = msg => send(res, 200, Object.assign({ ok: true, mode: 'ring', phone: p.pretty, msg }, base));
  if (!allowed('ip|' + ip) || !allowed('ph|' + p.e164)) return ring('This number already had its demo calls today. Tap below and ' + L.name + ' picks up right now.');

  const url = ringUrl();
  if (url && /^https:\/\//.test(url)) {
    const txt = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
    const visitor = crypto.createHash('sha256').update('cmn|' + ip).digest('hex').slice(0, 16);
    const payload = { phone: p.e164, consent: true, brand, page: txt(body.page, 120), source_domain: origin.replace(/^https:\/\/(www\.)?/, ''),
      call_channel: 'web_callback', visitor, at: new Date().toISOString() };
    if (body.first_name) payload.first_name = txt(body.first_name, 40);
    if (body.question) payload.question = txt(body.question, 300);
    if (typeof body.consent_followup === 'boolean') payload.followup_consent = body.consent_followup;
    if (ctx) payload.ctx = ctx;
    const f = module.exports._fetch || fetch;
    const receipt = cleanReceipt(body.consent_receipt, { brand, line: L.line, phone: p.e164, followup: body.consent_followup,
      source_domain: payload.source_domain, visitor, ua: req.headers['user-agent'] });
    if (receipt) payload.consent_receipt = receipt;
    const [ok] = await Promise.all([handOff(url, payload, f, laneSecret(), origin), saveReceipt(receipt, f)]);
    if (ok) return queued(ok.ref);
  }
  return ring('Thanks. The fastest way to hear it: tap below and ' + L.name + ' picks up on the first ring.');
}

module.exports = handler;
module.exports.clean = clean;
module.exports.cleanCtx = cleanCtx;
module.exports.cleanReceipt = cleanReceipt;
module.exports._tokens = { sign, unsign, seal, unseal };
module.exports._fetch = null; // tests swap in a mock; never a real call in a test
