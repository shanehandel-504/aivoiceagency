// usage: node measure.js <engine chromium|webkit> <file.html|url> [base] -> JSON report at 390x844
const { createRequire } = require('module');
const rq = createRequire('C:/Users/offic/Desktop/AVA-factory/adstage/package.json');
const pw = rq('playwright');
(async () => {
  const [eng, src, base] = process.argv.slice(2);
  const b = await pw[eng].launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: eng === 'chromium', hasTouch: true });
  const p = await ctx.newPage(); const errs = [];
  if (process.env.PORTAL_DIR) {
    const fs = require('fs'), path = require('path');
    await p.route(/portal-2027\/portal\.(js|css)/, (rt) => { const f = rt.request().url().indexOf('portal.css') >= 0 ? 'portal.css' : 'portal.js';
      rt.fulfill({ status: 200, contentType: f.endsWith('css') ? 'text/css' : 'application/javascript', body: fs.readFileSync(path.join(process.env.PORTAL_DIR, f), 'utf8') }); });
  }
  if (process.env.SLOW_API) await p.route(/\/api\/portal-lead/, () => {});  // never answers: proves the 2.5 s cap
  p.on('pageerror', e => errs.push(String(e.message).slice(0, 160)));
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 160)); });
  if (/^https?:/.test(src)) await p.goto(src, { waitUntil: 'load', timeout: 45000 });
  else { const fs = require('fs'); await p.goto(base || 'https://example.invalid/'); await p.setContent(fs.readFileSync(src, 'utf8'), { waitUntil: 'load', timeout: 45000 }); }
  await p.waitForTimeout(1500);
  const r = await p.evaluate(() => {
    const W = innerWidth, bad = [], seen = new Set();
    const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (tw.nextNode()) {
      const n = tw.currentNode; if (!n.textContent.trim()) continue;
      const el = n.parentElement; if (!el || el.closest('script,style,[hidden]')) continue;
      const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const rg = document.createRange(); rg.selectNodeContents(n);
      for (const q of rg.getClientRects()) { if (q.width < 1) continue;
        if (q.left < 18 || q.right > W - 18) { const k = n.textContent.trim().slice(0, 40); if (!seen.has(k)) { seen.add(k); bad.push([k, Math.round(q.left), Math.round(W - q.right)]); } } }
    }
    const a = document.querySelector('audio'), ar = a && a.getBoundingClientRect();
    const sw = document.documentElement.scrollWidth;
    return { W, scrollW: sw, overflow: sw - W, audioTop: ar ? Math.round(ar.top) : null, audioBottom: ar ? Math.round(ar.bottom) : null, rawJS: document.body.innerText.includes('function '), edge: bad.slice(0, 30), nEdge: bad.length,
      h1: (document.querySelector('h1') || {}).innerText, mapTop: (() => { const m = document.querySelector('.mp-map'); return m ? Math.round(m.getBoundingClientRect().top) : null; })() };
  });
  if (process.env.FORM && await p.$('#mp-sf')) {
    const t0 = Date.now(); const labels = [];
    await p.fill('#mp-co', 'Summit Coach Lines'); await p.fill('#mp-city', 'Phoenix, AZ'); await p.fill('#mp-email', 'ops@summitcoach.example');
    await p.click('#mp-sf .mp-go');
    let shown = 0;
    for (let k = 0; k < 40; k++) { const s = await p.evaluate(() => ({ v: !document.getElementById('mp-so').hidden, src: document.getElementById('mp-map-f').getAttribute('src'), b: document.querySelector('#mp-sf .mp-go').textContent }));
      labels.push(s.b); if (s.v && s.src.indexOf('Phoenix') >= 0 && !shown) shown = Date.now() - t0; if (shown && k > 8) break; await p.waitForTimeout(100); }
    await p.waitForTimeout(2800);
    r.form = { revealMs: shown, labels: [...new Set(labels)], finalLabel: await p.$eval('#mp-sf .mp-go', e => e.textContent), moves: await p.$$eval('#mp-so .mp-moves li', l => l.length),
      wx: await p.$eval('#mp-wx', e => e.textContent), edgeAfter: await p.evaluate(() => { let n = 0; document.querySelectorAll('#mp-so *, .mp-show *').forEach(e => { const q = e.getBoundingClientRect(); if (q.width && (q.left < 16 || q.right > innerWidth - 16)) n++; }); return n; }),
      overflowAfter: await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) };
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT, fullPage: false });
  }
  r.errs = errs; console.log(JSON.stringify(r));
  await b.close();
})().catch(e => { console.log(JSON.stringify({ fatal: String(e) })); process.exit(1); });
