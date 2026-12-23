// future-console-gate.mjs · layout, contrast and behavior gate for the "Future of AI" Ask console on the preview pages.
//   node tools/future-console-gate.mjs [--aic ../aichauffeur] [--out dir] [--engines chromium,webkit] [--live]
// Default: serves the repos on local ports (no network). --live checks the three real preview sites instead.
// It never clicks a call button and it sends nothing.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const pw = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = k => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : ''; };
const AIC = arg('--aic') ? path.resolve(arg('--aic')) : '', OUT = arg('--out'), LIVE = process.argv.includes('--live');
const engines = (arg('--engines') || 'chromium').split(',');
const T = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg' };
let webcallGets = 0;
const serve = (root, back) => new Promise(done => { const srv = http.createServer((q, s) => {
  let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html';
  if (u === '/api/create-web-call') { webcallGets++; s.setHeader('Content-Type', 'application/json'); return s.end('{"ok":true,"live":false}'); }
  if (u.startsWith('/_vercel/') || u.startsWith('/api/')) { s.setHeader('Content-Type', 'application/json'); return s.end('{}'); }
  let f = path.join(root, u), base = root;
  if (back && !fs.existsSync(f)) { f = path.join(back, u); base = back; } // the ai100x.ai host falls back to the shared files
  if (!f.startsWith(base) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.statusCode = 404; return s.end(); }
  s.setHeader('Content-Type', T[path.extname(f)] || 'application/octet-stream'); s.end(fs.readFileSync(f));
}); srv.listen(0, () => done(srv)); });
const servers = [];
let PAGES;
if (LIVE) {
  PAGES = [['ava', 'https://aivoiceagency.ai/preview-ask-box/'], ['ava', 'https://aivoiceagency.ai/preview-ask-box/pricing/'], ['ai100x', 'https://ai100x.ai/preview-ask-box/'],
    ['aic', 'https://aichauffeur.ai/preview-ask-box/'], ['aic', 'https://aichauffeur.ai/preview-ask-box/pricing/']];
} else {
  const s1 = await serve(ROOT); servers.push(s1); const a = 'http://127.0.0.1:' + s1.address().port;
  const s3 = await serve(path.join(ROOT, 'ai100x'), ROOT); servers.push(s3); const x = 'http://127.0.0.1:' + s3.address().port; // ai100x.ai is served from the ai100x folder
  PAGES = [['ava', a + '/preview-ask-box/'], ['ava', a + '/preview-ask-box/pricing/'], ['ai100x', x + '/preview-ask-box/']];
  if (AIC) { const s2 = await serve(AIC); servers.push(s2); const c = 'http://127.0.0.1:' + s2.address().port; PAGES.push(['aic', c + '/preview-ask-box/'], ['aic', c + '/preview-ask-box/pricing/']); }
}
// --skin white opens every preview with ?skin=white: the same checks against a clean white band
const SKIN = arg('--skin') === 'white' ? 'white' : '';
if (SKIN) PAGES = PAGES.map(([b, u]) => [b, u + '?skin=white']);
const ONLY = arg('--only'); if (ONLY) PAGES = PAGES.filter(([b]) => b === ONLY); // one brand at a time, so three can run side by side
const VPS = [[360, 800], [390, 844], [1440, 900]];
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const cr = (a, b) => { const x = lum(a), y = lum(b); return Math.round((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) * 100) / 100; };
const hex = rgb => { const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(rgb); return m ? '#' + [1, 2, 3].map(i => Number(m[i]).toString(16).padStart(2, '0')).join('').toUpperCase() : rgb; };
const BAND = SKIN ? { ava: ['#FFFFFF', '#FFFFFF'], aic: ['#FFFFFF', '#FFFFFF'], ai100x: ['#FFFFFF', '#FFFFFF'] } : { ava: ['#FF5900', '#EC4E00'], aic: ['#D97706', '#D97706'], ai100x: ['#0052FF', '#0052FF'] };
const HEAD = {   // eyebrow, headline and sub-line per brand come from the built data file
  sub: Object.assign({}, ...[ROOT, AIC].filter(Boolean).map(r => new Function('window', fs.readFileSync(path.join(r, 'assets/ask-band/future-data.js'), 'utf8') + '\nreturn window.futureData;')({}))) };
// offline mode: nothing leaves the machine. Outside files answer empty; the call-status check answers "not live" and is counted.
const offline = rt => { const u = rt.request().url();
  if (/\/api\/create-web-call/.test(u)) { webcallGets++; return rt.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true,"live":false}' }); }
  return rt.fulfill({ status: 200, contentType: /\.css/.test(u) ? 'text/css' : /\.js/.test(u) ? 'text/javascript' : 'text/plain', headers: { 'access-control-allow-origin': '*' }, body: '' }); };
