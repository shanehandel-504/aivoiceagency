// node --test tools/tests/hq-inbox-v22.test.mjs · Dec 21 2026 · the /hq/ Inbox server v2.2: Approve & Send, the one-time claim, the report,
// the Stage-B meter and the new card shape. Runs with no browser and no network: the store and the sender are small stand-ins in this file.
import test from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module'; import { existsSync, readdirSync, readFileSync } from 'node:fs';
const require = createRequire(import.meta.url), PATH = require.resolve('../../api/_hq/inbox.js'), IDX = require.resolve('../../api/_hq/index.js');
const KEY = 'test-only-secret-000000000000', FEED = 'hq/responder-feed.json', METER = 'hq/responder-meter.json';
process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_TESTSTORE_abcdef'; process.env.HQ_FEED_SECRET = KEY; delete process.env.HQ_FEED_SECRET_SHA256; delete process.env.HQ_SEND_HOOK_URL;
const REQ = { headers: { authorization: 'Bearer ' + KEY } }, BAD = { headers: { authorization: 'Bearer wrong-secret-0000000000000000' } }, NONE = { headers: {} };
const H = 3600000, OK = '$497/month + talk time. Month to month. Keep your existing phone number.\nhttps://aivoiceagency.ai/book';
const tick = (ms) => new Promise((r) => setTimeout(r, ms));

// Every file in the private store, with ETags, plus the sender's web address. hook: what the sender answers (a function may claim the card).
function net(o = {}) {
  const S = { files: {}, tags: {}, puts: 0, gets: 0, refused: 0, failGets: 0, pings: [], other: [], delay: o.delay || 0, weak: !!o.weak, hook: o.hook || (() => ({ ok: true, status: 200 })) };
  S.f = async (url, q = {}) => {
    const u = new URL(url); if (S.delay) await tick(Math.random() * S.delay);
    if (u.hostname === 'vercel.com') { const p = u.searchParams.get('pathname'); S.puts++; const m = q.headers['x-if-match'];
      if (S.failPuts) return { ok: false, status: 500 }; if (m && m !== (S.weak ? '"' + S.tags[p] + '"' : String(S.tags[p]))) { S.refused++; return { ok: false, status: 412 }; }
      if (q.headers['x-allow-overwrite'] === '0' && S.files[p]) return { ok: false, status: 409 };
      S.files[p] = JSON.parse(q.body).items; S.tags[p] = (S.tags[p] || 0) + 1; return { ok: true, status: 200 }; }
    if (/blob\.vercel-storage\.com$/.test(u.hostname)) { const p = u.pathname.slice(1); S.gets++; if (S.failGets > 0) { S.failGets--; return { ok: false, status: 503 }; } if (!S.files[p]) return { ok: false, status: 404 };
      const items = JSON.parse(JSON.stringify(S.files[p])), tag = S.noTag ? '' : S.weak ? 'W/"' + S.tags[p] + '"' : String(S.tags[p]); return { ok: true, status: 200, headers: { get: () => tag }, json: async () => ({ items }) }; }
    if (/hq-approve-send-v1$/.test(u.pathname)) { const b = JSON.parse(q.body); S.pings.push(Object.assign({ url: String(url), method: q.method }, b)); return S.hook(b, S); }
    S.other.push(String(url)); throw new Error('no outside calls in this test');
  };
  S.cards = () => S.files[FEED] || []; S.card = (id) => S.cards().find((x) => x.id === id); S.meter = () => S.files[METER] || [];
  S.edit = (id, ch) => { S.files[FEED] = S.cards().map((x) => (x.id === id ? Object.assign({}, x, ch) : x)); S.tags[FEED]++; };
  I._reset(); return S;   // a new world: the shared instance forgets the cards it saw in the test before
}
// A second copy of the module with its own memory, the way two server instances run.
function instance() { delete require.cache[PATH]; const m = require(PATH); delete require.cache[PATH]; return m; }
const I = instance();
const hq = (o = {}) => Object.assign({ feed: 'responder', kind: 'staged-reply', stage: 'A', version: '2.2', build: '2.2-live-llm', tag: '[STAGED AI REPLY]', sent: false, at: new Date().toISOString(), received_at: new Date().toISOString(),
  brand: 'ava', channel: 'SMS', contactId: 'contactTest01', contact_name: 'Pat Example', route: 'answer', why: 'live-model', inbound: 'How much is it?', reply: OK, needs_shane: false, hot: false, label: '', source: 'live-model',
  chip: 'pricing', call: null, parts: 1, guardrail: { passed: true, trips: [] }, test: false }, o);
async function put(S, o, M = I) { const r = await M.addCard(S.f, hq(o)); assert.equal(r.ok, true, JSON.stringify(r)); return r.id; }
const aidOf = (S) => S.pings[S.pings.length - 1].aid;
async function approved(S, o, M = I) { const id = await put(S, o, M), r = await M.approve(S.f, { id }); assert.equal(r.ok, true, JSON.stringify(r)); return { id, aid: aidOf(S) }; }

// ---- the card shape -------------------------------------------------------------------------------------------------------------
test('card · the new fields are read, cleaned and kept', () => {
  const now = Date.now(), c = I.clean(hq({ channel: 'instagram', hot: true, label: 'NEEDS SHANE — HOT MONEY', received_at: new Date(now - H).toISOString(), comment_id: 'cm_1', thread_id: 'th-2', merge_key: 'c:contactTest01', parts: 3,
    call: { asked: 'Price for two shops', happened: 'Sent a link', booking_status: 'not booked', at: now - 2 * H } }));
  assert.equal(c.channel, 'IG_DM'); assert.equal(c.name, 'Pat Example'); assert.equal(c.hot, true); assert.equal(c.needs, true); assert.equal(c.label, 'NEEDS SHANE — HOT MONEY'); assert.equal(c.source, 'live-model'); assert.equal(c.chip, 'pricing');
  assert.deepEqual(c.call, { asked: 'Price for two shops', happened: 'Sent a link', booking: 'not booked', at: now - 2 * H }); assert.equal(c.parts, 3); assert.equal(c.commentId, 'cm_1'); assert.equal(c.threadId, 'th-2'); assert.equal(c.mergeKey, 'c:contactTest01');
  assert.ok(Math.abs(c.receivedAt - (now - H)) < 5); assert.equal(c.closesAt, c.receivedAt + 24 * H); assert.equal(c.approval, null); assert.equal(c.verdict, ''); assert.match(c.id, /^[a-f0-9]{18}$/);
});
test('card · the window end is worked out here, per channel, never taken from the sender', () => {
  const now = Date.now(), at = (ch, x) => { const c = I.clean(hq(Object.assign({ channel: ch, received_at: now - H, window: { closes_at: new Date(now + 900 * H).toISOString() }, closesAt: now + 900 * H, closes_at: now + 900 * H }, x))); return c.closesAt ? Math.round((c.closesAt - c.receivedAt) / H) : 0; };
  assert.deepEqual(['WHATSAPP', 'IG_DM', 'FB_DM', 'TIKTOK_DM', 'IG_COMMENT', 'FB_COMMENT', 'SMS', 'FORM', 'EMAIL', 'GBP'].map((c) => at(c)), [24, 24, 24, 48, 168, 168, 0, 0, 0, 0]);
  for (const v of [now - H, Math.round((now - H) / 1000), String(now - H), new Date(now - H).toISOString()]) assert.ok(Math.abs(I.clean(hq({ channel: 'WHATSAPP', received_at: v })).receivedAt - (now - H)) < 1001, String(v));
  const f = I.clean(hq({ channel: 'WHATSAPP', received_at: now + 90 * H })); assert.ok(f.receivedAt <= Date.now()); assert.ok(f.closesAt <= Date.now() + 24 * H);   // a time in the future buys nothing
  const none = I.clean(hq({ channel: 'WHATSAPP', received_at: null })); assert.ok(Math.abs(none.receivedAt - now) < 2000);
});
test('card · a hostile ingest cannot bring its own approval, sent mark, verdict, sendable flag or id', async () => {
  const S = net(), evil = hq({ id: 'a'.repeat(18), approval: { aid: 'b'.repeat(24), state: 'approved', at: Date.now() }, sent: true, sentAt: 1, verdict: 'clean', sendable: true, whyNot: '', reviewed: true, lastReason: 'x', route: 'suppressed', reply: 'x' });
  const c = I.clean(evil); assert.equal(c.approval, null); assert.equal(c.sent, false); assert.equal(c.verdict, ''); assert.equal(c.reviewed, false); assert.notEqual(c.id, 'a'.repeat(18)); assert.equal(c.sendable, false); assert.equal(c.whyNot, 'opted-out'); assert.equal(c.lastReason, '');
  const r = await I.ingest(S.f, REQ, evil, 'h1'); assert.equal(r.code, 200); const k = await I.claim(S.f, REQ, { id: r.body.id, aid: 'b'.repeat(24) }); assert.equal(k.code, 403); assert.equal(k.body.reason, 'not-approved');
});
test('card · the older sender shapes still load, show and can be reviewed', async () => {
  const S = net(), now = Date.now();
  // what the live responder (Dec 20) and the Gmail drafter v1 post today
  const a = await I.ingest(S.f, REQ, { feed: 'responder', kind: 'staged-reply', stage: 'A', version: '2.2', tag: '[STAGED AI REPLY]', sent: false, at: new Date(now).toISOString(), brand: 'aic', channel: 'IG_DM', contactId: 'c1', route: 'escalate', why: 'whale', inbound: 'We run 10 limos.',
    reply: 'Got it. I flagged this for our founder.\nhttps://aichauffeur.ai/book/?brand=aic', needs_shane: true, owner_alert: 'FOLLOW-UP [WHALE]', ctx_id: null, ai_paused_until: new Date(now + 24 * H).toISOString(), cards: [], window: { closes_at: new Date(now + 24 * H).toISOString() }, thread_url: null, guardrail: { passed: true, trips: [] } }, 'o1');
  const g = await I.ingest(S.f, REQ, { feed: 'responder', kind: 'gmail-draft', stage: 'A', version: 'gmail-1', tag: 'Gmail Draft Ready', sent: false, at: new Date(now).toISOString(), brand: 'ava', channel: 'EMAIL', route: 'SALES_OR_DEMO_INQUIRY', why: 'human', inbound: 'Pricing question', reply: 'Hi Pat,\n\nThanks.\n\nShane · Founder · AI Voice Agency', needs_shane: true, thread_url: 'https://mail.google.com/mail/u/0/#all/abc', guardrail: { passed: true, trips: [] } }, 'o1');
  assert.equal(a.code, 200); assert.equal(g.code, 200);
  // a card stored before this build has none of the new fields
  S.files[FEED].push({ id: 'c'.repeat(18), at: now - 5 * H, kind: 'staged-reply', tag: '', version: '2.2', sent: false, channel: 'FB_DM', brand: 'ava', route: 'answer', why: 'price', inbound: 'old one', reply: OK, owner: '', needs: false, guard: true, trips: [], url: '', contactId: 'c9', ctx: '', pausedUntil: 0, test: false, reviewed: false });
  S.files[FEED].push({ id: 'd'.repeat(18), at: now - 30 * H, kind: 'staged-reply', channel: 'FB_DM', brand: 'ava', route: 'answer', inbound: 'older one', reply: OK, contactId: 'c9' }); S.tags[FEED]++;
  const f = await I.feed(S.f), by = (id) => f.items.find((x) => x.id === id); assert.equal(f.items.length, 4);
  assert.equal(by('c'.repeat(18)).sendable, true); assert.equal(by('c'.repeat(18)).closesAt, now - 5 * H + 24 * H); assert.equal(by('c'.repeat(18)).parts, 1); assert.equal(by('c'.repeat(18)).call, null); assert.equal(by('c'.repeat(18)).approval, null);
  assert.equal(by('d'.repeat(18)).sendable, false); assert.equal(by('d'.repeat(18)).whyNot, 'window-closed');
  assert.equal(by(a.body.id).sendable, true); assert.equal(by(g.body.id).sendable, false); assert.equal(by(g.body.id).whyNot, 'gmail-draft');
  for (const id of [a.body.id, 'c'.repeat(18), 'd'.repeat(18)]) { assert.equal((await I.review(S.f, { id })).ok, true); assert.equal(S.card(id).reviewed, true); assert.equal((await I.review(S.f, { id, action: 'unreviewed' })).ok, true); assert.equal(S.card(id).reviewed, false); }
  assert.equal(S.meter().length, 0);
});
test('card · channels come from the shared table: comments and TikTok are their own channel, never a DM or a text', () => {
  const t = { sms: 'SMS', fb_messenger: 'FB_DM', ig_dm: 'IG_DM', fb_comment: 'FB_COMMENT', ig_comment: 'IG_COMMENT', tiktok_dm: 'TIKTOK_DM', whatsapp: 'WHATSAPP', web_form: 'FORM', 'Facebook Lead Form': 'FORM', tiktok_comment: 'UNKNOWN', platform: 'UNKNOWN', 'IG COMMENT': 'IG_COMMENT', 'tiktok-dm': 'TIKTOK_DM' };
  for (const [k, v] of Object.entries(t)) { assert.equal(I.channelOf(k), v, k); assert.equal(I.clean(hq({ channel: k })).channel, v, k); }
});

