// node --test tools/tests/shane-overrides-guard.test.mjs · Dec 23 2026 · no browser, no network.
import test from 'node:test'; import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync, execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { check, judge, servedFilter, outsideBookingLinks, missingDoors, talkWords } from '../shane-overrides-guard.mjs';
const TOOLS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
// every homepage fixture carries the three doors, so each test below reads one rule at a time
const DOORS = '<a href="tel:+1">Call</a><a href="/book">Book</a><button data-tt-talk>Talk Live</button>';
const rules = (page, html) => check(page, html + DOORS).map((f) => f.rule).join(',');

test('a homepage needs a 1-tap Call, our own /book and one browser talk door', () => {
  const call = '<a href="tel:+1">Call</a>', book = '<a href="/book/">Book Your Discovery Call</a>', talk = '<button data-tt-talk>Talk Live</button>';
  const chat = '<div data-aa-go><button class="aa-pill">Push to talk</button><p>AI phone agent · Calls are recorded</p></div>';
  const only = (page, html) => check(page, html).filter((f) => f.rule === 'home-doors').map((f) => f.count).join(',');
  assert.equal(only('index.html', call + book + talk), ''); assert.equal(only('index.html', call + book + chat), '', 'the Push to talk door passes on its own');
  assert.equal(only('index.html', call + book + '<button data-pt-go>Push to talk</button>'), '', 'so does the in-page Push to talk door');
  assert.equal(only('index.html', call + book + '<div data-aa-go><button>Let&#39;s Chat</button></div>'), '1', 'the retired words are not a door');
  assert.equal(only('ai100x/index.html', call + '<a href="https://ai100x.ai/book">Book</a>' + chat + talk), '');
  assert.deepEqual(missingDoors(book + chat), ['no 1-tap Call link']); assert.deepEqual(missingDoors(call + chat), ['no link to our own /book page']);
  assert.equal(missingDoors(call + book).length, 1); assert.equal(missingDoors(call + book + '<div data-aa-go><button>Ask</button></div>').length, 1, 'the Push to talk door needs its words');
  assert.equal(missingDoors('<!-- ' + call + book + talk + ' --><script>var a = \'' + call + '\'</script>').length, 3, 'a comment or a script is not a door');
  assert.equal(missingDoors(call + '<a href="https://example.com/book">Book</a>' + talk).length, 1, 'a calendar on another site is not our /book');
  assert.equal(only('about/index.html', '<p>no doors here</p>'), '', 'homepages only');
});

