// continuity.test.js · offline proof for api/_ask/continuity.js and its hook in api/ask.js.
// Run: node tools/continuity/continuity.test.js      No network, no automation run, no real secret, $0.
'use strict';
const assert = require('assert');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const ROOT = path.join(__dirname, '..', '..');
const C = require(path.join(ROOT, 'api/_ask/continuity.js'));
const SECRET = crypto.randomBytes(32).toString('hex');     // made fresh on every run, never printed
const OTHER = crypto.randomBytes(32).toString('hex');
const DAY = 86400000, NOW = Date.UTC(2026, 11, 23, 6, 0, 0);
let n = 0, failed = 0;
const t = (name, fn) => { n++; try { fn(); console.log('ok   ' + String(n).padStart(2) + '  ' + name); } catch (e) { failed++; console.log('FAIL ' + String(n).padStart(2) + '  ' + name + '\n        ' + e.message); } };
const b64u = s => Buffer.from(s).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const base = { brand: 'ava', first_name: 'Dan', business_type: 'plumbing', pains: ['missed calls', 'after-hours calls'], booked: false };
const mint = (p, o) => C.mintContinuityToken(Object.assign({}, base, p), SECRET, Object.assign({ now: NOW }, o));
const ok = (tok, brand, at) => C.verifyContinuityToken(tok, brand || 'ava', SECRET, { now: at || NOW + 1000 });

// ---- a good token ----
t('token has the v1.<payload>.<sig> shape', () => assert.match(mint(), /^v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/));
t('a fresh token verifies and hands back the five safe fields', () => {
  const v = ok(mint()); assert.deepStrictEqual({ brand: v.brand, first_name: v.first_name, business_type: v.business_type, pains: v.pains, booked: v.booked },
    { brand: 'ava', first_name: 'Dan', business_type: 'plumbing', pains: ['missed calls', 'after-hours calls'], booked: false });
});
t('expiry is exactly 14 days after issue', () => assert.strictEqual(ok(mint()).exp, Math.floor(NOW / 1000) + 14 * 86400));
t('still good on day 13', () => assert.ok(ok(mint(), 'ava', NOW + 13 * DAY)));
t('expired one second after day 14', () => assert.strictEqual(ok(mint(), 'ava', NOW + 14 * DAY + 1000), null));
t('a longer life than 14 days cannot be minted', () => assert.strictEqual(ok(mint({}, { ttl: 90 * 86400 })).exp, Math.floor(NOW / 1000) + 14 * 86400));
t('booked true survives the round trip', () => assert.strictEqual(ok(mint({ booked: true })).booked, true));

// ---- tampering ----
t('one changed signature character is refused', () => { const k = mint(); const last = k.slice(-1) === 'A' ? 'B' : 'A'; assert.strictEqual(ok(k.slice(0, -1) + last), null); });
t('a swapped payload under the old signature is refused', () => {
  const [v, , sig] = mint().split('.');
  const forged = b64u(JSON.stringify({ b: 'ava', n: 'Mallory', t: 'plumbing', p: [], k: 1, x: Math.floor(NOW / 1000) + 86400 }));
  assert.strictEqual(ok(v + '.' + forged + '.' + sig), null);
});
t('a token signed with another secret is refused', () => assert.strictEqual(ok(C.mintContinuityToken(base, OTHER, { now: NOW })), null));
t('a validly signed token with a 60-day expiry is refused', () => {
  const key = crypto.createHmac('sha256', SECRET).update('continuity-token-v1').digest();
  const body = b64u(JSON.stringify({ b: 'ava', n: 'Dan', t: 'plumbing', p: [], k: 0, x: Math.floor(NOW / 1000) + 60 * 86400 }));
  const sig = b64u(crypto.createHmac('sha256', key).update('v1.' + body).digest());
  assert.strictEqual(ok('v1.' + body + '.' + sig), null);
});
t('junk, empty and wrong-version strings are refused', () => { for (const x of ['', 'abc', 'v2.aaaaaaaa.' + 'a'.repeat(43), null, undefined, 42, {}]) assert.strictEqual(ok(x), null); });
t('an oversized token is refused', () => assert.strictEqual(ok('v1.' + 'a'.repeat(700) + '.' + 'a'.repeat(43)), null));

