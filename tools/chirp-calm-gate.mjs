#!/usr/bin/env node
/* chirp-calm-gate.mjs · the fast gate for the calm homepages (Dec 26 2026).
   One screen a run, so one browser process at a time: it opens, checks the three homepages, and closes.
     node tools/chirp-calm-gate.mjs --screen wk390 [--aic ../aichauffeur] [--sites ava,ai100x,aic] [--out dir] [--soft]
     screens: wk360 (WebKit 360x800) · wk390 (WebKit 390x844) · ch1440 (Chromium 1440x900)
   What it proves on each homepage:
     a) the track above "Push to talk", where Chirp tiptoes in, is there from the first paint and never taller than 44px (Shane, Dec 28 2026:
        a clear track of its own; the older 24px limit left no room for it), and nothing moves after the page lands;
     b) the hero holds one browser-talk door (Push to talk), one Call door and one Book door, no "Talk Live" button, all on screen one;
        then one slim "Meet Chirp" row (recording M-S02) with a closed "Read the words +" toggle;
     c) Chirp is on the right rim of the pill (38px on a phone, 44px from 768px) and the words never run under it;
     d) at every scroll depth there is at most one Chirp on screen; while the page scrolls no move and no note starts;
        the small bottom-right button (push-talk-2027.js, the same on every page) starts as a 48px circle and opens to say
        "Push to talk"; it sits on no word, link, button or box, and it is away while the hero pill is on screen;
     e) a tap on either one opens the voice sheet: 0 boxes to type in, one mic ask, 0 scale changes of the box, and at most the one
        short burst of light behind Chirp (Shane, Dec 28 2026). With the mic off it shows one calm card with Call, Book and Retry, no burst
        stays, and no call request goes out;
     f) 0 sideways scroll and 0 console errors. The page itself never asks for the mic and never asks for a call.
   Where WebKit is not installed (a cloud runner) the phone screens run in Chromium with phone emulation and every line says
   "chromium-emulated". Run it on the Left PC for the true WebKit pass. Every request to another host is answered here, empty. */
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const pw = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : d; };
const AIC = path.resolve(arg('--aic', path.join(ROOT, '../aichauffeur'))), OUT = path.resolve(arg('--out', path.join(ROOT, 'out/chirp-calm')));
const PICK = arg('--sites', '').split(',').filter(Boolean), SOFT = process.argv.includes('--soft'), TIME = process.argv.includes('--time');
let T0 = Date.now(); const lap = n => { if (TIME) console.log('    ' + n + ' ' + (Date.now() - T0) + 'ms'); T0 = Date.now(); };
const SCREENS = { wk360: { engine: 'webkit', w: 360, h: 800, phone: true, fold: 800 }, wk390: { engine: 'webkit', w: 390, h: 844, phone: true, fold: 820 }, ch1440: { engine: 'chromium', w: 1440, h: 900, phone: false, fold: 900 } };
const SID = arg('--screen', 'wk390'), screen = SCREENS[SID]; if (!screen) { console.log('unknown screen ' + SID); process.exit(2); }
const SITES_ALL = [{ id: 'ava', base: ROOT, back: '', host: 'https://aivoiceagency.ai' }, { id: 'ai100x', base: path.join(ROOT, 'ai100x'), back: ROOT, host: 'https://ai100x.ai' }, { id: 'aic', base: AIC, back: '', host: 'https://aichauffeur.ai' }];
const SITES = SITES_ALL.filter(s => (!PICK.length || PICK.includes(s.id)) && fs.existsSync(path.join(s.base, 'index.html')));
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
const T = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain', '.xml': 'application/xml' };
const OURS = /^https:\/\/(www\.)?(aivoiceagency\.ai|ai100x\.ai|aichauffeur\.ai)(?=\/|$)/;
const hits = { call: 0 }; let LOCAL = '', noise = 0;
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u.startsWith('/_vercel/')) { s.setHeader('Content-Type', 'text/javascript'); return s.end(''); }
  if (u.startsWith('/api/create-web-call')) { hits.call++; s.statusCode = 503; return s.end('{}'); }
  if (u.startsWith('/api/')) { s.setHeader('Content-Type', 'application/json'); return s.end('{"ok":true,"live":false}'); }
  const tries = r => [u, u + '.html', path.join(u, 'index.html')].map(x => path.join(r, x)).find(f => fs.existsSync(f) && fs.statSync(f).isFile());
  const at = SITES_ALL.find(x => x.host === 'https://' + q.headers['x-site']) || SITES_ALL[0];
  const f = tries(at.base) || (at.back && tries(at.back)); if (!f) { s.statusCode = 404; return s.end(); }
  s.setHeader('Content-Type', T[path.extname(f)] || 'application/octet-stream'); s.end(fs.readFileSync(f));
});
await new Promise(r => srv.listen(0, '127.0.0.1', r)); LOCAL = 'http://127.0.0.1:' + srv.address().port;

