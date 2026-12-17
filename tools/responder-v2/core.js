// WF-AVA-LIVE-LLM-RESPONDER-v2.1-STAGE-A · core logic (v2 Dec 14 2026, v2.1 Dec 17 2026). Plain JS, no packages.
// v2.1 (Dec 17 compliance): no visible calendar-hours text, founder last name blocked, price lock also blocks wallet /
// deposit / free-minute words and per-minute cents, Stage-A note tag "[STAGED AI REPLY]" + /hq/ feed payload, STAGE lock.
// The same text is pasted into the n8n Code node "Responder v2 core"; tools/test-llm-responder-v2.mjs runs it offline.
// Pipeline: 6 channels -> one shape -> 3-second burst buffer -> pause / owner / our-number / STOP guards ->
// grounding (CRM history + ?call_id= transcript + the 210-pair site brain) -> Smart Shane Escalation or brain answer ->
// 0/0 Black-Box + $497 / $250 price lock on every outgoing word -> plan (STAGE_MODE true = nothing is sent).
'use strict';

const CHANNELS = ['SMS', 'WHATSAPP', 'IG_DM', 'FB_DM', 'GBP', 'FORM', 'EMAIL'];
const BURST_MS = 3000;
const PAUSE_MS = 24 * 3600 * 1000;
const FALLBACK = "Our systems run on proprietary enterprise voice infrastructure — tell me about your phone volume or locations and I'll map how it works for your team.";
const DENY = /\b(Gemini|Carbon|Neon|Claude|Opus|Fable|Duet|ChatGPT|Codex|Grok|Perplexity|Retell|Tell-1|Conductor|n8n|GoHighLevel|HighLevel|Doppler|Vercel|Higgsfield|HyperFrames|onetake|OpenMotion|Anthropic|OpenAI)\b|claude code|git worktree|system prompt|prompt engineering/i;
const ASK_BUILD = /(what|which) (ai|model|llm|platform|software|tech|stack|vendor)|how (is|are) (it|this|you|ava) built|what (runs|powers) (it|this|you|ava)|are you (chatgpt|gpt|an llm)|who (makes|built) (it|you|ava)/i;
const PRICE_LINE = '$497/month + talk time. Month to month. Keep your existing phone number. One-time setup scoped on your call.';
const CONSULT = '$250 Pro AI Setup Consultation';
// v2.1 · Stage-A hard lock: while true, finish() never marks a reply or an owner alert to send, whatever stageMode says.
const STAGE_LOCK = true;
const STAGE_TAG = '[STAGED AI REPLY]';
// v2.1 · calendar hours never show in a reply (the calendar itself keeps its open hours)
const HOURS = /\s*\(?\s*(?:between\s+|from\s+)?1(?::00)?\s*(?:p\.?m\.?)?\s*(?:–|—|-|to|and)\s*7(?::00)?\s*(?:p\.?m\.?)(?:\s*(?:CT|CST|CDT|central(?:\s+time)?))?\s*\)?/gi;
// v2.1 · founder last name, stored encoded so this file never spells it out
const LAST = (typeof Buffer !== 'undefined' ? Buffer.from('SGFuZGVs', 'base64').toString() : atob('SGFuZGVs'));
const LAST_RE = new RegExp('\\b' + LAST + '\\b', 'i');
// v2.1 · billing words that never leave (zero free minutes, zero prepaid wallet, post-paid talk time)
const WALLET = /\b(pre-?paid|wallet|deposit|top[- ]?up|free minutes?|minutes? (?:included|free)|included minutes?|minute bank|credit balance|starter credit)\b/i;
const CENTS = /\b\d+(?:\.\d+)?\s*(?:cents?|¢)|\$\s*0?\.\d+|\d[^.!?\n]{0,14}(?:\bper|\ba|\/)\s*min(?:ute)?\b/i;
const NUMW = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40,
  fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
// "four hundred ninety-seven dollars" -> "$497"; "thirty-nine cents" -> "39 cents"
function spelledToDigits(s) {
  const W = Object.keys(NUMW).join('|');
  const re = new RegExp('\\b((?:(?:' + W + '|hundred|thousand|and)[\\s-]+)*(?:' + W + '|hundred|thousand))\\s+(dollars?|bucks|cents?)\\b', 'gi');
  return String(s).replace(re, (m, words, unit) => {
    let total = 0, cur = 0;
    for (const w of words.toLowerCase().split(/[\s-]+/)) {
      if (w === 'and') continue;
      if (w === 'hundred') cur = (cur || 1) * 100; else if (w === 'thousand') { total += (cur || 1) * 1000; cur = 0; } else cur += NUMW[w] || 0;
    }
    const n = total + cur;
    return /cent/i.test(unit) ? n + ' cents' : '$' + n;
  });
}
function brandFallback(book) {
  return '$497/month + talk time. Month to month. Keep your existing phone number. One-time setup scoped on your call. Pick a time for your AVA Discovery Call:\n' + book;
}
const BANNED = [[/\bwhisper(ed|s)?\b/gi, '10-second heads-up'], [/\bwarm transfer\b/gi, 'Live Transfer'], [/\bAI receptionist\b/gi, 'AI phone agent'],
  [/\bsample call\b/gi, 'call'], [/\blocked in\b/gi, 'set'], [/\blocked\b/gi, 'set']];
