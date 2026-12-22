// node --test tools/tests/blitz-1220.test.mjs · Dec 20 2026 · the 13 review fixes that run without a browser. No network, no sends.
import test from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module'; import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const require = createRequire(import.meta.url); const R = (p) => require('../../' + p);
process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_TESTSTORE_abcdef'; process.env.HQ_FEED_SECRET = 'test-only-secret-000000000000';
const REQ = { headers: { authorization: 'Bearer test-only-secret-000000000000' } };

function blob(init, o = {}) {   // a tiny stand-in for the private store, with ETags and failures on demand
  const S = { items: init, tag: 1, gets: 0, puts: 0, failGets: 0, delay: o.delay || 0 };
  S.f = async (url, q = {}) => {
    await new Promise((r) => setTimeout(r, S.delay));
    if (q.method === 'PUT') { S.puts++; if (S.failPuts) return { ok: false, status: 500 }; const m = q.headers['x-if-match']; if (m && m !== String(S.tag)) return { ok: false, status: 412 };
      if (q.headers['x-allow-overwrite'] === '0' && S.items !== null) return { ok: false, status: 409 };
      S.items = JSON.parse(q.body).items; S.tag++; return { ok: true, status: 200 }; }
    S.gets++; if (S.failGets > 0) { S.failGets--; return { ok: false, status: 503 }; }
    if (S.items === null) return { ok: false, status: 404 };
    const items = JSON.parse(JSON.stringify(S.items)), tag = String(S.tag); return { ok: true, status: 200, headers: { get: () => tag }, json: async () => ({ items }) };
  };
  return S;
}
const card = (n) => ({ kind: 'staged-reply', inbound: 'note ' + n, reply: 'draft ' + n });

