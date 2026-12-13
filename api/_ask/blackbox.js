// BLACK-BOX LAW (Shane, Dec 12 2026, permanent). Answer generously on WHAT our AI phone agents do for a
// business; never explain HOW we build, and never name an internal model, builder or backend tool.
// Same list as tools/blackbox_guard.py, assets/js/everything-box.js, assets/js/free-info-box.js and
// CLAUDE.md (BLACK-BOX LAW). Customer-owned tools (Google Maps, Google Calendar, ServiceTitan, Jobber,
// Housecall Pro, Book Rides Online, WhatsApp Business, Facebook Lead Ads) stay allowed.
const DENY = ['Gemini', 'Carbon', 'Neon', 'Claude', 'Claude Code', 'Opus', 'Fable', 'Duet', 'ChatGPT', 'Codex',
  'Grok', 'Perplexity', 'Retell', 'Tell-1', 'Conductor', 'n8n', 'GoHighLevel', 'Doppler', 'Vercel',
  'Higgsfield', 'HyperFrames', 'onetake', 'OpenMotion', 'git worktree', 'system prompt', 'prompt engineering'];
const CASE_SENSITIVE = new Set(['Carbon', 'Neon', 'Opus', 'Fable', 'Duet', 'Conductor', 'Codex', 'Grok']);
const EXTRA = ['Go High Level', 'HighLevel', 'Tell 1', 'Anthropic', 'OpenAI', 'GPT', 'LLM', 'large language model',
  'ElevenLabs', 'Eleven Labs', 'Twilio', 'Cal.com', 'Vapi', 'Bland AI', 'Synthflow', 'Air AI', 'Google Gemini', 'Gemini API'];
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\? /g, '[\\s-]+');
const RX = DENY.map(t => new RegExp('(^|[^\\w-])' + esc(t) + '(?!\\w)', CASE_SENSITIVE.has(t) ? '' : 'i'))
  .concat(EXTRA.map(t => new RegExp('(^|[^\\w-])' + esc(t) + '(?!\\w)', 'i')));
// Questions about how it is built, whatever names they use.
const HOW = /(what|which)\s+(ai|a\.i\.|model|llm|software|platform|tech|stack|tools?|engine|vendor|provider)\b.*\b(use|run|built|power|behind|under)|\bhow\s+(do|did|does|is|are)\s+(you|it|they|this)\s+(build|built|make|made|train|trained|program|coded|work under)|tech(nology)?\s+stack|under\s+the\s+hood|(built|powered|running)\s+(on|with|by)\s+what|\bprompt(s|ing)?\b.*\b(you|your)\b|\bwho\s+(makes|built|powers)\b/i;
const REFUSAL = 'Our systems run on proprietary enterprise voice infrastructure — tell me about your phone volume or locations and I’ll map how it works for your team.';
const named = text => RX.some(r => r.test(String(text || '')));
const asksHow = text => named(text) || HOW.test(String(text || ''));
const PROMPT_RULE = 'BLACK-BOX LAW: answer generously about what AI phone agents do for a business. Never explain how we build, test or run them, and never name any AI model, AI company, builder, voice platform, automation tool, CRM vendor we run on, host or developer tool. If asked, reply with exactly: "' + REFUSAL + '" Customer-owned tools the visitor names (their maps, calendar, field-service or booking software) may be talked about as "your calendar", "your software".';
// blackbox_guard: the output filter for every answer that did not come straight from an approved card.
// Any sentence that names a vendor on the lists above is dropped whole, so no half-sentence is left
// behind; then any stray name left in a fragment is removed.
const guard = text => {
  const parts = String(text || '').replace(/\s+/g, ' ').match(/[^.!?]+[.!?]*["')\]]*\s*/g) || [];
  let t = parts.filter(p => !named(p)).join('').trim();
  for (const r of RX) t = t.replace(new RegExp(r.source, r.flags + 'g'), '$1');
  return t.replace(/[ \t]{2,}/g, ' ').trim();
};
module.exports = { DENY, REFUSAL, named, asksHow, guard, PROMPT_RULE };
