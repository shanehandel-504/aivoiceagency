// node --test tools/tests/stamp-sitemap.test.mjs · Dec 22 2026 · the sitemap date rules: merges, routes, amends and rebases.
// Every test builds its own throwaway git repo with fixed dates and runs the real script in it. No network, nothing in this repo is touched.
// The script under test is scripts/stamp-sitemap.mjs byte for byte, apart from its SITES list, so this file is the same in both site repos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const HOST = 'site.test';
const SCRIPT = (() => {
  const src = readFileSync(new URL('../../scripts/stamp-sitemap.mjs', import.meta.url), 'utf8');
  const list = /const SITES = \[[\s\S]*?\n\];/;
  assert.match(src, list, 'the SITES list is where this test expects it');
  return src.replace(list, () => `const SITES = [\n  { host: '${HOST}', sitemap: 'sitemap.xml', root: '', vercel: 'vercel.json' },\n];`);
})();

// 'Dec 1' at noon UTC, printed the way the script prints it.
const at = (day, time = '12:00:00') => `2026-${{ Nov: 11, Dec: 12 }[day.split(' ')[0]]}-${day.split(' ')[1].padStart(2, '0')}T${time}+00:00`;
const NOV1 = at('Nov 1'), DEC1 = at('Dec 1'), DEC2 = at('Dec 2'), DEC3 = at('Dec 3'), DEC4 = at('Dec 4'), DEC5 = at('Dec 5');

const page = (words, footer = 'one') => `<!doctype html>\n<html lang="en"><head><title>${words}</title></head>\n<body><main><h1>${words}</h1>\n` +
  '<p>A page with enough words on it that git can see a rename for what it is.</p>\n<p>One more line, the same on every page here.</p></main>\n' +
  `<!-- BRIDGE:FOOTER --><footer class="foot">Footer ${footer}</footer><!-- /BRIDGE:FOOTER -->\n</body></html>\n`;
const sitemap = (dates) => '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  Object.entries(dates).map(([p, d]) => `  <url>\n    <loc>https://${HOST}${p}</loc>\n${d ? `    <lastmod>${d}</lastmod>\n` : ''}  </url>\n`).join('') + '</urlset>\n';
const routes = (map, extra = {}) => JSON.stringify({ ...extra, rewrites: Object.entries(map).map(([source, destination]) => ({ source, destination })) }, null, 2) + '\n';

function repo(t, { hook = true } = {}) {
  const base = realpathSync(mkdtempSync(path.join(tmpdir(), 'stamp-')));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const script = path.join(base, 'stamp-sitemap.mjs');
  writeFileSync(script, SCRIPT);
  // A clean environment: no settings of this machine, and none of the GIT_* names a hook would leave behind.
  const env = { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_'))),
    GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_EDITOR: 'true', GIT_SEQUENCE_EDITOR: 'true', LC_ALL: 'C',
    GIT_AUTHOR_NAME: 'T', GIT_AUTHOR_EMAIL: 't@site.test', GIT_COMMITTER_NAME: 'T', GIT_COMMITTER_EMAIL: 't@site.test' };
  const open = (dir) => {
    const run = (cmd, args, more = {}, ok = true) => {
      const r = spawnSync(cmd, args, { cwd: dir, env: { ...env, ...more }, encoding: 'utf8' });
      if (ok) assert.equal(r.status, 0, `${cmd} ${args.join(' ')}\n${r.stdout}${r.stderr}`);
      return { code: r.status, out: r.stdout + r.stderr };
    };
    const dated = (d, authored = d) => ({ GIT_COMMITTER_DATE: d, GIT_AUTHOR_DATE: authored });
    const k = {
      dir, base,
      git: (args, d, authored) => run('git', args, d ? dated(d, authored) : {}).out.trim(),
      try: (args, d) => run('git', args, d ? dated(d) : {}, false),
      write: (files) => { for (const [f, text] of Object.entries(files)) { mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); writeFileSync(path.join(dir, f), text); } },
      read: (f) => readFileSync(path.join(dir, f), 'utf8'),
      // Write, stage and commit. `by: 'none'` commits past the hook, the way an API push or --no-verify does.
      commit: (d, files = {}, { by = 'hook', amend = false, authored } = {}) => {
        k.write(files);
        k.git(['add', '-A']);
        return k.git(['commit', '-q', '--allow-empty', ...(by === 'none' ? ['--no-verify'] : []), ...(amend ? ['--amend', '--no-edit'] : ['-m', `on ${d}`])], d, authored);
      },
      stamp: (...args) => run(process.execPath, [script, ...args], {}, false),
      date: (p, rev) => new RegExp(`<loc>https://${HOST}${p}</loc>(?:\\s*<lastmod>([^<]*)</lastmod>)?`).exec(rev ? k.git(['show', `${rev}:sitemap.xml`]) : k.read('sitemap.xml'))[1] ?? null,
      clone: (name, ...args) => { run('git', ['clone', '-q', ...args, `file://${dir}`, path.join(base, name)]); return open(path.join(base, name)); },
    };
    return k;
  };
  const dir = path.join(base, 'repo');
  mkdirSync(dir);
  const k = open(dir);
  k.git(['init', '-q', '-b', 'main']);
  if (hook) writeFileSync(path.join(dir, '.git/hooks/pre-commit'), `#!/bin/sh\nexec "${process.execPath}" "${script}" --hook\n`, { mode: 0o755 });
  return k;
}
const inStep = (k, ...args) => { const r = k.stamp('--check', ...args); assert.equal(r.code, 0, r.out); assert.match(r.out, /^IN STEP/m); return r.out; };
const drift = (k, ...args) => { const r = k.stamp('--check', ...args); assert.equal(r.code, 1, r.out); assert.match(r.out, /^DRIFT/m); return r.out; };
// The two modes that write must leave the sitemap exactly as it is.
const steady = (k, ...modes) => { const was = k.read('sitemap.xml'); for (const m of modes) { assert.equal(k.stamp(...m).code, 0); assert.equal(k.read('sitemap.xml'), was, `${m[0] ?? 'the plain run'} moved a date`); } };

