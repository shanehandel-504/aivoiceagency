// /api/plan: "Save my game plan" on the AI100X preview (/ai100x/next/).
// Plain Node, no packages. PREVIEW mode (default): checks the form and stores NOTHING.
// LIVE mode only when the Vercel env var AI100X_PLAN_WEBHOOK is set (an n8n webhook that
// upserts the GHL contact). Setting it is Shane's call: it turns visitor details into real leads.
// Phone texts or calls only with the consent box ticked; the consent text is sent with the lead.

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

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (req.method !== 'POST') return send(res, 405, { ok: false });
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (!allowed(ip)) return send(res, 429, { ok: false, error: 'Too many tries. Wait a few minutes.' });
  let b;
  try { b = await readJson(req); } catch (e) { return send(res, 400, { ok: false }); }
  if (str(b.website, 100)) return send(res, 200, { ok: true, mode: 'preview' }); // honeypot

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
