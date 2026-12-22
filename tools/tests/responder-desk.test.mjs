// node --test tools/tests/responder-desk.test.mjs · Dec 21 2026 · the desk stages and the two automation files, all offline.
// No network and no sends: every web call goes to a small stand-in, every table is a list in memory, every phone is 414-555-01xx.
import test from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module'; import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url); const R = (p) => require('../../' + p);
process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_TESTSTORE_abcdef'; process.env.HQ_FEED_SECRET = 'test-only-secret-000000000000';
const SECRET = process.env.HQ_FEED_SECRET, REQ = { headers: { authorization: 'Bearer ' + SECRET } }, DAY = 86400000;
const D = R('api/_hq/responder-desk.js'), REAL = R('api/_hq/responder-core.js'), INBOX = R('api/_hq/inbox.js');
const NEED = ['normalize', 'brandFrom', 'chainOf', 'pauseFrom', 'precheck', 'brief', 'wantsModel', 'decide', 'finish', 'redact', 'pauseEnd'], realReady = NEED.every((k) => typeof REAL[k] === 'function');
const inboxReady = ['addCard', 'claimed', 'approve', 'claim', 'sent', 'finalWords'].every((k) => typeof INBOX[k] === 'function');

// ---- a small stand-in for the rules, so the desk is tested on its own ---------------------------------------
const T10 = (v) => { const d = String(v || '').replace(/\D/g, ''); return d.length >= 10 ? d.slice(-10) : ''; };
const FC = {
  pauseEnd: (v, at) => (v ? Math.min(Number(v), at + DAY) : 0), redact: (s) => String(s).replace(/(\+1 ?)?\(?\d{3}[)\-. ]*\d{3}[\-. ]*\d{4}/g, '[phone]').replace(/[^\s@]+@[^\s@]+\.\w+/g, '[email]'),
  normalize(b) { b = b.body && typeof b.body === 'object' ? b.body : b; const id = b.contact_id || b.contactId || '', p = T10(b.e164_phone || b.phone), e = String(b.email || '').toLowerCase(), raw = String(b.message_text || b.message || ''), t = /^ZZ-TEST/.test(raw);
    return { channel: { sms: 'SMS', ig_dm: 'IG_DM', email: 'EMAIL', web_form: 'FORM', whatsapp: 'WHATSAPP' }[b.channel] || 'UNKNOWN', brand: ['aic', 'ai100x'].includes(b.brand) ? b.brand : 'ava', brandKnown: ['ava', 'aic', 'ai100x'].includes(b.brand), contactId: id, from: b.e164_phone || b.phone || e, phone10: p, email: e,
      text: raw.replace(/^ZZ-TEST\s*/, ''), rawText: raw, callId: b.last_call_id || '', ctxId: b.ctx_id || '', outbound: b.direction === 'outbound', personalProfile: b.personal === true, pausedUntil: 0, receivedAt: Date.now(), test: t || b.test === true, contactKey: id ? 'c:' + id : p ? 'p:' + p : e ? 'e:' + e : 'none' }; },
  brandFrom: (m, c) => ((c.tags || []).includes('aichauffeur') ? 'aic' : 'ava'),
  chainOf(rows, run) { const s = rows.slice().sort((a, b) => a.at_ms - b.at_ms || String(a.run).localeCompare(String(b.run))), i = s.findIndex((r) => r.run === run); if (i < 0) return { answer: true, text: null, parts: 1, loop: false };
    if (s[i + 1] && s[i + 1].at_ms - s[i].at_ms < 3000 && s[i + 1].channel === s[i].channel) return { answer: false }; const parts = [s[i]]; for (let j = i - 1; j >= 0 && s[j + 1].at_ms - s[j].at_ms < 3000; j--) parts.unshift(s[j]);
    return { answer: true, text: parts.map((p) => p.text).join('\n'), parts: parts.length, loop: s.length > 6 }; },
  pauseFrom: (rows, now) => rows.reduce((m, r) => Math.max(m, Math.min(r.until_ms, now + DAY)), 0),
  precheck(m, c) { if (/^\s*stop\s*$/i.test(m.text)) return { route: 'stop', why: 'stop', dnd: true, needs_shane: false, stopRow: { contact_key: m.contactKey, phone10: m.phone10, email: m.email, channel: m.channel, reason: 'STOP', brand: m.brand, at: 'x', test: m.test } };
    if ((c.stopRows || []).length || c.dnd) return { route: 'suppressed', why: 'opted-out' }; if (m.channel === 'UNKNOWN') return { route: 'held', why: 'unknown-channel', needs_shane: true };
    if ((c.pausedUntil || 0) > c.now) return { route: 'paused', why: 'paused', needs_shane: true, pause_until: c.pausedUntil }; if (/invoice/i.test(m.text)) return { route: 'escalate', why: 'hot', hot: true, needs_shane: true, tags: ['needs-shane-now', 'needs shane — hot money', 'ai_paused_24h'], pause_until: c.now + DAY, reply: 'Got it. I flagged this for our founder.\nhttps://aivoiceagency.ai/book' }; return null; },
  wantsModel: (m, c) => !FC.precheck(m, c) && c.modelOn !== false, brief: (m, c) => ({ system: 'RULES', user: JSON.stringify({ channel: m.channel, brand: m.brand, customer_message: FC.redact(m.text), recent: c.history, call: c.call, chip: c.chip }) }),
  decide(m, c) { const p = FC.precheck(m, c) || { route: 'answer', why: c.modelText ? 'live-model' : 'rule', source: c.modelText ? 'live-model' : 'rule', reply: c.modelText || 'Pick a time for your AVA Discovery Call:\nhttps://aivoiceagency.ai/book' }; return Object.assign({ channel: m.channel, brand: m.brand, contactId: m.contactId, inbound: m.rawText || m.text, reply: null, tags: [], test: m.test }, p); },
  finish(p, now) { p.note = p.reply ? '[STAGED AI REPLY] · not sent\nReply: ' + p.reply : null; p.hq_feed = { feed: 'responder', kind: 'staged-reply', tag: '[STAGED AI REPLY]', at: new Date(now).toISOString(), brand: p.brand, channel: p.channel, contactId: p.contactId, route: p.route, why: p.why, inbound: p.inbound, reply: p.reply, needs_shane: !!p.needs_shane, hot: !!p.hot, source: p.source }; return p; },
  finalOk: () => true
};
const fakeInbox = (o = {}) => Object.assign({ cards: [], ingestOk: INBOX.ingestOk, addCard: async function (f, c) { this.cards.push(c); return { ok: true, id: '0123456789abcdef01', stored: true }; }, claimed: async () => null, finalWords: () => true }, o);
const noNet = async () => { throw new Error('no network in tests'); };
const go = async (stage, body, o = {}) => D.handle('req' in o ? o.req : REQ, Object.assign({ stage }, body), { f: o.f || noNet, inbox: o.inbox || fakeInbox(), core: o.core || FC, mail: o.mail });
const ok = async (stage, body, o) => { const r = await go(stage, body, o); assert.equal(r.code, 200, JSON.stringify(r)); assert.equal(r.body.ok, true); assert.deepEqual(JSON.parse(JSON.stringify(r.body)), r.body); return r.body; };
const raw = (o) => Object.assign({ channel: 'sms', brand: 'ava', contact_id: 'contactTest01', e164_phone: '+14145550123', message_text: 'What does it cost?', direction: 'inbound' }, o);
const msgOf = (o) => FC.normalize(raw(o)), VARS = { ours: '+14145550100, 4145550101', owner: 'ownerRecord01' };

