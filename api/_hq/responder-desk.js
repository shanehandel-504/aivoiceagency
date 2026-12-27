// api/_hq/responder-desk.js · the stages the reply automation calls (Dec 21 2026). Plain Node, no packages. Served only through
// POST /api/hq?op=responder-desk with the feed secret. The automation listens, waits, reads the CRM and saves notes. Every rule and every
// word check runs here, from git: one tested copy, and one commit to roll back.
//
//   read     { raw, vars?, capped?, stop?, stop_done? }             -> what the webhook answers, the message in one clean shape, a stop row when asked to stop
//   settle   { msg, rows, run, now? }                               -> one answer per burst: only the newest message goes on
//   brief    { msg, settled, contact, messages, calls, pages, trips, stops, client, vars, stop_done? } -> does the model write, and with which words
//   final    { msg, ctx, modelText, modelState, thread_url, stop_done? } -> decides, checks every word, saves the card. It never sends
//   presend  { id, aid, contact, stops, vars }                      -> the sender's last look, and the exact message to post
//   mail, mail-final                                                -> api/_hq/mail-desk.js
//
// A stop (Dec 22 2026): the automation finds the plain word STOP by itself and saves it before it calls us. We find every other clear way to say it
// and hand back the row to save. stop_done is what really happened: { row, dnd, done, contact_key, phone10, email }. The note says only that.
//
// It answers { code, body }. Nobody's words are ever logged or put in an error. It has no way to send anything: the only things it
// touches are the private card store (through inbox.js) and, if the token helper is missing, our own /api/callback.
'use strict';

const BRAIN = require('../../assets/data/site-brain-2027.json');
// The site's answers, with the few developer words turned into owner words, so no draft repeats them. Both desks use this one list.
const plainWords = (s) => String(s).replace(/\bform webhook triggers\b/gi, 'form tells').replace(/\bwebhook\b/gi, 'software link').replace(/\bwebhooks\b/gi, 'software links');
const plainBrain = (pairs) => (Array.isArray(pairs) ? pairs : []).map((p) => (p && /webhook/i.test(p.a + ' ' + p.q) ? Object.assign({}, p, { a: plainWords(p.a), q: plainWords(p.q) }) : p));
const PAIRS = plainBrain(BRAIN.pairs);
const MAX_BYTES = 200000, DAY = 24 * 3600 * 1000, FIVE_YEARS = 5 * 366 * DAY;

