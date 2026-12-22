// tools/test-hq-inbox.mjs · /hq/ "Inbox / Drafts" check (Dec 20 2026, Approve & Send added Dec 21). Runs the real API handler on a local
// port with a throwaway passcode and feed secret and in-memory storage, then opens the page in Playwright at 390x844, 360x800 and 1440x900.
// The sender is a stand-in inside this file: it claims the card and reports like the real one, and sends nothing.
// Run: node tools/test-hq-inbox.mjs [screenshot-dir]     (exit 1 on any failure). Nothing leaves this machine.
//      node tools/test-hq-inbox.mjs --api                API checks only, no browser. Without a browser the page checks count as a failure.
// The rules behind the taps have their own offline test: node --test tools/tests/hq-inbox-v22.test.mjs
import http from 'http'; import fs from 'fs'; import path from 'path'; import crypto from 'crypto';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const PASS = String(crypto.randomInt(100000, 999999)), FEED = crypto.randomBytes(24).toString('hex');
delete process.env.BLOB_READ_WRITE_TOKEN; delete process.env.HQ_FEED_SECRET_SHA256; delete process.env.HQ_SEND_HOOK_URL;
process.env.HQ_FEED_SECRET = FEED;
const hq = require(path.join(ROOT, 'api/_hq/index.js'));
process.env.HQ_PASSCODE_HASH = hq.hashFor(PASS);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
// The only outside call the handler may make here is the ping to the sender. It is answered in this file.
const SENDER = { up: true, pings: [] };
async function standIn(url, q) {
  if (!/\/webhook\/hq-approve-send-v1$/.test(String(url))) throw new Error('no outside calls in this check');
  const b = JSON.parse(q.body); SENDER.pings.push(b); if (!SENDER.up) return { ok: false, status: 404 };
  setTimeout(async () => { const c = await post('responder-claim', b, H); if (c.j.ok) await post('responder-sent', { id: b.id, aid: b.aid, ok: true, standin: c.j.card.test === true }, H); }, 150);
  return { ok: true, status: 200 };
}
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/api/hq') {
    res.status = (c) => { res.statusCode = c; return res; }; res.json = (o) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
    if (u.searchParams.get('op') === 'pulse') { res.setHeader('Content-Type', 'application/json'); return res.end('{"ok":true,"sites":[],"counters":{},"n8n":{"budget":10000,"usedEst":1,"monthEst":1},"at":' + Date.now() + '}'); }
    return hq.handler(req, res, standIn);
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
const H = { Authorization: 'Bearer ' + FEED };
const now = Date.now(), nap = (ms) => new Promise((r) => setTimeout(r, ms));
const card = (o) => Object.assign({ feed: 'responder', kind: 'staged-reply', stage: 'A', version: '2.2', tag: '[STAGED AI REPLY]', sent: false, at: new Date(now).toISOString(),
  brand: 'ava', channel: 'SMS', contactId: 'checkContact01', route: 'answer', why: 'price', inbound: 'How much is it per month?', reply: '$497/month + talk time. Month to month.\nhttps://aivoiceagency.ai/book?brand=ava',
  needs_shane: false, guardrail: { passed: true, trips: [] }, thread_url: 'https://app.gohighlevel.com/v2/location/x/conversations/conversations/y' }, o);
