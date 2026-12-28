// box008-live-gate.mjs · live gate for the six /preview-clean/ pages (BOX-008). Runs on the Left PC (C:\AI-HQ\left-runner).
// Stand-in data only. Every /api/ request is answered or refused inside the browser by this script,
// so nothing rings, texts or emails. One browser at a time. Pair: tools/box008-contact-sheet.mjs.
// node box008-live-gate.mjs <outDir>     env VIEWS=wk390,wk360,ch1440   ONLY=<label part>   LOAD_ONLY=1   PW_PROXY=http://host:port
// Since the Dec 21 2026 root swap it also covers the three live homepages (labels ava-root, aic-root, x-root).
// Staged check before a merge: LOCAL_AVA=<aivoiceagency clone> LOCAL_AIC=<aichauffeur clone> answers all three domains from the files on disk.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); const { chromium, webkit } = require('playwright');

const outDir = process.argv[2] || 'out/box008'; fs.mkdirSync(outDir, { recursive: true });
const A = 'https://aivoiceagency.ai', C = 'https://aichauffeur.ai', X = 'https://ai100x.ai';
const PAGES = [
  { label: 'ava-root', url: A + '/', home: true, root: true, brand: 'ava' },
  { label: 'aic-root', url: C + '/', home: true, root: true, brand: 'aic' },
  { label: 'x-root', url: X + '/', home: true, root: true, brand: 'ai100x' },
  { label: 'ava-home', url: A + '/preview-clean/', home: true, brand: 'ava' },
  { label: 'aic-home', url: C + '/preview-clean/', home: true, brand: 'aic' },
  { label: 'x-home', url: X + '/preview-clean/', home: true, brand: 'ai100x' },
  { label: 'ava-call', url: A + '/preview-clean/your-call/' },
  { label: 'aic-trip', url: C + '/preview-clean/trip/' },
  { label: 'x-plan', url: X + '/preview-clean/your-plan/' }];
const VIEWS = { wk390: [webkit, 390, 844], wk360: [webkit, 360, 800], ch1440: [chromium, 1440, 900], ch390: [chromium, 390, 844] };
const want = (process.env.VIEWS || 'wk390,wk360,ch1440').split(',');
const launchOpts = process.env.PW_PROXY ? { proxy: { server: process.env.PW_PROXY } } : {};
const BAD = /\b(handoff|hand-off|whisper|warm transfer|AI receptionist|sounds human|guaranteed|unlimited|speed-to-lead|API|locked in|sample call|appointment centers?)\b/i;
const lines = []; const fails = []; const report = [];
let V = '';
const ok = (name, cond, extra) => { const l = (cond ? 'PASS ' : 'FAIL ') + V + ' ' + name + (extra ? '  ' + extra : ''); lines.push(l); console.log(l); if (!cond) fails.push(V + ' ' + name); };
const words = s => (s.trim().match(/\S+/g) || []).filter(t => /[A-Za-z0-9]/.test(t)).length;

// Staged mode: the three domains are answered from the working copies, so a page can pass every check before it is live.
const LOCAL = process.env.LOCAL_AVA ? { 'aivoiceagency.ai': process.env.LOCAL_AVA, 'ai100x.ai': path.join(process.env.LOCAL_AVA, 'ai100x'), 'aichauffeur.ai': process.env.LOCAL_AIC || '' } : null;
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json' };
function fromDisk(route) {
  const u = new URL(route.request().url()), root = LOCAL[u.hostname.replace(/^www\./, '')];
  if (!root) return route.fulfill({ status: 200, contentType: 'application/javascript', body: '' });   // other hosts stay quiet in staged mode
  if (/^\/_vercel\//.test(u.pathname)) return route.fulfill({ status: 200, contentType: 'application/javascript', body: '' });
  const rel = decodeURIComponent(u.pathname); let file = path.join(root, rel);
  if (path.relative(root, file).startsWith('..')) return route.fulfill({ status: 404, body: '' });
  for (const t of [file, path.join(file, 'index.html'), file.replace(/\/$/, '') + '.html']) if (fs.existsSync(t) && fs.statSync(t).isFile()) { const x = path.extname(t); const body = fs.readFileSync(t); const rg = /bytes=(\d+)-(\d*)/.exec(route.request().headers().range || '');
    if (rg) { const a = +rg[1], b = rg[2] ? Math.min(+rg[2], body.length - 1) : body.length - 1; return route.fulfill({ status: 206, headers: { 'content-type': MIME[x] || 'application/octet-stream', 'accept-ranges': 'bytes', 'content-range': `bytes ${a}-${b}/${body.length}` }, body: body.subarray(a, b + 1) }); }
    return route.fulfill({ status: 200, headers: { 'content-type': MIME[x] || 'application/octet-stream', 'accept-ranges': 'bytes' }, body }); }
  return route.fulfill({ status: 404, contentType: 'text/plain', body: 'not found on disk: ' + rel });
}

async function open(browser, w, h, mock) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const st = { errs: [], bad: [], blocked: [], maps: [], onload: [], pulse: 0 };
  if (LOCAL) await ctx.route(() => true, fromDisk);
  await ctx.route(u => /\/api\//.test(u.pathname), route => {
    const rq = route.request();
    if (/\/api\/callback/.test(new URL(rq.url()).pathname)) return mock(route, rq, st);
    if (/visit|pulse|analytics/i.test(rq.url())) { st.pulse++; return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' }, body: '' }); }   // the visit counter on the live homepages gets a quiet stand-in answer
    st.blocked.push(rq.method() + ' ' + rq.url().slice(0, 100)); return route.abort();
  });
  const p = await ctx.newPage();
  p.on('console', m => { if (m.type() === 'error') st.errs.push(m.text().slice(0, 160)); });
  p.on('pageerror', e => st.errs.push('PAGEERR ' + String(e).slice(0, 160)));
  p.on('response', r => { if (r.status() >= 400 && !/\/api\/callback/.test(r.url())) st.bad.push(r.status() + ' ' + r.url().slice(0, 120)); });
  p.on('requestfailed', q => { const f = (q.failure() || {}).errorText || ''; if (q.resourceType() === 'media' || /\/api\/callback/.test(q.url())) return; st.bad.push('FAILED ' + q.url().slice(0, 110) + ' ' + f); });
  p.on('request', q => { if (/(maps|places|routes|addressvalidation|solar)\.googleapis\.com|maps\.google\.com|maps\.gstatic\.com/.test(q.url())) st.maps.push(q.url().slice(0, 90)); });
  return { ctx, p, st };
}

