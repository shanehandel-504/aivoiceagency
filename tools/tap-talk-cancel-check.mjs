#!/usr/bin/env node
// tools/tap-talk-cancel-check.mjs · Round 2 (Dec 27 2026)
// Proves the cancel paths of assets/js/tap-talk-2027.js through the one "Push to talk" sheet (assets/js/push-talk-2027.js),
// with stand-ins for the microphone, the call request and the call library. No real call, no network, $0.
//   1. cold load: 0 mic asks, 0 call requests, 0 calls
//   2. one tap opens the voice sheet and asks for the mic. End before Allow, then a late Allow: the late mic is stopped at
//      once, 0 call requests, 0 calls. The sheet has 0 boxes to type in and 0 forms
//   3. a call request still on its way, then Close: the request is called off, the mic is stopped, 0 calls
//   4. End after connect: 1 call, then 0 open mic tracks and the call stopped
//   5. Mute and unmute while live: the call stays one call, the switch follows
//   6. a double tap is one press: 1 call request, 1 call
//   7. leaving the page (back) while live: the call is stopped and 0 mic tracks stay open
//   8. mic said no: one calm card with Push to call and Ask Chirp, 0 call requests
//   9. too many calls right now (429): the same card, the mic is stopped, 0 calls
// The microphone here is a stand-in, so this proves the page's own logic in the chosen engine. It does not prove a real
// microphone or a real call on a phone.
// Run: node tools/tap-talk-cancel-check.mjs [--browser chromium|webkit] [--root <site folder>] [--path /]   (exit 1 on any miss)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : d; };
const ROOT = path.resolve(arg('--root', HERE)), PAGE = arg('--path', '/'), ENGINE = arg('--browser', 'chromium');
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch (e) { pw = createRequire('/')('playwright'); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', ico: 'image/x-icon', woff2: 'font/woff2', mp3: 'audio/mpeg', m4a: 'audio/mp4' };
let apiDelay = 0, apiHits = 0, apiBusy = false, lastAsk = '';
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/api/create-web-call') {
    apiHits++; lastAsk = ''; req.on('data', b => { lastAsk += b; });
    const t = setTimeout(() => { res.setHeader('content-type', 'application/json'); if (apiBusy) { res.statusCode = 429; return res.end('{"ok":false,"error":"limit","reason":"daily_cap"}'); } res.end('{"ok":true,"access_token":"local-test-pass","call_id":"local-test-call"}'); }, apiDelay);
    res.on('close', () => clearTimeout(t)); return;
  }
  if (p === '/__blank') { res.setHeader('content-type', TYPES.html); return res.end('<!doctype html><title>start</title><p>start</p>'); }
  if (p.startsWith('/api/') || p.includes('..')) { res.statusCode = 503; return res.end('{}'); }
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  fs.readFile(f, (e, buf) => { if (e) { res.statusCode = 404; return res.end(); } res.setHeader('content-type', TYPES[path.extname(f).slice(1)] || 'application/octet-stream'); res.end(buf); });
});
/* the stand-in for the call library: it opens the mic the way the real one does and says the call started */
const SDK_STUB = `export class RetellWebClient {
  constructor() { this.h = {}; this.stream = null; window.__sdkNew = (window.__sdkNew || 0) + 1; }
  on(n, f) { (this.h[n] = this.h[n] || []).push(f); }
  removeAllListeners() { this.h = {}; }
  async startCall() { this.stream = await navigator.mediaDevices.getUserMedia({ audio: true }); this.transport = { room: { on() {}, remoteParticipants: new Map() } }; (this.h.call_started || []).forEach(function (f) { f(); }); }
  mute() { window.__sdkMute = (window.__sdkMute || 0) + 1; } unmute() { window.__sdkUnmute = (window.__sdkUnmute || 0) + 1; } startAudioPlayback() { return Promise.resolve(); }
  stopCall() { window.__sdkStop = (window.__sdkStop || 0) + 1; if (this.stream) this.stream.getTracks().forEach(function (t) { t.stop(); }); }
}`;
/* the stand-in for the microphone: each ask waits until the test says Allow, and every track is counted.
   A note is left in the browser's own storage when the page is left, so the test can read what was still open. */
