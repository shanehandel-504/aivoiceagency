// chat.js · the ONE door to the shared-brain chat agent, reached server to server. Dec 22 2026 (hardened 11:31 PM brief).
// ONE switch: CHAT_AGENT_LIVE === 'true'. Default OFF. Nothing here creates, edits or tests an agent: it only opens a
// chat with an agent that already exists and passes turns. The older second door (live-brain.js) was folded into this file.
//
// Every one of these must be true for a brand before a single turn leaves this server (else null: the compiled set answers):
//   CHAT_AGENT_LIVE                       "true"
//   RETELL_CHAT_API_KEY                   the dedicated chat key. There is NO fallback to any other key.
//   RETELL_CHAT_AGENT_ID_AVA / _AI100X / _AIC         one chat agent per brand
//   RETELL_CHAT_AGENT_VERSION_AVA / _AI100X / _AIC    a whole number, pinned here on the server. Never "latest".
//   the request's own Origin (or Host) is one of our sites and matches the brand asked for. The after-call pages run in a
//   sandbox and send the word "null" as their origin; only for that origin is the page's own brand taken as sent.
//
// The browser never sees a vendor script, a key, an agent id or a raw chat id. It gets the reply text and one opaque,
// signed session token:  <chat_id>.<brand>.<pinned version>.<expiry>.<signature>
// The token is signed with a key derived from the dedicated chat key. A token that is unsigned, edited, expired, from
// another brand or from another pinned version is thrown away and a fresh chat is opened. Nothing a browser sends is
// passed upstream as a chat id unless this server signed it.
// One turn has ONE shared time budget (TURN_MS) across both upstream calls, so a slow first turn falls back to the
// compiled set before the page's own 12-second limit.
'use strict';
const crypto = require('crypto');
const callsPlain = require('./calls-plain.js');   // before WORDS, or a sentence with "unlimited calls" leaves whole
const BASE = 'https://api.retellai.com';
const TURN_MS = 9500, TOKEN_TTL_S = 1800, MAX_CHARS = 1200;
const IDS = { ava: 'RETELL_CHAT_AGENT_ID_AVA', ai100x: 'RETELL_CHAT_AGENT_ID_AI100X', aic: 'RETELL_CHAT_AGENT_ID_AIC' };
const VERS = { ava: 'RETELL_CHAT_AGENT_VERSION_AVA', ai100x: 'RETELL_CHAT_AGENT_VERSION_AI100X', aic: 'RETELL_CHAT_AGENT_VERSION_AIC' };
const HOSTS = { 'aivoiceagency.ai': 'ava', 'www.aivoiceagency.ai': 'ava', 'ai100x.ai': 'ai100x', 'www.ai100x.ai': 'ai100x',
  'aichauffeur.ai': 'aic', 'www.aichauffeur.ai': 'aic' };
const PAGE = { ava: 'https://aivoiceagency.ai/', ai100x: 'https://ai100x.ai/', aic: 'https://aichauffeur.ai/' };
// words our pages never print; a sentence that holds one is dropped from a live answer
const WORDS = /\b(ai receptionist|sounds human|speed[- ]to[- ]lead|warm transfer|live handoff|handoff|whisper|unlimited|guaranteed?|locked in|free trial|free minutes|appointment centers?|made with ai)\b/i;
const WORDS_AIC = /\b(crm|desk|alerts?|ava)\b/i;

const key = () => String(process.env.RETELL_CHAT_API_KEY || '').trim();           // dedicated key only
const agent = brand => String(process.env[IDS[brand]] || '').trim();
function version(brand) { const v = String(process.env[VERS[brand]] || '').trim(); return /^\d{1,6}$/.test(v) ? Number(v) : null; }
// The session token is signed with its own secret, ASK_CID_SECRET: 32 characters or more, and never the value of
// another key, passcode or secret this project holds. Missing, short or reused: the chat brain stays off.
const NOT_FOR_SIGNING = ['RETELL_CHAT_API_KEY', 'RETELL_API_KEY', 'HQ_PASSCODE_HASH', 'HQ_FEED_SECRET', 'HQ_FEED_SECRET_SHA256', 'CONTINUITY_SECRET',
  'PORTAL_LEAD_SECRET', 'PROSPECT_LOOKUP_SECRET', 'CALLBACK_WEBHOOK_SECRET', 'GEMINI_API_KEY', 'GA4_API_SECRET', 'BLOB_READ_WRITE_TOKEN', 'KV_REST_API_TOKEN',
  'ANTHROPIC_MODEL_KEY', 'OPENROUTER_MODEL_KEY', 'ANALYTICS_BRIDGE_TOKEN', 'GOOGLE_MAPS_SERVER_KEY', 'GOOGLE_MAPS_BROWSER_KEY', 'GOOGLE_SUITE_AGENT_TOKEN'];