const ESC = [
  { tag: 'shane-named', re: /talked to shane|spoke (to|with) shane|shane (said|told|promised)|(talk|speak) (to|with) (shane|the owner|a (real )?(person|human))/i },
  { tag: 'upset-or-legal', re: /refund|cancel|lawyer|attorney|chargeback|complain|angry|furious|scam|ripped off|sue\b|bbb/i },
  { tag: 'terms-or-discount', re: /discount|coupon|cheaper|price match|free (month|trial)|contract|terms|invoice|bill(ed|ing)/i },
  { tag: 'whale', re: /\b([5-9]|[1-9]\d+)\s*(locations|branches|offices|stores|rooftops|trucks|cars|vehicles)\b|multi[- ]location|phone room|franchise/i }
];
const READY = /\b(book|schedule|set (it )?up|sign me up|ready to start|let'?s do it|when can (we|you) start|call me)\b/i;
const STOP = /^\s*(stop|stopall|unsubscribe|cancel texts|end|quit)\s*$/i;

function clip(v, n) { return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n); }
function digits10(v) { return String(v || '').replace(/\D/g, '').slice(-10); }

// 1 · one shape for every channel (GHL inbound webhook, WhatsApp, IG/FB DM, Google Business Profile, site form, email)
function normalize(raw) {
  const b = (raw && raw.body && typeof raw.body === 'object') ? raw.body : (raw || {});
  const c = String(b.channel || b.messageType || b.type || 'SMS').toUpperCase();
  const channel = /WHATSAPP|WA\b/.test(c) ? 'WHATSAPP' : /IG|INSTAGRAM/.test(c) ? 'IG_DM' : /FB|FACEBOOK|MESSENGER/.test(c) ? 'FB_DM'
    : /GBP|GMB|GOOGLE/.test(c) ? 'GBP' : /FORM/.test(c) ? 'FORM' : /EMAIL|MAIL/.test(c) ? 'EMAIL' : 'SMS';
  const brandRaw = String(b.brand || b.locationName || b.site || '');
  const brand = /chauffeur|limo|\baic\b/i.test(brandRaw) ? 'aic' : /100x/i.test(brandRaw) ? 'ai100x' : 'ava';
  const callId = clip(b.call_id || (String(b.url || b.page || '').match(/[?&]call_id=([A-Za-z0-9_-]{6,64})/) || [])[1] || '', 64);
  return { channel, brand, contactId: clip(b.contactId || b.contact_id, 40), from: clip(b.phone || b.from || b.email, 120),
    text: clip(b.message || b.body || b.text || b.comment, 1200), callId, at: Number(b.at) || 0 };
}

// 2 · 3-second burst buffer: messages from one contact within 3 s of the last one become one turn.
// store = n8n static data object; returns { flush: true, text } on the run that should answer, { flush: false } otherwise.
function burst(store, msg, now) {
  store.buf = store.buf || {};
  const key = msg.contactId || msg.from || 'anon';
  const cur = store.buf[key];
  if (cur && now - cur.last < BURST_MS) { cur.parts.push(msg.text); cur.last = now; return { flush: false, key }; }
  const prev = cur ? cur.parts.join(' ') : '';
  store.buf[key] = { parts: [msg.text], last: now };
  return { flush: true, key, text: msg.text, carried: prev };
}
// The n8n flow waits 3 s after each message, then asks "is this still the newest one?" and answers with all parts.
function settle(store, key, now) {
  const cur = (store.buf || {})[key];
  if (!cur) return { answer: false };
  if (now - cur.last < BURST_MS) return { answer: false };
  delete store.buf[key];
  return { answer: true, text: cur.parts.join(' ') };
}