const INIT = () => {
  window.__gum = 0; window.__tracks = []; window.__wait = []; window.__auto = true; window.__deny = false;
  const mk = () => { const t = { kind: 'audio', readyState: 'live', enabled: true, stop() { this.readyState = 'ended'; }, getSettings() { return {}; } }; window.__tracks.push(t); return { getTracks: () => [t], getAudioTracks: () => [t] }; };
  const md = navigator.mediaDevices || {};
  md.getUserMedia = () => { window.__gum++; if (window.__deny) { const e = new Error('Permission denied'); e.name = 'NotAllowedError'; return Promise.reject(e); } return new Promise(ok => { if (window.__auto) ok(mk()); else window.__wait.push(() => ok(mk())); }); };
  if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: md });
  window.__open = () => window.__tracks.filter(t => t.readyState === 'live').length;
  const add = window.addEventListener.bind(window);
  window.addEventListener = function (n, f, o) {
    if (n !== 'pagehide') return add(n, f, o);
    return add(n, function (e) { try { f.call(this, e); } finally { try { localStorage.setItem('__left', JSON.stringify({ open: window.__open(), stops: window.__sdkStop || 0, clients: window.__sdkNew || 0, state: window.__pwc && window.__pwc.state })); } catch (x) {} } }, o);
  };
};

const rows = [];
function check(name, ok, detail) { rows.push({ name, ok: !!ok, detail: detail || '' }); console.log((ok ? '  ok   ' : '  FAIL ') + name + (ok ? '' : ' · ' + detail)); }

await new Promise(r => srv.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + srv.address().port;
const br = await pw[ENGINE].launch();
async function fresh() {
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: ENGINE !== 'firefox' });
  const page = await ctx.newPage(); const st = { errors: [], aborted: 0 };
  page.on('pageerror', e => st.errors.push(String(e.message).slice(0, 160)));
  page.on('requestfailed', r => { if (/create-web-call/.test(r.url())) st.aborted++; });
  await page.route(u => !String(u).startsWith(base), r => r.fulfill({ status: 200, contentType: r.request().resourceType() === 'script' ? 'text/javascript' : 'text/plain', body: '' }));
  await page.route('**/assets/js/vendor/voice-web-*.js', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: SDK_STUB }));
  await page.addInitScript(INIT);
  await page.goto(base + '/__blank'); await page.evaluate(() => localStorage.removeItem('__left'));
  await page.goto(base + PAGE, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__pwc && !!window.callKit && !!window.pushTalk && !!document.querySelector('#aa-hero [data-aa-go]'));
  return { ctx, page, st };
}
const snap = page => page.evaluate(() => ({ state: window.__pwc.state, gum: window.__gum, open: window.__open(), tracks: window.__tracks.length, clients: window.__sdkNew || 0, stops: window.__sdkStop || 0,
  posts: window.__pwc.posts, muted: !!window.__pwc.muted, mutes: window.__sdkMute || 0, unmutes: window.__sdkUnmute || 0, errors: window.__pwc.errors.slice() }));