let fail = 0, checks = 0; const bad = m => { fail++; console.log('  FAIL ' + m); };
const seen = {};
for (const eng of engines) {
  const px = LIVE && (process.env.HTTPS_PROXY || process.env.https_proxy);
  const b = await pw[eng].launch(px ? { proxy: { server: px } } : {});
  for (const [brand, url] of PAGES) for (const [w, h] of VPS) {
    checks++;
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: OUT ? 2 : 1 });
    const page = await ctx.newPage(); const errs = [];
    page.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); }); page.on('pageerror', e => errs.push(e.message));
    if (!LIVE) await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, offline);
    page.on('response', r => { if (r.status() === 404) errs.push('404 ' + r.url().slice(0, 120)); });
    const tag = eng + ' ' + brand + ' ' + new URL(url).pathname + ' ' + w + 'x' + h;
    const resp = await page.goto(url, { waitUntil: 'load' });
    if (resp.status() !== 200) bad(tag + ' status ' + resp.status());
    if (!/noindex/.test((await page.locator('meta[name=robots]').first().getAttribute('content')) || '')) bad(tag + ' not noindex');
    await page.locator('#ask-band').scrollIntoViewIfNeeded(); await page.waitForSelector('#ask-band .fc-q', { timeout: 5000 }).catch(() => {});
    await page.evaluate(() => document.getElementById('ask-band').scrollIntoView({ block: 'start' })); await page.waitForTimeout(350);
    const g = await page.evaluate(() => {
      const band = document.getElementById('ask-band'), cs = getComputedStyle(band), q = s => band.querySelector(s), R = e => e.getBoundingClientRect();
      const foots = [...document.querySelectorAll('footer')], f360 = document.querySelector('footer.f360'), siteFoot = foots[foots.length - 1];
      const vis = e => e && !e.hidden && getComputedStyle(e).display !== 'none' && R(e).width > 0;
      let nx = band.nextElementSibling; while (nx && /SCRIPT|LINK/.test(nx.tagName)) nx = nx.nextElementSibling;
      let joined = true; if (f360) { let n = f360.nextElementSibling; while (n && /SCRIPT|LINK/.test(n.tagName)) n = n.nextElementSibling; joined = n === siteFoot; }
      return { brand: band.getAttribute('data-brand'), sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, vh: innerHeight,
        inside: [...band.querySelectorAll('*')].every(e => { const r = R(e); return r.width === 0 || (r.left >= -0.5 && r.right <= innerWidth + 0.5); }),
        eye: q('.fb-eye').innerText.trim(), h: q('.fb-h').innerText.replace(/\s+/g, ' ').trim(), sub: q('.fb-sub').innerText.replace(/\s+/g, ' ').trim(),
        ink: getComputedStyle(q('.fb-h')).color, subInk: getComputedStyle(q('.fb-sub')).color, conBg: getComputedStyle(q('.fc')).backgroundColor, cardBg: getComputedStyle(q('.fc-q')).backgroundColor,
        cardBorder: getComputedStyle(q('.fc-q:not(.is-spot)')).borderTopColor, formBorder: getComputedStyle(q('.fc-form')).borderTopColor, askBg: getComputedStyle(q('.fc-ask')).backgroundColor, askInk: getComputedStyle(q('.fc-ask')).color,
        conInk: getComputedStyle(q('.fc-name')).color, ink2: getComputedStyle(q('.fc-how')).color, cardInk: getComputedStyle(q('.fc-q')).color,
        nextIsFooter: !!nx && nx.tagName === 'FOOTER', aboveF360: !f360 || !!(band.compareDocumentPosition(f360) & 4), joined,
        consoleBottom: Math.round(R(q('.fc')).bottom), bandTop: Math.round(R(band).top), inputFs: parseFloat(getComputedStyle(q('.fc-in')).fontSize), maxlen: q('.fc-in').maxLength,
        taps: [...band.querySelectorAll('button, a')].filter(vis).map(e => Math.round(R(e).height)), cards: [...band.querySelectorAll('.fc-q')].filter(vis).length,
        cols: getComputedStyle(q('.fc-cards')).gridTemplateColumns.split(' ').length, micThere: !!q('.fc-mic'), micShown: vis(q('.fc-mic')), hasSR: !!(window.SpeechRecognition || window.webkitSpeechRecognition),
        talk: vis(q('[data-pwc]')), talkExists: !!q('[data-pwc]'), callM: vis(q('.fb-m')), callD: vis(q('a.fb-d')), book: vis(q('.fb-book')), bookHref: q('.fb-book').getAttribute('href'), tel: q('.fb-m').getAttribute('href'),
        words: band.innerText, loops: [...band.querySelectorAll('*')].filter(e => getComputedStyle(e).animationIterationCount === 'infinite' && getComputedStyle(e).animationName !== 'none').length };
    });
    if (g.brand !== brand) bad(tag + ' brand ' + g.brand);
    const look = await page.evaluate(() => { const b = document.querySelector('#ask-band'), r = b.querySelector('.fc').getBoundingClientRect(), t = b.querySelector('.fb-skin'), cs = getComputedStyle(b);
      return { skin: b.getAttribute('data-skin') || '', bg: cs.backgroundImage + ' ' + cs.backgroundColor, w: Math.round(r.width), toggle: t ? t.getAttribute('href') : '', words: b.innerText }; });
    if (look.skin !== SKIN) bad(tag + ' look is "' + look.skin + '", wanted "' + SKIN + '"');
    if (SKIN && !/rgb\(255, 255, 255\)/.test(look.bg)) bad(tag + ' white band is not white: ' + look.bg.slice(0, 80));
    if (!new RegExp('skin=' + (SKIN ? 'brand' : 'white')).test(look.toggle)) bad(tag + ' look switch link missing');
    if (w >= 1440 && look.w < 1040) bad(tag + ' console is ' + look.w + 'px wide, wanted the 1080px site section');
    if (/way more than a phone bot|made with ai/i.test(look.words)) bad(tag + ' retired words on the band');
    if (!seen['w' + brand + w]) { seen['w' + brand + w] = 1; console.log('  console width ' + brand + ' at ' + w + ': ' + look.w + 'px'); }
    if (g.sw > g.cw || !g.inside) bad(tag + ' sideways scroll ' + g.sw + '>' + g.cw);
    if (g.eye.toUpperCase() !== HEAD.sub[brand].eye.toUpperCase() || g.h !== HEAD.sub[brand].h || g.sub !== HEAD.sub[brand].sub) bad(tag + ' header words differ: ' + g.eye + ' | ' + g.h);
    const top = cr(hex(g.ink), BAND[brand][0]), bot = cr(hex(g.ink), BAND[brand][1]), subC = cr(hex(g.subInk), BAND[brand][1]);
    const bCon = cr(hex(g.formBorder), hex(g.conBg)), bCard = cr(hex(g.cardBorder), hex(g.cardBg)), bCardOnCon = cr(hex(g.cardBorder), hex(g.conBg));
    const C = { headline_top: top, headline_bottom: bot, subhead_worst: subC, console_ink: cr(hex(g.conInk), hex(g.conBg)), console_ink2: cr(hex(g.ink2), hex(g.conBg)), card_ink: cr(hex(g.cardInk), hex(g.cardBg)),
      ask_button: cr(hex(g.askInk), hex(g.askBg)), border_vs_console: Math.min(bCon, bCardOnCon), border_vs_card: bCard };
    if (!seen[brand]) { seen[brand] = 1; console.log('contrast ' + brand + ' (measured from the rendered page): ' + JSON.stringify(C)); }
    if (Math.min(top, bot) < (brand === 'ava' ? 5.3 : 4.5) || subC < 4.5 || C.console_ink < 4.5 || C.console_ink2 < 4.5 || C.card_ink < 4.5 || C.ask_button < 4.5) bad(tag + ' text contrast ' + JSON.stringify(C));
    if (C.border_vs_console < 3.2 || C.border_vs_card < 3.2) bad(tag + ' border contrast ' + JSON.stringify(C));
    if (!g.nextIsFooter || !g.aboveF360 || !g.joined) bad(tag + ' footer seam ' + JSON.stringify({ n: g.nextIsFooter, a: g.aboveF360, j: g.joined }));
    if (g.inputFs < 16 || g.maxlen !== 280 || g.cards !== 4 || g.taps.some(x => x < 48)) bad(tag + ' sizes ' + JSON.stringify({ fs: g.inputFs, ml: g.maxlen, cards: g.cards, taps: g.taps }));
    if (g.cols !== (w >= 768 ? 2 : 1)) bad(tag + ' columns ' + g.cols);
    if (w < 768 && g.consoleBottom - g.bandTop > g.vh) bad(tag + ' header + console taller than one screen: ' + (g.consoleBottom - g.bandTop) + ' > ' + g.vh);
    if (g.micShown !== g.hasSR) bad(tag + ' mic shown ' + g.micShown + ' vs speech support ' + g.hasSR);
    if (w >= 1024 ? (brand === 'aic' ? (g.talkExists || !g.callD) : (!g.talkExists)) : (!g.callM || g.talk)) bad(tag + ' actions ' + JSON.stringify({ talk: g.talk, te: g.talkExists, m: g.callM, d: g.callD }));
    if (!g.book || !/^\/book\/?$/.test(g.bookHref)) bad(tag + ' book link ' + g.bookHref);
    if (brand === 'aic' ? !/4147750019/.test(g.tel) || /\bAVA\b|\bCRM\b|\bdesk\b|\balerts?\b|AI100X/.test(g.words) : !/4142408930/.test(g.tel) || /AI Chauffeur/.test(g.words)) bad(tag + ' brand words or line');
    if (/receptionist|sounds human|guarantee|unlimited|handoff|whisper|\bAPI\b|Made with AI/i.test(g.words)) bad(tag + ' banned word');
    if (g.loops > 2) bad(tag + ' looping animations ' + g.loops);
    if (OUT) await page.screenshot({ path: path.join(OUT, [eng, brand, new URL(url).pathname.replace(/[^a-z]+/gi, '-').replace(/^-|-$/g, ''), w].join('_') + '.png') });
    // behavior: a card answers, a typed question answers, a second fast submit is safe, Next deals four new cards
    const first = await page.locator('#ask-band .fc-q').first().innerText();
    await page.locator('#ask-band .fc-q').first().click();
    await page.waitForSelector('#ask-band .fc-aa', { timeout: 4000 }).catch(() => {});
    const a1 = await page.locator('#ask-band .fc-aa').textContent().catch(() => '');
    if (!a1 || a1.length < 60) bad(tag + ' card gave no answer');
    if (!(await page.locator('#ask-band .fc-cta a[href^="/book"]').count())) bad(tag + ' answer has no booking link');
    await page.fill('#ask-band .fc-in', 'How does $497/month + talk time work?'); await page.click('#ask-band .fc-ask'); await page.click('#ask-band .fc-ask').catch(() => {});
    await page.waitForFunction(() => { const e = document.querySelector('#ask-band .fc-aq'); return e && /497/.test(e.textContent); }, null, { timeout: 4000 }).catch(() => {});
    const a2 = await page.locator('#ask-band .fc-aa').textContent().catch(() => '');
    if (!/\$497\/month \+ talk time/.test(a2 || '') || /\d ?(cents|¢)|per minute/.test(a2)) bad(tag + ' price answer: ' + String(a2).slice(0, 80));
    const now = await page.locator('#ask-band .fc-q').allInnerTexts();
    if (now.length !== 4 || new Set(now).size !== 4 || now.includes(first)) bad(tag + ' follow-up cards repeat');
    const after = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    if (after.sw > after.cw) bad(tag + ' sideways scroll after an answer');
    if (OUT && w !== 390) await page.locator('#ask-band').screenshot({ path: path.join(OUT, [eng, brand, new URL(url).pathname.replace(/[^a-z]+/gi, '-').replace(/^-|-$/g, ''), w, 'answer'].join('_') + '.png') }).catch(() => {});
    if (errs.length) bad(tag + ' console errors: ' + errs.join(' | '));
    await ctx.close();
  }
  // a window that starts narrow and is widened: the Talk Live client is asked for only after the resize (local mode)
  if (!LIVE) for (const [brand, url] of PAGES.filter(p => p[0] !== 'aic').slice(0, 1)) {
    checks++; webcallGets = 0;
    const ctx = await b.newContext({ viewport: { width: 900, height: 900 } }), page = await ctx.newPage();
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, offline);
    await page.goto(url, { waitUntil: 'load' }); await page.locator('#ask-band').scrollIntoViewIfNeeded(); await page.waitForTimeout(500);
    const before = webcallGets; await page.setViewportSize({ width: 1440, height: 900 }); await page.waitForTimeout(700);
    if (before !== 0 || webcallGets !== 1) bad(eng + ' resize 900 to 1440: call client asked ' + before + ' then ' + webcallGets + ' time(s), wanted 0 then 1');
    else console.log('  ' + eng + ' resize 900 to 1440: the call client loads after the resize (0 requests before, 1 after)');
    await ctx.close();
  }
  await b.close();
}
servers.forEach(s => s.close());
console.log(fail ? 'GATE FAIL · ' + fail + ' problem(s) in ' + checks + ' page checks' : 'GATE PASS · ' + checks + ' page checks · ' + engines.join(' + ') + ' · 360x800, 390x844, 1440x900 · 0 console errors · 0 sideways scroll');
process.exit(fail ? 1 : 0);
