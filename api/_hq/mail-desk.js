// api/_hq/mail-desk.js · Gmail Drafter v2.2, the server part (Dec 21 2026). Plain Node, no packages, no network, no storage.
// The automation reads the inbox and hands each new mail to this file twice through /api/hq?op=responder-desk (feed secret):
//   mail        which mails are from real people, what each one is about, and the brief for the model
//   mail-final  the finished reply for ONE mail, after every word check. The automation can only save it as a Gmail draft.
// The screen and sort rules come from tools/gmail-drafter/drafter.js (v1 stays as it is, it is the rollback). The offer, the word
// locks and the model check come from responder-core.js, so a mail and a text follow one rulebook.
// Nothing here sends. No error text ever carries a customer's words.
'use strict';

const DAY = 24 * 3600 * 1000;
const MAX_ITEMS = 40;
const INBOX = Buffer.from('c2hhbmVAYWl2b2ljZWFnZW5jeS5haQ==', 'base64').toString();       // the one inbox this desk works for, kept encoded
const OWN_ADDR = Buffer.from('c2hhbmVoYW5kZWxAZ21haWwuY29t', 'base64').toString();        // the owner's personal inbox, kept encoded
const NOTE = 'OTHER_HUMAN_NOTE', SALES = 'SALES_OR_DEMO_INQUIRY', WARM = 'WARM_PROSPECT_OR_PARTNER', STOPPED = 'STOP_REQUEST';
const HOT_LABEL = 'NEEDS SHANE — HOT MONEY';
const SIGN = { ava: 'Shane · Founder · AI Voice Agency', ai100x: 'Shane · Founder · AI100X', aic: 'Shane · Founder · AI Chauffeur' };
const LINE = { ava: '414-240-8930', ai100x: '414-240-8930', aic: '414-775-0019' };
const BRAND_UP = { ava: 'AVA', ai100x: 'AI100X', aic: 'AI CHAUFFEUR' };

// ---- who wrote it (same lists as v1) ------------------------------------------------------------------------
const OWN_DOMAINS = /@(?:[a-z0-9-]+\.)*(aivoiceagency\.ai|aichauffeur\.ai|ai100x\.ai)$/i;
const ROBOT_LOCAL = /^(no-?reply|do-?not-?reply|mailer-daemon|postmaster|notifications?|notify|billing|receipts?|alerts?|news|newsletter|updates?|security|verify|invoice|statements?)(?:[+._-].*)?@/i;
const NO_REPLY = /(?:^|[._+-])(?:no|do[._-]?not)[._-]?reply(?:[._+-][^@]*)?@/i;           // no.reply@, orders-noreply@ and the like
const ROBOT_DOMAINS = /@(?:[a-z0-9-]+\.)*(vercel\.com|github\.com|google\.com|googlemail\.com|accounts\.google\.com|stripe\.com|gohighlevel\.com|leadconnectorhq\.com|msgsndr\.com|cloudflare\.com|namecheap\.com|retellai\.com|elevenlabs\.io|higgsfield\.ai|anthropic\.com|openai\.com|n8n\.io|doppler\.com|linkedin\.com|facebookmail\.com|meta\.com|calendly\.com|zoom\.us|docusign\.net|intuit\.com|paypal\.com|apple\.com|microsoft\.com|amazon\.com|amazonses\.com|sendgrid\.net|mailchimp(app)?\.com|hubspot(email)?\.com|upwork\.com|g2\.com|capterra\.com|bing\.com|yelp\.com)$/i;
const HOLD_D = /\b(?:motorcycle|motorbike|car|auto) dealers?(?:hips?)?\b|\bdealerships?\b/i;
const AUTO_SUBJECT = /^\s*(?:re:\s*)?(?:automatic reply|auto(?:matic)?[- ]?(?:reply|response)\b|out of (?:the )?office\s*(?:$|[:\u2013\u2014-]|until\b|re\b|auto)|undeliver(?:able|ed)\b|delivery (?:status notification|failure|has failed)|mail delivery (?:failed|failure|subsystem)|returned mail\b|failure notice\b)/i;
const ONE_ADDRESS = /^[^\s@<>,;:"()]+@[^\s@<>,;:"()]+\.[a-z0-9-]{2,}$/i;

