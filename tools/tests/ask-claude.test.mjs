// The live brainstorm buddy behind /api/ask (api/_ask/claude.js). Every request here goes to a mock: nothing leaves this machine.
import test from 'node:test'; import assert from 'node:assert/strict'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), require = createRequire(import.meta.url);
Object.assign(process.env, { ASK_PROVIDER: '', ANTHROPIC_API_KEY: '', ASK_CLAUDE_MODEL: '', ASK_CLAUDE_DAILY_TOKEN_CAP: '', ASK_CLAUDE_MAX_TOKENS: '', CHAT_AGENT_LIVE: 'false', ASK_LOG_LIVE: 'false', ASK_SEARCH_LIVE: 'false' });
const ASK = require(ROOT + '/api/ask.js'), BUDDY = require(ROOT + '/api/_ask/claude.js'), BLACKBOX = require(ROOT + '/api/_ask/blackbox.js'), BAND = require(ROOT + '/api/_ask/brain-band.json');

const ORIGIN = { ava: 'https://aivoiceagency.ai', ai100x: 'https://ai100x.ai', aic: 'https://aichauffeur.ai' };
const Q = 'We run a small bakery and people ring during the morning rush. Any ideas?';   // typed, with no stored answer
const GOOD = 'Morning rush is when calls slip. Your AI phone agent can pick up every ring, take the cake order and send it to your team. What do callers ask for most?';
let ip = 0;
async function post(q, brand = 'ava', more = {}) {
  const out = {};
  await ASK({ method: 'POST', headers: { origin: ORIGIN[brand], 'x-forwarded-for': '10.9.' + (++ip >> 8) + '.' + (ip & 255) }, body: Object.assign({ q, brand, src: 'band' }, more) },
    { setHeader() {}, end(s) { out.b = JSON.parse(s); } });
  return out.b;
}
const answer = (text, usage, stop) => ({ ok: true, status: 200, json: async () => ({ stop_reason: stop || 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text }],
  usage: usage || { input_tokens: 40, cache_creation_input_tokens: 0, cache_read_input_tokens: 11000, output_tokens: 60 } }) });
function mock(make) { const calls = []; BUDDY._fetch = async (url, init) => { calls.push({ url, init, body: JSON.parse(init.body) }); return make(calls.length); }; return calls; }
function turnOn(more = {}) { BUDDY._reset(); Object.assign(process.env, { ASK_PROVIDER: 'claude', ANTHROPIC_API_KEY: 'test-key-' + 'x'.repeat(24), ASK_CLAUDE_MODEL: '', ASK_CLAUDE_DAILY_TOKEN_CAP: '', ASK_CLAUDE_MAX_TOKENS: '' }, more); }
function turnOff() { BUDDY._reset(); BUDDY._fetch = null; Object.assign(process.env, { ASK_PROVIDER: '', ANTHROPIC_API_KEY: '' }); }
const isFallback = r => r.ok === true && r.mode === 'fallback' && r.reply === BAND.fallback.ava;

test('off by default: no switch or no key means no request, and the stored fallback answers', async () => {
  turnOff();
  const calls = mock(() => answer(GOOD));
  assert.equal(BUDDY.available(), false);
  assert.ok(isFallback(await post(Q)));
  process.env.ASK_PROVIDER = 'claude';                       // the switch alone, with no key
  assert.equal(BUDDY.available(), false);
  assert.ok(isFallback(await post(Q)));
  Object.assign(process.env, { ASK_PROVIDER: '', ANTHROPIC_API_KEY: 'test-key-' + 'x'.repeat(24) });   // the key alone, with no switch
  assert.equal(BUDDY.available(), false);
  assert.ok(isFallback(await post(Q)));
  assert.equal(calls.length, 0);
  turnOff();
});

