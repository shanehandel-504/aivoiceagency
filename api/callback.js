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
//      - limits: 2 demo calls per number and 2 per visitor (IP) per 24 hours here, and again in the automation,
//        which also holds a 20-a-day cap for all three sites together.
//   3. If CALLBACK_WEBHOOK_URL is set in the Vercel project, the request is passed to it (the automation that
//      places the one demo call, max 3 minutes, call_channel "web_callback") with the X-AVA-Callback-Secret header.
//      The visitor's IP is sent only as a short one-way hash, never as the IP itself.
//      If it is not set, or the hand-off fails, the page gets mode "ring": a 1-tap button that rings the live AI
//      phone agent. Nothing is stored and nobody is called in that mode.
// It never sends a text or email and never calls anyone but the number the visitor typed and ticked consent for.
//
// Reply: { ok, mode: "queued" | "ring", phone: "(480) 800-9511", line, tel, ring_in: 5, msg }
'use strict';

const crypto = require('crypto');

const ORIGINS = ['https://aivoiceagency.ai', 'https://www.aivoiceagency.ai', 'https://ai100x.ai', 'https://www.ai100x.ai',
  'https://aichauffeur.ai', 'https://www.aichauffeur.ai'];
const LINES = {
  ava: { line: '414-240-8930', tel: '+14142408930', name: 'AVA' },
  ai100x: { line: '414-240-8930', tel: '+14142408930', name: 'our AI phone agent' },
  aic: { line: '(414) 775-0019', tel: '+14147750019', name: 'AI Chauffeur' }
};
const DAY = 86400000;
// Dec 15 2026 wave 2: with no CALLBACK_WEBHOOK_URL in the project, the ring goes to the live automation's public site lane.
// No secret travels: the automation accepts that lane only with X-AVA-Lane + one of our 3 site Origins, and holds its own
// hard caps (2 per number and 2 per visitor per 24 h, 20 a day for all 3 sites).
const DEFAULT_RING_URL = 'https://circulant.app.n8n.cloud/webhook/ava-instant-callback-ring-v1';
const ringUrl = () => { const e = String(process.env.CALLBACK_WEBHOOK_URL || '').trim(); return /^https:\/\//.test(e) ? e : DEFAULT_RING_URL; };
const hits = new Map(); // soft limit: 2 demo calls per IP and 2 per number per 24 hours, per instance (the automation holds the hard one)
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
  if (kept.length >= 2) { hits.set(key, kept); return false; }
  kept.push(now); hits.set(key, kept);
  if (hits.size > 5000) hits.clear();
  return true;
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
    return r && r.ok;
  } catch (e) { return false; } finally { if (t) clearTimeout(t); }
}

async function handler(req, res) {
  const origin = req.headers.origin;
  if (origin && ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Max-Age', '600');
  }
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  if (req.method === 'GET') return send(res, 200, { ok: true, live: /^https:\/\//.test(ringUrl()) });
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
  const queued = () => send(res, 200, Object.assign({ ok: true, mode: 'queued', phone: p.pretty, ring_in: 5, from: dial,
    msg: 'Ringing your phone now from ' + dial + '. Keep your phone close.' }, base));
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
    const ok = await handOff(url, payload, module.exports._fetch || fetch, process.env.CALLBACK_WEBHOOK_SECRET || '', origin);
    if (ok) return queued();
  }
  return ring('Thanks. The fastest way to hear it: tap below and ' + L.name + ' picks up on the first ring.');
}

module.exports = handler;
module.exports.clean = clean;
module.exports._fetch = null; // tests swap in a mock; never a real call in a test
