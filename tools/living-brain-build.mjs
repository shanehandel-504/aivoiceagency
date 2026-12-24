// living-brain-build.mjs · Dec 24 2026 · the one-price-card answer set for the hidden /preview-living-box/ pages.
// It reads the live answer set (assets/ask-band/brain.json), takes the price out of every answer where nobody asked for it,
// gives the price questions one short answer (marked price:true, so the box adds a link to the one price card), and writes
// the preview copies. The live answer set is never touched. It sends nothing and calls nothing.
//   node tools/living-brain-build.mjs                                   check only, prints the before and after list
//   node tools/living-brain-build.mjs --write [--aic ../aichauffeur]    write the preview copies
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WRITE = process.argv.includes('--write'), LIST = process.argv.includes('--list');
const i = process.argv.indexOf('--aic'), AIC = i > -1 ? path.resolve(process.argv[i + 1]) : null;
const D = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/ask-band/brain.json'), 'utf8'));

// the one true price answer (Shane, Dec 24 2026)
export const PRICE = '$497/month + talk time · 100% Done-For-You · Month to month · Keep your existing phone number · One-time setup scoped on your call.';
// a price, or a word that only makes sense beside one
export const PRICEY = /\$\s?497|\$\s?250|\b497\b|custom build|scoped on (your|a)\b[^.]{0,20}\bcall|one-time setup|included free|\bfree Basic Dashboard/i;