test('4 · a failed read never overwrites the saved cards', async () => {
  const I = R('api/_hq/inbox.js'); I._reset(); const old = [{ id: 'a', at: 1, kind: 'staged-reply' }, { id: 'b', at: 2, kind: 'staged-reply' }];
  const S = blob(old); S.failGets = 99; const r = await I.ingest(S.f, REQ, card(1), '1'); assert.equal(r.code, 503); assert.equal(S.puts, 0); assert.equal(S.items.length, 2);
  S.failGets = 99; const v = await I.review(S.f, { id: 'a' }); assert.equal(v.ok, false); assert.equal(S.puts, 0);
  S.failGets = 1; const ok = await I.ingest(S.f, REQ, card(2), '1'); assert.equal(ok.code, 200); assert.equal(S.items.length, 3);
});
test('4 · first card on an empty store is saved', async () => { const I = R('api/_hq/inbox.js'); I._reset(); const S = blob(null); assert.equal((await I.ingest(S.f, REQ, card(1), '2')).body.stored, true); assert.equal(S.items.length, 1); });
test('4 · writes at the same moment all survive, in one instance and across two', async () => {
  const I = R('api/_hq/inbox.js'); I._reset(); const S = blob([], { delay: 5 });
  await Promise.all([1, 2, 3, 4, 5].map((n) => I.ingest(S.f, REQ, card(n), '3'))); assert.equal(S.items.length, 5);
  const A = I._store('hq/x.json', 50), B = I._store('hq/x.json', 50), T = blob([], { delay: 5 });
  await Promise.all([A.change(T.f, (l) => ['a'].concat(l)), B.change(T.f, (l) => ['b'].concat(l))]); assert.deepEqual(T.items.slice().sort(), ['a', 'b']);
  const id = S.items[0].id; await Promise.all([I.review(S.f, { id }), I.ingest(S.f, REQ, card(9), '3')]); assert.equal(S.items.length, 6); assert.equal(S.items.find((x) => x.id === id).reviewed, true);
});
test('3 · "Auto-Submitted: no" is a person, "auto-replied" is not', () => {
  const D = R('tools/gmail-drafter/drafter.js'); const m = (h) => D.screen({ from: { text: 'Pat Lee <pat@example.com>' }, subject: 'pricing', text: 'How much is it?', threadId: 't' + Math.random(), headers: h }, {}, Date.now());
  assert.equal(m({ 'auto-submitted': 'Auto-Submitted: no' }).keep, true); assert.equal(m({ 'auto-submitted': 'no' }).keep, true);
  assert.equal(m({ 'auto-submitted': 'Auto-Submitted: auto-replied' }).keep, false); assert.equal(m({ 'list-id': 'List-ID: <x.example.com>' }).keep, false);
});
function flow() { const p = join(mkdtempSync(join(tmpdir(), 'gd-')), 'wf.json'); execFileSync(process.execPath, ['tools/gmail-drafter/build-drafter-v1.mjs', p]); return JSON.parse(readFileSync(p, 'utf8')); }
test('1 · every web request asks for the full response where n8n reads it', () => { const h = flow().nodes.filter((n) => n.type.endsWith('httpRequest')); assert.equal(h.length, 3); h.forEach((n) => assert.equal(n.parameters.options.response.response.fullResponse, true)); });
test('2 · a thread is marked and a card made only after Gmail confirms the draft', () => {
  const wf = flow(), code = wf.nodes.find((n) => n.name === 'Draft confirmed? (mark thread)').parameters.jsCode; const S = {};
  const asked = ['t1', 't2'].map((t) => ({ json: { threadId: t, hqUrl: 'https://x', card: { tag: 'Gmail Draft Ready' } } }));
  const run = (inp) => new Function('$', '$input', '$getWorkflowStaticData', code)(() => ({ all: () => asked }), { all: () => inp }, () => S);
  const out = run([{ json: { error: 'quota' }, pairedItem: { item: 0 } }, { json: { id: 'r1', message: { id: 'm1' } }, pairedItem: { item: 1 } }]);
  assert.equal(out.length, 1); assert.deepEqual(Object.keys(S.drafted), ['t2']); assert.equal(out[0].json.card.tag, 'Gmail Draft Ready');
  assert.ok(!/S\.drafted\[s\.threadId\] = /.test(wf.nodes.find((n) => n.name.startsWith('Screen')).parameters.jsCode));
  assert.ok(wf.nodes.filter((n) => n.type.endsWith('.gmail')).every((n) => n.parameters.resource === 'draft' && n.parameters.operation === 'create'));
});
test('5 · a pause ends at its own time', () => {
  const C = R('tools/responder-v2/core-v22.js'), now = Date.now(); const msg = { text: 'How much does it cost?', channel: 'SMS', brand: 'ava', contactId: 'c1', from: '+14145550123' };
  const d = (x) => C.decide(msg, Object.assign({ brain: [], ourNumbers: [], ownerContactId: 'o', history: [], stageMode: true, now }, x));
  assert.equal(d({ tags: ['ai_paused_24h'], pausedUntil: now + 1e6 }).why, 'paused'); assert.notEqual(d({ tags: ['ai_paused_24h'], pausedUntil: now - 1 }).why, 'paused');
  const hand = d({ tags: ['ai_paused_24h'] }); assert.equal(hand.why, 'paused'); assert.ok(hand.pause_until > now); assert.equal(d({ tags: ['do_not_ai_reply'], pausedUntil: now - 1 }).why, 'do-not-ai-reply');
  assert.equal(d({ tags: ['ai_paused_24h'], pausedUntil: now - 1 }).send, false);
});
test('11 · bare AI names count as AI visits', () => {
  const src = readFileSync('api/_hq/visits.js', 'utf8'); const i = src.indexOf('const AI_REF'), j = src.indexOf('function isBot'); const aiOf = new Function(src.slice(i, j) + ';return aiOf;')();
  for (const [a, b] of [['chatgpt', 'ChatGPT'], ['Claude', 'Claude'], ['perplexity', 'Perplexity'], ['gemini', 'Gemini'], ['copilot', 'Copilot'], ['chatgpt.com', 'ChatGPT']]) assert.equal(aiOf('', a), b);
  assert.equal(aiOf('', 'google'), ''); assert.equal(aiOf('claude.ai', ''), 'Claude'); assert.equal(aiOf('', 'constructor'), '');
  // the browser side sends the visit for the same names, so today.ai counts them (BOX-024B)
  const js = readFileSync('js/visit-pulse.js', 'utf8'); const a = js.indexOf('var AI = /'), z = js.indexOf('var lite ='); const page = new Function(js.slice(a, z) + ';return aiOf;')();
  for (const n of ['chatgpt', 'Claude', 'perplexity', 'gemini', 'copilot', 'openai', ' ChatGPT ', 'chatgpt.com', 'www.perplexity.ai']) assert.equal(page('', n), true, n);
  for (const n of ['google', '', null, 'constructor', 'chatgpt-ads', 'notclaude']) assert.equal(page('', n), false, String(n));
  assert.equal(page('claude.ai', ''), true); assert.equal(page('google.com', ''), false);
});
test('12 + 13 · a turned-away address check never uses up a route', async () => {   // shared count in the file store since Dec 22 2026
  const { standIn, TOKEN } = R('tools/store-stand-in.js'), C = R('api/_maps/counter.js'), S = standIn(), was = process.env.BLOB_READ_WRITE_TOKEN; process.env.BLOB_READ_WRITE_TOKEN = TOKEN; S.seedDay('2026-12-22');
  try {
    const now = () => Date.UTC(2026, 11, 22, 20), mk = () => C.create('q', { routes: 300, validate: 160, traffic: 150 }, { fetch: S.fetch, now }), A = mk(), B = mk(); let ok = 0;
    for (let i = 0; i < 400; i++) if (await (i % 2 ? A : B).take({ routes: 1, validate: 1 })) ok++;
    const t = S.doc().today, held = (A._st.lease.routes || 0) + (B._st.lease.routes || 0); assert.equal(ok, 160); assert.equal(t['q.validate'], 160); assert.equal(t['q.routes'] - held, 160);
    assert.equal(await A.take({ routes: 1 }), true);
    assert.match(readFileSync('api/maps-quote.js', 'utf8'), /create\('q', \{ routes: CAPS\.routes, validate: CAPS\.validate, traffic: TRAFFIC_CAP \}\)/);
  } finally { process.env.BLOB_READ_WRITE_TOKEN = was; }
});
test('8 · the jump button keeps a "2-4 Locations" answer', () => { const s = readFileSync('assets/js/book-energy-2027.js', 'utf8'); assert.match(s, /if \(big && !multi\(\)\)/); });