// ---- what it is about ---------------------------------------------------------------------------------------
const RE_WARM = /\b(partner|partnership|agency|resell|reseller|white[- ]label|referral|wholesale|msp|proposal|we spoke|we talked|following up|follow up|good talking|great talking|as discussed)\b/;
const RE_SALES = /\b(price|pricing|cost|how much|demo|quote|missed calls?|answer(ing)? (my |our )?(calls|phones?)|phone agent|ai phone|after[- ]hours|book(ing)?|interested|sign up|get started|set ?up|limo|fleet|dispatch|appointments?)\b/;
// A family or friend note stays a personal note even when it holds a word like "cost" or "book". It never goes to the model.
const PERSONAL = /\b(happy (birthday|holidays|anniversary|new year|thanksgiving)|merry christmas|love you|miss you|xoxo|(my|your|our|the) (mom|mother|dad|father|wife|husband|son|daughter|brother|sister|kids?|grandkids|grandma|grandpa|aunt|uncle|cousin|family|parents)|family (dinner|reunion|trip)|(for|to|grab|have|over for) (dinner|lunch|drinks|coffee|beers?)|bbq|barbecue|birthday|funeral|condolences|get well|surgery|hospital|biopsy|test results|golf|fishing|poker)\b/;
const BUSINESS = /\b(ai (phone )?agents?|ai phone|phone agents?|missed calls?|answer(ing)? (my |our |the )?(calls|phones?)|answering service|pricing|demo|limos?|limousines?|chauffeurs?|black cars?|livery|fleet|dispatch(er|ers|ing)?|partnership|resell(er|ers)?|white[- ]label|wholesale|msp|proposal|invoice|contract|(my|our) (business|company|shop|clinic|office|customers|clients|crew|technicians|techs)|aivoiceagency|aichauffeur|ai100x)\b/;
const STOP_LINE = /^\s*(?:re:\s*)?(?:no,?\s+(?:thanks?|thank you)[\s,.!-]+)?(?:please\s+)?(?:stop|stop all|unsubscribe(?: me)?|opt ?-?out|remove me|quit)\s*[.!]*\s*$/i;
const STOP_ASK = /\b(?:unsubscribe me|(?:remove|take) (?:me|us|my (?:e-?mail|address|name)) (?:from|off) (?:of )?(?:your|this|the) (?:\w+ )?(?:list|e-?mails?)|stop (?:e-?mailing|contacting|messaging|writing(?: to)?) (?:me|us)|(?:do not|don'?t) (?:e-?mail|contact|message|write(?: to)?) (?:me|us)(?: again| any ?more)?)\b/i;
// A person answers these alone: upset, legal, money back, or asking for a lower price. The draft is one short holding line.
const UPSET = /\b(refund|money back|charge ?back|dispute|lawyer|attorney|legal action|sue|suing|complain(t|ts|ing)?|angry|furious|scam|ripped off|bbb)\b/i;
const TERMS = /\b(discount|coupon|cheaper|price match|free (month|trial))\b/i;
const FLEET_ONLY = /^(?:whale|fleet|fleet-size|locations?|multi-location|franchise|size|count)$/i;

function obj(v) { return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; }
function clip(v, n) { return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028\u2029\ufeff]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n); }
function clipLines(v, n) { return String(v == null ? '' : v).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\ufeff]/g, ' ').replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, n); }
function yes(v) { return v === true || !!(v && typeof v === 'object' && v.ok === true); }

