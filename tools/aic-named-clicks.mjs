// aic-named-clicks.mjs · Dec 22 2026 (BOX-023) · proves every named tap on aichauffeur.ai is counted once, never twice.
// node tools/aic-named-clicks.mjs          env LOCAL_AVA=<clone> LOCAL_AIC=<clone> reads the files on disk (nothing goes out)   VIEWS=wk390,wk360,ch1440,ch390
// Nothing rings: /api/ and every other host get a stand-in answer inside the browser. The counter calls are caught on the page and never sent.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); const { chromium, webkit } = require('playwright');
const VIEWS = { wk390: [webkit, 390, 844], wk360: [webkit, 360, 800], ch1440: [chromium, 1440, 900], ch390: [chromium, 390, 844] };
const LOCAL = process.env.LOCAL_AIC, TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.json': 'application/json' };
let bad = 0, V = ''; const ok = (n, c, x) => { if (!c) bad++; console.log((c ? 'PASS ' : 'FAIL ') + V + ' ' + n + (c || !x ? '' : '  ' + x)); };
function disk(root, u) { for (const t of [path.join(root, u.pathname), path.join(root, u.pathname, 'index.html')]) if (fs.existsSync(t) && fs.statSync(t).isFile()) return t; return ''; }

for (const v of (process.env.VIEWS || 'wk390,wk360,ch1440').split(',')) {
  V = v; const [kind, width, height] = VIEWS[v], b = await kind.launch();
  for (const page of ['/', '/preview-clean/']) {
    const ctx = await b.newContext({ viewport: { width, height } }), rings = [];
    await ctx.route(() => true, (r) => {
      const u = new URL(r.request().url());
      if (/\/api\/callback/.test(u.pathname)) { const h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }; if (r.request().method() === 'POST') rings.push(1); return r.fulfill({ status: 200, headers: h, contentType: 'application/json', body: '{"ok":false}' }); }
      if (u.hostname !== 'aichauffeur.ai' || /^\/_vercel\//.test(u.pathname)) return r.fulfill({ status: 200, contentType: 'application/javascript', body: '' });
      if (!LOCAL) return r.continue();
      const f = disk(LOCAL, u); return f ? r.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: '' });
    });
    await ctx.addInitScript(() => { window.__va = []; window.__ga = []; window.va = (k, d) => { if (k === 'event') window.__va.push(d.name); }; window.gtag = (k, n) => { if (k === 'event') window.__ga.push(n); }; HTMLMediaElement.prototype.play = function () { return Promise.resolve(); }; });
    const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
    await p.goto('https://aichauffeur.ai' + page, { waitUntil: 'load' }); await p.waitForFunction(() => window.__cl27 === 1);
    const got = async (fn, arg) => { await p.evaluate(() => { window.__va = []; window.__ga = []; }); await p.evaluate(fn, arg); await p.waitForTimeout(60); return p.evaluate(() => [window.__va, window.__ga]); };
    const once = (n, r, want) => ok(page + ' ' + n, r.every((l) => l.filter((x) => x === want).length === 1), JSON.stringify(r));
    // links: the tap is real, only the page change is held back
    await p.evaluate(() => window.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('a')) e.preventDefault(); }));
    await p.evaluate(() => document.querySelectorAll('a[href^="tel:"]').forEach((a) => a.setAttribute('href', '#line')));   // the desktop browser call stays off in this check
    const links = await p.evaluate(() => [...document.querySelectorAll('a[data-event]')].map((a) => a.getAttribute('data-event')));
    ok(page + ' names its links', links.includes('book_click_nav') && links.length >= 4, links.join());
    for (let i = 0; i < links.length; i++) {
      once(links[i], await got((n) => { const a = document.querySelectorAll('a[data-event]')[n]; (a.firstElementChild || a).click(); }, i), links[i]);
    }
    // players: play counts once, a pause and a drag on the bar count nothing
    for (const [i, n] of (await p.evaluate(() => [...document.querySelectorAll('.cp[data-call]')].map((c) => c.getAttribute('data-event')))).entries()) {
      once(n, await got((k) => { const c = document.querySelectorAll('.cp[data-call]')[k]; c.querySelector('.cp-b').click(); const r = c.querySelector('.cp-bar'); if (r) r.click(); c.querySelector('.cp-b').click(); }, i), n);
    }
    // the callback: open once, a missed box counts nothing, one accepted send counts once and rings once
    once('callback_open_hero', await got(() => document.querySelector('[data-cb][data-event="callback_open_hero"]').click()), 'callback_open_hero');
    const sent = (r) => r.map((l) => l.filter((x) => x === 'callback_submit_hero').length).join();
    ok(page + ' an empty form counts nothing', sent(await got(() => document.querySelector('.cbf button[type=submit]').click())) === '0,0');
    await p.fill('.cbf input[type=tel]', '414-555-0123'); await p.check('.cbf input[name=consent_call]');
    const r = await got(() => { const g = document.querySelector('.cbf button[type=submit]'); g.click(); g.click(); }); ok(page + ' callback_submit_hero', sent(r) === '1,1', JSON.stringify(r));
    await p.waitForTimeout(1700); ok(page + ' one request only', rings.length === 1, String(rings.length));
    once('tel_tap_callback', await got(() => { const a = document.querySelector('.cbs a'); a.setAttribute('href', '#line'); a.click(); }), 'tel_tap_callback');
    ok(page + ' no page errors', !errs.length, errs.join(' | ')); await ctx.close();
  }
  await b.close();
}
console.log(bad ? 'RED · ' + bad + ' failed' : 'GREEN'); process.exit(bad ? 1 : 0);
