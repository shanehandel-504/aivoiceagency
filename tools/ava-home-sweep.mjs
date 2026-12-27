#!/usr/bin/env node
/* ava-home-sweep.mjs · real-browser proof for the STAGED five-spot Living AVA homepages (Dec 26 2026, v11.2).
   Serves the three homepages from this checkout (and the aichauffeur checkout) and drives each one on three screens:
     wk360  WebKit 360x800 · wk390  WebKit 390x844 · ch1440  Chromium 1440x900
   It checks what the owner's overrides ask of a homepage with AVA on it: the Call, Talk Live and Book buttons are still there,
   one price card and no price inside an AVA spot, no form in the hero, no <video>, five spots with one AVA between them, a tap
   opens the chat with no microphone and no call request, a cheer only for a checked answer, the bars still work with no script,
   reduced motion is still, text contrast is 7:1 or better, and there are 0 console errors and 0 sideways scroll.
   Where WebKit is not installed (a cloud runner) the phone screens run in Chromium with phone emulation and every line says
   "chromium-emulated", so nobody reads it as WebKit proof. Run it on the Left PC for the true WebKit pass.
   The voice stage job taps Talk Live and Talk instead against local stand-ins only (a test-tone mic, a made-up pass from this script
   and a stand-in call library), so no call is placed and no real microphone is opened. Every request to another host is answered here, empty.

   node tools/ava-home-sweep.mjs [--aic ../aichauffeur] [--only wk390,ch1440] [--sites ava,ai100x,aic] [--out dir] [--sheets] */
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const pw = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : d; };
const AIC = path.resolve(arg('--aic', path.join(ROOT, '../aichauffeur'))), OUT = path.resolve(arg('--out', path.join(ROOT, 'out/ava-home')));
const ONLY = arg('--only', '').split(',').filter(Boolean), PICK = arg('--sites', '').split(',').filter(Boolean), SHEETS = process.argv.includes('--sheets'), NOSTREAMS = process.argv.includes('--no-streams'), NOVOICE = process.argv.includes('--no-voice'), SOFT = process.argv.includes('--soft');
const SITES_ALL = [{ id: 'ava', name: 'Voice Agency', base: ROOT, back: '', host: 'https://aivoiceagency.ai' }, { id: 'ai100x', name: '100X', base: path.join(ROOT, 'ai100x'), back: ROOT, host: 'https://ai100x.ai' }, { id: 'aic', name: 'Chauffeur', base: AIC, back: '', host: 'https://aichauffeur.ai' }];
const SITES = SITES_ALL.filter(s => (!PICK.length || PICK.includes(s.id)) && fs.existsSync(path.join(s.base, 'index.html')));
const SCREENS = [{ id: 'wk360', engine: 'webkit', w: 360, h: 800, phone: true }, { id: 'wk390', engine: 'webkit', w: 390, h: 844, phone: true }, { id: 'wk430', engine: 'webkit', w: 430, h: 932, phone: true }, { id: 'ch1440', engine: 'chromium', w: 1440, h: 900, phone: false }]
  .filter(s => !ONLY.length || ONLY.includes(s.id));
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
const T = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ico': 'image/x-icon', '.vcf': 'text/vcard' };
const hits = { call: 0, pass: false, token: 0 };
/* the stand-in for the call library, used only by the voice stage job: it opens the (test tone) mic the way the real one does and
   says the call started. No network, no call. */
const SDK_STUB = `export class LocalTestWebClient {
  constructor() { this.h = {}; this.stream = null; window.__sdk = this; window.__sdkNew = (window.__sdkNew || 0) + 1; }
  on(n, f) { (this.h[n] = this.h[n] || []).push(f); }
  emit(n, a) { (this.h[n] || []).slice().forEach(function (f) { f(a); }); }
  removeAllListeners() { this.h = {}; }
  async startCall() {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.transport = { room: { on() {}, remoteParticipants: new Map(), localParticipant: { audioTrackPublications: new Map([['mic', { track: { mediaStreamTrack: this.stream.getAudioTracks()[0] } }]]) } } };
    this.emit('call_started');
  }
  mute() { window.__sdkMute = (window.__sdkMute || 0) + 1; }
  unmute() { window.__sdkUnmute = (window.__sdkUnmute || 0) + 1; }
  startAudioPlayback() { return Promise.resolve(); }
  stopCall() { window.__sdkStop = (window.__sdkStop || 0) + 1; if (this.stream) this.stream.getTracks().forEach(function (t) { t.stop(); }); }
}`;
/* the voice stage job's microphone: a quiet test tone made in the page, never a real mic. It also counts any recording wired into the sound engine. */
const MIC = () => {
  window.__gum = 0; window.__micOpen = 0; window.__micStop = 0; window.__mes = 0; window.__clones = [];
  const AC0 = window.AudioContext || window.webkitAudioContext;
  if (AC0 && AC0.prototype.createMediaElementSource) { const o = AC0.prototype.createMediaElementSource; AC0.prototype.createMediaElementSource = function () { window.__mes++; return o.apply(this, arguments); }; }
  const md = navigator.mediaDevices || (Object.defineProperty(navigator, 'mediaDevices', { value: {}, configurable: true }), navigator.mediaDevices);
  md.getUserMedia = function () {
    window.__gum++;
    try {
      const c = window.__micCtx || (window.__micCtx = new AC0()), o = c.createOscillator(), g = c.createGain(), out = c.createMediaStreamDestination();
      g.gain.value = .6; o.connect(g); g.connect(out); o.start(); window.__micGain = g;
      out.stream.getTracks().forEach(function (t) {
        const stop = t.stop.bind(t), clone = t.clone.bind(t); t.stop = function () { window.__micStop++; try { o.stop(); } catch (e) {} stop(); };
        t.clone = function () { const k = clone(); window.__clones.push(k); return k; };
      });
      window.__micOpen++; return Promise.resolve(out.stream);
    } catch (e) { return Promise.reject(e); }
  };
};
/* --no-streams: make this engine look like a build with no media streams, to prove the fallback job where every engine has them */
const KILL = () => {
  try { Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true }); } catch (e) {}
  try { window.MediaStream = undefined; window.RTCPeerConnection = undefined; window.webkitRTCPeerConnection = undefined; } catch (e) {}
  const AC0 = window.AudioContext || window.webkitAudioContext; if (AC0) { AC0.prototype.createMediaStreamDestination = undefined; AC0.prototype.createMediaStreamSource = undefined; }
};
/* an engine with no media streams: count the asks, and if it does offer a microphone call, answer it the way a blocked mic does */
const NOMIC = () => {
  window.__gum = 0; window.__mes = 0;
  const AC0 = window.AudioContext || window.webkitAudioContext;
  if (AC0 && AC0.prototype.createMediaElementSource) { const o = AC0.prototype.createMediaElementSource; AC0.prototype.createMediaElementSource = function () { window.__mes++; return o.apply(this, arguments); }; }
  try { const md = navigator.mediaDevices; if (md && md.getUserMedia) md.getUserMedia = function () { window.__gum++; const e = new Error('Permission denied'); e.name = 'NotAllowedError'; return Promise.reject(e); }; } catch (e) {}
};
/* A scaled Windows display (the Left PC runs at about 120%) makes real WebKit lay a "360" window out about 300 CSS pixels wide and
   report a one pixel overhang on an empty page. calibrate() finds the window size that gives the true CSS width and measures that
   empty-page overhang, so the sideways-scroll checks judge our page and not the display setting. On a 100% display it changes nothing. */
