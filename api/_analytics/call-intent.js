// api/_analytics/call-intent.js · the 180-second phone bridge (served at /api/_analytics/call-intent through
// /api/analytics, because Vercel does not serve files under an underscore folder as their own functions).
//
// POST (from assets/js/ava-analytics-2027.js, navigator.sendBeacon, text/plain JSON):
//   { v, host, line: last 4 digits of the number tapped, engine, landing, page, whale_tier, t }
//   No name, no phone number of the visitor, no IP is stored. The packet lives 180 seconds.
// GET  ?line=8930  with header Authorization: Bearer <ANALYTICS_BRIDGE_TOKEN>
//   -> the newest tap on that line inside the last 180 seconds, so the after-call step can credit the AI engine
//      that sent the caller. With no token set in the project, GET answers 404.
//
// Storage: Upstash REST (KV_REST_API_URL + KV_REST_API_TOKEN) when present, shared across instances, with a
// 180-second expiry. Otherwise this instance's memory (best effort). If GA4_API_SECRET is set, one anonymous
// Measurement Protocol event (phone_tap_intent) goes to GA4_MEASUREMENT_ID (default G-ZJZD091SMC). $0.
'use strict';
const WINDOW_MS = 180000;
const mem = new Map();
const ALLOW = ['aivoiceagency.ai', 'ai100x.ai', 'aichauffeur.ai'];
const word = (v, n) => String(v == null ? '' : v).replace(/[^\w:./-]/g, '').slice(0, n);

async function kv(cmd) {
  const url = process.env.KV_REST_API_URL, tok = process.env.KV_REST_API_TOKEN;
  if (!url || !tok) return null;
  try {
    const r = await fetch(url, { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) });
    return r.ok ? (await r.json()).result : null;
  } catch (e) { return null; }
}
function readBody(req) {
  return new Promise(res => {
    if (req.body && typeof req.body === 'object') return res(req.body);
    if (typeof req.body === 'string') { try { return res(JSON.parse(req.body)); } catch (e) { return res({}); } }
    let d = ''; req.on('data', c => { d += c; if (d.length > 4096) req.destroy(); });
    req.on('end', () => { try { res(JSON.parse(d || '{}')); } catch (e) { res({}); } });
    req.on('error', () => res({}));
  });
}
function send(res, code, obj) { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(obj)); }

module.exports = async function callIntent(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (req.method === 'POST') {
    const b = await readBody(req);
    const host = word(b.host, 40).replace(/^www\./, '');
    const line = word(b.line, 4).replace(/\D/g, '');
    if (!ALLOW.includes(host) || line.length !== 4) { res.statusCode = 204; return res.end(); }
    const rec = { host, line, engine: word(b.engine, 40) || 'none', landing: word(b.landing, 100), page: word(b.page, 100),
      whale_tier: word(b.whale_tier, 16), t: Date.now() };
    const k = 'callintent:' + line;
    const stored = await kv(['SET', k, JSON.stringify(rec), 'EX', String(WINDOW_MS / 1000)]);
    if (stored === null) { mem.set(k, rec); for (const [x, v] of mem) if (Date.now() - v.t > WINDOW_MS) mem.delete(x); }
    const sec = process.env.GA4_API_SECRET, id = process.env.GA4_MEASUREMENT_ID || 'G-ZJZD091SMC';
    if (sec) {
      try {
        await fetch('https://www.google-analytics.com/mp/collect?measurement_id=' + encodeURIComponent(id) + '&api_secret=' + encodeURIComponent(sec), {
          method: 'POST', body: JSON.stringify({ client_id: 'tap.' + rec.t, non_personalized_ads: true,
            events: [{ name: 'phone_tap_intent', params: { ai_referral_engine: rec.engine, ai_landing_path: rec.landing, brand_host: host, target_line: line, attribution_bridge: 'tap_window_180s' } }] })
        });
      } catch (e) {}
    }
    res.statusCode = 204; return res.end();
  }
  if (req.method === 'GET') {
    const tok = process.env.ANALYTICS_BRIDGE_TOKEN || '';
    const auth = String(req.headers.authorization || '');
    if (!tok || auth !== 'Bearer ' + tok) return send(res, 404, { ok: false });
    const line = word((req.query && req.query.line) || new URL(req.url, 'http://x').searchParams.get('line'), 4).replace(/\D/g, '');
    const k = 'callintent:' + line;
    let rec = null;
    const v = await kv(['GET', k]);
    if (v) { try { rec = JSON.parse(v); } catch (e) {} } else rec = mem.get(k) || null;
    if (rec && Date.now() - rec.t > WINDOW_MS) rec = null;
    return send(res, 200, { ok: true, windowSeconds: WINDOW_MS / 1000, match: rec });
  }
  res.statusCode = 405; return res.end();
};