// ---- cross-brand replay ----
t('an ava token replayed on aic is refused', () => assert.strictEqual(ok(mint(), 'aic'), null));
t('an ava token replayed on ai100x is refused', () => assert.strictEqual(ok(mint(), 'ai100x'), null));
t('an aic token works on aic and nowhere else', () => { const k = mint({ brand: 'aic' }); assert.ok(ok(k, 'aic')); assert.strictEqual(ok(k, 'ava'), null); });
t('an unknown brand cannot be minted or checked', () => { assert.strictEqual(mint({ brand: 'evil' }), null); assert.strictEqual(ok(mint(), 'evil'), null); });

// ---- nothing personal rides in the token ----
const dirty = mint({ first_name: '[TEST] Dan 414-555-0148', business_type: 'plumbing dan@example.com 12 Birch Lane $89 www.site.com', pains: ['Missed Calls', 'call 414 555 0148', 'x', 'slow callbacks', 'a fifth tag'],
  phone: '+14145550148', email: 'dan@example.com', address: '12 Birch Lane', transcript: 'hello', price: 1, setup_fee: '$0' });
const dv = ok(dirty), dj = JSON.stringify(dv), raw = Buffer.from(dirty.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
t('"[TEST]" and digits leave the first name', () => assert.strictEqual(dv.first_name, 'Dan'));
t('an injected phone number is stripped (signed payload and result)', () => { assert.doesNotMatch(raw.replace(/"[kx]":\d+/g, ''), /\d/); assert.doesNotMatch(dj.replace(/"exp":\d+/, ''), /\d/); });
t('an injected email is stripped', () => { assert.doesNotMatch(raw, /@|example/); assert.doesNotMatch(dj, /@|example/); });
t('a street address and a dollar figure are stripped', () => { assert.doesNotMatch(raw, /Birch|Lane|\$|89|site\.com/); assert.strictEqual(dv.business_type, 'plumbing'); });
t('unknown keys (phone, email, transcript, price) never enter the payload', () => assert.deepStrictEqual(Object.keys(JSON.parse(raw)).sort(), ['b', 'k', 'n', 'p', 't', 'x']));
t('pains are capped at three short tags', () => assert.deepStrictEqual(dv.pains, ['missed calls', 'call', 'slow callbacks']));
t('first name is capped at 24 and business type at 40 characters', () => { const v = ok(mint({ first_name: 'A'.repeat(60), business_type: ('heating and cooling ').repeat(6) })); assert.ok(v.first_name.length <= 24 && v.business_type.length <= 40); });
t('a placeholder name such as "Unknown" becomes empty', () => assert.strictEqual(ok(mint({ first_name: 'Unknown' })).first_name, ''));
t('booked must be a real true: the word "yes" stays false', () => assert.strictEqual(ok(mint({ booked: 'yes' })).booked, false));

// ---- missing secret fails safe ----
t('no secret: mint gives null', () => { assert.strictEqual(C.mintContinuityToken(base, ''), null); assert.strictEqual(C.mintContinuityToken(base, undefined), null); });
t('no secret: verify gives null even for a real token', () => { delete process.env.CONTINUITY_SECRET; assert.strictEqual(C.verifyContinuityToken(mint(), 'ava', '', { now: NOW }), null); assert.strictEqual(C.verifyContinuityToken(mint(), 'ava', undefined, { now: NOW }), null); });
t('a short secret counts as no secret', () => { assert.strictEqual(C.mintContinuityToken(base, 'short'), null); assert.strictEqual(C.verifyContinuityToken(mint(), 'ava', 'short'), null); });

// ---- greeting and hand-off fields ----
t('banner reads word for word', () => assert.strictEqual(C.banner(ok(mint())), 'Welcome back, Dan — picking up from your plumbing call.'));
t('banner drops a missing name or business type cleanly', () => { assert.strictEqual(C.banner(ok(mint({ first_name: '' }))), 'Welcome back — picking up from your plumbing call.'); assert.strictEqual(C.banner(ok(mint({ business_type: '' }))), 'Welcome back, Dan — picking up from your call.'); });
t('dynamic variables are strings and carry booked_status', () => { const d = C.dynamicVariables(ok(mint({ booked: true }))); assert.strictEqual(d.booked_status, 'booked'); assert.ok(Object.values(d).every(x => typeof x === 'string')); });
t('reply fields never carry the token, the expiry or the brand secret', () => { const r = C.replyFields(ok(mint())); assert.deepStrictEqual(Object.keys(r).sort(), ['context', 'context_banner']); assert.deepStrictEqual(Object.keys(r.context).sort(), ['booked', 'business_type', 'first_name', 'pains']); });
t('chips follow the booked state', () => { assert.strictEqual(C.chipsFor({ booked: false })[0], 'How does $497/month + talk time work?'); assert.strictEqual(C.chipsFor({ booked: true })[0], 'What should I bring to my 20-minute Discovery Call?'); });
t('the preview demo caller is fixed and needs the number 1 or 2', () => { assert.strictEqual(C.demoContext('aic', 2).booked, true); assert.strictEqual(C.demoContext('ava', 1).first_name, 'Dan'); assert.strictEqual(C.demoContext('ava', 'Dan'), null); assert.strictEqual(C.demoContext('ava', 3), null); });

// ---- the hook in /api/ask, with the real handler (no network: every outside switch is off) ----
for (const k of ['CHAT_AGENT_LIVE', 'GEMINI_API_KEY', 'ASK_SEARCH_LIVE', 'ASK_LOG_LIVE']) delete process.env[k];
process.env.CONTINUITY_SECRET = SECRET;
const handler = require(path.join(ROOT, 'api/ask.js'));
let ipn = 0;
const call = body => new Promise(resolve => {
  const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { resolve({ code: this.statusCode, j: b ? JSON.parse(b) : null }); } };
  handler({ method: 'POST', headers: { 'x-forwarded-for': '10.9.' + (ipn++) + '.1', origin: 'https://aivoiceagency.ai' }, body }, res);
});
(async () => {
  const live = C.mintContinuityToken(base, SECRET);
  const at = async (name, fn) => { n++; try { await fn(); console.log('ok   ' + String(n).padStart(2) + '  ' + name); } catch (e) { failed++; console.log('FAIL ' + String(n).padStart(2) + '  ' + name + '\n        ' + e.message); } };
  await at('/api/ask hello + good token returns the greeting', async () => { const r = await call({ hello: true, brand: 'ava', c: live }); assert.strictEqual(r.code, 200); assert.strictEqual(r.j.context_banner, 'Welcome back, Dan — picking up from your plumbing call.'); assert.strictEqual(r.j.context.booked, false); });
  await at('/api/ask answers a chip and keeps the greeting on the reply', async () => { const r = await call({ q: 'Can I keep my existing phone number?', brand: 'ava', src: 'band', c: live }); assert.strictEqual(r.j.mode, 'brain'); assert.match(r.j.reply, /keep your existing phone number/i); assert.ok(r.j.context_banner); });
  await at('/api/ask with a tampered token answers as a normal visitor (no greeting)', async () => { const r = await call({ q: 'Can I keep my existing phone number?', brand: 'ava', src: 'band', c: live.slice(0, -2) + 'zz' }); assert.strictEqual(r.j.ok, true); assert.strictEqual(r.j.context_banner, undefined); assert.strictEqual(r.j.context, undefined); });
  await at('/api/ask refuses an ava token sent as aic (no greeting)', async () => { const r = await call({ hello: true, brand: 'aic', c: live }); assert.strictEqual(r.j.context_banner, undefined); });
  await at('/api/ask never echoes the token', async () => { const r = await call({ q: 'How does Live Transfer work?', brand: 'ava', src: 'band', c: live }); assert.ok(!JSON.stringify(r.j).includes(live.split('.')[2])); });
  await at('/api/ask with no secret set ignores a real token', async () => { delete process.env.CONTINUITY_SECRET; const r = await call({ hello: true, brand: 'ava', c: live }); assert.strictEqual(r.j.ok, true); assert.strictEqual(r.j.context_banner, undefined); process.env.CONTINUITY_SECRET = SECRET; });
  await at('all six chips get a sure answer on all three brands', async () => { for (const b of C.BRANDS) for (const q of C.CHIPS.open.concat(C.CHIPS.booked)) { const r = await call({ q, brand: b, src: 'band', demo_c: 1 }); assert.strictEqual(r.j.mode, 'brain', b + ' · ' + q + ' · ' + r.j.mode); assert.ok(r.j.reply.length > 20); } });
  await at('the price lock holds on every chip answer ($497 and $250 only, no per-minute cents)', async () => { for (const b of C.BRANDS) for (const q of C.CHIPS.open.concat(C.CHIPS.booked)) { const r = await call({ q, brand: b, src: 'band' }); const d = (r.j.reply.match(/\$\s?\d[\d,]*/g) || []).filter(x => !/^\$\s?(497|250)$/.test(x)); assert.deepStrictEqual(d, []); assert.doesNotMatch(r.j.reply, /\d\s*(¢|cents)/i); } });
  await at('top-level api/*.js count is 12', async () => assert.strictEqual(fs.readdirSync(path.join(ROOT, 'api')).filter(f => /\.js$/.test(f)).length, 12));
  const snip = path.join(__dirname, 'n8n-staged-continuity-token-snippet-2026-12-22.js');
  if (fs.existsSync(snip)) {
    const code = fs.readFileSync(snip, 'utf8');
    const run = (json, vars) => new Function('$input', '$vars', 'require', code)({ first: () => ({ json }) }, vars, require)[0].json;
    await at('the staged automation snippet mints a token this service accepts', async () => {
      const out = run({ brand: 'ava', first: '[TEST] Dan', business_type: 'plumbing', pains: ['missed calls'], discovery_booked: false, page_url: 'https://aivoiceagency.ai/your-call/ABC123' }, { CONTINUITY_SECRET: SECRET });
      const tok = new URLSearchParams(new URL(out.page_url_c).hash.slice(1)).get('c'); assert.strictEqual(new URL(out.page_url_c).search, ''); const v = C.verifyContinuityToken(tok, 'ava', SECRET);
      assert.ok(v); assert.strictEqual(v.first_name, 'Dan'); assert.strictEqual(v.business_type, 'plumbing'); assert.ok(v.exp - Math.floor(Date.now() / 1000) <= 14 * 86400);
    });
    await at('the snippet with no secret leaves the link untouched', async () => { const out = run({ brand: 'aic', first: 'Mark', page_url: 'https://aichauffeur.ai/trip/XYZ' }, {}); assert.strictEqual(out.page_url_c, 'https://aichauffeur.ai/trip/XYZ'); });
    await at('the snippet cleans every field exactly the way the site does', async () => {
      const inputs = ['plumbing dan@example.com 12 Birch Lane $89 www.site.com', '[TEST] Dan', 'heating & cooling', 'Suite 200 dental office', "O'Brien's roofing / gutters", 'limo — 25 cars', 'x'.repeat(60), 'multi location plumbing heating cooling and drain work', 'unknown', 'José', 'call 414 555 0100 now', '  ', 'https://a.co/x roofing', 'Mary & Bob', '-dash-'];
      for (const x of inputs) {
        const out = run({ brand: 'ava', first: x, business_type: x, pains: [x, x, 'missed calls'], discovery_booked: true, page_url: 'https://aivoiceagency.ai/your-call/ABC123#plan' }, { CONTINUITY_SECRET: SECRET });
        assert.ok(out.page_url_c.startsWith('https://aivoiceagency.ai/your-call/ABC123#plan&c=v1.'));
        const p = JSON.parse(Buffer.from(out.page_url_c.split('c=v1.')[1].split('.')[0], 'base64url').toString('utf8'));
        const c = C.clean({ brand: 'ava', first_name: x, business_type: x, pains: [x, x, 'missed calls'], booked: true });
        assert.deepStrictEqual([p.n, p.t, p.p, p.k], [c.first_name, c.business_type, c.pains, 1], x);
      }
    });
    await at('the snippet is 15 lines of code or fewer', async () => assert.ok(code.split('\n').filter(l => l.trim() && !/^\s*\/\//.test(l)).length <= 15));
  }
  console.log('\n' + (n - failed) + ' of ' + n + ' passed');
  process.exit(failed ? 1 : 0);
})();
