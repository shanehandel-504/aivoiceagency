// node --test tools/tests/pr240-bugs.test.mjs · Dec 22 2026 · the seven review findings on PR 240, one named test each.
// Every test runs the code that ships: the board's own server file, the two automation files and the older copies that are switched on today.
// All offline: the card store, the tables, the CRM and Gmail are stand-ins, and every person is made up.
import test from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module'; import { readFileSync } from 'node:fs'; import { createHash } from 'node:crypto';
import { load, run, board } from './lib/flow-engine.mjs'; import { loadMail, mailRun } from './lib/mail-engine.mjs';
process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_TESTSTORE_abcdef'; process.env.HQ_FEED_SECRET = 'feed-secret-for-pr240-tests-000000'; delete process.env.HQ_FEED_SECRET_SHA256;
const require = createRequire(import.meta.url), R = (p) => require('../../' + p), at = (p) => new URL('../../' + p, import.meta.url), text = (p) => readFileSync(at(p), 'utf8'), J = JSON.stringify, HOUR = 3600000;
const RW = load(at('tools/responder-v2/live/responder.sdk.js')), SW = load(at('tools/responder-v2/live/sender.sdk.js')), MW = loadMail(at('tools/gmail-drafter/live/drafter.sdk.js'));
const REQ = { headers: { authorization: 'Bearer ' + process.env.HQ_FEED_SECRET } };
const cold = () => { const k = require.resolve('../../api/_hq/inbox.js'); delete require.cache[k]; return require(k); };   // a second copy of our server, with an empty memory
const card = (n, o = {}) => Object.assign({ feed: 'responder', kind: 'staged-reply', version: '2.2', at: Date.now(), channel: 'sms', brand: 'ava', route: 'answer', why: 'price', contactId: 'contactTest' + n, contact_name: 'Zz Tester ' + n, inbound: 'ZZ-TEST How much is it? ' + n, reply: 'It is $497/month + talk time.\nhttps://aivoiceagency.ai/book', test: true }, o);

// ---- Gmail, as a stand-in ----
const BOX = 'inbox@work-example.com', sha = (v) => createHash('sha256').update(v).digest('hex'), PR = { inboxPrint: sha(BOX), ownPrint: sha('owner@home-example.com') }, MAIL = R('api/_hq/mail-desk.js');
const mail = (id, headers = {}) => ({ id: 'm' + id, threadId: 't' + id, from: { value: [{ name: 'Pat Example', address: 'pat' + id + '@shop-example.com' }] }, subject: 'Pricing', text: 'How much is it for a plumbing shop?', headers: Object.assign({ date: 'Date: ' + new Date().toUTCString() }, headers) });
const mailWorld = (mails, gmail, store = {}) => ({ mails, store, call(n, v, calls) {
  const http = (code, b) => ({ statusCode: code, headers: {}, body: JSON.parse(J(b)) }); if (n.name.startsWith('Which inbox')) return http(200, { emailAddress: BOX });
  if (n.type.includes('openAi')) return { error: 'the model is off in this test' };
  if (n.type === 'n8n-nodes-base.gmail') { const d = { threadId: v(n.p.options.threadId), text: v(n.p.message) }; calls.gmail.push(d); return gmail(d); }
  const body = JSON.parse(v(n.p.jsonBody)); if (/ingest$/.test(v(n.p.url))) { calls.cards.push(body); return http(200, { ok: true }); } const r = MAIL.handle(body.stage, body, PR); return http(r.code, r.body); } });
const saved = (d) => ({ id: 'draft-' + d.threadId, message: { id: 'msg-' + d.threadId, threadId: d.threadId } });

test('PR 240 · 1 · every web request asks for the full response in the one place it is read (options.response.response)', () => {
  const steps = [RW, SW, MW].flatMap((w) => w.nodes.filter((n) => n.type.endsWith('httpRequest')).map((n) => [w.name + ' · ' + n.name, n.p.options])); assert.ok(steps.length >= 15, 'found ' + steps.length);
  for (const [name, o] of steps) { assert.equal(o.response.response.fullResponse, true, name); assert.equal(o.response.response.response, undefined, name + ' is nested one level too deep'); }
  const old = text('tools/gmail-drafter/build-drafter-v1.mjs'), resp = new Function('return ' + /const resp = (\{.*\});/.exec(old)[1])(); assert.equal(resp.response.fullResponse, true); assert.equal(resp.response.response, undefined); assert.equal((old.match(/response: resp\b/g) || []).length, 3);
  // and it matters: with the answer in the right shape the inbox guard lets the right mailbox through
  const c = mailRun(MW, mailWorld([mail(1)], saved)); assert.equal(c.gmail.length, 1);
});

