// continuity.js · the 14-day signed "keep going where your call left off" token. Dec 22 2026 (Pillar 2, Stage 2.2).
// A helper under api/_ask/, so the top-level api/*.js count stays at 12. Plain Node, no packages.
//
// Token:  v1.<payload_b64url>.<sig_b64url>     sig = HMAC-SHA256(key, "v1." + payload_b64url)
//         key = HMAC-SHA256(CONTINUITY_SECRET, "continuity-token-v1")   (the raw secret never signs a token)
// Payload, short keys so the texted link stays short. Nothing else is ever carried:
//   b  brand            "ava" | "aic" | "ai100x"
//   n  first_name       letters and spaces, 24 at most, "[TEST]" and digits removed
//   t  business_type    40 at most, letters only (no digits: so no phone, street number or dollar figure)
//   p  pains            up to 3 short tags
//   k  booked           1 or 0
//   x  exp              unix seconds, at most 14 days after issue
// The payload is signed, NOT encrypted: anyone holding the link can read the first name and the business type.
// That is why a phone number, an email, a street address, a transcript and a price can never ride in it:
// clean() strips them on the way in (mint) and again on the way out (verify).
//
// Env: CONTINUITY_SECRET (32+ random characters; the same value sits in the automation's variables for minting).
// Missing or short secret: mint returns null and verify returns null, so every Ask box stays in its normal
// stateless mode. Nothing here logs a token or a name.
'use strict';
const crypto = require('crypto');

const VERSION = 'v1';
const BRANDS = ['ava', 'aic', 'ai100x'];
const TTL_S = 14 * 24 * 60 * 60;
const SKEW_S = 300;                // a minter clock five minutes fast is still accepted
const MAX_TOKEN = 600;             // characters; a longer string is refused before any work is done
const MIN_SECRET = 32;

const b64u = buf => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64');
const secretOf = s => { const v = String(s == null ? (process.env.CONTINUITY_SECRET || '') : s).trim(); return v.length >= MIN_SECRET ? v : ''; };
const keyOf = secret => crypto.createHmac('sha256', secret).update('continuity-token-v1').digest();
const sign = (secret, body) => b64u(crypto.createHmac('sha256', keyOf(secret)).update(VERSION + '.' + body).digest());

