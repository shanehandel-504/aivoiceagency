// api/_hq/inbox.js · AVA HQ "Inbox / Drafts" feed (Shane, Dec 20 2026). Plain Node, no packages. Served only through /api/hq
// (api/_hq/index.js), so the project keeps its 12 functions. It stores cards. It never sends a text, an email or a DM itself.
//
//   POST /api/hq?op=responder-ingest   Authorization: Bearer <feed secret>   one card from the automation -> { ok, id }
//   GET  /api/hq?op=responder-feed     Authorization: Bearer <owner token>   -> { ok, items, counts, channels, meter, lock, mode, stored }
//   POST /api/hq?op=responder-review   Authorization: Bearer <owner token>   { id, action: reviewed | unreviewed | not-right | sent-by-hand | clear-test }
//   POST /api/hq?op=responder-approve  Authorization: Bearer <owner token>   { id } -> { ok, state } or { ok:false, reason }
//   POST /api/hq?op=responder-claim    Authorization: Bearer <feed secret>   { id, aid } -> { ok, card } once, then 409
//   POST /api/hq?op=responder-sent     Authorization: Bearer <feed secret>   { id, aid, ok, standin, reason, message_id } -> { ok, state }
//
// v2.2 (Dec 21 2026) · Approve & Send. One owner tap marks ONE card approved and gives the sender two random ids. The sender comes back
// with the feed secret, takes the card once, sends it and reports. A mark nobody takes ends after 10 minutes. A card that was taken but
// never reported reads "unsure" and no tap can send it again: a person looks at the thread first. Every step is one atomic change of the
// stored list (ETag), so two taps or two senders at once still make one message. STAGE_LOCK stays on: nothing here ever approves by itself.
//
// Fix round 1 (Dec 22 2026) · the board is a guard of its own. When it holds a stop or opted-out card that came after a reply was drafted for
// the same person, no tap, claim or last look lets that reply go (boardStop). "Nothing went out" is said only when the approval was really let go.
//
// Feed secret: the automation holds HQ_FEED_SECRET. Hosting holds only its fingerprint, HQ_FEED_SECRET_SHA256 (or the secret itself
// in HQ_FEED_SECRET), so the key never has to be typed or shown.
// Compared with timingSafeEqual. Store: the PRIVATE Blob store of the closer notes, one ring buffer of the last 50 cards.
//
// BOX-008 (Dec 21 2026) · one card shape for every sender. The router may send its own field names: channel, brand, form_text,
// ctx_id and the header X-HQ-Responder-Secret. A channel this file does not know is kept as UNKNOWN and shown that way. It is
// never guessed to be a text. A 24-hour AI pause rides on the card as its end time (ai_paused_until) and stops showing when it ends.
'use strict';

const crypto = require('crypto');
const core = require('./responder-core.js');       // the one channel table: channelOf, CHANNELS, LABEL, GROUP
const { named } = require('../_ask/blackbox.js');   // the black-box list every public answer already goes through
const API = 'https://vercel.com/api/blob/';
const FILE = 'hq/responder-feed.json';
const MAX = 50;
const STAGE_LOCK = true;   // Stage A: only an owner tap can start a send. The meter below never changes this.
const { channelOf, CHANNELS, LABEL, GROUP } = core;
const METER = ['sms', 'ig', 'fb', 'whatsapp', 'tiktok', 'form', 'gmail'];
const BRANDS = ['ava', 'aic', 'ai100x'];
const DAY = 24 * 3600 * 1000;
const TTL = 10 * 60000;    // how long an approval waits for the sender, and how long a taken card may stay without a report
const PING_MS = 6000;
const SEND_HOOK = 'https://circulant.app.n8n.cloud/webhook/hq-approve-send-v1';
const HOT_LABEL = 'NEEDS SHANE — HOT MONEY';
// How long each channel lets a business answer, counted from the customer's last message. The others have no limit.
const WINDOW = { WHATSAPP: DAY, IG_DM: DAY, FB_DM: DAY, TIKTOK_DM: 2 * DAY, IG_COMMENT: 7 * DAY, FB_COMMENT: 7 * DAY };
function brandOf(v) {
  const c = String(v == null ? '' : v).toLowerCase();
  return /chauffeur|limo|\baic\b/.test(c) ? 'aic' : /100x/.test(c) ? 'ai100x' : 'ava';
}
// A pause end time from the sender: ms, seconds or an ISO date. It can never run past 24 hours after the card's own time.
function pauseEnd(v, at) {
  if (v == null || v === '' || v === false) return 0;
  let n = typeof v === 'number' ? v : /^\d+(\.\d+)?$/.test(String(v).trim()) ? Number(v) : Date.parse(String(v));
  if (!isFinite(n) || n <= 0) return 0;
  if (n < 1e11) n *= 1000;
  return Math.min(Math.round(n), at + DAY);
}
// Any time from a sender: ms, seconds or an ISO date -> ms, or 0.
function when(v) {
  if (v == null || v === '' || v === false) return 0;
  let n = typeof v === 'number' ? v : /^\d+(\.\d+)?$/.test(String(v).trim()) ? Number(v) : Date.parse(String(v));
  if (!isFinite(n) || n <= 0) return 0;
  return Math.round(n < 1e11 ? n * 1000 : n);
}
// A test flag arrives as true, "true", 1, "1" or "yes", depending on who sends it. Only a plain no (or nothing) is a real card: when unsure, it is a test.
const isTest = (v) => !(v == null || v === false || v === 0 || /^\s*(?:false|0|no|n|off)?\s*$/i.test(String(v)));
const hits = new Map();    // rate limits per instance: door + caller -> times
function limit(key, max) {   // true while there is room, 10-minute window
  const now = Date.now(), mine = (hits.get(key) || []).filter((t) => now - t < 600000);
  if (hits.size > 5000) hits.clear();
  if (mine.length < max) mine.push(now); else { hits.set(key, mine); return false; }
  hits.set(key, mine); return true;
}

