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
// Dec 22 2026, the white Ask band (requests that send src: "band"). Every switch below is OFF until Shane's word:
//   Brain 1  CHAT_AGENT_LIVE=true + the brand's chat agent id, pinned version and dedicated key: turns go server to server to the shared-brain chat
//            agent (_ask/chat.js). Off, slow or failing: the repaired compiled set answers in a few milliseconds.
//   Brain 2  GEMINI_API_KEY + ASK_SEARCH_LIVE=true: outside questions get a live answer grounded on Google Search,
//            inside ASK_DAILY_SEARCH_CAP (200 a day at most), then the offer filter and blackbox_guard.
//   Log      ASK_LOG_LIVE=true: the scrubbed question is added to the private store (_ask/log.js). No automation runs.
//   Band requests: 1,200 characters, 12 questions per IP per hour. Other Ask boxes keep 280 and 30 per 10 minutes.
//   REPAIRS_LIVE (below) moves every Ask box to the repaired set. It flips on Shane's typed GO, not before.
//   Call continuity: a request may carry c (the signed 14-day token from an after-call text link). When it verifies for
//            this brand the reply also carries context_banner and context. Needs CONTINUITY_SECRET; without it, ignored.
//
// Request:  POST { q: "question", brand: "ava" | "ai100x" | "aic", c?: "v1.x.y" }   (or the older { messages: [...] })
// Reply:    { ok, mode: "card" | "brain" | "grounded" | "fallback" | "hello", reply, id?, src?, sources?, suggest?, context_banner?, context? }
'use strict';
const BLACKBOX = require('./_ask/blackbox.js');
const BRAIN = require('./_ask/brain.js');
const GROUNDED = require('./_ask/grounded.js');
const CHAT = require('./_ask/chat.js');
const PROVIDER = require('./_ask/provider.js');   // a second engine behind ASK_PROVIDER. OFF unless its switch, model and key are all set.
const BUDDY = require('./_ask/claude.js');   // the live brainstorm buddy. OFF unless ASK_PROVIDER=claude and its key are set; quiet when the engine above is fully set up.
const LOG = require('./_ask/log.js');
const CONT = require('./_ask/continuity.js');
const MATCH = require('../assets/ask-band/future-match.js');   // the price rule lives there once, for the page and for this service
const callsPlain = require('./_ask/calls-plain.js');   // "no limit on how many calls" is said our way, before any filter can drop the sentence

const REPAIRS_LIVE = true;  // false: only the white Ask band reads the repaired set. true: every Ask box does.

const MAX_CHARS = 280;
const BAND_CHARS = 1200;
const GOOD = 3.2;            // brain score that counts as a sure answer
const NEAR = 1.6;            // below this the brain's best guess is not shown (older Ask boxes only)
const COVER = 0.5;           // band: at least half of the question's words must sit in the matched question
const hits = new Map();      // per-instance soft limit: 30 questions per IP per 10 minutes
const bandHits = new Map();  // the white Ask band: 12 questions per IP per hour

const ORIGINS = ['https://aivoiceagency.ai', 'https://www.aivoiceagency.ai', 'https://ai100x.ai', 'https://www.ai100x.ai',
  'https://aichauffeur.ai', 'https://www.aichauffeur.ai'];
// The answer never waits on the private log. A slow store gets LOG_WAIT_MS at most, then the reply goes out.
const LOG_WAIT_MS = 1200;
function logged(q, brand, how, id) {
  let t; const stop = new Promise(r => { t = setTimeout(() => r(false), LOG_WAIT_MS); });
  return Promise.race([Promise.resolve().then(() => LOG.add(q, brand, how, id)).catch(() => false), stop]).then(v => { clearTimeout(t); return v; });
}
const NAMES = { ava: 'AI Voice Agency', ai100x: 'AI100X', aic: 'AI Chauffeur' };
const LINES = { ava: '414-240-8930', ai100x: '414-240-8930', aic: '(414) 775-0019' };
const BOOK = { ava: 'https://aivoiceagency.ai/book', ai100x: 'https://ai100x.ai/book/', aic: 'https://aichauffeur.ai/book/' };
// A visitor books on the site they are on (Override 5). A live answer that names a sister site's booking page gets this site's own page.
const ownBook = (text, brand) => String(text || '').replace(/(https?:\/\/)?(www\.)?(aivoiceagency\.ai|ai100x\.ai|aichauffeur\.ai)\/book(?![\w-])\/?(\?[\w=&%-]*)?/gi, (all, proto) => proto ? BOOK[brand] : BOOK[brand].slice(8));