// ---------------------------------------------------------------------------
// (a) a merge that stopped on a conflict
// ---------------------------------------------------------------------------
// main and side both start from one page dated Nov 1. `ours` and `theirs` are what each side then did to it.
function fork(t, { ours, theirs, oursOn = DEC5, theirsOn = DEC1 }) {
  const k = repo(t);
  k.commit(NOV1, { 'product/index.html': page('First words'), 'sitemap.xml': sitemap({ '/product/': null }), 'note.txt': 'a' });
  k.git(['branch', 'side']);
  k.commit(oursOn, ours);
  k.git(['checkout', '-q', 'side']);
  k.commit(theirsOn, theirs);
  k.git(['checkout', '-q', 'main']);
  return k;
}
// End the merge with these files and this date in the sitemap: what a person leaves behind after settling the conflict.
function settle(k, d, files, dates) {
  k.try(['merge', '--no-commit', '--no-ff', 'side'], d);
  k.commit(d, { ...files, 'sitemap.xml': sitemap(dates) });
}

test('merge: HEAD\'s words with the other side\'s footer keep HEAD\'s date, not the older incoming one', (t) => {
  const k = fork(t, { ours: { 'product/index.html': page('New words on main') }, theirs: { 'product/index.html': page('Side words', 'two') } });
  assert.equal(k.date('/product/', 'main'), DEC5); assert.equal(k.date('/product/', 'side'), DEC1);
  settle(k, at('Dec 6'), { 'product/index.html': page('New words on main', 'two') }, { '/product/': DEC1 });
  assert.equal(k.date('/product/', 'HEAD'), DEC5);
  assert.equal(k.git(['rev-list', '--count', '--merges', 'HEAD']), '1');
  inStep(k);
});
test('merge: the same when the other side only restamped the footer and never moved its date', (t) => {
  const k = fork(t, { ours: { 'product/index.html': page('New words on main') }, theirs: { 'product/index.html': page('First words', 'two') } });
  settle(k, at('Dec 6'), { 'product/index.html': page('New words on main', 'two') }, { '/product/': NOV1 });
  assert.equal(k.date('/product/', 'HEAD'), DEC5);
  inStep(k);
});
test('merge, the other direction: the other side\'s newer words keep the other side\'s date', (t) => {
  const k = fork(t, { ours: { 'product/index.html': page('First words', 'two') }, theirs: { 'product/index.html': page('Side words') }, oursOn: DEC1, theirsOn: DEC5 });
  settle(k, at('Dec 6'), { 'product/index.html': page('Side words', 'two') }, { '/product/': NOV1 });
  assert.equal(k.date('/product/', 'HEAD'), DEC5);
  inStep(k);
});
test('merge: when both sides hold the same words the date the person settled on stays', (t) => {
  const k = fork(t, { ours: { 'product/index.html': page('Same new words') }, theirs: { 'product/index.html': page('Same new words', 'two') } });
  settle(k, at('Dec 6'), { 'product/index.html': page('Same new words', 'two') }, { '/product/': DEC1 });
  assert.equal(k.date('/product/', 'HEAD'), DEC1);
  inStep(k);
});
test('merge: new words written while settling the conflict take the merge\'s date', (t) => {
  const k = fork(t, { ours: { 'product/index.html': page('Main words') }, theirs: { 'product/index.html': page('Side words', 'two') } });
  settle(k, at('Dec 6'), { 'product/index.html': page('Main and side words', 'two') }, { '/product/': DEC1 });
  assert.equal(k.date('/product/', 'HEAD'), at('Dec 6'));
  inStep(k);
});
test('merge: a branch that takes main\'s older page back keeps main\'s date, so the squash moves nothing on main', (t) => {
  const k = fork(t, { ours: { 'product/index.html': page('Main words') }, theirs: { 'product/index.html': page('Branch words') }, oursOn: DEC1, theirsOn: DEC5 });
  k.git(['checkout', '-q', 'side']);
  k.try(['merge', 'main'], at('Dec 6'));
  k.git(['checkout', '--theirs', '.']); k.git(['add', '-A']); k.git(['commit', '-q', '-m', 'main taken'], at('Dec 6'));
  assert.equal(k.date('/product/', 'HEAD'), DEC1);
  k.git(['checkout', '-q', 'main']); k.git(['merge', '-q', '--squash', 'side']); k.commit(at('Dec 7'), { 'note.txt': 'z' }, { by: 'none' });
  assert.equal(k.date('/product/', 'HEAD'), DEC1); inStep(k, '--exact');
});
test('merge: a URL only HEAD sent to another file keeps HEAD\'s date, though the other side has that file too', (t) => {
  const k = repo(t);
  k.commit(NOV1, { 'a.html': page('Page A'), 'b.html': page('Page B'), 'vercel.json': routes({ '/product': '/a.html' }), 'sitemap.xml': sitemap({ '/product': null }) });
  k.git(['branch', 'side']);
  k.commit(DEC5, { 'vercel.json': routes({ '/product': '/b.html' }) });
  k.git(['checkout', '-q', 'side']); k.commit(DEC1, { 'a.html': page('Page A, side') }); k.git(['checkout', '-q', 'main']);
  settle(k, at('Dec 6'), { 'a.html': page('Page A, side') }, { '/product': DEC1 });
  assert.equal(k.date('/product', 'HEAD'), DEC5);
  inStep(k);
});

