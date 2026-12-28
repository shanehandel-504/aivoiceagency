#!/usr/bin/env node
/* push-talk-check.mjs · Push to talk on the inner pages (Dec 27 2026).
   One screen a run. Local files only, with stand-ins for the microphone, the call request and the call library: no real
   call, no network, $0.
     node tools/push-talk-check.mjs --screen wk390 [--aic ../aichauffeur] [--only <part of an address>] [--out dir]
     screens: wk360 (WebKit 360x800) · wk390 (WebKit 390x844) · ch1440 (Chromium 1440x900)
   On each page (three previews, trade, solar, Limo Anywhere, contact, pricing, book, voice lab, dashboard and a few more):
     1. 0 page errors, 0 console errors, 0 sideways scroll, 0 <video>, 0 lead forms on screen;
     2. down the page, half a screen at a time: the small Push to talk button covers no word, link, button, picture or box;
        a visitor finds a Push to talk door at one stop or more; the page starts 0 bursts and 0 rings;
     3. with a box in use (the keyboard is up on a phone) the small button steps away;
     4. one tap: the voice sheet opens inside the screen with 0 boxes to type in, the mic is asked once, one call request goes
        out only after Allow, the sheet says Listening; End stops every mic track; Close puts the sheet away.
   Where WebKit is not installed (a cloud runner) the phone screens run in Chromium with phone emulation and every line says
   "chromium-emulated". Run it on the Left PC for the true WebKit pass. The mic and the call are stand-ins in every engine:
   this proves the page's own logic, never a real microphone or a real call. */
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const pw = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : d; };
const AIC = path.resolve(arg('--aic', path.join(ROOT, '../aichauffeur'))), OUT = path.resolve(arg('--out', path.join(ROOT, 'out/push-talk'))), ONLY = arg('--only', '');
const SCREENS = { wk360: { engine: 'webkit', w: 360, h: 800, phone: true }, wk390: { engine: 'webkit', w: 390, h: 844, phone: true }, ch1440: { engine: 'chromium', w: 1440, h: 900, phone: false } };
const SID = arg('--screen', 'wk390'), screen = SCREENS[SID]; if (!screen) { console.log('unknown screen ' + SID); process.exit(2); }
const SITES = { 'aivoiceagency.ai': [ROOT], 'ai100x.ai': [path.join(ROOT, 'ai100x'), ROOT], 'aichauffeur.ai': [AIC] };
const PAGES = [
  'aivoiceagency.ai/preview-round2/', 'aivoiceagency.ai/plumber-answering-service', 'aivoiceagency.ai/milwaukee-hvac', 'aivoiceagency.ai/pricing', 'aivoiceagency.ai/book', 'aivoiceagency.ai/watch',
  'ai100x.ai/preview-round2/', 'ai100x.ai/for/solar-phone-rooms/', 'ai100x.ai/voice-lab/', 'ai100x.ai/book/', 'ai100x.ai/future-of-ai/',
  'aichauffeur.ai/preview-round2/', 'aichauffeur.ai/integrations/limo-anywhere/', 'aichauffeur.ai/contact/', 'aichauffeur.ai/pricing/', 'aichauffeur.ai/book/', 'aichauffeur.ai/dashboard/'
].filter(p => p.includes(ONLY));
const T = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
const file = (host, p) => { for (const r of SITES[host] || []) for (const x of [p, p + '.html', path.join(p, 'index.html')]) { const f = path.join(r, x); if (f.startsWith(r) && fs.existsSync(f) && fs.statSync(f).isFile()) return f; } return ''; };
/* the stand-in for the call library: it opens the mic the way the real one does and says the call started */
const SDK = `export class RetellWebClient {
  constructor() { this.h = {}; this.stream = null; window.__clients = (window.__clients || 0) + 1; }
  on(n, f) { (this.h[n] = this.h[n] || []).push(f); } removeAllListeners() { this.h = {}; }
  async startCall() { this.stream = await navigator.mediaDevices.getUserMedia({ audio: true }); this.transport = { room: { on() {}, remoteParticipants: new Map() } }; (this.h.call_started || []).forEach(f => f()); }
  mute() {} unmute() {} startAudioPlayback() { window.__woke = (window.__woke || 0) + 1; return Promise.resolve(); } stopCall() { if (this.stream) this.stream.getTracks().forEach(t => t.stop()); }
}`;
/* the stand-in for the microphone: the ask waits until the test says Allow, and every track is counted */
const INIT = () => {
  window.__gum = 0; window.__tracks = []; window.__wait = []; window.__auto = false;
  const mk = () => { const t = { kind: 'audio', readyState: 'live', enabled: true, stop() { this.readyState = 'ended'; }, getSettings() { return {}; } }; window.__tracks.push(t); return { getTracks: () => [t], getAudioTracks: () => [t] }; };
  const md = navigator.mediaDevices || {};
  md.getUserMedia = () => { window.__gum++; return new Promise(ok => { if (window.__auto) ok(mk()); else window.__wait.push(() => ok(mk())); }); };
  if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: md });
  window.__open = () => window.__tracks.filter(t => t.readyState === 'live').length;
};
/* the page as a visitor sees it now: the small button, what is under it, and any other Push to talk door on screen */
const LOOK = () => {
  const vis = n => { const r = n.getBoundingClientRect(); return r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && getComputedStyle(n).visibility !== 'hidden'; };
  const tb = document.querySelector('.pt-fab'), on = !!(tb && tb.classList.contains('is-in')), o = { y: Math.round(scrollY), on, sat: [], over: document.documentElement.scrollWidth - innerWidth };
  o.door = Array.from(document.querySelectorAll('[data-pt-go],[data-aa-go],[data-tt-talk]')).filter(n => !n.closest('.pt-sheet,.aa-chat') && vis(n)).length;
  o.fire = document.querySelectorAll('.aa-boom,.aa-ring,.aa-gyro,.aa-burst,.aa-kaboom').length;
  if (!on) return o;
  const g = tb.querySelector('.pt-go'), r = g.getBoundingClientRect(); o.dot = tb.classList.contains('is-dot'); o.in = r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
  for (let i = 0; i <= 12; i++) for (let j = 0; j <= 6; j++) document.elementsFromPoint(r.left + 1 + (r.width - 2) * i / 12, r.top + 1 + (r.height - 2) * j / 6).forEach(n => {
    if (tb.contains(n) || !n.closest) return; let m = '';
    const k = n.closest('a[href],button,input,textarea,select,summary,label,audio,video,iframe,img,canvas,svg,[role=button],[role=slider]'); if (k) m = k.tagName + ':' + (k.textContent || '').trim().slice(0, 24);
    else for (const c of n.childNodes) if (c.nodeType === 3 && /\S/.test(c.nodeValue)) { const q = document.createRange(); q.selectNodeContents(c); if (Array.from(q.getClientRects()).some(b => b.width > 1 && b.right > r.left && b.left < r.right && b.bottom > r.top && b.top < r.bottom)) m = 'words:' + c.nodeValue.trim().slice(0, 28); }
    if (m && o.sat.indexOf(m) < 0) o.sat.push(m); });
  return o;
};
/* a lead form: a box for a phone number or an email that a visitor can see (a closed drawer counts as seen) */
const FORMS = () => Array.from(document.querySelectorAll('input[type=tel],input[type=email],input[autocomplete=tel],input[autocomplete=email],input[name*=phone i],input[name*=email i]')).filter(n => !n.closest('[hidden]') && n.type !== 'hidden').map(n => n.name || n.id || n.type);
const SHEET = () => { const s = document.querySelector('.pt-sheet'), r = s ? s.getBoundingClientRect() : { left: -1 }; return { open: window.pushTalk.isOpen(), phase: window.pushTalk.phase(), gum: window.__gum, live: window.__open(), clients: window.__clients || 0,
  boxes: s ? s.querySelectorAll('input:not([type=checkbox]),textarea,select,form').length : -1, type: s ? getComputedStyle(s.querySelector('.pt-state')).fontWeight + ' ' + getComputedStyle(s.querySelector('.pt-state')).fontSize : '', inside: r.left >= 0 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight + 1, words: s ? s.innerText.replace(/\s+/g, ' ').replace(/\d/g, '#').slice(0, 160) : '' }; };

