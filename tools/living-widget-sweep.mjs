#!/usr/bin/env node
/* living-widget-sweep.mjs · real-browser proof for the living widget (Dec 25 2026, v11.1 / v11.2).
   Serves the three sites from this checkout (clean URLs, byte ranges, stubbed /api) and drives them at three screens:
     wk390  WebKit 390x844 · wk360  WebKit 360x800 · ch1440  Chromium 1440x900
   Where WebKit is not installed (a cloud runner) the two phone screens run in Chromium with phone emulation, and every line and
   the report say "chromium-emulated" so nobody reads it as WebKit proof. Run it on the Left PC for the true WebKit pass.
   It sends nothing outside this machine: every request to another host is answered here with an empty body.

   node tools/living-widget-sweep.mjs --aic ../aichauffeur [--out /tmp/lw-sweep] [--shots] [--only ava|ai100x|aic]
   Exit 0 = every check passed · 1 = a check failed (each one is printed). */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), val = k => { const i = args.indexOf(k); return i > -1 ? args[i + 1] : ''; };
const AIC = val('--aic') ? path.resolve(val('--aic')) : '', OUT = path.resolve(val('--out') || '/tmp/lw-sweep'), SHOTS = args.includes('--shots'), ONLY = val('--only');
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch (e) { pw = createRequire('/')('playwright'); }

const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
  webp: 'image/webp', avif: 'image/avif', ico: 'image/x-icon', mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', woff2: 'font/woff2', woff: 'font/woff', txt: 'text/plain; charset=utf-8', xml: 'application/xml', vcf: 'text/vcard; charset=utf-8', pdf: 'application/pdf', webmanifest: 'application/manifest+json' };
