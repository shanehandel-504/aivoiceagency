// ask-band-sitewide.mjs · opens every page that carries the Ask box and checks that the page's own styles leave the box alone.
//   node tools/ask-band-sitewide.mjs --site ava|ai100x|aic [--aic ../aichauffeur] [--shard 1/3] [--w 390,1440] [--shots dir]
// Local files only: outside requests are answered empty. It never taps a call button.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const pw = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : d; };
const site = arg('--site', 'ava'), AIC = path.resolve(arg('--aic', path.join(ROOT, '../aichauffeur'))), shots = arg('--shots', '');
const base = site === 'aic' ? AIC : site === 'ai100x' ? path.join(ROOT, 'ai100x') : ROOT, back = site === 'ai100x' ? ROOT : '';
const T = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4' };
const srv = http.createServer((q, s) => {
  let u = decodeURIComponent(q.url.split('?')[0]);
  if (u.startsWith('/_vercel/')) { s.setHeader('Content-Type', 'text/javascript'); return s.end(''); }
  if (u.startsWith('/api/')) { s.setHeader('Content-Type', 'application/json'); return s.end('{"ok":true,"live":false}'); }
  const tries = r => [u, u + '.html', u + '/index.html'].map(x => path.join(r, x)).find(f => fs.existsSync(f) && fs.statSync(f).isFile());
  const f = tries(base) || (back && tries(back)); if (!f) { s.statusCode = 404; return s.end(); }
  s.setHeader('Content-Type', T[path.extname(f)] || 'application/octet-stream'); s.end(fs.readFileSync(f));
}); await new Promise(r => srv.listen(0, r)); const O = 'http://127.0.0.1:' + srv.address().port;
const list = []; (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (!/^(\.|node_modules|preview|legacy)/.test(e.name) && !(site === 'ava' && d === ROOT && e.name === 'ai100x')) walk(p); } else if (e.name.endsWith('.html') && /ask-band:start/.test(fs.readFileSync(p, 'utf8'))) list.push(path.relative(base, p)); } })(base);
list.sort(); const [k, n] = arg('--shard', '1/1').split('/').map(Number), mine = list.filter((_, i) => i % n === k - 1);
const STYLE = () => { const $ = s => document.querySelector('#ask-band ' + s), c = (s, ...p) => { const e = $(s); if (!e) return s + ' missing'; const g = getComputedStyle(e); return p.map(x => g[x]).join('|'); };
  return { h: c('.fb-h', 'color', 'fontSize', 'fontWeight', 'fontFamily', 'textTransform', 'marginTop', 'marginBottom', 'letterSpacing', 'textShadow'), eye: c('.fb-eye', 'color', 'fontSize', 'borderTopWidth', 'marginBottom'), sub: c('.fb-sub', 'color', 'fontSize', 'marginTop', 'lineHeight', 'opacity'),
    con: c('.fc', 'backgroundColor', 'color', 'paddingLeft', 'borderRadius', 'boxShadow'), inp: c('.fc-in', 'color', 'fontSize', 'backgroundColor', 'borderTopWidth', 'height', 'boxShadow'), ask: c('.fc-ask', 'color', 'backgroundColor', 'fontSize', 'height', 'marginTop', 'width'),
    q: c('.fc-q', 'color', 'fontSize', 'height', 'backgroundColor', 'borderTopWidth', 'textAlign', 'boxShadow'), btn: c('.fc-ctl .fc-btn', 'color', 'fontSize', 'height', 'borderTopWidth'), pri: c('.fb-btn.fb-pri', 'color', 'backgroundColor', 'fontSize', 'textDecorationLine', 'height') }; };
const REF = { ava: '/preview-ask-box/', ai100x: '/preview-ask-box/', aic: '/preview-ask-box/' }[site];
const b = await pw.chromium.launch(); let bad = 0, seen = 0; const say = m => { bad++; console.log('FAIL ' + m); };
const open = async (w, u) => { const c = await b.newContext({ viewport: { width: w, height: w < 700 ? 844 : 900 }, reducedMotion: 'reduce' }), p = await c.newPage(), errs = [];
  await p.route(x => !x.href.startsWith(O), r => { const t = r.request().url(); return r.fulfill({ status: 200, contentType: /\.css|fonts\.googleapis/.test(t) ? 'text/css' : 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: '' }); });
  await p.route(/\.(mp4|mp3|webm)(\?|$)/, r => r.fulfill({ status: 200, contentType: 'video/mp4', body: '' }));
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text() + ' ' + (m.location().url || '').replace(O, '')); });
  await p.goto(O + u, { waitUntil: 'load' }); await p.waitForSelector('#ask-band .fc-q', { timeout: 5000 }).catch(() => {}); return { c, p, errs }; };
for (const w of arg('--w', '390,1440').split(',').map(Number)) {
  const r0 = await open(w, REF), ref = await r0.p.evaluate(STYLE); await r0.c.close();
  const work = mine.slice(); await Promise.all(Array.from({ length: 3 }, async () => { while (work.length) { const f = work.shift(), tag = site + ' ' + f + ' @' + w; try {
    const { c, p, errs } = await open(w, '/' + f.replace(/index\.html$/, '')); seen++;
    const g = await p.evaluate(() => { const B = document.querySelectorAll('#ask-band'), s = B[0], F = [...document.querySelectorAll('footer')].filter(x => !x.closest('dialog,template') ), r = s.getBoundingClientRect(), de = document.documentElement;
      const nx = s.compareDocumentPosition(F[F.length - 1] || s) & 4; let prev = s.previousSibling, before = ''; return { n: B.length, cards: [...s.querySelectorAll('.fc-q')].filter(x => !x.hidden).length, sw: de.scrollWidth, cw: de.clientWidth, w: Math.round(r.width), left: Math.round(r.left), h: Math.round(r.height), foot: !!nx, parent: s.parentElement.tagName + '.' + s.parentElement.className, h1: document.querySelectorAll('h1').length }; });
    const st = await p.evaluate(STYLE), diff = Object.keys(ref).filter(x => st[x] !== ref[x]);
    if (g.n !== 1) say(tag + ' boxes ' + g.n); if (g.cards !== 4) say(tag + ' cards ' + g.cards); if (g.sw > g.cw) say(tag + ' sideways ' + g.sw + '>' + g.cw);
    if (Math.abs(g.w - g.cw) > 1 || g.left !== 0) say(tag + ' box is not edge to edge: left ' + g.left + ' width ' + g.w + ' in ' + g.parent); if (!g.foot) say(tag + ' no footer after the box');
    if (g.h > 1000) say(tag + ' box height ' + g.h);
    for (const x of diff) say(tag + ' style ' + x + ': ' + st[x] + ' · want ' + ref[x]); if (errs.length) say(tag + ' console: ' + errs.slice(0, 2).join(' / ').slice(0, 220));
    if (shots && /^(index|pricing\/index|[^/]*for[^/]*\/index)\.html$/.test(f)) { fs.mkdirSync(shots, { recursive: true }); await p.locator('#ask-band').scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(shots, site + '_' + f.replace(/[^a-z0-9]+/gi, '-') + '_' + w + '.png') }); }
    await c.close(); } catch (e) { say(tag + ' ' + String(e.message).slice(0, 160)); } } }));
}
await b.close(); srv.close(); console.log((bad ? 'FAILED ' + bad : 'PASS') + ' · ' + site + ' shard ' + k + '/' + n + ' · ' + seen + ' page views of ' + mine.length + ' pages'); process.exit(bad ? 1 : 0);