function token() { const t = String(process.env.BLOB_READ_WRITE_TOKEN || '').trim(); return /^vercel_blob_rw_[A-Za-z0-9]+_/.test(t) ? t : ''; }
function storeId(t) { return t.split('_')[3] || ''; }
function ctl(ms) { const c = new AbortController(); const t = setTimeout(() => c.abort(), ms); return { signal: c.signal, done: () => clearTimeout(t) }; }
// One small list per file in the private store. A read that fails is never treated as an empty list: change() reads first, refuses to
// write when the read failed, runs one write at a time in this instance, and asks the store to refuse the write if another instance
// saved in between (ETag), then reads again and re-applies the change. Changes that arrive while a write is running wait and go into the
// next write together, in order, so 21 cards at once cost two writes, not 21.
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function _store(file, max) {
  let last = null, queue = [], busy = false;
  async function load(f) {   // state: ok | absent | failed | none (no store connected)
    const t = token(); if (!t) return { list: (last || []).slice(), stored: false, state: 'none', etag: '' };
    const c = ctl(5000);
    try {
      const r = await f('https://' + storeId(t) + '.private.blob.vercel-storage.com/' + file + '?cache=0', { headers: { authorization: 'Bearer ' + t }, signal: c.signal });
      if (r.status === 404) return { list: (last || []).slice(), stored: true, state: 'absent', etag: '' };
      if (!r.ok) return { list: (last || []).slice(), stored: false, state: 'failed', etag: '' };
      const j = await r.json(); if (!j || !Array.isArray(j.items)) return { list: (last || []).slice(), stored: false, state: 'failed', etag: '' };
      // A read hands the version mark back in its weak form (W/"…"); a write is checked against the strong one, so the W/ comes off here.
      // Left on, every save after the first is refused (412) until the tries run out. api/_maps/counter.js does the same.
      last = j.items.filter((x) => x != null); return { list: last.slice(), stored: true, state: 'ok', etag: String((r.headers && r.headers.get && r.headers.get('etag')) || '').trim().replace(/^W\//i, '') };
    } catch (e) { return { list: (last || []).slice(), stored: false, state: 'failed', etag: '' }; } finally { c.done(); }
  }
  async function put(f, list, etag, create) {   // true | false | 'conflict'. create: the file was absent, so this write may only make it, never replace it
    const t = token(); if (!t) { last = list; return false; }
    const c = ctl(6000);
    try {
      const headers = { authorization: 'Bearer ' + t, 'x-api-version': '13', 'x-vercel-blob-store-id': storeId(t), 'x-vercel-blob-access': 'private',
        'x-content-type': 'application/json', 'x-add-random-suffix': '0', 'x-allow-overwrite': create ? '0' : '1', 'x-cache-control-max-age': '60' };
      if (etag) headers['x-if-match'] = etag;
      const r = await f(API + '?' + new URLSearchParams({ pathname: file }).toString(), { method: 'PUT', body: JSON.stringify({ v: 1, items: list }), signal: c.signal, headers });
      if (r.ok) { last = list; return true; }
      return r.status === 412 || r.status === 409 ? 'conflict' : false;
    } catch (e) { return false; } finally { c.done(); }
  }
  // fns: the waiting changes, each list -> new list, or null for no change. One may run again on a newer list, so it must keep no memory.
  // strict: for a step that must happen once. A store that shows no version mark cannot promise that, so nothing is written.
  async function run(f, fns, strict) {
    let made = 0, miss = 0;   // tries at making the file when it was absent · reads that failed
    const t0 = Date.now(), all = (r) => fns.map(() => r);
    for (let n = 0; n < 40 && Date.now() - t0 < 7000; n++) {
      const cur = await load(f);
      if (cur.state === 'failed') { if (++miss > 2) return all({ ok: false, reason: 'store-unreadable', stored: false }); await wait(150 * miss); continue; }
      let next = cur.list; const did = fns.map((fn) => { const x = fn(next); if (x) next = x; return !!x; });
      const each = (r) => did.map((d) => (d ? r : { ok: true, stored: cur.stored, changed: false }));
      if (!did.includes(true)) return each();
      if (strict && cur.state === 'ok' && !cur.etag) return each({ ok: false, reason: 'store-unsafe', stored: false });
      const first = cur.state === 'absent';
      let w = await put(f, next.slice(0, max), cur.etag, first);
      // First card ever: two instances can both see "no file yet". The store refuses the second create, so read again and merge.
      if (first && w !== true && ++made < 2) w = 'conflict';
      if (w !== 'conflict') return each({ ok: w || cur.state === 'none', reason: w || cur.state === 'none' ? undefined : 'store-unwritable', stored: w, changed: true });
      await wait(40 + Math.floor(Math.random() * Math.min(60 * (n + 1), 600)));   // a burst of writers spreads out, so every one lands
    }
    return all({ ok: false, reason: 'store-busy', stored: false });
  }
  async function drain() {
    busy = true;
    while (queue.length) {
      const a = queue[0], n = queue.findIndex((x) => x.f !== a.f || x.strict !== a.strict), group = queue.splice(0, n < 0 ? queue.length : n);
      try { const r = await run(a.f, group.map((x) => x.fn), a.strict); group.forEach((x, i) => x.done(r[i])); } catch (e) { group.forEach((x) => x.fail(e)); }
    }
    busy = false;
  }
  return { load, change: (f, fn, strict) => new Promise((done, fail) => { queue.push({ f, fn, strict: !!strict, done, fail }); if (!busy) drain(); }), _reset() { last = null; } };
}
const inbox = _store(FILE, MAX);
const meter = _store('hq/responder-meter.json', 400);   // one row per judged card: { at, group, brand, id, verdict }

// ---- auth ---------------------------------------------------------------------------------------------------
function prints() {   // the SHA-256 fingerprints that open the feed
  const own = String(process.env.HQ_FEED_SECRET || '').trim(), fp = String(process.env.HQ_FEED_SECRET_SHA256 || '').trim().toLowerCase();
  return [own.length >= 24 ? crypto.createHash('sha256').update(own).digest() : null, /^[0-9a-f]{64}$/.test(fp) ? Buffer.from(fp, 'hex') : null].filter(Boolean);
}
function ingestOk(req) {
  const h = req.headers || {};
  // Three ways to carry the same feed secret: Authorization: Bearer, X-HQ-Responder-Secret (the router's name) or x-ava-hq-secret.
  const raw = String(h.authorization || '').replace(/^Bearer\s+/i, '') || String(h['x-hq-responder-secret'] || h['x-ava-hq-secret'] || '');
  if (raw.length < 24 || raw.length > 200) return false;
  const got = crypto.createHash('sha256').update(raw).digest();
  let ok = false;
  for (const p of prints()) if (crypto.timingSafeEqual(got, p)) ok = true;
  return ok;
}

// ---- shape --------------------------------------------------------------------------------------------------
function text(v, n) { return String(v == null ? '' : v).replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim().slice(0, n); }
function link(v) {
  try { const u = new URL(String(v || '')); return u.protocol === 'https:' && /(^|\.)(gohighlevel\.com|leadconnectorhq\.com|mail\.google\.com)$/.test(u.hostname) ? u.href.slice(0, 400) : ''; }
  catch (e) { return ''; }
}
// Who a card is about, as marks that can be compared: the contact id, and fingerprints of the phone and the email. The board keeps the
// fingerprints only, and they never reach the screen. A blank or a word like "none" is nobody, and nobody never matches nobody.
const mark = (v) => crypto.createHash('sha256').update('hq-who|' + v).digest('hex').slice(0, 24);
const OWN = new Set(Object.values(core.LINE).map((v) => v.replace(/\D/g, '')));   // our own lines are nobody's number
const idOf = (v) => { const s = text(v, 40).replace(/[^A-Za-z0-9_-]/g, ''); return /^(?:none|null|undefined|unknown|anon)?$/i.test(s) ? '' : s; };
function whoOf(b) {
  const key = String(b.contact_key || b.contactKey || ''), out = new Set((Array.isArray(b.keys) ? b.keys : []).filter((k) => typeof k === 'string' && k)), c = idOf(b.contactId || b.contact_id) || (/^c:/.test(key) ? idOf(key.slice(2)) : '');
  if (c) out.add('c:' + c);
  for (const v of [b.phone10, b.e164_phone, b.phone, /^p:/.test(key) ? key.slice(2) : '']) { const d = String(v == null ? '' : v).replace(/\D/g, ''); if ((d.length === 10 || (d.length === 11 && d[0] === '1')) && !OWN.has(d.slice(-10))) out.add('p:' + mark(d.slice(-10))); }
  for (const v of [b.email, /^e:/.test(key) ? key.slice(2) : '']) { const m = String(v == null ? '' : v).trim().toLowerCase(); if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m)) out.add('e:' + mark(m)); }
  return out;
}
// Does the board hold a stop or an opted-out card for this person that came after the message this card answers? -> true | false.
// items: the stored cards, from cards(f). null (the board did not load) is true, because a guard that cannot look does not say yes.
// card: a board card. More about the person may ride along: { phone10, email, contact_key }. The time a card was saved here counts too, so a late or
// wrong clock on the sender's side cannot hide a stop. A stop from before the message does not hold back somebody who wrote again later.
// A test stop holds back test cards only.
function boardStop(items, card) {
  if (!Array.isArray(items)) return true;
  if (!card) return false;
  const who = whoOf(card), from = when(card.receivedAt || card.received_at) || when(card.at); if (!who.size) return false;
  return items.some((s) => !!s && STOPPED(s) && s.id !== card.id && (s.test !== true || card.test === true) && Math.max(Number(s.savedAt) || 0, Number(s.at) || 0, Number(s.receivedAt) || 0) >= from && [...whoOf(s)].some((k) => who.has(k)));
}
// The older responder knows the bare word STOP only. "ok stop texting me" came in from it as a normal card with a reply, so the words are read here too.
// Worked out once a card: every pair of cards is compared on every read.
const SAID = new WeakMap();
const saidStop = (x) => { if (x.kind !== 'staged-reply' || !x.inbound) return false; if (!SAID.has(x)) SAID.set(x, core.isStop(x.inbound) === true); return SAID.get(x); };
const STOPPED = (x) => x.route === 'stop' || x.route === 'suppressed' || saidStop(x);
function clean(b) {
  b = b && typeof b === 'object' ? b : {};
  const now = Date.now();
  const t0 = typeof b.at === 'number' ? b.at : /^\d{12,14}$/.test(String(b.at || '')) ? Number(b.at) : Date.parse(b.at || '');
  const at = isNaN(t0) ? now : Math.min(t0, now + 60000);
  const kind = b.kind === 'gmail-draft' ? 'gmail-draft' : 'staged-reply';
  const guard = b.guardrail && typeof b.guardrail === 'object' ? b.guardrail : {};
  // The router's own names are read here too: form_text is what the visitor typed, ctx_id ties the card to its page or call.
  const formText = text(b.form_text, 800);
  const said = typeof b.message === 'string' ? b.message : (b.message && b.message.body) || '';
  const inbound = text(b.inbound, 800) || formText || text(said || b.text, 800);
  const chRaw = b.channel != null && b.channel !== '' ? b.channel : (b.messageType || b.type || '');
  // A known name is kept. A missing name on a typed form is a site form. Anything else is UNKNOWN, never a text.
  const channel = CHANNELS.includes(b.channel) ? b.channel : (!chRaw && kind === 'gmail-draft' ? 'EMAIL' : !chRaw && formText ? 'FORM' : channelOf(chRaw));
  const contactId = text(b.contactId || b.contact_id, 40).replace(/[^A-Za-z0-9_-]/g, '');
  const route = text(b.route, 40);
  // The pause end comes from the sender (ai_paused_until). An escalated card from a sender that does not send one yet
  // is paused for 24 hours from its own time, the same clock the responder keeps for that contact.
  const sentPause = b.ai_paused_until !== undefined ? b.ai_paused_until : b.pause_until;
  const pausedUntil = sentPause !== undefined ? pauseEnd(sentPause, at) : (kind === 'staged-reply' && route === 'escalate' && contactId ? at + DAY : 0);
  // The reply window is worked out here from the channel and the customer's own time. A time in the future buys nothing.
  const receivedAt = Math.min(when(b.received_at || b.receivedAt) || at, now);
  const hot = b.hot === true, ids = (v) => text(v, 120).replace(/[^A-Za-z0-9_.:=@-]/g, '');
  const c = b.call && typeof b.call === 'object' && !Array.isArray(b.call) ? b.call : {};
  const call = { asked: text(c.asked, 240), happened: text(c.happened, 240), booking: text(c.booking_status || c.booking, 80), at: when(c.at) };
  const chip = b.chip && typeof b.chip === 'object' ? b.chip.selected_chip || b.chip.label || '' : b.chip || b.page_chip;
  // approval, verdict, sent, reviewed and sendable are only ever set by the steps below. What a sender claims about them is dropped.
  const card = {
    id: crypto.randomBytes(9).toString('hex'),
    at,
    kind, tag: text(b.tag, 40), version: text(b.version, 12), sent: false,
    channel, brand: BRANDS.includes(b.brand) ? b.brand : brandOf(b.brand || b.locationName || b.site),
    route, why: text(b.why, 120), inbound, reply: text(b.reply, 1600),
    owner: text(b.owner_alert, 400), needs: b.needs_shane === true || hot || (channel === 'UNKNOWN' && kind !== 'gmail-draft'),
    guard: guard.passed !== false, trips: (Array.isArray(guard.trips) ? guard.trips : []).slice(0, 8).map((x) => text(x, 60)),
    url: link(b.thread_url), contactId, ctx: text(b.ctx_id || b.ctxId, 64).replace(/[^A-Za-z0-9_.:-]/g, ''), pausedUntil,
    test: isTest(b.test) || /^ZZ-TEST\b/i.test(inbound), reviewed: false,
    name: text(b.contact_name || b.name, 80), hot, label: text(b.label, 60) || (hot ? HOT_LABEL : ''), source: ['live-model', 'rule', 'stand-in'].includes(b.source) ? b.source : '',
    call: call.asked || call.happened || call.booking ? call : null, chip: text(chip, 60), parts: Math.min(99, Math.max(1, Math.round(Number(b.parts)) || 1)),
    receivedAt, closesAt: WINDOW[channel] ? receivedAt + WINDOW[channel] : 0, commentId: ids(b.comment_id), threadId: ids(b.thread_id), mergeKey: text(b.merge_key, 120),
    keys: [...whoOf(Object.assign({}, b, { keys: null }))].filter((k) => k[0] !== 'c'), savedAt: now, approval: null, verdict: '', lastReason: ''
  };
  const s = sendable(card, now); card.sendable = s.ok; card.whyNot = s.why;   // for the record; feed() works it out again on every read
  return card;
}

