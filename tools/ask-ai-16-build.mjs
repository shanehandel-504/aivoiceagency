// ask-ai-16-build.mjs · Dec 27 2026 · the Ask Chirp box carries 16 questions a brand (4 sets of 4).
// It adds one more set of four owner questions per brand to the answer set, with their answers, and one intent: a visitor who asks
// whether they HAVE TO CHANGE their phone number is told "No — you keep your existing phone number." The older card answers
// "Can I keep it?" with "Yes", which read backwards under that question.
// Every answer is made from lines the answer set already holds (keep your number, the three Live Transfer levels, how an AI phone
// agent works, your exact playbook). The day-to-day updates answer is new wording and is marked for the owner's words ok in the memo.
//
//   node tools/ask-ai-16-build.mjs                               check only
//   node tools/ask-ai-16-build.mjs --write --aic ../aichauffeur  write every copy of the answer set
// Then: node tools/future-brain-build.mjs --data --write --aic ../aichauffeur   (the words around the box and the question list)
//
// Safe to run twice: a card that is already there is replaced by the same card. It sends nothing and calls nothing.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WRITE = process.argv.includes('--write');
const aicArg = process.argv.indexOf('--aic');
const AIC = aicArg > -1 ? path.resolve(process.argv[aicArg + 1]) : null;
const SRC = 'ask-ai-16-2026-12-27';
const main = path.join(ROOT, 'assets/ask-band/brain.json');
const D = JSON.parse(fs.readFileSync(main, 'utf8'));

const KEEP = who => 'No — you keep your existing phone number. It stays yours and stays with your phone company. You forward calls to ' + who + ' with one setting. Forward every call, only the busy times, or only nights and weekends. You can switch the forward off any time.';
const HEADS = (who, team) => 'On Level 2 · Live Transfer With a 10-Second Heads-Up, ' + who + ' tells your ' + team + ' who is calling and why before it connects them. If nobody answers, it comes back to the caller. On Level 3 · Smart AI Live Transfer, it reads the whole call and gives your team a heads-up made for that caller. Level 1 · Instant Live Transfer sends the caller straight through.';
const how = id => { const p = D.pairs.find(x => x.id === id); if (!p) throw new Error('the answer set has no ' + id); return p.a; };
const card = (b, key, tags, q, a, k) => ({ b, q, a, src: SRC, k, id: 'fut-' + key, core: true, set: 3, tags });
const CARDS = [
  card('ava', 'a-number', ['setup'], 'Do I have to change my phone number?', KEEP('AVA'), 'change switch new number port keep line carrier'),
  card('ava', 'a-how', ['calls', 'setup'], 'How does it work?', how('band-ava-how'), 'how work works explain start'),
  card('ava', 'a-heads-up', ['team', 'calls'], 'What does my team hear before a Live Transfer?', HEADS('AVA', 'team'), 'live transfer heads-up details hear told brief know before connect'),
  card('ava', 'a-daily', ['setup', 'software'], 'Can I update daily specials or sold-out items myself?',
    'Yes. Tell us what changes day to day, like specials, sold-out items or today\'s hours. We map how your team updates it, such as a shared Google Doc or Notion sheet you already use, on your Discovery Call. AVA follows your exact playbook.',
    'update change daily today specials sold out hours menu google doc notion sheet myself edit'),
  card('ai100x', 'x-number', ['setup'], 'Do I have to change my phone number?', KEEP('AI100X'), 'change switch new number port keep line carrier'),
  card('ai100x', 'x-how', ['calls', 'setup'], 'How does it work?', how('band-ai100x-how'), 'how work works explain start'),
  card('ai100x', 'x-heads-up', ['team', 'calls'], 'What does my manager hear before a Live Transfer?', HEADS('AI100X', 'manager'), 'live transfer heads-up details hear told brief know before connect'),
  card('ai100x', 'x-daily', ['setup', 'locations'], 'Can each location update its own specials or hours?',
    'Yes. Tell us what changes day to day at each location, like specials, sold-out items or hours. We map how your managers update it, such as a shared Google Doc or Notion sheet you already use, on your Discovery Call. Teach it once, and every agent knows it.',
    'update change daily today specials sold out hours location branch google doc notion sheet edit'),
  card('aic', 'c-number', ['setup'], 'Do I have to change my phone number?', KEEP('AI Chauffeur'), 'change switch new number port keep line carrier'),
  card('aic', 'c-how', ['calls', 'setup'], 'How does it work?', how('band-aic-how'), 'how work works explain start'),
  card('aic', 'c-heads-up', ['team', 'calls'], 'What does my dispatcher hear before a Live Transfer?', HEADS('AI Chauffeur', 'dispatcher'), 'live transfer heads-up details hear told brief know before connect'),
  card('aic', 'c-daily', ['setup', 'software'], 'Can I update today\'s rates or sold-out vehicles myself?',
    'Yes. Tell us what changes day to day, like rates, sold-out vehicles or blackout dates. We map how your team updates it, such as a shared Google Doc or Notion sheet you already use, on your Discovery Call. AI Chauffeur quotes from the rate sheet you approve.',
    'update change daily today rates sold out vehicles blackout availability google doc notion sheet myself edit')
];
// "do I have to change / need a new / will I lose my number": always the No answer, whatever else the sentence holds
const NUMBER = { cat: 'change_number', b: ['ava', 'ai100x', 'aic'], to: { ava: 'fut-a-number', ai100x: 'fut-x-number', aic: 'fut-c-number' }, t: SRC,
  rx: ['\\b(have to|need to|must|got to|gotta|required to|forced to|make me|will i|would i|do i|should i|am i going to)\\b[^.?!]{0,40}\\b(chang\\w*|switch\\w*|swap\\w*|replac\\w*|give up|los\\w*|get|getting|buy\\w*)\\b[^.?!]{0,25}\\b(phone |business |office |main )?(numbers?|phone line|business line)\\b',
    '\\b(new|different|another)\\s+(phone\\s+|business\\s+)?number\\b[^.?!]{0,30}\\b(required|needed|necessary)\\b'] };