// ---- the store ------------------------------------------------------------------------------------------------------------------
test('store · two writers at once, in two instances: neither card is lost', async () => {
  const S = net({ delay: 8 }), A = instance(), B = instance(); await put(S, { inbound: 'first' }, A);
  const [a, b] = await Promise.all([A.addCard(S.f, hq({ inbound: 'from A' })), B.addCard(S.f, hq({ inbound: 'from B' }))]);
  assert.equal(a.ok && b.ok, true); assert.deepEqual(S.cards().map((x) => x.inbound).sort(), ['first', 'from A', 'from B']);
});
test('store · 21 cards at the same moment all land, in one instance and across 21', async () => {
  const S = net({ delay: 6 }); const r = await Promise.all(Array.from({ length: 21 }, (_, i) => I.ingest(S.f, REQ, hq({ inbound: 'ZZ-TEST card ' + i, test: true }), 'z21')));
  assert.ok(r.every((x) => x.code === 200)); assert.equal(S.cards().length, 21); assert.equal(new Set(S.cards().map((x) => x.id)).size, 21);
  const T = net({ delay: 6 }), many = await Promise.all(Array.from({ length: 21 }, (_, i) => instance().addCard(T.f, hq({ inbound: 'ZZ-TEST card ' + i, test: true }))));
  assert.deepEqual(many.filter((x) => !x.ok), []); assert.equal(T.cards().length, 21);
});
test('store · a cold instance that cannot read never wipes the cards or the meter', async () => {
  const S = net(); const id = await put(S); await I.review(S.f, { id, action: 'sent-by-hand' }); const C = instance(), before = JSON.stringify(S.files), puts = S.puts;
  S.failGets = 999; assert.equal((await C.addCard(S.f, hq({}))).reason, 'store-unreadable'); assert.equal((await C.approve(S.f, { id })).ok, false); assert.equal((await C.review(S.f, { id })).ok, false);
  assert.equal((await C.claim(S.f, REQ, { id, aid: 'a'.repeat(24) })).code, 503); assert.equal((await C.sent(S.f, REQ, { id, aid: 'a'.repeat(24), ok: true })).code, 503);
  const f = await C.feed(S.f); assert.deepEqual([f.ok, f.reason, f.stored], [false, 'store-unreadable', false]);   // never shown as an empty inbox
  assert.equal(S.puts, puts); assert.equal(JSON.stringify(S.files), before); S.failGets = 0; const g = await C.feed(S.f); assert.equal(g.items.length, 1); assert.equal(g.meter.sms.n, 1);
  const f0 = S.f, D = instance(), noMeter = async (u, q) => (/meter/.test(u) ? { ok: false, status: 503 } : f0(u, q)); const h = await D.feed(noMeter); assert.equal(h.ok, true); assert.equal(h.items.length, 1); assert.equal(h.meter, null);   // not 0/10: nobody knows
});
// The real store hands the version mark back in its weak form (W/"…") on a read and checks the strong form on a write. Seen live on
// Dec 26 2026: every save after the first was refused (HTTP 412) until the seven seconds ran out, so no card reached the /hq/ Inbox.
test('store · a weak version mark on the read still saves: the second card, a review and the meter all land', async () => {
  const S = net({ weak: true });
  const a = await put(S, { contactId: 'contactWeak01' }), b = await put(S, { contactId: 'contactWeak02', inbound: 'Second one' });
  assert.notEqual(a, b); assert.deepEqual(S.cards().map((x) => x.id).sort(), [a, b].sort());
  const r = await I.addCard(S.f, hq({ contactId: 'contactWeak03', inbound: 'Third one' })); assert.deepEqual([r.ok, r.stored], [true, true]); assert.equal(S.cards().length, 3);
});

// The W/ comes off and nothing else changes: the store still compares the whole mark, so a save that started from an older list is
// still refused, read again and redone on the newer list. No update is ever dropped, and a once-only step still happens once.
test('store · weak marks, writers racing in 2 and in 21 instances: an old mark is still refused and no card is lost', async () => {
  const S = net({ weak: true, delay: 8 }), A = instance(), B = instance(); await put(S, { inbound: 'first' }, A);
  const [a, b] = await Promise.all([A.addCard(S.f, hq({ inbound: 'from A' })), B.addCard(S.f, hq({ inbound: 'from B' }))]);
  assert.equal(a.ok && b.ok, true); assert.deepEqual(S.cards().map((x) => x.inbound).sort(), ['first', 'from A', 'from B']);
  const T = net({ weak: true, delay: 6 }), many = await Promise.all(Array.from({ length: 21 }, (_, i) => instance().addCard(T.f, hq({ inbound: 'ZZ-TEST card ' + i, test: true }))));
  assert.deepEqual(many.filter((x) => !x.ok), []); assert.equal(T.cards().length, 21); assert.equal(new Set(T.cards().map((x) => x.id)).size, 21);
  assert.ok(T.refused > 0, 'the racing writers really did cross, and the store really did refuse the old marks');
});
test('store · weak marks: a change that lands between the read and the write is kept, never written over', async () => {
  const S = net({ weak: true }); await put(S, { inbound: 'already here' }); const f0 = S.f; let slipped = false;
  // Right after this instance reads the list, another server saves a card behind its back.
  S.f = async (u, q = {}) => { const r = await f0(u, q); if (!slipped && q.method !== 'PUT' && /responder-feed/.test(u)) { slipped = true; S.files[FEED] = [Object.assign({}, S.cards()[0], { id: 'f'.repeat(18), inbound: 'slipped in' })].concat(S.cards()); S.tags[FEED]++; } return r; };
  const r = await instance().addCard(S.f, hq({ inbound: 'mine' })); assert.equal(r.ok, true); assert.equal(S.refused, 1);   // the first try carried the old mark and was turned away
  assert.deepEqual(S.cards().map((x) => x.inbound).sort(), ['already here', 'mine', 'slipped in']);
});
test('store · weak marks: one approved card is claimed once, even by two senders in two instances', async () => {
  const S = net({ weak: true, delay: 5 }), { id, aid } = await approved(S), A = instance(), B = instance();
  const codes = (await Promise.all([A.claim(S.f, REQ, { id, aid }), B.claim(S.f, REQ, { id, aid })])).map((x) => x.code).sort();
  assert.deepEqual(codes, [200, 409]);
});

test('store · over 50, reviewed cards go first, then old cards that need nothing. An open hot card stays', async () => {
  const S = net(), t = Date.now(); const hot = await put(S, { hot: true, inbound: 'ready to pay', at: t - 9 * H }), needs = await put(S, { needs_shane: true, inbound: 'needs you', at: t - 8 * H }), rev = await put(S, { inbound: 'done', at: t - 1000 }), oldest = await put(S, { inbound: 'plain old', at: t - 7 * H });
  await I.review(S.f, { id: rev }); for (let i = 0; i < 46; i++) await put(S, { inbound: 'filler ' + i, at: t - 1000 * (500 - i) }); assert.equal(S.cards().length, 50);
  await put(S, { inbound: 'one more' }); assert.equal(S.cards().length, 50); assert.equal(S.card(rev), undefined); assert.ok(S.card(oldest) && S.card(hot) && S.card(needs));
  await put(S, { inbound: 'and one more' }); assert.equal(S.card(oldest), undefined); assert.ok(S.card(hot) && S.card(needs)); assert.equal(I.MAX, 50);
  for (let i = 0; i < 70; i++) await put(S, { inbound: 'later ' + i }); assert.equal(S.cards().length, 50); assert.ok(S.card(hot) && S.card(needs));
});
test('store · a card with a send in flight is not pushed out by a busy hour', async () => {
  const S = net(), { id, aid } = await approved(S, { at: Date.now() - 20 * H }); for (let i = 0; i < 55; i++) await put(S, { inbound: 'busy ' + i });
  assert.equal((await I.claim(S.f, REQ, { id, aid })).code, 200); for (let i = 0; i < 55; i++) await put(S, { inbound: 'busier ' + i }); assert.equal((await I.sent(S.f, REQ, { id, aid, ok: true })).body.ok, true);
});
test('merge · repeats from a paused contact fold into one open card', async () => {
  const S = net(), p = (o) => hq(Object.assign({ route: 'paused', why: 'paused', reply: null, needs_shane: true, merge_key: 'c:contactTest01|SMS' }, o));
  const a = await I.addCard(S.f, p({ inbound: 'hello?', at: Date.now() - 5000 })), b = await I.addCard(S.f, p({ inbound: 'are you there?' })); assert.equal(b.id, a.id); assert.equal(b.merged, true);
  assert.equal(S.cards().length, 1); assert.equal(S.cards()[0].inbound, 'hello?\nare you there?'); assert.equal(S.cards()[0].parts, 2); assert.ok(S.cards()[0].at > Date.now() - 3000);
  await I.addCard(S.f, p({ inbound: 'x'.repeat(780) + ' newest words' })); assert.ok(S.cards()[0].inbound.length <= 800); assert.match(S.cards()[0].inbound, /newest words$/); assert.equal(S.cards()[0].parts, 3);
  await I.addCard(S.f, p({ inbound: 'someone else', merge_key: 'c:contactTest02|SMS' })); assert.equal(S.cards().length, 2);
  await I.addCard(S.f, p({ inbound: 'ZZ-TEST same key', test: true })); assert.equal(S.cards().length, 3);                                  // a test never touches a real card
  await I.addCard(S.f, hq({ merge_key: 'c:contactTest01|SMS', inbound: 'an answered one' })); assert.equal(S.cards().length, 4);          // a card with a reply is never folded away
  await I.review(S.f, { id: a.id }); const c = await I.addCard(S.f, p({ inbound: 'back again' })); assert.notEqual(c.id, a.id); assert.equal(S.cards().length, 5);   // a reviewed card stays closed
});

