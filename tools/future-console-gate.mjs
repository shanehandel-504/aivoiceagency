// future-console-gate.mjs · layout, contrast and behavior gate for the Ask Chirp box on the three homepages (/preview-master-2028/), an inner page and aichauffeur.ai/dashboard/.
// Dec 28 2026 (Shane): header "Have any questions? Ask Chirp.", one line, the typed box with + Examples, a dictation microphone where the
// browser can turn speech into words, and Ask; Push to talk under it; 16 questions four at a time, only when the visitor asks for them.
// Examples and dictation never send anything, and the dictation microphone is never the talk microphone.
//   node tools/future-console-gate.mjs [--aic ../aichauffeur] [--out dir] [--engines chromium,webkit] [--live]
// Default: serves the repos on local ports (no network). --live checks the three real preview sites instead.
// It never opens a microphone or a call, and it sends nothing: the answer service and the call door are stand-ins on this machine.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const pw = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = k => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : ''; };
const AIC = arg('--aic') ? path.resolve(arg('--aic')) : '', OUT = arg('--out'), LIVE = process.argv.includes('--live');
const engines = (arg('--engines') || 'chromium').split(',');
const T = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg' };
const serve = (root, back) => new Promise(done => { const srv = http.createServer((q, s) => {
  let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html';
  if (u.startsWith('/_vercel/') || u.startsWith('/api/')) { s.setHeader('Content-Type', 'application/json'); return s.end('{}'); }
  let f = path.join(root, u), base = root;
  if (back && !fs.existsSync(f)) { f = path.join(back, u); base = back; } // the ai100x.ai host falls back to the shared files
  if (!f.startsWith(base) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.statusCode = 404; return s.end(); }
  s.setHeader('Content-Type', T[path.extname(f)] || 'application/octet-stream'); s.end(fs.readFileSync(f));
}); srv.listen(0, () => done(srv)); });
const servers = [];
let PAGES;
if (LIVE) {
  PAGES = [['ava', 'https://aivoiceagency.ai/'], ['ava', 'https://aivoiceagency.ai/pricing'], ['ai100x', 'https://ai100x.ai/'], ['aic', 'https://aichauffeur.ai/'], ['aic', 'https://aichauffeur.ai/pricing/']];
} else {
  const s1 = await serve(ROOT); servers.push(s1); const a = 'http://127.0.0.1:' + s1.address().port;
  const s3 = await serve(path.join(ROOT, 'ai100x'), ROOT); servers.push(s3); const x = 'http://127.0.0.1:' + s3.address().port; // ai100x.ai is served from the ai100x folder
  PAGES = [['ava', a + '/preview-master-2028/'], ['ava', a + '/pricing/'], ['ai100x', x + '/preview-master-2028/']];
  if (AIC) { const s2 = await serve(AIC); servers.push(s2); const c = 'http://127.0.0.1:' + s2.address().port; PAGES.push(['aic', c + '/preview-master-2028/'], ['aic', c + '/pricing/'], ['aic', c + '/dashboard/']); }
}
const ONLY = arg('--only'); if (ONLY) PAGES = PAGES.filter(([b]) => b === ONLY); // one brand at a time, so three can run side by side
const VPS = [[360, 800], [390, 844], [1440, 900]];
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const cr = (a, b) => { const x = lum(a), y = lum(b); return Math.round((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) * 100) / 100; };
const hex = rgb => { const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(rgb); return m ? '#' + [1, 2, 3].map(i => Number(m[i]).toString(16).padStart(2, '0')).join('').toUpperCase() : rgb; };
const DATA = Object.assign({}, ...[ROOT, AIC].filter(Boolean).map(r => new Function('window', fs.readFileSync(path.join(r, 'assets/ask-band/future-data.js'), 'utf8') + '\nreturn window.futureData;')({})));
// offline: nothing leaves the machine. The answer service says "no sure answer"; the call door says "today's limit" and is counted.
const offline = rt => { const u = rt.request().url(), json = (status, body) => rt.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type' }, body: JSON.stringify(body) });
  if (/\/api\/create-web-call/.test(u)) { calls++; return json(429, { ok: false, error: 'limit', reason: 'daily_cap' }); }
  if (/\/api\/ask/.test(u)) return json(200, { ok: true, mode: 'fallback', reply: 'server line' });
  if (/127\.0\.0\.1/.test(u)) return rt.fallback();
  return rt.fulfill({ status: 200, contentType: /\.css/.test(u) ? 'text/css' : /\.js/.test(u) ? 'text/javascript' : 'text/plain', headers: { 'access-control-allow-origin': '*' }, body: '' }); };