async function calibrate(br, screen) {
  const BLANK = '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><div style="height:10px"></div>';
  const probe = async (w, h) => { const c = await br.newContext({ viewport: { width: w, height: h } }), p = await c.newPage(); await p.setContent(BLANK);
    const m = await p.evaluate(() => ({ iw: innerWidth, over: document.documentElement.scrollWidth - innerWidth })); await c.close(); return m; };
  let m = await probe(screen.w, screen.h); screen.vw = screen.w; screen.vh = screen.h; screen.slack = Math.max(0, m.over); screen.css = m.iw;
  if (m.iw === screen.w) return;
  const k = screen.w / m.iw, vh = Math.round(screen.h * k);
  for (let w = Math.floor(screen.w * k) - 2; w <= Math.ceil(screen.w * k) + 3; w++) { m = await probe(w, vh); if (m.iw === screen.w) { screen.vw = w; screen.vh = vh; screen.slack = Math.max(0, m.over); screen.css = m.iw; screen.scaled = +k.toFixed(3); return; } }
}
/* Does this engine build carry media streams at all (a microphone track, a copy of it, a level reader on it)? iPhone Safari does.
   The Windows WebKit build that Playwright ships does not, so no talk can start there and the voice stage job cannot run. */
async function probeStreams(br) {
  const c = await br.newContext(), p = await c.newPage(); await p.setContent('<!doctype html><p>probe</p>'); if (NOSTREAMS) await p.evaluate(KILL);
  const r = await p.evaluate(() => { const o = { mic: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia), rtc: typeof window.RTCPeerConnection === 'function' };
    try { const AC0 = window.AudioContext || window.webkitAudioContext, a = new AC0(), out = a.createMediaStreamDestination(), t = out.stream.getTracks()[0], k = t.clone();
      a.createMediaStreamSource(new MediaStream([k])); k.stop(); try { a.close(); } catch (e) {} o.ok = true; } catch (e) { o.ok = false; o.why = String(e).slice(0, 120); } return o; });
  await c.close(); return r;
}
let portNoise = 0;
const OURS = /^https:\/\/(www\.)?(aivoiceagency\.ai|ai100x\.ai|aichauffeur\.ai)(?=\/|$)/;
let LOCAL = '';
function serve(site) {
  return new Promise(done => {
    const srv = http.createServer((q, s) => {
      const u = decodeURIComponent(q.url.split('?')[0]);
      if (u.startsWith('/_vercel/')) { s.setHeader('Content-Type', 'text/javascript'); return s.end(''); }
      if (u.startsWith('/api/create-web-call') && hits.pass) {   /* voice stage job only: a made-up pass after a short wait, so Connecting can be seen. No call exists. */
        hits.token++; q.resume(); s.setHeader('Content-Type', 'application/json'); return setTimeout(() => s.end('{"ok":true,"access_token":"local-test-pass","call_id":"local-test-call"}'), 700);
      }
      if (u.startsWith('/api/create-web-call')) { hits.call++; s.statusCode = 503; return s.end('{}'); }
      if (u.startsWith('/api/')) { s.setHeader('Content-Type', 'application/json'); return s.end('{"ok":true,"live":false}'); }
      const tries = r => [u, u + '.html', path.join(u, 'index.html')].map(x => path.join(r, x)).find(f => fs.existsSync(f) && fs.statSync(f).isFile());
      const at = SITES_ALL.find(x => x.host === 'https://' + q.headers['x-site']) || site;   /* a file one site loads from another comes from that site's folder */
      const f = tries(at.base) || (at.back && tries(at.back)); if (!f) { if (process.env.AA_404) console.log('  404 ' + q.headers['x-site'] + u); s.statusCode = 404; return s.end(); }
      s.setHeader('Content-Type', T[path.extname(f)] || 'application/octet-stream'); s.end(fs.readFileSync(f));
    }); srv.listen(0, '127.0.0.1', () => done(srv));
  });
}
const rows = [];
function check(tag, name, ok, got) { rows.push({ tag, name, ok: !!ok, got: got === undefined ? '' : got }); if (!ok) console.log(`  FAIL ${tag} · ${name} · ${typeof got === 'string' ? got : JSON.stringify(got)}`); }
const INIT = () => {
  window.__gum = 0;
  try { const md = navigator.mediaDevices; if (md && md.getUserMedia) { const g = md.getUserMedia.bind(md); md.getUserMedia = function (c) { window.__gum++; return g(c); }; } } catch (e) {}
  window.__ans = []; document.addEventListener('askband:answered', e => window.__ans.push(e.detail || {}));
};
async function open(screen, origin, more, voice, extra) {
  const br = screen.real ? screen.br : screen.chromium;
  const ctx = await br.newContext(Object.assign({ viewport: { width: screen.vw || screen.w, height: screen.vh || screen.h }, deviceScaleFactor: 1 },
    screen.phone ? Object.assign({ hasTouch: true, userAgent: IPHONE }, screen.real && screen.engine === 'webkit' ? {} : { isMobile: true }) : {}, more || {}));
  const page = await ctx.newPage(), errs = [];
  /* the Windows WebKit build logs a line for each icon of its own audio player; iPhone Safari does not. Counted, not failed. */
  page.on('console', m => { if (m.type() !== 'error') return; if (/Button failed to load, iconName = .*AdwaitaLayoutTraits/.test(m.text())) { portNoise++; return; } errs.push(m.text().slice(0, 200)); }); page.on('pageerror', e => errs.push('page error: ' + String(e).slice(0, 200)));
  /* Each page runs under its own real address, because the pages and the call service go by the site they are on.
     Every request to one of our three sites is answered from this script's local server. Nothing leaves this machine. */
  await page.route('**/*', async r => {
    const u = r.request().url(), m = u.match(OURS);
    if (!m) return r.fulfill({ status: 200, contentType: 'text/plain', body: '' });
    try {
      const res = await r.fetch({ url: LOCAL + (u.slice(m[0].length) || '/'), headers: Object.assign({}, r.request().headers(), { 'x-site': m[2] }) });
      await r.fulfill({ response: res, headers: Object.assign({}, res.headers(), { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }) });
    } catch (e) { try { await r.abort(); } catch (x) {} }
  });
  if (voice) await page.route('**/assets/js/vendor/voice-web-*.js', r => r.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: SDK_STUB }));
  if (NOSTREAMS) await page.addInitScript(KILL);
  await page.addInitScript(voice === 'none' ? NOMIC : voice ? MIC : INIT);
  if (extra) await page.addInitScript(extra);
  await page.goto(origin + '/', { waitUntil: 'load' }); await page.waitForTimeout(900);
  return { ctx, page, errs };
}
/* On a PC that is short on memory a screen capture can time out: try three times (20, 45 and 90 seconds), then leave that tile blank,
   keep checking, and fail the "0 blank tiles" check for that screen. A blank tile is never a visual pass. */