// ---- the door -----------------------------------------------------------------------------------------------
test('door · no secret, a wrong stage, a huge body and a crash all answer plainly and never repeat what a person wrote', async () => {
  assert.equal((await go('read', { raw: raw() }, { req: { headers: {} } })).code, 401); assert.equal((await go('read', {}, { req: { headers: { authorization: 'Bearer ' + 'x'.repeat(30) } } })).code, 401); assert.equal((await go('read', {}, { req: null })).code, 401);
  assert.equal((await go('nope', {})).code, 400); assert.equal((await go('constructor', {})).code, 400); assert.equal((await go('__proto__', {})).code, 400); assert.equal((await go('read', { raw: { message_text: 'x'.repeat(200001) } })).code, 413);
  const r = await go('read', { raw: raw({ message_text: 'my private words' }) }, { core: { normalize(b) { throw new Error('bad: ' + b.message_text); } } }); assert.equal(r.code, 500); assert.equal(JSON.stringify(r).includes('private'), false); assert.deepEqual(r.body, { ok: false, error: 'desk-error', stage: 'read' });
});
test('mail stages go to the mail desk as they are', async () => {
  const seen = [], mail = { handle: async (s, b, d) => { seen.push([s, b.x, typeof d.f, typeof d.inbox.addCard]); return { code: 200, body: { ok: true, items: [] } }; } };
  assert.deepEqual(await go('mail', { x: 1 }, { mail }), { code: 200, body: { ok: true, items: [] } }); await go('mail-final', { x: 2 }, { mail }); assert.deepEqual(seen, [['mail', 1, 'function', 'function'], ['mail-final', 2, 'function', 'function']]);
  assert.deepEqual(await go('mail', {}, { mail: { handle: async () => ({ ok: true }) } }), { code: 200, body: { ok: true } });
  const real = await go('mail', { profile: 'x', items: [], drafted: {} }, { core: REAL }); assert.ok([200, 400, 501].includes(real.code), JSON.stringify(real));
});

// ---- read ---------------------------------------------------------------------------------------------------
test('read · a person goes on; our own echo, our numbers, the owner and an empty note do not', async () => {
  const r = await ok('read', { raw: raw(), vars: VARS }); assert.deepEqual([r.status, r.go, r.human, r.skipped, r.msg.channel, r.msg.contactKey], [200, true, true, null, 'SMS', 'c:contactTest01']); assert.deepEqual(r.body, { ok: true });
  for (const [o, why, human] of [[{ direction: 'outbound' }, 'outbound', false], [{ personal: true }, 'personal-profile', false], [{ contact_id: 'ownerRecord01' }, 'owner-record', false], [{ e164_phone: '(414) 555-0100' }, 'our-number', false], [{ message_text: '' }, 'empty', true]]) {
    const x = await ok('read', { raw: raw(o), vars: VARS }); assert.deepEqual([x.status, x.go, x.skipped, x.human], [200, false, why, human], why); }
  const u = await ok('read', { raw: raw({ channel: 'pigeon' }), vars: VARS }); assert.deepEqual([u.status, u.go, u.body.ok, u.body.error], [422, true, false, 'unknown_channel']);
  const b = await ok('read', { raw: raw(), vars: VARS, capped: true }); assert.deepEqual([b.status, b.go, b.body.error], [429, false, 'busy']);
  for (const odd of [null, undefined, 'hello', 7, []]) assert.equal((await ok('read', { raw: odd })).go, false);
});

// ---- settle -------------------------------------------------------------------------------------------------
const row = (o) => Object.assign({ contact_key: 'c:contactTest01', kind: 'in', channel: 'SMS', text: 'hi', at_ms: 1000000000000, until_ms: 0, run: '1', test: false }, o);
test('settle · only the newest message of a burst answers, with every part', async () => {
  const now = 1000000010000, rows = [row({ text: 'how much', run: '1' }), row({ text: 'and when', run: '2', at_ms: 1000000001500 })], m = msgOf({ message_text: 'and when' });
  assert.equal((await ok('settle', { msg: m, rows, run: 1, now })).answer, false);
  const b = await ok('settle', { msg: m, rows, run: 2, now }); assert.deepEqual([b.answer, b.msg.text, b.parts, b.loop], [true, 'how much\nand when', 2, false]); assert.equal(b.msg.rawText, 'how much\nand when');
});
test('settle · a lost row, a broken table, a stranger and a test never mix or go missing', async () => {
  const m = msgOf(); for (const rows of [[], [{}], null, [{ error: 'down' }], 'x', [row({ run: '8' })]]) { const r = await ok('settle', { msg: m, rows, run: '9' }); assert.deepEqual([r.answer, r.msg.text], [true, 'What does it cost?'], JSON.stringify(rows)); }
  const nobody = Object.assign(msgOf(), { contactKey: 'none' }), r = await ok('settle', { msg: nobody, run: '5', now: 1000000009000, rows: [row({ contact_key: 'anon:5', run: '5', text: 'mine' }), row({ contact_key: 'anon:4', run: '4', text: 'theirs', at_ms: 1000000001000 })] }); assert.equal(r.msg.text, 'mine');
  const t = await ok('settle', { msg: m, run: '1', now: 1000000009000, rows: [row({ text: 'real' }), row({ text: 'a test', run: '2', at_ms: 1000000001000, test: true }), row({ kind: 'pause', run: '3', test: true, until_ms: 1000000999000 })] }); assert.deepEqual([t.answer, t.msg.text, t.pausedUntil], [true, 'real', 0]);
  const p = await ok('settle', { msg: m, run: '1', now: 1000000009000, rows: [row(), row({ kind: 'pause', run: '0', until_ms: 1000000999000 })] }); assert.equal(p.pausedUntil, 1000000999000);
});
test('settle · "wait" then "STOP" is a stop', async () => {
  const r = await ok('settle', { msg: msgOf({ message_text: 'STOP' }), run: '2', now: 1000000009000, rows: [row({ text: 'please' }), row({ text: 'STOP', run: '2', at_ms: 1000000001000 })] }); assert.equal(r.msg.text, 'STOP'); assert.equal(r.msg.rawText, 'please\nSTOP');
  const n = await ok('settle', { msg: msgOf(), run: '2', now: 1000000009000, rows: [row({ text: 'please stop' }), row({ text: 'by the shop', run: '2', at_ms: 1000000001000 })] }); assert.equal(n.msg.text, 'please stop\nby the shop');
});