let fail = 0, checks = 0, calls = 0; const seen = {};
for (const eng of engines) {
  const px = LIVE && (process.env.HTTPS_PROXY || process.env.https_proxy);
  const b = await pw[eng].launch(px ? { proxy: { server: px } } : {});
  await Promise.all(PAGES.map(async ([brand, url]) => { for (const [w, h] of VPS) {
    checks++;
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: OUT ? 2 : 1 });
    const page = await ctx.newPage(), errs = [], D = DATA[brand], tag = eng + ' ' + brand + ' ' + new URL(url).pathname + ' ' + w + 'x' + h;
    const t = (ok, m) => { if (!ok) { fail++; console.log('  FAIL ' + tag + ' ' + m); } };
    await page.addInitScript(() => { window.__gum = 0; const m = navigator.mediaDevices; if (m) m.getUserMedia = () => { window.__gum++; return Promise.reject(new DOMException('no', 'NotAllowedError')); }; });
    page.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); }); page.on('pageerror', e => errs.push(e.message));
    if (!LIVE) await page.route(/^https?:\/\//, offline);
    const resp = await page.goto(url, { waitUntil: 'load' }); t(resp.status() === 200, 'status ' + resp.status());
    if (/preview/.test(url)) t(/noindex/.test((await page.locator('meta[name=robots]').first().getAttribute('content')) || ''), 'not noindex');
    await page.locator('#ask-band').scrollIntoViewIfNeeded(); await page.waitForSelector('#ask-band .fc-q', { timeout: 5000 }).catch(() => {});
    await page.evaluate(() => document.getElementById('ask-band').scrollIntoView({ block: 'start' })); await page.waitForTimeout(350);
    const look = () => page.evaluate(() => {
      const band = document.getElementById('ask-band'), q = s => band.querySelector(s), R = e => e.getBoundingClientRect(), C = e => getComputedStyle(e);
      const vis = e => !!e && !e.hidden && C(e).display !== 'none' && R(e).width > 0;
      return { sw: document.documentElement.scrollWidth - document.documentElement.clientWidth, inside: [...band.querySelectorAll('*')].every(e => { const r = R(e); return r.width === 0 || (r.left >= -0.5 && r.right <= innerWidth + 0.5); }),
        h: q('.fb-h').innerText.trim(), sub: q('.fb-sub').innerText.trim(), hint: q('.fc-in').placeholder, ask: q('.fc-ask').innerText.trim(), max: q('.fc-in').maxLength, fs: parseFloat(C(q('.fc-in')).fontSize), inH: Math.round(R(q('.fc-in')).height), w: Math.round(R(q('.fc')).width),
        cards: [...band.querySelectorAll('.fc-q')].filter(vis).map(e => e.firstChild.textContent.trim()), cardH: [...band.querySelectorAll('.fc-q')].filter(vis).map(e => Math.round(R(e).height)), cols: C(q('.fc-cards')).gridTemplateColumns.split(' ').length,
        btns: [...band.querySelectorAll('.fc-ctl button')].filter(vis).map(e => e.innerText.trim()), taps: [...band.querySelectorAll('button, a')].filter(vis).map(e => Math.round(R(e).height)),
        old: !!q('.fb-steps, [data-pwc], .fc-ghost, input[type=file], select'), words: band.innerText, loops: [...band.querySelectorAll('*')].filter(e => C(e).animationIterationCount === 'infinite' && C(e).animationName !== 'none').length,
        ink: { box: C(q('.fc')).backgroundColor, band: (() => { for (let e = band; e; e = e.parentElement) { const c = C(e), g = /rgb[^)]*\)/.exec(c.backgroundImage); if (g) return g[0]; if (!/, 0\)$|transparent/.test(c.backgroundColor)) return c.backgroundColor; } return 'rgb(255, 255, 255)'; })(), h: C(q('.fb-h')).color, sub: C(q('.fb-sub')).color, card: C(q('.fc-q')).color, cardBg: C(q('.fc-q')).backgroundColor, cardLine: C(q('.fc-q')).borderTopColor, line: C(q('.fc-form')).borderTopColor, ask: C(q('.fc-ask')).color, askBg: C(q('.fc-ask')).backgroundColor, inp: C(q('.fc-in')).color } };
    });
    const g = await look(), I = g.ink;
    t(g.h === 'Have any questions? Ask Chirp.' && g.sub === 'This box answers questions about our company.' && g.hint === D.hint && g.ask === 'Ask', 'words: ' + [g.h, g.sub, g.hint, g.ask].join(' | '));
    t(!g.old, 'an old part is back: the 1-2-3 row, the self-typing line or a file button');
    t(!/push talk live|talk live|let.s chat|live ai agent|\$\s?\d|\b497\b|receptionist|sounds human|guarantee|unlimited|handoff|whisper|\bAPI\b|made with ai/i.test(g.words), 'a word that may not sit in the box');
    t(brand === 'aic' ? !/\bAVA\b|\bCRM\b|\bdesk\b|\balerts?\b|AI100X/.test(g.words) : !/AI Chauffeur/.test(g.words), 'another brand or a word this site never says');
    t(g.sw <= 0 && g.inside, 'sideways scroll'); t(g.fs >= 16 && g.max === 600 && g.inH >= 56, 'typing area ' + [g.fs, g.max, g.inH]); t(g.taps.every(x => x >= 44), 'small buttons ' + g.taps);
    t(g.cards.length === 4 && g.cardH.every(x => x >= 56) && g.cols === (w >= 768 ? 2 : 1), 'question cards ' + JSON.stringify([g.cards.length, g.cardH, g.cols])); t(g.loops === 0, g.loops + ' looping animations');
    const K = { header: cr(hex(I.h), hex(I.band)), line: cr(hex(I.sub), hex(I.band)), typed: cr(hex(I.inp), hex(I.box)), card: cr(hex(I.card), hex(I.cardBg)), ask: cr(hex(I.ask), hex(I.askBg)), typing_border: cr(hex(I.line), hex(I.box)), card_border: cr(hex(I.cardLine), hex(I.box)) };
    if (!seen[brand]) { seen[brand] = 1; console.log('contrast ' + brand + ' (measured from the rendered page): ' + JSON.stringify(K) + ' · box ' + g.w + 'px wide at ' + w); }
    t(K.header >= 4.5 && K.line >= 4.5 && K.typed >= 5.2 && K.card >= 5.2 && K.ask >= 4.5 && K.typing_border >= 3, 'contrast ' + JSON.stringify(K));
    if (OUT) await page.screenshot({ path: path.join(OUT, [eng, 'ask', brand, new URL(url).pathname.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, ''), w].join('_') + '.png') });
    // sixteen different questions, four at a time, and back to the first four
    const all = [g.cards.join('\n')]; for (let i = 0; i < 4; i++) { await page.locator('#ask-band .fc-ctl button', { hasText: 'Next 4 questions' }).click(); await page.waitForFunction(was => { const g = document.querySelector('#ask-band .fc-cards'); return !g.classList.contains('is-turn') && [...g.querySelectorAll('.fc-q')].filter(e => !e.hidden)[0].firstChild.textContent.trim() !== was; }, all[i].split('\n')[0], { timeout: 4000 }).catch(() => {}); all.push((await look()).cards.join('\n')); }
    t(all[4] === all[0] && new Set(all.slice(0, 4).join('\n').split('\n')).size === 16, 'Next 4 questions does not walk all sixteen');
    // a finger or a pointer on the cards, or a focused key, holds them still (and the box never deals new ones by itself)
    await page.locator('#ask-band .fc-q').first().hover(); const held = (await look()).cards.join('|'); await page.waitForTimeout(w === 390 ? 9000 : 300); t((await look()).cards.join('|') === held, 'the cards moved under the pointer'); await page.mouse.move(2, 2);
    // Examples: five of them, four short steps each, one open at a time, Push to talk, Call and Book at the end; the tap writes an editable question and nothing is sent (Shane, Prompt 4B, Dec 28 2026)
    const ex = await page.evaluate(async () => { const b = document.querySelector('#ask-band'), plus = b.querySelector('.fc-plus'), wait = () => new Promise(r => setTimeout(r, 60)); plus.click(); await wait();
      const pills = [...b.querySelectorAll('.fc-ex button[aria-expanded]')], out = []; for (const p of pills) { p.click(); await wait(); const st = [...b.querySelectorAll('.fc-ex li')].filter(e => e.offsetParent), open = pills.filter(x => x.getAttribute('aria-expanded') === 'true').length, row = q => [...b.querySelectorAll('.fc-ex ' + q)].filter(e => e.offsetParent).length, talk = [row('[data-pt-go]'), row('a[href^="tel:"]:not([data-pt-go])'), row('a[href*="/book"]')].join('+'); out.push([p.innerText.trim(), st.length, open, talk]); }
      const over = document.documentElement.scrollWidth - document.documentElement.clientWidth, sent = b.querySelectorAll('.fc-turn').length, typed = b.querySelector('.fc-in').value; plus.click(); await wait(); return { out, over, sent, typed, shut: ![...b.querySelectorAll('.fc-ex')].some(e => e.offsetParent), dict: !!b.querySelector('.fc-dict') && !b.querySelector('.fc-dict').hidden, canHear: !!(window.SpeechRecognition || window.webkitSpeechRecognition) }; });
    t(ex.out.length === 5 && ex.out.every(x => x[1] === 4 && x[2] === 1 && x[3] === '1+1+1') && ex.sent === 0 && /^Will it work with /.test(ex.typed) && ex.over <= 0 && ex.shut, 'Examples: ' + JSON.stringify(ex));
    t(ex.out.map(x => x[0]).join('|') === D.ex.map(x => x.t || x.h || x[0]).join('|'), 'Examples do not carry this brand\'s five names: ' + ex.out.map(x => x[0]).join(' | '));
    const say = async q => { const n = await page.locator('#ask-band .fc-turn').count(); await page.fill('#ask-band .fc-in', q); await page.click('#ask-band .fc-ask'); await page.waitForFunction(x => { const e = document.querySelector('#ask-band .fc-turn:last-child'); return e && e.querySelector('.fc-aq').textContent === x && !e.querySelector('.is-wait'); }, q, { timeout: 6000 }).catch(() => {}); await page.waitForTimeout(150); return page.locator('#ask-band .fc-turn:last-child').evaluate(e => { const L = e.closest('.fc-log, .fc-live') || e.parentNode, box = L.getBoundingClientRect(); const v = [...e.querySelectorAll('.fc-acts a, .fc-acts button')]; return { a: e.querySelector('.fc-aa').textContent, doors: v.map(x => x.textContent.replace(/\s+/g, ' ').trim()), hrefs: v.concat([...e.querySelectorAll('a.fc-price')]).map(x => x.getAttribute('href') || ''), seen: v.every(x => { const r = x.getBoundingClientRect(); return r.bottom <= box.bottom + 1 && r.top >= box.top - 1; }) }; }); };
    let r = await say('Do I have to change my phone number?'); t(/^No — you keep your existing phone number/.test(r.a), 'the phone number answer: ' + r.a.slice(0, 80));
    r = await say('How do I book a Discovery Call?'); t(r.hrefs.some(x => /^\/book\/?$/.test(x)), 'a booking question shows no booking button'); t(r.seen, 'the booking button is out of view');
    r = await say('How much does it cost?'); t(/\$497\/month \+ talk time/.test(r.a) && !/per minute|cents/.test(r.a), 'the price answer: ' + r.a.slice(0, 80));
    t(r.hrefs.some(x => /#(start|pricing)$/.test(x)), 'the price answer does not lead to the price card: ' + r.hrefs.join(' | '));
    for (const [q2, rx] of [['What is Chirp?', /Chirp/], ['Can I put this on my website?', /website/i], [brand === 'aic' ? 'Can I change my rates?' : 'Can I change my prices?', /custom dashboard/i]].concat(brand === 'aic' ? [] : [['Can you call back my solar leads?', /said yes|say yes|ask(ed)? (you )?for (a|the) call|permission|agree/i]])) { r = await say(q2); t(rx.test(r.a), q2 + ' -> ' + r.a.slice(0, 120)); t(r.doors.some(x => /^Push to talk/.test(x)) && r.hrefs.some(x => /^\/book/.test(x)), q2 + ' shows no Push to talk and /book: ' + r.doors.join(' | ')); }
    r = await say('Would it suit a tiny quilt museum in Ohio?'); t(r.doors.some(x => /^Push to talk/.test(x)), 'an unsure answer shows no Push to talk: ' + r.doors.join(' | ')); t(r.seen, 'the Push to talk button is out of view');
    const was = await page.evaluate(() => window.__gum); t(was === 0 && calls === 0, 'a microphone or a call before the tap');
    await page.locator('#ask-band .fc-turn:last-child .fc-acts button').first().click(); await page.waitForTimeout(700);
    const up = await page.evaluate(() => ({ open: window.pushTalk && window.pushTalk.isOpen(), phase: window.pushTalk && window.pushTalk.phase(), gum: window.__gum }));
    t(up.open && up.gum === 1 && up.phase === 'fail', 'one tap opens the voice sheet; a microphone "no" shows the rescue card: ' + JSON.stringify(up));
    await page.evaluate(() => window.pushTalk.close());
    const z = await look(); t(z.sw <= 0, 'sideways scroll after the answers'); t(!errs.filter(e => !/_vercel|status of 404/.test(e)).length, 'console errors: ' + errs.join(' | '));
    await ctx.close();
  } }));
  await b.close();
}
servers.forEach(s => s.close());
if (calls) { fail++; console.log('  FAIL the call door was asked ' + calls + ' time(s) with the microphone off'); }
console.log(fail ? 'GATE FAIL · ' + fail + ' problem(s) in ' + checks + ' page checks' : 'GATE PASS · ' + checks + ' page checks · ' + engines.join(' + ') + ' · 360x800, 390x844, 1440x900 · 0 console errors · 0 sideways scroll');
process.exit(fail ? 1 : 0);
