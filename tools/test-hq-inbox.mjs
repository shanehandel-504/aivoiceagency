// tools/test-hq-inbox.mjs · /hq/ "Inbox / Drafts" check (Dec 20 2026). Runs the real API handler on a local port with a throwaway
// passcode and feed secret and in-memory storage, then opens the page in Playwright at 390x844, 360x800 and 1440x900.
// Run: node tools/test-hq-inbox.mjs [screenshot-dir]     (exit 1 on any failure). Nothing leaves this machine.
import http from 'http'; import fs from 'fs'; import path from 'path'; import crypto from 'crypto';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const PASS = String(crypto.randomInt(100000, 999999)), FEED = crypto.randomBytes(24).toString('hex');
delete process.env.BLOB_READ_WRITE_TOKEN; delete process.env.CALLBACK_WEBHOOK_SECRET; delete process.env.PORTAL_LEAD_SECRET; delete process.env.PROSPECT_WEBCALL_SECRET;
process.env.HQ_FEED_SECRET = FEED;
const hq = require(path.join(ROOT, 'api/_hq/index.js'));
process.env.HQ_PASSCODE_HASH = hq.hashFor(PASS);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/api/hq') {
    res.status = (c) => { res.statusCode = c; return res; }; res.json = (o) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
    if (u.searchParams.get('op') === 'pulse') { res.setHeader('Content-Type', 'application/json'); return res.end('{"ok":true,"sites":[],"counters":{},"n8n":{"budget":10000,"usedEst":1,"monthEst":1},"at":' + Date.now() + '}'); }
    return hq.handler(req, res);
  }
  let p = u.pathname === '/hq/' || u.pathname === '/hq' ? '/hq/index.html' : u.pathname;
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.statusCode = p === '/command-board/' ? 200 : 404; return res.end(''); }
  res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream'); res.end(fs.readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = 'http://127.0.0.1:' + server.address().port;
const out = []; const ok = (n, v) => { out.push([n, !!v]); console.log((v ? 'PASS ' : 'FAIL ') + n); };
const post = (op, body, headers) => fetch(BASE + '/api/hq?op=' + op, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, headers || {}), body: JSON.stringify(body) }).then(async (r) => ({ s: r.status, j: await r.json().catch(() => ({})) }));
const now = Date.now();
const card = (o) => Object.assign({ feed: 'responder', kind: 'staged-reply', stage: 'A', version: '2.2', tag: '[STAGED AI REPLY]', sent: false, at: new Date(now).toISOString(),
  brand: 'ava', channel: 'SMS', route: 'answer', why: 'price', inbound: 'How much is it per month?', reply: '$497/month + talk time. Month to month.\nhttps://aivoiceagency.ai/book?brand=ava',
  needs_shane: false, guardrail: { passed: true, trips: [] }, thread_url: 'https://app.gohighlevel.com/v2/location/x/conversations/conversations/y' }, o);
