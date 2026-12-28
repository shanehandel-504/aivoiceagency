// inner-pages-live-sweep.mjs · every page in the three live sitemaps, in a real browser. Runs on the Left PC (C:\AI-HQ\left-runner).
// Each page: HTTP 200, 0 console or page errors from our own files, 0 failed requests on our domains, 0 sideways scroll, 0 <video>,
// one H1, a title and a description, no noindex, a footer that names one brand and links to no sister site, 0 visible clock hours, 0 retired words,
// valid search data with 0 Person and 0 VideoObject, and the "Last updated" line where the file carries one.
// It only looks. The pinned bottom bar is hidden in the pictures only, so it does not sit mid-page. Every /api/ call and every outside host (maps, analytics, calendar) is answered inside the browser with an empty reply,
// so nothing rings, texts, stores a visit or counts against a Google cap. Fonts still load, so the pictures look real.
// node inner-pages-live-sweep.mjs <outDir>     env VIEWS=wk390,wk360,ch1440  ONLY=<address part>  AT_ONCE=4  SHOTS=0  EXTRA=<url,url>
// Before a merge: LOCAL_A=<aivoiceagency folder> LOCAL_C=<aichauffeur folder> serves the same addresses from disk.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url); const { chromium, webkit } = require('playwright');

const outDir = process.argv[2] || 'out/inner'; fs.mkdirSync(outDir, { recursive: true });
const SITES = ['aivoiceagency.ai', 'aichauffeur.ai', 'ai100x.ai'];
const VIEWS = { wk390: [webkit, 390, 844], wk360: [webkit, 360, 800], ch1440: [chromium, 1440, 900], ch390: [chromium, 390, 844] };
const want = (process.env.VIEWS || 'wk390,wk360,ch1440').split(','), only = process.env.ONLY || '', N = Number(process.env.AT_ONCE || 4);
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } }, ours = u => SITES.includes(host(u));

// Local stand-in for the three sites, only when LOCAL_A is set.
const DISK = process.env.LOCAL_A ? { 'aivoiceagency.ai': process.env.LOCAL_A, 'ai100x.ai': path.join(process.env.LOCAL_A, 'ai100x'), 'aichauffeur.ai': process.env.LOCAL_C } : null;
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ico': 'image/x-icon', '.vtt': 'text/vtt', '.xml': 'application/xml' };
const disk = x => { const p = new URL(x), f = path.join(DISK[host(x)], decodeURIComponent(p.pathname)); for (const t of [f, path.join(f, 'index.html'), f.replace(/[\\/]$/, '') + '.html']) if (fs.existsSync(t) && fs.statSync(t).isFile()) return { status: 200, headers: { 'content-type': MIME[path.extname(t)] || 'application/octet-stream' }, body: fs.readFileSync(t) }; return { status: 404, body: '' }; };

// The limo links on these three pages are the page's own subject, so they stay.
const MAY_LINK = ['/ground-transportation', '/wisconsin-limo', '/blog/wisconsin-limo-crush'];
// Contact sheets: four across, three down.
const SHEET = ['https://aivoiceagency.ai/plumber-answering-service', 'https://aivoiceagency.ai/hvac-answering-service', 'https://aivoiceagency.ai/pricing', 'https://aivoiceagency.ai/milwaukee',
  'https://aichauffeur.ai/limo-answering-service/', 'https://aichauffeur.ai/pricing/', 'https://aichauffeur.ai/integrations/limo-anywhere/', 'https://aichauffeur.ai/madison-limo-answering-service/',
  'https://ai100x.ai/5-second-lead-callback/', 'https://ai100x.ai/answers/multi-location-ai-phone-room-cost-and-setup/', 'https://aivoiceagency.ai/home-services', 'https://ai100x.ai/for/solar-phone-rooms/'];