const rows = [];
function check(tag, name, ok, got) { rows.push({ tag, name, ok: !!ok, got: got === undefined ? '' : got }); if (!ok) console.log(`  FAIL ${tag} · ${name} · ${typeof got === 'string' ? got : JSON.stringify(got)}`); }
const SOFTGL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
async function chromiumUp() {
  if (process.platform === 'win32' && !SOFT) { try { return await pw.chromium.launch({ args: ['--enable-gpu', '--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] }); } catch (e) {} }
  return pw.chromium.launch({ args: SOFTGL });
}
let br = null, real = true;
if (screen.engine === 'webkit') { try { br = await pw.webkit.launch({}); } catch (e) { br = null; } }
if (!br) { real = screen.engine === 'chromium'; br = await chromiumUp(); }
const LABEL = SID + (real ? '' : ' chromium-emulated');
/* a scaled Windows display makes real WebKit lay a "360" window out narrower: find the window that gives the true CSS width */
async function calibrate() {
  const BLANK = '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><div style="height:10px"></div>';
  const probe = async (w, h) => { const c = await br.newContext({ viewport: { width: w, height: h } }), p = await c.newPage(); await p.setContent(BLANK);
    const m = await p.evaluate(() => ({ iw: innerWidth, ih: innerHeight, over: document.documentElement.scrollWidth - innerWidth })); await c.close(); return m; };
  let m = await probe(screen.w, screen.h); screen.vw = screen.w; screen.vh = screen.h; screen.slack = Math.max(0, m.over);
  if (m.iw === screen.w) return;
  const k = screen.w / m.iw, vh = Math.round(screen.h * k);
  for (let w = Math.floor(screen.w * k) - 2; w <= Math.ceil(screen.w * k) + 3; w++) { m = await probe(w, vh); if (m.iw === screen.w) { screen.vw = w; screen.vh = vh; screen.slack = Math.max(0, m.over); screen.scaled = +k.toFixed(3); return; } }
}
await calibrate();
/* a page hears its scroll once a frame. Wait for that frame (two of them, 400ms at most) before a look, so a slow machine is
   not read as a late Chirp. The page still has to freeze Chirp and drop the hello on that scroll, or the check fails. */
const SCROLL = ([v, to]) => new Promise(r => { if (to) scrollTo(0, v); else scrollBy(0, v); requestAnimationFrame(() => requestAnimationFrame(r)); setTimeout(r, 400); });
console.log(`chirp calm gate · ${LABEL} · ${screen.w}x${screen.h}${screen.scaled ? ' (display scale ' + screen.scaled + ')' : ''} · ${SITES.map(s => s.id).join(', ')}`);
fs.mkdirSync(OUT, { recursive: true });

const INIT = () => {
  window.__gum = 0;
  try { let md = navigator.mediaDevices; if (!md) { md = {}; Object.defineProperty(navigator, 'mediaDevices', { value: md, configurable: true }); } md.getUserMedia = function () { window.__gum++; const e = new Error('Permission denied'); e.name = 'NotAllowedError'; return Promise.reject(e); }; } catch (e) {}
};
/* what is on screen now: every Chirp a visitor could see, any note, the small button and what it sits on */
const LOOK = () => {
  const vis = n => { const r = n.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) return false;
    for (let x = n; x && x.nodeType === 1; x = x.parentElement) { const c = getComputedStyle(x); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < .05) return false; } return true; };
  const chirps = Array.from(document.querySelectorAll('.aa, .lw-icon, .lw-me, .pt-fab, .cm')).filter(vis).length, visit = Array.from(document.querySelectorAll('.cm')).some(vis);
  const notes = Array.from(document.querySelectorAll('.aa-bub, .lw-nudge, .chirp-say')).filter(n => !n.hidden && vis(n)).length;
  const tb = document.querySelector('.pt-fab'), tk = tb && tb.querySelector('.pt-go'), on = !!(tb && tb.classList.contains('is-in'));
  const line = document.querySelector('.pt-say.is-in');   /* Chirp's one short line beside the circle (Shane, Dec 28 2026) */
  const o = { chirps, visit, line: line ? line.textContent.replace(/\s+/g, ' ').trim() : '', notes, tuck: on, y: Math.round(scrollY), over: document.documentElement.scrollWidth - innerWidth,
    frozen: !!document.querySelector('.aa.is-frozen'), mood: (document.querySelector('.aa:not(.is-away) .chirp') || { getAttribute() { return ''; } }).getAttribute('data-mood') || '' };
  const pill = document.querySelector('.aa-rimbar'); if (pill) { const p = pill.getBoundingClientRect(); o.hero = p.bottom > 0 && p.top < innerHeight; }
  if (tk && on) {
    const r = tk.getBoundingClientRect(); o.dot = tb.classList.contains('is-dot'); o.box = { r: Math.round(innerWidth - r.right), b: Math.round(innerHeight - r.bottom), h: Math.round(r.height), w: Math.round(r.width) };
    /* what is under it: no word, link, button, picture or box, not even a corner */
    const bad = [], seen = []; for (let i = 0; i <= 12; i++) for (let j = 0; j <= 6; j++) {
      const px = r.left + 1 + (r.width - 2) * i / 12, py = r.top + 1 + (r.height - 2) * j / 6;
      document.elementsFromPoint(px, py).forEach(n => { if (tb.contains(n) || !n.closest || seen.indexOf(n) > -1) return; seen.push(n);
        const k = n.closest('a[href],button,input,textarea,select,summary,label,audio,video,iframe,img,canvas,svg,[role=button],[role=slider]');
        if (k) { const m = k.tagName + ':' + (k.textContent || '').trim().slice(0, 24); if (bad.indexOf(m) < 0) bad.push(m); return; }
        for (const c of n.childNodes) if (c.nodeType === 3 && /\S/.test(c.nodeValue)) { const g = document.createRange(); g.selectNodeContents(c);
          if (Array.from(g.getClientRects()).some(q => q.width > 1 && q.right > r.left && q.left < r.right && q.bottom > r.top && q.top < r.bottom)) bad.push('words:' + c.nodeValue.trim().slice(0, 28)); } }); }
    o.sat = bad; o.say = o.dot ? '' : tk.querySelector('.pt-w').textContent;
  }
  return o;
};
const HERO = () => {
  const top = document.getElementById('top'), dock = document.getElementById('aa-hero'), pill = dock && dock.querySelector('.aa-rimbar'), o = { ok: !!(top && dock && pill) }; if (!o.ok) return o;
  const R = n => n.getBoundingClientRect(), shown = n => { const r = R(n), c = getComputedStyle(n); return r.width > 2 && r.height > 2 && c.display !== 'none' && c.visibility !== 'hidden' && !n.hidden; };
  const above = dock.previousElementSibling; o.above = above ? above.tagName + (above.className ? '.' + above.className : '') : '';
  o.gap = Math.round((R(pill).top - R(above).bottom) * 10) / 10; o.pillTop = Math.round(R(pill).top); o.pillH = Math.round(R(pill).height);
  const chat = Array.from(top.querySelectorAll('[data-aa-go]')).filter(shown); o.chat = chat.length; o.chatWords = pill.textContent.replace(/\s+/g, ' ').trim() + ' | ' + pill.getAttribute('aria-label') + ' | ' + pill.querySelectorAll('small').length;
  { const g = document.createRange(); g.selectNodeContents(pill.querySelector('.aa-pill-a')); const t = g.getBoundingClientRect(), b = R(pill); o.mid = [Math.abs((t.left + t.right) - (b.left + b.right)) / 2, Math.abs((t.top + t.bottom) - (b.top + b.bottom)) / 2].map(n => Math.round(n * 10) / 10); }
  const call = Array.from(top.querySelectorAll('[data-tt-call], [data-event=dial_card_open]')).filter(shown); o.call = call.length; o.callWords = call[0] ? call[0].textContent.replace(/\s+/g, ' ').trim().replace(/\d/g, '#') : '';
  const book = Array.from(top.querySelectorAll('a[href*="/book"]')).filter(shown); o.book = book.length; o.bookWords = book[0] ? book[0].textContent.trim() : '';
  o.talkBtn = top.querySelectorAll('[data-tt-talk]').length; o.talkWords = /Talk Live/.test(top.textContent);
  o.doorsBottom = Math.round(Math.max.apply(null, chat.concat(call, book).map(n => R(n).bottom)));
  const order = [chat[0], call[0], book[0]].map(n => n ? Math.round(R(n).top) : -1); o.order = order;
  const row = top.querySelector('.aa-meet:not([hidden])'), hook = row; o.hook = !!hook; o.row = !!row;
  if (row) { const pb = row.querySelector('.pt-xp'), rd = row.querySelector('.pt-rb'), tx = row.querySelector('.pt-rp');
    o.play = pb ? pb.querySelector('.pt-xw').textContent.trim() : ''; o.len = pb ? pb.querySelector('.pt-xt').textContent.trim() : ''; o.read = rd ? rd.textContent.trim() : ''; o.readOpen = rd ? rd.getAttribute('aria-expanded') : ''; o.wordsHidden = tx ? tx.hidden : null;
    o.rowH = Math.round(R(row).height); o.rowTop = Math.round(R(row).top); o.rowBottom = Math.round(R(row).bottom); o.oneRow = pb && rd ? Math.abs(R(pb).top - R(rd).top) < 12 : false; o.hookH = Math.round(R(hook).height); }
  const ch = pill.querySelector('.aa'); if (ch) { const c = R(ch), p = R(pill), a = R(pill.querySelector('.aa-pill-a'));
    o.chirp = { w: Math.round(c.width), h: Math.round(c.height), right: Math.round(p.right - c.right), inside: c.left >= p.left && c.right <= p.right + 1 && c.top >= p.top - 1 && c.bottom <= p.bottom + 1, clear: Math.round(c.left - a.right) }; }
  o.hearTop = Math.round(R(document.getElementById('hear')).top + scrollY); o.video = document.querySelectorAll('video').length; o.cards = document.querySelectorAll('[data-ava-price-card]').length;
  return o;
};

for (const site of SITES) {
  const tag = `${LABEL} ${site.id}`, t0 = Date.now();
  const ctx = await br.newContext(Object.assign({ viewport: { width: screen.vw, height: screen.vh }, deviceScaleFactor: 1 }, screen.phone ? Object.assign({ hasTouch: true, userAgent: IPHONE }, real && screen.engine === 'webkit' ? {} : { isMobile: true }) : {}));
  const page = await ctx.newPage(), errs = [];
  page.on('console', m => { if (m.type() !== 'error') return; if (/Button failed to load, iconName = .*AdwaitaLayoutTraits/.test(m.text())) { noise++; return; } errs.push(m.text().slice(0, 200)); });
  page.on('pageerror', e => errs.push('page error: ' + String(e).slice(0, 200)));
  page.on('response', r => { if (r.status() >= 400) errs.push('missing ' + r.status() + ' ' + r.url().replace(/^https?:\/\/[^/]+/, '').slice(0, 160)); });
  await page.route('**/*', async r => {
    const u = r.request().url(), m = u.match(OURS);
    if (!m) return r.fulfill({ status: 200, contentType: 'text/plain', body: '' });
    try { const res = await r.fetch({ url: LOCAL + (u.slice(m[0].length) || '/'), headers: Object.assign({}, r.request().headers(), { 'x-site': m[2] }) });
      await r.fulfill({ response: res, headers: Object.assign({}, res.headers(), { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }) });
    } catch (e) { try { await r.abort(); } catch (x) {} }
  });
  await page.addInitScript(INIT);
  hits.call = 0;
  await page.goto(site.host + '/', { waitUntil: 'load' }); await page.waitForTimeout(350);
  const early = await page.evaluate(HERO); await page.waitForTimeout(1900);
  const h = await page.evaluate(HERO);
  check(tag, 'the hero pill is there', h.ok, h);
  if (!h.ok) { await ctx.close(); continue; }
  lap('load');
  /* a) the gap */
  check(tag, 'the track above Push to talk is 44px or less', h.gap >= 26 && h.gap <= 44, h.gap + 'px under ' + h.above);
  check(tag, 'nothing moves after the page lands', early.ok && Math.abs(early.hearTop - h.hearTop) <= 1 && early.pillTop === h.pillTop, { early: early.hearTop, late: h.hearTop });
  /* b) the three doors */
  check(tag, 'one Push to talk door in the hero: those three words, no small print', h.chat === 1 && h.chatWords === 'Push to talk | Push to talk | 0', h.chat + ' · ' + h.chatWords);
  check(tag, 'its words sit in the middle of the button', h.mid && h.mid[0] <= 1.5 && h.mid[1] <= 1.5, h.mid);
  check(tag, 'one Call door in the hero', h.call === 1 && /^Call /.test(h.callWords) && /Answers on the first ring\.$/.test(h.callWords), h.call + ' · ' + h.callWords);
  check(tag, 'one Book door in the hero', h.book === 1 && h.bookWords === 'Book Your Discovery Call', h.book + ' · ' + h.bookWords);
  check(tag, 'no Talk Live button in the hero', h.talkBtn === 0 && !h.talkWords, { buttons: h.talkBtn, words: h.talkWords });
  check(tag, 'the doors run Push to talk, Call, Book', h.order[0] >= 0 && h.order[1] < h.order[2] && (!screen.phone || h.order[0] < h.order[1]), h.order);
  check(tag, `the three doors end by y ${screen.fold}`, h.doorsBottom <= screen.fold, h.doorsBottom);
  check(tag, 'the Meet Chirp row follows the doors, with its real length', h.row && h.play === 'Meet Chirp' && /^0:\d\d$/.test(h.len) && h.read === 'Read the words +' && h.readOpen === 'false' && h.wordsHidden === true && h.oneRow && h.rowTop >= h.order[2], h);
  check(tag, 'that row is one slim row in its kept room', h.row && h.rowH <= 56 && h.hookH >= h.rowH && h.hookH <= 56, { row: h.rowH, hook: h.hookH });
  /* c) Chirp on the rim */
  const want = screen.w < 768 ? 38 : 44;
  check(tag, `Chirp is ${want}px on the right rim, clear of the words`, h.chirp && h.chirp.w === want && h.chirp.h === want && h.chirp.inside && h.chirp.right >= 4 && h.chirp.right <= 14 && h.chirp.clear >= 4, h.chirp);
  check(tag, 'one price card, no video', h.cards === 1 && h.video === 0, { cards: h.cards, video: h.video });
  await page.screenshot({ path: path.join(OUT, `${SID}-${site.id}-top.jpg`), type: 'jpeg', quality: 70 }).catch(() => {});
  /* the page at rest: the button's words never change, and nothing moves */
  await page.waitForTimeout(2100);
  const g = await page.evaluate(() => ({ say: document.querySelector('.aa-rimbar').textContent.replace(/\s+/g, ' ').trim(), hear: Math.round(document.getElementById('hear').getBoundingClientRect().top + scrollY) }));
  check(tag, 'after four still seconds the button still says Push to talk alone, and nothing moved', g.say === 'Push to talk' && g.hear === h.hearTop, g);
  await page.evaluate(SCROLL, [60, false]); await page.waitForTimeout(120);
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(1100);
  lap('hero at rest');
  /* d) one moving pass down the page: nothing starts while it scrolls */
  const H = await page.evaluate(() => document.documentElement.scrollHeight), VH = await page.evaluate(() => innerHeight);
  const s0 = await page.evaluate(() => Object.assign({}, window.__aaStat || {}));
  const live = []; let moved = 0;
  for (let y = 0; y < H - VH; y += 190) { await page.evaluate(SCROLL, [y, true]); await page.waitForTimeout(45); moved++; if (moved % 3 === 0) live.push(await page.evaluate(LOOK)); }
  const s1 = await page.evaluate(() => Object.assign({}, window.__aaStat || {}));
  check(tag, 'while scrolling: at most one Chirp on screen', live.every(x => x.chirps <= 1), live.filter(x => x.chirps > 1).map(x => x.y + ':' + x.chirps));
  check(tag, 'while scrolling: 0 moves and 0 notes start', s0.moves != null && s1.moves === s0.moves && s1.bubbles === s0.bubbles && live.every(x => x.notes === 0), { before: s0, after: s1 });
  check(tag, 'while scrolling: Chirp holds its resting pose', live.every(x => x.frozen && (x.mood === 'idle' || x.mood === '')), live.filter(x => !x.frozen || (x.mood && x.mood !== 'idle')).map(x => x.y + ':' + x.frozen + ':' + x.mood).slice(0, 6));
  check(tag, 'while scrolling: 0 sideways scroll', live.every(x => x.over <= screen.slack), live.filter(x => x.over > screen.slack).map(x => x.y + ':' + x.over).slice(0, 4));
  lap('moving pass');
  /* the page at rest, every half screen: long enough for the small button to come back and open to say its words */
  const rest = [];
  for (let y = 0; y <= H - VH + 1; y += Math.round(VH / 2)) { await page.evaluate(v => scrollTo(0, v), Math.min(y, H - VH)); await page.waitForTimeout(860); rest.push(await page.evaluate(LOOK)); }
  check(tag, 'at rest: at most one Chirp at every depth', rest.every(x => x.chirps <= 1), rest.filter(x => x.chirps > 1).map(x => x.y + ':' + x.chirps));
  check(tag, 'at rest: the small button sits on no word, link, button, picture or box, at every depth', rest.every(x => !x.sat || !x.sat.length), rest.filter(x => x.sat && x.sat.length).map(x => x.y + ':' + x.sat.join(',')).slice(0, 4));
  check(tag, 'at rest: no small button while the hero pill is on screen', rest.every(x => !(x.tuck && x.hero)), rest.filter(x => x.tuck && x.hero).map(x => x.y));
  const shown = rest.filter(x => x.tuck), phone = screen.w < 760, edgeR = phone ? 8 : 14, UP = [0, 4, 8, 12, 16].map(u => u + (phone ? 6 : 14));
  /* it stays inside the bottom strip: 72px on a phone. It may step up 4, 8, 12 or 16px inside that strip, and where no spot is clear it stays away */
  check(tag, 'the small button is 48px tall, ' + edgeR + 'px from the right, on one of its five spots inside the bottom strip; the circle is 48px wide', shown.every(x => x.box.h === 48 && Math.abs(x.box.r - edgeR) <= 1 && UP.some(u => Math.abs(x.box.b - u) <= 1) && (x.dot ? x.box.w === 48 : x.box.w >= 120)), shown.map(x => x.box).slice(0, 3));
  /* a stop where Chirp stands on the dashboard card or the Ask Chirp box does not count: the small button steps away for that one visit */
  const free = rest.filter(x => !x.hero && !x.visit);
  check(tag, phone ? 'Chirp shows at the bottom right at one stop or more below the hero (it steps away from words, buttons and pills)' : 'Chirp is at the bottom right at most stops below the hero', phone ? shown.length >= 1 : shown.length * 2 > free.length, shown.length + ' of ' + free.length);
  if (!phone) check(tag, 'the small button opens to say Push to talk, or Chirp says its one short line, at one stop or more', shown.some(x => (!x.dot && x.say === 'Push to talk') || /^(?:Go ahead\. Push my buttons\.|Small button\. Big ideas\.|I can wait\. Your callers won\u2019t\.|I'm not just here to look cute\.)$/.test(x.line)), shown.map(x => x.y + ':' + (x.line || (x.dot ? 'circle' : x.say))));
  check(tag, 'at rest: 0 sideways scroll', rest.every(x => x.over <= screen.slack), rest.filter(x => x.over > screen.slack).map(x => x.y + ':' + x.over).slice(0, 4));
  lap('resting pass');
  /* the small button opens the one voice sheet. The mic is off in this check, so the calm card shows and no call request goes out. */
  const SHEET = () => { const s = document.querySelector('.pt-sheet'), v = n => !!n && n.getClientRects().length > 0, r = s ? s.getBoundingClientRect() : { height: 0, left: 0, right: 0, bottom: 0 };
    return { open: !!s && !s.hidden, phase: window.pushTalk.phase(), boxes: s ? s.querySelectorAll('input:not([type=checkbox]),textarea,select,form').length : -1, call: !!s && v(s.querySelector('.pt-res:not([hidden]) .pt-call')), ask: !!s && ['push_talk_retry', 'push_talk_book'].every(k => v(s.querySelector('.pt-res:not([hidden]) [data-event=' + k + ']'))), fab: document.querySelector('.pt-fab').getClientRects().length > 0 && document.querySelector('.pt-fab').classList.contains('is-in'),
      gum: window.__gum, h: Math.round(r.height), vh: innerHeight, inside: r.left >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, watch: window.__openWatch }; };
  if (shown.length) {
    await page.evaluate(v => scrollTo(0, v), shown[0].y); await page.waitForTimeout(1300);
    const grown = await page.evaluate(LOOK);
    await page.screenshot({ path: path.join(OUT, `${SID}-${site.id}-pill.jpg`), type: 'jpeg', quality: 70 }).catch(() => {});
    check(tag, 'the small button opens to say Push to talk only where the whole pill has clear room', grown.tuck && (grown.dot || grown.say === 'Push to talk') && !grown.sat.length, grown);
    let why = ''; if (grown.tuck) { await page.locator('.pt-go').click({ timeout: 6000 }).catch(e => { why = String(e).replace(/\s+/g, ' ').slice(0, 600); }); await page.waitForTimeout(700); }
    const c = await page.evaluate(SHEET);
    check(tag, 'a tap on the small button opens the voice sheet: 0 boxes to type in, one mic ask, and with the mic off Call, Book and Retry', grown.tuck && c.open && c.phase === 'fail' && c.boxes === 0 && c.call && c.ask && c.gum === 1 && !c.fab && c.inside, why ? Object.assign(c, { why }) : c);
    check(tag, 'no call request without a mic', hits.call === 0, hits.call);
    await page.keyboard.press('Escape'); await page.waitForTimeout(900);
    const back = await page.evaluate(SHEET);
    check(tag, 'Escape closes the sheet and the small button comes back', !back.open && back.fab, back);
  }
  lap('small button tap');
  /* back at the top: Chirp is home on the hero pill, and the hero pill opens the same chat */
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(1300);
  const home = await page.evaluate(LOOK), h2 = await page.evaluate(HERO);
  check(tag, 'back at the top: Chirp is on the hero pill and the small button is gone', home.chirps === 1 && !home.tuck && h2.chirp && h2.chirp.inside, { chirps: home.chirps, tuck: home.tuck, chirp: h2.chirp });
  /* watch every frame of the open: no old burst, ring or press, no scale change on the sheet, and never more than the one light behind Chirp */
  await page.evaluate(() => { window.__gum = 0;
    const o = window.__openWatch = { frames: 0, boom: 0, ring: 0, cls: 0, scale: 0, light: 0, end: 0, until: performance.now() + 1500 };
    const tick = () => {
      o.frames++; o.boom += document.querySelectorAll('.aa-boom').length; o.ring += document.querySelectorAll('.aa-ring,.aa-gyro').length;
      o.end = document.querySelectorAll('.pt-boom').length; o.light = Math.max(o.light, o.end); o.cls += document.querySelectorAll('.aa.is-boom,.aa.is-press,.aa.is-throw').length;
      const ch = document.querySelector('.pt-sheet'); if (ch && !ch.hidden) { const m = new DOMMatrixReadOnly(getComputedStyle(ch).transform); if (Math.abs(m.a - 1) > .001 || Math.abs(m.d - 1) > .001) o.scale++; }
      if (performance.now() < o.until) requestAnimationFrame(tick);
    }; requestAnimationFrame(tick);
  });
  await page.locator('#aa-hero .aa-rimbar').click({ timeout: 4000 }).catch(() => {}); await page.waitForTimeout(1600);
  const c2 = await page.evaluate(SHEET);
  check(tag, 'the hero pill opens the voice sheet with one mic ask, no call request without a mic, and no old chat box', c2.open && c2.gum === 1 && c2.boxes === 0 && hits.call === 0 && await page.evaluate(() => { const o = document.querySelector('.aa-chat'); return !o || o.hidden; }), c2);
  check(tag, 'the sheet opens calm: at most one short light behind Chirp, gone again, 0 press or throw moves and 0 scale changes over ' + (c2.watch ? c2.watch.frames : 0) + ' frames', !!c2.watch && c2.watch.frames > 20 && c2.watch.boom === 0 && c2.watch.ring === 0 && c2.watch.cls === 0 && c2.watch.scale === 0 && c2.watch.light <= 1 && c2.watch.end === 0, c2.watch);
  check(tag, 'the open sheet is a small box inside the screen (under half its height)', c2.h > 0 && c2.h <= c2.vh * .5 && c2.inside, { h: c2.h, vh: c2.vh });
  await page.screenshot({ path: path.join(OUT, `${SID}-${site.id}-sheet.jpg`), type: 'jpeg', quality: 70 }).catch(() => {});
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  lap('hero pill tap');
  /* the page's own extras */
  const x = await page.evaluate(() => ({ spots: document.querySelectorAll('#aa-reveal, #aa-price, #aa-footer, #aa-ask, .aa-band').length, ask: !!document.getElementById('ask-band'),
    gap: Array.from(document.querySelectorAll('details.rw[data-rw-box]')).map(d => d.open), old: document.querySelectorAll('section.pa-words, section.gap-audio, .dir-band').length, clips: Array.from(document.querySelectorAll('#calls .cp[data-call], .cp.card[data-call]')).filter(n => !n.closest('[hidden]') && +n.getAttribute('data-len') > 0).length, empty: Array.from(document.querySelectorAll('.cp[data-slot]')).filter(n => !n.closest('[hidden]')).length, acted: /Scripted call example|Let's Chat/.test(document.body.innerText), pause: !!document.querySelector('footer .lw-fsw'), env: document.querySelectorAll('.cf-env').length, envOpen: document.querySelectorAll('.cf-env[open]').length, H: document.documentElement.scrollHeight }));
  check(tag, 'the extra talk rows are gone and the Ask Chirp box stays', x.spots === 0 && x.ask, x);
  check(tag, 'one "Read the words" drawer, closed at the start, and the two stacked word sections are gone', x.gap.length === 1 && !x.gap[0] && x.old === 0, { gap: x.gap, old: x.old });
  check(tag, 'the recorded clip shows with its real length, no empty slot shows, and no acted call or old tour is on the page', x.clips >= 1 && x.empty === 0 && !x.acted, { clips: x.clips, empty: x.empty, acted: x.acted });
  check(tag, 'Pause motion is in the footer', x.pause);
  if (site.id === 'ai100x') {
    check(tag, 'three location envelopes, all closed at the start', x.env === 3 && x.envOpen === 0, { env: x.env, open: x.envOpen });
    /* the two routing bands are one closed band now. The page height is printed; the Ask box, footer, price card and hero are not this gate's to shrink. */
    /* Dec 27 2026 (Round 2): the explainer clips sit under the envelopes in the same band, so the envelope part is measured: the band's top to the end of the pills. */
    const band = await page.evaluate(() => Math.round(document.getElementById('places').getBoundingClientRect().bottom - document.getElementById('calls').getBoundingClientRect().top));
    if (screen.phone) check(tag, 'the closed envelope band is under two thirds of a screen', band < VH * 2 / 3, band + ' of ' + VH);
    console.log(`  ${tag}: page ${x.H}px with the envelopes closed = ${(x.H / VH).toFixed(1)} screens`);
    const e = await page.evaluate(async () => { const all = Array.from(document.querySelectorAll('.cf-env')), o = { labels: all.map(k => k.querySelector('summary').textContent.trim()), words: (document.getElementById('places').textContent.match(/\S+/g) || []).length, players: document.querySelectorAll('#places [data-call]').length, opened: [], wide: [], over: 0 };
      for (const d of all) { d.querySelector('summary').click(); await new Promise(r => setTimeout(r, 420)); o.opened.push(all.map(k => k.open ? 1 : 0).join(''));
        const b = d.querySelector('.cf-env-in').getBoundingClientRect(), g = d.parentNode.getBoundingClientRect(); o.wide.push(Math.round(b.left - g.left) + ':' + Math.round(b.width - g.width)); o.over = Math.max(o.over, document.documentElement.scrollWidth - innerWidth); }
      all.forEach(k => { k.open = false; }); return o; });
    check(tag, 'the three pills read 1 Location, 2–4 Locations, 5+ Locations', e.labels.join('|') === '1 Location|2–4 Locations|5+ Locations', e.labels);
    check(tag, 'an open envelope is as wide as the row and adds no sideways scroll', e.wide.every(v => /^-?[01]:-?[01]$/.test(v)) && e.over <= screen.slack, { wide: e.wide, over: e.over });
    check(tag, 'a tap opens one envelope at a time', e.opened.join(',') === '100,010,001', e.opened);
    check(tag, 'the tucked cards are in the page from the start and hold no call player', e.words >= 600 && e.players === 0, { words: e.words, players: e.players });
  }
  check(tag, '0 console errors', errs.length === 0, errs.slice(0, 3));
  console.log(`  ${tag}: ${rows.filter(r => r.tag === tag && r.ok).length} of ${rows.filter(r => r.tag === tag).length} pass · ${Math.round((Date.now() - t0) / 1000)}s · page ${x.H}px · bottom-right Chirp at ${shown.length} of ${free.length} stops below the hero (${shown.filter(x => !x.dot).length} full pill, ${shown.filter(x => x.dot).length} round)`);
  await ctx.close();
}
await br.close(); srv.close();
const bad = rows.filter(r => !r.ok);
fs.writeFileSync(path.join(OUT, `${SID}.json`), JSON.stringify({ screen: SID, label: LABEL, real, at: new Date().toISOString(), checks: rows.length, failed: bad.length, rows }, null, 1));
console.log(`${LABEL}: ${rows.length} checks, ${bad.length} failed${noise ? ' · ' + noise + ' WebKit player icon notes (not ours)' : ''}`);
process.exit(bad.length ? 1 : 0);