const CONTRAST = () => {
  document.querySelectorAll('.tm-drawer').forEach(d => { d.hidden = false; const w = d.closest('.tm-pills > details'); if (w) { w.removeAttribute('name'); w.open = true; } }); // BOX-024B: homepage drawers are native details
  const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const a = m[1].split(/[,\s\/]+/).filter(Boolean).map(Number); return { r: a[0], g: a[1], b: a[2], a: a.length > 3 ? a[3] : 1 }; };
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const cr = (x, y) => { const a = lum(x), b2 = lum(y); return (Math.max(a, b2) + 0.05) / (Math.min(a, b2) + 0.05); };
  const over = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 });
  const bgOf = el => { const stack = []; for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0) { stack.push(c); if (c.a === 1) break; } }
    let base = { r: 255, g: 255, b: 255, a: 1 }; for (let i = stack.length - 1; i >= 0; i--) base = over(stack[i], base); return base; };
  const vis = el => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05; };
  const text = []; const edge = []; const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const seen = new Set();
  while (tw.nextNode()) { const n = tw.currentNode; if (!/[A-Za-z0-9]/.test(n.nodeValue)) continue; const el = n.parentElement; if (!el || seen.has(el) || !vis(el)) continue;
    seen.add(el); const s = getComputedStyle(el); const fg0 = parse(s.color); if (!fg0) continue; const bg = bgOf(el); const fg = fg0.a < 1 ? over(fg0, bg) : fg0;
    text.push({ r: +cr(fg, bg).toFixed(2), t: n.nodeValue.trim().slice(0, 30), cls: (el.className || el.tagName).toString().slice(0, 28) }); }
  document.querySelectorAll('body *').forEach(el => { if (!vis(el)) return; const s = getComputedStyle(el);
    for (const side of ['Top', 'Bottom', 'Left', 'Right']) { const w = parseFloat(s['border' + side + 'Width']); if (w < 1.5 || s['border' + side + 'Style'] === 'none') continue; const c0 = parse(s['border' + side + 'Color']); if (!c0 || c0.a === 0) continue;
      const outside = el.parentElement ? bgOf(el.parentElement) : { r: 255, g: 255, b: 255, a: 1 }; const inside = bgOf(el); const c = c0.a < 1 ? over(c0, outside) : c0;
      edge.push({ r: +Math.max(cr(c, outside), cr(c, inside)).toFixed(2), cls: (el.className || el.tagName).toString().slice(0, 28) }); break; } });
  const body = text.filter(x => !/skip|btn/.test(x.cls)).sort((a, b2) => a.r - b2.r); const btn = text.filter(x => /btn/.test(x.cls)).sort((a, b2) => a.r - b2.r); edge.sort((a, b2) => a.r - b2.r);
  return { nText: text.length, body: body[0] || null, btn: btn[0] || null, nEdge: edge.length, edge: edge[0] || null, usd250open: (document.body.innerText.match(/\$250/g) || []).length };
};

