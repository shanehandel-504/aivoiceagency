#!/usr/bin/env node
// tools/audio-owner-check.mjs · Round 2 combined build (Dec 27 2026)
// Proves the one sound owner (assets/js/audio-session-2027.js) and the silent note plus question slot on a homepage.
// Local files only: no call, no microphone, no network, $0. The question slot is tried with a stand-in topic that is loaded
// into the hero player by the test and is never written into a page.
//   1. a cold page plays nothing
//   2. a second player pauses the first
//   3. a player a script made with new Audio() joins the same rule, both ways
//   4. a talk on this page pauses the recording and no recording starts over it
//   5. a recording that starts in a second tab pauses the first tab
//      and two tabs that start in the same instant leave exactly one playing, never neither. A start is stamped when play
//      is asked, so late news of an older start cannot stop a recording between its tap and its play event
//   6. a talk in a second tab keeps the floor: the first tab cannot play over it
//   7. a tap on Push to talk pauses the recording inside the tap. A mic that is still waiting for Allow holds the floor: no
//      call request goes out, and Close gives the floor back
//   8. the note shows only once the sound is playing, and the question only when the clip has played to its end
//   9. Chirp looks once for a topic in a visit, and not at all with less motion
//  10. a tap on the question puts it in the Ask Chirp box as words to change: nothing sent, no microphone
//  11. words the visitor already typed are kept
//  12. a clip dragged to its end shows no question
// Run: node tools/audio-owner-check.mjs [--browser chromium|webkit] [--root <site folder>] [--path /]   (exit 1 on any miss)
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
let apiHits = 0;
const HERO = '<div class="cp" data-call data-len="0" data-event="play_slot_check" data-slot hidden><button type="button" class="cp-b" aria-label="Play the test clip"><svg class="i-pl" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3.5v13l11-6.5z"/></svg><svg class="i-pa" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3.5h3.6v13H5zM11.4 3.5H15v13h-3.6z"/></svg></button><div><div class="cp-t"><span data-call-t>Test</span><span class="cp-time">0:00 / 0:00</span></div><div class="cp-bar" role="slider" tabindex="0" aria-label="Position in the test clip" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0"><i></i></div></div><audio preload="none"><source type="audio/mp4"><source type="audio/mpeg"></audio></div>';
/* the end of the <div> that starts at `at` */
const closeOf = (s, at) => { const re = /<div\b|<\/div>/g; re.lastIndex = at; let n = 0, m; while ((m = re.exec(s))) { n += m[0] === '</div>' ? -1 : 1; if (!n) return re.lastIndex; } return -1; };
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.startsWith('/api/')) { apiHits++; req.resume(); res.statusCode = 503; return res.end('{}'); }
  if (p.includes('..')) { res.statusCode = 400; return res.end(); }
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  fs.stat(f, (e, st) => {
    if (e || !st.isFile()) { res.statusCode = 404; return res.end(); }
    /* a homepage carries one recorded clip since Dec 28 2026: the check puts a second card (the Meet Chirp file) on the test page only */
    if (/\.html$/.test(f)) { const page = fs.readFileSync(f, 'utf8'), at = page.search(/<div class="cp card"/), end = at < 0 ? -1 : closeOf(page, at);
      const two = at < 0 || (page.match(/class="cp card"/g) || []).length > 1 ? page : page.slice(0, end) + page.slice(at, end).replace(/masters\/[a-z0-9-]+\.(m4a|mp3)/g, 'masters/m-s02-meet-chirp.$1').replace(/data-len="[\d.]+"/, 'data-len="18"') + page.slice(end);
      /* the hero example player left the homepages on Dec 28 2026 (real recordings took its place). Its script is still here, so the check puts an empty one on the test page only */
      const h = two.indexOf('id="aa-hero"'), z = h < 0 || / data-slot[ >]/.test(two) ? -1 : two.indexOf('</section>', h);
      res.setHeader('content-type', TYPES.html); return res.end(z < 0 ? two : two.slice(0, z) + HERO + two.slice(z)); }
    const type = TYPES[path.extname(f).slice(1)] || 'application/octet-stream', range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
    res.setHeader('content-type', type); res.setHeader('accept-ranges', 'bytes');
    if (range) {   // a sound player asks for a piece of the file when it seeks
      const from = Number(range[1]), to = range[2] ? Math.min(Number(range[2]), st.size - 1) : st.size - 1;
      res.statusCode = 206; res.setHeader('content-range', `bytes ${from}-${to}/${st.size}`); res.setHeader('content-length', String(to - from + 1));
      return fs.createReadStream(f, { start: from, end: to }).pipe(res);
    }
    res.setHeader('content-length', String(st.size)); fs.createReadStream(f).pipe(res);
  });
});
/* every microphone ask is counted and never answered: only the Push to talk tap may ask for one */
const INIT = () => {
  window.__gum = 0; window.__glance = 0; window.__perk = 0;
  const md = navigator.mediaDevices || {};
  md.getUserMedia = () => { window.__gum++; return new Promise(() => {}); };
  if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: md });
  window.addEventListener('ava-session:glance', () => { window.__glance++; });
  const t = setInterval(() => {
    if (!window.AVAPuff || !window.AVAPuff.mood || window.AVAPuff.__spy) return;
    const m = window.AVAPuff.mood; window.AVAPuff.__spy = 1;
    window.AVAPuff.mood = function (x, ms) { if (x === 'earPeek') window.__perk++; return m.apply(this, arguments); };
    clearInterval(t);
  }, 30);
};