// ---- brief --------------------------------------------------------------------------------------------------
const CONTACT = { id: 'contactTest01', firstName: 'Zz', lastName: 'Tester', phone: '+1 414-555-0123', email: 'ZZ@example.com', tags: ['lead'], source: 'web', customFields: [{ id: 'f1', value: '' }] };
const web = (body, statusCode = 200) => ({ statusCode, headers: {}, body });
test('brief · every shape the CRM or a table can hand over gives the same clean facts', async () => {
  const msgs = [{ direction: 'outbound', body: 'Hello from us, call 414-555-0199', dateAdded: '2026-12-21T10:01:00Z' }, { direction: 'inbound', body: 'Older', dateAdded: '2026-12-21T10:00:00Z' }, { direction: 'inbound', body: 'What does it cost?', dateAdded: '2026-12-21T10:02:00Z' }];
  const shapes = [[web({ contact: CONTACT }), web({ messages: { messages: msgs } })], [{ contact: CONTACT }, { messages: msgs }], [CONTACT, msgs], [JSON.stringify({ contact: CONTACT }), JSON.stringify({ messages: { messages: msgs } })], [[{ json: web({ contact: CONTACT }) }], web(JSON.stringify({ messages: { messages: msgs } }))]];
  for (const [contact, messages] of shapes) {
    const r = await ok('brief', { msg: msgOf(), settled: { parts: 1 }, contact, messages, calls: [{}], pages: [{}], trips: [{}], stops: [{}], client: [{}], vars: VARS });
    assert.equal(r.ask, true); assert.deepEqual(r.ctx.history, ['Them: Older', 'Us: Hello from us, call [phone]']); assert.deepEqual(r.ctx.tags, ['lead']); assert.equal(r.ctx.contactName, 'Zz Tester'); assert.deepEqual(r.ctx.gaps, []); assert.equal(r.ctx.optedOut, 0); assert.equal(r.ctx.activeClient, false);
  }
});
test('brief · failed or missing reads never break it and never pass for "all clear"', async () => {
  for (const bad of [null, undefined, '', 'oops', web({ message: 'no' }, 500), web('<html>', 502), { error: 'timeout' }, [], [{ error: 'x' }]]) {
    const r = await ok('brief', { msg: msgOf(), settled: null, contact: bad, messages: bad, calls: bad, pages: bad, trips: bad, stops: bad, client: bad, vars: VARS }); assert.equal(r.ask, true); assert.ok(r.ctx.gaps.includes('contact')); assert.equal(r.ctx.gaps.includes('stop list'), !(Array.isArray(bad) && !bad.length), JSON.stringify(bad)); }
  assert.deepEqual((await ok('brief', { msg: Object.assign(msgOf(), { contactId: '' }), stops: [] })).ctx.gaps, []);
  assert.ok((await ok('brief', { msg: msgOf(), contact: { contact: Object.assign({}, CONTACT, { id: 'someoneElse1', tags: ['theirs'] }) }, stops: [] })).ctx.tags.length === 0);   // another person's record is never used
});
test('brief · opt-outs: any brand, phone or email or contact, five years, and the blank cell or the word none match nobody', async () => {
  const at = (r, o = {}) => ok('brief', Object.assign({ msg: msgOf(o), contact: { contact: CONTACT }, stops: r, vars: VARS }, {})), iso = (d) => new Date(Date.now() - d * DAY).toISOString();
  for (const r of [{ phone10: '4145550123', brand: 'aic', at: iso(400) }, { email: 'zz@example.com', at: iso(1) }, { contact_key: 'c:contactTest01', at: iso(1) }, { phone10: '4145550123' }, { contact_key: 'p:4145550123', phone10: '', at: iso(2) }]) { const x = await at([r]); assert.ok(x.ctx.optedOut > 0, JSON.stringify(r)); assert.equal(x.ask, false); }
  for (const r of [{ phone10: '4145550123', at: iso(2000) }, { phone10: '', email: '', at: iso(1) }, { phone10: 'none', email: 'none', contact_key: 'c:none', at: iso(1) }, { phone10: '4145550188', at: iso(1) }]) assert.equal((await at([r])).ctx.optedOut, 0, JSON.stringify(r));
  const dnd = async (c, ch) => (await ok('brief', { msg: msgOf({ channel: ch || 'sms' }), contact: { contact: Object.assign({}, CONTACT, c) }, stops: [] })).ctx.dnd;
  assert.equal(await dnd({ dnd: true }), true); assert.equal(await dnd({ dndSettings: { SMS: { status: 'active' } } }), true); assert.equal(await dnd({ dndSettings: { SMS: { status: 'permanent' } } }), true); assert.equal(await dnd({ dndSettings: { SMS: { status: 'inactive' }, Email: { status: 'active' } } }), false);
  assert.equal(await dnd({ dndSettings: { Email: { status: 'active' } } }, 'email'), true); assert.equal(await dnd({ dndSettings: { SMS: { status: 'active' } } }, 'web_form'), true); assert.equal(await dnd({ dndSettings: { WhatsApp: { status: 'active' } } }, 'whatsapp'), true); assert.equal(await dnd({}), false);
});
test('brief · the last call, a trip quote and an active client; a sheet of another number is left alone', async () => {
  const trip = { call_id: 'call_1', caller_phone: '+14145550123', call_end_ms: 1766300000000, html: '<b>secret page</b>', ticket_json: JSON.stringify({ summary: { asked: 'A ride', happened: 'Got a price' }, booking_status: '', quote: { total: '$1,145.00' } }) };
  const r = await ok('brief', { msg: msgOf(), contact: CONTACT, trips: [trip], stops: [], client: [{ status: 'active', ghl_contact_id: 'contactTest01', test: false }] }); assert.deepEqual(r.ctx.call, { asked: 'A ride', happened: 'Got a price', booking_status: '', at: 1766300000000 }); assert.deepEqual(r.ctx.quotes, [1145]); assert.equal(r.ctx.activeClient, true); assert.equal(JSON.stringify(r).includes('secret page'), false);
  const o = await ok('brief', { msg: msgOf(), contact: CONTACT, trips: [Object.assign({}, trip, { caller_phone: '+14145550177' })], stops: [] }); assert.equal(o.ctx.call, null); assert.deepEqual(o.ctx.quotes, []);
  const c = await ok('brief', { msg: msgOf(), contact: CONTACT, calls: [{ call_id: 'a', booked: 'true', booked_words: 'Tuesday at 2', booked_at: '2026-12-20T00:00:00Z' }], pages: [{ ticket_json: { summary: {} } }], stops: [], client: [{ status: 'past_due', ghl_contact_id: 'contactTest01' }] }); assert.deepEqual([c.ctx.call.happened, c.ctx.call.booking_status, c.ctx.activeClient], ['Booked Tuesday at 2', 'booked', false]);
  assert.equal((await ok('brief', { msg: msgOf(), contact: CONTACT, stops: [], client: [{ status: 'active', test: true }] })).ctx.activeClient, false);
});
test('brief · the page chip counts only from a token we signed, and only while it is fresh', async () => {
  const { sign } = R('api/callback.js')._tokens, tok = (o) => sign(Object.assign({ b: 'aic', c: 'missed-calls', u: {}, x: Date.now() + 60000 }, o)), m = (t) => msgOf({ brand: '', ctx_id: t });
  const r = await ok('brief', { msg: m(tok()), stops: [] }); assert.equal(r.ctx.chip, 'missed-calls'); assert.equal(r.ctx.fill.brand, 'aic'); assert.equal(JSON.parse(r.user).brand, 'aic');
  for (const t of [tok({ x: Date.now() - 1 }), tok().slice(0, -3) + 'abc', 'call_123', 'v1.x']) assert.equal((await ok('brief', { msg: m(t), stops: [] })).ctx.chip, '');
  assert.equal((await ok('brief', { msg: Object.assign(m(tok()), { brand: 'ava', brandKnown: true }), stops: [] })).ctx.fill.brand, undefined);   // a known brand is never changed
  assert.equal((await ok('brief', { msg: msgOf({ brand: '' }), contact: Object.assign({}, CONTACT, { tags: ['aichauffeur'] }), stops: [] })).ctx.fill.brand, 'aic');
});
test('brief · our numbers and the owner id stay out of what goes back, and a pause is carried', async () => {
  const r = await ok('brief', { msg: msgOf(), contact: Object.assign({}, CONTACT, { phone: '4145550100' }), stops: [], vars: VARS }); assert.equal(r.ctx.isOurs, true); assert.equal(JSON.stringify(r.ctx).includes('ownerRecord01'), false); assert.equal(JSON.stringify(r.ctx).includes('4145550101'), false);
  const until = Date.now() + 3600000, p = await ok('brief', { msg: msgOf(), contact: Object.assign({}, CONTACT, { customFields: [{ id: 'f1', value: String(until) }] }), stops: [], vars: Object.assign({ pausedField: 'f1' }, VARS) }); assert.equal(p.ctx.pausedUntil, until); assert.equal(p.ask, false);
  assert.equal((await ok('brief', { msg: msgOf(), stops: [], vars: { modelOn: false } })).ask, false);
});