const METRICS = () => {
  const de = document.documentElement; const count = s => (s || '').split(/\s+/).filter(t => /[A-Za-z0-9]/.test(t)).length;
  const bandWords = root => { let n = 0; const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let t;
    while ((t = tw.nextNode())) { const el = t.parentElement; if (!el || el.closest('.vh,.sr,.cbi-hp,script,style,template,svg,select,textarea,audio,noscript,[hidden]')) continue;
      let shown = true; for (let q = el; q && q !== root.parentElement; q = q.parentElement) { const c = getComputedStyle(q); if (c.display === 'none' || c.visibility === 'hidden') { shown = false; break; } if (q.tagName === 'DETAILS' && !q.open && !el.closest('summary')) { shown = false; break; } }
      if (shown) n += count(t.nodeValue); } return n; };
  const bands = [...document.querySelectorAll('section.band')].map(s => ({ id: s.id, h: Math.round(s.getBoundingClientRect().height), words: bandWords(s) }));
  const small = [...document.querySelectorAll('a,button,[role=slider],summary,input')].filter(n => { const r = n.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.height < 43.5 && !n.closest('.cf p,.fine,.tm-drawer p,.tm-drawer li,.nap,.legal'); }).map(n => (n.className || n.tagName) + ':' + Math.round(n.getBoundingClientRect().height) + ':' + (n.textContent || '').trim().slice(0, 20));
  const over = [...document.querySelectorAll('body *')].filter(n => { const r = n.getBoundingClientRect(); return r.width > 0 && (r.right > de.clientWidth + 1 || r.left < -1) && getComputedStyle(n).position !== 'fixed' && !n.closest('.scroll'); }).slice(0, 5).map(n => (n.className || n.tagName).toString().slice(0, 30));
  const t = document.body.innerText; const ld = [...document.querySelectorAll('script[type="application/ld+json"]')].map(s => s.textContent).join(' '); const mr = document.querySelector('meta[name=robots]');
  return { sw: de.scrollWidth, cw: de.clientWidth, bands, small: small.slice(0, 8), over, video: document.querySelectorAll('video').length,
    maps: document.querySelectorAll('[class*=map],[id*=map],gmp-map,iframe').length, mapWords: /Is the Caller in Your Area|Source: Google Maps|Live Call Map|Type your business name/i.test(t) ? 1 : 0,
    cb: [...document.querySelectorAll('button,a')].filter(n => /Call My Phone in 5 Seconds/.test(n.textContent) && n.offsetParent).length,
    usd250: (t.match(/\$250/g) || []).length, h1n: document.querySelectorAll('h1').length, h1: (document.querySelector('h1') || {}).innerText || '', metaRobots: mr ? mr.content : '',
    lastName: /handel/i.test(t) || /handel/i.test(ld) ? 1 : 0, hours: /1:00\s*PM\s*.\s*7:00\s*PM|1\s*.\s*7\s*PM\s*CT/i.test(t) ? 1 : 0, person: /"@type"\s*:\s*"Person"/.test(ld) ? 1 : 0, offer: /\$497\/month \+ talk time/.test(t) ? 1 : 0 };
};

const ANIM = async () => { const out = []; const H = innerHeight, total = document.documentElement.scrollHeight;
  for (let y = 0; y < total; y += Math.round(H * 0.8)) { scrollTo(0, y); await new Promise(r => setTimeout(r, 350));
    const inf = document.getAnimations().filter(a => a.playState === 'running').filter(a => { const el = a.effect && a.effect.target; if (!el) return false; const b = el.getBoundingClientRect(); return b.bottom > 0 && b.top < H && b.width > 0; }).filter(a => { try { return a.effect.getComputedTiming().iterations === Infinity; } catch (e) { return false; } });
    out.push({ n: inf.length, names: [...new Set(inf.map(a => a.animationName || 'x'))].join(',') }); } scrollTo(0, 0); return out; };

