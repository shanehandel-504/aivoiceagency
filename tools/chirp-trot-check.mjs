#!/usr/bin/env node
/* chirp-trot-check.mjs · Chirp's little-feet trot on the three homepages, and the five fixes on /preview-ava-awakens/ (Dec 28 2026).
     node tools/chirp-trot-check.mjs [--aic ../aichauffeur] [--part trot|stop|preview] [--jobs 5]
   trot     each homepage at 360, 390, 820 and 1440: one trot a visit, 6 seconds or longer, on top of the button and never on a word,
            one soft ring on the Meet Chirp player, back on its seat at the end, only transform and opacity move, nothing on the page shifts.
   stop     reduced motion: no trot at all. A scroll, a key and Pause motion each end it.
   preview  the hidden page at seven sizes and three colors: the open voice sheet and typed panel never cover part of Push to talk or the
            typing box on a tablet or computer, the answers are the real ones with that brand's own booking page, the four cute lines
            come round in order, a bubble never sits on Chirp's ears or hand, and the old words are gone.
   Local files only. The call door is answered here with an error, so no call is ever placed and nothing leaves this machine. */
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch (e) { pw = createRequire('/')('playwright'); }
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : d; };
const AIC = path.resolve(arg('--aic', path.join(ROOT, '../aichauffeur'))), PART = arg('--part', ''), JOBS = +arg('--jobs', 5);
const SITES = { ava: [ROOT], ai100x: [path.join(ROOT, 'ai100x'), ROOT], aic: [AIC] };
const TYPES = { html: 'text/html', css: 'text/css', js: 'text/javascript', json: 'application/json', woff2: 'font/woff2', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', mp3: 'audio/mpeg', m4a: 'audio/mp4' };
const LINES = ['Go ahead. Push my buttons.', "I'm not just here to look cute.", 'I can do more than bounce.', 'You found me. Now what?'];
function serve(dirs) {
  const srv = http.createServer((q, s) => {
    const u = decodeURIComponent(q.url.split('?')[0]); q.resume();
    if (u.startsWith('/api/')) { s.statusCode = 503; s.setHeader('Content-Type', 'application/json'); return s.end('{"ok":false}'); }
    if (u.startsWith('/_vercel/')) { s.setHeader('Content-Type', 'text/javascript'); return s.end(''); }
    for (const dir of dirs) for (const f of [u, u + '.html', path.join(u, 'index.html')].map(x => path.join(dir, x)))
      if (f.startsWith(dir) && fs.existsSync(f) && fs.statSync(f).isFile()) { s.setHeader('Content-Type', TYPES[f.split('.').pop()] || 'application/octet-stream'); return s.end(fs.readFileSync(f)); }
    s.statusCode = 404; s.end();
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r({ srv, url: 'http://127.0.0.1:' + srv.address().port })));
}
let pass = 0, fail = 0;
const check = (tag, name, ok, got) => { if (ok) pass++; else { fail++; console.log(`  FAIL ${tag} · ${name} · ${typeof got === 'string' ? got : JSON.stringify(got)}`); } };
const up = {}; for (const k of Object.keys(SITES)) if (fs.existsSync(path.join(SITES[k][0], 'index.html'))) up[k] = await serve(SITES[k]);
const br = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
async function open(url, w, h, extra) {
  const phone = w < 1025, c = await br.newContext({ viewport: { width: w, height: h }, hasTouch: phone, isMobile: phone, ...extra });
  await c.route(u => !/^http:\/\/127\.0\.0\.1/.test(u.href), r => r.fulfill({ status: 204, body: '' }));
  const p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.addInitScript(() => {
    window.__cls = 0; try { new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: 'layout-shift', buffered: true }); } catch (e) {}
    window.__t = { from: 0, to: 0, cue: 0, words: 0, props: {}, n: 0, low: 0 };
    const pool = () => {                                          /* one look a frame, from before the page's own scripts */
      const T = window.__t, H = document.getElementById('aa-hero'), fly = H && H.querySelector('.aa-perch .aa-fly'), pill = H && H.querySelector('.aa-rimbar');
      if (fly && pill) {
        const on = fly.getAnimations().filter(a => a.playState === 'running' && a.effect.getComputedTiming().duration > 5000)[0], now = performance.now();
        if (on) {
          if (!T.from) { T.from = now; T.n++; T.clsAt = window.__cls; T.heads = [].slice.call(document.querySelectorAll('h1,h2,p')).filter(e => e.offsetWidth && !pill.contains(e)).map(e => { const r = document.createRange(); r.selectNodeContents(e); return [].slice.call(r.getClientRects()); }).flat().map(r => [r.left, r.top, r.right, r.bottom]); }
          T.to = now; on.effect.getKeyframes().forEach(k => Object.keys(k).forEach(x => { T.props[x] = 1; }));
          const r = fly.getBoundingClientRect(), k = r.height * .1, b = [r.left + k, r.top + k, r.right - k, r.bottom - k];
          if (T.heads.some(q => q[0] < b[2] && q[2] > b[0] && q[1] < b[3] && q[3] > b[1])) T.words++;
          T.hid = !!fly.closest('[aria-hidden="true"]'); T.min = Math.min(T.min == null ? 1e9 : T.min, r.left); T.max = Math.max(T.max || 0, r.left);
        }
        T.cue = Math.max(T.cue, document.querySelectorAll('.aa-cue').length); const cue = document.querySelector('.aa-cue'); if (cue) T.on = !!cue.closest('.aa-meet');
      }
      requestAnimationFrame(pool);
    };
    requestAnimationFrame(pool);
  });
  await p.goto(url, { waitUntil: 'load' }); return p;
}
const started = p => p.waitForFunction(() => window.__t.from > 0, null, { timeout: 16000 }).then(() => true, () => false);
const jobs = [];
if (!PART || PART === 'trot') for (const k of Object.keys(up)) for (const [w, h] of [[390, 844], [360, 800], [820, 1180], [1440, 900]]) jobs.push(async () => {
  const tag = `trot ${k} ${w}`, p = await open(up[k].url + '/', w, h), on = await started(p); check(tag, 'Chirp trots', on, 'no trot in 16 seconds');
  if (on) {
    await p.waitForTimeout(9800);
    const v = await p.evaluate(() => { const T = window.__t, f = document.querySelector('#aa-hero .aa-perch .aa-fly'), a = f.getBoundingClientRect(), b = f.closest('.aa-perch').getBoundingClientRect(); return { ms: Math.round(T.to - T.from), cue: T.cue, on: T.on, left: document.querySelectorAll('.aa-cue').length, words: T.words, hid: T.hid, go: Math.round(T.max - T.min), props: Object.keys(T.props).filter(x => !/^(offset|computedOffset|easing|composite)$/.test(x)).join(), cls: +(window.__cls - T.clsAt).toFixed(4), off: Math.round(Math.abs(a.left + a.width / 2 - b.left - b.width / 2)), sx: document.documentElement.scrollWidth - innerWidth }; });
    check(tag, 'slow: the whole move takes 6 to 11 seconds', v.ms >= 6000 && v.ms <= 11000, v.ms); check(tag, 'it covers real ground', v.go >= 60, v.go);
    check(tag, 'it never crosses a word', v.words === 0, v.words); check(tag, 'one ring, on the Meet Chirp player, gone at the end', v.cue === 1 && v.on && v.left === 0, v);
    check(tag, 'only transform moves', v.props === 'transform', v.props); check(tag, 'nothing on the page shifts', v.cls === 0, v.cls);
    check(tag, 'back on its seat', v.off <= 2, v.off); check(tag, 'hidden from screen readers', v.hid, v.hid); check(tag, '0 sideways scroll', v.sx <= 0, v.sx);
  }
  check(tag, '0 page errors', !p.errs.length, p.errs.join(' | ')); await p.context().close();
});
if (!PART || PART === 'stop') for (const k of Object.keys(up)) {
  jobs.push(async () => { const p = await open(up[k].url + '/', 390, 844, { reducedMotion: 'reduce' }); await p.waitForTimeout(8000); check(`stop ${k}`, 'reduced motion: no trot', await p.evaluate(() => window.__t.from === 0), 'it moved'); await p.context().close(); });
  for (const [name, act] of [['a scroll', p => p.mouse.wheel(0, 300)], ['a key', p => p.keyboard.press('Tab')], ['Pause motion', p => p.evaluate(() => { const b = [].slice.call(document.querySelectorAll('button')).filter(x => /pause motion/i.test(x.textContent + ' ' + (x.getAttribute('aria-label') || '')))[0]; if (!b) throw new Error('no Pause motion button'); b.click(); })]])
    jobs.push(async () => {
      const p = await open(up[k].url + '/', name === 'a scroll' ? 1440 : 390, 844), on = await started(p); if (!on) check(`stop ${k}`, name + ': the trot started', false, 'no trot');
      else { await p.waitForTimeout(1500); await act(p); await p.waitForTimeout(700); const v = await p.evaluate(() => ({ run: performance.now() - window.__t.to < 300, cue: document.querySelectorAll('.aa-cue').length })); check(`stop ${k}`, name + ' ends the trot', !v.run && !v.cue, v); }
      await p.context().close();
    });
}
if (!PART || PART === 'preview') for (const [w, h] of [[360, 800], [390, 844], [768, 1024], [820, 1180], [1024, 1366], [1180, 820], [1440, 900]]) for (const skin of ['ava', 'aic', 'ai100x']) jobs.push(async () => {
  const tag = `preview ${skin} ${w}`, p = await open(up.ava.url + '/preview-ava-awakens/#b=' + skin, w, h); await p.waitForTimeout(700);
  const over = sel => p.evaluate(sel => {
    const s = [].slice.call(document.querySelectorAll(sel)).filter(n => !n.hidden && n.getBoundingClientRect().width)[0]; if (!s) return null; const c = s.getBoundingClientRect();
    return ['#dock .aa-go', '.aa-bar'].map(q => { const e = [].slice.call(document.querySelectorAll(q)).filter(e => !s.contains(e) && e.getBoundingClientRect().width)[0]; if (!e) return 0; const r = e.getBoundingClientRect(); return Math.round(Math.max(0, Math.min(r.right, c.right) - Math.max(r.left, c.left)) * Math.max(0, Math.min(r.bottom, c.bottom) - Math.max(r.top, c.top)) * 100 / (r.width * r.height)); });
  }, sel);
  const said = []; let touch = 0;
  for (let i = 0; i < 4; i++) {
    await p.evaluate(() => document.querySelector('[data-o=next]').click()); await p.waitForTimeout(620);
    const b = await p.evaluate(() => { const n = [].slice.call(document.querySelectorAll('#dock .aa-bub, .aa-hero .aa-bub, .aa-bub')).filter(x => !x.hidden && x.getBoundingClientRect().width && +getComputedStyle(x).opacity > .5); const f = document.querySelector('#dock .aa'); const a = n[0] && n[0].getBoundingClientRect(), c = f.getBoundingClientRect(); return { n: n.length, t: n.map(x => x.textContent.replace(/[×✕]/g, '').trim()).join('|'), gap: a ? Math.round(c.top - a.bottom) : null, size: Math.round(c.height), snip: n.every(x => x.closest('[data-nosnippet]')) }; });
    said.push(b.t); if (b.n !== 1 || b.gap < b.size * .12 || !b.snip) touch++;
    if (touch && i === 0) said.push(JSON.stringify(b));
  }
  check(tag, 'the four lines, one at a time, in order', LINES.every((l, i) => said[i] === l), said); check(tag, 'one bubble, clear of the ears, kept out of search snippets', touch === 0, said);
  await p.locator('#dock .aa-go').first().click(); await p.waitForTimeout(1500); const a = await over('.pt-sheet, .aa-chat');
  if (w >= 768) check(tag, 'the open box is clear of Push to talk and the typing box', a && a[0] === 0 && a[1] === 0, a); else check(tag, 'a box opens', !!a, a);
  await p.evaluate(() => { if (window.pushTalk) window.pushTalk.close(); window.__aa.close(); }); await p.waitForTimeout(300); await p.evaluate(() => scrollTo(0, 0));
  const box = p.locator('.aa-bar input, .aa-bar textarea').first(); await box.fill(skin === 'aic' ? 'Do you work with towing and freight fleets?' : 'Who is Shane?'); await box.press('Enter'); await p.waitForTimeout(3300);
  const c = await over('.aa-chat'); if (w >= 768) check(tag, 'the open chat is clear of Push to talk and the typing box', c && c[0] === 0 && c[1] === 0, c);
  const g = await p.evaluate(() => ({ t: document.querySelector('.aa-chat').innerText, l: [].slice.call(document.querySelectorAll('.aa-chat a[href^=http]')).map(a => new URL(a.href).hostname + new URL(a.href).pathname), sx: document.documentElement.scrollWidth - innerWidth, old: /let.s chat|talk or type|may be recorded|talk instead/i.test(document.body.innerText), robots: document.querySelector('meta[name=robots]').content, small: document.querySelectorAll('.aa-go small').length }));
  check(tag, 'the real answer', skin === 'aic' ? /freight, trucking, towing and delivery/.test(g.t) : /Shane is our founder\. Book a 20-minute Discovery Call to meet with our team\./.test(g.t), g.t.slice(-200));
  check(tag, "that brand's own booking page", g.l.length > 0 && g.l.every(x => x.replace(/\/$/, '') === { ava: 'aivoiceagency.ai/book', aic: 'aichauffeur.ai/book', ai100x: 'ai100x.ai/book' }[skin]), g.l);
  check(tag, 'the old words are gone, no small print on Push to talk', !g.old && g.small === 0, g.small); check(tag, '0 sideways scroll', g.sx <= 0, g.sx);
  check(tag, 'kept out of search', /noindex/.test(g.robots) && /nofollow/.test(g.robots) && /noarchive/.test(g.robots), g.robots); check(tag, '0 page errors', !p.errs.length, p.errs.join(' | '));
  await p.context().close();
});
let i = 0; await Promise.all(Array.from({ length: JOBS }, async () => { while (i < jobs.length) { const j = jobs[i++]; await j().catch(e => check('run', 'the check ran', false, e.message.slice(0, 300))); } }));
await br.close(); Object.values(up).forEach(u => u.srv.close());
console.log(`chirp-trot-check${PART ? ' ' + PART : ''}: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
