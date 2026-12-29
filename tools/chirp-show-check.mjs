#!/usr/bin/env node
/* chirp-show-check.mjs · Chirp's show after the opening, on the three homepages (Dec 28 2026, Round 2). The opening itself: chirp-trot-check.mjs.
     node tools/chirp-show-check.mjs --screen wk390 [--aic ../aichauffeur] [--only ava|ai100x|aic] [--part visits|idle|talk|fail] [--out dir]
     screens: wk360 (360x800) · wk390 (390x844) · pad820 (820x1180) · pad1024 (1024x1366) · ch1440 (1440x900). Phones run in Chromium with phone emulation.
   visits  the dashboard card: ears first, then the eyes, "You found me. Now what?". The Ask Chirp box: a tiptoe along the edge, one hop, a point at
           Push to talk and "Think you can stump me?". No word and no button is ever covered, a line is never said twice in a visit, nothing shifts.
   idle    45 quiet seconds: one gentle hop and "I'm not just here to look cute.", one time in a visit.
   talk    a tap: the microphone is asked in the same moment, one burst of light plays behind Chirp after that. Then a stand-in talk: how many of
           Chirp's pixels really change when it points, listens, talks and cheers. The cheer is set off by a made-up receipt here; on the live
           page only the server's own booking receipt for that very talk can do it.
   fail    a talk that does not connect: the words, Call and Book right under them, then Retry, no joke, no burst, and calm for the rest of the page.
   Local files only. The microphone, the call request and the call library are stand-ins: no real call, no network, $0. */
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch (e) { pw = createRequire('/')('playwright'); }
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k, d) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : d; };
const AIC = path.resolve(arg('--aic', path.join(ROOT, '../aichauffeur'))), ONLY = arg('--only', ''), PART = arg('--part', ''), OUT = arg('--out', '');
const SCREENS = { wk360: [360, 800], wk390: [390, 844], pad820: [820, 1180], pad1024: [1024, 1366], ch1440: [1440, 900] }, SID = arg('--screen', 'wk390'), S = SCREENS[SID]; if (!S) { console.log('unknown screen ' + SID); process.exit(2); }
const SITES = { ava: ['aivoiceagency.ai', [ROOT]], ai100x: ['ai100x.ai', [path.join(ROOT, 'ai100x'), ROOT]], aic: ['aichauffeur.ai', [AIC]] };
const T = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.ico': 'image/x-icon' };
const SDK = `export class RetellWebClient {
  constructor() { this.h = {}; this.stream = null; window.__sdk = this; }
  on(n, f) { (this.h[n] = this.h[n] || []).push(f); } removeAllListeners() { this.h = {}; } fire(n, x) { (this.h[n] || []).forEach(f => f(x)); }
  async startCall() { this.stream = await navigator.mediaDevices.getUserMedia({ audio: true }); this.transport = { room: { on() {}, remoteParticipants: new Map() } }; this.fire('call_started'); }
  mute() {} unmute() {} startAudioPlayback() { return Promise.resolve(); } stopCall() { if (this.stream) this.stream.getTracks().forEach(t => t.stop()); }
}`;
const SAID = "I'm not just here to look cute.", CORNER = ['Go ahead. Push my buttons.', 'Small button. Big ideas.', 'I can wait. Your callers won\u2019t.'];
const INIT = opened => {
  if (opened) sessionStorage.setItem('chirp-open', '1');
  window.__cls = 0; try { new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: 'layout-shift', buffered: true }); } catch (e) {}
  const mk = () => { const t = { kind: 'audio', readyState: 'live', enabled: true, stop() { this.readyState = 'ended'; }, getSettings() { return {}; } }; return { getTracks: () => [t], getAudioTracks: () => [t] }; };
  const md = navigator.mediaDevices || {}; md.getUserMedia = () => { window.__mic = window.__mic || performance.now(); return new Promise(r => setTimeout(() => r(mk()), 200)); }; if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: md });
  addEventListener('click', () => { window.__tap = window.__tap || performance.now(); }, true);
  setInterval(() => document.querySelectorAll('[data-event="webcall_unmute"]').forEach(b => b.remove()), 60);
  /* every line that shows: its words, and what is under it */
  window.__lines = []; let was = null;
  const ink = (b, own) => { const o = []; const walk = document.createTreeWalker(document.body, 4), r = document.createRange(); let n; while ((n = walk.nextNode())) { const p = n.parentElement; if (!/\S/.test(n.nodeValue) || !p || p.closest('script,style,noscript,.cm,.chirp-say,.pt-fab,.pt-sheet') || own.contains(p) || !p.offsetWidth) continue;
      if (p.checkVisibility && !p.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue; r.selectNodeContents(n); for (const q of r.getClientRects()) { const k = (q.bottom - q.top) * .16; if (q.width > 1 && q.left < b.right && q.right > b.left && q.top + k < b.bottom && q.bottom - k > b.top) { o.push(n.nodeValue.trim().slice(0, 30)); break; } } } return o; };
  const tick = () => { const all = [].slice.call(document.querySelectorAll('.chirp-say.is-in,.pt-say.is-in')), e = all[0]; window.__most = Math.max(window.__most || 0, all.length); window.__boom = Math.max(window.__boom || 0, document.querySelectorAll('.pt-boom').length);
    if (document.querySelector('.pt-boom') && !window.__boomAt) window.__boomAt = performance.now();
    if (e && e !== was && !(e.getAnimations().length)) { was = e; const b = e.getBoundingClientRect(), c = e.closest('.cm') && e.closest('.cm').querySelector('.cm-seat'), k = c && c.getBoundingClientRect(); window.__lines.push({ t: e.textContent.replace(/\s+/g, ' ').trim(), at: Math.round(performance.now()), under: ink(b, e), in: b.left >= 0 && b.right <= innerWidth, snip: !!e.closest('[data-nosnippet]'), ears: k ? Math.round(k.left - b.right) : null }); }
    if (!e) was = null; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
};
let pass = 0, bad = 0; const sleep = ms => new Promise(r => setTimeout(r, ms));
const check = (tag, name, ok, got) => { if (ok) pass++; else { bad++; console.log(`  FAIL ${tag} · ${name} · ${JSON.stringify(got)}`); } };
const br = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); if (OUT) fs.mkdirSync(OUT, { recursive: true });
async function visit(k, o = {}) {
  const [host, dirs] = SITES[k], file = u => { for (const r of dirs) for (const x of [u, u + '.html', path.join(u, 'index.html')]) { const f = path.join(r, x); if (f.startsWith(r) && fs.existsSync(f) && fs.statSync(f).isFile()) return f; } return ''; };
  const ctx = await br.newContext({ viewport: { width: S[0], height: S[1] }, ...(S[0] < 1025 ? { isMobile: true, hasTouch: true } : {}) }), page = await ctx.newPage(), errs = [], open = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  page.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  await page.route('**/*', r => {
    const u = new URL(r.request().url()), h = u.hostname.replace(/^www\./, '');
    if (u.pathname === '/api/create-web-call') return r.request().method() === 'OPTIONS' ? r.fulfill({ status: 204, headers: open }) : o.down ? r.fulfill({ status: 503, headers: open, contentType: 'application/json', body: '{"ok":false}' }) : r.fulfill({ status: 200, headers: open, contentType: 'application/json', body: '{"ok":true,"access_token":"local-test-pass","call_id":"local-test-call"}' });
    if (/\/vendor\/voice-web-/.test(u.pathname)) return r.fulfill({ status: 200, headers: open, contentType: 'text/javascript', body: SDK });
    if (u.pathname.startsWith('/api/')) return r.fulfill({ status: 200, headers: open, contentType: 'application/json', body: '{"ok":true,"live":false}' });
    const f = h === host && !u.pathname.startsWith('/_vercel/') ? file(decodeURIComponent(u.pathname)) : '';
    if (f) return r.fulfill({ status: 200, headers: open, contentType: T[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
    return r.fulfill({ status: 200, headers: open, contentType: r.request().resourceType() === 'script' ? 'text/javascript' : 'text/css', body: '' });
  });
  await page.addInitScript(INIT, o.opened !== false); await page.goto('https://' + host + '/', { waitUntil: 'load' });
  await page.waitForFunction(() => window.pushTalk && window.AVAPuff && window.__aaHome, null, { timeout: 15000 }); await sleep(900);
  return { page, ctx, errs, shot: n => OUT ? page.screenshot({ path: path.join(OUT, `${k}-${SID}-${n}.png`) }).catch(() => {}) : null };
}
const to = (page, sel, part) => page.evaluate(([s, p]) => { const r = document.querySelector(s).getBoundingClientRect(); scrollTo(0, scrollY + r.top - innerHeight * p); }, [sel, part]);
const on = (page, name) => page.waitForFunction(n => window.chirpMoves && window.chirpMoves.on() === n, name, { timeout: 14000 }).then(() => true, () => false);
const jobs = [];
for (const k of Object.keys(SITES)) {
  if ((ONLY && ONLY !== k) || !fs.existsSync(path.join(SITES[k][1][0], 'index.html'))) continue; const name = `${SID} ${k}`;
  if (!PART || PART === 'visits') jobs.push(async () => {
    const tag = name + ' visits', v = await visit(k), p = v.page;
    await p.evaluate(() => { window.__see = []; const f = () => { const s = document.querySelector('.cm-seat'), b = document.querySelector('.cm'); if (s && b) { const r = s.getBoundingClientRect(), e = b.getBoundingClientRect(), m = s.querySelector('[data-mood]') || s; window.__see.push([window.chirpMoves.on(), Math.round((e.bottom - r.top) / r.height * 100), m && m.getAttribute('data-mood'), Math.round(r.left), Math.round(r.top)]); } requestAnimationFrame(f); }; f(); });
    await to(p, '#dashboards .ds-card', .4); const cls = await p.evaluate(() => window.__cls);
    check(tag, 'the dashboard card gets its peek', await on(p, 'dash-peek'), 'no visit'); await sleep(2600); await v.shot('1-peek'); await p.waitForFunction(() => window.chirpMoves.on() !== 'dash-peek', null, { timeout: 9000 }).catch(() => {});
    const a = await p.evaluate(() => window.__see.filter(x => x[0] === 'dash-peek').map(x => x[1])), hold = a.filter(x => x > 8 && x < 24).length;
    check(tag, 'ears first, and only then the eyes', hold >= 3 && a.findIndex(x => x > 8) < a.findIndex(x => x >= 46) && a.filter(x => x >= 46 && x < 60).length > 10, { ears: hold, eyes: a.filter(x => x >= 46 && x < 60).length });
    await to(p, '#ask-band .fc', .4); check(tag, 'the Ask Chirp box gets its walk', await on(p, 'ask-walk'), await p.evaluate(() => window.chirpMoves.done())); await sleep(3000); await v.shot('2-walk');
    /* on tiptoe Chirp's ears reach 1.4 times its own size over the edge (measured on the canvas): every word above its path has to be higher than that */
    const c = await p.evaluate(() => { const g = document.querySelector('.cm'), b = document.querySelector('#ask-band .fc'); if (!g) return null; const n = g.offsetWidth, x = g.getBoundingClientRect().left, e = b.getBoundingClientRect(), t = document.createTreeWalker(document.getElementById('ask-band'), 4), q = document.createRange(); let gap = 999, k;
      while ((k = t.nextNode())) { if (!/\S/.test(k.nodeValue) || b.contains(k) || k.parentElement.closest('.cm')) continue; q.selectNodeContents(k); for (const r of q.getClientRects()) if (r.width > 1 && r.right > x && r.left < e.right && r.top < e.top) gap = Math.min(gap, Math.round((e.top - r.bottom) * 10) / 10); } return { size: n, reach: Math.round(n * 14) / 10, gap }; });
    check(tag, 'its ears stay clear of the words above the box', c && c.reach <= c.gap, c);
    await p.waitForFunction(() => window.chirpMoves.on() !== 'ask-walk', null, { timeout: 15000 }).catch(() => {}); await sleep(500);
    const b = await p.evaluate(() => { const s = window.__see.filter(x => x[0] === 'ask-walk'), t = s.filter(x => x[2] === 'trot'); return { feet: t.length, far: s.length ? Math.max(...s.map(x => x[3])) - Math.min(...s.map(x => x[3])) : 0, big: s.some(x => x[2] === 'big'), order: s.findIndex(x => x[2] === 'trot') < s.findIndex(x => x[2] === 'big') }; });
    check(tag, 'it walks on tiptoe along the edge, then points', b.feet > 20 && b.far >= 80 && b.big && b.order, b);
    const o = await p.evaluate(() => ({ lines: window.__lines, most: window.__most, cls: window.__cls, over: document.documentElement.scrollWidth - innerWidth, left: document.querySelectorAll('.cm,.chirp-say').length })), t = o.lines.map(x => x.t);
    check(tag, 'it says "You found me. Now what?" and "Think you can stump me?"', t.includes('You found me. Now what?') && t.includes('Think you can stump me?'), t); check(tag, 'no line two times, one bubble at a time', new Set(t).size === t.length && o.most <= 1, t);
    check(tag, 'no line sits on a word, on Chirp or past the edge of the screen, and each is kept out of search snippets', o.lines.every(x => !x.under.length && x.in && x.snip && (x.ears == null || x.ears >= 6)), o.lines);
    check(tag, 'nothing shifts, nothing stays behind, 0 sideways scroll', o.cls - cls < .001 && !o.left && o.over <= 0, { cls: o.cls - cls, left: o.left, over: o.over }); check(tag, '0 page errors', !v.errs.length, v.errs); await v.ctx.close();
  });
  if (!PART || PART === 'idle') jobs.push(async () => {
    const tag = name + ' idle', v = await visit(k, { opened: false }), p = v.page; await sleep(41500); const early = await p.evaluate(() => window.__lines.map(x => x.t));
    check(tag, 'quiet until 45 seconds, but for the opening line', early.join('|') === CORNER[0], early); await sleep(7600); await v.shot('3-idle'); const o = await p.evaluate(() => ({ l: window.__lines, done: sessionStorage.getItem('pt-nudged') }));
    check(tag, 'then one hop and one line, on the hero, clear of every word', o.l.length === 2 && o.l[1].t === SAID && !o.l[1].under.length && o.l[1].in && o.done === '1', o); check(tag, '0 page errors', !v.errs.length, v.errs); await v.ctx.close();
  });
  if (!PART || PART === 'talk') jobs.push(async () => {
    const tag = name + ' talk', v = await visit(k), p = v.page; await p.locator('.aa-rimbar').click(); await p.waitForFunction(() => window.__pwc && window.__pwc.state === 'live', null, { timeout: 12000 }); await sleep(900);
    const o = await p.evaluate(() => ({ wait: Math.round(window.__mic - window.__tap), boom: window.__boom, after: Math.round(window.__boomAt - window.__mic), left: document.querySelectorAll('.pt-boom').length }));
    check(tag, 'the tap asks for the microphone at once, and the burst only starts after that', o.wait >= 0 && o.wait < 800 && o.after >= 0, o); check(tag, 'one burst, gone by itself', o.boom === 1 && !o.left, o);
    await p.evaluate(() => { const P = window.__pwc; window.__v = 0; window.__who = ''; Object.defineProperty(P, 'lv', { get: () => ({ now: window.__who === 'me' ? window.__v : 0, out: window.__who === 'ai' ? window.__v : 0 }), set() {}, configurable: true }); Object.defineProperty(P, 'talking', { get: () => window.__who === 'ai', set() {}, configurable: true }); });
    const clip = await p.evaluate(() => { const r = document.querySelector('.pt-sheet .pt-chirp').getBoundingClientRect(); return { x: Math.max(0, r.left - 26), y: Math.max(0, r.top - 18), width: 128, height: 112 }; });
    const snap = async () => (await p.screenshot({ clip })).toString('base64'), set = (who, val) => p.evaluate(([w1, v1]) => { window.__who = w1; window.__v = v1; }, [who, val]);
    const delta = (a, b) => p.evaluate(async ([x, y]) => { const px = async s => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height).data; }; const m = await px(x), n = await px(y); let q = 0; for (let i = 0; i < m.length; i += 4) if (Math.abs(m[i] - n[i]) + Math.abs(m[i + 1] - n[i + 1]) + Math.abs(m[i + 2] - n[i + 2]) > 60) q++; return q; }, [a, b]);
    await p.evaluate(() => { window.pushTalk.hold && 0; }); await set('', 0); await sleep(700); const rest = await snap();
    await set('me', .5); await sleep(900); const loud = await snap(); await set('ai', .02); await sleep(900); const shut = await snap(); await set('ai', .95); await sleep(700); const wide = await snap(); await set('', 0); await sleep(900); const calm = await snap();
    await p.evaluate(() => { const e = document.querySelector('.aa-meet .pt-xp'); window.pushTalk.aim(e); }); await sleep(800); const point = await snap(); await sleep(1900); const base = await snap();
    const S0 = await p.evaluate(() => window.avaSession && window.avaSession.callId); await p.evaluate(id => dispatchEvent(new CustomEvent('ava-booking:verified', { detail: { booking_confirmed: true, event_id: 'localtestevent01', call_id: id, slot: 'Tuesday, December 29 at 2:00 PM' } })), S0); await sleep(600);
    const mood = await p.evaluate(() => { const r = document.querySelector('.pt-sheet .pt-chirp').getBoundingClientRect(); return { m: document.querySelector('.pt-sheet .chirp').getAttribute('data-mood'), y: r.top, x: r.left }; }); const cheer = (await p.screenshot({ clip: { x: Math.max(0, mood.x - 26), y: Math.max(0, mood.y - 18), width: 128, height: 112 } })).toString('base64'); await v.shot('4-cheer');
    const D = { listen: await delta(rest, loud), talk: await delta(shut, wide), point: await delta(calm, point), cheer: await delta(base, cheer) }; console.log(`  ${tag}: pixels that change of ${128 * 112}: ${JSON.stringify(D)} · tap to microphone ${o.wait}ms`);
    check(tag, 'point, listen, talk and cheer are each plain to see', D.listen >= 250 && D.talk >= 250 && D.point >= 600 && D.cheer >= 600, D); check(tag, 'the cheer is arms up, not a second somersault', mood.m === 'cheer' || mood.m === 'yay', mood.m); check(tag, '0 page errors', !v.errs.length, v.errs); await v.ctx.close();
  });
  if (!PART || PART === 'fail') jobs.push(async () => {
    const tag = name + ' fail', v = await visit(k, { down: true }), p = v.page; await p.locator('.aa-rimbar').click(); await p.waitForFunction(() => window.pushTalk.phase() === 'fail', null, { timeout: 20000 }); await sleep(900); await v.shot('5-fail');
    const o = await p.evaluate(() => { const s = document.querySelector('.pt-sheet'), R = q => { const e = s.querySelector('.pt-res:not([hidden]) ' + q), r = e && e.getBoundingClientRect(); return r && r.width ? { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height), href: e.getAttribute('href') || '', say: e.textContent.trim() } : null; }; const r = s.getBoundingClientRect();
      return { why: R('.pt-why'), call: R('.pt-call'), book: R('[data-event=push_talk_book]'), retry: R('[data-event=push_talk_retry]'), snip: s.hasAttribute('data-nosnippet'), mood: s.querySelector('.chirp').getAttribute('data-mood'), boom: document.querySelectorAll('.pt-boom').length, lines: document.querySelectorAll('.chirp-say.is-in,.pt-say.is-in').length, inside: r.top >= 0 && r.bottom <= innerHeight + 1 && r.left >= 0 && r.right <= innerWidth + 1 }; });
    check(tag, 'the words', o.why && o.why.say === "That didn't connect. Tap to try again, or call us now." && o.snip, o.why); check(tag, 'Call and Book sit side by side right under them, then Retry', o.call && o.book && o.retry && /^Call/.test(o.call.say) && o.book.say === 'Book' && o.call.t - o.why.b <= 16 && o.call.t === o.book.t && o.retry.t >= o.call.b && [o.call, o.book, o.retry].every(x => x.h >= 44), o);
    check(tag, 'Call dials, Book stays on this site', /^tel:/.test(o.call.href) && new URL(o.book.href, 'https://' + SITES[k][0]).hostname === SITES[k][0] && /\/book/.test(o.book.href), [o.book.href]); check(tag, 'Chirp steps back: no burst, no line, inside the screen', /^(sad|calmStepBack)$/.test(o.mood) && !o.boom && !o.lines && o.inside, o);
    await p.keyboard.press('Escape'); await sleep(400); await to(p, '#dashboards .ds-card', .4); await sleep(3200); const q = await p.evaluate(() => [window.chirpMoves.on(), window.chirpMoves.done().join(), window.__lines.map(x => x.t).join()]); check(tag, 'no visit and no line for the rest of that page', q.join('') === '', q);
    check(tag, '0 page errors', !v.errs.length, v.errs); await v.ctx.close();
  });
}
await Promise.all(jobs.map(j => j().catch(e => check('run', 'the check ran', false, String(e).slice(0, 300))))); await br.close();
console.log(`chirp-show-check ${SID}${PART ? ' ' + PART : ''}: ${pass} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