// questions that really are about our price: one short answer, then the link to the card
const ASKED = new Set(['qa-001', 'cost', 'price', 'qa-013', 'fut-offer', 'fut-x-offer', 'aic-offer']);
const METER = 'Talk time works like your electric meter. You pay for the minutes your agents are on the phone. All your agents share one meter. A paused agent uses nothing, and quiet months stay small.';
const MULTI = w => 'Yes. One shared brain can run up to 10 specialist agents, like after-hours answering, daytime overflow booking and quote follow-up. They all share one meter. Teach it once, and every agent knows it. ' + w;
const DASH = j => 'Your Basic Dashboard shows every call, recording, transcript, booked ' + j + ' and your talk-time total on one screen. Office and department dashboards add a view for each team. The Pro Executive Command Dashboard puts the whole company in one owner view. We plan the right one with you on your Discovery Call.';
const CLIENT = 'That add-on is for our active voice clients. It plans full-office AI or a custom dashboard on top of the phone agent they already run. Our team sets it up with them.';
const END = w => 'Once one ' + w + ' brain knows your phones, website, social messages and email rules, that same voice and brain can power a face-to-face AI Avatar Sales Agent. It lives inside private buyer links. It explains your services and books appointments. Day one starts with your phones.';
const BRAIN = (w, rules) => 'Yes. We start with an AI phone agent on your existing number. The same trained brain can then answer your website chat box and your Facebook and Instagram messages, and write email drafts. Every channel uses your approved ' + rules + '. We map which one to add first on your Discovery Call.';
const WEB = 'We start with an AI phone agent on your existing number. Then we add the chat box to your website, trained on the same facts. Visitors get the same answers your callers get. Book your Discovery Call, and we map it for your site.';
const SETA = {
  'qa-002': [METER, true], talk: [METER, true],
  'qa-009': [DASH('job')], office: [DASH('job')], dash: [DASH('reservation')], 'fut-dash': [DASH('job')], 'fut-x-dash': [DASH('job')], 'fut-c-dash': [DASH('reservation')],
  'qa-010': [CLIENT], 'ava-consult-book': [CLIENT], 'aic-consult-book': [CLIENT], consult: [CLIENT],
  'fut-multi': [MULTI('Tell us your locations on your Discovery Call, and we map them.')], 'fut-x-multi': [MULTI('Tell us your locations on your Discovery Call, and we map them.')],
  'fut-c-multi': [MULTI('We plan which one to start with on your Discovery Call.')], agents: [MULTI('We plan which one to start with on your Discovery Call.')],
  'fut-endgame': [END('AVA')], 'fut-x-endgame': [END('AI100X')], 'fut-c-endgame': [END('AI Chauffeur')],
  'fut-one-brain': [BRAIN('AVA', 'facts, hours and prices')], 'fut-x-one-brain': [BRAIN('AI100X', 'facts, hours and prices')], 'fut-c-one-brain': [BRAIN('AI Chauffeur', 'rates, vehicles and policies')],
  'fut-webchat': [WEB], 'fut-x-webchat': [WEB], 'fut-c-webchat': [WEB]
};
// exact words inside an answer that stays
const SWAP = [
  [' on $497/month + talk time while each store keeps', ' while each store keeps'], [', with unified executive reporting scoped on your call.', ', with one report for the owner.'],
  [' and a Pro Executive Command Dashboard scoped on your Discovery Call.', ' and one owner view of every location.'],
  [' as a Custom build · scoped on your call, our Pro', ', our Pro'],
  ['with $497/month + talk time 24/7 AI phone backup', 'with 24/7 AI phone backup'],
  ['The setup price is scoped on your call and put in writing before you start.', 'You see the setup price in writing before you start.'],
  [' It is included free with $497/month + talk time.', ''],
  [' (custom software connections scoped on your Discovery Call)', ''],
  ['in your free Basic Dashboard', 'in your Basic Dashboard'], ['Every call recording sits in your free', 'Every call recording sits in your'],
  [' It is a Custom build — scoped on your call.', ''], [' It is a Custom build · scoped on your call.', ''],
  [' Each is a Custom build · scoped on your call.', ''],
  [' Day one is your AI phone agent: $497/month + talk time · 100% Done-For-You · Month to month, with a free Basic Dashboard.', ' Day one starts with your phones.'],
  ['Options priced on a quote include booking by text', 'We can also set up booking by text'], ['lead follow-up and call campaigns. We scope it on your Discovery Call.', 'and lead follow-up for people who asked for a call. We plan it on your Discovery Call.'],
  ['Yes, as an add-on. More than 50 languages, priced on a quote.', 'Yes. It can speak more than 50 languages. Tell us which ones your riders use.']
];
const flat = s => String(s).replace(/[\u2013\u2014]/g, '—').replace(/\u00b7/g, '·');
const log = [], pairs = D.pairs.map(p0 => {
  const p = Object.assign({}, p0), was = p.a; delete p.price;
  if (ASKED.has(p.id) || /^What does it cost\?$/i.test(p.q) || /^How much does (an AI phone agent|AI Chauffeur) cost/i.test(p.q)) { p.a = PRICE; p.price = true; }
  else if (SETA[p.id]) { p.a = SETA[p.id][0]; if (SETA[p.id][1]) p.price = true; }
  else { p.a = flat(p.a) === p.a ? p.a : p.a; for (const [f, t] of SWAP) { const ix = flat(p.a).indexOf(flat(f)); if (ix > -1) p.a = p.a.slice(0, ix) + t + p.a.slice(ix + f.length); } }
  p.a = p.a.replace(/\s{2,}/g, ' ').trim();
  // a question that carries the price loses it too (the box never brings the number up first)
  p.q = p.q.replace('Can one $497/month brain run', 'Can one brain run').replace('How does $497/month + talk time work?', 'What does it cost?').replace('What is in the free Basic Dashboard vs. custom dashboards?', 'What does each dashboard show?').replace('can I run on one $497 fee?', 'can I run on one brain?').replace('What does the one-time setup cover?', 'What does the setup cover?');
  if (p.a !== was) log.push({ id: p.id || '', b: p.b, q: p0.q, price: !!p.price, was, now: p.a });
  return p;
});
// two pairs may now ask the same thing: keep the first of each brand
const seen = new Set(), out = pairs.filter(p => { const k = p.b + '|' + p.q.toLowerCase(); if (seen.has(k) && !p.id) return false; seen.add(k); return true; });
for (const [b, w] of [['ava', 'calls, leads and recordings'], ['ai100x', 'calls, leads and recordings'], ['aic', 'trips, leads and recordings']]) out.push({ b, id: 'terms-' + b, q: 'Is there a contract?', a: 'It is month to month. To stop, give 30 days\u2019 written notice. We settle the final talk time and send you a full export of your ' + w + '. Your phone number always stays yours.', src: 'living-2026-12-24' });
const bad = out.filter(p => !(p.price && p.a === PRICE) && (PRICEY.test(p.a) || PRICEY.test(p.q)));
if (bad.length) { bad.forEach(p => console.log('STILL PRICED [' + p.b + '] ' + (p.id || '') + ' · ' + p.q + ' · ' + p.a)); process.exit(1); }
// any plain way to ask our price goes to the one answer. A price the visitor's own business charges is not that.
const asks = { cat: 'pricing', b: ['ava', 'ai100x', 'aic'], to: { ava: 'fut-offer', ai100x: 'fut-x-offer', aic: 'aic-offer' },
  rx: ["^\\W*(so |ok(ay)? |and |but |hey |hi )*(what'?s|what is|what are|whats|what does|what do|what would|how much|how pricey|how expensive|tell me|give me|is it|is this|are you)\\b.{0,40}\\b(cost|costs|price|prices|pricing|charge|charges|fee|fees|rate|rates|expensive|cheap|pricey|run me|set me back)\\b(?!.{0,30}\\b(missed|voicemail|csr|receptionist|hire|hiring|staff|no-?shows?)\\b)",
    "^\\W*(price|pricing|cost|costs|how much|the price|your price|rates)\\W*$", "\\bhow much\\b.{0,20}\\b(is it|is this|are you|do you|does it|does this|for (it|this|ava|ai100x|you)|a month|per month|monthly)\\b", "\\b(monthly|setup) (fee|cost|price)\\b", "\\$ ?497\\b", "\\bwhat do i pay\\b", "\\bcan i afford\\b"],
  not: ["\\b(quote|quotes|quoted|tell|give) (my|our|the|a) (customers?|callers?|riders?|passengers?|clients?)\\b", "\\b(roof|water heater|trip|ride|airport|job|repair)s?\\b.{0,20}\\b(cost|price)\\b", "\\bdashboards?\\b", "\\b(missed calls?|voice ?mail|csr|receptionists?|hire|hiring|staff|no-?shows?|phone person)\\b", "\\b((chat|ask) ?box|this box|(a|the|this) box|web ?chat|chat widget|on my (web)?site|avatars?|emails?|consultation)\\b"] };