// ---- API ----
ok('ingest without the secret is refused (401)', (await post('responder-ingest', card({}))).s === 401);
ok('ingest with a wrong secret is refused (401)', (await post('responder-ingest', card({}), { Authorization: 'Bearer ' + 'x'.repeat(48) })).s === 401);
ok('feed without the passcode is refused (401)', (await fetch(BASE + '/api/hq?op=responder-feed')).status === 401);
const H = { Authorization: 'Bearer ' + FEED };
ok('ingest with the secret works', (await post('responder-ingest', card({ test: true }), H)).j.ok);
await post('responder-ingest', card({ brand: 'aic', channel: 'IG_DM', route: 'escalate', why: 'whale', needs_shane: true, inbound: 'We run 10 limos in 3 cities. Can you route every call to the right office?', owner_alert: 'FOLLOW-UP [WHALE]', reply: 'Got it. I flagged this for our founder.\nhttps://aichauffeur.ai/book/?brand=aic' }), H);
await post('responder-ingest', card({ kind: 'gmail-draft', tag: 'Gmail Draft Ready', channel: 'EMAIL', route: 'SALES_OR_DEMO_INQUIRY', why: 'human', needs_shane: true, inbound: 'Pricing question', reply: 'Hi Dana,\n\nThanks for your note.\n\nShane · Founder · AI Voice Agency', thread_url: 'https://mail.google.com/mail/u/0/#all/abc', guardrail: { passed: false, trips: ['hours'] } }), H);
const unlock = await post('unlock', { passcode: PASS, remember: true });
const T = { Authorization: 'Bearer ' + unlock.j.token };
const feed = await fetch(BASE + '/api/hq?op=responder-feed', { headers: T }).then((r) => r.json());
ok('owner feed reads 3 cards with counts', feed.ok && feed.items.length === 3 && feed.counts.needs === 1 && feed.counts.staged === 1 && feed.counts.gmail === 1);
ok('mode badge text', feed.mode === 'STAGE-A DRAFT MODE · 0 AUTO-SENDS');
for (let i = 0; i < 52; i++) await post('responder-ingest', card({ inbound: 'filler ' + i }), H);
const full = await fetch(BASE + '/api/hq?op=responder-feed', { headers: T }).then((r) => r.json());
ok('ring buffer keeps the last 50', full.items.length === 50);
hq._reset();
for (const c of [card({ test: true, inbound: 'TEST card' }), card({ brand: 'aic', channel: 'IG_DM', route: 'escalate', why: 'whale', needs_shane: true, inbound: 'We run 10 limos in 3 cities. Can you route every call to the right office, even when the caller leaves a very long message like this one to test wrapping on a small phone?', reply: 'Got it. I flagged this for our founder so it gets a personal answer, fast.\nhttps://aichauffeur.ai/book/?brand=aic' }),
  card({ kind: 'gmail-draft', tag: 'Gmail Draft Ready', channel: 'EMAIL', route: 'SALES_OR_DEMO_INQUIRY', why: 'human', needs_shane: true, inbound: 'Pricing question · Hi, how much is your AI phone agent per month?', reply: 'Hi Dana,\n\nThanks for your note. Service is $497/month + talk time.\n\nShane · Founder · AI Voice Agency', thread_url: 'https://mail.google.com/mail/u/0/#all/abc' })]) await post('responder-ingest', c, H);

