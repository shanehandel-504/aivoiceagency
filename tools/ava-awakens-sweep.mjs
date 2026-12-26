#!/usr/bin/env node
/* ava-awakens-sweep.mjs · real-browser proof for the hidden AVA Awakens v2 playground (Dec 25 2026, v11.2).
   Serves this checkout (clean URLs, byte ranges, a local practice /api/ask) and drives /preview-ava-awakens/ on four screens:
     wk360  WebKit 360x800 · wk390  WebKit 390x844 · wk430  WebKit 430x932 · ch1440  Chromium 1440x900
   Every screen runs 3 skins x 4 shapes x 7 moves, then the tap, the typed questions, the two cheer gates, the tour, Mode B,
   reduced motion, Pause Motion, measured text contrast and the five-spot homepage trip.
   Where WebKit is not installed (a cloud runner) the three phone screens run in Chromium with phone emulation, and every line and
   the report say "chromium-emulated" so nobody reads it as WebKit proof. Run it on the Left PC for the true WebKit pass.
   It sends nothing outside this machine: every request to another host is answered here with an empty body.

   node tools/ava-awakens-sweep.mjs [--out /tmp/aa-sweep] [--sheets | --sheets-only] [--jobs 4] [--only wk390,ch1440] [--quick]
   Exit 0 = every check passed · 1 = a check failed (each one is printed). */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), val = k => { const i = args.indexOf(k); return i > -1 ? args[i + 1] : ''; };
const OUT = path.resolve(val('--out') || '/tmp/aa-sweep'), ONLYSHEETS = args.includes('--sheets-only'), SHEETS = ONLYSHEETS || args.includes('--sheets'), QUICK = args.includes('--quick');
const JOBS = Math.max(1, +val('--jobs') || 4), ONLY = val('--only') ? val('--only').split(',') : null, MIN = +val('--contrast') || 7;
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch (e) { pw = createRequire('/')('playwright'); }
const sleep = ms => new Promise(r => setTimeout(r, ms));

const PAGE = '/preview-ava-awakens/', HOME = PAGE + '?view=homepage-5spots';
const SKINS = ['ava', 'aic', 'ai100x'], SHAPES = ['chirp', 'flick', 'comet', 'wink'];
const LINES = { peek: "I'm not just here to look cute.", hop: 'I can do more than bounce.', kaboom: ['Go ahead. Push my buttons.', 'Go ahead and push my buttons.'], parkour: 'Your toughest phone question. Go.',
  somersault: ['You found me. Now what?', 'Poke me. I talk back.'], tap: "Ha. Knew you would. What's your toughest phone question?", price: "I'm good on the phone. Put me to work.", footer: 'Psst. Down here.' };
const STEPS = ['Reading your question', 'Checking your business rules', 'Building your phone plan'];

const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
  webp: 'image/webp', ico: 'image/x-icon', mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', woff2: 'font/woff2', woff: 'font/woff', txt: 'text/plain; charset=utf-8', xml: 'application/xml' };
/* the local practice answer service. The words FAILTEST, FALLBACKTEST and SLOWTEST in a question pick its three other outcomes. */
function serve(dir) {
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x'); let p = decodeURIComponent(u.pathname);
    if (p === '/api/ask') {
      let body = ''; req.on('data', c => { body += c; }); req.on('end', () => {
        let q = ''; try { q = String(JSON.parse(body).q || ''); } catch (e) {}
        res.setHeader('content-type', 'application/json');
        if (/FAILTEST/.test(q)) { res.statusCode = 500; return res.end('{"ok":false}'); }
        if (/FALLBACKTEST/.test(q)) return res.end(JSON.stringify({ ok: true, mode: 'fallback', reply: 'Here is the short version while the full answer loads.' }));
        const say = () => res.end(JSON.stringify({ ok: true, mode: 'brain', reply: 'We answer every call for you, day and night. Tell me how your phones run today.' }));
        if (/SLOWTEST/.test(q)) setTimeout(say, 1600); else say();
      });
      return;
    }
    if (p.startsWith('/api/')) { res.statusCode = 503; res.setHeader('content-type', 'application/json'); req.resume(); return res.end('{"ok":false}'); }
    if (p.includes('..')) { res.statusCode = 400; return res.end(); }
    if (p.startsWith('/_vercel/')) { res.setHeader('content-type', 'text/javascript'); return res.end(''); }
    const tries = p.endsWith('/') ? [p + 'index.html'] : [p, p + '.html', p + '/index.html'];
    const f = tries.map(t => path.join(dir, t)).find(t => fs.existsSync(t) && fs.statSync(t).isFile());
    if (!f) { res.statusCode = 404; res.setHeader('content-type', 'text/plain'); return res.end('not found'); }
    const size = fs.statSync(f).size, ext = f.split('.').pop().toLowerCase(), range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    res.setHeader('content-type', TYPES[ext] || 'application/octet-stream'); res.setHeader('accept-ranges', 'bytes'); res.setHeader('cache-control', 'no-store');
    if (range) {
      const a = range[1] ? +range[1] : 0, b = range[2] ? Math.min(+range[2], size - 1) : size - 1;
      res.statusCode = 206; res.setHeader('content-range', `bytes ${a}-${b}/${size}`); res.setHeader('content-length', b - a + 1);
      return fs.createReadStream(f, { start: a, end: b }).pipe(res);
    }
    res.setHeader('content-length', size); fs.createReadStream(f).pipe(res);
  });
  return new Promise(ok => srv.listen(0, '127.0.0.1', () => ok({ srv, base: 'http://127.0.0.1:' + srv.address().port })));
}

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
const SCREENS = [
  { id: 'wk360', engine: 'webkit', w: 360, h: 800, phone: true }, { id: 'wk390', engine: 'webkit', w: 390, h: 844, phone: true },
  { id: 'wk430', engine: 'webkit', w: 430, h: 932, phone: true }, { id: 'ch1440', engine: 'chromium', w: 1440, h: 900, phone: false },
].filter(s => !ONLY || ONLY.includes(s.id));

/* runs in the page before any of its scripts: counts microphone asks (and refuses them), every sound that was started, every audio engine
   that was built, every buzz, and keeps a frame-by-frame watch on what AVA does during a move. */
