// The living widget, the two-box consent card and the gated checkout button (Dec 25 2026, v11.1 and v11.2).
// Nothing here leaves this machine: every outside request goes to a mock.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), require = createRequire(import.meta.url);
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
for (const k of ['STRIPE_CHECKOUT_WEBHOOK', 'STRIPE_LIVE_CHECKOUT_ENABLED', 'PHONE_PLAN_WEBHOOK']) delete process.env[k];
const PLAN = require(ROOT + '/api/plan.js');

const SMS = 'Yes, text me my phone plan and setup follow-ups from AI Voice Agency at this number. Msg frequency varies. Msg & data rates may apply. Reply STOP to opt out, HELP for help.';
const MAIL = 'Yes, email me my phone plan and setup ideas from AI Voice Agency. Unsubscribe anytime.';
const AT = '2026-12-25T23:00:00.000Z';
let ip = 0;
async function call(method, body, origin = 'https://aivoiceagency.ai') {
  const out = { h: {} };
  await PLAN({ method, headers: { origin, 'x-forwarded-for': '10.8.' + (++ip >> 8) + '.' + (ip & 255) }, body },
    { setHeader(k, v) { out.h[k.toLowerCase()] = v; }, end(s) { out.b = s ? JSON.parse(s) : null; }, set statusCode(c) { out.s = c; }, get statusCode() { return out.s; } });
  return out;
}
const lead = more => Object.assign({ kind: 'phone-plan', brand: 'ava', first: 'Pat', email: 'pat@example.com', plan: [['Routine calls', 'Book the job']], page: '/' }, more);
const realFetch = globalThis.fetch;
test.afterEach(() => { globalThis.fetch = realFetch; for (const k of ['STRIPE_CHECKOUT_WEBHOOK', 'STRIPE_LIVE_CHECKOUT_ENABLED', 'PHONE_PLAN_WEBHOOK']) delete process.env[k]; });

