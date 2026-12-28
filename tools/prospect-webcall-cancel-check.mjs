#!/usr/bin/env node
// tools/prospect-webcall-cancel-check.mjs · Wave 1 (Dec 26 2026)
// Proves the cancel paths of assets/js/prospect-webcall.js on /demo/, with stand-ins for the microphone, the call
// request and the call library. No real call, no network, $0.
//   1. cold load: 0 mic asks, 0 call requests, 0 sound engines, the AI + recorded line shown up front
//   2. a slow Allow, a cancel, then a late Allow: the late mic is stopped at once, 0 call requests, 0 calls
//   3. a call request still on its way, then a cancel: the request is called off, mic stopped, 0 calls
//   4. a double tap is one press: 1 call request, 1 call; End Call leaves 0 open mic tracks and the call stopped
//   5. the Mute control is a real switch input
// Run: node tools/prospect-webcall-cancel-check.mjs        (exit 1 on any miss)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch (e) { pw = createRequire('/')('playwright'); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', ico: 'image/x-icon', woff2: 'font/woff2' };
let apiDelay = 0, apiHits = 0, apiDone = 0;
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/api/create-web-call') {
    apiHits++; req.resume();
    const t = setTimeout(() => { apiDone++; res.setHeader('content-type', 'application/json'); res.end('{"ok":true,"access_token":"local-test-pass","call_id":"local-test-call"}'); }, apiDelay);
    res.on('close', () => clearTimeout(t)); return;
  }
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
  mute() {} unmute() {} startAudioPlayback() { return Promise.resolve(); }
  stopCall() { window.__sdkStop = (window.__sdkStop || 0) + 1; if (this.stream) this.stream.getTracks().forEach(function (t) { t.stop(); }); }
}`;
/* the stand-in for the microphone: each ask waits until the test says Allow, and every track is counted */
const INIT = () => {
  window.__gum = 0; window.__tracks = []; window.__wait = []; window.__auto = true; window.__ac = 0;
  const mk = () => { const t = { kind: 'audio', readyState: 'live', enabled: true, stop() { this.readyState = 'ended'; }, getSettings() { return {}; } }; window.__tracks.push(t); return { getTracks: () => [t], getAudioTracks: () => [t] }; };
  const md = navigator.mediaDevices || {};
  md.getUserMedia = () => { window.__gum++; return new Promise(ok => { if (window.__auto) ok(mk()); else window.__wait.push(() => ok(mk())); }); };
  if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: md });
  ['AudioContext', 'webkitAudioContext'].forEach(n => { const C = window[n]; if (!C) return; window[n] = function () { window.__ac++; return new C(); }; window[n].prototype = C.prototype; });
  window.__open = () => window.__tracks.filter(t => t.readyState === 'live').length;
};

const rows = [];
function check(name, ok, detail) { rows.push({ name, ok: !!ok, detail: detail || '' }); console.log((ok ? '  ok   ' : '  FAIL ') + name + (ok ? '' : ' · ' + detail)); }

await new Promise(r => srv.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + srv.address().port;
const br = await pw.chromium.launch();
async function fresh() {
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); const st = { errors: [], aborted: 0 };
  page.on('pageerror', e => st.errors.push(String(e.message).slice(0, 160)));
  page.on('requestfailed', r => { if (/create-web-call/.test(r.url())) st.aborted++; });
  await page.route(u => !String(u).startsWith(base), r => r.fulfill({ status: 200, contentType: r.request().resourceType() === 'script' ? 'text/javascript' : 'text/plain', body: '' }));
  await page.route('**/assets/js/vendor/voice-web-*.js', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: SDK_STUB }));
  await page.addInitScript(INIT);
  await page.goto(base + '/demo/', { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__pwc && !!document.querySelector('[data-pwc]'));
  return { ctx, page, st };
}
const snap = page => page.evaluate(() => ({ state: window.__pwc.state, gum: window.__gum, open: window.__open(), tracks: window.__tracks.length, clients: window.__sdkNew || 0, stops: window.__sdkStop || 0, ac: window.__ac,
  busy: document.querySelector('[data-pwc]').hasAttribute('aria-busy'), pressed: document.querySelector('[data-pwc]').getAttribute('aria-pressed'), said: (document.querySelector('[data-pwc-status]') || {}).textContent || '', errors: window.__pwc.errors.slice() }));
const tap = page => page.evaluate(() => document.querySelector('[data-pwc]').click());

try {
  /* 1. cold load */
  let { ctx, page, st } = await fresh(); await sleep(1600);
  let v = await snap(page);
  check('cold load: 0 mic asks, 0 call requests, 0 sound engines', v.gum === 0 && apiHits === 0 && v.ac === 0 && v.clients === 0 && v.state === 'idle', JSON.stringify(v));
  check('the AI words show before any tap, and nothing printed says recorded', /AI phone agent\./.test(v.said) && !/recorded/i.test(v.said), v.said);

  /* 2. slow Allow -> cancel -> late Allow */
  await page.evaluate(() => { window.__auto = false; }); apiDelay = 0; apiHits = 0;
  await tap(page); await sleep(900); let mid = await snap(page);
  await tap(page); await sleep(200); let off = await snap(page);
  await page.evaluate(() => { window.__wait.splice(0).forEach(f => f()); }); await sleep(900); v = await snap(page);
  check('a slow Allow, a cancel, then a late Allow: the late mic is stopped, 0 call requests, 0 calls', mid.state === 'connecting' && off.state === 'idle' && v.state === 'idle' && v.gum === 1 && v.tracks === 1 && v.open === 0 && apiHits === 0 && v.clients === 0 && !v.busy,
    JSON.stringify({ mid: mid.state, off: off.state, v, apiHits }));
  await ctx.close();

  /* 3. pending call request -> cancel */
  ({ ctx, page, st } = await fresh()); apiDelay = 2500; apiHits = 0; apiDone = 0;
  await tap(page); await sleep(900); mid = await snap(page);
  await tap(page); await sleep(300); off = await snap(page); const abortedNow = st.aborted;
  await sleep(3000); v = await snap(page);
  check('a call request on its way, then a cancel: the request is called off, the mic is stopped, 0 calls', mid.state === 'connecting' && apiHits === 1 && off.state === 'idle' && off.open === 0 && abortedNow === 1 && v.state === 'idle' && v.clients === 0 && v.open === 0 && !v.busy,
    JSON.stringify({ mid: mid.state, off, abortedNow, apiHits, v }));
  /* and the button works again after a cancel */
  apiDelay = 0; await tap(page); await page.waitForFunction(() => window.__pwc.state === 'live', null, { timeout: 6000 }).catch(() => {}); v = await snap(page);
  check('after a cancel the next tap connects: 1 call, live', v.state === 'live' && v.clients === 1 && v.open === 1, JSON.stringify(v));
  await tap(page); await sleep(300); v = await snap(page);
  check('End Call: 0 open mic tracks, the call stopped', v.state === 'idle' && v.open === 0 && v.stops === 1, JSON.stringify(v));
  await ctx.close();

  /* 4. double tap */
  ({ ctx, page, st } = await fresh()); apiDelay = 300; apiHits = 0;
  await page.evaluate(() => { const b = document.querySelector('[data-pwc]'); b.click(); b.click(); });
  await page.waitForFunction(() => window.__pwc.state === 'live', null, { timeout: 6000 }).catch(() => {}); await sleep(300); v = await snap(page);
  check('a double tap is one press: 1 mic ask for the check, 1 call request, 1 call, live', v.state === 'live' && apiHits === 1 && v.clients === 1 && v.open === 1 && v.pressed === 'true', JSON.stringify({ v, apiHits }));
  const sw = await page.evaluate(() => { const i = document.querySelector('.pwc-mute input'); return i ? { type: i.type, sw: i.hasAttribute('switch'), shown: !i.closest('.pwc-mute').hidden } : null; });
  check('the Mute control is a real switch input, shown while live', sw && sw.type === 'checkbox' && sw.sw && sw.shown, JSON.stringify(sw));
  await tap(page); await sleep(300); v = await snap(page);
  check('ending it leaves 0 open mic tracks and 0 calls running', v.state === 'idle' && v.open === 0 && v.stops === v.clients, JSON.stringify(v));
  check('0 page errors in all runs', st.errors.length === 0, st.errors.join(' | '));
  await ctx.close();
} finally { await br.close(); srv.close(); }
const bad = rows.filter(r => !r.ok).length;
console.log(`\nprospect-webcall cancel check: ${rows.length} checks, ${bad} failed`);
process.exit(bad ? 1 : 0);
