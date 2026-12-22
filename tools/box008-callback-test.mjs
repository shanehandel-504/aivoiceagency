#!/usr/bin/env node
/* box008-callback-test.mjs · offline proof for the BOX-008 additions to /api/callback.
   No network and no phone: every outbound request goes to a stand-in (module.exports._fetch), so nothing rings.
   Usage: node tools/box008-callback-test.mjs      (exit 1 on any failed check) */
import { createRequire } from 'node:module';
import { Readable } from 'node:stream';
const require = createRequire(import.meta.url);

for (const k of ['CALLBACK_WEBHOOK_URL', 'CALLBACK_WEBHOOK_SECRET', 'CALLBACK_TOKEN_SECRET', 'CALLBACK_STATUS_URL', 'HQ_FEED_SECRET', 'BLOB_READ_WRITE_TOKEN']) delete process.env[k];
const handler = require('../api/callback.js');

let pass = 0; const failed = [];
function ok(name, cond, extra) { if (cond) { pass++; console.log('PASS ' + name); } else { failed.push(name); console.log('FAIL ' + name + (extra ? '  ' + extra : '')); } }

const calls = [];          // every request the endpoint tried to send out
let laneState = null;      // what the stand-in status lane answers
let ringAnswer = { ref: 'standin_call_ref_0001' };
let storeDown = false;     // true makes the stand-in private store refuse the write
const isStore = u => /\/api\/blob\//.test(String(u));
handler._fetch = async (url, init) => {
  const body = JSON.parse(init.body || '{}');
  calls.push({ url: String(url), method: init.method || 'GET', headers: init.headers || {}, body });
  if (isStore(url)) { if (storeDown) throw new Error('stand-in store is down'); return { ok: true, json: async () => ({}) }; }
  if (/status/.test(String(url))) return { ok: true, json: async () => ({ ok: true, state: laneState }) };
  return { ok: true, json: async () => ringAnswer };
};
const rings = () => calls.filter(c => !/status/.test(c.url) && !isStore(c.url));
const reads = () => calls.filter(c => /status/.test(c.url));
const saves = () => calls.filter(c => isStore(c.url));

let ipN = 10;
async function hit(method, { origin = 'https://aivoiceagency.ai', body, query, ip } = {}) {
  const req = body === undefined ? Readable.from([]) : Readable.from([Buffer.from(JSON.stringify(body))]);
  req.method = method; req.url = '/api/callback' + (query ? '?' + new URLSearchParams(query) : '');
  req.headers = { 'x-forwarded-for': ip || '203.0.113.' + (ipN++) }; if (origin) req.headers.origin = origin;
  const out = { code: 0, headers: {}, json: null };
  const res = { set statusCode(v) { out.code = v; }, get statusCode() { return out.code; }, setHeader(k, v) { out.headers[k.toLowerCase()] = v; }, end(s) { try { out.json = s ? JSON.parse(s) : null; } catch (e) { out.json = null; } } };
  await handler(req, res);
  return out;
}
const num = n => '414222' + String(1000 + n);   // stand-in numbers: the stand-in fetch is the only thing they ever reach

// 1. a page that sends only the old fields gets the old answer
let r = await hit('POST', { body: { phone: num(1), consent: true, brand: 'ava', page: '/', hp: '', ms: 2400 } });
ok('old-shape request still answers queued', r.code === 200 && r.json.ok && r.json.mode === 'queued' && r.json.ring_in === 5 && r.json.phone === '(414) 222-1001' && r.json.line === '414-240-8930' && r.json.tel === '+14142408930' && /Ringing your phone now/.test(r.json.msg), JSON.stringify(r.json));
ok('old-shape request rings exactly once', rings().length === 1);
ok('old-shape hand-off carries no new fields', !('followup_consent' in rings()[0].body) && !('ctx' in rings()[0].body), JSON.stringify(rings()[0].body));
ok('old-shape hand-off uses the site lane header, no secret', rings()[0].headers['X-AVA-Lane'] === 'site-api-v1' && !rings()[0].headers['X-AVA-Callback-Secret']);
ok('new answer adds status token and poll time, nothing removed', /^s1\./.test(r.json.status) && r.json.poll_ms === 1000 && !('ctx' in r.json));

// 2. status with no status lane: truthfully "dialing", not verified, and no outbound request
const before = calls.length;
let s = await hit('GET', { query: { status: r.json.status } });
ok('status with no lane says dialing, not verified', s.code === 200 && s.json.ok && s.json.state === 'dialing' && s.json.verified === false, JSON.stringify(s.json));
ok('status poll sends nothing out', calls.length === before);

