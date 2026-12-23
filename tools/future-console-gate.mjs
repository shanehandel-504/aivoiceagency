// future-console-gate.mjs · layout, contrast and behavior gate for the Future of AI console.
//   node tools/future-console-gate.mjs <baseUrl> [outDir] [chromium|webkit ...]
// With no baseUrl it serves this repo locally. Never clicks a call button.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const pw = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let base = process.argv[2] && /^https?:/.test(process.argv[2]) ? process.argv[2].replace(/\/$/, '') : '';
const out = process.argv[3] || '';
const engines = process.argv.slice(4).length ? process.argv.slice(4) : ['chromium'];
let srv = null;
if (!base) {
  const T = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
  srv = http.createServer((q, s) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html'; const f = path.join(ROOT, u);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.statusCode = 404; return s.end(); } s.setHeader('Content-Type', T[path.extname(f)] || 'application/octet-stream'); s.end(fs.readFileSync(f)); });
  await new Promise(r => srv.listen(0, r)); base = 'http://127.0.0.1:' + srv.address().port;
}
const VPS = [[360, 800], [390, 844], [1440, 900]];
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const cr = (a, b) => { const x = lum(a), y = lum(b); return Math.round((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) * 100) / 100; };
console.log('contrast (computed from the hex values):',
  JSON.stringify({ headline_on_orange_top: cr('#090B0F', '#FF5900'), headline_on_FF5500: cr('#090B0F', '#FF5500'), ink_on_orange_bottom: cr('#090B0F', '#EC4E00'), sub_on_orange_bottom: cr('#14161D', '#EC4E00'),
    white_on_console: cr('#FFFFFF', '#0B0D12'), secondary_on_console: cr('#CBD5E1', '#0B0D12'), secondary_on_card: cr('#CBD5E1', '#141821'), card_ink_on_card: cr('#F8FAFC', '#141821'),
    token_border_3A4356_on_console: cr('#3A4356', '#0B0D12'), edge_62708A_on_console: cr('#62708A', '#0B0D12'), edge_62708A_on_card: cr('#62708A', '#141821'), ask_ink_on_button: cr('#090B0F', '#FF5500') }));
let fail = 0; const bad = m => { fail++; console.log('  FAIL ' + m); };
for (const eng of engines) {
  const b = await pw[eng].launch();
  for (const [w, h] of VPS) for (const calm of [false, true]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: calm ? 'reduce' : 'no-preference', deviceScaleFactor: out && !calm ? 2 : 1 });
    const page = await ctx.newPage(); const errs = [];
    page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); page.on('pageerror', e => errs.push(e.message));
    const tag = eng + ' ' + w + 'x' + h + (calm ? ' reduced-motion' : '');
    const resp = await page.goto(base + '/preview-ask-box/', { waitUntil: 'load' });
    if (resp.status() !== 200) bad(tag + ' status ' + resp.status());
    const robots = await page.locator('meta[name=robots]').getAttribute('content');
    if (!/noindex, nofollow, noarchive/.test(robots || '')) bad(tag + ' robots meta');
    await page.locator('#future-of-ai').scrollIntoViewIfNeeded(); await page.waitForTimeout(400);
    const g = await page.evaluate(() => {
      const band = document.getElementById('future-of-ai'), r = band.getBoundingClientRect(), prev = band.previousElementSibling, cs = getComputedStyle(band);
      let p = band.previousElementSibling; while (p && !/MAIN|SECTION/.test(p.tagName)) p = p.previousElementSibling;
      const closer = document.getElementById('start'), foot = document.querySelector('footer.cf');
      const outside = ['.fb-eye', '.fb-h', '.fb-sub'].map(s => band.querySelector(s).innerText.trim()).join(' ').split(/\s+/).length;
      return { h: Math.round(r.height), vh: innerHeight, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, bt: cs.borderTopWidth + ' ' + cs.borderTopColor, bb: cs.borderBottomWidth,
        afterCloser: !!(closer && (closer.compareDocumentPosition(band) & 4)), beforeFooter: !!(foot && (band.compareDocumentPosition(foot) & 4)), nextIsFooter: band.nextElementSibling && (band.nextElementSibling.tagName === 'FOOTER' || band.nextElementSibling.nextElementSibling && true),
        inside: [...band.querySelectorAll('*')].every(e => { const q = e.getBoundingClientRect(); return q.width === 0 || (q.left >= -0.5 && q.right <= innerWidth + 0.5); }),
        outside, btnsOutside: band.querySelectorAll('.fb-wrap > a, .fb-wrap > button').length, inputFs: getComputedStyle(band.querySelector('.fc-in')).fontSize, askH: band.querySelector('.fc-ask').getBoundingClientRect().height,
        cardH: [...band.querySelectorAll('.fc-q')].map(e => Math.round(e.getBoundingClientRect().height)), cols: getComputedStyle(band.querySelector('.fc-cards')).gridTemplateColumns.split(' ').length,
        anim: getComputedStyle(band.querySelector('.fc'), '::after').animationName, hFont: getComputedStyle(band.querySelector('.fb-h')).fontFamily.split(',')[0], hW: getComputedStyle(band.querySelector('.fb-h')).fontWeight };
    });
    if (g.h < g.vh) bad(tag + ' band shorter than the screen ' + g.h + '<' + g.vh);
    if (g.sw > g.cw || !g.inside) bad(tag + ' sideways overflow');
    if (!g.afterCloser || !g.beforeFooter) bad(tag + ' seam order');
    if (g.outside >= 35 || g.btnsOutside) bad(tag + ' outside words ' + g.outside);
    if (parseFloat(g.inputFs) < 16 || g.askH < 48 || g.cardH.some(x => x < 50)) bad(tag + ' sizes ' + JSON.stringify(g));
    if (g.cols !== (w >= 768 ? 2 : 1)) bad(tag + ' grid columns ' + g.cols);
    if (calm ? g.anim !== 'none' : g.anim !== 'fc-breathe') bad(tag + ' rim animation ' + g.anim);
    if (out && !calm) await page.locator('#future-of-ai').screenshot({ path: path.join(out, eng + '-' + w + '-rest.png') });
    // cycling: spotlight steps, the set changes, height never jumps
    const cardsH0 = await page.locator('.fc-cards').evaluate(e => e.getBoundingClientRect().height);
    const first0 = await page.locator('.fc-q').first().textContent();
    await page.mouse.move(2, 2); await page.evaluate(() => document.activeElement && document.activeElement.blur());
    await page.waitForTimeout(7300);
    const first1 = await page.locator('.fc-q').first().textContent();
    const cardsH1 = await page.locator('.fc-cards').evaluate(e => e.getBoundingClientRect().height);
    if (calm ? first1 !== first0 : first1 === first0) bad(tag + ' set cycling ' + (calm ? 'moved under reduced motion' : 'did not move'));
    if (cardsH0 !== cardsH1) bad(tag + ' card grid height jumped');
    // empty Ask runs the spotlighted card
    const spotQ = await page.locator('.fc-q.is-spot').first().textContent();
    await page.locator('.fc-ask').scrollIntoViewIfNeeded();
    const y0 = await page.evaluate(() => scrollY);
    await page.click('.fc-ask');
    await page.waitForSelector('.fc-aa', { timeout: 4000 });
    if ((await page.locator('.fc-aq').textContent()) + '\u2192' !== spotQ) bad(tag + ' empty Ask did not run the spotlight card');
    if (Math.abs((await page.evaluate(() => scrollY)) - y0) > 2) bad(tag + ' page scroll jumped');
    if (out && !calm) { await page.waitForTimeout(500); await page.locator('#future-of-ai').screenshot({ path: path.join(out, eng + '-' + w + '-answer.png') }); }
    // 3-turn loop: every turn deals 4 fresh unasked cards and keeps the conversion line
    const seen = new Set([spotQ]);
    for (let t = 0; t < 3; t++) {
      await page.waitForTimeout(420);
      const qs = await page.locator('.fc-q:visible').allTextContents();
      if (qs.length !== 4 || qs.some(q => seen.has(q))) bad(tag + ' turn ' + (t + 1) + ' repeat or short deal');
      qs.forEach(q => seen.add(q));
      await page.locator('.fc-q:visible').nth(t % 4).click();
      await page.waitForFunction(q => { const e = document.querySelector('.fc-aq'); return e && e.textContent + '\u2192' === q; }, qs[t % 4], { timeout: 4000 }).catch(() => bad(tag + ' turn ' + (t + 1) + ' no answer'));
      if (!(await page.locator('.fc-cta a[href="/book"]').count())) bad(tag + ' book link missing');
      if ((await page.locator('.fc-next').textContent()) !== 'Tap another question to keep exploring \u2014 or type your own:') bad(tag + ' next line');
    }
    const tel = await page.locator('.fc-cta .fc-tel').evaluate(e => ({ shown: getComputedStyle(e).display !== 'none', same: e.getAttribute('href') === document.querySelector('a[href^="tel:"]').getAttribute('href'), digits: /\d/.test(e.textContent) }));
    if (tel.shown !== (w < 768) || !tel.same || tel.digits) bad(tag + ' Call Live link ' + JSON.stringify(tel));
    const real = errs.filter(e => !/ERR_|Failed to load resource|net::/.test(e) || !srv);
    if (real.length) bad(tag + ' console errors ' + JSON.stringify(real.slice(0, 3)));
    console.log(tag + ' · band ' + g.h + 'px on ' + g.vh + ' · words outside ' + g.outside + ' · font ' + g.hFont + ' ' + g.hW + ' · errors ' + real.length);
    await ctx.close();
  }
  await b.close();
}
if (srv) srv.close();
console.log(fail ? 'GATE FAIL ' + fail : 'GATE PASS');
process.exit(fail ? 1 : 0);