// ---- may this card go out? ----------------------------------------------------------------------------------
const FOUNDER = new RegExp(Buffer.from('SGFuZGVs', 'base64').toString(), 'i');   // last name, never spelled out here
const HOURS = /\b1(?::00)?\s*(?:p\.?\s?m\.?)?\s*(?:–|—|-|to|and|until|till|through)\s*7(?::00)?\s*(?:p\.?\s?m\b|(?:ct|cst|cdt|central)\b)/i;
// Our own links, whole and exact: the three sites and their booking page. The only thing that may follow is our own brand mark.
const OURS = /^(?:https:\/\/)?(?:www\.)?(?:aivoiceagency|aichauffeur|ai100x)\.ai(?:\/(?:book\/?)?)?(?:\?brand=(?:ava|aic|ai100x))?$/i;
// Anything a phone could turn into a link: a word, a dot and a word with no blank between them, or anything with "://" in it.
const LINKS = /[^\s<>"'()[\]{}]*(?:[\p{L}\p{N}_-][.。]\p{L}[\p{L}\p{N}-]+|:\/\/)[^\s<>"'()[\]{}]*/gu;
const ODD_LINK = /@|\bdot\b|\s\.\p{L}{2,}|[[({]\s*\.\s*[\])}]|\b(?:tel|sms|mailto|javascript|data|file|ftp|facetime|whatsapp):(?=\S)/iu;
const TEN_WORDS = /(?:\b(?:zero|oh|one|two|three|four|five|six|seven|eight|nine)\b[\s,.-]*){7}/i;
function strayPhone(r, brand) {   // seven or more digits with nothing but signs and blanks between them is a phone number, however it is written
  const own = tenOf(core.LINE[brand] || core.LINE.ava), gap = '[\\s.-]{0,2}';
  const t = r.replace(/\p{Pd}/gu, '-').replace(new RegExp('(?<!\\d)(?:\\+?1' + gap + ')?\\(?' + own.slice(0, 3) + '\\)?' + gap + own.slice(3, 6) + gap + own.slice(6) + '(?!\\d)', 'g'), ' line ')
    .replace(/^\s*\d[.)]\s/gm, ' x ').replace(/(?<![\d-])24\/7(?![\d-])/g, ' x ').replace(/\b100%/g, ' x ');
  return /\d(?:[^\p{L}\d]{0,4}\d){6}/u.test(t) || TEN_WORDS.test(t);
}
const N = '\\d[\\d,.]*(?![\\d,.])', NOT_MONEY = '(?!\\s*-?\\s*(?:(?:AI|specialist|phone|business|written) )*(?:agents?|languages?|days?|seconds?|hours?|minutes?|calls?|locations?|sites?|trucks?|cars?|vehicles?|lines?|people|steps?|[ap]\\.?m\\b))';
const MONEY = [/[$€£¥₹]\s?\d|\d\s?[€£¥₹]/, /\b497\b/, /\b250\b|setup consultation/i, /\b(?:hundred|thousand|grand)\b/i,
  new RegExp(N + '\\s*k?\\s*(?:\\/|per\\b|an?\\b|each\\b|every\\b)\\s*(?:mo|month|year|yr|annum|week|wk|day|call|min|minute|hour|hr|user|seat|agent|location|line|number)\\b', 'i'),
  new RegExp(N + '\\s*(?:k\\b|dollars?\\b|bucks?\\b|usd\\b|cents?\\b|¢|%|percent\\b|off\\b|flat\\b|up ?front\\b|down\\b|one[- ]time\\b|monthly\\b|yearly\\b)', 'i'),
  new RegExp('\\b(?:costs?|priced?|prices|pricing|fees?|set-?up|charges?|pays?|paying|rates?|quoted?|quotes|total|invoice|deposit|starts? at|starting at)\\b(?:\\s+(?:is|are|was|at|of|about|around|just|only|be|will|would|runs?|you|to|as|low|for|an?|roughly|under|over|up|from))*[\\s:]+' + N + NOT_MONEY, 'i')];
