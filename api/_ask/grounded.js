/* =====================================================================================================
 * !!! GEMINI_API_KEY PRE-FLIGHT — KEEP OFF UNTIL ALL CHECKED !!!
 * This file stays dark (available() returns false) until GEMINI_API_KEY exists in Vercel. Do not add
 * that key until every box below is checked, in order:
 *   [ ] 1. Set GEMINI_MODEL to a current model id (no default lives in this file). Confirm it appears in the Generative Language
 *          API models list (GET https://generativelanguage.googleapis.com/v1beta/models) before keying.
 *   [ ] 2. The DAILY cap counter is per server instance today (a soft cap: each warm instance counts on
 *          its own and a cold start begins at zero). Add a shared daily counter in Upstash Redis /
 *          Vercel KV and confirm it increments across instances before turning this on.
 *   [ ] 3. Google Cloud budget alert set, plus a hard quota on the Generative Language API.
 *   [ ] 4. Only then add GEMINI_API_KEY in Vercel. Spend stays $0.00 until Shane's typed yes.
 * ===================================================================================================== */
// grounded.js · optional live answers grounded on Google Search, for questions the compiled brain
// cannot answer well. OFF unless the Vercel project has GEMINI_API_KEY (never in the page or repo).
// Request shape: generateContent with tools: [{ google_search: {} }] (Gemini API docs, Dec 2026).
// Google requires the Search Suggestions in groundingMetadata.searchEntryPoint.renderedContent to be
// shown with a grounded answer, so they are passed back to the page with the source links.
//
// HARD CAP: 200 grounded calls a day (GROUNDED_DAILY_CAP) and 4,500 a month (GROUNDED_MONTHLY_CAP,
// under the 5,000 free search requests a month). No shared store exists in this project, so the
// counter lives in the function's memory: every warm instance keeps its own count and a cold start
// begins at zero. That makes it a per-instance cap, not a global one. Past the cap, the brain answers.
// Per visitor: 12 grounded calls per IP per 10 minutes (per instance); past that, the brain answers.
// URL context: when a question holds a public https link (2 at most; local and private addresses are
// removed), the url_context tool reads that page too. Competitor domains (BLOCKED) are removed from the
// sources server-side on every call; GROUNDED_EXCLUDE_IN_REQUEST=1 also sends them as exclude_domains.
'use strict';
const BLACKBOX = require('./blackbox.js');

