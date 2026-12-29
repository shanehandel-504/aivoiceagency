#!/usr/bin/env node
/* funnel-fixes-check.mjs · Dec 28 2026 · five promises of the 2028 homepages that a late code review found broken.
   Local files only, with stand-ins for the microphone, dictation, the call request and the call library: no real call, $0.
     node tools/funnel-fixes-check.mjs [--screen wk390|wk360|ch1440] [--aic ../aichauffeur]      (phones are Chromium emulated)
   On each of the three homepages:
     1. Retry on a silent talk ends that talk and starts exactly one new one.
     2. Pause motion in the footer stops the moving dashboard, and a saved pause keeps it still on the next visit.
     3. Dictation: Enter sends the words, lets go of the microphone, and late words do not come back into the box.
     4. An answer names the site's own agent, never another brand's.
   On one inner page of each site:
     5. A recording stops when a live talk starts in another tab, and does not start over one. */
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const pw = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : d; };
const AIC = path.resolve(arg('--aic', path.join(ROOT, '../aichauffeur'))), SID = arg('--screen', 'wk390');
const VIEW = { wk360: [360, 800, true], wk390: [390, 844, true], ch1440: [1440, 900, false] }[SID]; if (!VIEW) { console.log('unknown screen ' + SID); process.exit(2); }
const SITES = { 'aivoiceagency.ai': [ROOT], 'ai100x.ai': [path.join(ROOT, 'ai100x'), ROOT], 'aichauffeur.ai': [AIC] };
const INNER = { 'aivoiceagency.ai': '/methodology', 'ai100x.ai': '/future-of-ai/', 'aichauffeur.ai': '/after-hours-limo-dispatch/' };
const T = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4' };
const file = (host, p) => { for (const r of SITES[host] || []) for (const x of [p, p + '.html', path.join(p, 'index.html')]) { const f = path.join(r, x); if (f.startsWith(r) && fs.existsSync(f) && fs.statSync(f).isFile()) return f; } return ''; };
const SDK = `export class RetellWebClient {
  constructor() { this.h = {}; this.stream = null; window.__clients = (window.__clients || 0) + 1; }
  on(n, f) { (this.h[n] = this.h[n] || []).push(f); } removeAllListeners() { this.h = {}; }
  async startCall() { this.stream = await navigator.mediaDevices.getUserMedia({ audio: true }); this.transport = { room: { on() {}, remoteParticipants: new Map() } }; (this.h.call_started || []).forEach(f => f()); }
  mute() {} unmute() {} startAudioPlayback() { return Promise.resolve(); } stopCall() { if (this.stream) this.stream.getTracks().forEach(t => t.stop()); }
}`;
const INIT = () => {
  window.__tracks = [];
  const mk = () => { const t = { kind: 'audio', readyState: 'live', enabled: true, stop() { this.readyState = 'ended'; }, getSettings() { return {}; } }; window.__tracks.push(t); return { getTracks: () => [t], getAudioTracks: () => [t] }; };
  const md = navigator.mediaDevices || {}; md.getUserMedia = async () => mk(); if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: md });
  window.__open = () => window.__tracks.filter(t => t.readyState === 'live').length;
  /* dictation: it keeps hearing until someone stops it */
  window.__sr = [];
  window.SpeechRecognition = window.webkitSpeechRecognition = class { constructor() { this.on = false; window.__sr.push(this); } start() { this.on = true; } stop() { this.on = false; if (this.onend) this.onend(); } abort() { this.on = false; if (this.onend) this.onend(); }
    say(t) { if (this.onresult) this.onresult({ results: [[{ transcript: t }]] }); } };
};
const sleep = ms => new Promise(r => setTimeout(r, ms)), rows = [];
const check = (tag, name, ok, got) => { rows.push(!!ok); console.log((ok ? '  ok   ' : '  FAIL ') + tag + ' · ' + name + (ok ? '' : ' · ' + JSON.stringify(got).slice(0, 420))); };
const br = await pw.chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
async function site(host) {
  const asks = [], errs = [], [w, h, phone] = VIEW;
  const ctx = await br.newContext(Object.assign({ viewport: { width: w, height: h } }, phone ? { isMobile: true, hasTouch: true } : {}));
  await ctx.addInitScript(INIT);
  await ctx.route('**/*', r => {
    const u = new URL(r.request().url()), H = u.hostname.replace(/^www\./, ''), open = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, kind = r.request().resourceType();
    if (u.pathname === '/api/create-web-call') { if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: open }); asks.push(1); return r.fulfill({ status: 200, headers: open, contentType: 'application/json', body: '{"ok":true,"access_token":"local-test-pass","call_id":"local-test-call"}' }); }
    if (/\/vendor\/voice-web-/.test(u.pathname)) return r.fulfill({ status: 200, headers: open, contentType: 'text/javascript', body: SDK });
    if (u.pathname.startsWith('/api/')) return r.fulfill({ status: 503, headers: open, contentType: 'application/json', body: '{"ok":false}' });
    const f = SITES[H] && !u.pathname.startsWith('/_vercel/') ? file(H, decodeURIComponent(u.pathname)) : '';
    if (f) return r.fulfill({ status: 200, headers: open, contentType: T[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
    if (SITES[H] && !u.pathname.startsWith('/_vercel/')) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ status: 200, headers: open, contentType: kind === 'script' ? 'text/javascript' : kind === 'stylesheet' ? 'text/css' : 'text/plain', body: '' });
  });
  const go = async p => { const page = await ctx.newPage(); page.on('pageerror', e => errs.push(String(e).slice(0, 160))); await page.goto('https://' + host + p, { waitUntil: 'load' }); await page.waitForFunction(() => window.pushTalk && window.pushTalk.fab() && window.callKit, null, { timeout: 15000 }); return page; };
  const listen = page => page.waitForFunction(() => window.pushTalk.phase() === 'listen', null, { timeout: 5000 }).then(() => true, () => false);
  /* 1. Retry on a silent talk */
  const p = await go('/');
  await p.evaluate(() => window.pushTalk.open()); await listen(p);
  await p.waitForFunction(() => document.querySelector('.pt-silent') && !document.querySelector('.pt-silent').hidden, null, { timeout: 9000 }).catch(() => {});
  const n0 = asks.length; await p.evaluate(() => document.querySelector('.pt-silent [data-event="push_talk_retry"]').click()); await sleep(1800);
  const a = await p.evaluate(() => ({ phase: window.pushTalk.phase(), mics: window.__open(), clients: window.__clients }));
  check(host, 'Retry on a silent talk starts exactly one new talk', n0 === 1 && asks.length === 2 && a.phase === 'listen' && a.mics === 1 && a.clients === 2, { n0, asks: asks.length, a });
  await p.evaluate(() => window.pushTalk.close()); await sleep(100);
  check(host, 'Close still stops every mic track', await p.evaluate(() => window.__open()) === 0, 'a mic is open');
  /* the short rest that keeps a double tap on End from starting a talk is still there */
  await sleep(1000); await p.evaluate(() => window.pushTalk.open()); await listen(p); const n1 = asks.length;
  await p.evaluate(() => { document.querySelector('.pt-end').click(); const b = document.querySelector('.pt-again'); b.hidden = false; b.click(); }); await sleep(700);
  check(host, 'a double tap on End starts no new talk', asks.length === n1 && await p.evaluate(() => window.__open()) === 0, { n1, now: asks.length }); await p.evaluate(() => window.pushTalk.close());
  /* 2. Pause motion and the dashboard */
  const nums = () => p.evaluate(() => { const b = document.querySelector('[data-ds=money]').closest('[data-brand]'); return ['money', 'calls', 'booked', 'messages'].map(k => b.querySelector('[data-ds=' + k + ']').textContent).join('|') + '|' + b.querySelector('.ds-play').textContent; });
  const card = pg => pg.evaluate(() => document.querySelector('.ds-card').scrollIntoView({ block: 'center' }));
  await card(p); await sleep(400); const m0 = await nums(); await sleep(3600); const m1 = await nums();
  await p.evaluate(() => document.querySelector('[data-lw-pause] [role=switch]').click()); await sleep(120); const m2 = await nums(); await sleep(7000); const m3 = await nums();
  check(host, 'the dashboard moves, and Pause motion stops it', m0 !== m1 && m2 === m3 && /Replay$/.test(m3), { m0, m1, m2, m3 });
  const q = await go('/'); await card(q); await sleep(400); const s0 = await q.evaluate(() => document.querySelector('[data-ds=money]').textContent + document.querySelector('.ds-play').textContent); await sleep(3800);
  const s1 = await q.evaluate(() => document.querySelector('[data-ds=money]').textContent + document.querySelector('.ds-play').textContent), kept = await q.evaluate(() => document.documentElement.classList.contains('lw-still'));
  check(host, 'a saved pause keeps the dashboard still on the next visit', kept && s0 === s1 && /Replay$/.test(s1), { kept, s0, s1 });
  await q.evaluate(() => document.querySelector('.ds-play').click()); await sleep(3600);
  check(host, 'Replay still plays the day when the visitor asks for it', await q.evaluate(() => document.querySelector('[data-ds=money]').textContent + document.querySelector('.ds-play').textContent) !== s1, s1);
  await q.evaluate(() => document.querySelector('[data-lw-pause] [role=switch]').click()); await q.close();
  /* 3. dictation and Enter */
  const mic = p.locator('#ask-band .fc-dict').first(); await mic.scrollIntoViewIfNeeded(); await mic.evaluate(n => n.click());
  await p.evaluate(() => window.__sr[0] && window.__sr[0].say('Can you book a water heater job for me?')); const inp = p.locator('#ask-band textarea').first(); await inp.focus(); await p.keyboard.press('Enter'); await sleep(200);
  await p.evaluate(() => window.__sr[0].say('late words that must not come back')); await sleep(100);
  const d = await p.evaluate(() => ({ on: window.__sr[0] && window.__sr[0].on, box: document.querySelector('#ask-band textarea').value, hearing: !!document.querySelector('#ask-band .is-hearing'), asked: (document.querySelector('#ask-band .fc-aq') || {}).textContent }));
  check(host, 'Enter sends the spoken words and lets go of the microphone', d.on === false && d.box === '' && !d.hearing && /water heater/.test(d.asked || ''), d);
  /* 4. the answer names the right agent */
  await p.waitForFunction(() => { const n = document.querySelector('#ask-band .fc-aa'); return n && !n.classList.contains('is-wait'); }, null, { timeout: 8000 }).catch(() => {});
  const said = await p.evaluate(() => (document.querySelector('#ask-band .fc-aa') || {}).textContent || ''), other = { 'aivoiceagency.ai': /AI100X|AI Chauffeur/, 'ai100x.ai': /\bAVA\b|AI Chauffeur/, 'aichauffeur.ai': /\bAVA\b|AI100X/ }[host];
  check(host, 'the answer names no other brand', said.length > 20 && !other.test(said), said.slice(0, 200)); await p.close();
  /* 5. two tabs of one site */
  const A = await go(INNER[host]), B = await go(INNER[host]); await sleep(1500);
  const st = () => A.evaluate(() => { const x = document.querySelector('[data-xp] audio'); return x ? !x.paused : null; }), tap = () => A.evaluate(() => document.querySelector('[data-xp] [data-xp-play]').click());
  await tap(); await sleep(700); const t0 = await st(); await B.evaluate(() => window.pushTalk.open()); await listen(B); await sleep(300); const t1 = await st(); await tap(); await sleep(600); const t2 = await st();
  check(host + INNER[host], 'a recording stops for a live talk in another tab, and does not start over it', t0 === true && t1 === false && t2 === false, { playing: t0, afterTalkStarts: t1, triedAgain: t2 });
  await B.evaluate(() => window.pushTalk.close()); await sleep(200); await tap(); await sleep(600);
  check(host + INNER[host], 'it plays again once that talk is over', await st() === true, 'silent');
  check(host, '0 page errors', errs.length === 0, errs.slice(0, 3)); await ctx.close();
}
await Promise.all(Object.keys(SITES).map(h => site(h).catch(e => check(h, 'the page could be checked', false, String(e).slice(0, 300)))));
await br.close(); const bad = rows.filter(x => !x).length; console.log(`${SID} (chromium${VIEW[2] ? ', phone emulated' : ''}): ${rows.length} checks, ${bad} failed`); process.exit(bad ? 1 : 0);
