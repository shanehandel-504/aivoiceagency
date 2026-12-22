// node tools/box025-bare-closers-check.mjs [outDir] [--aic ../aichauffeur] [--live]   · browser check, $0
// The three text pages opened with no code: /your-call/ · ai100x.ai /your-plan/ · aichauffeur.ai /trip/
// They have to read as an open page with one labeled, scripted call. Never as some caller's own record.
// Without --live every request is answered from the two repo folders, so it runs before a merge.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import { spawnSync } from 'node:child_process';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), args = process.argv.slice(2), LIVE = args.includes('--live');
const at = args.indexOf('--aic'), AIC = path.resolve(at >= 0 ? args[at + 1] : path.join(ROOT, '../aichauffeur')), out = args.find((a, i) => !a.startsWith('--') && (at < 0 || i !== at + 1)) || '';
if (out) fs.mkdirSync(out, { recursive: true });
const J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')), WORDS = J('tools/calls_v5.json'), CALLS = J('audio/calls/calls.json');
const FOLDER = { 'aivoiceagency.ai': ROOT, 'ai100x.ai': path.join(ROOT, 'ai100x'), 'aichauffeur.ai': AIC };
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json' };
const PAGES = [
  { k: 'call', url: 'https://aivoiceagency.ai/your-call/', id: 'ava-v5-01-plumbing-leak', did: 'AVA', lead: 'Looking for your call? Tap your text link.', phone: '4142408930' },
  { k: 'plan', url: 'https://ai100x.ai/your-plan/', id: 'ai100x-v5-01-consented-ad-callback', did: 'AVA', lead: 'Looking for your plan? Tap your text link.', phone: '4142408930' },
  { k: 'trip', url: 'https://aichauffeur.ai/trip/', id: 'aic-v5-01-ohare-rate-sheet-sedan-sprinter', did: 'AI Chauffeur', lead: 'Looking for your trip? Tap your text link.', phone: '4147750019', trip: true }];
// the made-up callers the old pages showed, and the marks of a caller's own record
const OLD = /Dan Whitfield|Miller Plumbing|Rosa's Kitchen|Brightline|Mark Delaney|Corbel|Hinman|Is Ready|PREVIEW-|call_id|mp-data|Your Call Recording\b|Play Your Call|What You Asked For|Live Call Map|One team, three brands/;
let all = 0, bad = 0; const ok = (n, v, x) => { all++; if (!v) bad++; if (!v || process.env.ALL) console.log((v ? 'PASS ' : 'FAIL ') + n + (x === undefined ? '' : '  ' + x)); };

