// chat.js · Brain 1 of the Ask box: the shared-brain chat agent, reached server to server. Dec 22 2026.
// OFF unless the Vercel project has CHAT_AGENT_LIVE=true, the brand's chat agent id and a key. Nothing here
// creates, edits or tests an agent: it only opens a chat with an agent that already exists and passes turns.
// Env names (values never live in the page or the repo):
//   CHAT_AGENT_LIVE                     "true" turns it on
//   RETELL_CHAT_AGENT_ID_AVA / _AI100X / _AIC   one chat agent per brand
//   RETELL_CHAT_API_KEY                 a restricted key if one is made; else RETELL_API_KEY is read
// The browser never sees a vendor script, a key or an agent id. It only gets the reply text and an opaque
// chat id (cid) to send back with the next turn. On a timeout or any error this returns null and the
// compiled brain answers instead.
'use strict';
const BASE = 'https://api.retellai.com';
const IDS = { ava: 'RETELL_CHAT_AGENT_ID_AVA', ai100x: 'RETELL_CHAT_AGENT_ID_AI100X', aic: 'RETELL_CHAT_AGENT_ID_AIC' };
const TIMEOUT = 7000;
const key = () => String(process.env.RETELL_CHAT_API_KEY || process.env.RETELL_API_KEY || '').trim();
const agent = brand => String(process.env[IDS[brand] || IDS.ava] || '').trim();
const available = brand => process.env.CHAT_AGENT_LIVE === 'true' && !!key() && /^agent_[A-Za-z0-9]{6,64}$/.test(agent(brand));

async function post(path, body, f) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), TIMEOUT);
  try {
    const r = await f(BASE + path, { method: 'POST', signal: ctl.signal,
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key() }, body: JSON.stringify(body) });
    if (!r.ok) { console.error('chat', path, r.status); return null; }
    return await r.json();
  } catch (e) { return null; } finally { clearTimeout(t); }
}

// One turn. cid is the chat id from an earlier turn of the same visitor, or ''.
async function ask(question, brand, cid) {
  if (!available(brand)) return null;
  const f = module.exports._fetch || fetch;
  let id = /^[A-Za-z0-9_-]{8,80}$/.test(String(cid || '')) ? String(cid) : '';
  let j = null;
  if (id) j = await post('/create-chat-completion', { chat_id: id, content: question }, f);
  if (!j) {
    const c = await post('/create-chat', { agent_id: agent(brand), agent_version: 'latest_published', metadata: { src: 'ask-band', brand } }, f);
    if (!c || !c.chat_id) return null;
    id = String(c.chat_id);
    j = await post('/create-chat-completion', { chat_id: id, content: question }, f);
  }
  const msgs = (j && Array.isArray(j.messages) ? j.messages : []).filter(m => m && m.role === 'agent' && typeof m.content === 'string' && m.content.trim());
  if (!msgs.length) return null;
  return { reply: msgs.map(m => m.content.trim()).join(' ').slice(0, 1200), cid: id };
}

module.exports = { ask, available };
module.exports._fetch = null; // tests swap in a mock; never a real chat in a test