const door = page => page.evaluate(() => document.querySelector('#aa-hero [data-aa-go]').click());
const press = (page, sel) => page.evaluate(s => { const b = document.querySelector('.pt-sheet ' + s); if (!b || !b.getClientRects().length) throw new Error('not on screen: ' + s); b.click(); }, sel);
const sheet = page => page.evaluate(() => { const s = document.querySelector('.pt-sheet'), v = n => !!n && n.getClientRects().length > 0;
  return { open: window.pushTalk.isOpen(), phase: window.pushTalk.phase(), word: (s.querySelector('.pt-state') || {}).textContent || '', boxes: s.querySelectorAll('input:not([type=checkbox]),textarea,select,form').length, mute: v(s.querySelector('.pt-mute')), end: v(s.querySelector('.pt-end')),
    call: v(s.querySelector('.pt-call')) ? s.querySelector('.pt-call').textContent.replace(/\d/g, '#') : '', ask: (e => e ? e.getAttribute('href') : '')([...s.querySelectorAll('.pt-more')].find(v)), book: (e => e ? e.getAttribute('href') : '')([...s.querySelectorAll('a.pt-ask')].filter(e => /^Book$/.test(e.textContent)).find(v)), retry: [...s.querySelectorAll('button.pt-ask')].filter(v).map(e => e.textContent).join(), again: v(s.querySelector('.pt-again')), note: /Live AI Phone Agent/.test(s.textContent) && !/recorded/i.test(s.textContent), say: (e => e ? e.textContent : '')([...s.querySelectorAll('.pt-why')].find(v)) }; });
const isLive = page => page.waitForFunction(() => window.__pwc.state === 'live', null, { timeout: 6000 }).catch(() => {});

