// Closer cashier + Scope of Work v3 gate (BOX-018, Dec 22 2026). Local, $0, no outside calls, made-up values only. Own server on port 8767.
//   node scripts/hq-gate/closer-scope.js           prints JSON, PNGs and PDFs in scripts/hq-gate/shots, exits 1 on any fail
// Live, signed out:  BASE=https://aivoiceagency.ai node scripts/hq-gate/closer-scope.js --signed-out
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..'), PORT = 8767, OUT = process.env.OUT || path.join(__dirname, 'shots');
const fails = [], ok = (n, c, got) => { if (!c) fails.push(n + (got === undefined ? '' : ' · got ' + JSON.stringify(got))); };
const FIX = { floors: { trade: { min: 7, band: 'gate trade band' }, fleet: { min: 9, band: 'gate fleet band' }, fleetBrand: 'AI Chauffeur' },
  status: { asOf: 'gate day', s: 'warn', label: 'GATE LABEL', title: 'Gate cashier', lead: 'Gate lead line.', rows: [{ s: 'ok', t: 'Gate row one', d: 'Fine.' }, { s: 'warn', t: 'Gate row two', d: 'Waiting.' }],
    lists: [{ t: 'Gate steps', steps: ['Step one.', 'Step two.'], links: [['Open gate', 'https://example.com/']] }] } };
const FILL = { legal: 'Example Holdings of the North Shore LLC', client: 'Example Limousine and Charter of Greater Springfield', signer: 'Pat Example-Longname, Owner and General Manager', email: 'pat.example.longname@example-limousine.example',
  cell: '555-010-0100', address: '12345 North Example Boulevard, Suite 200, Springfield, WI 53000', lines: '555-010-0101, 555-010-0102 and 555-010-0103', calls: 'new trips, quotes, airport pickups, changes, hours and lost items',
  booking: 'the reservation and dispatch software they run today', tnum: '555-010-0104', tback: '555-010-0105', setup: '1500', rate: '8', alert: '600', extra: 'one extra test day before go-live, and the overnight line goes first' };