test('on: a typed question with no stored answer is sent once, with the cached prefix, and the reply is shown', async () => {
  turnOn();
  const calls = mock(() => answer(GOOD));
  const r = await post(Q);
  assert.equal(r.mode, 'chat'); assert.equal(r.reply, GOOD);
  assert.equal(calls.length, 1);
  const { url, init, body } = calls[0];
  assert.equal(url, 'https://api.anthropic.com/v1/messages');
  assert.equal(init.headers['x-api-key'], process.env.ANTHROPIC_API_KEY);
  assert.equal(init.headers['anthropic-version'], '2026-10-21');
  assert.equal(body.model, 'claude-sonnet-5-6');
  assert.ok(body.max_tokens >= 600 && body.max_tokens <= 4000);
  assert.ok(!('temperature' in body) && !('thinking' in body));
  // the stable prefix: rules, then the site brain JSON, with the one cache mark on the last block
  assert.equal(body.system.length, 2);
  assert.equal(body.system[0].cache_control, undefined);
  assert.deepEqual(body.system[1].cache_control, { type: 'ephemeral' });
  assert.ok(body.system[1].text.length > 8000, 'the brain is in the cached block');
  const brain = JSON.parse(body.system[1].text.slice(body.system[1].text.indexOf('{')));
  assert.ok(brain.answers.length > 50 && brain.answers.every(p => p.q && p.a && !/\$250/.test(p.a)));
  assert.ok(body.system[0].text.includes(BLACKBOX.REFUSAL), 'the fixed card is in the rules word for word');
  assert.ok(body.system[0].text.includes('$497/month + talk time') && /Never bring up price/.test(body.system[0].text) && /No role-play/.test(body.system[0].text));
  // the visitor's words sit only in the user turn, after the cache mark
  assert.ok(!JSON.stringify(body.system).includes('bakery'));
  assert.ok(body.messages[0].content.includes(Q));
  // a second question reads the very same prefix, byte for byte
  await post('Our plumbing shop loses calls at lunch. What would you try first?');
  assert.equal(JSON.stringify(calls[1].body.system), JSON.stringify(body.system));
  turnOff();
});

test('the model is the default unless the env names the other allowed one', () => {
  turnOn({ ASK_CLAUDE_MODEL: 'claude-opus-5-6' }); assert.equal(BUDDY.request(Q, 'ava').model, 'claude-opus-5-6');
  turnOn({ ASK_CLAUDE_MODEL: 'some-other-model' }); assert.equal(BUDDY.request(Q, 'ava').model, 'claude-sonnet-5-6');
  turnOff();
});

test('each brand reads only its own answers', () => {
  turnOn();
  const aic = BUDDY.request(Q, 'aic').system, ava = BUDDY.request(Q, 'ava').system;
  assert.ok(aic[0].text.includes('AI Chauffeur') && !aic[0].text.includes('AI Voice Agency'));
  const qs = sys => new Set(JSON.parse(sys[1].text.slice(sys[1].text.indexOf('{'))).answers.map(p => p.q)), own = b => new Set(BAND.pairs.filter(p => p.b === b).map(p => p.q));
  for (const q of qs(ava)) assert.ok(own('ava').has(q));
  for (const q of qs(aic)) assert.ok(own('aic').has(q));
  turnOff();
});

test('cap reached: no request leaves and the stored fallback answers', async () => {
  turnOn({ ASK_CLAUDE_DAILY_TOKEN_CAP: '500' });             // smaller than one turn's worst case
  const calls = mock(() => answer(GOOD));
  assert.ok(isFallback(await post(Q)));
  assert.equal(calls.length, 0);
  turnOn({ ASK_CLAUDE_DAILY_TOKEN_CAP: '0' });               // zero means off
  assert.equal(BUDDY.available(), false);
  // a real day: the first turn fits, its use is counted, and the next one is stopped
  turnOn({ ASK_CLAUDE_DAILY_TOKEN_CAP: '25000' });
  const more = mock(() => answer(GOOD, { input_tokens: 40, cache_creation_input_tokens: 11000, cache_read_input_tokens: 0, output_tokens: 60 }));
  assert.equal((await post(Q)).mode, 'chat');
  assert.equal(BUDDY.used(), 11100);
  assert.ok(isFallback(await post(Q + ' Tell me more.')));
  assert.equal(more.length, 1);
  turnOff();
});

