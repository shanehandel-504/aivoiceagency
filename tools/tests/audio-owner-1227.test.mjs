// tools/tests/audio-owner-1227.test.mjs · Round 2 combined build (Dec 27 2026)
// The one sound owner and the silent note plus question slot: the rules that must hold in the files themselves.
// The browser proof is tools/audio-owner-check.mjs.   Run: node --test tools/tests/audio-owner-1227.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = f => fs.readFileSync(path.join(REPO, f), 'utf8');
const AIC = path.resolve(REPO, '..', 'aichauffeur'), hasAic = fs.existsSync(path.join(AIC, 'index.html'));
const SHARED = ['js/audio-session-2027.js', 'js/clean-2027.js', 'js/ava-awakens-2027.js', 'js/living-widget-2027.js', 'css/clean-2027.css', 'css/living-widget-2027.css'];

test('the shared sound and chat files are the same in every copy', () => {
  for (const f of SHARED) {
    assert.equal(read('assets/' + f), read('ai100x/assets/' + f), f + ' differs between assets/ and ai100x/assets/');
    if (hasAic) assert.equal(read('assets/' + f), fs.readFileSync(path.join(AIC, 'assets', f), 'utf8'), f + ' differs from the aichauffeur copy');
  }
});

test('the sound owner covers script-made players and the other tabs, and never opens a microphone or sends anything', () => {
  const s = read('assets/js/audio-session-2027.js');
  assert.match(s, /new BroadcastChannel\('ava-audio-owner'\)/);
  const at = s.indexOf('MP.play = function () {'), wrap = s.slice(at, at + 700);
  assert.ok(at > 0);
  assert.match(wrap, /try \{ adopt\(this\); if \(this\.paused && isClip\(this\) && mode === 'idle'\) \{ this\.__avaT = Date\.now\(\); mine = this\.__avaT; \} \} catch \(e\) \{\}\s+return play0\.apply\(this, arguments\);/, "the browser's own play() must run as before, with the start stamped first");
  assert.equal((wrap.slice(0, wrap.indexOf('return play0.apply')).match(/\.pause\(|pauseClips\(|say\(/g) || []).length, 0, 'the wrap pauses nothing and tells nothing: that stays with the play event');
  const st = s.slice(s.indexOf('function started(a) {'), s.indexOf('function started(a) {') + 620);
  assert.match(st, /if \(a\.paused\) return;/, 'a recording that is already paused again is not told to the other tabs');
  assert.match(st, /mine = now - t < 1500 \? t : now;/, 'the start is the moment play was asked');
  assert.match(s, /stopAll: function \(\) \{ pauseClips\(\); \}/);
  assert.match(s, /owner = who; pauseClips\(\); say\('talk'\);/, 'a talk pauses this page and tells the other tabs');
  assert.doesNotMatch(s, /getUserMedia|XMLHttpRequest|sendBeacon/);
  assert.equal((s.match(/fetch\(/g) || []).length, 1, 'the only request is the sound list');
  const ask = s.slice(s.indexOf('ask: function (q, from)'), s.indexOf('/* A Talk Live button calls this'));
  assert.match(ask, /pauseClips\(\);/); assert.doesNotMatch(ask, /\.play\(|fetch\(|claim\(/);
});

test('the question goes into the chat box as a draft: the chat script never sends it and never starts a talk for it', () => {
  const s = read('assets/js/ava-awakens-2027.js');
  const a = s.indexOf("w.addEventListener('ava-session:ask'"), z = s.indexOf("w.addEventListener('ava-session:glance'");
  assert.ok(a > 0 && z > a);
  const block = s.slice(a, z);
  assert.match(block, /if \(!askIn\.value\.trim\(\) && !barIn\.value\.trim\(\)\) \{ askIn\.value = q; typing\(askIn, big\); \}/, 'words already typed are kept');
  assert.match(block, /show\(true\)/, 'the chat opens the calm way');
  assert.doesNotMatch(block, /send\(|talkTap\(|pickup\(|getUserMedia|\.submit\(|requestSubmit/);
  const g = s.slice(z, s.indexOf('the short tour: real sound', z));
  assert.match(g, /if \(open \|\| still\(\) \|\| d\.documentElement\.classList\.contains\('lw-still'\)\) return;/, 'no look with motion paused');
});

test('the homepage player shows the question only after a real end, and its tap only hands the words over', () => {
  const s = read('assets/js/clean-2027.js');
  assert.match(s, /a\.addEventListener\('playing', function \(\) \{ xshow\(false\); \}\);/);
  assert.match(s, /if \(!skipEnd\) xshow\(true\); skipEnd = false;/);
  const tap = s.slice(s.indexOf("xa.addEventListener('click'"), s.indexOf('xq.appendChild(xn)'));
  assert.match(tap, /S\.ask\(ask, /); assert.doesNotMatch(tap, /\.play\(|getUserMedia|fetch\(|\.submit\(/);
});

test('the mount tool writes a note and a question only for a bound sound, and turns away a price, a number or a plain claim', () => {
  const list = JSON.parse(read('tools/v4-audio-slots.json'));
  for (const b of Object.values(list.brands)) for (const x of [b.guide, ...b.chips, ...b.cards].filter(Boolean)) assert.ok(!x.note && !x.ask, 'no note or question is mounted until Shane approves the scripts: ' + x.slot);
  /* without the aichauffeur repo next door, its part of the list goes: the brand's own row and its side of every page recording */
  if (!hasAic) { delete list.brands.aic; for (const s of Object.values((list.explainers || {}).slots || {})) if (s.brands) delete s.brands.aic; }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'v4slots-')), file = path.join(tmp, 'list.json');
  const run = (edit) => { const L = JSON.parse(JSON.stringify(list)); edit(L.brands.ava); fs.writeFileSync(file, JSON.stringify(L)); return spawnSync('python3', [path.join(REPO, 'tools', 'v4_audio_mount.py'), '--aic', AIC, '--list', file], { encoding: 'utf8' }); };
  let r = run(b => { b.cards[0].note = 'Example visit note · Morning visit asked for · Office to review'; b.cards[0].ask = 'Who checks the visit time?'; });
  assert.equal(r.status, 1, r.stdout + r.stderr); assert.match(r.stdout, /OUT OF STEP: ava:index\.html/);   // a good pair would change the page, and nothing was written
  r = run(b => { b.cards[0].note = 'Visit booked for Tuesday'; });
  assert.equal(r.status, 2); assert.match(r.stdout, /note must start with the word Example/);
  r = run(b => { b.cards[0].note = 'Example · $497 a month'; });
  assert.equal(r.status, 2);
  r = run(b => { b.cards[0].ask = 'Call us today'; });
  assert.equal(r.status, 2); assert.match(r.stdout, /question must end with a question mark/);
  r = run(b => { b.cards[0].src = null; b.cards[0].ask = 'Who checks the visit time?'; });
  assert.equal(r.status, 2); assert.match(r.stdout, /has a note or a question but no sound yet/);
  assert.equal(read('index.html').includes('data-ask='), false, 'the live page carries no question yet');
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('the stamped markup carries the pair on the player and in the words drawer', () => {
  const py = `
import sys, json, importlib.util
spec = importlib.util.spec_from_file_location('m', sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
L = json.load(open(sys.argv[2], encoding='utf-8')); b = L['brands']['ava']
b['cards'][0]['note'] = 'Example visit note · Morning visit asked for · Office to review'; b['cards'][0]['ask'] = 'Who checks the visit time?'
errs = []; h = m.stamp(open(sys.argv[3], encoding='utf-8').read(), b, L['token'], 'ava:index.html', errs)
print(json.dumps({'errs': errs, 'note': h.count('data-note="Example visit note'), 'ask': h.count('data-ask="Who checks the visit time?"'), 'rwn': h.count('<p class="rw-n">Example visit note'), 'rwq': h.count('<p class="rw-q">You could ask · Who checks the visit time?</p>')}))
`;
  const r = spawnSync('python3', ['-c', py, path.join(REPO, 'tools', 'v4_audio_mount.py'), path.join(REPO, 'tools', 'v4-audio-slots.json'), path.join(REPO, 'index.html')], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout), { errs: [], note: 1, ask: 1, rwn: 1, rwq: 1 });
});
