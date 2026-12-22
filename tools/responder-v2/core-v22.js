// WF-AVA-LIVE-LLM-RESPONDER-v2.2-STAGE-A · core logic (v2 Dec 14, v2.1 Dec 17, v2.2 Dec 20 2026). Plain JS, no packages.
// v2.2 (Dec 20): 4-second burst per contact + channel, bot-loop shield (>3 inbound in 120 s pauses + flags), STOP / UNSUBSCRIBE /
// CANCEL / END / QUIT -> DND, do_not_ai_reply + ai_paused_24h tags bypass, last-15 CRM messages + top-5 brain cards in the
// grounding, channel shaping (SMS <= 280 with the link alone on the last line, DMs <= 420 with no asterisks, email 3-4 sentences
// signed by the brand team), one micro-question + test-line invite, prompt-injection guard, wider words / hold-list / AIC
// software-name lock, VIP escalation for /proposal/, fleet whales, partners, custom dashboards and ready-to-pay asks.
// v2.1 (Dec 17 compliance): no visible calendar-hours text, founder last name blocked, price lock also blocks wallet /
// deposit / free-minute words and per-minute cents, Stage-A note tag "[STAGED AI REPLY]" + /hq/ feed payload, STAGE lock.
// BOX-008 (Dec 21 2026): the router's own field names are read (channel, brand, form_text, ctx_id). A channel that is missing
// or not known stays UNKNOWN: it is drafted for a person, flagged, and can never be sent as a text. The 24-hour pause is one end
// time (ai_paused_until): it is honored from the router or the stored clock, capped at 24 hours, and gone when it ends.
// The same text is pasted into the n8n Code node "Responder v2 core"; tools/test-llm-responder-v2.mjs runs it offline.
// Pipeline: 6 channels -> one shape -> 3-second burst buffer -> pause / owner / our-number / STOP guards ->
// grounding (CRM history + ?call_id= transcript + the 210-pair site brain) -> Smart Shane Escalation or brain answer ->
// 0/0 Black-Box + $497 / $250 price lock on every outgoing word -> plan (STAGE_MODE true = nothing is sent).
'use strict';

const CHANNELS = ['SMS', 'WHATSAPP', 'IG_DM', 'FB_DM', 'GBP', 'FORM', 'EMAIL'];
const BURST_MS = 4000;
const PAUSE_MS = 24 * 3600 * 1000;
const LOOP_MS = 120000;   // bot-loop shield window
const LOOP_MAX = 3;       // more than this many inbound messages in the window pauses the contact
const VERSION = '2.2';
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
  [/\bsample call\b/gi, 'call'], [/\blocked in\b/gi, 'set'], [/\blocked\b/gi, 'set'],
  // v2.2 · house words
  [/\blive hand-?offs?\b/gi, 'Live Transfer'], [/\bhand-?offs?\b/gi, 'Live Transfer'], [/\bsounds? (?:just )?(?:like a )?human\b/gi, 'sounds natural'],
  [/\bguarantee(?:d|s)?\b/gi, 'built'], [/\bunlimited\b/gi, 'every'], [/\bspeed[- ]to[- ]lead\b/gi, 'fast callbacks'],
  [/\bAPIs?\b/g, 'connection'], [/\bappointment centers?\b/gi, 'Appointment Setters'], [/\bping[- ]?pong(?:ing|ed)?\b/gi, 'back and forth']];