// The Gmail trigger hands a header over as its whole line ("Auto-Submitted: no"), so the name in front is taken off first.
function bare(v, name) { v = String(v == null ? '' : v).trim(); return v.slice(0, name.length).toLowerCase() === name.toLowerCase() && /^\s*:/.test(v.slice(name.length)) ? v.slice(name.length).replace(/^\s*:\s*/, '') : v; }
function flat(v) {   // one header value in any shape (text, list, { value }, { line }) -> text
  if (v == null) return '';
  if (Array.isArray(v)) { for (const x of v) { const t = flat(x); if (t) return t; } return ''; }
  if (typeof v === 'object') return flat(v.value != null ? v.value : v.line != null ? v.line : v.text);
  return String(v).trim();
}
function hdr(headers, name) {
  if (!headers) return '';
  const n = name.toLowerCase();
  if (typeof headers === 'string') { const l = headers.split(/\r?\n/).find((x) => x.slice(0, n.length + 1).toLowerCase() === n + ':'); return l ? bare(l, name) : ''; }
  if (Array.isArray(headers)) {
    const h = headers.find((x) => typeof x === 'string' ? x.slice(0, n.length + 1).toLowerCase() === n + ':' : String((x && (x.name || x.key)) || '').toLowerCase() === n);
    return h ? bare(flat(h), name) : '';
  }
  if (typeof headers !== 'object') return '';
  const k = Object.keys(headers).find((x) => x.toLowerCase() === n);
  return k ? bare(flat(headers[k]), name) : '';
}
function addrOf(s) { const m = String(s || '').match(/<([^>]+)>/); return (m ? m[1] : String(s || '')).trim().toLowerCase(); }
function firstName(s) { const n = String(s || '').replace(/<[^>]*>/g, '').replace(/["']/g, '').trim().split(/\s+/)[0] || ''; return /^[A-Za-z][A-Za-z'-]{1,20}$/.test(n) ? n[0].toUpperCase() + n.slice(1).toLowerCase() : ''; }
function fromOf(m, headers) {
  const f = m.from != null && m.from !== '' ? m.from : m.From;
  if (f && typeof f === 'object') {
    const v = Array.isArray(f) ? f[0] : Array.isArray(f.value) ? f.value[0] : f;
    if (v && v.address) return String(v.name || '') + ' <' + v.address + '>';
    if (f.text) return String(f.text);
  }
  return typeof f === 'string' && f.trim() ? bare(f, 'from') : hdr(headers, 'from');
}
function timeOf(m, headers) {
  const v = m.internalDate || m.date || m.Date || hdr(headers, 'date');
  const n = typeof v === 'number' || /^\d{12,14}$/.test(String(v || '')) ? Number(v) : Date.parse(String(v || ''));
  return isFinite(n) && n > 0 ? n : 0;
}

// One mail in -> { skip: null | why, from, name, subject, threadId, messageId, text, at }
function screen(m, drafted, now) {
  m = obj(m);
  const headers = m.headers || (m.payload && m.payload.headers) || {};
  const fromRaw = fromOf(m, headers), from = addrOf(fromRaw);
  const subject = clip(typeof m.subject === 'string' ? bare(m.subject, 'subject') : m.Subject || hdr(headers, 'subject'), 200);
  const text = clipLines(String(m.text || m.textPlain || m.snippet || '').replace(/\r/g, '').split(/\n>|\nOn .{5,80} wrote:/)[0], 4000);
  const threadId = String(m.threadId || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
  const base = { skip: null, from, name: firstName(fromRaw), subject, threadId, messageId: String(m.id || m.messageId || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40), text, at: timeOf(m, headers) };
  const no = (why) => Object.assign(base, { skip: why });
  if (!from) return no('no-sender');
  if (OWN_DOMAINS.test(from) || from === OWN_ADDR || from === INBOX) return no('own-address');
  if (ROBOT_LOCAL.test(from) || NO_REPLY.test(from) || ROBOT_DOMAINS.test(from)) return no('automated-sender');
  const auto = hdr(headers, 'auto-submitted'), prec = hdr(headers, 'precedence'), path = hdr(headers, 'return-path');
  if (auto && !/^no\s*(?:$|[;(,])/i.test(auto)) return no('automated-header');
  if (/bulk|list|junk|auto[-_]?reply/i.test(prec) || hdr(headers, 'list-unsubscribe') || hdr(headers, 'list-id')) return no('automated-header');
  if (/^<\s*>$/.test(path) || /^yes/i.test(hdr(headers, 'x-autoreply')) || hdr(headers, 'x-autorespond') || hdr(headers, 'x-failed-recipients')) return no('automated-header');
  if (AUTO_SUBJECT.test(subject)) return no('automated-subject');
  if (!ONE_ADDRESS.test(from)) return no('bad-sender');
  if (HOLD_D.test(subject + ' ' + text)) return no('hold-list');
  if (!text && !subject) return no('empty');
  const t = threadId && drafted && Object.prototype.hasOwnProperty.call(drafted, threadId) ? Number(drafted[threadId]) : 0;
  if (t > 0 && now - t < DAY) return no('draft-in-last-24h');
  return base;
}

function classify(s) {
  const t = (s.subject + ' ' + s.text).toLowerCase();
  if (PERSONAL.test(t) && !BUSINESS.test(t)) return NOTE;
  if (RE_WARM.test(t)) return WARM;
  if (RE_SALES.test(t)) return SALES;
  return NOTE;
}
// "fleet" and "dispatch" alone mean a limo company only when no home-service or delivery word is there. A plumber with a fleet of vans is AVA.
function brandOf(s) {
  const t = (s.subject + ' ' + s.text).toLowerCase();
  if (/chauffeur|limo|black car|livery/.test(t)) return 'aic';
  if (/ai100x|100x/.test(t)) return 'ai100x';
  if (/fleet|dispatch/.test(t) && !/plumb|hvac|heating|furnace|electric|roof|solar|landscap|pest|clean|garage door|tow(ing)?\b|truck|deliver|freight|locksmith|restoration/.test(t)) return 'aic';
  return 'ava';
}

// ---- links: raw, plain, ours --------------------------------------------------------------------------------
const OUR_HOSTS = new Set(['aivoiceagency.ai', 'www.aivoiceagency.ai', 'aichauffeur.ai', 'www.aichauffeur.ai', 'ai100x.ai', 'www.ai100x.ai']);
const TLD = 'com|net|org|ai|io|co|ly|gl|gd|me|to|app|dev|link|page|us|uk|ca|biz|info|site|xyz|online|store|shop|cc|tv|gle|gg|be|is|im|do|email|cloud|agency|chat';
const BARE = new RegExp('(?:[\\p{L}\\p{N}](?:[\\p{L}\\p{N}-]*[\\p{L}\\p{N}])?\\.)+(?:' + TLD + ')(?![\\p{L}\\p{N}-])(?:[/?#][^\\s<>"]*)?', 'giu');
// -> { ok, links, bad }. Good means: https, one of our three sites, no wrapper, no shortener, no HTML, no markdown, no second address tucked inside.
function checkLinks(text) {
  const s = String(text == null ? '' : text), links = [], bad = [];
  if (/<\s*\/?\s*[a-z!][^>]*>|&lt;\s*a\b|\bhref\s*=/i.test(s)) bad.push('html');
  if (/\[[^\]\n]*\]\s*\([^)\n]*\)/.test(s)) bad.push('markdown');
  const rest = s.replace(/[a-z][a-z0-9+.-]*:\/\/[^\s<>"'\])]*/gi, (raw) => {
    const u0 = raw.replace(/[.,;:!?]+$/, '');
    let u = null; try { u = new URL(u0); } catch (e) { /* not a real address: counted as bad below */ }
    const tail = u ? (u.pathname + u.search + u.hash) : '';
    if (!u || u.protocol !== 'https:' || u.username || u.password || u.port || !OUR_HOSTS.has(u.hostname) || /https?(?::|%3a)|%2f%2f|\/\//i.test(tail)) bad.push('link'); else links.push(u0);
    return ' ';
  });
  for (const m of rest.match(BARE) || []) { const h = m.toLowerCase().split(/[/?#]/)[0]; if (!OUR_HOSTS.has(h) || /https?(?::|%3a)/i.test(m)) bad.push('link'); }
  if (/@/.test(rest) && /[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(rest)) bad.push('address');
  return { ok: bad.length === 0, links, bad: Array.from(new Set(bad)) };
}

// ---- the brief for the model --------------------------------------------------------------------------------
const MAIL_RULES = 'This is a DRAFT for the founder\'s inbox. He reads it and sends it himself. Write as "we". Shape: one opening line that answers the mail, then exactly three short lines that start "1. " "2. " "3. ", then one next-step line. ' +
  'No greeting, no link, no name, no sign-off: they are added after you. Never offer a consultation or a discount.';
function core(deps) { return (deps && deps.core) || require('./responder-core.js'); }
function brainOf(deps) { const b = (deps && deps.brain) || require('../../assets/data/site-brain-2027.json'); return (Array.isArray(b) ? b : b.pairs || []).filter((p) => p && !/\$\s?250|setup consultation/i.test(String(p.q) + ' ' + String(p.a))); }
function msgOf(C, x) {
  const said = (x.subject ? x.subject + '\n' : '') + x.text;
  const msg = C.normalize({ channel: 'EMAIL', brand: x.brand, email: x.to, message: said, thread_id: x.threadId, received_at: x.at || undefined });
  return Object.assign(msg, { channel: 'EMAIL', brand: x.brand, brandKnown: true, text: msg.text || said.slice(0, 1200) });
}
// A mail writer is never known here to be a client, so the client-only offer is off for every mail.
function rulesCtx(x, brain, now) { return { brain, now, tags: [], history: [], messages: [], ourNumbers: [], stopRows: [], loop: false, stageMode: true, activeClient: false, modelOn: true, contactName: x.name, call: null, chip: null, mail: true }; }
// Hot money, read by the shared core. fleet: the only hot thing is the size of the company, so the 3-point draft is still the right answer.
function heat(C, text) {
  const h = C.hotOf(text);
  if (!h || h.hot === false || (Array.isArray(h) && !h.length)) return { hot: false, fleet: false, why: '' };
  const raw = Array.isArray(h) ? h : typeof h === 'object' ? (h.hits || h.tags || h.whys || h.kinds || h.why || h.tag || '') : h === true ? '' : h;
  const hits = (Array.isArray(raw) ? raw : String(raw).split(/[,|]/)).map((v) => String(v && typeof v === 'object' ? v.tag || v.why || v.id || '' : v).trim()).filter(Boolean);
  const said = h && typeof h === 'object' && !Array.isArray(h) ? (h.fleetOnly != null ? h.fleetOnly : h.fleet_only != null ? h.fleet_only : h.sizeOnly) : null;
  return { hot: true, fleet: said != null ? said === true : hits.length > 0 && hits.every((v) => FLEET_ONLY.test(v)), why: hits.join(',').slice(0, 60) };
}
// Everything the shared core has to say about a mail: the whole mail first, then each sentence on its own with the numbers masked.
// A company size, or a line about their own shop, would otherwise hide a question like "which model do you use?".
function coreSays(C, x, brain, now) {
  if (typeof C.precheck !== 'function') return '';
  const look = (v) => { const p = C.precheck(msgOf(C, v), rulesCtx(v, brain, now)); return String((p && p.why) || ''); };
  const part = x.text.replace(/(?<!\$\s?)\b\d[\d,]*\b/g, 'some').split(/(?<=[.!?])\s+|\n+|[,;]\s+(?=(?:and |so |but )?(?:what|which|how|who|is|are|does|do|can|could)\b)/i).filter((l) => l.trim().length > 7).slice(0, 24);
  return [look(x)].concat(part.map((l) => look(Object.assign({}, x, { subject: '', text: l })))).filter(Boolean).join(' | ');
}
// What to do with one kept mail. rule: null = the model writes it · else the house words for that case.
function plan(C, s, brain, now) {
  const kind = classify(s), t = s.subject + '\n' + s.text;
  const x = { to: s.from, name: s.name, subject: s.subject, text: s.text, threadId: s.threadId, at: s.at, brand: kind === NOTE && PERSONAL.test(t.toLowerCase()) ? 'ava' : brandOf(s) };
  const first = s.text.split('\n').find((l) => l.trim()) || '';
  if ((typeof C.command === 'function' && C.command({ text: s.text, channel: 'EMAIL' }) === 'stop') || STOP_LINE.test(s.text) || (s.text.length < 200 && STOP_LINE.test(first)) || (!s.text && STOP_LINE.test(s.subject)) || STOP_ASK.test(t)) return { kind: STOPPED, brand: x.brand, rule: 'stop', ask: false, hot: false, hotWhy: '' };
  const personal = kind === NOTE && PERSONAL.test(t.toLowerCase()) && !BUSINESS.test(t.toLowerCase());
  const h = personal ? { hot: false, fleet: false, why: '' } : heat(C, t);
  const out = (rule) => ({ kind, brand: x.brand, rule, ask: rule === null, hot: h.hot, hotWhy: h.why });
  if (kind === NOTE) return out('note');
  const why = coreSays(C, x, brain, now);
  if (UPSET.test(t) || /upset-or-legal/.test(why)) return out('upset');
  if (h.hot && !h.fleet) return out('hot');
  if (TERMS.test(t) || /\bdiscount\b/.test(why)) return out('terms');
  if (C.INJECT.test(t) || /\binjection\b/.test(why)) return out('injection');
  if (/\bblack-?box\b/.test(why)) return out('black-box');
  return out(null);
}

function mail(body, deps) {
  const C = core(deps), now = (deps && deps.now) || Date.now();
  const p = obj(body.profile), addr = String(typeof body.profile === 'string' ? body.profile : p.emailAddress || obj(p.body).emailAddress || '').trim().toLowerCase();
  // An unknown or a different inbox gets nothing. ok:false makes the automation stop loudly instead of going quiet.
  if (addr !== INBOX) return { code: 200, body: { ok: false, reason: 'wrong-inbox', items: [] } };
  const list = (Array.isArray(body.items) ? body.items : []).slice(0, MAX_ITEMS), drafted = obj(body.drafted), brain = brainOf(deps);
  const seen = list.map((m, n) => Object.assign(screen(m, drafted, now), { i: Number.isInteger(obj(m).i) ? m.i : n }));
  // One draft per thread per run: the newest mail of a thread wins.
  const best = new Map();
  for (const s of seen) if (!s.skip && s.threadId) { const b = best.get(s.threadId); if (!b || s.at > b.at) best.set(s.threadId, s); }
  const items = seen.map((s) => {
    if (!s.skip && s.threadId && best.get(s.threadId) !== s) s.skip = 'same-thread';
    if (s.skip) return { i: s.i, threadId: s.threadId, skip: s.skip, kind: null, ask: false, system: '', user: '', ctx: null };
    const test = /^\s*(?:re:\s*)?ZZ-TEST\b/i.test(s.subject) || /^\s*ZZ-TEST\b/i.test(s.text), un = (v) => v.replace(/^\s*((?:re:\s*)?)ZZ-TEST\b\s*(?:\[[^\]]*\])?\s*[:·-]?\s*/i, '$1');
    const inbound = clip((test ? 'ZZ-TEST ' : '') + un(s.subject) + ' · ' + un(s.text), 800);
    const clean = Object.assign({}, s, { subject: un(s.subject), text: un(s.text) });
    const d = plan(C, clean, brain, now);
    const ctx = { v: 1, i: s.i, to: s.from, name: s.name, subject: clean.subject, replySubject: s.subject, threadId: s.threadId, messageId: s.messageId, at: s.at, kind: d.kind, brand: d.brand, rule: d.rule, ask: d.ask, hot: d.hot,
      hotWhy: d.hotWhy, text: clipLines(clean.text, 1200), inbound, test };
    let b = { system: '', user: '' };
    if (d.ask) {
      const r = rulesCtx(ctx, brain, now), made = C.brief(msgOf(C, ctx), r) || {};
      b = { system: String(made.system || '') + '\n' + MAIL_RULES, user: String(made.user || '') };
    }
    return { i: s.i, threadId: s.threadId, skip: null, kind: d.kind, ask: d.ask && !!b.user, system: b.system, user: b.user, ctx };
  });
  return { code: 200, body: { ok: true, items } };
}

// ---- the finished reply -------------------------------------------------------------------------------------
function sentences(s) { return (String(s).replace(/\s+/g, ' ').match(/[^.!?]+[.!?]+["')]*(?=\s|$)|[^.!?]+$|[^.!?]+[.!?]+/g) || []).map((x) => x.trim()).filter(Boolean); }
function tidy(s) { return String(s || '').replace(/\p{Extended_Pictographic}|\ufe0f/gu, '').replace(/[*_`#>]+/g, '').replace(/\s*\u2014\s*/g, ', ').replace(/^[\s:,.-]+/, '').replace(/\s+/g, ' ').replace(/\s+([.,!?])/g, '$1').trim(); }
// Model words -> { open, pts: [3], next } or null when they are not a 3-point reply.
function points(text) {
  let t = String(text || '').replace(/\r/g, '').trim();
  t = t.replace(/^(?:hi|hello|hey|dear|good (?:morning|afternoon|evening))\b[^\n]{0,40}[,!:.]?\s*\n+/i, '').replace(/^(?:hi|hello|hey|dear)(?:\s+[\p{L}'-]{1,24}){0,3}\s*[,!]\s*(\S)/iu, (m, c) => c.toUpperCase());      // our own greeting goes on top, once
  t = t.replace(/\n+\s*(?:(?:best|thanks|thank you|regards|kind regards|warm regards|sincerely|cheers|talk soon)[^\n]{0,20}[,.!]?|(?:shane|ava team|ai chauffeur team|the ai chauffeur team|our founder)\b[^\n]{0,60})(?:\n[^\n]{0,60}){0,3}\s*$/i, '').trim();
  const lines = t.split('\n').map((x) => x.trim()).filter(Boolean), mark = /^(?:\d[.)]|[-\u2022\u00b7*])\s+/;
  const at = lines.map((x, n) => mark.test(x) ? n : -1).filter((n) => n >= 0);
  let open, pts, rest;
  if (at.length >= 3) {
    open = lines.slice(0, at[0]).join(' ');
    pts = at.slice(0, 3).map((n) => lines[n].replace(mark, ''));
    rest = lines.slice(at[at.length - 1] + 1).join(' ');
  } else {
    const m = t.match(/^([\s\S]*?)\b1[.)]\s+([\s\S]+?)\s+2[.)]\s+([\s\S]+?)\s+3[.)]\s+([\s\S]+)$/);
    if (!m) return null;
    const last = m[4].split('\n'), s = last.length > 1 ? null : sentences(m[4]);
    open = m[1]; pts = [m[2], m[3], s ? s[0] : last[0]]; rest = s ? s.slice(1).join(' ') : last.slice(1).join(' ');
  }
  const url = /https?:\/\/\S+/gi;
  if (/https?:\/\//i.test(open + pts.join(' '))) return null;      // the one link stands alone under the next step
  open = tidy(open); pts = pts.map(tidy); rest = tidy(rest.replace(url, ' '));
  if (!open || open.length > 320 || pts.some((x) => x.length < 8 || x.length > 260)) return null;
  const next = sentences(rest).slice(0, 2).join(' ');
  return { open, pts, next: next.length >= 12 && next.length <= 200 ? next.replace(/[.:]?$/, (c) => c || '.') : '' };
}
function compose(p, who) {
  const L = [who.name ? 'Hi ' + who.name + ',' : 'Hi,', '', p.open];
  if (p.pts) L.push('', '1. ' + p.pts[0], '2. ' + p.pts[1], '3. ' + p.pts[2]);
  if (p.next) L.push('', p.next);
  if (p.link) { if (!p.next) L.push(''); L.push(p.link); }
  return L.concat('', SIGN[who.brand]).join('\n');
}
// The desk's own words, used when the model is off, failed a check, or must not write (money, upset, how-it-is-built, price tricks).
function house(C, x, msg, rctx) {
  const link = C.BOOK[x.brand], name = C.callName(x.brand);
  const next = 'Pick a time for your ' + name + ', or call ' + LINE[x.brand] + ' to hear what your phone can sound like:';
  if (x.rule === 'note') return { open: 'Thanks for your note. I read it and will reply personally soon.' };      // word for word what v1 writes
  if (x.rule === 'upset') return { open: 'Thanks for your note. I read all of it, and I will answer you personally.' };
  if (x.rule === 'hot') return { open: 'Thanks for your note. I read it, and I will answer you personally.', next: 'Want to talk sooner? Pick a time here:', link };
  if (x.rule === 'black-box') return { open: C.FALLBACK, next, link };
  if (x.kind === WARM) return { open: 'Thanks for following up. I read your note and want to give it a proper answer.', next: 'Pick a time that works for you here and we will go through it together:', link };
  // An ordinary question gets the shared core's own 3-point answer, so a mail and a text say the same thing. A price push or a rule push never does.
  if (x.rule === null && typeof C.decide === 'function') {
    const d = C.decide(msg, Object.assign({}, rctx, { modelOn: false, contactName: '' })) || {}, p = points(String(d.reply || '').replace(/https?:\/\/\S+/g, ''));
    if (p) return { open: p.open, pts: p.pts, next, link };
  }
  return { open: 'Thanks for your note. Here is the short version.',
    pts: ['We build AI phone agents that answer every call and book the job, 100% Done-For-You.', 'The plan is $497/month + talk time, month to month.', 'You keep your existing phone number. One-time setup is scoped on your call.'], next, link };
}
// The last look at the whole mail, names and sign-off included. Any entry here means these words never reach Gmail.
function lastLook(C, text, x, msg, rctx) {
  const bad = [], l = checkLinks(text);
  if (!l.ok) bad.push('links');
  if (!yes(C.finalOk(text, msg, rctx))) bad.push('final-words');
  if (C.LAST_RE.test(text)) bad.push('last-name');
  if (/\$\s?250|setup consultation/i.test(text)) bad.push('client-only-250');
  if (!text.endsWith('\n\n' + SIGN[x.brand])) bad.push('sign-off');
  return bad;
}
function ctxOf(v) {   // the small context comes back from the automation: only known fields, only sane values
  const c = obj(v), kinds = [NOTE, SALES, WARM, STOPPED], rules = ['note', 'upset', 'hot', 'terms', 'injection', 'black-box', 'stop'];
  if (c.v !== 1 || !kinds.includes(c.kind) || !SIGN[c.brand] || !ONE_ADDRESS.test(String(c.to || '')) || !(c.rule === null || rules.includes(c.rule))) return null;
  return { i: c.i, to: String(c.to), name: firstName(c.name), subject: clip(c.subject, 200), replySubject: clip(c.replySubject || c.subject, 200), threadId: String(c.threadId || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40),
    messageId: String(c.messageId || ''), at: Number(c.at) || 0, kind: c.kind, brand: c.brand, rule: c.kind === NOTE ? 'note' : c.kind === STOPPED ? 'stop' : c.rule, hot: c.hot === true, hotWhy: clip(c.hotWhy, 60),
    text: clipLines(c.text, 1200), inbound: clip(c.inbound, 800), test: c.test === true };
}
function mailFinal(body, deps) {
  const C = core(deps), now = (deps && deps.now) || Date.now(), item = obj(body.item), x = ctxOf(body.ctx);
  if (!x) return { code: 400, body: { ok: false, reason: 'no-ctx', draft: null, card: null, trips: [] } };
  // Two mails in one run must never swap: the item and its context have to name the same mail.
  if (String(item.threadId || '') !== x.threadId || (item.i != null && x.i != null && item.i !== x.i)) return { code: 409, body: { ok: false, reason: 'thread-mismatch', draft: null, card: null, trips: ['thread-mismatch'] } };
  const brain = brainOf(deps), msg = msgOf(C, x), rctx = rulesCtx(x, brain, now), trips = [], add = (l) => { for (const t of l) if (!trips.includes(t)) trips.push(t); };
  let text = '', source = 'rule';
  if (x.rule !== 'stop') {
    // Only a sales or warm mail with no house rule on it may carry model words. Anything else ignores them.
    if (x.rule === null && body.modelState === 'ok' && String(body.modelText || '').trim()) {
      const raw = String(body.modelText), l = checkLinks(raw);
      let why = l.ok ? '' : 'links';
      if (!why) {
        const v = C.vet(raw, msg, rctx) || {};
        if (!v.ok) why = String((v.trips || [])[0] || 'words').replace(/^model-discarded:/, '');
        else {
          const p = points(v.text);
          if (!p) why = 'shape';
          else {
            const t = compose({ open: p.open, pts: p.pts, next: p.next || 'Pick a time for your ' + C.callName(x.brand) + ':', link: C.BOOK[x.brand] }, x), bad = lastLook(C, t, x, msg, rctx);
            if (bad.length) why = bad[0]; else { text = t; source = 'live-model'; add(v.trips || []); }
          }
        }
      }
      if (why) add(['model-discarded:' + clip(why, 40)]);
    } else if (x.rule === null && body.modelState === 'error') add(['model-error']);
    if (!text) {
      const h = house(C, x, msg, rctx), tries = [compose(h, x), compose(h, Object.assign({}, x, { name: '' }))];
      let bad = [];
      for (const t of tries) { bad = lastLook(C, t, x, msg, rctx); if (!bad.length) { text = t; break; } }
      if (!text) add(bad);
    }
  }
  const subject = /^re:/i.test(x.replySubject) ? x.replySubject : 'Re: ' + (x.replySubject || 'your note');
  const draft = text ? { threadId: x.threadId, to: x.to, subject, text } : null;
  const stop = x.rule === 'stop', needs = x.kind !== NOTE || x.hot;
  const card = { feed: 'responder', kind: draft ? 'gmail-draft' : 'staged-reply', stage: 'A', version: '2.2', build: C.BUILD || '2.2-live-llm', tag: draft ? 'Gmail Draft Ready' : 'Gmail · needs a person', sent: false,
    at: new Date(now).toISOString(), received_at: x.at ? new Date(x.at).toISOString() : null, brand: x.brand, channel: 'EMAIL', contactId: '', contact_name: x.name, route: stop ? 'stop' : x.kind,
    why: stop ? 'stop' : source === 'live-model' ? 'live-model' : x.rule || 'house-words', inbound: x.inbound, reply: draft ? text : null, needs_shane: needs, hot: x.hot, label: x.hot ? HOT_LABEL : null,
    owner_alert: stop ? 'This person asked for no more mail. No draft was made.' : x.hot ? HOT_LABEL + ' · ' + BRAND_UP[x.brand] + ' · Gmail\n' + clip(x.inbound, 140) + (x.hotWhy ? '\nWhy: ' + x.hotWhy : '') : null,
    ctx_id: null, chip: null, call: null, ai_paused_until: null, cards: [], parts: 1, source, window: null, comment_id: null, thread_id: x.threadId || null,
    thread_url: x.threadId ? 'https://mail.google.com/mail/u/' + INBOX + '/#all/' + x.threadId : null, merge_key: null, contact_key: 'e:' + x.to, guardrail: { passed: trips.length === 0, trips }, test: x.test };
  return { code: 200, body: { ok: true, draft, card, trips } };
}

// The one door. stage: 'mail' | 'mail-final'. deps (all optional): { core, brain, now }.
function handle(stage, body, deps) {
  try {
    if (stage === 'mail') return mail(obj(body), deps);
    if (stage === 'mail-final') return mailFinal(obj(body), deps);
    return { code: 400, body: { ok: false, reason: 'unknown-stage' } };
  } catch (e) {
    return { code: 500, body: { ok: false, reason: 'mail-desk-error' } };   // never the error text: it could hold a customer's words
  }
}

module.exports = { handle, screen, classify, brandOf, checkLinks, points, hdr, addrOf, firstName, SIGN, KINDS: { NOTE, SALES, WARM, STOPPED } };
