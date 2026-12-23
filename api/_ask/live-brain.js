// live-brain.js · the door for the certified answer-only chat brain (Dec 22 2026). DEFAULT OFF.
// It is a stub on purpose: no transport is wired, so today it can never place a call or spend a cent.
// The white Ask band and the Future of AI console keep answering from the compiled set (brain-band.json).
//
// What has to be true before it answers one question:
//   1. AVA_LIVE_CHAT_BRAIN_ENABLED === 'true'              (Vercel env; not set today)
//   2. AVA_LIVE_CHAT_BRAIN_VERSION is a whole number        (a server-pinned version; never "latest", never from the browser)
//   3. the brand comes from the request's own Origin or Host and is on the allowlist (the body's brand is ignored)
//   4. a transport is wired in code (module.exports._transport), which happens on Shane's typed GO LIVE CHAT BRAIN
// Rules it keeps once on: 280 characters in, visitor questions are not logged here, every answer passes the caller's
// filter (black-box guard + offer and claim filter) plus the word filter below, and any miss, error or slow answer
// returns null so the caller falls closed to the compiled set.
'use strict';

const MAX_CHARS = 280;
const TIMEOUT_MS = 2500;
const LOG_QUESTIONS = false; // stays false: this door keeps no record of what visitors ask
const HOSTS = { 'aivoiceagency.ai': 'ava', 'www.aivoiceagency.ai': 'ava', 'ai100x.ai': 'ai100x', 'www.ai100x.ai': 'ai100x',
  'aichauffeur.ai': 'aic', 'www.aichauffeur.ai': 'aic' };
// words our pages never print; a sentence that holds one is dropped from a live answer
const WORDS = /\b(ai receptionist|sounds human|speed[- ]to[- ]lead|warm transfer|live handoff|handoff|whisper|unlimited|guaranteed?|locked in|free trial|free minutes|appointment centers?|made with ai)\b/i;
const WORDS_AIC = /\b(crm|desk|alerts?|ava)\b/i;

function pinnedVersion() { const v = String(process.env.AVA_LIVE_CHAT_BRAIN_VERSION || ''); return /^\d{1,6}$/.test(v) ? Number(v) : null; }
function enabled() { return process.env.AVA_LIVE_CHAT_BRAIN_ENABLED === 'true' && pinnedVersion() !== null && typeof module.exports._transport === 'function'; }

// the brand is read from the request itself, never from what the page sent
function brandOf(req) {
  const h = (req && req.headers) || {};
  let host = '';
  try { host = h.origin ? new URL(h.origin).hostname : ''; } catch (e) { host = ''; }
  if (!host) host = String(h['x-forwarded-host'] || h.host || '').split(':')[0];
  return HOSTS[host.toLowerCase()] || null;
}

function wordFilter(text, brand) {
  const parts = String(text || '').match(/[^.!?]+[.!?]*["')\]]*\s*/g) || [];
  return parts.filter(p => !WORDS.test(p) && !(brand === 'aic' && WORDS_AIC.test(p))).join('').replace(/\s{2,}/g, ' ').trim();
}

// Returns { reply } or null. null always means: use the compiled set.
async function answer({ q, req, filter }) {
  try {
    if (!enabled()) return null;
    const brand = brandOf(req);
    if (!brand) return null;
    const question = String(q || '').replace(/\s+/g, ' ').trim().slice(0, MAX_CHARS);
    if (!question) return null;
    const call = module.exports._transport({ question, brand, version: pinnedVersion(), log: LOG_QUESTIONS });
    const raw = await Promise.race([call, new Promise(r => setTimeout(() => r(null), TIMEOUT_MS))]);
    const text = raw && typeof raw.reply === 'string' ? raw.reply : '';
    const clean = wordFilter(typeof filter === 'function' ? filter(text) : '', brand);
    return clean.length >= 20 ? { reply: clean.slice(0, 1200) } : null;
  } catch (e) { return null; }
}

module.exports = { enabled, answer, brandOf, wordFilter, pinnedVersion, MAX_CHARS };
module.exports._transport = null; // wired only on Shane's typed GO LIVE CHAT BRAIN