function cidSecret() {
  const v = String(process.env.ASK_CID_SECRET || '').trim();
  if (v.length < 32) return '';
  return NOT_FOR_SIGNING.some(n => String(process.env[n] || '').trim() === v) ? '' : v;
}
const available = brand => process.env.CHAT_AGENT_LIVE === 'true' && !!IDS[brand] && key().length >= 20 && cidSecret() !== '' &&
  /^agent_[A-Za-z0-9]{6,64}$/.test(agent(brand)) && version(brand) !== null;

// the brand as the request itself shows it (Origin, else Host). What the page sent in the body is never used here.
function hostBrand(req) {
  const h = (req && req.headers) || {};
  let host = '';
  try { host = h.origin ? new URL(h.origin).hostname : ''; } catch (e) { host = ''; }
  if (!host) host = String(h['x-forwarded-host'] || h.host || '').split(':')[0];
  return HOSTS[host.toLowerCase()] || null;
}

const sandboxed = req => String(((req && req.headers) || {}).origin || '') === 'null';

// ---- the signed session token ----
const signKey = () => crypto.createHmac('sha256', cidSecret()).update('ask-band-cid-v1').digest();
const sig = body => crypto.createHmac('sha256', signKey()).update(body).digest('base64url').slice(0, 43);
function sign(chatId, brand, nowMs) {
  const body = [chatId, brand, version(brand), Math.floor((nowMs || Date.now()) / 1000) + TOKEN_TTL_S].join('.');
  return body + '.' + sig(body);
}
// Returns the chat id this server signed for this brand and this pinned version, or '' for anything else.
function verify(token, brand, nowMs) {
  if (!available(brand) || typeof token !== 'string' || token.length > 300) return '';
  const p = token.split('.');
  if (p.length !== 5) return '';
  const [chatId, b, v, exp, s] = p;
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(chatId) || b !== brand || !/^\d{1,6}$/.test(v) || Number(v) !== version(brand) || !/^\d{9,11}$/.test(exp)) return '';
  if (Number(exp) * 1000 < (nowMs || Date.now())) return '';
  const want = Buffer.from(sig([chatId, b, v, exp].join('.'))), got = Buffer.from(s);
  if (want.length !== got.length || !crypto.timingSafeEqual(want, got)) return '';
  return chatId;
}

// A reply this server wrote is handed to the page with its own proof (brand, question and answer, signed). When the page sends the
// earlier turn back, only an answer that still carries its proof counts as something we said. No secret: no proof, nothing is trusted.
const turnText = s => String(s || '').replace(/\s+/g, ' ').trim();
const proofOf = (q, a, brand) => cidSecret() ? crypto.createHmac('sha256', signKey()).update(['ask-turn-v1', brand, turnText(q).slice(0, 300), turnText(a).slice(0, 600)].join('\n')).digest('base64url').slice(0, 43) : '';
function proven(t, brand) {
  const want = proofOf(t && t.q, t && t.a, brand), got = String((t && t.p) || '');
  return want !== '' && got.length === want.length && crypto.timingSafeEqual(Buffer.from(want), Buffer.from(got));
}

