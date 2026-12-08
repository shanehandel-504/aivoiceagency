// /api/ask: the relay behind the AI100X ask box (preview at /ai100x/next/).
// Plain Node, no packages, same pattern as api/portal.js. The Anthropic key lives only in the
// Vercel env var ANTHROPIC_API_KEY (sourced from Doppler), never in the page or the repo.
// With no key set, it answers in STUB mode so the page can be built and reviewed for free.
// It never sends, calls or writes anything: it only answers questions.

const KNOWLEDGE = require('./_ask/knowledge.js');

const MODEL = 'claude-opus-5-5';
const MAX_TURNS = 12;          // messages kept from the conversation
const MAX_CHARS = 1200;        // longest visitor message accepted
const hits = new Map();        // per-instance soft rate limit: 30 questions per IP per 10 minutes

const SYSTEM = [
  'You are the ask box on the AI100X website (preview). You answer business owners who want to know what AI phone agents and the AI100X modules could do for their business.',
  'Rules you never break:',
  '- Answer ONLY from the FACTS below. If the answer is not there, say you are not sure and offer the AVA Discovery Call or a call to 414-240-8930. Never guess.',
  '- Never promise results: no booked-appointment counts, sales, savings, revenue, speed or percentages. Describe what the system does, not what it will earn.',
  '- Never name clients or invent examples presented as real. The sample calls are scripted samples with recorded voices.',
  '- The only prices you may state: AVA $497 a month (includes putting every job in their CRM, no setup fee) and AI Chauffeur from $997 a month. Everything else is priced on the AVA Discovery Call.',
  '- Outbound calling (dialer campaigns, speed to lead) happens only with written consent. Dialer calls never take card payments.',
  '- Call the agent "AVA". Never call AVA "she" or "her".',
  '- You are an AI. Say so if asked. Stay on this business: politely decline homework, coding, or unrelated topics.',
  '- Write for a busy owner reading on a phone: short paragraphs, plain words, no jargon, no markdown headings. Under 140 words unless they ask for detail.',
  '- Tailor the answer to their trade and situation. Ask one short question back when it helps you tailor the plan.',
  '- End with ONE next step that fits: hear a sample call on this page, call AVA at 414-240-8930, or book the AVA Discovery Call at https://aivoiceagency.ai/book.',
  '',
  'FACTS:',
  KNOWLEDGE
].join('\n');

const STUB = [
  { k: /limo|chauffeur|black car|livery|transport|dispatch/i, a: 'For a limo company, AVA answers the dispatch line day and night, takes the whole trip (pickup, drop-off, flight, passengers, bags), quotes your set rate, and sends the trip sheet to dispatch. The caller gets a text and an email. Limo and black car runs on AI Chauffeur, from $997 a month. Want to hear a limo call? Play the sample on this page.' },
  { k: /plumb|hvac|heat|cool|ac\b|electric|roof|contractor/i, a: 'For a service shop, AVA answers every call in your company name, gets the problem, name, address and number, and puts the visit on your calendar. The customer gets a text with the time, and you get a text and an email with the job. AVA is $497 a month. Want to hear a plumbing call first?' },
  { k: /dent|clinic|medical|patient/i, a: 'For a dental office, AVA answers when the front desk is busy or closed, takes new patient details, and puts the visit on the schedule. The patient gets a text and the new patient form by email. Want to hear the dental sample call?' },
  { k: /dial|campaign|outbound|speed|lead|follow/i, a: 'Speed to lead calls back the people who fill out your website form and ask for a call. Dialer campaigns call only people who gave written consent, with do-not-call lists checked first. Both are priced on the AVA Discovery Call. What does your lead flow look like today?' },
  { k: /price|cost|how much/i, a: 'AVA is $497 a month and includes putting every job in your CRM. No setup fee. Limo and black car companies run on AI Chauffeur, from $997 a month. Everything else is priced on the AVA Discovery Call.' }
];
const STUB_DEFAULT = 'AVA answers every call in your business name, day or night, books the job, and texts you the details. Tell me your trade and how calls come in today, and I can sketch how it would work for you.';

function allowed(ip) {
  const now = Date.now();
  const rec = hits.get(ip) || { n: 0, t: now };
  if (now - rec.t > 600000) { rec.n = 0; rec.t = now; }
  rec.n += 1;
  hits.set(ip, rec);
  return rec.n <= 30;
}

async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  let len = 0;
  for await (const c of req) { len += c.length; if (len > 40000) throw new Error('too big'); chunks.push(c); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

function clean(messages) {
  if (!Array.isArray(messages)) return null;
  const out = [];
  for (const m of messages.slice(-MAX_TURNS)) {
    if (!m || (m.role !== 'user' && m.role !== 'assistant') || typeof m.content !== 'string') return null;
    const text = m.content.trim().slice(0, MAX_CHARS);
    if (text) out.push({ role: m.role, content: text });
  }
  while (out.length && out[0].role !== 'user') out.shift();
  if (!out.length || out[out.length - 1].role !== 'user') return null;
  return out;
}

function send(res, code, obj) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(obj));
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (req.method !== 'POST') return send(res, 405, { ok: false });

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (!allowed(ip)) return send(res, 429, { ok: false, reply: 'That is a lot of questions in a short time. Call AVA at 414-240-8930, or try again in a few minutes.' });

  let body;
  try { body = await readJson(req); } catch (e) { return send(res, 400, { ok: false }); }
  const messages = clean(body.messages);
  if (!messages) return send(res, 400, { ok: false });

  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) {
    const q = messages[messages.length - 1].content;
    const hit = STUB.find(s => s.k.test(q));
    return send(res, 200, { ok: true, mode: 'stub', reply: hit ? hit.a : STUB_DEFAULT });
  }

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'anthropic-beta': 'server-side-fallback-2026-07-01'
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 2000,
        output_config: { effort: 'low' },
        fallbacks: 'default',
        system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
        messages
      })
    });
    if (!r.ok) return send(res, 502, { ok: false, reply: 'The ask box is resting. Call AVA at 414-240-8930 to hear it live.' });
    const j = await r.json();
    if (j.stop_reason === 'refusal') return send(res, 200, { ok: true, mode: 'live', reply: 'I can only help with questions about AI phone agents for your business. Call AVA at 414-240-8930 to hear it live.' });
    const reply = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
    return send(res, 200, { ok: true, mode: 'live', reply: reply || STUB_DEFAULT });
  } catch (e) {
    return send(res, 502, { ok: false, reply: 'The ask box is resting. Call AVA at 414-240-8930 to hear it live.' });
  }
};
