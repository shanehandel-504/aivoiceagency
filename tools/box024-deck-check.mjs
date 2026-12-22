// node tools/box024-deck-check.mjs [deck.js]   · offline browser check, $0: every request is answered from this folder or by a stand-in.
// ai100x.ai Command Deck: a late drive-time or roof answer for the last business never shows under the new one.
// While a new business loads, the two paid buttons wait, and typing on instead gives the card back to its business.
// deck.js (optional) runs another copy of command-deck-2027.js, for example an older one, to see the problem.
// Also: the three kits that share portal.js carry the same file, and /preview-portal/your-call/ still draws.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const AVA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), DECK = process.argv[2] || '';
const ROOTS = { 'ai100x.ai': path.join(AVA, 'ai100x'), 'aivoiceagency.ai': AVA };
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json' };
let all = 0, bad = 0; const ok = (n, v, x) => { all++; if (!v) bad++; console.log((v ? 'PASS ' : 'FAIL ') + n + (x === undefined ? '' : '  ' + x)); };
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };

const kits = ['assets/portal-2027/portal.js', 'ai100x/assets/portal-2027/portal.js'].map((f) => fs.readFileSync(path.join(AVA, f), 'utf8'));
const aic = path.resolve(AVA, '../aichauffeur/assets/portal-2027/portal.js'); if (fs.existsSync(aic)) kits.push(fs.readFileSync(aic, 'utf8'));
ok('portal.js is the same file in ' + kits.length + ' kits', kits.every((k) => k === kits[0]));

const BIZ = { A: { text: 'Alpha Roofing', at: [43.04, -87.91], city: 'Milwaukee' }, B: { text: 'Bravo Roofing', at: [43.42, -88.18], city: 'West Bend' } };
const MATRIX = { A: [{ name: 'Alpha North', miles: 3, minutes: 7 }, { name: 'Alpha South', miles: 5, minutes: 11 }], B: [{ name: 'Bravo East', miles: 2, minutes: 4 }, { name: 'Bravo West', miles: 6, minutes: 13 }] };
const ROOF = { A: { roofSqFt: 1111, sunshineHours: 2222 }, B: { roofSqFt: 3333, sunshineHours: 4444 } };

