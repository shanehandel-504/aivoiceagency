'use strict';
// "No limit on how many calls" and "unlimited calls" are said the way we say it. This runs BEFORE the word filters in
// chat.js and ask.js, which would otherwise drop the whole sentence and leave a gap in the reply. (Dec 23 2026)
// Tests: node tools/ask-calls-plain-test.mjs
const MANY = 'multiple calls at the same time with zero hold music';
function callsPlain(text) {
  const CALLS = '(?:(?:phone|incoming|inbound|simultaneous|concurrent)\\s+)*(?:phone\\s+)?calls?\\b';
  const NOLIMIT = 'no\\s+(?:hard\\s+|set\\s+|real\\s+|practical\\s+)?(?:limits?|caps?|maximum)\\s+(?:on|to|for)\\s+(?:how\\s+many\\s+|the\\s+(?:number|amount|volume)\\s+of\\s+)?(?:the\\s+|your\\s+)?' + CALLS + '[^.,;:!?\\n\\u2014]*';
  const cap = (at, all, w) => (at === 0 || /[.!?:\n]["')\]]*\s*$/.test(all.slice(0, at)) ? w[0].toUpperCase() + w.slice(1) : w);
  return String(text || '')
    .replace(new RegExp("\\bthere(?:['\\u2019]s|\\s+is|\\s+are)\\s+(?:also\\s+|really\\s+)?" + NOLIMIT, 'gi'), (m, at, all) => cap(at, all, 'it handles ' + MANY))
    .replace(new RegExp(',?\\s+with\\s+' + NOLIMIT, 'gi'), ' and handles ' + MANY)
    .replace(new RegExp('\\b(has|have)\\s+' + NOLIMIT, 'gi'), (m, v) => (/^has$/i.test(v) ? 'handles ' : 'handle ') + MANY)
    .replace(new RegExp('\\b' + NOLIMIT, 'gi'), (m, at, all) => cap(at, all, MANY))
    .replace(new RegExp('\\b(?:an\\s+)?unlimited\\s+(?:number\\s+of\\s+|amount\\s+of\\s+)?' + CALLS + '(?:\\s+(?:at\\s+once|at\\s+the\\s+same\\s+time|at\\s+a\\s+time|simultaneously))?', 'gi'), (m, at, all) => cap(at, all, MANY))
    .replace(/(zero hold music)(?:,?\s+(?:with|and)\s+(?:no|zero)\s+hold(?:\s+(?:music|times?))?)+\b/gi, '$1');
}
module.exports = callsPlain;