const PAGE_PX = (11 - 0.9) * 96;
const pages = b => (b.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

async function signedOut(base) {
  const out = {};
  for (const [n, o] of [['none', {}], ['junk', { headers: { Authorization: 'Bearer junk.junk' } }], ['post', { method: 'POST', body: '{}' }]]) {
    const r = await fetch(base + '/api/hq?op=closer-scope', o), t = await r.text(); out[n] = { status: r.status, body: t };
    ok('signed out ' + n + ' is 401 and empty', r.status === 401 && t === '{"ok":false,"reason":"locked"}', out[n]);
  }
  return out;
}
(async () => {
  if (process.argv.includes('--signed-out')) { console.log(JSON.stringify({ out: await signedOut(process.env.BASE), fails }, null, 1)); process.exit(fails.length ? 1 : 0); }
  const hq = require(ROOT + '/api/_hq/index.js'), SOW = require(ROOT + '/api/_hq/scope.js').SOW, R = require(ROOT + '/hq/hq-sow.js');
  process.env.HQ_PASSCODE_HASH = hq.hashFor('246810'); process.env.PROSPECT_EDGE_CONFIG = 'https://edge-config.example/ecfg_gate?token=gate';
  // the public repo and the paper carry no per-minute number: the only cents on the page is the blank
  const blank = R.text(SOW, {}); ok('cents line is blank', (blank.match(/__________¢\/min/g) || []).length === 2 && !/\d\s?¢|cents/i.test(blank));
  const TERMS = { 'due line': 'One-Time Setup $__________ + Month 1 $497 = $__________', threshold: 'each time unbilled talk time reaches $100', meter: 'read every 6 hours', alert: 'We text you at 80% and 100%', '24 hours': 'unpaid after 24 hours',
    'message rule': 'takes messages only', '30 days': "30 days' written notice", export: 'full export', medical: 'zero medical advice and zero legal advice', TCPA: 'TCPA, call-recording and telemarketing laws', 'post-paid': 'Talk time is post-paid' };
  Object.keys(TERMS).forEach(k => ok('has ' + k, blank.includes(TERMS[k])));
  let served = FIX; const asked = [];
  hq._fetch = async u => { asked.push(u); return /\/item\/closer_cashier\?/.test(u) ? { ok: !!served, status: served ? 200 : 404, json: async () => served } : { ok: true, status: 200, json: async () => ({}) }; };
  hq._cert = async () => ({ days: 60, until: '2027-02-26', trusted: true });
  const T = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.json': 'application/json' };
  const srv = http.createServer((q, s) => {
    const u = new URL(q.url, 'http://x');
    if (u.pathname === '/api/hq') { q.query = Object.assign({ fn: 'hq' }, Object.fromEntries(u.searchParams)); return require(ROOT + '/api/analytics.js')(q, s); }
    let f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT)) { s.statusCode = 403; return s.end(); }
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!fs.existsSync(f)) { s.statusCode = 404; return s.end('nf'); }
    s.setHeader('Content-Type', T[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(s);
  });
  await new Promise(r => srv.listen(PORT, '127.0.0.1', r));
  const BASE = 'http://localhost:' + PORT, res = {}; await signedOut(BASE);
  ok('signed out never reads the store', !asked.some(u => /closer_cashier/.test(u)), asked);
  const { chromium } = require('playwright'); fs.mkdirSync(OUT, { recursive: true }); const b = await chromium.launch();
  const one = async ([name, vp]) => {
    const mob = name !== '1440', ctx = await b.newContext({ viewport: vp, hasTouch: mob, isMobile: mob, permissions: ['clipboard-read', 'clipboard-write'] });
    await ctx.addInitScript(() => { window.__prints = 0; window.print = () => { window.__prints++; }; });
    ctx.setDefaultTimeout(8000); const p = await ctx.newPage(), errs = []; p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
    const unlock = async () => { for (const d of '246810') await p.locator(`#pad [data-k="${d}"]`).click(); await p.locator('#pad-go').click(); };
    await p.goto(BASE + '/hq/#closer', { waitUntil: 'networkidle' });
    ok(name + ' nothing drawn while locked', await p.evaluate(() => !document.getElementById('v-closer').children.length && !/Scope of Work v3|Gate cashier/.test(document.body.innerHTML)));
    await unlock(); await p.waitForSelector('#cashier .cs-top'); await p.waitForTimeout(400);
    const m = await p.evaluate(() => { const c = document.getElementById('cashier'), s = document.getElementById('scope-v3'); const small = [], over = [];
      [c, s].forEach(x => { x.querySelectorAll('a,button,input:not([type=checkbox]),select,.sow-c').forEach(e => { const r = e.getBoundingClientRect(); if (r.height < 47.5) small.push(e.textContent || e.id); }); x.querySelectorAll('*').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && (r.right > innerWidth + 1 || r.left < 0)) over.push(e.className || e.tagName); }); });
      return { label: c.querySelector('.pill').textContent, rows: c.querySelectorAll('.cs-row').length, steps: c.querySelectorAll('ol li').length, link: c.querySelector('.cd-more a').href, fields: s.querySelectorAll('input,select').length, unlabeled: [...s.querySelectorAll('input,select')].filter(i => !i.labels.length).length, small, over, side: document.getElementById('v-closer').scrollWidth > document.getElementById('v-closer').clientWidth }; });
    res[name] = m; ok(name + ' status drawn', m.label === 'GATE LABEL' && m.rows === 2 && m.steps === 2 && m.link === 'https://example.com/', m);
    ok(name + ' every field has a label', m.fields === SOW.fields.length && !m.unlabeled, m); ok(name + ' tap targets 48', !m.small.length, m.small); ok(name + ' no sideways scroll', !m.over.length && !m.side, m.over);
    await p.locator('#cashier').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${OUT}/hq-${name}-cashier.png` });
    // print a blank one, then a full one: always exactly one letter page, with room to spare
    // (paper is measured in the desktop window only: resizing an emulated phone moves its tap targets)
    const shot = async (tag) => { const h = await p.evaluate(() => document.getElementById('sow-sheet') ? 1 : 0); ok(name + ' ' + tag + ' sheet made', h === 1); if (mob) return 'phone';
      const pdf = await p.pdf({ preferCSSPageSize: true, printBackground: true, path: `${OUT}/scope-v3-${tag}.pdf` }); ok(name + ' ' + tag + ' is one page', pages(pdf) === 1, pages(pdf));
      await p.emulateMedia({ media: 'print' }); await p.setViewportSize({ width: Math.round(7.4 * 96), height: 1000 });
      const px = await p.evaluate(() => ({ h: Math.ceil(document.querySelector('#sow-sheet .sow-paper').getBoundingClientRect().height), others: [...document.body.children].filter(e => e.id !== 'sow-sheet' && getComputedStyle(e).display !== 'none').length }));
      await p.emulateMedia({ media: null }); await p.setViewportSize(vp); ok(name + ' ' + tag + ' fits with room', px.h <= PAGE_PX * 0.985, px); ok(name + ' ' + tag + ' prints only the sheet', px.others === 0, px); return Math.round(px.h / PAGE_PX * 100); };
    await p.locator('#scope-v3 button', { hasText: 'Print a blank one' }).click(); res[name + '-blank%'] = await shot('blank');
    ok(name + ' sheet hidden on screen', await p.evaluate(() => getComputedStyle(document.getElementById('sow-sheet')).display === 'none'));
    for (const k of Object.keys(FILL)) await p.locator('#sow-' + k).fill(FILL[k]);
    await p.locator('#sow-brand').selectOption('AI Chauffeur'); await p.locator('label[for="sow-lv2"]').click();
    ok(name + ' day-1 total', (await p.locator('.sow-due').innerText()) === 'Due on Day 1: $1,500 + $497 = $1,997.');
    ok(name + ' fleet floor note', (await p.locator('.sow-warn').innerText()) === 'Below your floor for this line: gate fleet band.');
    await p.locator('#sow-brand').selectOption('AI Voice Agency'); ok(name + ' trade line passes', await p.locator('.sow-warn').isHidden()); await p.locator('#sow-brand').selectOption('AI Chauffeur');
    await p.locator('#scope-v3').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${OUT}/hq-${name}-scope-form.png` });
    // BOX-023: Refresh status, a tab switch and a return to the app re-read the status and the floors. What is typed stays.
    let mod = null, reads = 0; await p.route(u => u.search === '?op=closer-scope', async r => { reads++; if (!mod) return r.continue(); const j = JSON.parse(JSON.stringify(Object.assign({ ok: true, sow: SOW }, FIX))), bad = mod(j); await r.fulfill({ json: bad ? { ok: false } : j }); });
    const vals = () => p.evaluate(() => JSON.stringify([...document.querySelectorAll('#scope-v3 input,#scope-v3 select')].map(i => i.type === 'checkbox' ? i.checked : i.value))), was = await vals(), pill = () => p.locator('#cashier .pill').innerText(), bar = () => p.locator('.cs-bar [role=status]').innerText();
    const tap = async re => { await p.locator('.cs-again').click(); await p.waitForFunction(s => new RegExp(s).test(document.querySelector('.cs-bar [role=status]').textContent), re.source); };
    const node = await p.evaluate(() => { window.__f = document.querySelector('#sow-client'); window.__f.focus(); const r = document.querySelector('.cs-again').getBoundingClientRect(); return { h: r.height, right: r.right <= innerWidth }; }); ok(name + ' refresh tap size', node.h >= 47.5 && node.right, node);
    mod = j => { j.status.label = 'GATE TWO'; j.status.rows.pop(); j.floors.fleet.min = 5; }; await tap(/^Refreshed/); await p.screenshot({ path: `${OUT}/hq-${name}-refreshed.png` });
    ok(name + ' refresh repaints the status', (await pill()) === 'GATE TWO' && (await p.locator('#cashier .cs-row').count()) === 1); ok(name + ' refresh keeps typed words', (await vals()) === was && await p.evaluate(() => window.__f === document.querySelector('#sow-client')));
    ok(name + ' refresh repaints the floor', await p.locator('.sow-warn').isHidden()); ok(name + ' typed total stays', (await p.locator('.sow-due').innerText()) === 'Due on Day 1: $1,500 + $497 = $1,997.');
    mod = j => { j.status.label = 'GATE THREE'; }; await p.locator('#tabbar [data-tab="calls"]').click(); await p.locator('#tabbar [data-tab="closer"]').click(); await p.waitForFunction(() => document.querySelector('#cashier .pill').textContent === 'GATE THREE');
    ok(name + ' tab switch keeps typed words', (await vals()) === was); ok(name + ' floor note is back', (await p.locator('.sow-warn').innerText()) === 'Below your floor for this line: gate fleet band.');
    const r0 = reads; await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(300); ok(name + ' one read on return to the app', reads === r0 + 1, reads - r0);
    mod = () => true; await tap(/did not load.*This is from/); ok(name + ' a failed read keeps the card and the form', (await pill()) === 'GATE THREE' && (await vals()) === was);
    mod = j => { j.status = null; j.floors = null; }; await tap(/^The status did not load\. This is from/); ok(name + ' store down keeps the card, the floor and the form', (await pill()) === 'GATE THREE' && (await vals()) === was && !(await p.locator('.sow-warn').isHidden()));
    mod = j => { j.sow = Object.assign({}, j.sow, { title: 'Gate new words' }); }; await tap(/has new words/); ok(name + ' new words never wipe a typed form', (await vals()) === was, await bar());
    mod = null; await tap(/^Refreshed [^.]*\.$/); ok(name + ' back to normal', (await pill()) === 'GATE LABEL' && (await vals()) === was); await p.unroute(() => true).catch(() => {});
    await p.locator('#scope-v3 button', { hasText: 'Copy the words' }).click(); await p.waitForTimeout(80); const t = await p.evaluate(() => navigator.clipboard.readText());
    ok(name + ' copied words', t.includes('One-Time Setup $1,500 + Month 1 $497 = $1,997') && t.includes('talk time at 8¢/min') && t.includes('[x] Level 2') && t.includes('[ ] Level 1') && !/\{\{|\*\*|floor|band/.test(t), t.slice(0, 900));
    await p.locator('#scope-v3 button', { hasText: 'Print or save as PDF' }).click(); res[name + '-full%'] = await shot('filled');
    const paper = await p.evaluate(() => document.getElementById('sow-sheet').innerText || document.getElementById('sow-sheet').textContent); ok(name + ' floor note stays off the paper', !/floor|gate/i.test(paper)); ok(name + ' values on paper', paper.includes(FILL.client) && paper.includes('$1,997'));
    ok(name + ' print called', (await p.evaluate(() => window.__prints)) === 2);
    ok(name + ' nothing stored on the device', await p.evaluate(() => !/Example|1500/.test(JSON.stringify(Object.assign({}, localStorage, sessionStorage)))));
    await p.locator('#lock-btn').click(); ok(name + ' lock wipes it', await p.evaluate(() => !document.getElementById('sow-sheet') && !/Example|Gate cashier/.test(document.documentElement.outerHTML)));
    // store down: the Scope still works, no floor note
    down.add(name); await barrier(); served = null; await unlock(); await p.waitForSelector('#app:not([hidden])'); await p.locator('#tabbar [data-tab="closer"]').click(); await p.waitForSelector('#scope-v3 .sow-btns'); ok(name + ' store down', /status did not load/.test(await p.locator('#cashier').innerText()));
    errs.filter(e => !/404/.test(e)).forEach(e => fails.push(name + ' console ' + e)); await ctx.close();
  };
  const VPS = [['360', { width: 360, height: 800 }], ['390', { width: 390, height: 844 }], ['1440', { width: 1440, height: 900 }]], down = new Set();
  const barrier = async () => { for (let i = 0; i < 400 && down.size < VPS.length; i++) await new Promise(r => setTimeout(r, 50)); };
  await Promise.all(VPS.map(one));
  await b.close(); srv.close(); console.log(JSON.stringify({ res, fails }, null, 1)); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error('GATE CRASH', e); process.exit(1); });
