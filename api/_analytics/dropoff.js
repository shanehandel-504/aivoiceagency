// api/_analytics/dropoff.js · Click & Exit Drop-Off Radar for the /command-board/ CEO Pulse tab (served at
// /api/_analytics/dropoff through /api/analytics). Read only, $0 (GA4 Data API has no charge).
// GET with Authorization: Bearer <ANALYTICS_BRIDGE_TOKEN>  (?days=7, 1..28)
//   -> { exits: [page_path, last_click, count], depth: [page_path, percent_scrolled, count],
//        pipeline: { callsToday (call_live_tap), callbacks (portal_trick1_done), whales (portal_trick2_whale) } }
// Reads the page_exit and scroll_depth events sent by assets/js/ava-analytics-2027.js (v3, Dec 14 2026).
// GA4 needs custom dimensions registered for last_click and percent_scrolled (event scope) before those
// columns fill; until then GA4 answers an error for that report and the tab shows the note.
'use strict';
const { bearer, ga4 } = require('./ai-pulse.js');
function send(res, code, obj) { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(obj)); }
module.exports = async function dropoff(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (req.method !== 'GET') { res.statusCode = 405; return res.end(); }
  const want = process.env.ANALYTICS_BRIDGE_TOKEN || '';
  const configured = { boardToken: !!want, serviceAccount: !!process.env.GOOGLE_CLOUD_SA_JSON, ga4Property: !!process.env.GA4_PROPERTY_ID };
  if (!want) return send(res, 200, { ok: true, configured, note: 'Add ANALYTICS_BRIDGE_TOKEN, GOOGLE_CLOUD_SA_JSON and GA4_PROPERTY_ID in Vercel to fill the radar.' });
  if (String(req.headers.authorization || '') !== 'Bearer ' + want) return send(res, 401, { ok: false, configured });
  const prop = process.env.GA4_PROPERTY_ID;
  const tok = await bearer();
  if (!tok || !prop) return send(res, 200, { ok: true, configured, note: 'Service account or GA4 property missing.' });
  const days = Math.max(1, Math.min(28, parseInt(new URL(req.url, 'http://x').searchParams.get('days') || '7', 10) || 7));
  const start = days + 'daysAgo';
  const tot = r => (r && r.ok ? r.rows.reduce((a, x) => a + x.count, 0) : null);
  const [exits, depth, calls, cb, whale] = await Promise.all([
    ga4(tok, prop, start, 'today', ['pagePath', 'customEvent:last_click'], 'page_exit'),
    ga4(tok, prop, start, 'today', ['pagePath', 'customEvent:percent_scrolled'], 'scroll_depth'),
    ga4(tok, prop, 'today', 'today', ['eventName'], 'call_live_tap'),
    ga4(tok, prop, start, 'today', ['eventName'], 'portal_trick1_done'),
    ga4(tok, prop, start, 'today', ['eventName'], 'portal_trick2_whale')
  ]);
  return send(res, 200, { ok: true, configured, days, exits, depth, pipeline: { callsToday: tot(calls), callbacks: tot(cb), whales: tot(whale) } });
};