let shotMiss = 0; const slow = [];
const BLANK = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
async function shot(page) {
  for (let i = 0; i < 3; i++) { try { return await page.screenshot(i ? { timeout: i * 45000, animations: 'disabled', caret: 'hide' } : { timeout: 20000 }); } catch (e) { try { await page.waitForTimeout(800); } catch (x) {} } }
  shotMiss++; return BLANK;
}
const goTo = (page, id, ms) => page.evaluate(i => { const e = document.getElementById(i); if (e) e.scrollIntoView({ block: 'center' }); }, id).then(() => page.waitForTimeout(ms));
async function run(site, screen, origin) {
  const tag = `${site.id} ${screen.id}`, shots = [];
  const { ctx, page, errs } = await open(screen, origin);
  const a = await page.evaluate(() => {
    const k = window.__aaHome, q = s => document.querySelector(s), tx = e => (e && e.textContent || '').replace(/\s+/g, ' ').trim();
    const money = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) if (/\$\s?497/.test(n.nodeValue) && n.parentElement && !n.parentElement.closest('script,style,noscript')) money.push(!!n.parentElement.closest('[data-ava-price-card="1"]') + '|' + !!n.parentElement.closest('.aa-dock,.aa-chat,#ask-band'));
    const lum = c => { const m = c.match(/[\d.]+/g).map(Number), f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(m[0]) + .7152 * f(m[1]) + .0722 * f(m[2]); };
    const bg = e => { for (; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (c && !/rgba\(\d+, \d+, \d+, 0\)|transparent/.test(c)) return c; } return 'rgb(255,255,255)'; };
    const ratio = e => { if (!e) return 0; const A = lum(getComputedStyle(e).color), B = lum(bg(e)); return +((Math.max(A, B) + .05) / (Math.min(A, B) + .05)).toFixed(2); };
    return { k: !!k, spots: k ? k.spots.map(s => s.kind).sort().join(',') : '', sw: document.documentElement.scrollWidth, iw: innerWidth,
      call: !!q('#top a[data-tt-call][href^="tel:"]'), talk: tx(q('#top [data-tt-talk] b')), book: tx(q('#top .tt-book')), heroForms: document.querySelectorAll('#top form').length,
      cards: document.querySelectorAll('[data-ava-price-card="1"]').length, money, video: document.querySelectorAll('video').length,
      icon: q('.lw-me .lw-icon') ? getComputedStyle(q('.lw-me .lw-icon')).display : 'none', menu: !!q('.lw-me'),
      line: ratio(q('#aa-hero .aa-line')), pills: [].map.call(document.querySelectorAll('.aa-dock .aa-pill-a'), ratio),
      taps: [].map.call(document.querySelectorAll('[data-aa-go], #aa-hero .aa-go'), e => Math.round(e.getBoundingClientRect().height)) };
  });
  check(tag, 'the page has the living AVA with five spots: hero, Ask box, mid page, price card, footer', a.k && a.spots === 'ask,footer,hero,price,reveal', a.spots);
  check(tag, 'no sideways scroll at the top', a.sw - (screen.slack || 0) <= a.iw, [a.sw, a.iw]);
  check(tag, 'the hero still has the one-tap Call link', a.call);
  check(tag, 'the hero still has the Talk Live button, words unchanged', a.talk === 'Talk Live', a.talk);
  check(tag, 'the hero still has Book Your Discovery Call', a.book === 'Book Your Discovery Call', a.book);
  check(tag, 'no form in the hero (no callback box)', a.heroForms === 0, a.heroForms);
  check(tag, 'one price card on the page', a.cards === 1, a.cards);
  check(tag, 'the price shows only inside the price card, never in an AVA spot or the Ask box', a.money.length > 0 && a.money.every(m => m === 'true|false'), a.money);
  check(tag, 'no video on the page', a.video === 0, a.video);
  check(tag, 'one living character: the small face on Talk Live is a plain pause chip that keeps its menu', a.icon === 'none' && a.menu, a.icon);
  check(tag, 'the hero line reads at 7:1 or better', a.line >= 7, a.line);
  check(tag, 'every "Let\'s Chat" pill reads at 7:1 or better', a.pills.length >= 4 && a.pills.every(r => r >= 7), a.pills);
  check(tag, 'every AVA button is at least 48px tall', a.taps.length >= 5 && a.taps.every(h => h >= 48), a.taps);
  if (SHEETS && screen.id !== 'wk360') shots.push({ t: `${site.name} · hero`, b: await shot(page) });
  /* the trip: only the spot on screen holds AVA */
  for (const [id, kind, ms] of [['aa-reveal', 'reveal', 3400], ['aa-price', 'price', 2600], ['aa-ask', 'ask', 6200], ['aa-footer', 'footer', 2600]]) {
    await goTo(page, id, ms);
    /* the move is driven by the page's own frames; a PC that draws slowly gets up to 20 more seconds, and the wait is kept in the row */
    let late = 0; while (late < 20000 && !(await page.evaluate(k => { const a = window.__aaHome.at(); return !!a && a.kind === k; }, kind))) { await page.waitForTimeout(500); late += 500; }
    if (late) { await page.waitForTimeout(1200); slow.push(`${tag} ${kind} +${late}ms`); }
    const v = await page.evaluate(() => ({ at: window.__aaHome.at() && window.__aaHome.at().kind, n: [].filter.call(document.querySelectorAll('.aa-dock .aa'), e => e.getBoundingClientRect().width > 0).length, sw: document.documentElement.scrollWidth, iw: innerWidth }));
    check(tag, `scrolling to the ${kind} spot brings the one AVA there`, v.at === kind && v.n === 1, v);
    check(tag, `no sideways scroll at the ${kind} spot`, v.sw - (screen.slack || 0) <= v.iw, [v.sw, v.iw]);
    if (SHEETS && screen.id !== 'wk360' && kind !== 'reveal') shots.push({ t: `${site.name} · ${kind} spot`, b: await shot(page) });
  }
  /* the Ask box: a cheer only for a checked answer */
  await goTo(page, 'aa-ask', 5800);
  const cheer = async ok => { await page.evaluate(o => { document.dispatchEvent(new CustomEvent('askband:sent', { detail: { n: 1 } })); document.dispatchEvent(new CustomEvent('askband:answered', { detail: { n: 1, hasVerifiedAnswer: o, hasVerifiedPlan: false, error: !o } })); }, ok); await page.waitForTimeout(260);
    return page.evaluate(() => ({ toss: document.querySelectorAll('.aa-dock [data-toss]').length, core: (document.querySelector('.aa-dock .aa') || document.body).getAttribute('data-core') })); };
  const bad = await cheer(false); check(tag, 'a fallback or failed answer gets no cheer and AVA steps back', bad.toss === 0 && bad.core === 'concern', bad);
  await page.waitForTimeout(3000);
  const good = await cheer(true); check(tag, 'a checked answer gets one cheer', good.toss === 1, good);
  const real = await page.evaluate(async () => { const f = document.querySelector('#ask-band form'), i = f && f.querySelector('textarea,input[type=text]'); if (!i) return null; window.__ans.length = 0; i.value = 'What do you do?'; i.dispatchEvent(new Event('input', { bubbles: true })); f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); await new Promise(r => setTimeout(r, 4500)); return window.__ans[0] || null; });
  check(tag, 'the Ask box says with each answer whether it was checked', !!real && typeof real.hasVerifiedAnswer === 'boolean' && real.hasVerifiedPlan === false && typeof real.error === 'boolean', real);
  /* a tap opens the chat: no microphone, no call request */
  await goTo(page, 'aa-hero', 1400);
  await page.locator('#aa-hero .aa-go').click(); await page.waitForTimeout(900);
  const c = await page.evaluate(() => { const ch = document.querySelector('.aa-chat'), v = ch && ch.querySelector('[data-tt-talk]'); const lum = x => { const m = x.match(/[\d.]+/g).map(Number), f = y => { y /= 255; return y <= .03928 ? y / 12.92 : Math.pow((y + .055) / 1.055, 2.4); }; return .2126 * f(m[0]) + .7152 * f(m[1]) + .0722 * f(m[2]); };
    const bg = e => { for (; e; e = e.parentElement) { const x = getComputedStyle(e).backgroundColor; if (x && !/rgba\(\d+, \d+, \d+, 0\)|transparent/.test(x)) return x; } return 'rgb(255,255,255)'; };
    const ratio = e => { const A = lum(getComputedStyle(e).color), B = lum(bg(e)); return +((Math.max(A, B) + .05) / (Math.min(A, B) + .05)).toFixed(2); };
    return { open: window.__aaHome.isOpen(), talk: v ? v.textContent.replace(/\s+/g, ' ').trim() : '', field: !!(ch && ch.querySelector('input,textarea')), gum: window.__gum, read: v ? [].map.call(v.querySelectorAll('b,small'), ratio) : [] }; });
  check(tag, 'a tap on AVA opens the chat with a box to type in', c.open && c.field, c);
  check(tag, 'Talk instead is there with its AI and recording line', /Talk instead/.test(c.talk) && /AI phone agent\. May be recorded\./.test(c.talk), c.talk);
  check(tag, 'the Talk instead words read at 7:1 or better inside the chat', c.read.length === 2 && c.read.every(r => r >= 7), c.read);
  check(tag, 'no microphone was asked for and no call was requested', c.gum === 0 && hits.call === 0, [c.gum, hits.call]);
  if (SHEETS && screen.id !== 'wk360') shots.push({ t: `${site.name} · chat open`, b: await shot(page) });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  check(tag, '0 console errors on the whole trip', errs.length === 0, errs.slice(0, 3));
  await ctx.close();
  /* no script: the bars still go somewhere */
  const n = await open(screen, origin, { javaScriptEnabled: false });
  const ns = await n.page.evaluate(() => ({ bars: [].map.call(document.querySelectorAll('#aa-hero a[href], a[data-aa-go][href]'), e => (e.getAttribute('href').indexOf('/book') === 0) && e.getBoundingClientRect().height >= 48), call: !!document.querySelector('#top a[data-tt-call][href^="tel:"]'), sw: document.documentElement.scrollWidth, iw: innerWidth })).catch(() => null);
  check(tag, 'with no script, all four AVA bars are real links to the booking page', !!ns && ns.bars.length === 4 && ns.bars.every(Boolean) && ns.call, ns);
  await n.ctx.close();
  /* reduced motion: AVA is there and still */
  const r = await open(screen, origin, { reducedMotion: 'reduce' });
  const rs = await r.page.evaluate(() => ({ k: !!window.__aaHome, run: document.getAnimations().filter(x => x.playState === 'running' && x.effect && x.effect.target && x.effect.target.closest && x.effect.target.closest('.aa-dock,.aa-chat')).length }));
  check(tag, 'with reduced motion on, AVA is there and nothing on it moves', rs.k && rs.run === 0 && r.errs.length === 0, [rs, r.errs.slice(0, 2)]);
  await r.ctx.close();
  return shots;
}
/* ---- an engine with no media streams: the honest path. The talk button says the mic is off here and shows the phone line, the chat
   stays a typing chat, no call is asked for and nothing errors. This is what a visitor on such a browser gets. ---- */