test('PR 240 · 2 · two servers that write in the same moment lose no card, and a tap never wipes a new card', async () => {
  const S = board(12), A = cold(), B = cold(), C = cold(); await Promise.all(Array.from({ length: 24 }, (_, i) => [A, B, C][i % 3].ingest(S.f, REQ, card(i))));
  assert.equal(S.files.cards.length, 24); assert.equal(new Set(S.files.cards.map((x) => x.contactId)).size, 24); assert.ok(S.crossed > 0, 'the writers never crossed, so this proved nothing');
  const id = S.files.cards[0].id; await Promise.all([A.review(S.f, { id, action: 'reviewed' }), B.ingest(S.f, REQ, card(90)), C.ingest(S.f, REQ, card(91))]);
  assert.equal(S.files.cards.length, 26); assert.equal(S.files.cards.find((x) => x.id === id).reviewed, true);
});

test('PR 240 · 3 · a board that cannot be read is never written over', async () => {
  const S = board(), A = cold(); for (let i = 0; i < 3; i++) await A.ingest(S.f, REQ, card(i)); const before = J(S.files.cards), id = S.files.cards[0].id;
  for (const broken of [async () => { throw new Error('timeout'); }, async () => ({ ok: false, status: 500 }), async () => ({ ok: true, status: 200, headers: { get: () => null }, json: async () => { throw new Error('half a file'); } })]) {
    let puts = 0; const f = async (u, q = {}) => { if (q.method === 'PUT') { puts++; return S.f(u, q); } return broken(); };
    const B = cold(), r = await B.ingest(f, REQ, card(9)); assert.equal(puts, 0, 'wrote without a good read'); assert.notEqual(r.body.stored, true); assert.ok(r.code >= 500 || r.body.ok === false, J(r));
    const v = await B.review(f, { id, action: 'reviewed' }); assert.equal(puts, 0); assert.notEqual(v.ok, true); assert.equal(J(S.files.cards), before);
  }
});

test('PR 240 · 4 · the 24-hour pause ends by itself, even with the tag still on the contact, at 25 hours and at 50 hours', async () => {
  const STATE = 'VeraZhrl3HdJ9P8n', INBOX = R('api/_hq/inbox.js'), D = R('api/_hq/responder-desk.js'), S = board(); INBOX._reset();
  const tables = { [STATE]: [], lqHL7HZNrfFI6moP: [], aq4fr6bHUadh69Oe: [], '3ccB7m5Y3uqEtikc': [], IlNrLRy99JKRPkQd: [], x9ANXgd6qTcriXQn: [], JG3ttmYMiThblAcD: [] }; let n = 0;
  const say = async (words, test) => { const E = { vars: { RESPONDER_SHARED_SECRET: 'door-secret-for-tests-000000', HQ_FEED_URL: 'https://hq.example/api/hq?op=responder-ingest', HQ_FEED_SECRET: process.env.HQ_FEED_SECRET, OUR_NUMBERS: '+14145550100', OWNER_ALERT_CONTACT_ID: 'ownerRecord01' }, data: {}, tables, run: ++n, model: { status: 'completed', output: [] },
    web: async (q) => { if (q.url.startsWith('https://hq.example/')) { const r = await D.handle({ headers: q.headers }, q.body, { f: S.f, inbox: INBOX }); return { statusCode: r.code, headers: {}, body: r.body }; }
      return { statusCode: 200, headers: {}, body: q.method === 'GET' ? { contact: { id: 'contactTest01', firstName: 'Zz', phone: '+14145550123', tags: ['ai_paused_24h', 'needs-shane-now'], customFields: [] }, conversations: [], messages: { messages: [] } } : { ok: true } }; } };
    await run(RW, { headers: { 'x-hq-responder-secret': 'door-secret-for-tests-000000' }, body: { channel: 'sms', brand: 'ava', contact_id: 'contactTest01', e164_phone: '+14145550123', direction: 'inbound', message_text: words, test } }, E); return S.files.cards[0]; };
  const older = (h) => tables[STATE].forEach((r) => { r.at_ms -= h * HOUR; if (r.until_ms) r.until_ms -= h * HOUR; }), pauses = () => tables[STATE].filter((r) => r.kind === 'pause').length;
  // the tag alone, put on by hand: one 24-hour clock starts
  assert.equal((await say('How much is it a month?')).route, 'paused'); assert.equal(pauses(), 1);
  older(23); assert.equal((await say('Are you there?')).route, 'paused'); assert.equal(pauses(), 1, 'more words never make it longer');
  older(2); assert.notEqual((await say('How much is it a month?')).route, 'paused', 'at 25 hours');
  older(25); assert.notEqual((await say('How much is it a month?')).route, 'paused', 'at 50 hours'); older(700); assert.notEqual((await say('How much is it a month?')).route, 'paused', 'a month later'); assert.equal(pauses(), 1, 'the old tag never starts a second pause');
  // the copy that is switched on today keeps its own clock and follows the same rule
  const C = R('tools/responder-v2/core-v22.js'), now = Date.now(), d = (pausedUntil) => C.decide({ text: 'How much does it cost?', channel: 'SMS', brand: 'ava', contactId: 'c1', from: '+14145550123' }, { brain: [], ourNumbers: [], ownerContactId: 'o', history: [], stageMode: true, now, tags: ['ai_paused_24h'], pausedUntil });
  assert.equal(d(now + HOUR).why, 'paused'); assert.notEqual(d(now - 1).why, 'paused'); assert.equal(d(now + 90 * 24 * HOUR).paused_until, now + 24 * HOUR, 'no pause is longer than a day');
});