try {
  /* 1. cold load */
  let { ctx, page, st } = await fresh(); await sleep(1200);
  let v = await snap(page);
  check('cold load: 0 mic asks, 0 call requests, 0 calls', v.gum === 0 && apiHits === 0 && v.clients === 0 && v.state === 'idle', JSON.stringify(v));

  /* 2. End before Allow, then a late Allow */
  await page.evaluate(() => { window.__auto = false; }); apiDelay = 0; apiHits = 0;
  await door(page); await sleep(900); let mid = await snap(page), sh = await sheet(page);
  check('one tap opens the voice sheet and asks for the mic: Connecting, an End button, 0 boxes to type in, 0 forms', sh.open && sh.phase === 'conn' && sh.word === 'Connecting' && sh.end && !sh.mute && sh.boxes === 0 && sh.note && mid.gum === 1 && apiHits === 0, JSON.stringify({ sh, mid, apiHits }));
  await press(page, '.pt-end'); await sleep(200); let off = await snap(page); const shEnd = await sheet(page);
  await page.evaluate(() => { window.__wait.splice(0).forEach(f => f()); }); await sleep(900); v = await snap(page);
  check('End before Allow, then a late Allow: the late mic is stopped, 0 call requests, 0 calls, the sheet says Ended', mid.state === 'connecting' && off.state === 'idle' && shEnd.phase === 'ended' && shEnd.again && v.state === 'idle' && v.gum === 1 && v.tracks === 1 && v.open === 0 && apiHits === 0 && v.clients === 0,
    JSON.stringify({ mid: mid.state, off: off.state, shEnd, v, apiHits }));
  await ctx.close();

  /* 3. a call request on its way, then Close */
  ({ ctx, page, st } = await fresh()); apiDelay = 2500; apiHits = 0;
  await door(page); await sleep(900); mid = await snap(page);
  await press(page, '.pt-x'); await sleep(300); off = await snap(page); const abortedNow = st.aborted;
  await sleep(3000); v = await snap(page);
  check('a call request on its way, then Close: the request is called off, the mic is stopped, 0 calls', mid.state === 'connecting' && apiHits === 1 && off.state === 'idle' && off.open === 0 && abortedNow === 1 && v.state === 'idle' && v.clients === 0 && v.open === 0 && !(await page.evaluate(() => window.pushTalk.isOpen())),
    JSON.stringify({ mid: mid.state, off, abortedNow, apiHits, v }));

  /* 4. the next tap connects, then End */
  apiDelay = 0; await sleep(1000); await door(page); await isLive(page); await sleep(300); v = await snap(page); sh = await sheet(page);
  check('after a Close the next tap connects: 1 call, 1 open mic, live, the sheet says Listening', v.state === 'live' && v.clients === 1 && v.open === 1 && sh.phase === 'listen' && sh.word === 'Listening' && sh.mute && sh.end, JSON.stringify({ v, sh }));
  let said = {}; try { said = JSON.parse(lastAsk); } catch (e) {}
  check('the call request says who is asking: brand, page, visit tag and a test flag (api/create-web-call.js adds web_push_to_talk)', /^(ava|aic|ai100x)$/.test(said.brand || '') && /^[a-z0-9]{24}$/.test(said.sid || '') && !!said.entry_page && said.test_mode === true, JSON.stringify(Object.keys(said)));

  /* 5. mute and unmute while live */
  await press(page, '.pt-mute'); await sleep(300); let a = await snap(page); const shM = await sheet(page);
  await press(page, '.pt-mute'); await sleep(300); let b = await snap(page);
  check('Mute and unmute while live: the switch follows, still 1 call and 1 open mic', a.muted === true && shM.phase === 'muted' && b.muted === false && b.clients === 1 && b.open === 1 && b.state === 'live', JSON.stringify({ a, shM, b }));

  await press(page, '.pt-end'); await sleep(400); v = await snap(page); sh = await sheet(page);
  check('End after connect: 0 open mic tracks, the call stopped once, the sheet says Ended', sh.phase === 'ended' && v.state === 'idle' && v.open === 0 && v.stops === 1 && v.clients === 1, JSON.stringify({ v, sh }));
  await ctx.close();

  /* 6. a double tap is one press */
  ({ ctx, page, st } = await fresh()); apiDelay = 300; apiHits = 0;
  await page.evaluate(() => { const b = document.querySelector('#aa-hero [data-aa-go]'); b.click(); b.click(); });
  await isLive(page); await sleep(300); v = await snap(page);
  check('a double tap is one press: 1 call request, 1 call, live', v.state === 'live' && apiHits === 1 && v.clients === 1 && v.open === 1, JSON.stringify({ v, apiHits }));

  /* 7. leaving the page while live */
  await page.goBack({ waitUntil: 'load' }); await sleep(400);
  const left = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('__left') || 'null'); } catch (e) { return null; } });
  check('leaving the page while live: the call is stopped and 0 mic tracks stay open', left && left.open === 0 && left.stops === 1 && left.clients === 1 && left.state === 'idle', JSON.stringify(left));
  const errs = st.errors.slice();
  await ctx.close();

  /* 8. mic said no */
  ({ ctx, page, st } = await fresh()); apiDelay = 0; apiHits = 0;
  await page.evaluate(() => { window.__deny = true; }); await door(page); await sleep(900); v = await snap(page); sh = await sheet(page);
  check('mic said no: one calm card with Push to call and Ask Chirp, 0 call requests, 0 open mic', sh.phase === 'fail' && /^Push to call\(###\) ###-####$/.test(sh.call) && /#ask-band$/.test(sh.ask) && /^Your mic is off/.test(sh.say) && apiHits === 0 && v.open === 0 && v.clients === 0, JSON.stringify({ sh, v, apiHits }));
  await press(page, '.pt-x'); await page.evaluate(() => { window.__deny = false; });

  /* 9. the call did not connect */
  apiBusy = true; await sleep(300); await door(page); await sleep(1200); v = await snap(page); sh = await sheet(page); apiBusy = false;
  check('the call did not connect: the same card, the mic is stopped, 0 calls', sh.phase === 'fail' && /^Push to call/.test(sh.call) && /#ask-band$/.test(sh.ask) && sh.say === "That didn't connect. Tap to try again, or call us now." && /^\/book/.test(sh.book) && sh.retry === 'Retry' && apiHits === 1 && v.open === 0 && v.clients === 0, JSON.stringify({ sh, v, apiHits }));
  errs.push(...st.errors);
  check('0 page errors in all runs', errs.length === 0, errs.join(' | '));
  await ctx.close();
} finally { await br.close(); srv.close(); }
const bad = rows.filter(r => !r.ok).length;
console.log(`\ntap-talk cancel check (${ENGINE}, stand-in microphone): ${rows.length} checks, ${bad} failed`);
process.exit(bad ? 1 : 0);
