#!/usr/bin/env node
/* talk-reveal-check.mjs · the page follows a real talk (Dec 28 2026, Prompt 7), in a real browser with stand-ins.
   Local files only. The microphone, the call request and the call library are stand-ins: no real call, no network, $0. It proves the
   page's own logic: which words move the page, what it moves to, and when it stays still. It does not prove a real talk's words arrive.
     node tools/talk-reveal-check.mjs --screen wk390 [--aic ../aichauffeur] [--only ai100x.ai] [--shots dir]
     screens: wk360 (360x800) · wk390 (390x844) · ch1440 (1440x900). Phones run in Chromium with phone emulation. */
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const pw = createRequire(import.meta.url)('playwright'), ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : d; };
const AIC = path.resolve(arg('--aic', path.join(ROOT, '../aichauffeur'))), ONLY = arg('--only', ''), SHOTS = arg('--shots', '');
const SCREENS = { wk360: [360, 800, true], wk390: [390, 844, true], ch1440: [1440, 900, false] }, SID = arg('--screen', 'wk390'), S = SCREENS[SID]; if (!S) { console.log('unknown screen ' + SID); process.exit(2); }
const SITES = { 'aivoiceagency.ai': [ROOT], 'ai100x.ai': [path.join(ROOT, 'ai100x'), ROOT], 'aichauffeur.ai': [AIC] };
const T = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.ico': 'image/x-icon' };
const file = (host, p) => { for (const r of SITES[host] || []) for (const x of [p, p + '.html', path.join(p, 'index.html')]) { const f = path.join(r, x); if (f.startsWith(r) && fs.existsSync(f) && fs.statSync(f).isFile()) return f; } return ''; };
/* the stand-in for the call library. say(list): one "update" of the talk's words, in the shape the real library passes on */
const SDK = `export class RetellWebClient {
  constructor() { this.h = {}; this.stream = null; window.__sdk = this; }
  on(n, f) { (this.h[n] = this.h[n] || []).push(f); } removeAllListeners() { this.h = {}; } fire(n, x) { (this.h[n] || []).forEach(f => f(x)); }
  async startCall() { this.stream = await navigator.mediaDevices.getUserMedia({ audio: true }); this.transport = { room: { on() {}, remoteParticipants: new Map() } }; this.fire('call_started'); }
  mute() {} unmute() {} startAudioPlayback() { return Promise.resolve(); } stopCall() { if (this.stream) this.stream.getTracks().forEach(t => t.stop()); }
}`;
const INIT = () => {
  const mk = () => { const t = { kind: 'audio', readyState: 'live', enabled: true, stop() { this.readyState = 'ended'; }, getSettings() { return {}; } }; return { getTracks: () => [t], getAudioTracks: () => [t] }; };
  const md = navigator.mediaDevices || {}; md.getUserMedia = () => Promise.resolve(mk()); if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: md });
  setInterval(() => document.querySelectorAll('[data-event="webcall_unmute"]').forEach(b => b.remove()), 60);   /* the stand-in talk has no sound: without this the sheet shows its "No sound?" card */
  window.__turns = []; window.__say = (role, content) => { window.__turns.push({ role, content }); window.__sdk.fire('update', { event_type: 'update', transcript: window.__turns.slice(-6) }); };
};
const LOOK = () => { const g = document.querySelector('.tr-ring.is-in'), s = document.querySelector('.pt-sheet'), b = g && g.getBoundingClientRect(), k = s && s.getBoundingClientRect(), c = s && s.querySelector('.pt-chirp');
  return { ring: b ? { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), color: getComputedStyle(g).borderTopColor } : null, sheet: k ? { l: Math.round(k.left), t: Math.round(k.top) } : null, mood: c && c.getAttribute('data-mood'), y: Math.round(scrollY),
    over: document.documentElement.scrollWidth - innerWidth, log: window.talkReveal ? window.talkReveal.log().map(x => x.part + ':' + x.how) : null, slot: !!s && !s.querySelector('.pt-slot').hidden && s.querySelector('.pt-slot').textContent, drawer: !!document.querySelector('.ds-dr[open]'), off: (document.querySelector('[data-ds-off]') || { getAttribute() {} }).getAttribute('aria-pressed') }; };
const rows = [], sleep = ms => new Promise(r => setTimeout(r, ms)); const check = (tag, name, ok, got) => { rows.push(!!ok); if (!ok) console.log(`  FAIL ${tag} · ${name} · ${JSON.stringify(got)}`); };
const br = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

