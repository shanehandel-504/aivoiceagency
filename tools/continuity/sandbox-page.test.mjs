// node tools/continuity/sandbox-page.test.mjs <folder with the pages run-v14.mjs wrote> [aichauffeur folder]
// Opens the built after-call pages the way the live ones are served (sandbox content policy, so the browser's origin is the word "null")
// and proves the drawer: the link's token leaves the address bar, the caller is greeted, a question is answered, a bad link stays quiet.
// Made-up calls and a made-up key only. Nothing here opens a live page or starts an automation run.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import crypto from 'node:crypto'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const need = createRequire(import.meta.url), pw = need('playwright'), root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), dir = process.argv[2], aic = path.resolve(process.argv[3] || path.join(root, '../aichauffeur'));
process.env.CONTINUITY_SECRET = crypto.randomBytes(32).toString('hex');
const ask = need(path.join(root, 'api/ask.js')), C = need(path.join(root, 'api/_ask/continuity.js'));
const CSP = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8')).headers.find(h => h.source === '/your-call/(.*)').headers.find(h => h.key === 'Content-Security-Policy').value;
const SITES = { ava: [root, 'https://aivoiceagency.ai', 'ava-call.html', '/your-call/TESTCODE12'], ai100x: [path.join(root, 'ai100x'), 'https://ai100x.ai', 'x-plan.html', '/your-plan/TESTCODE12'], aic: [aic, 'https://aichauffeur.ai', 'aic-quote.html', '/trip/TESTCODE12'] };
const TYPE = { '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.png': 'image/png' };
let fail = 0, n = 0; const ok = (w, c, x) => { n++; if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + w + (c ? '' : ' ' + JSON.stringify(x))); };
await Promise.all(Object.entries(SITES).map(async ([brand, [base, host, file, url]]) => {
  const calls = []; let ip = 0;
  const srv = http.createServer((q, s) => { const u = q.url.split('?')[0];
    if (u === '/api/ask') { calls.push([q.method, q.headers.origin, q.headers.referer]); q.headers['x-forwarded-for'] = '10.9.' + brand.length + '.' + (ip++ % 250); return ask(q, s); }
    if (u === url) { s.setHeader('Content-Type', 'text/html; charset=utf-8'); s.setHeader('Content-Security-Policy', CSP); return s.end(fs.readFileSync(path.join(dir, file), 'utf8').split(host + '/').join(O + '/').replace(' id="d-ask" ', ' id="d-ask" data-api="' + O + '/api/ask" ')); }
    const f = [base, root].map(r => path.join(r, u)).find(x => fs.existsSync(x) && fs.statSync(x).isFile()); s.setHeader('Access-Control-Allow-Origin', '*'); if (!f) { s.statusCode = 404; return s.end(); }
    s.setHeader('Content-Type', TYPE[path.extname(f)] || 'application/octet-stream'); s.end(fs.readFileSync(f)); });
  await new Promise(r => srv.listen(0, r)); const O = 'http://127.0.0.1:' + srv.address().port, b = await pw.chromium.launch({ args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });   // the real network rules stay on, so the browser asks permission first (OPTIONS)
 
  const mint = (x) => C.mintContinuityToken(Object.assign({ brand, first_name: 'Dana', business_type: 'plumbing shop', pains: ['missed calls'] }, x), process.env.CONTINUITY_SECRET);
  for (const [name, hash, greet, w] of [['signed link', '#c=' + mint({ booked: false }), true, 390], ['signed link, call booked, small phone', '#c=' + mint({ booked: true }), true, 360], ['no token', '', false, 1440], ['changed token', '#c=' + mint({ booked: false }).slice(0, -4) + 'AAAA', false, 390]]) {
    const p = await b.newPage({ viewport: { width: w, height: 844 } }), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text())) errs.push(m.text()); });
    await p.goto(O + url + hash, { waitUntil: 'load' }); await p.waitForTimeout(500); const T = brand + ' · ' + name + ' · ';
    const g = await p.evaluate(() => ({ o: window.origin, href: location.href, pill: !document.querySelector('[data-cq-pill]').hidden, open: !document.getElementById('d-ask').hidden, hi: document.querySelector('.cq-hi').hidden ? '' : document.querySelector('.cq-hi').textContent, sw: document.documentElement.scrollWidth - innerWidth, chips: [...document.querySelectorAll('.cq-chip')].map(x => x.textContent) }));
    ok(T + 'the page is sandboxed', g.o === 'null', g.o); ok(T + 'no token left in the address bar', !/c=v1/.test(g.href), g.href.slice(0, 80)); ok(T + 'the pill shows', g.pill); ok(T + (greet ? 'greets Dana and opens' : 'stays a plain closed drawer'), greet ? /Dana/.test(g.hi) && g.open : !g.hi && !g.open, g); ok(T + 'no sideways scroll', g.sw <= 0, g.sw);
    if (!g.open) await p.locator('[data-cq-pill] button').click(); await p.locator('.cq-in').fill('Can I keep my existing phone number?'); await p.locator('.cq-send').click();
    await p.waitForFunction(() => { const e = document.querySelector('.cq-aa'); return e && e.textContent.length > 10; }, null, { timeout: 5000 }).catch(() => {});
    const a = await p.locator('.cq-aa').textContent().catch(() => ''); ok(T + 'answers a typed question', /keep/i.test(a) && /number/i.test(a), a); ok(T + 'no page errors', !errs.length, errs);
    if (w !== 1440 && greet && process.env.SHOTS) await p.locator('#d-ask').screenshot({ path: path.join(process.env.SHOTS, 'after-call-' + brand + '-' + w + '.png') }); await p.close();
  }
  ok(brand + ' · every request came with origin "null", asked first, no referrer', calls.length > 6 && calls.every(c => c[1] === 'null' && !c[2]) && calls.some(c => c[0] === 'OPTIONS'), calls.slice(0, 4)); await b.close(); srv.close();
}));
console.log(fail ? 'FAILED ' + fail + ' of ' + n : 'AFTER-CALL SANDBOX: ALL PASS (' + n + ' checks)'); process.exit(fail ? 1 : 0);
