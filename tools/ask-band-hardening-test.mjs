// ask-band-hardening-test.mjs · offline proof for the nine backend and mount fixes (Dec 22 2026).
// Every network call is a mock inside this file. It places no call, opens no chat, writes no log and spends nothing.
//   node tools/ask-band-hardening-test.mjs [--aic ../aichauffeur]
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ai = process.argv.indexOf('--aic'), AIC = ai > -1 ? path.resolve(process.argv[ai + 1]) : '';
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) pass++; else { fail++; } console.log((cond ? '  PASS ' : '  FAIL ') + name + (cond || extra === undefined ? '' : ' · got ' + JSON.stringify(extra))); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const fresh = f => { const p = require.resolve(path.join(ROOT, f)); delete require.cache[p]; return require(p); };
const KEYS = ['CHAT_AGENT_LIVE', 'ASK_CID_SECRET', 'RETELL_CHAT_API_KEY', 'RETELL_API_KEY', 'RETELL_CHAT_AGENT_ID_AVA', 'RETELL_CHAT_AGENT_VERSION_AVA', 'RETELL_CHAT_AGENT_ID_AIC', 'RETELL_CHAT_AGENT_VERSION_AIC',
  'ASK_LOG_LIVE', 'LOG_MODE', 'BLOB_READ_WRITE_TOKEN', 'ASK_SEARCH_LIVE', 'AIC_WEBCALL_LIVE', 'PROSPECT_WEBCALL_URL'];
const clean = () => KEYS.forEach(k => delete process.env[k]);
const TEST_KEY = 'test_only_' + 'k'.repeat(30);   // made up here; not a real key
const CID_SECRET = 'test_only_cid_' + 's'.repeat(30);   // made up here; not a real secret
const call = (handler, { method = 'POST', origin, referer, body, ip }) => new Promise(resolve => {
  const res = { statusCode: 200, setHeader() {}, end(s) { resolve({ code: res.statusCode, json: s ? JSON.parse(s) : null }); } };
  const headers = { 'x-forwarded-for': ip || ('10.9.' + Math.floor(Math.random() * 250) + '.' + Math.floor(Math.random() * 250)) };
  if (origin) headers.origin = origin; if (referer) headers.referer = referer;
  handler({ method, headers, body }, res);
});
const AVA = 'https://aivoiceagency.ai', AICO = 'https://aichauffeur.ai';

console.log('\n1 · question log: one write at a time, and only the card id by default');
{
  clean(); process.env.ASK_LOG_LIVE = 'true'; process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_teststore_' + 'x'.repeat(12);
  const LOG = fresh('api/_ask/log.js');
  let store = [], open = 0, peak = 0, writes = 0;
  LOG._fetch = async (url, o = {}) => {
    open++; peak = Math.max(peak, open); await sleep(15 + Math.random() * 25);
    try {
      if ((o.method || 'GET') === 'GET') return { ok: true, status: 200, json: async () => store.slice() };
      store = JSON.parse(o.body); writes++; return { ok: true, status: 200, json: async () => ({}) };
    } finally { open--; }
  };
  ok('default mode is intent_only', LOG.mode() === 'intent_only', LOG.mode());
  const jobs = []; for (let i = 0; i < 30; i++) jobs.push(LOG.add('call me at 414 555 0100, my email is a@b.co #' + i, 'ava', 'brain', 'card-' + i));
  await Promise.all(jobs); await LOG._flush(); await LOG._flush();
  ok('30 questions asked at once: all 30 rows kept, none lost', store.length === 30 && new Set(store.map(r => r.id)).size === 30, store.length);
  ok('reads and writes never overlapped (peak in flight = 1)', peak === 1, peak);
  ok('rows hold only time, brand, mode and card id (no question text)', store.every(r => Object.keys(r).sort().join() === 'at,brand,id,mode'), store[0]);
  process.env.LOG_MODE = 'scrubbed_text'; store = [];
  await LOG.add('call me at 414 555 0100, my email is a@b.co', 'ava', 'brain', 'x'); await LOG._flush();
  ok('scrubbed_text mode strips the phone and the email', store.length === 1 && !/\d{3}|@/.test(store[0].q) && /\[number\]/.test(store[0].q) && /\[email\]/.test(store[0].q), store[0]);
  // a store that hangs or fails: the visitor's answer still goes out, and failed reads back off
  let reads = 0; const slow = fresh('api/_ask/log.js'); slow._fetch = async (u, o = {}) => { reads++; await sleep(3500); return { ok: false, status: 500 }; };
  const H = fresh('api/ask.js'); const t0 = Date.now(); const rs = await Promise.all(Array.from({ length: 11 }, () => call(H, { origin: AVA, body: { q: 'How much does it cost?', brand: 'ava', src: 'band' } })));
  ok('a hanging log store holds an answer 1.2 seconds at most', Date.now() - t0 < 1600 && rs.every(r => r.code === 200 && r.json.ok), Date.now() - t0);
  await sleep(2600); const r1 = reads; for (let i = 0; i < 12; i++) await slow.add('x', 'ava', 'brain', 'y');
  ok('after a failed read the store is left alone (back off), rows wait', reads === r1, [r1, reads]);
  process.env.ASK_LOG_LIVE = 'false'; const before = writes;
  ok('switch off: nothing is stored', (await LOG.add('q', 'ava', 'brain', 'x')) === false && writes === before);
}