function allowed(ip, band) {
  const map = band ? bandHits : hits, win = band ? 3600000 : 600000, max = band ? 12 : 30;
  const now = Date.now();
  const rec = map.get(ip) || { n: 0, t: now };
  if (now - rec.t > win) { rec.n = 0; rec.t = now; }
  rec.n += 1; map.set(ip, rec);
  if (map.size > 5000) map.clear();
  return rec.n <= max;
}

// Offer filter for answers a model wrote (chat agent or search). A sentence leaves whole if it prints a per-minute
// price, a dollar figure other than $497 or $250, a free trial, free minutes, a wallet or a deposit.
// Dec 23 2026: a sentence also leaves if it says a website box or chat comes free or included. That box is its own build.
const BOX = /\b(chat ?box|ask ?box|ai box|website box|(this|the|your|a) box|website chat|web ?chat|chat widget)\b/i, FREEBIE = /\b((?<!feel )free|included|comes? with (the|your|it|every|\$)|no (extra|added|additional) (cost|charge|fee)|part of (the|your) (plan|\$?497))\b/i;
function offerGuard(text) {
  // split only where a sentence really ends (end mark, then a space): "$0.15" and "$497.50" stay in one piece
  const parts = String(text || '').split(/(?<=[.!?]["')\]]*)\s+/).filter(Boolean);
  const bad = p => /\d\s*(¢|cents?\b)|(\$\s?\d[\d,.]*|\d+\s*cents?)\s*(\/|per|a|each)\s*min|per[- ]minute (rate|price|cost|fee)|free (trial|minutes?)|prepaid|wallet|deposit|money[- ]back|guarantee|unlimited/i.test(p) ||
    (BOX.test(p) && FREEBIE.test(p) && !/\b(not|n[o\u2019']t|isn.t|does ?n.t|never)\b/i.test(p)) ||
    (p.match(/\$\s?\d[\d,]*(\.\d+)?/g) || []).some(m => !/^\$\s?(497|250)$/.test(m.replace(/\.00$/, '')));
  return parts.filter(p => !bad(p)).join(' ').replace(/\s{2,}/g, ' ').trim();
}
// Looks like a question about the outside world, not about us.
const OUTSIDE = /\b(law|legal|rule|regulation|tcpa|fcc|ftc|hipaa|license|permit|statistic|stats?|average|industry|market|trend|study|survey|report|news|weather|near me|in my (city|state|area)|how many (calls|customers|businesses)|missed calls? (cost|rate)|google (ads|maps|business|reviews?))\b/i;

// What was said before, in our own words only. The visitor's question comes as typed. An answer counts when it is one of our stored cards
// (read back here by its id, for this brand) or a live reply that still carries this server's proof. Anything else the page sends as an
// earlier answer is dropped, so nobody can put words in our mouth and no brand reads another's history.
function earlier(thread, brand, brain) {
  return (Array.isArray(thread) ? thread : []).slice(-2).filter(t => t && typeof t.q === 'string' && t.q.trim()).map(t => {
    const q = t.q.replace(/\s+/g, ' ').trim().slice(0, 300), card = typeof t.id === 'string' && t.id ? brain.byId(t.id, brand) : null;
    return card ? { q, a: card.a.slice(0, 600), card: true } : { q, a: CHAT.proven(t, brand) ? t.a.replace(/\s+/g, ' ').trim().slice(0, 600) : '' };
  });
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
  if (res._cont && obj && obj.ok) obj = Object.assign({}, obj, res._cont);   // a verified ?c= link: the greeting rides with every answer
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(obj));
}

async function handler(req, res) {
  const origin = req.headers.origin;
  // The live after-call pages (/your-call/, /trip/, /your-plan/) are served in a sandbox, so their browser sends the word "null"
  // as the origin. That caller gets the same public answers under the same per-visitor limits, with no cookies either way.
  if (origin && (origin === 'null' || ORIGINS.includes(origin))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  if (req.method === 'GET') return send(res, 200, { ok: true, brain: BRAIN.size, v: BRAIN.version, live: GROUNDED.available(), band: BRAIN.band.size, chat: CHAT.available('ava'), provider: PROVIDER.available(), log: LOG.live(), logMode: LOG.mode(), repairs: REPAIRS_LIVE });
  if (req.method !== 'POST') return send(res, 405, { ok: false });

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  let body;
  try { body = await readJson(req); } catch (e) { return send(res, 400, { ok: false }); }
  const brand = brandOf(body || {}, req);
  const band = !!(body && body.src === 'band');
  // Call continuity (_ask/continuity.js): a signed 14-day ?c= link from an after-call text. A bad, expired or other-brand
  // token is simply ignored and the box answers as it does for any visitor. "hello" asks only for the greeting.
  const ctx = CONT.fromBody(body, brand);
  if (ctx) res._cont = CONT.replyFields(ctx);
  if (body && body.hello === true) return allowed(ip, false) ? send(res, 200, { ok: true, mode: 'hello' }) : send(res, 429, { ok: false });
  if (!allowed(ip, band)) return send(res, 429, { ok: false, reply: 'That is a lot of questions in a short time. Call ' + LINES[brand] + ', or try again in a few minutes.' });

  const q = String(question(body || {})).replace(/\s+/g, ' ').trim().slice(0, band ? BAND_CHARS : MAX_CHARS);
  if (!q) return send(res, 400, { ok: false });

  // 1. black-box law, before anything else runs
  if (BLACKBOX.asksHow(q)) { await logged(q, brand, 'card', 'black-box'); return send(res, 200, { ok: true, mode: 'card', reply: BLACKBOX.REFUSAL }); }
  const turnNo = Number.isInteger(body.n) && body.n > 0 && body.n < 1e6 ? { n: body.n } : {};   // the page's own turn number, handed back so a late answer is easy to spot
  const done = async (obj) => {
    if (band) await logged(q, brand, obj.mode, obj.id || obj.intent || '');
    const p = band && (obj.mode === 'chat' || obj.mode === 'grounded') ? CHAT.proofOf(q, obj.reply, brand) : '';
    return send(res, 200, Object.assign({}, obj, turnNo, p ? { p } : {}));
  };

  // 2. the compiled brain (the repaired set for the band, the live set for every other box until REPAIRS_LIVE)
  const brain = band || REPAIRS_LIVE ? BRAIN.band : BRAIN.live;
  const m = brain.match(band ? CONT.chipQuestion(q, brand) : q, brand);   // an after-call chip reads the stored card that answers it
  const brainReply = p => ({ ok: true, mode: 'brain', reply: MATCH.priceGuard(BLACKBOX.guard(p.a), !!p.price) || brain.fallback(brand), q: p.q, id: p.id, src: p.src, score: Math.round(m.score * 10) / 10 });
  // The band never shows a loose guess: a clear intent, or a strong match that covers the question, or the no-match line.
  const sure = !!m.pair && (!!m.intent || (m.score >= GOOD && (m.cover || 0) >= COVER && ((m.hits || 0) >= 2 || m.cover === 1)));
  const outside = band ? !sure : (m.score < NEAR || (m.score < GOOD && OUTSIDE.test(q)));

  // The price: asked, it is one stored card, every time, before any model is reached. Not asked, no reply below may bring it up.
  // A money question the cards did not catch, answered with our price by a model, is swapped for the stored card too.
  const said = text => {
    const clean = offerGuard(callsPlain(BLACKBOX.guard(ownBook(text, brand))));
    if (!MATCH.hasPrice(clean)) return clean;
    if (MATCH.moneyQ(q)) { const box = /\b(box|chat|widget|website)\b/i.test(q) && brain.byId('box-price-' + brand, brand), offer = brain.match('What does it cost?', brand).pair; return (box || offer || {}).a || ''; }
    return MATCH.priceGuard(clean, false);
  };
  if (band && sure && (m.pair.price || m.pair.keep)) return done(brainReply(m.pair));   // keep: who the founder is and which fleets we answer for, always in our own words

  // 3. The shared-brain chat agent (ONE door, ONE switch: CHAT_AGENT_LIVE, default OFF; see _ask/chat.js).
  //    A follow-up like "yes" or "tell me more" has no match of its own, so a turn that carries a session token THIS
  //    server signed for THIS brand goes straight to the chat. Anything unsigned is treated as a first question.
  //    First, only when ASK_PROVIDER is on: the second engine. A tapped question or a proven card still answers from the set at $0.
  const began = Date.now(), before = earlier(body.thread, brand, brain);
  if (band && PROVIDER.available() && (!sure || (body.cid && before.length))) {
    const c = await PROVIDER.ask(q, brand, before, req);
    const reply = c && said(c.reply);
    if (reply) return done({ ok: true, mode: 'chat', reply, cid: c.cid });
  }
  if (band && CHAT.available(brand) && Date.now() - began < 2500) {   // the page waits 12 seconds in all
    const followUp = !!CHAT.verify(body.cid, brand);
    if (followUp || !sure) {                 // a proven card always wins a first question; the chat takes the rest
      const c = await CHAT.ask(q, brand, body.cid, req, CONT.dynamicVariables(ctx), before);   // fifth value: the safe after-call fields the chat agent is told when the chat opens. Sixth: a stored answer just read on the page
      const reply = c && said(c.reply);
      if (reply) return done({ ok: true, mode: 'chat', reply, cid: c.cid });
    }
  }
  if (band ? sure : (m.pair && m.score >= GOOD)) return done(brainReply(m.pair));

  // 3b. The live brainstorm buddy (_ask/claude.js; OFF unless ASK_PROVIDER=claude and its key are set). Only a typed question with
  //     no stored answer gets here. Over its day cap, slow, failing or filtered, it returns nothing and the steps below answer as before.
  if (BUDDY.available() && !PROVIDER.available()) {
    const c = await BUDDY.ask(q, brand, before, req, { ms: 11000 - (Date.now() - began) });   // the page waits 12 seconds in all
    const reply = c && said(c.reply);
    if (reply) return done({ ok: true, mode: 'chat', reply, cid: c.cid });
  }

  // 4. Brain 2: a live answer grounded on Google Search, only with both switches on and under the cap
  const g = await GROUNDED.ask(q, NAMES[brand], brain.facts(brand), ip);
  const gReply = g && said(g.reply);
  if (gReply) return done({ ok: true, mode: 'grounded', reply: gReply, sources: g.sources, suggest: g.suggest });

  // 5. the brain's closest answer, or the Discovery Call
  if (!band && m.pair && m.score >= NEAR) return done(brainReply(m.pair));
  if (band) return done({ ok: true, mode: 'fallback', reply: brain.fallback(brand) || 'Our team can map that with you. Book your Discovery Call and we will walk through it.' });
  return send(res, 200, { ok: true, mode: 'fallback', reply: 'Good question for the team. Call ' + LINES[brand] + ' to hear it live, or pick a time for a 20-minute Discovery Call: ' + BOOK[brand] });
};
module.exports = handler;
module.exports._offerGuard = offerGuard; // tests only
module.exports._earlier = earlier; // tests only
