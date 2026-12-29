// tools/test-hq-usage.mjs · the /hq/ Usage tab in a real browser (Dec 28 2026). The real API handler on a local port, a throwaway passcode,
// in-memory storage and made-up numbers, at 390x844, 360x800 and 1440x900. Nothing leaves this machine.
// Run: node tools/test-hq-usage.mjs [screenshot-dir]     (exit 1 on any failure). The API rules: node --test tools/tests/hq-usage.test.mjs
import http from 'http'; import fs from 'fs'; import path from 'path'; import crypto from 'crypto'; import { createRequire } from 'module';
const require = createRequire(import.meta.url), ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
for (const k of ['BLOB_READ_WRITE_TOKEN', 'HQ_FEED_SECRET_SHA256', 'HQ_SEND_HOOK_URL', 'ANALYTICS_BRIDGE_TOKEN']) delete process.env[k];
const PASS = crypto.randomBytes(9).toString('base64url'), FEED = crypto.randomBytes(24).toString('hex'); process.env.HQ_FEED_SECRET = FEED;
const hq = require(path.join(ROOT, 'api/_hq/index.js')); process.env.HQ_PASSCODE_HASH = hq.hashFor(PASS);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/api/hq') {
    if (u.searchParams.get('op') === 'pulse') { res.setHeader('Content-Type', 'application/json'); return res.end('{"ok":true,"sites":[],"counters":{},"n8n":{"budget":10000,"usedEst":1,"monthEst":1},"at":' + Date.now() + '}'); }
    return hq.handler(req, res, async () => { throw new Error('no outside calls in this check'); });
  }
  const file = path.join(ROOT, u.pathname === '/hq/' ? '/hq/index.html' : u.pathname);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.statusCode = 404; return res.end(''); }
  res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream'); res.end(fs.readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = 'http://127.0.0.1:' + server.address().port, shots = process.argv[2], iso = (ms) => new Date(ms).toISOString(), H = 36e5;