const INIT = `(() => {
  window.__gum = 0; window.__media = []; window.__ac = 0; window.__buzz = 0; window.__cls = 0; window.__clsBy = [];
  const md = navigator.mediaDevices || (Object.defineProperty(navigator, 'mediaDevices', { value: {}, configurable: true }), navigator.mediaDevices);
  md.getUserMedia = function () { window.__gum++; return Promise.reject(new DOMException('Permission denied', 'NotAllowedError')); };
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { if (!window.__media.includes(this)) window.__media.push(this); return play.apply(this, arguments); };
  ['AudioContext', 'webkitAudioContext'].forEach(function (k) { const C = window[k]; if (!C) return; window[k] = function () { window.__ac++; return new C(); }; window[k].prototype = C.prototype; });
  try { navigator.vibrate = function () { window.__buzz++; return true; }; } catch (e) {}
  try { new PerformanceObserver(function (l) { l.getEntries().forEach(function (e) { if (e.hadRecentInput) return; window.__cls += e.value; (e.sources || []).forEach(function (s) { const n = s.node && s.node.nodeType === 1 ? s.node : s.node && s.node.parentElement; window.__clsBy.push(Math.round(e.startTime) + 'ms ' + (n ? (n.id || n.className || n.tagName) : '?') + ' y' + Math.round(s.previousRect.y) + '>' + Math.round(s.currentRect.y) + ' h' + Math.round(s.previousRect.height) + '>' + Math.round(s.currentRect.height)); }); }); }).observe({ type: 'layout-shift', buffered: true }); window.__clsOn = true; } catch (e) { window.__clsOn = false; }
  window.__watch = {
    on: false, seen: {},
    start() {
      const s = this.seen = { cls: {}, moods: {}, steps: {}, fx: 0, emoji: '', over: 0, big: 0, small: 9, sizes: {}, curtain: false, bub: {} };
      this.on = true; const self = this;
      (function tick() {
        if (!self.on) return;
        const k = window.__aa, de = document.documentElement;
        s.over = Math.max(s.over, de.scrollWidth - window.innerWidth);
        if (k) {
          const c = k.isOpen() ? k.big : k.small, h = c.el, fly = h.querySelector('.aa-fly');
          h.classList.forEach(function (x) { s.cls[x] = 1; });
          if (h.getAttribute('data-mood')) s.moods[h.getAttribute('data-mood')] = 1;
          if (fly) { const m = /matrix\\(([^)]+)\\)/.exec(getComputedStyle(fly).transform), p = m ? m[1].split(',').map(parseFloat) : [1, 0], r = Math.sqrt(p[0] * p[0] + p[1] * p[1]); s.big = Math.max(s.big, r); s.small = Math.min(s.small, r); s.sizes[r.toFixed(2)] = 1; }
          const fx = h.querySelector('.aa-fx'); if (fx && fx.childElementCount) { s.fx = Math.max(s.fx, fx.childElementCount); s.emoji = s.emoji || fx.textContent.trim(); }
          document.querySelectorAll('.aa-chat .aa-step').forEach(function (e) { s.steps[e.textContent.trim()] = 1; });
          if (document.querySelector('.aa-curtain')) s.curtain = true;
          document.querySelectorAll('.aa-bub:not([hidden]) .aa-bub-go').forEach(function (e) { s.bub[e.textContent] = 1; });
        }
        requestAnimationFrame(tick);
      })();
    },
    stop() { this.on = false; const s = this.seen; return { cls: Object.keys(s.cls), moods: Object.keys(s.moods), steps: Object.keys(s.steps), fx: s.fx, emoji: s.emoji, over: s.over, big: +s.big.toFixed(2), small: +s.small.toFixed(2), sizes: Object.keys(s.sizes), curtain: s.curtain, bub: Object.keys(s.bub) }; }
  };
  /* where the fixed parts of the page sit, so a move can be shown to have pushed nothing */
  window.__anchors = function () {
    const out = {}; document.querySelectorAll('h1,h2,.acts,#tour,section.band,#price-card,footer,#dock,.aa-line,[data-aa-spot]').forEach(function (e, i) {
      if (!e.getClientRects().length) return; const r = e.getBoundingClientRect();
      out[(e.id || e.tagName + i)] = [Math.round(r.left + window.scrollX), Math.round(r.top + window.scrollY), Math.round(r.width), Math.round(r.height)]; });
    return out;
  };
  /* text contrast, measured on what is painted: every visible piece of text against the surface behind it */
  window.__contrast = function (min) {
    function parse(c) { const m = /rgba?\\(([^)]+)\\)/.exec(c || ''); if (!m) return null; const p = m[1].split(/[ ,\\/]+/).filter(Boolean).map(parseFloat); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; }
    function over(top, under) { const a = top[3]; return [top[0] * a + under[0] * (1 - a), top[1] * a + under[1] * (1 - a), top[2] * a + under[2] * (1 - a), 1]; }
    function lum(c) { const f = c.slice(0, 3).map(function (v) { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; }
    function ratio(a, b) { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }
    function behind(el) {
      const stack = []; let alpha = 1;
      for (let e = el; e; e = e.parentElement) {
        const cs = getComputedStyle(e), grads = (cs.backgroundImage || '').match(/rgba?\\([^)]+\\)/g);
        if (grads && /gradient/.test(cs.backgroundImage)) { grads.forEach(function (g) { stack.push({ any: parse(g) }); }); }
        const bg = parse(cs.backgroundColor); if (bg && bg[3] > 0) { stack.push({ c: bg }); if (bg[3] === 1 && !(grads && /gradient/.test(cs.backgroundImage))) break; }
      }
      /* the surfaces, deepest first: each plain colour is laid over what is under it; each gradient stop is tried as its own surface */
      let bases = [[255, 255, 255, 1]];
      stack.reverse().forEach(function (s) { if (s.c) bases = bases.map(function (b) { return over(s.c, b); }); else if (s.any) bases = bases.concat([over(s.any, bases[0])]); });
      return bases;
    }
    function fade(el) { let o = 1; for (let e = el; e; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity); return o; }
    const bad = [], seen = new Set(); let n = 0, low = 99;
    function test(el, color, what) {
      const fg0 = parse(color); if (!fg0) return; const o = fade(el); if (o < .05) return;
      fg0[3] *= o; const bases = behind(el); let worst = 99;
      bases.forEach(function (b) { worst = Math.min(worst, ratio(over(fg0, b), b)); });
      n++; low = Math.min(low, worst);
      if (worst < min) { const key = what.slice(0, 40) + '|' + color; if (!seen.has(key)) { seen.add(key); bad.push(worst.toFixed(2) + ' ' + JSON.stringify(what.slice(0, 48)) + ' ' + color + ' in ' + (el.className || el.tagName)); } }
    }
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let t;
    while ((t = walk.nextNode())) {
      const txt = t.nodeValue.trim(), el = t.parentElement; if (!txt || !el || /^(SCRIPT|STYLE|NOSCRIPT|TITLE)$/.test(el.tagName)) continue;
      if (el.closest('.aa-sr,[hidden],svg')) continue;
      const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      const range = document.createRange(); range.selectNodeContents(t); const r = range.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue;
      test(el, cs.color, txt);
    }
    document.querySelectorAll('input[placeholder]').forEach(function (i) { if (!i.getClientRects().length || i.closest('[hidden]')) return; test(i, getComputedStyle(i, '::placeholder').color, 'placeholder: ' + i.placeholder); });
    return { n: n, low: +low.toFixed(2), bad: bad };
  };
  /* is the typing box clear: its middle, the spot where the first letter goes, and its send button must be the top thing there */
  window.__clear = function () {
    const k = window.__aa; if (!k) return 'no dock'; if (k.isOpen()) return ''; const i = k.input, s = k.bar.querySelector('.aa-send'), r = i.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) return '';
    const cs = getComputedStyle(i), y = r.top + r.height / 2, pts = [[r.left + r.width / 2, y, i], [r.left + parseFloat(cs.paddingLeft) + 6, y, i]], q = s.getBoundingClientRect();
    pts.push([q.left + q.width / 2, q.top + q.height / 2, s]);
    for (const p of pts) { const e = document.elementFromPoint(p[0], p[1]); if (e && e.closest('#bar')) continue;   /* scrolled under the owner's own test bar: not a cover */
      if (!e || !(e === p[2] || p[2].contains(e))) return 'covered at ' + Math.round(p[0]) + ',' + Math.round(p[1]) + ' by ' + (e ? (e.className && e.className.baseVal != null ? e.className.baseVal : e.className) || e.tagName : 'nothing'); }
    const f = k.small.el.querySelector('.aa-fly').getBoundingClientRect(), txt = r.left + parseFloat(cs.paddingLeft);
    if (k.parked() && f.right > txt + 2) return 'AVA reaches ' + Math.round(f.right - txt) + 'px into the words';
    return '';
  };
})();`;

const fails = [], rows = [];
let portNoise = 0;
/* A scaled Windows display (the Left PC runs at about 120%) makes real WebKit lay a "390" window out about 325 CSS pixels wide and
   report a one pixel overhang on an empty page. calibrate() finds the window size that gives the true CSS width and measures that
   empty-page overhang, so the sideways-scroll checks judge our page and not the display setting. On a 100% display it changes nothing. */
