'use strict';
// "No limit on how many calls" and "unlimited calls" are said the way we say it. This runs BEFORE the word filters in
// chat.js and ask.js, which would otherwise drop the whole sentence and leave a gap in the reply. (Dec 23 2026)
// Dec 24 2026: only the words about the call limit are swapped. A second fact in the same sentence stays. A sentence that says
// what we do NOT offer is never touched here: turned around it would tell a buyer the opposite. The word guard deals with that one.
// Tests: node tools/ask-calls-plain-test.mjs · node --test tools/tests/reissue-1224.test.mjs
const MANY = 'multiple calls at the same time with zero hold music';
const NOT = /\b(?:not|never|cannot|without|neither|nor|nobody|nothing|hardly|no longer|instead of|rather than)\b|n['\u2019]t\b/i;
// the part of the sentence that can turn a phrase around: from the last sentence end, "but", or a new "and it / so you ..." clause
function turned(all, at) {
  const before = (all.slice(0, at) + (/^(?:there|it|you|we|they)\b/i.test(all.slice(at)) ? 'it ' : '')).split(/[.!?;\n]["')\]]*\s|\bbut\b|,?\s+(?:and|so)\s+(?=(?:there|it|you|we|they|your|our|the|ava|ai)\b)/i).pop();
  return NOT.test(before);
}
function callsPlain(text) {
  const CALLS = '(?:(?:phone|incoming|inbound|simultaneous|concurrent)\\s+)*(?:phone\\s+)?calls?\\b';
  // what follows "calls" in the same thought ("it can handle at once"), up to the next mark or the next thought
  const REST = '(?:(?!\\s+(?:and|but|so|or|while|plus|because|since|with|when|whenever|if|even|during|on|for|from|as|by|\\u2013|-)\\s)[^.,;:!?()\\n\\u2014])*';
  const NOLIMIT = 'no\\s+(?:hard\\s+|set\\s+|real\\s+|practical\\s+)?(?:limits?|caps?|maximum)\\s+(?:on|to|for)\\s+(?:how\\s+many\\s+|the\\s+(?:number|amount|volume)\\s+of\\s+)?(?:the\\s+|your\\s+)?' + CALLS + REST;
  const cap = (at, all, w) => (at === 0 || /[.!?:\n]["')\]]*\s*$/.test(all.slice(0, at)) ? w[0].toUpperCase() + w.slice(1) : w);
  const swap = (s, rx, to) => s.replace(new RegExp(rx, 'gi'), (...a) => { const all = a[a.length - 1], at = a[a.length - 2]; return turned(all, at) ? a[0] : to(a, at, all); });
  let s = String(text || '');
  s = swap(s, "\\bthere(?:['\\u2019]s|\\s+is|\\s+are)\\s+(?:also\\s+|really\\s+)?" + NOLIMIT, (a, at, all) => cap(at, all, 'it handles ' + MANY));
  s = swap(s, ',?\\s+with\\s+' + NOLIMIT, () => ' and handles ' + MANY);
  s = swap(s, '\\b(has|have)\\s+' + NOLIMIT, a => (/^has$/i.test(a[1]) ? 'handles ' : 'handle ') + MANY);
  s = swap(s, '\\b' + NOLIMIT, (a, at, all) => cap(at, all, MANY));
  s = swap(s, '\\b(?:an\\s+)?unlimited\\s+(?:number\\s+of\\s+|amount\\s+of\\s+)?' + CALLS + '(?:\\s+(?:at\\s+once|at\\s+the\\s+same\\s+time|at\\s+a\\s+time|simultaneously))?', (a, at, all) => cap(at, all, MANY));
  return s.replace(/(zero hold music)(?:,?\s+(?:with|and)\s+(?:no|zero)\s+hold(?:\s+(?:music|times?))?)+\b/gi, '$1');
}
module.exports = callsPlain;