async function voiceFallback(site, screen, origin) {
  const tag = `${site.id} ${screen.id}`, sleep = ms => new Promise(r => setTimeout(r, ms));
  hits.pass = true; const tok0 = hits.token;
  const { ctx, page, errs } = await open(screen, origin, null, 'none');
  const snap = () => page.evaluate(() => { const P = window.__pwc, k = window.__aaHome, ch = document.querySelector('.aa-chat'), hero = document.querySelector('[data-event=talk_live_hero]'), box = hero.closest('[data-tt]'),
    vis = e => !!e && !e.hidden && e.getBoundingClientRect().height > 0, st = ch && ch.querySelector('.aa-stage'), inp = ch && ch.querySelector('.aa-ask input');
    return { pwc: P ? P.state : 'none', posts: P ? P.posts || 0 : 0, gum: window.__gum, mes: window.__mes, clients: window.__sdkNew || 0, ban: box.classList.contains('has-ban'), words: box.textContent.replace(/\s+/g, ' ').trim().slice(0, 200),
      line: !!box.querySelector('a[href^="tel:"], b'), talkBtn: vis(hero), call: !!document.querySelector('#top a[data-tt-call][href^="tel:"]'), open: k.isOpen(), stage: vis(st), chip: k.chip()[1], note: ch ? (ch.querySelector('.aa-note') || {}).textContent || '' : '',
      field: vis(inp), focus: document.activeElement === inp, said: ch ? [].map.call(ch.querySelectorAll('.aa-b, .aa-msg'), e => e.textContent).join(' | ').slice(-200) : '' }; });
  await goTo(page, 'aa-hero', 900);
  let v = await snap();
  check(tag, 'no media streams · before any tap: 0 microphone asks, 0 call requests, no call library', v.gum === 0 && hits.token === tok0 && v.clients === 0 && v.pwc === 'idle', v);
  await page.evaluate(() => document.querySelector('[data-event=talk_live_hero]').click()); await sleep(2200); v = await snap();
  check(tag, 'no media streams · the hero talk button says the mic is off in this browser and shows the phone line', v.ban && /mic is off/i.test(v.words) && v.line && v.pwc === 'idle', v);
  check(tag, 'no media streams · no call is asked for and no call library starts', hits.token === tok0 && v.posts === 0 && v.clients === 0, [hits.token - tok0, v.posts, v.clients]);
  check(tag, 'no media streams · the 1-tap Call link and the talk button are still there', v.call && v.talkBtn, [v.call, v.talkBtn]);
  check(tag, 'no media streams · no voice stage opens for a talk that never started', !v.stage, [v.open, v.stage, v.chip]);
  /* the chat: it opens and types; its Talk instead tap ends the same way */
  await page.evaluate(() => window.__aaHome.at() && document.querySelector('[data-aa-go] .aa-pill').click()); await sleep(1200);
  await page.evaluate(() => { const b = document.querySelector('.aa-chat .aa-voice'); if (b) b.click(); }); await sleep(3600); v = await snap();
  check(tag, 'no media streams · the chat opens and its typing box is there to use', v.open && v.field, [v.open, v.field]);
  check(tag, 'no media streams · Talk instead in the chat: still no call request, no stage left on, the page says what to do', hits.token === tok0 && v.posts === 0 && v.pwc === 'idle' && !v.stage && (v.note || v.said).length > 0, [hits.token - tok0, v.posts, v.pwc, v.stage, v.chip, v.note, v.said]);
  check(tag, 'no media streams · no sound-graph node is ever attached to a recording', v.mes === 0, v.mes);
  check(tag, 'no media streams · 0 console errors and 0 page errors', errs.length === 0, errs.slice(0, 3));
  hits.pass = false; await ctx.close();
}
/* ---- the voice stage: one call a page, and Chirp's chat is its stage whoever started it. No call is placed: the mic is a test tone,
   the call service is this script and the call library is a stand-in. ---- */
