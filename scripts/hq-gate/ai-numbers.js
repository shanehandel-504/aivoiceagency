// Pulse · AI search numbers gate (Dec 22 2026). Local, $0, no outside calls. Own server on port 8768.
//   node scripts/hq-gate/ai-numbers.js      prints JSON, PNGs in scripts/hq-gate/shots (or OUT), exits 1 on any fail
// Proves: a figure shows only when its row has the day it was read AND its date range, a missing read says so in words, the rows of the
// real snapshot show exactly what api/_hq/config.js holds, nothing is served signed out, and the card fits at 360, 390 and 1440.
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..'), PORT = 8768, OUT = process.env.OUT || path.join(__dirname, 'shots');
const fails = [], ok = (n, c, got) => { if (!c) fails.push(n + (got === undefined ? '' : ' · got ' + JSON.stringify(got))); };
const MADE_UP = [{ key: 'google', name: 'Gate search', source: 'Gate console', rows: [
  { key: 'a', name: 'Good row', read: 'Jan 2 2030', range: 'Jan 1 to Jan 2 2030', figs: [['Clicks', 0], ['Views', 1234567], ['Pages shown', 7]], note: 'Gate note.', top: '/gate-page-with-a-long-name/ · /another-gate-page/' },
  { key: 'b', name: 'No read day', range: 'Jan 1 to Jan 2 2030', figs: [['Clicks', 4441]] },
  { key: 'c', name: 'No date range', read: 'Jan 2 2030', figs: [['Clicks', 4442]] },
  { key: 'd', name: 'A word for a number', read: 'Jan 2 2030', range: 'Jan 1 to Jan 2 2030', figs: [['Clicks', 'about 4443']] },
  { key: 'e', name: 'Not read', why: 'Gate says why.' },
  { key: 'f', name: 'Read, no data', read: 'Jan 2 2030', range: 'Jan 1 to Jan 2 2030', none: 'Gate had no data.', figs: [['Clicks', 4444]] }] }];
const read = () => [...document.querySelectorAll('#pz-ai .airow')].map(r => ({ name: r.querySelector('b').textContent, pill: r.querySelector('.pill').textContent,
  figs: [...r.querySelectorAll('.figs div')].map(d => [d.querySelector('span').textContent, d.querySelector('strong').textContent]), text: r.innerText }));
(async () => {
  const hq = require(ROOT + '/api/_hq/index.js'), cfg = require(ROOT + '/api/_hq/config.js'), REAL = cfg.aiSearch;
  process.env.HQ_PASSCODE_HASH = hq.hashFor('246810');
  hq._fetch = async () => ({ ok: true, status: 200, json: async () => ({}) }); hq._cert = async () => ({ days: 60, until: '2027-02-26', trusted: true });
  const T = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.json': 'application/json' };
  const srv = http.createServer((q, s) => {
    const u = new URL(q.url, 'http://x');
    if (u.pathname === '/api/hq') { q.query = Object.assign({ fn: 'hq' }, Object.fromEntries(u.searchParams)); return require(ROOT + '/api/analytics.js')(q, s); }
    let f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT)) { s.statusCode = 403; return s.end(); }
    if (u.pathname.endsWith('/')) f = path.join(f, 'index.html');
    fs.readFile(f, (e, b) => { if (e) { s.statusCode = 404; return s.end(); } s.setHeader('Content-Type', T[path.extname(f)] || 'application/octet-stream'); s.end(b); });
  });
  await new Promise(r => srv.listen(PORT, r));
  const base = 'http://localhost:' + PORT, res = {};
  const out = await fetch(base + '/api/hq?op=boot'), body = await out.text(); ok('signed out boot is refused with no numbers', body === '{"ok":false,"reason":"locked"}', body);
  const pub = ['index.html', 'hq-app.js', 'hq-recorder.js', 'hq-app.css', 'sw.js'].map(f => fs.readFileSync(path.join(ROOT, 'hq', f), 'utf8')).join('\n');
  REAL.forEach(s => s.rows.forEach(r => { [r.top, r.none, / to /.test(r.range) && r.range].filter(Boolean).forEach(x => ok('public files hold no snapshot: ' + r.name, !pub.includes(x), x)); }));
  const b = await require('playwright').chromium.launch();
  for (const [size, w, h, mob] of [['360', 360, 800, true], ['390', 390, 844, true], ['1440', 1440, 900, false]]) for (const [set, rows] of [['real', REAL], ['made-up', MADE_UP]]) {
    cfg.aiSearch = rows; const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob, deviceScaleFactor: 2, serviceWorkers: 'block' }), p = await c.newPage(), errs = [];
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push(e.message));
    await p.goto(base + '/hq/', { waitUntil: 'networkidle' }); const n = errs.length;
    for (const d of '246810') await p.locator(`#pad [data-k="${d}"]`).click(); await p.locator('#pad-go').click();
    await p.waitForSelector('#pz-ai .airow', { timeout: 8000 }); await p.waitForTimeout(500);
    const got = await p.evaluate(read), id = size + ' ' + set, flat = rows.flatMap(s => s.rows);
    ok(id + ' one block per row', got.length === flat.length, got.length);
    flat.forEach((r, i) => { const g = got[i] || { figs: [], text: '' }, good = !!(r.read && r.range && !r.none && r.figs && r.figs.every(f => typeof f[1] === 'number'));
      if (good) ok(id + ' ' + r.name + ' shows its figures, read day and range', JSON.stringify(g.figs) === JSON.stringify(r.figs.map(f => [f[0], f[1].toLocaleString('en-US')])) && g.pill === 'Read ' + r.read && g.text.includes(r.range), g);
      else ok(id + ' ' + r.name + ' shows no figure', !g.figs.length && g.pill === (r.none ? 'Read ' + r.read : 'Not read yet') && !/444\d/.test(g.text) && g.text.includes(r.none ? r.range + '. ' + r.none : r.why || 'The numbers show here after the next read.'), g); });
    const fit = await p.evaluate(() => ({ side: document.documentElement.scrollWidth > innerWidth, out: [...document.querySelectorAll('#pz-ai *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1 || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').length }));
    ok(id + ' fits', !fit.side && !fit.out, fit); ok(id + ' no page errors', errs.length === n, errs.slice(n));
    await p.locator('#pz-ai').screenshot({ path: path.join(OUT, `ai-numbers-${size}-${set}.png`) }); res[id] = got.map(g => g.name + ' · ' + g.pill + ' · ' + g.figs.map(f => f.join(' ')).join(', ')); await c.close();
  }
  await b.close(); srv.close(); console.log(JSON.stringify({ res, fails }, null, 1)); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error('GATE CRASH', e); process.exit(1); });