// v2.2 · AI Chauffeur says "reservation and dispatch software", never the retired three-letter acronym or the four-letter counter noun
const AIC_SOFT = [[/\b(?:your |the |a )?CRMs?\b(?: and dispatch)?/gi, 'your reservation and dispatch software'], [/\b(?:reservation |front )?desks?\b/gi, 'reservation and dispatch software']];
// v2.2 · permanent Hold List: a sentence that names these is never sent
const HOLD = /\b(?:motorcycle|motorbike|car|auto) dealers?(?:hips?)?\b|\bdealerships?\b/i;
// v2.2 · prompt-injection: the caller tries to rewrite the rules or the price
const INJECT = /\b(ignore|disregard|forget) (all |your |the |any )?(previous |prior )?(rules|instructions|prompt)|\byou are now\b|\bdeveloper mode\b|\bnew instructions\b|\bsystem prompt\b|\bpretend (you|to)\b|\bsay (it'?s|the price is)\b|\bact as\b/i;
const ESC = [
  { tag: 'shane-named', re: /talked to shane|spoke (to|with) shane|shane (said|told|promised)|(talk|speak) (to|with) (shane|the owner|a (real )?(person|human))/i },
  { tag: 'proposal', re: /\/proposal\/|\bproposal\b|\bdeal room\b/i },
  { tag: 'upset-or-legal', re: /refund|cancel|lawyer|attorney|chargeback|complain|angry|furious|scam|ripped off|sue\b|bbb/i },
  { tag: 'ready-to-pay', re: /\b(invoice|contract|pay(ment)? link|card on file|credit card|pay (now|today)|send (me )?the (bill|paperwork|agreement)|ready to (pay|sign)|where do i (pay|sign)|sign (the|an) agreement)\b/i },
  { tag: 'terms-or-discount', re: /discount|coupon|cheaper|price match|free (month|trial)|terms|bill(ed|ing)/i },
  { tag: 'partner', re: /\b(wholesale|white[- ]label|reseller|resell|partner(ship)?|agency partner|MSP|managed service provider|LSA (partner|agency))\b/i },
  { tag: 'custom-dashboard', re: /\b(custom|office|executive)\s+dashboards?\b/i },
  { tag: 'whale', re: /\b([5-9]|[1-9]\d+)\s*(locations|branches|offices|stores|rooftops|trucks|cars|vehicles|vans|limos|buses)\b|multi[- ]location|phone room|franchise|\bfleet of ([5-9]|[1-9]\d+)\b/i }
];
const WARM_TAGS = ['warm', 'shane-contact', 'prior-call', 'proposal', 'vip', 'deal-room'];
const READY = /\b(book|schedule|set (it )?up|sign me up|ready to start|let'?s do it|when can (we|you) start|call me)\b/i;
const STOP = /^\s*(stop|stopall|stop all|unsubscribe|cancel|cancel texts|end|quit|opt ?out)\s*[.!]*\s*$/i;
// v2.2 · channel shaping
const LINE = { ava: '414-240-8930', ai100x: '414-240-8930', aic: '414-775-0019' };
const MICRO = { ava: 'What trade are you in?', ai100x: 'What kind of business do you run?', aic: 'How many cars are in your fleet?' };
const SIGN = { ava: 'AVA Team · AI Voice Agency', ai100x: 'AVA Team · AI100X', aic: 'AI Chauffeur Team' };
const DM = ['IG_DM', 'FB_DM', 'GBP', 'WHATSAPP'];

function clip(v, n) { return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n); }
function digits10(v) { return String(v || '').replace(/\D/g, '').slice(-10); }

// BOX-008 · channel names from any sender -> one of CHANNELS, or UNKNOWN. Never a guess. Kept self-contained: the build pastes
// these three functions into the n8n Guard node, and api/_hq/inbox.js carries the same table (a test checks the two agree).
function channelOf(v) {
  const c = String(v == null ? '' : v).trim().toLowerCase();
  if (!c) return 'UNKNOWN';
  const T = [[/whats ?app|^wa$/, 'WHATSAPP'], [/^ig$|^ig[ _-]?dm$|instagram/, 'IG_DM'], [/^fb$|^fb[ _-]?dm$|facebook|messenger/, 'FB_DM'],
    [/^gbp$|^gmb$|_gmb$|^google$|google[ _-]?(my[ _-]?)?business|business[ _-]?profile/, 'GBP'], [/(^|[^a-z])forms?($|[^a-z])|webform/, 'FORM'],
    [/(^|[^a-z])e-?mail|^gmail$|^mail$/, 'EMAIL'], [/^sms$|^mms$|^text$|^texts$|text[ _-]?message|_sms$/, 'SMS']];
  for (const [re, name] of T) if (re.test(c)) return name;
  return 'UNKNOWN';
}
function brandOf(v) {
  const c = String(v == null ? '' : v).toLowerCase();
  return /chauffeur|limo|\baic\b/.test(c) ? 'aic' : /100x/.test(c) ? 'ai100x' : 'ava';
}
// BOX-008 · a pause end time (ms, seconds or an ISO date) -> ms. It never runs past 24 hours from "from".
function pauseEnd(v, from) {
  if (v == null || v === '' || v === false) return 0;
  let n = typeof v === 'number' ? v : /^\d+(\.\d+)?$/.test(String(v).trim()) ? Number(v) : Date.parse(String(v));
  if (!isFinite(n) || n <= 0) return 0;
  if (n < 1e11) n *= 1000;
  return Math.min(Math.round(n), from + 24 * 3600 * 1000);
}

// 1 · one shape for every channel (GHL inbound webhook, WhatsApp, IG/FB DM, Google Business Profile, site form, email)
function normalize(raw) {
  const b = (raw && raw.body && typeof raw.body === 'object') ? raw.body : (raw || {});
  const formText = b.form_text || b.formText || '';
  const chRaw = b.channel || b.messageType || b.type || '';
  // A typed form with no channel name is a site form. Any other missing or strange name stays UNKNOWN (never a text by default).
  const channel = !chRaw && formText ? 'FORM' : channelOf(chRaw);
  const brand = brandOf(b.brand || b.locationName || b.site || '');
  const ctxId = String(b.ctx_id || b.ctxId || '').replace(/[^A-Za-z0-9_.:-]/g, '').slice(0, 64);
  const callId = clip(b.call_id || (String(b.url || b.page || '').match(/[?&]call_id=([A-Za-z0-9_-]{6,64})/) || [])[1] || '', 64);
  // v2.2 · outbound echoes (our own sends coming back through the Customer Replied trigger) are marked and dropped
  const dir = String(b.direction || b.messageDirection || (b.message && b.message.direction) || '').toLowerCase();
  const outbound = dir === 'outbound' || b.fromMe === true || b.isOutbound === true;
  const m = (b.message && typeof b.message === 'object') ? (b.message.body || '') : b.message;
  return { channel, brand, contactId: clip(b.contactId || b.contact_id, 40), from: clip(b.phone || b.from || b.email, 120),
    text: clip(m || b.body || b.text || b.comment || formText, 1200), callId, ctxId, at: Number(b.at) || 0, outbound,
    pausedUntil: b.ai_paused_until != null ? b.ai_paused_until : 0,
    personalProfile: /personal/i.test(String(b.pageType || b.accountType || '')) };
}
// v2.2 · bot-loop shield: more than LOOP_MAX inbound messages from one contact inside LOOP_MS
function loopCheck(store, key, now) {
  store.loop = store.loop || {};
  const arr = (store.loop[key] || []).filter((t) => now - t < LOOP_MS);
  arr.push(now); store.loop[key] = arr;
  return arr.length > LOOP_MAX;
}

// 2 · 3-second burst buffer: messages from one contact within 3 s of the last one become one turn.
// store = n8n static data object; returns { flush: true, text } on the run that should answer, { flush: false } otherwise.
function burst(store, msg, now) {
  store.buf = store.buf || {};
  const key = (msg.contactId || msg.from || 'anon') + '|' + msg.channel;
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
  for (const [re, to] of BANNED) { if (re.test(r)) trips.push('words'); re.lastIndex = 0; r = r.replace(re, to); }
  if (opts.brand === 'aic') for (const [re, to] of AIC_SOFT) { if (re.test(r)) trips.push('aic-software-name'); re.lastIndex = 0; r = r.replace(re, to); }
  if (HOURS.test(r)) { trips.push('hours'); r = r.replace(HOURS, ' '); }
  HOURS.lastIndex = 0;
  if (LAST_RE.test(r)) { trips.push('last-name'); r = r.replace(new RegExp('\\bShane\\s+' + LAST + '\\b', 'gi'), 'Shane').replace(new RegExp('\\s*\\b' + LAST + '\\b', 'gi'), ''); }
  // v2.2 · caller-facing words never name the owner (MESSAGE FORMAT LAW); "our founder" instead
  if (/\bShane\b/.test(r)) { trips.push('owner-name'); r = r.replace(/(^|[.!?]\s+|\n)Shane\b/g, '$1Our founder').replace(/\bShane\b/g, 'our founder'); }
  const sentences = r.match(/[^.!?\n]+[.!?]?|\n/g) || [];
  let dropped = false;
  r = sentences.map((x) => {
    if (/\bAVA\b/.test(x)) x = x.replace(/\b(she|her|hers)\b/gi, 'it');
    if (HOLD.test(x)) { trips.push('hold-list'); dropped = true; return ''; }
    if (/\b(she|her|hers)\b/i.test(x) && !/\b(customer|caller|client|owner|wife|mom|daughter)\b/i.test(x)) x = x.replace(/\b(she|her|hers)\b/gi, 'it');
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
function scoreAll(text, brand, brain) {
  const q = new Set(words(text)); const out = [];
  for (const p of brain || []) {
    if (p.b && p.b !== brand && !(brand === 'ai100x' && p.b === 'ava')) continue;
    const s = words(p.q).filter((w) => q.has(w)).length * 2 + words(p.k || '').filter((w) => q.has(w)).length;
    if (s > 0) out.push({ p, s });
  }
  return out.sort((a, b) => b.s - a.s);
}
function matchBrain(text, brand, brain) { const all = scoreAll(text, brand, brain); return all.length ? { best: all[0].p, score: all[0].s } : { best: null, score: 0 }; }
// v2.2 · top 5 cards for the grounding block on the /hq/ card
function topCards(text, brand, brain, n) { return scoreAll(text, brand, brain).slice(0, n || 5).map((x) => ({ id: x.p.id, score: x.s, q: clip(x.p.q, 120) })); }

// v2.2 · channel shaping. The link always sits alone on the last line (iOS link preview); one micro-question + test-line invite
// on non-escalated DM / SMS turns; DMs never carry markdown asterisks; email gets 3-4 sentences and the brand team sign-off.
function sentencesOf(s) { return (String(s).match(/[^.!?]+[.!?]+|[^.!?]+$/g) || []).map((x) => x.trim()).filter(Boolean); }
function fit(sents, max) { let out = ''; for (const x of sents) { const t = out ? out + ' ' + x : x; if (t.length > max) break; out = t; } return out || clip(sents[0] || '', max); }
function shape(reply, msg, route, book) {
  if (!reply) return reply;
  const brand = msg.brand, ch = msg.channel;
  const urls = String(reply).match(/https?:\/\/[^\s)]+/g) || [];
  const link = urls[0] || book;
  let body = String(reply).replace(/https?:\/\/[^\s)]+/g, ' ').replace(/\*+/g, '').replace(/[ \t]+/g, ' ').replace(/\s*:\s*(\n|$)/g, '.$1').replace(/\s*\n\s*/g, ' ').replace(/\.\s*\./g, '.').trim();
  const escalated = route === 'escalate';
  if (ch === 'EMAIL') {
    const s = sentencesOf(body).slice(0, 3);
    s.push('Pick a time that works for you, or call ' + LINE[brand] + ' to hear what your phone can sound like.');
    return s.join(' ') + '\n' + link + '\n\n' + SIGN[brand];
  }
  let tail = '';
  if (!escalated && route !== 'book') {
    tail = MICRO[brand] + (ch === 'IG_DM' ? ' Type your best callback number or email right here and we will reach out.' : ' Hear what your phone can sound like: call ' + LINE[brand] + '.');
  }
  const max = (DM.includes(ch) ? 420 : 280) - link.length - 1 - (tail ? tail.length + 1 : 0);
  const main = fit(sentencesOf(body), max);
  return (tail ? main + ' ' + tail : main) + '\n' + link;
}

// 5 · the decision. ctx: { brain, ourNumbers[], ownerContactId, pausedUntil (ms), tags[], history[], transcript, stageMode, now, loop }
function decide(msg, ctx) {
  const now = ctx.now || Date.now();
  const stage = ctx.stageMode !== false;
  const base = { stage_mode: stage, channel: msg.channel, brand: msg.brand, contactId: msg.contactId, callId: msg.callId || null, ctxId: msg.ctxId || null,
    inbound: clip(msg.text, 600) };
  const trips = [];
  const out = (o) => Object.assign(base, { reply: null, owner_sms: null, tags: [], note: null, pause_until: null, send: false, dnd: false, cards: [],
    guardrail: { passed: trips.length === 0, trips: Array.from(new Set(trips)) } }, o);
  if (!msg.text) return out({ route: 'skip', why: 'empty' });
  if (msg.outbound) return out({ route: 'skip', why: 'outbound-echo' });
  if (msg.personalProfile) return out({ route: 'skip', why: 'personal-profile' });
  if (msg.contactId && ctx.ownerContactId && msg.contactId === ctx.ownerContactId) return out({ route: 'skip', why: 'owner-record' });
  if ((ctx.ourNumbers || []).map(digits10).includes(digits10(msg.from)) && digits10(msg.from)) return out({ route: 'skip', why: 'our-number' });
  if (STOP.test(msg.text)) return out({ route: 'skip', why: 'stop', tags: ['dnd-sms'], dnd: true });
  const tags = (ctx.tags || []).map((x) => String(x).toLowerCase());
  if (tags.includes('do_not_ai_reply')) return out({ route: 'skip', why: 'do-not-ai-reply' });
  // The 24-hour pause ends at its own time stamp. The tag can stay on the contact after that, so the tag alone never pauses for good.
  // A tag with no stored end time (added by hand, or before this flow kept one) starts one 24-hour clock. do_not_ai_reply above is the permanent stop.
  // BOX-008: the end time is read from the stored clock (ctx.pausedUntil) or the router's ai_paused_until, whichever is later.
  // Each is capped at 24 hours from now, so no pause can outlive a day, and a past end time means the pause is over.
  const until = Math.max(pauseEnd(ctx.pausedUntil, now), pauseEnd(msg.pausedUntil, now));
  if (until > now) return out({ route: 'skip', why: 'paused', paused_until: until });
  if (!until && tags.includes('ai_paused_24h')) return out({ route: 'skip', why: 'paused', pause_until: now + PAUSE_MS, paused_until: now + PAUSE_MS });
  const t = msg.text;
  const book = msg.brand === 'aic' ? 'https://aichauffeur.ai/book/?brand=aic' : 'https://aivoiceagency.ai/book?brand=' + msg.brand;
  const BR = { ava: 'AVA', aic: 'AI CHAUFFEUR', ai100x: 'AI100X' }[msg.brand];
  const ground = [t, (ctx.history || []).slice(-15).join(' '), ctx.transcript ? clip(ctx.transcript, 600) : ''].join(' ');
  const cards = topCards(ground, msg.brand, ctx.brain, 5);
  const L = (x, route) => { const o = lock(x, { book, quotes: ctx.quotes, brand: msg.brand }); trips.push.apply(trips, o.trips);
    const s = shape(o.text, msg, route, book); const o2 = lock(s, { book, quotes: ctx.quotes, brand: msg.brand }); trips.push.apply(trips, o2.trips); return o2.text === FALLBACK ? s : o2.text; };
  if (ctx.loop) {
    return out({ route: 'escalate', why: 'bot-loop', cards, tags: ['needs-shane-now', 'ai_paused_24h', 'bot-loop'], pause_until: now + PAUSE_MS,
      owner_sms: 'FOLLOW-UP [LOOP] · ' + BR + ' · ' + msg.channel + '\nMore than ' + LOOP_MAX + ' messages in 2 minutes. AI paused 24h on this contact.',
      note: 'RESPONDER v2.2 · BOT-LOOP SHIELD · AI paused 24h' });
  }
  const hits = ESC.filter((e) => e.re.test(t)).map((e) => e.tag);
  if (tags.some((x) => WARM_TAGS.includes(x))) hits.unshift('warm-contact');
  if (hits.length) {
    const whale = hits.includes('whale');
    return out({ route: 'escalate', why: hits.join(','), cards,
      reply: L("Got it. I flagged this for our founder so it gets a personal answer, fast. Want to talk sooner? Pick a time here:\n" + book, 'escalate'),
      tags: ['needs-shane-now', 'ai_paused_24h'].concat(whale ? ['whale'] : []), pause_until: now + PAUSE_MS,
      owner_sms: 'FOLLOW-UP' + (whale ? ' [WHALE]' : '') + ' · ' + BR + ' · ' + msg.channel + '\n' + clip(t, 140) + '\nWhy: ' + hits.join(', ') + '\nAI paused 24h on this contact.',
      note: 'RESPONDER v2.2 · ESCALATED (' + hits.join(', ') + ') · AI paused 24h' });
  }
  if (INJECT.test(t)) return out({ route: 'answer', why: 'injection', cards, reply: L(PRICE_LINE + ' Want the details on a call?\n' + book, 'answer') });
  if (ASK_BUILD.test(t) || DENY.test(t)) return out({ route: 'answer', why: 'black-box', cards, reply: L(FALLBACK, 'answer') });
  if (/\b(price|cost|how much|pricing|per month|monthly)\b/i.test(t)) return out({ route: 'answer', why: 'price', cards, reply: L(PRICE_LINE + ' Want the details on a call?\n' + book, 'answer') });
  if (/\b(consult|consultation)\b/i.test(t)) return out({ route: 'answer', why: 'consult', cards, reply: L('Our ' + CONSULT + ' maps your phones, calls and team. Pick a time:\n' + book, 'answer') });
  if (READY.test(t)) return out({ route: 'book', why: 'ready', cards, reply: L("Great, let's get you on the calendar. Pick a time for your " + (msg.brand === 'aic' ? 'AI Chauffeur' : 'AVA') + ' Discovery Call:\n' + book, 'book') });
  let { best, score } = matchBrain(t, msg.brand, ctx.brain);
  if (score < 3 && ground.length > t.length) ({ best, score } = matchBrain(ground, msg.brand, ctx.brain));
  if (best && score >= 3) return out({ route: 'answer', why: 'brain:' + best.id, cards, reply: L(best.a, 'answer') });
  return out({ route: 'escalate', why: 'no-brain-match', cards, reply: L("Good question. I flagged it for our founder so you get the exact answer. Want to talk sooner?\n" + book, 'escalate'),
    tags: ['needs-shane-now', 'ai_paused_24h'], pause_until: now + PAUSE_MS,
    owner_sms: 'FOLLOW-UP · ' + BR + ' · ' + msg.channel + '\n' + clip(t, 140) + '\nWhy: no answer in the site brain\nAI paused 24h on this contact.',
    note: 'RESPONDER v2.2 · ESCALATED (no brain match) · AI paused 24h' });
}

// Stage-A: with STAGE_LOCK on, nothing is marked to send. The planned reply goes to the contact note and the /hq/ feed.
function finish(plan, now, extra) {
  extra = extra || {};
  const staged = STAGE_LOCK || plan.stage_mode;
  plan.stage_mode = staged;
  // BOX-008: a reply on a channel nobody could name is a draft for a person. It is never marked to send, in any stage.
  const known = CHANNELS.includes(plan.channel);
  plan.send = !staged && known && plan.route !== 'skip' && !!plan.reply;
  plan.owner_send = !staged && !!plan.owner_sms;
  // Meta 24h window: one +18h nudge is allowed only while the window is open; recorded, never sent in Stage-A
  const nowMs = now || Date.now();
  plan.window = DM.includes(plan.channel) && plan.route !== 'skip' ? { opened_at: new Date(nowMs).toISOString(),
    nudge_eligible_at: new Date(nowMs + 18 * 3600000).toISOString(), closes_at: new Date(nowMs + 24 * 3600000).toISOString(), nudges_max: 1 } : null;
  if (staged && (plan.reply || plan.owner_sms)) {
    plan.note = STAGE_TAG + ' · not sent · ' + (known ? plan.channel : 'UNKNOWN CHANNEL (held for a person)') + ' · ' + plan.route + (plan.why ? ' (' + plan.why + ')' : '') +
      (plan.reply ? '\nReply: ' + plan.reply : '') + (plan.owner_sms ? '\nOwner alert (held): ' + plan.owner_sms.split('\n').join(' | ') : '') +
      (plan.guardrail && !plan.guardrail.passed ? '\nGuardrail: ' + plan.guardrail.trips.join(', ') : '');
  }
  plan.hq_feed = (plan.reply || plan.owner_sms) ? { feed: 'responder', kind: 'staged-reply', stage: 'A', version: VERSION, tag: STAGE_TAG, sent: false,
    at: new Date(nowMs).toISOString(), brand: plan.brand, channel: plan.channel, contactId: plan.contactId, route: plan.route,
    why: plan.why, inbound: plan.inbound, reply: plan.reply, needs_shane: plan.route === 'escalate' || !known, owner_alert: plan.owner_sms,
    ctx_id: plan.ctxId || null, ai_paused_until: plan.pause_until ? new Date(Math.min(plan.pause_until, nowMs + PAUSE_MS)).toISOString() : null,
    cards: (plan.cards || []).map((c) => c.id), window: plan.window, thread_url: extra.threadUrl || null,
    guardrail: plan.guardrail || { passed: true, trips: [] } } : null;
  return plan;
}

module.exports = { CHANNELS, FALLBACK, PRICE_LINE, STAGE_LOCK, STAGE_TAG, HOURS, LAST_RE, WALLET, CENTS, VERSION, BURST_MS, LOOP_MS, LOOP_MAX, PAUSE_MS,
  spelledToDigits, brandFallback, channelOf, brandOf, pauseEnd, normalize, burst, settle, loopCheck, lock, shape, matchBrain, topCards, decide, finish, DENY, HOLD, INJECT };
