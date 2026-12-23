// Closer deals gate (Dec 21 2026). Local, $0, no outside calls, made-up businesses only. Own server on port 8766.
//   node scripts/hq-gate/closer-deals.js           prints JSON, PNGs in scripts/hq-gate/shots, exits 1 on any fail
// Live, signed out:  BASE=https://aivoiceagency.ai node scripts/hq-gate/closer-deals.js --signed-out
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..'), PORT = 8766, OUT = process.env.OUT || path.join(__dirname, 'shots');
const fails = [], ok = (n, c, got) => { if (!c) fails.push(n + (got === undefined ? '' : ' · got ' + JSON.stringify(got))); };
const DEMO = 'Hear it live: 555-010-0199.\n';
const FIX = { title: 'Gate deals', deals: [
  { id: 'one', time: '8:00 AM', name: 'Example Cars · Pat', who: 'Pat Example, owner', to: [], toNote: 'No email on file yet', calls: [{ label: 'Call Example Cars', tel: '+15550100100' }], wa: '15550100101',
    text: { held: 'Pat, short note & a plain link: https://example.com/book/', in: 'Pat, short note.\n' + DEMO }, links: [{ label: 'Open their contact form', href: 'https://example.com/contact' }, { label: 'Bad link', href: 'javascript:alert(1)' }],
    versions: [{ label: '', subject: 'Thanks & hello', held: 'Pat,\n\n$497/month + talk time.\nhttps://example.com/book/\n\nShane · Founder', in: 'Pat,\n\n' + DEMO + '$497/month + talk time.\nhttps://example.com/book/\n\nShane · Founder' }], notes: ['Zero email address.'] },
  { id: 'two', time: '8:10 AM', name: 'Example Clinic of the North Shore · Dr. Example', who: 'Dr. Example', to: ['front@example.com', 'desk@example.com'], calls: [], notes: [],
    versions: [{ label: 'Main greeting', subject: 'Every call answered?', held: 'Doctor,\n\n100% ready #1.\n\nShane' }, { label: 'Second version', subject: 'Second subject', held: 'Team,\n\nSame words.\n\nShane' }] }
], hold: [{ label: 'Deal 6', note: 'On hold.' }] };