// ---- final --------------------------------------------------------------------------------------------------
const brief0 = async (o, more) => ok('brief', Object.assign({ msg: msgOf(o), contact: CONTACT, stops: [], vars: VARS }, more));
test('final · the card is saved once with the thread link, and the answer says so', async () => {
  const box = fakeInbox(), { ctx } = await brief0(), url = 'https://app.gohighlevel.com/v2/location/x/conversations/conversations/y';
  const r = await ok('final', { msg: msgOf(), ctx, modelText: 'It is $497/month + talk time.', modelState: 'ok', thread_url: url }, { inbox: box });
  assert.deepEqual([r.route, r.saved, r.card_id, r.dnd, r.stop_row, r.pause_until, r.needs_shane], ['answer', true, '0123456789abcdef01', false, null, null, false]); assert.equal(box.cards.length, 1); assert.equal(box.cards[0].thread_url, url); assert.equal(box.cards[0].sent, false); assert.equal(box.cards[0].source, 'live-model'); assert.match(r.note, /STAGED AI REPLY/);
  const b2 = fakeInbox(); await ok('final', { msg: msgOf(), ctx, modelText: 'half an ans', modelState: 'error' }, { inbox: b2 }); assert.equal(b2.cards[0].source, 'rule');   // a broken model answer is never used
  const b3 = fakeInbox(); await ok('final', { msg: msgOf(), ctx: JSON.stringify(ctx) }, { inbox: b3 }); assert.equal(b3.cards[0].source, 'rule');
});
test('final · a card that could not be saved is never silent', async () => {
  const { ctx } = await brief0(); for (const add of [async () => ({ ok: false, reason: 'store-busy' }), async () => { throw new Error('x'); }, async () => ({ ok: true, id: 'a', stored: false }), async () => ({ ok: true, id: 'a', stored: true, dropped: true })]) {
    const r = await ok('final', { msg: msgOf(), ctx }, { inbox: fakeInbox({ addCard: add }) }); assert.equal(r.saved, false); assert.equal(r.needs_shane, true); assert.ok(r.tags.includes('needs-shane-now')); assert.match(r.note, /card was not saved/); }
});
test('final · STOP gives a row the drip list can read, with blanks left blank', async () => {
  const run = async (o, c) => { const b = await brief0(o, c), r = await ok('final', { msg: msgOf(o), ctx: b.ctx }); return r; };
  const s = await run({ message_text: 'STOP' }); assert.equal(s.route, 'stop'); assert.equal(s.dnd, true); assert.equal(s.note, null); const { at, ...rest } = s.stop_row; assert.ok(Date.parse(at) > 0); assert.deepEqual(rest, { contact_key: 'p:4145550123', phone10: '4145550123', email: 'zz@example.com', channel: 'sms', reason: 'STOP', brand: 'ava', test: false });
  const e = await run({ channel: 'email', e164_phone: '', email: 'zz@example.com', message_text: 'stop' }, { contact: null }); assert.deepEqual([e.stop_row.contact_key, e.stop_row.phone10, e.stop_row.channel], ['e:zz@example.com', '', 'email']);
  const i = await run({ channel: 'ig_dm', e164_phone: '', message_text: 'stop' }, { contact: null }); assert.deepEqual([i.stop_row.contact_key, i.stop_row.phone10, i.stop_row.email], ['c:contactTest01', '', '']); assert.equal(JSON.stringify(i.stop_row).includes('none'), false);
  const after = await brief0({ channel: 'ig_dm', e164_phone: '' }, { contact: null, stops: [i.stop_row] }); assert.equal(after.ask, false); assert.equal((await ok('final', { msg: msgOf({ channel: 'ig_dm', e164_phone: '' }), ctx: after.ctx })).route, 'suppressed');
});
test('final · hot money pauses once; more words during the pause do not make it longer', async () => {
  const b = await brief0({ message_text: 'send me the invoice' }), r = await ok('final', { msg: msgOf({ message_text: 'send me the invoice' }), ctx: b.ctx }); assert.equal(r.hot, true); assert.ok(r.pause_until > Date.now() + DAY - 5000); assert.ok(r.tags.includes('ai_paused_24h'));
  const c = await brief0({}, { settled: { pausedUntil: r.pause_until, parts: 1 } }), p = await ok('final', { msg: msgOf(), ctx: c.ctx }); assert.equal(p.route, 'paused'); assert.equal(p.pause_until, null);
});

// ---- presend ------------------------------------------------------------------------------------------------
const CARD = { id: '0123456789abcdef01', test: false, channel: 'SMS', brand: 'ava', contactId: 'contactTest01', reply: 'Hi <there> & welcome\nhttps://aivoiceagency.ai/book', closesAt: 0 }, V = Object.assign({ from_ava: '+1 (414) 555-0100', from_aic: '4145550101' }, VARS);
const pre = (card, o = {}, box = {}) => ok('presend', Object.assign({ id: CARD.id, aid: 'a'.repeat(24), contact: { contact: CONTACT }, stops: [{}], vars: V }, o), { inbox: fakeInbox(Object.assign({ claimed: async () => (card ? Object.assign({}, CARD, card) : null) }, box)) });
test('presend · the exact message for each channel', async () => {
  assert.deepEqual((await pre({})).payload, { type: 'SMS', contactId: 'contactTest01', message: CARD.reply, fromNumber: '+14145550100' }); assert.equal((await pre({ brand: 'aic' })).payload.fromNumber, '+14145550101'); assert.equal((await pre({ brand: 'ai100x' })).payload.fromNumber, '+14145550100');
  for (const [ch, type] of [['WHATSAPP', 'WhatsApp'], ['IG_DM', 'IG'], ['FB_DM', 'FB'], ['TIKTOK_DM', 'TIKTOK']]) assert.deepEqual((await pre({ channel: ch, closesAt: Date.now() + 60000 })).payload, { type, contactId: 'contactTest01', message: CARD.reply });
  assert.deepEqual((await pre({ channel: 'EMAIL' })).payload, { type: 'Email', contactId: 'contactTest01', html: 'Hi &lt;there&gt; &amp; welcome<br>https://aivoiceagency.ai/book', subject: 'Re: your question' });
  assert.equal((await pre({ channel: 'FORM' })).payload.type, 'SMS'); assert.equal((await pre({ channel: 'FORM' }, { contact: { contact: Object.assign({}, CONTACT, { phone: '' }) } })).payload.type, 'Email');
});
test('presend · every reason to say no', async () => {
  const c = (o) => ({ contact: { contact: Object.assign({}, CONTACT, o) } }), no = async (why, card, o, box) => { const r = await pre(card, o, box); assert.equal(r.payload, null, why); assert.equal(r.reason, why); };
  await no('not-claimed', null); await no('test-card', { test: true }); await no('test-card', { test: undefined }); await no('contact-missing', {}, { contact: web({}, 404) }); await no('contact-missing', {}, { contact: null }); await no('contact-missing', {}, c({ id: 'someoneElse1' })); await no('contact-missing', { contactId: '' });
  await no('guard-not-set', {}, { vars: { from_ava: '4145550100' } }); await no('guard-not-set', {}, { vars: Object.assign({}, V, { ours: '' }) }); await no('owner-record', { contactId: 'ownerRecord01' }, c({ id: 'ownerRecord01' })); await no('our-number', {}, c({ phone: '414 555 0101' }));
  await no('opted-out', {}, c({ dnd: true })); await no('opted-out', {}, c({ dndSettings: { SMS: { status: 'active' } } })); await no('opted-out', { channel: 'EMAIL' }, c({ dndSettings: { Email: { status: 'active' } } })); await no('opted-out', {}, { stops: [{ phone10: '4145550123', brand: 'aic', at: new Date().toISOString() }] }); await no('opted-out', {}, { stops: [{ phone10: '4145550123' }] });
  for (const stops of [null, undefined, 'x', [{ error: 'read-failed' }]]) await no('stop-check-failed', {}, { stops });
  await no('window-closed', { channel: 'IG_DM', closesAt: Date.now() - 1 }); await no('window-closed', { channel: 'WHATSAPP', closesAt: 0 }); await no('empty', { reply: '  ' }); await no('words', {}, {}, { finalWords: () => false }); await no('words', {}, {}, { finalWords: () => ({ ok: false }) });
  for (const channel of ['IG_COMMENT', 'FB_COMMENT', 'GBP', 'UNKNOWN', '']) await no('not-sendable', { channel }); await no('no-phone', {}, c({ phone: '' })); await no('no-email', { channel: 'EMAIL' }, c({ email: '' })); await no('no-from-number', {}, { vars: VARS }); await no('no-from-number', { brand: 'aic' }, { vars: Object.assign({}, V, { from_aic: '' }) });
  assert.ok((await pre({}, { stops: [] })).payload); assert.ok((await pre({}, { stops: [{ phone10: '4145550123', at: new Date(Date.now() - 2200 * DAY).toISOString() }] })).payload); assert.ok((await pre({ channel: 'IG_DM', closesAt: Date.now() + 5000 }, { now: Date.now() + DAY })).payload);
});

