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
'use strict';
const BLACKBOX = require('./blackbox.js');

const DAILY = Number(process.env.GROUNDED_DAILY_CAP || 200);
const MONTHLY = Number(process.env.GROUNDED_MONTHLY_CAP || 4500);
const MODEL = process.env.GEMINI_MODEL || 'gemini-4-hydrogen';
const count = { day: '', d: 0, month: '', m: 0 };

// Voice-AI and answering-service competitors: their pages are never shown as a source.
const BLOCKED = ['retellai.com', 'retell.ai', 'elevenlabs.io', 'vapi.ai', 'bland.ai', 'synthflow.ai', 'air.ai',
  'smith.ai', 'ruby.com', 'goodcall.com', 'myaifrontdesk.com', 'rosie.ai', 'dialzara.com', 'abby.com',
  'answerconnect.com', 'patlive.com', 'nexa.com', 'callruby.com', 'posh.com', 'voiceflow.com', 'twilio.com',
  'cal.com', 'n8n.io', 'openai.com', 'anthropic.com', 'claude.ai', 'gohighlevel.com', 'trillet.ai',
  'aira.fr', 'numa.com', 'getjerry.com', 'liveperson.com', 'replicant.com', 'polyai.com', 'callrail.com'];

function today() { const d = new Date(Date.now() - 6 * 3600e3).toISOString(); return [d.slice(0, 10), d.slice(0, 7)]; } // US Central-ish day
function available() {
  if (!process.env.GEMINI_API_KEY) return false;
  const [day, month] = today();
  if (count.day !== day) { count.day = day; count.d = 0; }
  if (count.month !== month) { count.month = month; count.m = 0; }
  return count.d < DAILY && count.m < MONTHLY;
}
function spend() { count.d += 1; count.m += 1; }
function blocked(s) { s = String(s || '').toLowerCase(); return BLOCKED.some(d => s.includes(d)) || BLACKBOX.named(s); }

async function ask(question, brandName, facts) {
  if (!available()) return null;
  spend();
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
        tools: [{ google_search: {} }],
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

module.exports = { ask, available: () => !!process.env.GEMINI_API_KEY, caps: { DAILY, MONTHLY } };