// ---- API ----
ok('ingest without the secret is refused (401)', (await post('responder-ingest', card({}))).s === 401);
ok('ingest with a wrong secret is refused (401)', (await post('responder-ingest', card({}), { Authorization: 'Bearer ' + 'x'.repeat(48) })).s === 401);
ok('feed without the passcode is refused (401)', (await fetch(BASE + '/api/hq?op=responder-feed')).status === 401);
ok('ingest with the secret works', (await post('responder-ingest', card({ test: true }), H)).j.ok);
await post('responder-ingest', card({ brand: 'aic', channel: 'IG_DM', route: 'escalate', why: 'whale', needs_shane: true, inbound: 'We run 10 limos in 3 cities. Can you route every call to the right office?', owner_alert: 'FOLLOW-UP [WHALE]', reply: 'Got it. I flagged this for our founder.\nhttps://aichauffeur.ai/book/?brand=aic' }), H);
await post('responder-ingest', card({ kind: 'gmail-draft', tag: 'Gmail Draft Ready', channel: 'EMAIL', route: 'SALES_OR_DEMO_INQUIRY', why: 'human', needs_shane: true, inbound: 'Pricing question', reply: 'Hi Dana,\n\nThanks for your note.\n\nShane · Founder · AI Voice Agency', thread_url: 'https://mail.google.com/mail/u/0/#all/abc', guardrail: { passed: false, trips: ['hours'] } }), H);
const unlock = await post('unlock', { passcode: PASS, remember: true });
const T = { Authorization: 'Bearer ' + unlock.j.token };
const feed = await fetch(BASE + '/api/hq?op=responder-feed', { headers: T }).then((r) => r.json());
ok('owner feed reads 3 cards with counts', feed.ok && feed.items.length === 3 && feed.counts.needs === 1 && feed.counts.staged === 1 && feed.counts.gmail === 1);
ok('mode text and lock', feed.mode === 'STAGE LOCK ON · 0 AUTO-SENDS' && feed.lock === true);
// ---- Approve & Send, through the real doors ----
const readFeed = () => fetch(BASE + '/api/hq?op=responder-feed', { headers: T }).then((r) => r.json());
const tid = feed.items.find((x) => x.test).id, gid = feed.items.find((x) => x.kind === 'gmail-draft').id;
ok('approve needs the owner token: no key 401, feed key 401', (await post('responder-approve', { id: tid })).s === 401 && (await post('responder-approve', { id: tid }, H)).s === 401);
ok('claim, sent and desk need the feed secret: owner token 401', (await Promise.all(['responder-claim', 'responder-sent', 'responder-desk'].map((op) => post(op, { id: tid, aid: 'a'.repeat(24) }, T)))).every((r) => r.s === 401));
ok('a Gmail draft is not sendable from here', (await post('responder-approve', { id: gid }, T)).j.reason === 'gmail-draft' && SENDER.pings.length === 0);
SENDER.up = false; const off = await post('responder-approve', { id: tid }, T); SENDER.up = true;
ok('sender offline: said so, and the card can be tapped again', off.j.reason === 'sender-offline' && (await readFeed()).items.find((x) => x.id === tid).sendable === true);
const two = await Promise.all([post('responder-approve', { id: tid }, T), post('responder-approve', { id: tid }, T)]); await nap(600);
const done = (await readFeed()).items.find((x) => x.id === tid);
ok('double tap: one approval, one ping, sent to the stand-in only', two.filter((r) => r.j.ok).length === 1 && SENDER.pings.length === 2 && done.approval.state === 'sent' && done.approval.standin === true && done.reviewed === true);
ok('a test never moves the meter, and the feed never shows the approval id', (await readFeed()).meter.sms.n === 0 && !JSON.stringify(await readFeed()).includes(SENDER.pings[1].aid));
// ---- the board as a guard: a STOP that lands after a reply was drafted, and a sign-in made with the board's read key ----
const early = (await post('responder-ingest', card({ contactId: 'checkContact02', test: true }), H)).j.id; await post('responder-ingest', card({ contactId: 'checkContact02', test: true, route: 'stop', why: 'stop', inbound: 'STOP', reply: null }), H);
const shut = await readFeed(), held = shut.items.find((x) => x.id === early), quiet = shut.items.find((x) => x.route === 'stop');
ok('a STOP that came in later shuts the tap on the older reply', held.whyNot === 'opted-out' && (await post('responder-approve', { id: early }, T)).j.reason === 'opted-out' && SENDER.pings.length === 2);
ok('a STOP card is counted by itself, and says why in plain words', shut.counts.stopped === 1 && typeof quiet.whyText === 'string' && quiet.whyText.length > 3 && !/[:_]/.test(quiet.whyText) && quiet.tripText === '');
const keep = process.env.HQ_PASSCODE_HASH; delete process.env.HQ_PASSCODE_HASH; process.env.ANALYTICS_BRIDGE_TOKEN = 'read-key-' + crypto.randomBytes(12).toString('hex');
const RO = { Authorization: 'Bearer ' + (await post('unlock', { passcode: process.env.ANALYTICS_BRIDGE_TOKEN })).j.token }, no = await post('responder-approve', { id: early }, RO);
ok("the board's read key opens the screen but cannot send (403)", (await fetch(BASE + '/api/hq?op=responder-feed', { headers: RO })).status === 200 && no.s === 403 && no.j.reason === 'guard-not-set');
process.env.HQ_PASSCODE_HASH = keep; delete process.env.ANALYTICS_BRIDGE_TOKEN;
ok('a body over the cap is refused (413)', (await post('responder-ingest', card({ pad: 'x'.repeat(12000) }), H)).s === 413 && (await post('responder-review', { id: early, pad: 'x'.repeat(2000) }, T)).s === 413);
for (let i = 0; i < 52; i++) await post('responder-ingest', card({ inbound: 'filler ' + i }), H);
const full = await fetch(BASE + '/api/hq?op=responder-feed', { headers: T }).then((r) => r.json());
ok('the list keeps 50, and the open card that needs Shane is one of them', full.items.length === 50 && full.items.some((x) => x.needs && x.channel === 'IG_DM'));
hq._reset();
for (const c of [card({ test: true, inbound: 'TEST card' }), card({ brand: 'aic', channel: 'IG_DM', route: 'escalate', why: 'whale', needs_shane: true, inbound: 'We run 10 limos in 3 cities. Can you route every call to the right office, even when the caller leaves a very long message like this one to test wrapping on a small phone?', reply: 'Got it. I flagged this for our founder so it gets a personal answer, fast.\nhttps://aichauffeur.ai/book/?brand=aic' }),
  card({ kind: 'gmail-draft', tag: 'Gmail Draft Ready', channel: 'EMAIL', route: 'SALES_OR_DEMO_INQUIRY', why: 'human', needs_shane: true, inbound: 'Pricing question · Hi, how much is your AI phone agent per month?', reply: 'Hi Dana,\n\nThanks for your note. Service is $497/month + talk time.\n\nShane · Founder · AI Voice Agency', thread_url: 'https://mail.google.com/mail/u/0/#all/abc' })]) await post('responder-ingest', c, H);