const rows = []; const sleep = ms => new Promise(r => setTimeout(r, ms));
function check(tag, name, ok, got) { rows.push({ tag, name, ok: !!ok, got }); if (!ok) console.log(`  FAIL ${tag} · ${name} · ${JSON.stringify(got)}`); }
let br = null, real = true;
if (screen.engine === 'webkit') { try { br = await pw.webkit.launch(); } catch (e) { br = null; } }
if (!br) { real = screen.engine === 'chromium'; br = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); }
const LABEL = SID + (real ? '' : ' chromium-emulated'); let noise = 0;
/* a scaled Windows display makes real WebKit lay a "390" window out narrower: find the window that gives the true CSS width */
const view = { w: screen.w, h: screen.h, slack: 0, scaled: 0 };
{ const probe = async (w, h) => { const c = await br.newContext({ viewport: { width: w, height: h } }), p = await c.newPage(); await p.setContent('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><div style="height:10px"></div>');
    const m = await p.evaluate(() => ({ iw: innerWidth, over: document.documentElement.scrollWidth - innerWidth })); await c.close(); return m; };
  let m = await probe(screen.w, screen.h); view.slack = Math.max(0, m.over);
  if (m.iw !== screen.w) { const k = screen.w / m.iw, vh = Math.round(screen.h * k);
    for (let w = Math.floor(screen.w * k) - 2; w <= Math.ceil(screen.w * k) + 3; w++) { m = await probe(w, vh); if (m.iw === screen.w) { Object.assign(view, { w, h: vh, slack: Math.max(0, m.over), scaled: +k.toFixed(3) }); break; } } } }