async function voiceStage(site, screen, origin) {
  const tag = `${site.id} ${screen.id}`, sleep = ms => new Promise(r => setTimeout(r, ms));
  hits.pass = true; const tok0 = hits.token;
  const { ctx, page, errs } = await open(screen, origin, null, true);
  const snap = () => page.evaluate(() => { const P = window.__pwc, k = window.__aaHome, ch = document.querySelector('.aa-chat'), st = ch.querySelector('.aa-stage'), vis = e => !!e && !e.hidden && e.getBoundingClientRect().height > 0;
    const hero = document.querySelector('[data-event=talk_live_hero]'), hrow = hero.closest('[data-tt]').querySelector('.tt-live'), big = ch.querySelector('.aa-head').firstElementChild.getBoundingClientRect();
    return { pwc: P.state, open: k.isOpen(), state: k.state(), chip: k.chip()[1], stage: vis(st), end: vis(st.querySelector('.is-end')), mute: vis(st.querySelector('.aa-st-m')), type: vis(st.querySelector('.aa-st-b:not(.is-end)')),
      h: [].map.call(st.querySelectorAll('.aa-st-b,.aa-st-m'), e => Math.round(e.getBoundingClientRect().height)).filter(Boolean), clients: window.__sdkNew || 0, stops: window.__sdkStop || 0, gum: window.__gum, micOpen: window.__micOpen, micStop: window.__micStop,
      clones: window.__clones.length, clonesLive: window.__clones.filter(c => c.readyState === 'live').length, muted: !!P.muted, sdkMute: window.__sdkMute || 0, sdkUnmute: window.__sdkUnmute || 0, mes: window.__mes, heroRow: vis(hrow), mine: P.owner() === ch.querySelector('.aa-foot'),
      big: Math.round(big.width), lv: P.lv ? [+P.lv.mic.toFixed(2), +P.lv.out.toFixed(2)] : [], note: (ch.querySelector('.aa-note') || {}).textContent || '', heroSay: (hero.closest('[data-tt]').querySelector('[data-pwc-status]') || {}).textContent || '', focus: document.activeElement === ch.querySelector('.aa-ask input') }; });
  /* the labels seen while a talk starts: at least ms, and up to 12 more seconds on a PC where the start takes longer, until the talk is on and says Listening */
  const chips = async ms => { const seen = new Set(); let on = false; for (let t = 0; t < ms || (t < ms + 12000 && !on); t += 70) { const c = await page.evaluate(() => [window.__aaHome.chip()[1], window.__pwc.state]); seen.add(c[0]); on = c[1] === 'live' && seen.has('Listening'); await sleep(70); } return [...seen]; };
  await goTo(page, 'aa-hero', 900);
  let v = await snap();
  check(tag, 'voice stage · before any tap: 0 microphone asks, 0 call requests, no call library loaded', v.gum === 0 && hits.token === tok0 && v.clients === 0 && v.pwc === 'idle' && !v.stage, v);
  /* 1 · the hero's own Talk button starts the talk: Chirp grows into the chat and shows it */
  await page.evaluate(() => document.querySelector('[data-event=talk_live_hero]').click());
  const seen = await chips(2400); v = await snap();
  check(tag, 'voice stage · a talk started by the hero button opens the chat with the big Chirp as its stage', v.open && v.pwc === 'live' && v.stage && !v.mine && v.big >= 88, v);
  check(tag, 'voice stage · Connecting is said in words, then Listening', seen.some(x => /^Connecting/.test(x)) && seen.includes('Listening'), seen);
  check(tag, 'voice stage · End, Mute and Type instead are on the stage, each a 48px target', v.end && v.mute && v.type && v.h.length === 3 && v.h.every(x => x >= 48), v.h);
  check(tag, 'voice stage · one call: one call library client and one pass asked for', v.clients === 1 && hits.token === tok0 + 1, [v.clients, hits.token - tok0]);
  /* 2 · a second talk button is tapped while that talk is on: nothing new starts */
  const g0 = v.gum; await page.evaluate(() => document.querySelector('.aa-chat .aa-voice').click()); await sleep(900); v = await snap();
  check(tag, 'voice stage · Talk instead tapped while the hero talk is on: 0 new microphone asks, 0 new call requests, 0 new clients', v.gum === g0 && v.clients === 1 && hits.token === tok0 + 1 && v.pwc === 'live', [v.gum - g0, v.clients, hits.token - tok0, v.note]);
  /* 3 · the states follow what is real */
  await page.evaluate(() => { window.__sdk.emit('agent_start_talking'); }); await sleep(500); v = await snap();
  check(tag, 'voice stage · Speaking while the agent talks', v.state === 'speaking' && v.chip === 'Speaking', [v.state, v.chip]);
  await page.evaluate(() => { window.__sdk.emit('agent_stop_talking'); }); await sleep(500); v = await snap();
  check(tag, 'voice stage · Listening while the visitor talks, read from the copied mic track', v.state === 'listening' && v.chip === 'Listening' && v.lv[0] > .08, [v.state, v.chip, v.lv]);
  await page.evaluate(() => { window.__micGain.gain.value = 0; }); await sleep(1500); v = await snap();
  check(tag, 'voice stage · Thinking once the visitor has stopped and the answer has not started', v.chip === 'Thinking', [v.chip, v.lv]);
  await page.evaluate(() => { window.__micGain.gain.value = .6; }); await sleep(500);
  /* 4 · Mute on the stage is the real mute of that one call */
  await page.evaluate(() => document.querySelector('.aa-stage .aa-st-m input').click()); await sleep(450); v = await snap();
  const m1 = v; await page.evaluate(() => document.querySelector('.aa-stage .aa-st-m input').click()); await sleep(450); v = await snap();
  check(tag, 'voice stage · Mute on the stage mutes the call and says so, and unmutes again', m1.muted && m1.sdkMute === 1 && m1.chip === 'Mic muted' && !v.muted && v.sdkUnmute === 1, [m1.muted, m1.sdkMute, m1.chip, v.muted, v.sdkUnmute]);
  /* 5 · closing the chat does not hang up another button's talk: that button keeps its End and Mute */
  await page.keyboard.press('Escape'); await sleep(500); v = await snap();
  check(tag, 'voice stage · closing the chat leaves the hero talk on, with its own End Call row', !v.open && v.pwc === 'live' && v.heroRow, v);
  const over = await page.evaluate(() => { const hit = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    return [].map.call(document.querySelectorAll('[data-aa-go]'), g => { const w = g.querySelector('.aa-pill-a'), p = g.closest('.aa-dock,.aa-spot') || g.parentNode; if (!w || !w.getBoundingClientRect().width) return 0;
      const r = document.createRange(); r.selectNodeContents(w); const t = r.getBoundingClientRect(); let worst = 0;
      p.querySelectorAll('canvas.chirp-cv, .chirp-svg, [data-aa-perch] > *').forEach(c => { const b = c.getBoundingClientRect(); if (b.width) worst = Math.max(worst, Math.round(hit(t, b))); }); return worst; }); });
  check(tag, "voice stage · Chirp covers 0 px of the words Let's Chat", over.length > 0 && over.every(x => x === 0), over);
  await page.evaluate(() => document.querySelector('#aa-hero .aa-go').click()); await sleep(900); v = await snap();
  check(tag, 'voice stage · opening the chat again shows the same talk, with no new call', v.open && v.stage && v.end && v.clients === 1 && hits.token === tok0 + 1, v);
  /* 6 · Type instead ends the talk, lets every mic track go and lands in the typing box */
  await page.evaluate(() => document.querySelector('.aa-stage .aa-st-b:not(.is-end)').click()); await sleep(700); v = await snap();
  check(tag, 'voice stage · Type instead ends the talk: the call stand-in stopped, every mic track and every copy stopped', v.pwc === 'idle' && v.stops === 1 && v.micOpen >= 1 && v.micStop === v.micOpen && v.clones >= 1 && v.clonesLive === 0 && !v.stage, v);
  check(tag, 'voice stage · Type instead lands in the typing box with the chat still open', v.open && v.focus, [v.open, v.focus]);
  /* 7 · the other way round: the chat starts the talk, then the hero button is tapped */
  await sleep(700); await page.evaluate(() => document.querySelector('.aa-chat .aa-voice').click()); await chips(2400); v = await snap();
  check(tag, 'voice stage · a talk started in the chat: its own End Call and Mute row, plus Type instead on the stage', v.pwc === 'live' && v.mine && v.stage && v.type && !v.end && !v.mute && v.clients === 2 && hits.token === tok0 + 2, v);
  const g1 = v.gum; await page.evaluate(() => document.querySelector('[data-event=talk_live_hero]').click()); await sleep(900); v = await snap();
  check(tag, 'voice stage · the hero button tapped while the chat talk is on: 0 new microphone asks, 0 new call requests, and it says a call is on', v.gum === g1 && v.clients === 2 && hits.token === tok0 + 2 && v.pwc === 'live' && /already on a call/.test(v.heroSay), [v.gum - g1, v.clients, hits.token - tok0, v.heroSay]);
  await page.evaluate(() => document.querySelector('.aa-stage .aa-st-b:not(.is-end)').click()); await sleep(700); v = await snap();
  check(tag, 'voice stage · at the end: no call, every mic track and every copy stopped, 0 recordings wired into the sound engine', v.pwc === 'idle' && v.stops === 2 && v.micStop === v.micOpen && v.clonesLive === 0 && v.mes === 0, v);
  check(tag, 'voice stage · 0 console errors', errs.length === 0, errs.slice(0, 3));
  hits.pass = false; await ctx.close();
}
/* The level reader fails to start (MEMO · INDI 7): the talk itself goes on, and no copy of a microphone or call track is left running.
   The test breaks the one step the reader needs after the track copy and its source already exist, which is the leak the cleanup closes. */
