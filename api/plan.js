// /api/plan: "Save my game plan" on the AI100X preview (/ai100x/next/).
// Plain Node, no packages. PREVIEW mode (default): checks the form and stores NOTHING.
// LIVE mode only when the Vercel env var AI100X_PLAN_WEBHOOK is set (an n8n webhook that
// upserts the GHL contact). Setting it is Shane's call: it turns visitor details into real leads.
// Phone texts or calls only with the consent box ticked; the consent text is sent with the lead.
// Dec 25 2026: the same file also takes "Keep Your Phone Plan" from the three sites (kind: 'phone-plan', see below). Still 12 files.

const hits = new Map(); // soft rate limit: 5 saves per IP per 10 minutes

function allowed(ip) {
  const now = Date.now();
  const rec = hits.get(ip) || { n: 0, t: now };
  if (now - rec.t > 600000) { rec.n = 0; rec.t = now; }
  rec.n += 1;
  hits.set(ip, rec);
  return rec.n <= 5;
}
async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  let len = 0;
  for await (const c of req) { len += c.length; if (len > 20000) throw new Error('too big'); chunks.push(c); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}
function send(res, code, obj) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(obj));
}
const str = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

// ---- "Keep Your Phone Plan" (Dec 25 2026, v11.1): the dark consent and contact card on the three sites. ----
// Body: { kind: 'phone-plan', brand, first, email, phone, plan: [[label, value]], sms: {on, text, at}, email_ok: {on, text, at}, page }.
// Two SEPARATE yes boxes, both start empty. Each one is its own true/false and its own receipt (the exact words shown, and when).
// A text needs the SMS box AND a mobile number. An email needs the email box AND an email. One box never stands in for the other.
// PREVIEW mode (default): checks the form and stores NOTHING. LIVE only when PHONE_PLAN_WEBHOOK is set, which is Shane's call.
// The answer never says "sent" or "delivered": the page shows "request received" until a real receipt exists.
const SITES = ['https://aivoiceagency.ai', 'https://www.aivoiceagency.ai', 'https://aichauffeur.ai', 'https://www.aichauffeur.ai', 'https://ai100x.ai', 'https://www.ai100x.ai'];
const BRANDS = { ava: 'AI Voice Agency', aic: 'AI Chauffeur', ai100x: 'AI100X' };
function receipt(box, need) {
  const on = !!(box && box.on === true), text = str(box && box.text, 400);
  return { on, text: on ? text : '', shown_at: on ? str(box.at, 40) : '', server_at: on ? new Date().toISOString() : '', ok: !on || need.test(text) };
}
function phonePlan(b) {
  const brand = Object.prototype.hasOwnProperty.call(BRANDS, b.brand) ? b.brand : 'ava';
  const first = str(b.first, 40).replace(/[^A-Za-z\u00C0-\u024F' -]/g, ''), email = str(b.email, 120);
  let phone = str(b.phone, 30).replace(/\D/g, ''); if (phone.length === 11 && phone[0] === '1') phone = phone.slice(1);
  const sms = receipt(b.sms, /Reply STOP to opt out, HELP for help\./), mail = receipt(b.email_ok, /Unsubscribe anytime\./);
  const errors = {};
  if (!first) errors.first = 'Add your first name.';
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = 'Check the email.';
  if (phone && phone.length !== 10) errors.phone = 'Use a 10-digit US mobile number.';
  if (!sms.on && !mail.on) errors.consent = 'Check a box so we know how to reach you.';
  if (sms.on && phone.length !== 10) errors.phone = 'Add your mobile number for texts.';
  if (mail.on && !email) errors.email = 'Add your email.';
  if (!sms.ok || !mail.ok) errors.consent = 'Please reload the page and try again.';
  const plan = Array.isArray(b.plan) ? b.plan.filter((r) => Array.isArray(r)).slice(0, 6).map((r) => [str(r[0], 60), str(r[1], 160)]) : [];
  return { errors, lead: { source: 'living-widget', brand, seller: BRANDS[brand], first, email: mail.on ? email : '', phone: sms.on ? phone : '',
    consent_sms: sms.on, consent_email: mail.on, receipt_sms: sms.on ? sms : null, receipt_email: mail.on ? mail : null, plan, page: str(b.page, 120),
    /* the live browser talk this came from, when there is one: the automation keys its session note on it (consent_submitted) */
    call_id: /^[A-Za-z0-9_-]{8,80}$/.test(str(b.call_id, 80)) ? str(b.call_id, 80) : '', consent_submitted: true } };
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const origin = req.headers.origin;
  if (origin && SITES.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin); res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type'); res.setHeader('Access-Control-Max-Age', '600');
  }
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  /* "Start My Setup Now" (Dec 25 2026, v11.2). GET /api/plan?checkout=1 only says whether the button may show. No card data ever
     touches this file, the page, the chat or a call: the visitor pays on the payment company's own hosted page.
     OFF unless STRIPE_CHECKOUT_WEBHOOK is set (the signed Day-1 checkout automation). TEST MODE unless STRIPE_LIVE_CHECKOUT_ENABLED
     is exactly "true", which waits for Shane's typed GO LIVE BILLING. "Paid & Active" is shown nowhere by this code: only a verified,
     signed payment webhook may set that, inside the automation. */
  const PAY = /^https:\/\//.test(process.env.STRIPE_CHECKOUT_WEBHOOK || '') ? process.env.STRIPE_CHECKOUT_WEBHOOK : '';
  const PAY_MODE = process.env.STRIPE_LIVE_CHECKOUT_ENABLED === 'true' ? 'live' : 'test';
  if (req.method === 'GET') return send(res, 200, { ok: true, checkout: !!PAY, checkout_mode: PAY ? PAY_MODE : 'off' });
  if (req.method !== 'POST') return send(res, 405, { ok: false });
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (!allowed(ip)) return send(res, 429, { ok: false, error: 'Too many tries. Wait a few minutes.' });
  let b;
  try { b = await readJson(req); } catch (e) { return send(res, 400, { ok: false }); }
  if (str(b.website, 100)) return send(res, 200, { ok: true, mode: 'preview' }); // honeypot

  if (b.kind === 'checkout') {
    if (!PAY) return send(res, 503, { ok: false, error: 'off' });
    const brand = Object.prototype.hasOwnProperty.call(BRANDS, b.brand) ? b.brand : 'ava';
    try {
      const r = await fetch(PAY, { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ source: 'living-widget', brand, seller: BRANDS[brand], mode: PAY_MODE, plan: 'day1-setup-and-month-1', page: str(b.page, 120),
          call_id: /^[A-Za-z0-9_-]{8,80}$/.test(str(b.call_id, 80)) ? str(b.call_id, 80) : '' }) });
      const j = await r.json().catch(() => ({}));
      const url = String((j && j.url) || '');
      /* only the payment company's own hosted checkout page is ever handed to the browser */
      if (!r.ok || !/^https:\/\/checkout\.stripe\.com\/[A-Za-z0-9/_#?=&%.-]{8,600}$/.test(url)) return send(res, 502, { ok: false, error: 'Checkout is not open right now. Book your Discovery Call.' });
      return send(res, 200, { ok: true, url, checkout_mode: PAY_MODE });
    } catch (e) { return send(res, 502, { ok: false, error: 'Checkout is not open right now. Book your Discovery Call.' }); }
  }

  if (b.kind === 'phone-plan') {
    const { errors, lead } = phonePlan(b);
    if (Object.keys(errors).length) return send(res, 400, { ok: false, errors });
    const to = process.env.PHONE_PLAN_WEBHOOK;
    const echo = { consent_sms: lead.consent_sms, consent_email: lead.consent_email, consent_submitted: true };
    if (!to) return send(res, 200, { ok: true, mode: 'preview', ...echo });
    try {
      const r = await fetch(to, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(lead) });
      if (!r.ok) return send(res, 502, { ok: false, error: 'Could not save right now. Please call us.' });
      return send(res, 200, { ok: true, mode: 'received', queued: true, ...echo });
    } catch (e) { return send(res, 502, { ok: false, error: 'Could not save right now. Please call us.' }); }
  }

  const name = str(b.name, 60);
  const email = str(b.email, 120);
  const phone = str(b.phone, 30).replace(/[^\d+]/g, '');
  const consent = b.consent === true;
  const errors = {};
  if (!email && !phone) errors.contact = 'Add an email or a mobile number.';
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = 'Check the email.';
  if (phone && !/^\+?1?\d{10}$/.test(phone)) errors.phone = 'Use a 10-digit US mobile number.';
  if (phone && !consent) errors.consent = 'Tick the box so we may text or call about your plan.';
  if (Object.keys(errors).length) return send(res, 400, { ok: false, errors });

  const pieces = Array.isArray(b.pieces) ? b.pieces.filter(p => typeof p === 'string').slice(0, 6) : [];
  const questions = Array.isArray(b.questions) ? b.questions.map(q => str(q, 300)).filter(Boolean).slice(0, 8) : [];

  const hook = process.env.AI100X_PLAN_WEBHOOK;
  if (!hook) return send(res, 200, { ok: true, mode: 'preview' });

  try {
    const r = await fetch(hook, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        source: 'ai100x-ask', name, email, phone,
        consent: phone ? { given: consent, text: str(b.consentText, 300), at: new Date().toISOString() } : null,
        pieces, questions
      })
    });
    if (!r.ok) return send(res, 502, { ok: false, error: 'Could not save right now. Call AVA at 414-240-8930.' });
    return send(res, 200, { ok: true, mode: 'live' });
  } catch (e) {
    return send(res, 502, { ok: false, error: 'Could not save right now. Call AVA at 414-240-8930.' });
  }
};