// ---- the two automation files, read and run offline ---------------------------------------------------------
function load(file) {   // a tiny copy of the builder: nodes and wires, nothing else
  const src = readFileSync(new URL('../responder-v2/live/' + file, import.meta.url), 'utf8'), nodes = [], wires = [];
  const mk = (kind) => (d) => { const n = { type: d.type || (kind === 'ifElse' ? 'n8n-nodes-base.if' : kind), version: d.version, name: d.config.name, config: d.config, p: d.config.parameters || {}, output: d.output }; nodes.push(n); const H = { n, tail: { n, i: 0 } }; H.to = (x) => chain(H, x); H.onTrue = (x) => { wire({ n, i: 0 }, x); return H; }; H.onFalse = (x) => { wire({ n, i: 1 }, x); return H; }; return H; };
  const wire = (from, x) => wires.push([from.n.name, from.i, x.n.name]), chain = (a, b) => { wire(a.tail, b); const C = { n: a.n, tail: b.tail }; C.to = (x) => chain(C, x); return C; };
  const W = { groups: [] }; let cur = null; W.add = (x) => { cur = x.tail || null; return W; }; W.to = (x) => { wire(cur, x); cur = x.tail; return W; }; W.group = (name, members) => { W.groups.push([name, members.map((m) => m.n.name)]); return W; };
  const make = new Function('workflow', 'node', 'trigger', 'sticky', 'ifElse', 'expr', src.replace(/^import .*$/m, '').replace('export default ', 'return ')); make((id, name, o) => Object.assign(W, { name, settings: o.settings }), mk('node'), mk('trigger'), () => ({}), mk('ifElse'), (s) => '=' + s);
  return { src, nodes, wires, name: W.name, settings: W.settings, groups: W.groups, node: (n) => nodes.find((x) => x.name === n), next: (n, i = 0) => wires.filter((w) => w[0] === n && w[1] === i).map((w) => w[2]), before: (n) => wires.filter((w) => w[2] === n) };
}
const RW = load('responder.sdk.js'), SW = load('sender.sdk.js'), kind = (w, k) => w.nodes.filter((n) => n.type.endsWith(k)), J = JSON.stringify;
const sends = (w) => w.nodes.filter((n) => (n.type.endsWith('httpRequest') && n.p.method !== 'GET' && /conversations\/messages/.test(n.p.url)) || !/(webhook|respondToWebhook|code|if|dataTable|wait|httpRequest|langchain\.openAi)$/.test(n.type));
const ancestors = (w, n, seen = new Set()) => { for (const [a, i] of w.before(n)) { const k = a + '|' + i; if (!seen.has(k)) { seen.add(k); ancestors(w, a, seen); } } return seen; };
test('files · the responder has no send step; the sender has one, behind claim, not-test and presend', () => {
  assert.deepEqual(sends(RW), []); const one = sends(SW); assert.equal(one.length, 1); assert.equal(one[0].name, 'Send the approved reply'); assert.equal(one[0].config.retryOnFail, false);
  const up = ancestors(SW, one[0].name); for (const k of ['Claimed?|0', 'Test card?|1', 'Presend check (server)|0', 'Passed?|0']) assert.ok(up.has(k), k); for (const k of ['Claimed?|1', 'Test card?|0', 'Passed?|1', 'Stand-in (goes nowhere)|0']) assert.equal(up.has(k), false, k); assert.equal(SW.before(one[0].name).length, 1);
  for (const w of [RW, SW]) for (const n of kind(w, 'httpRequest')) if (n.p.method !== 'GET' && /leadconnectorhq/.test(n.p.url) && n !== one[0]) assert.match(n.p.url, /\/contacts\/\{\{[^}]+\}\}(\/notes|\/tags)?$/, n.name);
});
test('files · names, paths, tables, settings and secrets are as agreed', () => {
  assert.equal(RW.name, 'WF-AVA-LIVE-LLM-RESPONDER-v2.2-LIVE · STAGE-A'); assert.equal(SW.name, 'WF-HQ-APPROVE-SEND-v1'); assert.deepEqual([RW.nodes[0].p.path, RW.nodes[0].p.responseMode, SW.nodes[0].p.path, SW.nodes[0].p.responseMode], ['ava-live-responder-v22-live-llm', 'responseNode', 'hq-approve-send-v1', 'onReceived']);
  for (const w of [RW, SW]) {
    assert.deepEqual(w.settings, { executionOrder: 'v1', errorWorkflow: 'SlnAeMrVRORsF0w7', timezone: 'America/Chicago' }); assert.equal(new Set(w.nodes.map((n) => n.name)).size, w.nodes.length);
    for (const n of kind(w, 'httpRequest')) { assert.deepEqual(n.p.options.response, { response: { fullResponse: true, neverError: true } }, n.name); assert.ok(n.p.options.timeout >= 8000); assert.equal(n.config.onError, 'continueRegularOutput', n.name); if (n.p.method === 'GET' || /HQ_FEED_URL/.test(n.p.url)) assert.equal(n.config.alwaysOutputData, true, n.name); }
    for (const n of kind(w, 'dataTable')) { for (const c of (n.p.filters || { conditions: [] }).conditions) assert.match(c.keyValue, /'none'/, n.name); assert.ok(['get', 'insert', 'update'].includes(n.p.operation)); assert.equal(n.config.onError, 'continueRegularOutput', n.name); if (n.p.operation !== 'insert') assert.equal(n.config.alwaysOutputData, true, n.name); }
    for (const n of kind(w, 'dataTable').filter((x) => x.p.operation === 'get')) for (const nx of w.next(n.name)) assert.equal(w.node(nx).config.executeOnce, true, nx);
    assert.equal(/Bearer [A-Za-z0-9]|\bsk-|\bpit-|\+1(?!4145550)\d{10}/.test(w.src), false); assert.equal(/\b(gpt|claude|gemini|llama|mistral|grok)[- ]?\d/i.test(w.src), false); assert.equal((w.src.match(/HQ_FEED_SECRET/g) || []).length, (w.src.match(/\$vars\.HQ_FEED_SECRET/g) || []).length);
  }
  for (const n of ['Halt drips', 'Turn on Do Not Disturb', 'Save the stop', 'Save the 24-hour pause', 'Contact tags']) assert.equal(RW.node(n).config.retryOnFail, true, n);   // the steps that keep us quiet get three tries
  const h = RW.node('Halt drips'); assert.deepEqual(Object.keys(h.p.columns.value), ['human_replied', 'human_replied_at_ms']); assert.equal(h.p.dataTableId.value, 'lqHL7HZNrfFI6moP'); assert.equal(h.p.matchType, 'anyCondition'); assert.deepEqual(RW.next('Halt drips'), ['Read the message']); assert.deepEqual(RW.next('Secret OK?', 0), ['Halt drips']); assert.deepEqual(RW.next('Secret OK?', 1), ['Refuse (401)']);
  assert.equal(RW.node('Write one draft').p.modelId.value, 'MODEL_ID_HERE');
});

