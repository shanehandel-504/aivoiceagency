// node --test tools/tests/responder-desk.test.mjs · Dec 21 2026 · the desk stages and the two automation files, all offline.
// No network and no sends: every web call goes to a small stand-in, every table is a list in memory, every phone is 414-555-01xx.
import test from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module'; import { readFileSync } from 'node:fs'; import { load, run } from './lib/flow-engine.mjs';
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
  const { ctx } = await brief0(), why = ['store-busy', 'card-error', 'not-stored', 'dropped']; let n = 0;
  for (const add of [async () => ({ ok: false, reason: 'store-busy' }), async () => { throw new Error('x'); }, async () => ({ ok: true, id: 'a', stored: false }), async () => ({ ok: true, id: 'a', stored: true, dropped: true })]) {
    const r = await ok('final', { msg: msgOf(), ctx }, { inbox: fakeInbox({ addCard: add }) }); assert.equal(r.saved, false); assert.equal(r.needs_shane, true); assert.ok(r.tags.includes('needs-shane-now')); assert.match(r.note, /card was not saved/);
    assert.equal(r.save_reason, why[n++]); }   // the run says why, in the store's own word
  const fine = await ok('final', { msg: msgOf(), ctx }, { inbox: fakeInbox() }); assert.deepEqual([fine.saved, fine.save_reason], [true, null]);
});
test('final · a full board that pushed an open card out says so and tags the contact', async () => {
  const { ctx } = await brief0(), r = await ok('final', { msg: msgOf(), ctx }, { inbox: fakeInbox({ addCard: async () => ({ ok: true, id: 'a', stored: true, pushed: 1 }) }) }); assert.equal(r.saved, true); assert.ok(r.tags.includes('needs-shane-now')); assert.match(r.note, /Inbox is full/);
  const q = await ok('final', { msg: msgOf(), ctx }); assert.doesNotMatch(q.note, /Inbox is full/);
});
test('final · the full-board note also shows on a paused message, and a stop is never tagged for it', async () => {
  const full = { inbox: fakeInbox({ addCard: async () => ({ ok: true, id: 'a', stored: true, pushed: 1 }) }) };
  const c = await brief0({}, { settled: { pausedUntil: Date.now() + 5 * 3600e3, parts: 1 } }), p = await ok('final', { msg: msgOf(), ctx: c.ctx }, full); assert.equal(p.route, 'paused'); assert.match(p.note, /Inbox is full/);
  const o = { message_text: 'STOP' }, b = await brief0(o), s = await ok('final', { msg: msgOf(o), ctx: b.ctx, stop_done: DONE }, full); assert.equal(s.route, 'stop'); assert.equal(s.tags.includes('needs-shane-now'), false); assert.match(s.note, /Inbox is full/);
});
test('final · STOP gives a row the drip list can read, with blanks left blank', async () => {
  const run = async (o, c) => { const b = await brief0(o, c), r = await ok('final', { msg: msgOf(o), ctx: b.ctx, stop_done: DONE }); return r; };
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
  await no('not-claimed', null); await no('not-right', { verdict: 'not-right' }); await no('sent-by-hand', { verdict: 'sent-by-hand' }); await no('test-card', { test: true }); await no('test-card', { test: undefined }); await no('contact-missing', {}, { contact: web({}, 404) }); await no('contact-missing', {}, { contact: null }); await no('contact-missing', {}, c({ id: 'someoneElse1' })); await no('contact-missing', { contactId: '' });
  await no('guard-not-set', {}, { vars: { from_ava: '4145550100' } }); await no('guard-not-set', {}, { vars: Object.assign({}, V, { ours: '' }) }); await no('owner-record', { contactId: 'ownerRecord01' }, c({ id: 'ownerRecord01' })); await no('our-number', {}, c({ phone: '414 555 0101' }));
  await no('opted-out', {}, c({ dnd: true })); await no('opted-out', {}, c({ dndSettings: { SMS: { status: 'active' } } })); await no('opted-out', { channel: 'EMAIL' }, c({ dndSettings: { Email: { status: 'active' } } })); await no('opted-out', {}, { stops: [{ phone10: '4145550123', brand: 'aic', at: new Date().toISOString() }] }); await no('opted-out', {}, { stops: [{ phone10: '4145550123' }] });
  for (const stops of [null, undefined, 'x', [{ error: 'read-failed' }]]) await no('stop-check-failed', {}, { stops });
  await no('window-closed', { channel: 'IG_DM', closesAt: Date.now() - 1 }); await no('window-closed', { channel: 'WHATSAPP', closesAt: 0 }); await no('empty', { reply: '  ' }); await no('words', {}, {}, { finalWords: () => false }); await no('words', {}, {}, { finalWords: () => ({ ok: false }) });
  for (const channel of ['IG_COMMENT', 'FB_COMMENT', 'GBP', 'UNKNOWN', '']) await no('not-sendable', { channel }); await no('no-phone', {}, c({ phone: '' })); await no('no-email', { channel: 'EMAIL' }, c({ email: '' })); await no('no-from-number', {}, { vars: VARS }); await no('no-from-number', { brand: 'aic' }, { vars: Object.assign({}, V, { from_aic: '' }) });
  assert.ok((await pre({}, { stops: [] })).payload); assert.ok((await pre({}, { stops: [{ phone10: '4145550123', at: new Date(Date.now() - 2200 * DAY).toISOString() }] })).payload); assert.ok((await pre({ channel: 'IG_DM', closesAt: Date.now() + 5000 }, { now: Date.now() + DAY })).payload);
});