const rows = [];
function check(name, ok, detail) { rows.push({ name, ok: !!ok }); console.log((ok ? '  ok   ' : '  FAIL ') + name + (ok ? '' : ' · ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)))); }

await new Promise(r => srv.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + srv.address().port;
const br = await pw[ENGINE].launch(ENGINE === 'chromium' ? { args: ['--autoplay-policy=no-user-gesture-required'] } : {});
const errors = [];
async function open(ctx) {
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e.message).slice(0, 160)));
  await page.route(u => !String(u).startsWith(base), r => r.fulfill({ status: 200, contentType: r.request().resourceType() === 'script' ? 'text/javascript' : 'text/plain', body: '' }));
  await page.addInitScript(INIT);
  await page.goto(base + PAGE, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.avaSession && document.querySelectorAll('.cp.card audio').length >= 2 && !!document.querySelector('#aa-hero [data-aa-go]') && !!window.pushTalk && !!window.callKit && !!document.querySelector('.fc-in') && !!document.querySelector('.cp[data-slot]') && !!document.querySelector('.cp[data-slot]')._load);
  return page;
}
const newCtx = (o) => br.newContext(Object.assign({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: ENGINE !== 'firefox' }, o || {}));
/* which players are moving right now: cards by number, the hero player, and the script-made one */
const snap = page => page.evaluate(() => {
  const on = a => !!a && !a.paused && !a.ended;
  return { cards: Array.from(document.querySelectorAll('.cp.card audio')).map(on), hero: on(document.querySelector('.cp[data-slot] audio')), loose: on(window.__loose),
    said: window.avaSession.playing(), mode: window.avaSession.mode(), gum: window.__gum, open: !!window.pushTalk && window.pushTalk.isOpen(), phase: window.pushTalk ? window.pushTalk.phase() : '' };
});
const tapCard = (page, i) => page.evaluate(n => { window['__mv' + n] = null; document.querySelectorAll('.cp.card .cp-b')[n].click(); }, i);
/* moving: the clip has really played on since this tap (0.12s of sound past the first look), also on a player that was used
   before. A second tap that follows it is then a later start in plain terms, not a start a few thousandths of a second apart. */
const moving = (page, i) => page.waitForFunction(n => {
  const a = document.querySelectorAll('.cp.card audio')[n], k = '__mv' + n; if (a.paused) return false;
  if (window[k] == null || a.currentTime < window[k]) window[k] = a.currentTime;
  return a.currentTime > window[k] + 0.12;
}, i, { timeout: 8000 }).then(() => true, () => false);
const stopAll = page => page.evaluate(() => { window.avaSession.stopAll(); if (window.__loose) window.__loose.pause(); });

try {
  const ctx = await newCtx(); const page = await open(ctx); await sleep(600);
  let v = await snap(page);
  check('a cold page plays nothing and asks for no microphone', !v.said && !v.cards.some(Boolean) && !v.hero && v.gum === 0 && v.mode === 'idle', v);

  await tapCard(page, 0); const a0 = await moving(page, 0); await tapCard(page, 1); const a1 = await moving(page, 1); v = await snap(page);
  check('a second player pauses the first', a0 && a1 && v.cards[0] === false && v.cards[1] === true, { a0, a1, v });

  const looseOn = await page.evaluate(async () => {
    const src = document.querySelectorAll('.cp.card audio source')[1].getAttribute('src').replace(/\.m4a/, '.mp3');
    window.__loose = new Audio(src); try { await window.__loose.play(); } catch (e) { return String(e); }
    await new Promise(r => setTimeout(r, 500)); return !window.__loose.paused && !window.__loose.isConnected;
  });
  v = await snap(page);
  check('a player a script made with new Audio() pauses the page player', looseOn === true && v.cards[1] === false && v.loose === true, { looseOn, v });
  await tapCard(page, 0); await moving(page, 0); await sleep(200); v = await snap(page);
  check('a page player pauses the script-made player', v.cards[0] === true && v.loose === false, v);

  const held = await page.evaluate(async () => {
    window.__who = { who: 'check' }; const got = window.avaSession.claim(window.__who);
    await new Promise(r => setTimeout(r, 200));
    const afterClaim = !document.querySelectorAll('.cp.card audio')[0].paused;
    try { await window.__loose.play(); } catch (e) {}
    await new Promise(r => setTimeout(r, 400));
    return { got, afterClaim, looseOn: !window.__loose.paused };
  });
  await tapCard(page, 1); await sleep(700); v = await snap(page);
  const busyLine = await page.evaluate(() => { const r = document.querySelector('.cp-fail'); return r ? r.textContent : ''; });
  check('a talk on this page pauses the recording, and no recording starts over it', held.got === true && held.afterClaim === false && held.looseOn === false && !v.cards.some(Boolean) && /Finish talking/.test(busyLine), { held, v, busyLine });
  await page.evaluate(() => window.avaSession.set(window.__who, 'idle')); await sleep(150);

  /* two tabs of the same site */
  const tab2 = await open(ctx); await sleep(400);
  await tapCard(page, 0); const t1 = await moving(page, 0);
  await tapCard(tab2, 0); const t2 = await moving(tab2, 0); await sleep(500);
  v = await snap(page); let v2 = await snap(tab2);
  check('a recording that starts in a second tab pauses the first tab', t1 && t2 && v.cards[0] === false && v2.cards[0] === true, { t1, t2, v, v2 });
  /* two tabs that start in the same instant: each hears the other's start a moment late. The later start keeps playing. */
  const late = await tab2.evaluate(async () => {
    const a = document.querySelectorAll('.cp.card audio')[0], ch = new BroadcastChannel('ava-audio-owner');
    ch.postMessage({ t: 'play', id: 'an-older-tab', at: Date.now() - 5000 }); await new Promise(r => setTimeout(r, 350));
    const kept = !a.paused;
    ch.postMessage({ t: 'play', id: 'a-newer-tab', at: Date.now() + 5 }); await new Promise(r => setTimeout(r, 350));
    const gave = a.paused; ch.close(); return { kept, gave };
  });
  check('late news of an older start does not pause the newer recording, and a newer start still does', late.kept === true && late.gave === true, late);
  const quiet = p => p.evaluate(() => document.querySelectorAll('.cp.card audio').forEach(a => a.pause()));
  await quiet(page); await quiet(tab2); await sleep(250);
  const gap = await tab2.evaluate(async () => {
    const a = document.querySelectorAll('.cp.card audio')[0], ch = new BroadcastChannel('ava-audio-owner');
    ch.postMessage({ t: 'play', id: 'an-older-tab', at: Date.now() - 20 });   /* already on its way when the tap lands */
    document.querySelectorAll('.cp.card .cp-b')[0].click();
    await new Promise(r => setTimeout(r, 500)); ch.close();
    return { playing: !a.paused };
  });
  check('late news of an older start that lands between the tap and the play event does not stop the new recording', gap.playing === true, gap);
  await quiet(page); await quiet(tab2); await sleep(250);
  await Promise.all([tapCard(page, 0), tapCard(tab2, 0)]); await sleep(1200);
  v = await snap(page); v2 = await snap(tab2);
  check('two tabs that start in the same instant: one keeps playing, never neither and never both', (v.cards[0] ? 1 : 0) + (v2.cards[0] ? 1 : 0) === 1, { first: v.cards, second: v2.cards });
  await quiet(page); await quiet(tab2); await sleep(250);
  await tab2.evaluate(() => { window.__who = { who: 'check' }; window.avaSession.claim(window.__who); }); await sleep(300);
  await tapCard(page, 1); await sleep(900); v = await snap(page); v2 = await snap(tab2);
  check('a talk in a second tab keeps the floor: the first tab cannot play over it', v2.mode === 'mic' && !v2.cards.some(Boolean) && !v.cards.some(Boolean), { v, v2 });
  await tab2.evaluate(() => window.avaSession.set(window.__who, 'idle')); await tab2.close(); await sleep(200);

  /* a tap on Push to talk */
  await tapCard(page, 0); await moving(page, 0); const micBefore = (await snap(page)).gum; apiHits = 0;
  const inTap = await page.evaluate(() => { document.querySelector('#aa-hero [data-aa-go]').click(); return Array.from(document.querySelectorAll('.cp.card audio')).every(a => a.paused); });
  await sleep(700); v = await snap(page);
  check('a tap on Push to talk pauses the recording inside the tap, opens the voice sheet and asks for the mic once, with no call request yet', inTap && v.open && v.phase === 'conn' && !v.cards.some(Boolean) && micBefore === 0 && v.gum === 1 && apiHits === 0, { inTap, micBefore, v, apiHits });
  await page.evaluate(() => { window.pushTalk.close(); window.__gum = 0; }); await sleep(400);

  /* the note and the question, with a stand-in topic in the hero player */
  const NOTE = 'Example visit note \u00b7 Morning visit asked for \u00b7 Office to review', ASK = 'Who checks the visit time?';
  const load = (slot, i) => page.evaluate(([slot, n, q, i]) => {
    const card = document.querySelectorAll('.cp.card')[i || 0], src = card.querySelector('source').getAttribute('src').replace(/\.(m4a|mp3).*$/, '');
    const box = document.querySelector('.cp[data-slot]'); box._load({ slot, src, len: Number(card.getAttribute('data-len')), t: 'Stand-in topic', e: 'play_slot_check', v: 'm1', n, q });
    const x = box.nextElementSibling; return { shown: !box.hidden, strip: !!x && x.classList.contains('xq') && !x.hidden, note: !!x && !x.querySelector('.xq-n').hidden, ask: !!x && !x.querySelector('.xq-a').hidden, room: x ? Math.round(x.getBoundingClientRect().height) : 0 };
  }, [slot, NOTE, ASK, i || 0]);
  const strip = () => page.evaluate(() => { const x = document.querySelector('.cp[data-slot]').nextElementSibling; return { note: x.querySelector('.xq-n').hidden ? '' : x.querySelector('.xq-n').textContent, ask: x.querySelector('.xq-a').hidden ? '' : x.querySelector('.xq-a').textContent, glance: window.__glance, perk: window.__perk }; });
  const heroPlay = () => page.evaluate(() => document.querySelector('.cp[data-slot] .cp-b').click());
  const heroMoving = () => page.waitForFunction(() => { const a = document.querySelector('.cp[data-slot] audio'); return !a.paused && a.currentTime > 0.05; }, null, { timeout: 8000 }).then(() => true, () => false);
  const toEnd = () => page.evaluate(() => new Promise(r => { const a = document.querySelector('.cp[data-slot] audio'); a.addEventListener('ended', () => setTimeout(r, 150), { once: true }); a.currentTime = Math.max(0, a.duration - 0.6); setTimeout(r, 6000); }));
  const before = await load('check-topic-one');
  check('a topic with a note and a question keeps room for them, and shows neither before a play', before.shown && before.strip && !before.note && !before.ask && before.room >= 48, before);
  await heroPlay(); const hm = await heroMoving(); await sleep(200); let s = await strip();
  check('the note shows once the sound is really playing, and the question does not', hm && s.note === NOTE && s.ask === '', { hm, s });
  await toEnd(); s = await strip();
  check('the question shows when the clip has played to its end, and the note stays', s.note === NOTE && s.ask === 'You could ask \u00b7 ' + ASK, s);
  check('Chirp looks once', s.glance === 1 && s.perk === 1, s);
  await heroPlay(); await heroMoving(); await toEnd(); s = await strip();
  check('a second play of the same topic brings no second look, and the question stays', s.glance === 1 && s.perk === 1 && s.ask === 'You could ask \u00b7 ' + ASK, s);

  apiHits = 0;
  await page.evaluate(() => document.querySelector('.cp[data-slot]').nextElementSibling.querySelector('.xq-a').click()); await sleep(900);
  const ask = () => page.evaluate(() => { const inp = document.querySelector('.fc-in'), log = document.querySelector('.fc-log'), r = inp.getBoundingClientRect();
    return { value: inp.value, turns: log.querySelectorAll('.fc-turn').length, seen: r.bottom > 0 && r.top < innerHeight, sheet: window.pushTalk.isOpen(), old: !!document.querySelector('.aa-chat') && !document.querySelector('.aa-chat').hidden, gum: window.__gum, playing: window.avaSession.playing() }; });
  /* the box may be far down the page: the slow scroll gets up to four seconds to bring it into view */
  await page.waitForFunction(() => { const r = document.querySelector('.fc-in').getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }, null, { timeout: 4000 }).catch(() => {});
  let c = await ask();
  check('a tap on the question puts it in the Ask Chirp box, in view: nothing sent, no microphone, no second box', c.value === ASK && c.turns === 0 && c.seen && !c.sheet && !c.old && apiHits === 0 && c.gum === 0 && !c.playing, { c, apiHits });
  await sleep(2500); c = await ask();
  check('the question is still only a draft a few seconds later', c.value === ASK && c.turns === 0 && apiHits === 0 && c.gum === 0, { c, apiHits });
  const type = t => page.evaluate(x => { const inp = document.querySelector('.fc-in'); inp.value = x; inp.dispatchEvent(new Event('input', { bubbles: true })); }, t);
  await type('my own words'); await sleep(400);
  await page.evaluate(() => document.querySelector('.cp[data-slot]').nextElementSibling.querySelector('.xq-a').click()); await sleep(700); c = await ask();
  check('words the visitor already typed are kept', c.value === 'my own words' && c.turns === 0 && apiHits === 0 && c.gum === 0, { c, apiHits });
  await type(''); await sleep(400);

  /* a clip dragged to its end */
  const two = await load('check-topic-two', 1); await heroPlay(); await heroMoving();
  check('a new topic in the player starts with its note and question put away', two.strip && !two.note && !two.ask, two);
  await page.evaluate(() => new Promise(r => {
    const box = document.querySelector('.cp[data-slot]'), a = box.querySelector('audio'), bar = box.querySelector('.cp-bar');
    a.addEventListener('ended', () => setTimeout(r, 150), { once: true }); setTimeout(r, 6000);
    for (let i = 0; i < 6; i++) bar.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
  }));
  s = await strip();
  check('a clip dragged to its end shows no question and brings no look', s.ask === '' && s.glance === 1, s);
  const noSlot = await page.evaluate(() => { const box = document.querySelector('.cp[data-slot]'); box._load({ slot: 'check-topic-three', src: '', len: 0, t: 'Waiting', e: 'play_slot_check', v: 'm1' }); const x = box.nextElementSibling; return { boxHidden: box.hidden, stripHidden: !x || !x.classList.contains('xq') || x.hidden }; });
  check('a topic with no sound puts the player and the note room away', noSlot.boxHidden && noSlot.stripHidden, noSlot);
  await ctx.close();

  /* less motion: the question still shows, Chirp does not move */
  const calm = await newCtx({ reducedMotion: 'reduce' }); const cp = await open(calm); await sleep(400);
  const r = await cp.evaluate(([n, q]) => new Promise(done => {
    const card = document.querySelectorAll('.cp.card')[0], src = card.querySelector('source').getAttribute('src').replace(/\.(m4a|mp3).*$/, '');
    const box = document.querySelector('.cp[data-slot]'); box._load({ slot: 'check-topic-calm', src, len: Number(card.getAttribute('data-len')), t: 'Stand-in topic', e: 'play_slot_check', v: 'm1', n, q });
    const a = box.querySelector('audio'), fin = () => setTimeout(() => { const x = box.nextElementSibling; done({ ask: x.querySelector('.xq-a').hidden ? '' : x.querySelector('.xq-a').textContent, perk: window.__perk, glance: window.__glance }); }, 200);
    a.addEventListener('ended', fin, { once: true }); setTimeout(fin, 9000);
    a.addEventListener('playing', () => { a.currentTime = Math.max(0, a.duration - 0.6); }, { once: true });
    box.querySelector('.cp-b').click();
  }), [NOTE, ASK]);
  check('with less motion the question still shows and Chirp does not move', r.ask === 'You could ask \u00b7 ' + ASK && r.perk === 0, r);
  await calm.close();
  check('0 page errors in all runs', errors.length === 0, errors.join(' | '));
} finally { await br.close(); srv.close(); }
const bad = rows.filter(r => !r.ok).length;
console.log(`\naudio owner check (${ENGINE}, ${path.relative(HERE, ROOT) || '.'}${PAGE}): ${rows.length} checks, ${bad} failed`);
process.exit(bad ? 1 : 0);
