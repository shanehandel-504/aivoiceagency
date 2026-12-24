// node tools/ask-calls-plain-test.mjs : the Ask box reply cleaner says "no limit" and "unlimited calls" our way. No network.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { _offerGuard: g } = require('../api/ask.js'), plain = require('../api/_ask/calls-plain.js'), { wordFilter } = require('../api/_ask/chat.js');
const ROUTES = { chat: (t, b) => g(plain(wordFilter(t, b))), grounded: t => g(plain(t)) };   // the same order the live reply takes
const M = 'multiple calls at the same time with zero hold music';
const T = [
  ["There's no limit on how many calls it can handle at once.", `It handles ${M}.`],
  ['There’s no limit on how many calls it can handle at once. Want to book?', `It handles ${M}. Want to book?`],
  ['Yes, there is no limit to the number of calls AVA can take.', `Yes, it handles ${M}.`],
  ['AVA has no limit on calls.', `AVA handles ${M}.`],
  ['Our agents have no set limit on how many phone calls they take at once, day or night.', `Our agents handle ${M}, day or night.`],
  ['AVA answers day and night with no limit on how many calls come in.', `AVA answers day and night and handles ${M}.`],
  ['It can handle unlimited calls at once.', `It can handle ${M}.`],
  ['It answers unlimited simultaneous calls with zero hold music.', `It answers ${M}.`],
  ['It takes an unlimited number of calls at the same time.', `It takes ${M}.`],
  ['Unlimited calls, day and night.', `${M[0].toUpperCase() + M.slice(1)}, day and night.`],
  ['No limit on how many calls you get.', `${M[0].toUpperCase() + M.slice(1)}.`],
  ['You keep your existing phone number.', 'You keep your existing phone number.'],
  ['There is a limit on how many calls a person can take.', 'There is a limit on how many calls a person can take.'],
  ['It is $497/month + talk time. We call that one shared meter.', 'It is $497/month + talk time. We call that one shared meter.'],
];
let bad = 0, n = 0;
for (const [r, b] of [['chat', 'ava'], ['chat', 'ai100x'], ['grounded', 'ava']]) for (const [a, want] of T) { n++; const got = ROUTES[r](a, b); if (got !== want) { bad++; console.log('FAIL ' + r + '\n  in   ' + a + '\n  want ' + want + '\n  got  ' + got); } }
// the offer filter still removes the lines it always removed
for (const a of ['You get unlimited minutes.', 'We offer a free trial.', 'It is 15 cents a minute.']) if (n++, ROUTES.chat(a, 'ava') !== '' || ROUTES.grounded(a) !== '') { bad++; console.log('FAIL still removed: ' + a); }
console.log(bad ? bad + ' failed' : 'ask-calls-plain: ' + n + ' of ' + n + ' pass'); process.exit(bad ? 1 : 0);