const browser = await chromium.launch();
const open = async (w, h, url) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } }), st = { errs: [], late: [], hold: false, picks: [], paid: 0 };
  await ctx.route(() => true, async (route) => {
    const rq = route.request(), u = new URL(rq.url()), json = (o, s = 200) => route.fulfill({ status: s, headers: CORS, contentType: 'application/json', body: JSON.stringify(o) }).catch(() => {});
    if (/^\/api\//.test(u.pathname)) {
      if (rq.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
      let b = {}; try { b = JSON.parse(rq.postData() || '{}'); } catch (e) {}
      if (b.action === 'places' && b.mode === 'suggest') return json({ ok: true, live: true, suggestions: Object.keys(BIZ).map((k) => ({ placeId: k, text: BIZ[k].text, category: 'Roofing contractor', roofCheck: true })) });
      if (b.action === 'places' && b.mode === 'pick') {
        const x = BIZ[b.placeId], a = { ok: true, live: true, lat: x.at[0], lng: x.at[1], city: x.city, state: 'WI' };
        if (st.hold) return new Promise((done) => st.picks.push(() => done(json(a))));
        return json(a);
      }
      if (b.action === 'matrix' || b.action === 'solar') {
        st.paid++;
        const k = b.lat === BIZ.A.at[0] ? 'A' : 'B', a = b.action === 'matrix' ? { ok: true, live: true, all: MATRIX[k] } : { ok: true, live: true, ...ROOF[k] };
        // business A's answer waits until the check lets it go, as an answer or as a failure
        if (k === 'A') return new Promise((done) => st.late.push((fail) => done(fail ? route.abort().catch(() => {}) : json(a))));
        return json(a);
      }
      return json({ ok: false });
    }
    const root = ROOTS[u.hostname];
    if (!root) return route.fulfill({ status: 200, headers: CORS, contentType: /\.json$/.test(u.pathname) ? 'application/json' : 'application/javascript', body: /\.json$/.test(u.pathname) ? '{}' : '' });
    if (/^\/_vercel\//.test(u.pathname)) return route.fulfill({ status: 200, contentType: 'application/javascript', body: '' });
    if (DECK && /\/command-deck-2027\.js$/.test(u.pathname)) return route.fulfill({ status: 200, contentType: MIME['.js'], body: fs.readFileSync(DECK) });
    for (const f of [path.join(root, u.pathname), path.join(root, u.pathname, 'index.html')]) if (fs.existsSync(f) && fs.statSync(f).isFile()) return route.fulfill({ status: 200, headers: CORS, contentType: MIME[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
    return route.fulfill({ status: 404, body: 'none' });
  });
  const p = await ctx.newPage(); p.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) st.errs.push(m.text().slice(0, 160)); }); p.on('pageerror', (e) => st.errs.push(String(e).slice(0, 160)));
  await p.goto(url, { waitUntil: 'load' }); await p.waitForTimeout(300);
  return { ctx, p, st };
};
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const see = (p) => p.evaluate(() => { const g = (i) => document.getElementById(i); return { name: g('cd-name').textContent, rows: [...document.querySelectorAll('#cd-br .br b')].map((x) => x.textContent).join(', '), note: g('cd-note').textContent, live: !g('cd-live').disabled, roof: !g('cd-roof').disabled, light: window.__light }; });
const choose = async (p, k) => { await p.fill('#cd-q', BIZ[k].text.slice(0, 5)); await p.locator('#cd-list [role=option]', { hasText: BIZ[k].text }).click(); await p.waitForFunction((n) => document.getElementById('cd-name').textContent === n, BIZ[k].text); };

for (const [w, h] of [[390, 844], [360, 800], [1440, 900]]) {
  const V = w + ' ';
  for (const [kind, btn] of [['drive times', '#cd-live'], ['roof', '#cd-roof']]) for (const fail of [false, true]) {
    const N = V + kind + (fail ? ', late failure: ' : ', late answer: ');
    const { ctx, p, st } = await open(w, h, 'https://ai100x.ai/legacy/index-box001-2026-12-21.html');
    await p.evaluate(() => { window.__light = 'off'; const k = document.getElementById('deck'); k.addEventListener('au:work', () => { window.__light = 'on'; }); k.addEventListener('au:done', () => { window.__light = 'off'; }); });
    await choose(p, 'A'); await p.click(btn); await p.waitForTimeout(100);
    await choose(p, 'B'); const before = await see(p);
    ok(N + 'the new business has both buttons ready', before.live && before.roof && st.late.length === 1, JSON.stringify(before));
    st.late[0](fail); await p.waitForTimeout(200); const after = await see(p);
    ok(N + 'nothing from the last business shows', after.name === BIZ.B.text && after.rows === before.rows && after.note === before.note && !/Alpha/.test(JSON.stringify(after)), JSON.stringify(after));
    ok(N + 'the busy light is off', after.light === 'off');
    await p.click(btn); await p.waitForTimeout(200); const own = await see(p);
    ok(N + 'the new business gets its own answer', kind === 'roof' ? /3,333 sq ft/.test(own.note) : own.rows === 'Bravo East, Bravo West' && /Live drive times/.test(own.note), JSON.stringify(own));
    ok(N + '0 errors, 0 sideways', !st.errs.length && await wide(p) <= 0, st.errs.join(' | '));
    await ctx.close();
  }
  // a second tap order: B asks first, then A's old answer lands on top
  { const { ctx, p, st } = await open(w, h, 'https://ai100x.ai/legacy/index-box001-2026-12-21.html');
    await choose(p, 'A'); await p.click('#cd-live'); await p.waitForTimeout(100); await choose(p, 'B');
    if (await p.locator('#cd-live').isEnabled()) await p.click('#cd-live'); await p.waitForTimeout(200); st.late[0](false); await p.waitForTimeout(200); const v = await see(p);
    ok(V + 'the new business keeps its live rows when the old answer lands last', v.rows === 'Bravo East, Bravo West' && v.live, JSON.stringify(v)); await ctx.close(); }
  // one business, no switch: the live answer still shows
  { const { ctx, p, st } = await open(w, h, 'https://ai100x.ai/legacy/index-box001-2026-12-21.html');
    await choose(p, 'A'); await p.click('#cd-live'); await p.waitForTimeout(100); const wait = await see(p); st.late[0](false); await p.waitForTimeout(200); const v = await see(p);
    ok(V + 'with no switch the live rows show and the button comes back', !wait.live && v.rows === 'Alpha North, Alpha South' && v.live && v.light !== 'on', JSON.stringify(v)); await ctx.close(); }
  // the new business is slow to load: no paid tap for the last one, and both buttons are ready once it shows
  { const { ctx, p, st } = await open(w, h, 'https://ai100x.ai/legacy/index-box001-2026-12-21.html');
    await choose(p, 'A'); st.hold = true; await p.fill('#cd-q', 'Brav'); await p.locator('#cd-list [role=option]', { hasText: BIZ.B.text }).click(); await p.waitForTimeout(100);
    const wait = await see(p); await p.evaluate(() => { document.getElementById('cd-live').click(); document.getElementById('cd-roof').click(); }); await p.waitForTimeout(100);
    ok(V + 'while the new business loads, a tap spends no lookup', !wait.live && !wait.roof && st.paid === 0 && st.picks.length === 1, JSON.stringify(wait) + ' paid ' + st.paid);
    st.picks[0](); await p.waitForTimeout(200); const v = await see(p);
    ok(V + 'then the new business shows with both buttons ready', v.name === BIZ.B.text && v.live && v.roof && /^Example branches near you/.test(v.note), JSON.stringify(v)); await ctx.close(); }
  // typing on before that answer: the card keeps its business, its live rows and the Google Maps name beside them
  { const { ctx, p, st } = await open(w, h, 'https://ai100x.ai/legacy/index-box001-2026-12-21.html');
    await choose(p, 'A'); await p.click('#cd-live'); await p.waitForTimeout(100); st.late[0](false); await p.waitForTimeout(200); const was = await see(p);
    st.hold = true; await p.fill('#cd-q', 'Brav'); await p.locator('#cd-list [role=option]', { hasText: BIZ.B.text }).click(); await p.waitForTimeout(100); await p.fill('#cd-q', 'z');
    st.picks[0](); await p.waitForTimeout(200); const v = await see(p);
    ok(V + 'typing on gives the card back to its business', v.name === BIZ.A.text && v.rows === was.rows && v.note === was.note && /^Live drive times from Google Maps/.test(v.note) && v.live && v.roof && v.light !== 'on', JSON.stringify(v)); await ctx.close(); }
  { const { ctx, p, st } = await open(w, h, 'https://aivoiceagency.ai/preview-portal/your-call/');
    ok(V + 'the older call page still draws: 0 errors, 0 sideways, 0 video', await p.locator('#p12').count() === 1 && !st.errs.length && await wide(p) <= 0 && await p.locator('video').count() === 0, st.errs.join(' | ')); await ctx.close(); }
}
await browser.close();
console.log('BOX-024 COMMAND DECK: ' + (bad ? bad + ' FAILED of ' + all : 'ALL PASS (' + all + ')')); process.exit(bad ? 1 : 0);