// the same stops the first build uses: no price, no shop roleplay, nothing that names how the service is built
const NO_PRICE = /\$\s?\d|\b497\b|custom build|scoped on (your|a)\b/i;
const ROLEPLAY = /\b(my (sink|toilet|furnace|pipe|drain|dog|cat|car|roof|water heater|flight|ride)\b|book me\b|pick me up|can you come (out |over )?(today|tomorrow|now)|i need a (ride|plumber|tech|tow|quote on))/i;
const match = createRequire(import.meta.url)('../assets/ask-band/future-match.js');
for (const c of CARDS) {
  if (c.q.length > 64) throw new Error('too long for a question card: ' + c.q);
  if (/\$|dealership|dashboard|demo/i.test(c.q) || ROLEPLAY.test(c.q)) throw new Error('not a starter question: ' + c.q);
  if (NO_PRICE.test(c.q + ' ' + c.a)) throw new Error('a price sits in: ' + c.id);
  if (c.b === 'aic' && /\b(crm|desk|alert|sample)\b/i.test(c.q + ' ' + c.a)) throw new Error('a word AI Chauffeur never says sits in: ' + c.id);
}

const ids = new Set(CARDS.map(c => c.id));
const pairs = D.pairs.filter(p => !ids.has(p.id)).concat(CARDS);
const intents = [NUMBER].concat(D.intents.filter(i => i.cat !== 'change_number'));
const OUT = Object.assign({}, D, { n: pairs.length, intents, pairs });
OUT.hash = crypto.createHash('sha256').update(JSON.stringify([pairs, intents])).digest('hex').slice(0, 12);

// proof before anything is written: each new question gets its own answer on its own site, typed any of these ways
const M = match.build(OUT), ask = (q, b) => M.answer(q, b);
for (const c of CARDS) { const r = ask(c.q, c.b); if (r.id !== c.id || r.a !== c.a) throw new Error('the box does not give ' + c.id + ' its own answer'); }
for (const [b, id] of Object.entries(NUMBER.to)) for (const q of ['Do I have to change my phone number?', 'do i need to get a new number', 'Will I have to switch my business line?', 'do I lose my number']) {
  const r = ask(q, b); if (r.id !== id || !/^No — you keep your existing phone number\./.test(r.a)) throw new Error('[' + b + '] "' + q + '" is not answered with the No line');
}
for (const b of ['ava', 'ai100x', 'aic']) { const r = ask('Can I keep my existing business phone number?', b); if (!/^Yes\. You keep your existing phone number\./.test(r.a)) throw new Error('[' + b + '] the keep-my-number card changed'); }

const json = o => JSON.stringify(o, null, 1) + '\n';
const targets = [[main, OUT], [path.join(ROOT, 'ai100x/assets/ask-band/brain.json'), OUT], [path.join(ROOT, 'api/_ask/brain-band.json'), OUT]];
if (AIC) {
  const only = Object.assign({}, OUT, { fallback: { aic: D.fallback.aic }, pairs: pairs.filter(p => p.b === 'aic'), intents: intents.filter(x => x.b.includes('aic')).map(x => Object.assign({}, x, { b: ['aic'], to: { aic: x.to.aic } })) });
  only.n = only.pairs.length; targets.push([path.join(AIC, 'assets/ask-band/brain.json'), only]);
}
for (const [file, o] of targets) {
  const next = json(o), had = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  console.log((had === next ? 'same     ' : WRITE ? 'written  ' : 'would write ') + path.relative(ROOT, file) + ' · ' + o.pairs.length + ' answers');
  if (WRITE && had !== next) fs.writeFileSync(file, next);
}
console.log('16 questions a brand · ' + CARDS.length + ' cards · answer set ' + OUT.hash);