// 3. the two consent boxes and the tap memory travel, cleaned
r = await hit('POST', { origin: 'https://aichauffeur.ai', body: { phone: num(2), consent: true, consent_followup: true, brand: 'aic', page: '/preview-clean/', hp: '', ms: 3000,
  ctx: { brand: 'ava', selected_chip: 'Sprinter', utm: { source: 'google', medium: 'cpc<script>', campaign: 'x'.repeat(200), extra: 'nope' }, junk: 1 } } });
const sent = rings()[rings().length - 1].body;
ok('follow-up consent passed on as its own flag', sent.followup_consent === true && sent.consent === true);
ok('tap memory cleaned: brand from the request, chip lower-cased, utm trimmed', JSON.stringify(sent.ctx) === JSON.stringify({ brand: 'aic', selected_chip: 'sprinter', utm: { source: 'google', medium: 'cpcscript', campaign: 'x'.repeat(60) } }), JSON.stringify(sent.ctx));
ok('answer carries a ctx token', /^v1\./.test(r.json.ctx || ''));
let c = await hit('GET', { origin: 'https://aichauffeur.ai', query: { ctx: r.json.ctx } });
ok('ctx token reads back what was tapped', c.code === 200 && c.json.ok && c.json.ctx.brand === 'aic' && c.json.ctx.selected_chip === 'sprinter' && c.json.ctx.utm.source === 'google', JSON.stringify(c.json));
ok('cross-site read is allowed for our own sites', c.headers['access-control-allow-origin'] === 'https://aichauffeur.ai');
r = await hit('POST', { body: { phone: num(3), consent: true, consent_followup: false, brand: 'ai100x', hp: '', ms: 3000, ctx: { selected_chip: 'bad chip!!', utm: 'x' } } });
ok('unticked second box passes on false', rings()[rings().length - 1].body.followup_consent === false);
ok('a bad chip name is dropped', JSON.stringify(rings()[rings().length - 1].body.ctx) === JSON.stringify({ brand: 'ai100x' }));

// 4. tokens: tampered and expired ones answer 410
c = await hit('GET', { query: { ctx: String(r.json.ctx).slice(0, -3) + 'AAA' } });
ok('tampered ctx token answers 410', c.code === 410);
c = await hit('GET', { query: { ctx: handler._tokens.sign({ b: 'ava', c: 'book', u: {}, x: Date.now() - 1000 }) } });
ok('expired ctx token answers 410', c.code === 410);
s = await hit('GET', { query: { status: 's1.' + 'A'.repeat(60) } });
ok('made-up status token answers 410', s.code === 410 && s.json.state === 'expired');
s = await hit('GET', { query: { status: handler._tokens.seal({ id: 'old', t: Date.now() - 200000, r: '' }) } });
ok('status token past 3 minutes answers 410', s.code === 410);

// 5. shield: honeypot, speed trap, consent, origin. Nothing is passed on.
let n0 = rings().length;
r = await hit('POST', { body: { phone: num(4), consent: true, brand: 'ava', hp: 'http://spam.example', ms: 4000 } });
ok('honeypot gets a calm queued answer', r.code === 200 && r.json.mode === 'queued');
r = await hit('POST', { body: { phone: num(5), consent: true, brand: 'ava', hp: '', ms: 300 } });
ok('speed trap gets a calm queued answer', r.code === 200 && r.json.mode === 'queued');
r = await hit('POST', { body: { phone: num(6), consent: false, brand: 'ava', hp: '', ms: 4000 } });
ok('no consent answers 400', r.code === 400 && r.json.ok === false);
r = await hit('POST', { origin: 'https://evil.example', body: { phone: num(7), consent: true, brand: 'ava', hp: '', ms: 4000 } });
ok('a foreign site answers 403', r.code === 403);
r = await hit('POST', { body: { phone: '800-555-0199', consent: true, brand: 'ava', hp: '', ms: 4000 } });
ok('toll-free number answers 400', r.code === 400);
ok('shielded requests ring nobody', rings().length === n0, 'rings ' + (rings().length - n0));

// 6. zero duplicate dials: the third request for one number gets the tap-to-call answer
n0 = rings().length;
await hit('POST', { body: { phone: num(8), consent: true, brand: 'ava', hp: '', ms: 4000 } });
await hit('POST', { body: { phone: num(8), consent: true, brand: 'ava', hp: '', ms: 4000 } });
r = await hit('POST', { body: { phone: num(8), consent: true, brand: 'ava', hp: '', ms: 4000 } });
ok('third request for one number is not dialed', r.json.mode === 'ring' && rings().length === n0 + 2, r.json.mode + ' rings ' + (rings().length - n0));