// A small runner for the wires above. It knows only what these two files use.
async function run(w, item, env) {
  const done = new Map(), res = { reply: null, ran: [], web: [] }, exec = String(env.run || 1);
  const $ = (n) => { if (!done.has(n)) throw new Error('Node "' + n + '" has not run'); const a = done.get(n); return { first: () => a[0], all: () => a, item: a[0] }; };
  const val = (v, item) => { if (typeof v !== 'string' || v[0] !== '=') return v; const s = v.slice(1), ev = (c) => new Function('$', '$json', '$vars', '$execution', '$now', 'return (' + c + ')')($, item.json, env.vars, { id: exec }, { toISO: () => new Date().toISOString() });
    const whole = /^\{\{((?:(?!\}\}).)*)\}\}$/s.exec(s); return whole ? ev(whole[1]) : s.replace(/\{\{((?:(?!\}\}).)*)\}\}/gs, (m, c) => String(ev(c))); };
  const deep = (v, item) => (Array.isArray(v) ? v.map((x) => deep(x, item)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x, item)])) : val(v, item));
  const like = (cell, pat) => new RegExp('^' + pat.split('%').map((x) => x.replace(/[^\w]/g, '\\$&')).join('.*') + '$').test(String(cell == null ? '' : cell));
  const hit = (r, p) => p.filters.conditions[p.matchType === 'anyCondition' ? 'some' : 'every']((c) => { if (c.keyValue === '' || c.keyValue === undefined) throw new Error('blank filter'); return c.condition === 'like' ? like(r[c.keyName], c.keyValue) : String(r[c.keyName] == null ? '' : r[c.keyName]) === String(c.keyValue); });
  async function step(n, items) {
    const t = n.type.split('.').pop(); if (env.down && env.down(n.name)) return [{ json: { error: 'down' } }];
    if (t === 'code') { const all = await new Function('$input', '$', '$vars', '$execution', '$getWorkflowStaticData', 'return (async () => {' + n.p.jsCode + '})()')({ first: () => items[0], all: () => items }, $, env.vars, { id: exec }, () => env.data); return JSON.parse(J(all)); }
    if (t === 'wait') return items; const out = [];
    for (const it of n.config.executeOnce ? items.slice(0, 1) : items) {
      const p = deep(n.p, it);
      if (t === 'respondToWebhook') { res.reply = { status: p.options.responseCode, body: JSON.parse(p.responseBody) }; out.push(it); }
      else if (t === 'openAi') { env.asked = (env.asked || []).concat([p.responses.values]); out.push({ json: env.model }); }
      else if (t === 'dataTable') { const T = env.tables[p.dataTableId.value]; assert.ok(T, 'table ' + p.dataTableId.value);
        if (p.operation === 'insert') { const r = Object.assign({ createdAt: T.length }, p.columns.value); T.push(r); out.push({ json: r }); } else { const rows = T.filter((r) => hit(r, p)); if (p.operation === 'update') rows.forEach((r) => Object.assign(r, p.columns.value)); else if (p.orderBy) rows.sort((a, b) => (b[p.orderByColumn] || 0) - (a[p.orderByColumn] || 0)); rows.slice(0, p.limit || 50).forEach((r) => out.push({ json: Object.assign({}, r) })); } }
      else { const h = Object.fromEntries((p.headerParameters || { parameters: [] }).parameters.map((x) => [x.name.toLowerCase(), x.value])), q = { name: n.name, method: p.method, url: p.url, headers: h, body: p.sendBody ? JSON.parse(p.jsonBody) : null }; res.web.push(q); try { out.push({ json: JSON.parse(J(await env.web(q))) }); } catch (e) { out.push({ json: { error: 'network' } }); } }
    }
    return out;
  }
  async function visit(n, items) {
    let out = [items], T = n.type.split('.').pop(); res.ran.push(n.name);
    if (T === 'if') { const yes = [], no = []; for (const it of items) (val(n.p.conditions.conditions[0].leftValue, it) === true ? yes : no).push(it); out = [yes, no]; } else if (T !== 'webhook') { let o = await step(n, items); if (!o.length && n.config.alwaysOutputData) o = [{ json: {} }]; out = [o]; }
    done.set(n.name, out.flat()); for (let i = 0; i < out.length; i++) if (out[i].length) for (const nx of w.next(n.name, i)) await visit(w.node(nx), out[i]);
  }
  await visit(w.nodes[0], [{ json: item }]); return res;
}
const OURVARS = { RESPONDER_SHARED_SECRET: 'responder-test-secret-000000', HQ_FEED_URL: 'https://hq.example/api/hq?op=responder-ingest', HQ_FEED_SECRET: SECRET, OUR_NUMBERS: '+14145550100,+14145550101', OWNER_ALERT_CONTACT_ID: 'ownerRecord01', OWNER_SMS_FROM: '+14145550100', AIC_SMS_FROM: '+14145550101' };
const MODEL_OK = { status: 'completed', error: null, output: [{ type: 'reasoning' }, { type: 'message', content: [{ type: 'output_text', text: 'It is $497/month + talk time. Want to see it work?\nhttps://aivoiceagency.ai/book' }] }] };
function blob() { const S = { items: [], tag: 1, pings: [] }; S.f = async (url, q = {}) => {
  if (/hq-approve-send-v1/.test(url)) { S.pings.push(JSON.parse(q.body)); return { ok: true, status: 200, json: async () => ({}) }; }
  assert.match(String(url), /blob/); const file = /responder-meter/.test(url) ? 'meter' : 'items'; S.meter = S.meter || [];
  if (q.method === 'PUT') { const m = q.headers['x-if-match']; if (m && m !== String(S.tag)) return { ok: false, status: 412 }; S[file] = JSON.parse(q.body).items; S.tag++; return { ok: true, status: 200 }; }
  const items = JSON.parse(J(S[file])), tag = String(S.tag); return { ok: true, status: 200, headers: { get: () => tag }, json: async () => ({ items }) }; }; return S; }
function world(o = {}) {
  const store = blob(); INBOX._reset(); const crm = [], core = o.core || FC;
  const E = { vars: Object.assign({}, OURVARS, o.vars), data: {}, model: MODEL_OK, store, crm, contact: Object.assign({}, CONTACT, o.contact), tables: { VeraZhrl3HdJ9P8n: [], lqHL7HZNrfFI6moP: [{ phone10: '4145550123', email: '', contact_id: '', human_replied: false }, { phone10: '', email: '', contact_id: '', human_replied: false }, { phone10: '4145550188', email: 'a@example.com', contact_id: 'contactTest09', human_replied: false }],
    '3ccB7m5Y3uqEtikc': [{ call_id: 'call_a', cell: '+14145550123', booked: '' }, { call_id: 'call_b', caller_number: '4145550123', booked: 'true' }, { call_id: 'call_x', cell: '' }], IlNrLRy99JKRPkQd: [{ call_id: 'call_b', html: '<b>page</b>', ticket_json: J({ summary: { asked: 'Price', happened: 'Booked' }, booking_status: 'booked' }) }], x9ANXgd6qTcriXQn: [], aq4fr6bHUadh69Oe: [{ contact_key: '', phone10: '', email: '', at: new Date().toISOString() }], JG3ttmYMiThblAcD: [] } };
  E.web = async (q) => {
    if (o.offline && o.offline(q)) return q.body.stage === 'read' && o.netDead ? Promise.reject(new Error('dead')) : { statusCode: 503, body: 'down' };
    if (q.url.startsWith('https://hq.example/api/hq?op=')) { const op = q.url.split('op=')[1], req = { headers: q.headers }; if (op === 'responder-desk') { const r = await D.handle(req, q.body, { f: store.f, inbox: INBOX, core }); return { statusCode: r.code, body: r.body }; }
      const r = await INBOX[op === 'responder-claim' ? 'claim' : 'sent'](store.f, req, q.body); return { statusCode: r.code, body: r.body }; }
    assert.ok(q.url.startsWith('https://services.leadconnectorhq.com/'), q.url); crm.push(q);
    if (/\/conversations\/messages$/.test(q.url)) return o.send ? o.send(q) : { statusCode: 201, body: { conversationId: 'c1', messageId: 'messageTest01' } };
    if (/\/conversations\/search/.test(q.url)) return web({ conversations: [{ id: 'conversationTest01' }] }); if (/\/messages\?limit=15$/.test(q.url)) return web({ messages: { messages: [{ direction: 'inbound', body: 'Hello', dateAdded: '2026-12-20T00:00:00Z' }] } });
    return q.method === 'GET' ? web({ contact: E.contact }) : web({ ok: true }, 201);
  }; return E;
}
const hook = (o, h) => ({ headers: Object.assign({ 'x-hq-responder-secret': OURVARS.RESPONDER_SHARED_SECRET }, h), body: raw(o) }), writes = (E) => E.crm.filter((q) => q.method !== 'GET').map((q) => q.method + ' ' + q.url.replace(/^https:\/\/[^/]+/, ''));
const DRIP = 'lqHL7HZNrfFI6moP', STATE = 'VeraZhrl3HdJ9P8n', STOPS = 'aq4fr6bHUadh69Oe';

