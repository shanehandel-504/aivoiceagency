// /api/prospect-context · fast prospect lookup for browser calls and the phone line's first ring.
// Plain Node, no packages. Dec 14 2026.
//
// Reads the private lookup store named by PROSPECT_EDGE_CONFIG (a read connection string set in the Vercel
// project, never in this repo). The store holds one profile per prospect (key p_<slug>) and a phone index
// (key phone_index, { "+1XXXXXXXXXX": "<slug>" }). Tools/pre_outreach_scrape_and_sync.mjs fills it.
//
// Three ways in:
//   GET  ?slug=<slug>                    public, safe: { ok, known, brand, business_name }. Nothing private.
//   GET  ?phone=<number>&k=<key>         private: full dynamic variables for that caller.
//   POST ?k=<key>  { call_inbound: { from_number, to_number } }
//                                        the phone platform's inbound-call hook shape. Replies
//                                        { call_inbound: { dynamic_variables, metadata } } in well under 350 ms.
// The key is PROSPECT_LOOKUP_SECRET (Vercel env). A wrong or missing key gets the public answer only.
// Unknown numbers get is_known_prospect "false" and empty strings, never null or undefined.
'use strict';

const crypto = require('crypto');

const ORIGINS = ['https://aivoiceagency.ai', 'https://www.aivoiceagency.ai', 'https://aichauffeur.ai', 'https://www.aichauffeur.ai',
  'https://ai100x.ai', 'https://www.ai100x.ai'];
const VAR_KEYS = ['is_known_prospect', 'prospect_slug', 'business_name', 'contact_first_name', 'brand_context', 'city_primary',
  'location_count', 'software_stack', 'pain_hook', 'outreach_email_summary', 'greeting_override'];
const TTL = 60000;
const cache = new Map(); // key -> { t, v }

function store() {
  const raw = process.env.PROSPECT_EDGE_CONFIG || '';
  try {
    const u = new URL(raw);
    const token = u.searchParams.get('token');
    const id = u.pathname.replace(/^\/+|\/+$/g, '');
    if (!token || !/^ecfg_[a-z0-9]+$/i.test(id)) return null;
    return { base: u.origin + '/' + id, token };
  } catch (e) { return null; }
}

async function item(key) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < TTL) return hit.v;
  const s = store();
  if (!s) return undefined;
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const t = ctl ? setTimeout(() => ctl.abort(), 1500) : null;
  try {
    const f = module.exports._fetch || fetch;
    const r = await f(s.base + '/item/' + encodeURIComponent(key) + '?token=' + encodeURIComponent(s.token), { signal: ctl ? ctl.signal : undefined });
    const v = r.status === 404 ? null : r.ok ? await r.json() : undefined;
    if (v !== undefined) { cache.set(key, { t: Date.now(), v }); if (cache.size > 300) cache.clear(); }
    return v;
  } catch (e) { return undefined; } finally { if (t) clearTimeout(t); }
}

function e164(raw) {
  let d = String(raw == null ? '' : raw).replace(/\D/g, '');
  if (d.length === 11 && d[0] === '1') d = d.slice(1);
  return d.length === 10 ? '+1' + d : null;
}

function cleanSlug(raw) {
  const s = String(raw == null ? '' : raw).toLowerCase().trim();
  return /^[a-z0-9][a-z0-9-]{1,59}$/.test(s) ? s : null;
}

function blankVars(channel, slug) {
  const v = {};
  VAR_KEYS.forEach((k) => { v[k] = ''; });
  v.is_known_prospect = 'false';
  v.prospect_slug = slug || '';
  v.call_channel = channel;
  return v;
}

function varsOf(profile, channel, slug) {
  const v = blankVars(channel, slug);
  const src = (profile && profile.vars) || {};
  VAR_KEYS.forEach((k) => {
    const x = src[k];
    v[k] = x === null || x === undefined || /^(null|undefined)$/i.test(String(x)) ? '' : String(x);
  });
  v.is_known_prospect = 'true';
  v.prospect_slug = slug;
  v.call_channel = channel;
  return v;
}

