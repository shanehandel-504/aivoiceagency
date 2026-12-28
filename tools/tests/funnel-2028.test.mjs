// tools/tests/funnel-2028.test.mjs · Dec 28 2026 · the 2028 homepage upgrade: the moving dashboard card, the Ask Chirp box, the recording
// slots, aivoiceagency.ai/solar and the hidden preview pages. No network, no browser, $0.   node --test tools/tests/funnel-2028.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), AIC = path.resolve(process.env.AIC || path.join(ROOT, '../aichauffeur')), HAS = fs.existsSync(path.join(AIC, 'assets/js/dash-2028.js'));
const read = (f, r = ROOT) => fs.readFileSync(path.join(r, f), 'utf8').replace(/\r\n/g, '\n'), D = createRequire(import.meta.url)(path.join(ROOT, 'assets/js/dash-2028.js'));
const HOMES = [['ava', ROOT, 'index.html'], ['ai100x', ROOT, 'ai100x/index.html'], ...(HAS ? [['aic', AIC, 'index.html']] : [])], CARDS = [...HOMES, ...(HAS ? [['aic', AIC, 'dashboard/index.html']] : [])];
const card = h => { const m = h.match(/<!-- dash-2028:start[\s\S]*?<!-- dash-2028:end -->/g) || []; assert.equal(m.length, 1); return m[0]; }, text = h => h.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('dashboard · booked money goes up once a priced booking, and nothing else adds money', () => {
  for (const [brand, x] of Object.entries(D.DAYS)) {
    let was = 0;
    x.day.forEach((e, i) => { const now = D.count(x.day, i + 1).money; assert.equal(now - was, e.k === 'job' && e.usd > 0 ? e.usd : 0, brand + ' ' + e.id); was = now; if (e.k !== 'job') assert.equal(e.usd, 0, e.id); });
    const twice = x.day.flatMap(e => [e, e, { ...e }]); assert.deepEqual(D.count(twice, twice.length), D.count(x.day, x.day.length), brand + ': the same booking sent again adds nothing');
    assert.ok(x.day.some(e => e.k === 'message') && x.day.some(e => e.k === 'transfer') && x.day.some(e => e.k === 'asked')); assert.equal(new Set(x.day.map(e => e.id)).size, x.day.length);
  }
});
test('dashboard · the label, the words and no price of ours, on every page that carries it', () => {
  const T = { ava: 'While you were on the job', aic: 'While your wheels were turning', ai100x: 'While all your locations were busy' };
  for (const [brand, root, file] of CARDS) {
    const c = card(read(file, root)), t = text(c); assert.match(t, /Example day · Made-up calls and amounts/); assert.ok(t.includes(T[brand]), file); assert.match(t, /Custom dashboard option · Example only/); assert.match(t, /What callers hear right now/);
    assert.match(t, /Your dashboard comes with your phone service — see your calls, play recordings, read what was said, and check talk time\./); assert.doesNotMatch(c, /\$\s?(?:497|250|200)\b|per minute|<video|<form/i); if (brand === 'aic') assert.doesNotMatch(t, /\bCRM\b|\bdesk\b/i);
    assert.equal((c.match(/data-xp="M-S10" hidden/g) || []).length, 1); assert.equal(read(file, root).split('id="dashboards"').length, 2, file + ' has one dashboards place');
  }
});
test('dashboard · homepages: one price card, then the dashboard, then Ask Chirp', () => {
  for (const [brand, root, file] of HOMES) { const h = read(file, root), at = ['data-ava-price-card="1"', 'id="dashboards"', 'id="ask-band"'].map(x => h.indexOf(x)); assert.ok(at[0] > 0 && at[0] < at[1] && at[1] < at[2], brand + ' ' + at); assert.equal(h.split('data-ava-price-card="1"').length, 2); assert.match(h, /id="start"/); }
});
test('dashboard · one timer, no speed-up, and the three copies are the same file', () => {
  const s = read('assets/js/dash-2028.js'), code = s.replace(/\/\*[\s\S]*?\*\//g, ''); assert.equal((code.match(/timer = setTimeout\(/g) || []).length, 1, 'one timer moves the day'); assert.doesNotMatch(code, /setInterval\(/); assert.doesNotMatch(code, /requestAnimationFrame|fetch\(|sendBeacon|getUserMedia|localStorage|sessionStorage/); assert.match(code, /prefers-reduced-motion/);
  for (const f of ['assets/js/dash-2028.js', 'assets/css/dash-2028.css']) { assert.equal(read('ai100x/' + f), read(f)); if (HAS) assert.equal(read(f, AIC), read(f)); }
});
test('ask chirp · the headline on every page, five owner examples of four short steps, and nothing that sends by itself', () => {
  for (const [root, dir] of [[ROOT, 'assets/ask-band/'], [ROOT, 'ai100x/assets/ask-band/'], ...(HAS ? [[AIC, 'assets/ask-band/']] : [])]) {
    const data = new Function('window', read(dir + 'future-data.js', root) + '\nreturn window.futureData;')({});
    for (const b of ['ava', 'ai100x', 'aic'].filter(b => data[b])) { const c = data[b]; assert.equal(c.h, 'Have any questions? Ask Chirp.'); assert.equal(c.ex.length, 5); for (const e of c.ex) { assert.equal(e.length, 5); assert.doesNotMatch(e.join(' '), /\$|\bAPI\b|Notion|Google Doc|upload/i); } }
    const code = read(dir + 'future-console.js', root); assert.doesNotMatch(code, /type: 'file'/); assert.match(code, /webkitSpeechRecognition/);
  }
  for (const [, root, file] of CARDS) { const h = read(file, root); assert.match(h, /id="ask-band"[^>]*data-future-band/, file); assert.doesNotMatch(text(h), /\bAsk AI\b/, file); }
});
test('recording slots · one list, and a slot with no approved recording shows nothing', () => {
  const x = JSON.parse(read('tools/v4-audio-slots.json')).explainers.slots, on = {};
  for (const [id, s] of Object.entries(x)) for (const [b, y] of Object.entries(s.brands)) if (y.src) { assert.ok(y.len > 0 && y.words, id); (on[id] = on[id] || {})[b] = { l: y.len, s: y.src, t: s.title }; }
  for (const [r, d] of [[ROOT, ''], [ROOT, 'ai100x/'], ...(HAS ? [[AIC, '']] : [])]) assert.deepEqual(JSON.parse(read(d + 'assets/js/push-talk-2027.js', r).match(/\/\*xp:start\*\/([\s\S]*?)\/\*xp:end\*\//)[1]), on);
  for (const [, root, file] of HOMES) assert.equal((read(file, root).match(/data-xp="M-S02" hidden/g) || []).length, 1, file);
});
test('solar · in the sitemap once, loads Push to talk, and both pages link to it', () => {
  assert.equal(read('sitemap.xml').split('<loc>https://aivoiceagency.ai/solar</loc>').length, 2); const h = read('solar/index.html'); assert.match(h, /<link rel="canonical" href="https:\/\/aivoiceagency\.ai\/solar">/); assert.match(h, /push-talk-2027\.js/); assert.match(h, /data-pt-go/); assert.doesNotMatch(h, /noindex/); assert.match(h, /data-xp="M-S07"/);
  for (const f of ['home-services/index.html', 'tools/solar-roofing-5-second-lead-callback/index.html']) assert.match(read(f), /href="\/solar"/, f); assert.match(read('tools/gate-pages.mjs'), /'\/solar\/index\.html'/);
});
test('previews · /preview-master-2028/ is the homepage with a hidden head, out of every sitemap and llms file', () => {
  for (const [, root, file] of HOMES) { const dir = path.dirname(file), p = path.join(dir, 'preview-master-2028/index.html'), h = read(p, root); assert.match(h, /<meta name="robots" content="noindex, nofollow, noarchive">/); assert.doesNotMatch(h, /rel="canonical"|property="og:|tracking\.js/); assert.equal(h.slice(h.indexOf('<body')), read(file, root).slice(read(file, root).indexOf('<body')));
    for (const f of ['sitemap.xml', 'llms.txt', 'llms-full.txt']) assert.ok(!read(path.join(dir, f), root).includes('preview-master-2028'), f); assert.match(read(path.join(dir, 'vercel.json'), root), /preview-master-2028\(\/\.\*\)\?[\s\S]{0,120}noindex, nofollow, noarchive/); }
});
test('only the live voice says calls are recorded: no printed notice in the panel or on the homepages (Shane, Dec 28 2026)', () => {
  const rx = /calls? (?:are|is|may be) recorded|may be recorded|recorded line|recorded and transcribed/i;
  for (const [r, d] of [[ROOT, ''], [ROOT, 'ai100x/'], ...(HAS ? [[AIC, '']] : [])]) for (const f of ['push-talk-2027.js', 'ava-awakens-2027.js', 'living-widget-2027.js', 'tap-talk-2027.js', 'dash-2028.js']) assert.doesNotMatch(read(d + 'assets/js/' + f, r).replace(/\/\*[\s\S]*?\*\//g, ''), rx, d + f);
  for (const [, root, file] of HOMES) assert.doesNotMatch(text(read(file, root)).replace(/on a recorded line/g, ''), rx, file);
});