console.log('\n2 · price guard: decimals stay whole, off-offer prices leave whole');
{
  clean(); const G = fresh('api/ask.js')._offerGuard;
  const t = (name, text, want) => { const got = G(text); ok(name, got === want, got); };
  t('$497.50 sentence leaves whole', 'Plans are $497.50 a month. You keep your number.', 'You keep your number.');
  t('$0.15 per minute leaves whole, no "15 per minute." left behind', 'Talk time is $0.15 per minute. It works like an electric meter.', 'It works like an electric meter.');
  t('$1.25 leaves whole', 'Extras are $1.25 each. Month to month.', 'Month to month.');
  t('the real offer stays', 'It is $497/month + talk time. Month to month.', 'It is $497/month + talk time. Month to month.');
  t('$497.00 and $250 stay', 'It is $497.00 a month. The add-on is $250.', 'It is $497.00 a month. The add-on is $250.');
  t('cents leave whole', 'It costs 15 cents a minute. Keep your existing phone number.', 'Keep your existing phone number.');
  t('an unapproved dollar figure leaves whole', 'Setup is $1,500. Setup is scoped on your call.', 'Setup is scoped on your call.');
}

console.log('\n3 · chat sessions: signed, pinned, one brand, dedicated key only');
{
  clean(); let CHAT = fresh('api/_ask/chat.js');
  ok('switch off: not available', CHAT.available('ava') === false);
  process.env.CHAT_AGENT_LIVE = 'true'; process.env.RETELL_API_KEY = TEST_KEY; process.env.RETELL_CHAT_AGENT_ID_AVA = 'agent_testava0001'; process.env.RETELL_CHAT_AGENT_VERSION_AVA = '7';
  ok('workspace master key alone never turns the chat on', CHAT.available('ava') === false);
  process.env.RETELL_CHAT_API_KEY = TEST_KEY;
  ok('no signing secret (ASK_CID_SECRET unset): not available', CHAT.available('ava') === false);
  process.env.ASK_CID_SECRET = 'short-secret'; ok('a signing secret under 32 characters: not available', CHAT.available('ava') === false);
  process.env.ASK_CID_SECRET = TEST_KEY; ok('the chat key reused as the signing secret: not available', CHAT.available('ava') === false);
  process.env.HQ_PASSCODE_HASH = 'h'.repeat(40); process.env.ASK_CID_SECRET = 'h'.repeat(40); ok('the HQ passcode value reused as the signing secret: not available', CHAT.available('ava') === false);
  delete process.env.HQ_PASSCODE_HASH; process.env.ASK_CID_SECRET = CID_SECRET;
  ok('dedicated key + own signing secret + agent + whole-number version: available', CHAT.available('ava') === true);
  delete process.env.RETELL_CHAT_AGENT_VERSION_AVA; ok('version variable unset: not available (fails closed)', CHAT.available('ava') === false);
  process.env.RETELL_CHAT_AGENT_VERSION_AVA = '7';
  process.env.RETELL_CHAT_AGENT_VERSION_AVA = 'latest'; ok('a version that is not a whole number: not available', CHAT.available('ava') === false);
  process.env.RETELL_CHAT_AGENT_VERSION_AVA = '7';
  process.env.RETELL_CHAT_AGENT_ID_AIC = 'agent_testaic0001'; process.env.RETELL_CHAT_AGENT_VERSION_AIC = '3';
  const tok = CHAT.sign('chat_abcdef123456', 'ava');
  ok('token shape is chat.brand.version.expiry.signature', /^chat_abcdef123456\.ava\.7\.\d{10}\.[A-Za-z0-9_-]{43}$/.test(tok));
  ok('a token this server signed verifies', CHAT.verify(tok, 'ava') === 'chat_abcdef123456');
  ok('a bare chat id from the browser is refused', CHAT.verify('chat_abcdef123456', 'ava') === '');
  ok('a changed chat id with the old signature is refused', CHAT.verify(tok.replace('chat_abcdef123456', 'chat_zzzzzz999999'), 'ava') === '');
  ok('a changed signature is refused', CHAT.verify(tok.slice(0, -2) + (tok.endsWith('AA') ? 'BB' : 'AA'), 'ava') === '');
  ok('an AVA token is refused on AI Chauffeur', CHAT.verify(tok, 'aic') === '' && CHAT.verify(tok.replace('.ava.', '.aic.'), 'aic') === '');
  ok('an expired token is refused', CHAT.verify(tok, 'ava', Date.now() + 31 * 60 * 1000) === '');
  process.env.RETELL_CHAT_AGENT_VERSION_AVA = '8'; ok('a token for an older pinned version is refused', CHAT.verify(tok, 'ava') === ''); process.env.RETELL_CHAT_AGENT_VERSION_AVA = '7';

  const calls = []; const reply = 'Yes. Your phone agent answers every call and books the appointment for you.';
  CHAT._fetch = async (url, o) => { calls.push({ path: url.replace(/^https:\/\/[^/]+/, ''), body: JSON.parse(o.body), auth: o.headers.authorization });
    return { ok: true, status: 200, json: async () => /create-chat$/.test(url) ? { chat_id: 'chat_new000000001' } : { messages: [{ role: 'agent', content: reply }] } }; };
  const r1 = await CHAT.ask('do you answer at night', 'ava', '', { headers: { origin: AVA } });
  ok('first turn: opens a chat on the pinned version, then asks', calls.length === 2 && calls[0].path === '/create-chat' && calls[0].body.agent_version === 7 && calls[0].body.agent_id === 'agent_testava0001' && r1 && r1.reply === reply, calls.map(c => c.path));
  ok('every call uses the dedicated key', calls.every(c => c.auth === 'Bearer ' + TEST_KEY));
  calls.length = 0; const r2 = await CHAT.ask('yes', 'ava', r1.cid, { headers: { origin: AVA } });
  ok('follow-up with the signed token: one call, on the same chat', calls.length === 1 && calls[0].path === '/create-chat-completion' && calls[0].body.chat_id === 'chat_new000000001' && !!r2);
  calls.length = 0; await CHAT.ask('yes', 'ava', 'chat_stolen0000001', { headers: { origin: AVA } });
  ok('a forged chat id is never sent upstream', calls.every(c => c.body.chat_id !== 'chat_stolen0000001'));
  calls.length = 0; const r3 = await CHAT.ask('hello there', 'aic', '', { headers: { origin: AVA } });
  ok('a question from one site for another brand: refused, 0 upstream calls', r3 === null && calls.length === 0);
  // what the agent is told when a chat opens, the sandboxed after-call pages, long questions, and the AI Chauffeur name
  calls.length = 0; await CHAT.ask('x'.repeat(1300), 'ava', '', { headers: { origin: AVA } });
  ok('a new chat says which brand it is, and a question keeps 1,200 characters', calls[0].body.retell_llm_dynamic_variables.brand_context === 'ava' && calls[0].body.retell_llm_dynamic_variables.booked_status === 'not booked' && calls[1].body.content.length === 1200, calls[0].body);
  const CONT = fresh('api/_ask/continuity.js'), ctx = CONT.dynamicVariables(CONT.clean({ brand: 'aic', first_name: 'Mark 414-555-0100', business_type: 'black car', pains: ['airport quotes', 'a@b.co'], booked: true }));
  calls.length = 0; await CHAT.ask('did it book', 'aic', '', { headers: { origin: 'null' } }, ctx); const dv = (calls[0] || { body: {} }).body.retell_llm_dynamic_variables || {};
  ok('an after-call page (sandbox origin "null") reaches its own brand\'s agent', calls.length === 2 && calls[0].body.agent_id === 'agent_testaic0001' && calls[0].body.agent_version === 3 && dv.brand_context === 'aic', calls.map(c => c.path));
  ok('the after-call notes carry a first name, the trade and booked, and no number or email', dv.caller_first_name === 'Mark' && dv.booked_status === 'booked' && /black car/.test(dv.prior_call_summary) && !/\d|@/.test(JSON.stringify([dv.caller_first_name, dv.prior_call_summary])), dv);
  ok('every value sent is a string', Object.values(dv).every(v => typeof v === 'string'));
  calls.length = 0; ok('another site still cannot reach a brand', (await CHAT.ask('hello there', 'aic', '', { headers: { origin: 'https://evil.example' } })) === null && calls.length === 0);
  ok('AI Chauffeur: "am I talking to a person?" keeps its honest answer, under one name', CHAT.wordFilter("No, I'm AVA, AI Chauffeur's automated assistant. Our team is real.", 'aic') === "No, I'm AI Chauffeur's automated assistant. Our team is real." && CHAT.wordFilter("Hi, I\u2019m AVA, AI Chauffeur's assistant.", 'aic') === "Hi, I\u2019m AI Chauffeur's assistant.");
  ok('AVA keeps its name on its own site', CHAT.wordFilter("Hi, I'm AVA, an AI assistant for AI Voice Agency.", 'ava') === "Hi, I'm AVA, an AI assistant for AI Voice Agency.");
  delete process.env.RETELL_CHAT_API_KEY; calls.length = 0;
  ok('no dedicated key: refused, 0 upstream calls (no fallback to the master key)', (await CHAT.ask('hello there', 'ava', '', { headers: { origin: AVA } })) === null && calls.length === 0);
  process.env.RETELL_CHAT_API_KEY = TEST_KEY;

  console.log('\n4 · one shared 9.5-second budget for the whole chat turn (this one takes about 9 seconds)');
  calls.length = 0; let aborted = 0;
  CHAT._fetch = (url, o) => new Promise((res, rej) => { calls.push(url); const slow = /create-chat$/.test(url) ? 9350 : 5000;
    const t = setTimeout(() => res({ ok: true, status: 200, json: async () => /create-chat$/.test(url) ? { chat_id: 'chat_slow00000001' } : { messages: [{ role: 'agent', content: reply }] } }), slow);
    o.signal.addEventListener('abort', () => { clearTimeout(t); aborted++; rej(new Error('aborted')); }); });
  const t0 = Date.now(); const r4 = await CHAT.ask('slow question', 'ava', '', { headers: { origin: AVA } }); const took = Date.now() - t0;
  ok('budget is 9,500 ms', CHAT.TURN_MS === 9500);
  ok('a slow first step leaves no fresh budget for the second: turn ends inside 9.6 s', r4 === null && took < 9600, took);
  calls.length = 0;
  CHAT._fetch = (url, o) => new Promise((res, rej) => { calls.push(url); const t = setTimeout(() => res({ ok: true, status: 200, json: async () => ({ chat_id: 'chat_slow00000002' }) }), 60000);
    o.signal.addEventListener('abort', () => { clearTimeout(t); rej(new Error('aborted')); }); });
  const t1 = Date.now(); await CHAT.ask('stuck question', 'ava', '', { headers: { origin: AVA } }); const took2 = Date.now() - t1;
  ok('a stuck upstream is cut off at the budget (9.4 to 9.7 s), not at two budgets', took2 >= 9400 && took2 < 9700 && calls.length === 1, took2);

  console.log('\n5 · follow-ups on the real /api/ask handler');
  const hits = [];
  CHAT._fetch = async (url, o) => { hits.push({ path: url.replace(/^https:\/\/[^/]+/, ''), body: JSON.parse(o.body) });
    return { ok: true, status: 200, json: async () => /create-chat$/.test(url) ? { chat_id: 'chat_new000000002' } : { messages: [{ role: 'agent', content: reply }] } }; };
  const ASK = fresh('api/ask.js'); require(require.resolve(path.join(ROOT, 'api/_ask/chat.js')))._fetch = CHAT._fetch;
  const good = require(require.resolve(path.join(ROOT, 'api/_ask/chat.js'))).sign('chat_follow0000001', 'ava');
  for (const q of ['yes', 'what about that?', 'tell me more']) {
    hits.length = 0; const r = await call(ASK, { origin: AVA, body: { q, brand: 'ava', src: 'band', cid: good } });
    ok('"' + q + '" with a signed token goes straight to the open chat', r.json.mode === 'chat' && hits.length === 1 && hits[0].body.chat_id === 'chat_follow0000001' && /^chat_follow0000001\.ava\.7\./.test(r.json.cid), r.json.mode);
  }
  hits.length = 0; const r5 = await call(ASK, { origin: AVA, body: { q: 'yes', brand: 'ava', src: 'band', cid: 'chat_follow0000001' } });
  ok('"yes" with an unsigned id is treated as a first question; the id is never used', hits.every(h => h.body.chat_id !== 'chat_follow0000001'), r5.json.mode);
  hits.length = 0; const r6 = await call(ASK, { origin: AVA, body: { q: 'Can I keep my existing business phone number?', brand: 'ava', src: 'band' } });
  ok('a first question with a proven card is answered by the card, 0 chat calls', r6.json.mode === 'brain' && hits.length === 0, r6.json.mode);
  clean(); const ASK2 = fresh('api/ask.js'); hits.length = 0;
  const st = await call(ASK2, { method: 'GET', origin: AVA });
  ok('with no switches set, status shows chat, search and log all off, and repairs on', st.json.chat === false && st.json.live === false && st.json.log === false && st.json.repairs === true && st.json.logMode === 'intent_only', st.json);
}

