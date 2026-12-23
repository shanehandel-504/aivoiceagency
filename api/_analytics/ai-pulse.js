// api/_analytics/ai-pulse.js · one read-only pull for the /command-board/ AI telemetry tab (served at
// /api/_analytics/ai-pulse through /api/analytics). It only reads. $0: Search Console API and GA4 Data API
// have no charge.
//
// GET with header Authorization: Bearer <ANALYTICS_BRIDGE_TOKEN>  (?days=28, 7..90)
//   -> { configured: {serviceAccount, ga4Property, kv}, gsc: [per site: total clicks/impressions and the
//        Generative AI clicks/impressions/CTR + share of total], ga4: [AI referral rows], bots: [7-day AI crawler
//        counts from ai_bot_crawl events] }
// Needs, in the Vercel project env (never in the repo):
//   GOOGLE_CLOUD_SA_JSON  service account JSON with read access added in Search Console (all 3 properties) and GA4
//   GA4_PROPERTY_ID       numeric property id of "AI Voice Agency" (G-ZJZD091SMC stream)
//   ANALYTICS_BRIDGE_TOKEN  the board's read token
// Missing pieces answer configured:false for that part, never an error page.
//
// Search Console: the Generative AI numbers (AI Overviews + AI Mode) are already inside the site's total, so the
// tab shows them as a share of the total and never adds them on top. The request sends "scope": "generativeAi";
// if the API refuses that field, the tab says so and shows totals only.
'use strict';
const crypto = require('crypto');
const SITES = [
  { brand: 'ava', siteUrl: 'sc-domain:aivoiceagency.ai' },
  { brand: 'aic', siteUrl: 'sc-domain:aichauffeur.ai' },
  { brand: 'ai100x', siteUrl: 'sc-domain:ai100x.ai' }
];
let tokenCache = { v: '', exp: 0 };

function b64u(x) { return Buffer.from(x).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_'); }
async function bearer() {
  if (tokenCache.v && Date.now() < tokenCache.exp) return tokenCache.v;
  let sa; try { sa = JSON.parse(process.env.GOOGLE_CLOUD_SA_JSON || ''); } catch (e) { return ''; }
  if (!sa || !sa.client_email || !sa.private_key) return '';
  const now = Math.floor(Date.now() / 1000);
  const head = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64u(JSON.stringify({ iss: sa.client_email, aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600,
    scope: 'https://www.googleapis.com/auth/webmasters.readonly https://www.googleapis.com/auth/analytics.readonly' }));
  const sig = crypto.createSign('RSA-SHA256').update(head + '.' + claim).sign(sa.private_key).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  try {
    const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + head + '.' + claim + '.' + sig });
    const j = await r.json(); if (!j.access_token) return '';
    tokenCache = { v: j.access_token, exp: Date.now() + 50 * 60000 }; return j.access_token;
  } catch (e) { return ''; }
}
function ymd(d) { return d.toISOString().slice(0, 10); }
async function gsc(tok, siteUrl, start, end, scope) {
  const body = { startDate: start, endDate: end, dimensions: [], rowLimit: 1 };
  if (scope) body.scope = scope;
  try {
    const r = await fetch('https://searchconsole.googleapis.com/webmasters/v3/sites/' + encodeURIComponent(siteUrl) + '/searchAnalytics/query',
      { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json();
    if (!r.ok) return { ok: false, status: r.status, error: (j.error && j.error.message || '').slice(0, 160) };
    const row = (j.rows && j.rows[0]) || { clicks: 0, impressions: 0, ctr: 0 };
    return { ok: true, clicks: row.clicks || 0, impressions: row.impressions || 0, ctr: row.ctr || 0 };
  } catch (e) { return { ok: false, error: 'network' }; }
}
async function ga4(tok, prop, start, end, dims, filterEvent) {
  const body = { dateRanges: [{ startDate: start, endDate: end }], dimensions: dims.map(n => ({ name: n })),
    metrics: [{ name: 'eventCount' }], limit: 50,
    dimensionFilter: { filter: { fieldName: 'eventName', stringFilter: { value: filterEvent } } } };
  try {
    const r = await fetch('https://analyticsdata.googleapis.com/v1beta/properties/' + encodeURIComponent(prop) + ':runReport',
      { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json();
    if (!r.ok) return { ok: false, status: r.status, error: (j.error && j.error.message || '').slice(0, 160) };
    return { ok: true, rows: (j.rows || []).map(x => ({ dims: x.dimensionValues.map(v => v.value), count: +x.metricValues[0].value })) };
  } catch (e) { return { ok: false, error: 'network' }; }
}
function send(res, code, obj) { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(obj)); }

module.exports = async function aiPulse(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (req.method !== 'GET') { res.statusCode = 405; return res.end(); }
  const want = process.env.ANALYTICS_BRIDGE_TOKEN || '';
  const configured = { boardToken: !!want, serviceAccount: !!process.env.GOOGLE_CLOUD_SA_JSON, ga4Property: !!process.env.GA4_PROPERTY_ID,
    ga4Secret: !!process.env.GA4_API_SECRET, kv: !!(process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN) };
  if (!want) return send(res, 200, { ok: true, configured, note: 'Add ANALYTICS_BRIDGE_TOKEN, GOOGLE_CLOUD_SA_JSON and GA4_PROPERTY_ID in Vercel to fill this tab.' });
  if (String(req.headers.authorization || '') !== 'Bearer ' + want) return send(res, 401, { ok: false, configured });
  const q = new URL(req.url, 'http://x').searchParams;
  const days = Math.max(7, Math.min(90, parseInt(q.get('days') || '28', 10) || 28));
  const end = new Date(Date.now() - 2 * 864e5), start = new Date(end.getTime() - (days - 1) * 864e5);
  const tok = await bearer();
  if (!tok) return send(res, 200, { ok: true, configured, days, note: 'Service account missing or refused.' });
  const out = { ok: true, configured, days, start: ymd(start), end: ymd(end), gsc: [], ga4: null, bots: null };
  out.gsc = await Promise.all(SITES.map(async s => {
    const [all, gen] = await Promise.all([gsc(tok, s.siteUrl, ymd(start), ymd(end)), gsc(tok, s.siteUrl, ymd(start), ymd(end), 'generativeAi')]);
    const share = all.ok && gen.ok && all.clicks ? Math.round(gen.clicks / all.clicks * 1000) / 10 : null;
    return { brand: s.brand, siteUrl: s.siteUrl, total: all, generativeAi: gen, generativeAiClickSharePct: share };
  }));
  const prop = process.env.GA4_PROPERTY_ID;
  if (prop) {
    const bStart = ymd(new Date(Date.now() - 7 * 864e5));
    const [refs, bots] = await Promise.all([
      ga4(tok, prop, ymd(start), 'today', ['customEvent:ai_referral_engine', 'customEvent:brand_host'], 'ai_referral'),
      ga4(tok, prop, bStart, 'today', ['customEvent:bot_name', 'customEvent:brand_host'], 'ai_bot_crawl')
    ]);
    out.ga4 = refs; out.bots = bots;
  }
  return send(res, 200, out);
};
// Shared with ./dropoff.js (same service account and GA4 read).
module.exports.bearer = bearer;
module.exports.ga4 = ga4;
// Shared with ../_hq/index.js (the two Google cards on /hq/ Pulse).
module.exports.gsc = gsc;
module.exports.SITES = SITES;