test('the two follow-up boxes are two separate yes-or-no answers, each with its own receipt', async () => {
  const mail = await call('POST', lead({ email_ok: { on: true, text: MAIL, at: AT }, sms: { on: false } }));
  assert.equal(mail.s, 200); assert.equal(mail.b.consent_email, true); assert.equal(mail.b.consent_sms, false);
  const text = await call('POST', lead({ phone: '5'.repeat(10), sms: { on: true, text: SMS, at: AT }, email_ok: { on: false } }));
  assert.equal(text.s, 200); assert.equal(text.b.consent_sms, true); assert.equal(text.b.consent_email, false);
});
test('a text yes with no mobile number is turned down, and so is a yes whose words are not the disclosure', async () => {
  assert.equal((await call('POST', lead({ sms: { on: true, text: SMS, at: AT } }))).s, 400);
  assert.equal((await call('POST', lead({ phone: '5'.repeat(10), sms: { on: true, text: 'Yes, text me.', at: AT } }))).s, 400);
});
test('with no automation set, nothing is sent and the page is never told "queued"', async () => {
  let sent = 0; globalThis.fetch = async () => { sent++; return { ok: true, json: async () => ({}) }; };
  const r = await call('POST', lead({ email_ok: { on: true, text: MAIL, at: AT } }));
  assert.equal(sent, 0); assert.equal(r.b.mode, 'preview'); assert.equal(r.b.queued, undefined); assert.equal(r.b.consent_submitted, true);
});
test('with the automation set, the plan is queued and the live talk is told (call_id, consent_submitted)', async () => {
  process.env.PHONE_PLAN_WEBHOOK = 'https://example.invalid/hook'; let got = null;
  globalThis.fetch = async (u, init) => { got = JSON.parse(init.body); return { ok: true, json: async () => ({}) }; };
  const r = await call('POST', lead({ email_ok: { on: true, text: MAIL, at: AT }, call_id: 'call_abc12345' }));
  assert.equal(r.b.queued, true); assert.equal(r.b.mode, 'received');
  assert.equal(got.call_id, 'call_abc12345'); assert.equal(got.consent_submitted, true); assert.equal(got.consent_email, true); assert.equal(got.consent_sms, false);
  assert.ok(!('consent_followup' in got), 'the old one-box answer is not reused');
});
test('checkout is off until its automation is set, and test mode until the live switch says exactly "true"', async () => {
  assert.deepEqual((await call('GET')).b, { ok: true, checkout: false, checkout_mode: 'off' });
  assert.equal((await call('POST', { kind: 'checkout', brand: 'ava' })).s, 503);
  process.env.STRIPE_CHECKOUT_WEBHOOK = 'https://example.invalid/pay';
  assert.equal((await call('GET')).b.checkout_mode, 'test');
  process.env.STRIPE_LIVE_CHECKOUT_ENABLED = 'yes';
  assert.equal((await call('GET')).b.checkout_mode, 'test');
  process.env.STRIPE_LIVE_CHECKOUT_ENABLED = 'true';
  assert.equal((await call('GET')).b.checkout_mode, 'live');
});
test('checkout hands the browser only the payment company\'s own hosted page, and never asks for a card', async () => {
  process.env.STRIPE_CHECKOUT_WEBHOOK = 'https://example.invalid/pay'; let body = null;
  globalThis.fetch = async (u, init) => { body = JSON.parse(init.body); return { ok: true, json: async () => ({ url: 'https://checkout.stripe.com/c/pay/cs_test_abc123' }) }; };
  const ok = await call('POST', { kind: 'checkout', brand: 'ava', page: '/' });
  assert.equal(ok.s, 200); assert.equal(ok.b.checkout_mode, 'test'); assert.equal(body.mode, 'test');
  assert.ok(!/card|cvc|number/i.test(JSON.stringify(body)));
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ url: 'https://evil.example/checkout' }) });
  assert.equal((await call('POST', { kind: 'checkout', brand: 'ava' })).s, 502);
  assert.ok(!/Paid|Active/.test(read('api/plan.js').replace(/\/\*[\s\S]*?\*\//g, '')), 'this file never says paid');
});
test('only our three sites may call it from a browser', async () => {
  assert.equal((await call('OPTIONS', null, 'https://ai100x.ai')).h['access-control-allow-origin'], 'https://ai100x.ai');
  assert.equal((await call('OPTIONS', null, 'https://example.com')).h['access-control-allow-origin'], undefined);
});

test('the widget files: three copies each, the same bytes', () => {
  for (const f of ['assets/js/audio-session-2027.js', 'assets/js/living-widget-2027.js', 'assets/css/living-widget-2027.css', 'assets/js/tap-talk-2027.js'])
    assert.equal(read(f), read('ai100x/' + f), f);
});
/* Dec 26 2026 (Wave 1, Pack A): each site's sound list now names the studio masters of its own brand, kept in that site's own masters folder.
   The other brands on that list keep an empty master and play their recorded-call stand-in. So the list is one per site, not one shared copy. */
/* Dec 27 2026 (Round 2, Shane): the price-speaking flagship clip and the first nudge cue are off the pages until new studio masters
   are approved. Their slots are empty, the site's own brand lists each one under "held", and both files stay in the masters folder. */
test('the sound list: every brand has a tour from our own recordings, a held flagship and nudge stay on disk, and a site carries the masters of its own brand only', () => {
  for (const [dir, own] of [['', 'ava'], ['ai100x/', 'ai100x']]) {
    const m = JSON.parse(read(dir + 'assets/audio/audio-widget-manifest.json'));
    for (const b of ['ava', 'aic', 'ai100x']) for (const k of ['tour', 'flagship', 'nudge']) {
      const s = m.brands[b][k], at = dir + ' ' + b + ' ' + k;
      if (k !== 'tour' && s === null) {
        if (b !== own) continue;
        const h = (m.brands[b].held || []).find((x) => x.was === k); assert.ok(h, at + ' is listed as held');
        assert.match(String(h.src), /^\/assets\/audio\/masters\/[a-z0-9-]+$/, at);
        for (const ext of ['.m4a', '.mp3']) assert.ok(fs.existsSync(path.join(ROOT, dir + h.src.slice(1) + ext)), at + ' ' + ext + ' stays on disk');
        continue;
      }
      assert.ok(s, at);
      assert.match(String(s.interim && s.interim.src || s.src || ''), /^\/audio\/calls\/[a-z0-9-]+$/, at);
      if (b !== own) { assert.equal(s.master, null, at); continue; }
      assert.match(String(s.master && s.master.src), /^\/assets\/audio\/masters\/[a-z0-9-]+$/, at);
      assert.ok(s.master.len > 0 && s.master.words, at + ' has a true length and its words');
      for (const ext of ['.m4a', '.mp3']) assert.ok(fs.existsSync(path.join(ROOT, dir + s.master.src.slice(1) + ext)), at + ' ' + ext + ' is in this site');
      const lv = m.levels[s.master.src.split('/').pop()];
      assert.ok(lv && Array.isArray(lv.e) && lv.e.length >= Math.floor(s.master.len * 20) - 2 && lv.e.every((n) => Number.isInteger(n) && n >= 0 && n <= 100), at + ' has a 20 a second level track');
    }
    assert.ok(!/shane|claude|tools\//i.test(JSON.stringify(m)), 'a public file carries no inside notes');
  }
});
test('the contact cards: the brand, its own public line and its site, and no person', () => {
  for (const [f, who, host] of [['assets/vcf/ai-voice-agency.vcf', 'AI Voice Agency', 'aivoiceagency.ai'], ['ai100x/assets/vcf/ai100x.vcf', 'AI100X', 'ai100x.ai']]) {
    const v = read(f);
    assert.match(v, /^BEGIN:VCARD\r?\nVERSION:3\.0/); assert.ok(v.includes('FN:' + who)); assert.ok(v.includes('ORG:' + who)); assert.ok(v.includes(host));
    assert.equal((v.match(/^TEL/gm) || []).length, 1, 'one line only');
    assert.ok(!/^N:[^;\r\n]*[A-Za-z]/m.test(v) || /^N:;;;;/m.test(v), 'no family name');
    assert.ok(!/shane/i.test(v));
  }
});
test('a cold page asks for no microphone and no talk token: both sit behind a tap', () => {
  const w = read('assets/js/living-widget-2027.js'), s = read('assets/js/audio-session-2027.js');
  assert.ok(!/getUserMedia/.test(w), 'the widget never opens the microphone itself');
  assert.ok(!/create-web-call/.test(w) && !/create-web-call/.test(s), 'and never asks for a talk token');
  assert.ok(!/<video/i.test(w));
  assert.doesNotMatch(w, /avatar-dock|avatar-slot|Second question|Updating that branch/, 'no empty square and no inside words on the phone plan card'); assert.match(w, /AVAPuff\.svg\(brand\)/);
  const plan = w.slice(w.indexOf('ONE phone plan card'), w.indexOf('function payOpen')); assert.ok(plan.length > 4000); assert.doesNotMatch(plan, /\$\d/, 'no price on the phone plan card');
  assert.match(w, /45000/); assert.match(w, /5300/); assert.match(w, /7900/); assert.match(w, /11700/);
});
test('a browser talk may run twelve minutes', () => {
  assert.match(read('assets/js/tap-talk-2027.js'), /CAP_MS = 12 \* 60 \* 1000/);
  assert.ok(!/getUserMedia\(|create-web-call|CALL_MS/.test(read('assets/ask-band/future-console.js')), 'the Ask Chirp box is typed only: Push to talk owns every browser talk');
  assert.match(read('preview-living-box/living.js'), /CALL_MS = 720000/);
});