// 7. with the status lane and a secret: verified Ringing, then Connected, read from the lane only
process.env.CALLBACK_WEBHOOK_SECRET = 'standin-secret\r\n'; process.env.CALLBACK_STATUS_URL = 'https://status.standin.invalid/callback-status';
n0 = rings().length;
r = await hit('POST', { body: { phone: num(9), consent: true, brand: 'ava', hp: '', ms: 4000, ctx: { selected_chip: 'book' } } });
ok('secret lane sends the secret header, not the site lane', rings()[rings().length - 1].headers['X-AVA-Callback-Secret'] === 'standin-secret' && !rings()[rings().length - 1].headers['X-AVA-Lane']);
ok('the call reference never reaches the page in the clear', !JSON.stringify(r.json).includes('standin_call_ref_0001'));
laneState = 'registered'; s = await hit('GET', { query: { status: r.json.status } });
ok('lane says registered: page gets dialing, verified', s.json.state === 'dialing' && s.json.verified === true, JSON.stringify(s.json));
ok('lane read carries only the reference', reads().length === 1 && JSON.stringify(reads()[0].body) === JSON.stringify({ ref: 'standin_call_ref_0001' }) && reads()[0].headers['X-AVA-Callback-Secret'] === 'standin-secret');
await new Promise(z => setTimeout(z, 950));
laneState = 'ringing'; s = await hit('GET', { query: { status: r.json.status } });
ok('lane says ringing: page gets Ringing, verified', s.json.state === 'ringing' && s.json.verified === true, JSON.stringify(s.json));
s = await hit('GET', { query: { status: r.json.status } });
ok('a second poll inside one second reuses the last read', reads().length === 2 && s.json.state === 'ringing');
await new Promise(z => setTimeout(z, 950));
laneState = 'ongoing'; s = await hit('GET', { query: { status: r.json.status } });
ok('lane says ongoing: page gets Connected', s.json.state === 'connected' && s.json.verified === true);
await new Promise(z => setTimeout(z, 950));
laneState = 'ended'; s = await hit('GET', { query: { status: r.json.status } });
const readsAtEnd = reads().length;
await new Promise(z => setTimeout(z, 950)); s = await hit('GET', { query: { status: r.json.status } });
ok('after Ended the lane is not read again', s.json.state === 'ended' && reads().length === readsAtEnd);
ok('status polls never dial', rings().length === n0 + 1, 'rings ' + (rings().length - n0));
let last = null; for (let i = 0; i < 90; i++) last = await hit('GET', { query: { status: r.json.status } });
ok('poll cap answers 429 after 90 polls', last.code === 429);

// 7a. a phone picked up late (Dec 22 2026): one page poll a second on a stand-in clock. The lane takes 12 reads a ring.
{ const real = Date.now; let t = real() + 1000; Date.now = () => t;
  try {
    r = await hit('POST', { body: { phone: num(10), consent: true, brand: 'aic', hp: '', ms: 4000 }, origin: 'https://aichauffeur.ai' });
    const r0 = reads().length; let seen = 0; laneState = 'registered';
    for (let i = 0; i < 60; i++) { if (i === 28) laneState = 'ongoing'; s = await hit('GET', { query: { status: r.json.status } }); if (!seen && s.json.state === 'connected') seen = i; t += 1000; }
    ok('picked up at 28 seconds: Connected shows by 36 seconds', seen >= 28 && seen <= 36, 'seen at ' + seen + ' s, mode ' + r.json.mode);
    ok('no more than 12 lane reads for one ring', reads().length - r0 <= 12 && reads().length - r0 >= 9, String(reads().length - r0));
  } finally { Date.now = real; } }

// 7b. consent receipt (Dec 22 2026): the words of the two boxes, stamped by the endpoint, passed on and saved once
const T1 = 'Call me once. Yes, AI Chauffeur may place one automated AI phone agent demo call to this number now, from (414) 775-0019.';
const T2 = 'Optional. Also send me up to 2 follow-up texts or emails about my setup. Reply STOP to opt out.';
const atPage = new Date().toISOString();
n0 = rings().length; let v0 = saves().length;
r = await hit('POST', { origin: 'https://aichauffeur.ai', body: { phone: num(20), consent: true, consent_followup: true, brand: 'aic', page: '/preview-clean/', hp: '', ms: 3000,
  consent_receipt: { v: 'box008-1222', at: atPage, seller: 'Someone Else', callback_number: '(000) 000-0000', call_text: T1, followup: false, followup_text: T2, page: 'https://aichauffeur.ai/preview-clean/' } } });
