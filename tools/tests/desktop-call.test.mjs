// tools/tests/desktop-call.test.mjs · Dec 28 2026 · phone-number links that work on a computer (Shane: "They should all be like that"). No network, no browser, $0.
// The clicks themselves are proven in a real browser by tools/desktop-call-check.mjs.   node --test tools/tests/desktop-call.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), AIC = path.resolve(process.env.AIC || path.join(ROOT, '../aichauffeur')), HAS = fs.existsSync(path.join(AIC, 'assets/desktop-call.js'));
const read = (f, r = ROOT) => fs.readFileSync(path.join(r, f), 'utf8').replace(/\r\n/g, '\n'), JS = read('js/desktop-call.js'), TT = read('assets/js/tap-talk-2027.js'), PT = read('assets/js/push-talk-2027.js');
const fn = s => { const i = s.indexOf('function isPhone() {'); assert.ok(i > 0); return s.slice(i, s.indexOf('\n  }', i) + 4); };

test('one file, three copies, and the page tool finds every page in step', { skip: !HAS }, () => {
  assert.equal(read('ai100x/assets/js/desktop-call.js'), JS); assert.equal(read('assets/desktop-call.js', AIC), JS);
  for (const f of ['tap-talk-2027.js', 'push-talk-2027.js']) { assert.equal(read('ai100x/assets/js/' + f), read('assets/js/' + f)); assert.equal(read('assets/js/' + f, AIC), read('assets/js/' + f)); }
  const r = spawnSync('python3', ['tools/desktop_call_mount.py', '--aic', AIC], { cwd: ROOT, encoding: 'utf8' }); assert.equal(r.status, 0, r.stdout + r.stderr);
});
test('the two files it loads carry the same version as everywhere else', () => {
  const v = (s, k) => (s.match(new RegExp('\\b' + k + ": '(\\w+)'")) || [])[1]; for (const k of ['sound', 'talk']) { assert.ok(v(JS, k), k); assert.equal(v(JS, k), v(PT, k), k); }
  assert.match(read('index.html'), new RegExp('tap-talk-2027\\.js\\?v=' + v(JS, 'talk') + '"'));
});
test('a phone keeps the real phone call, a computer or tablet talks in the browser, and both files agree', () => {
  assert.equal(fn(JS), fn(TT));
  const is = (userAgent, o = {}) => vm.runInNewContext('(' + fn(JS) + ')()', { navigator: { userAgent, maxTouchPoints: 0, ...o.nav }, window: { screen: o.screen || { width: 1920, height: 1080 } } });
  const IP = 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1', MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/19.0 Safari/605.1.15';
  const AND = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36', TAB = 'Mozilla/5.0 (Linux; Android 15; SM-X910) AppleWebKit/537.36 Chrome/140.0 Safari/537.36', WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36';
  const small = { width: 390, height: 844 };
  assert.equal(is(IP, { screen: small }), true); assert.equal(is(AND, { screen: small }), true); assert.equal(is(MAC, { screen: small, nav: { maxTouchPoints: 5 } }), true, 'iPhone that asks for the desktop site');
  assert.equal(is(WIN), false); assert.equal(is(WIN, { nav: { maxTouchPoints: 10 } }), false, 'touch laptop'); assert.equal(is(MAC), false);
  assert.equal(is(MAC, { nav: { maxTouchPoints: 5 }, screen: { width: 820, height: 1180 } }), false, 'iPad'); assert.equal(is(TAB, { screen: { width: 1000, height: 1600 } }), false, 'Android tablet');
});
test('what it prints stays inside the house words', () => {
  const said = JS.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(said, /recorded|like a customer|pretend|\bsample\b|receptionist|\bsimple\b|\bfree\b|guarantee/i); assert.doesNotMatch(said, /\b\d{3}[-. ]\d{3}[-. ]\d{4}\b/, 'the number comes from the page, never from this file');
  assert.doesNotMatch(said, /requestAnimationFrame/, 'no second drawing loop');
});
test('every live page in the three sitemaps with a phone link has the fix, and a phone can also Push to talk there', { skip: !HAS }, () => {
  for (const [root, brand] of [[ROOT, 'ava'], [path.join(ROOT, 'ai100x'), 'ai100x'], [AIC, 'aic']]) for (const m of read('sitemap.xml', root).matchAll(/<loc>\s*https?:\/\/[^/<]+(\/[^<\s]*)?\s*<\/loc>/g)) {
    const u = (m[1] || '/').slice(1), f = (u.endsWith('/') || !u ? [u + 'index.html'] : [u + '.html', u + '/index.html', u]).find(x => fs.existsSync(path.join(root, x))); if (!f) continue;
    const h = read(f, root); if (!h.includes('href="tel:')) continue;
    assert.match(h, /desktop-call\.js\?v=\w+"><\/script>/, brand + ' ' + f); assert.match(h, new RegExp('push-talk-2027\\.js\\?v=\\w+" data-brand="' + brand + '"'), brand + ' ' + f);
  }
  for (const f of ['go/index.html', 'go/hudson/index.html', 'book/thanks/index.html']) { const h = read(f, AIC); assert.match(h, /desktop-call\.js/); assert.match(h, /push-talk-2027\.js/); }
});