console.log('\n6 · search caps: "0" means zero');
{
  clean(); const G = fresh('api/_ask/grounded.js');
  ok('"0" is 0', G.capOf(['0'], 200, 200) === 0, G.capOf(['0'], 200, 200));
  ok('unset falls to the default', G.capOf([undefined, ''], 200, 200) === 200);
  ok('"25" is 25, and a value over the ceiling is held to it', G.capOf(['25'], 200, 200) === 25 && G.capOf(['9999'], 200, 200) === 200);
  ok('"abc" falls to the default', G.capOf(['abc'], 200, 200) === 200);
  ok('search is off with no switch', G.available() === false);
  const src = fs.readFileSync(path.join(ROOT, 'api/_ask/grounded.js'), 'utf8');
  ok('no retired model name is left in the file', !/2\.5-flash/.test(src));
}

console.log('\n7 · AI Chauffeur browser-call hold, on the server, before anything is passed on');
{
  clean(); process.env.PROSPECT_WEBCALL_URL = 'https://upstream.invalid/hook';
  const WC = fresh('api/create-web-call.js'); let up = 0;
  WC._fetch = async () => { up++; return { ok: true, status: 200, json: async () => ({ access_token: 'tok_test', call_id: 'call_test' }) }; };
  process.env.AIC_WEBCALL_LIVE = 'false'; let r = await call(WC, { origin: AICO, body: { slug: 'ask-band', brand: 'aic' } });
  ok('switch off, aichauffeur.ai Ask box: HTTP 403 held, 0 upstream requests', r.code === 403 && r.json.held === true && up === 0, [r.code, up]);
  r = await call(WC, { origin: AICO, body: { slug: 'ask-band', brand: 'ava' } });
  ok('aichauffeur.ai page claiming another brand: still 403, 0 upstream', r.code === 403 && up === 0, [r.code, up]);
  r = await call(WC, { origin: AVA, body: { slug: 'ask-band', brand: 'aic' } });
  ok('forged cross-brand POST (other site, body says aic): 403, 0 upstream', r.code === 403 && up === 0, [r.code, up]);
  r = await call(WC, { origin: AVA, referer: 'https://aichauffeur.ai/pricing/', body: { slug: 'ask-band' } });
  ok('forged Referer from aichauffeur.ai: 403, 0 upstream', r.code === 403 && up === 0, [r.code, up]);
  process.env.AIC_WEBCALL_LIVE = 'false'; r = await call(WC, { origin: AICO, body: { slug: 'guest' } });
  ok('aichauffeur.ai homepage call with the switch off: 403, 0 upstream', r.code === 403 && up === 0, [r.code, up]);
  delete process.env.AIC_WEBCALL_LIVE; r = await call(WC, { origin: AICO, body: { slug: 'guest' } });
  ok('aichauffeur.ai homepage call, live since Dec 23 2026: 200, 1 upstream (mock)', r.code === 200 && up === 1, [r.code, up]); up = 0;
  r = await call(WC, { origin: 'https://evil.example', body: { slug: 'ask-band', brand: 'aic' } });
  ok('unknown site: 403, 0 upstream', r.code === 403 && up === 0, [r.code, up]);
  r = await call(WC, { origin: AVA, body: { slug: 'ask-band', brand: 'ava' } });
  ok('aivoiceagency.ai Ask band still connects (mock upstream, 1 request)', r.code === 200 && up === 1, [r.code, up]);
  up = 0; r = await call(WC, { origin: AICO, body: { slug: 'ask-band', brand: 'aic' } });
  ok('the aichauffeur.ai Ask box microphone connects, live since Dec 23 2026 (mock)', r.code === 200 && up === 1, [r.code, up]);
}