// ---- fix round 1 (Dec 22 2026) · the desk half: each test here failed before its fix ------------------------
const DONE = { row: true, dnd: true, done: true, tries: 1, contact_key: 'p:4145550123', phone10: '4145550123', email: 'zz@example.com' }, STOPWORDS = ['STOP', 'ok stop', 'Stop texting me.', 'unsubscribe me', 'take my number off', 'no more texts', 'leave me alone', 'opt out'];
test('S1 · a STOP is never "busy": over the hourly cap it still goes on, with its row ready', async () => {
  const r = await ok('read', { raw: raw({ message_text: 'STOP' }), vars: VARS, capped: true }); assert.deepEqual([r.status, r.go, r.stop, r.body], [200, true, true, { ok: true }]); const { at, ...row0 } = r.stop_row; assert.ok(Date.parse(at) > 0); assert.deepEqual(row0, { contact_key: 'p:4145550123', phone10: '4145550123', email: '', channel: 'sms', reason: 'STOP', brand: 'ava', test: false });
  // the first look of the automation already found it: these rules follow, whatever they think of the words, and a row that is saved is not asked for again
  const g = await ok('read', { raw: raw({ message_text: 'arret' }), vars: VARS, capped: true, stop: true, stop_done: DONE }); assert.deepEqual([g.go, g.stop, g.stop_row, g.msg.stop], [true, true, null, true]); assert.ok((await ok('read', { raw: raw({ message_text: 'STOP' }), stop: true, stop_done: { row: true, dnd: false, done: false } })).stop_row);
  const q = await ok('read', { raw: raw(), vars: VARS, capped: true }); assert.deepEqual([q.status, q.go, q.stop, q.stop_row], [429, false, false, null]);   // a question still waits for the next hour
  for (const o of [{ direction: 'outbound' }, { contact_id: 'ownerRecord01' }, { e164_phone: '4145550100' }, { personal: true }]) { const x = await ok('read', { raw: raw(Object.assign({ message_text: 'STOP' }, o)), vars: VARS, capped: true, stop: true }); assert.deepEqual([x.go, x.stop, x.stop_row], [false, false, null], JSON.stringify(o)); }   // our own echo never opts anybody out
});
test('C · with the real rules every clear way to say stop is a stop at the desk, and a job is not', { skip: typeof REAL.isStop !== 'function' && 'the core does not export isStop yet' }, async () => {
  for (const t of STOPWORDS) { const r = await ok('read', { raw: raw({ message_text: t }), vars: VARS, capped: true }, { core: REAL }); assert.deepEqual([r.go, r.stop, !!r.stop_row], [true, true, true], t); }
  for (const t of ['We need a stop at the hotel on the way', 'Can you stop by Tuesday?', 'What does it cost?', 'this is spam', 'wrong number']) assert.equal((await ok('read', { raw: raw({ message_text: t }), vars: VARS }, { core: REAL })).stop, false, t);
  for (const t of STOPWORDS) { const b = await ok('brief', { msg: REAL.normalize(raw({ message_text: t })), contact: CONTACT, stops: [], vars: VARS }, { core: REAL }), box = fakeInbox(), r = await ok('final', { msg: REAL.normalize(raw({ message_text: t })), ctx: b.ctx, stop_done: DONE }, { core: REAL, inbox: box }); assert.deepEqual([b.ask, b.stop, r.route, r.dnd, r.needs_shane, box.cards[0].reply], [false, true, 'stop', true, !/^\W*(?:stop|stop ?all|unsubscribe|opt[ -]?out|cancel|end|quit)\W*$/i.test(t), null], t); assert.ok(box.cards[0].inbound.includes(t), t); }      // F3: a stop in their own words is shown to a person, the bare word is not
});
test('S1 · a burst with a whole part that says STOP is a stop; the same word lost in the middle of a longer message is left to the rules', async () => {
  const C = Object.assign({}, FC, { isStop: (t) => { const L = String(t).split('\n').map((x) => x.trim()).filter(Boolean); return L.length > 0 && [L[0], L[L.length - 1]].some((x) => /^(ok )?stop$/i.test(x)); } }), core = C, now = 1000000009000, two = (a, b) => [row({ text: a }), row({ text: b, run: '2', at_ms: 1000000001000 })];
  for (const [a, b] of [['how much', 'STOP'], ['ok stop', 'and thanks'], ['how much', 'ok stop']]) { const r = await ok('settle', { msg: msgOf({ message_text: b }), run: '2', now, rows: two(a, b) }, { core }); assert.equal(r.msg.stop, true, a + '|' + b); assert.equal(r.msg.rawText, a + '\n' + b); }
  const mid = await ok('settle', { msg: msgOf({ message_text: 'thanks' }), run: '2', now, rows: two('we start at the hotel\nstop\nthen the airport', 'thanks') }, { core }); assert.notEqual(mid.msg.stop, true); assert.equal(mid.msg.text, 'we start at the hotel\nstop\nthen the airport\nthanks');
  const old = await ok('settle', { msg: msgOf({ message_text: 'can you stop by at five' }), run: '2', now, rows: [row({ text: 'stop', at_ms: 900000000000 }), row({ text: 'can you stop by at five', run: '2', at_ms: 1000000001000 })] }, { core }); assert.notEqual(old.msg.stop, true);   // an old row of another talk is not a part of this one
  // the card keeps what the person really wrote
  const m = Object.assign(msgOf({ message_text: 'ok stop\nand send the driver home' }), { stop: true }), b = await ok('brief', { msg: m, contact: CONTACT, stops: [], vars: VARS }), box = fakeInbox(), r = await ok('final', { msg: m, ctx: b.ctx, stop_done: DONE }, { inbox: box }); assert.deepEqual([b.ask, b.stop, r.route], [false, true, 'stop']); assert.match(box.cards[0].inbound, /send the driver home/);
});
test('S3 · brief hands over a fuller stop row when the message itself had no phone or email', async () => {
  const m = msgOf({ message_text: 'STOP', e164_phone: '' }), first = { row: true, dnd: true, done: true, contact_key: 'c:contactTest01', phone10: '', email: '' };
  const a = await ok('brief', { msg: m, contact: CONTACT, stops: [], vars: VARS, stop_done: first }); assert.deepEqual([a.stop, a.ask, a.stop_row.contact_key, a.stop_row.phone10, a.stop_row.email], [true, false, 'p:4145550123', '4145550123', 'zz@example.com']);
  assert.equal((await ok('brief', { msg: m, contact: CONTACT, stops: [], vars: VARS, stop_done: DONE })).stop_row, null); assert.equal((await ok('brief', { msg: m, contact: null, stops: [], vars: VARS, stop_done: first })).stop_row, null); assert.ok((await ok('brief', { msg: m, contact: CONTACT, stops: [], vars: VARS })).stop_row); assert.deepEqual([(await brief0()).stop, (await brief0()).stop_row], [false, null]);
});
test('S4 · the note is true: "Do not disturb is on" only when it is, and a stop that did not hold goes to a person', async () => {
  const m = msgOf({ message_text: 'STOP' }), { ctx } = await brief0({ message_text: 'STOP' }), fin = async (stop_done, msg = m, core = FC) => { const box = fakeInbox(); return Object.assign(await ok('final', { msg, ctx, stop_done }, { inbox: box, core }), { card: box.cards[0] }); };
  const good = await fin(DONE); assert.deepEqual([good.route, good.dnd, good.needs_shane, good.tags.includes('needs-shane-now')], ['stop', true, false, false]);
  for (const [d, say, not] of [[{ row: true, dnd: false }, /Do Not Disturb could not be turned on/, /is on\b/i], [{ row: false, dnd: true }, /could not be saved on our stop list/, /are on our stop list/i], [{ row: false, dnd: false }, /could not be saved on our stop list[^]*could not be turned on/, /Disturb is on/i], [undefined, /could not/, /Disturb is on/i], ['x', /could not/, /Disturb is on/i]]) {
    const r = await fin(d); assert.equal(r.needs_shane, true, JSON.stringify(d)); assert.ok(r.tags.includes('needs-shane-now')); assert.match(r.note, say); assert.equal(not.test(r.note), false, r.note); assert.equal(r.card.needs_shane, true); assert.match(r.card.owner_alert, say); }
  // a test has no CRM record to mute, and a person with no CRM record has none either: only the row counts
  assert.equal((await fin({ row: true, dnd: false }, Object.assign({}, m, { test: true }))).needs_shane, false); assert.equal((await fin({ row: true, dnd: false }, Object.assign({}, m, { contactId: '' }))).needs_shane, false);
  if (realReady) { const r = await fin({ row: false, dnd: false }, m, REAL), g = await fin(DONE, m, REAL); assert.equal(/Do not disturb is on/i.test(r.note), false, r.note); assert.match(g.note, /Do not disturb is on/i); }
});
test('F · a test flag in any spelling is a test, and when unsure it is a test', async () => {
  for (const v of [true, 'true', 'True', 1, '1', 'yes', 'maybe']) for (const o of [{ test: v }, { customData: { test: v } }]) { const r = await ok('read', { raw: raw(Object.assign({ message_text: 'STOP' }, o)), vars: VARS }); assert.deepEqual([r.msg.test, r.stop_row.test], [true, true], JSON.stringify(o)); }
  for (const v of [false, 'false', 0, '0', 'no', '', null, undefined]) assert.equal((await ok('read', { raw: raw({ test: v }), vars: VARS })).msg.test, false, JSON.stringify(v));
  const box = fakeInbox(), m = Object.assign(msgOf(), { test: 'yes' }), b = await ok('brief', { msg: m, contact: CONTACT, stops: [], vars: VARS }); await ok('final', { msg: m, ctx: b.ctx }, { inbox: box }); assert.equal(box.cards[0].test, true);
});
test('S10 · presend reads only real stop rows: an error page or another step\'s answer is "not checked", never "no opt-out"', async () => {
  const no = async (stops) => { const r = await pre({}, { stops }); assert.deepEqual([r.payload, r.reason], [null, 'stop-check-failed'], JSON.stringify(stops)); };
  for (const stops of [[{ statusCode: 200, body: { contact: CONTACT } }], [{ statusCode: 200, headers: {}, body: '' }], [{ message: 'Data table not found' }], [{ errorMessage: 'x' }], [{ error: 'read-failed' }], [{ id: 'contactTest01', email: 'zz@example.com', phone: '4145550123' }], [{}, {}], [null], ['x'], [[]], [{ phone10: '4145550188' }, { message: 'x' }], {}, { rows: [] }, { contact_key: 'p:4145550188' }, '[]', 0, true]) await no(stops);
  for (const stops of [[], [{}], [{ contact_key: 'p:4145550188', phone10: '4145550188', email: '', id: 4, createdAt: 'x' }]]) assert.ok((await pre({}, { stops })).payload, JSON.stringify(stops));
  const g = async (stops) => (await ok('brief', { msg: msgOf(), contact: CONTACT, stops, vars: VARS })).ctx.gaps; assert.deepEqual(await g([{ message: 'Data table not found' }]), ['stop list']); assert.deepEqual(await g([{}]), []);
});
test('H · a newer stop on the board stops the last look, by contact id, phone or email; a board that did not load is a no', { skip: typeof INBOX.boardStop !== 'function' && 'the card store has no board check yet' }, async () => {
  const now = Date.now(), card = { at: now - 60000, receivedAt: now - 60000, keys: [] }, board = (list) => ({ cards: async () => list, boardStop: INBOX.boardStop }), stopped = (o) => INBOX.clean(Object.assign({ kind: 'staged-reply', channel: 'SMS', route: 'stop', inbound: 'STOP', at: now }, o));
  const say = async (box, more) => { const r = await pre(Object.assign({}, card, more), {}, box); return r.payload ? 'goes' : r.reason; };
  assert.equal(await say(board([])), 'goes'); assert.equal(await say(board([stopped({ contactId: 'contactTest01' })])), 'opted-out'); assert.equal(await say(board([stopped({ contactId: '', contact_key: 'p:4145550123' })])), 'opted-out'); assert.equal(await say(board([stopped({ contactId: 'x1', email: 'zz@example.com', route: 'suppressed' })])), 'opted-out');
  assert.equal(await say(board([stopped({ contactId: 'someoneElse1' })])), 'goes'); assert.equal(await say(board(null)), 'opted-out'); assert.equal(await say(board([]), { stopped: true }), 'opted-out'); assert.equal(await say({ cards: async () => { throw new Error('x'); }, boardStop: INBOX.boardStop }), 'opted-out');
});
test('W21 · the brain cards with developer words never reach the model', async () => {
  let seen = null; const core = Object.assign({}, FC, { wantsModel: (m, c) => { seen = c.brain; return true; } }); await ok('brief', { msg: msgOf(), contact: CONTACT, stops: [], vars: VARS }, { core }); assert.ok(seen.length > 50); assert.equal(seen.some((p) => /webhook|\bAPI\b|payload|endpoint/i.test(p.a)), false); const f = seen.find((p) => p.id === 'qa-028'); assert.match(f.a, /form tells AI100X to call the prospect/); assert.equal(seen.length, R('assets/data/site-brain-2027.json').pairs.length);
});