// ---- page ----
// Playwright: the Dell's copy, or the one that sits next to this Node. WebKit where it is installed, else Chromium at the same size.
function pw() { for (const from of ['C:/Users/offic/Desktop/AVA-factory/adstage/package.json', path.join(path.dirname(process.execPath), '../lib/node_modules/x.js'), import.meta.url]) { try { return createRequire(from)('playwright'); } catch (e) {} } return null; }
const PW = process.argv.includes('--api') ? null : pw(), shots = process.argv.slice(2).find((x) => !x.startsWith('--'));
if (!PW) { if (process.argv.includes('--api')) console.log('SKIP page checks (--api)'); else ok('page checks ran (Playwright found)', false); }
for (const [want, vw, vh] of PW ? [['chromium', 1440, 900], ['webkit', 390, 844], ['webkit', 360, 800]] : []) {
  let b, eng = want; try { b = await PW[want].launch(); } catch (e) { eng = 'chromium'; b = await PW.chromium.launch(); }
  const name = eng + '-' + vw, ctx = await b.newContext({ viewport: { width: vw, height: vh }, permissions: eng === 'chromium' ? ['clipboard-write', 'clipboard-read'] : [] });
  const pg = await ctx.newPage(); const errs = [];
  pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); pg.on('pageerror', (e) => errs.push(String(e)));
  await pg.goto(BASE + '/hq/'); await pg.click('#pad-long'); await pg.fill('#longcode', PASS); await pg.click('#longform button[type=submit]');
  await pg.waitForFunction(() => /need you/.test((document.getElementById('pz-inbox-sub') || {}).textContent || ''), null, { timeout: 10000 });
  ok(name + ' Pulse strip shows the counts', /1 need you · 1 staged replies · 1 Gmail drafts/.test(await pg.textContent('#pz-inbox-sub')));
  await pg.click('#pz-inbox'); await pg.waitForSelector('.ibcard');
  const m = await pg.evaluate(() => { const d = document.documentElement, cols = [...document.querySelectorAll('.ibcol > .rowhead h3')].map((x) => x.textContent), small = [...document.querySelectorAll('#v-inbox button, #v-inbox a.btn, #tabbar button')].filter((x) => x.offsetParent).filter((x) => { const r = x.getBoundingClientRect(); return r.height < 44 || r.width < 44; }).length;
    return { over: d.scrollWidth - innerWidth, viewOver: document.getElementById('v-inbox').scrollWidth - document.getElementById('v-inbox').clientWidth, cols, n: document.querySelectorAll('.ibcard').length, badge: document.getElementById('ib-mode').textContent, small, first: document.querySelector('.ibcol .ibcard').className }; });
  ok(name + ' three groups, Needs Shane first', JSON.stringify(m.cols) === JSON.stringify(['Needs Shane', 'Staged replies', 'Gmail drafts']) && /needs/.test(m.first) && m.n === 3);
  ok(name + ' stage badge', m.badge.includes('STAGE LOCK ON · 0 AUTO-SENDS'));
  ok(name + ' 0 sideways scroll', m.over <= 0 && m.viewOver <= 0);
  ok(name + ' tap targets 44px+', m.small === 0);
  if (shots) { fs.mkdirSync(shots, { recursive: true }); await pg.screenshot({ path: path.join(shots, 'hq-inbox-' + name + '.png') }); }
  const copy = pg.locator('.ibcard button:has-text("Copy Reply")').first(); await copy.click(); await pg.waitForTimeout(200);
  ok(name + ' Copy Reply works', /Copied/.test(await pg.textContent('.ibcard')) || /Copied/.test(await pg.textContent('#toast')));
  // Approve & Send on the test card: undo first, then let it go. It ends at the stand-in in this file.
  const go = pg.locator('.ibcol:nth-child(2) .ibcard button:has-text("Approve & Send")'), before = SENDER.pings.length;
  ok(name + ' the test card says it goes nowhere', /goes nowhere/.test(await go.textContent()));
  const btn = pg.locator('.ibcol:nth-child(2) .ibcard .ibgo'); await btn.click(); await pg.waitForTimeout(900); await btn.click(); await pg.waitForTimeout(4300);
  ok(name + ' Undo stops it: the sender was never told', SENDER.pings.length === before);
  await btn.click(); await pg.waitForFunction(() => /Sent .*test, went nowhere/.test(document.getElementById('v-inbox').textContent), null, { timeout: 15000 }).catch(() => {});
  ok(name + ' Approve & Send ends as "Sent (test, went nowhere)" with one ping', SENDER.pings.length === before + 1 && /test, went nowhere/.test(await pg.textContent('#v-inbox')));
  await pg.click('.ibcol .ibcard.needs button:has-text("Mark reviewed")'); await pg.waitForFunction(() => /Reviewed \([12]\)/.test((document.querySelector('#ib-rev summary') || {}).textContent || ''), null, { timeout: 5000 }).catch(() => {});
  ok(name + ' Mark reviewed moves the card', /Reviewed \([12]\)/.test(await pg.textContent('#ib-rev')));
  ok(name + ' 0 console errors', errs.length === 0); if (errs.length) console.log(errs);
  await b.close();
  // put it back for the next browser: a fresh test card, and the reviewed one open again
  const f2 = await readFeed(); await post('responder-ingest', { action: 'clear-test' }, H); await post('responder-ingest', card({ test: true, inbound: 'TEST card' }), H);
  for (const x of f2.items.filter((y) => y.reviewed && !y.test)) await post('responder-review', { id: x.id, action: 'unreviewed' }, T);
}
// the automation can read and remove its own test cards only, and a fingerprint in hosting is enough to check the key
const rt = await post('responder-ingest', { action: 'read-test' }, H);
ok('read-test returns test cards only', rt.j.ok && rt.j.items.length === 1 && rt.j.items.every((x) => x.test));
ok('read-test and clear-test need the secret (401)', (await post('responder-ingest', { action: 'read-test' })).s === 401 && (await post('responder-ingest', { action: 'clear-test' })).s === 401);
const base = crypto.randomBytes(24).toString('hex'); const print = crypto.createHash('sha256').update(base).digest('hex'); process.env.HQ_FEED_SECRET_SHA256 = print; delete process.env.HQ_FEED_SECRET;
const H2 = { Authorization: 'Bearer ' + base };
ok('fingerprint check opens for the key, never for the fingerprint', (await post('responder-ingest', { action: 'clear-test' }, H2)).j.cleared === 1 && (await post('responder-ingest', card({}), { Authorization: 'Bearer ' + print })).s === 401);
ok('real cards survive the automation clear-test', (await fetch(BASE + '/api/hq?op=responder-feed', { headers: T }).then((r) => r.json())).items.length === 2);
await post('responder-ingest', card({ test: true }), H2);
ok('clear-test removes only the test card', (await post('responder-review', { action: 'clear-test' }, T)).j.ok && (await fetch(BASE + '/api/hq?op=responder-feed', { headers: T }).then((r) => r.json())).items.length === 2);
server.close();
ok('only the sender address was ever called, and only with two ids', SENDER.pings.every((p) => Object.keys(p).sort().join() === 'aid,id'));
const bad = out.filter((x) => !x[1]).length;
console.log((out.length - bad) + '/' + out.length + ' PASS'); process.exit(bad ? 1 : 0);
