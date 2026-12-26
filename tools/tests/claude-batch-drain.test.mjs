// The nightly batch engine (scripts/claude-batch-drain-engine.mjs). Every request here goes to a mock: nothing leaves this machine.
// All inputs and outputs sit in a temp folder outside the repo, with made-up company names.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const E = await import(ROOT + '/scripts/claude-batch-drain-engine.mjs');

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'drain-test-'));
const QUEUE = path.join(TMP, 'queue.jsonl'), HOLD = path.join(TMP, 'hold.txt'), DAY = path.join(TMP, 'day');
fs.writeFileSync(QUEUE, [
  { name: 'Example Plumbing Co', website: 'https://example-plumbing.test', industry: 'Plumbing', city: 'Springfield', website_text: 'We fix leaks. Open 8 to 5. Call the office to book.', places: { types: ['plumber'], rating: 4.6, user_ratings_total: 120, hours: ['Mon 8-5'], phone: 'never-sent' } },
  { name: 'Sample Dental Studio', website: 'https://sample-dental.test', industry: 'Dental', website_text: 'Family dentistry. New patients welcome.' },
  { name: 'Held Friend Heating', website: 'https://held-friend.test', industry: 'Heating' },
  { name: 'Test Motorcycle Dealership', industry: 'Powersports' },
  { name: 'Test Lot Alpha', places: { types: ['car_dealer'] } },
  { website: 'https://no-name.test' }
].map(r => JSON.stringify(r)).join('\n'));
fs.writeFileSync(HOLD, '# private\nHeld Friend Heating\nsome-other-site.test\n');
fs.mkdirSync(DAY); fs.writeFileSync(path.join(DAY, 'ask-0001.txt'), 'Visitor: do you answer at night? Reach me at owner@example.test or 000 000 0000.\nBox: Yes, every call, day and night.');
fs.writeFileSync(path.join(DAY, 'call-0002.txt'), 'Caller: I need a time Tuesday.\nAgent: I can book that. What time works?');
const KEY = 'test-key-' + 'x'.repeat(24);
const args = (out, ...more) => ['--queue', QUEUE, '--transcripts', DAY, '--hold-list', HOLD, '--out', out, ...more];
const quiet = () => { const lines = []; return { lines, log: s => lines.push(s) }; };
const noFetch = () => { const f = async () => { f.n++; throw new Error('no request may leave in this test'); }; f.n = 0; return f; };

test('dry is the default: it prints the plan and the estimate, drops held and dealership records, and sends nothing', async () => {
  const out = path.join(TMP, 'out-dry'), f = noFetch(), q = quiet();
  const r = await E.run(args(out), { env: { ANTHROPIC_API_KEY: KEY }, fetch: f, log: q.log });
  assert.equal(r.mode, 'dry'); assert.equal(f.n, 0); assert.equal(r.submitted, 0);
  assert.equal(r.requests, 4);                              // 2 briefs + 2 grades
  assert.equal(r.note.queue, 6); assert.equal(r.note.held, 3); assert.equal(r.note.noName, 1); assert.equal(r.note.transcripts, 2);
  assert.ok(r.est.worstUsd > r.est.expectedUsd && r.est.expectedUsd > 0 && r.est.tokensIn > 0);
  const text = q.lines.join('\n');
  assert.match(text, /DRY RUN\. Nothing is sent\./); assert.match(text, /requests: 4 \(2 brief\(s\), 2 grade\(s\)\)/); assert.match(text, /dollars: about \$/);
  assert.ok(!/Held Friend|Motorcycle|Test Lot Alpha/i.test(text), 'a dropped name is never printed');
  assert.ok(!fs.existsSync(out), 'a dry run writes nothing');
  // --dry wins over --send, and --send with no key is refused before anything else happens
  assert.equal((await E.run(args(out, '--send', '--dry', '--allowance-usd', '50'), { env: { ANTHROPIC_API_KEY: KEY }, fetch: f, log: q.log })).mode, 'dry');
  await assert.rejects(E.run(args(out, '--send', '--allowance-usd', '50'), { env: {}, fetch: f, log: q.log }), /ANTHROPIC_API_KEY is not in the environment/);
  assert.equal(f.n, 0);
});

