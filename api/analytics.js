// /api/analytics · one function for the two analytics endpoints. vercel.json rewrites
// /api/_analytics/call-intent -> /api/analytics?fn=call-intent and /api/_analytics/ai-pulse -> ?fn=ai-pulse, /api/_analytics/dropoff -> ?fn=dropoff
// (Vercel does not serve files in an underscore folder as their own functions). CORS: the three sites only.
'use strict';
const callIntent = require('./_analytics/call-intent.js');
const aiPulse = require('./_analytics/ai-pulse.js');
const dropoff = require('./_analytics/dropoff.js');
const hq = require('./_hq/index.js'); // AVA HQ owner app (/hq/), served at /api/hq
const ALLOW = ['aivoiceagency.ai', 'www.aivoiceagency.ai', 'ai100x.ai', 'www.ai100x.ai', 'aichauffeur.ai', 'www.aichauffeur.ai'];
module.exports = async function handler(req, res) {
  let o = ''; try { o = new URL(req.headers.origin || '').hostname; } catch (e) {}
  if (ALLOW.includes(o)) { res.setHeader('Access-Control-Allow-Origin', 'https://' + o); res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization'); }
  const fn = new URL(req.url, 'http://x').searchParams.get('fn') || (req.query && req.query.fn);
  // The private board copy on Shane's PC opens as a local file (Origin "null"): allow it on ai-pulse only (bearer token still required).
  if ((fn === 'ai-pulse' || fn === 'dropoff') && req.headers.origin === 'null') { res.setHeader('Access-Control-Allow-Origin', 'null'); res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS'); res.setHeader('Access-Control-Allow-Headers', 'Authorization'); }
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  if (fn === 'call-intent') return callIntent(req, res);
  if (fn === 'ai-pulse') return aiPulse(req, res);
  if (fn === 'dropoff') return dropoff(req, res);
  if (fn === 'hq') return hq(req, res);
  res.statusCode = 404; res.end();
};