function strayPrice(r) {   // the one price there is: $497 a month, beside "talk time" in the same sentence
  const t = core.spelledToDigits(r).replace(/^\s*\d[.)]\s/gm, ' ').replace(/\b24\/7\b/g, 'always').replace(/\b100% done/gi, 'done');
  return t.split(/(?<=[.!?])\s+|\n+/).some((x) => { const y = /talk time/i.test(x) ? x.replace(/(?:\$\s?)?\b497(?:\.00)?(?![\d,]|\.\d)\s*(?:dollars )?(?:\/|a |per |each |every )?\s*(?:mo\b|month(?:ly)?\b)/gi, 'price') : x; return MONEY.some((m) => m.test(y)); });
}
// The live responder's own Instagram line, word for word. It asks for a way to reach them, it does not say a call was set.
const OLD_TAIL = /(?:^|\s)Type your best callback number or email right here and we will reach out\./;
// The server's own last look at a reply: on the card, on approve, on claim and in the desk's last step. true = these words may leave. The core's one
// word check (houseSafe) says yes or no first, so this look is as strict as the one that wrote the reply. On top of it: exact links, exact
// phone line, and no price but $497 beside "talk time". It knows no client list and no trip quotes, so any other figure is sent by hand.
const tenOf = (v) => String(v).replace(/\D/g, '').slice(-10);
function finalWords(reply, brand) {
  const r = String(reply == null ? '' : reply).normalize('NFKC').replace(/[\u00ad\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g, '');
  if (!r.trim() || named(r) || FOUNDER.test(r) || HOURS.test(r) || core.WALLET.test(r) || core.CENTS.test(r)) return false;
  for (const m of r.match(LINKS) || []) if (!OURS.test(m.replace(/[.,;:!?…]+$/, ''))) return false;
  if (ODD_LINK.test(r) || strayPhone(r, brand) || strayPrice(r)) return false;
  try { const h = core.houseSafe(String(reply).replace(OLD_TAIL, ' '), brand, {}); return h === true || (!!h && h.ok === true); } catch (e) { return false; }   // a check that cannot run is not a pass
}
// Where an approval stands right now: '' (none, or a mark that ran out) · approved · claimed · unsure · sent · failed
function stateOf(x, now) {
  const a = x && x.approval; if (!a || !a.state) return '';
  if (a.state === 'approved') return now - a.at < TTL ? 'approved' : '';
  if (a.state === 'claimed') return now - (a.claimedAt || a.at) < TTL ? 'claimed' : 'unsure';
  return a.state;
}
const closesOf = (x) => (WINDOW[x.channel] ? Number(x.closesAt) || (Number(x.receivedAt) || Number(x.at) || 0) + WINDOW[x.channel] : 0);
const ROUTE_NO = { suppressed: 'opted-out', stop: 'stop', held: 'held', 'window-closed': 'window-closed', paused: 'paused' };
const CHANNEL_NO = { IG_COMMENT: 'comment', FB_COMMENT: 'comment', GBP: 'google-profile' };
const CAN_SEND = ['SMS', 'WHATSAPP', 'IG_DM', 'FB_DM', 'TIKTOK_DM', 'FORM', 'EMAIL'];
// What the card itself allows, without looking at taps. The claim runs this again right before the sender gets the words.
function cardWhy(x, now) {
  if (x.kind !== 'staged-reply') return 'gmail-draft';
  if (ROUTE_NO[x.route]) return ROUTE_NO[x.route];
  if (saidStop(x)) return 'stop';
  if (!CAN_SEND.includes(x.channel)) return CHANNEL_NO[x.channel] || 'unknown-channel';
  if (!x.reply) return 'no-reply';
  if (!x.contactId && !x.test) return 'no-contact';
  const end = closesOf(x); if (end && now >= end) return 'window-closed';
  return finalWords(x.reply, x.brand) ? '' : 'words';
}
// items: the whole board, so a stop that came in later is seen. Without it only the card itself is looked at.
function sendable(x, now, items) {   // { ok, why }: why is one short word the screen turns into a plain line
  now = now || Date.now(); if (!x) return { ok: false, why: 'not-found' };
  const st = x.sent ? 'sent' : stateOf(x, now);
  const why = st ? (st === 'claimed' ? 'sending' : st) : x.verdict === 'not-right' ? 'not-right' : x.verdict ? 'sent-by-hand' : x.reviewed ? 'reviewed' : ROUTE_NO[x.route] || (items && boardStop(items, x) ? 'opted-out' : cardWhy(x, now));
  return { ok: !why, why };
}
// Why the card is here, and what the word check did to the draft, in plain words. Both come from the core's one table (WHY_WORDS), so the
// screen never prints a code and needs no table of its own. A code nobody has words for reads "Asked a question".
const neat = (s) => (s.length > 150 ? s.slice(0, 150).replace(/, [^,]*$/, '') : s);
function whyText(x) { return neat(core.whyLine(x.why)); }
function tripText(x) {   // '' = the check found nothing
  const t = (Array.isArray(x.trips) ? x.trips : []).filter(Boolean);
  return t.length ? [...new Set(t.map((c) => core.tripLine(c)))].slice(0, 2).join(' ') : x.guard === false ? core.WHY_WORDS['guard-fixed'] : '';
}
// A stored card as the screen (or a test run) may see it. Cards from before v2.2 get the missing fields. The approval's id, the phone and
// email fingerprints and the bookkeeping times never leave.
const HIDDEN = { keys: undefined, savedAt: undefined, letGo: undefined };
function view(x, now, items) {
  const st = stateOf(x, now), a = x.approval || {}, s = sendable(x, now, items), u = Math.min(Number(x.pausedUntil) || 0, (Number(x.at) || 0) + DAY);
  return Object.assign({ name: '', hot: false, label: '', source: '', call: null, chip: '', parts: 1, commentId: '', threadId: '', mergeKey: '', verdict: '', lastReason: '' }, x, HIDDEN, {
    whyText: whyText(x), tripText: tripText(x), receivedAt: Number(x.receivedAt) || Number(x.at) || 0, closesAt: closesOf(x), pausedUntil: u > now ? u : 0, sendable: s.ok, whyNot: s.why,
    lastReason: !st && a.state === 'approved' ? 'no-pick-up' : x.lastReason || '',
    approval: st ? { state: st, at: a.at || 0, sentAt: a.sentAt || 0, reason: a.reason || '', standin: a.standin === true } : null });
}
// Over MAX: reviewed cards go first, then the oldest that need nothing, then the oldest. Hot cards and a send in flight go last, and so does a
// stop card (reviewed or not) while an older reply to that person is still on the board: it is what keeps that reply in. The card that just came in
// (always the first one) never goes: a full board of open cards must not swallow a new customer. A Gmail draft also waits in Gmail, so it ranks low,
// and so do a test card and a stop card that is already taken care of. A stop that still needs a person counts as an open card.
function trim(list) {
  if (list.length <= MAX) return list;
  // A stop card guards an open reply to the same person. Only the newest stop for that person has to stay for that.
  const now = Date.now(), stops = list.filter(STOPPED), open = list.filter((y) => y.reply && !STOPPED(y) && (!y.reviewed || ['approved', 'claimed'].includes(stateOf(y, now))));
  const newer = (z, x) => (z.at || 0) > (x.at || 0) || ((z.at || 0) === (x.at || 0) && list.indexOf(z) < list.indexOf(x));
  const guards = (x) => { if (!STOPPED(x)) return false; const mine = open.filter((y) => boardStop([x], y)); return mine.length > 0 && !stops.some((z) => z !== x && newer(z, x) && mine.every((y) => boardStop([z], y))); };
  const rank = (x) => { const st = stateOf(x, now); return x === list[0] && x.kind !== 'gmail-draft' && !x.test ? 5 : st === 'approved' || st === 'claimed' || guards(x) ? 4 : x.reviewed ? (STOPPED(x) ? 0.2 : 0) : x.test || x.kind === 'gmail-draft' || (STOPPED(x) && !x.needs && !x.hot) ? 0.5 : x.hot || st === 'unsure' ? 3 : x.needs ? 2 : 1; };
  const out = new Set(list.map((x, i) => [rank(x), i]).sort((a, b) => a[0] - b[0] || b[1] - a[1]).slice(0, list.length - MAX).map((x) => x[1]));
  return list.filter((x, i) => !out.has(i));
}

// ---- operations ---------------------------------------------------------------------------------------------
// One card in, cleaned and stored. Used by ingest and by the desk (api/_hq/responder-desk.js). -> { ok, id, stored } or { ok:false, reason }
async function addCard(f, fields) {
  const item = clean(fields);
  if (!item.reply && !item.owner && !item.inbound) return { ok: false, reason: 'empty' };
  let id = item.id, merged = false, kept = true, pushed = 0;
  const w = await inbox.change(f, (list) => {
    id = item.id; merged = false;
    // More words from a contact whose AI is paused join the open card for that contact. A card with a reply is never folded away.
    const old = item.mergeKey && item.route === 'paused' && !item.reply ? list.find((x) => x.mergeKey === item.mergeKey && x.route === 'paused' && !x.reviewed && !x.approval && !!x.test === item.test) : null;
    let top = item;
    if (old) {
      const all = [old.inbound, item.inbound].filter(Boolean).join('\n'); id = old.id; merged = true;
      top = Object.assign({}, old, { inbound: all.length > 800 ? '…' + all.slice(-799) : all, at: Math.max(old.at || 0, item.at), parts: (Number(old.parts) || 1) + 1, savedAt: item.savedAt, keys: [...new Set((old.keys || []).concat(item.keys))], receivedAt: item.receivedAt, closesAt: item.closesAt,
        needs: old.needs || item.needs, hot: !!old.hot || item.hot, label: item.label || old.label || '', pausedUntil: Math.max(old.pausedUntil || 0, item.pausedUntil), url: item.url || old.url || '', name: item.name || old.name || '', call: item.call || old.call || null, chip: item.chip || old.chip || '' });
    }
    const all = [top].concat(list.filter((x) => x.id !== id)), next = trim(all); kept = next.some((x) => x.id === id);
    pushed = all.filter((x) => x.id !== id && !next.includes(x) && !x.reviewed && !x.test && x.kind !== 'gmail-draft' && (x.needs || (x.reply && !STOPPED(x)))).length;
    return next;
  });
  if (!w.ok) return { ok: false, reason: w.reason };
  return Object.assign({ ok: true, id, stored: w.stored }, merged ? { merged: true } : {}, kept ? {} : { dropped: true }, pushed ? { pushed } : {});
}
async function ingest(f, req, body, ip) {
  if (!prints().length) return { code: 503, body: { ok: false, reason: 'unset' } };
  if (!ingestOk(req)) return { code: 401, body: { ok: false, reason: 'unauthorized' } };
  if (!limit('ingest|' + ip, 120)) return { code: 429, body: { ok: false } };
  // The automation may read back and remove its own test cards (test: true) and nothing else. Real cards need the owner token.
  // ids: a run names its own cards, so two test runs never clear each other.
  if (body && (body.action === 'read-test' || body.action === 'clear-test')) {
    const ids = Array.isArray(body.ids) ? body.ids.map(String) : null, mine = (x) => !!x.test && (!ids || ids.includes(x.id));
    if (body.action === 'read-test') { const cur = await inbox.load(f), now = Date.now(); return { code: 200, body: { ok: true, stored: cur.stored, items: cur.list.filter(mine).map((x) => view(x, now, cur.list)) } }; }
    let cleared = 0;
    const w = await inbox.change(f, (list) => { const keep = list.filter((x) => !mine(x)); cleared = list.length - keep.length; return cleared ? keep : null; });
    return w.ok ? { code: 200, body: { ok: true, stored: w.stored, cleared } } : { code: 503, body: { ok: false, reason: w.reason } };
  }
  const r = await addCard(f, body);
  return { code: r.ok ? 200 : r.reason === 'empty' ? 400 : 503, body: r };
}

// ---- Approve & Send -----------------------------------------------------------------------------------------
const isId = (v) => typeof v === 'string' && /^[a-f0-9]{18}$/.test(v), isAid = (v) => typeof v === 'string' && /^[a-f0-9]{24}$/.test(v);
const yes = (v) => v === true || v === 'true';
const swap = (list, id, fn) => { let hit = false; const next = list.map((x) => { if (x.id !== id) return x; const y = fn(x); if (!y) return x; hit = true; return y; }); return hit ? next : null; };
function hookUrl() { const u = String(process.env.HQ_SEND_HOOK_URL || '').trim() || SEND_HOOK; try { return new URL(u).protocol === 'https:' ? u : ''; } catch (e) { return ''; } }
async function pingHook(f, url, ids) {
  const c = ctl(PING_MS);
  try { return await f(url, { method: 'POST', redirect: 'error', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(ids), signal: c.signal }); } finally { c.done(); }
}
// Owner tap (the token is checked in index.js). ping(url, { id, aid }) can be handed in for a test; the real one is a POST through f.
async function approve(f, body, ping) {
  const id = String((body && body.id) || ''), url = hookUrl(), aid = crypto.randomBytes(12).toString('hex');
  if (!url) return { ok: false, reason: 'sender-offline' };
  let why = 'not-found';
  const w = await inbox.change(f, (list) => {
    const now = Date.now(); why = 'not-found';
    return id ? swap(list, id, (x) => { const s = sendable(x, now, list); why = s.why; return s.ok ? Object.assign({}, x, { lastReason: '', approval: { aid, state: 'approved', at: now, by: 'owner', sentAt: 0, reason: '', standin: false } }) : null; }) : null;
  });
  if (!w.ok) return { ok: false, reason: w.reason };
  if (why) return { ok: false, reason: why };
  let timer; const late = new Promise((r) => { timer = setTimeout(() => r(null), PING_MS); });
  let up = null; try { up = await Promise.race([(ping || ((u, b) => pingHook(f, u, b)))(url, { id, aid }), late]); } catch (e) { up = null; } finally { clearTimeout(timer); }
  if (up === true || (up && up.ok === true)) return { ok: true, state: 'approved' };
  // Nobody answered. Let the card go, but only while nobody has taken it: a sender may have started and its answer got lost.
  // "Nothing went out" is said only when this very approval is gone for sure: saved as let go now, saved by an earlier try whose answer got
  // lost, or taken back by "Not right". A list that shows no mark at all may be a moment old, so it proves nothing and is read again.
  let got = null, gone = false; const t0 = Date.now();
  for (let n = 0; n < 3 && !got && !gone && Date.now() - t0 < 8000; n++) {
    if (n) await wait(250 * n);
    let free = false;
    const r = await inbox.change(f, (list) => { got = null; free = false; return swap(list, id, (x) => {
      const a = x.approval; if (!a || a.aid !== aid) { free = x.letGo === mark(aid) || !!x.verdict; return null; }
      if (a.state !== 'approved') { got = a; return null; }
      free = true; return Object.assign({}, x, { approval: null, lastReason: 'sender-offline', letGo: mark(aid) }); }); });
    if (r.ok) gone = free; else got = null;
  }
  if (got) return got.state === 'failed' ? { ok: false, reason: got.reason || 'failed', state: 'failed' } : { ok: true, state: got.state };
  if (gone) return { ok: false, reason: 'sender-offline' };
  // The approval may still be live: the sender can take it for up to 10 minutes, then it ends by itself and the card can be tapped again.
  return { ok: false, reason: 'unsure', state: 'approved', msg: 'It may still go out. Do not send it by hand yet.' };
}
// A step by the sender on one approved card. step(card, now) -> { code, body, card? }. A read that is a moment behind the write before it
// shows no mark yet, so an answer marked "early" is tried again twice before it stands.
async function step(f, req, body, fn, strict) {
  if (!ingestOk(req)) return { code: 401, body: { ok: false, reason: 'unauthorized' } };
  const id = body && body.id, aid = body && body.aid, no = { code: 403, body: { ok: false, reason: 'not-approved' }, early: true };
  if (!isId(id) || !isAid(aid)) return no;
  for (let n = 0; ; n++) {
    let r = no;
    const w = await inbox.change(f, (list) => { r = no; return swap(list, id, (x) => { if (!x.approval || x.approval.aid !== aid) return null; r = fn(x, Date.now(), list); return r.card || null; }); }, strict);
    if (!w.ok) return { code: 503, body: { ok: false, reason: w.reason } };
    if (!r.early || n >= 2) return r;
    await wait(200 * (n + 1));
  }
}
// The sender takes the card. Once: the second one gets 409. The card is looked at again first, and a card that may no longer go is closed as "failed".
async function claim(f, req, body) {
  const r = await step(f, req, body, (x, now, list) => {
    const a = x.approval;
    if (a.state !== 'approved') return { code: 409, body: { ok: false, reason: 'already-claimed' } };
    if (!(now - a.at < TTL)) return { code: 403, body: { ok: false, reason: 'not-approved' } };
    const why = ROUTE_NO[x.route] || (boardStop(list, x) ? 'opted-out' : cardWhy(x, now));   // a stop that came in after the tap still wins
    if (why) return { code: 409, body: { ok: false, reason: why }, card: Object.assign({}, x, { needs: true, approval: Object.assign({}, a, { state: 'failed', reason: why }) }) };
    // A test card goes to the stand-in sender only, so it leaves without the contact and the thread: there is nobody to send it to.
    return { code: 200, body: { ok: true, card: { id: x.id, test: !!x.test, channel: x.channel, brand: x.brand, contactId: x.test ? '' : x.contactId, reply: x.reply, closesAt: closesOf(x), threadId: x.test ? '' : x.threadId || '' } },
      card: Object.assign({}, x, { approval: Object.assign({}, a, { state: 'claimed', claimedAt: now }) }) };
  }, true);
  return { code: r.code, body: r.body };
}
// The card a sender is holding right now, for the desk's last check. null when the mark is wrong, was never taken, or is over.
// stopped: true when the board holds a newer stop for this person. The desk knows the phone and the email from the CRM at that moment, so it
// asks once more with those: boardStop(await cards(f), Object.assign({}, card, { phone10, email })).
async function claimed(f, id, aid) {
  if (!isId(id) || !isAid(aid)) return null;
  for (let n = 0; ; n++) {
    const cur = await inbox.load(f), now = Date.now(), x = cur.list.find((y) => y.id === id);
    if (cur.state !== 'failed' && x && x.approval && x.approval.aid === aid && x.approval.state !== 'approved') return stateOf(x, now) === 'claimed' ? Object.assign(view(x, now, cur.list), { keys: x.keys || [], stopped: boardStop(cur.list, x) }) : null;
    if (n >= 2) return null;
    await wait(200 * (n + 1));
  }
}
// Every card on the board as it is stored, for boardStop(). null = the board did not load.
async function cards(f) { const cur = await inbox.load(f); return cur.state === 'failed' ? null : cur.list; }
// The sender's report. The first one stands; the same report again changes nothing. A late, true report still settles an "unsure" card.
async function sent(f, req, body) {
  let done = null;
  const r = await step(f, req, body, (x, now) => {
    const a = x.approval; done = null;
    if (a.state === 'sent' || a.state === 'failed') { done = x; return { code: 200, body: { ok: true, state: a.state, repeat: true } }; }
    if (a.state !== 'claimed') return { code: 409, body: { ok: false, reason: 'not-claimed' }, early: true };
    const standin = yes(body.standin), test = !!x.test;
    // A test may only end at the stand-in, and a real card the stand-in handled reached nobody. Either mix-up is shown, never called sent.
    // A test that ended well is done, but its card keeps sent: false, because nothing left.
    const good = yes(body.ok) && standin === test, reason = good ? '' : text(yes(body.ok) ? (test ? 'test-not-stand-in' : 'stand-in-only') : body.reason || 'send-failed', 80);
    const base = Object.assign({}, a, { state: good ? 'sent' : 'failed', sentAt: good ? now : 0, reason, standin, messageId: text(body.message_id, 80).replace(/[^A-Za-z0-9_.:=-]/g, '') });
    done = Object.assign({}, x, good ? { approval: base, sent: !standin, reviewed: true, verdict: x.verdict || 'clean' } : { approval: base, needs: true });
    return { code: 200, body: { ok: true, state: base.state }, card: done };
  });
  if (r.code === 200 && done && done.approval.state === 'sent' && done.verdict === 'clean') await count(f, done, 'clean');
  return { code: r.code, body: r.body };
}

// ---- Stage-B Graduation Meter -------------------------------------------------------------------------------
// One row per card, whatever happens to it: a second clean verdict adds nothing, a "Not right" replaces the row and starts that channel over.
// A test, a stand-in and a channel outside the seven never count. Ten in a row only means "ready for a yes". It changes no lock.
async function count(f, card, verdict) {
  const group = GROUP(card.channel);
  if (card.test || (card.approval && card.approval.standin) || !METER.includes(group)) return { ok: true, changed: false };
  return meter.change(f, (list) => {
    const old = list.find((x) => x.id === card.id);
    if (old && (old.verdict === 'not-right' || verdict !== 'not-right')) return null;
    return [{ at: Date.now(), group, brand: card.brand, id: card.id, verdict }].concat(list.filter((x) => x.id !== card.id));
  });
}
function meterOf(list) {   // rows are newest first
  const out = {};
  for (const g of METER) { const rows = list.filter((x) => x.group === g), stop = rows.findIndex((x) => x.verdict === 'not-right'), n = stop < 0 ? rows.length : stop; out[g] = { n: Math.min(10, n), ready: n >= 10 }; }
  return out;
}

async function feed(f) {
  const [cur, met] = await Promise.all([inbox.load(f), meter.load(f)]), now = Date.now();
  // A list that could not be read is not an empty inbox. With nothing in memory either, the screen keeps what it had and asks again.
  const blind = (r) => r.state === 'failed' && !r.list.length;
  if (blind(cur)) return { ok: false, reason: 'store-unreadable', stored: false };
  // A 24-hour AI pause shows only while it is running. After its end time the card reads as a normal card again.
  const rank = (x) => (x.reviewed ? 2 : x.hot ? 0 : x.needs && x.kind !== 'gmail-draft' ? 1 : 2);
  const items = cur.list.map((x) => view(x, now, cur.list)).sort((a, b) => rank(a) - rank(b) || b.at - a.at);
  // quiet: they asked us to stop, so there is no reply waiting on the card. It is counted by itself, not as a staged reply.
  const quiet = (x) => STOPPED(x) && !x.reply, open = items.filter((x) => !x.reviewed), channels = { sms: 0, ig: 0, fb: 0, whatsapp: 0, tiktok: 0, form: 0, gmail: 0, other: 0 };
  for (const x of open) channels[GROUP(x.channel)]++;
  return { ok: true, stored: cur.stored, lock: STAGE_LOCK, mode: 'STAGE LOCK ON · 0 AUTO-SENDS', items, channels, meter: blind(met) ? null : meterOf(met.list),
    counts: { needs: open.filter((x) => x.needs && x.kind !== 'gmail-draft').length, staged: open.filter((x) => x.kind === 'staged-reply' && !x.needs && !quiet(x)).length, stopped: open.filter((x) => !x.needs && quiet(x)).length,
      gmail: open.filter((x) => x.kind === 'gmail-draft').length, paused: open.filter((x) => x.pausedUntil > 0).length,
      unknown: open.filter((x) => x.channel === 'UNKNOWN').length, hot: open.filter((x) => x.hot).length } };
}
async function review(f, body) {
  const id = String((body && body.id) || ''), action = String((body && body.action) || 'reviewed');
  if (!['reviewed', 'unreviewed', 'not-right', 'sent-by-hand', 'clear-test'].includes(action)) return { ok: false, reason: 'bad-action' };
  let hit = false, vote = null;
  const w = await inbox.change(f, (list) => {
    hit = false; vote = null;
    if (action === 'clear-test') { const keep = list.filter((x) => !x.test); hit = keep.length !== list.length; return hit ? keep : null; }
    return swap(list, id, (x) => {
      hit = true;
      if (action === 'reviewed' || action === 'unreviewed') return Object.assign({}, x, { reviewed: action === 'reviewed' });
      // A verdict. "Not right" always stands. Both also take back an approval the sender has not picked up yet, so nothing goes out twice.
      const verdict = action === 'not-right' ? 'not-right' : x.verdict || (x.reply ? 'clean' : '');
      return (vote = Object.assign({}, x, { reviewed: true, verdict, approval: x.approval && x.approval.state === 'approved' ? null : x.approval || null }));
    });
  });
  if (!w.ok) return { ok: false, reason: w.reason };
  if (!hit) return { ok: false, reason: 'not-found' };
  if (vote && vote.verdict) await count(f, vote, vote.verdict);
  return vote ? { ok: true, stored: w.stored, verdict: vote.verdict } : { ok: true, stored: w.stored };
}

module.exports = { ingest, addCard, feed, review, approve, claim, claimed, sent, cards, boardStop, whyText, tripText, isTest, clean, sendable, finalWords, ingestOk, limit, channelOf, brandOf, pauseEnd, CHANNELS, LABEL, GROUP, STAGE_LOCK, MAX, _store,
  _reset: () => { inbox._reset(); meter._reset(); hits.clear(); } };