test('PR 240 · 5 · a mail thread is marked done only after Gmail gave a draft id, and a failed one is tried again', () => {
  for (const no of [{ error: 'Gmail said 500' }, {}, { id: 'draft-1' }, { message: { id: 'msg-1' } }]) {
    const store = {}, c = mailRun(MW, mailWorld([mail(1)], () => no, store)); assert.deepEqual(Object.keys(store.drafted || {}), [], J(no)); assert.equal(c.cards.filter((x) => x.kind === 'gmail-draft').length, 0, 'no "draft ready" card without a draft');
    const again = mailRun(MW, mailWorld([mail(1)], saved, store)); assert.equal(again.gmail.length >= 1, true); assert.deepEqual(Object.keys(store.drafted), ['t1']); assert.equal(again.cards.filter((x) => x.kind === 'gmail-draft').length, 1);
    assert.equal(mailRun(MW, mailWorld([mail(1)], saved, store)).gmail.length, 0, 'and never a second draft after that');
  }
  const old = text('tools/gmail-drafter/build-drafter-v1.mjs'); assert.equal((old.match(/S\.drafted\[[^\]]+\] = Date\.now\(\)/g) || []).length, 1); assert.ok(old.indexOf('!r.id || !(r.message && r.message.id)) return;') < old.indexOf('S.drafted[j.threadId] = Date.now()')); assert.ok(old.indexOf('const confirm = `') < old.indexOf('S.drafted[j.threadId] = Date.now()'));
});

test('PR 240 · 6 · "Auto-Submitted: no" is a person, in the shape Gmail really hands over (the whole header line)', () => {
  const gets = (h) => mailRun(MW, mailWorld([mail(1, h)], saved)).gmail.length;
  for (const v of ['Auto-Submitted: no', 'auto-submitted:no', 'Auto-Submitted: No ', 'no']) assert.equal(gets({ 'auto-submitted': v }), 1, v);
  for (const v of ['Auto-Submitted: auto-replied', 'Auto-Submitted: auto-generated', 'auto-replied']) assert.equal(gets({ 'auto-submitted': v }), 0, v);
  const old = R('tools/gmail-drafter/drafter.js'); assert.equal(old.hdr({ 'auto-submitted': 'Auto-Submitted: no' }, 'auto-submitted').trim().toLowerCase(), 'no');
});

test('PR 240 · 7 · the 30-second Inbox count keeps running on Pulse', () => {
  const s = text('hq/hq-app.js'); assert.equal((s.match(/setInterval\(loadInbox, 30000\)/g) || []).length, 1, 'one poll for the whole app');
  const start = /function startInbox\(\) \{([^\n]*)\}/.exec(s)[1]; assert.doesNotMatch(start, /tab|v-inbox|pulse/i, 'the poll does not ask which tab is open'); assert.match(start, /document\.hidden/);
  const show = s.slice(s.indexOf('if (name === "inbox" && inboxTimer) loadInbox();') - 900, s.indexOf('if (name === "inbox" && inboxTimer) loadInbox();') + 300); assert.doesNotMatch(show, /stopInbox/, 'changing tabs never stops it');
});
