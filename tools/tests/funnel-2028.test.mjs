// tools/tests/funnel-2028.test.mjs · Dec 28 2026 · the 2028 homepage upgrade: the moving dashboard card, the Ask Chirp box, the recording
// slots, aivoiceagency.ai/solar and the hidden preview pages. No network, no browser, $0.   node --test tools/tests/funnel-2028.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
import { createRequire } from 'node:module'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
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
test('dashboard · a canceled booking takes its money back once, and a moved one changes no number', () => {
  const day = [{ id: 'a', k: 'job', usd: 485, calls: 1 }, { id: 'b', k: 'job', usd: 210, calls: 1 }, { id: 'c', k: 'move', of: 'a', usd: 0, calls: 1 }, { id: 'd', k: 'cancel', of: 'b', usd: 0, calls: 1 }], n = i => D.count(day, i);
  assert.deepEqual([1, 2, 3, 4].map(i => [n(i).money, n(i).booked]), [[485, 1], [695, 2], [695, 2], [485, 1]]);
  const again = [...day, { ...day[3] }, { id: 'e', k: 'cancel', of: 'b', usd: 0 }, { id: 'f', k: 'cancel', of: 'zz', usd: 0 }]; assert.deepEqual([D.count(again, 7).money, D.count(again, 7).booked], [485, 1], 'the same cancel twice, or a cancel of nothing, takes nothing');
});
test('dashboard · the label, the words and no price of ours, on every page that carries it', () => {
  const T = { ava: 'While you were on the job', aic: 'While your wheels were turning', ai100x: 'While all your locations were busy' };
  for (const [brand, root, file] of CARDS) {
    const c = card(read(file, root)), t = text(c); assert.match(t, /Example day · Made-up calls and amounts/); assert.ok(t.includes(T[brand]), file); assert.match(t, /Custom dashboard option · Example only/); assert.match(t, /What callers would hear \(example only\)/); assert.doesNotMatch(t, /right now/);
    assert.match(t, /Your System Dashboard is included — your control center to see every call, play recordings, read transcripts, and track your live talk-time meter and monthly usage\./); { const h = text(read(file, root)).replace(/&amp;/g, '&'); assert.match(h, /Need one screen to run your whole operation\? We build custom dashboards around your business — update daily prices and specials, manage voice lines and schedules, track booked-job value,/, file); assert.match(h, /Custom company, department & wall-screen dashboards/i, file); assert.doesNotMatch(h, /Basic Dashboard|included free|dashboard is included free|Your dashboard is included/i, file + ': no free word on a dashboard (Shane, Dec 28 2026)'); } assert.doesNotMatch(t, /custom build/i); assert.doesNotMatch(c, /\$\s?(?:497|250|200)\b|per minute|<video|<form/i); if (brand === 'aic') assert.doesNotMatch(t, /\bCRM\b|\bdesk\b/i);
    for (const id of ['M-S10', 'M-S03']) { const seat = c.match(new RegExp('data-xp="' + id + '"( hidden)?', 'g')) || []; assert.equal(seat.length, 1, file + ' ' + id); assert.doesNotMatch(seat[0], /hidden/, 'the approved recording is in its place'); } assert.equal(read(file, root).split('id="dashboards"').length, 2, file + ' has one dashboards place');
  }
});
test('dashboard · homepages: one price card, then the dashboard, then Ask Chirp', () => {
  for (const [brand, root, file] of HOMES) { const h = read(file, root), at = ['data-ava-price-card="1"', 'id="dashboards"', 'id="ask-band"'].map(x => h.indexOf(x)); assert.ok(at[0] > 0 && at[0] < at[1] && at[1] < at[2], brand + ' ' + at); assert.equal(h.split('data-ava-price-card="1"').length, 2); assert.match(h, /id="start"/); }
});
test('dashboard · one timer, no speed-up, and the three copies are the same file', () => {
  const s = read('assets/js/dash-2028.js'), code = s.replace(/\/\*[\s\S]*?\*\//g, ''); assert.equal((code.match(/timer = setTimeout\(/g) || []).length, 1, 'one timer moves the day'); assert.doesNotMatch(code, /setInterval\(/); assert.doesNotMatch(code, /requestAnimationFrame|fetch\(|sendBeacon|getUserMedia|localStorage|sessionStorage/); assert.match(code, /prefers-reduced-motion/);
  for (const f of ['assets/js/dash-2028.js', 'assets/css/dash-2028.css']) { assert.equal(read('ai100x/' + f), read(f)); if (HAS) assert.equal(read(f, AIC), read(f)); }
});
test('ask chirp · the headline on every page, five owner examples of four short steps and one question with its own answer, and nothing that sends by itself', () => {
  const T5 = { ava: ['Answer my missed calls', 'Call my consented ad leads back', 'Book jobs on my calendar', 'Change my prices & specials any day', 'Will it work with my phone number & software?'],
    aic: ['Quote my rate sheet & book more rides', 'Cover nights, weekends & busy rushes', 'Capture charter, freight & shuttle details', 'Change my rates & specials any day', 'Will it work with my phone number & reservation software?'],
    ai100x: ['Answer every location in its own name', 'Call back consented ad leads fast', 'Route overflow to open branches', 'Update prices & specials across locations', 'Will it work with all our numbers & software?'] };
  for (const [root, dir] of [[ROOT, 'assets/ask-band/'], [ROOT, 'ai100x/assets/ask-band/'], ...(HAS ? [[AIC, 'assets/ask-band/']] : [])]) {
    const M = createRequire(import.meta.url)(path.join(root, dir, 'future-match.js')).build(JSON.parse(read(dir + 'brain.json', root)));
    const data = new Function('window', read(dir + 'future-data.js', root) + '\nreturn window.futureData;')({});
    for (const b of ['ava', 'ai100x', 'aic'].filter(b => data[b])) { const c = data[b]; assert.equal(c.h, 'Have any questions? Ask Chirp.'); assert.deepEqual(c.ex.map(e => e[0]), T5[b]); for (const e of c.ex) { assert.equal(e.length, 6); assert.doesNotMatch(e.join(' '), /\$|\bAPI\b|Notion|Google Doc|upload|night dispatch/i); const r = M.answer(e[5], b); assert.match(r.id || '', /^chirp-/, e[5]); assert.ok(r.door, e[5] + ' ends with Push to talk and Book'); } }
    const code = read(dir + 'future-console.js', root); assert.doesNotMatch(code, /type: 'file'/); assert.match(code, /webkitSpeechRecognition/); assert.match(code, /input\.value !== filled/, 'an example never writes over typed words'); for (const ev of ['push_talk_example', 'tel_tap_example', 'book_click_example']) assert.ok(code.includes(ev), ev);
  }
  for (const [, root, file] of CARDS) { const h = read(file, root); assert.match(h, /id="ask-band"[^>]*data-future-band/, file); assert.doesNotMatch(text(h), /\bAsk AI\b/, file); }
});
test('recording slots · one list, and a slot with no approved recording shows nothing', () => {
  const x = JSON.parse(read('tools/v4-audio-slots.json')).explainers.slots, on = {};
  for (const [id, s] of Object.entries(x)) for (const [b, y] of Object.entries(s.brands)) if (y.src) { assert.ok(y.len > 0 && y.words, id); (on[id] = on[id] || {})[b] = { l: y.len, s: y.src, t: s.title, ...(id === 'M-S04' ? { w: y.words } : {}) }; for (const x of ['.m4a', '.mp3']) assert.ok(fs.existsSync(path.join(b === 'aic' ? AIC : ROOT, b === 'ai100x' ? 'ai100x' : '', y.src + x)) || (b === 'aic' && !HAS), id + ' ' + b + x); }
  for (const [r, d] of [[ROOT, ''], [ROOT, 'ai100x/'], ...(HAS ? [[AIC, '']] : [])]) assert.deepEqual(JSON.parse(read(d + 'assets/js/push-talk-2027.js', r).match(/\/\*xp:start\*\/([\s\S]*?)\/\*xp:end\*\//)[1]), on);
  for (const [, root, file] of HOMES) { const h = read(file, root), seat = h.match(/data-xp="M-S02"( hidden)?/g) || []; assert.equal(seat.length, 1, file); assert.doesNotMatch(seat[0], /hidden/, file); assert.doesNotMatch(text(h), /Scripted call example|Let[’']s Chat/, file + ': the old players are put away'); }
});
test('solar · in the sitemap once, loads Push to talk, and both pages link to it', () => {
  assert.equal(read('sitemap.xml').split('<loc>https://aivoiceagency.ai/solar</loc>').length, 2); const h = read('solar/index.html'); assert.match(h, /<link rel="canonical" href="https:\/\/aivoiceagency\.ai\/solar">/); assert.match(h, /push-talk-2027\.js/); assert.match(h, /data-pt-go/); assert.doesNotMatch(h, /noindex/); assert.match(h, /data-xp="M-S07"/);
  for (const f of ['home-services/index.html', 'tools/solar-roofing-5-second-lead-callback/index.html']) assert.match(read(f), /href="\/solar"/, f); assert.match(read('tools/gate-pages.mjs'), /'\/solar\/index\.html'/);
});
test('footer · the same four rows on every page, every link in the first HTML, closed drawer, and one family line', () => {
  const L = JSON.parse(read('tools/envelope-footer.json')), done = spawnSync('python3', [path.join(ROOT, 'tools/envelope_footer.py'), ...(HAS ? ['--aic', AIC] : [])], { encoding: 'utf8' }); if (HAS) assert.equal(done.status, 0, done.stdout + done.stderr);
  for (const [, root, file] of [...CARDS, ['ava', ROOT, 'pricing/index.html'], ['ava', ROOT, 'solar/index.html'], ['ai100x', ROOT, 'ai100x/future-of-ai/index.html'], ...(HAS ? [['aic', AIC, 'pricing/index.html']] : [])]) {
    const h = read(file, root), f = h.match(/<footer\b[\s\S]*?<\/footer>/g) || []; assert.equal(f.length, 1, file); const t = text(f[0]);
    assert.equal(t.split('Explore All Pages +').length, 2, file); assert.doesNotMatch(f[0], /<details[^>]*\bopen\b/, file); assert.doesNotMatch(f[0].slice(0, f[0].indexOf('<details')), /<ul/, file + ': no open link block'); assert.match(t, /Pricing[\s\S]*Privacy[\s\S]*Terms[\s\S]*SMS Policy/, file); assert.match(f[0], /SMS Policy<\/a><span class="[ce]f-pm" data-lw-pause>/, file + ': the seat of the Pause motion switch'); assert.match(t, /Book Your Discovery Call/, file); assert.match(t, /are trademarks of|is a trademark of/, file);
    assert.equal((f[0].match(/class="fam"/g) || []).length, 1, file); for (const s of ['aivoiceagency.ai', 'aichauffeur.ai', 'ai100x.ai']) assert.ok(t.includes(s), file + ' ' + s); assert.doesNotMatch(t, /5-Second Lead Callback|\$/i, file); assert.doesNotMatch(f[0], /<script/i, file); assert.ok((f[0].match(/<a\b/g) || []).length > 25, file);
  }
  assert.ok(Object.keys(L).length >= 3);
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
