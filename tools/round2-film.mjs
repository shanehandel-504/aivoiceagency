#!/usr/bin/env node
// tools/round2-film.mjs · Round 2 combined build (Dec 27 2026)
// Two 20-second phone-size recordings of a homepage preview, with the numbers that go with them. Local files only, $0.
//   rest   the page sits still for 20 seconds: how many times Chirp leaves its resting pose (the calm page allows 2)
//   button the page scrolls and stops: the small Chirp button starts as a circle and opens to say "Push to talk", smoothly and
//          over no word, link, button or box. One tap opens the voice sheet (Connecting, "Tap Allow to use your mic."), then
//          it closes. The microphone is never given here, so no call request goes out and nothing on film is a pretend call
// A scaled Windows display makes real WebKit lay a "390" window out narrower: the tool finds the window that gives a true
// 390 wide page first, and prints the scale it found.
// Each recording is a .webm in <out>/<name>/. The engine that recorded it is printed on every line and belongs in the
// file name: a Chromium phone emulation is never Safari proof.
// Run: node tools/round2-film.mjs [--browser webkit|chromium] [--root <site folder>] [--path /preview-round2/] [--out out/round2-film] [--tag ai100x]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : d; };
const ROOT = path.resolve(arg('--root', path.join(HERE, 'ai100x'))), PAGE = arg('--path', '/preview-round2/'), ENGINE = arg('--browser', 'webkit');
const OUT = path.resolve(arg('--out', path.join(HERE, 'out', 'round2-film'))), TAG = arg('--tag', path.basename(ROOT));
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch (e) { pw = createRequire('/')('playwright'); }
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', ico: 'image/x-icon', woff2: 'font/woff2', mp3: 'audio/mpeg', m4a: 'audio/mp4' };
let calls = 0;
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.startsWith('/api/create-web-call')) calls++;
  if (p.startsWith('/api/') || p.includes('..')) { res.statusCode = 503; return res.end('{}'); }
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  fs.readFile(f, (e, buf) => { if (e) { res.statusCode = 404; return res.end(); } res.setHeader('content-type', TYPES[path.extname(f).slice(1)] || 'application/octet-stream'); res.end(buf); });
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + srv.address().port;
const br = await pw[ENGINE].launch();
let bad = 0;
const VIEW = { w: 390, h: 844, slack: 0, scaled: 0 };
{
  const BLANK = '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><div style="height:10px"></div>';
  const probe = async (w, h) => { const c = await br.newContext({ viewport: { width: w, height: h } }), p = await c.newPage(); await p.setContent(BLANK);
    const m = await p.evaluate(() => ({ iw: innerWidth, over: document.documentElement.scrollWidth - innerWidth })); await c.close(); return m; };
  let m = await probe(390, 844); VIEW.slack = Math.max(0, m.over);
  if (m.iw !== 390) {
    const k = 390 / m.iw, vh = Math.round(844 * k);
    for (let w = Math.floor(390 * k) - 2; w <= Math.ceil(390 * k) + 3; w++) { m = await probe(w, vh); if (m.iw === 390) { VIEW.w = w; VIEW.h = vh; VIEW.slack = Math.max(0, m.over); VIEW.scaled = +k.toFixed(3); break; } }
  }
}
/* on a scaled display the phone switch is left off, as in the calm gate: with it on, real WebKit lays the page out as wide as
   the asked window and the picture is cut off on the right */