function keyOk(req, q) {
  const want = process.env.PROSPECT_LOOKUP_SECRET || '';
  const got = String(q.get('k') || req.headers['x-prospect-key'] || '');
  if (want.length < 24 || got.length !== want.length) return false;
  return crypto.timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  const chunks = []; let len = 0;
  for await (const c of req) { len += c.length; if (len > 8000) throw new Error('too big'); chunks.push(c); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

function send(res, code, obj, t0) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Server-Timing', 'lookup;dur=' + (Date.now() - t0));
  res.end(JSON.stringify(obj));
}

// Approved read-only deal-room fields (Shane, Dec 17 2026 6:35 PM CT): city, size, software fit only.
// Contact name, pain hook, email summary and greeting override stay server-side.
function roomField(x) {
  const v = x === null || x === undefined ? '' : String(x).replace(/[\u0000-\u001f<>]/g, '').trim();
  return /^(null|undefined)$/i.test(v) ? '' : v.slice(0, 80);
}
function roomFields(p) {
  const v = (p && p.vars) || {};
  const n = roomField(v.location_count);
  return { city: roomField(v.city_primary), size: /^\d+$/.test(n) ? n + (n === '1' ? ' location' : ' locations') : n, software: roomField(v.software_stack) };
}

async function byPhone(raw, channel) {
  const n = e164(raw);
  if (!n) return { known: false, vars: blankVars(channel, '') };
  const index = await item('phone_index');
  const slug = index && typeof index === 'object' ? cleanSlug(index[n]) : null;
  if (!slug) return { known: false, vars: blankVars(channel, '') };
  const p = await item('p_' + slug);
  if (!p) return { known: false, vars: blankVars(channel, '') };
  return { known: true, slug, brand: p.brand_context || '', vars: varsOf(p, channel, slug) };
}

async function handler(req, res) {
  const t0 = Date.now();
  const origin = req.headers.origin;
  if (origin && ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  const q = new URL(req.url || '/', 'https://x').searchParams;
  const priv = keyOk(req, q);

  if (req.method === 'POST') {
    if (!priv) return send(res, 401, { ok: false }, t0);
    let body;
    try { body = await readJson(req); } catch (e) { return send(res, 400, { ok: false }, t0); }
    const ci = (body && body.call_inbound) || {};
    const r = await byPhone(ci.from_number, 'phone');
    return send(res, 200, { call_inbound: { dynamic_variables: r.vars, metadata: { prospect_slug: r.slug || '', is_known_prospect: r.vars.is_known_prospect } } }, t0);
  }
  if (req.method !== 'GET') return send(res, 405, { ok: false }, t0);

  if (q.get('phone')) {
    if (!priv) return send(res, 401, { ok: false }, t0);
    const r = await byPhone(q.get('phone'), q.get('channel') === 'web_call' ? 'web_call' : 'phone');
    return send(res, 200, { ok: true, known: r.known, prospect_slug: r.slug || '', brand: r.brand || '', dynamic_variables: r.vars }, t0);
  }

  const slug = cleanSlug(q.get('slug'));
  if (!slug) return send(res, 400, { ok: false, error: 'bad_slug' }, t0);
  const p = await item('p_' + slug);
  if (p === undefined) return send(res, 503, { ok: false, error: 'store' }, t0);
  if (!p) return send(res, 200, { ok: true, known: false }, t0);
  if (priv) return send(res, 200, { ok: true, known: true, prospect_slug: slug, brand: p.brand_context || '', dynamic_variables: varsOf(p, 'web_call', slug) }, t0);
  return send(res, 200, { ok: true, known: true, brand: p.brand_context === 'aic' ? 'aic' : 'ava', business_name: String(p.business_name || ''),
    room: roomFields(p) }, t0);
}

module.exports = handler;
module.exports.e164 = e164;
module.exports._fetch = null; // tests swap in a mock