// ---- odd shapes in, plain values out ------------------------------------------------------------------------
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const obj = (v) => (isObj(v) ? v : {});
const str = (v, n) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '').replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim().slice(0, n);
const p10 = (v) => { const d = String(v == null ? '' : v).replace(/\D/g, ''); return d.length >= 10 ? d.slice(-10) : ''; };
const mail = (v) => { const e = str(v, 160).toLowerCase(); return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) ? e : ''; };
const splitList = (v) => (Array.isArray(v) ? v : String(v == null ? '' : v).split(/[\s,;|]+/)).map((x) => str(x, 60)).filter(Boolean);
function ms(v) {   // ms, seconds or an ISO date
  if (v == null || v === '' || typeof v === 'boolean') return 0;
  let n = typeof v === 'number' ? v : /^\d+(\.\d+)?$/.test(String(v).trim()) ? Number(v) : Date.parse(String(v));
  if (!isFinite(n) || n <= 0) return 0;
  return Math.round(n < 1e11 ? n * 1000 : n);
}
// A web answer from the automation is { statusCode, body }, sometimes as text, sometimes in a list. A failed read is "nothing", never a guess.
function open(v) {
  for (let i = 0; i < 4; i++) {
    if (typeof v === 'string') { const s = v.trim(); if (!/^[[{]/.test(s)) return null; try { v = JSON.parse(s); } catch (e) { return null; } continue; }
    if (isObj(v) && isObj(v.json) && Object.keys(v).every((k) => k === 'json' || k === 'pairedItem' || k === 'binary')) { v = v.json; continue; }
    if (isObj(v) && 'statusCode' in v) { if (Number(v.statusCode) >= 300) return null; v = v.body; continue; }
    break;
  }
  return v == null ? null : v;
}
function rowsOf(v) {   // table rows: a list, one row, a wrapped list or nothing. bad = the read itself failed
  const x = open(v), a = Array.isArray(x) ? x : isObj(x) ? (Array.isArray(x.rows) ? x.rows : Array.isArray(x.items) ? x.items : Array.isArray(x.data) ? x.data : [x]) : [];
  const rows = a.map(open).filter(isObj);
  return { rows: rows.filter((r) => Object.keys(r).length && !r.error), bad: !(Array.isArray(x) || isObj(x)) || rows.some((r) => !!r.error) };
}
function contactOf(v) {
  let x = open(v); if (Array.isArray(x)) x = open(x[0]);
  const c = isObj(x) && isObj(x.contact) ? x.contact : x;
  return isObj(c) && str(c.id, 40) ? c : null;
}
function messagesOf(v) {
  let x = open(v);
  for (let i = 0; i < 3 && isObj(x); i++) x = x.messages;
  return Array.isArray(x) ? x.map(open).filter(isObj) : [];
}
// { json text } or object from a ticket column. The page itself (html) and the recording are never read.
const ticket = (r) => { const t = open(r && r.ticket_json); return isObj(t) ? t : {}; };
const money = (v) => { const s = String(v == null ? '' : v).replace(/[$,\s]/g, ''); return /^\d+(\.\d{1,2})?$/.test(s) && Number(s) > 0 ? Number(s) : 0; };
const yes = (v) => v === true || /^(true|yes|1|booked)$/i.test(String(v == null ? '' : v).trim());

// A test flag is true, "true", 1, "1" or "yes", depending on who sends it. Only a plain no (or nothing) is real: when unsure, it is a test.
const isTest = (v) => !(v == null || v === false || v === 0 || /^\s*(?:false|0|no|n|off)?\s*$/i.test(String(v)));
const msgIn = (...parts) => { const m = Object.assign({}, ...parts.map(obj)); m.test = isTest(m.test); return m; };

// ---- who is this, and may we write to them ------------------------------------------------------------------
// The CRM keeps one switch for everything and one per channel. "permanent" is as good as "active".
const DND_KEYS = { SMS: ['sms'], WHATSAPP: ['whatsapp'], IG_DM: ['ig', 'instagram', 'fb'], IG_COMMENT: ['ig', 'instagram', 'fb'], FB_DM: ['fb', 'facebook'], FB_COMMENT: ['fb', 'facebook'],
  TIKTOK_DM: ['tiktok'], GBP: ['gmb', 'gbp'], EMAIL: ['email'] };
function dndOn(contact, channel) {
  const c = obj(contact); if (c.dnd === true || c.dnd === 'true') return true;
  const s = obj(c.dndSettings), want = DND_KEYS[channel] || [];
  return Object.keys(s).some((k) => { const st = isObj(s[k]) ? s[k].status : s[k]; return (want.includes(k.toLowerCase()) || k.toLowerCase() === 'all') && (st === true || /^(active|permanent)$/i.test(String(st || ''))); });
}
// A form came by phone or by email. The channel that counts is the one a reply would use.
const viaOf = (channel, phone) => (channel === 'FORM' ? (phone ? 'SMS' : 'EMAIL') : channel);
// The newest opt-out that belongs to this person. Blank cells and the word "none" never match anybody. Any brand counts, and so does a row with no date.
// A row a test left behind counts for tests only: "ZZ-TEST STOP" from a phone never silences the real person who has it.
function optedOut(rows, who, now) {
  const keys = [who.contactId && 'c:' + who.contactId, who.phone && 'p:' + who.phone, who.email && 'e:' + who.email].filter(Boolean); let at = 0;
  for (const r of rows) {
    if (yes(r.test) && who.test !== true) continue;
    const mine = (who.phone && p10(r.phone10) === who.phone) || (who.email && mail(r.email) === who.email) || keys.includes(str(r.contact_key, 200).toLowerCase()) || keys.includes(str(r.contact_key, 200));
    const t = ms(r.at) || now; if (mine && now - t < FIVE_YEARS && t > at) at = t;
  }
  return at;
}
// The stop list as the table step hands it over, or null when that was not a real read. A step that fails passes on whatever it was given, so only
// an empty list, the one empty item an empty read makes, or rows that have the stop list's own columns count. An error page is never "no opt-out".
function stopList(v) {
  if (!Array.isArray(v)) return null;
  if (v.length === 1 && isObj(v[0]) && !Object.keys(v[0]).length) return [];
  return v.every((r) => isObj(r) && !r.error && ('contact_key' in r || 'phone10' in r || ('email' in r && ('at' in r || 'reason' in r)))) ? v : null;
}

// ---- asked to stop ------------------------------------------------------------------------------------------
// The rules own the words (isStop). A plain opt-out in any wording is a stop. An unclear one is held for a person by the rules, never here.
const saysStop = (C, msg) => { const t = str(msg.text, 4000); return !!t && (typeof C.isStop === 'function' ? C.isStop(t) === true : typeof C.command === 'function' ? C.command(msg) === 'stop' : obj(C.precheck && C.precheck(msg, { now: Date.now() })).route === 'stop'); };
// A message known to be a stop goes to the rules as the one word they never miss. What the person really wrote stays on the card.
const asStop = (msg) => (msg.stop === true ? Object.assign({}, msg, { said: str(msg.said, 4000) || str(msg.rawText, 4000) || str(msg.text, 4000), text: 'STOP', rawText: '' }) : msg);
// True when the stop is saved and, for a real contact in the CRM, Do Not Disturb is on.
const held = (d, msg) => obj(d).row === true && (msg.test || !msg.contactId || obj(d).dnd === true);

// ---- 1 · read -----------------------------------------------------------------------------------------------
function read(b, C) {
  const from = obj(open(b.raw)), raw = isObj(from.body) ? from.body : from, msg = C.normalize(from), v = obj(b.vars), now = ms(b.now) || Date.now(), ours = splitList(v.ours).map(p10).filter(Boolean), owner = str(v.owner, 40);
  msg.test = isTest(msg.test) || isTest(raw.test) || isTest(obj(raw.customData).test);
  const phone = msg.phone10 || p10(msg.from);
  const skipped = msg.outbound ? 'outbound' : msg.personalProfile ? 'personal-profile' : owner && msg.contactId === owner ? 'owner-record' : phone && ours.includes(phone) ? 'our-number'
    : !str(msg.text, 10) ? 'empty' : '';
  const human = !skipped || skipped === 'empty';
  // A stop is looked at first. It is never "busy" and never waits: the row goes back now, unless the automation has saved it already.
  const stop = !skipped && (b.stop === true || saysStop(C, msg)); if (stop) msg.stop = true;
  const more = { stop, stop_row: stop && !held(b.stop_done, msg) ? stopRow({}, msg, now) : null };
  // Too many in an hour: the drips were already stopped, but no draft is made. The caller hears "busy" and may try again.
  if (b.capped === true && !skipped && !stop) return { ok: true, status: 429, body: { ok: false, error: 'busy' }, go: false, human, msg, skipped: 'busy', ...more };
  // A channel nobody can name is refused at the door (422) and still kept: a person sees the card.
  if (!skipped && msg.channel === 'UNKNOWN') return { ok: true, status: 422, body: { ok: false, error: 'unknown_channel' }, go: true, human, msg, skipped: null, ...more };
  return { ok: true, status: 200, body: skipped ? { ok: true, skipped } : { ok: true }, go: !skipped, human, msg, skipped: skipped || null, ...more };
}

// ---- 2 · settle ---------------------------------------------------------------------------------------------
function settle(b, C) {
  const msg = msgIn(b.msg), run = str(b.run, 60), now = ms(b.now) || Date.now(), test = msg.test;
  // Two strangers with no name, number or email must never be joined: each run is its own person.
  const key = !msg.contactKey || msg.contactKey === 'none' ? 'anon:' + run : String(msg.contactKey);
  // A test never joins or pauses a real talk, and a real message never joins a test.
  const rows = rowsOf(b.rows).rows.filter((r) => (!r.contact_key || String(r.contact_key) === key) && yes(r.test) === test).map((r) => Object.assign({}, r, { run: String(r.run == null ? '' : r.run), at_ms: ms(r.at_ms), until_ms: ms(r.until_ms) }));
  const said = rows.filter((r) => r.kind !== 'pause'), mine = said.some((r) => r.run === run);
  const out = mine ? obj(C.chainOf(said, run, now)) : { answer: true, text: msg.text, parts: 1, loop: false };   // our own row is missing: answer it as it is, never lose it
  let text = str(out.text, 4000) || String(msg.text || ''); const full = Object.assign({}, msg, { text });
  // "wait" then "STOP" is a stop: every message of the burst is read on its own, then the whole of it. A lone stop line in the middle of one is not one.
  const stop = msg.stop === true || (out.answer === true && [text].concat(said.map((r) => str(r.text, 4000)).filter((t) => t && ('\n' + text + '\n').includes('\n' + t + '\n'))).some((t) => saysStop(C, Object.assign({}, msg, { text: t }))));
  if (Number(out.parts) > 1 || stop) full.rawText = (test && !/^ZZ-TEST/.test(text) ? 'ZZ-TEST ' : '') + text;
  if (stop) { full.stop = true; full.said = full.rawText; full.text = 'STOP'; }
  return { ok: true, answer: out.answer === true, msg: full, parts: Math.max(1, Number(out.parts) || 1), loop: out.loop === true, pausedUntil: ms(C.pauseFrom(rows.filter((r) => r.kind === 'pause'), now)) };
}

// ---- 3 · brief ----------------------------------------------------------------------------------------------
async function pageCtx(token, f, now) {   // what the visitor tapped on our page, only from a token we signed ourselves
  if (!/^v1\./.test(token || '')) return null;
  let T = null; try { T = require('../callback.js')._tokens; } catch (e) { T = null; }
  if (T && typeof T.unsign === 'function') { const c = T.unsign(token); return c && !(Number(c.x) > 0 && now > Number(c.x)) ? { brand: str(c.b, 10), chip: str(c.c, 40) } : null; }
  if (typeof f !== 'function') return null;
  const c = new AbortController(), t = setTimeout(() => c.abort(), 5000);
  try { const r = await f('https://aivoiceagency.ai/api/callback?ctx=' + encodeURIComponent(token), { signal: c.signal }); const j = r.ok ? obj(obj(await r.json()).ctx) : null; return j ? { brand: str(j.brand, 10), chip: str(j.selected_chip, 40) } : null; }
  catch (e) { return null; } finally { clearTimeout(t); }
}
// A sheet that names another number is not ours to read, not even its price.
const ownSheet = (phone) => (r) => { const p = p10(r.caller_phone); return !p || p === phone; };
// The last call: the trip sheet and the after-call page hold the summary, the call log holds "booked". Newest first.
function lastCall(phone, calls, pages, trips) {
  for (const r of trips.concat(pages)) {
    const t = ticket(r), s = obj(t.summary), asked = str(s.asked, 200), happened = str(s.happened, 240), booked = str(t.booking_status, 20) || (yes(t.booked) ? 'booked' : '');
    if (asked || happened || booked) return { asked, happened, booking_status: booked, at: ms(r.call_end_ms) || ms(r.call_start_ms) || ms(r.created_at) || null };
  }
  const c = calls[0]; if (!c) return null;
  const when = str(c.booked_words, 80) || str(c.booked_slot, 80), booked = yes(c.booked) || (!!when && !/^(false|no|0)$/i.test(str(c.booked, 10)));
  return { asked: '', happened: booked ? 'Booked' + (when ? ' ' + when : '') : '', booking_status: booked ? 'booked' : '', at: ms(c.booked_at) || ms(c.updated_at) || null };
}
async function brief(b, C, deps) {
  const s = obj(b.settled), msg = asStop(msgIn(b.msg, s.msg)), v = obj(b.vars), now = ms(b.now) || Date.now(), gaps = [];
  const contact = contactOf(b.contact), calls = rowsOf(b.calls), pages = rowsOf(b.pages), stops = stopList(b.stops), clients = rowsOf(b.client);
  if (msg.contactId && (!contact || contact.id !== msg.contactId)) gaps.push('contact');
  const who = contact && (!msg.contactId || contact.id === msg.contactId) ? contact : {};
  if (!stops) gaps.push('stop list');
  // Fill in what the message did not carry, so opt-outs are matched on the real number and email.
  const phone = msg.phone10 || p10(msg.from) || p10(who.phone), email = mail(msg.email) || mail(who.email);
  const fill = { phone10: phone, email, from: str(msg.from, 120) || str(who.phone, 40) || email };
  const trips = rowsOf(b.trips).rows.filter(ownSheet(phone)), ours = splitList(v.ours).map(p10).filter(Boolean), owner = str(v.owner, 40), tags = (Array.isArray(who.tags) ? who.tags : []).map((t) => str(t, 60)).filter(Boolean).slice(0, 30);
  const page = await pageCtx(msg.ctxId, deps.f, now);
  const field = v.pausedField && (Array.isArray(who.customFields) ? who.customFields : []).find((x) => isObj(x) && x.id === v.pausedField);
  const pauseCap = (x) => (typeof C.pauseEnd === 'function' ? ms(C.pauseEnd(ms(x), now)) : Math.min(ms(x), now + DAY));
  const client = clients.rows.find((r) => /^active$/i.test(str(r.status, 20)) && (!r.ghl_contact_id || r.ghl_contact_id === msg.contactId) && (yes(r.test) ? msg.test === true : true));
  const history = messagesOf(b.messages).filter((m) => str(m.body, 10) && str(m.body, 4000) !== str(msg.text, 4000))
    .sort((x, y) => ms(x.dateAdded) - ms(y.dateAdded)).slice(-8).map((m) => (/^out/i.test(str(m.direction, 12)) ? 'Us: ' : 'Them: ') + (C.redact ? C.redact(str(m.body, 300)) : str(m.body, 300)).replace(/\s+/g, ' '));
  const quote = trips.map((r) => obj(ticket(r).quote)).map((q) => money(q.total)).find(Boolean);
  // Small, clean and safe to pass through the automation: flags instead of our own numbers, no page html, no recording, no stop list.
  const ctx = { fill, tags, source: str(who.source, 80), history, quotes: quote ? [quote] : [], call: lastCall(phone, calls.rows, pages.rows, trips),
    chip: page && page.chip ? page.chip : '', contactName: str(who.contactName || who.name || [who.firstName, who.lastName].filter(Boolean).join(' '), 60),
    isOwner: !!(owner && msg.contactId === owner), isOurs: [p10(msg.from), msg.phone10, p10(who.phone)].some((p) => p && ours.includes(p)),
    optedOut: optedOut(stops || [], { contactId: msg.contactId, phone, email, test: msg.test }, now), dnd: dndOn(who, viaOf(msg.channel, phone)), activeClient: !!client,
    loop: s.loop === true, parts: Math.max(1, Number(s.parts) || 1), pausedUntil: Math.max(ms(s.pausedUntil), pauseCap(msg.pausedUntil), field ? pauseCap(field.value !== undefined ? field.value : field.fieldValue) : 0), gaps };
  if (!msg.brandKnown) {
    if (page && ['ava', 'aic', 'ai100x'].includes(page.brand)) { fill.brand = page.brand; fill.brandKnown = true; }
    else if (C.brandFrom) fill.brand = C.brandFrom(msg, { tags, source: ctx.source });
  }
  const m = fillIn(msg, ctx), cc = coreCtx(m, ctx, { now, modelOn: v.modelOn !== false && v.modelOn !== 'false' }), ask = C.wantsModel(m, cc) === true, w = ask ? obj(C.brief(m, cc)) : {};
  // A stop once more, now with the phone and email the CRM has. A row that lacks one of them is saved again with both.
  const stop = !ctx.isOwner && !ctx.isOurs && (msg.stop === true || saysStop(C, m)), d = obj(b.stop_done), full = stop ? stopRow({}, m, now) : null, more = !!full && ((!!full.phone10 && p10(d.phone10) !== full.phone10) || (!!full.email && mail(d.email) !== full.email));
  return { ok: true, ask: ask && !stop && !!w.system && !!w.user, system: w.system || '', user: w.user || '', ctx, stop, stop_row: stop && (more || !held(d, m)) ? full : null };
}
// The same two helpers run in brief and in final, so the rules see the same person both times.
const fillIn = (msg, ctx) => { const f = obj(ctx.fill), m = Object.assign({}, msg); for (const k of ['brand', 'brandKnown', 'phone10', 'email', 'from']) if (f[k]) m[k] = f[k]; return m; };
function coreCtx(msg, x, more) {
  return Object.assign({ brain: PAIRS, ourNumbers: x.isOurs ? [msg.phone10 || msg.from, msg.from] : [], ownerContactId: x.isOwner ? msg.contactId : '', tags: x.tags || [], source: x.source || '', history: x.history || [],
    quotes: x.quotes || [], stopRows: ms(x.optedOut) ? [{ phone10: msg.phone10 || '', email: msg.email || '', contact_key: msg.contactKey || '', at: new Date(ms(x.optedOut)).toISOString() }] : [], dnd: x.dnd === true || ms(x.optedOut) > 0, activeClient: x.activeClient === true,
    call: isObj(x.call) ? x.call : null, chip: x.chip || '', contactName: x.contactName || '', loop: x.loop === true, parts: Number(x.parts) || 1, pausedUntil: ms(x.pausedUntil), stageMode: true }, more);
}

// ---- 4 · final ----------------------------------------------------------------------------------------------
function stopRow(r, msg, now) {   // the shape the drip list reads: lower case channel, p: or e: key, and a blank cell is blank, never the word "none"
  const phone = p10(r.phone10) || msg.phone10 || '', email = mail(r.email) || mail(msg.email);
  if (!phone && !email && !msg.contactId) return null;
  return { contact_key: phone ? 'p:' + phone : email ? 'e:' + email : 'c:' + msg.contactId, phone10: phone, email, channel: viaOf(msg.channel, phone) === 'EMAIL' ? 'email' : 'sms', reason: 'STOP', brand: msg.brand || 'ava', at: new Date(now).toISOString(), test: msg.test === true };
}
async function final(b, C, deps) {
  const x = obj(open(b.ctx)), msg = fillIn(asStop(msgIn(b.msg)), x), now = ms(b.now) || Date.now(), words = typeof b.modelText === 'string' ? b.modelText.slice(0, 6000) : '';
  const state = ['ok', 'off', 'error'].includes(b.modelState) ? b.modelState : words.trim() ? 'ok' : 'off', url = str(b.thread_url, 400);
  const ctx = coreCtx(msg, x, { now, modelText: state === 'ok' ? words : '', modelState: state }), gaps = (Array.isArray(x.gaps) ? x.gaps : []).map((g) => str(g, 30)).filter(Boolean);
  const plan = C.finish(C.decide(msg, ctx), now, { threadUrl: url, thread_url: url, msg, ctx }), feed = isObj(plan.hq_feed) ? plan.hq_feed : null;
  const dnd = plan.dnd === true || plan.route === 'stop', done = obj(b.stop_done), missed = dnd && !held(done, msg);
  // The words about a stop are written from what really happened, never from what was asked for.
  const stopNote = !dnd ? '' : (missed ? 'STOP received. ' + (done.row === true ? 'They are on our stop list. ' : 'It could not be saved on our stop list. Please add them by hand. ') + (msg.test || !msg.contactId ? '' : done.dnd === true ? 'Do Not Disturb is on. ' : 'Do Not Disturb could not be turned on. Please turn it on by hand now. ') + 'No reply was written.' : '');
  if (feed) { if (!feed.thread_url && url) feed.thread_url = url; feed.test = msg.test; feed.sent = false; if (dnd && msg.said) feed.inbound = (msg.test && !/^ZZ-TEST/i.test(msg.said) ? 'ZZ-TEST ' : '') + msg.said.slice(0, 780); if (missed) { feed.needs_shane = true; feed.owner_alert = stopNote; } }
  let kept = null; if (feed) { try { kept = await deps.inbox.addCard(deps.f, feed); } catch (e) { kept = null; } }
  const saved = !!(kept && kept.ok === true && kept.stored !== false && !kept.dropped), lost = !!feed && !saved;
  const tags = (Array.isArray(plan.tags) ? plan.tags : []).map((t) => str(t, 60)).filter(Boolean); if ((lost || missed || (kept && kept.pushed && !dnd)) && !tags.includes('needs-shane-now')) tags.push('needs-shane-now');
  // A card that could not be saved is never silent: the note says so and the contact is tagged for a person.
  const note = [stopNote || str(plan.note, 4000), lost ? 'The /hq/ card was not saved. Please read this note instead.' : '', gaps.length ? 'Not checked (the read failed): ' + gaps.join(', ') + '.' : '', kept && kept.pushed ? 'The /hq/ Inbox is full, so an older open card was pushed out. Please mark finished cards reviewed.' : ''];
  const until = ms(plan.pause_until);
  return { ok: true, route: str(plan.route, 40), needs_shane: plan.needs_shane === true || !!(feed && feed.needs_shane === true) || lost || missed, hot: plan.hot === true, dnd, stop_row: dnd ? stopRow(obj(plan.stopRow || plan.stop_row), msg, now) : null,
    pause_until: until > now && until > ms(x.pausedUntil) ? until : null, note: note[0] || lost || (kept && kept.pushed) ? note.filter(Boolean).join('\n') : null, tags: tags.slice(0, 8), saved, card_id: (kept && str(kept.id, 40)) || null,
    // Why a card was not saved, in the store's own word (store-busy, store-unwritable, store-unreadable, dropped, not-stored), so a run shows it without a guess.
    save_reason: !lost ? null : !kept ? 'card-error' : str(kept.reason, 40) || (kept.dropped ? 'dropped' : kept.stored === false ? 'not-stored' : 'unknown') };
}

// ---- 5 · presend (the sender's last look) -------------------------------------------------------------------
const TYPE = { SMS: 'SMS', WHATSAPP: 'WhatsApp', IG_DM: 'IG', FB_DM: 'FB', TIKTOK_DM: 'TIKTOK', EMAIL: 'Email' };
const html = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/\r?\n/g, '<br>');
async function presend(b, C, deps) {
  const no = (reason) => ({ ok: true, payload: null, reason }), v = obj(b.vars), now = Date.now();   // the clock is ours: a caller cannot hold a window open
  const card = await deps.inbox.claimed(deps.f, str(b.id, 40), str(b.aid, 40));
  if (!card) return no('not-claimed');
  if (card.verdict) return no(card.verdict === 'not-right' ? 'not-right' : 'sent-by-hand');   // the owner's last tap wins, even after the sender took the card
  if (card.test !== false) return no('test-card');   // a test, or a card that does not say, never gets a real message
  const c = contactOf(b.contact), owner = str(v.owner, 40), ours = splitList(v.ours).map(p10).filter(Boolean);
  if (!c || !card.contactId || c.id !== card.contactId) return no('contact-missing');
  if (!owner || !ours.length) return no('guard-not-set');   // without these two we cannot tell the owner from a customer, so nothing goes
  const phone = p10(c.phone), email = mail(c.email), via = viaOf(card.channel, phone), type = TYPE[via];
  if (c.id === owner) return no('owner-record');
  if (phone && ours.includes(phone)) return no('our-number');
  if (!type) return no('not-sendable');
  if (dndOn(c, via)) return no('opted-out');
  const stops = stopList(b.stops); if (!stops) return no('stop-check-failed');
  if (optedOut(stops, { contactId: c.id, phone, email, test: card.test === true }, now)) return no('opted-out');
  // The board is the third guard: a stop card that came after this one, for the same contact, phone or email. A board that does not load is a no.
  if (card.stopped === true || (typeof deps.inbox.boardStop === 'function' && deps.inbox.boardStop(await deps.inbox.cards(deps.f).catch(() => null), Object.assign({}, card, { phone10: phone, email })))) return no('opted-out');
  const closes = ms(card.closesAt); if (closes ? closes <= now : ['WHATSAPP', 'IG_DM', 'FB_DM', 'TIKTOK_DM'].includes(via)) return no('window-closed');
  const text = String(card.reply == null ? '' : card.reply).trim(); if (!text) return no('empty');
  const look = typeof deps.inbox.finalWords === 'function' ? deps.inbox.finalWords(text, card.brand) : C.finalOk(text, { channel: card.channel, brand: card.brand }, {});
  if (!(look === true || (isObj(look) && look.ok === true))) return no('words');
  if (type === 'Email') return email ? { ok: true, payload: { type, contactId: c.id, html: html(text), subject: 'Re: your question' }, reason: null } : no('no-email');
  const payload = { type, contactId: c.id, message: text };
  if (type === 'SMS') {
    if (!phone) return no('no-phone');
    const from = p10(card.brand === 'aic' ? v.from_aic : v.from_ava); if (!from) return no('no-from-number');
    payload.fromNumber = '+1' + from;
  }
  return { ok: true, payload, reason: null };
}

// ---- the door -----------------------------------------------------------------------------------------------
const STAGES = { read, settle, brief, final, presend };
async function handle(req, body, given) {
  const deps = Object.assign({ f: globalThis.fetch }, given), b = obj(body), stage = str(b.stage, 20), no = (code, error) => ({ code, body: { ok: false, error } });
  if (!deps.inbox) deps.inbox = require('./inbox.js');
  if (!deps.inbox.ingestOk(req || {})) return no(401, 'unauthorized');
  // The door in index.js holds the rate cap and the first size check. A body the host has already parsed skips that check, so it is measured here.
  let size = 0; try { size = Buffer.byteLength(JSON.stringify(b)); } catch (e) { return no(400, 'bad-body'); }
  if (size > MAX_BYTES) return no(413, 'too-big');
  try {
    if (stage === 'mail' || stage === 'mail-final') {
      let M = deps.mail; if (!M) try { M = require('./mail-desk.js'); } catch (e) { if (e && e.code === 'MODULE_NOT_FOUND' && /mail-desk/.test(String(e.message).split('\n')[0])) return no(501, 'mail-not-built'); throw e; }
      const r = await M.handle(stage, b, deps); return isObj(r) && Number(r.code) && 'body' in r ? r : { code: 200, body: r };
    }
    if (!Object.prototype.hasOwnProperty.call(STAGES, stage)) return no(400, 'unknown-stage');
    return { code: 200, body: await STAGES[stage](b, deps.core || require('./responder-core.js'), deps) };
  } catch (e) { return { code: 500, body: { ok: false, error: 'desk-error', stage } }; }   // never the error text: it could hold a customer's words
}

module.exports = { handle, dndOn, optedOut, contactOf, messagesOf, rowsOf, lastCall, stopList, isTest, plainBrain };