for (const [label, core] of [['stand-in rules', FC]].concat(realReady ? [['the real rules', REAL]] : [])) {
  test('run · a question gets a card and a note, stops only that person\'s follow-ups, and sends nothing · ' + label, { skip: !inboxReady }, async () => {
    const E = world({ core }), r = await run(RW, hook(), E); assert.deepEqual(r.reply, { status: 200, body: { ok: true } }); assert.deepEqual(E.tables[DRIP].map((x) => x.human_replied), [true, false, false]); assert.ok(r.ran.indexOf('Halt drips') < r.ran.indexOf('Read the message'));
    assert.equal(E.store.items.length, 1, J(r.ran)); const c = E.store.items[0]; assert.equal(c.contactId, 'contactTest01'); assert.equal(c.sent, false); assert.match(c.reply, /497/); assert.match(c.url, /conversationTest01$/); assert.equal(E.asked.length, 1); assert.ok(!r.ran.includes('Refuse (401)'));
    assert.deepEqual(writes(E), ['POST /contacts/contactTest01/notes']); assert.equal(E.tables[STATE].length, 1); assert.equal(E.tables[STATE][0].run, '1'); assert.equal(J(E.asked).includes('4145550123'), false);
  });
  test('run · STOP turns on Do Not Disturb, adds one stop row and drafts nothing; the next message stays quiet · ' + label, { skip: !inboxReady }, async () => {
    const E = world({ core }); await run(RW, hook({ message_text: 'STOP' }), E); assert.ok(writes(E).includes('PUT /contacts/contactTest01')); assert.equal(E.tables[STOPS].length, 2); assert.equal(E.tables[STOPS][1].contact_key, 'p:4145550123'); assert.equal(E.asked, undefined); assert.equal(E.store.items[0].reply, '');
    const before = E.tables[STOPS].length; E.tables[STATE].forEach((x) => { x.at_ms -= 60000; }); await run(RW, hook({ message_text: 'What does it cost?' }), Object.assign(E, { run: 2 })); assert.equal(E.asked, undefined); assert.equal(E.tables[STOPS].length, before); assert.equal(E.store.items.find((x) => x.route === 'suppressed').reply, '');
  });
  test('run · hot money is tagged, paused once and flagged; an unknown channel is refused at the door and still kept · ' + label, { skip: !inboxReady }, async () => {
    const E = world({ core }); await run(RW, hook({ message_text: 'I am ready to pay, send me the invoice' }), E); assert.equal(E.store.items[0].needs, true); assert.ok(E.crm.some((q) => /\/tags$/.test(q.url) && q.body.tags.includes('needs-shane-now'))); assert.equal(E.tables[STATE].filter((x) => x.kind === 'pause').length, 1);
    E.tables[STATE].forEach((x) => { x.at_ms -= 60000; }); await run(RW, hook({ message_text: 'hello again' }), Object.assign(E, { run: 2 })); assert.equal(E.tables[STATE].filter((x) => x.kind === 'pause').length, 1); assert.ok(E.store.items.some((x) => x.route === 'paused'));
    const U = world({ core }), u = await run(RW, hook({ channel: 'pigeon post' }), U); assert.equal(u.reply.status, 422); assert.equal(U.store.items.length, 1); assert.equal(U.store.items[0].channel, 'UNKNOWN'); assert.equal(U.store.items[0].reply, '');
  });
  test('run · a test message leaves a test card and touches nobody · ' + label, { skip: !inboxReady }, async () => {
    for (const text of ['ZZ-TEST What does it cost?', 'ZZ-TEST STOP', 'ZZ-TEST send me the invoice']) { const E = world({ core }); await run(RW, hook({ message_text: text }), E); assert.deepEqual(writes(E), [], text); assert.equal(E.tables[STOPS].length, 1); assert.equal(E.store.items.length, 1, text); assert.equal(E.store.items[0].test, true); assert.ok(E.tables[STATE].every((x) => x.test === true)); }
    const N = world({ core }); await run(RW, hook({ message_text: 'ZZ-TEST What does it cost?', contact_id: '' }), N); assert.equal(N.crm.length, 0); assert.equal(N.store.items.length, 1);
  });
}
test('run · a wrong or missing secret touches nothing', async () => {
  for (const h of [{ 'x-hq-responder-secret': 'wrong' }, { 'x-hq-responder-secret': '' }, { 'x-hq-responder-secret': 'x'.repeat(OURVARS.RESPONDER_SHARED_SECRET.length) }]) { const E = world(), r = await run(RW, hook({}, h), E); assert.equal(r.reply.status, 401); assert.equal(r.web.length, 0); assert.ok(E.tables[DRIP].every((x) => !x.human_replied)); }
  const E = world({ vars: { RESPONDER_SHARED_SECRET: '' } }); assert.equal((await run(RW, hook({}, { 'x-hq-responder-secret': '' }), E)).reply.status, 401);
  const old = world(); assert.equal((await run(RW, { headers: { 'x-ava-responder-secret': OURVARS.RESPONDER_SHARED_SECRET }, body: { customData: raw() } }, old)).reply.status, 200); assert.equal(old.tables[DRIP][0].human_replied, true);
});
test('run · with no phone, email or contact, no follow-up row is touched, not even the blank one', async () => {
  const E = world(); await run(RW, hook({ contact_id: '', e164_phone: '', email: '' }), E); assert.ok(E.tables[DRIP].every((x) => !x.human_replied)); assert.equal(E.tables[STATE][0].contact_key, 'anon:1'); assert.equal(E.crm.length, 0); assert.equal(E.store.items.length, 1);
  for (const o of [{ direction: 'outbound' }, { contact_id: 'ownerRecord01' }, { e164_phone: '+14145550100' }]) { const X = world(); X.tables[DRIP].push({ phone10: '4145550100', contact_id: 'ownerRecord01', email: '', human_replied: false }); const r = await run(RW, hook(o), X); assert.equal(r.reply.status, 200); assert.ok(X.tables[DRIP].every((x) => !x.human_replied), J(o)); assert.equal(X.store.items.length, 0); assert.equal(X.tables[STATE].length, 0); }
});
test('run · our server is down: the follow-ups still stop, the caller hears 503, and nothing is made up', async () => {
  for (const netDead of [false, true]) { const E = world({ offline: (q) => q.body && q.body.stage, netDead }), r = await run(RW, hook(), E); assert.deepEqual(r.reply, { status: 503, body: { ok: false, error: 'brain_offline' } }); assert.equal(E.tables[DRIP][0].human_replied, true); assert.equal(E.crm.length, 0); }
  for (const stage of ['brief', 'final']) { const E = world({ offline: (q) => q.body && q.body.stage === stage }), r = await run(RW, hook(), E); assert.equal(r.reply.status, 200); assert.deepEqual(writes(E), ['POST /contacts/contactTest01/notes', 'POST /contacts/contactTest01/tags'], stage); const note = E.crm.find((q) => /notes$/.test(q.url)).body.body; assert.match(note, /DRAFT DESK OFFLINE/); assert.equal(/497|https/.test(note), false); assert.deepEqual(E.crm.find((q) => /tags$/.test(q.url)).body.tags, ['needs-shane-now']); }
  const S = world({ offline: (q) => q.body && q.body.stage === 'settle' }); await run(RW, hook(), S); assert.equal(S.store.items.length, 1);   // the burst step failed: the message is still answered
  const M = world(); M.model = { error: 'quota' }; await run(RW, hook(), M); assert.equal(M.store.items.length, 1); assert.equal(M.store.items[0].source, 'rule');
  const T = world(); T.down = (n) => ['Recent messages (table)', 'Keep this message', 'Calls by phone', 'Call page', 'Trip sheet', 'Stop rows', 'Client row', 'Halt drips'].includes(n); await run(RW, hook(), T); assert.equal(T.store.items.length, 1); assert.match(T.crm.find((q) => /notes$/.test(q.url)).body.body, /stop list/);
});
test('run · 200 drafts an hour, then "busy", and the follow-ups still stop', async () => {
  const E = world(); E.data.hour = Array.from({ length: 200 }, () => Date.now() - 1000); const r = await run(RW, hook(), E); assert.equal(r.reply.status, 429); assert.equal(E.tables[DRIP][0].human_replied, true); assert.equal(E.store.items.length, 0); assert.equal(E.data.hour.length, 200);
  const O = world(); O.data.hour = Array.from({ length: 300 }, () => Date.now() - 3700000); assert.equal((await run(RW, hook(), O)).reply.status, 200); assert.equal(O.data.hour.length, 1);
  const echo = world(); await run(RW, hook({ direction: 'outbound' }), echo); assert.equal(echo.data.hour.length, 0);   // our own echoes never use up the hour
  const big = world(); assert.equal((await run(RW, hook({ message_text: 'How much? ' + 'x'.repeat(400000) }), big)).reply.status, 200);
});