test('the request shape: cached shared instructions, the record in the user turn, capped Places facts, scrubbed transcripts', () => {
  const a = E.parseArgs(['--out', TMP], {}), rec = JSON.parse(fs.readFileSync(QUEUE, 'utf8').split('\n')[0]);
  const b = E.briefRequest(rec, a), g = E.gradeRequest({ label: 'ask-0001', kind: 'ask-box', text: fs.readFileSync(path.join(DAY, 'ask-0001.txt'), 'utf8') }, a);
  for (const p of [b, g]) {
    assert.equal(p.model, 'claude-opus-5-6'); assert.equal(p.max_tokens, 8000); assert.deepEqual(p.output_config, { effort: 'medium' });
    assert.equal(p.system.length, 1); assert.deepEqual(p.system[0].cache_control, { type: 'ephemeral' });
    assert.ok(p.system[0].text.length > 2400, 'long enough to be cached');
    assert.ok(!('temperature' in p) && !('thinking' in p) && !('fallbacks' in p) && !('stream' in p));
  }
  assert.equal(b.system[0].text, E.briefRequest({ name: 'Other Co' }, a).system[0].text, 'the prefix is the same for every record');
  assert.ok(!b.system[0].text.includes('Example Plumbing') && b.messages[0].content.includes('Example Plumbing Co'));
  assert.ok(b.messages[0].content.includes('Rating: 4.6 from 120 reviews') && !b.messages[0].content.includes('never-sent'));
  assert.ok(!/owner@example\.test|000 000 0000/.test(g.messages[0].content) && g.messages[0].content.includes('[email]') && g.messages[0].content.includes('[number]'));
  assert.equal(E.parseArgs(['--model', 'claude-sonnet-5-6'], {}).model, 'claude-sonnet-5-6');
  assert.throws(() => E.parseArgs(['--model', 'some-other-model'], {}), /model must be one of/);
});

test('the ceiling: above --max-usd or above the allowance nothing is submitted; no allowance, no send', async () => {
  const out = path.join(TMP, 'out-ceiling'), q = quiet();
  // only status reads of earlier batches would be allowed here, and there are none: any request fails the test
  let f = noFetch();
  let r = await E.run(args(out, '--send', '--allowance-usd', '50', '--max-usd', '0.05'), { env: { ANTHROPIC_API_KEY: KEY }, fetch: f, log: q.log });
  assert.equal(r.submitted, 0); assert.equal(r.exit, 2); assert.match(r.refused, /above --max-usd/);
  r = await E.run(args(out, '--send', '--allowance-usd', '0.10', '--max-usd', '5'), { env: { ANTHROPIC_API_KEY: KEY }, fetch: f, log: q.log });
  assert.equal(r.submitted, 0); assert.equal(r.exit, 2); assert.match(r.refused, /above the remaining allowance/);
  r = await E.run(args(out, '--send', '--max-usd', '5'), { env: { ANTHROPIC_API_KEY: KEY }, fetch: f, log: q.log });
  assert.equal(r.submitted, 0); assert.equal(r.exit, 2); assert.match(r.refused, /--allowance-usd is required/);
  r = await E.run(args(out, '--send', '--allowance-usd', '50', '--max-tokens', '32000'), { env: { ANTHROPIC_API_KEY: KEY }, fetch: f, log: q.log });   // the default ceiling is small: $1.00
  assert.equal(r.exit, 2); assert.match(r.refused, /above --max-usd \(\$1\.00\)/);
  assert.equal(f.n, 0); assert.ok(q.lines.some(l => /^REFUSED: /.test(l)));
  // the arithmetic: worst case = every input token as a cache write plus the full answer, at the batch rate
  const one = [{ custom_id: 'x', params: { model: 'claude-opus-5-6', max_tokens: 8000, system: [{ text: 'a'.repeat(3000) }], messages: [{ role: 'user', content: 'b'.repeat(2971) }] } }];
  const est = E.estimate(one, 'claude-opus-5-6'), chars = 3000 + JSON.stringify(one[0].params.messages).length;
  assert.ok(Math.abs(est.worstUsd - (Math.ceil(chars / 3) * 4 * 1.25 + 8000 * 20) * 0.5 / 1e6) < 1e-9);
  assert.equal(E.ceiling(est, { maxUsd: est.worstUsd, allowance: est.worstUsd, send: true }), '');
  assert.match(E.ceiling(est, { maxUsd: est.worstUsd - 0.0001, allowance: 99, send: true }), /above --max-usd/);
});