const box = { cat: 'ecosystem_channels', b: ['ava', 'ai100x', 'aic'], to: { ava: 'fut-webchat', ai100x: 'fut-x-webchat', aic: 'fut-c-webchat' },
  rx: ["\\b(how much|cost|costs|price|pricing|charge|fee)\\b.{0,60}\\b((chat|ask) ?box|this box|(a|the) box|web ?chat|chat widget|on my (web)?site)\\b"] };
// "is there a contract" is not a price question: it gets the month-to-month answer, with no number in it
const contract = { cat: 'terms', b: ['ava', 'ai100x', 'aic'], to: { ava: 'terms-ava', ai100x: 'terms-ai100x', aic: 'terms-aic' },
  rx: ["\\b(is there|do i|do we|do you|have to|need to|sign|long[- ]term|any|a)\\b.{0,24}\\bcontracts?\\b", "\\bmonth[- ]to[- ]month\\b", "\\bcancel\\b.{0,20}\\b(any ?time|service|my plan|subscription)\\b"], not: ["\\b(corporate|service|maintenance|affiliate) contracts?\\b"] };
const at = D.intents.map(x => x.cat).lastIndexOf('consent_negation') + 1;
const STAFF = '\\b(missed calls?|voice ?mail|csr|receptionists?|hire|hiring|phone person|front desk person)\\b';
const old = D.intents.map(x => x.cat === 'pricing' ? Object.assign({}, x, { not: (x.not || []).concat([STAFF]) }) : x);
const intents = old.slice(0, at).concat([box, contract, asks], old.slice(at));
const OUT = Object.assign({}, D, { v: '2026-12-24-living-preview', n: out.length, note: 'Preview only. One price card per site: no answer brings up the price first. Built by tools/living-brain-build.mjs.', intents, pairs: out });
OUT.hash = crypto.createHash('sha256').update(JSON.stringify([out, intents])).digest('hex').slice(0, 12);
const json = o => JSON.stringify(o, null, 1) + '\n';
const targets = [['preview-living-box/brain.json', OUT], ['ai100x/preview-living-box/brain.json', OUT]];
if (AIC) {
  const only = Object.assign({}, OUT, { fallback: { aic: D.fallback.aic }, pairs: out.filter(p => p.b === 'aic'), intents: intents.filter(x => x.b.includes('aic')).map(x => Object.assign({}, x, { b: ['aic'], to: { aic: x.to.aic } })) });
  only.n = only.pairs.length; targets.push([path.join(AIC, 'preview-living-box/brain.json'), only]);
}
for (const [f, o] of targets) { const full = path.isAbsolute(f) ? f : path.join(ROOT, f); if (WRITE) { fs.mkdirSync(path.dirname(full), { recursive: true }); fs.writeFileSync(full, json(o)); } console.log((WRITE ? 'written ' : 'would write ') + f + ' · ' + o.pairs.length + ' answers'); }
if (LIST) fs.writeFileSync(process.argv[process.argv.indexOf('--list') + 1], JSON.stringify(log, null, 1));
console.log('answers changed ' + log.length + ' · price taken out where nobody asked ' + log.filter(l => !l.price).length + ' · price answers made one short line ' + log.filter(l => l.price).length + ' · hash ' + OUT.hash);