const READ = () => {
  const d = document.documentElement, t = document.body.innerText, own = location.hostname.replace(/^www\./, ''), sis = ['aivoiceagency.ai', 'aichauffeur.ai', 'ai100x.ai'];
  const f = [...document.querySelectorAll('footer')].pop(), out = r => r ? [...r.querySelectorAll('a[href]')].filter(a => !a.closest('footer .fam') && sis.includes(a.hostname.replace(/^www\./, '')) && a.hostname.replace(/^www\./, '') !== own).map(a => a.href) : [];
  let ldBad = 0; const types = []; const walk = x => { if (Array.isArray(x)) return x.forEach(walk); if (x && typeof x === 'object') { [].concat(x['@type'] || []).forEach(k => types.push(k)); Object.values(x).forEach(walk); } };
  document.querySelectorAll('script[type="application/ld+json"]').forEach(s => { try { walk(JSON.parse(s.textContent)); } catch { ldBad++; } });
  return { sx: d.scrollWidth - innerWidth, video: document.querySelectorAll('video').length, h1: document.querySelectorAll('h1').length, title: document.title || '', desc: (document.querySelector('meta[name=description]') || { content: '' }).content,
    robots: (document.querySelector('meta[name=robots]') || { content: '' }).content, foot: !!f, footOut: out(f), pageOut: out(document.body), irun: /I run\s*(…|\.\.\.)/.test(t), cards: document.querySelectorAll('footer .brands,.f360-brands').length,
    copy: f ? (f.innerText.match(/©[^\n]*/) || [''])[0] : '', hours: (t.match(/1(:00)?\s*(PM)?\s*[–-]\s*7(:00)?\s*PM/i) || [''])[0],
    words: [...new Set((t.match(/\b(whisper|warm transfer|live handoff|handoff|AI receptionist|sounds human|guaranteed|unlimited|speed-to-lead|voice usage|within 10 days|497 flat|cancel anytime|sixteen agents)\b/ig) || []).map(x => x.toLowerCase()))],
    ldBad, person: types.includes('Person'), vobj: types.includes('VideoObject'), code: /function\s*\(|\[object Object\]|\bNaN\b/.test(t), updated: /Last updated: December 2026/.test(t), stack: document.querySelectorAll('.stk27').length };
};

const lines = [], fails = [], report = []; let V = '';
const say = l => { lines.push(l); console.log(l); };
async function list() {
  const all = []; for (const s of SITES) { const r = DISK ? disk(`https://${s}/sitemap.xml`) : await fetch(`https://${s}/sitemap.xml`), x = DISK ? String(r.body) : await r.text(); const u = [...x.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map(m => m[1]); say(`LIST ${s} ${r.status} ${u.length} addresses`); all.push(...u); }
  return [...new Set([...all, ...(process.env.EXTRA || '').split(',').filter(Boolean)])].filter(u => !only || u.includes(only));
}
async function one(browser, u, w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 }), st = { own: [], bad: [], api: [] };
  await ctx.route(() => true, r => { const q = r.request(), x = q.url(); if (/^(data|blob):/.test(x)) return r.continue();
    const p = new URL(x); if (/^fonts\.(googleapis|gstatic)\.com$/.test(p.hostname)) return r.continue();
    if (ours(x) && !/^\/(api|_vercel)\//.test(p.pathname)) return DISK ? r.fulfill(disk(x)) : r.continue();
    if (ours(x) && /^\/api\//.test(p.pathname)) st.api.push(q.method() + ' ' + p.pathname);
    const k = q.resourceType(); return r.fulfill({ status: 200, contentType: k === 'stylesheet' ? 'text/css' : k === 'script' ? 'application/javascript' : k === 'document' ? 'text/html' : 'application/json', body: k === 'script' || k === 'stylesheet' || k === 'document' ? '' : '{"ok":false,"stand_in":true}' }); });
  const p = await ctx.newPage();
  p.on('pageerror', e => st.own.push('PAGEERR ' + String(e).slice(0, 160)));
  p.on('console', m => { if (m.type() === 'error') st.own.push(m.text().slice(0, 140) + ' @ ' + String((m.location() || {}).url || '').slice(0, 90)); });
  p.on('response', r => { if (r.status() >= 400 && ours(r.url())) st.bad.push(r.status() + ' ' + r.url().slice(0, 120)); });
  const bad = []; let status = 0, d = null;
  try {
    const r = await p.goto(u + (u.includes('?') ? '&' : '?') + 'notrack=1', { waitUntil: 'load', timeout: 45000 }); status = r ? r.status() : 0;
    const x = r ? r.headers()['x-robots-tag'] || '' : ''; await p.waitForTimeout(500); d = await p.evaluate(READ); const pn = new URL(u).pathname.replace(/\/$/, '') || '/';
    if (status !== 200) bad.push('status ' + status); if (/noindex/i.test(x + d.robots)) bad.push('noindex on a page in the sitemap'); if (d.sx > 0) bad.push('sideways ' + d.sx + 'px'); if (d.video) bad.push(d.video + ' <video>');
    if (d.h1 !== 1) bad.push(d.h1 + ' H1'); if (!d.title || !d.desc) bad.push('title or description missing'); if (!d.foot) bad.push('no footer'); if (d.footOut.length || d.cards) bad.push('footer links to a sister site ' + d.footOut[0]);
    if (d.irun) bad.push('"I run" row'); if (d.pageOut.length && !MAY_LINK.includes(pn)) bad.push('page links to a sister site ' + d.pageOut[0]); if (d.hours) bad.push('clock hours: ' + d.hours); if (d.words.length) bad.push('words: ' + d.words.join(', '));
    if (d.ldBad) bad.push(d.ldBad + ' broken search data block'); if (d.person) bad.push('Person in search data'); if (d.vobj) bad.push('VideoObject in search data'); if (d.code) bad.push('code words on screen');
    if (st.own.length) bad.push('errors: ' + st.own.slice(0, 2).join(' | ')); if (st.bad.length) bad.push('failed requests: ' + st.bad.slice(0, 2).join(' | '));
    const i = SHEET.indexOf(u); if (i >= 0 && process.env.SHOTS !== '0' && w !== 360) { await p.evaluate(() => { scrollTo(0, 0); document.querySelectorAll('body *').forEach(e => { if (getComputedStyle(e).position === 'fixed') e.style.visibility = 'hidden'; }); }); await p.screenshot({ path: path.join(outDir, `t${i}-${V}.png`), fullPage: true, clip: { x: 0, y: 0, width: w, height: w < 600 ? 1700 : 1300 } }); }
  } catch (e) { bad.push('did not load: ' + String(e).slice(0, 140)); }
  await ctx.close(); report.push({ view: V, url: u, status, bad, ...(d || {}), api: st.api.length });
  if (bad.length) { fails.push(V + ' ' + u + ' ' + bad.join(' · ')); say('FAIL ' + V + ' ' + u + ' ' + bad.join(' · ')); }
  return !bad.length;
}
async function sheet(view, w) {
  const have = SHEET.map((u, i) => [u, path.join(outDir, `t${i}-${view}.png`)]).filter(([, f]) => fs.existsSync(f)); if (!have.length) return;
  const tw = w < 600 ? 390 : 560, hue = { 'aivoiceagency.ai': '#D92D20', 'aichauffeur.ai': '#C9933B', 'ai100x.ai': '#2A6DFF' };
  const html = `<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box;margin:0}body{background:#0A0D12;color:#F2F4F8;font:600 14px/1.3 system-ui,"Segoe UI",Arial,sans-serif;padding:20px;width:${tw * 4 + 100}px}h1{font-size:19px;padding:0 0 14px}.g{display:grid;grid-template-columns:repeat(4,${tw}px);gap:20px}figure{border:2px solid #3A4458}figcaption{display:flex;gap:9px;align-items:center;padding:10px;background:#161A24;border-bottom:2px solid #3A4458;font-size:12.5px;overflow-wrap:anywhere}i{flex:none;width:11px;height:11px;border-radius:50%}img{display:block;width:100%}</style><h1>Inner pages, live · ${w < 600 ? '390 phone' : '1440 desktop'}</h1><div class="g">${have.map(([u, f]) => `<figure><figcaption><i style="background:${hue[host(u)]}"></i>${u.slice(8)}</figcaption><img src="${pathToFileURL(path.resolve(f)).href}"></figure>`).join('')}</div>`;
  const hp = path.join(outDir, `sheet-${view}.html`); fs.writeFileSync(hp, html); const b = await chromium.launch(), p = await b.newPage({ viewport: { width: tw * 4 + 100, height: 900 } });
  await p.goto(pathToFileURL(path.resolve(hp)).href); await p.evaluate(() => Promise.all([...document.images].map(i => i.decode().catch(() => null)))); await p.screenshot({ path: path.join(outDir, `CONTACT-SHEET-${w < 600 ? '390-MOBILE' : '1440-DESKTOP'}.png`), fullPage: true }); await b.close(); say('SHEET ' + view + ' ' + have.length + ' tiles');
}

const urls = await list(); let ran = 0;
for (const v of want) {
  const [engine, w, h] = VIEWS[v] || []; if (!engine) { say('unknown view ' + v); process.exit(2); }
  V = v; const b = await engine.launch(), q = [...urls]; let good = 0;
  await Promise.all(Array.from({ length: N }, async () => { while (q.length) { const u = q.shift(); const r = await one(b, u, w, h); ran++; if (r) good++; } }));
  await b.close(); say(`== ${v}: ${good} of ${urls.length} pages clean ==`); if (process.env.SHOTS !== '0' && w !== 360) await sheet(v, w);
}
say(`== INNER PAGES LIVE: ${ran - fails.length} of ${ran} page loads clean, ${fails.length} with a finding ==`);
fs.writeFileSync(path.join(outDir, `inner-${want.join('_')}.txt`), lines.join('\n') + '\n'); fs.writeFileSync(path.join(outDir, `inner-${want.join('_')}.json`), JSON.stringify({ at: new Date().toISOString(), fails, report }, null, 1));
process.exit(fails.length || !ran ? 1 : 0);