console.log('\n8 · the band script: busy guard, resize watch, click load (3 copies)');
{
  const copies = ['assets/ask-band/ask-band.js', 'ai100x/assets/ask-band/ask-band.js'].map(f => path.join(ROOT, f)).concat(AIC ? [path.join(AIC, 'assets/ask-band/ask-band.js')] : []);
  const txt = copies.map(f => fs.readFileSync(f, 'utf8'));
  ok('the ' + copies.length + ' white-band copies are identical', txt.every(t => t === txt[0]));
  ok('a second submit while busy is dropped before the input is cleared', /if \(busy\) return;/.test(txt[0]) && /go\.disabled = true/.test(txt[0]));
  ok('the wide-screen watch listens for a resize', /wide\.addEventListener\('change'/.test(txt[0]));
  const con = ['assets/ask-band/future-console.js', 'ai100x/assets/ask-band/future-console.js'].map(f => path.join(ROOT, f)).concat(AIC ? [path.join(AIC, 'assets/ask-band/future-console.js')] : []).map(f => fs.readFileSync(f, 'utf8'));
  ok('the ' + con.length + ' console copies are identical and ask for the microphone before they ask for a call', con.every(t => t === con[0]) && con[0].indexOf('getUserMedia({') > 0 && con[0].indexOf('getUserMedia({') < con[0].indexOf('within(fetch(API'));
}

console.log('\n9 · the mount tool: served tool page, above the whole footer, safe to run twice');
{
  const run = (root, a) => execFileSync('node', [path.join(root, 'tools/ask-band-mount.mjs'), ...a], { encoding: 'utf8' });
  const n = (out, k) => Number((new RegExp('^' + k + ': (\\d+)', 'm').exec(out) || [0, 0])[1]);
  const a = run(ROOT, ['--dry']); ok('aivoiceagency + ai100x: 128 pages carry the box, nothing left to mount', n(a, 'has it') === 128 && n(a, 'mounted') === 0 && /nothing written/.test(a), n(a, 'mounted'));
  if (AIC) {
    const b = run(AIC, ['--dry', '--list']);
    ok('aichauffeur dry run lists the served toll calculator page', /tools\/limo-toll-and-deadhead-quote-calculator\/index\.html/.test(b));
    ok('aichauffeur: 83 pages carry the box, nothing left to mount', n(b, 'has it') === 83 && n(b, 'mounted') === 0);
    const pr = fs.readFileSync(path.join(AIC, 'preview-ask-box/pricing/index.html'), 'utf8');
    const iBand = pr.indexOf('<!-- ask-band:start -->'), iEnd = pr.indexOf('<!-- ask-band:end -->'), iF360 = pr.indexOf('<footer class="f360"'), iClose = pr.indexOf('</footer>', iF360), iSite = pr.lastIndexOf('<footer');
    ok('pricing preview: the band sits above the contact footer', iBand > -1 && iBand < iF360 && iEnd < iF360, [iBand, iF360]);
    ok('pricing preview: contact footer and site footer are joined again', /^(\s|<!--\s*F360:END\s*-->)*$/.test(pr.slice(iClose + 9, iSite)), pr.slice(iClose + 9, iSite).slice(0, 60));
    ok('pricing preview: exactly one band block', pr.split('<!-- ask-band:start -->').length === 2);
  }
  // a page whose only footer is the contact footer: the band goes above its start marker, never between the marker and the footer
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'askmount-')), one = path.join(tmp, 'one.html'), two = path.join(tmp, 'two.html');
  fs.writeFileSync(one, '<html><body><main>x</main>\n<!-- F360:START -->\n<footer class="f360">a</footer>\n<!-- F360:END -->\n</body></html>');
  fs.writeFileSync(two, '<html><body><main>x</main>\n<!-- F360:START -->\n<footer class="f360">a</footer>\n<!-- F360:END -->\n<footer>b</footer></body></html>');
  for (const f of [one, two]) { run(ROOT, ['--file', f, '--brand', 'ava', '--write']); run(ROOT, ['--file', f, '--brand', 'ava', '--write']); }
  ok('single contact footer: band sits before <!-- F360:START -->, once', /ask-band:end -->\s*<!-- F360:START -->\s*<footer class="f360"/.test(fs.readFileSync(one, 'utf8')) && fs.readFileSync(one, 'utf8').split('ask-band:start').length === 2);
  ok('two footers: band sits before <!-- F360:START -->, once', /ask-band:end -->\s*<!-- F360:START -->\s*<footer class="f360"/.test(fs.readFileSync(two, 'utf8')) && fs.readFileSync(two, 'utf8').split('ask-band:start').length === 2);
  if (AIC) { const tc = path.join(tmp, 'toll.html'); fs.copyFileSync(path.join(AIC, 'tools/limo-toll-and-deadhead-quote-calculator/index.html'), tc); run(AIC, ['--file', tc, '--brand', 'aic', '--write']);
    const h = fs.readFileSync(tc, 'utf8'); ok('toll calculator page: band before its contact-footer marker', !/F360:START/i.test(h) || h.indexOf('ask-band:end') < h.search(/F360:START/i), [h.indexOf('ask-band:end'), h.search(/F360:START/i)]); }
  fs.rmSync(tmp, { recursive: true, force: true });
  const live = ['index.html', 'pricing/index.html', 'ai100x/index.html'].map(f => fs.readFileSync(path.join(ROOT, f), 'utf8'));
  ok('live roots and /pricing carry exactly one box (Shane, 1:43 AM CT Dec 23 2026)', live.every(t => t.split('<!-- ask-band:start -->').length === 2));
  const off = ['book.html', 'book/index.html', 'privacy/index.html', 'terms.html', 'sms-policy.html', 'hq/index.html', 'ai100x/book/index.html'].filter(f => fs.existsSync(path.join(ROOT, f)));
  ok('booking, legal and /hq/ pages carry no box (' + off.length + ' read)', off.length > 3 && off.every(f => !/ask-band:start/.test(fs.readFileSync(path.join(ROOT, f), 'utf8'))));
  ok('the homepage demo button is still there', /class="btn wide foa"/.test(live[2]));
  ok('top-level api files: 12', fs.readdirSync(path.join(ROOT, 'api')).filter(f => f.endsWith('.js')).length === 12);
  ok('the sitewide repair switch is on', /const REPAIRS_LIVE = true;/.test(fs.readFileSync(path.join(ROOT, 'api/ask.js'), 'utf8')));
}
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
