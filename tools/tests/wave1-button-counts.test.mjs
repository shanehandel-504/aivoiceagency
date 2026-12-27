// Wave 1 (Dec 26 2026): button "seen" and "tap" day totals in the visits store, with the AI-search share split out.
// Run: node --test tools/tests/wave1-button-counts.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const V = require('../../api/_hq/visits.js');

const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1';
const req = (origin) => ({ headers: { 'user-agent': UA, origin: origin || 'https://aivoiceagency.ai' } });
let n = 0; const id = () => 'testvisit' + String(1000 + n++);
const noNet = async () => { throw new Error('no network in this test'); };
const ev = (e, c, more) => Object.assign({ e, c, id: id(), p: '/', h: 'aivoiceagency.ai', r: '', u: {} }, more || {});

test('1 · a seen and a tap land in day totals, per site, and make no visitor row', async () => {
  delete process.env.BLOB_READ_WRITE_TOKEN; V._reset();
  assert.equal((await V.record(noNet, req(), ev('seen', 'call'), '1.1.1.1')).ok, true);
  assert.equal((await V.record(noNet, req(), ev('seen', 'talk'), '1.1.1.1')).ok, true);
  assert.equal((await V.record(noNet, req(), ev('tap', 'talk'), '1.1.1.1')).ok, true);
  assert.equal((await V.record(noNet, req('https://ai100x.ai'), ev('seen', 'book', { h: 'ai100x.ai' }), '1.1.1.2')).ok, true);
  const j = await V.feed(noNet);
  assert.deepEqual(j.today.cta.AVA.call, [1, 0, 0, 0]);
  assert.deepEqual(j.today.cta.AVA.talk, [1, 1, 0, 0]);
  assert.deepEqual(j.today.cta.AI100X.book, [1, 0, 0, 0]);
  assert.equal(j.items.length, 0);
  assert.equal(j.today.visits, 0);
});

test('2 · a bare AI source name and an AI referrer both count in the AI share', async () => {
  delete process.env.BLOB_READ_WRITE_TOKEN; V._reset();
  await V.record(noNet, req(), ev('seen', 'chat', { u: { s: 'chatgpt' } }), '2.2.2.2');
  await V.record(noNet, req(), ev('tap', 'chat', { u: { s: 'Perplexity' } }), '2.2.2.2');
  await V.record(noNet, req(), ev('seen', 'chat', { r: 'https://gemini.google.com/app' }), '2.2.2.2');
  await V.record(noNet, req(), ev('seen', 'chat', { u: { s: 'newsletter' } }), '2.2.2.2');
  const j = await V.feed(noNet);
  assert.deepEqual(j.today.cta.AVA.chat, [3, 1, 2, 1]);
});

test('3 · a Call tap is still the tel beat: it keeps its row and also counts as a Call button tap', async () => {
  delete process.env.BLOB_READ_WRITE_TOKEN; V._reset();
  const one = id();
  await V.record(noNet, req(), { e: 'seen', c: 'call', id: one, p: '/roofing', h: 'aivoiceagency.ai', r: '', u: { s: 'copilot' } }, '3.3.3.3');
  await V.record(noNet, req(), { e: 'tel', id: one, p: '/roofing', h: 'aivoiceagency.ai', r: '', u: { s: 'copilot' } }, '3.3.3.3');
  const j = await V.feed(noNet);
  assert.deepEqual(j.today.cta.AVA.call, [1, 1, 1, 1]);
  assert.equal(j.today.tel, 1); assert.equal(j.today.aiTel, 1); assert.equal(j.items.length, 1);
});

test('4 · a wrong button name, a "tap" on call, a bad path and a robot are all refused', async () => {
  delete process.env.BLOB_READ_WRITE_TOKEN; V._reset();
  assert.equal((await V.record(noNet, req(), ev('seen', 'price'), '4.4.4.4')).ok, false);
  assert.equal((await V.record(noNet, req(), ev('tap', 'call'), '4.4.4.4')).ok, false);
  assert.equal((await V.record(noNet, req(), ev('seen', 'call', { p: 'javascript:1' }), '4.4.4.4')).ok, false);
  assert.equal((await V.record(noNet, { headers: { 'user-agent': 'Googlebot/2.1' } }, ev('seen', 'call'), '4.4.4.4')).skip, 'bot');
  assert.deepEqual((await V.feed(noNet)).today.cta, {});
});

test('5 · with the store on: two instances add up, and a failed write loses nothing', async () => {
  process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_teststore_abcdef'; V._reset();
  const files = new Map(); let failPut = false, puts = 0;
  const f = async (url, opt) => {
    opt = opt || {};
    if (opt.method === 'PUT') { if (failPut) return { ok: false, status: 500 }; puts++; files.set(new URL(url).searchParams.get('pathname'), opt.body); return { ok: true, status: 200 }; }
    const key = new URL(url).pathname.replace(/^\//, '');
    return files.has(key) ? { ok: true, status: 200, json: async () => JSON.parse(files.get(key)) } : { ok: false, status: 404 };
  };
  const stored = () => { const k = [...files.keys()][0]; return k ? JSON.parse(files.get(k)).cta : null; };
  // instance A: two seens, then a tel beat (urgent, so it writes at once)
  await V.record(f, req(), ev('seen', 'call'), '5.5.5.5');
  await V.record(f, req(), ev('seen', 'book'), '5.5.5.5');
  await V.record(f, req(), { e: 'tel', id: id(), p: '/', h: 'aivoiceagency.ai', r: '', u: {} }, '5.5.5.5');
  assert.equal(puts, 1);
  assert.deepEqual(stored().AVA.call, [1, 1, 0, 0]); assert.deepEqual(stored().AVA.book, [1, 0, 0, 0]);
  // instance B starts empty, counts one more, and the owner feed shows stored + its own
  V._reset();
  await V.record(f, req(), ev('seen', 'call'), '5.5.5.6');
  assert.deepEqual((await V.feed(f)).today.cta.AVA.call, [2, 1, 0, 0]);
  // a write that fails keeps the count for the next one
  failPut = true;
  await V.record(f, req(), { e: 'tel', id: id(), p: '/', h: 'aivoiceagency.ai', r: '', u: {} }, '5.5.5.6');
  assert.deepEqual(stored().AVA.call, [1, 1, 0, 0]);
  assert.deepEqual((await V.feed(f)).today.cta.AVA.call, [2, 2, 0, 0]);
  failPut = false; V._days.forEach(x => { x.lastPut = 0; x.urgent = true; });
  await V.record(f, req(), ev('seen', 'talk'), '5.5.5.6');
  assert.deepEqual(stored().AVA.call, [2, 2, 0, 0]); assert.deepEqual(stored().AVA.talk, [1, 0, 0, 0]);
  delete process.env.BLOB_READ_WRITE_TOKEN; V._reset();
});

test('6 · the page script sends the button name, and the owner page draws the four cards', () => {
  const vp = readFileSync('js/visit-pulse.js', 'utf8'), hq = readFileSync('hq/hq-app.js', 'utf8');
  assert.match(vp, /beacon\('seen', k\)/); assert.match(vp, /beacon\('tap', kindOf\(el\)\)/);
  assert.match(vp, /\[data-tt-talk\],\[data-pwc\]/); assert.match(vp, /\[data-aa-go\]/);
  assert.ok(!/localStorage\.setItem\((?!'ava_internal')/.test(vp), 'the page script stores nothing new');
  assert.match(hq, /pz-vcta/); assert.match(hq, /Buttons Seen & Tapped/);
});
