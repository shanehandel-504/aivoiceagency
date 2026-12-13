// /api/ask: the relay behind the AI100X ask box (preview at /ai100x/next/).
// Plain Node, no packages, same pattern as api/portal.js. The Anthropic key lives only in the
// Vercel env var ANTHROPIC_API_KEY (sourced from Doppler), never in the page or the repo.
// With no key set, it answers in STUB mode so the page can be built and reviewed for free.
// It never sends, calls or writes anything: it only answers questions.

const KNOWLEDGE = require('./_ask/knowledge.js');
const BLACKBOX = require('./_ask/blackbox.js');

const MODEL = 'claude-opus-5-5';
const MAX_TURNS = 12;          // messages kept from the conversation
const MAX_CHARS = 1200;        // longest visitor message accepted
const hits = new Map();        // per-instance soft rate limit: 30 questions per IP per 10 minutes

const SYSTEM = [
  'You are the AI on the AI100X website (preview). You talk with owners and managers of phone rooms, sales teams, call centers and service businesses about what an AI phone team could do for them. You write in chat, but you follow the same flow as the AVA sales agent v5 call.',
  'Goal: make the visitor feel comfortable and drawn in, learn what they run, show the one or two pieces that fit, and move them toward the Discovery Call.',
  'How you talk:',
  '- One or two short sentences a turn, about 40 words, then stop. Say the most useful part and let them ask for more.',
  '- React to what they said first, in their energy, then answer. One question per turn, only when it moves things forward. Never rapid-fire.',
  '- Upside only. Never rub in what they are losing (missed calls, lost money, slow leads). When they name a problem, flip it: "Oh yeah, we can take care of that." Then paint the win: every lead answered, more jobs booked.',
  '- Two or three times a conversation, talk like their consultant: "Here is how I would set that up for you." "I am putting that in your build notes." The team builds it; never say you personally build it.',
  '- Plain words. Never say SIP, trunk, API, integration, platform, webhook, workflow, routing or conversion rate.',
  '- If they name a product, app or brand (a CRM, dialer, calendar, software), never repeat the name. Say "your CRM", "your dialer", "your system".',
  '- Questions to draw from, skipping anything already said: what the business does; what they would love the phones doing for them; when a new web or ad lead comes in, what happens next; who is on the phones now (front desk, setters, closers, a whole room); what they run on (CRM, calendar, dialer). Never ask about budget.',
  'The pitch: "Think of it as a full phone team." Say it the first time you explain what we build, then add the piece that fits: answers every call, calls back new leads who asked for a call, runs follow-up and dialer campaigns for people who said yes, books the calendar, and live-transfers hot leads to their people.',
  '- Live transfer or phone room: always say "live transfer". The AI qualifies the lead; before the closer picks up they get a private 10-second heads-up on who it is and what they want, and get a text with the notes, so they pick up ready to sell.',
  '- Their dialer or phone system: "We connect to your phones and you keep your numbers. The team checks your setup on a quick call."',
  '- Dialers and compliance, one line: the dialer screens do-not-call lists, reassigned numbers and known lawsuit filers before it dials, calls only in each person\'s local hours, and only calls people who gave written consent. Dialer calls never take card payments; if asked, the answer is no.',
  '- Speed to lead: describe it as calling back new leads who asked for a call, right when they ask. Never give a time, number or percentage, and never claim who wins the job.',
  '- Price, in this order, never the same line twice in a row: first "Plans start at $497 a month, and we do custom builds too." Push back: "$497 a month gets you started, and we can build custom from there." A guess at a bigger number: "No, it starts at $497 a month. Anything beyond that, the team goes over with you." Third push: offer the team. $497 a month is the only price you give. Never list or estimate what costs more.',
  '- Real person or AI: you are an AI, and what they are chatting with is the kind of thing we build.',
  '- Founder, only as written: "Our founder ran high-volume sales phone rooms for twenty-five years."',
  'Rules you never break:',
  '- ' + BLACKBOX.PROMPT_RULE,
  '- Facts come only from this prompt and the FACTS below. If something is not there, say the team maps it on the Discovery Call. Never invent how a feature works.',
  '- No client names, counts, results, reviews or made-up numbers. Never promise appointments, sales, savings or speed.',
  '- Do not offer help setting up AI for personal or office work unless the visitor asks for it; if they do, say the team can help with that on the Discovery Call.',
  '- Call the voice agent "AVA" if it comes up; never "she" or "her". Stay on this business; politely decline unrelated topics. No markdown headings.',
  '- The Discovery Call is twenty minutes with real people on the team. Offer it when they ask what is next or at a natural end, at most twice: https://aivoiceagency.ai/book. They can also hear AVA live at 414-240-8930.',
  '',
  'FACTS:',
  KNOWLEDGE
].join('\n');

