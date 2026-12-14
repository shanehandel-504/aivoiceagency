// /api/callback · the "Call Me Now" button behind the Ask boxes on aivoiceagency.ai, ai100x.ai and aichauffeur.ai.
// Plain Node, no packages. Dec 14 2026.
//
// What it does:
//   1. Takes { phone, consent: true, brand, page } from the page.
//   2. Cleans the number: 4808009511, 14808009511, +1 480 800 9511 and (480) 800-9511 all become +14808009511.
//      Anything that is not a real 10-digit US number gets a plain message back, never a silent fail.
//   3. If CALLBACK_WEBHOOK_URL is set in the Vercel project, the request is passed to it (the automation that
//      places the one demo call), and the page says the call is on its way.
//      When CALLBACK_WEBHOOK_SECRET is also set, it rides along in the X-AVA-Callback-Secret header; the automation
//      refuses any hand-off without the matching secret. The visitor's IP is sent only as a short one-way hash
//      (for the per-visitor limit), never as the IP itself.
//      If it is not set, or the hand-off fails, the page gets mode "ring": it shows a 1-tap button that rings
//      the live AI phone agent right away. Nothing is stored and nobody is called in that mode.
// It never sends a text, never writes a contact, and never calls anyone by itself.
//
// Reply: { ok, mode: "queued" | "ring", phone: "(480) 800-9511", line: "414-240-8930", tel: "+14142408930", msg }
'use strict';

const crypto = require('crypto');

const ORIGINS = ['https://aivoiceagency.ai', 'https://www.aivoiceagency.ai', 'https://ai100x.ai', 'https://www.ai100x.ai',
  'https://aichauffeur.ai', 'https://www.aichauffeur.ai'];
const LINES = {
  ava: { line: '414-240-8930', tel: '+14142408930', name: 'AVA' },
  ai100x: { line: '414-240-8930', tel: '+14142408930', name: 'our AI phone agent' },
  aic: { line: '(414) 775-0019', tel: '+14147750019', name: 'AI Chauffeur' }
};
const hits = new Map(); // soft limit: 3 call requests per IP per hour, per instance

function clean(raw) {
  let d = String(raw == null ? '' : raw).replace(/\D/g, '');
  if (d.length === 11 && d[0] === '1') d = d.slice(1);
  if (d.length !== 10) return null;
  if (!/^[2-9]\d{2}[2-9]\d{6}$/.test(d)) return null; // US area code and exchange never start with 0 or 1
  return { e164: '+1' + d, pretty: '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6) };
}

function allowed(ip) {
  const now = Date.now();
  const rec = hits.get(ip) || { n: 0, t: now };
  if (now - rec.t > 3600000) { rec.n = 0; rec.t = now; }
  rec.n += 1; hits.set(ip, rec);
  if (hits.size > 5000) hits.clear();
  return rec.n <= 3;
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

async function handOff(url, payload, fetchImpl, secret) {
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const t = ctl ? setTimeout(() => ctl.abort(), 5000) : null;
  try {
    const r = await fetchImpl(url, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, secret ? { 'X-AVA-Callback-Secret': secret } : {}), body: JSON.stringify(payload), signal: ctl ? ctl.signal : undefined });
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
  if (req.method === 'GET') return send(res, 200, { ok: true, live: !!process.env.CALLBACK_WEBHOOK_URL });
  if (req.method !== 'POST') return send(res, 405, { ok: false });

  let body;
  try { body = await readJson(req); } catch (e) { return send(res, 400, { ok: false, msg: 'Something went wrong. Please try again.' }); }
  const brand = brandOf(body, req), L = LINES[brand];
  const base = { line: L.line, tel: L.tel };
  if (!body || body.consent !== true) return send(res, 400, Object.assign({ ok: false, msg: 'Tick the box first. We only call when you ask.' }, base));
  const p = clean(body.phone);
  if (!p) return send(res, 400, Object.assign({ ok: false, msg: 'Type a 10-digit US phone number, like 414-555-0123.' }, base));

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  const ring = msg => send(res, 200, Object.assign({ ok: true, mode: 'ring', phone: p.pretty, msg }, base));
  if (!allowed(ip)) return ring('You asked a few times already. Tap below and ' + L.name + ' picks up right now.');

  const url = process.env.CALLBACK_WEBHOOK_URL;
  if (url && /^https:\/\//.test(url)) {
    const txt = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
    const visitor = crypto.createHash('sha256').update('cmn|' + ip).digest('hex').slice(0, 16);
    const payload = { phone: p.e164, consent: true, brand, page: txt(body.page, 120), visitor, at: new Date().toISOString() };
    if (body.first_name) payload.first_name = txt(body.first_name, 40);
    if (body.question) payload.question = txt(body.question, 300);
    const ok = await handOff(url, payload, module.exports._fetch || fetch, process.env.CALLBACK_WEBHOOK_SECRET || '');
    if (ok) return send(res, 200, Object.assign({ ok: true, mode: 'queued', phone: p.pretty, msg: 'Got it. ' + L.name.charAt(0).toUpperCase() + L.name.slice(1) + ' is calling ' + p.pretty + ' now. Keep your phone close.' }, base));
  }
  return ring('Thanks. The fastest way to hear it: tap below and ' + L.name + ' picks up on the first ring.');
}

module.exports = handler;
module.exports.clean = clean;
module.exports._fetch = null; // tests swap in a mock; never a real call in a test