fs.mkdirSync(OUT, { recursive: true });
console.log(`push to talk check · ${LABEL} · ${screen.w}x${screen.h}${view.scaled ? ' (display scale ' + view.scaled + ')' : ''} · ${PAGES.length} pages`);

async function one(addr) {
  const host = addr.split('/')[0], tag = LABEL + ' ' + addr, errs = [], asks = [];
  const ctx = await br.newContext(Object.assign({ viewport: { width: view.w, height: view.h }, deviceScaleFactor: 1 }, screen.phone ? Object.assign({ hasTouch: true }, view.scaled || (real && screen.engine === 'webkit') ? {} : { isMobile: true }) : {}));
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push('page error: ' + String(e).slice(0, 160)));
  page.on('console', m => { if (m.type() !== 'error') return; if (/Button failed to load, iconName/.test(m.text())) { noise++; return; } errs.push(m.text().slice(0, 160)); });
  await page.route('**/*', r => {
    const u = new URL(r.request().url()), h = u.hostname.replace(/^www\./, ''), open = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, kind = r.request().resourceType();
    if (u.pathname === '/api/create-web-call') { if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: open }); asks.push(r.request().postData() || ''); return r.fulfill({ status: 200, headers: open, contentType: 'application/json', body: '{"ok":true,"access_token":"local-test-pass","call_id":"local-test-call"}' }); }
    if (/\/vendor\/voice-web-/.test(u.pathname)) return r.fulfill({ status: 200, headers: open, contentType: 'text/javascript', body: SDK });
    if (u.pathname.startsWith('/api/')) return r.fulfill({ status: 200, headers: open, contentType: 'application/json', body: '{"ok":true,"live":false}' });
    const f = SITES[h] && !u.pathname.startsWith('/_vercel/') ? file(h, decodeURIComponent(u.pathname)) : '';
    if (f) return r.fulfill({ status: 200, headers: open, contentType: T[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
    if (SITES[h] && !u.pathname.startsWith('/_vercel/')) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ status: 200, headers: open, contentType: kind === 'script' ? 'text/javascript' : kind === 'stylesheet' ? 'text/css' : kind === 'document' ? 'text/html' : 'text/plain', body: '' });
  });
  await page.addInitScript(INIT);
  try {
    await page.goto('https://' + addr, { waitUntil: 'load' });
    await page.waitForFunction(() => !!window.pushTalk && !!window.pushTalk.fab() && !!window.callKit, null, { timeout: 12000 }); await sleep(900);
    const st = await page.evaluate(() => ({ video: document.querySelectorAll('video').length, tags: document.querySelectorAll('script[src*="push-talk-2027.js"]').length, brand: window.pushTalk.brand() }));
    check(tag, '0 videos and one Push to talk script, in the right brand', st.video === 0 && st.tags === 1 && st.brand === { 'aivoiceagency.ai': 'ava', 'ai100x.ai': 'ai100x', 'aichauffeur.ai': 'aic' }[host], st);
    /* every Push to talk button on the page: those three words and nothing else, on screen and read aloud, with the words in the middle (Shane, Dec 28 2026) */
    const said = await page.evaluate(() => Array.from(document.querySelectorAll('.pt-fab .pt-go,.pt-door,[data-pt-go],#aa-hero [data-aa-go],[data-tt-talk]')).filter(n => !n.closest('.pt-sheet,.aa-chat')).map(n => {
      const words = n.textContent.replace(/\s+/g, ' ').trim(), label = n.getAttribute('aria-label'), b = n.getBoundingClientRect(), x = n.querySelector('.aa-pill-a,.pt-door>span:first-child'), o = { words, label, off: 0, small: Array.from(n.querySelectorAll('small')).filter(m => m.getClientRects().length).length };
      if (b.width && x && !n.closest('.pt-fab')) { const g = document.createRange(); g.selectNodeContents(x); const t = g.getBoundingClientRect(); o.off = Math.round(Math.max(Math.abs(t.left + t.right - b.left - b.right), Math.abs(t.top + t.bottom - b.top - b.bottom)) / 2); } return o; }));
    check(tag, 'every Push to talk button says Push to talk and nothing else, with its words in the middle', said.length > 0 && said.every(x => x.words === 'Push to talk' && (x.label === null || x.label === 'Push to talk') && x.off <= 1 && x.small === 0), said);
    const forms = await page.evaluate(FORMS); check(tag, '0 lead forms', forms.length === 0, forms);
    const stops = [], H = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), step = Math.round(screen.h / 2);
    const list = []; for (let y = 0; y < H + step; y += step) list.push(Math.min(y, H)); 
    for (const y of list) { await page.evaluate(v => scrollTo(0, v), y); await sleep(860); stops.push(await page.evaluate(LOOK)); }
    check(tag, 'the small button covers no word, link, button, picture or box, and stays inside the screen', stops.every(s => !s.on || (!s.sat.length && s.in)), stops.filter(s => s.on && (s.sat.length || !s.in)).map(s => s.y + ':' + s.sat.join(',')).slice(0, 4));
    check(tag, 'a Push to talk door is on screen at one stop or more', stops.some(s => s.on || s.door), stops.map(s => s.y + ':' + (s.on ? 'button' : s.door ? 'door' : '-')));
    check(tag, '0 bursts, 0 rings, 0 sideways scroll', stops.every(s => s.fire === 0 && s.over <= view.slack), stops.filter(s => s.fire || s.over > view.slack).map(s => [s.y, s.fire, s.over]).slice(0, 3));
    /* a box in use: on a phone the keyboard is up, and the small button is away */
    /* the first box that really takes the cursor: a box inside a closed panel does not, and brings no keyboard */
    const box = await page.evaluate(() => { for (const n of document.querySelectorAll('textarea,input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=hidden])')) { if (!n.getClientRects().length || n.closest('.pt-sheet,.aa-chat')) continue;
      n.scrollIntoView({ block: 'center' }); n.focus({ preventScroll: true }); if (document.activeElement === n) return true; } return false; });
    if (box) { await sleep(900); const k = await page.evaluate(LOOK); check(tag, screen.phone ? 'the small button steps away while a box is in use' : 'a box in use is not covered', screen.phone ? !k.on : !k.sat.length, k); await page.evaluate(() => document.activeElement.blur()); }
    /* one tap: from the small button where it shows, else from the page's own door */
    const at = stops.find(s => s.on) || stops.find(s => s.door); await page.evaluate(v => scrollTo(0, v), at.y); await sleep(1100);
    await page.evaluate(() => { const f = document.querySelector('.pt-fab.is-in .pt-go'), g = Array.from(document.querySelectorAll('[data-pt-go],#aa-hero [data-aa-go]')).find(n => n.getClientRects().length); (f || g).click(); });
    await sleep(700); const a = await page.evaluate(SHEET), before = asks.length;
    check(tag, 'one tap opens the voice sheet inside the screen: Connecting in the same bold type on every page, 0 boxes, one mic ask, no call request before Allow', a.open && a.type === '700 20px' && a.phase === 'conn' && a.boxes === 0 && a.inside && a.gum === 1 && before === 0 && /Live AI Phone Agent/.test(a.words) && !/recorded/i.test(a.words), { a, before });
    if (/preview|contact|solar|limo-any/.test(addr)) await page.screenshot({ path: path.join(OUT, `${SID}-${addr.replace(/[^a-z0-9]+/gi, '-')}.jpg`), type: 'jpeg', quality: 70 }).catch(() => {});
    await page.evaluate(() => { window.__auto = true; window.__wait.splice(0).forEach(f => f()); });
    await page.waitForFunction(() => window.pushTalk.phase() === 'listen', null, { timeout: 6000 }).catch(() => {}); const b = await page.evaluate(SHEET);
    let say = {}; try { say = JSON.parse(asks[0]); } catch (e) {}
    check(tag, 'after Allow: one call request with the page and the brand on it, one open mic, Listening', b.phase === 'listen' && asks.length === 1 && b.live === 1 && b.clients === 1 && say.entry_page === '/' + addr.split('/').slice(1).join('/') && say.test_mode === true, { b, asks: asks.length, entry: say.entry_page });
    /* the stand-in agent is silent, which is what a visitor hears when an iPhone holds the sound back: the way out has to be on screen, and one tap has to ask for the sound */
    const SND = () => { const n = Array.from(document.querySelectorAll('.pt-sheet button')).find(x => x.textContent === 'No sound? Tap here' && x.getClientRects().length), r = n ? n.getBoundingClientRect() : null, s = document.querySelector('.pt-sheet').getBoundingClientRect(); return { seen: !!n, tall: r ? Math.round(r.height) : 0, inside: !!r && r.left >= s.left && r.right <= s.right && s.top >= 0 && s.bottom <= innerHeight + 1, woke: window.__woke || 0 }; };
    const s0 = await page.evaluate(SND); await sleep(5400); const s1 = await page.evaluate(SND);
    if (/preview|contact/.test(addr)) await page.screenshot({ path: path.join(OUT, `${SID}-${addr.replace(/[^a-z0-9]+/gi, '-')}-silent.jpg`), type: 'jpeg', quality: 70 }).catch(() => {});
    await page.evaluate(() => { const n = Array.from(document.querySelectorAll('.pt-sheet button')).find(x => x.textContent === 'No sound? Tap here' && x.getClientRects().length); if (n) n.click(); }); await sleep(300); const s2 = await page.evaluate(SND);
    check(tag, 'a silent talk shows No sound? Tap here inside the sheet, and one tap asks for the sound', !s0.seen && s1.seen && s1.tall >= 48 && s1.inside && s2.woke > s1.woke && !s2.seen, { s0, s1, s2 });
    await page.evaluate(() => document.querySelector('.pt-end').click()); await sleep(350); const c = await page.evaluate(SHEET);
    check(tag, 'End stops every mic track and the sheet says Ended', c.phase === 'ended' && c.live === 0, c);
    await page.evaluate(() => document.querySelector('.pt-x').click()); await sleep(150); const z = await page.evaluate(SHEET);
    check(tag, 'Close puts the sheet away', !z.open && z.live === 0, z);
    check(tag, '0 page errors and 0 console errors', errs.length === 0, errs.slice(0, 3));
    const n = stops.filter(s => s.on).length; console.log(`  ${tag}: ${rows.filter(r => r.tag === tag && r.ok).length} of ${rows.filter(r => r.tag === tag).length} pass · button at ${n} of ${stops.length} stops (${stops.filter(s => s.on && !s.dot).length} open)`);
  } catch (e) { check(tag, 'the page could be checked', false, String(e).slice(0, 200)); }
  await ctx.close();
}
const queue = PAGES.slice(); await Promise.all([0, 1, 2, 3, 4].map(async () => { while (queue.length) await one(queue.shift()); }));
await br.close();
const bad = rows.filter(r => !r.ok).length;
fs.writeFileSync(path.join(OUT, `${SID}.json`), JSON.stringify({ screen: SID, label: LABEL, real, checks: rows.length, failed: bad, rows }, null, 1));
console.log(`${LABEL}: ${rows.length} checks, ${bad} failed${noise ? ' · ' + noise + ' WebKit player icon notes (not ours)' : ''}`);
process.exit(bad ? 1 : 0);