function serve(dir) {
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x'); let p = decodeURIComponent(u.pathname);
    if (p.startsWith('/api/')) {
      res.setHeader('content-type', 'application/json');
      if (p === '/api/plan' && req.method === 'GET') return res.end('{"ok":true,"checkout":false,"checkout_mode":"off"}');
      if (p === '/api/plan') { req.resume(); return res.end('{"ok":true,"mode":"preview","consent_submitted":true}'); }
      res.statusCode = 503; req.resume(); return res.end('{"ok":false}');
    }
    if (p.includes('..')) { res.statusCode = 400; return res.end(); }
    if (p.startsWith('/_vercel/')) { res.setHeader('content-type', 'text/javascript'); return res.end(''); }   // the host's own analytics path: it exists only on the host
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

const SITES = [
  { brand: 'ava', dir: ROOT, who: 'AI Voice Agency', zero: ['/book'], extra: [] },
  { brand: 'ai100x', dir: path.join(ROOT, 'ai100x'), who: 'AI100X', zero: ['/book', '/future-of-ai/'], extra: ['/voice-lab/', '/voice-lab/grok-eve-sal-voice-benchmark/', '/voice-lab/elevenlabs-v4-expressive-business-voices/'] },
].concat(AIC ? [{ brand: 'aic', dir: AIC, who: 'AI Chauffeur', zero: ['/book'], extra: [] }] : []).filter(s => !ONLY || s.brand === ONLY);
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
const SCREENS = [
  { id: 'wk390', engine: 'webkit', w: 390, h: 844, phone: true }, { id: 'wk360', engine: 'webkit', w: 360, h: 800, phone: true }, { id: 'ch1440', engine: 'chromium', w: 1440, h: 900, phone: false },
];

/* runs in the page before any of its scripts: counts microphone asks (and refuses them), remembers every sound that was started */
const INIT = `(() => {
  window.__gum = 0; window.__media = [];
  const md = navigator.mediaDevices || (Object.defineProperty(navigator, 'mediaDevices', { value: {}, configurable: true }), navigator.mediaDevices);
  md.getUserMedia = function () { window.__gum++; return Promise.reject(new DOMException('Permission denied', 'NotAllowedError')); };
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { if (!window.__media.includes(this)) window.__media.push(this); return play.apply(this, arguments); };
})();`;

const fails = [], rows = [];
/* A scaled Windows display (the Left PC runs at about 120%) makes real WebKit lay a "390" window out about 325 CSS pixels wide and
   report a one pixel overhang on an empty page. calibrate() finds the window size that gives the true CSS width and measures that
   empty-page overhang, so the sideways-scroll checks judge our pages and not the display setting. On a 100% display it changes nothing. */
let slack = 0, portNoise = 0;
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

async function open(ctx, base, url, tag, withClock) {
  const page = await ctx.newPage(), st = { errors: [], calls: 0 };
  /* "Button failed to load, iconName = …AdwaitaLayoutTraits" is the Windows test build of WebKit failing to draw its own built-in audio-player icons.
     Safari on an iPhone draws Apple's player and never logs it, so it is not counted as a page error. It is counted and reported apart. */
  page.on('console', m => { if (m.type() !== 'error' || /Failed to load resource/.test(m.text())) return; if (/Button failed to load, iconName = .*AdwaitaLayoutTraits/.test(m.text())) { portNoise++; return; } st.errors.push(m.text().slice(0, 200)); });
  page.on('pageerror', e => st.errors.push('pageerror: ' + String(e.message).slice(0, 200)));
  page.on('request', r => { if (/\/api\/create-web-call/.test(r.url())) st.calls++; });
  page.on('response', r => { if (r.url().startsWith(base) && r.status() >= 400 && !/\/api\//.test(r.url())) st.errors.push(r.status() + ' ' + r.url().slice(base.length)); });
  await page.route(u => !String(u).startsWith(base), r => { const t = r.request().resourceType(); r.fulfill({ status: 200, contentType: t === 'script' ? 'text/javascript' : t === 'stylesheet' ? 'text/css' : t === 'font' ? 'font/woff2' : 'text/plain', body: '' }); });
  await page.addInitScript(INIT);
  if (withClock) await page.clock.install();
  for (let n = 0; ; n++) { try { await page.goto(base + url, { waitUntil: 'load' }); break; } catch (e) { if (n >= 2 || !/Could not connect|ECONNREFUSED|ECONNRESET/i.test(String(e.message))) throw e; await new Promise(r => setTimeout(r, 800)); } }   // WebKit on Windows now and then drops the first connect to the local server
  await page.waitForTimeout(withClock ? 0 : 700);
  return { page, st };
}
async function basics(page, st, tag, screen) {
  const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, video: document.querySelectorAll('video').length, gum: window.__gum,
    playing: [...document.querySelectorAll('audio')].filter(a => !a.paused).length + window.__media.filter(a => !a.paused).length, cards: document.querySelectorAll('[data-ava-price-card="1"]').length }));
  check(tag, 'no console errors', st.errors.length === 0, st.errors.slice(0, 3).join(' | '));
  check(tag, 'no sideways scroll', m.sw <= m.iw + slack, `${m.sw} wide on a ${m.iw} screen`);
  check(tag, 'no video tag', m.video === 0, m.video);
  check(tag, 'cold page is silent', m.playing === 0, m.playing + ' sound(s) playing');
  check(tag, 'cold page asks for no microphone', m.gum === 0, m.gum);
  check(tag, 'cold page asks for no talk token', st.calls === 0, st.calls);
  return m;
}
const shot = async (page, name, screen) => { if (SHOTS && screen.id !== 'wk360') await page.screenshot({ path: path.join(OUT, `${screen.id}-${name}.png`) }); };

async function widgetPage(ctx, base, url, site, screen, label) {
  const tag = `${screen.id} ${site.brand} ${url}`;
  const { page, st } = await open(ctx, base, url, tag);
  const m = await basics(page, st, tag, screen);
  check(tag, 'one price card', m.cards === 1, m.cards);
  const w = await page.evaluate(() => {
    const q = s => document.querySelector(s), r = e => e ? e.getBoundingClientRect() : null, top = e => e ? e.getBoundingClientRect().top + scrollY : null;
    const tour = q('.lw-tour'), ta = q('.future-band .fc-ta, .lv .fc-ta, .fc-ta'), cap = q('[data-tt-talk]'), hero = q('#top');
    return { icon: !!q('.lw-icon'), perchAbove: q('.lw-perch') && cap ? top(q('.lw-perch')) <= top(cap) : false, tour: !!tour, tourAbove: tour && ta ? top(tour) < top(ta) : null,
      cap: cap ? cap.textContent.replace(/\s+/g, ' ').trim() : '', capBg: cap ? getComputedStyle(cap).backgroundColor : '', flag: !!q('.lw-flag'), hero: hero ? Math.round(r(hero).height) : null,
      menu: !!q('.lw-seat button[aria-haspopup], .lw-seat button[aria-expanded]'), session: !!window.avaSession, nosnip: [...document.querySelectorAll('.lw-x')].every(e => e.hasAttribute('data-nosnippet')) };
  });
  check(tag, 'session owner loaded', w.session); check(tag, 'living icon sits above the Talk Live capsule', w.icon && w.perchAbove);
  check(tag, 'capsule reads Talk Live · Uses your mic', /Talk Live/.test(w.cap) && /Uses your mic/.test(w.cap), w.cap);
  check(tag, 'capsule is the machined dark one', /rgb\(9, 10, 13\)/.test(w.capBg), w.capBg);
  check(tag, 'tour pill sits above the Ask input', w.tour && w.tourAbove === true, `tour ${w.tour} above ${w.tourAbove}`);
  check(tag, 'flagship explainer slot is in the offer band', w.flag);
  check(tag, 'widget chrome is kept out of search snippets', w.nosnip);
  if (screen.w === 390 && w.hero != null) rows.push({ tag, name: 'hero band height at 390 (note)', ok: true, detail: w.hero + 'px' });
  await shot(page, `${site.brand}-${label}-1-hero`, screen);

  // the tour: a tap is a request; "playing" is counted only once the sound really moves; the end turns the pill into the next step
  const tourBtn = page.locator('.lw-tour button').first();
  await tourBtn.scrollIntoViewIfNeeded(); await tourBtn.click();
  await page.waitForFunction(() => window.avaSession.log.some(n => /audio_playing|audio_play_failed/.test(n)), null, { timeout: 12000 }).catch(() => {});
  const log1 = await page.evaluate(() => window.avaSession.log.slice());
  const req = log1.indexOf('audio_play_requested'), ply = log1.indexOf('audio_playing');
  check(tag, 'tour: requested is logged on the tap', req > -1, log1.join(','));
  check(tag, 'tour: playing is logged only after the sound moves', ply > req && req > -1 && !log1.includes('audio_play_failed'), log1.join(','));
  const moving = await page.waitForFunction(() => window.__media.some(a => !a.paused && a.currentTime > 0), null, { timeout: 3000 }).then(() => true, () => false);
  check(tag, 'tour: the sound is really moving', moving);
  await page.waitForTimeout(350); await shot(page, `${site.brand}-${label}-2-tour-playing`, screen);
  await page.evaluate(() => window.__media.forEach(a => { try { a.playbackRate = 8; } catch (e) {} }));
  await page.waitForFunction(() => /Ready\? Tap Talk Live/.test((document.querySelector('.lw-tour') || {}).textContent || ''), null, { timeout: 20000 }).catch(() => {});
  const t2 = await page.evaluate(() => ({ text: document.querySelector('.lw-tour').textContent, replay: [...document.querySelectorAll('.lw-tour button')].some(b => !b.hidden && /Replay/.test(b.textContent)), gum: window.__gum }));
  check(tag, 'tour end: the pill turns into Ready? Tap Talk Live', /Ready\? Tap Talk Live/.test(t2.text), t2.text.slice(0, 120));
  check(tag, 'tour end: Replay stays its own button', t2.replay);
  check(tag, 'tour end: the microphone was not opened', t2.gum === 0 && st.calls === 0, `mic asks ${t2.gum}, tokens ${st.calls}`);
  await shot(page, `${site.brand}-${label}-3-tour-ready`, screen);

  // the press: the burst starts at the touch point, the status says "Allow your mic", a refused microphone mints no token
  const cap = page.locator('[data-tt-talk]').first(); await cap.scrollIntoViewIfNeeded();
  const box = await cap.boundingBox();
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.5); await page.mouse.down(); await page.mouse.up();
  const b1 = await page.evaluate(() => { const c = document.querySelector('[data-tt-talk]'); return { burst: c.classList.contains('is-burst') || matchMedia('(prefers-reduced-motion: reduce)').matches, has: !!c.querySelector('.lw-burst'), bx: c.style.getPropertyValue('--bx'), log: window.__lw.log.filter(n => /^burst:/.test(n)) }; });
  check(tag, 'press: the energy burst runs from the touch point', b1.has && b1.burst && b1.log.length === 1 && parseFloat(b1.bx) > 0, JSON.stringify(b1));
  if (SHOTS && screen.id !== 'wk360') { await page.waitForTimeout(120); await shot(page, `${site.brand}-${label}-4-burst`, screen); }
  await page.waitForTimeout(900);
  const b2 = await page.evaluate(() => ({ gum: window.__gum, mode: window.avaSession.mode() }));
  check(tag, 'press: the microphone is asked first, once', b2.gum === 1, b2.gum);
  check(tag, 'press: a refused microphone mints no talk token', st.calls === 0, st.calls);
  check(tag, 'press: the page goes back to idle after a refusal', b2.mode === 'idle', b2.mode);

  // the plan dock: two typed questions bring the thinking steps pill and the one plan card; the avatar slot is empty and holds its size
  await page.evaluate(() => { for (let i = 0; i < 2; i++) { document.dispatchEvent(new CustomEvent('askband:sent')); document.dispatchEvent(new CustomEvent('askband:answered')); } });
  await page.waitForSelector('.lw-plan', { timeout: 4000 }).catch(() => {});
  const d1 = await page.evaluate(() => {
    const q = s => document.querySelector(s), slot = q('#ava-stage2-avatar-dock'), r = slot ? slot.getBoundingClientRect() : null;
    return { slot: !!slot && slot.getAttribute('data-stage2') === 'live-sales-avatar-slot' && slot.children.length === 0 && r.width >= 40 && r.height >= 40, think: (q('.lw-think') || {}).textContent || '',
      cards: document.querySelectorAll('.lw-plan').length, btns: [...document.querySelectorAll('.lw-plan button, .lw-plan a')].map(b => b.textContent.trim()), rows: window.__lw.plan().length, sw: document.documentElement.scrollWidth, iw: innerWidth,
      small: [...document.querySelectorAll('.lw-plan button, .lw-plan a')].filter(b => { const r = b.getBoundingClientRect(); return r.width && (r.height < 44); }).length };
  });
  check(tag, 'dock: empty stage-two avatar slot holds its place', d1.slot);
  check(tag, 'dock: thinking steps pill shows a real step', /Listening|Checking your hours & rules|Mapping your call flow|Updating that branch|Ready for your review/.test(d1.think), d1.think);
  check(tag, 'dock: one plan card with three rows', d1.cards === 1 && d1.rows === 3, `${d1.cards} card(s), ${d1.rows} row(s)`);
  check(tag, 'dock: Edit, Undo, Download Plan, Keep Your Phone Plan and Book are there', ['Edit', 'Undo', 'Download Plan', 'Keep Your Phone Plan'].every(t => d1.btns.includes(t)) && d1.btns.some(t => /Book Your Discovery Call/.test(t)), d1.btns.join(' | '));
  check(tag, 'dock: no sideways scroll and thumb-size buttons', d1.sw <= d1.iw + slack && d1.small === 0, `${d1.sw}/${d1.iw}, ${d1.small} small`);
  if (!d1.cards) { await page.close(); return; }
  await page.locator('.lw-plan').scrollIntoViewIfNeeded(); await page.waitForTimeout(250); await shot(page, `${site.brand}-${label}-5-plan-card`, screen);

  // Keep Your Phone Plan: the dark sheet, two separate empty boxes, the three policy links, the contact card
  await page.locator('.lw-plan button', { hasText: 'Keep Your Phone Plan' }).click();
  await page.waitForSelector('dialog.lw-sheet[open]', { timeout: 4000 }).catch(() => {});
  const s1 = await sheetFacts(page, 'dialog.lw-sheet[open]');
  sheetChecks(tag, s1, site);
  const vcf = await page.evaluate(async h => (await fetch(h)).text(), s1.vcf).catch(() => '');
  vcfChecks(tag, vcf, site);
  await page.waitForTimeout(200); await shot(page, `${site.brand}-${label}-6-consent`, screen);
  await page.close();

  // the idle nudge: forty-five quiet seconds on a visible page, once per tab session
  const n = await open(ctx, base, url, tag, true);
  await n.page.locator('[data-tt-talk]').first().scrollIntoViewIfNeeded();
  await n.page.clock.runFor(2000); await n.page.waitForTimeout(150);
  const early = await n.page.evaluate(() => !!document.querySelector('.lw-nudge'));
  await n.page.clock.runFor(30000); const mid = await n.page.evaluate(() => !!document.querySelector('.lw-nudge'));
  await n.page.clock.runFor(16000); await n.page.waitForTimeout(150); await n.page.clock.runFor(600);
  const nd = await n.page.evaluate(() => {
    const b = document.querySelector('.lw-nudge'); if (!b) return null; const x = b.querySelector('.lw-nx').getBoundingClientRect(), r = b.getBoundingClientRect();
    return { text: b.querySelector('p').textContent, btns: [...b.querySelectorAll('button')].map(e => e.textContent.replace(/\s+/g, ' ').trim()), x: [Math.round(x.width), Math.round(x.height)], inView: r.left >= 0 && r.right <= innerWidth + 0.5,
      gum: window.__gum, playing: window.__media.filter(a => !a.paused).length, stored: sessionStorage.getItem('lw-nudge') };
  });
  check(tag, 'nudge: nothing before forty-five seconds', !early && !mid);
  check(tag, 'nudge: the bubble shows after forty-five quiet seconds', !!nd && nd.text === 'Psst\u2026 want to map your phones? I can talk live right now.', nd ? nd.text : 'no bubble');
  if (nd) {
    check(tag, 'nudge: Talk Live (Uses your mic), Hear me and a close button', nd.btns.some(t => /Talk Live\s*Uses your mic/.test(t)) && nd.btns.includes('Hear me'), nd.btns.join(' | '));
    check(tag, 'nudge: the close button is at least forty-four by forty-four', nd.x[0] >= 44 && nd.x[1] >= 44, nd.x.join('x'));
    check(tag, 'nudge: it fits the screen, plays nothing and opens no microphone on its own', nd.inView && nd.gum === 0 && nd.playing === 0 && n.st.calls === 0, JSON.stringify(nd));
    check(tag, 'nudge: once per tab session', nd.stored === '1');
    await shot(n.page, `${site.brand}-${label}-7-nudge`, screen);
  }
  await n.page.close();
}
async function sheetFacts(page, sel) {
  return page.evaluate(sel => {
    const s = document.querySelector(sel); if (!s) return null;
    const boxes = [...s.querySelectorAll('input[type=checkbox]')].filter(b => !b.closest('[hidden]'));
    return { boxes: boxes.length, checked: boxes.filter(b => b.checked).length, labels: boxes.map(b => (b.closest('label') || b.parentNode).textContent.replace(/\s+/g, ' ').trim()),
      links: [...s.querySelectorAll('a')].map(a => a.getAttribute('href')), vcf: ([...s.querySelectorAll('a')].find(a => /\.vcf$/.test(a.getAttribute('href') || '')) || { getAttribute() { return ''; } }).getAttribute('href'),
      btns: [...s.querySelectorAll('button, a')].map(b => b.textContent.replace(/\s+/g, ' ').trim()), bg: getComputedStyle(s.querySelector('.lw-sin') || s).backgroundColor + ' / ' + getComputedStyle(s).backgroundColor,
      fields: [...s.querySelectorAll('input:not([type=checkbox])')].filter(i => !i.closest('[hidden]') && i.type !== 'hidden' && i.name !== 'website').map(i => i.getAttribute('autocomplete') || i.type), sw: document.documentElement.scrollWidth, iw: innerWidth, text: s.textContent };
  }, sel);
}
function sheetChecks(tag, s, site) {
  check(tag, 'consent: the sheet opened', !!s); if (!s) return;
  check(tag, 'consent: two separate boxes, both empty', s.boxes === 2 && s.checked === 0, `${s.boxes} box(es), ${s.checked} checked`);
  check(tag, 'consent: the text box carries the full disclosure for this brand', s.labels.some(l => l.includes(`Yes, text me my phone plan and setup follow-ups from ${site.who} at this number. Msg frequency varies. Msg & data rates may apply. Reply STOP to opt out, HELP for help.`)), s.labels[0]);
  check(tag, 'consent: the email box carries its own line for this brand', s.labels.some(l => l.includes(`Yes, email me my phone plan and setup ideas from ${site.who}. Unsubscribe anytime.`)), s.labels[1]);
  check(tag, 'consent: terms, privacy and text policy links stay on our own site', ['/terms', '/privacy', '/sms-policy'].every(h => s.links.includes(h)), s.links.join(' '));
  check(tag, 'consent: Download Plan needs no sign-up', s.btns.includes('Download Plan'));
  check(tag, 'consent: Save Contact is there', s.btns.some(t => /^Save .+ Contact$/.test(t)) && /\.vcf$/.test(s.vcf), s.vcf);
  check(tag, 'consent: the sheet is the dark one', /rgb\(9, 10, 13\)/.test(s.bg), s.bg);
  check(tag, 'consent: no sideways scroll', s.sw <= s.iw + slack, `${s.sw}/${s.iw}`);
  check(tag, 'consent: never says delivered or sent before a real receipt', !/\bdelivered\b|\bsent\b/i.test(s.text));
}
function vcfChecks(tag, vcf, site) {
  const n = (vcf.match(/^N:(.*)$/m) || [, ''])[1].trim(), tel = (vcf.match(/^TEL/gm) || []).length;
  check(tag, 'contact card: the brand, one public line, the site', /^BEGIN:VCARD/.test(vcf) && vcf.includes('FN:' + site.who) && tel === 1, `tel ${tel}`);
  check(tag, 'contact card: no person and no family name', !/shane/i.test(vcf) && (n === '' || /^;*$/.test(n) || n.replace(/;/g, '') === site.who), n ? 'N field holds a name' : '');
}
async function plainPage(ctx, base, url, site, screen, want, label) {
  const tag = `${screen.id} ${site.brand} ${url}`; const { page, st } = await open(ctx, base, url, tag); const m = await basics(page, st, tag, screen);
  if (want != null) check(tag, want === 0 ? 'no price card on this page' : 'one price card', m.cards === want, m.cards);
  if (label) await shot(page, `${site.brand}-${label}`, screen);
  await page.close();
}
async function planPage(ctx, base, site, screen) {
  const url = '/preview-living-widget/plan/', tag = `${screen.id} ${site.brand} ${url}`; const { page, st } = await open(ctx, base, url, tag);
  await page.waitForSelector('.lw-sheet.is-page', { timeout: 4000 }).catch(() => {});
  await basics(page, st, tag, screen);
  const s = await sheetFacts(page, '.lw-sheet.is-page'); sheetChecks(tag, s, site);
  const robots = await page.evaluate(() => (document.querySelector('meta[name=robots]') || { content: '' }).content);
  check(tag, 'the plan page is hidden from search', /noindex/.test(robots) && /nofollow/.test(robots), robots);
  await shot(page, `${site.brand}-plan-page`, screen); await page.close();
}