test('a link out to the booking widget is caught, however it is written', () => {
  for (const h of ['<a class="x" href="https://api.leadconnectorhq.com/widget/booking/abc?x=1&amp;y=2">Open</a>', "<a href='//link.msgsndr.com/a'>x</a>", '<a data-n="a>b"\n href=https://msgsndr.com>x</a>',
    '<A HREF="HTTPS://API.LEADCONNECTORHQ.COM/widget">x</A>', '<script>el.innerHTML=\'<a href="https://api.leadconnectorhq.com/w">x</a>\'</script>', '<script>x="<a href=\\"https://api.leadconnectorhq.com/w\\">x</a>"</script>'])
    assert.equal(rules('book/index.html', h), 'booking-link', h);
});
test('the calendar inside our own page, our own links and hints to the browser are fine', () => {
  for (const h of ['<iframe src="https://api.leadconnectorhq.com/widget/booking/abc"></iframe>', '<link rel="preconnect" href="https://api.leadconnectorhq.com">', '<a href="/book?from=leadconnectorhq.com">x</a>',
    '<a href="https://notmsgsndr.com/">x</a>', '<a href="https://msgsndr.com.example.org/">x</a>', '<a data-href="https://msgsndr.com/">x</a>', '<!-- <a href="https://msgsndr.com/">x</a> -->'])
    assert.deepEqual(outsideBookingLinks(h), [], h);
});
test('the callback words fail on a homepage only', () => {
  for (const w of ['Call My Phone in 5 Seconds', 'Calls you in 5 seconds', 'Call me in <b>five</b> seconds', 'Call My Phone&nbsp;in 5\n Seconds']) {
    assert.equal(rules('index.html', '<p>' + w + '</p>'), 'five-seconds', w); assert.equal(rules('ai100x/index.html', '<button aria-label="' + w.replace(/<[^>]+>/g, '') + '"></button>'), 'five-seconds', w);
    assert.equal(rules('tools/5-second-callback-calculator/index.html', '<p>' + w + '</p>'), '', w);
  }
  assert.equal(rules('index.html', '<p>The call was over in 5 seconds</p><p>Call me</p><p>in 5 seconds</p>'), '');
});
test('a line break is a space, so it never hides a phrase', () => {
  for (const br of ['<br>', '<br/>', '<br />', '<BR class="m">']) {
    assert.equal(rules('index.html', '<h1>Call My Phone' + br + 'in 5' + br + 'Seconds</h1>'), 'five-seconds', br);
    assert.equal(rules('about/index.html', '<p>Meet with' + br + 'the founder</p>'), 'founder', br);
    assert.equal(rules('x/index.html', '<p>Made' + br + 'with AI</p>'), 'made-with-ai', br);
  }
});
test('--staged reads what the commit will hold, not the file on disk', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'og-')), git = (...a) => execFileSync('git', a, { cwd: dir });
  try {
    fs.mkdirSync(path.join(dir, 'tools')); fs.copyFileSync(path.join(TOOLS, 'shane-overrides-guard.mjs'), path.join(dir, 'tools/shane-overrides-guard.mjs'));
    const run = (...a) => spawnSync(process.execPath, ['tools/shane-overrides-guard.mjs', ...a], { cwd: dir, encoding: 'utf8' }), page = path.join(dir, 'about.html');
    git('init', '-q'); fs.writeFileSync(path.join(dir, '.vercelignore'), 'private/\n'); fs.mkdirSync(path.join(dir, 'private')); fs.writeFileSync(path.join(dir, 'private/x.html'), '<p>Made with AI</p>');
    fs.writeFileSync(page, '<p>Meet with<br>the founder \u2014 caf\u00e9</p>'); git('add', '.');
    fs.writeFileSync(page, '<p>Meet with our team</p>');                    // fixed on disk, not staged
    assert.equal(run().status, 0); const bad = run('--staged'); assert.equal(bad.status, 1); assert.match(bad.stdout, /founder {2}about\.html/); assert.doesNotMatch(bad.stdout, /private/);
    git('add', 'about.html'); fs.writeFileSync(page, '<p>Meet with the founder</p>');   // broken on disk, clean in the commit
    assert.equal(run('--staged').status, 0); assert.equal(run().status, 1);
    assert.equal(run('--staged', '--write-known').status, 2);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
test('the callback form fails on a homepage only', () => {
  const form = '<form><input type="tel"><input type="checkbox"><input type="checkbox"></form>';
  for (const h of ['<div class="cbx" data-cbx></div>', '<form data-cbi="hero"></form>', form]) { assert.equal(rules('index.html', h), 'callback-form', h); assert.equal(rules('book/index.html', h), '', h); }
  assert.equal(rules('index.html', '<form><input type="email"><input type="checkbox"><input type="checkbox"></form><a href="tel:+1">Call</a><button data-callback="x">Talk Live in Browser</button>'), '');
});
test('the founder line and the AI label are caught where a person or a search engine reads them', () => {
  for (const h of ['<p>Meet with the founder</p>', '<p>a meeting with the <em>founder</em></p>', '<meta name="description" content="Meet with the founder today">', '<script type="application/ld+json">{"name":"Meet with the founder"}</script>', '<p>Meet the founder</p>'])
    assert.equal(rules('about/index.html', h), 'founder', h);
  for (const h of ['<b>Now</b>Made with AI', '<img alt="Made with AI">', '<p>MADE WITH&nbsp;AI</p>']) assert.equal(rules('x/index.html', h), 'made-with-ai', h);
  assert.equal(rules('x/index.html', '<p>Meet with our team. Shane, Founder.</p><script>var a="made with ai"</script><style>/* made with ai */</style><p>Made with aim</p>'), '');
});
test('a known line passes, one more on the same page does not, and the switch turns every line on', () => {
  const f = (count) => [{ rule: 'booking-link', page: 'book/index.html', count, first: '' }], known = [{ rule: 'booking-link', page: 'book/index.html', count: 2 }];
  assert.equal(judge(f(2), known, false).fail, false); assert.equal(judge(f(1), known, false).fail, false); assert.equal(judge(f(3), known, false).fail, true); assert.equal(judge(f(2), known, true).fail, true);
  assert.equal(judge(f(1), [], false).fail, true); assert.equal(judge([], known, true).fail, false);
});
test('only served files are read', () => {
  const ok = servedFilter('# x\nreports\ntools/*\n!tools/kept\ntools/kept/*\n!tools/kept/a.html\n/legacy\nhq/board-*.html\n');
  for (const p of ['index.html', 'tools/kept/a.html', 'old/legacy/a.html', 'hq/index.html']) assert.equal(ok(p), true, p);
  for (const p of ['reports/a.html', 'x/reports/a.html', 'tools/other/a.html', 'tools/a.html', 'tools/kept/b.html', 'legacy/a.html', 'hq/board-old.html']) assert.equal(ok(p), false, p);
});
test('the command itself: passes with known lines, fails on a new one, and the one switch makes it a hard stop', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'overrides-')), put = (f, s) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), s); };
  const run = (...a) => spawnSync(process.execPath, [path.join(dir, 'tools/shane-overrides-guard.mjs'), ...a], { encoding: 'utf8' }), K = 'tools/shane-overrides-known.json';
  try {
    execFileSync('git', ['init', '-q', dir]); put('tools/shane-overrides-guard.mjs', fs.readFileSync(path.join(TOOLS, 'shane-overrides-guard.mjs'), 'utf8')); put('.vercelignore', 'tools\n');
    put('index.html', '<p>Call My Phone in 5 Seconds</p>'); assert.equal(run().status, 1, 'no known list yet'); assert.equal(run('--report').status, 0);
    assert.equal(run('--write-known').status, 0); assert.equal(run().status, 0, run().stdout); assert.equal(run('--strict').status, 1);
    put('a/index.html', '<p>Made with AI</p>'); assert.equal(run().status, 1, 'a new page breaks a rule'); put('a/index.html', '<p>fine</p>'); assert.equal(run().status, 0);
    const k = JSON.parse(fs.readFileSync(path.join(dir, K), 'utf8')); assert.equal(k.hardFail, false); put(K, JSON.stringify({ ...k, hardFail: true })); assert.equal(run().status, 1);
    put('index.html', '<p>Talk Live in Browser</p>' + DOORS); assert.equal(run().status, 0, 'clean pages pass with the switch on'); assert.equal(run('--strct').status, 2);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('the voice door is named Push to talk, and chat belongs to the Ask AI box alone (Shane, Dec 27 2026)', () => {
  const only = (page, html) => check(page, html).filter((f) => /^(?:talk-words|chat-word)$/.test(f.rule)).map((f) => f.rule + ':' + f.count).join(',');
  assert.equal(only('pricing/index.html', '<button>Push to talk</button><a href="tel:+1">Push to call</a>'), '');
  assert.equal(only('pricing/index.html', '<button>Let&#39;s Chat</button>'), 'talk-words:1');
  assert.equal(only('pricing/index.html', '<button aria-label="Push to Chat">Go</button><p>Talk or type. Your choice.</p>'), 'talk-words:2');
  assert.equal(only('contact/index.html', '<p>Start a chat with us.</p>'), 'chat-word:1');
  assert.equal(only('contact/index.html', '<section data-future-band><h2>Ask AI</h2><p>A chat box about our company.</p></section>'), '', 'the Ask AI box may say chat');
  assert.equal(only('contact/index.html', '<section data-future-band><p>Tap Let&#39;s Chat.</p></section>'), 'talk-words:1', 'the Ask AI box may not bring the retired door name back');
  assert.equal(only('index.html', '<details class="rw" data-rw-box><summary>Read the words +</summary><div><p>Tap Let&#39;s Chat to map your phones.</p></div></details>'), '', 'the words of a recording stay as recorded');
  assert.equal(only('index.html', '<script type="application/ld+json">{"@type":"AudioObject","contentUrl":"https://x.test/a-lets-chat-12s.mp3","transcript":"Tap Let\'s Chat."}</script>'), '', 'so does a transcript, and a file address is not a word');
  assert.equal(only('index.html', '<script type="application/ld+json">{"@type":"WebPage","description":"Tap Let\'s Chat to start."}</script>'), 'talk-words:1', 'other search data is read');
  assert.equal(only('overview.html', '<p>Not a chatbot. Not a generic chat bot.</p>'), '', 'a chatbot is somebody else\'s product, not a door of ours');
  assert.equal(only('deck/index.html', '<div data-k="chat" data-event="open_chat">Slide</div>'), '', 'a code label is not a word');
  assert.equal(only('preview-old/index.html', '<meta name="robots" content="noindex"><button>Let&#39;s Chat</button>'), '', 'a noindex draft keeps its own words');
  assert.equal(only('preview-round2/index.html', '<meta name="robots" content="noindex"><button>Let&#39;s Chat</button>'), 'talk-words:1', 'a homepage copy is held to the rule');
  assert.equal(only('legacy/index-old.html', '<button>Let&#39;s Chat</button>'), '');
  assert.ok(!/chat/i.test(talkWords('<p>One</p><div data-rw-box><p>chat</p><div><p>chat</p></div></div><p>Two</p>')), 'the whole drawer is left out, nested boxes too');
});
