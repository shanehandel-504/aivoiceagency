// push-talk-1227.test.mjs · Push to talk on every page (Dec 27 2026). Source and request rules; the browser checks are
// tools/push-talk-check.mjs, tools/chirp-calm-gate.mjs and tools/tap-talk-cancel-check.mjs. Nothing here places a call.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import { Readable } from 'node:stream';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const js = read('assets/js/push-talk-2027.js'), css = read('assets/css/push-talk-2027.css'), code = js.replace(/\/\*xp:start\*\/[\s\S]*?\/\*xp:end\*\//, '{}').replace(/\/\*[\s\S]*?\*\//g, '');   // the list of recordings is data: its titles may say Live Transfer

test('the two copies in this repo are the same file', () => {
  assert.equal(read('ai100x/assets/js/push-talk-2027.js'), js); assert.equal(read('ai100x/assets/css/push-talk-2027.css'), css);
});
test('the voice sheet has no box to type in, no form and no transfer button', () => {
  assert.doesNotMatch(code, /el\('(input|textarea|select|form)'/); assert.doesNotMatch(code, /transfer/i); assert.doesNotMatch(code, /<(input|textarea|form)\b/);
});
test('the sheet opens no mic and asks for no call by itself: the talk button code owns both', () => {
  assert.doesNotMatch(code, /getUserMedia/); assert.doesNotMatch(code, /create-web-call|fetch\(/); assert.doesNotMatch(code, /new Audio/);
});
test('leaving the page closes the sheet, and closing ends the talk', () => {
  assert.match(code, /addEventListener\('pagehide', function \(\) \{ if \(isOpen\) close\(\); \}\)/); assert.match(code, /P\.state !== 'idle' && P\.end\) P\.end\(''\)/);
});
test('every Chirp here is calm, and nothing in the styles loops, blurs or drops a shadow', () => {
  const slots = code.match(/AVAPuff\.slot\([^)]*\)/g); assert.ok(slots.length >= 3); slots.forEach(s => assert.match(s, /calm: true/));
  assert.doesNotMatch(css, /infinite|backdrop-filter|blur\(|box-shadow:(?!none)/); assert.match(css, /prefers-reduced-motion/);
});
test('a Push to talk button says Push to talk and nothing else, on every page and in every script that makes one', () => {
  const old = /Calls are recorded|Hi\. Ask me anything|Push once, then talk\. Uses your mic/;
  assert.match(code, /'aria-label': W\.go, tabindex/); assert.doesNotMatch(css, /\.pt-door small/);
  for (const pre of ['', 'ai100x/']) {
    const hero = read(pre + 'assets/js/ava-awakens-2027.js'); assert.doesNotMatch(hero, /Hi\. Ask me anything|aa-rim-s|aa-rim-g|is-greet/); assert.match(hero, /setAttribute\('aria-label', T\.chat\)/);
    for (const f of ['assets/js/living-widget-2027.js', 'assets/ask-band/future-console.js', 'assets/js/tap-talk-2027.js']) assert.doesNotMatch(read(pre + f), old, pre + f);
    for (const m of read(pre + 'sitemap.xml').matchAll(/<loc>\s*https:\/\/[^/<]+(\/[^<\s]*)?/g)) { const p = (m[1] || '/').slice(1), f = (!p || p.endsWith('/') ? [p + 'index.html'] : [p, p + '.html', p + '/index.html']).map(x => pre + x).find(x => fs.existsSync(path.join(ROOT, x)) && fs.statSync(path.join(ROOT, x)).isFile());
      for (const b of read(f).matchAll(/<(button|a)\b[^>]*data-(?:pt-go|aa-go|tt-talk)[^>]*>([\s\S]*?)<\/\1>/g)) assert.equal(b[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(), 'Push to talk', f); }
  }
});
test('the button words are Push to talk, and the sheet never says chat', () => {
  assert.match(code, /go: 'Push to talk', note: 'Live AI Phone Agent',/); assert.doesNotMatch(code, /\brecorded\b/i, 'only the live voice says calls are recorded (Shane, Dec 28 2026)'); assert.doesNotMatch(code.replace(/\.aa-chat/g, ''), /\bchat\b/i);
});
test('every page in the two sitemaps loads the one script once', () => {
  let n = 0; for (const [pre, host] of [['', 'https://aivoiceagency.ai'], ['ai100x/', 'https://ai100x.ai']]) for (const m of read(pre + 'sitemap.xml').matchAll(/<loc>\s*([^<\s]+)/g)) {
    const p = m[1].replace(host, '').replace(/^\//, ''), f = (!p || p.endsWith('/') ? [p + 'index.html'] : [p, p + '.html', p + '/index.html']).map(x => pre + x).find(x => fs.existsSync(path.join(ROOT, x)) && fs.statSync(path.join(ROOT, x)).isFile());
    assert.ok(f, m[1]); assert.equal(read(f).split('push-talk-2027.js').length - 1, 1, m[1]); n++; }
  assert.ok(n >= 138, String(n));
});

/* the call request: what it passes on, and what a cap looks like to the page */
const handler = createRequire(import.meta.url)(path.join(ROOT, 'api/create-web-call.js'));
let ip = 10;
async function ask(body, reply, headers) {
  const was = process.env.PROSPECT_WEBCALL_URL; process.env.PROSPECT_WEBCALL_URL = 'https://example.invalid/door'; let sent = null, out = '';
  handler._fetch = async (u, o) => { sent = JSON.parse(o.body); return { ok: reply.status === 200, status: reply.status, json: async () => reply.json }; };
  const req = Readable.from([Buffer.from(JSON.stringify(body))]); req.method = 'POST'; req.headers = Object.assign({ origin: 'https://aivoiceagency.ai', 'x-forwarded-for': '203.0.113.' + ip++ }, headers || {});
  const res = { statusCode: 200, setHeader() {}, end(x) { out = x || ''; } };
  try { await handler(req, res); } finally { handler._fetch = null; if (was === undefined) delete process.env.PROSPECT_WEBCALL_URL; else process.env.PROSPECT_WEBCALL_URL = was; }
  return { code: res.statusCode, sent, body: JSON.parse(out || '{}') };
}
const YES = { status: 200, json: { access_token: 'local-test-pass', call_id: 'local-test-call' } };
test('a talk carries the channel, the page and the visit tag, and no test flag from a live page', async () => {
  const r = await ask({ slug: 'guest', brand: 'ava', entry_page: '/pricing', sid: 'abcdefghij0123456789abcd' }, YES);
  assert.equal(r.code, 200); assert.equal(r.sent.channel, 'web_push_to_talk'); assert.equal(r.sent.entry_page, '/pricing'); assert.equal(r.sent.sid, 'abcdefghij0123456789abcd'); assert.equal('test_mode' in r.sent, false); assert.match(r.sent.vh, /^[0-9a-f]{16}$/);
});
test('a bad page path or visit tag is dropped, and the page name comes from the Referer when the page sends none', async () => {
  const r = await ask({ slug: 'guest', brand: 'ava', sid: 'NOT-A-TAG' }, YES, { referer: 'https://aivoiceagency.ai/watch' });
  assert.equal(r.sent.entry_page, '/watch'); assert.equal('sid' in r.sent, false);
  const s = await ask({ slug: 'guest', brand: 'ava', entry_page: 'javascript:alert(1)' }, YES); assert.equal('entry_page' in s.sent, false);
});
test('an automated browser is marked as a test', async () => { const r = await ask({ slug: 'guest', brand: 'ava', test_mode: true }, YES); assert.equal(r.sent.test_mode, true); });
test('a cap answer reaches the page as one word, with which cap it was', async () => {
  for (const reason of ['daily_cap', 'visitor_cap', 'token_burst']) { const r = await ask({ slug: 'guest', brand: 'ava' }, { status: 429, json: { ok: false, error: 'limit', reason } }); assert.equal(r.code, 429); assert.deepEqual(r.body, { ok: false, error: 'limit', reason }); }
  const old = await ask({ slug: 'guest', brand: 'ava' }, { status: 429, json: { error: 'daily_cap' } }); assert.deepEqual(old.body, { ok: false, error: 'limit', reason: 'daily_cap' });
});