let rc = rings()[rings().length - 1].body.consent_receipt;
ok('receipt travels with the ring request', r.json.mode === 'queued' && rings().length === n0 + 1 && !!rc, JSON.stringify(r.json));
ok('receipt seller and callback number come from the endpoint, not the page', rc && rc.seller === 'AI Chauffeur' && rc.callback_number === '(414) 775-0019' && rc.brand === 'aic', JSON.stringify(rc));
ok('receipt holds the number, both ticks and the exact words', rc && rc.phone === '+1' + num(20) && rc.consent_call === true && rc.consent_followup === true && rc.consent_call_text === T1 && rc.consent_followup_text === T2);
ok('receipt is time-stamped by the endpoint and keeps the page clock', rc && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(rc.at) && rc.at_page === atPage && rc.version === 'box008-1222' && /^[0-9a-f]{16}$/.test(rc.id));
ok('receipt names the page and site, and a visitor hash, never the raw address', rc && rc.page === 'https://aichauffeur.ai/preview-clean/' && rc.source_domain === 'aichauffeur.ai' && !!rc.visitor && !JSON.stringify(rc).includes('203.0.113.'), JSON.stringify(rc));
ok('with no private store set, nothing is written and the call still goes', saves().length === v0);
ok('the page answer never carries the receipt', !('consent_receipt' in r.json));

process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_standinstore_standinsecret';
n0 = rings().length; v0 = saves().length;
r = await hit('POST', { body: { phone: num(21), consent: true, consent_followup: false, brand: 'ava', page: '/preview-clean/', hp: '', ms: 3000,
  consent_receipt: { v: 'box008-1222', at: 'not a time', call_text: 'Call me once. <b>Yes</b>' + ' x'.repeat(400), followup: true, followup_text: T2, page: 'https://aivoiceagency.ai/preview-clean/' } } });
rc = rings()[rings().length - 1].body.consent_receipt;
const sv = saves()[saves().length - 1];
ok('with the private store set, the receipt is saved exactly once', r.json.mode === 'queued' && saves().length === v0 + 1 && rings().length === n0 + 1);
ok('saved file is private, dated and named by the receipt', sv && sv.method === 'PUT' && sv.headers['x-vercel-blob-access'] === 'private' && sv.headers['x-vercel-blob-store-id'] === 'standinstore' && new RegExp('pathname=consent%2Fcallback%2F' + rc.at.slice(0, 10) + '%2F\\d+-' + rc.id + '\\.json').test(sv.url), sv && sv.url);
ok('saved file equals the receipt that travelled', sv && JSON.stringify(sv.body) === JSON.stringify(rc));
ok('unticked second box is recorded as false whatever the page claims', rc.consent_followup === false && rings()[rings().length - 1].body.followup_consent === false);
ok('receipt words are cleaned and capped', !/[<>]/.test(rc.consent_call_text) && rc.consent_call_text.length <= 260 && rc.at_page === '' && rc.seller === 'AI Voice Agency' && rc.callback_number === '414-240-8930', JSON.stringify(rc));

v0 = saves().length; n0 = rings().length;
r = await hit('POST', { body: { phone: num(22), consent: true, brand: 'ava', page: '/', hp: '', ms: 2400 } });
ok('a page that sends no receipt saves nothing and passes none on', r.json.mode === 'queued' && saves().length === v0 && rings().length === n0 + 1 && !('consent_receipt' in rings()[rings().length - 1].body));
v0 = saves().length; n0 = rings().length;
r = await hit('POST', { body: { phone: num(23), consent: true, brand: 'ava', page: '/preview-clean/', hp: 'i am a bot', ms: 3000, consent_receipt: { v: 'x', call_text: T1 } } });
ok('a trapped request rings nobody and saves nothing', rings().length === n0 && saves().length === v0);
r = await hit('POST', { body: { phone: num(24), consent: false, brand: 'ava', page: '/preview-clean/', hp: '', ms: 3000, consent_receipt: { v: 'x', call_text: T1 } } });
ok('no first tick means no call and no receipt', rings().length === n0 && saves().length === v0 && r.json.mode !== 'queued', JSON.stringify(r.json));
storeDown = true; v0 = saves().length; n0 = rings().length;
r = await hit('POST', { origin: 'https://ai100x.ai', body: { phone: num(25), consent: true, consent_followup: true, brand: 'ai100x', page: '/preview-clean/', hp: '', ms: 3000, consent_receipt: { v: 'box008-1222', call_text: T1, followup_text: T2 } } });
ok('a store miss never blocks the call', r.json.mode === 'queued' && rings().length === n0 + 1 && saves().length === v0 + 1 && rings()[rings().length - 1].body.consent_receipt.seller === 'AI100X', JSON.stringify(r.json));
storeDown = false; delete process.env.BLOB_READ_WRITE_TOKEN;

// 8. the endpoint still answers the health read, and still counts 12 functions
const live = await hit('GET', {});
ok('plain GET still answers live', live.code === 200 && live.json.ok === true && live.json.live === true);
const fs = require('node:fs'), path = require('node:path');
const apiFiles = fs.readdirSync(path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'api')).filter(f => f.endsWith('.js'));
ok('api/ still holds 12 functions', apiFiles.length === 12, String(apiFiles.length));

console.log(`\n${pass}/${pass + failed.length} pass` + (failed.length ? '  FAILED: ' + failed.join(' | ') : ''));
process.exit(failed.length ? 1 : 0);