// The chat agent names itself on AI Chauffeur. That site prints one name only, and the "am I talking to a person?" answer
// must never be dropped by the word filter, so the name leaves and the sentence stays: "I'm AI Chauffeur's assistant."
const oneName = (text, brand) => brand === 'aic' ? String(text || '').replace(/\b(I['\u2019]m|I am|this is) AVA,? (?=(?:an?|the|your|AI Chauffeur)\b)/gi, '$1 ') : text;
function wordFilter(text, brand) {
  text = callsPlain(oneName(text, brand));
  const parts = String(text || '').split(/(?<=[.!?]["')\]]*)\s+/);
  return parts.filter(p => p && !WORDS.test(p) && !(brand === 'aic' && WORDS_AIC.test(p))).join(' ').replace(/\s{2,}/g, ' ').trim();
}

// What the agent is told when a chat opens. The names are the ones both published chat agents read. Values are strings.
// ctx is the safe after-call set from _ask/continuity.js: a first name, a business type, up to 3 short tags, booked or not.
// No phone number, email, address, transcript or price can be in it, so none is ever sent.
function variables(brand, ctx) {
  const v = { brand_context: brand, page_url: PAGE[brand], booked_status: 'not booked', caller_first_name: '', prior_call_summary: '' };
  if (!ctx || ctx.continuity !== 'true') return v;
  const s = k => String(ctx[k] || '').slice(0, 120);
  v.caller_first_name = s('first_name');
  v.booked_status = s('booked_status') === 'booked' ? 'booked' : 'not booked';
  const about = [s('business_type') && 'Business: ' + s('business_type') + '.', s('pains') && 'They talked about: ' + s('pains') + '.'].filter(Boolean);
  v.prior_call_summary = ['They finished a phone call with us.'].concat(about).join(' ');
  return v;
}

async function post(path, body, f, deadline) {
  const left = deadline - Date.now();
  if (left < 250) return null;
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), left);
  try {
    const r = await f(BASE + path, { method: 'POST', signal: ctl.signal,
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key() }, body: JSON.stringify(body) });
    if (!r.ok) { console.error('chat', path, r.status); return null; }
    return await r.json();
  } catch (e) { return null; } finally { clearTimeout(t); }
}

// One turn. token is the signed session token from an earlier turn of the same visitor, or ''. req is the request, so the
// brand can be checked against the site the question really came from. Returns { reply, cid } or null.
async function ask(question, brand, token, req, ctx, before) {
  try {
    if (!available(brand)) return null;
    if (req && !sandboxed(req) && hostBrand(req) !== brand) return null;   // never across brands
    const q = String(question || '').replace(/\s+/g, ' ').trim().slice(0, MAX_CHARS);
    if (!q) return null;
    // An answer the visitor read on the page itself is news to the chat. It rides along as a note, from our own stored words only.
    const note = (Array.isArray(before) ? before : []).filter(t => t && t.card && t.a).slice(-1).map(t => '(On this page I just asked "' + t.q.slice(0, 200) + '" and read this answer: "' + t.a.slice(0, 500) + '")\n').join('');
    const said = note + q;
    const f = module.exports._fetch || fetch;
    const deadline = Date.now() + TURN_MS;                         // one budget for the whole turn
    let id = verify(token, brand);
    let j = null;
    if (id) j = await post('/create-chat-completion', { chat_id: id, content: said }, f, deadline);
    if (!j) {
      const c = await post('/create-chat', { agent_id: agent(brand), agent_version: version(brand), metadata: { src: 'ask-band', brand },
        retell_llm_dynamic_variables: variables(brand, ctx) }, f, deadline);
      if (!c || !/^[A-Za-z0-9_-]{8,80}$/.test(String(c.chat_id || ''))) return null;
      id = String(c.chat_id);
      j = await post('/create-chat-completion', { chat_id: id, content: said }, f, deadline);
    }
    const msgs = (j && Array.isArray(j.messages) ? j.messages : []).filter(m => m && m.role === 'agent' && typeof m.content === 'string' && m.content.trim());
    if (!msgs.length) return null;
    const reply = wordFilter(msgs.map(m => m.content.trim()).join(' '), brand).slice(0, 1200);
    return reply.length >= 20 ? { reply, cid: sign(id, brand) } : null;
  } catch (e) { return null; }
}

module.exports = { ask, available, variables, verify, sign, proofOf, proven, hostBrand, wordFilter, version, TURN_MS, MAX_CHARS };
module.exports._fetch = null; // tests swap in a mock; never a real chat in a test