// ---- BOX-008 (Dec 21 2026) · /hq/ Inbox + responder router fixes. No network, no sends. ----
test('B8 · the first card ever is safe when two instances write at once; a store that cannot be written says so', async () => {
  const I = R('api/_hq/inbox.js'); const A = I._store('hq/y.json', 50), B = I._store('hq/y.json', 50), T = blob(null, { delay: 5 });
  await Promise.all([A.change(T.f, (l) => ['a'].concat(l)), B.change(T.f, (l) => ['b'].concat(l))]); assert.deepEqual(T.items.slice().sort(), ['a', 'b']);
  const D = blob(null); D.failPuts = true; const w = await I._store('hq/z.json', 50).change(D.f, (l) => ['a'].concat(l));
  assert.equal(w.ok, false); assert.equal(w.reason, 'store-unwritable'); assert.equal(D.puts, 2); assert.equal(D.items, null);
});
test('B8 · the router payload is read: channel, brand, form_text, ctx_id; an unknown channel is never a text', async () => {
  const I = R('api/_hq/inbox.js'), C = R('tools/responder-v2/core-v22.js'); I._reset();
  const odd = ['', undefined, null, 'carrier pigeon', 'Live_Chat', 'TYPE_CALL', 'digital', 'config', 'voicemail', 'platform', 'information', 'google_ads', 42, 'chat', 'web'];
  for (const x of odd) { assert.equal(I.clean({ channel: x, inbound: 'hi' }).channel, 'UNKNOWN'); assert.equal(C.normalize({ channel: x, message: 'hi' }).channel, 'UNKNOWN'); }
  const names = odd.concat(['sms', 'SMS', 'TYPE_SMS', 'text', 'MMS', 'whatsapp', 'WA', 'TYPE_WHATSAPP', 'ig', 'IG_DM', 'Instagram', 'fb', 'FB_DM', 'facebook', 'Messenger', 'GBP', 'gmb', 'Google Business', 'form', 'Site Form', 'web_form', 'TYPE_FORM', 'email', 'E-mail', 'gmail', 'TYPE_EMAIL', 'TYPE_GMB', 'google', 'Google My Business', 'Google Business Profile']);
  for (const x of names) assert.equal(I.channelOf(x), C.channelOf(x), 'channel tables differ on ' + x);
  for (const x of ['ava', 'AVA', 'aic', 'AI Chauffeur', 'aichauffeur.ai', 'Limo Co', 'ai100x', 'AI100X', '', 'other']) assert.equal(I.brandOf(x), C.brandOf(x));
  assert.deepEqual(['sms', 'TYPE_SMS', 'Instagram', 'fb', 'gmb', 'Google Business Profile', 'Site Form', 'web_form', 'E-mail', 'TYPE_EMAIL', 'WA'].map(I.channelOf), ['SMS', 'SMS', 'IG_DM', 'FB_DM', 'GBP', 'GBP', 'FORM', 'FORM', 'EMAIL', 'EMAIL', 'WHATSAPP']);
  const c = I.clean({ brand: 'AI Chauffeur', form_text: 'Can you answer my limo line at night?', ctx_id: 'ctx_9f2c.1 <b>', contact_id: 'abc-1' });
  assert.equal(c.channel, 'FORM'); assert.equal(c.brand, 'aic'); assert.equal(c.inbound, 'Can you answer my limo line at night?'); assert.equal(c.ctx, 'ctx_9f2c.1b'); assert.equal(c.contactId, 'abc-1');
  assert.equal(I.clean({ kind: 'gmail-draft', reply: 'x' }).channel, 'EMAIL'); assert.equal(I.clean({ channel: 'IG_DM', reply: 'x' }).needs, false);
  const u = I.clean({ channel: 'pigeon', message: 'hello there', brand: 'ai100x' }); assert.equal(u.channel, 'UNKNOWN'); assert.equal(u.needs, true); assert.equal(u.brand, 'ai100x'); assert.equal(u.inbound, 'hello there');
  // through the door, signed with the router's header name
  const S = blob([]), H = (h) => ({ headers: h });
  assert.equal(I.ingestOk(H({ 'x-hq-responder-secret': 'test-only-secret-000000000000' })), true); assert.equal(I.ingestOk(H({ 'x-ava-hq-secret': 'test-only-secret-000000000000' })), true);
  assert.equal(I.ingestOk(H({ 'x-hq-responder-secret': 'wrong-secret-0000000000000000' })), false); assert.equal(I.ingestOk(H({})), false);
  const r = await I.ingest(S.f, H({ 'x-hq-responder-secret': 'test-only-secret-000000000000' }), { channel: 'pigeon', form_text: 'Do you keep my number?', ctx_id: 'ctx_1' }, '8');
  assert.equal(r.code, 200); const f = await I.feed(S.f);
  assert.equal(f.items[0].channel, 'UNKNOWN'); assert.equal(f.items[0].ctx, 'ctx_1'); assert.equal(f.counts.unknown, 1); assert.equal(f.counts.needs, 1); assert.equal(f.items.filter((x) => x.channel === 'SMS').length, 0);
  assert.equal((await I.ingest(S.f, H({ 'x-hq-responder-secret': 'wrong-secret-0000000000000000' }), { reply: 'x' }, '8')).code, 401);
});
test('B8 · the 24-hour AI pause shows on a card only while it runs', async () => {
  const I = R('api/_hq/inbox.js'); I._reset(); const now = Date.now(), H = 3600000;
  const live = I.clean({ route: 'escalate', contactId: 'c1', reply: 'x', channel: 'SMS' }); assert.ok(live.pausedUntil > now + 23 * H && live.pausedUntil <= now + 24 * H + 1000);   // older sender: 24 h from the card
  assert.equal(I.clean({ route: 'escalate', reply: 'x', channel: 'SMS' }).pausedUntil, 0); assert.equal(I.clean({ route: 'answer', contactId: 'c1', reply: 'x' }).pausedUntil, 0);
  assert.equal(I.clean({ route: 'escalate', contactId: 'c1', reply: 'x', ai_paused_until: null }).pausedUntil, 0);                                                     // the sender says: no pause
  const far = I.clean({ reply: 'x', ai_paused_until: new Date(now + 240 * H).toISOString() }); assert.ok(far.pausedUntil <= now + 24 * H + 1000 && far.pausedUntil > now + 23 * H);   // never past 24 h
  assert.ok(Math.abs(I.clean({ reply: 'x', ai_paused_until: Math.round((now + H) / 1000) }).pausedUntil - (now + H)) < 1000); assert.equal(I.pauseEnd('soon', now), 0);
  const S = blob([{ id: 'old', at: now - 25 * H, kind: 'staged-reply', channel: 'SMS', pausedUntil: now - H }, { id: 'run', at: now - H, kind: 'staged-reply', channel: 'SMS', pausedUntil: now + 23 * H },
    { id: 'long', at: now - 30 * H, kind: 'staged-reply', channel: 'SMS', pausedUntil: now + 99 * H }, { id: 'none', at: now, kind: 'staged-reply', channel: 'SMS' }]);
  const f = await I.feed(S.f), by = (id) => f.items.find((x) => x.id === id);
  assert.equal(by('old').pausedUntil, 0); assert.equal(by('run').pausedUntil, now + 23 * H); assert.equal(by('long').pausedUntil, 0); assert.equal(by('none').pausedUntil, 0); assert.equal(f.counts.paused, 1);
  assert.equal(S.puts, 0);   // reading the feed never writes
});
// A tiny v2.1-shaped export (the 3-level response nesting the real one carries) so the v2.2 build can run with no network.
function v21() {
  const deep = () => ({ timeout: 6000, response: { response: { response: { fullResponse: true, neverError: true } } } });
  const H = (name) => ({ id: 'h-' + name, name, type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, position: [0, 0], credentials: { httpHeaderAuth: { id: 'cred', name: 'c' } }, parameters: { method: 'GET', url: 'https://example.test', options: deep() } });
  const K = (name) => ({ id: 'c-' + name, name, type: 'n8n-nodes-base.code', typeVersion: 2, position: [0, 0], parameters: { jsCode: 'return [];' } });
  const Q = (name) => ({ id: 'q-' + name, name, type: 'n8n-nodes-base.if', typeVersion: 2.2, position: [0, 0], parameters: { conditions: { conditions: [{ leftValue: '' }] } } });
  return { name: 'WF-AVA-LIVE-LLM-RESPONDER-v2.1-STAGE-A', settings: { errorWorkflow: 'ERR1' }, connections: {}, nodes: [
    { id: 'w', name: 'Inbound (6 channels)', type: 'n8n-nodes-base.webhook', position: [0, 0], parameters: { path: 'x' }, webhookId: 'w1' }, K('Guard + normalize + 3-sec buffer'),
    { id: 'wt', name: 'Wait 3 seconds (burst)', type: 'n8n-nodes-base.wait', position: [0, 0], parameters: { amount: 3 } }, K('Settle burst (newest only)'), H('Read contact (tags + history)'),
    H('Read call transcript (?call_id=)'), H('Load site brain (210 pairs)'), K('Responder v2 core (decide + lock)'), Q('Push to /hq/ feed?'), H('/hq/ feed (staged reply)'), Q('Write a note?'),
    H('Note: staged reply / escalation'), H('Tag needs-shane-now + ai_paused_24h'), H('Send reply (held in Stage-A)'), H('Owner alert (held in Stage-A)')] };
}
function build22() { const d = mkdtempSync(join(tmpdir(), 'r22-')), a = join(d, 'v21.json'), b = join(d, 'v22.json'); writeFileSync(a, JSON.stringify(v21())); execFileSync(process.execPath, ['tools/responder-v2/build-v22-stage-a.mjs', a, b]); return { dir: d, file: b, wf: JSON.parse(readFileSync(b, 'utf8')) }; }
const KEY = 'router-test-secret-0000000000000';
const guardRun = (wf, headers, body, S = {}) => new Function('$', '$input', '$vars', '$getWorkflowStaticData', wf.nodes.find((n) => /^Guard/.test(n.name)).parameters.jsCode)(null, { first: () => ({ json: { headers, body } }) }, { RESPONDER_SHARED_SECRET: KEY }, () => S)[0].json;
// What each web-request node hands the core. full = { statusCode, body } (the fixed shape), bare = the body alone (what the 3-level nesting gave).
function coreRun(wf, msg, o = {}) {
  const now = Date.now(), S = o.store || {};
  const bodies = { 'Read contact (tags + history)': { contact: Object.assign({ id: msg.contactId, locationId: 'LOC1', tags: [] }, o.contact) }, 'Find conversation (contact)': { conversations: [{ id: 'CONV1' }] },
    'Read last 15 messages': { messages: { messages: [{ body: 'We run two plumbing vans.' }] } }, 'Read call transcript (?call_id=)': {},
    'Load site brain (210 pairs)': { pairs: [{ b: 'ava', id: 't-vans', q: 'Do you answer for plumbing vans overnight?', k: 'plumbing vans overnight answer', a: 'Yes. It answers overnight and texts your crew the job.' }] } };
  const $ = (name) => ({ first: () => ({ json: name === 'Settle burst (newest only)' ? { msg, loop: false } : o.bare ? bodies[name] : { statusCode: 200, headers: {}, body: bodies[name] } }) });
  const vars = Object.assign({ OUR_NUMBERS: '4142408930', OWNER_ALERT_CONTACT_ID: 'OWNER1', OWNER_SMS_FROM: '', HQ_FEED_URL: 'https://example.test/api/hq?op=responder-ingest' }, o.vars);
  return { now, S, j: new Function('$', '$input', '$vars', '$getWorkflowStaticData', wf.nodes.find((n) => n.name === 'Responder v2 core (decide + lock)').parameters.jsCode)($, {}, vars, () => S)[0].json };
}
test('B8 · the responder build asks for the full response where n8n reads it, on new and carried-over nodes', () => {
  const { wf } = build22(), http = wf.nodes.filter((n) => n.type.endsWith('httpRequest')); assert.equal(http.length, 11);
  for (const n of http) { const r = n.parameters.options.response; assert.equal(r.response.fullResponse, true, n.name); assert.equal(r.response.neverError, true, n.name); assert.equal(r.response.response, undefined, n.name); }
  assert.equal(wf.active, false); assert.equal(wf.settings.errorWorkflow, 'ERR1'); const core = wf.nodes.find((n) => n.name === 'Responder v2 core (decide + lock)').parameters.jsCode;
  assert.match(core, /const STAGE_MODE = true;/); assert.match(core, /const STAGE_LOCK = true;/);
  const feed = wf.nodes.find((n) => n.name === '/hq/ feed (staged reply)').parameters.headerParameters.parameters.map((x) => x.name); assert.deepEqual(feed, ['Authorization', 'X-HQ-Responder-Secret']);
});
test('B8 · the door takes X-HQ-Responder-Secret or the older header, reads the router fields, and never guesses a text', () => {
  const { wf } = build22(), body = { channel: 'sms', brand: 'ava', message: 'how much is it?', contactId: 'c1' };
  assert.equal(guardRun(wf, { 'x-hq-responder-secret': KEY }, body).next, true); assert.equal(guardRun(wf, { 'x-ava-responder-secret': KEY }, body).msg.channel, 'SMS');
  for (const h of [{}, { 'x-hq-responder-secret': KEY.replace(/0$/, '1') }, { 'x-hq-responder-secret': '' }, { authorization: 'Bearer ' + KEY }]) assert.equal(guardRun(wf, h, body).status, 401);
  const odd = guardRun(wf, { 'x-hq-responder-secret': KEY }, { channel: 'carrier pigeon', message: 'hello', contactId: 'c2' }); assert.equal(odd.msg.channel, 'UNKNOWN'); assert.match(odd.key, /\|UNKNOWN$/);
  assert.equal(guardRun(wf, { 'x-hq-responder-secret': KEY }, { message: 'hello', contactId: 'c3' }).msg.channel, 'UNKNOWN');
  const form = guardRun(wf, { 'x-hq-responder-secret': KEY }, { brand: 'AI Chauffeur', form_text: 'Night limo quotes?', ctx_id: 'ctx_7', contact_id: 'c4' }).msg;
  assert.deepEqual([form.channel, form.brand, form.text, form.ctxId, form.contactId], ['FORM', 'aic', 'Night limo quotes?', 'ctx_7', 'c4']);
});
test('B8 · the core reads the contact, the last messages and the brain in both answer shapes; Stage-A holds every send', () => {
  const { wf } = build22(), m = (x) => Object.assign({ channel: 'SMS', brand: 'ava', contactId: 'c9', from: '+14145550123', text: 'Do you answer for plumbing vans overnight?', callId: '', ctxId: 'ctx_9', at: 0, outbound: false, pausedUntil: 0 }, x);
  for (const bare of [false, true]) {
    const a = coreRun(wf, m(), { bare }).j; assert.equal(a.plan.why, 'brain:t-vans', 'brain read, bare=' + bare); assert.equal(a.hqFeed.thread_url, 'https://app.gohighlevel.com/v2/location/LOC1/conversations/conversations/CONV1');
    assert.equal(a.send, false); assert.equal(a.ownerSend, false); assert.equal(a.plan.send, false); assert.equal(a.out.type, 'SMS'); assert.equal(a.hqFeed.ctx_id, 'ctx_9'); assert.equal(a.hqFeed.ai_paused_until, null);
    assert.equal(coreRun(wf, m(), { bare, contact: { tags: ['do_not_ai_reply'] } }).j.plan.why, 'do-not-ai-reply', 'tags read, bare=' + bare);
    const u = coreRun(wf, m({ channel: 'UNKNOWN' }), { bare }).j; assert.equal(u.out.type, null); assert.equal(u.send, false); assert.equal(u.hqFeed.channel, 'UNKNOWN'); assert.equal(u.hqFeed.needs_shane, true);
    assert.equal(coreRun(wf, m({ channel: 'FORM' }), { bare }).j.out.type, 'SMS');
  }
  // the pause clock: running, ended, set by the contact's own field, and written on an escalation
  const now = Date.now(), H = 3600000, st = { paused: { c9: now + H, gone: now - 100 * 24 * H, kept: now - 2 * H } }, p = coreRun(wf, m(), { store: st });
  assert.equal(p.j.plan.why, 'paused'); assert.equal(p.j.hqFeed, null); assert.equal(st.paused.gone, undefined); assert.ok(st.paused.kept);
  assert.equal(coreRun(wf, m(), { store: { paused: { c9: now - 1000 } }, contact: { tags: ['ai_paused_24h'] } }).j.plan.why, 'brain:t-vans');   // the tag alone never pauses for good
  const fld = { contact: { customFields: [{ id: 'F1', value: new Date(now + 2 * H).toISOString() }] } };
  assert.equal(coreRun(wf, m(), Object.assign({ vars: { AI_PAUSED_UNTIL_FIELD_ID: 'F1' } }, fld)).j.plan.why, 'paused'); assert.equal(coreRun(wf, m(), fld).j.plan.why, 'brain:t-vans');
  const e = coreRun(wf, m({ text: 'I talked to Shane last week about getting started' })); assert.equal(e.j.escalate, true); assert.ok(e.S.paused.c9 > now + 23 * H && e.S.paused.c9 <= e.now + 24 * H + 5);
  assert.ok(Math.abs(Date.parse(e.j.hqFeed.ai_paused_until) - e.S.paused.c9) < 5); assert.equal(e.j.ownerSend, false); assert.equal(e.j.send, false);
});
test('B8 · the live patch tool changes the two code nodes, the feed headers and the response shape, and nothing else', () => {
  const { dir, file, wf } = build22(), old = JSON.parse(JSON.stringify(wf)); old.id = 'LIVE1'; old.active = true;
  for (const n of old.nodes) { if (n.type.endsWith('httpRequest')) n.parameters.options.response = { response: n.parameters.options.response }; if (/^Guard|^Responder v2 core/.test(n.name)) n.parameters.jsCode = 'return [];'; }
  const a = join(dir, 'live.json'), b = join(dir, 'patched.json'); writeFileSync(a, JSON.stringify(old)); const log = execFileSync(process.execPath, ['tools/responder-v2/patch-v22-live.mjs', a, b]).toString();
  const out = JSON.parse(readFileSync(b, 'utf8')); assert.deepEqual(Object.keys(out), ['name', 'nodes', 'connections', 'settings']); assert.deepEqual(out.nodes, wf.nodes); assert.deepEqual(out.connections, wf.connections);
  assert.equal(out.settings.errorWorkflow, 'ERR1'); assert.match(log, /response shape fixed on 11/); assert.match(log, /STAGE_LOCK true/);
  const bad = JSON.parse(JSON.stringify(old)); bad.name = 'WF-SOMETHING-ELSE'; writeFileSync(a, JSON.stringify(bad)); assert.throws(() => execFileSync(process.execPath, ['tools/responder-v2/patch-v22-live.mjs', a, b], { stdio: 'pipe' }));
});
test('B8 · /hq/ keeps one 30-second Inbox poll on every tab, quiet while hidden', () => {
  const s = readFileSync('hq/hq-app.js', 'utf8'); const cut = (a, b) => s.slice(s.indexOf(a), s.indexOf(b, s.indexOf(a)));
  assert.equal((s.match(/setInterval\(loadInbox, 30000\)/g) || []).length, 1); assert.equal((s.match(/setInterval\([^)]*loadInbox/g) || []).length, 1);
  assert.match(s, /function startInbox\(\) \{ stopInbox\(\); if \(!inboxOn \|\| document\.hidden\) return; loadInbox\(\);/); assert.match(s, /document\.addEventListener\("visibilitychange", startInbox\)/);
  assert.ok(!/stopInbox|startInbox/.test(cut('function show(name)', 'function start(config)'))); assert.ok(!/loadInbox/.test(cut('function startPulse()', '/* ---------- Pulse')));
  assert.match(cut('function start(config)', 'function pauseAll'), /inboxOn = true; startInbox\(\);/); assert.match(cut('function lockNow()', '/* ---------- shell'), /inboxOn = false; stopInbox\(\);/);
  assert.match(s, /UNKNOWN: "Unknown channel"/); assert.match(s, /x\.pausedUntil > Date\.now\(\)/);
});
