// /api/domain-check · is a .com name still open? Used by the noindex /site/<slug> pages and the command board builder.
// Plain Node, no packages. Dec 15 2026.
//
// GET ?names=apexroofing,apexroofingphoenix,...   (up to 14 names, letters, numbers and dashes, ".com" optional)
// Asks the .com registry's public RDAP lookup for each name: 404 = nobody owns it ("open"), 200 = "taken",
// anything else = "unknown". Nothing is bought, stored or sent anywhere else. No key, no secret.
// Reply: { ok, results: [{ name: "apexroofing.com", status: "open" | "taken" | "unknown" }] }
'use strict';

const ORIGINS = ['https://aivoiceagency.ai', 'https://www.aivoiceagency.ai', 'https://ai100x.ai', 'https://www.ai100x.ai',
  'https://aichauffeur.ai', 'https://www.aichauffeur.ai'];
const RDAP = 'https://rdap.verisign.com/com/v1/domain/';
const TTL = 6 * 3600000;
const MAX = 14;
const cache = new Map(); // name -> { t, s }
const hits = new Map();  // ip -> [t]

function cleanName(raw) {
  const n = String(raw || '').trim().toLowerCase().replace(/\.com$/, '');
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(n) || n.indexOf('--') === 2) return null;
  return n + '.com';
}

function limited(ip) {
  const now = Date.now();
  const kept = (hits.get(ip) || []).filter(t => now - t < 60000);
  kept.push(now); hits.set(ip, kept);
  if (hits.size > 5000) hits.clear();
  return kept.length > 30;
}

async function look(name, fetchImpl) {
  const hit = cache.get(name);
  if (hit && Date.now() - hit.t < TTL) return hit.s;
  let s = 'unknown';
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 4000);
  try {
    const r = await fetchImpl(RDAP + encodeURIComponent(name), { headers: { Accept: 'application/rdap+json' }, signal: ctl.signal });
    if (r.status === 404) s = 'open'; else if (r.status === 200) s = 'taken';
  } catch (e) { s = 'unknown'; } finally { clearTimeout(timer); }
  if (s !== 'unknown') { cache.set(name, { t: Date.now(), s }); if (cache.size > 20000) cache.clear(); }
  return s;
}

async function handler(req, res, fetchImpl) {
  const f = fetchImpl || fetch;
  const origin = req.headers && req.headers.origin;
  if (origin && ORIGINS.includes(origin)) { res.setHeader('Access-Control-Allow-Origin', origin); res.setHeader('Vary', 'Origin'); }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600');
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Allow-Methods', 'GET'); res.statusCode = 204; return res.end(); }
  if (req.method !== 'GET') { res.statusCode = 405; return res.end(JSON.stringify({ ok: false, error: 'GET only' })); }
  const ip = String((req.headers && (req.headers['x-forwarded-for'] || req.headers['x-real-ip'])) || '').split(',')[0].trim() || 'na';
  if (limited(ip)) { res.statusCode = 429; return res.end(JSON.stringify({ ok: false, error: 'slow down' })); }
  const q = new URL(req.url, 'https://x.local').searchParams.get('names') || '';
  const names = [];
  q.split(',').forEach(n => { const c = cleanName(n); if (c && names.indexOf(c) === -1 && names.length < MAX) names.push(c); });
  if (!names.length) { res.statusCode = 400; return res.end(JSON.stringify({ ok: false, error: 'names required' })); }
  const statuses = await Promise.all(names.map(n => look(n, f)));
  res.statusCode = 200;
  return res.end(JSON.stringify({ ok: true, results: names.map((n, i) => ({ name: n, status: statuses[i] })) }));
}

module.exports = (req, res) => handler(req, res);
module.exports.handler = handler;
module.exports.cleanName = cleanName;
