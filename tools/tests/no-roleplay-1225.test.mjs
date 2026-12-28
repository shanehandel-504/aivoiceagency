// no-roleplay-1225.test.mjs · Dec 25 2026 · Override 8: plain-words, no-roleplay Ask boxes.
//   node --test tools/tests/no-roleplay-1225.test.mjs
// 1. "Send a solar tech tomorrow" (and close variants) never plays the Dog-Walk Dispatch example on /future-of-ai/, and the Ask box
//    never answers it with a dog walk. The old picker had a catch-all (send a…, tech, crew, ride, dispatch) that fell into that example.
// 2. Nothing around an Ask box carries a price or has the visitor play a shop's customer: the words, the starter questions,
//    the follow-up questions the box deals, and the moving lines.
// It reads files only. It sends nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const AIC = [process.env.AIC_REPO, path.join(ROOT, '..', 'aichauffeur')].find(d => d && fs.existsSync(path.join(d, 'assets/ask-band/future-data.js'))) || '';
const read = (f, root = ROOT) => fs.readFileSync(path.join(root, f), 'utf8');

const SOLAR_TECH = ['Send a solar tech tomorrow', 'send a solar tech tomorrow', 'Send a solar tech tomorrow.', 'Send a solar tech tomorrow at 9', 'Send a solar technician tomorrow',
  'Please send a solar tech tomorrow morning', 'Send out a solar tech tomorrow', 'Send a solar tech', 'Send my solar tech tomorrow', 'Dispatch a solar tech tomorrow',
  'Send a solar crew tomorrow', 'I need a solar tech tomorrow', 'Can you send a solar tech tomorrow?', 'Send someone to fix my solar panels tomorrow', 'Send a solar tech to pick up the inverter'];
const PRICE = /\$\s?\d|\b497\b|\b250\b|custom build|scoped on (your|a)\b/i;
const ROLEPLAY = /\b(my (sink|toilet|furnace|pipe|drain|dog|cat|car|roof|water heater|flight|ride|trip|ac)\b|book me\b|pick me up|take me to|can you come (out |over )?(today|tomorrow|now|tonight)|i need a (ride|car|limo|plumber|tech|tow|quote on)|make-believe|pretend)/i;

/* the picker inside action-box.js: the page script needs a browser, so only the one function is taken out and run */
function picker(file) {
  const s = read(file), at = s.indexOf('function match(v) {');
  assert.ok(at > -1, file + ' has no match()');
  let depth = 0, end = -1;
  for (let i = s.indexOf('{', at); i < s.length; i++) { if (s[i] === '{') depth++; else if (s[i] === '}' && --depth === 0) { end = i + 1; break; } }
  assert.ok(end > at, file + ': match() does not close');
  return new Function(s.slice(at, end) + '\nreturn match;')();
}

for (const file of ['ai100x/future-of-ai/action-box.js', 'ai100x/preview-living-box/future-of-ai/action-box.js']) {
  test('1 · a solar tech is never a dog walk · ' + file, () => {
    const match = picker(file);
    for (const q of SOLAR_TECH) assert.equal(match(q), '', '"' + q + '" played the "' + match(q) + '" example');
    for (const q of ['Send a plumber tomorrow', 'Send a tech tomorrow', 'Dispatch a crew', 'I need a ride tomorrow', 'Send someone tomorrow at 9']) assert.notEqual(match(q), 'walk', '"' + q + '" played the dog walk');
    // the examples still open for a line that names them
    assert.equal(match('Send a dog walker tomorrow at 9'), 'walk');
    assert.equal(match('I checked the box for a call. I want a quote on solar and a battery.'), 'solar');
  });
  test('1 · the hints over the example box have nobody play a customer · ' + file, () => {
    const hints = /L = \[([^\]]+)\]/.exec(read(file));
    assert.ok(hints, 'hint list not found');
    assert.doesNotMatch(hints[1], /kibble|dog walker|on my account|my saved card/i);
    assert.doesNotMatch(hints[1], ROLEPLAY);
  });
}

test('1 · the Ask box never answers a solar tech request with a dog walk', () => {
  const FM = require(path.join(ROOT, 'assets/ask-band/future-match.js'));
  const M = FM.build(JSON.parse(read('assets/ask-band/brain.json')));
  for (const brand of ['ai100x', 'ava']) for (const q of SOLAR_TECH) {
    const r = M.answer(q, brand);
    assert.doesNotMatch((r.q || '') + ' ' + (r.a || ''), /\bdog\b|walker|\bwalk\b(?! through)|Buster|Dog-Walk/i, brand + ' · ' + q);
    assert.ok(r.kind === 'fallback' || r.cat === 'solar', brand + ' · "' + q + '" went to ' + (r.id || r.kind));
  }
});

