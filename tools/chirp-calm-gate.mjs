#!/usr/bin/env node
/* chirp-calm-gate.mjs · the fast gate for the calm homepages (Dec 26 2026).
   One screen a run, so one browser process at a time: it opens, checks the three homepages, and closes.
     node tools/chirp-calm-gate.mjs --screen wk390 [--aic ../aichauffeur] [--sites ava,ai100x,aic] [--out dir] [--soft]
     screens: wk360 (WebKit 360x800) · wk390 (WebKit 390x844) · ch1440 (Chromium 1440x900)
   What it proves on each homepage:
     a) the gap from the line above the hero pill to the top of "Let's Chat" is 24px or less, and nothing moves after the page lands;
     b) the hero holds one browser-talk door (Let's Chat), one Call door and one Book door, no "Talk Live" button, all on screen one;
        then one slim "Hear how this page works" row with a closed "Read the words" toggle;
     c) Chirp is on the right rim of the pill (38px on a phone, 44px from 768px) and the words never run under it;
     d) at every scroll depth there is at most one Chirp on screen; while the page scrolls no move and no note starts;
        the small bottom-right pill sits on no link, button or box, is off near the Ask box and the footer, and opens the chat;
     e) 0 sideways scroll, 0 console errors, no microphone ask and no call request.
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
  try { const md = navigator.mediaDevices; if (md && md.getUserMedia) md.getUserMedia = function () { window.__gum++; const e = new Error('Permission denied'); e.name = 'NotAllowedError'; return Promise.reject(e); }; } catch (e) {}
};
/* what is on screen now: every Chirp a visitor could see, any note, the small pill and what it sits on */
const LOOK = () => {
  const vis = n => { const r = n.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) return false;
    for (let x = n; x && x.nodeType === 1; x = x.parentElement) { const c = getComputedStyle(x); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < .05) return false; } return true; };
  const chirps = Array.from(document.querySelectorAll('.aa, .lw-icon, .lw-me')).filter(vis).length;
  const notes = Array.from(document.querySelectorAll('.aa-bub, .lw-nudge')).filter(n => !n.hidden && vis(n)).length;
  const tb = document.querySelector('.aa-tuckbox'), tk = tb && tb.querySelector('.aa-tuck'), on = !!(tb && tb.classList.contains('is-in'));
  const o = { chirps, notes, tuck: on, y: Math.round(scrollY), over: document.documentElement.scrollWidth - innerWidth, greet: !!document.querySelector('.aa-rimbar.is-greet'),
    frozen: !!document.querySelector('.aa.is-frozen'), mood: (document.querySelector('.aa:not(.is-away) .chirp') || { getAttribute() { return ''; } }).getAttribute('data-mood') || '' };
  const pill = document.querySelector('.aa-rimbar'); if (pill) { const p = pill.getBoundingClientRect(); o.hero = p.bottom > 0 && p.top < innerHeight; }
  const near = Array.from(document.querySelectorAll('#ask-band, footer')).some(n => { const r = n.getBoundingClientRect(); return r.height > 0 && r.bottom > 0 && r.top < innerHeight; }); o.near = near;
  if (tk && on) {
    const r = tk.getBoundingClientRect(); o.dot = tb.classList.contains('is-dot'); o.box = { r: Math.round(innerWidth - r.right), b: Math.round(innerHeight - r.bottom), h: Math.round(r.height), w: Math.round(r.width) };
    /* what is under it: a box to type in or a link may not show at all; a button may show a corner (under a fifth of it, never its middle) */
    const seen = [], bad = [], corner = []; for (let i = 0; i <= 8; i++) for (let j = 0; j <= 4; j++) {
      document.elementsFromPoint(r.left + 1 + (r.width - 2) * i / 8, r.top + 1 + (r.height - 2) * j / 4).forEach(n => { if (tb.contains(n) || !n.closest) return;
        const k = n.closest('a[href],button,input,textarea,select,summary,label,audio,[role=button],[role=slider]'); if (!k || seen.indexOf(k) > -1) return; seen.push(k);
        const c = k.getBoundingClientRect(), ox = Math.max(0, Math.min(c.right, r.right) - Math.max(c.left, r.left)), oy = Math.max(0, Math.min(c.bottom, r.bottom) - Math.max(c.top, r.top)), cx = c.left + c.width / 2, cy = c.top + c.height / 2;
        const name = k.tagName + '.' + String(k.className).split(' ')[0] + ':' + (k.textContent || '').trim().slice(0, 24) + ' ' + Math.round(100 * ox * oy / (c.width * c.height || 1)) + '%';
        if (/^(A|INPUT|TEXTAREA|SELECT)$/.test(k.tagName) || ox * oy > .2 * c.width * c.height || (cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom)) bad.push(name); else corner.push(name); }); }
    o.sat = bad; o.corner = corner; if (!o.dot && corner.length) o.sat = bad.concat(corner);   /* the full pill sits on nothing at all */
  }
  return o;
};
const HERO = () => {
  const top = document.getElementById('top'), dock = document.getElementById('aa-hero'), pill = dock && dock.querySelector('.aa-rimbar'), o = { ok: !!(top && dock && pill) }; if (!o.ok) return o;
  const R = n => n.getBoundingClientRect(), shown = n => { const r = R(n), c = getComputedStyle(n); return r.width > 2 && r.height > 2 && c.display !== 'none' && c.visibility !== 'hidden' && !n.hidden; };
  const above = dock.previousElementSibling; o.above = above ? above.tagName + (above.className ? '.' + above.className : '') : '';
  o.gap = Math.round((R(pill).top - R(above).bottom) * 10) / 10; o.pillTop = Math.round(R(pill).top); o.pillH = Math.round(R(pill).height);
  const chat = Array.from(top.querySelectorAll('[data-aa-go]')).filter(shown); o.chat = chat.length; o.chatWords = pill.querySelector('.aa-pill-a').textContent + ' | ' + pill.querySelector('.aa-rim-s').textContent;
  const call = Array.from(top.querySelectorAll('[data-tt-call], [data-event=dial_card_open]')).filter(shown); o.call = call.length; o.callWords = call[0] ? call[0].textContent.replace(/\s+/g, ' ').trim().replace(/\d/g, '#') : '';
  const book = Array.from(top.querySelectorAll('a[href*="/book"]')).filter(shown); o.book = book.length; o.bookWords = book[0] ? book[0].textContent.trim() : '';
  o.talkBtn = top.querySelectorAll('[data-tt-talk]').length; o.talkWords = /Talk Live/.test(top.textContent);
  o.doorsBottom = Math.round(Math.max.apply(null, chat.concat(call, book).map(n => R(n).bottom)));
  const order = [chat[0], call[0], book[0]].map(n => n ? Math.round(R(n).top) : -1); o.order = order;
  const row = top.querySelector('.lw-tour.is-hero'), hook = top.querySelector('[data-lw-tour]'); o.hook = !!hook; o.row = !!row;
  if (row) { const pb = row.querySelector('.lw-tb'), rd = row.querySelector('.lw-tr'), tx = row.querySelector('.lw-tx');
    o.play = pb ? pb.textContent.trim() : ''; o.read = rd ? rd.textContent.trim() : ''; o.readOpen = rd ? rd.getAttribute('aria-expanded') : ''; o.wordsHidden = tx ? tx.hidden : null;
    o.rowH = Math.round(R(row).height); o.rowTop = Math.round(R(row).top); o.rowBottom = Math.round(R(row).bottom); o.oneRow = pb && rd ? Math.abs(R(pb).top - R(rd).top) < 12 : false; o.hookH = Math.round(R(hook).height); }
  const ch = pill.querySelector('.aa'); if (ch) { const c = R(ch), p = R(pill), a = R(pill.querySelector('.aa-pill-a')), s = R(pill.querySelector('.aa-rim-s'));
    o.chirp = { w: Math.round(c.width), h: Math.round(c.height), right: Math.round(p.right - c.right), inside: c.left >= p.left && c.right <= p.right + 1 && c.top >= p.top - 1 && c.bottom <= p.bottom + 1, clear: Math.round(c.left - Math.max(a.right, s.right)) }; }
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
  check(tag, 'gap above Let\'s Chat is 24px or less', h.gap >= 0 && h.gap <= 24, h.gap + 'px under ' + h.above);
  check(tag, 'nothing moves after the page lands', early.ok && Math.abs(early.hearTop - h.hearTop) <= 1 && early.pillTop === h.pillTop, { early: early.hearTop, late: h.hearTop });
  /* b) the three doors */
  check(tag, 'one Let\'s Chat door in the hero', h.chat === 1 && /^Let's Chat \| Talk or type\. Your choice\.$/.test(h.chatWords), h.chat + ' · ' + h.chatWords);
  check(tag, 'one Call door in the hero', h.call === 1 && /^Call /.test(h.callWords) && /Answers on the first ring\.$/.test(h.callWords), h.call + ' · ' + h.callWords);
  check(tag, 'one Book door in the hero', h.book === 1 && h.bookWords === 'Book Your Discovery Call', h.book + ' · ' + h.bookWords);
  check(tag, 'no Talk Live button in the hero', h.talkBtn === 0 && !h.talkWords, { buttons: h.talkBtn, words: h.talkWords });
  check(tag, 'the doors run Chat, Call, Book', h.order[0] >= 0 && h.order[1] < h.order[2] && (!screen.phone || h.order[0] < h.order[1]), h.order);
  check(tag, `the three doors end by y ${screen.fold}`, h.doorsBottom <= screen.fold, h.doorsBottom);
  check(tag, 'the hear-this-page row follows the doors', h.row && h.play === 'Hear how this page works' && h.read === 'Read the words' && h.readOpen === 'false' && h.wordsHidden === true && h.oneRow && h.rowTop >= h.order[2], h);
  check(tag, 'that row is one slim row in its kept room', h.row && h.rowH <= 56 && h.hookH >= h.rowH && h.hookH <= 56, { row: h.rowH, hook: h.hookH });
  /* c) Chirp on the rim */
  const want = screen.w < 768 ? 38 : 44;
  check(tag, `Chirp is ${want}px on the right rim, clear of the words`, h.chirp && h.chirp.w === want && h.chirp.h === want && h.chirp.inside && h.chirp.right >= 4 && h.chirp.right <= 14 && h.chirp.clear >= 4, h.chirp);
  check(tag, 'one price card, no video', h.cards === 1 && h.video === 0, { cards: h.cards, video: h.video });
  await page.screenshot({ path: path.join(OUT, `${SID}-${site.id}-top.jpg`), type: 'jpeg', quality: 70 }).catch(() => {});
  /* the one hello: after 3.5 still seconds, over the small line, moving nothing; gone at the first scroll */
  await page.waitForTimeout(2100);
  const g = await page.evaluate(() => { const b = document.querySelector('.aa-rimbar'), t = b.querySelector('.aa-rim-g'); return { on: b.classList.contains('is-greet'), text: t.textContent, hear: Math.round(document.getElementById('hear').getBoundingClientRect().top + scrollY), pos: getComputedStyle(b.querySelector('.aa-pill')).display }; });
  check(tag, 'one hello of five words or fewer, moving nothing', g.on && g.text.trim().split(/\s+/).length <= 5 && g.hear === h.hearTop, g);
  await page.evaluate(SCROLL, [60, false]); await page.waitForTimeout(120);
  check(tag, 'the hello goes at the first scroll', !(await page.evaluate(() => document.querySelector('.aa-rimbar').classList.contains('is-greet'))));
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(1100);
  lap('hero and hello');
  /* d) one moving pass down the page: nothing starts while it scrolls */
  const H = await page.evaluate(() => document.documentElement.scrollHeight), VH = await page.evaluate(() => innerHeight);
  const s0 = await page.evaluate(() => Object.assign({}, window.__aaStat || {}));
  const live = []; let moved = 0;
  for (let y = 0; y < H - VH; y += 190) { await page.evaluate(SCROLL, [y, true]); await page.waitForTimeout(45); moved++; if (moved % 3 === 0) live.push(await page.evaluate(LOOK)); }
  const s1 = await page.evaluate(() => Object.assign({}, window.__aaStat || {}));
  check(tag, 'while scrolling: at most one Chirp on screen', live.every(x => x.chirps <= 1), live.filter(x => x.chirps > 1).map(x => x.y + ':' + x.chirps));
  check(tag, 'while scrolling: 0 moves and 0 notes start', s0.moves != null && s1.moves === s0.moves && s1.bubbles === s0.bubbles && s1.greets === s0.greets && live.every(x => x.notes === 0 && !x.greet), { before: s0, after: s1 });
  check(tag, 'while scrolling: Chirp holds its resting pose', live.every(x => x.frozen && (x.mood === 'idle' || x.mood === '')), live.filter(x => !x.frozen || (x.mood && x.mood !== 'idle')).map(x => x.y + ':' + x.frozen + ':' + x.mood).slice(0, 6));
  check(tag, 'while scrolling: 0 sideways scroll', live.every(x => x.over <= screen.slack), live.filter(x => x.over > screen.slack).map(x => x.y + ':' + x.over).slice(0, 4));
  lap('moving pass');
  /* the page at rest, every half screen */
  const rest = [];
  for (let y = 0; y <= H - VH + 1; y += Math.round(VH / 2)) { await page.evaluate(v => scrollTo(0, v), Math.min(y, H - VH)); await page.waitForTimeout(520); rest.push(await page.evaluate(LOOK)); }
  check(tag, 'at rest: at most one Chirp at every depth', rest.every(x => x.chirps <= 1), rest.filter(x => x.chirps > 1).map(x => x.y + ':' + x.chirps));
  check(tag, 'at rest: the full pill sits on nothing; the round one on no link or box and no more than a corner of a button', rest.every(x => !x.sat || !x.sat.length), rest.filter(x => x.sat && x.sat.length).map(x => x.y + ':' + x.sat.join(',')).slice(0, 4));
  check(tag, 'at rest: no small pill while the hero pill is on screen', rest.every(x => !(x.tuck && x.hero)), rest.filter(x => x.tuck && x.hero).map(x => x.y));
  check(tag, 'at rest: no small pill near the Ask box or the footer', rest.every(x => !(x.tuck && x.near)), rest.filter(x => x.tuck && x.near).map(x => x.y));
  const shown = rest.filter(x => x.tuck);
  check(tag, 'the small pill shows at some depths', shown.length >= 1, shown.length + ' of ' + rest.length);
  /* Dec 27 2026 (Round 2): on a phone the small pill is Chirp alone in a 48px circle inside a 56px gutter at the right edge
     (4px from the edge). On a wide screen it stays 14px from the right and may show its words. */
  const phone = screen.w < 760, edgeR = phone ? 4 : 14;
  check(tag, 'the small pill is 48px tall, ' + edgeR + 'px from the right and 14px from the bottom; the round one is 48px wide' + (phone ? ', and a phone shows only the round one' : ''), shown.every(x => x.box.h === 48 && Math.abs(x.box.r - edgeR) <= 1 && x.box.b >= 13 && x.box.b <= 15 && (x.dot ? x.box.w === 48 : x.box.w >= 120) && (!phone || x.dot)), shown.map(x => x.box).slice(0, 3));
  const free = rest.filter(x => !x.hero && !x.near);
  check(tag, phone ? 'Chirp shows at the bottom right at one stop or more between the hero and the Ask box (it steps away from buttons, pills and headings)' : 'Chirp is at the bottom right at most stops between the hero and the Ask box', phone ? shown.length >= 1 : shown.length * 2 > free.length, shown.length + ' of ' + free.length);
  check(tag, 'at rest: 0 sideways scroll', rest.every(x => x.over <= screen.slack), rest.filter(x => x.over > screen.slack).map(x => x.y + ':' + x.over).slice(0, 4));
  lap('resting pass');
  /* the small pill opens the one chat: no microphone and no call */
  if (shown.length) {
    await page.evaluate(v => scrollTo(0, v), shown[0].y); lap('  scrolled'); await page.waitForTimeout(1200); lap('  waited');
    await page.screenshot({ path: path.join(OUT, `${SID}-${site.id}-pill.jpg`), type: 'jpeg', quality: 70 }).catch(() => {});
    lap('  shot'); const can = await page.evaluate(() => { const t = document.querySelector('.aa-tuckbox'); return !!t && t.classList.contains('is-in'); });
    let why = ''; if (can) { await page.locator('.aa-tuck').click({ timeout: 6000 }).catch(e => { why = String(e).replace(/\s+/g, ' ').slice(0, 600); }); await page.waitForTimeout(500); }
    const c = await page.evaluate(() => { const ch = document.querySelector('.aa-chat'), t = document.querySelector('.aa-tuckbox'); return { open: !!ch && !ch.hidden, input: !!ch && !!ch.querySelector('.aa-ask input'), voice: !!ch && !!ch.querySelector('.aa-voice'), pill: t.classList.contains('is-in'), gum: window.__gum }; });
    check(tag, 'a tap on the small pill opens the chat with a box to type in and a talk button', can && c.open && c.input && c.voice && !c.pill, why ? Object.assign(c, { why }) : c);
    check(tag, 'no microphone ask and no call request from a tap', c.gum === 0 && hits.call === 0, { gum: c.gum, call: hits.call });
    await page.keyboard.press('Escape'); await page.waitForTimeout(450);
    const back = await page.evaluate(() => ({ open: !document.querySelector('.aa-chat').hidden, pill: document.querySelector('.aa-tuckbox').classList.contains('is-in') }));
    check(tag, 'closing the chat brings the small pill back', !back.open && back.pill, back);
  }
  lap('small pill tap');
  /* back at the top: Chirp is home on the hero pill, and the hero pill opens the same chat */
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(1300);
  const home = await page.evaluate(LOOK), h2 = await page.evaluate(HERO);
  check(tag, 'back at the top: Chirp is on the hero pill and the small pill is gone', home.chirps === 1 && !home.tuck && h2.chirp && h2.chirp.inside, { chirps: home.chirps, tuck: home.tuck, chirp: h2.chirp });
  /* Dec 27 2026 (Round 2): watch every frame of the open. No burst, no rings, no press, no scale change on the chat or on Chirp. */
  await page.evaluate(() => {
    const o = window.__openWatch = { frames: 0, boom: 0, ring: 0, cls: 0, scale: 0, until: performance.now() + 1500 };
    const tick = () => {
      o.frames++; o.boom += document.querySelectorAll('.aa-boom').length; o.ring += document.querySelectorAll('.aa-ring,.aa-gyro').length;
      o.cls += document.querySelectorAll('.aa.is-boom,.aa.is-press,.aa.is-throw').length;
      const ch = document.querySelector('.aa-chat'); if (ch && !ch.hidden) { const m = new DOMMatrixReadOnly(getComputedStyle(ch).transform); if (Math.abs(m.a - 1) > .001 || Math.abs(m.d - 1) > .001) o.scale++; }
      if (performance.now() < o.until) requestAnimationFrame(tick);
    }; requestAnimationFrame(tick);
  });
  await page.locator('#aa-hero .aa-rimbar').click({ timeout: 4000 }).catch(() => {}); await page.waitForTimeout(1600);
  const c2 = await page.evaluate(() => { const ch = document.querySelector('.aa-chat'), r = ch ? ch.getBoundingClientRect() : { height: 0 }; return { open: !!ch && !ch.hidden, gum: window.__gum, h: Math.round(r.height), vh: innerHeight, watch: window.__openWatch }; });
  check(tag, 'the hero pill opens the chat, no microphone ask', c2.open && c2.gum === 0 && hits.call === 0, c2);
  check(tag, 'the chat opens at rest: 0 bursts, 0 rings, 0 press or throw moves and 0 scale changes over ' + (c2.watch ? c2.watch.frames : 0) + ' frames', !!c2.watch && c2.watch.frames > 20 && c2.watch.boom === 0 && c2.watch.ring === 0 && c2.watch.cls === 0 && c2.watch.scale === 0, c2.watch);
  check(tag, 'the open chat is a compact box (no taller than 70% of the screen before any question)', c2.h > 0 && c2.h <= c2.vh * .7, { h: c2.h, vh: c2.vh });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  lap('hero pill tap');
  /* the page's own extras */
  const x = await page.evaluate(() => ({ spots: document.querySelectorAll('#aa-reveal, #aa-price, #aa-footer, #aa-ask, .aa-band').length, ask: !!document.getElementById('ask-band'),
    gap: Array.from(document.querySelectorAll('details.rw[data-rw-box]')).map(d => d.open), old: document.querySelectorAll('section.pa-words, section.gap-audio, .dir-band').length, clips: document.querySelectorAll('.v4-calls .cp[data-call]').length, pause: !!document.querySelector('footer .lw-fsw'), env: document.querySelectorAll('.cf-env').length, envOpen: document.querySelectorAll('.cf-env[open]').length, H: document.documentElement.scrollHeight }));
  check(tag, 'the extra Let\'s Chat rows are gone and the Ask box stays', x.spots === 0 && x.ask, x);
  check(tag, 'one "Read the words" drawer, closed at the start, and the two stacked word sections are gone', x.gap.length === 1 && !x.gap[0] && x.old === 0 && x.clips >= 3, { gap: x.gap, old: x.old, clips: x.clips });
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
    check(tag, 'the three pills read 1 Location, 2–5 Locations, 6+ Locations', e.labels.join('|') === '1 Location|2–5 Locations|6+ Locations', e.labels);
    check(tag, 'an open envelope is as wide as the row and adds no sideways scroll', e.wide.every(v => /^-?[01]:-?[01]$/.test(v)) && e.over <= screen.slack, { wide: e.wide, over: e.over });
    check(tag, 'a tap opens one envelope at a time', e.opened.join(',') === '100,010,001', e.opened);
    check(tag, 'the tucked cards are in the page from the start and hold no call player', e.words >= 600 && e.players === 0, { words: e.words, players: e.players });
  }
  check(tag, '0 console errors', errs.length === 0, errs.slice(0, 3));
  console.log(`  ${tag}: ${rows.filter(r => r.tag === tag && r.ok).length} of ${rows.filter(r => r.tag === tag).length} pass · ${Math.round((Date.now() - t0) / 1000)}s · page ${x.H}px · bottom-right Chirp at ${shown.length} of ${free.length} stops between the hero and the Ask box (${shown.filter(x => !x.dot).length} full pill, ${shown.filter(x => x.dot).length} round)`);
  await ctx.close();
}
await br.close(); srv.close();
const bad = rows.filter(r => !r.ok);
fs.writeFileSync(path.join(OUT, `${SID}.json`), JSON.stringify({ screen: SID, label: LABEL, real, at: new Date().toISOString(), checks: rows.length, failed: bad.length, rows }, null, 1));
console.log(`${LABEL}: ${rows.length} checks, ${bad.length} failed${noise ? ' · ' + noise + ' WebKit player icon notes (not ours)' : ''}`);
process.exit(bad.length ? 1 : 0);