async function signedOut(base) {
  const out = {};
  for (const [n, o] of [['none', {}], ['junk', { headers: { Authorization: 'Bearer junk.junk' } }], ['post', { method: 'POST', body: '{}' }]]) {
    const r = await fetch(base + '/api/hq?op=closer-deals', o), t = await r.text();
    out[n] = { status: r.status, body: t };
    ok('signed out ' + n + ' is 401 and empty', r.status === 401 && t === '{"ok":false,"reason":"locked"}', out[n]);
  }
  return out;
}
(async () => {
  if (process.argv.includes('--signed-out')) { console.log(JSON.stringify({ out: await signedOut(process.env.BASE), fails }, null, 1)); process.exit(fails.length ? 1 : 0); }
  const hq = require(ROOT + '/api/_hq/index.js');
  process.env.HQ_PASSCODE_HASH = hq.hashFor('246810');
  process.env.PROSPECT_EDGE_CONFIG = 'https://edge-config.example/ecfg_gate?token=gate';
  let served = FIX; const asked = [];
  hq._fetch = async (u) => { asked.push(u); return /\/item\/closer_deals\?/.test(u) ? { ok: !!served, status: served ? 200 : 404, json: async () => served } : { ok: true, status: 200, json: async () => ({}) }; };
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
  const BASE = 'http://localhost:' + PORT, res = {};
  res.signedOut = await signedOut(BASE);
  ok('signed out never reads the store', !asked.some(u => /closer_deals/.test(u)), asked);
  const { chromium } = require('playwright'); fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  for (const [name, vp] of [['390', { width: 390, height: 844 }], ['1440', { width: 1440, height: 900 }]]) {
    const ctx = await b.newContext({ viewport: vp, hasTouch: name === '390', isMobile: name === '390', permissions: ['clipboard-read', 'clipboard-write'] });
    const p = await ctx.newPage(), errs = []; p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
    await p.goto(BASE + '/hq/#closer', { waitUntil: 'networkidle' });
    ok(name + ' nothing drawn while locked', await p.evaluate(() => !document.getElementById('v-closer').children.length && !/Example C/.test(document.documentElement.outerHTML)));
    for (const d of '246810') await p.locator(`#pad [data-k="${d}"]`).click(); await p.locator('#pad-go').click();
    await p.waitForSelector('#v-closer .cd'); await p.waitForTimeout(500);
    const read = () => p.evaluate(() => ({ cards: [...document.querySelectorAll('#v-closer .cd')].map(c => ({ h: c.querySelector('h3').textContent, btns: [...c.querySelectorAll('.cd-btns .btn')].map(x => x.textContent), mail: [...c.querySelectorAll('a[href^="mailto:"]')].map(a => a.getAttribute('href')), more: [...c.querySelectorAll('.cd-more a')].map(a => a.getAttribute('href')), pre: [...c.querySelectorAll('pre')].map(x => x.textContent) })), hold: [...document.querySelectorAll('.cd-hold')].map(x => x.innerText), first: document.querySelector('#v-closer h2').textContent, small: [...document.querySelectorAll('#v-closer .cd a,#v-closer .cd button,#v-closer .cd summary,.cd-seg button')].filter(e => { const r = e.getBoundingClientRect(); return r.height && r.height < 48; }).map(e => e.textContent), over: document.documentElement.scrollWidth > innerWidth || document.getElementById('v-closer').scrollWidth > document.getElementById('v-closer').clientWidth, stored: JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)]) }));
    const dec = m => { const [a, q] = m.slice(7).split('?'), g = Object.fromEntries(q.split('&').map(x => [x.split('=')[0], decodeURIComponent(x.slice(x.indexOf('=') + 1))])); return { to: decodeURIComponent(a), subject: g.subject, body: g.body }; };
    for (const state of ['held', 'in']) {
      if (state === 'in') await p.locator('.cd-seg button', { hasText: 'Demo line in' }).click();
      if (state === 'held') await p.screenshot({ path: `${OUT}/hq-${name}-closer-deals.png` }); else await p.waitForTimeout(1700); // the Copied label rests
      const r = await read(); res[name + '-' + state] = { cards: r.cards.length, first: r.first, hold: r.hold };
      ok(name + ' title first on the tab', r.first === FIX.title, r.first); ok(name + ' two cards', r.cards.length === 2, r.cards.length);
      ok(name + ' hold row', r.hold.length === 1 && /Deal 6/.test(r.hold[0]) && /ON HOLD/.test(r.hold[0]), r.hold);
      ok(name + ' tap targets 48', !r.small.length, r.small); ok(name + ' no sideways scroll', !r.over); ok(name + ' nothing stored on the device', !/Example|Pat/.test(r.stored));
      ok(name + ' only safe links', r.cards.every(c => c.more.every(x => /^(tel:|https:)/.test(x))), r.cards.map(c => c.more));
      FIX.deals.forEach((d, i) => { const c = r.cards[i]; d.versions.forEach((v, j) => {
        const want = v[state] || v.held, m = dec(c.mail[j]);
        ok([name, state, d.id, j, 'labels'].join(' '), JSON.stringify(c.btns.slice(j * 3, j * 3 + 3)) === JSON.stringify(['Copy Plain Subject', 'Copy Plain Body (Zero Redirects)', 'Open Fresh Plain-Text Compose (mailto:)']), c.btns);
        ok([name, state, d.id, j, 'mailto'].join(' '), m.to === d.to.join(',') && m.subject === v.subject && m.body === want.replace(/\n/g, '\r\n'), m);
        ok([name, state, d.id, j, 'read'].join(' '), c.pre[j] === 'Subject: ' + v.subject + '\n\n' + want); }); });
      const btns = p.locator('#v-closer .cd-btns button'), n = await btns.count(), vs = FIX.deals.flatMap(d => d.versions);
      for (let i = 0; i < n; i++) { await btns.nth(i).click(); await p.waitForTimeout(60); const t = await p.evaluate(() => navigator.clipboard.readText()), v = vs[i >> 1], want = i % 2 ? (v[state] || v.held) : v.subject; ok([name, state, 'copy', i].join(' '), t === want, t); }
      await p.locator('#v-closer button', { hasText: 'Copy text note' }).click(); await p.waitForTimeout(60);
      ok(name + ' ' + state + ' text note', (await p.evaluate(() => navigator.clipboard.readText())) === FIX.deals[0].text[state]);
      ok(name + ' ' + state + ' WhatsApp', decodeURIComponent((r.cards[0].more.find(x => /wa\.me/.test(x)) || '').split('text=')[1] || '') === FIX.deals[0].text[state]);
    }
    // the time pill stays on one line beside a long name
    ok(name + ' pills on one line', await p.evaluate(() => [...document.querySelectorAll('.cd .pill,.cd-hold .pill')].every(e => e.getClientRects().length === 1 && e.getBoundingClientRect().height < 40)));
    // an edit in the store shows on the next open; the Demo switch still works after it; a bad record hides only itself; a failed read keeps the cards
    const tab = async t => { await p.locator(`#tabbar [data-tab="${t}"]`).click(); await p.waitForTimeout(300); };
    const NEW = JSON.parse(JSON.stringify(FIX)); NEW.deals[1].to = 'new@example.com'; NEW.deals[1].time = 9; NEW.deals.push({ name: 'Broken', versions: [null] });
    await tab('pulse'); served = NEW; await tab('closer'); let q = await read();
    ok(name + ' reopen shows the edit', q.cards.length === 2 && dec(q.cards[1].mail[0]).to === 'new@example.com', q.cards.map(c => c.mail));
    ok(name + ' bad record hides only itself', (await p.locator('#v-closer').innerText()).includes('One deal did not load'));
    await p.locator('.cd-seg button', { hasText: 'Demo line held' }).click(); q = await read(); ok(name + ' switch after a re-read', !q.cards[0].pre[0].includes(DEMO.trim()), q.cards[0].pre[0]);
    await tab('pulse'); served = null; await tab('closer'); q = await read();
    ok(name + ' failed re-read keeps the cards', q.cards.length === 2 && /These words are from/.test(await p.locator('.cd-at').innerText()), q.cards.length);
    // store down: a plain line and a Try again button, no console error
    served = null; await p.locator('#lock-btn').click(); ok(name + ' lock wipes the deals', await p.evaluate(() => !/Example C/.test(document.documentElement.outerHTML)));
    for (const d of '246810') await p.locator(`#pad [data-k="${d}"]`).click(); await p.locator('#pad-go').click(); await p.locator('#tabbar [data-tab="closer"]').click().catch(() => {});
    await p.waitForSelector('#v-closer button:has-text("Try again")'); served = FIX; await p.locator('#v-closer button', { hasText: 'Try again' }).click(); await p.waitForSelector('#v-closer .cd');
    ok(name + ' retry works', (await p.locator('#v-closer .cd').count()) === 2);
    errs.filter(e => !/404/.test(e)).forEach(e => fails.push(name + ' console ' + e)); res[name + '-errors'] = errs;
    await ctx.close();
  }
  await b.close(); srv.close(); console.log(JSON.stringify({ res, fails }, null, 1)); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error('GATE CRASH', e); process.exit(1); });