// 3 · the word lock on everything that leaves (v2.1: hours, last name, wallet words, cents, price grounding)
// ctx.quotes = trip-quote whole numbers read verbatim from the recorded call (the only other dollar figures allowed).
function lock(reply, opts) {
  opts = opts || {};
  const book = opts.book || 'https://aivoiceagency.ai/book';
  const quotes = (opts.quotes || []).map((q) => String(Math.round(Number(q)))).filter((q) => q !== 'NaN');
  const trips = [];
  let r = String(reply || '');
  if (DENY.test(r)) return { text: FALLBACK, trips: ['blackbox'] };
  r = spelledToDigits(r);
  for (const [re, to] of BANNED) r = r.replace(re, to);
  if (HOURS.test(r)) { trips.push('hours'); r = r.replace(HOURS, ' '); }
  HOURS.lastIndex = 0;
  if (LAST_RE.test(r)) { trips.push('last-name'); r = r.replace(new RegExp('\\bShane\\s+' + LAST + '\\b', 'gi'), 'Shane').replace(new RegExp('\\s*\\b' + LAST + '\\b', 'gi'), ''); }
  const sentences = r.match(/[^.!?\n]+[.!?]?|\n/g) || [];
  let dropped = false;
  r = sentences.map((x) => {
    if (/\bAVA\b/.test(x)) x = x.replace(/\b(she|her|hers)\b/gi, 'it');
    if (WALLET.test(x)) { trips.push('wallet-words'); dropped = true; return ''; }
    if (CENTS.test(x)) { trips.push('per-minute'); dropped = true; return ''; }
    // price grounding: $497 only beside talk time, $250 only as the Pro AI Setup Consultation, else a recorded trip quote
    let rest = x;
    if (/talk time/i.test(x)) rest = rest.replace(/\$497(?:\.00)?\b/g, '');
    if (/Pro AI Setup Consultation/i.test(x)) rest = rest.replace(/\$250(?:\.00)?\b/g, '');
    for (const q of quotes) rest = rest.replace(new RegExp('\\$' + q.replace(/\B(?=(\d{3})+$)/g, ',?') + '(?:\\.00)?\\b', 'g'), '');
    if (/\$\s?\d/.test(rest)) { trips.push('price'); dropped = true; return ''; }
    return x;
  }).join('');
  r = r.replace(/\(\s*\)/g, '').replace(/[ \t]{2,}/g, ' ').replace(/ +([.,!?])/g, '$1').trim();
  if (LAST_RE.test(r)) return { text: brandFallback(book), trips: trips.concat('last-name') };
  if (dropped && r.indexOf('$497') < 0) r = (r ? r + '\n' : '') + brandFallback(book);
  return { text: r.replace(/[ \t]{2,}/g, ' ').trim(), trips: Array.from(new Set(trips)) };
}

// 4 · brain match (questions + keywords), brand-aware
function words(s) { return String(s).toLowerCase().replace(/[^a-z0-9$ ]/g, ' ').split(/\s+/).filter((w) => w.length > 3); }
function matchBrain(text, brand, brain) {
  const q = new Set(words(text)); let best = null, score = 0;
  for (const p of brain || []) {
    if (p.b && p.b !== brand && !(brand === 'ai100x' && p.b === 'ava')) continue;
    const s = words(p.q).filter((w) => q.has(w)).length * 2 + words(p.k || '').filter((w) => q.has(w)).length;
    if (s > score) { score = s; best = p; }
  }
  return { best, score };
}

