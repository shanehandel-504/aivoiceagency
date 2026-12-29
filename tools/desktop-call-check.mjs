#!/usr/bin/env node
// tools/desktop-call-check.mjs · Dec 28 2026 · every phone-number link starts a browser talk on a computer, and still dials on a phone
// Real clicks on real pages of the three sites, with stand-ins for the microphone, the call request and the call library.
// No real call, no network, $0. It proves the page's own logic, not a real microphone or a real voice.
//   computer 1440, touch laptop, iPad: each visible phone link: click, "Connecting…", red "End call 0:01", click, back as it was.
//     The button keeps its size, nothing around it moves, the words inside come back exactly, and the call goes to that site's own agent.
//   computer: a double click, a cancel, a second phone link during a talk, mic off, too many calls, no sound, End from the voice panel,
//     a page scrolled away, leaving the page
//   iPhone, iPhone asking for the desktop site, Android phone: the link is a plain tel: link, 0 mic asks, 0 call requests
// Run: node tools/desktop-call-check.mjs [--aic ../aichauffeur] [--browser chromium|webkit] [--only ava|ai100x|aic] [--part links|talk|phone] [--kind computer|laptop|iPad] [--out folder]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : d; };
const AIC = path.resolve(arg('--aic', path.join(HERE, '..', 'aichauffeur'))), ENGINE = arg('--browser', 'chromium'), ONLY = arg('--only', ''), PART = arg('--part', ''), OUT = arg('--out', '');
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch (e) { pw = createRequire('/')('playwright'); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SITES = {
  ava: { root: HERE, name: 'AVA', brand: 'ava', pages: ['/', '/book/', '/pricing/', '/home-services/', '/solar/', '/tools/service-area-checker/', '/live/'], menus: ['/'] },
  ai100x: { root: path.join(HERE, 'ai100x'), name: 'AI100X', brand: 'ai100x', pages: ['/', '/book/', '/for/solar-phone-rooms/', '/voice-lab/', '/terms/'] },
  aic: { root: AIC, name: 'AI Chauffeur', brand: 'aic', pages: ['/', '/book/', '/pricing/', '/dashboard/', '/contact/', '/go/hudson/'], menus: ['/', '/pricing/', '/contact/', '/go/hudson/'] }
};
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', ico: 'image/x-icon', woff2: 'font/woff2', mp3: 'audio/mpeg', m4a: 'audio/mp4', opus: 'audio/ogg' };
const SDK = `export class RetellWebClient {
  constructor() { this.h = {}; this.stream = null; window.__sdkNew = (window.__sdkNew || 0) + 1; }
  on(n, f) { (this.h[n] = this.h[n] || []).push(f); }
  removeAllListeners() { this.h = {}; }
  async startCall() { this.stream = await navigator.mediaDevices.getUserMedia({ audio: true }); this.transport = { room: { on() {}, remoteParticipants: new Map() } }; (this.h.call_started || []).forEach(function (f) { f(); }); }
  mute() {} unmute() {} startAudioPlayback() { window.__woke = (window.__woke || 0) + 1; return Promise.resolve(); }
  stopCall() { window.__sdkStop = (window.__sdkStop || 0) + 1; if (this.stream) this.stream.getTracks().forEach(function (t) { t.stop(); }); }
}`;
const INIT = () => {
  window.__gum = 0; window.__tracks = []; window.__wait = []; window.__auto = true; window.__deny = false; window.__seen = [];
  const mk = () => { const t = { kind: 'audio', readyState: 'live', enabled: true, stop() { this.readyState = 'ended'; }, getSettings() { return {}; } }; window.__tracks.push(t); return { getTracks: () => [t], getAudioTracks: () => [t] }; };
  const md = navigator.mediaDevices || {};
  md.getUserMedia = () => { window.__gum++; if (window.__deny) { const e = new Error('Permission denied'); e.name = 'NotAllowedError'; return Promise.reject(e); } return new Promise(ok => { if (window.__auto) ok(mk()); else window.__wait.push(() => ok(mk())); }); };
  if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: md });
  window.__open = () => window.__tracks.filter(t => t.readyState === 'live').length;
  /* what the site's own counters see: a click that reaches the page with its phone link still readable */
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href^="tel:"]'); if (a) { window.__seen.push(1); if (window.__noDial) e.preventDefault(); window.__dialed = (window.__dialed || 0) + (e.defaultPrevented && !window.__noDial ? 0 : 1); } });
};
let hits = 0, busy = false, ask = {}, slow = 0;
function serve(root) {
  return new Promise(done => {
    const s = http.createServer((req, res) => {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (p.startsWith('/api/') || p.includes('..')) { res.statusCode = 503; return res.end('{}'); }
      let f = path.join(root, p.endsWith('/') ? p + 'index.html' : p); if (!path.extname(f)) f = path.join(f, 'index.html');
      fs.readFile(f, (e, b) => { if (e) { res.statusCode = 404; return res.end(); } res.setHeader('content-type', TYPES[path.extname(f).slice(1)] || 'application/octet-stream'); res.end(b); });
    });
    s.listen(0, '127.0.0.1', () => done(s));
  });
}
const rows = [];
function check(name, ok, detail) { rows.push(!!ok); console.log((ok ? '  ok   ' : '  FAIL ') + name + (ok ? '' : ' · ' + String(detail).replace(/\d{3}[-) ]+\d{3}-\d{4}/g, '(number)').slice(0, 700))); }
const br = await pw[ENGINE].launch();
const UA = {
  laptop: undefined,
  ipad: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1',
  pixel: 'Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'
};
const KIND = {
  computer: { viewport: { width: 1440, height: 900 }, screen: { width: 1440, height: 900 } },
  'touch laptop': { viewport: { width: 1280, height: 720 }, screen: { width: 1280, height: 800 }, hasTouch: true, fingers: 10 },
  iPad: { viewport: { width: 820, height: 1180 }, screen: { width: 820, height: 1180 }, hasTouch: true, fingers: 5, userAgent: UA.ipad },
  iPhone: { viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 }, hasTouch: true, fingers: 5, isMobile: true, userAgent: UA.iphone },
  'iPhone, desktop site': { viewport: { width: 980, height: 1800 }, screen: { width: 390, height: 844 }, hasTouch: true, fingers: 5, userAgent: UA.ipad },
  'Android phone': { viewport: { width: 412, height: 915 }, screen: { width: 412, height: 915 }, hasTouch: true, fingers: 5, isMobile: true, userAgent: UA.pixel }
};
async function open(site, kind, url, base) {
  const { fingers, ...opt } = KIND[kind], ctx = await br.newContext(opt); if (fingers) await ctx.addInitScript(() => Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 })); const page = await ctx.newPage(); page.errs = [];
  page.on('pageerror', e => page.errs.push(String(e.message).slice(0, 160)));
  await page.route(u => !String(u).startsWith(base), r => r.fulfill({ status: 200, contentType: r.request().resourceType() === 'script' ? 'text/javascript' : 'text/plain', body: '' }));
  await page.route('**/api/create-web-call', async r => { hits++; try { ask = JSON.parse(r.request().postData() || '{}'); } catch (e) {} if (slow) await sleep(slow);
    await r.fulfill({ status: busy ? 429 : 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: busy ? '{"ok":false,"error":"limit","reason":"daily_cap"}' : '{"ok":true,"access_token":"local-test-pass","call_id":"local-test-call"}' }).catch(() => {}); });
  await page.route('**/assets/js/vendor/voice-web-*.js', r => r.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: SDK }));
  await page.addInitScript(INIT);
  await page.goto(base + url, { waitUntil: 'load' }); await sleep(500);
  return { ctx, page };
}
/* every phone link on the page a visitor can see right now, marked so the test can find it again */
const mark = page => page.evaluate(() => { let n = 0; document.querySelectorAll('a[href^="tel:"]').forEach(a => { const r = a.getBoundingClientRect(), c = getComputedStyle(a); if (r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && !a.closest('.pt-sheet,details:not([open]),[aria-hidden=true]')) a.setAttribute('data-t', ++n); }); return n; });
const S = (page, n) => page.evaluate(n => { const a = document.querySelector('[data-t="' + n + '"]'), r = a.getBoundingClientRect(), c = getComputedStyle(a), note = document.querySelector('.dc-note'), nr = note && note.getBoundingClientRect(), sib = a.nextElementSibling || a.parentElement.nextElementSibling, s = sib && sib.getBoundingClientRect();
  return { html: a.innerHTML, text: a.textContent.replace(/\s+/g, ' ').trim(), aria: a.getAttribute('aria-label'), css: a.getAttribute('style'), w: r.width, h: r.height, x: r.left + scrollX, y: r.top + scrollY, sx: s ? s.left + scrollX : 0, sy: s ? s.top + scrollY : 0, bg: c.backgroundColor, ink: c.color, dc: a.getAttribute('data-dc'), line: a.hasAttribute('data-dc-line'), dock: !!document.querySelector('.lw-dock'), room: !!a.closest('.bk-b4[data-dc-room]'), gap: note && !note.hidden && a.closest('.bk-b4') ? Math.round(a.closest('.bk-b4').getBoundingClientRect().bottom - nr.bottom) : 99, busy: a.getAttribute('aria-busy'),
    note: note && !note.hidden ? note.textContent : '', noteIn: !note || note.hidden || (nr.left >= 0 && nr.right <= document.documentElement.clientWidth && nr.top >= 0 && nr.bottom <= innerHeight + 1), fits: a.scrollWidth <= a.clientWidth + 1 || c.display === 'inline',
    state: window.deskCall ? window.deskCall.state() : 'none', pwc: window.__pwc ? window.__pwc.state : 'none', openMic: window.__open(), gum: window.__gum, seen: window.__seen.length, page: document.documentElement.scrollHeight, side: document.documentElement.scrollWidth - document.documentElement.clientWidth }; }, n);
