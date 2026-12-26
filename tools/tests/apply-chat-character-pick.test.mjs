/* node --test tools/tests/apply-chat-character-pick.test.mjs · the chat button words helper (staged Dec 25 2026) */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NEEDLES, PACKS, KINDS, wordMap, surface, swapHtml, swapFile, oddLines, leftovers, audit, rollout } from '../apply-chat-character-pick.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('the six strings from the brief are the audit list', () => {
  assert.deepEqual(NEEDLES, ['Talk Live', 'Uses your mic.', 'LIVE AI AGENT', 'Call Live', 'Hear AVA Live', 'Live line']);
  assert.deepEqual(Object.values(KINDS), ['spark', 'pebble', 'orbit', 'sprite']);
});

test('pack words match the brief, and no pack says live', () => {
  assert.equal(PACKS.A.chat, "Let's Chat"); assert.equal(PACKS.A.chatSub, 'Talk right here. No phone call.');
  assert.equal(PACKS.A.call, 'Call Us'); assert.equal(PACKS.A.tourDone, "Ready? Let's Chat");
  assert.equal(PACKS.B.chat, 'Push to Chat'); assert.equal(PACKS.B.call, 'Give Us a Call'); assert.equal(PACKS.B.bubble, 'Got a question? Push to chat.');
  assert.equal(PACKS.C.chat, "Let's Chat"); assert.equal(PACKS.C.chatSub, 'Talk or type \u2014 zero pressure.');
  for (const p of Object.values(PACKS)) for (const v of Object.values(p)) assert.ok(!/\blive\b/i.test(v), v);
});

test('the word map runs longest phrase first and holds the two unworded strings back', () => {
  const m = wordMap('A'); for (let i = 1; i < m.length; i++) assert.ok(m[i - 1][0].length >= m[i][0].length);
  assert.ok(!m.some(([f]) => f === 'Hear AVA Live' || f === 'Live line'));
  assert.ok(wordMap('A', true).some(([f]) => f === 'Hear AVA Live'));
  assert.throws(() => wordMap('D'));
});

test('files are sorted into the right kind', () => {
  assert.equal(surface('index.html'), 'page'); assert.equal(surface('ai100x/pricing/index.html'), 'page');
  assert.equal(surface('preview-clean/index.html'), 'preview'); assert.equal(surface('assets/js/living-widget-2027.js'), 'shared-asset');
  assert.equal(surface('ai100x/assets/audio/audio-widget-manifest.json'), 'audio-manifest'); assert.equal(surface('llms-full.txt'), 'llms');
  assert.equal(surface('api/ask.js'), 'api'); assert.equal(surface('tools/stamp.py'), 'builder'); assert.equal(surface('reports/x.md'), 'internal');
  assert.equal(surface('legacy/index-box001-2026-12-21.html'), 'internal'); assert.equal(surface('preview-chat-character/index.html'), 'self');
});

test('a page swap keeps every script block valid, with the apostrophe handled per block type', () => {
  const html = `<button>Talk Live</button><small>Uses your mic.</small><script>var a='Talk Live', b="Ready? Tap Talk Live";</script><script type="application/ld+json">{"name":"Talk Live"}</script><a>Call Live</a>`;
  const [out, n] = swapHtml(html, wordMap('A'));
  assert.equal(n, 6);
  assert.ok(out.startsWith("<button>Let's Chat</button><small>Talk right here. No phone call.</small>"));
  const js = out.split('<script>')[1].split('</script>')[0], ctx = {}; vm.runInNewContext(js + ';this.a=a;this.b=b;', ctx);
  assert.equal(ctx.a, "Let's Chat"); assert.equal(ctx.b, "Ready? Let's Chat");
  assert.equal(JSON.parse(out.split('ld+json">')[1].split('</script>')[0]).name, "Let's Chat");
  assert.ok(out.endsWith('<a>Call Us</a>')); assert.ok(!/Talk Live|Call Live|Uses your mic/.test(out));
});

test('a script file and a sound list are checked after the swap', () => {
  const [js] = swapFile('assets/js/x.js', "var w=word('Ready? Tap Talk Live');", wordMap('A')); new vm.Script(js);
  const [json, n] = swapFile('assets/audio/audio-widget-manifest.json', '{"cue":"Or tap Talk Live and just talk."}', wordMap('B'));
  assert.equal(n, 1); assert.equal(JSON.parse(json).cue, 'Or tap Push to Chat and just talk.');
});

test('doubled words and leftovers are flagged for a read', () => {
  assert.equal(oddLines('Book Your Discovery Call Call Us today', 'A').length, 1);
  assert.equal(oddLines('<svg d="M0 0 0 1"/> Call Us today', 'A').length, 0);
  assert.equal(leftovers('They can talk live with the microphone.').length, 1);
  assert.equal(leftovers('Level 1 · Instant Live Transfer').length, 0);
});

test('the audit reads this repo, and a dry run writes nothing', () => {
  const a = audit(ROOT); assert.ok(a.scanned > 100); assert.ok(a.rows['Talk Live']);
  const file = path.join(ROOT, 'index.html'), before = fs.readFileSync(file, 'utf8');
  const r = rollout(ROOT, 'B'); assert.ok(r.swaps > 0); assert.deepEqual(r.failed, []);
  assert.equal(fs.readFileSync(file, 'utf8'), before);
});