// One free-text field, made safe. Emails, links and anything with a digit or a money sign leave whole;
// what is left is letters, spaces and a few joiners.
function words(v, max) {
  let s = String(v == null ? '' : v).normalize('NFKC');
  s = s.replace(/\[\s*test\s*\]/gi, ' ');
  s = s.replace(/\S*@\S*/g, ' ');                                    // emails and handles
  s = s.replace(/\S*(:\/\/|www\.|\.(com|net|org|ai|io|co)\b)\S*/gi, ' ');   // links
  s = s.replace(/\S*\d\S*(\s+[\p{L}.'’-]+){0,3}?\s+(street|st|avenue|ave|lane|ln|road|rd|drive|dr|boulevard|blvd|court|ct|circle|cir|place|pl|way|highway|hwy|parkway|pkwy|trail|terrace)\b\.?/giu, ' ');   // street addresses
  s = s.replace(/\b(suite|ste|apt|unit|po box)\b\.?\s*\S*/gi, ' ');
  s = s.replace(/\S*[\d$€£¢]\S*/g, ' ');                             // phones, street numbers, prices
  s = s.replace(/[^\p{L}\s&'’\/-]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (s.length > max) s = s.slice(0, max).replace(/\s+\S*$/, '').trim() || s.slice(0, max).trim();
  return s.replace(/^[&'’\/-]+|[&'’\/-]+$/g, '').trim();
}
const NOT_A_NAME = /^(unknown|caller|guest|test|none|null|undefined|there|wireless|anonymous|private|customer|sir|maam|mr|mrs|ms|dr)$/i;
function firstName(v) {
  const s = words(v, 24).replace(/[&\/]/g, ' ').replace(/\s+/g, ' ').trim();
  return s && !NOT_A_NAME.test(s) ? s : '';
}

// The only shape that is ever signed or handed back. Unknown keys are dropped.
function clean(p) {
  p = p && typeof p === 'object' ? p : {};
  const brand = String(p.brand == null ? (p.b == null ? '' : p.b) : p.brand);
  if (!BRANDS.includes(brand)) return null;
  const rawPains = Array.isArray(p.pains) ? p.pains : Array.isArray(p.p) ? p.p : [];
  const pains = [];
  for (const x of rawPains) { const t = words(typeof x === 'string' ? x : '', 32).toLowerCase(); if (t.length >= 3 && !pains.includes(t)) pains.push(t); if (pains.length === 3) break; }
  const booked = p.booked === true || p.k === 1 || p.k === true;
  return { brand, first_name: firstName(p.first_name == null ? p.n : p.first_name), business_type: words(p.business_type == null ? p.t : p.business_type, 40), pains, booked };
}

// mintContinuityToken(payload, secret) -> "v1.x.y" or null. opts.now (ms) and opts.ttl (seconds, 14 days at most) are for tests.
function mintContinuityToken(payload, secret, opts) {
  const sec = secretOf(secret); if (!sec) return null;
  const c = clean(payload); if (!c) return null;
  const now = Math.floor(((opts && opts.now) || Date.now()) / 1000);
  const ttl = Math.min(TTL_S, Math.max(60, Math.floor((opts && opts.ttl) || TTL_S)));
  const body = b64u(JSON.stringify({ b: c.brand, n: c.first_name, t: c.business_type, p: c.pains, k: c.booked ? 1 : 0, x: now + ttl }));
  const token = VERSION + '.' + body + '.' + sign(sec, body);
  return token.length <= MAX_TOKEN ? token : null;
}

// verifyContinuityToken(token, expectedBrand, secret) -> { brand, first_name, business_type, pains, booked, exp } or null.
// null for: no secret, wrong shape, too long, bad signature, another brand's token, expired, or an expiry further out than 14 days.
function verifyContinuityToken(token, expectedBrand, secret, opts) {
  try {
    const sec = secretOf(secret); if (!sec) return null;
    if (typeof token !== 'string' || token.length > MAX_TOKEN || !BRANDS.includes(expectedBrand)) return null;
    const m = /^v1\.([A-Za-z0-9_-]{8,480})\.([A-Za-z0-9_-]{43})$/.exec(token); if (!m) return null;
    const want = Buffer.from(sign(sec, m[1])), got = Buffer.from(m[2]);
    if (want.length !== got.length || !crypto.timingSafeEqual(want, got)) return null;
    const p = JSON.parse(unb64u(m[1]).toString('utf8'));
    if (!p || typeof p !== 'object' || Array.isArray(p)) return null;
    if (p.b !== expectedBrand) return null;                         // an AVA link never opens an AI Chauffeur box
    const now = Math.floor(((opts && opts.now) || Date.now()) / 1000);
    if (!Number.isInteger(p.x) || p.x <= now || p.x > now + TTL_S + SKEW_S) return null;
    const c = clean(p); if (!c) return null;
    return Object.assign(c, { exp: p.x });
  } catch (e) { return null; }
}

// The one greeting line. Missing parts drop out cleanly.
function banner(ctx) {
  if (!ctx) return '';
  const type = ctx.business_type ? ctx.business_type + ' ' : '';
  return 'Welcome back' + (ctx.first_name ? ', ' + ctx.first_name : '') + ' — picking up from your ' + type + 'call.';
}

// Safe fields for the chat agent's dynamic variables (strings only), for the day CHAT_AGENT_LIVE goes on.
function dynamicVariables(ctx) {
  if (!ctx) return null;
  return { continuity: 'true', first_name: ctx.first_name, business_type: ctx.business_type, pains: ctx.pains.join(', '), booked_status: ctx.booked ? 'booked' : 'not booked' };
}

// What /api/ask adds to a reply when the token checks out. No token and no secret ever goes back to the page.
function replyFields(ctx) {
  if (!ctx) return null;
  return { context_banner: banner(ctx), context: { first_name: ctx.first_name, business_type: ctx.business_type, pains: ctx.pains, booked: ctx.booked } };
}

// Fixed, made-up callers for the noindex preview pages (?demo_c=1 not booked, ?demo_c=2 booked). They match the
// recorded calls those previews already play. They go through clean() like any token and can never be changed
// from the page: the page only sends the number 1 or 2.
const DEMO = {
  ava: { first_name: 'Dan', business_type: 'plumbing', pains: ['after-hours calls', 'missed calls'] },
  aic: { first_name: 'Mark', business_type: 'black car', pains: ['after-hours calls', 'airport quotes'] },
  ai100x: { first_name: 'Dan', business_type: 'multi-location plumbing', pains: ['missed calls', 'slow callbacks'] }
};
function demoContext(brand, which) {
  if (!DEMO[brand]) return null;
  const n = Number(which); if (n !== 1 && n !== 2) return null;
  return clean(Object.assign({ brand, booked: n === 2 }, DEMO[brand]));
}

// The six follow-up chips of the after-call drawer (three per booked state), word for word as the page shows them.
const CHIPS = {
  open: ['How does $497/month + talk time work?', 'Can I keep my existing phone number?', 'What happens on the 20-minute Discovery Call?'],
  booked: ['What should I bring to my 20-minute Discovery Call?', 'How do you test on 90 days of call scenarios?', 'How does Live Transfer work?']
};
const chipsFor = ctx => (ctx && ctx.booked ? CHIPS.booked : CHIPS.open).slice();
// A chip whose wording the answer set does not carry yet is asked as the stored question whose card answers it.
// The words of the answer always come from the answer set itself: nothing is written here.
const SAME_AS = {
  aic: {
    'What happens on the 20-minute Discovery Call?': 'How fast can it start, and how do I book?',
    'What should I bring to my 20-minute Discovery Call?': 'How fast can it start, and how do I book?',
    'How do you test on 90 days of call scenarios?': 'How do I know it is ready before launch?'
  }
};
const chipQuestion = (q, brand) => (SAME_AS[brand] && SAME_AS[brand][String(q).trim()]) || q;

// One call for /api/ask: a verified token wins; else the fixed demo caller when asked for; else null.
function fromBody(body, brand, secret) {
  body = body && typeof body === 'object' ? body : {};
  const ctx = typeof body.c === 'string' && body.c ? verifyContinuityToken(body.c, brand, secret) : null;
  if (ctx) return ctx;
  return body.demo_c != null ? demoContext(brand, body.demo_c) : null;
}

module.exports = { mintContinuityToken, verifyContinuityToken, clean, banner, dynamicVariables, replyFields, demoContext, fromBody, chipsFor, chipQuestion, CHIPS, TTL_S, BRANDS };