async function visit(host, opt = {}) {
  const errs = [], reqs = [], ctx = await br.newContext(Object.assign({ viewport: { width: S[0], height: S[1] }, deviceScaleFactor: SHOTS ? 2 : 1, reducedMotion: opt.calm ? 'reduce' : 'no-preference' }, S[2] ? { isMobile: true, hasTouch: true } : {})), page = await ctx.newPage();
  page.on('pageerror', e => errs.push('page error: ' + String(e).slice(0, 200))); page.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await page.route('**/*', r => {
    const u = new URL(r.request().url()), h = u.hostname.replace(/^www\./, ''), open = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, kind = r.request().resourceType(); reqs.push(u.pathname);
    if (u.pathname === '/api/create-web-call') return r.request().method() === 'OPTIONS' ? r.fulfill({ status: 204, headers: open }) : r.fulfill({ status: 200, headers: open, contentType: 'application/json', body: '{"ok":true,"access_token":"local-test-pass","call_id":"local-test-call"}' });
    if (/\/vendor\/voice-web-/.test(u.pathname)) return r.fulfill({ status: 200, headers: open, contentType: 'text/javascript', body: SDK });
    if (u.pathname.startsWith('/api/')) return r.fulfill({ status: 200, headers: open, contentType: 'application/json', body: '{"ok":true,"live":false}' });
    const f = SITES[h] && !u.pathname.startsWith('/_vercel/') ? file(h, decodeURIComponent(u.pathname)) : '';
    if (f) return r.fulfill({ status: 200, headers: open, contentType: T[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
    return r.fulfill({ status: SITES[h] && !u.pathname.startsWith('/_vercel/') ? 404 : 200, headers: open, contentType: kind === 'script' ? 'text/javascript' : kind === 'stylesheet' ? 'text/css' : 'text/plain', body: '' });
  });
  await page.addInitScript(INIT); await page.goto('https://' + host + (opt.path || '/'), { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.pushTalk && !!window.pushTalk.fab(), null, { timeout: 15000 }); await sleep(500);
  await page.evaluate(() => window.pushTalk.open()); await page.waitForFunction(() => window.__pwc && window.__pwc.state === 'live', null, { timeout: 8000 });
  if (!opt.calm) await page.waitForFunction(() => !!window.talkReveal && !!window.__pwc.words, null, { timeout: 8000 });
  return { page, ctx, errs, reqs, look: () => page.evaluate(LOOK), say: (r, t) => page.evaluate(([a, b]) => window.__say(a, b), [r, t]), shot: n => SHOTS ? page.screenshot({ path: path.join(SHOTS, `${host.split('.')[0]}-${SID}-${n}.png`) }) : null };
}
const inView = (o, H) => !!o.ring && o.ring.l >= 0 && o.ring.r <= S[0] && o.ring.t >= -14 && o.ring.t < (S[2] ? o.sheet.t - 60 : H - 120);

async function one(host) {
  const tag = SID + ' ' + host, v = await visit(host); let o, y0;
  /* no wait here on purpose: the first question can come right after the hello, and a visitor who never scrolled has scrolled nothing */
  await v.say('agent', 'Hi, how much time do you have? I can tell you the price and what is on your dashboard.'); await sleep(900); o = await v.look();
  check(tag, 'the hello moves nothing', !o.ring && !o.log.length && o.y === 0, o);
  const before = v.reqs.length;
  await v.say('user', 'So how much does it cost?'); await sleep(1500); o = await v.look(); await v.shot('1-price');
  check(tag, 'asked about the price: the one price card gets the ring, in the free part of the screen', inView(o, S[1]) && o.log.join() === 'price:shown', o);
  check(tag, 'Chirp points at it', o.mood === 'handPoint' || o.mood === 'big', o.mood); check(tag, '0 sideways scroll', o.over <= 0, o.over);
  await v.say('agent', 'And there is a dashboard with every call on it.'); await sleep(300); o = await v.look(); check(tag, 'a second part right away waits its turn', o.log.slice(-1)[0] === 'dash:too soon', o.log);
  await sleep(4500); o = await v.look(); check(tag, 'the ring goes away by itself, and Chirp goes back to the talk', !o.ring && !/handPoint|big/.test(o.mood), o);
  await sleep(3200); await v.say('user', 'What would my dashboard look like?'); await sleep(1600); o = await v.look(); await v.shot('2-dashboard'); check(tag, 'asked about the dashboard: the moving card gets the ring', inView(o, S[1]) && o.log.slice(-1)[0] === 'dash:shown', o);
  await sleep(9000); await v.say('agent', 'You can see every call there.'); await v.say('user', 'Can I run a weekend special and change my prices?'); await sleep(2600); o = await v.look(); await v.shot('3-prices');
  check(tag, 'asked about specials: the drawer opens, gets the ring, and its example special goes on', inView(o, S[1]) && o.drawer && o.off === 'true' && o.log.slice(-1)[0] === 'prices:shown', o);
  await sleep(8000); await v.say('agent', 'Yes.'); await v.say('user', 'Does it work with my calendar?'); await sleep(1700); o = await v.look(); await v.shot('4-software'); check(tag, 'asked about a calendar: the software part opens and gets the ring', inView(o, S[1]) && o.log.slice(-1)[0] === 'software:shown' && o.over <= 0, o);
  check(tag, 'the talk asked the server for nothing more than the one small file', v.reqs.slice(before).filter(p => p.startsWith('/api/')).length === 0, v.reqs.slice(before).filter(p => p.startsWith('/api/')));
  /* bookings: words and half receipts show nothing, a real receipt shows the time once */
  await v.say('agent', 'You are booked for Tuesday at 2 PM. Booking confirmed.'); await sleep(300);
  const fire = x => v.page.evaluate(q => window.dispatchEvent(new CustomEvent('ava-booking:verified', { detail: q })), x), good = { booking_confirmed: true, event_id: 'stand_in_event_0001', call_id: 'local-test-call', slot: 'Tuesday, December 29 at 2:00 PM Central' };
  for (const bad of [{ ...good, booking_confirmed: undefined }, { ...good, booking_confirmed: 'true' }, { ...good, event_id: '' }, { ...good, call_id: 'another-call' }]) await fire(bad);
  o = await v.look(); check(tag, 'spoken words and half receipts show no booking and no cheer', !o.slot && o.mood !== 'flip', o);
  await fire(good); await sleep(250); o = await v.look(); await v.shot('5-booked'); check(tag, 'a full receipt shows the time and one flip', o.slot === 'BookedTuesday, December 29 at 2:00 PM Central' && o.mood === 'flip', o);
  await sleep(1700); await fire(good); await sleep(200); o = await v.look(); check(tag, 'the same receipt again: no second flip', o.mood !== 'flip', o.mood);
  await v.page.evaluate(() => window.pushTalk.close()); await sleep(500); o = await v.look(); check(tag, 'Close: no ring, no card', !o.ring && !o.slot, o);
  check(tag, '0 page errors', v.errs.length === 0, v.errs.slice(0, 4)); await v.ctx.close();

  /* the visitor's own scroll wins, and nothing is saved up for later */
  const u = await visit(host); await sleep(4300); await u.say('agent', 'Hi.');
  if (S[2]) await u.page.evaluate(() => { window.dispatchEvent(new Event('touchmove')); scrollBy(0, 300); }); else { await u.page.mouse.move(400, 400); await u.page.mouse.wheel(0, 300); }
  await sleep(700); y0 = (await u.look()).y; await u.say('user', 'How much is it?'); await sleep(1300); o = await u.look(); check(tag, 'inside four seconds of the visitor\'s own scroll the page stays theirs', !o.ring && Math.abs(o.y - y0) < 3 && o.log.join() === 'price:their scroll', o);
  await sleep(3200); await u.say('user', 'How much is it? Hello?'); await sleep(900); o = await u.look(); check(tag, 'the missed cue is dropped', !o.ring && Math.abs(o.y - y0) < 3, o);
  /* Pause motion in the footer, in the middle of a talk */
  await u.page.evaluate(() => document.documentElement.classList.add('lw-still')); await u.say('agent', 'It is one price a month.'); await sleep(900); o = await u.look(); check(tag, 'Pause motion: nothing moves', !o.ring && Math.abs(o.y - y0) < 3 && /motion off/.test(o.log.slice(-1)[0]), o); await u.ctx.close();
  /* "reduce motion" on the device: the file is never asked for */
  /* a talk that ends while the page is still on its way: the next talk rings nothing by itself */
  const z = await visit(host); await z.say('agent', 'Hi.'); await z.say('user', 'How much is it?');
  await z.page.evaluate(() => { window.talkReveal.reset(); window.dispatchEvent(new Event('scrollend')); }); await sleep(2200); o = await z.look();
  check(tag, 'a cue left over from the last talk never rings in the next one', !o.ring && o.log.join() === 'price:shown', o); await z.ctx.close();
  const q = await visit(host, { calm: true }); await q.say('user', 'How much is it?'); await sleep(900); o = await q.look(); check(tag, 'reduce motion: the file is not even loaded', !q.reqs.some(p => /talk-reveal/.test(p)) && o.y === 0 && !o.ring, o); check(tag, '0 page errors in the still visit', q.errs.length === 0, q.errs.slice(0, 3)); await q.ctx.close();
}
console.log(`talk reveal check · ${SID} ${S[0]}x${S[1]}${S[2] ? ' chromium-emulated' : ''}`);
await Promise.all(Object.keys(SITES).filter(h => h.includes(ONLY)).map(h => one(h).catch(e => check(SID + ' ' + h, 'ran to the end', false, String(e).slice(0, 300)))));
await br.close(); const bad = rows.filter(x => !x).length; console.log(`${rows.length - bad} of ${rows.length} pass`); process.exit(bad ? 1 : 0);