async function loadPass(browser, v, w, h, pg) {
  const { ctx, p, st } = await open(browser, w, h, (route, rq, s) => { s.onload.push(rq.method()); return route.fulfill({ status: 410, contentType: 'application/json', body: '{"ok":false}' }); });
  let status = 0, robots = '';
  try { const resp = await p.goto(pg.url, { waitUntil: 'load', timeout: 45000 }); status = resp.status(); robots = (await resp.allHeaders())['x-robots-tag'] || ''; } catch (e) { st.errs.push('GOTO ' + String(e).slice(0, 120)); }
  await p.waitForTimeout(1200);
  await p.screenshot({ path: path.join(outDir, `${pg.label}-${v}-fold.png`) });
  await p.screenshot({ path: path.join(outDir, `${pg.label}-${v}-full.png`), fullPage: true });
  const m = await p.evaluate(METRICS).catch(e => ({ err: String(e).slice(0, 120), bands: [], small: [], over: [] }));
  const anim = await p.evaluate(ANIM).catch(() => []);
  const c = await p.evaluate(CONTRAST).catch(e => ({ err: String(e).slice(0, 120) }));
  const maxInf = Math.max(0, ...anim.map(a => a.n));
  const T = pg.label;
  ok(`${T} HTTP 200`, status === 200, String(status));
  if (pg.root) ok(`${T} open to search`, !/noindex/.test(robots) && !/noindex/.test(m.metaRobots || ''), robots + ' | ' + m.metaRobots);
  else ok(`${T} noindex header and tag`, (!!LOCAL || /noindex/.test(robots)) && /noindex/.test(m.metaRobots || ''), robots + ' | ' + m.metaRobots);
  ok(`${T} 0 console or page errors`, st.errs.length === 0, st.errs.slice(0, 3).join(' ; '));
  ok(`${T} 0 failed files`, st.bad.length === 0, st.bad.slice(0, 3).join(' ; '));
  ok(`${T} 0 sideways scroll`, m.sw <= m.cw && m.over.length === 0, `${m.sw}/${m.cw} ${m.over.join(',')}`);
  ok(`${T} 0 map widgets, 0 map words, 0 map requests`, m.maps === 0 && m.mapWords === 0 && st.maps.length === 0, `${m.maps}/${m.mapWords}/${st.maps.length}`);
  ok(`${T} callback buttons`, m.cb === (pg.home ? 1 : 0), String(m.cb));
  ok(`${T} 0 video tags`, m.video === 0);
  ok(`${T} 0 "$250" (drawers shut and open)`, m.usd250 === 0 && c.usd250open === 0, `${m.usd250}/${c.usd250open}`);
  ok(`${T} offer line shows`, m.offer === 1);
  ok(`${T} one H1`, m.h1n === 1, (m.h1 || '').replace(/\n/g, ' | ').slice(0, 70));
  ok(`${T} every band under 60 words`, m.bands.length === (pg.home ? 4 : 3) && m.bands.every(b => b.words < 60), m.bands.map(b => b.id + ':' + b.words + 'w/' + b.h + 'px').join(' '));
  if (w <= 400) ok(`${T} first band 680px or less`, !!m.bands[0] && m.bands[0].h <= 680, m.bands[0] ? m.bands[0].h + 'px' : '');
  ok(`${T} tap targets 44px or more`, m.small.length === 0, m.small.join(' ; '));
  ok(`${T} privacy: 0 last name, 0 hours text, 0 Person`, !m.lastName && !m.hours && !m.person);
  ok(`${T} body contrast 7.0 or better`, !!c.body && c.body.r >= 7.0, c.body ? `${c.body.r} (${c.body.cls}: ${c.body.t}) of ${c.nText}` : c.err);
  ok(`${T} button label contrast 4.5 or better`, !c.btn || c.btn.r >= 4.5, c.btn ? `${c.btn.r} (${c.btn.t})` : 'none');
  ok(`${T} outline contrast 3.5 or better`, !!c.edge && c.edge.r >= 3.5, c.edge ? `${c.edge.r} (${c.edge.cls}) of ${c.nEdge}` : c.err);
  ok(`${T} still canvas: 2 or fewer loops in view`, maxInf <= 2, `max ${maxInf} ${[...new Set(anim.map(a => a.names).filter(Boolean))].join('|')}`);
  ok(`${T} 0 callback requests on load, 0 other requests to our functions`, st.onload.length === 0 && st.blocked.length === 0, st.onload.concat(st.blocked).join(','));
  report.push({ view: v, label: pg.label, url: pg.url, status, robots, m, contrast: c, maxInf, errs: st.errs, bad: st.bad });
  await ctx.close();
}

