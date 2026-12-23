// STAGED, NOT PUBLISHED. Code node "Continuity Token v1" for WF-AVA-CALL-PAGE and WF-TRIP-SHEET (after the step that sets page_url).
// Goes live only when 24-hour runs are under 330 and Shane types GO CONTINUITY LIVE. Variable: CONTINUITY_SECRET (same value as the site).
// The token rides after "#", so it is never sent to a server and sits in no access log; the page also accepts ?c=.
// Reads only: brand, first, business_type, pains, discovery_booked, page_url. Never a phone, an email, an address or a transcript.
const crypto = require('crypto'), j = $input.first().json || {}, secret = String(($vars || {}).CONTINUITY_SECRET || '').trim();
const b64u = b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
// the same cleaning the site does (api/_ask/continuity.js words and firstName): emails, links, street addresses, suites, numbers and money leave whole
const safe = (v, max) => { let s = String(v == null ? '' : v).normalize('NFKC').replace(/\[\s*test\s*\]/gi, ' ').replace(/\S*@\S*/g, ' ').replace(/\S*(:\/\/|www\.|\.(com|net|org|ai|io|co)\b)\S*/gi, ' ')
    .replace(/\S*\d\S*(\s+[\p{L}.'’-]+){0,3}?\s+(street|st|avenue|ave|lane|ln|road|rd|drive|dr|boulevard|blvd|court|ct|circle|cir|place|pl|way|highway|hwy|parkway|pkwy|trail|terrace)\b\.?/giu, ' ')
    .replace(/\b(suite|ste|apt|unit|po box)\b\.?\s*\S*/gi, ' ').replace(/\S*[\d$€£¢]\S*/g, ' ').replace(/[^\p{L}\s&'’\/-]/gu, ' ').replace(/\s+/g, ' ').trim(); if (s.length > max) s = s.slice(0, max).replace(/\s+\S*$/, '').trim() || s.slice(0, max).trim(); return s.replace(/^[&'’\/-]+|[&'’\/-]+$/g, '').trim(); };
const first = (f => /^(unknown|caller|guest|test|none|null|undefined|there|wireless|anonymous|private|customer|sir|maam|mr|mrs|ms|dr)$/i.test(f) ? '' : f)(safe(j.first, 24).replace(/[&\/]/g, ' ').replace(/\s+/g, ' ').trim());
const brand = ['ava', 'aic', 'ai100x'].includes(j.brand) ? j.brand : '';
let url = String(j.page_url || '');
if (brand && secret.length >= 32 && /^https:\/\//.test(url)) {
  const pains = (Array.isArray(j.pains) ? j.pains : []).map(p => safe(p, 32).toLowerCase()).filter((p, i, a) => p.length >= 3 && a.indexOf(p) === i).slice(0, 3);
  const body = b64u(JSON.stringify({ b: brand, n: first, t: safe(j.business_type, 40), p: pains, k: j.discovery_booked === true ? 1 : 0, x: Math.floor(Date.now() / 1000) + 1209600 }));
  const key = crypto.createHmac('sha256', secret).update('continuity-token-v1').digest();
  url += (url.includes('#') ? '&' : '#') + 'c=v1.' + body + '.' + b64u(crypto.createHmac('sha256', key).update('v1.' + body).digest());
}
return [{ json: Object.assign({}, j, { page_url_c: url }) }];