const click = async (page, n) => { const l = page.locator('[data-t="' + n + '"]'); await l.scrollIntoViewIfNeeded(); await l.click({ timeout: 4000 }); };
const until = (page, st) => page.waitForFunction(s => window.deskCall && window.deskCall.state() === s, st, { timeout: 7000 }).then(() => true, () => false);
const near = (a, b) => Math.abs(a - b) < 0.6;

for (const [key, site] of Object.entries(SITES)) {
  if (ONLY && ONLY !== key) continue;
  const srv = await serve(site.root), base = 'http://127.0.0.1:' + srv.address().port;
  try {
    if (!PART || PART === 'links') for (const kind of ['computer', 'touch laptop', 'iPad'].filter(k => k.endsWith(arg('--kind', '')))) for (const url of kind === 'computer' ? site.pages : site.pages.slice(0, 2)) {
      const { ctx, page } = await open(site, kind, url, base), bad = [];
      /* walk the page once, so pictures, players and the calendar are in place before anything is measured */
      await page.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 500) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); } scrollTo(0, 0); }); await page.mouse.click(4, 400); await sleep(/book/.test(url) ? 4000 : 1500);   /* without a network the calendar gives up after about three seconds */
      const n = await mark(page);
      let i, shot = 0;
      for (i = 1; i <= n; i++) {
        try {
          hits = 0; await page.locator('[data-t="' + i + '"]').scrollIntoViewIfNeeded(); await page.locator('[data-t="' + i + '"]').hover(); await sleep(400); const a = await S(page, i);
          await click(page, i); const up = await until(page, 'live'); await sleep(650); const b = await S(page, i);
          if (OUT && b.dc === 'live') { shot++; await page.screenshot({ path: path.join(OUT, [key, kind.replace(/\W+/g, '-'), url.replace(/\W+/g, '_'), i].join('-') + '.png') }); }
          await click(page, i); await sleep(1000); const c = await S(page, i), why = [];
          if (!up || b.dc !== 'live' || !/^End call\s?0:0\d$/.test(b.text) || b.aria !== 'End call') why.push('not live in the button: ' + b.text + '/' + b.dc + '/' + b.pwc);
          if (b.bg !== 'rgb(190, 26, 26)' || b.ink !== 'rgb(255, 255, 255)') why.push('color ' + b.bg + ' ' + b.ink);
          if ((!near(a.h, b.h) && !b.line) || !near(a.x, b.x) || (!near(a.y, b.y) && !b.line)) why.push('the button moved ' + [a.x, a.y, a.w, a.h, b.x, b.y, b.w, b.h].map(Math.round));
          if (!near(a.sy, b.sy) || (a.page !== b.page && !b.dock && !b.room)) why.push('the page moved ' + [a.sx, a.sy, b.sx, b.sy, a.page, b.page].map(Math.round));
          if (b.gap < 16) why.push('the line is ' + b.gap + 'px from the foot of the band');   /* a booking page's last band makes room for the line, so it never sits on the footer divider */
          if (!b.fits) why.push('the words do not fit'); if (!b.noteIn) why.push('the line is off the screen'); if (b.side > 0) why.push('sideways ' + b.side);
          if (!b.note.startsWith('Talking to ')) why.push('line: ' + b.note);
          if (hits !== 1 || b.openMic !== 1) why.push('requests ' + hits + ' mic ' + b.openMic);
          if (b.seen - a.seen !== 1 || c.seen !== b.seen) why.push('counted ' + (b.seen - a.seen) + ' then ' + (c.seen - b.seen));
          if (c.html !== a.html || c.aria !== a.aria || (c.css || '').replace(/--glow[^;]*;?\s*/g, '') !== (a.css || '').replace(/--glow[^;]*;?\s*/g, '') || c.dc || c.busy || c.note || c.openMic || c.pwc !== 'idle') why.push('not back as it was: ' + JSON.stringify([c.aria === a.aria, c.css, c.dc, c.busy, c.note, c.openMic, c.pwc]));
          if (ask.brand !== site.brand && !(url === '/live/')) why.push('agent ' + ask.brand);
          if (why.length) bad.push('link ' + i + ' "' + a.text + '": ' + why.join(' ; '));
        } catch (e) { bad.push('link ' + i + ': ' + String(e.message).split('\n')[0]); }
      }
      check(`${key} ${kind} ${url} · ${n} phone links talk in the button and go back as they were`, n > 0 && !bad.length && !page.errs.length, bad.concat(page.errs).join(' | ') || 'no links');
      await ctx.close();
    }
    if (!PART || PART === 'talk') {
      let { ctx, page } = await open(site, 'computer', site.pages[1], base), n = await mark(page), a, b, c;
      const two = await page.evaluate(() => { const l = [...document.querySelectorAll('[data-t]')]; return l.length > 1 ? 2 : 1; });
      a = await S(page, 1); hits = 0;
      check(`${key} cold page: 0 mic asks, 0 call requests, no talk code loaded by this file`, a.gum === 0 && hits === 0, JSON.stringify(a));
      await page.locator('[data-t="1"]').dblclick(); await until(page, 'live'); await sleep(200); b = await S(page, 1);
      check(`${key} a double click is one press: 1 request, live`, b.dc === 'live' && hits === 1 && b.openMic === 1, JSON.stringify({ b, hits }));
      if (two === 2) {   /* the first button may leave the screen on the way: its End call then moves to a Call button in sight */
         hits = 0; await click(page, 2); await sleep(150); b = await S(page, 2); c = { dc: await page.evaluate(() => { const v = document.querySelectorAll('[data-dc=live]'); return v.length === 1 ? 'live' : v.length; }) }; check(`${key} a second phone link during a talk starts nothing and says so`, hits === 0 && /already on a call/.test(b.note) && b.pwc === 'live' && c.dc === 'live', JSON.stringify([b.note, hits, c.dc])); }
      await page.evaluate(() => window.deskCall.end()); await sleep(1100);
      await page.evaluate(() => { window.__auto = false; }); hits = 0; await click(page, 1); await sleep(800); b = await S(page, 1); await click(page, 1).catch(() => {}); await sleep(300); await page.evaluate(() => { window.__wait.splice(0).forEach(f => f()); window.__auto = true; }); await sleep(900); c = await S(page, 1);
      check(`${key} cancel before Allow: "Connecting…" first, then nothing is sent and the mic is off`, /^Connecting…$/.test(b.text) && /Click Allow/.test(b.note) && hits === 0 && c.openMic === 0 && c.html === a.html && !c.note, JSON.stringify([b.text, b.note, hits, c.openMic, c.note]));
      await sleep(900); await page.evaluate(() => { window.__deny = true; }); await click(page, 1); await sleep(900); b = await S(page, 1); await page.evaluate(() => { window.__deny = false; });
      check(`${key} mic off: one line with the number to dial, the button is back`, /^Your mic is off/.test(b.note) && /\(\d{3}\) \d{3}-\d{4}Book$/.test(b.note) && b.html === a.html && b.pwc === 'idle' && b.noteIn, b.note);
      await page.mouse.click(5, 300); await sleep(900); busy = true; await click(page, 1); await sleep(1200); b = await S(page, 1); busy = false;
      check(`${key} a call that did not connect: one honest line, the number to dial, our own Book link, the mic is off`, /^That didn't connect\. Tap to try again, or call us now\./.test(b.note) && /\(\d{3}\) \d{3}-\d{4}/.test(b.note) && /Book$/.test(b.note) && b.openMic === 0 && b.html === a.html, b.note);
      await sleep(900); await click(page, 1); await until(page, 'live'); await sleep(5600); b = await S(page, 1); const woke = await page.evaluate(() => { const u = document.querySelector('.dc-note button'), was = window.__woke || 0; if (u) u.click(); return [u ? u.textContent : '', (window.__woke || 0) - was]; }); await sleep(400); c = await S(page, 1);
      check(`${key} no sound: a "No sound? Click here" button, and it wakes the sound without a new call`, /No sound\? Click here/.test(b.note) && woke[1] === 1 && c.pwc === 'live' && /^(?:Talking to|$)/.test(c.note), JSON.stringify([b.note, woke, c.note]));
      await page.evaluate(() => scrollTo(0, 0)); await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight / 2)); await sleep(700);
      b = await page.evaluate(() => { const v = document.querySelector('a[data-dc=live]'), q = document.querySelector('.dc-note button.dc-end'), r = (v || q) && (v || q).getBoundingClientRect(), n = document.querySelector('.dc-note').getBoundingClientRect(); return { face: !!v, button: !!q, on: (!!r && r.top >= 0 && r.top < innerHeight) || (!!q && q.getBoundingClientRect().top < innerHeight), note: [n.top, n.bottom, innerHeight].map(Math.round) }; });
      const away = await page.evaluate(() => { const v = document.querySelector('a[data-dc=live]'), r = v && v.getBoundingClientRect(); const seen = !!r && r.bottom > 0 && r.top < innerHeight; const q = document.querySelector('.dc-note button.dc-end'); return seen || (!!q && q.getBoundingClientRect().bottom <= innerHeight); });
      check(`${key} the page moved on: an End call is still on the screen`, away, JSON.stringify(b));
      await page.evaluate(() => window.deskCall.end()); await sleep(1000);
      if (await page.evaluate(() => !!window.pushTalk)) {
        await click(page, 1); await until(page, 'live'); await page.evaluate(() => window.__pwc.end()); await sleep(500); b = await S(page, 1);
        check(`${key} ended from the voice panel: the button follows`, b.html === a.html && !b.note && b.openMic === 0, JSON.stringify(b));
        await sleep(900);
      }
      await click(page, 1); await until(page, 'live'); const end = await page.evaluate(() => { window.dispatchEvent(new Event('pagehide')); return [window.__open(), window.__sdkStop]; });
      check(`${key} leaving the page ends the talk and the mic`, end[0] === 0, JSON.stringify(end));
      check(`${key} 0 page errors`, !page.errs.length, page.errs.join(' | '));
      await ctx.close();
    }
    /* A Call link inside a menu or a drawer: the menu closes over the pressed button, by itself or by the visitor. An End call must stay in reach. */
    if (!PART || PART === 'menu') for (const kind of ['iPad', 'computer']) for (const url of site.menus || []) {
      const { ctx, page } = await open(site, kind, url, base), bad = []; let found = 0;
      const shown = () => page.evaluate(() => { const on = e => { const r = e.getBoundingClientRect(); if (r.width < 1) return false; const h = document.elementFromPoint(Math.min(innerWidth - 2, Math.max(1, r.left + r.width / 2)), Math.min(innerHeight - 2, Math.max(1, r.top + r.height / 2))); return !!h && (e.contains(h) || h.contains(e)); };
        return { at: window.deskCall.state(), end: [...document.querySelectorAll('a[data-dc=live],.dc-note:not([hidden]) button.dc-end')].filter(on).length }; });
      const doors = await page.evaluate(() => { let n = 0; document.querySelectorAll('button[aria-expanded],summary,[aria-controls]').forEach(b => { if (b.getClientRects().length && !b.closest('.pt-sheet,[data-aa-go],[data-tt-talk]') && !/push to talk/i.test(b.textContent + (b.getAttribute('aria-label') || ''))) b.setAttribute('data-door', ++n); }); return n; });
      for (let i = 1; i <= doors; i++) {
        const see = () => page.evaluate(() => [...document.querySelectorAll('a[href^="tel:"]')].map((a, k) => (a.setAttribute('data-k', k), a)).filter(a => { const r = a.getBoundingClientRect(); return r.width > 0 && getComputedStyle(a).visibility === 'visible' && (!a.checkVisibility || a.checkVisibility()) && !a.closest('.pt-sheet'); }).map(a => a.dataset.k));
        const was = await see(), door = page.locator('[data-door="' + i + '"]'); if (!(await door.isVisible().catch(() => false))) continue;
        if (!(await door.click({ timeout: 1500 }).then(() => true, () => false))) continue;
        await sleep(450); const fresh = (await see()).filter(k => !was.includes(k));
        if (fresh.length) {
          found++; const l = page.locator('[data-k="' + fresh[0] + '"]');
          await l.click({ timeout: 3000 }).catch(e => bad.push('door ' + i + ' click: ' + String(e.message).split('\n')[0])); if (!(await until(page, 'live'))) bad.push('door ' + i + ' not live');
          await sleep(900); const x = await shown(); await page.evaluate(n => { const b = document.querySelector('[data-door="' + n + '"]'); if (b.getAttribute('aria-expanded') === 'true' || (b.tagName === 'SUMMARY' && b.parentElement.open)) b.click(); }, i);
          await sleep(900); const y = await shown(); await sleep(6200); const z = await shown();
          if (OUT) await page.screenshot({ path: path.join(OUT, [key, 'menu', kind, url.replace(/\W+/g, '_'), i].join('-') + '.png') });
          for (const v of [x, y, z]) if (v.at !== 'live' || !v.end) bad.push('door ' + i + ': ' + JSON.stringify([x, y, z]));
          await page.evaluate(() => window.deskCall.end()); await sleep(1000);
        }
        await page.evaluate(n => { const b = document.querySelector('[data-door="' + n + '"]'); if (b.getAttribute('aria-expanded') === 'true' || (b.tagName === 'SUMMARY' && b.parentElement.open)) b.click(); }, i); await sleep(250);
      }
      if (found) check(`${key} ${kind} ${url} · ${found} menu or drawer with a phone link: End call stays in reach after it closes`, !bad.length && !page.errs.length, bad.concat(page.errs).join(' | '));
      else console.log(`  --   ${key} ${kind} ${url} · no phone link inside a menu`);
      await ctx.close();
    }
    if (!PART || PART === 'phone') for (const kind of ['iPhone', 'iPhone, desktop site', 'Android phone']) for (const url of site.pages) {
      const { ctx, page } = await open(site, kind, url, base); const n = await mark(page); hits = 0;
      const r = await page.evaluate(() => { window.__noDial = true; const l = [...document.querySelectorAll('[data-t]')]; l.forEach(a => a.click()); return { n: l.length, dialed: window.__dialed || 0, gum: window.__gum, desk: !!window.deskCall, faces: document.querySelectorAll('[data-dc]').length, cards: document.querySelectorAll('.tt-card,[data-event=dial_card_open]').length }; });
      await sleep(200); const talk = await page.evaluate(() => { const v = x => x.getClientRects().length > 0; return [...document.querySelectorAll('[data-tt-talk],[data-aa-go],.pt-fab,[data-pt-open],.aa-tuckbox')].length; });
      check(`${key} ${kind} ${url} · ${n} phone links dial, 0 mic asks, and Push to talk is there too`, n > 0 && r.dialed === r.n && r.gum === 0 && hits === 0 && !r.desk && !r.faces && !r.cards && talk > 0 && !page.errs.length, JSON.stringify({ ...r, talk, errs: page.errs }));
      await ctx.close();
    }
  } finally { srv.close(); }
}
await br.close();
const bad = rows.filter(x => !x).length;
console.log(`\ndesktop call check (${ENGINE}, stand-in microphone): ${rows.length} checks, ${bad} failed`);
process.exit(bad ? 1 : 0);