// ---- the two automation files, read and run offline ---------------------------------------------------------
const live = (file) => load(new URL('../responder-v2/live/' + file, import.meta.url)), RW = live('responder.sdk.js'), SW = live('sender.sdk.js'), kind = (w, k) => w.nodes.filter((n) => n.type.endsWith(k)), J = JSON.stringify;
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
    for (const n of kind(w, 'httpRequest')) { assert.deepEqual(n.p.options.response, { response: { fullResponse: true, neverError: n.config.retryOnFail !== true } }, n.name); assert.ok(n.p.options.timeout >= 8000); assert.equal(n.config.onError, 'continueRegularOutput', n.name); if (n.p.method === 'GET' || /HQ_FEED_URL/.test(n.p.url)) assert.equal(n.config.alwaysOutputData, true, n.name); }
    for (const n of kind(w, 'dataTable')) { for (const c of (n.p.filters || { conditions: [] }).conditions) if (n.name === 'Last pause (table)' && c.keyName === 'kind') assert.equal(c.keyValue, 'pause'); else assert.match(c.keyValue, c.condition === 'lt' ? /\|\| 0 \}\}$/ : /'none'/, n.name); assert.ok(['get', 'insert', 'update', 'upsert', 'deleteRows'].includes(n.p.operation)); if (n.p.operation === 'upsert' || n.p.operation === 'deleteRows') assert.equal(n.p.matchType, 'allConditions', n.name); assert.equal(n.config.onError, n.config.retryOnFail === true ? undefined : 'continueRegularOutput', n.name); if (['get', 'update'].includes(n.p.operation)) assert.equal(n.config.alwaysOutputData, true, n.name); }
    for (const n of kind(w, 'dataTable').filter((x) => x.p.operation === 'get')) for (const nx of w.next(n.name)) assert.equal(w.node(nx).config.executeOnce, true, nx);
    assert.equal(/Bearer [A-Za-z0-9]|\bsk-|\bpit-|\+1(?!4145550)\d{10}/.test(w.src), false); assert.equal(/\b(gpt|claude|gemini|llama|mistral|grok)[- ]?\d/i.test(w.src), false); assert.equal((w.src.match(/HQ_FEED_SECRET/g) || []).length, (w.src.match(/\$vars\.HQ_FEED_SECRET/g) || []).length);
  }
  // "Try again" works in the engine only for a step that stops the run, or for a web step that may raise an error (checked above). The others are tried again by the wires.
  for (const [w, n] of [[RW, 'Save the 24-hour pause'], [RW, 'Contact tags'], [SW, 'Report to the board']]) assert.deepEqual([w.node(n).config.retryOnFail, w.node(n).config.maxTries], [true, 3], n); for (const n of ['Halt drips', 'Turn on Do Not Disturb', 'Save the stop']) assert.notEqual(RW.node(n).config.retryOnFail, true, n);
  const h = RW.node('Halt drips'); assert.deepEqual(Object.keys(h.p.columns.value), ['human_replied', 'human_replied_at_ms']); assert.equal(h.p.dataTableId.value, 'lqHL7HZNrfFI6moP'); assert.equal(h.p.matchType, 'anyCondition'); assert.ok(!ancestors(RW, 'Halt drips').has('Read the message|0')); assert.deepEqual(RW.next('Secret OK?', 0), ['Halt drips']); assert.deepEqual(RW.next('Secret OK?', 1), ['Refuse (401)']);
  assert.equal(RW.node('Write one draft').p.modelId.value, 'MODEL_ID_HERE'); assert.equal(RW.node('Write one draft').p.modelId.cachedResultName, 'MODEL_NAME_HERE');
  for (const w of [RW, SW]) for (const [name, members] of w.groups) {   // a box on the canvas is one piece of the flow: one way in, one way out
    const inn = new Set(w.wires.filter((x) => !members.includes(x[0]) && members.includes(x[2])).map((x) => x[2])), out = new Set(w.wires.filter((x) => members.includes(x[0]) && !members.includes(x[2])).map((x) => x[0])); assert.ok(inn.size <= 1 && out.size <= 1, name + J([[...inn], [...out]])); for (const m of members) assert.ok(w.node(m), m);
  }
});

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
const noteOf = (E) => ((E.crm.find((q) => /\/notes$/.test(q.url)) || { body: {} }).body || {}).body || '', puts = (E) => E.crm.filter((q) => q.method === 'PUT').length, soon = (r, a, b) => r.ran.includes(a) && (!r.ran.includes(b) || r.ran.indexOf(a) < r.ran.indexOf(b));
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
    for (const text of ['ZZ-TEST What does it cost?', 'ZZ-TEST STOP', 'ZZ-TEST send me the invoice']) { const E = world({ core }); await run(RW, hook({ message_text: text }), E); assert.deepEqual(writes(E), [], text); assert.deepEqual(E.tables[STOPS].slice(1).map((x) => [x.contact_key, x.test]), /STOP/.test(text) ? [['p:4145550123', true]] : [], text); assert.equal(E.store.items.length, 1, text); assert.equal(E.store.items[0].test, true); assert.ok(E.tables[STATE].every((x) => x.test === true)); }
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
  for (const netDead of [false, true]) { const E = world({ offline: (q) => q.body && q.body.stage, netDead }), r = await run(RW, hook(), E); assert.deepEqual(r.reply, { status: 503, body: { ok: false, error: 'brain_offline' } }); assert.equal(E.tables[DRIP][0].human_replied, true); assert.deepEqual(writes(E), ['POST /contacts/contactTest01/notes', 'POST /contacts/contactTest01/tags']); assert.match(noteOf(E), /DRAFT DESK OFFLINE/); assert.match(r.alarm, /desk is offline/); assert.equal(/cost|414/.test(r.alarm), false); }
  for (const stage of ['brief', 'final']) { const E = world({ offline: (q) => q.body && q.body.stage === stage }), r = await run(RW, hook(), E); assert.equal(r.reply.status, 200); assert.deepEqual(writes(E), ['POST /contacts/contactTest01/notes', 'POST /contacts/contactTest01/tags'], stage); const note = E.crm.find((q) => /notes$/.test(q.url)).body.body; assert.match(note, /DRAFT DESK OFFLINE/); assert.equal(/497|https/.test(note), false); assert.deepEqual(E.crm.find((q) => /tags$/.test(q.url)).body.tags, ['needs-shane-now']); }
  const S = world({ offline: (q) => q.body && q.body.stage === 'settle' }); await run(RW, hook(), S); assert.equal(S.store.items.length, 1);   // the burst step failed: the message is still answered
  const M = world(); M.model = { error: 'quota' }; await run(RW, hook(), M); assert.equal(M.store.items.length, 1); assert.equal(M.store.items[0].source, 'rule');
  const T = world(); T.down = (n) => ['Recent messages (table)', 'Keep this message', 'Calls by phone', 'Call page', 'Trip sheet', 'Stop rows', 'Client row', 'Halt drips'].includes(n); const t = await run(RW, hook(), T); assert.equal(T.store.items.length, 1); assert.match(noteOf(T), /stop list/); assert.match(t.alarm, /follow-ups/);
});
test('run · 200 drafts an hour, then "busy", and the follow-ups still stop', async () => {
  const E = world(); E.data.hour = Array.from({ length: 200 }, () => Date.now() - 1000); const r = await run(RW, hook(), E); assert.equal(r.reply.status, 429); assert.equal(E.tables[DRIP][0].human_replied, true); assert.equal(E.store.items.length, 0); assert.equal(E.data.hour.length, 200);
  const O = world(); O.data.hour = Array.from({ length: 300 }, () => Date.now() - 3700000); assert.equal((await run(RW, hook(), O)).reply.status, 200); assert.equal(O.data.hour.length, 1);
  const echo = world(); await run(RW, hook({ direction: 'outbound' }), echo); assert.equal(echo.data.hour.length, 0);   // our own echoes never use up the hour
  const big = world(); assert.equal((await run(RW, hook({ message_text: 'How much? ' + 'x'.repeat(400000) }), big)).reply.status, 200);
});