async function calibrate(br, screen) {
  const BLANK = '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><div style="height:10px"></div>';
  const probe = async (w, h) => { const c = await br.newContext({ viewport: { width: w, height: h } }), p = await c.newPage(); await p.setContent(BLANK);
    const m = await p.evaluate(() => ({ iw: innerWidth, ih: innerHeight, over: document.documentElement.scrollWidth - innerWidth })); await c.close(); return m; };
  let m = await probe(screen.w, screen.h); screen.vw = screen.w; screen.vh = screen.h; screen.slack = Math.max(0, m.over); screen.css = m.iw;
  if (m.iw === screen.w) return;
  const k = screen.w / m.iw, vh = Math.round(screen.h * k);
  for (let w = Math.floor(screen.w * k) - 2; w <= Math.ceil(screen.w * k) + 3; w++) { m = await probe(w, vh); if (m.iw === screen.w) { screen.vw = w; screen.vh = vh; screen.slack = Math.max(0, m.over); screen.css = m.iw; screen.scaled = +k.toFixed(3); return; } }
}
function check(tag, name, ok, detail) { rows.push({ tag, name, ok: !!ok, detail: detail == null ? '' : String(detail) }); if (!ok) { fails.push(`${tag} · ${name}${detail == null ? '' : ' · ' + detail}`); console.log(`  FAIL ${tag} · ${name} ${detail == null ? '' : '· ' + detail}`); } }

