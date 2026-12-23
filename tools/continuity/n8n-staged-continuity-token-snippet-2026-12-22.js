// STAGED, NOT PUBLISHED. Code node "Continuity Token v1" for WF-AVA-CALL-PAGE and WF-TRIP-SHEET (after the step that sets page_url).
// Goes live only when 24-hour runs are under 330 and Shane types GO CONTINUITY LIVE. Variable: CONTINUITY_SECRET (same value as the site).
// The token rides after "#", so it is never sent to a server and sits in no access log; the page also accepts ?c=.
// Reads only: brand, first, business_type, pains, discovery_booked, page_url. Never a phone, an email, an address or a transcript.
const crypto = require('crypto');
const j = $input.first().json || {}, secret = String(($vars || {}).CONTINUITY_SECRET || '').trim();
const b64u = b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const safe = (v, max) => String(v || '').replace(/\[\s*test\s*\]/gi, ' ').replace(/\S*[@\d$]\S*/g, ' ').replace(/[^\p{L}\s&'\/-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max).trim();
const brand = ['ava', 'aic', 'ai100x'].includes(j.brand) ? j.brand : '';
let url = String(j.page_url || '');
if (brand && secret.length >= 32 && /^https:\/\//.test(url)) {
  const pains = (Array.isArray(j.pains) ? j.pains : []).map(p => safe(p, 32).toLowerCase()).filter(p => p.length >= 3).slice(0, 3);
  const body = b64u(JSON.stringify({ b: brand, n: safe(j.first, 24), t: safe(j.business_type, 40), p: pains, k: j.discovery_booked === true ? 1 : 0, x: Math.floor(Date.now() / 1000) + 1209600 }));
  const key = crypto.createHmac('sha256', secret).update('continuity-token-v1').digest();
  url += (url.includes('#') ? '&' : '#') + 'c=v1.' + body + '.' + b64u(crypto.createHmac('sha256', key).update('v1.' + body).digest());
}
return [{ json: Object.assign({}, j, { page_url_c: url }) }];