test('send, collect, resume: one batch is submitted, the files are written on the next run, and nothing is paid for twice', async () => {
  const out = path.join(TMP, 'out-send'), q = quiet(), calls = [];
  let status = 'in_progress', sent = null;
  const f = async (url, init) => {
    calls.push({ url, method: init.method, headers: init.headers });
    assert.equal(init.headers['x-api-key'], KEY); assert.equal(init.headers['anthropic-version'], '2026-10-21');
    if (init.method === 'POST') { assert.equal(url, 'https://api.anthropic.com/v1/messages/batches'); sent = JSON.parse(init.body); return { ok: true, status: 200, json: async () => ({ id: 'msgbatch_test01', processing_status: 'in_progress' }) }; }
    if (url.endsWith('/msgbatch_test01')) return { ok: true, status: 200, json: async () => ({ id: 'msgbatch_test01', processing_status: status }) };
    if (url.endsWith('/msgbatch_test01/results')) return { ok: true, status: 200, text: async () => sent.requests.slice().reverse().map((r, i) => JSON.stringify(i === 0
      ? { custom_id: r.custom_id, result: { type: 'errored', error: { type: 'error', error: { type: 'overloaded_error' } } } }
      : { custom_id: r.custom_id, result: { type: 'succeeded', message: { stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: '# Result for ' + r.custom_id }],
        usage: { input_tokens: 300, cache_creation_input_tokens: 0, cache_read_input_tokens: 800, output_tokens: 500 } } } })).join('\n') };
    throw new Error('unexpected request ' + url);
  };
  const env = { ANTHROPIC_API_KEY: KEY }, go = (...m) => E.run(args(out, '--allowance-usd', '50', '--max-usd', '5', ...m), { env, fetch: f, log: q.log });
  let r = await go('--send');
  assert.equal(r.submitted, 4); assert.equal(r.batch, 'msgbatch_test01'); assert.equal(calls.filter(c => c.method === 'POST').length, 1);
  assert.equal(sent.requests.length, 4); assert.ok(sent.requests.every(x => /^(brief|grade)-[0-9a-f]{24}$/.test(x.custom_id) && x.params.system[0].cache_control.type === 'ephemeral'));
  assert.ok(!JSON.stringify(sent).includes('Held Friend') && !/Motorcycle|Test Lot Alpha/.test(JSON.stringify(sent)));
  // run again while the batch is still running: no second submit
  r = await go('--send');
  assert.equal(r.submitted, 0); assert.equal(r.requests, 0); assert.equal(calls.filter(c => c.method === 'POST').length, 1);
  // the batch ends: --collect writes the files and keeps the raw results
  status = 'ended';
  r = await go('--collect');
  assert.equal(r.mode, 'collect'); assert.equal(r.wrote, 3); assert.equal(r.submitted, 0);
  const files = fs.readdirSync(path.join(out, 'briefs')).concat(fs.readdirSync(path.join(out, 'grades')));
  assert.equal(files.length, 3); assert.ok(files.every(n => n.endsWith('.md')));
  assert.ok(fs.existsSync(path.join(out, 'batches', 'msgbatch-test01.results.jsonl')));
  const st = JSON.parse(fs.readFileSync(path.join(out, 'state.json'), 'utf8'));
  assert.equal(st.batches.msgbatch_test01.status, 'collected'); assert.equal(st.usage.out, 1500); assert.equal(st.usage.cache_read, 2400); assert.ok(st.usage.usd > 0);
  assert.equal(Object.values(st.records).filter(x => x.status === 'done').length, 3); assert.equal(Object.values(st.records).filter(x => x.status === 'error').length, 1);
  // done records are never sent again; the errored one waits for --retry-errors
  const before = calls.length;
  r = await go();
  assert.equal(r.mode, 'dry'); assert.equal(r.requests, 0); assert.equal(calls.length, before);
  r = await go('--retry-errors');
  assert.equal(r.requests, 1);
});

test('the repo fence and the hold list: inside the repo is refused, and no hold list stops the briefs job', async () => {
  const f = noFetch(), q = quiet(), run = argv => E.run(argv, { env: { ANTHROPIC_API_KEY: KEY }, fetch: f, log: q.log });
  await assert.rejects(run(args(path.join(ROOT, 'reports', 'drain-out'))), /inside the repo/);
  await assert.rejects(run(args(ROOT)), /inside the repo/);
  await assert.rejects(run(['--queue', path.join(ROOT, 'brand-facts.json'), '--hold-list', HOLD, '--out', path.join(TMP, 'o2')]), /inside the repo/);
  await assert.rejects(run(['--transcripts', path.join(ROOT, 'reports'), '--out', path.join(TMP, 'o2')]), /inside the repo/);
  await assert.rejects(run(['--queue', QUEUE, '--out', path.join(TMP, 'o2')]), /hold list is not set/);
  const empty = path.join(TMP, 'empty-hold.txt'); fs.writeFileSync(empty, '# nothing\n');
  await assert.rejects(run(['--queue', QUEUE, '--hold-list', empty, '--out', path.join(TMP, 'o2')]), /hold list is empty/);
  await assert.rejects(run(['--queue', QUEUE, '--hold-list', path.join(TMP, 'missing.txt'), '--out', path.join(TMP, 'o2')]), /cannot be read/);
  await assert.rejects(run(['--out', path.join(TMP, 'o2')]), /nothing to do/);
  assert.equal(E.inRepo(path.join(ROOT, 'scripts')), true); assert.equal(E.inRepo(TMP), false);
  assert.equal(f.n, 0); assert.ok(!fs.existsSync(path.join(ROOT, 'reports', 'drain-out')));
  const hold = E.holdList(HOLD);
  assert.equal(E.held({ name: 'held friend heating, llc' }, hold), true);
  assert.equal(E.held({ name: 'Any Co', website: 'https://www.some-other-site.test/about' }, hold), true);
  assert.equal(E.held({ name: 'Example Plumbing Co' }, hold), false);
});

test.after(() => fs.rmSync(TMP, { recursive: true, force: true }));