test('1 · /future-of-ai/ keeps the company Ask box first and has one brand footer', () => {
  const h = read('ai100x/future-of-ai/index.html'), main = h.slice(h.indexOf('<main>'));
  assert.ok(main.indexOf('data-future-band') > -1 && main.indexOf('data-future-band') < main.indexOf('id="ab-app"'), 'the Ask box is not first');
  const foot = h.match(/<footer\b[\s\S]*?<\/footer>/g) || [];
  assert.equal(foot.length, 1);
  assert.equal((foot[0].match(/Platform family/g) || []).length, 1);
  assert.doesNotMatch(foot[0], /I run|\$\s?\d/);
});

const sites = [['AVA + AI100X', ROOT, 'assets/ask-band/', ['ava', 'ai100x']], ['AI100X copy', ROOT, 'ai100x/assets/ask-band/', ['ava', 'ai100x']]].concat(AIC ? [['AI Chauffeur', AIC, 'assets/ask-band/', ['aic']]] : []);
for (const [name, root, dir, brands] of sites) {
  test('2 · words and starter questions around the box: no price, no roleplay · ' + name, () => {
    const data = new Function('window', read(dir + 'future-data.js', root) + '\nreturn window.futureData;')({});
    for (const b of brands) {
      const c = data[b]; assert.ok(c, b + ' missing');
      const words = [c.h, c.sub, c.hint, c.offer, c.btn], qs = c.sets.flat().map(x => x.q);
      assert.equal(c.sets.length, 4); assert.ok(c.sets.every(s => s.length === 4)); assert.equal(new Set(qs).size, 16, 'sixteen different questions a brand');
      assert.equal(c.h, 'Have any questions? Ask Chirp.'); assert.equal(c.hint, 'Ask Chirp anything about your business...');
      for (const t of words.concat(qs)) { assert.doesNotMatch(t, PRICE, b + ' · ' + t); assert.doesNotMatch(t, ROLEPLAY, b + ' · ' + t); }
      assert.equal(c.sub, 'This box answers questions about our company.');
      assert.ok(!('mic' in c) && !('steps' in c), 'no talk sentence and no 1-2-3 row in the typed box (Shane, Dec 27 2026)');
    }
    assert.equal(data.v, JSON.parse(read('assets/ask-band/brain.json')).hash, 'future-data.js names an older answer set: run tools/future-brain-build.mjs --data --write');
  });
  test('2 · follow-up questions the box can deal: no price figure, no roleplay · ' + name, () => {
    const D = JSON.parse(read(dir + 'brain.json', root));
    for (const p of D.pairs) {
      if (!p.id || !brands.includes(p.b) || /\$|dealership|dashboard|demo/i.test(p.q) || p.q.length > 64 || /\$250/.test(p.a)) continue;   /* the same filter future-console.js uses */
      if (!(/^fut-/.test(p.id) || (p.core && !p.tool))) continue;
      assert.doesNotMatch(p.q, ROLEPLAY, p.id + ' · ' + p.q);
      assert.doesNotMatch(p.q, /mini coach to a 12-passenger|caller's roof/i, p.id + ' · ' + p.q);
    }
    for (const p of D.pairs) assert.doesNotMatch(p.a, /look up the caller's roof|make-believe|Section (25D|48E)|tax credit/i, (p.id || p.q) + ' answer');
  });
}

for (const [name, root] of [['AVA', ROOT], ['AI100X', path.join(ROOT, 'ai100x')]].concat(AIC ? [['AI Chauffeur', AIC]] : [])) {
  test('2 · moving lines: 52 a page, no price, no roleplay · ' + name, () => {
    const w = {}; new Function('window', read('preview-living-box/lines.js', root))(w);
    const L = w.livingLines; let n = 0;
    for (const b of L.brands) for (const pg of L.pages(b)) {
      const bank = L.bank(b, pg); assert.ok(bank.length >= 52, b + ' ' + pg + ' has ' + bank.length);
      for (const x of bank) { n++; assert.doesNotMatch(x.t, PRICE, x.t); assert.doesNotMatch(x.t, ROLEPLAY, x.t); assert.doesNotMatch(x.t, /^(Slow drip|No hot water|Midnight airport pickup)\b/, x.t); }
    }
    assert.ok(n > 800);
    assert.equal(read('preview-living-box/lines.js', root), read('preview-living-box/lines.js'), 'the three copies of lines.js differ');
  });
}

test('2 · the older Ask band chips carry no price', () => {
  const src = read('assets/ask-band/ask-band.js');
  for (const m of src.matchAll(/chips: \[([^\]]+)\]/g)) { assert.doesNotMatch(m[1], PRICE); assert.doesNotMatch(m[1], ROLEPLAY); }
  assert.equal(read('ai100x/assets/ask-band/ask-band.js'), src);
  if (AIC) assert.equal(read('assets/ask-band/ask-band.js', AIC), src);
});