// 5 · the decision. ctx: { brain, ourNumbers[], ownerContactId, pausedUntil (ms), tags[], history[], transcript, stageMode, now }
function decide(msg, ctx) {
  const now = ctx.now || Date.now();
  const stage = ctx.stageMode !== false;
  const base = { stage_mode: stage, channel: msg.channel, brand: msg.brand, contactId: msg.contactId, callId: msg.callId || null };
  const trips = [];
  const out = (o) => Object.assign(base, { reply: null, owner_sms: null, tags: [], note: null, pause_until: null, send: false,
    guardrail: { passed: trips.length === 0, trips: Array.from(new Set(trips)) } }, o);
  if (!msg.text) return out({ route: 'skip', why: 'empty' });
  if (msg.contactId && ctx.ownerContactId && msg.contactId === ctx.ownerContactId) return out({ route: 'skip', why: 'owner-record' });
  if ((ctx.ourNumbers || []).map(digits10).includes(digits10(msg.from)) && digits10(msg.from)) return out({ route: 'skip', why: 'our-number' });
  if (STOP.test(msg.text)) return out({ route: 'skip', why: 'stop', tags: ['dnd-sms'] });
  if ((ctx.tags || []).includes('ai_paused_24h') && (ctx.pausedUntil || 0) > now) return out({ route: 'skip', why: 'paused' });
  const t = msg.text;
  const book = msg.brand === 'aic' ? 'https://aichauffeur.ai/book/?brand=aic' : 'https://aivoiceagency.ai/book?brand=' + msg.brand;
  const L = (x) => { const o = lock(x, { book, quotes: ctx.quotes }); trips.push.apply(trips, o.trips); return o.text; };
  const BR = { ava: 'AVA', aic: 'AI CHAUFFEUR', ai100x: 'AI100X' }[msg.brand];
  const hits = ESC.filter((e) => e.re.test(t)).map((e) => e.tag);
  if (hits.length) {
    const whale = hits.includes('whale');
    return out({ route: 'escalate', why: hits.join(','),
      reply: L("Got it — I just flagged Shane directly with your note so he has it right in front of him. He'll follow up personally, or pick a spot on his calendar right now:\n" + book),
      tags: ['needs-shane-now', 'ai_paused_24h'].concat(whale ? ['whale'] : []), pause_until: now + PAUSE_MS,
      owner_sms: 'FOLLOW-UP' + (whale ? ' [WHALE]' : '') + ' · ' + BR + ' · ' + msg.channel + '\n' + clip(t, 140) + '\nWhy: ' + hits.join(', ') + '\nAI paused 24h on this contact.',
      note: 'RESPONDER v2 · ESCALATED (' + hits.join(', ') + ') · AI paused 24h' });
  }
  if (ASK_BUILD.test(t) || DENY.test(t)) return out({ route: 'answer', why: 'black-box', reply: FALLBACK });
  if (/\b(price|cost|how much|pricing|per month|monthly)\b/i.test(t)) return out({ route: 'answer', why: 'price', reply: L(PRICE_LINE + ' Want the details on a call? ' + book) });
  if (/\b(consult|consultation)\b/i.test(t)) return out({ route: 'answer', why: 'consult', reply: L('Our ' + CONSULT + ' maps your phones, hours and team. Pick a time: ' + book) });
  if (READY.test(t)) return out({ route: 'book', why: 'ready', reply: L("Great, let's get you on the calendar. Pick a time for your AVA Discovery Call:\n" + book) });
  // grounding: the CRM history and the call transcript only add words to match on; the reply still comes from the brain
  const ground = [t, (ctx.history || []).slice(-3).join(' '), ctx.transcript ? clip(ctx.transcript, 600) : ''].join(' ');
  let { best, score } = matchBrain(t, msg.brand, ctx.brain);
  if (score < 3 && ground.length > t.length) ({ best, score } = matchBrain(ground, msg.brand, ctx.brain));
  if (best && score >= 3) {
    let r = best.a; if (msg.channel !== 'EMAIL' && r.length > 320) r = r.slice(0, r.lastIndexOf('.', 317) + 1) || r.slice(0, 317);
    return out({ route: 'answer', why: 'brain:' + best.id, reply: L(r) });
  }
  return out({ route: 'escalate', why: 'no-brain-match', reply: L("Good question. I've flagged Shane, our founder, so you get the exact answer. Want to talk sooner? " + book),
    tags: ['needs-shane-now', 'ai_paused_24h'], pause_until: now + PAUSE_MS,
    owner_sms: 'FOLLOW-UP · ' + BR + ' · ' + msg.channel + '\n' + clip(t, 140) + '\nWhy: no answer in the site brain\nAI paused 24h on this contact.',
    note: 'RESPONDER v2 · ESCALATED (no brain match) · AI paused 24h' });
}

// v2.1 Stage-A: with STAGE_LOCK on, nothing is marked to send. The planned reply goes to the contact note and the /hq/ feed.
function finish(plan, now) {
  const staged = STAGE_LOCK || plan.stage_mode;
  plan.stage_mode = staged;
  plan.send = !staged && plan.route !== 'skip' && !!plan.reply;
  plan.owner_send = !staged && !!plan.owner_sms;
  if (staged && (plan.reply || plan.owner_sms)) {
    plan.note = STAGE_TAG + ' · not sent · ' + plan.channel + ' · ' + plan.route + (plan.why ? ' (' + plan.why + ')' : '') +
      (plan.reply ? '\nReply: ' + plan.reply : '') + (plan.owner_sms ? '\nOwner alert (held): ' + plan.owner_sms.split('\n').join(' | ') : '') +
      (plan.guardrail && !plan.guardrail.passed ? '\nGuardrail: ' + plan.guardrail.trips.join(', ') : '');
  }
  plan.hq_feed = (plan.reply || plan.owner_sms) ? { feed: 'responder', stage: 'A', version: '2.1', tag: STAGE_TAG, sent: false,
    at: new Date(now || Date.now()).toISOString(), brand: plan.brand, channel: plan.channel, contactId: plan.contactId, route: plan.route,
    why: plan.why, reply: plan.reply, needs_shane: plan.route === 'escalate', owner_alert: plan.owner_sms,
    guardrail: plan.guardrail || { passed: true, trips: [] } } : null;
  return plan;
}

module.exports = { CHANNELS, FALLBACK, PRICE_LINE, STAGE_LOCK, STAGE_TAG, HOURS, LAST_RE, WALLET, CENTS, spelledToDigits, brandFallback, normalize, burst, settle, lock, matchBrain, decide, finish, DENY };