const SIZE = '390x844' + (VIEW.scaled ? ` (display scale ${VIEW.scaled}, window ${VIEW.w}x${VIEW.h}, phone switch off)` : '');
async function take(name, fn) {
  const dir = path.join(OUT, `${TAG}-${name}-${ENGINE}`); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const ctx = await br.newContext({ viewport: { width: VIEW.w, height: VIEW.h }, isMobile: ENGINE !== 'firefox' && !VIEW.scaled, hasTouch: true, deviceScaleFactor: 2, recordVideo: { dir, size: { width: 390, height: 844 } } });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(String(e.message).slice(0, 120)));
  await page.route(u => !String(u).startsWith(base), r => r.fulfill({ status: 200, contentType: r.request().resourceType() === 'script' ? 'text/javascript' : 'text/plain', body: '' }));
  await page.addInitScript(() => {
    window.__gum = 0; const md = navigator.mediaDevices || {}; md.getUserMedia = () => { window.__gum++; return new Promise(() => {}); };
    if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: md });
  });
  await page.goto(base + PAGE, { waitUntil: 'load' });
  const robots = await page.evaluate(() => (document.querySelector('meta[name=robots]') || { content: '' }).content);
  const out = await fn(page); out.robots = robots; out.pageErrors = errs.length; out.micAsks = await page.evaluate(() => window.__gum); out.callRequests = calls;
  await ctx.close();
  const f = fs.readdirSync(dir).find(x => x.endsWith('.webm'));
  const ok = out.ok && errs.length === 0 && calls === 0 && !!f; if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} · recorded by ${ENGINE} at ${SIZE} · ${path.join(dir, f || '(no file)')} · ${JSON.stringify(out)}${errs.length ? ' · ' + errs.join(' | ') : ''}`);
}
/* Chirp's pose is written on its own element (data-mood). A pose other than idle that starts is one shift. */
const WATCH = () => { window.__shifts = 0; window.__moods = []; const seen = new WeakMap(); setInterval(() => { document.querySelectorAll('[data-mood]').forEach(n => { if (!n.getClientRects().length) return; const m = n.getAttribute('data-mood'), was = seen.get(n); if (was !== undefined && m !== was && m !== 'idle') { window.__shifts++; window.__moods.push(m); } seen.set(n, m); }); }, 80); };
try {
  await take('rest', async page => {
    await page.evaluate(WATCH); await page.waitForTimeout(20500);
    const r = await page.evaluate(() => ({ shifts: window.__shifts, poses: window.__moods, sideways: document.documentElement.scrollWidth - innerWidth, bursts: document.querySelectorAll('.aa-ring,.aa-burst,.aa-kaboom').length }));
    return { ...r, ok: r.shifts <= 2 && r.sideways <= VIEW.slack && r.bursts === 0 && await page.evaluate(() => window.__gum) === 0 };
  });
  await take('button', async page => {
    await page.waitForFunction(() => !!window.pushTalk && !!window.pushTalk.fab(), null, { timeout: 12000 }); await page.waitForTimeout(1200);
    await page.evaluate(WATCH);
    const o = { stops: 0, circleFirst: 0, opened: 0, covered: 0, jumps: 0 };
    /* the button at this moment: its size and place, and whether a word, link, button, picture or box is under it */
    const look = () => page.evaluate(() => {
      const f = document.querySelector('.pt-fab'); if (!f.classList.contains('is-in')) return null;
      const g = f.querySelector('.pt-go'), r = g.getBoundingClientRect(); let hit = 0; const seen = [];
      for (let i = 0; i <= 12; i++) for (let j = 0; j <= 6; j++) document.elementsFromPoint(r.left + 1 + (r.width - 2) * i / 12, r.top + 1 + (r.height - 2) * j / 6).forEach(n => {
        if (f.contains(n) || seen.indexOf(n) > -1) return; seen.push(n);
        if (n.closest('a[href],button,input,textarea,select,summary,label,audio,video,iframe,img,canvas,svg')) { hit++; return; }
        for (const c of n.childNodes) if (c.nodeType === 3 && /\S/.test(c.nodeValue)) { const q = document.createRange(); q.selectNodeContents(c); if (Array.from(q.getClientRects()).some(b => b.width > 1 && b.right > r.left && b.left < r.right && b.bottom > r.top && b.top < r.bottom)) hit++; } });
      return { dot: f.classList.contains('is-dot'), right: Math.round(r.right), bottom: Math.round(r.bottom), hit };
    });
    for (let leg = 0; leg < 14 && o.opened < 2; leg++) {
      for (let i = 0; i < 5; i++) { await page.evaluate(() => scrollBy({ top: 56, behavior: 'smooth' })); await page.waitForTimeout(110); }
      let first = null; for (let i = 0; i < 14 && !first; i++) { await page.waitForTimeout(60); first = await look(); }
      if (!first) continue;
      o.stops++; if (first.dot) o.circleFirst++; o.covered += first.hit;
      await page.waitForTimeout(900); const then = await look(); if (!then) { o.jumps++; continue; }
      o.covered += then.hit; if (then.right !== first.right || then.bottom !== first.bottom) o.jumps++;
      if (!then.dot) { o.opened++; await page.waitForTimeout(1300); }
    }
    await page.evaluate(() => document.querySelector('.pt-go').click()); await page.waitForTimeout(3200);
    Object.assign(o, await page.evaluate(() => ({ sheet: window.pushTalk.isOpen(), word: (document.querySelector('.pt-state') || {}).textContent || '', hint: (document.querySelector('.pt-hint') || {}).textContent || '', boxes: document.querySelectorAll('.pt-sheet input:not([type=checkbox]),.pt-sheet textarea,.pt-sheet form').length,
      bursts: document.querySelectorAll('.aa-ring,.aa-boom,.aa-burst,.aa-kaboom').length })));
    await page.evaluate(() => document.querySelector('.pt-x').click()); await page.waitForTimeout(2200);
    o.closed = await page.evaluate(() => !window.pushTalk.isOpen()); o.sideways = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    return { ...o, ok: o.opened >= 1 && o.circleFirst === o.stops && o.covered === 0 && o.jumps === 0 && o.sheet && o.word === 'Connecting' && o.boxes === 0 && o.bursts === 0 && o.closed };
  });
} finally { await br.close(); srv.close(); }
console.log(`round 2 film (${ENGINE}, ${TAG}${PAGE}): 2 recordings, ${bad} failed`);
process.exit(bad ? 1 : 0);