const BREAK = () => {
  const AC0 = window.AudioContext || window.webkitAudioContext; window.__broke = 0; window.__breakOn = true;
  if (!AC0) return;
  const real = AC0.prototype.createAnalyser;
  AC0.prototype.createAnalyser = function () { if (!window.__breakOn) return real.apply(this, arguments); window.__broke++; throw new Error('test: the level reader was refused'); };
  /* a fresh live audio track whose copies are counted like the microphone's, and a way to hand it to the call as "the microphone track now" */
  window.__mk = () => { const ac = new AC0(), t = ac.createMediaStreamDestination().stream.getAudioTracks()[0], c0 = t.clone.bind(t); t.clone = () => { const k = c0(); window.__clones.push(k); return k; }; return t; };
  window.__mic = t => { const p = window.__sdk.transport.room.localParticipant.audioTrackPublications.get('mic').track; if (t) p.mediaStreamTrack = t; return p.mediaStreamTrack; };
};
async function tapFail(site, screen, origin) {
  const tag = `${site.id} ${screen.id}`, sleep = ms => new Promise(r => setTimeout(r, ms));
  hits.pass = true;
  const { ctx, page, errs } = await open(screen, origin, null, true, BREAK);
  const snap = () => page.evaluate(() => { const P = window.__pwc; return { pwc: P.state, broke: window.__broke, clones: window.__clones.length, live: window.__clones.filter(c => c.readyState === 'live').length,
    lv: P.lv ? [P.lv.mic, P.lv.out] : [], micOpen: window.__micOpen, micStop: window.__micStop, stops: window.__sdkStop || 0, errors: (P.errors || []).length }; });
  await goTo(page, 'aa-hero', 900);
  await page.evaluate(() => document.querySelector('[data-event=talk_live_hero]').click()); await sleep(2600);
  /* the start (microphone check, then the call) can take longer than the first wait: the checks begin once the talk is on and the reader was tried */
  for (let w = 0; w < 15000 && !(await page.evaluate(() => window.__pwc.state === 'live' && window.__broke >= 1)); w += 250) await sleep(250);
  await sleep(400);
  let v = await snap();
  check(tag, 'failed level reader · the talk is still on, and every track copy made for the reader is already stopped', v.pwc === 'live' && v.broke >= 1 && v.clones >= 1 && v.live === 0, v);
  check(tag, 'failed level reader · the levels read zero, and the microphone itself is still the one open track', v.lv.length === 2 && v.lv[0] === 0 && v.lv[1] === 0 && v.micOpen - v.micStop === 1, v);
  await sleep(1200); const again = await snap();
  check(tag, 'failed level reader · a second later: still 0 running copies, and the reader was tried once for that track, not on every tick', again.pwc === 'live' && again.live === 0 && again.clones === v.clones && again.broke === v.broke, again);
  /* MEMO · INDI 22: the track under the reader changes during one call */
  const swap = await page.evaluate(async () => {
    const wait = ms => new Promise(r => setTimeout(r, ms)), live = () => window.__clones.filter(c => c.readyState === 'live').length, n = () => window.__clones.length;
    const M = window.__mic(), A = window.__mk(), B = window.__mk(), C = window.__mk(), D = window.__mk(), o = { c0: n(), b0: window.__broke };
    window.__breakOn = true; window.__mic(A); await wait(320); o.afterA = { clones: n() - o.c0, live: live(), broke: window.__broke - o.b0 };
    window.__breakOn = false; window.__mic(B); await wait(320); o.afterB = { clones: n() - o.c0, live: live(), broke: window.__broke - o.b0, level: typeof window.__pwc.lv.mic };
    window.__mic(A); await wait(320); o.backToA = { clones: n() - o.c0, live: live(), broke: window.__broke - o.b0, lv: window.__pwc.lv.mic };
    window.__breakOn = true; o.c1 = n(); o.b1 = window.__broke;
    for (let i = 0; i < 10; i++) { window.__mic(i % 2 ? D : C); await wait(130); }
    o.alt = { clones: n() - o.c1, live: live(), broke: window.__broke - o.b1 };
    window.__mic(M); await wait(200); o.end = { live: live(), state: window.__pwc.state };
    return o; });
  check(tag, 'failed level reader · track A fails, B works, A comes back: B\'s reader and its copy are gone, A is not tried again', swap.afterA.clones === 1 && swap.afterA.live === 0 && swap.afterB.clones === 2 && swap.afterB.live === 1 && swap.backToA.clones === 2 && swap.backToA.live === 0 && swap.backToA.broke === 1 && swap.backToA.lv === 0, swap);
  check(tag, 'failed level reader · two failing tracks taking turns ten times: each is tried once in the call, 0 copies left running, the talk goes on', swap.alt.clones === 2 && swap.alt.broke === 2 && swap.alt.live === 0 && swap.end.live === 0 && swap.end.state === 'live', swap);
  await page.evaluate(() => window.__pwc.end()); await sleep(900); v = await snap();
  check(tag, 'failed level reader · End stops the call and the microphone: 0 running copies, 0 console errors', v.pwc === 'idle' && v.stops === 1 && v.micStop === v.micOpen && v.live === 0 && !errs.length, [v, errs]);
  hits.pass = false; await ctx.close();
}
/* every footer link is in the first HTML, also the ones inside a closed drawer: read from the file, with no browser and no script */
function footerLinks(site) {
  const h = fs.readFileSync(path.join(site.base, 'index.html'), 'utf8'), a = h.indexOf('<footer'), b = h.indexOf('</footer>'), foot = a > -1 && b > a ? h.slice(a, b) : '';
  const all = (foot.match(/<a\s[^>]*href="[^"#][^"]*"/g) || []).length, drawers = foot.match(/<details[\s\S]*?<\/details>/g) || [], inside = drawers.reduce((n, x) => n + (x.match(/<a\s[^>]*href="[^"#][^"]*"/g) || []).length, 0);
  check(`${site.id} html`, 'footer · every link is a real <a href> in the first HTML, also inside the closed drawers', all > 0 && drawers.every(x => !/<details[^>]*\sopen/.test(x) && /<summary/.test(x)), { links: all, drawers: drawers.length, links_in_closed_drawers: inside });
}
async function sheet(screen, tiles, name) {
  const cols = 4, tw = screen.phone ? 300 : 460, th = Math.round(tw * screen.h / screen.w);
  const html = `<body style="margin:0;background:#0A0A0F;font:600 15px system-ui;color:#fff;padding:14px"><h1 style="font-size:22px;margin:0 0 4px">AVA homepage stage · five spots · ${screen.w}x${screen.h}</h1><p style="margin:0 0 12px;color:#B4BAC6">${screen.label} · staged branches, not live</p><div style="display:grid;grid-template-columns:repeat(${cols},${tw}px);gap:12px">${tiles.map(t => `<figure style="margin:0"><figcaption style="background:#000;padding:8px 10px">${t.t}</figcaption><img src="data:image/png;base64,${t.b.toString('base64')}" style="display:block;width:${tw}px;height:${th}px;object-fit:cover;object-position:top"></figure>`).join('')}</div></body>`;
  const ctx = await screen.chromium.newContext({ viewport: { width: cols * (tw + 12) + 16, height: 800 }, deviceScaleFactor: 1 }), p = await ctx.newPage();
  await p.setContent(html); await p.screenshot({ path: path.join(OUT, name), fullPage: true }); await ctx.close(); console.log('contact sheet: ' + path.join(OUT, name) + ' (' + screen.label + ')');
}
fs.mkdirSync(OUT, { recursive: true });
const engines = {}, t0 = Date.now();
/* Chirp draws with WebGL. Software graphics (the only kind in the cloud) are slow on a PC that is short on memory, so on Windows the
   PC's own graphics card is tried first and kept only when the page really gets a hardware WebGL renderer. --soft skips the try. */
const SOFTGL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
async function glName(br) { const c = await br.newContext(), p = await c.newPage(); try { await p.setContent('<!doctype html><canvas></canvas>');
  return await p.evaluate(() => { const g = document.querySelector('canvas').getContext('webgl'); if (!g) return ''; const x = g.getExtension('WEBGL_debug_renderer_info'); return String(x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)); }); } finally { await c.close(); } }
async function chromiumUp() {
  if (process.platform === 'win32' && !SOFT) {
    let br = null; try { br = await pw.chromium.launch({ args: ['--enable-gpu', '--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] }); const n = await glName(br);
      if (n && !/swiftshader|llvmpipe|software|basic render/i.test(n)) { console.log('engine chromium graphics: ' + n); return br; } await br.close(); } catch (e) { if (br) { try { await br.close(); } catch (x) {} } }
  }
  const br = await pw.chromium.launch({ args: SOFTGL }); let n = ''; try { n = await glName(br); } catch (e) {} console.log('engine chromium graphics: ' + (n || 'no WebGL') + ' (software)'); return br;
}
for (const s of SCREENS) {
  for (const e of [s.engine, 'chromium']) if (engines[e] === undefined) { try { engines[e] = e === 'chromium' ? await chromiumUp() : await pw[e].launch({}); } catch (x) { engines[e] = null; } }
  s.real = !!engines[s.engine]; s.label = s.real ? s.engine : 'chromium-emulated'; s.br = engines[s.engine]; s.chromium = engines.chromium;
}
const streams = {};
for (const s of SCREENS) {
  const br = s.real ? s.br : s.chromium, key = s.real ? s.engine : 'chromium';
  if (s.real) await calibrate(br, s);
  if (!streams[key]) streams[key] = await probeStreams(br);
  s.streams = streams[key].ok;
}
for (const k in streams) console.log(`engine ${k}: media streams ${streams[k].ok ? 'yes' : 'NO (' + (streams[k].why || '') + ')'} · microphone call ${streams[k].mic ? 'yes' : 'no'} · call audio ${streams[k].rtc ? 'yes' : 'no'}`);
for (const s of SCREENS) if (s.scaled) console.log(`${s.id}: display scale ${s.scaled}, window ${s.vw}x${s.vh} gives ${s.css} CSS px, empty-page overhang ${s.slack}px`);
/* a pass that throws (a browser step that timed out) is one failed check with its reason, and the run goes on to the next pass */
const safe = async (tag, what, fn) => { try { return await fn(); } catch (e) { check(tag, `${what}: the pass ran to its end`, false, String(e && e.message || e).split('\n').slice(0, 8).join(' | ')); return []; } };
for (const screen of SCREENS) {
  const tiles = [], miss0 = shotMiss;
  for (const site of SITES) { const srv = await serve(site), tag = `${site.id} ${screen.id}`; LOCAL = 'http://127.0.0.1:' + srv.address().port; tiles.push(...await safe(tag, 'page pass', () => run(site, screen, site.host)));
    if (!NOVOICE) { await safe(tag, screen.streams ? 'voice stage' : 'no media streams', () => (screen.streams ? voiceStage : voiceFallback)(site, screen, site.host)); if (screen.streams) await safe(tag, 'failed level reader', () => tapFail(site, screen, site.host)); } srv.close(); }
  if (SHEETS) check(`sheet ${screen.id}`, 'contact sheet: 0 blank tiles (every picture was taken)', shotMiss === miss0, shotMiss - miss0);
  const mine = rows.filter(r => r.tag.endsWith(' ' + screen.id)); console.log(`${screen.id} (${screen.label}): ${mine.length} checks, ${mine.filter(r => !r.ok).length} failed`);
  if (SHEETS && tiles.length) await sheet(screen, tiles, `AVA-HOME-STAGE-CONTACT-SHEET-${screen.phone ? (screen.w === 390 ? '390' : screen.w) + '-MOBILE' : '1440-DESKTOP'}.png`);
  /* an engine whose last screen is done is closed now: the PC that runs this can be short on memory */
  if (screen.real && screen.engine !== 'chromium' && !SCREENS.slice(SCREENS.indexOf(screen) + 1).some(x => x.engine === screen.engine) && engines[screen.engine]) { await engines[screen.engine].close(); engines[screen.engine] = null; }
}
SITES.forEach(footerLinks);
for (const k in engines) if (engines[k]) await engines[k].close();
const failed = rows.filter(r => !r.ok);
fs.writeFileSync(path.join(OUT, 'ava-home-sweep.json'), JSON.stringify({ when: new Date().toISOString(), sites: SITES.map(s => s.id), screens: SCREENS.map(s => ({ id: s.id, engine: s.label, w: s.w, h: s.h })), checks: rows.length, failed: failed.length, calls_placed: 0, rows }, null, 1));
console.log(`AVA home sweep: ${rows.length} checks, ${failed.length} failed, ${Math.round((Date.now() - t0) / 1000)}s · report ${path.join(OUT, 'ava-home-sweep.json')}`);
console.log('screens: ' + SCREENS.map(s => `${s.id} = ${s.label} ${s.w}x${s.h}${s.streams ? '' : ' (no media streams: voice stage not run, fallback checked)'}`).join(' · '));
if (slow.length) console.log(`note: ${slow.length} spot move(s) arrived after the first wait on this PC: ${slow.join(' · ')}`);
if (shotMiss) console.log(`note: ${shotMiss} contact sheet picture(s) could not be taken (the screen capture timed out three times); those tiles are blank and count as a failed check`);
if (portNoise) console.log(`note: ${portNoise} "Button failed to load … AdwaitaLayoutTraits" console lines from the Windows WebKit build's own audio player were not counted (iPhone Safari does not log them)`);
process.exit(failed.length ? 1 : 0);