let bad = 0, all = 0; const ok = (n, v, x) => { all++; if (!v) bad++; console.log((v ? 'PASS ' : 'FAIL ') + n + (v || x === undefined ? '' : ' · ' + JSON.stringify(x))); };
const room = (b) => fetch(BASE + '/api/hq?op=usage-ingest', { method: 'POST', headers: { Authorization: 'Bearer ' + FEED }, body: JSON.stringify(b) }).then((r) => r.json());
function pw() { for (const from of ['C:/Users/offic/Desktop/AVA-factory/adstage/package.json', path.join(path.dirname(process.execPath), '../lib/node_modules/x.js'), import.meta.url]) { try { return createRequire(from)('playwright'); } catch (e) {} } return require('playwright'); }
const PW = pw();
// Runs in the page: sideways scroll, small tap targets, and the lowest text contrast in the tab.
const measure = () => {
  const v = document.getElementById('v-usage'), rgb = (c) => (c.match(/[\d.]+/g) || []).map(Number), lum = (c) => { const a = c.slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; };
  const back = (e) => { for (; e; e = e.parentElement) { const b = rgb(getComputedStyle(e).backgroundColor); if (b.length === 3 || b[3] === 1) return b; } return [9, 10, 13]; };
  let low = 99, who = ''; const w = document.createTreeWalker(v, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) { const e = w.currentNode.parentElement; if (!w.currentNode.textContent.trim() || !e.offsetParent) continue; const a = lum(rgb(getComputedStyle(e).color)), b = lum(back(e)), c = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (c < low) { low = c; who = w.currentNode.textContent; } }
  return { over: Math.max(document.documentElement.scrollWidth - innerWidth, v.scrollWidth - v.clientWidth), low: +low.toFixed(2), who, small: [...document.querySelectorAll('#v-usage button, #v-usage input, #tabbar button')].filter((x) => x.offsetParent).filter((x) => { const r = x.getBoundingClientRect(); return r.height < 44 || r.width < 44; }).map((x) => x.textContent || x.id),
    cut: [...document.querySelectorAll('#tabbar span')].filter((x) => x.scrollWidth > x.parentElement.clientWidth).map((x) => x.textContent) };
};
for (const [want, vw, vh] of [['chromium', 1440, 900], ['webkit', 390, 844], ['webkit', 360, 800]]) {
  let b, eng = want; try { b = await PW[want].launch(); } catch (e) { eng = 'chromium'; b = await PW.chromium.launch(); }
  const n = eng + '-' + vw + ' ', pg = await (await b.newContext({ viewport: { width: vw, height: vh }, timezoneId: 'America/Chicago', deviceScaleFactor: shots ? 2 : 1 })).newPage(), errs = [], text = (s) => pg.textContent(s);
  pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); pg.on('pageerror', (e) => errs.push(String(e)));
  const shot = async (k) => { if (shots) { fs.mkdirSync(shots, { recursive: true }); await pg.screenshot({ path: path.join(shots, 'usage-' + vw + '-' + k + '.png') }); } };
  hq._reset(); await pg.goto(BASE + '/hq/#usage');
  ok(n + 'locked: no numbers and no title before the passcode', !(await text('#v-usage')).trim());
  await pg.click('#pad-long'); await pg.fill('#longcode', PASS); await pg.click('#longform button[type=submit]'); await pg.waitForSelector('#us-a2');
  ok(n + 'the direct link opens the Usage tab, and nothing saved says so', /Not read yet/.test(await text('#us-a1')) && /Nobody has saved a number/.test(await text('#us-a2')));
  // type a number in by hand
  await pg.click('#us-open-a2'); await pg.fill('#us-a2-week', '140'); await pg.click('#us-a2 button[type=submit]');
  ok(n + 'a number over 100 is stopped with a reason', /from 0 to 100/.test(await text('#us-a2-err')));
  const due = new Date(Date.now() + 50 * H), loc = due.toLocaleString('sv-SE', { timeZone: 'America/Chicago' }).slice(0, 16).replace(' ', 'T');
  await pg.fill('#us-a2-week', '61'); await pg.fill('#us-a2-model', '100'); await pg.fill('#us-a2-resets', loc); await shot('form'); const f = await pg.evaluate(measure);
  await pg.click('#us-a2 button[type=submit]'); await pg.waitForFunction(() => /61%/.test(document.getElementById('us-a2').textContent));
  const a2 = await text('#us-a2'); ok(n + 'typed in: percent, model, reset and the time it was read', /61% of the week used/.test(a2) && /Fable: all used/.test(a2) && /Resets .* in 2 days/.test(a2) && /less than a minute ago, typed in here/.test(a2), a2);
  const saved = (await room({ action: 'read' })).accounts[1]; ok(n + 'the reset time kept its zone', saved.resets === Date.parse(due.toISOString().slice(0, 16) + ':00Z'), saved);
  // a room saves: near the limit, over it, old, and a finished week
  await room({ account: 'a1', week: 96, resets: iso(Date.now() + 5 * H) }); await room({ account: 'a2', week: 84, read: iso(Date.now() - 1) });
  const open = async () => { await pg.click('#tabbar [data-tab="pulse"]'); await pg.waitForTimeout(250); const s = await text('#pz-usage-sub'); await pg.click('#tabbar [data-tab="usage"]'); await pg.waitForTimeout(250); return s; };
  const strip = await open(); ok(n + 'Pulse carries both numbers', /Account 1: 96%, read .* ago · Account 2: 61%/.test(strip) || /Account 1: 96%, read .* ago · Account 2: 84%/.test(strip), strip);
  ok(n + 'over the line: it says hand off, and to which account', /Account 1 is at 96%\. Hand the work to Account 2 now\./.test(await text('#us-advice')) && /Hand off now/.test(await text('#us-a1')), await text('#us-advice'));
  await shot('switch'); const m = await pg.evaluate(measure);
  ok(n + '0 sideways scroll, tap targets 44px or more, no cut tab names', m.over <= 0 && f.over <= 0 && !m.small.length && !f.small.length && !m.cut.length, { m, f }); ok(n + 'text contrast 5.2 or better', m.low >= 5.2 && f.low >= 5.2, { m, f });
  hq._reset(); await room({ account: 'a1', week: 50, read: iso(Date.now() - 6 * H), resets: iso(Date.now() + 9 * H) }); await room({ account: 'a2', week: 97, read: iso(Date.now() - 30 * H), resets: iso(Date.now() - H) });
  await open(); ok(n + 'an old number says it may be higher now', /6 hours ago, saved by a work room\. It may be higher now\./.test(await text('#us-a1')) && /Old number/.test(await text('#us-a1 .pill')), await text('#us-a1'));
  ok(n + 'a finished week shows no percent as current', /New week, needs a number/.test(await text('#us-a2')) && /That week is over/.test(await text('#us-a2')) && (await text('#us-a2 .num')).trim() === '—'); await shot('old');
  await pg.evaluate(() => window.scrollTo(0, 0)); ok(n + '0 console errors', !errs.length, errs); await b.close();
}
server.close(); console.log((all - bad) + '/' + all + ' PASS'); process.exit(bad ? 1 : 0);