// the files are what the builder writes from the calls: a changed trip row, summary line or added name shows here
if (!LIVE) { const b = spawnSync('python3', [path.join(ROOT, 'tools/bare_closers.py'), '--aic', AIC], { encoding: 'utf8' }); ok('the three files match the builder', b.status === 0, (b.stdout + b.stderr + (b.error || '')).trim().replace(/\n/g, ' / ')); }
const browser = await chromium.launch();
for (const [w, h] of [[390, 844], [360, 800], [375, 667], [1440, 900]]) for (const pg of PAGES) {
  const V = `${w} ${pg.k} `, call = CALLS.find((c) => c.slug === pg.id), host = new URL(pg.url).hostname;
  const ctx = await browser.newContext({ viewport: { width: w, height: h } }), errs = [], sent = [];
  if (!LIVE) await ctx.route(() => true, (route) => {
    const u = new URL(route.request().url()), root = FOLDER[u.hostname]; if (!root) sent.push(u.hostname);
    const cors = { 'access-control-allow-origin': '*' };
    if (/^\/_vercel\//.test(u.pathname) || !root) return route.fulfill({ status: 200, headers: cors, contentType: 'application/javascript', body: '' });
    if (/^\/api\//.test(u.pathname)) return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '{}' });
    for (const f of [path.join(root, u.pathname), path.join(root, u.pathname, 'index.html')]) if (fs.existsSync(f) && fs.statSync(f).isFile()) return route.fulfill({ status: 200, headers: cors, contentType: MIME[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
    return route.fulfill({ status: 404, headers: cors, body: 'none' });
  });
  const p = await ctx.newPage(); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); }); p.on('pageerror', (x) => errs.push(String(x).slice(0, 160)));
  const res = await p.goto(pg.url + (w === 360 ? '?c=NOT-A-CODE' : ''), { waitUntil: 'load' }); await p.waitForTimeout(400);
  const html = await res.text();
  ok(V + 'opens, 200', res.status() === 200, res.status());
  ok(V + 'nothing of a caller\'s record in the file', !OLD.test(html), (html.match(OLD) || [''])[0]);
  const R = await p.evaluate(() => {
    const q = (s) => document.querySelector(s), see = (n) => !!n && n.getClientRects().length > 0 && getComputedStyle(n).visibility !== 'hidden', y = (n) => n ? Math.round(n.getBoundingClientRect().bottom) : 0;
    const rgb = (c) => (c.match(/[\d.]+/g) || []).map(Number), lum = (c) => { const v = c.slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const ground = (n) => { for (; n; n = n.parentElement) { const c = rgb(getComputedStyle(n).backgroundColor); if (c.length && (c.length < 4 || c[3] === 1)) return c; } return [255, 255, 255]; };
    const con = (n) => { const a = lum(rgb(getComputedStyle(n).color)), b = lum(ground(n)); return Math.round((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) * 100) / 100; };
    const text = [...document.querySelectorAll('main h1,main h2,main h3,main p,main dt,main dd,main li,main b,main span,footer p,footer a')].filter((n) => see(n) && [...n.childNodes].some((k) => k.nodeType === 3 && k.textContent.trim()));
    const low = text.map((n) => [con(n), n.textContent.trim().slice(0, 40)]).sort((a, b) => a[0] - b[0])[0], label = q('#top .ai-made'), box = q('#top .cp'), pill = q('#top .tm-pills'), bar = q('.sb');
    return { h1: [...document.querySelectorAll('h1')].map((n) => n.textContent.trim()).join('|'), lead: (q('h1 + .pc-lead') || {}).textContent, title: document.title, noindex: (q('meta[name=robots]') || {}).content, og: (q('meta[property="og:image"]') || {}).content, ogt: (q('meta[property="og:title"]') || {}).content,
      video: document.querySelectorAll('video,iframe,canvas,gmp-map,.gm-style,input,form').length, players: document.querySelectorAll('[data-call]').length, name: (q('.cp-t span') || {}).textContent, time: (q('.cp-time') || {}).textContent, src: [...document.querySelectorAll('.cp source')].map((s) => s.getAttribute('src')),
      label: label && see(label) ? label.textContent : '', order: !!box && !!label && !!pill && y(box) <= label.getBoundingClientRect().top + 1 && y(label) <= pill.getBoundingClientRect().top + 1,
      pillEnd: y(pill), barH: bar && getComputedStyle(bar).position === 'fixed' ? Math.round(bar.getBoundingClientRect().height) : 0, taps: [...document.querySelectorAll('#top button')].filter(see).map((b) => Math.round(Math.min(b.getBoundingClientRect().height, 99))), bubbles: [...document.querySelectorAll('#top .tm-b')].filter(see).map((n) => n.querySelector('b').textContent + ': ' + n.querySelector('span').textContent),
      closed: document.getElementById('d-tx').hidden, bands: [...document.querySelectorAll('section.band')].map((b) => (b.innerText.match(/\S+/g) || []).filter((t) => /[A-Za-z0-9]/.test(t)).length), moves: [...document.querySelectorAll('.kc')].filter(see).map((n) => n.textContent.trim()), low, left: Math.min(...text.map((n) => n.getBoundingClientRect().left)),
      links: [...document.querySelectorAll('a[href]')].map((a) => a.href), book: [...document.querySelectorAll('[data-pc="book"]')].map((a) => a.href), said: [...document.querySelectorAll('header,main,footer')].map((n) => n.textContent).join(' '), wide: document.documentElement.scrollWidth - innerWidth };
  });
  ok(V + 'one open headline, 0 names', R.h1 === 'Hear What Your Phone Can Sound Like.', R.h1);
  ok(V + 'line for a caller who lost the link', R.lead === pg.lead, R.lead);
  ok(V + 'tab and share title are open too', R.title === R.ogt && /^Hear What Your Phone Can Sound Like \| /.test(R.title), R.title);
  ok(V + 'still noindex', R.noindex === 'noindex, nofollow', R.noindex);
  if (!LIVE) ok(V + 'share picture is on disk', fs.existsSync(path.join(FOLDER[host], new URL(R.og).pathname)) && new URL(R.og).hostname === host, R.og);
  ok(V + '0 video, map, address box or form', R.video === 0, R.video);
  ok(V + 'one player, this site\'s own two files', R.players === 1 && R.src.length === 2 && R.src.every((s) => s.startsWith(`/audio/calls/${pg.id}.`)), R.src.join(' '));
  ok(V + 'real length on the player', R.time === `0:00 / ${Math.floor(Math.round(call.duration) / 60)}:${String(Math.round(call.duration) % 60).padStart(2, '0')}`, R.time);
  ok(V + 'the player names its call, not the label again', !!R.name && R.name !== R.label, R.name);
  ok(V + 'the label sits right under the player', R.label === WORDS.label && R.order, R.label);
  ok(V + 'player and pill end above the booking bar', w > 767 || R.pillEnd <= h - R.barH, `${R.pillEnd} of ${h} - ${R.barH}`);
  ok(V + 'buttons 48px or more', R.taps.length >= 2 && Math.min(...R.taps) >= 48, R.taps.join(' '));
  ok(V + 'three points about the call, not "you"', R.bubbles.length === 3 && R.bubbles[0].startsWith('What the Caller Asked For: ') && R.bubbles[1].startsWith(`What ${pg.did} Did: `) && R.bubbles[2] === 'What Happens Next: Book your Discovery Call.', R.bubbles.join(' / '));
  ok(V + 'words closed at first, each band under 60', R.closed && R.bands.length === 3 && R.bands.every((n) => n < 60), R.bands.join(' '));
  const wrote = [...html.matchAll(/<article class="kc"[^>]*>(.*?)<\/article>/g)].map((m) => m[1].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').trim());
  ok(V + 'three setup moves, the file and the screen say the same', R.moves.length === 3 && R.moves.join(' / ') === wrote.join(' / '), R.moves.join(' / ') + ' <> ' + wrote.join(' / '));
  ok(V + 'text contrast 5.2 or better', R.low[0] >= 5.2, R.low.join(' '));
  ok(V + 'text starts 16px in, 0 sideways scroll', R.left >= 16 && R.wide <= 0, `${R.left} / ${R.wide}`);
  ok(V + 'booking goes to this site, 0 codes', R.book.length === 2 && R.book.every((u) => new URL(u).hostname === host && /^\/book/.test(new URL(u).pathname) && !/call_id/.test(u)), R.book[0]);
  ok(V + '0 links to a sister site, one phone line', R.links.every((u) => u.startsWith('tel:') ? u.replace(/\D/g, '').endsWith(pg.phone) : new URL(u).hostname === host), R.links.filter((u) => !u.startsWith('tel:') && new URL(u).hostname !== host).join(' '));
  const SISTER = { call: /AI100X|AI Chauffeur/, plan: /AI Voice Agency|AI Chauffeur/, trip: /AI Voice Agency|AI100X|\bAVA\b|\bCRM\b/ }[pg.k];
  ok(V + 'one brand on the page, closed drawers too', R.said.length > 400 && !SISTER.test(R.said), (R.said.match(SISTER) || [''])[0]);
  if (out) await p.screenshot({ path: path.join(out, `${pg.k}-${w}.png`) });
  // the words
  await p.locator('button[aria-controls="d-tx"]').click();
  const T = await p.evaluate(() => ({ open: !document.getElementById('d-tx').hidden, rows: [...document.querySelectorAll('#d-tx .tx p')].map((n) => [n.firstChild.textContent, n.textContent.slice(n.firstChild.textContent.length)]), wide: document.documentElement.scrollWidth - innerWidth }));
  ok(V + 'pill opens every word of this call', T.open && T.rows.length === call.cues.length && T.rows.every((r, i) => r[1] === call.cues[i].text), T.rows.length + ' of ' + call.cues.length);
  ok(V + 'speakers are the caller and the agent, never "You"', T.rows.every((r, i) => call.cues[i].who === 'c' ? r[0] === 'Caller' : r[0].startsWith(pg.did)) && T.wide <= 0, [...new Set(T.rows.map((r) => r[0]))].join(' | '));
  if (out) await p.screenshot({ path: path.join(out, `${pg.k}-${w}-words.png`) });
  if (pg.trip) {
    await p.locator('button[aria-controls="d-trip"]').click();
    const D = await p.evaluate(() => ({ open: !document.getElementById('d-trip').hidden, tx: document.getElementById('d-tx').hidden, h: document.querySelector('#d-trip h3').textContent, rows: [...document.querySelectorAll('#d-trip dt')].map((x) => x.textContent + ' ' + x.nextElementSibling.textContent) }));
    ok(V + 'trip pill opens the trip from this call', D.open && D.tx && D.h === 'Trip Details From This Call' && D.rows.length === 7, D.rows.join(' / '));
    if (out) await p.screenshot({ path: path.join(out, `${pg.k}-${w}-trip.png`) });
  }
  // one tap plays it
  await p.locator('.cp-b').click(); await p.waitForTimeout(1200);
  const A = await p.evaluate(() => { const a = document.querySelector('.cp audio'); return { t: a.currentTime, src: a.currentSrc, err: a.error && a.error.code, d: a.duration }; });
  ok(V + 'one tap plays the call', A.t > 0.2 && !A.err && Math.abs(A.d - call.duration) < 0.6, JSON.stringify(A));
  ok(V + '0 console errors', !errs.length, errs.join(' | '));
  if (!LIVE) ok(V + '0 requests off our three sites (a map would show here)', !sent.length, [...new Set(sent)].join(' '));
  await ctx.close();
}
await browser.close();
console.log(`${all - bad} of ${all} checks pass`); process.exit(bad ? 1 : 0);