// ---- who may call ---------------------------------------------------------------------------------------------------------------
function web(S) {   // the real /api/hq handler with a throwaway passcode
  delete require.cache[IDX]; const x = require(IDX); process.env.HQ_PASSCODE_HASH = x.hashFor('246810');
  const go = async (op, body, headers, method = 'POST') => { let out; const res = { statusCode: 0, setHeader() {}, end(s) { out = JSON.parse(s); } };
    await x.handler({ method, url: '/api/hq?op=' + op, headers: Object.assign({ 'x-forwarded-for': '10.0.0.' + Math.floor(Math.random() * 250) }, headers), body }, res, S.f); return { s: res.statusCode, j: out }; };
  return { x, go };
}
test('doors · every op refuses a missing, wrong or borrowed key', async () => {
  const S = net(), { x, go } = web(S); x._reset(); const un = await go('unlock', { passcode: '246810' }), T = { authorization: 'Bearer ' + un.j.token }, F = { authorization: 'Bearer ' + KEY };
  const id = (await go('responder-ingest', hq({}), F)).j.id; assert.match(id, /^[a-f0-9]{18}$/); const wrongT = { authorization: 'Bearer ' + un.j.token.slice(0, -3) + 'abc' }, wrongF = { authorization: 'Bearer wrong-secret-0000000000000000' };
  for (const [op, m] of [['responder-feed', 'GET'], ['responder-review', 'POST'], ['responder-approve', 'POST']]) for (const h of [{}, wrongT, F, { authorization: '' }, { 'x-hq-responder-secret': KEY }]) assert.equal((await go(op, { id }, h, m)).s, 401, op);   // owner doors: the feed key does not open them
  for (const op of ['responder-ingest', 'responder-claim', 'responder-sent', 'responder-desk']) for (const h of [{}, wrongF, T, { authorization: 'Bearer ' }]) assert.equal((await go(op, { id, aid: 'a'.repeat(24), stage: 'read' }, h)).s, 401, op);   // sender doors: the owner token does not open them
  assert.equal(S.card(id).approval, null); assert.equal(S.pings.length, 0);
  for (const op of ['responder-approve', 'responder-claim', 'responder-sent', 'responder-desk']) assert.equal((await go(op, undefined, op === 'responder-approve' ? T : F, 'GET')).s, 405, op);
  for (const M of [BAD, NONE]) { assert.equal((await I.claim(S.f, M, { id, aid: 'a'.repeat(24) })).code, 401); assert.equal((await I.sent(S.f, M, { id, aid: 'a'.repeat(24) })).code, 401); }
  // the whole path through the real doors
  const a = await go('responder-approve', { id }, T); assert.deepEqual([a.s, a.j.ok, a.j.state], [200, true, 'approved']); assert.equal(JSON.stringify(a.j).includes(aidOf(S)), false);
  const f1 = await go('responder-feed', undefined, T, 'GET'); assert.equal(f1.j.items[0].approval.state, 'approved'); assert.equal(JSON.stringify(f1.j).includes(aidOf(S)), false); assert.equal(f1.j.lock, true);
  const c = await go('responder-claim', { id, aid: aidOf(S) }, F); assert.equal(c.s, 200); assert.equal(c.j.card.reply, OK); assert.equal((await go('responder-claim', { id, aid: aidOf(S) }, F)).s, 409);
  const s = await go('responder-sent', { id, aid: aidOf(S), ok: true, message_id: 'm1' }, F); assert.deepEqual([s.s, s.j.ok, s.j.state], [200, true, 'sent']);
  x._reset();
});
test('doors · each op has its own cap', async () => {
  const S = net(), { x, go } = web(S); x._reset(); const T = { authorization: 'Bearer ' + (await go('unlock', { passcode: '246810' })).j.token, 'x-forwarded-for': '10.9.9.9' }, F = { authorization: 'Bearer ' + KEY, 'x-forwarded-for': '10.9.9.9' }, zero = '0'.repeat(18);
  const hit = async (op, h, n) => { let last; for (let i = 0; i < n; i++) last = await go(op, { id: 'bad', aid: 'bad' }, h); return last.s; };
  assert.equal(await hit('responder-approve', T, 60), 200); assert.equal(await hit('responder-approve', T, 1), 429); assert.notEqual(await hit('responder-claim', F, 120), 429); assert.equal(await hit('responder-claim', F, 1), 429); assert.notEqual(await hit('responder-sent', F, 120), 429); assert.equal(await hit('responder-sent', F, 1), 429); assert.ok(zero); x._reset();
});
test('doors · the desk loads only when it is asked for, takes 200 KB at most and never repeats what a person wrote', async () => {
  const src = readFileSync(IDX, 'utf8'); assert.equal(/^const .*responder-desk/m.test(src), false); assert.match(src, /require\('\.\/responder-desk\.js'\)/);
  const S = net(), { x, go } = web(S); x._reset(); const F = { authorization: 'Bearer ' + KEY };
  assert.equal((await go('responder-desk', { stage: 'read' }, Object.assign({ 'content-length': '200001' }, F))).s, 413);
  const desk = require.resolve('../../api/_hq/index.js').replace(/index\.js$/, 'responder-desk.js'), was = require.cache[desk]; const seen = [];
  const fake = (h) => { require.cache[desk] = { id: desk, filename: desk, loaded: true, exports: { handle: h }, children: [], paths: [] }; };
  if (existsSync(desk)) {
    fake(async (req, body, d) => { seen.push([body.stage, typeof d.f, typeof d.inbox.addCard, typeof d.inbox.claimed]); return { ok: true, status: 422, body: { ok: false }, go: false }; });
    const r = await go('responder-desk', { stage: 'read', raw: {} }, F); assert.deepEqual([r.s, r.j.status, r.j.go], [200, 422, false]); assert.deepEqual(seen, [['read', 'function', 'function', 'function']]);
    fake(async () => ({ code: 400, body: { ok: false, reason: 'stage' } })); assert.deepEqual(await go('responder-desk', { stage: 'nope' }, F), { s: 400, j: { ok: false, reason: 'stage' } });
    fake(async () => { throw new Error('customer words here'); }); const e = await go('responder-desk', { stage: 'read' }, F); assert.equal(e.s, 500); assert.equal(JSON.stringify(e.j).includes('customer words'), false);
    if (was) require.cache[desk] = was; else delete require.cache[desk];
  }
  x._reset();
});
// The two sides together: a message comes in through the real desk, a person taps, the sender claims, asks for its last look and reports.
const DESK = IDX.replace(/index\.js$/, 'responder-desk.js'), CORE = IDX.replace(/index\.js$/, 'responder-core.js'), both = existsSync(DESK) && existsSync(CORE);
test('whole path · message in, card, tap, claim, last look, report, all through the real desk', { skip: both ? false : 'the desk is not built yet' }, async () => {
  const S = net(), { x, go } = web(S); x._reset(); const F = { authorization: 'Bearer ' + KEY }, T = { authorization: 'Bearer ' + (await go('unlock', { passcode: '246810' })).j.token };
  const vars = { owner: 'ownerRecord01', ours: '4145550100,4145550101', from_ava: '4145550110', from_aic: '4145550111', modelOn: true }, desk = async (b) => { const r = await go('responder-desk', b, F); assert.equal(r.s, 200, JSON.stringify([b.stage, r.j])); return r.j; };
  const person = (id, more) => ({ statusCode: 200, body: { contact: Object.assign({ id, phone: '+14145550123', email: 'pat@example.com', contactName: 'Pat Example', tags: [], dnd: false }, more) } });
  // one message in, as the automation walks it. Gives the id of the card it left
  const arrive = async (message, id, more) => { const r = await desk({ stage: 'read', raw: Object.assign({ channel: 'sms', brand: 'ava', message, contactId: id, phone: '+14145550123' }, more), vars }); assert.equal(r.go, true, JSON.stringify(r.skipped));
    const at = Date.now(), s = await desk({ stage: 'settle', msg: r.msg, run: 'r1', rows: [{ kind: 'in', run: 'r1', contact_key: r.msg.contactKey, text: r.msg.text, at_ms: at, test: r.msg.test }], now: at + 20000 }); assert.equal(s.answer, true);
    const b = await desk({ stage: 'brief', msg: r.msg, settled: s, contact: person(id), messages: [], calls: [], pages: [], trips: [], stops: [], client: [], vars });
    return desk({ stage: 'final', msg: s.msg, ctx: b.ctx, modelText: b.ask ? 'Yes. It answers day and night and books the job for you.' : '', modelState: b.ask ? 'ok' : 'off' }); };
  const last = (id, aid, more) => desk(Object.assign({ stage: 'presend', id, aid, contact: person('contactTest01'), stops: [], vars }, more));

  const d = await arrive('Can it answer my phone at night?', 'contactTest01'); assert.equal(d.saved, true, JSON.stringify(d)); const id = d.card_id, f = (await go('responder-feed', undefined, T, 'GET')).j.items.find((c) => c.id === id);
  assert.deepEqual([f.sendable, f.whyNot, f.channel, f.test, f.contactId], [true, '', 'SMS', false, 'contactTest01']); assert.ok(f.reply.length > 20); assert.equal(S.pings.length, 0);   // saved, shown, and nobody told
  const aid0 = 'a'.repeat(24); assert.deepEqual([(await last(id, aid0)).payload, (await last(id, aid0)).reason], [null, 'not-claimed']);
  assert.equal((await go('responder-approve', { id }, T)).j.ok, true); const aid = aidOf(S); assert.equal((await last(id, aid)).reason, 'not-claimed');   // a tap alone is not enough: the sender must claim first
  const c = await go('responder-claim', { id, aid }, F); assert.equal(c.s, 200); assert.equal(c.j.card.reply, f.reply);
  const p = await last(id, aid); assert.deepEqual(p, { ok: true, payload: { type: 'SMS', contactId: 'contactTest01', message: f.reply, fromNumber: '+14145550110' }, reason: null });   // the words the person approved, letter for letter
  assert.equal((await last(id, aid, { contact: person('contactTest01', { dnd: true }) })).reason, 'opted-out'); assert.equal((await last(id, aid, { stops: null })).reason, 'stop-check-failed'); assert.equal((await last(id, aid, { contact: person('someoneElse01') })).reason, 'contact-missing');
  assert.equal((await go('responder-sent', { id, aid, ok: true, standin: false, message_id: 'm1' }, F)).j.state, 'sent'); assert.equal((await last(id, aid)).reason, 'not-claimed');   // once it is reported there is no second message
  const after = (await go('responder-feed', undefined, T, 'GET')).j; assert.equal(after.meter.sms.n, 1); assert.equal(after.items.find((z) => z.id === id).approval.state, 'sent');

  // a test walks the same path and is turned away at the last look, whatever the sender says about it
  const t = await arrive('ZZ-TEST can it answer my phone at night?', 'contactTest02', { test: true }); assert.equal(t.saved, true); assert.equal(S.card(t.card_id).test, true); assert.equal((await go('responder-approve', { id: t.card_id }, T)).j.ok, true); const ta = aidOf(S);
  assert.equal((await go('responder-claim', { id: t.card_id, aid: ta }, F)).j.card.test, true); const tp = await last(t.card_id, ta, { contact: person('contactTest02') }); assert.deepEqual([tp.payload, tp.reason], [null, 'test-card']);
  assert.equal((await go('responder-sent', { id: t.card_id, aid: ta, ok: true, standin: true }, F)).j.state, 'sent'); assert.equal((await go('responder-feed', undefined, T, 'GET')).j.meter.sms.n, 1);

  // "stop" leaves a card with nothing to send, so there is nothing to approve
  const st = await arrive('STOP', 'contactTest03'); assert.equal(st.dnd, true); const sc = (await go('responder-feed', undefined, T, 'GET')).j.items.find((z) => z.id === st.card_id); assert.equal(sc ? sc.sendable : false, false); if (sc) assert.equal((await go('responder-approve', { id: sc.id }, T)).j.ok, false);
  assert.equal(S.pings.length, 2); assert.equal(S.other.length, 0); x._reset();
});
test('doors · still 12 functions, and nothing under api/ reads from tools/', () => {
  assert.equal(readdirSync(new URL('../../api/', import.meta.url)).filter((x) => x.endsWith('.js')).length, 12);
  for (const f of ['inbox.js', 'index.js']) assert.equal(/require\([^)]*tools\//.test(readFileSync(new URL('../../api/_hq/' + f, import.meta.url), 'utf8')), false);
});

// ---- approve --------------------------------------------------------------------------------------------------------------------
test('approve · one tap marks the card, then tells the sender with two ids and nothing else', async () => {
  const S = net(), id = await put(S); let atPing; S.hook = (b) => { atPing = S.card(b.id).approval.state; return { ok: true, status: 200 }; };
  const r = await I.approve(S.f, { id }); assert.equal(r.ok, true); assert.equal(r.state, 'approved'); assert.equal(atPing, 'approved');   // saved before the ping
  const p = S.pings[0]; assert.deepEqual(Object.keys(p).sort(), ['aid', 'id', 'method', 'url']); assert.equal(p.url, 'https://circulant.app.n8n.cloud/webhook/hq-approve-send-v1'); assert.equal(p.method, 'POST'); assert.match(p.aid, /^[a-f0-9]{24}$/);
  const a = S.card(id).approval; assert.equal(a.by, 'owner'); assert.equal(a.aid, p.aid); assert.equal(S.card(id).sent, false); assert.equal(S.other.length, 0); assert.equal(S.meter().length, 0);
});
test('approve · a double tap is one approval and one ping, in one instance and across two', async () => {
  const S = net({ delay: 5 }), id = await put(S); const r = await Promise.all([I.approve(S.f, { id }), I.approve(S.f, { id })]); assert.equal(r.filter((x) => x.ok).length, 1); assert.equal(r.find((x) => !x.ok).reason, 'approved'); assert.equal(S.pings.length, 1);
  const T = net({ delay: 5 }), A = instance(), B = instance(), id2 = await put(T, {}, A); const q = await Promise.all([A.approve(T.f, { id: id2 }), B.approve(T.f, { id: id2 })]); assert.equal(q.filter((x) => x.ok).length, 1); assert.equal(T.pings.length, 1); assert.equal(T.card(id2).approval.aid, T.pings[0].aid);
});
const WHY = [['no-reply', { reply: '' }], ['gmail-draft', { kind: 'gmail-draft', channel: 'EMAIL' }], ['comment', { channel: 'IG_COMMENT' }], ['comment', { channel: 'FB_COMMENT' }], ['google-profile', { channel: 'GBP' }], ['unknown-channel', { channel: 'pigeon' }],
  ['no-contact', { contactId: '' }], ['window-closed', { channel: 'WHATSAPP', received_at: Date.now() - 25 * H }], ['window-closed', { channel: 'TIKTOK_DM', received_at: Date.now() - 49 * H }], ['opted-out', { route: 'suppressed' }], ['stop', { route: 'stop' }], ['held', { route: 'held' }],
  ['window-closed', { route: 'window-closed' }], ['paused', { route: 'paused' }], ['words', { reply: 'We can do it for $300 a month.' }]];
test('approve · refused for each reason, with the reason, and nobody is told', async () => {
  const S = net();
  for (const [why, o] of WHY) { const id = await put(S, o), r = await I.approve(S.f, { id }); assert.deepEqual([r.ok, r.reason], [false, why], JSON.stringify(o)); assert.equal(S.card(id).approval, null); const f = (await I.feed(S.f)).items.find((x) => x.id === id); assert.deepEqual([f.sendable, f.whyNot], [false, why]); }
  for (const [why, ch] of [['reviewed', { reviewed: true }], ['not-right', { verdict: 'not-right' }], ['sent-by-hand', { verdict: 'clean' }], ['sent', { sent: true }], ['sent', { approval: { aid: 'a', state: 'sent', at: 1 } }], ['failed', { approval: { aid: 'a', state: 'failed', at: 1 } }],
    ['sending', { approval: { aid: 'a', state: 'claimed', at: Date.now(), claimedAt: Date.now() } }], ['unsure', { approval: { aid: 'a', state: 'claimed', at: 1, claimedAt: 1 } }], ['approved', { approval: { aid: 'a', state: 'approved', at: Date.now() } }]]) {
    const id = await put(S); S.edit(id, ch); const r = await I.approve(S.f, { id }); assert.deepEqual([r.ok, r.reason], [false, why]); }
  assert.equal((await I.approve(S.f, { id: 'nope' })).reason, 'not-found'); assert.equal((await I.approve(S.f, {})).reason, 'not-found'); assert.equal((await I.approve(S.f, null)).reason, 'not-found'); assert.equal(S.pings.length, 0);
  for (const ch of ['SMS', 'WHATSAPP', 'IG_DM', 'FB_DM', 'TIKTOK_DM', 'FORM', 'EMAIL']) assert.equal(I.sendable(I.clean(hq({ channel: ch }))).ok, true, ch);
  assert.equal(I.sendable(I.clean(hq({ contactId: '', test: true }))).ok, true); assert.equal(I.sendable(null).ok, false);   // a test card needs no contact
});
test('approve · the sender is offline: the approval is let go and a second tap works', async () => {
  const S = net(), id = await put(S);
  for (const h of [() => { throw new Error('down'); }, () => ({ ok: false, status: 404 }), () => ({ ok: false, status: 500 })]) { S.hook = h; const r = await I.approve(S.f, { id }); assert.deepEqual([r.ok, r.reason], [false, 'sender-offline']); assert.equal(S.card(id).approval, null); assert.equal(S.card(id).lastReason, 'sender-offline'); }
  const lost = S.pings[0].aid; assert.equal((await I.claim(S.f, REQ, { id, aid: lost })).code, 403);   // a ping that shows up late after the release opens nothing
  S.hook = () => ({ ok: true, status: 200 }); assert.equal((await I.approve(S.f, { id })).ok, true); assert.equal(S.card(id).approval.state, 'approved'); assert.equal(S.card(id).lastReason, ''); assert.equal(new Set(S.pings.map((x) => x.aid)).size, 4);
  assert.equal((await I.claim(S.f, REQ, { id, aid: lost })).code, 403); assert.equal((await I.claim(S.f, REQ, { id, aid: aidOf(S) })).code, 200);
});
test('approve · the ping looked lost but the sender already took the card: it is not let go', async () => {
  const S = net(), id = await put(S), B = instance(); S.hook = async (b) => { assert.equal((await B.claim(S.f, REQ, b)).code, 200); throw new Error('answer lost'); };
  const r = await I.approve(S.f, { id }); assert.deepEqual([r.ok, r.state], [true, 'claimed']); assert.equal(S.card(id).approval.state, 'claimed'); assert.equal((await I.approve(S.f, { id })).reason, 'sending');
});
test('approve · a sender that never answers is given 6 seconds; the address must be https', async () => {
  const S = net(), id = await put(S); let told; const t0 = Date.now(); const r = await I.approve(S.f, { id }, (url, b) => { told = [url, b]; return new Promise(() => {}); });
  assert.equal(r.reason, 'sender-offline'); assert.ok(Date.now() - t0 >= 5900 && Date.now() - t0 < 9000); assert.deepEqual(Object.keys(told[1]).sort(), ['aid', 'id']); assert.equal(S.card(id).approval, null);
  process.env.HQ_SEND_HOOK_URL = 'http://plain.example.test/webhook/hq-approve-send-v1'; const p = await I.approve(S.f, { id }); assert.equal(p.reason, 'sender-offline'); assert.equal(S.pings.length, 0);
  process.env.HQ_SEND_HOOK_URL = 'https://sender.example.test/webhook/hq-approve-send-v1'; assert.equal((await I.approve(S.f, { id })).ok, true); assert.equal(S.pings[0].url, process.env.HQ_SEND_HOOK_URL); delete process.env.HQ_SEND_HOOK_URL;
});
test('approve · a mark nobody picked up in 10 minutes ends, and the card can be tapped again', async () => {
  const S = net(), { id, aid } = await approved(S); S.edit(id, { approval: Object.assign({}, S.card(id).approval, { at: Date.now() - 10 * 60000 - 5 }) });
  assert.equal((await I.claim(S.f, REQ, { id, aid })).body.reason, 'not-approved'); const f = (await I.feed(S.f)).items[0]; assert.equal(f.sendable, true); assert.equal(f.approval, null); assert.equal(f.lastReason, 'no-pick-up');
  assert.equal((await I.approve(S.f, { id })).ok, true); assert.notEqual(aidOf(S), aid);
});
test('approve · a store that cannot be written means no ping at all', async () => {
  const S = net(), id = await put(S); S.failPuts = true; const r = await I.approve(S.f, { id }); assert.equal(r.ok, false); assert.equal(r.reason, 'store-unwritable'); assert.equal(S.pings.length, 0);
});

// ---- claim ----------------------------------------------------------------------------------------------------------------------
test('claim · two senders at once, in two instances: one wins', async () => {
  const S = net({ delay: 6 }), { id, aid } = await approved(S), A = instance(), B = instance();
  const r = await Promise.all([A.claim(S.f, REQ, { id, aid }), B.claim(S.f, REQ, { id, aid }), A.claim(S.f, REQ, { id, aid })]);
  assert.deepEqual(r.map((x) => x.code).sort(), [200, 409, 409]); assert.equal(r.find((x) => x.code === 409).body.reason, 'already-claimed'); assert.equal(r.find((x) => x.code === 409).body.card, undefined);
  const c = r.find((x) => x.code === 200).body.card; assert.deepEqual(Object.keys(c).sort(), ['brand', 'channel', 'closesAt', 'contactId', 'id', 'reply', 'test', 'threadId']); assert.equal(c.contactId, 'contactTest01'); assert.equal(c.test, false);
});
test('claim · a store that gives no version mark cannot promise once-only, so nothing is claimed', async () => {
  const S = net(), { id, aid } = await approved(S); S.noTag = true; const r = await I.claim(S.f, REQ, { id, aid }); assert.equal(r.code, 503); assert.equal(S.card(id).approval.state, 'approved');
});
test('claim · a wrong id, a wrong mark or no approval is refused', async () => {
  const S = net(), { id, aid } = await approved(S), other = await put(S); assert.equal((await I.claim(S.f, REQ, { id, aid: 'f'.repeat(24) })).code, 403); assert.equal((await I.claim(S.f, REQ, { id: other, aid })).code, 403);
  for (const b of [{}, null, { id }, { aid }, { id: 'x', aid: 'y' }, { id: '0'.repeat(18), aid }, { id: [id], aid: { a: 1 } }]) assert.equal((await I.claim(S.f, REQ, b)).code, 403, JSON.stringify(b)); assert.equal(S.card(id).approval.state, 'approved');
});
test('claim · the card is looked at again: words, window and route must still hold', async () => {
  for (const [why, ch] of [['words', { reply: 'Only $99 a month today.' }], ['window-closed', { channel: 'WHATSAPP', closesAt: Date.now() - 1000, receivedAt: Date.now() - 24 * H - 1000 }], ['opted-out', { route: 'suppressed' }], ['no-contact', { contactId: '' }]]) {
    const S = net(), { id, aid } = await approved(S); S.edit(id, ch); const r = await I.claim(S.f, REQ, { id, aid }); assert.equal(r.code, 409, why); assert.equal(r.body.reason, why); assert.equal(r.body.card, undefined);
    assert.equal(S.card(id).approval.state, 'failed'); assert.equal(S.card(id).approval.reason, why); assert.equal(S.card(id).needs, true); }
});
test('claim · "Not right" before the sender arrives stops the send; "Mark reviewed" does not', async () => {
  const S = net(), a = await approved(S); await I.review(S.f, { id: a.id, action: 'not-right' }); assert.equal((await I.claim(S.f, REQ, a)).code, 403); assert.equal((await I.approve(S.f, { id: a.id })).ok, false);
  const b = await approved(S); await I.review(S.f, { id: b.id, action: 'sent-by-hand' }); assert.equal((await I.claim(S.f, REQ, b)).code, 403); const c = await approved(S); await I.review(S.f, { id: c.id }); assert.equal((await I.claim(S.f, REQ, c)).code, 200);
});
test('claimed() · gives the desk the card only for the right mark, only while it is claimed', async () => {
  const S = net(), { id, aid } = await approved(S); assert.equal(await I.claimed(S.f, id, aid), null); await I.claim(S.f, REQ, { id, aid });
  const c = await I.claimed(S.f, id, aid); assert.equal(c.id, id); assert.equal(c.reply, OK); assert.equal(c.contactId, 'contactTest01'); assert.equal(JSON.stringify(c).includes(aid), false);
  assert.equal(await I.claimed(S.f, id, 'f'.repeat(24)), null); assert.equal(await I.claimed(S.f, id), null); assert.equal(await I.claimed(S.f, undefined, undefined), null); await I.sent(S.f, REQ, { id, aid, ok: true }); assert.equal(await I.claimed(S.f, id, aid), null);
});

// ---- the report -----------------------------------------------------------------------------------------------------------------
test('sent · a good report closes the card once; a repeat changes nothing', async () => {
  const S = net(), { id, aid } = await approved(S); assert.equal((await I.sent(S.f, REQ, { id, aid, ok: true })).body.reason, 'not-claimed'); await I.claim(S.f, REQ, { id, aid });
  assert.equal((await I.sent(S.f, REQ, { id, aid: 'f'.repeat(24), ok: true })).code, 403);
  const r = await I.sent(S.f, REQ, { id, aid, ok: true, standin: false, reason: '', message_id: 'm1' }); assert.deepEqual([r.code, r.body.ok, r.body.state], [200, true, 'sent']);
  const c = S.card(id); assert.equal(c.sent, true); assert.equal(c.reviewed, true); assert.equal(c.verdict, 'clean'); assert.ok(c.approval.sentAt > 0); assert.equal(c.approval.standin, false); const snap = JSON.stringify(S.files);
  const again = await I.sent(S.f, REQ, { id, aid, ok: false, reason: 'late copy' }); assert.deepEqual([again.body.ok, again.body.state], [true, 'sent']); assert.equal(JSON.stringify(S.files), snap);
  assert.equal(S.meter().length, 1); assert.equal((await I.approve(S.f, { id })).reason, 'sent'); await I.review(S.f, { id, action: 'unreviewed' }); assert.equal((await I.approve(S.f, { id })).reason, 'sent');
});
test('sent · a bad report keeps the card open, says why, and is never sent again by a tap', async () => {
  const S = net(), { id, aid } = await approved(S); await I.claim(S.f, REQ, { id, aid }); const r = await I.sent(S.f, REQ, { id, aid, ok: false, reason: 'dnd ' + 'y'.repeat(200) }); assert.equal(r.body.state, 'failed');
  const c = S.card(id); assert.equal(c.sent, false); assert.equal(c.needs, true); assert.equal(c.reviewed, false); assert.equal(c.verdict, ''); assert.equal(c.approval.reason.length, 80); assert.equal((await I.approve(S.f, { id })).reason, 'failed'); assert.equal(S.meter().length, 0);
  assert.equal((await I.review(S.f, { id, action: 'sent-by-hand' })).ok, true); assert.equal(S.meter().length, 1);
});
test('sent · taken but never reported: "unsure", and no tap sends it again', async () => {
  const S = net(), { id, aid } = await approved(S); await I.claim(S.f, REQ, { id, aid }); assert.equal((await I.feed(S.f)).items[0].approval.state, 'claimed');
  S.edit(id, { approval: Object.assign({}, S.card(id).approval, { at: Date.now() - 12 * 60000, claimedAt: Date.now() - 11 * 60000 }) }); const f = (await I.feed(S.f)).items[0]; assert.equal(f.approval.state, 'unsure'); assert.equal(f.sendable, false); assert.equal(f.whyNot, 'unsure');
  assert.equal((await I.approve(S.f, { id })).reason, 'unsure'); assert.equal((await I.claim(S.f, REQ, { id, aid })).code, 409); assert.equal(await I.claimed(S.f, id, aid), null); assert.equal(S.pings.length, 1);
  assert.equal((await I.sent(S.f, REQ, { id, aid, ok: true })).body.state, 'sent'); assert.equal((await I.feed(S.f)).items[0].approval.state, 'sent');   // a late, true report still settles it
});
test('test card · it can only end as a stand-in, carries no contact out, and never counts', async () => {
  const S = net(), a = await approved(S, { test: true, inbound: 'ZZ-TEST price?', contactId: 'realLooking01', thread_id: 'th1' }), k = await I.claim(S.f, REQ, a); assert.equal(k.body.card.test, true); assert.equal(k.body.card.contactId, ''); assert.equal(k.body.card.threadId, '');
  const r = await I.sent(S.f, REQ, { id: a.id, aid: a.aid, ok: true, standin: true }); assert.equal(r.body.state, 'sent'); assert.equal(S.card(a.id).approval.standin, true); assert.deepEqual([S.card(a.id).sent, S.card(a.id).reviewed], [false, true]);   // done, and still sent: false, because nothing left
  assert.equal((await I.approve(S.f, { id: a.id })).reason, 'sent');
  const b = await approved(S, { test: true }); await I.claim(S.f, REQ, b); const x = await I.sent(S.f, REQ, { id: b.id, aid: b.aid, ok: true }); assert.equal(x.body.state, 'failed'); assert.equal(S.card(b.id).approval.reason, 'test-not-stand-in'); assert.equal(S.card(b.id).sent, false);
  const real = await approved(S, {}); await I.claim(S.f, REQ, real); assert.equal((await I.sent(S.f, REQ, { id: real.id, aid: real.aid, ok: true, standin: true })).body.state, 'failed'); assert.equal(S.card(real.id).sent, false);   // a real card a stand-in handled went nowhere, so it is not "sent"
  const t = await put(S, { test: true }); await I.review(S.f, { id: t, action: 'sent-by-hand' }); const u = await put(S, { test: true }); await I.review(S.f, { id: u, action: 'not-right' }); assert.equal(S.meter().length, 0);
});

// ---- the last look at the words -------------------------------------------------------------------------------------------------
const passes = (r, b = 'ava') => { const x = I.finalWords(r, b); return typeof x === 'object' ? x.ok : x; };
test('finalWords · our own lines pass, everything the house law bans is refused', () => {
  const LAST = Buffer.from('SGFuZGVs', 'base64').toString();
  for (const r of [OK, "Got it. I flagged this for our founder so it gets a personal answer.\nhttps://aichauffeur.ai/book/", 'aivoiceagency.ai/book', 'Service is $497.00/month plus talk time.', 'Hi Pat,\n\n1. One\n\nhttps://aivoiceagency.ai/book?brand=ai100x\n\nShane · Founder · AI100X', 'Call 414-240-8930 to hear what your phone can sound like.',
    "Our systems run on proprietary enterprise voice infrastructure — tell me about your phone volume or locations and I'll map how it works for your team.", 'Yes. It books pickups at 1 AM or 7 AM.', 'It works with Google Calendar and ServiceTitan.', 'We answer 24/7. No setup on your side etc./or so.']) assert.equal(passes(r), true, r);
  assert.equal(passes('Call 414-775-0019 to hear it.', 'aic'), true); assert.equal(passes('Call 414-240-8930 to hear it.', 'aic'), false);   // each brand names its own line only
  for (const r of ['', '   ', null, 'It runs on ' + 'Clau' + 'de.', 'We use ' + 'Twi' + 'lio.', 'Shane ' + LAST + ' will call.', 'mail ' + LAST.toLowerCase() + '@example.com', '$497/month.', 'It is $497 a month. Talk time is extra.', '$99 for $497/month + talk time.', 'four hundred dollars a month', '300 dollars to start', 'Our $250 Pro AI Setup Consultation maps it.',
    'It is 39 cents a minute.', '$0.39 per minute', 'You get free minutes.', 'We are open 1-7 PM CT.', 'between 1:00 PM and 7:00 PM', '1 to 7 central', 'Book at https://evil.example.com/book', 'https://aivoiceagency.ai.evil.example/book', 'bit.ly/abc', 'See evil.zone/book now', 'Visit evil.shop today', 'Text me at 414-555-0142.', 'Call 414-775-0019.', 'We close 1pm–7pm', 'USD 300 a month', '$4,970 with talk time', '$497,000 and talk time', 'Re\u200btell runs it', 'http://aivoiceagency.ai@evil.example/']) assert.equal(passes(r), false, String(r));
});

test('R5 R12 · the live Instagram line may leave as it is; a price that folds talk time in may not', () => {
  assert.equal(passes('AVA is $497/month + talk time. Month to month.\nType your best callback number or email right here and we will reach out.'), true);
  assert.equal(passes('We will reach out by phone in an hour.'), false);
  for (const r of ["It's $497/month with talk time in it.", "It's $497/month, talk time and all.", 'Talk time is part of the $497/month.', 'Talk time comes with the $497/month.', 'Your $497/month has talk time in it.', 'The $497/month covers the service and talk time.', 'We take a small down payment first.', 'Setup needs half down.']) assert.equal(passes(r), false, r);
  for (const r of ["AVA is $497/month + talk time.", 'It is $497/month plus talk time, and you keep your number.', "It's $497/month, with talk time billed on top."]) assert.equal(passes(r), true, r);
});

// ---- the meter and review -------------------------------------------------------------------------------------------------------
test('meter · clean approvals add up per channel, "Not right" starts that channel over, nothing counts twice', async () => {
  const S = net(), m = async () => (await I.feed(S.f)).meter; const z = await m(); assert.deepEqual(Object.keys(z).sort(), ['fb', 'form', 'gmail', 'ig', 'sms', 'tiktok', 'whatsapp']); assert.deepEqual(z.sms, { n: 0, ready: false });
  const send = async (o) => { const a = await approved(S, o); await I.claim(S.f, REQ, a); await I.sent(S.f, REQ, Object.assign({ ok: true }, a)); await I.sent(S.f, REQ, Object.assign({ ok: true }, a)); return a.id; };
  const s1 = await send({}); await send({}); await send({ channel: 'IG_DM' }); assert.deepEqual([(await m()).sms.n, (await m()).ig.n, (await m()).fb.n], [2, 1, 0]);
  await I.review(S.f, { id: s1, action: 'sent-by-hand' }); assert.equal((await m()).sms.n, 2);
  const c = await put(S, { channel: 'IG_COMMENT' }); await I.review(S.f, { id: c, action: 'sent-by-hand' }); await I.review(S.f, { id: c, action: 'sent-by-hand' }); assert.equal((await m()).ig.n, 2);                 // comments and DMs share one row
  const bad = await put(S); await I.review(S.f, { id: bad, action: 'not-right' }); assert.deepEqual([(await m()).sms.n, (await m()).ig.n], [0, 2]); assert.equal(S.card(bad).reviewed, true); assert.equal(S.card(bad).verdict, 'not-right');
  await I.review(S.f, { id: bad, action: 'sent-by-hand' }); assert.equal((await m()).sms.n, 0); assert.equal(S.card(bad).verdict, 'not-right');                                                                          // the first "Not right" stands
  await send({}); assert.equal((await m()).sms.n, 1); const late = await send({}); assert.equal((await m()).sms.n, 2); await I.review(S.f, { id: late, action: 'not-right' }); assert.equal((await m()).sms.n, 0); assert.equal(S.meter().filter((x) => x.id === late).length, 1);
  for (let i = 0; i < 12; i++) { const g = await put(S, { kind: 'gmail-draft', channel: 'EMAIL' }); await I.review(S.f, { id: g, action: 'sent-by-hand' }); if (i === 8) assert.deepEqual((await m()).gmail, { n: 9, ready: false }); } assert.deepEqual((await m()).gmail, { n: 10, ready: true });
  const f = await I.feed(S.f); assert.equal(f.lock, true); assert.equal(I.STAGE_LOCK, true); for (const x of S.meter()) assert.deepEqual(Object.keys(x).sort(), ['at', 'brand', 'group', 'id', 'verdict']);               // ready changes nothing but the number
});
test('meter · other channels and empty drafts never count; a meter that failed to save is made good by the repeat', async () => {
  const S = net(), g = await put(S, { channel: 'GBP' }); await I.review(S.f, { id: g, action: 'sent-by-hand' }); const e = await put(S, { reply: '' }); await I.review(S.f, { id: e, action: 'sent-by-hand' }); assert.equal(S.meter().length, 0); assert.equal(S.card(e).reviewed, true);
  const a = await approved(S); await I.claim(S.f, REQ, a); const f0 = S.f, broken = async (u, q) => (q && q.method === 'PUT' && /meter/.test(u) ? { ok: false, status: 500 } : f0(u, q));
  assert.equal((await I.sent(broken, REQ, { id: a.id, aid: a.aid, ok: true })).body.state, 'sent'); assert.equal(S.meter().length, 0); await I.sent(S.f, REQ, { id: a.id, aid: a.aid, ok: true }); assert.equal(S.meter().length, 1);
});
test('review · an action nobody knows is refused; clear-test leaves real cards', async () => {
  const S = net(), id = await put(S), t = await put(S, { test: true }); assert.equal((await I.review(S.f, { id, action: 'send' })).reason, 'bad-action'); assert.equal(S.card(id).reviewed, false); assert.equal((await I.review(S.f, { id: 'zzz' })).reason, 'not-found');
  assert.equal((await I.review(S.f, { action: 'clear-test' })).ok, true); assert.ok(S.card(id)); assert.equal(S.card(t), undefined);
});
test('ingest · read-test and clear-test can name their own cards, and never reach a real one', async () => {
  const S = net(), real = await put(S), a = await put(S, { test: true }), b = await put(S, { test: true }), go = (x) => I.ingest(S.f, REQ, x, 'ids1'); await I.approve(S.f, { id: a });
  const r = await go({ action: 'read-test', ids: [a, real] }); assert.deepEqual(r.body.items.map((x) => x.id), [a]); assert.equal(JSON.stringify(r.body).includes(aidOf(S)), false); assert.equal((await go({ action: 'read-test' })).body.items.length, 2);
  assert.equal((await go({ action: 'clear-test', ids: [] })).body.cleared, 0); assert.equal((await go({ action: 'clear-test', ids: [a, real] })).body.cleared, 1); assert.deepEqual(S.cards().map((x) => x.id).sort(), [real, b].sort()); assert.equal((await go({ action: 'clear-test' })).body.cleared, 1); assert.deepEqual(S.cards().map((x) => x.id), [real]);
});
test('feed · hot first, then needs, then newest; counts per channel; no mark and no meter row leaks', async () => {
  const S = net(), t = Date.now(); const plain = await put(S, { at: t }), needs = await put(S, { needs_shane: true, at: t - 2000, channel: 'WHATSAPP' }), hot = await put(S, { hot: true, at: t - 9000, channel: 'FB_COMMENT' }), old = await put(S, { at: t - 5000, channel: 'FORM' }), done = await put(S, { hot: true, at: t - 100, channel: 'TIKTOK_DM' }); await I.review(S.f, { id: done });
  const f = await I.feed(S.f); assert.deepEqual(f.items.map((x) => x.id), [hot, needs, plain, done, old]); assert.equal(f.counts.hot, 1); assert.equal(f.counts.needs, 2); assert.deepEqual(f.channels, { sms: 1, ig: 0, fb: 1, whatsapp: 1, tiktok: 0, form: 1, gmail: 0, other: 0 });
  assert.equal(f.mode, 'STAGE LOCK ON · 0 AUTO-SENDS'); assert.equal(S.other.length, 0);
});
test('no store connected: cards and approvals live in memory, and the path still holds', async () => {
  const keep = process.env.BLOB_READ_WRITE_TOKEN; delete process.env.BLOB_READ_WRITE_TOKEN; const M = instance(), S = net(); const id = (await M.addCard(S.f, hq({ test: true }))).id; const r = await M.approve(S.f, { id }); assert.equal(r.ok, true);
  assert.equal((await M.claim(S.f, REQ, { id, aid: aidOf(S) })).code, 200); assert.equal((await M.claim(S.f, REQ, { id, aid: aidOf(S) })).code, 409); assert.equal((await M.sent(S.f, REQ, { id, aid: aidOf(S), ok: true, standin: true })).body.state, 'sent'); assert.equal((await M.feed(S.f)).stored, false); process.env.BLOB_READ_WRITE_TOKEN = keep;
});

// ---- fix round 1 (Dec 22 2026) · each test here failed before its fix ----------------------------------------------------------------
const CARD = (o) => I.clean(hq(o)), min = 60000;
const stopCard = (o) => hq(Object.assign({ route: 'stop', why: 'stop', inbound: 'STOP', reply: null, source: 'rule' }, o));
test('S3 · a STOP card that came after an older card shuts the tap, the claim and the last look', async () => {
  const S = net(), now = Date.now(), old = { at: new Date(now - 5 * min).toISOString(), received_at: new Date(now - 5 * min).toISOString() };
  // before the tap
  const id = await put(S, old); await put(S, stopCard()); const f = (await I.feed(S.f)).items.find((x) => x.id === id); assert.deepEqual([f.sendable, f.whyNot], [false, 'opted-out']);
  assert.deepEqual(await I.approve(S.f, { id }), { ok: false, reason: 'opted-out' }); assert.equal(S.pings.length, 0); assert.equal(S.card(id).approval, null);
  // between the tap and the sender
  const T = net(), a = await approved(T, old); await put(T, stopCard()); const c = await I.claim(T.f, REQ, a); assert.deepEqual([c.code, c.body.reason, c.body.card], [409, 'opted-out', undefined]); assert.deepEqual([T.card(a.id).approval.state, T.card(a.id).approval.reason, T.card(a.id).needs], ['failed', 'opted-out', true]);
  // after the sender took it: the desk's last look hears it from claimed() and from boardStop()
  const U = net(), b = await approved(U, old); assert.equal((await I.claim(U.f, REQ, b)).code, 200); assert.equal((await I.claimed(U.f, b.id, b.aid)).stopped, false); await put(U, stopCard({ route: 'suppressed', why: 'opted-out', inbound: 'hello?' }));
  const k = await I.claimed(U.f, b.id, b.aid); assert.equal(k.stopped, true); assert.equal(I.boardStop(U.cards(), k), true); assert.equal(I.boardStop(await I.cards(U.f), k), true);
});
test('R1 · a worded opt-out the older responder filed as a normal card can never be sent, and it holds back their older card too', async () => {
  const now = Date.now(), old = { at: new Date(now - 5 * min).toISOString(), received_at: new Date(now - 5 * min).toISOString() };
  for (const inbound of ['ok stop texting me', 'Please stop texting me', 'take me off your list', 'remove me from your list', 'no more texts please', 'leave me alone', 'unsubscribe me', 'do not text me again', 'Stop messaging me!']) {
    const S = net(), id = await put(S, old), z = await put(S, { inbound, route: 'escalate', why: 'no-brain-match' }), f = (await I.feed(S.f)).items, at = (k) => { const x = f.find((y) => y.id === k); return [x.sendable, x.whyNot]; };
    assert.deepEqual(at(z), [false, 'stop'], inbound); assert.deepEqual(at(id), [false, 'opted-out'], inbound); assert.deepEqual(await I.approve(S.f, { id: z }), { ok: false, reason: 'stop' }); assert.deepEqual(await I.approve(S.f, { id }), { ok: false, reason: 'opted-out' }); assert.equal(S.pings.length, 0, inbound);
  }
  for (const inbound of ['We need to stop missing calls', 'Do you do airport stops?', 'How much is it?']) { const S = net(), z = await put(S, { inbound }); assert.equal((await I.approve(S.f, { id: z })).ok, true, inbound); }
});
test('R3 · on a full board of open cards the new customer still lands, and a Gmail draft makes the room', async () => {
  const S = net(), t = Date.now(); const first = await put(S, { inbound: 'first', needs_shane: true, at: t - 9 * H }); const mail = await put(S, { kind: 'gmail-draft', channel: 'EMAIL', inbound: 'mail', needs_shane: true, at: t - H });
  for (let i = 0; i < 48; i++) await put(S, { inbound: 'open ' + i, needs_shane: true, at: t - 1000 * (60 - i) }); assert.equal(S.cards().length, 50);
  const plain = await put(S, { inbound: 'a plain new one' }); assert.ok(S.card(plain)); assert.equal(S.card(mail), undefined); assert.ok(S.card(first));
  const next = await put(S, { inbound: 'another plain one' }); assert.ok(S.card(next)); assert.equal(S.cards().length, 50); assert.equal(S.card(plain), undefined); assert.ok(S.card(first));
  const T = net(); for (let i = 0; i < 50; i++) await put(T, { inbound: 'hot ' + i, hot: true, needs_shane: true, at: t - 1000 * (60 - i) }); const n = await put(T, { inbound: 'new here' }); assert.ok(T.card(n)); assert.equal(T.cards().length, 50);
});
test('R3b · on a full board of hot cards a Gmail draft or a test card gives way, and a pushed-out open card is counted', async () => {
  const t = Date.now(), full = async () => { const S = net(); for (let i = 0; i < 50; i++) await put(S, { inbound: 'hot ' + i, hot: true, needs_shane: true, at: t - 1000 * (60 - i) }); assert.equal(S.cards().length, 50); return S; };
  for (const o of [{ kind: 'gmail-draft', channel: 'EMAIL', inbound: 'mail' }, { inbound: 'ZZ-TEST card', test: true }]) { const S = await full(), before = S.cards().map((x) => x.id).sort(), r = await I.addCard(S.f, CARD(o)); assert.equal(r.dropped, true, o.inbound); assert.equal(r.pushed, undefined); assert.deepEqual(S.cards().map((x) => x.id).sort(), before, 'no hot card left the board'); }
  const S = await full(), r = await I.addCard(S.f, CARD({ inbound: 'a new customer' })); assert.equal(r.dropped, undefined); assert.equal(r.pushed, 1); assert.ok(S.card(r.id));
  const T = net(); for (let i = 0; i < 49; i++) await put(T, { inbound: 'hot ' + i, hot: true, needs_shane: true, at: t - 1000 * (60 - i) }); await put(T, { kind: 'gmail-draft', channel: 'EMAIL', inbound: 'mail', at: t - H }); assert.equal((await I.addCard(T.f, CARD({ inbound: 'new here' }))).pushed, undefined, 'a Gmail draft also waits in Gmail');
});
test('R3c · a plain open reply outlives test cards and mail drafts, a send in flight keeps its stop card, and old stops from one person make room', async () => {
  const t = Date.now();
  for (const o of [{ kind: 'gmail-draft', channel: 'EMAIL', inbound: 'mail' }, { inbound: 'ZZ-TEST card', test: true }]) { const S = net(); await put(S, { inbound: 'the oldest open question', needs_shane: false, at: t - 9 * H }); for (let i = 0; i < 49; i++) await put(S, Object.assign({ at: t - 1000 * (60 - i) }, o, { inbound: o.inbound + ' ' + i })); const r = await I.addCard(S.f, CARD({ inbound: 'a new customer' })); assert.equal(r.pushed, undefined); assert.equal(S.cards().filter((x) => /oldest open|new customer/.test(x.inbound)).length, 2, o.inbound); }
  const S = net(); await put(S, { inbound: 'question', contactId: 'one', phone10: '4145550142', at: t - 9 * H, received_at: t - 9 * H }); for (let i = 0; i < 49; i++) await put(S, stopCard({ contactId: 'one', phone10: '4145550142', needs_shane: false, at: t - 1000 * (60 - i), received_at: t - 1000 * (60 - i) }));
  const r = await I.addCard(S.f, CARD({ inbound: 'someone else', contactId: 'two', phone10: '4145550143' })); assert.equal(r.pushed, undefined); const q = S.cards().find((x) => x.inbound === 'question'); assert.ok(q, 'the open question is still there'); assert.equal(I.boardStop(S.cards(), q), true);
  // forty-nine finished stops from other people never push out one open question
  const L = net(); await put(L, { inbound: 'old open question', contactId: 'two', phone10: '4145550143', needs_shane: false, at: t - 9 * H }); for (let i = 0; i < 49; i++) await put(L, stopCard({ contactId: 'p' + i, phone10: '41455502' + (10 + i), needs_shane: false, at: t - H })); assert.equal((await I.addCard(L.f, CARD({ inbound: 'someone else', contactId: 'three', phone10: '4145550144' }))).pushed, undefined); assert.ok(L.cards().some((x) => x.inbound === 'old open question'));
  // a stop that could not be saved still needs a person, so losing it is counted
  const N = net(); await put(N, stopCard({ contactId: 'one', phone10: '4145550142', needs_shane: true, at: t - 3 * H })); for (let i = 0; i < 48; i++) await put(N, { inbound: 'open ' + i, contactId: 'q' + i, phone10: '41455502' + (10 + i), needs_shane: true, at: t - 2 * H }); await put(N, stopCard({ contactId: 'one', phone10: '4145550142', needs_shane: false, at: t - H }));
  const n1 = await I.addCard(N.f, CARD({ inbound: 'someone else', contactId: 'three', phone10: '4145550144' })); assert.equal(n1.pushed, undefined); assert.equal(N.cards().filter((x) => x.route === 'stop' && x.needs).length, 1, 'the finished stop went, not the one that needs a person'); assert.equal((await I.addCard(N.f, CARD({ inbound: 'and one more', contactId: 'four', phone10: '4145550145' }))).pushed, 1);
});
test('V2 · a test stop on the board holds back test cards only', async () => {
  const now = Date.now(), old = (o) => CARD(Object.assign({ at: now - 5 * min, received_at: now - 5 * min }, o)), hit = (c, s) => I.boardStop([CARD(stopCard(s)), c], c);
  assert.equal(hit(old({}), { inbound: 'ZZ-TEST STOP' }), false); assert.equal(hit(old({}), { test: true }), false); assert.equal(hit(old({ test: true }), { test: true }), true); assert.equal(hit(old({ test: true }), {}), true); assert.equal(hit(old({}), {}), true);
});
test('S3 · the board finds the same person by contact id, phone or email, on any channel and any brand', async () => {
  const now = Date.now(), old = (o) => CARD(Object.assign({ at: now - 5 * min, received_at: now - 5 * min }, o)), hit = (c, s) => I.boardStop([CARD(stopCard(s)), c], c);
  assert.equal(hit(old({}), {}), true); assert.equal(hit(old({}), { brand: 'aic', channel: 'IG_DM' }), true); assert.equal(hit(old({}), { contactId: 'contactTest02' }), false);
  assert.equal(hit(old({ contactId: 'a1', phone10: '4145550142' }), { contactId: '', contact_key: 'p:4145550142' }), true); assert.equal(hit(old({ contactId: 'a1', phone10: '+1 (414) 555-0142' }), { contactId: 'b2', phone10: '4145550142' }), true); assert.equal(hit(old({ contactId: 'a1', phone10: '4145550142' }), { contactId: 'b2', phone10: '4145550143' }), false);
  assert.equal(hit(old({ contactId: 'a1', email: 'Pat@Example.com' }), { contactId: '', contact_key: 'e:pat@example.com', channel: 'EMAIL' }), true); assert.equal(hit(old({ contactId: 'a1', email: 'sam@example.com' }), { contactId: '', contact_key: 'e:pat@example.com' }), false);
  // the desk may hand over what the CRM says about the person at the last second
  const plainCard = old({ contactId: 'a1' }), s = CARD(stopCard({ contactId: '', contact_key: 'p:4145550142' })); assert.equal(I.boardStop([s], plainCard), false); assert.equal(I.boardStop([s], Object.assign({}, plainCard, { phone10: '4145550142', email: '' })), true);
  // nobody is nobody: blank ids never match each other
  for (const x of ['', 'none', null, 'undefined']) assert.equal(hit(old({ contactId: x, contact_key: 'none', test: true }), { contactId: x, contact_key: 'none' }), false, String(x));
  assert.equal(I.boardStop(null, plainCard), true); assert.equal(I.boardStop(undefined, plainCard), true);   // a board that did not load is not a yes
  assert.equal(I.boardStop([], plainCard), false); assert.equal(I.boardStop([s, null, 7], null), false);
});
test('S3 · an older stop does not hold back a person who came back later; a reviewed stop still counts; a race on the clock is a stop', async () => {
  const now = Date.now(), at = (m, o) => Object.assign({ at: now - m * min, received_at: now - m * min }, o), S = net();
  const s = Object.assign(CARD(stopCard(at(30))), { savedAt: now - 30 * min }), later = CARD(at(2)); assert.equal(I.boardStop([s, later], later), false);
  // the question came in first but its card was written last (the stop needs no model, so it is quicker)
  const q = CARD({ at: now, received_at: now - 20000 }), quick = Object.assign(CARD(stopCard({ at: now - 9000, received_at: now - 14000 })), { savedAt: now - 9000 }); assert.equal(I.boardStop([q, quick], q), true);
  // a sender that gives the stop an old time cannot hide it: the time it was saved here counts too
  const id = await put(S, at(5)), st = await put(S, stopCard(at(60 * 24))); assert.equal((await I.approve(S.f, { id })).reason, 'opted-out');
  await I.review(S.f, { id: st }); assert.equal((await I.approve(S.f, { id })).reason, 'opted-out');
  // a card somebody already sent or closed keeps its own word, and the keys never reach the screen
  const done = await put(S, at(5)); await I.review(S.f, { id: done }); const f = await I.feed(S.f); assert.equal(f.items.find((x) => x.id === done).whyNot, 'reviewed');
  await put(S, hq({ contactId: 'z1', phone10: '4145550142', email: 'pat@example.com' })); const raw = JSON.stringify((await I.feed(S.f)).items); assert.equal(/4145550142|pat@example|"keys"|savedAt/.test(raw), false); assert.equal(/4145550142|pat@example/.test(JSON.stringify(S.files)), false);   // kept as fingerprints only
  // a comment or a word-check line would invite an answer by hand. For a person who said stop the card says that instead
  const c = await put(S, at(5, { channel: 'IG_COMMENT' })); assert.equal((await I.feed(S.f)).items.find((x) => x.id === c).whyNot, 'opted-out');
});
test('S3 · a busy board does not push out the stop card while an older card of that person is still open', async () => {
  const S = net(), now = Date.now(), id = await put(S, { at: now - 9 * H, received_at: now - 9 * H, needs_shane: true }), st = await put(S, stopCard({ at: now - 8 * H })), other = await put(S, stopCard({ contactId: 'contactTest09', at: now - 8 * H })); await I.review(S.f, { id: st });
  for (let i = 0; i < 60; i++) await put(S, { inbound: 'busy ' + i, contactId: 'x' + i }); assert.equal(S.cards().length, 50); assert.ok(S.card(id) && S.card(st)); assert.equal(S.card(other), undefined); assert.equal((await I.approve(S.f, { id })).reason, 'opted-out');
});
test('S6 · "nothing went out" is only said when the approval was really let go', async () => {
  const S = net(), id = await put(S); S.hook = () => { S.failPuts = true; throw new Error('timeout after the sender got it'); };
  const r = await I.approve(S.f, { id }); assert.equal(r.ok, false); assert.notEqual(r.reason, 'sender-offline'); assert.equal(r.reason, 'unsure'); assert.equal(r.state, 'approved'); assert.match(r.msg, /do not send it by hand yet/i);
  S.failPuts = false; const f = (await I.feed(S.f)).items[0]; assert.equal(f.approval.state, 'approved'); assert.equal(f.sendable, false);   // the board shows it is still out there
  assert.equal((await I.claim(S.f, REQ, { id, aid: aidOf(S) })).code, 200);                                                            // and it is: the late claim still works
});
test('S6 · one failed save is tried again, a lost answer and a read that lags are both seen through', async () => {
  const S = net(), id = await put(S), f0 = S.f; let bad = 0; S.hook = () => { bad = 1; throw new Error('down'); };
  const once = async (u, q) => { if (q && q.method === 'PUT' && bad > 0) { bad--; return { ok: false, status: 500 }; } return f0(u, q); };
  assert.equal((await I.approve(once, { id })).reason, 'sender-offline'); assert.equal(S.card(id).approval, null); assert.equal((await I.claim(S.f, REQ, { id, aid: aidOf(S) })).code, 403);
  // the save worked but its answer was lost: the next look sees that this very approval is gone
  const lost = async (u, q) => { const x = await f0(u, q); if (q && q.method === 'PUT' && bad > 0) { bad--; return { ok: false, status: 500 }; } return x; };
  assert.equal((await I.approve(lost, { id })).reason, 'sender-offline'); assert.equal(S.card(id).approval, null); assert.equal((await I.claim(S.f, REQ, { id, aid: aidOf(S) })).code, 403);
  // reads that still show the list from before the tap: no mark there is not proof that the mark is gone
  let old = null; S.hook = () => { throw new Error('down'); }; const T = net(), id2 = await put(T), before = JSON.parse(JSON.stringify(T.files[FEED])), f1 = T.f; T.hook = () => { old = before; throw new Error('down'); };
  const lag = async (u, q) => { if (old && !(q && q.method)) return { ok: true, status: 200, headers: { get: () => '1' }, json: async () => ({ items: JSON.parse(JSON.stringify(old)) }) }; return f1(u, q); };
  const r = await I.approve(lag, { id: id2 }); assert.equal(r.reason, 'unsure'); assert.equal(T.card(id2).approval.state, 'approved');
  // "Not right" while the ping is out takes the approval back for good, so nothing went out
  const U = net(), id3 = await put(U); U.hook = async () => { await instance().review(U.f, { id: id3, action: 'not-right' }); throw new Error('down'); }; assert.equal((await I.approve(U.f, { id: id3 })).reason, 'sender-offline'); assert.equal((await I.claim(U.f, REQ, { id: id3, aid: aidOf(U) })).code, 403);
});
test('S7 · no other phone number, outside address or price in any spelling', () => {
  for (const r of ['Call 414 - 555 - 0123 today for talk time.', 'Call 414 – 555 – 0123 today.', 'Call 414/555/0123 today.', 'Call 414 555  0123 today.', 'Call (414) - 555 - 0123.', 'Call 555-0123 now.', 'Call 414.555.0123 now.', 'Call 414·555·0123 now.', 'Call 4 1 4 5 5 5 0 1 2 3 now.', 'Call 414\n555-0123 now.', 'Call 414-555\n0123 now.', 'Call ４１４-５５５-０１２３ now.',
    'Call 414-240-8930 or 414-555-0123.', 'Call +44 20 7946 0958.', 'Call four one four five five five zero one two three.', 'Text 414-240-89301.', 'Visit evil.today', 'Visit evil.club', 'Visit pay-me.cash', 'Visit evil。club', 'Visit evil[.]club', 'Visit evil dot com', 'mail me at a@evil.club', 'write to a @ evil', 'https://aivoiceagency.ai/book?r=https://evil.example', 'https://aivoiceagency.ai/book?brand=ava&r=1', 'https://aivoiceagency.ai/book#x',
    'https://aivoiceagency.ai//evil.example', 'http://aivoiceagency.ai/book', 'https://aivoiceagency.ai:8443/book', 'ftp://aivoiceagency.ai/book', 'https://1.2.3.4/x', 'tel:4142408930 is fine', 'mailto:pat', 'https://xn--aivoiceagency-abc.ai/book', 'xaivoiceagency.ai/book', 'aivoiceagency.ai.club',
    'It costs 300 per month.', 'It is 300 a month plus talk time.', 'It is 300/mo.', 'Setup is 1500.', 'Setup is about 1,500.', 'The fee is 99.', 'You pay 199 today.', 'We take 25% off.', 'It is 1.5k to start.', 'Only 99 bucks.', '€300 a month', '£99', 'It is 497 a month.', '497 per year with talk time', 'It is $497 a year + talk time.', 'Your quote was $185.', 'It costs five hundred a month.', 'Setup is around a thousand.', '$250 to start with talk time.', 'Our 250 dollar setup consultation.'])
    assert.equal(passes(r), false, JSON.stringify(r));
  for (const [r, b] of [[OK], ['Call 414-240-8930 to hear it.'], ['Call (414) 240-8930 to hear it.'], ['Call 414-775-0019 to hear it.', 'aic'], ['Call 414-240-8930\n1. It answers.\n2. It books.\n3. It texts you.'], ['Service is $497/month + talk time. It works 24/7 for up to 10 AI phone agents. More than 50 languages. 30 days\' written notice.\nhttps://aivoiceagency.ai/book'],
    ['Yes. It picks up on the first ring, 24 hours a day, 7 days a week.\naivoiceagency.ai/book'], ['Our Basic Dashboard is included free with $497/month + talk time.\nhttps://aivoiceagency.ai/book?brand=ava'], ['Pick a time for your AI Chauffeur Discovery Call:\nhttps://aichauffeur.ai/book/?brand=aic', 'aic'], ['It books on your Google Calendar. One-time setup scoped on your call.\nhttps://aivoiceagency.ai/book?brand=ai100x', 'ai100x'],
    ['You can pick a Live Transfer With a 10-Second Heads-Up, so you know who is calling and why.']]) assert.equal(passes(r, b), true, JSON.stringify(r));
});
test('S7 · every house reply the core can write today still passes the last look', () => {
  const C = require('../../api/_hq/responder-core.js'), site = require('../../assets/data/site-brain-2027.json'), bad = []; let n = 0;
  const asks = ['How much is it?', 'Can I keep my number?', 'Is there a contract?', 'How does talk time work?', 'Do you do Spanish?', 'Does it work with Jobber?', 'How long is setup?', 'Can it transfer urgent calls?', 'We miss calls at night', 'Hi', 'Thanks!', 'Are you a bot?', 'How is it built?', 'Can I hear it?', 'Sign me up', 'Do you have a dashboard?', 'How is this different from an answering service?', 'HELP', 'What about the $250 consultation?', 'Does it remember repeat callers?', 'We run 12 trucks', 'Send me the invoice'];
  for (const brand of ['ava', 'aic', 'ai100x']) for (const channel of ['SMS', 'WHATSAPP', 'TIKTOK_DM', 'EMAIL']) for (const message of asks) {
    const p = C.finish(C.decide(C.normalize({ channel, brand, message, contactId: 'c1' }), { brain: site.pairs || [] }), Date.now()); if (!p.reply) continue; n++; if (!passes(p.reply, brand)) bad.push([brand, channel, message, p.reply]);
  }
  assert.ok(n > 200, String(n)); assert.deepEqual(bad.slice(0, 5), []);
});
test('S7 · finalWords and the core share one word check', () => {
  const C = require('../../api/_hq/responder-core.js'); assert.equal(typeof C.houseSafe, 'function'); const was = C.houseSafe; let seen = null;
  try { C.houseSafe = (t, b) => { seen = [t, b]; return { ok: false, why: 'test' }; }; assert.equal(I.finalWords(OK, 'aic'), false); assert.deepEqual(seen, [OK, 'aic']); C.houseSafe = () => { throw new Error('x'); }; assert.equal(I.finalWords(OK, 'ava'), false); C.houseSafe = undefined; assert.equal(I.finalWords(OK, 'ava'), false); }   // no check is not a pass
  finally { C.houseSafe = was; }
  assert.equal(I.finalWords(OK, 'ava'), true);
});
test('S8 · a test flag in any spelling makes a test card, and an unclear one is a test', async () => {
  for (const v of [true, 'true', 'TRUE', ' True ', 1, '1', 'yes', 'Yes', 'y', 'on', {}, 'maybe']) assert.equal(CARD({ test: v }).test, true, JSON.stringify(v));
  for (const v of [false, 'false', 'False', 0, '0', 'no', '', '  ', null, undefined]) assert.equal(CARD({ test: v }).test, false, JSON.stringify(v));
  assert.equal(CARD({ test: false, inbound: 'zz-test price?' }).test, true);
  const S = net(), a = await approved(S, { test: 'true' }), k = await I.claim(S.f, REQ, a); assert.equal(k.body.card.test, true); assert.equal(k.body.card.contactId, '');   // it can only reach the stand-in
});
test('S12 · without a passcode hash the read key opens the board but can never send', async () => {
  const S = net(), { x, go } = web(S); x._reset(); const keep = process.env.HQ_PASSCODE_HASH, F = { authorization: 'Bearer ' + KEY }, id = (await go('responder-ingest', hq({}), F)).j.id;
  delete process.env.HQ_PASSCODE_HASH; process.env.ANALYTICS_BRIDGE_TOKEN = 'read-only-board-key-000';
  try {
    const T = { authorization: 'Bearer ' + (await go('unlock', { passcode: 'read-only-board-key-000' })).j.token }; assert.equal((await go('responder-feed', undefined, T, 'GET')).j.items.length, 1);
    const r = await go('responder-approve', { id }, T); assert.deepEqual([r.s, r.j.ok, r.j.reason], [403, false, 'guard-not-set']); assert.equal(S.pings.length, 0); assert.equal(S.card(id).approval, null);
    assert.equal((await go('responder-approve', { id }, {})).s, 401);   // no token at all is still told nothing
  } finally { process.env.HQ_PASSCODE_HASH = keep; delete process.env.ANALYTICS_BRIDGE_TOKEN; x._reset(); }
});
test('S13 · the size caps hold when the host already parsed the body, and the feed key is checked before the body is read', async () => {
  const S = net(), { x } = web(S); x._reset(); let T = '';
  const go = async (op, body, h, more) => { let out; const res = { statusCode: 0, setHeader() {}, end(s) { out = JSON.parse(s); } }, req = more || { method: 'POST', url: '/api/hq?op=' + op, headers: Object.assign({ 'x-forwarded-for': '10.8.0.1' }, h), body }; await x.handler(req, res, S.f); return { s: res.statusCode, j: out }; };
  T = { authorization: 'Bearer ' + (await go('unlock', { passcode: '246810' }, {})).j.token }; const F = { authorization: 'Bearer ' + KEY }, big = (n) => 'x'.repeat(n), bytes = (n) => 'é'.repeat(n / 2);
  const over = [['responder-ingest', F, 12000], ['responder-approve', T, 2000], ['responder-review', T, 2000], ['responder-claim', F, 4000], ['responder-sent', F, 4000]];
  for (const [op, h, cap] of over) {
    for (const body of [{ id: 'a', pad: big(cap) }, { id: 'a', pad: bytes(cap) }, JSON.stringify({ id: 'a', pad: big(cap) }), Buffer.from(JSON.stringify({ id: 'a', pad: big(cap) }))]) { const r = await go(op, body, h); assert.deepEqual([r.s, r.j.reason], [413, 'too-big'], op + ' ' + typeof body); }
    assert.equal((await go(op, { id: 'a' }, Object.assign({ 'content-length': String(cap + 1) }, h))).s, 413, op);
    async function* parts() { for (let i = 0; i <= cap; i += 500) yield Buffer.from('x'.repeat(500)); } assert.equal((await go(op, null, h, Object.assign(parts(), { method: 'POST', url: '/api/hq?op=' + op, headers: Object.assign({ 'x-forwarded-for': '10.8.0.1' }, h) }))).s, 413, op + ' stream');
    assert.equal((await go(op, '{not json', h)).s, 400, op);
  }
  assert.equal(S.cards().length, 0); assert.equal((await go('responder-ingest', Buffer.from(JSON.stringify(hq({ test: true }))), F)).s, 200); assert.equal(S.cards().length, 1);
  // a caller without the key never gets its body looked at
  let reads = 0; const spy = (op, h) => { const req = { method: 'POST', url: '/api/hq?op=' + op, headers: Object.assign({ 'x-forwarded-for': '10.8.0.2' }, h) }; Object.defineProperty(req, 'body', { get() { reads++; return hq({}); } }); return req; };
  for (const [op, h] of [['responder-ingest', {}], ['responder-ingest', { authorization: 'Bearer wrong-secret-0000000000000000', 'content-length': '999999' }], ['responder-approve', F], ['responder-review', F], ['responder-claim', T]]) { let s = 0; const res = { setHeader() {}, end() { s = res.statusCode; } }; await x.handler(spy(op, h), res, S.f); assert.equal(s, 401, op); } assert.equal(reads, 0);
  const keep = process.env.HQ_FEED_SECRET; delete process.env.HQ_FEED_SECRET; const none = await go('responder-ingest', hq({}), F); process.env.HQ_FEED_SECRET = keep; assert.deepEqual([none.s, none.j.reason], [503, 'unset']);
  x._reset();
});
test('S13 · a full-size real card fits under the ingest cap', async () => {
  const S = net(), { x, go } = web(S); x._reset(); const wide = '–é'.repeat(400); assert.equal((await go('responder-ingest', hq({ inbound: wide, reply: '–é'.repeat(800), owner_alert: '–é'.repeat(200), call: { asked: wide.slice(0, 300), happened: wide.slice(0, 400), booking_status: 'not booked' } }), { authorization: 'Bearer ' + KEY })).s, 200); x._reset();
});
test('I3 · a stop or opted-out card with no reply is not counted as a staged reply', async () => {
  const S = net(); await put(S, stopCard()); await put(S, stopCard({ route: 'suppressed', why: 'opted-out', contactId: 'c2' })); await put(S, { contactId: 'c3' }); let c = (await I.feed(S.f)).counts; assert.deepEqual([c.staged, c.needs, c.stopped], [1, 0, 2]);
  const id = await put(S, stopCard({ contactId: 'c4', needs_shane: true })); c = (await I.feed(S.f)).counts; assert.deepEqual([c.staged, c.needs, c.stopped], [1, 1, 2]); await I.review(S.f, { id }); c = (await I.feed(S.f)).counts; assert.equal(c.needs, 0);   // a stop that still needs a person stays under "needs you"
});
test('I1 and I5 · the feed says why and what the guard did in plain words, for every code the core can send', async () => {
  const C = require('../../api/_hq/responder-core.js'), S = net(), plainWords = (t, code) => { assert.equal(typeof t, 'string', code); assert.ok(t.length > 3 && t.length < 160, code + ' -> ' + t); assert.equal(/[:_+]|-over-|model-discarded|brain|topic/i.test(t), false, code + ' -> ' + t); };
  const codes = ['price', 'ready', 'consult', 'live-model', 'help', 'stop', 'start-again', 'opted-out', 'paused', 'unknown-channel', 'no-brain-match', 'black-box', 'injection', 'bot-loop', 'do-not-ai-reply', 'topic:languages', 'topic:setup', 'topic:software', 'topic:comment-keyword', 'topics:keep-number+price+setup', 'last-call:setup', 'brain:qa-028', 'whale', 'ready-to-pay,shane-named', 'refund-or-dispute',
    'wants-a-person', 'upset-or-legal', 'discount', 'partner', 'proposal', 'custom-dashboard', 'warm-contact', 'whatsapp-over-24h', 'tiktok-over-48h', 'ig-comment-over-7d', 'some-new-code', 'topic:brand-new', '', null, 'x'.repeat(200), '__proto__', 'constructor', 'whale,refund-or-dis'];
  const ids = []; for (const why of codes) ids.push(await put(S, { why, contactId: 'w' + ids.length })); const f = await I.feed(S.f), by = (i) => f.items.find((x) => x.id === ids[i]);
  codes.forEach((c, i) => { const x = by(i); if (x) plainWords(x.whyText, String(c)); });
  const seen = new Set(codes.map((c, i) => by(i) && by(i).whyText)); assert.ok(seen.size > 12, 'the words tell one reason from another: ' + seen.size);
  const T = net(), thrown = await put(T, { guardrail: { passed: false, trips: ['model-discarded:results-claim'] } }), fixed = await put(T, { guardrail: { passed: false, trips: ['hours'] } }), none = await put(T, {}), g = await I.feed(T.f), t = (id) => g.items.find((x) => x.id === id).tripText; plainWords(t(thrown), 'thrown'); plainWords(t(fixed), 'fixed'); assert.notEqual(t(thrown), t(fixed)); assert.equal(t(none), '');
  // the words are the core's own, for every code in its one table and for every trip it can name
  for (const k of Object.keys(C.WHY_WORDS)) if (!/^(?:trip|topic):/.test(k)) assert.equal(I.whyText({ why: k }), C.WHY_WORDS[k], k);
  for (const k of Object.keys(C.WHY_WORDS).filter((x) => x.startsWith('trip:'))) for (const c of [k.slice(5), 'model-discarded:' + k.slice(5)]) { const id = await put(T, { contactId: 't' + c.length, guardrail: { passed: false, trips: [c] } }), x = (await I.feed(T.f)).items.find((y) => y.id === id); plainWords(x.tripText, c); assert.ok(x.tripText.includes(C.WHY_WORDS[k]), c + ' -> ' + x.tripText); }
});