async function context(screen, more) {
  const br = screen.real ? screen.br : screen.fallback;
  return br.newContext(Object.assign({ viewport: { width: screen.vw || screen.w, height: screen.vh || screen.h }, deviceScaleFactor: 1 },
    screen.phone ? Object.assign({ hasTouch: true, userAgent: IPHONE }, screen.real && screen.engine === 'webkit' ? {} : { isMobile: true }) : {}, more || {}));
}
async function open(ctx, base, url) {
  const page = await ctx.newPage(), st = { errors: [], api: 0, audio: 0, out: 0 };
  page.on('console', m => { if (m.type() !== 'error' || /Failed to load resource/.test(m.text())) return; if (/Button failed to load, iconName = .*AdwaitaLayoutTraits/.test(m.text())) { portNoise++; return; } st.errors.push(m.text().slice(0, 200)); });
  page.on('pageerror', e => st.errors.push('pageerror: ' + String(e.message).slice(0, 200)));
  page.on('request', r => { const u = r.url(); if (/\/api\//.test(u)) st.api++; if (/\.(m4a|mp3|wav)(\?|$)/.test(u)) st.audio++; if (!u.startsWith(base) && !/^(data|blob|about):/.test(u)) st.out++; });
  page.on('response', r => { if (r.url().startsWith(base) && r.status() >= 400 && !/\/api\//.test(r.url())) st.errors.push(r.status() + ' ' + r.url().slice(base.length)); });
  await page.route(u => !String(u).startsWith(base), r => { const t = r.request().resourceType(); r.fulfill({ status: 200, contentType: t === 'script' ? 'text/javascript' : t === 'stylesheet' ? 'text/css' : t === 'font' ? 'font/woff2' : 'text/plain', body: '' }); });
  await page.addInitScript(INIT);
  for (let n = 0; ; n++) { try { await page.goto(base + url, { waitUntil: 'load' }); break; } catch (e) { if (n >= 2 || !/Could not connect|ECONNREFUSED|ECONNRESET/i.test(String(e.message))) throw e; await sleep(800); } }
  await page.waitForFunction(() => !!window.__aa, null, { timeout: 8000 });
  return { page, st };
}
const quiet = (page, ms) => page.waitForFunction(() => { const k = window.__aa; return !k.small.busy() && !k.big.busy(); }, null, { timeout: ms || 9000 }).catch(() => {});
const over = (page, screen) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth).then(v => v - (screen.slack || 0));
const same = (a, b) => { const out = []; for (const k of Object.keys(a)) if (b[k] && a[k].join() !== b[k].join()) out.push(`${k} ${a[k].join(',')} -> ${b[k].join(',')}`); return out; };
async function shut(page) { await page.evaluate(() => { const k = window.__aa; if (k.isOpen()) k.close(); }); await sleep(120); }

/* ---- one skin, one shape, on one screen: the seven moves, each from a clean start ---- */
async function sevenMoves(screen, base, skin, shape, still) {
  const tag = `${screen.id} ${skin} ${shape}` + (still ? ' ' + still : ''), ctx = await context(screen, still === 'reduced' ? { reducedMotion: 'reduce' } : {});
  const { page, st } = await open(ctx, base, `${PAGE}#b=${skin}&s=${shape}` + (still === 'paused' ? '&p=1' : ''));
  await sleep(500);
  const size = await page.evaluate(() => { const k = window.__aa, a = k.small.el.getBoundingClientRect(), b = k.el.querySelector('.aa-go'), p = b.querySelector('.aa-pill').getBoundingClientRect(), g = b.getBoundingClientRect();
    return { ava: Math.round(a.width), pill: [Math.round(p.width), Math.round(p.height)], above: Math.round(p.top - a.top), mid: Math.abs((a.left + a.width / 2) - (p.left + p.width / 2)), one: b.tagName === 'BUTTON' && b.contains(k.small.el), shape: k.shape(), brand: k.brand(), tapH: Math.round(g.height),
      glow: getComputedStyle(k.el).getPropertyValue('--aa-c').trim() }; });
  const want = screen.w >= 768 ? 120 : 96, GLOW = { ava: '#E63926', aic: '#F5A623', ai100x: '#0052FF' };
  check(tag, `AVA rests ${want}px wide`, size.ava === want, size.ava);
  check(tag, 'AVA sits centered above the pill, in one button', size.one && size.mid <= 1.5 && size.above > want * .5, JSON.stringify(size));
  check(tag, 'the pill is a 48px tap target or better', size.pill[1] >= 48 && size.tapH >= 48, size.pill.join('x'));
  check(tag, 'the skin and shape from the link are the ones on screen', size.shape === shape && size.brand === skin && size.glow.toUpperCase() === GLOW[skin], `${size.brand} ${size.shape} ${size.glow}`);
  const base0 = await page.evaluate(() => window.__anchors());
  const run = async (name, ms, after) => {
    await shut(page); await page.evaluate(() => { window.scrollTo(0, 0); window.__aa.said.length = 0; }); await sleep(still ? 60 : 250);
    await page.evaluate(() => window.__watch.start());
    const ok = await page.evaluate(n => document.querySelector(`#moves [data-m="${n}"]`).click() || true, name);
    await sleep(still ? (name === 'steps' ? 2700 : name === 'kaboom' ? 1100 : 900) : ms); if (!still) await quiet(page, 4000);
    const seen = await page.evaluate(() => window.__watch.stop());
    const now = await page.evaluate(() => { const k = window.__aa; return { said: k.said.slice(), open: k.isOpen(), parked: k.parked(), state: k.state(), log: k.log.slice(-12), cheers: k.cheers.slice(), first: (k.chat.querySelector('.aa-m') || {}).textContent || '', card: !!k.chat.querySelector('.aa-plan'),
      at: k.at().kind, anims: document.getAnimations().filter(a => a.playState === 'running').length, clear: window.__clear(), tip: document.getElementById('tip').textContent }; });
    check(tag, `${name}: the page is not pushed sideways`, seen.over - (screen.slack || 0) <= 0 && await over(page, screen) <= 0, seen.over);
    check(tag, `${name}: the typing box, its cursor spot and its send button stay clear`, !now.clear, now.clear);
    await after(seen, now);
    if (still) check(tag, `${name}: nothing is left moving`, now.anims === 0, now.anims);
  };
  const has = (said, want) => [].concat(want).some(l => said.includes(l));
  await run('peek', 2700, (seen, now) => {
    check(tag, 'Rim Peek: says its line', has(now.said, LINES.peek), now.said.join(' | '));
    if (!still) check(tag, 'Rim Peek: AVA dips behind the pill and its top part perks first', seen.cls.includes('is-behind') && seen.cls.includes('p-perk') && seen.cls.includes('is-wink'), seen.cls.join(' '));
  });
  await run('hop', 2800, (seen, now) => {
    check(tag, 'Hop & Squash: says its line', has(now.said, LINES.hop), now.said.join(' | '));
    if (!still) check(tag, 'Hop & Squash: grows to 1.85 times inside its own room', seen.big >= 1.8 && seen.big <= 1.9, seen.big);
  });
  await run('kaboom', 3000, (seen, now) => {
    check(tag, 'Charge + KABOOM: says its line, then opens the chat with the comeback', has(seen.bub.concat(now.said), LINES.kaboom) && now.open && now.first === LINES.tap, `${now.said.join(' | ')} / ${now.first}`);
    if (!still) check(tag, 'Charge + KABOOM: charges, then bursts', seen.cls.includes('is-full') && seen.cls.includes('is-boom'), seen.cls.join(' '));
  });
  await run('parkour', 5400, (seen, now) => {
    check(tag, 'Box Parkour: says its line', has(now.said, LINES.parkour), now.said.join(' | '));
    if (!still) check(tag, 'Box Parkour: shrinks to 0.75, grows to 1.8, then lands in the seat left of the box', seen.sizes.includes('0.75') && seen.sizes.includes('1.80') && seen.big <= 1.95 && now.parked, `${seen.small} ${seen.big} parked ${now.parked}`);
  });
  await run('somersault', 3000, (seen, now) => {
    check(tag, 'Somersault Bar: says one of its two lines at the bar', has(now.said, LINES.somersault) && now.at === 'reveal', `${now.said.join(' | ')} at ${now.at}`);
    if (!still) check(tag, 'Somersault Bar: the cover rolls away and the bar is left clear', seen.curtain && seen.cls.includes('p-tuck'), `curtain ${seen.curtain}`);
  });
  const bar = await page.evaluate(() => { const b = document.querySelector('#spot-reveal [data-aa-go]'), r = b.getBoundingClientRect(), e = document.elementFromPoint(r.left + 40, r.top + r.height / 2); return { left: !document.querySelector('.aa-curtain'), top: !!e && b.contains(e) }; });
  check(tag, 'Somersault Bar: its Let\'s Chat bar can be tapped afterwards', bar.left && bar.top, JSON.stringify(bar));
  await run('steps', 3300, (seen, now) => {
    check(tag, 'Emoji + Real Steps: the three real steps show, in order, and nothing else', seen.steps.join('|') === STEPS.join('|'), seen.steps.join(' | '));
    check(tag, still ? 'Emoji + Real Steps: one emoji shows as a still badge' : 'Emoji + Real Steps: one emoji is tossed', seen.fx === 1 && /[\u{1F44D}\u2728]/u.test(seen.emoji), `${seen.fx} ${seen.emoji}`);
    check(tag, 'Emoji + Real Steps: the cheer comes only once a checked plan lands', now.cheers.join() === 'plan' && now.card && now.log.includes('submitted') && now.log.includes('working') && now.log.includes('result'), `${now.cheers.join()} ${now.log.join('>')}`);
  });
  await run('upset', 1500, (seen, now) => {
    check(tag, 'Upset Step-Back: no joke line, calm slate glow, drooped top, step back', !now.said.length && seen.moods.includes('calm') && seen.cls.includes('is-back') && seen.cls.includes('p-droop') && seen.cls.includes('is-frown'), `${now.said.join('|')} ${seen.moods} ${seen.cls.join(' ')}`);
  });
  await sleep(2400); if (!still) await quiet(page, 3000);
  const calm = await page.evaluate(() => { const h = window.__aa.small.el; return { mood: h.getAttribute('data-mood'), cls: h.className }; });
  check(tag, 'Upset Step-Back: AVA recovers', !calm.mood && !/is-back|p-droop|is-frown/.test(calm.cls), JSON.stringify(calm));
  await shut(page); await page.evaluate(() => { window.__aa.home(); window.scrollTo(0, 0); }); await sleep(still ? 200 : 700);
  const end = await page.evaluate(() => ({ a: window.__anchors(), cls: window.__cls, by: window.__clsBy.slice(0, 4).join(' ; '), on: window.__clsOn, gum: window.__gum, media: window.__media.length, ac: window.__ac }));
  const moved = same(base0, end.a);
  check(tag, 'seven moves later nothing on the page has shifted', !moved.length && (!end.on || end.cls < .001), moved.join('; ') || `cls ${end.cls} ${end.by}`);
  check(tag, 'the moves ask for no microphone, play no sound and send no question out', end.gum === 0 && end.media === 0 && st.api === 0 && st.audio === 0, `mic ${end.gum} sound ${end.media} api ${st.api} audio ${st.audio}`);
  check(tag, '0 console errors', !st.errors.length, st.errors.join(' | '));
  await ctx.close();
}

/* ---- once per screen: cold load, the tap, the typed questions, the two gates, Mode B, the tour, the words ---- */
async function deep(screen, base) {
  const tag = `${screen.id} deep`, ctx = await context(screen), { page, st } = await open(ctx, base, PAGE + '#b=ava&s=chirp');
  await sleep(2500);
  const cold = await page.evaluate(() => ({ gum: window.__gum, media: window.__media.length, ac: window.__ac, buzz: window.__buzz, audio: document.querySelectorAll('audio').length, state: window.__aa.state(), open: window.__aa.isOpen(),
    robots: (document.querySelector('meta[name=robots]') || {}).content || '', tel: document.querySelectorAll('a[href^="tel:"]').length, video: document.querySelectorAll('video').length, cards: document.querySelectorAll('[data-ava-price-card]:not([hidden])').length }));
  check(tag, 'cold load: 0 sound, 0 microphone asks, 0 questions sent, 0 call tokens', cold.gum === 0 && cold.media === 0 && cold.ac === 0 && cold.buzz === 0 && cold.audio === 0 && st.api === 0 && st.audio === 0, JSON.stringify(cold) + ` api ${st.api} audio ${st.audio}`);
  check(tag, 'cold load: AVA is idle and the chat is shut', cold.state === 'idle' && !cold.open);
  check(tag, 'the page is hidden from search', /noindex/.test(cold.robots) && /nofollow/.test(cold.robots) && /noarchive/.test(cold.robots), cold.robots);
  check(tag, 'no phone link and no video on the page', cold.tel === 0 && cold.video === 0, `${cold.tel} ${cold.video}`);
  const words = await page.evaluate(() => { const btns = Array.from(document.querySelectorAll('button,a,[role=button]')).filter(b => b.getClientRects().length), all = document.body.innerText;
    return { live: btns.filter(b => /\blive\b/i.test(b.innerText)).map(b => b.innerText.slice(0, 40)), cat: /curiosity killed/i.test(all), sub: all.includes('Talk or type. Your choice.'), call: btns.filter(b => b.innerText.trim().startsWith('Call Us')).length, book: btns.filter(b => b.innerText.trim() === 'Book Your Discovery Call').length,
      digits: (all.match(/\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}/g) || []).length }; });
  check(tag, 'no button says Live, and the cat line is nowhere', !words.live.length && !words.cat, words.live.join(' | '));
  check(tag, 'the sub line, Call Us and Book Your Discovery Call are all there and apart', words.sub && words.call === 1 && words.book >= 1, JSON.stringify(words));
  check(tag, 'no phone digits printed', words.digits === 0, words.digits);
  check(tag, 'no sideways scroll at rest', await over(page, screen) <= 0);
  /* the tap: on AVA's face first, then on the pill. Both are the same button. */
  const go = page.locator('#dock .aa-stage .aa-go'), box = await go.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + 30); await sleep(1100);
  let t = await page.evaluate(() => { const k = window.__aa; return { open: k.isOpen(), first: (k.chat.querySelector('.aa-m') || {}).textContent, n: k.chat.querySelectorAll('.aa-m').length, buzz: window.__buzz, exp: k.el.querySelector('.aa-go').getAttribute('aria-expanded') }; });
  check(tag, 'a tap on AVA opens the chat with the comeback line', t.open && t.first === LINES.tap && t.exp === 'true', JSON.stringify(t));
  await page.keyboard.press('Escape'); await sleep(900);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height - 20); await sleep(1100);
  t = await page.evaluate(() => { const k = window.__aa; return { open: k.isOpen(), n: k.chat.querySelectorAll('.aa-m').length }; });
  check(tag, 'a tap on the pill opens the same chat, and the comeback is not said twice', t.open && t.n === 1, JSON.stringify(t));
  const fit = await page.evaluate(() => { const r = window.__aa.chat.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), window.innerWidth, Math.round(r.bottom), window.innerHeight]; });
  check(tag, 'the chat fits the screen', fit[0] >= 0 && fit[1] <= fit[2] + 1 && fit[3] <= fit[4] + 1, fit.join(' '));
  await shut(page); await sleep(700);
  /* a typed question from the box: AVA hops to the seat on focus, and the real answer earns the small cheer */
  await page.locator('#dock .aa-bar input').focus(); await sleep(900);
  const seated = await page.evaluate(() => ({ parked: window.__aa.parked(), clear: window.__clear() }));
  check(tag, 'on focus AVA hops to the left of the box and blocks nothing', seated.parked && !seated.clear, JSON.stringify(seated));
  await page.evaluate(() => window.__watch.start());
  await page.locator('#dock .aa-bar input').fill('How do you answer after hours?'); await sleep(350);
  const draft = await page.evaluate(() => window.__aa.state());
  await page.keyboard.press('Enter'); await sleep(1700);
  let seen = await page.evaluate(() => window.__watch.stop());
  let a = await page.evaluate(() => { const k = window.__aa; return { cheers: k.cheers.slice(), log: k.log.slice(-10), msgs: Array.from(k.chat.querySelectorAll('.aa-m')).map(m => m.textContent.slice(0, 60)), card: !!k.chat.querySelector('.aa-plan') }; });
  check(tag, 'typing sets the draft state', draft === 'draft', draft);
  check(tag, 'a real answer: one emoji, a real first step, the small cheer, no plan cheer', a.cheers.slice(-1)[0] === 'answer' && !a.card && seen.steps.includes(STEPS[0]) && seen.fx === 1 && a.log.includes('submitted') && a.log.includes('result'), JSON.stringify(a) + ' ' + seen.steps.join('|'));
  check(tag, 'one question sent, to our own answer service only', st.api === 1 && st.out === 0, `api ${st.api} out ${st.out}`);
  const ask = async (q, ms) => { await page.evaluate(() => window.__watch.start()); await page.locator('.aa-chat .aa-ask input').fill(q); await page.keyboard.press('Enter'); await sleep(ms);
    const s = await page.evaluate(() => window.__watch.stop()); const r = await page.evaluate(() => { const k = window.__aa; return { cheers: k.cheers.slice(), state: k.state(), log: k.log.slice(-8), last: (Array.from(k.chat.querySelectorAll('.aa-m')).pop() || {}).textContent || '', retry: !!k.chat.querySelector('.aa-retry'), mood: k.big.el.getAttribute('data-mood') }; }); return { s, r }; };
  let x = await ask('FAILTEST please', 1500);
  check(tag, 'a failed answer is never cheered: error state, a retry button, no burst', x.r.cheers.slice(-1)[0] === 'none' && x.r.state === 'error' && x.r.retry && !x.s.cls.includes('is-boom') && !x.s.cls.includes('is-happy'), JSON.stringify(x.r) + ' ' + x.s.cls.join(' '));
  x = await ask('FALLBACKTEST please', 1700);
  check(tag, 'a fallback answer is shown but never cheered', x.r.cheers.slice(-1)[0] === 'none' && !x.s.cls.includes('is-boom') && !x.s.cls.includes('is-happy') && /short version/.test(x.r.last), JSON.stringify(x.r));
  const before = (await page.evaluate(() => window.__aa.cheers.length));
  await page.locator('.aa-chat .aa-ask input').fill('SLOWTEST please'); await page.keyboard.press('Enter'); await sleep(300); await shut(page); await sleep(2100);
  const stale = await page.evaluate(() => { const k = window.__aa; return { cheers: k.cheers.length, state: k.state(), msgs: Array.from(k.chat.querySelectorAll('.aa-m')).map(m => m.textContent).filter(m => /day and night/.test(m)).length }; });
  check(tag, 'a late answer to a dropped question changes nothing', stale.cheers === before && stale.state === 'idle' && stale.msgs === 1, JSON.stringify(stale));
  await page.evaluate(() => window.__aa.open()); await sleep(500);
  x = await ask('this is broken and I am upset', 1700);
  check(tag, 'an upset message: no emoji, no cheer, calm AVA', x.r.cheers.slice(-1)[0] === 'calm' && x.s.fx === 0 && x.r.mood === 'calm' && !x.s.cls.includes('is-boom'), JSON.stringify(x.r) + ` fx ${x.s.fx}`);
  const gates = await page.evaluate(() => { const A = window.AvaAwakens, live = { live: true }, dead = { live: false }, ok = { ok: true, mode: 'brain', reply: 'hi' }, plan = { ok: true, mode: 'practice', reply: 'hi', plan: { verified: true, rows: [['a', 'b']] } };
    return [A.hasVerifiedAnswer(ok, live), !A.hasVerifiedAnswer(ok, dead), !A.hasVerifiedAnswer({ ok: true, mode: 'fallback', reply: 'hi' }, live), !A.hasVerifiedAnswer({ ok: true, mode: 'error', reply: 'hi' }, live), !A.hasVerifiedAnswer({ ok: true, mode: 'card', reply: 'hi' }, live), A.hasVerifiedAnswer({ ok: true, mode: 'grounded', reply: 'hi' }, live), A.hasVerifiedAnswer({ ok: true, mode: 'chat', reply: 'hi' }, live), !A.hasVerifiedAnswer({ ok: false, reply: 'hi' }, live), !A.hasVerifiedAnswer({ ok: true, reply: ' ' }, live),
      A.hasVerifiedPlan(plan, live), !A.hasVerifiedPlan(plan, dead), !A.hasVerifiedPlan(ok, live), !A.hasVerifiedPlan(Object.assign({}, plan, { plan: { verified: false, rows: [['a', 'b']] } }), live), !A.hasVerifiedPlan(Object.assign({}, plan, { plan: { verified: true, rows: [] } }), live), !A.hasVerifiedPlan(Object.assign({}, plan, { mode: 'fallback' }), live)]; });
  check(tag, 'the two cheer gates pass only a live, checked payload', gates.every(Boolean), gates.join());
  const cc = await page.evaluate(m => window.__contrast(m), MIN);
  check(tag, `chat open: every piece of text measures ${MIN}:1 or better (${cc.n} measured, lowest ${cc.low})`, !cc.bad.length, cc.bad.slice(0, 6).join(' ; '));
  await shut(page); await sleep(500);
  /* Mode B: the resting pill cross-fades to one line, and holds while a finger or a pointer is on it */
  await page.evaluate(() => { document.querySelector('#opts [data-o="mB"]').click(); window.__aa.speak(window.__aa.cue(3)); });
  await sleep(700);
  const b = await page.evaluate(() => { const p = window.__aa.el.querySelector('.aa-pill'), bb = p.querySelector('.aa-pill-b'), a = p.querySelector('.aa-pill-a'), bub = window.__aa.el.querySelector('.aa-bub');
    return { on: p.classList.contains('is-b'), text: bb.textContent, aOp: +getComputedStyle(a).opacity, bOp: +getComputedStyle(bb).opacity, bub: bub.hidden, hash: location.hash, fits: bb.scrollWidth <= bb.clientWidth + 1 && bb.scrollHeight <= p.clientHeight + 1 }; });
  check(tag, 'Mode B: the line fades into the pill, no bubble, and it fits', b.on && b.text === 'Small button. Big ideas.' && b.bOp > .9 && b.aOp < .1 && b.bub && b.fits && /m=B/.test(b.hash), JSON.stringify(b));
  await page.evaluate(() => { const g = window.__aa.el.querySelector('.aa-go'); g.dispatchEvent(new Event('pointerdown', { bubbles: true })); }); await sleep(4300);
  const held = await page.evaluate(() => window.__aa.el.querySelector('.aa-pill').classList.contains('is-b'));
  check(tag, 'Mode B: a touch holds the line still', held);
  await page.evaluate(() => { document.querySelector('#opts [data-o="mA"]').click(); document.querySelector('#opts [data-o="line"]').click(); }); await sleep(400);
  const alt = await page.evaluate(() => ({ said: window.__aa.said.slice(-1)[0], hash: location.hash, bub: !window.__aa.el.querySelector('.aa-bub').hidden }));
  check(tag, 'the line switch swaps to "Go ahead and push my buttons."', alt.said === LINES.kaboom[1] && /l=2/.test(alt.hash) && alt.bub, JSON.stringify(alt));
  /* the 45 second note: once, silent, and gone on a tap of its x */
  await page.evaluate(() => { window.__aa.el.querySelector('.aa-bub-x').click(); window.__watch.start(); window.__aa.nudge(13); }); await sleep(2600);
  seen = await page.evaluate(() => window.__watch.stop());
  const n = await page.evaluate(() => ({ said: window.__aa.said.slice(-1)[0], media: window.__media.length, gum: window.__gum }));
  check(tag, 'the quiet-time note: three puffs, one line, grows inside its room, no sound', n.said === 'Fancy a chat?' && seen.big >= 1.8 && seen.big <= 1.9 && seen.fx >= 1 && n.media === 0 && n.gum === 0 && seen.over - (screen.slack || 0) <= 0, JSON.stringify(n) + ` big ${seen.big} fx ${seen.fx}`);
  /* the tour: sound only after a tap, from this page's own audio folder, with a clock and the words */
  await page.evaluate(() => { window.__aa.el.querySelector('.aa-bub-x').click(); }); await quiet(page, 3000);
  await page.locator('#tour .aa-tour').click(); await sleep(2600);
  const tour = await page.evaluate(() => { const k = window.__aa, t = k.tours[0], au = t.audio, box = document.getElementById('tour');
    return { src: au ? Array.from(au.querySelectorAll('source')).map(s => s.getAttribute('src')).join(' ') : '', playing: !!t.playing, at: au ? au.currentTime : 0, time: box.querySelector('.aa-tour-t').textContent, text: !box.querySelector('.aa-tour-w').hidden,
      words: box.querySelector('.aa-tour-w').textContent, state: k.state(), lv: getComputedStyle(k.small.el).getPropertyValue('--lv'), status: (box.querySelector('[role=status]') || {}).textContent || '', media: window.__media.length, gum: window.__gum }; });
  check(tag, 'the tour plays only this page\'s Pack A file and shows its words', /^\/preview-ava-awakens\/audio\/tour-ava-general-lets-chat-12s\.m4a \/preview-ava-awakens\/audio\/tour-ava-general-lets-chat-12s\.mp3$/.test(tour.src) && tour.text && /Let's Chat/.test(tour.words) && tour.gum === 0, JSON.stringify(tour).slice(0, 300));
  if (tour.playing) check(tag, 'the tour: the clock runs, AVA is in the speaking state and its top part moves with the voice', tour.at > .8 && !/^0:00 \//.test(tour.time) && tour.state === 'speaking', `${tour.at} ${tour.time} ${tour.state} lv ${tour.lv}`);
  else check(tag, 'the tour: this browser cannot play the file, so the words show with a plain note', tour.text && !!tour.status, tour.status);
  rows.push({ tag, name: 'note: tour sound on this engine', ok: true, detail: tour.playing ? 'played' : 'not playable here: words shown' });
  if (tour.playing) { await page.waitForFunction(() => document.querySelector('#tour .is-cue, #tour .aa-cue.is-on, .aa-pill.is-cue, .aa-go.is-cue'), null, { timeout: 11000 }).then(() => check(tag, 'the tour: Let\'s Chat lights up when the voice says it', true), () => check(tag, 'the tour: Let\'s Chat lights up when the voice says it', false, 'no highlight seen')); }
  await page.locator('#tour .aa-tour').click(); await sleep(300);
  const off = await page.evaluate(() => ({ p: window.__aa.tours[0].playing, s: window.__aa.state() }));
  check(tag, 'the tour stops on a second tap', !off.p && off.s === 'idle', JSON.stringify(off));
  /* shape and skin switches from the top bar, the tiny strip, and the link that reopens the same picks */
  await page.evaluate(() => { document.querySelector('#skins [data-v="aic"]').click(); document.querySelector('#shapes [data-v="comet"]').click(); document.querySelector('#opts [data-o="roll"]').click(); }); await sleep(700);
  const pick = await page.evaluate(() => ({ hash: location.hash, b: window.__aa.brand(), s: window.__aa.shape(), halo: !!window.__aa.small.el.querySelector('.aa-halo'), minis: document.querySelectorAll('#minis .mini').length, g24: Array.from(document.querySelectorAll('#minis .g24 svg')).map(e => Math.round(e.getBoundingClientRect().width)).join(),
    g64: Array.from(document.querySelectorAll('#minis .g64 svg')).map(e => Math.round(e.getBoundingClientRect().width)).join(), home: document.getElementById('tab-home').getAttribute('href') }));
  check(tag, 'the top bar switches skin and shape and writes the link', pick.b === 'aic' && pick.s === 'comet' && /b=aic&s=comet/.test(pick.hash) && /r=0/.test(pick.hash) && pick.home.includes('view=homepage-5spots#b=aic&s=comet'), JSON.stringify(pick));
  check(tag, 'the tiny strip shows all four shapes at 64 and 24 pixels', pick.minis === 4 && pick.g24 === '24,24,24,24' && pick.g64 === '64,64,64,64', `${pick.g64} / ${pick.g24}`);
  const link = pick.hash; await page.goto(base + PAGE + link); await page.reload(); await page.waitForFunction(() => !!window.__aa); await sleep(400);
  const back = await page.evaluate(() => ({ b: window.__aa.brand(), s: window.__aa.shape(), sk: document.querySelector('#skins [aria-checked=true]').getAttribute('data-v'), sh: document.querySelector('#shapes [aria-checked=true]').getAttribute('data-v') }));
  check(tag, 'the link reopens the same picks', back.b === 'aic' && back.s === 'comet' && back.sk === 'aic' && back.sh === 'comet', JSON.stringify(back));
  for (const skin of SKINS) {
    await page.evaluate(s => { document.querySelector(`#skins [data-v="${s}"]`).click(); window.__aa.speak(window.__aa.cue(4)); }, skin); await sleep(500);
    const c = await page.evaluate(m => window.__contrast(m), MIN);
    check(tag, `${skin} playground: every piece of text measures ${MIN}:1 or better (${c.n} measured, lowest ${c.low})`, !c.bad.length, c.bad.slice(0, 6).join(' ; '));
  }
  check(tag, '0 console errors', !st.errors.length, st.errors.join(' | '));
  await ctx.close();
}

/* ---- the five-spot homepage trip: one AVA, five spots, one chat ---- */
async function trip(screen, base, skin, shape, still) {
  const tag = `${screen.id} ${skin} 5-spots` + (still ? ' ' + still : ''), ctx = await context(screen, still === 'reduced' ? { reducedMotion: 'reduce' } : {});
  const { page, st } = await open(ctx, base, `${HOME}#b=${skin}&s=${shape}`);
  await sleep(still ? 300 : 900);
  const a0 = await page.evaluate(() => window.__anchors());
  const first = await page.evaluate(() => ({ at: window.__aa.at().kind, n: document.querySelectorAll('.aa').length - document.querySelectorAll('.aa-chat .aa').length, spots: window.__aa.spots.map(s => s.kind).join(), cards: document.querySelectorAll('[data-ava-price-card]').length,
    money: (document.body.innerText.match(/\$\s?497/g) || []).length, inCard: (document.getElementById('price-card').innerText.match(/\$\s?497/g) || []).length, shut: document.getElementById('bar').classList.contains('is-shut'), custom: /custom build|scoped on your call/i.test(document.body.innerText.replace(document.getElementById('price-card').innerText, '')) }));
  check(tag, 'one AVA on the page, starting at the top, with all five spots wired', first.at === 'hero' && first.n === 1 && first.spots === 'hero,reveal,ask,price,footer', JSON.stringify(first));
  check(tag, 'one price card, and the price shows nowhere else', first.cards === 1 && first.money === first.inCard && first.inCard >= 1 && !first.custom, JSON.stringify(first));
  const stops = [['ask', LINES.parkour], ['reveal', LINES.somersault], ['price', LINES.price], ['footer', LINES.footer]];
  for (const [kind, line] of stops) {
    await page.evaluate(() => { window.__aa.said.length = 0; window.__watch.start(); });
    await page.evaluate(k => document.getElementById('spot-' + k).scrollIntoView({ block: 'center' }), kind);
    await page.waitForFunction(k => window.__aa.at().kind === k, kind, { timeout: 5000 }).catch(() => {});
    await sleep(still ? 700 : kind === 'ask' ? 5600 : kind === 'reveal' ? 2900 : 2400); if (!still) await quiet(page, 3000);
    const seen = await page.evaluate(() => window.__watch.stop());
    const now = await page.evaluate(() => { const k = window.__aa, n = document.querySelectorAll('.aa').length - document.querySelectorAll('.aa-chat .aa').length, h = k.small.el.getBoundingClientRect();
      return { at: k.at().kind, said: k.said.slice(), n, parked: k.parked(), clear: window.__clear(), inView: h.top >= 0 && h.bottom <= window.innerHeight, anims: document.getAnimations().filter(a => a.playState === 'running').length,
        onCard: (() => { const c = document.getElementById('price-card').getBoundingClientRect(), f = k.small.el.querySelector('.aa-rig').getBoundingClientRect(); return k.at().kind === 'price' && !(f.right <= c.left || f.left >= c.right || f.bottom <= c.top || f.top >= c.bottom); })() }; });
    check(tag, `${kind}: the one AVA travels there and says its line`, now.at === kind && now.n === 1 && [].concat(line).some(l => now.said.includes(l)) && now.inView, JSON.stringify(now));
    check(tag, `${kind}: no sideways scroll, typing box clear`, seen.over - (screen.slack || 0) <= 0 && !now.clear, `${seen.over} ${now.clear}`);
    if (kind === 'ask' && !still) check(tag, 'ask: AVA runs the box and lands in its seat', now.parked && seen.sizes.includes('0.75'), `${now.parked} ${seen.small}`);
    if (kind === 'price') check(tag, 'price: AVA peeks beside the one card and stays off it', !now.onCard);
    if (still) check(tag, `${kind}: nothing is left moving`, now.anims === 0, now.anims);
  }
  /* one shared chat: a tap at the last spot opens the same chat the top would */
  await page.locator('#spot-footer [data-aa-go]').click(); await sleep(900);
  const chat = await page.evaluate(() => ({ open: window.__aa.isOpen(), chats: document.querySelectorAll('.aa-chat').length, first: (window.__aa.chat.querySelector('.aa-m') || {}).textContent }));
  check(tag, 'a tap at the last spot opens the one shared chat', chat.open && chat.chats === 1 && chat.first === LINES.tap, JSON.stringify(chat));
  const cc = await page.evaluate(m => { window.__aa.close(); return window.__contrast(m); }, MIN);
  check(tag, `homepage view: every piece of text measures ${MIN}:1 or better (${cc.n} measured, lowest ${cc.low})`, !cc.bad.length, cc.bad.slice(0, 6).join(' ; '));
  await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForFunction(() => window.__aa.at().kind === 'hero', null, { timeout: 5000 }).catch(() => {}); await sleep(still ? 300 : 1200);
  const end = await page.evaluate(() => ({ a: window.__anchors(), at: window.__aa.at().kind, cls: window.__cls, by: window.__clsBy.slice(0, 4).join(' ; '), on: window.__clsOn, gum: window.__gum, media: window.__media.length }));
  const moved = same(a0, end.a);
  check(tag, 'back at the top, AVA is home and nothing on the page has shifted', end.at === 'hero' && !moved.length && (!end.on || end.cls < .001), moved.join('; ') || `cls ${end.cls} at ${end.at} ${end.by}`);
  check(tag, 'the trip asks for no microphone, plays no sound and sends no question', end.gum === 0 && end.media === 0 && st.api === 0, `${end.gum} ${end.media} ${st.api}`);
  check(tag, '0 console errors', !st.errors.length, st.errors.join(' | '));
  await ctx.close();
}

/* ---- with scripts off, the page still reads and every Let's Chat bar and Book link is there ---- */
async function plain(screen, base) {
  const tag = `${screen.id} scripts-off`, ctx = await context(screen, { javaScriptEnabled: false }), page = await ctx.newPage();
  await page.goto(base + PAGE, { waitUntil: 'load' });
  const html = await page.content();
  check(tag, 'the bar under the roll, its Let\'s Chat words and a Book link are in the plain page', /id="spot-reveal"/.test(html) && /class="aa-pill-a">Let's Chat</.test(html) && /href="\/book"/.test(html) && !/aa-curtain/.test(html));
  await ctx.close();
}

/* ---- contact sheets: four shapes side by side, three skins and five moments ---- */
async function sheet(screen, base) {
  const ctx = await (screen.real ? screen.br : screen.fallback).newContext(Object.assign({ viewport: { width: screen.vw || screen.w, height: screen.vh || screen.h }, deviceScaleFactor: screen.phone ? 2 : 1 },
    screen.phone ? Object.assign({ hasTouch: true, userAgent: IPHONE }, screen.real && screen.engine === 'webkit' ? {} : { isMobile: true }) : {}));
  const ROWS = [['Voice Agency · at rest', 'ava', null, 0], ['Chauffeur · at rest', 'aic', null, 0], ['100X · at rest', 'ai100x', null, 0], ['1 · Rim Peek', 'ava', 'peek', 2300], ['2 · Hop & Squash', 'aic', 'hop', 620], ['3 · Charge + KABOOM', 'ai100x', 'kaboom', 1560],
    ['4 · Box Parkour · in the seat', 'ava', 'parkour', 5300], ['5 · Somersault Bar', 'aic', 'somersault', 1250], ['6 · Emoji + Real Steps', 'ai100x', 'steps', 900], ['7 · Upset Step-Back', 'ava', 'upset', 900]];
  const tiles = [];
  for (const [label, skin, move, at] of ROWS) for (const shape of SHAPES) {
    const { page } = await open(ctx, base, `${PAGE}#b=${skin}&s=${shape}`); await sleep(450);
    await page.evaluate(() => { document.getElementById('bar').style.display = 'none'; window.scrollTo(0, 0); });
    if (move) { await page.evaluate(m => window.__aa.move(m), move); await sleep(at); }
    let clip;
    if (move === 'steps') clip = await page.evaluate(() => { const r = window.__aa.chat.getBoundingClientRect(); return { x: Math.max(0, r.left), y: Math.max(0, r.top), width: Math.min(r.width, window.innerWidth), height: Math.min(r.height, 640) }; });
    else if (move === 'somersault') clip = await page.evaluate(() => { const r = document.getElementById('spot-reveal').getBoundingClientRect(); return { x: 0, y: Math.max(0, r.top - 20), width: Math.min(window.innerWidth, 600), height: 200 }; });
    else clip = await page.evaluate(() => { const r = document.getElementById('dock').getBoundingClientRect(), w = Math.min(window.innerWidth, 600), x = Math.max(0, Math.min(window.innerWidth - w, r.left + r.width / 2 - w / 2)); return { x, y: Math.max(0, r.top + 6), width: w, height: Math.min(window.innerWidth >= 768 ? 400 : 350, window.innerHeight - Math.max(0, r.top + 6)) }; });
    const buf = await page.screenshot({ clip, type: 'png' });
    tiles.push({ label: `${label} · ${shape[0].toUpperCase() + shape.slice(1)}`, src: 'data:image/png;base64,' + buf.toString('base64'), w: clip.width, h: clip.height });
    await page.close();
  }
  await ctx.close();
  const br = screen.fallback || screen.br, c2 = await (screen.chromium || br).newContext({ viewport: { width: 4 * 400 + 5 * 16, height: 900 }, deviceScaleFactor: screen.phone ? 2 : 1 }), p = await c2.newPage();
  const tw = screen.phone ? Math.min(screen.w, 390) : 600;
  await p.setViewportSize({ width: 4 * tw + 5 * 16, height: 900 });
  await p.setContent(`<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#0A0B0F;font:600 15px/1.2 system-ui,Segoe UI,Arial,sans-serif;color:#fff}h1{margin:0;padding:18px 16px 4px;font-size:22px}p{margin:0;padding:0 16px 12px;color:#C9CED8;font-weight:500}
    .g{display:grid;grid-template-columns:repeat(4,${tw}px);gap:16px;padding:0 16px 16px}figure{margin:0;background:#15171D;border:1px solid #2B2F3A}figcaption{padding:9px 12px;background:#000;border-bottom:1px solid #2B2F3A}img{display:block;width:${tw}px;height:auto}</style>
    <h1>AVA Awakens v2 · four shapes side by side · ${screen.w}x${screen.h} ${screen.phone ? 'phone' : 'desktop'}</h1><p>${screen.label} · hidden preview /preview-ava-awakens/ · each row: Chirp, Flick, Comet, Wink</p>
    <div class="g">${tiles.map(t => `<figure><figcaption>${t.label.replace(/&/g, '&amp;')}</figcaption><img src="${t.src}"></figure>`).join('')}</div>`);
  await p.waitForFunction(() => Array.from(document.images).every(i => i.complete && i.naturalWidth));
  const name = screen.phone ? 'AVA-AWAKENS-V2-4SHAPE-CONTACT-SHEET-390-MOBILE.png' : 'AVA-AWAKENS-V2-4SHAPE-CONTACT-SHEET-1440-DESKTOP.png';
  await p.screenshot({ path: path.join(OUT, name), fullPage: true }); await c2.close();
  console.log(`contact sheet: ${path.join(OUT, name)} (${screen.label})`);
}

/* ---- run ---- */
fs.mkdirSync(OUT, { recursive: true });
const engines = {};
for (const s of SCREENS) {
  if (engines[s.engine] === undefined) { try { engines[s.engine] = await pw[s.engine].launch(s.engine === 'chromium' ? { args: ['--autoplay-policy=no-user-gesture-required'] } : {}); } catch (e) { engines[s.engine] = null; } }
  s.real = !!engines[s.engine]; s.label = s.real ? s.engine : 'chromium-emulated'; s.br = engines[s.engine];
  if (engines.chromium === undefined) { try { engines.chromium = await pw.chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); } catch (e) { engines.chromium = null; } }
  s.fallback = engines.chromium; s.chromium = engines.chromium;
}
for (const s of SCREENS) { if (s.real) await calibrate(s.br, s); else { s.vw = s.w; s.vh = s.h; s.slack = 0; s.css = s.w; } }
console.log('screens: ' + SCREENS.map(s => `${s.id} = ${s.label} ${s.w}x${s.h}` + (s.scaled ? ` (display scale ${s.scaled}: window ${s.vw}x${s.vh}, CSS width ${s.css}, empty-page overhang ${s.slack}px allowed)` : s.css !== s.w ? ` (CSS width ${s.css}, NOT the asked width)` : '')).join(' · '));
const { srv, base } = await serve(ROOT), t0 = Date.now(), jobs = [];
for (const screen of ONLYSHEETS ? [] : SCREENS) {
  jobs.push(['deep', () => deep(screen, base)], ['plain', () => plain(screen, base)]);
  SKINS.forEach((skin, i) => {
    (QUICK ? [SHAPES[i]] : SHAPES).forEach(shape => jobs.push([`${skin} ${shape}`, () => sevenMoves(screen, base, skin, shape)]));
    jobs.push([`${skin} trip`, () => trip(screen, base, skin, SHAPES[(i + SCREENS.indexOf(screen)) % 4])]);
  });
  jobs.push(['reduced moves', () => sevenMoves(screen, base, 'ava', 'wink', 'reduced')], ['paused moves', () => sevenMoves(screen, base, 'aic', 'flick', 'paused')], ['reduced trip', () => trip(screen, base, 'ai100x', 'comet', 'reduced')]);
  jobs.forEach(j => { if (!j[2]) j[2] = screen; });
}
let next = 0;
await Promise.all(Array.from({ length: JOBS }, async () => {
  while (next < jobs.length) {
    const j = jobs[next++];
    for (let n = 0; ; n++) { try { await j[1](); break; } catch (e) { if (n >= 1) { check(`${j[2].id} ${j[0]}`, 'the run finished', false, String(e.message).split('\n')[0].slice(0, 220)); break; } } }
  }
}));
if (SHEETS) for (const s of SCREENS.filter(s => s.id === 'wk390' || s.id === 'ch1440')) await sheet(s, base);
srv.close();
for (const b of Object.values(engines)) if (b) await b.close();
for (const s of SCREENS) { const mine = rows.filter(r => r.tag.startsWith(s.id + ' ')); console.log(`${s.id} (${s.label}): ${mine.length} checks, ${mine.filter(r => !r.ok).length} failed`); }
const report = { ran: new Date().toISOString(), where: process.env.COMPUTERNAME ? 'windows ' + process.env.COMPUTERNAME : process.platform, seconds: Math.round((Date.now() - t0) / 1000), contrast_floor: MIN,
  screens: SCREENS.map(s => ({ id: s.id, engine: s.label, width: s.w, height: s.h, css_width: s.css, window: [s.vw, s.vh], display_scale: s.scaled || 1, empty_page_overhang_px: s.slack || 0 })),
  matrix: { skins: SKINS, shapes: QUICK ? 'one per skin (--quick)' : SHAPES, moves: 7 }, checks: rows.length, passed: rows.filter(r => r.ok).length, failed: fails.length, windows_webkit_player_icon_lines_ignored: portNoise, fails, rows };
fs.writeFileSync(path.join(OUT, 'ava-awakens-sweep.json'), JSON.stringify(report, null, 2));
if (portNoise) console.log(`note: ${portNoise} "Button failed to load … AdwaitaLayoutTraits" console lines from the Windows WebKit build's own audio player were not counted (iPhone Safari does not log them)`);
console.log(`\nAVA Awakens v2 sweep: ${rows.length} checks, ${fails.length} failed, ${Math.round((Date.now() - t0) / 1000)}s · report ${path.join(OUT, 'ava-awakens-sweep.json')}`);
if (fails.length) { console.log('\nFAILED:'); for (const f of fails) console.log('  ' + f); }
process.exit(fails.length ? 1 : 0);