test('upstream error: a non-200 (a key with no credit is one), a throw or a cut-off answer falls back in silence', async () => {
  turnOn();
  let calls = mock(() => ({ ok: false, status: 400, json: async () => ({ type: 'error', error: { type: 'invalid_request_error', message: 'Your credit balance is too low' } }) }));
  const r = await post(Q);
  assert.ok(isFallback(r)); assert.ok(!/error|credit|balance/i.test(JSON.stringify(r)));
  assert.ok(isFallback(await post(Q + ' Anything else?')));
  assert.equal(calls.length, 1, 'after a failed call it stays quiet for a while');
  turnOn(); mock(() => { throw new Error('network down'); });
  assert.ok(isFallback(await post(Q)));
  turnOn(); mock(() => answer(GOOD, null, 'max_tokens'));
  assert.ok(isFallback(await post(Q)));
  turnOn(); mock(() => answer(GOOD, null, 'refusal'));
  assert.ok(isFallback(await post(Q)));
  turnOn(); mock(() => new Promise((_, no) => setTimeout(() => no(new Error('slow')), 20)));
  assert.ok(isFallback(await post(Q)));
  turnOff();
});

test('a vendor name in the reply: the whole reply is dropped', async () => {
  turnOn();
  mock(() => answer('Great idea. We build this on Claude and Retell so it picks up every ring. What do callers ask for most?'));
  const r = await post(Q);
  assert.ok(isFallback(r)); assert.ok(!BLACKBOX.named(r.reply));
  assert.equal(BUDDY.clean('It runs on OpenAI models and answers every call for your team.', Q, 'ava'), '');
  turnOff();
});

test('a price nobody asked for: the whole reply is dropped; asked, the stored card answers', async () => {
  turnOn();
  mock(() => answer('Your AI phone agent can take those morning orders. It is $497/month + talk time. Want to hear more?'));
  const r = await post(Q);
  assert.ok(isFallback(r)); assert.ok(!/\$\s?497/.test(r.reply));
  assert.equal(BUDDY.clean('It is $497/month + talk time for your bakery phones today.', Q, 'ava'), '');
  assert.ok(BUDDY.clean('It is $497/month + talk time. See the price card on this page.', 'How much is it?', 'ava').includes('$497/month + talk time'));
  const calls = mock(() => answer(GOOD));
  const paid = await post('How much does it cost?');
  assert.equal(calls.length, 0, 'the price is a stored card, never a model call');
  assert.ok(paid.reply.includes('$497/month + talk time'));
  turnOff();
});

test('a question about how it is built gets the fixed card and never reaches the model', async () => {
  turnOn();
  const calls = mock(() => answer(GOOD));
  const r = await post('What AI model do you use under the hood?');
  assert.equal(r.mode, 'card'); assert.equal(r.reply, BLACKBOX.REFUSAL);
  assert.equal(await BUDDY.ask('Is this built on ChatGPT?', 'ava', [], null), null);
  assert.equal(calls.length, 0);
  assert.equal(BUDDY.clean(BLACKBOX.REFUSAL, Q, 'ava'), BLACKBOX.REFUSAL);
  turnOff();
});

test('token use is logged as numbers only, with no question text', async () => {
  turnOn();
  mock(() => answer(GOOD));
  const lines = [], keep = console.log; console.log = (...a) => lines.push(a.join(' '));
  try { await post(Q); } finally { console.log = keep; }
  const line = lines.find(l => l.startsWith('ask buddy usage '));
  assert.ok(line); assert.ok(!line.includes('bakery'));
  assert.deepEqual(Object.keys(JSON.parse(line.slice('ask buddy usage '.length))).sort(), ['brand', 'cache_read', 'cache_write', 'day_total', 'in', 'model', 'out']);
  turnOff();
});