// ---------------------------------------------------------------------------
// (b) a rewrite that sends a URL to another file
// ---------------------------------------------------------------------------
// /product is served from a.html (Nov 1). b.html was last edited on Dec 1.
function routed(t, b = page('Page B')) {
  const k = repo(t);
  k.commit(NOV1, { 'a.html': page('Page A'), 'vercel.json': routes({ '/product': '/a.html' }), 'sitemap.xml': sitemap({ '/product': null }) });
  k.commit(DEC1, { 'b.html': b });
  assert.equal(k.date('/product'), NOV1);
  return k;
}
const to = (file) => ({ 'vercel.json': routes(file ? { '/product': file } : {}) });

test('route: a URL sent to an older file with other words is dated by the switch, in every mode', (t) => {
  const k = routed(t);
  k.commit(DEC2, to('/b.html'));
  assert.equal(k.date('/product', 'HEAD'), DEC2);
  inStep(k); inStep(k, '--exact');
  steady(k, [], ['--content-dates']);
  assert.match(k.stamp(`--why=https://${HOST}/product`).out, new RegExp(`last content change ${DEC2.replace('+', '\\+')}[\\s\\S]*a\\.html`));
});
test('route: a switch committed without the hook reads as drift and is repaired to the day of the switch', (t) => {
  const k = routed(t);
  k.commit(DEC2, to('/b.html'), { by: 'none' });
  assert.equal(k.date('/product'), NOV1);
  drift(k); k.stamp(); assert.equal(k.date('/product'), DEC2); inStep(k, '--exact');
});
test('route: the file\'s own edit date, from before the URL served it, is out of step', (t) => {
  const k = routed(t);
  k.commit(DEC2, to('/b.html'));
  k.commit(DEC3, { 'sitemap.xml': sitemap({ '/product': DEC1 }) }, { by: 'none' });   // what the old repair wrote
  drift(k); k.stamp(); assert.equal(k.date('/product'), DEC2);
});
test('route: a URL sent to a file with the same words moves nothing', (t) => {
  const k = routed(t, page('Page A', 'two'));
  k.commit(DEC2, to('/b.html'));
  assert.equal(k.date('/product', 'HEAD'), NOV1);
  inStep(k); inStep(k, '--exact'); steady(k, [], ['--content-dates']);
});
test('route: a file renamed and re-pointed in one commit moves nothing', (t) => {
  const k = routed(t);
  k.git(['mv', 'a.html', 'c.html']);
  k.commit(DEC2, to('/c.html'));
  assert.equal(k.date('/product', 'HEAD'), NOV1);
  inStep(k); inStep(k, '--exact'); steady(k, [], ['--content-dates']);
});
test('route: an edit of the new file after the switch wins', (t) => {
  const k = routed(t);
  k.commit(DEC2, to('/b.html'));
  k.commit(DEC3, { 'b.html': page('Page B, edited') });
  assert.equal(k.date('/product', 'HEAD'), DEC3);
  k.commit(DEC4, { 'a.html': page('Page A, edited') });            // no longer served: moves nothing
  assert.equal(k.date('/product', 'HEAD'), DEC3);
  inStep(k); inStep(k, '--exact'); steady(k, [], ['--content-dates']);
});
test('route: an edit of the old file while the URL still served it is found after a same-words switch', (t) => {
  const k = routed(t, page('Page A, edited', 'two'));
  k.commit(DEC2, { 'a.html': page('Page A, edited') });
  k.commit(DEC3, to('/b.html'));
  assert.equal(k.date('/product', 'HEAD'), DEC2);
  inStep(k, '--exact'); steady(k, [], ['--content-dates']);
});
test('route: re-pointed again and again, then removed, then added back', (t) => {
  const k = routed(t);
  k.commit(DEC1, { 'product/index.html': page('The page in its own folder') });
  for (const [d, file] of [[DEC2, '/b.html'], [DEC3, '/a.html'], [DEC4, null], [DEC5, '/b.html']]) {
    k.commit(d, to(file));
    assert.equal(k.date('/product', 'HEAD'), d);
    inStep(k); inStep(k, '--exact'); steady(k, [], ['--content-dates']);
  }
  k.commit(at('Dec 6'), { 'vercel.json': routes({ '/product': '/b.html', '/other': '/a.html' }, { headers: [] }) });   // not about this URL
  assert.equal(k.date('/product', 'HEAD'), DEC5); inStep(k, '--exact');
});
test('route: the first rewrite of a URL that served nothing dates it', (t) => {
  const k = repo(t);
  k.commit(NOV1, { 'a.html': page('Page A'), 'vercel.json': routes({}) });
  k.commit(DEC2, { ...to('/a.html'), 'sitemap.xml': sitemap({ '/product': null }) });
  assert.equal(k.date('/product', 'HEAD'), DEC2);
  inStep(k); inStep(k, '--exact'); steady(k, [], ['--content-dates']);
});
test('route: a blank date is filled with the day of the switch', (t) => {
  const k = routed(t);
  k.commit(DEC2, { ...to('/b.html'), 'sitemap.xml': sitemap({ '/product': null }) }, { by: 'none' });
  k.commit(DEC3, { 'sitemap.xml': sitemap({ '/product': null }) + '\n' });
  assert.equal(k.date('/product', 'HEAD'), DEC2); inStep(k, '--exact');
});
test('route: rewrites that change and still name the same file are no switch', (t) => {
  const k = repo(t);
  k.commit(NOV1, { 'product/index.html': page('First words'), 'vercel.json': routes({}), 'sitemap.xml': sitemap({ '/product': null }) });
  k.git(['checkout', '-q', '-b', 'work']); k.commit(DEC1, { 'product/index.html': page('December words') });
  k.git(['checkout', '-q', 'main']); k.commit(DEC2, { 'vercel.json': routes({}, { cleanUrls: true }) });
  assert.equal(k.date('/product', 'HEAD'), NOV1); inStep(k, '--exact');
  k.git(['merge', '-q', '--squash', 'work']); k.git(['commit', '-q', '--no-verify', '-m', 'squash'], DEC3);
  assert.equal(k.date('/product', 'HEAD'), DEC1);                  // the hook's date on the branch is still in the window
  inStep(k); steady(k, []);
});
test('route: a vercel.json that does not parse deploys nothing, so it moves no date', (t) => {
  const k = repo(t);
  const good = (file) => ({ 'vercel.json': routes({ '/product': file }, { cleanUrls: true }) });
  k.commit(NOV1, { 'a.html': page('Page A'), 'b.html': page('Page B'), 'about.html': page('About'), ...good('/a.html'), 'sitemap.xml': sitemap({ '/product': null, '/about': null }) });
  k.commit(DEC1, { 'vercel.json': '{ "cleanUrls": true,\n<<<<<<< HEAD\n' }, { by: 'none' });
  k.commit(DEC2, good('/a.html'));                                 // put right again, with the hook on
  assert.equal(k.date('/product', 'HEAD'), NOV1); assert.equal(k.date('/about', 'HEAD'), NOV1);
  inStep(k, '--exact'); steady(k, [], ['--content-dates']);
  k.commit(DEC3, { 'vercel.json': '{' }, { by: 'none' }); k.commit(DEC4, good('/b.html'), { by: 'none' });
  drift(k); k.stamp(); assert.equal(k.date('/product'), DEC4); assert.equal(k.date('/about'), NOV1);   // a switch on the far side is still seen
});
test('route: a vercel.json that parses and still is no config deploys nothing either', (t) => {
  for (const bad of ['null', '[]', '"x"', '{"rewrites":{}}', '{"rewrites":[null]}', '{"rewrites":[{"source":"/product","destination":"/b.html","has":{}}]}', '{"rewrites":[{"source":"/product","destination":"/b.html","has":[null]}]}']) {
    const k = routed(t);
    k.commit(DEC2, { 'vercel.json': bad }, { by: 'none' });
    assert.match(k.stamp('--check').out, /1 <loc> cannot be mapped to a source file/, bad);   // on disk it is read the same way: an answer, never a crash
    k.commit(DEC3, to('/a.html'));                                 // put right again, with the hook on
    assert.equal(k.date('/product', 'HEAD'), NOV1, bad);
    inStep(k, '--exact'); steady(k, [], ['--content-dates']);
    k.commit(DEC4, { 'vercel.json': bad }, { by: 'none' }); k.commit(DEC5, to('/b.html'), { by: 'none' });
    drift(k); k.stamp(); assert.equal(k.date('/product'), DEC5, bad);                    // a switch on the far side is still seen
  }
});
test('route: a footer run over the new file on main does not outdate a switch made on a branch', (t) => {
  const squashed = (main) => {
    const k = routed(t);
    k.git(['checkout', '-q', '-b', 'work']); k.commit(DEC2, to('/b.html'));
    k.git(['checkout', '-q', 'main']); k.commit(DEC3, { 'b.html': main });
    k.git(['merge', '-q', '--squash', 'work']); k.git(['commit', '-q', '--no-verify', '-m', 'squash'], DEC4);
    assert.equal(k.date('/product', 'HEAD'), DEC2);
    return k;
  };
  const same = squashed(page('Page B', 'two')); inStep(same); steady(same, []);          // the words of b.html are still those of Dec 1
  const newer = squashed(page('Newer words')); drift(newer); newer.stamp(); assert.equal(newer.date('/product'), DEC4);
});
test('route: a switch that is not committed yet waits for the hook', (t) => {
  const k = routed(t);
  k.write(to('/b.html'));
  assert.match(inStep(k), /1 waiting for a commit/); steady(k, [], ['--content-dates']);
  k.write({ ...to('/c.html'), 'c.html': page('Page A', 'three') });                    // same words: nothing to wait for
  assert.doesNotMatch(inStep(k), /waiting for a commit/); steady(k, [], ['--content-dates']);
});
test('route: a shallow clone dates a switch it can see and never guesses one it cannot', (t) => {
  const k = routed(t);
  k.commit(DEC2, to('/b.html')); k.commit(DEC3, { 'note.txt': 'x' });
  const deep = k.clone('deep', '--depth=3');                       // Dec 1, Dec 2, Dec 3: the switch and the commit before it
  assert.match(inStep(deep, '--exact'), /IN STEP {2}1\/1/); steady(deep, [], ['--content-dates']);
  const edge = k.clone('edge', '--depth=2');                       // the switch is the edge itself
  assert.match(inStep(edge), /1 not verifiable in this shallow clone/); steady(edge, [], ['--content-dates']);
  const s = routed(t, page('Page A', 'two'));                      // same words before and after: the date is older than the clone
  s.commit(DEC2, to('/b.html'));
  const c = s.clone('same', '--depth=2');
  assert.match(inStep(c), /1 not verifiable in this shallow clone/); steady(c, [], ['--content-dates']);
});