fs.mkdirSync(OUT, { recursive: true });
const engines = {};
for (const s of SCREENS) {
  if (engines[s.engine] === undefined) { try { engines[s.engine] = await pw[s.engine].launch(s.engine === 'chromium' ? { args: ['--autoplay-policy=no-user-gesture-required'] } : {}); } catch (e) { engines[s.engine] = null; } }
  s.real = !!engines[s.engine]; s.label = s.real ? s.engine : 'chromium-emulated';
  if (!s.real) { if (engines.chromium === undefined) engines.chromium = await pw.chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); }
}
for (const s of SCREENS) { if (s.real) await calibrate(engines[s.engine], s); else { s.vw = s.w; s.vh = s.h; s.slack = 0; s.css = s.w; } }
console.log('screens: ' + SCREENS.map(s => `${s.id} = ${s.label} ${s.w}x${s.h}` + (s.scaled ? ` (display scale ${s.scaled}: window ${s.vw}x${s.vh}, CSS width ${s.css}, empty-page overhang ${s.slack}px allowed)` : s.css !== s.w ? ` (CSS width ${s.css}, NOT the asked width)` : '')).join(' · '));
for (const site of SITES) {
  const { srv, base } = await serve(site.dir);
  for (const screen of SCREENS) {
    const br = screen.real ? engines[screen.engine] : engines.chromium;
    slack = screen.slack || 0;
    const ctx = await br.newContext(Object.assign({ viewport: { width: screen.vw || screen.w, height: screen.vh || screen.h }, deviceScaleFactor: SHOTS && screen.id !== 'wk360' ? 2 : 1 },
      screen.phone ? Object.assign({ hasTouch: true, userAgent: IPHONE }, screen.real && screen.engine === 'webkit' ? {} : { isMobile: true }) : {}));
    const t0 = Date.now();
    await widgetPage(ctx, base, '/preview-living-widget/', site, screen, 'preview');
    await widgetPage(ctx, base, '/', site, screen, 'home');
    await planPage(ctx, base, site, screen);
    for (const z of site.zero) await plainPage(ctx, base, z, site, screen, 0);
    for (const x of site.extra) await plainPage(ctx, base, x, site, screen, null, x === '/voice-lab/' ? 'voice-lab' : '');
    await ctx.close();
    console.log(`${screen.id} (${screen.label}) ${site.brand}: ${rows.filter(r => r.tag.startsWith(screen.id + ' ' + site.brand + ' ')).length} checks, ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  srv.close();
}
for (const b of Object.values(engines)) if (b) await b.close();
const report = { ran: new Date().toISOString(), where: process.env.COMPUTERNAME ? 'windows ' + process.env.COMPUTERNAME : process.platform, screens: SCREENS.map(s => ({ id: s.id, engine: s.label, width: s.w, height: s.h, css_width: s.css, window: [s.vw, s.vh], display_scale: s.scaled || 1, empty_page_overhang_px: s.slack || 0 })),
  checks: rows.length, passed: rows.filter(r => r.ok).length, failed: fails.length, windows_webkit_player_icon_lines_ignored: portNoise, fails, rows };
fs.writeFileSync(path.join(OUT, 'living-widget-sweep.json'), JSON.stringify(report, null, 2));
if (portNoise) console.log(`note: ${portNoise} "Button failed to load … AdwaitaLayoutTraits" console lines from the Windows WebKit build's own audio player were not counted (iPhone Safari does not log them)`);
console.log(`\nLIVING WIDGET SWEEP: ${report.checks} checks · ${report.passed} passed · ${report.failed} failed · ${SCREENS.map(s => s.id + '=' + s.label).join(' ')}`);
process.exit(fails.length ? 1 : 0);
