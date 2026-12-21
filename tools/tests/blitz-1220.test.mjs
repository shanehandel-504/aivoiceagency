// node --test tools/tests/blitz-1220.test.mjs · Dec 20 2026 · the 13 review fixes that run without a browser. No network, no sends.
import test from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module'; import { execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const require = createRequire(import.meta.url); const R = (p) => require('../../' + p);
process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_TESTSTORE_abcdef'; process.env.HQ_FEED_SECRET = 'test-only-secret-000000000000';
const REQ = { headers: { authorization: 'Bearer test-only-secret-000000000000' } };

function blob(init, o = {}) {   // a tiny stand-in for the private store, with ETags and failures on demand
  const S = { items: init, tag: 1, gets: 0, puts: 0, failGets: 0, delay: o.delay || 0 };
  S.f = async (url, q = {}) => {
    await new Promise((r) => setTimeout(r, S.delay));
    if (q.method === 'PUT') { S.puts++; const m = q.headers['x-if-match']; if (m && m !== String(S.tag)) return { ok: false, status: 412 }; S.items = JSON.parse(q.body).items; S.tag++; return { ok: true, status: 200 }; }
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
});
test('12 + 13 · a turned-away address check never uses up a route', async () => {
  const src = readFileSync('api/maps-quote.js', 'utf8'); process.env.KV_REST_API_URL = 'https://kv.test'; process.env.KV_REST_API_TOKEN = 'x'; const KV = {};
  const fetchKv = async (u, q) => { const [, , n, ...r] = JSON.parse(q.body); const keys = r.slice(0, +n), a = r.slice(+n); let ok = 1; keys.forEach((k, i) => { if ((KV[k] || 0) + +a[i * 2] > +a[i * 2 + 1]) ok = 0; }); if (ok) keys.forEach((k, i) => { KV[k] = (KV[k] || 0) + +a[i * 2]; }); return { ok: true, json: async () => ({ result: ok }) }; };
  const mk = () => new Function('fetch', 'process', src.slice(src.indexOf('const CAPS'), src.indexOf('const RATE = {')) + ';return {take,usage};')(fetchKv, process);
  const A = mk(), B = mk(); let ok = 0; for (let i = 0; i < 200; i++) if (await (i % 2 ? A : B).take({ routes: 1, validate: 1 })) ok++;
  const day = Object.keys(KV).find((k) => /routes$/.test(k)), val = Object.keys(KV).find((k) => /validate$/.test(k)); assert.equal(ok, 160); assert.equal(KV[day], 160); assert.equal(KV[val], 160); assert.equal(A.usage.routes + B.usage.routes, 160);
  assert.equal(await A.take({ routes: 1 }), true);
});
test('8 · the jump button keeps a "2-4 Locations" answer', () => { const s = readFileSync('assets/js/book-energy-2027.js', 'utf8'); assert.match(s, /if \(big && !multi\(\)\)/); });