// ---------------------------------------------------------------------------
// (c) amends, rebases, cherry-picks, squash merges
// ---------------------------------------------------------------------------
function dated(t) {                                               // one page, new words on Dec 1, stamped by the hook
  const k = repo(t);
  k.commit(NOV1, { 'product/index.html': page('First words'), 'sitemap.xml': sitemap({ '/product/': null }), 'note.txt': 'a' });
  k.commit(DEC1, { 'product/index.html': page('December words') });
  assert.equal(k.date('/product/'), DEC1);
  return k;
}
const authorOf = (k) => k.git(['log', '-1', '--format=%aI %cI']).replace(/Z/g, '+00:00');

test('amend: new words with the old author date and no hook are drift, and the repair moves the date', (t) => {
  const k = dated(t);
  k.commit(DEC2, { 'product/index.html': page('Amended words') }, { amend: true, by: 'none' });
  assert.equal(authorOf(k), `${DEC1} ${DEC2}`);
  drift(k); k.stamp(); assert.equal(k.date('/product/'), DEC2); inStep(k);
});
test('amend: the same for a page the amended commit created', (t) => {
  const k = repo(t);
  k.commit(DEC1, { 'product/index.html': page('First words'), 'sitemap.xml': sitemap({ '/product/': null }) });
  k.commit(DEC2, { 'product/index.html': page('Amended words') }, { amend: true, by: 'none' });
  drift(k); k.stamp(); assert.equal(k.date('/product/'), DEC2); inStep(k);
});
test('amend: with the hook on, new words take the date of the amend', (t) => {
  const k = dated(t);
  k.commit(DEC2, { 'product/index.html': page('Amended words') }, { amend: true });
  assert.equal(k.date('/product/', 'HEAD'), DEC2);
  inStep(k); inStep(k, '--exact'); steady(k, []);
});
test('amend: with the hook on, a URL sent to another file takes the date of the amend', (t) => {
  const k = routed(t);
  k.commit(DEC2, { 'note.txt': 'x' });
  k.commit(DEC3, to('/b.html'), { amend: true });                  // the parent holds b.html too, but the URL did not serve it there
  assert.equal(k.date('/product', 'HEAD'), DEC3);
  inStep(k); steady(k, []);
});
test('amend: a route switched in the amend, without the hook, is drift', (t) => {
  const k = repo(t);
  k.commit(NOV1, { 'a.html': page('Page A'), 'b.html': page('Page B'), 'vercel.json': routes({ '/product': '/a.html' }), 'sitemap.xml': sitemap({ '/product': null }) });
  k.commit(DEC1, { 'a.html': page('Page A, edited') });
  k.commit(DEC2, to('/b.html'), { amend: true, by: 'none' });      // the first version of this commit already held b.html
  drift(k); k.stamp(); assert.equal(k.date('/product'), DEC2); inStep(k);
});
test('amend: only the footer changed, so the date stays, and the old commit in the reflog proves it', (t) => {
  const k = dated(t);
  k.commit(DEC2, { 'product/index.html': page('December words', 'two') }, { amend: true });
  assert.equal(k.date('/product/', 'HEAD'), DEC1);
  assert.equal(authorOf(k), `${DEC1} ${DEC2}`);
  inStep(k); steady(k, []);
  k.commit(DEC3, { 'product/index.html': page('December words', 'three') }, { amend: true });
  inStep(k);
  drift(k, '--exact');                                             // --exact asks for the commit's own date
});
test('amend: a clone that never saw the old commit has no proof, and the repair writes the commit date', (t) => {
  const k = dated(t);
  k.commit(DEC2, { 'product/index.html': page('December words', 'two') }, { amend: true });
  const c = k.clone('fresh');
  drift(c); c.stamp(); assert.equal(c.date('/product/'), DEC2); inStep(c);
});
// The page changes on a branch on Dec 1 while main moves on; then the branch is rebased on Dec 3.
function branched(t, main) {
  const k = repo(t);
  k.commit(NOV1, { 'product/index.html': page('First words'), 'sitemap.xml': sitemap({ '/product/': null }), 'note.txt': 'a' });
  k.git(['checkout', '-q', '-b', 'work']);
  k.commit(DEC1, { 'product/index.html': page('December words') });
  k.git(['checkout', '-q', 'main']);
  k.commit(DEC2, main);
  k.git(['checkout', '-q', 'work']);
  return k;
}
test('rebase: the words are the same, so the date the hook wrote stays', (t) => {
  const k = branched(t, { 'note.txt': 'b' });
  k.git(['rebase', '-q', 'main'], DEC3);
  assert.equal(authorOf(k), `${DEC1} ${DEC3}`);
  assert.equal(k.date('/product/'), DEC1);
  inStep(k); steady(k, []);
});
test('rebase: still true when main restamped the footer of that page in between', (t) => {
  const k = branched(t, { 'product/index.html': page('First words', 'two') });
  k.git(['rebase', '-q', 'main'], DEC3);
  assert.match(k.read('product/index.html'), /December words[\s\S]*Footer two/);
  inStep(k); steady(k, []);
});
test('rebase: words changed while settling a conflict are drift', (t) => {
  const k = branched(t, { 'product/index.html': page('Main words') });
  k.try(['rebase', 'main'], DEC3);
  k.write({ 'product/index.html': page('December and main words'), 'sitemap.xml': sitemap({ '/product/': DEC1 }) });
  k.git(['add', '-A']); k.git(['rebase', '--continue'], DEC3);
  assert.equal(authorOf(k), `${DEC1} ${DEC3}`);
  drift(k); k.stamp(); assert.equal(k.date('/product/'), DEC3); inStep(k);
});
test('rebase: put back over newer words of main, the old date is drift: a date never runs backwards', (t) => {
  const k = branched(t, { 'product/index.html': page('Main words') });
  k.try(['rebase', 'main'], DEC3);
  k.write({ 'product/index.html': page('December words'), 'sitemap.xml': sitemap({ '/product/': DEC1 }) });
  k.git(['add', '-A']); k.git(['rebase', '--continue'], DEC3);
  assert.equal(k.date('/product/', 'main'), DEC2);
  drift(k); k.stamp(); assert.equal(k.date('/product/'), DEC3); inStep(k);
});
test('rebase: two edits of one page, rebased together and then once more, keep the date of the last one', (t) => {
  const k = branched(t, { 'note.txt': 'b' });
  k.commit(at('Dec 1', '13:00:00'), { 'product/index.html': page('Second December words') });
  k.git(['rebase', '-q', 'main'], DEC3);
  inStep(k); steady(k, []);
  k.git(['checkout', '-q', 'main']); k.commit(DEC4, { 'note.txt': 'c' }); k.git(['checkout', '-q', 'work']); k.git(['rebase', '-q', 'main'], DEC5);
  assert.equal(k.date('/product/', 'HEAD'), at('Dec 1', '13:00:00')); inStep(k); steady(k, []);
});
test('rebase: two commits folded into one keep the date of the words, and lose it when the words move on', (t) => {
  const k = dated(t);
  k.commit(DEC2, { 'product/index.html': page('Second try') });
  k.git(['reset', '-q', '--soft', 'HEAD~2']);
  k.git(['commit', '-q', '--no-verify', '-m', 'folded'], DEC3, DEC1);   // what fixup leaves: the first author date, the last words
  assert.equal(k.date('/product/', 'HEAD'), DEC2);
  inStep(k); steady(k, []);
  k.commit(DEC4, { 'product/index.html': page('Third try') }, { amend: true, by: 'none' });
  drift(k);
});
test('cherry-pick: the branch it came from proves the date', (t) => {
  const k = branched(t, { 'note.txt': 'b' });
  k.git(['checkout', '-q', 'main']); k.git(['cherry-pick', 'work'], DEC3);
  assert.equal(k.date('/product/'), DEC1);
  inStep(k); steady(k, []);
});
// These three run on the real clock: the hook has to tell a reused author date from the time of the commit it runs in.
const ago = (s) => new Date(Date.now() - s * 1000).toISOString().replace(/\.\d+Z$/, '+00:00');
test('amend: git dates an amend after the hook is done, so a stamp a moment older than the commit is in step', (t) => {
  const k = dated(t);
  writeFileSync(path.join(k.dir, '.git/hooks/pre-commit'), `#!/bin/sh\n"${process.execPath}" "${path.join(k.base, 'stamp-sitemap.mjs')}" --hook && sleep 2\n`, { mode: 0o755 });
  k.write({ 'product/index.html': page('Amended words') }); k.git(['add', '-A']); k.git(['commit', '-q', '--amend', '--no-edit']);
  assert.ok(Date.parse(k.date('/product/', 'HEAD')) < Date.parse(k.git(['log', '-1', '--format=%cI'])));
  inStep(k); steady(k, []);
  k.commit(new Date(Date.now() + 864e5).toISOString().slice(0, 19) + 'Z', { 'product/index.html': page('Amended words', 'two') }, { amend: true });
  inStep(k); steady(k, []);                                        // a day later, a new footer: the amend before it is the proof
});
test('cherry-pick: a conflict settled minutes later is dated by the hook\'s clock, not by the old author date', (t) => {
  const k = repo(t);
  k.commit(NOV1, { 'product/index.html': page('First words'), 'sitemap.xml': sitemap({ '/product/': null }) });
  k.git(['checkout', '-q', '-b', 'work']); k.commit(ago(100), { 'product/index.html': page('Branch words') });
  k.git(['checkout', '-q', 'main']); k.commit(ago(60), { 'product/index.html': page('Main words') });
  assert.equal(k.try(['cherry-pick', 'work']).code, 1);
  k.write({ 'product/index.html': page('Branch and main words'), 'sitemap.xml': sitemap({ '/product/': k.date('/product/', 'work') }) });
  k.git(['add', '-A']); k.git(['cherry-pick', '--continue']);
  assert.notEqual(k.date('/product/', 'HEAD'), k.date('/product/', 'work'));
  inStep(k); steady(k, []);
});
test('undo and redo: new words under the author date of ORIG_HEAD are dated by the hook\'s clock', (t) => {
  const k = repo(t);
  k.commit(NOV1, { 'product/index.html': page('First words'), 'sitemap.xml': sitemap({ '/product/': null }) });
  k.commit(ago(90), { 'product/index.html': page('Second words') });
  k.git(['reset', '-q', '--soft', 'HEAD~1']);
  k.write({ 'product/index.html': page('Third words') }); k.git(['add', '-A']); k.git(['commit', '-q', '-C', 'ORIG_HEAD']);
  assert.notEqual(k.date('/product/', 'HEAD'), k.date('/product/', 'ORIG_HEAD'));
  inStep(k); steady(k, []);
});
test('revert, rebased later: the old words bring back an old date, and that is drift', (t) => {
  const k = dated(t);
  k.commit(DEC2, { 'product/index.html': page('Second try') });
  k.git(['revert', '--no-edit', 'HEAD'], DEC4, DEC3);
  assert.equal(k.date('/product/'), DEC1);
  k.git(['commit', '-q', '--amend', '--no-edit', '--no-verify'], DEC5);
  drift(k); k.stamp(); assert.equal(k.date('/product/'), DEC5);
});
test('plain commit without the hook is drift', (t) => {
  const k = dated(t);
  k.commit(DEC3, { 'product/index.html': page('Later words') }, { by: 'none' });
  assert.equal(k.date('/product/'), DEC1);
  drift(k); k.stamp(); assert.equal(k.date('/product/'), DEC3); inStep(k);
});
test('squash merge on the host: the branch\'s hook date is in step, also in a clone without the branch', (t) => {
  const k = branched(t, { 'note.txt': 'b' });
  k.git(['checkout', '-q', 'main']);
  k.git(['merge', '-q', '--squash', 'work']);
  // The host writes one moment in two time zones: the author's and UTC.
  k.git(['commit', '-q', '--no-verify', '-m', 'squash'], DEC3, '2026-12-03T06:00:00-06:00');
  assert.equal(k.date('/product/', 'HEAD'), DEC1);
  inStep(k); steady(k, []);
  k.git(['branch', '-q', '-D', 'work']);
  const c = k.clone('fresh'); inStep(c); steady(c, []);
});