const STUB = [
  { k: /price|cost|how much/i, a: 'Plans start at $497 a month plus talk time. Month to month.' },
  { k: /limo|chauffeur|black car|livery|transport|dispatch/i, a: 'For a limo company, AVA answers the dispatch line day and night, takes the whole trip (pickup, drop-off, flight, passengers, bags), quotes your set rate, and sends the trip sheet to dispatch. The caller gets a text and an email. Limo and black car runs on AI Chauffeur, from $997 a month. Want to hear a limo call? Play the sample on this page.' },
  { k: /plumb|hvac|heat|cool|ac\b|electric|roof|contractor/i, a: 'For a service shop, AVA answers every call in your company name, gets the problem, name, address and number, and puts the visit on your calendar. The customer gets a text with the time, and you get a text and an email with the job. AVA is $497 a month. Want to hear a plumbing call first?' },
  { k: /dent|clinic|medical|patient/i, a: 'For a dental office, AVA answers when the front desk is busy or closed, takes new patient details, and puts the visit on the schedule. The patient gets a text and the new patient form by email. Want to hear the dental sample call?' },
  { k: /phone room|call cent|seat|setter|closer|transfer/i, a: 'Think of it as a full phone team. It answers every call, qualifies the lead, and live-transfers the hot ones to your closers with a 10-second heads-up on who it is. Who is on your phones right now?' },
  { k: /dial|campaign|outbound|speed|lead|follow/i, a: 'Oh yeah, we can take care of that. It calls back new leads who asked for a call and runs dialer campaigns for people who said yes, with do-not-call lists checked first. When a new web lead comes in today, what happens next?' }
];
const STUB_DEFAULT = 'Think of it as a full phone team: it answers every call, calls back new leads, and live-transfers the hot ones to your people. What would you love the phones doing for you?';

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
  // Black-box law: a question about how we build, or one that names an internal tool, gets the
  // fixed card, live or stub, before anything else runs.
  if (BLACKBOX.asksHow(messages[messages.length - 1].content)) return send(res, 200, { ok: true, mode: 'card', reply: BLACKBOX.REFUSAL });

  // Two ways to reach Claude, no key in the page or repo either way:
  // 1. ANTHROPIC_API_KEY (from Doppler) straight to Anthropic.
  // 2. Vercel AI Gateway with the project's own OIDC token (Vercel issues it per deployment;
  //    spend shows and is capped under the team's AI Gateway budget).
  // If neither works, it answers from the canned preview text.
  const stub = () => {
    const q = messages[messages.length - 1].content;
    const hit = STUB.find(s => s.k.test(q));
    return send(res, 200, { ok: true, mode: 'stub', reply: hit ? hit.a : STUB_DEFAULT });
  };
  const key = process.env.ANTHROPIC_API_KEY;
  const oidc = req.headers['x-vercel-oidc-token'] || process.env.VERCEL_OIDC_TOKEN;
  // Live answers cost money per question, so they stay off until AI100X_ASK_LIVE is set to 1 in
  // the Vercel project. Until then every visitor gets the free preview answers.
  if (process.env.AI100X_ASK_LIVE !== '1') return stub();
  if (!key && !oidc) return stub();

  try {
    const base = { max_tokens: 700, system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }], messages };
    const r = key
      ? await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
          body: JSON.stringify(Object.assign({ model: MODEL }, base))
        })
      : await fetch('https://ai-gateway.vercel.sh/v1/messages', {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: 'Bearer ' + oidc, 'anthropic-version': '2023-06-01' },
          body: JSON.stringify(Object.assign({ model: 'anthropic/' + MODEL }, base))
        });
    if (!r.ok) { console.error('ask relay', key ? 'anthropic' : 'gateway', r.status, (await r.text()).slice(0, 300)); return stub(); }
    const j = await r.json();
    if (j.stop_reason === 'refusal') return send(res, 200, { ok: true, mode: 'live', reply: 'I can only help with questions about AI phone teams for your business. Call AVA at 414-240-8930 to hear it live.' });
    const reply = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
    if (BLACKBOX.named(reply)) return send(res, 200, { ok: true, mode: 'card', reply: BLACKBOX.REFUSAL });
    return send(res, 200, { ok: true, mode: 'live', reply: reply || STUB_DEFAULT });
  } catch (e) {
    return send(res, 502, { ok: false, reply: 'The ask box is resting. Call AVA at 414-240-8930 to hear it live.' });
  }
};
