// /api/ask · the one answer service behind every Ask Box on aivoiceagency.ai, ai100x.ai and aichauffeur.ai.
// Plain Node, no packages. It only answers questions: it never sends, calls, books or writes anything.
//
// How an answer is picked, cheapest first:
//   1. A question about how we build it, or one that names an internal tool, gets the fixed black-box card.
//   2. The compiled brain (assets/data/site-brain-2027.json, 200 pairs from live lines) answers when it has a
//      good match. This is $0 and covers the price, Live Transfer, Discovery Call hours, the 8 free tools,
//      and the trade and fleet questions.
//   3. Only when the brain has no good match AND GEMINI_API_KEY is set in the Vercel project, a live answer
//      grounded on Google Search runs, inside a hard 200-a-day cap (see _ask/grounded.js).
//   4. Otherwise the brain's closest answer, or a short pointer to the Discovery Call.
// Every non-card answer goes through blackbox_guard (_ask/blackbox.js) before it leaves.
//
// Request:  POST { q: "question", brand: "ava" | "ai100x" | "aic" }   (or the older { messages: [...] })
// Reply:    { ok, mode: "card" | "brain" | "grounded" | "fallback", reply, id?, src?, sources?, suggest? }
'use strict';
const BLACKBOX = require('./_ask/blackbox.js');
const BRAIN = require('./_ask/brain.js');
const GROUNDED = require('./_ask/grounded.js');

const MAX_CHARS = 280;
const GOOD = 3.2;            // brain score that counts as a sure answer
const NEAR = 1.6;            // below this the brain's best guess is not shown
const hits = new Map();      // per-instance soft limit: 30 questions per IP per 10 minutes

const ORIGINS = ['https://aivoiceagency.ai', 'https://www.aivoiceagency.ai', 'https://ai100x.ai', 'https://www.ai100x.ai',
  'https://aichauffeur.ai', 'https://www.aichauffeur.ai'];
const NAMES = { ava: 'AI Voice Agency', ai100x: 'AI100X', aic: 'AI Chauffeur' };
const LINES = { ava: '414-240-8930', ai100x: '414-240-8930', aic: '(414) 775-0019' };
const BOOK = { ava: 'https://aivoiceagency.ai/book', ai100x: 'https://aivoiceagency.ai/book', aic: 'https://aichauffeur.ai/book/' };

function allowed(ip) {
  const now = Date.now();
  const rec = hits.get(ip) || { n: 0, t: now };
  if (now - rec.t > 600000) { rec.n = 0; rec.t = now; }
  rec.n += 1; hits.set(ip, rec);
  if (hits.size > 5000) hits.clear();
  return rec.n <= 30;
}

async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  const chunks = []; let len = 0;
  for await (const c of req) { len += c.length; if (len > 20000) throw new Error('too big'); chunks.push(c); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

function question(body) {
  if (typeof body.q === 'string') return body.q;
  if (Array.isArray(body.messages)) {
    const last = body.messages.filter(m => m && m.role === 'user' && typeof m.content === 'string').pop();
    return last ? last.content : '';
  }
  return '';
}

function brandOf(body, req) {
  if (['ava', 'ai100x', 'aic'].includes(body.brand)) return body.brand;
  const h = String(req.headers.origin || req.headers.host || '');
  return /aichauffeur/.test(h) ? 'aic' : /ai100x/.test(h) ? 'ai100x' : 'ava';
}

function send(res, code, obj) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(obj));
}

module.exports = async function handler(req, res) {
  const origin = req.headers.origin;
  if (origin && ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  if (req.method === 'GET') return send(res, 200, { ok: true, brain: BRAIN.size, v: BRAIN.version, live: GROUNDED.available() });
  if (req.method !== 'POST') return send(res, 405, { ok: false });

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  let body;
  try { body = await readJson(req); } catch (e) { return send(res, 400, { ok: false }); }
  const brand = brandOf(body || {}, req);
  if (!allowed(ip)) return send(res, 429, { ok: false, reply: 'That is a lot of questions in a short time. Call ' + LINES[brand] + ', or try again in a few minutes.' });

  const q = String(question(body || {})).replace(/\s+/g, ' ').trim().slice(0, MAX_CHARS);
  if (!q) return send(res, 400, { ok: false });

  // 1. black-box law, before anything else runs
  if (BLACKBOX.asksHow(q)) return send(res, 200, { ok: true, mode: 'card', reply: BLACKBOX.REFUSAL });

  // 2. the compiled brain
  const m = BRAIN.match(q, brand);
  const brainReply = p => ({ ok: true, mode: 'brain', reply: BLACKBOX.guard(p.a), q: p.q, id: p.id, src: p.src, score: Math.round(m.score * 10) / 10 });
  if (m.pair && m.score >= GOOD) return send(res, 200, brainReply(m.pair));

  // 3. live answer grounded on Google Search, only with a key and under the cap
  const g = await GROUNDED.ask(q, NAMES[brand], BRAIN.facts(brand), ip);
  if (g) return send(res, 200, { ok: true, mode: 'grounded', reply: g.reply, sources: g.sources, suggest: g.suggest });

  // 4. the brain's closest answer, or the Discovery Call
  if (m.pair && m.score >= NEAR) return send(res, 200, brainReply(m.pair));
  return send(res, 200, { ok: true, mode: 'fallback', reply: 'Good question for the team. Call ' + LINES[brand] + ' to hear it live, or pick a time for a 20-minute Discovery Call: ' + BOOK[brand] });
};