// ---- page ----
const { chromium, webkit } = createRequire('C:/Users/offic/Desktop/AVA-factory/adstage/package.json')('playwright');
const shots = process.argv[2];
for (const [name, eng, vw, vh] of [['chromium-1440', chromium, 1440, 900], ['webkit-390', webkit, 390, 844], ['webkit-360', webkit, 360, 800]]) {
  const b = await eng.launch(); const ctx = await b.newContext({ viewport: { width: vw, height: vh }, permissions: eng === chromium ? ['clipboard-write', 'clipboard-read'] : [] });
  const pg = await ctx.newPage(); const errs = [];
  pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); pg.on('pageerror', (e) => errs.push(String(e)));
  await pg.goto(BASE + '/hq/'); await pg.click('#pad-long'); await pg.fill('#longcode', PASS); await pg.click('#longform button[type=submit]');
  await pg.waitForFunction(() => /need you/.test((document.getElementById('pz-inbox-sub') || {}).textContent || ''), null, { timeout: 10000 });
  ok(name + ' Pulse strip shows the counts', /1 need you · 1 staged replies · 1 Gmail drafts/.test(await pg.textContent('#pz-inbox-sub')));
  await pg.click('#pz-inbox'); await pg.waitForSelector('.ibcard');
  const m = await pg.evaluate(() => { const d = document.documentElement, cols = [...document.querySelectorAll('.ibcol > .rowhead h3')].map((x) => x.textContent), small = [...document.querySelectorAll('#v-inbox button, #v-inbox a.btn, #tabbar button')].filter((x) => x.offsetParent).filter((x) => { const r = x.getBoundingClientRect(); return r.height < 44 || r.width < 44; }).length;
    return { over: d.scrollWidth - innerWidth, viewOver: document.getElementById('v-inbox').scrollWidth - document.getElementById('v-inbox').clientWidth, cols, n: document.querySelectorAll('.ibcard').length, badge: document.getElementById('ib-mode').textContent, small, first: document.querySelector('.ibcol .ibcard').className }; });
  ok(name + ' three groups, Needs Shane first', JSON.stringify(m.cols) === JSON.stringify(['Needs Shane', 'Staged replies', 'Gmail drafts']) && /needs/.test(m.first) && m.n === 3);
  ok(name + ' stage badge', m.badge.includes('STAGE-A DRAFT MODE · 0 AUTO-SENDS'));
  ok(name + ' 0 sideways scroll', m.over <= 0 && m.viewOver <= 0);
  ok(name + ' tap targets 44px+', m.small === 0);
  if (shots) { fs.mkdirSync(shots, { recursive: true }); await pg.screenshot({ path: path.join(shots, 'hq-inbox-' + name + '.png') }); }
  await pg.click('.ibcard .btn-pri'); await pg.waitForTimeout(200);
  ok(name + ' Copy Reply works', /Copied/.test(await pg.textContent('.ibcard .btn-pri')) || /Copied/.test(await pg.textContent('#toast')));
  await pg.click('.ibcol:nth-child(2) .ibcard button:has-text("Mark reviewed")'); await pg.waitForSelector('#ib-rev summary');
  ok(name + ' Mark reviewed moves the card', /Reviewed \(1\)/.test(await pg.textContent('#ib-rev')));
  await pg.evaluate(() => 0); ok(name + ' 0 console errors', errs.length === 0); if (errs.length) console.log(errs);
  // put it back for the next browser
  const f2 = await fetch(BASE + '/api/hq?op=responder-feed', { headers: T }).then((r) => r.json());
  for (const x of f2.items.filter((y) => y.reviewed)) await post('responder-review', { id: x.id, action: 'unreviewed' }, T);
  await b.close();
}
// the automation can read and remove its own test cards only, and the web-call shared secret opens the same door
const rt = await post('responder-ingest', { action: 'read-test' }, H);
ok('read-test returns test cards only', rt.j.ok && rt.j.items.length === 1 && rt.j.items.every((x) => x.test));
ok('read-test and clear-test need the secret (401)', (await post('responder-ingest', { action: 'read-test' })).s === 401 && (await post('responder-ingest', { action: 'clear-test' })).s === 401);
const base = crypto.randomBytes(24).toString('hex'); process.env.PROSPECT_WEBCALL_SECRET = base; delete process.env.HQ_FEED_SECRET;
const H2 = { Authorization: 'Bearer ' + crypto.createHmac('sha256', base).update('ava-hq-feed-v1').digest('hex') };
ok('derived web-call secret opens the feed, the raw one does not', (await post('responder-ingest', { action: 'clear-test' }, H2)).j.cleared === 1 && (await post('responder-ingest', card({}), { Authorization: 'Bearer ' + base })).s === 401);
ok('real cards survive the automation clear-test', (await fetch(BASE + '/api/hq?op=responder-feed', { headers: T }).then((r) => r.json())).items.length === 2);
await post('responder-ingest', card({ test: true }), H2);
ok('clear-test removes only the test card', (await post('responder-review', { action: 'clear-test' }, T)).j.ok && (await fetch(BASE + '/api/hq?op=responder-feed', { headers: T }).then((r) => r.json())).items.length === 2);
server.close();
const bad = out.filter((x) => !x[1]).length;
console.log((out.length - bad) + '/' + out.length + ' PASS'); process.exit(bad ? 1 : 0);