// ---- the sender with the real card store --------------------------------------------------------------------
async function tapped(o = {}, card = {}) { const E = world(o), a = await INBOX.addCard(E.store.f, Object.assign({ kind: 'staged-reply', tag: '[STAGED AI REPLY]', channel: 'SMS', brand: 'ava', contactId: 'contactTest01', route: 'answer', inbound: 'How much?', reply: 'It is $497/month + talk time.\nhttps://aivoiceagency.ai/book', at: Date.now(), received_at: Date.now(), test: false }, card)); assert.equal(a.ok, true, J(a));
  const y = await INBOX.approve(E.store.f, { id: a.id }); assert.equal(y.ok, true, J(y)); return { E, id: a.id, ping: E.store.pings[0], state: () => E.store.items[0].approval.state }; }
const msgs = (E) => E.crm.filter((q) => /\/conversations\/messages$/.test(q.url));
test('sender · one tap sends one message with the exact words, and a second ping sends nothing', { skip: !inboxReady }, async () => {
  const { E, ping, state } = await tapped(); await run(SW, { headers: {}, body: ping }, E); assert.deepEqual(msgs(E).map((q) => q.body), [{ type: 'SMS', contactId: 'contactTest01', message: 'It is $497/month + talk time.\nhttps://aivoiceagency.ai/book', fromNumber: '+14145550100' }]); assert.equal(msgs(E)[0].headers.version, '2021-04-15'); assert.equal(state(), 'sent');
  const again = await run(SW, { headers: {}, body: ping }, E); assert.equal(msgs(E).length, 1); assert.ok(!again.ran.includes('Test card?')); assert.equal(state(), 'sent');
});
test('sender · a test card goes to the stand-in and never reaches the CRM', { skip: !inboxReady }, async () => {
  const { E, ping, state } = await tapped({}, { test: true, inbound: 'ZZ-TEST How much?' }), r = await run(SW, { headers: {}, body: ping }, E); assert.equal(E.crm.length, 0); assert.ok(r.ran.includes('Stand-in (goes nowhere)')); assert.equal(state(), 'sent'); assert.equal(E.store.items[0].approval.standin, true);
});
test('sender · made-up ids, an opt-out, Do Not Disturb and a missing contact send nothing and say why', { skip: !inboxReady }, async () => {
  for (const body of [{}, { id: 'x', aid: 'y' }, { id: '0'.repeat(18), aid: 'G'.repeat(24) }, null, 'text']) { const E = world(), r = await run(SW, { headers: {}, body }, E); assert.equal(r.web.length, 0); }
  const wrong = await tapped(); await run(SW, { headers: {}, body: { id: wrong.ping.id, aid: 'f'.repeat(24) } }, wrong.E); assert.equal(wrong.E.crm.length, 0); assert.equal(wrong.state(), 'approved');
  const s = await tapped(); s.E.tables[STOPS].push({ phone10: '4145550123', email: '', contact_key: 'p:4145550123', at: new Date().toISOString() }); await run(SW, { headers: {}, body: s.ping }, s.E); assert.equal(msgs(s.E).length, 0); assert.equal(s.state(), 'failed'); assert.equal(s.E.store.items[0].approval.reason, 'opted-out');
  const d = await tapped({ contact: { dnd: true } }); await run(SW, { headers: {}, body: d.ping }, d.E); assert.equal(msgs(d.E).length, 0); assert.equal(d.E.store.items[0].approval.reason, 'opted-out');
  const m = await tapped({ contact: { id: 'someoneElse1' } }); await run(SW, { headers: {}, body: m.ping }, m.E); assert.equal(msgs(m.E).length, 0); assert.equal(m.E.store.items[0].approval.reason, 'contact-missing');
  const t = await tapped(); t.E.down = (n) => n === 'Stop rows'; await run(SW, { headers: {}, body: t.ping }, t.E); assert.equal(msgs(t.E).length, 0); assert.equal(t.E.store.items[0].approval.reason, 'stop-check-failed');
  const p = await tapped({ offline: (q) => q.body && q.body.stage === 'presend' }); await run(SW, { headers: {}, body: p.ping }, p.E); assert.equal(msgs(p.E).length, 0); assert.equal(p.E.store.items[0].approval.reason, 'check-offline');
});
test('sender · a clear no from the CRM is reported; no answer is left as "not sure" and is never tried again', { skip: !inboxReady }, async () => {
  const no = await tapped({ send: () => ({ statusCode: 400, body: { message: 'bad' } }) }); await run(SW, { headers: {}, body: no.ping }, no.E); assert.equal(no.state(), 'failed'); assert.equal(no.E.store.items[0].approval.reason, 'crm-said-no-400'); assert.equal(msgs(no.E).length, 1);
  for (const send of [() => ({ statusCode: 502, body: 'x' }), () => { throw new Error('timeout'); }, () => ({ statusCode: 408, body: {} })]) { const u = await tapped({ send }), r = await run(SW, { headers: {}, body: u.ping }, u.E); assert.equal(msgs(u.E).length, 1); assert.equal(u.state(), 'claimed'); assert.ok(!r.ran.includes('Report to the board')); await run(SW, { headers: {}, body: u.ping }, u.E); assert.equal(msgs(u.E).length, 1); }
});
test('the real rules are in place (this turns from skipped to checked when that file is ready)', { skip: !realReady && 'api/_hq/responder-core.js does not export the new rules yet' }, async () => {
  const E = world({ core: REAL }), r = await D.handle(REQ, { stage: 'read', raw: raw(), vars: VARS }, { f: E.store.f, inbox: INBOX }); assert.equal(r.body.go, true); assert.equal(r.body.msg.contactKey, 'c:contactTest01');
});