// ---- fix round 1 (Dec 22 2026) · the flow half: each test here failed before its fix ------------------------
const dead = (q) => !!(q.body && q.body.stage), newRows = (E) => E.tables[STOPS].slice(1), HOUR_FULL = () => Array.from({ length: 200 }, () => Date.now() - 1000);
test('S1 S2 G · a plain STOP is saved and muted before the first call to our server, over the cap and with the server down', { skip: !inboxReady }, async () => {
  for (const [name, o, hour] of [['normal', {}, 0], ['over the cap', {}, 1], ['server down', { offline: dead }, 0], ['no network', { offline: dead, netDead: true }, 1]]) {
    const E = world(o); if (hour) E.data.hour = HOUR_FULL(); const r = await run(RW, hook({ message_text: 'STOP' }), E), row = newRows(E);
    assert.equal(row.length, 1, name); assert.deepEqual([row[0].contact_key, row[0].phone10, row[0].channel, row[0].reason, row[0].brand, row[0].test], ['p:4145550123', '4145550123', 'sms', 'STOP', 'ava', false], name); assert.ok(Date.now() - Date.parse(row[0].at) < 60000); assert.equal(puts(E), 1, name);
    assert.ok(soon(r, 'Save the stop', 'Read the message') && soon(r, 'Turn on Do Not Disturb', 'Read the message') && soon(r, 'Halt drips', 'Save the stop'), J(r.ran)); assert.notEqual(r.reply.status, 429, name); if (hour) assert.equal(E.data.hour.length, 200);
    if (o.offline) { assert.equal(r.reply.status, 503); assert.match(r.alarm, /desk is offline/); assert.match(noteOf(E), /STOP received.*on our stop list.*Do Not Disturb is on/); assert.equal(/turn (?:it )?on (?:by hand|Do Not)/i.test(noteOf(E)), false); } else { assert.equal(r.alarm, null, name); assert.equal(E.store.items[0].route, 'stop'); assert.equal(E.asked, undefined); }
  }
  const X = world({ offline: dead }), x = await run(RW, hook({ contact_id: '' }), X); assert.equal(X.crm.length, 0); assert.match(x.alarm, /desk is offline/);   // nobody to write a note on: the alarm still tells a person
  for (const o of [{ direction: 'outbound' }, { contact_id: 'ownerRecord01', message_text: 'STOP' }, { e164_phone: '+14145550100', message_text: 'STOP' }]) { const N = world({ offline: dead }), n = await run(RW, hook(o), N); assert.equal(n.alarm, null, J(o)); assert.equal(newRows(N).length, 0); assert.equal(N.crm.length, 0); }   // our own echo is not worth an alarm
});
const HITS = ['STOP', 'stop.', 'Stop!!', 'ok stop', 'Please stop', 'STOP ALL', 'stop please', 'unsubscribe', 'Unsubscribe me', 'opt out', 'Opt-out', 'stop texting me', 'Stop calling me.', 'cancel', 'END', 'quit', 'No thanks\nSTOP', 'STOP\nsent from my phone', '<p>STOP</p>', 'STOP\n\nOn Mon, Dec 21, 2026 Zz wrote:\n> Reply STOP to opt out\n> thanks', 'Name: Zz\nMessage: STOP'];
const MISSES = ['Can you stop by at 5?', 'one stop at the airport', "please don't stop", 'cancel my 4 pm ride', 'What does it cost?', 'Stop 1 is the hotel', 'hello\nstop\nmore words here', 'Do you stop robocalls?', 'STOP\nSTART', 'non-stop please', 'no stop', 'end of the month works', 'Hi there\n> STOP', 'не стоп STOP', 'we need two cars\nand one extra stop'];
test('G · the Guard knows a small list only, and never calls a normal message a stop', async () => {
  for (const t of HITS) { const E = world({ offline: dead }); await run(RW, hook({ message_text: t }), E); assert.equal(newRows(E).length, 1, t); assert.equal(puts(E), 1, t); if (REAL.isStop && t[0] !== '<') assert.equal(REAL.isStop(REAL.normalize(raw({ message_text: t })).text), true, 'the rules agree: ' + t); }
  for (const t of MISSES) { const E = world({ offline: dead }); await run(RW, hook({ message_text: t }), E); assert.equal(newRows(E).length, 0, t); assert.equal(puts(E), 0, t); }
  const shapes = [{ message_text: '', message: { body: 'STOP' } }, { message_text: '', body: 'STOP' }, { message_text: '', customData: { message_text: 'STOP' } }, { message_text: '', comment_text: 'STOP' }, { message_text: '', message: 'STOP', channel: 'email', e164_phone: '', email: 'zz@example.com' }];
  for (const o of shapes) { const E = world({ offline: dead }); await run(RW, hook(o), E); assert.equal(newRows(E).length, 1, J(o)); if (o.email) assert.deepEqual([newRows(E)[0].contact_key, newRows(E)[0].email, newRows(E)[0].channel], ['e:zz@example.com', 'zz@example.com', 'email']); }
});
test('S3 C · an opt-out in any other words is saved right after the first read, before the 4-second wait', { skip: !inboxReady || typeof REAL.isStop !== 'function' }, async () => {
  for (const t of ['take my number off your list', 'leave me alone', 'no more texts please']) { const E = world({ core: REAL }), r = await run(RW, hook({ message_text: t }), E); assert.ok(soon(r, 'Save the stop', 'Wait 4 seconds') && soon(r, 'Turn on Do Not Disturb', 'Wait 4 seconds') && r.ran.includes('Wait 4 seconds'), t + J(r.ran)); assert.equal(newRows(E).length, 1); assert.equal(puts(E), 1); assert.equal(E.asked, undefined); assert.equal(E.store.items[0].route, 'stop'); assert.match(E.store.items[0].inbound, new RegExp(t.slice(0, 12))); assert.equal(r.alarm, null); }
  const U = world({ core: REAL }); await run(RW, hook({ message_text: 'this is spam' }), U); assert.equal(newRows(U).length, 0); assert.equal(puts(U), 0); assert.equal(U.store.items[0].route, 'held'); assert.equal(U.store.items[0].reply, ''); assert.equal(U.store.items[0].needs, true);
});
test('F9 F1 · the opt-outs the texts and DMs lost: one stop row, one Do Not Disturb, no reply, and a person is told', { skip: !inboxReady || typeof REAL.isStop !== 'function' }, async () => {
  for (const t of ['I want off this list', 'take my address off your mailing list', 'Please cease all communication', 'Take me off your email list and never contact me again.', 'please remove our number', 'we already have someone, stop']) for (const o of [{}, { channel: 'instagram_dm' }, { channel: 'email', email: 'zz@example.com' }]) {
    const E = world({ core: REAL }), at = t + J(o), r = await run(RW, hook(Object.assign({ message_text: t }, o)), E); assert.equal(newRows(E).length, 1, at); assert.ok(['sms', 'email'].includes(newRows(E)[0].channel), at); assert.equal(puts(E), 1, at); assert.equal(E.asked, undefined, at); assert.deepEqual([E.store.items[0].route, E.store.items[0].reply, E.store.items[0].needs], ['stop', '', true], at); assert.equal(r.alarm, null, at); }
  const S = world({ core: REAL }); await run(RW, hook({ message_text: 'STOP' }), S); assert.equal(newRows(S).length, 1); assert.equal(S.store.items[0].needs, false);
  const W = world({ core: REAL }); await run(RW, hook({ message_text: "don't call me, just text" }), W); assert.deepEqual([newRows(W).length, puts(W), W.store.items[0].route, W.store.items[0].needs], [0, 0, 'held', true]);      // they asked for another way, not for silence
});
test('S3 · a STOP that came with only a contact id is saved again with the phone and email the CRM knows, once', { skip: !inboxReady }, async () => {
  const E = world({ contact: { email: 'zz@example.com' } }), r = await run(RW, hook({ message_text: 'STOP', e164_phone: '' }), E); assert.deepEqual(newRows(E).map((x) => [x.contact_key, x.phone10, x.email]), [['c:contactTest01', '', ''], ['p:4145550123', '4145550123', 'zz@example.com']]); assert.equal(newRows(E)[0].at, newRows(E)[1].at); assert.equal(r.ran.filter((x) => x === 'Final (check, save the card)').length, 1); assert.equal(r.alarm, null);
  const P = world({ contact: { email: 'zz@example.com' } }); await run(RW, hook({ message_text: 'STOP' }), P); assert.deepEqual(newRows(P).map((x) => [x.contact_key, x.email]), [['p:4145550123', 'zz@example.com']]);   // same person, same moment: the row is filled in, not doubled
});
test('S4 · three real tries for the row, Do Not Disturb and the follow-ups; the note says what really happened', { skip: !inboxReady }, async () => {
  const crmDown = (n) => { let k = 0; return (q) => q.method === 'PUT' && ++k <= n; };
  const late = world({ offline: crmDown(2), contact: { email: '' } }); late.down = (n, k) => ['Save the stop', 'Halt drips'].includes(n) && k <= 2; let r = await run(RW, hook({ message_text: 'STOP' }), late);
  assert.equal(newRows(late).length, 1); assert.equal(r.web.filter((q) => q.method === 'PUT').length, 3); assert.equal(late.hits['Halt drips'], 3); assert.equal(late.hits['Save the stop'], 3); assert.equal(late.tables[DRIP][0].human_replied, true); assert.equal(r.alarm, null); assert.equal(/could not/i.test(noteOf(late)), false);
  const mute = world({ offline: crmDown(99) }); r = await run(RW, hook({ message_text: 'STOP' }), mute); assert.equal(newRows(mute).length, 1); assert.match(noteOf(mute), /Do Not Disturb could not be turned on/); assert.match(r.alarm, /opt-out/); assert.equal(mute.store.items[0].needs, true); assert.ok(mute.crm.some((q) => /\/tags$/.test(q.url) && q.body.tags.includes('needs-shane-now'))); assert.ok(r.web.filter((q) => q.method === 'PUT').length <= 9);
  const list = world(); list.down = (n) => n === 'Save the stop'; r = await run(RW, hook({ message_text: 'STOP' }), list); assert.equal(newRows(list).length, 0); assert.equal(puts(list) >= 1, true); assert.match(noteOf(list), /could not be saved on our stop list/); assert.match(r.alarm, /opt-out/); assert.equal(list.store.items.length, 1);
  const drips = world(); drips.down = (n) => n === 'Halt drips'; r = await run(RW, hook(), drips); assert.equal(drips.hits['Halt drips'], 3); assert.equal(drips.store.items.length, 1); assert.match(r.alarm, /follow-ups/);
  const both = world({ offline: (q) => dead(q) || q.method === 'PUT' }); both.down = (n) => n === 'Save the stop'; r = await run(RW, hook({ message_text: 'STOP' }), both); assert.match(noteOf(both), /could not be saved on our stop list.*could not be turned on/s); assert.ok(both.crm.some((q) => /\/tags$/.test(q.url))); assert.match(r.alarm, /desk is offline.*opt-out/);
});
test('S4 · tags and the 24-hour pause are tried three times for real, a lost note raises the alarm, and a good run is quiet', { skip: !inboxReady }, async () => {
  const say = { message_text: 'send me the invoice' }, crmNo = (re, n) => { let k = 0; return (q) => re.test(q.url) && ++k <= n; };
  const a = world({ offline: crmNo(/\/tags$/, 2) }); a.down = (n, k) => n === 'Save the 24-hour pause' && k <= 2; let r = await run(RW, hook(say), a); assert.equal(r.web.filter((q) => /\/tags$/.test(q.url)).length, 3); assert.equal(a.tables[STATE].filter((x) => x.kind === 'pause').length, 1); assert.equal(r.alarm, null);
  const b = world({ offline: crmNo(/\/tags$/, 99) }); r = await run(RW, hook(say), b); assert.equal(r.web.filter((q) => /\/tags$/.test(q.url)).length, 3); assert.match(r.alarm, /tags/);
  const c = world({ offline: crmNo(/\/notes$/, 99) }); r = await run(RW, hook(), c); assert.equal(r.web.filter((q) => /\/notes$/.test(q.url)).length, 1); assert.match(r.alarm, /note/);   // a note is never written twice
  const d = world(); d.down = (n) => n === 'Save the 24-hour pause'; r = await run(RW, hook(say), d); assert.match(r.alarm, /pause/); assert.ok(d.crm.some((q) => /\/tags$/.test(q.url)));
  const e = world(); r = await run(RW, hook(say), e); assert.equal(r.alarm, null);
});
test('F G · a test in any spelling writes its stop row marked test and never touches the CRM', { skip: !inboxReady }, async () => {
  for (const o of [{ message_text: 'ZZ-TEST STOP' }, { message_text: 'zz-test [case 4] stop' }, { message_text: 'STOP', test: 'yes' }, { message_text: 'STOP', test: 1 }, { message_text: 'STOP', customData: { test: 'true' } }, { message_text: 'STOP', test: 'maybe' }]) for (const off of [null, dead]) { const E = world(off ? { offline: off } : {}); await run(RW, hook(o), E); assert.deepEqual(newRows(E).map((x) => [x.contact_key, x.test]), [['p:4145550123', true]], J(o)); assert.deepEqual(writes(E), [], J(o)); }
  for (const t of [false, 'false', 0, '0', 'no', '']) { const E = world(); await run(RW, hook({ message_text: 'STOP', test: t }), E); assert.equal(newRows(E)[0].test, false, J(t)); assert.equal(puts(E), 1); }
});
test('S10 · a failed stop-list read is passed on as failed, with the engine handing over our own keys', { skip: !inboxReady }, async () => {
  const E = world(); E.down = (n) => n === 'Stop rows'; const r = await run(RW, hook(), E); assert.match(noteOf(E), /Not checked.*stop list/); assert.notEqual(E.store.items[0].route, 'suppressed'); assert.equal(r.alarm, null);
  const N = world(); N.tables[STOPS].push({ contact_key: null, phone10: '4145550123', email: null, channel: 'sms', reason: 'STOP', brand: 'aic', at: new Date().toISOString(), test: null }); await run(RW, hook(), N); assert.equal(N.store.items[0].route, 'suppressed'); assert.equal(/Not checked/.test(noteOf(N)), false);
});
test('S11 S2 · a step that breaks and hands over the answer before it is never read as "done"', { skip: !inboxReady }, async () => {
  for (const [name, text, want] of [['Final (check, save the card)', 'send me the invoice', /desk is offline/], ['Brief', 'What does it cost?', /desk is offline/], ['Read the message', 'STOP', /desk is offline/], ['Turn on Do Not Disturb', 'STOP', /opt-out/], ['Contact note (staged draft)', 'What does it cost?', /note/], ['Contact tags', 'send me the invoice', /tags/]]) { const E = world(); E.crash = (n) => n === name; const r = await run(RW, hook({ message_text: text }), E); assert.match(String(r.alarm), want, name); if (/desk/.test(want.source)) assert.match(noteOf(E), /DRAFT DESK OFFLINE/, name); }
  for (const name of ['Settle the burst', 'Read contact', 'Find conversation', 'Read last 15 messages']) { const E = world(); E.crash = (n) => n === name; const r = await run(RW, hook(), E); assert.equal(E.store.items.length, 1, name); assert.equal(r.alarm, null, name); }
});
test('J · at the end of a run only our own old message rows of the same person go, after 48 hours; a pause row always stays', { skip: !inboxReady }, async () => {
  const E = world(), old = Date.now() - 49 * 3600000, near = Date.now() - 47 * 3600000, mk = (contact_key, kind, at_ms, until_ms = 0) => ({ contact_key, kind, channel: 'SMS', text: 'x', at_ms, until_ms, run: '0', test: false });
  E.tables[STATE].push(mk('c:contactTest01', 'in', old), mk('c:contactTest01', 'pause', old), mk('c:contactTest01', 'in', near), mk('c:contactTest01', 'pause', near), mk('c:contactTest01', 'other', old), mk('c:someoneElse1', 'in', old)); const before = E.tables[STOPS].length;
  const r = await run(RW, hook(), E); assert.deepEqual(E.tables[STATE].map((x) => [x.contact_key, x.kind, x.at_ms === old]), [['c:contactTest01', 'pause', true], ['c:contactTest01', 'in', false], ['c:contactTest01', 'pause', false], ['c:contactTest01', 'other', true], ['c:someoneElse1', 'in', true], ['c:contactTest01', 'in', false]]); assert.equal(E.tables[STOPS].length, before); assert.equal(r.alarm, null);
  const X = world(); X.tables[STATE].push(mk('anon:9', 'in', old)); await run(RW, hook({ contact_id: '', e164_phone: '', email: '' }), X); assert.equal(X.tables[STATE].length, 2); assert.equal(kind(RW, 'dataTable').filter((n) => n.p.operation === 'deleteRows').length, 1); assert.equal(kind(RW, 'dataTable').find((n) => n.p.operation === 'deleteRows').p.dataTableId.value, STATE);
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
test('S11 · "sent" needs proof from the CRM: an answer handed over from the step before, or a 2xx with no message id, is "not sure"', { skip: !inboxReady }, async () => {
  const c = await tapped(); c.E.crash = (n) => n === 'Send the approved reply'; const r = await run(SW, { headers: {}, body: c.ping }, c.E); assert.equal(msgs(c.E).length, 0); assert.equal(c.state(), 'claimed'); assert.ok(!r.ran.includes('Report to the board'));
  for (const body of ['', {}, { ok: true }, { ok: true, payload: { type: 'SMS' }, messageId: 'x' }, { message: 'queued' }]) { const u = await tapped({ send: () => ({ statusCode: 200, body }) }); await run(SW, { headers: {}, body: u.ping }, u.E); assert.equal(u.state(), 'claimed', J(body)); }
  for (const body of [{ messageId: 'messageTest01' }, { conversationId: 'c1', messageIds: ['messageTest02'] }, { emailMessageId: 'mailTest01' }]) { const y = await tapped({ send: () => ({ statusCode: 201, body }) }); await run(SW, { headers: {}, body: y.ping }, y.E); assert.equal(y.state(), 'sent', J(body)); }
});
test('S4 S10 · the board report is tried three times for real; a stop list that failed to load is a no', { skip: !inboxReady }, async () => {
  let k = 0; const t = await tapped({ offline: (q) => /responder-sent/.test(q.url) && ++k <= 2 }), r = await run(SW, { headers: {}, body: t.ping }, t.E); assert.equal(r.web.filter((q) => /responder-sent/.test(q.url)).length, 3); assert.equal(t.state(), 'sent'); assert.equal(msgs(t.E).length, 1);
  for (const how of ['down', 'crash']) { const s = await tapped(); s.E[how] = (n) => n === 'Stop rows'; await run(SW, { headers: {}, body: s.ping }, s.E); assert.equal(msgs(s.E).length, 0, how); assert.equal(s.E.store.items[0].approval.reason, 'stop-check-failed', how); }
  const p = await tapped(); p.E.crash = (n) => n === 'Presend check (server)'; await run(SW, { headers: {}, body: p.ping }, p.E); assert.equal(msgs(p.E).length, 0); assert.equal(p.E.store.items[0].approval.reason, 'check-offline');
  const h = await tapped(); const stop = await INBOX.addCard(h.E.store.f, { kind: 'staged-reply', tag: '[STAGED AI REPLY]', channel: 'SMS', brand: 'ava', contactId: 'contactTest01', route: 'stop', inbound: 'STOP', reply: '', at: Date.now() + 1000, received_at: Date.now() + 1000, test: false }); assert.equal(stop.ok, true); await run(SW, { headers: {}, body: h.ping }, h.E); assert.equal(msgs(h.E).length, 0, 'the board holds a newer stop');
});
// ---- review of Dec 22 2026, 4:40 AM · each test here failed before its fix ----------------------------------
test('V1 V2 · a test STOP under any of the test names mutes nobody, and never silences the real person on that phone', { skip: !inboxReady || typeof REAL.isStop !== 'function' }, async () => {
  for (const o of [{ test: true }, { is_test: true }, { isTest: 'true' }, { customData: { is_test: '1' } }, { customData: { isTest: true } }, { message_text: 'ZZ-TEST STOP' }]) {
    const E = world({ core: REAL }); await run(RW, hook(Object.assign({ message_text: 'STOP' }, o)), E); assert.equal(puts(E), 0, J(o)); assert.deepEqual(newRows(E).map((x) => x.test), [true], J(o)); assert.deepEqual(writes(E), [], J(o));
    E.tables[STATE].forEach((x) => { x.at_ms -= 60000; }); await run(RW, hook({ message_text: 'What does it cost?' }), Object.assign(E, { run: 2 })); const c = E.store.items.find((x) => !x.test); assert.equal(c.route, 'answer', J(o)); assert.match(c.reply, /497/);
  }
  { const E = world({ core: REAL }), h = hook({ message_text: 'STOP' }); h.body = { body: h.body, test: true }; await run(RW, h, E); assert.equal(puts(E), 0); assert.deepEqual(newRows(E).map((x) => x.test), [true]); assert.deepEqual(E.store.items.map((x) => x.test), [true]); }      // the flag beside a wrapped body reaches the server too
  const L = world({ core: REAL }); await run(RW, hook({ message_text: 'STOP', is_test: 'false', isTest: 0, test: '' }), L); assert.equal(puts(L), 1); assert.equal(newRows(L)[0].test, false);      // a plain "no" is a real STOP
  const who = { contactId: 'c1', phone: '4145550123', email: '' }, mine = (o) => Object.assign({ contact_key: 'p:4145550123', phone10: '4145550123', email: '', at: new Date().toISOString() }, o);
  for (const v of [true, 'true', 1]) { assert.equal(D.optedOut([mine({ test: v })], who, Date.now()), 0); assert.ok(D.optedOut([mine({ test: v })], Object.assign({ test: true }, who), Date.now()) > 0); }
  for (const v of [false, 'false', '', null, undefined, 0]) assert.ok(D.optedOut([mine({ test: v })], who, Date.now()) > 0, String(v)); assert.ok(D.optedOut([mine({ test: true }), mine({ test: false })], who, Date.now()) > 0);
});
test('V3 · a pause that ended stays ended, even behind sixty newer rows and with its tag still on', { skip: !inboxReady || typeof REAL.isStop !== 'function' }, async () => {
  const H = 3600000, now = Date.now(), mk = (kind, at_ms, until_ms = 0, test = false) => ({ contact_key: 'c:contactTest01', kind, channel: 'SMS', text: 'x', at_ms, until_ms, run: 'old', test });
  const busy = (E) => { for (let i = 0; i < 60; i++) E.tables[STATE].push(mk('in', now - 20 * H + i * 60000)); return E; }, ask = async (E) => { await run(RW, hook(), E); return E.store.items[0]; };
  const ended = busy(world({ core: REAL, contact: { tags: ['ai_paused_24h'] } })); ended.tables[STATE].unshift(mk('pause', now - 30 * H, now - 6 * H)); const c = await ask(ended); assert.deepEqual([c.route, c.pausedUntil || null], ['answer', null]);
  const running = busy(world({ core: REAL })); running.tables[STATE].unshift(mk('pause', now - 21 * H, now + 3 * H)); assert.equal((await ask(running)).route, 'paused');
  const tests = busy(world({ core: REAL })); tests.tables[STATE].unshift(mk('pause', now - 21 * H, now + 3 * H, true)); assert.equal((await ask(tests)).route, 'answer');      // a pause a test left behind is not theirs
});
test('V4 · a question about the word STOP is not an opt-out, in the first check and in the rules', { skip: !inboxReady || typeof REAL.isStop !== 'function' }, async () => {
  for (const t of ['What happens when a customer replies: STOP?', 'What happens when a customer replies: STOP', 'If a caller texts: stop', 'How do you handle: STOP?', 'Can AVA block the word: stop?']) { const E = world({ core: REAL }); await run(RW, hook({ message_text: t }), E); assert.equal(newRows(E).length, 0, t); assert.equal(puts(E), 0, t); assert.notEqual(E.store.items[0].route, 'stop', t); }
  for (const t of ['Message: STOP', 'How can we help: STOP', 'Name: Zz\nHow can we help you: stop texting me', 'How can we help you: stop?', 'I told your guy twice: STOP']) { const E = world({ core: REAL }); await run(RW, hook({ message_text: t }), E); assert.equal(newRows(E).length, 1, t); assert.equal(puts(E), 1, t); assert.equal(E.store.items[0].route, 'stop', t); }
});
test('the real rules are in place (this turns from skipped to checked when that file is ready)', { skip: !realReady && 'api/_hq/responder-core.js does not export the new rules yet' }, async () => {
  const E = world({ core: REAL }), r = await D.handle(REQ, { stage: 'read', raw: raw(), vars: VARS }, { f: E.store.f, inbox: INBOX }); assert.equal(r.body.go, true); assert.equal(r.body.msg.contactKey, 'c:contactTest01');
});
