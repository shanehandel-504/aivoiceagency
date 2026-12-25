// ask-55-check.mjs · Dec 24 2026 · the 55 questions from the Dec 23 outside review (45 for the Ask box, 10 for the Future of AI box).
// It runs the page's own matcher and answer set, offline. No request leaves. Scored on the topic picked, with the review's own labels.
//   node tools/ask-55-check.mjs [--ava folder] [--aic folder] [--list]
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
const arg = f => { const i = process.argv.indexOf(f); return i > -1 ? process.argv[i + 1] : ''; };
const AVA = path.resolve(arg('--ava') || path.join(path.dirname(fileURLToPath(import.meta.url)), '..')), AIC = arg('--aic');
// question, then the answer ids that are on topic. '*' at the end: any brand ending. '' = nothing stored, the live service takes it.
const COMMON = [['What is your price?', 'fut-offer fut-x-offer aic-offer'], ['Can I keep my existing business phone number?', 'fut-keep-number fut-x-keep-number fut-c-keep-number'], ['How do I book a call?', 'ava-start band-aic-start fut-discovery fut-x-discovery fut-c-discovery'],
  ['What is included in the basic dashboard?', 'fut-dash fut-x-dash fut-c-dash'], ['What do you charge per minute?', 'qa-002 talk'], ['Can you call me right now?', 'call-now-*'], ['Please call me back', 'call-now-*'], ['What if the calendar is full?', 'calendar-full-*'],
  ['What is Pro AI setup?', 'qa-010 consult ava-consult-book aic-consult-book', 'no-client-price'], ['Can you send me a demo?', 'hear-it-*', 'server-ok']];
const EXTRA = [['Do you sell solar panels?', 'solar-panels-*'], ['Can you quote solar panels?', 'solar-panels-*'], ['How do you handle a solar battery lead?', 'solar-battery-*'], ['Does it replace my phone team?', 'beside-team-*'], ['What happens when I call after hours?', 'fut-hours fut-x-hours']];
const CAR = [['Does it work with my reservation and dispatch software?', 'fut-c-software'], ['What happens when I call after hours?', 'fut-c-hours'], ['Can I book a flight?', 'book-flight-*'], ['Do you do dispatch?', 'do-dispatch-*', 'server-ok'], ['I need to change a reservation', 'change-trip-*', 'server-ok']];
const DEMO = [['Send a solar tech tomorrow', ''], ['Send a plumber', ''], ['Schedule a driver for the airport', ''], ['Can you send a quote for battery backup?', ''], ['I want to order a battery', ''], ['Book a battery estimate', ''],
  ['Send a walker for Buster tomorrow morning.', 'walk'], ['Put two bags of kibble on my account.', 'vet'], ['Reorder our monthly shop supplies.', 'corp'], ['Open a fleet account for Example Mechanical.', 'app']];
const rows = [], load = (root, f) => fs.readFileSync(path.join(root, f), 'utf8');
for (const [brand, root, dir] of [['ava', AVA, 'assets/ask-band/'], ['ai100x', AVA, 'ai100x/assets/ask-band/'], ['aic', AIC, 'assets/ask-band/']]) {
  if (!root) { console.log('aic skipped: pass --aic <folder>'); continue; }
  const box = { module: { exports: {} } }; vm.runInNewContext(load(root, dir + 'future-match.js'), box); const M = box.module.exports.build(JSON.parse(load(root, dir + 'brain.json')));
  for (const [q, want, rule] of COMMON.concat(brand === 'aic' ? CAR : EXTRA)) {
    const r = M.answer(q, brand), id = r.id || '', on = want.split(' ').some(w => w.endsWith('*') ? id === w.slice(0, -1) + brand : id === w);
    const good = r.kind === 'fallback' ? rule === 'server-ok' : on && !(rule === 'no-client-price' && /\$\s?250/.test(r.a));
    rows.push({ box: 'Ask ' + brand, q, good, got: r.kind === 'fallback' ? 'live service' : id || r.q, local: r.kind !== 'fallback', a: r.a });
  }
}
const src = load(AVA, 'ai100x/future-of-ai/action-box.js'), pick = vm.runInNewContext('(' + src.slice(src.indexOf('  function match('), src.indexOf('  function setStep(')) + ')');
for (const [q, want] of DEMO) { const got = pick(q); rows.push({ box: 'Future of AI', q, good: got === want, got: got || 'shows the choices', local: true, a: '' }); }
const n = rows.filter(r => r.good).length;
if (process.argv.includes('--list')) for (const r of rows) console.log((r.good ? 'ok   ' : 'WRONG') + ' ' + r.box + ' · ' + r.q + ' -> ' + r.got);
else for (const r of rows.filter(x => !x.good)) console.log('WRONG ' + r.box + ' · ' + r.q + ' -> ' + r.got);
console.log(n + ' of ' + rows.length + ' on topic · answered from a stored card or example ' + rows.filter(r => r.local).length + ' · left to the live service ' + rows.filter(r => !r.local).length);
process.exit(n === rows.length ? 0 : 1);