async function homePass(browser, w, h, pg) {
  // ring: a verified ring, then connected. wait: no ring reported. slow: our own request takes 7 s to answer. gone: the status check stops with 410.
  for (const scen of ['ring', 'wait', 'slow', 'gone']) {
    let posts = 0, polls = 0, postBody = null; const brand = pg.brand;
    const { ctx, p, st } = await open(browser, w, h, async (route, rq) => {
      if (rq.method() === 'POST') { posts++; if (scen === 'slow') await new Promise(r => setTimeout(r, 7000)); try { postBody = JSON.parse(rq.postData() || '{}'); } catch (e) { postBody = {}; } return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, mode: 'queued', phone: '(414) 555-0100', ring_in: 5, from: brand === 'aic' ? '(414) 775-0019' : '(414) 240-8930', msg: 'Your call is on its way.', poll_ms: 1000, status: 'standin-status-token', ctx: 'standin-ctx-token' }) }); }
      if (rq.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST,OPTIONS', 'access-control-allow-headers': 'content-type' }, body: '' });
      if (/[?&]status=/.test(rq.url())) { polls++; if (scen === 'gone') return route.fulfill({ status: 410, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":false}' }); const s2 = scen === 'wait' ? { state: 'dialing', verified: false } : polls <= 1 ? { state: 'dialing', verified: false } : polls <= 3 ? { state: 'ringing', verified: true } : { state: 'connected', verified: true }; return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, age_ms: polls * 1000, ...s2 }) }); }
      return route.fulfill({ status: 410, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":false}' });
    });
    const T = `${pg.label}/${scen}`;
    try {
      await p.goto(pg.url + '?utm_source=proof&utm_medium=box008&utm_campaign=standin', { waitUntil: 'load', timeout: 45000 }); await p.waitForTimeout(600);
      const ready = await p.evaluate(() => !!document.querySelector('script[src*="clean-2027.js"]') && performance.getEntriesByType('resource').some(e => /clean-2027\.js/.test(e.name) && e.responseEnd > 0));
      ok(`${T} page script loaded`, ready && st.bad.length === 0, st.bad.slice(0, 2).join(' ; '));
      if (scen === 'ring') {
        const chips = await p.$$('.hero [data-chips] .chip'); const chipWords = []; const seen = new Set();
        for (const c of chips) { await c.click(); await p.waitForTimeout(150); const s3 = await p.evaluate(() => { const band = document.querySelector('.cb.first'); const vis = n => { if (n.nodeType === 3) return n.textContent; if (n.nodeType !== 1) return ''; const cs = getComputedStyle(n); if (n.hidden || cs.display === 'none' || cs.visibility === 'hidden' || /^(SCRIPT|STYLE|TEMPLATE|SVG|svg|AUDIO|NOSCRIPT)$/.test(n.tagName)) return ''; return [...n.childNodes].map(vis).join(' '); }; return { text: vis(band).replace(/\s+/g, ' ').trim(), k: [...band.querySelectorAll('[data-k]')].map(n => n.textContent.trim()).join('|'), pressed: band.querySelectorAll('.chip[aria-pressed=true]').length }; }); chipWords.push(words(s3.text)); seen.add(s3.k); ok(`${T} one chip pressed`, s3.pressed === 1); }
        // BOX-021 (Dec 22 2026): visitors stay on the site they landed on
        const stay = await p.evaluate(() => { const site = h => (h.replace(/^www\./, '').match(/^(aivoiceagency|aichauffeur|ai100x)\.ai$/) || [])[1]; const here = site(location.hostname);
          return { irun: /I run\s*(…|\.\.\.)/.test(document.body.innerText) || !!document.querySelector('.irun'), cards: document.querySelectorAll('footer .brands,.f360-brands').length,
            sister: [...document.querySelectorAll('a[href]')].filter(n => { const u = new URL(n.href, location); return site(u.hostname) && site(u.hostname) !== here && !/^\/book\/?$/.test(u.pathname); }).map(n => n.href),
            fam: [...document.querySelectorAll('footer')].pop()?.querySelectorAll('.fam').length, video: document.querySelectorAll('video').length }; });
        ok(`${T} no "I run" row`, !stay.irun); ok(`${T} no cross-brand cards`, stay.cards === 0); ok(`${T} no links to a sister site`, stay.sister.length === 0, stay.sister.slice(0, 2).join(' '));
        ok(`${T} one plain family line`, stay.fam === 1); ok(`${T} no video on the page by default`, stay.video === 0);
        ok(`${T} chips change the words`, seen.size === chips.length && (chips.length === 3 || chips.length === 0), `${seen.size} states`);
        ok(`${T} first band under 60 words on every chip`, chipWords.every(n => n < 60), chipWords.join('/'));
        const pills = await p.$$('.tm-pills > details > summary'); let maxSW = 0, multi = 0, opened = 0; const badWords = [];
        for (const pl of pills) { await pl.scrollIntoViewIfNeeded(); await pl.click(); await p.waitForTimeout(150); const r = await pl.evaluate(sm => { const d = sm.parentElement, dr = d.querySelector('.tm-drawer'), band = d.closest('.cb'); return { open: d.open && dr.getBoundingClientRect().height > 60 && (dr.innerText.match(/\S+/g) || []).length >= 10, openInBand: band.querySelectorAll('.tm-pills > details[open]').length, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, text: dr.innerText }; }); if (r.open) opened++; if (r.openInBand > 1) multi++; maxSW = Math.max(maxSW, r.sw - r.cw); const mm = r.text.match(BAD); if (mm) badWords.push(mm[0]); if (/\$250/.test(r.text)) badWords.push('$250'); }
        ok(`${T} every drawer opens`, opened === pills.length && pills.length >= 6, `${opened}/${pills.length}`);
        ok(`${T} one drawer open per band`, multi === 0); { const c = await p.evaluate(() => { const h = document.querySelector('main').textContent.split(/\s+/).filter(x => /[A-Za-z0-9]/.test(x)).length; const a = document.querySelector('#d-short'); return { h, cap: a ? a.textContent.split(/\s+/).filter(x => /[A-Za-z0-9]/.test(x)).length : 0, tel: !!(a && a.querySelector('a[href^="tel:"]')), table: document.querySelectorAll('main table').length }; }); ok(`${T} 450+ words in the page source, short answer with a phone link, a compare table`, c.h >= 450 && c.cap >= 45 && c.cap <= 60 && c.tel && c.table >= 1, JSON.stringify(c)); } ok(`${T} no sideways scroll with drawers open`, maxSW <= 0, 'extra ' + maxSW); ok(`${T} drawer words clean`, badWords.length === 0, badWords.join(','));
        await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(200);
      }
      const count = () => p.evaluate(() => [...document.querySelectorAll('button,a,input[type=submit]')].filter(n => /Call My Phone/.test(n.textContent) && n.offsetParent).map(n => n.textContent.trim()));
      const before = await count(); ok(`${T} one callback button before the tap`, before.length === 1 && before[0] === 'Call My Phone in 5 Seconds', JSON.stringify(before));
      await p.click('[data-cb]'); await p.waitForTimeout(250);
      const form = await p.evaluate(() => { const f = document.querySelector('form.cbf'); if (!f) return null; return { tel: f.querySelectorAll('input[type=tel]').length, boxes: [...f.querySelectorAll('input[type=checkbox]')].map(i => i.name + ':' + i.checked), submits: f.querySelectorAll('button[type=submit]').length, label: !!f.querySelector('label[for]'), text: f.innerText.replace(/\s+/g, ' ') }; });
      const mid = await count();
      ok(`${T} morphs in place to one form`, !!form && form.tel === 1 && form.submits === 1 && form.label, form ? form.boxes.join(',') : 'no form');
      ok(`${T} two consent boxes, both unticked`, !!form && form.boxes.join(',') === 'consent_call:false,consent_followup:false');
      ok(`${T} never two callback buttons`, mid.length === 1, JSON.stringify(mid));
      ok(`${T} consent words`, !!form && /one automated AI phone agent demo call/.test(form.text) && /up to 2 follow-up texts or emails/.test(form.text) && /Reply STOP/.test(form.text));
      const SELLER = { ava: 'AI Voice Agency', aic: 'AI Chauffeur', ai100x: 'AI100X' }[brand], NUM = brand === 'aic' ? '(414) 775-0019' : '(414) 240-8930';
      ok(`${T} first box names the seller and the callback number`, !!form && form.text.includes(SELLER + ' may place one automated AI phone agent demo call') && form.text.includes('from ' + NUM), form ? form.text.slice(0, 200) : '');
      ok(`${T} second box says Reply STOP to opt out`, !!form && /Reply STOP to opt out/.test(form.text));
      await p.screenshot({ path: path.join(outDir, `${pg.label}-${V}-form.png`) });
      await p.click('form.cbf button[type=submit]'); await p.waitForTimeout(200);
      ok(`${T} no request without a number`, posts === 0 && await p.isVisible('.cb-err'));
      await p.fill('form.cbf input[type=tel]', '414-555-0100'); await p.click('form.cbf button[type=submit]'); await p.waitForTimeout(200);
      ok(`${T} no request without the first box`, posts === 0);
      await p.check('form.cbf input[name=consent_call]'); const t0 = Date.now(); await p.click('form.cbf button[type=submit]');
      await p.waitForSelector('.cbs', { timeout: 5000 });
      const s0 = await p.evaluate(() => [...document.querySelectorAll('.cbs-steps li')].map(li => li.textContent + ':' + li.className).join(' '));
      ok(`${T} status starts at Call Requested`, /^Call Requested:(now|done) Dialing:(now)? Ringing: Connected:$/.test(s0), s0);
      ok(`${T} zero callback buttons while status shows`, (await count()).length === 0);
      if (scen === 'ring') {
        await p.waitForFunction(() => /Ringing:(now|done)/.test([...document.querySelectorAll('.cbs-steps li')].map(li => li.textContent + ':' + li.className).join(' ')), null, { timeout: 12000 });
        ok(`${T} Ringing shows only after a verified report`, polls >= 2, 'polls ' + polls);
        await p.waitForFunction(() => /Connected\./.test(document.querySelector('.cbs-line').textContent), null, { timeout: 12000 });
        const s2 = await p.evaluate(() => ({ steps: [...document.querySelectorAll('.cbs-steps li')].map(li => li.className).join(','), still: /Still waiting/.test(document.querySelector('.cbs').innerText) }));
        ok(`${T} ends Connected with no waiting button`, s2.steps === 'done,done,done,done' && !s2.still, s2.steps);
        await p.screenshot({ path: path.join(outDir, `${pg.label}-${V}-connected.png`) });
        ok(`${T} tap memory sent`, !!postBody && !!postBody.ctx && postBody.ctx.brand === brand && typeof postBody.ctx.selected_chip === 'string' && postBody.ctx.selected_chip.length > 0 && !!postBody.ctx.utm && postBody.ctx.utm.source === 'proof', JSON.stringify(postBody && postBody.ctx));
        ok(`${T} consent flags sent`, !!postBody && postBody.consent === true && postBody.consent_followup === false && postBody.ms >= 1200, 'ms ' + (postBody && postBody.ms));
        const rcp = postBody && postBody.consent_receipt;
        ok(`${T} consent receipt sent with time, seller, number and both wordings`, !!rcp && /^\d{4}-\d\d-\d\dT/.test(rcp.at) && rcp.seller === SELLER && rcp.callback_number === NUM && String(rcp.call_text).includes(SELLER) && String(rcp.call_text).includes(NUM) && /Reply STOP to opt out/.test(rcp.followup_text) && rcp.followup === false && rcp.page === pg.url, JSON.stringify(rcp));
      } else {
        await p.waitForFunction(() => /Still waiting\? Tap to Call Live/.test(document.querySelector('.cbs').innerText), null, { timeout: 12000 });
        const at = Date.now() - t0; const s4 = await p.evaluate(() => ({ steps: [...document.querySelectorAll('.cbs-steps li')].map(li => li.textContent + ':' + li.className).join(' '), href: document.querySelector('.cbs a.btn').getAttribute('href') }));
        ok(`${T} Still waiting shows near 5.0 s from the tap`, at >= 4800 && at <= 6500, at + ' ms'); ok(`${T} no pretend ringing`, (scen === 'slow' ? /Call Requested:now Dialing: Ringing: Connected:$/ : /Dialing:now Ringing: Connected:$/).test(s4.steps), s4.steps); ok(`${T} waiting button dials the live line`, /^tel:\+1414(2408930|7750019)$/.test(s4.href), s4.href);
        await p.screenshot({ path: path.join(outDir, `${pg.label}-${V}-waiting.png`) });
        if (scen === 'slow') { await p.waitForFunction(() => /Dialing:now/.test([...document.querySelectorAll('.cbs-steps li')].map(li => li.textContent + ':' + li.className).join(' ')), null, { timeout: 7000 }).catch(() => {});
          const s5 = await p.evaluate(() => ({ steps: [...document.querySelectorAll('.cbs-steps li')].map(li => li.textContent + ':' + li.className).join(' '), live: [...document.querySelectorAll('.cbs a')].filter(a => /^tel:/.test(a.getAttribute('href') || '')).length }));
          ok(`${T} moves to Dialing when our answer lands, one waiting button`, /Dialing:now/.test(s5.steps) && s5.live === 1, s5.steps + ' | ' + s5.live + ' | ' + (Date.now() - t0) + ' ms'); }
        else await p.waitForTimeout(2500);
        if (scen === 'gone') ok(`${T} status checks stop after 410`, polls === 1, 'polls ' + polls);
      }
      ok(`${T} exactly one call request, answered by the stand-in`, posts === 1, 'posts ' + posts);
      const errs = scen === 'gone' ? st.errs.filter(e => !/410/.test(e)) : st.errs;   // the 410 itself is the case under test
      ok(`${T} 0 console errors`, errs.length === 0, errs.slice(0, 3).join(' ; ')); ok(`${T} 0 failed files`, st.bad.length === 0, st.bad.slice(0, 3).join(' ; '));
    } catch (e) { ok(`${T} ran to the end`, false, String(e).slice(0, 200)); }
    await ctx.close();
  }
}

async function closerPass(browser, w, h, pg) {
  for (const mode of ['open', 'booked']) {
    const { ctx, p, st } = await open(browser, w, h, route => route.fulfill({ status: 410, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":false}' }));
    const T = `${pg.label}/${mode}`;
    try {
      await p.goto(pg.url + (mode === 'booked' ? '?booked=1' : ''), { waitUntil: 'load', timeout: 45000 }); await p.waitForTimeout(1200);
      const s = await p.evaluate(() => { const q = x => document.querySelector(x); const t = x => (q(x) ? q(x).innerText.replace(/\s+/g, ' ').trim() : ''); const a = q('audio'); return { time: t('.cp-time') || t('.cp [data-time]') || (q('.cp') ? q('.cp').innerText.replace(/\s+/g, ' ') : ''), preload: a && a.getAttribute('preload'), dur: a ? a.duration : null, asked: t('[data-pc=asked]'), did: t('[data-pc=did]'), next: t('[data-pc=next]'), moves: [...document.querySelectorAll('[data-pc=move]')].length, bands: document.querySelectorAll('section.cb').length, maps: document.querySelectorAll('[class*=map],[id*=map],iframe,gmp-map').length, forms: document.querySelectorAll('form').length, hl: /Call Highlights/i.test(document.body.innerText), generic: /Every word you said is saved/i.test(document.body.innerText), sbUp: q('[data-sb]').classList.contains('up'), book: [...document.querySelectorAll('[data-pc=book]')].map(x => x.textContent.trim()) }; });
      ok(`${T} three bands, no map, no form, no highlights block`, s.bands === 3 && s.maps === 0 && s.forms === 0 && !s.hl, `${s.bands} bands`);
      ok(`${T} real length shows at once`, /0:00 \/ \d:\d\d/.test(s.time) && !/--/.test(s.time) && s.preload === 'metadata', s.time.slice(0, 40) + ' | audio.duration ' + s.dur);
      ok(`${T} three bubbles from the call summary`, s.asked.length > 8 && s.did.length > 8 && s.next.length > 8 && !s.generic, [s.asked, s.did, s.next].join(' | ').slice(0, 160));
      ok(`${T} three setup moves`, s.moves === 3);
      ok(`${T} sticky bar hidden at the top`, s.sbUp === false);
      await p.evaluate(() => scrollTo(0, 320)); await p.waitForTimeout(700);
      const sb = await p.evaluate(() => { const n = document.querySelector('[data-sb]'); const cs = getComputedStyle(n); const a = n.querySelector('a'); const r = a.getBoundingClientRect(); return { up: n.classList.contains('up'), pos: cs.position, blur: cs.backdropFilter || cs.webkitBackdropFilter || '', text: a.textContent.trim(), h: Math.round(r.height), href: a.getAttribute('href') }; });
      ok(`${T} frosted sticky booking bar while scrolling`, sb.up && sb.pos === 'fixed' && /blur/.test(sb.blur) && sb.h >= 48, JSON.stringify(sb));
      await p.screenshot({ path: path.join(outDir, `${pg.label}-${V}-${mode}-bar.png`) });
      if (mode === 'booked') { ok(`${T} bar flips to booked words`, sb.text === 'Discovery Call Booked \u00b7 View or Change Time', sb.text); ok(`${T} closer button flips too`, s.book.length > 0 && s.book.every(x => /Discovery Call Booked/.test(x)), s.book.join(' | ')); ok(`${T} next step says booked`, /booked/i.test(s.next), s.next.slice(0, 80)); }
      else { ok(`${T} bar says book`, sb.text === 'Book Your 20-Minute Discovery Call', sb.text); ok(`${T} book link carries brand`, /\/book\/?\?brand=(ava|aic|ai100x)/.test(sb.href), sb.href); }
      const pills = await p.$$('.tm-pills button[aria-controls]'); let opened = 0, maxSW = 0;
      for (const pl of pills) { await pl.scrollIntoViewIfNeeded(); await pl.click(); await p.waitForTimeout(200); const r = await p.evaluate(id => { const dr = document.getElementById(id); return { open: !dr.hidden, sw: document.documentElement.scrollWidth - document.documentElement.clientWidth, len: dr.innerText.trim().length }; }, await pl.getAttribute('aria-controls')); if (r.open && r.len > 40) opened++; maxSW = Math.max(maxSW, r.sw); }
      const wantPills = /trip/.test(pg.label) ? 3 : 2;   // the trip page also has See Trip Details
      ok(`${T} transcript, connects and trip details drawers open`, opened === wantPills && pills.length === wantPills, `${opened}/${pills.length}`); ok(`${T} no sideways scroll with drawers open`, maxSW <= 0);
      ok(`${T} 0 console errors`, st.errs.length === 0, st.errs.slice(0, 3).join(' ; ')); ok(`${T} 0 failed files`, st.bad.length === 0, st.bad.slice(0, 3).join(' ; '));
    } catch (e) { ok(`${T} ran to the end`, false, String(e).slice(0, 200)); }
    await ctx.close();
  }
}

const only = process.env.ONLY || '';
for (const v of want) {
  const [eng, w, h] = VIEWS[v]; V = v; const t0 = Date.now();
  const browser = await eng.launch(launchOpts);
  console.log(`== ${v} ${eng.name()} ${browser.version()} ${w}x${h}`);
  for (const pg of PAGES) { if (only && !pg.label.includes(only)) continue; await loadPass(browser, v, w, h, pg); }
  if (!process.env.LOAD_ONLY) for (const pg of PAGES) { if (only && !pg.label.includes(only)) continue; if (pg.home) await homePass(browser, w, h, pg); else await closerPass(browser, w, h, pg); }
  await browser.close();
  const mine = lines.filter(l => l.slice(5).startsWith(v + ' ')); const bad = mine.filter(l => l.startsWith('FAIL'));
  console.log(`== ${v} done in ${Math.round((Date.now() - t0) / 1000)} s: ${mine.length - bad.length}/${mine.length} pass`);
  fs.writeFileSync(path.join(outDir, `report-${v}.json`), JSON.stringify({ view: v, engine: eng.name(), when: new Date().toISOString(), pass: mine.length - bad.length, total: mine.length, fails: bad, lines: mine, pages: report.filter(r => r.view === v) }, null, 1));
}
console.log(fails.length ? `\nBOX-008 LIVE GATE: ${fails.length} FAIL\n` + fails.join('\n') : `\nBOX-008 LIVE GATE: ALL PASS (${lines.length} checks)`);
process.exit(fails.length ? 1 : 0);   // a failed check fails the run