// Dec 22 2026: ASK_DAILY_SEARCH_CAP is the name in Shane's brief; the older name still works. Never above 200.
// The first of the two names that holds a real number wins, and "0" means zero searches a day.
function capOf(list, dflt, max) {
  for (const v of list) {
    if (v === undefined || v === null || String(v).trim() === '') continue;
    const n = Number(v);
    if (Number.isFinite(n) && n >= 0) return Math.min(max, Math.floor(n));
  }
  return dflt;
}
const DAILY = capOf([process.env.ASK_DAILY_SEARCH_CAP, process.env.GROUNDED_DAILY_CAP], 200, 200);
const MONTHLY = capOf([process.env.GROUNDED_MONTHLY_CAP], 4500, 4500);
const MODEL = String(process.env.GEMINI_MODEL || '').trim(); // no default: an empty value keeps search off
const count = { day: '', d: 0, month: '', m: 0 };
const IP_MAX = 12, IP_WINDOW = 600000;
const perIp = new Map();
function ipOk(ip) {
  const now = Date.now(); const k = String(ip || 'unknown');
  const rec = perIp.get(k) || { n: 0, t: now };
  if (now - rec.t > IP_WINDOW) { rec.n = 0; rec.t = now; }
  if (perIp.size > 5000) perIp.clear();
  if (rec.n >= IP_MAX) { perIp.set(k, rec); return false; }
  rec.n += 1; perIp.set(k, rec); return true;
}
const PRIVATE_HOST = /^(localhost|.*\.local|.*\.internal|\d{1,3}(\.\d{1,3}){3}|\[.*\])$/i;
function publicUrls(text) {
  const out = [];
  for (const m of String(text || '').match(/https:\/\/[^\s"'<>]+/gi) || []) {
    try { const u = new URL(m); if (!PRIVATE_HOST.test(u.hostname) && u.hostname.includes('.') && !blocked(u.hostname)) out.push(u.href); } catch (e) { /* skip */ }
    if (out.length >= 2) break;
  }
  return out;
}

// Voice-AI and answering-service competitors: their pages are never shown as a source.
const BLOCKED = ['retellai.com', 'retell.ai', 'elevenlabs.io', 'vapi.ai', 'bland.ai', 'synthflow.ai', 'air.ai',
  'smith.ai', 'ruby.com', 'goodcall.com', 'myaifrontdesk.com', 'rosie.ai', 'dialzara.com', 'abby.com',
  'answerconnect.com', 'patlive.com', 'nexa.com', 'callruby.com', 'posh.com', 'voiceflow.com', 'twilio.com',
  'cal.com', 'n8n.io', 'openai.com', 'anthropic.com', 'claude.ai', 'gohighlevel.com', 'trillet.ai',
  'aira.fr', 'numa.com', 'getjerry.com', 'liveperson.com', 'replicant.com', 'polyai.com', 'callrail.com'];

function today() { const d = new Date(Date.now() - 6 * 3600e3).toISOString(); return [d.slice(0, 10), d.slice(0, 7)]; } // US Central-ish day
// Two switches, both needed: the key AND ASK_SEARCH_LIVE=true (Dec 22 2026). Past the cap it fails closed to the brain at $0.
// Dec 22 2026 (Shane, 10:57 PM CT): public web search is hard-locked OFF. No env value can turn it on.
// Changing this line is a code change that needs Shane's typed word first.
const PUBLIC_SEARCH_GROUNDING_ENABLED = false;
const on = () => PUBLIC_SEARCH_GROUNDING_ENABLED && !!process.env.GEMINI_API_KEY && /^[a-z0-9.-]{3,60}$/.test(MODEL) && process.env.ASK_SEARCH_LIVE === 'true';
function available() {
  if (!on()) return false;
  const [day, month] = today();
  if (count.day !== day) { count.day = day; count.d = 0; }
  if (count.month !== month) { count.month = month; count.m = 0; }
  return count.d < DAILY && count.m < MONTHLY;
}
function spend() { count.d += 1; count.m += 1; }
function blocked(s) { s = String(s || '').toLowerCase(); return BLOCKED.some(d => s.includes(d)) || BLACKBOX.named(s); }

async function ask(question, brandName, facts, ip) {
  if (!available()) return null;
  if (!ipOk(ip)) return null;
  spend();
  const urls = publicUrls(question);
  question = String(question).replace(/https?:\/\/[^\s"'<>]+/gi, ' ').replace(/\s+/g, ' ').trim() + (urls.length ? ' ' + urls.join(' ') : '');
  const tools = [process.env.GROUNDED_EXCLUDE_IN_REQUEST === '1' ? { google_search: { exclude_domains: BLOCKED } } : { google_search: {} }];
  if (urls.length) tools.push({ url_context: {} });
  const sys = [
    'You answer short questions on the ' + brandName + ' website for business owners. Two or three plain sentences, 6th-grade English, about 50 words.',
    'For anything about ' + brandName + ' itself, use ONLY these facts and add nothing:', facts,
    'For general business questions, answer from Google Search results. Never give client names, counts, reviews or results. Never print per-minute prices or "starts at".',
    'Say "AI phone agent" and "Live Transfer". Never name an AI model, AI company, voice platform or software vendor. Never use she or her for AVA.',
    'End by pointing to a 20-minute Discovery Call when it fits.'
  ].join('\n');
  const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 9000);
  try {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + MODEL + ':generateContent', {
      method: 'POST', signal: ctl.signal,
      headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: sys }] },
        contents: [{ role: 'user', parts: [{ text: question }] }],
        tools,
        generationConfig: { maxOutputTokens: 400, temperature: 0.3 }
      })
    });
    if (!r.ok) { console.error('grounded', r.status); return null; }
    const j = await r.json();
    const c = (j.candidates || [])[0] || {};
    const text = ((c.content || {}).parts || []).map(p => p.text || '').join(' ').trim();
    const reply = BLACKBOX.guard(text);
    if (!reply) return null;
    const g = c.groundingMetadata || {};
    const seen = new Set();
    const sources = (g.groundingChunks || []).map(x => x.web).filter(Boolean)
      .filter(w => w.uri && !blocked(w.uri) && !blocked(w.title))
      .filter(w => { const k = w.title || w.uri; if (seen.has(k)) return false; seen.add(k); return true; })
      .slice(0, 4).map(w => ({ title: BLACKBOX.guard(w.title || 'Source'), url: w.uri }));
    const suggest = g.searchEntryPoint && g.searchEntryPoint.renderedContent ? String(g.searchEntryPoint.renderedContent) : '';
    return { reply, sources, suggest };
  } catch (e) {
    return null;
  } finally { clearTimeout(timer); }
}

module.exports = { ask, available: on, caps: { DAILY, MONTHLY }, capOf };
