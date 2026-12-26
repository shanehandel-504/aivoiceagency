// living-brain-build.mjs · Dec 24 2026 · the one-price-card answer set.
// It reads the answer set (assets/ask-band/brain.json), takes the price out of every answer where nobody asked for it, adds the answers
// the 55-question check found missing, sends 14 kinds of question to the right topic,
// gives the price questions one short answer (marked price:true, so the box adds a link to the one price card), and writes
// the preview copies. With --set it writes the same words into the answer set the pages and /api/ask read (all copies). Safe to run twice.
//   node tools/living-brain-build.mjs                                   check only, prints the before and after list
//   node tools/living-brain-build.mjs --write [--aic ../aichauffeur]    write the preview copies. Add --set for the answer set itself.
// Run it after tools/future-brain-build.mjs: that one rebuilds the set from its cards, this one puts the price rule and the new answers on top.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WRITE = process.argv.includes('--write'), LIST = process.argv.includes('--list'), SET = process.argv.includes('--set'), TAG = 'living-2026-12-24';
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
// Dec 25 2026 (Override 8 and the solar words): the roof lookup is not proven, so the stored answer says only what the agent asks.
const SOLAR_HELP = 'It answers calls for solar and roofing companies. It asks for the address and the roof age. It asks about the power bill too. Your team gets a clear note before the first callback. See the solar page at ai100x.ai/for/solar-phone-rooms/.';
const SETA = {
  'maps-solar': [SOLAR_HELP],
  'qa-051': ['When a homeowner asks for a call on your form, AVA calls them back in seconds. It asks if they own the home, how old the roof is and about how much the power bill is. Then your team gets a clear note, and your closer can take the call by Live Transfer.'],
  'qa-002': [METER, true], talk: [METER, true],
  'qa-009': [DASH('job')], office: [DASH('job')], dash: [DASH('reservation')], 'fut-dash': [DASH('job')], 'fut-x-dash': [DASH('job')], 'fut-c-dash': [DASH('reservation')],
  'qa-010': [CLIENT], 'ava-consult-book': [CLIENT], 'aic-consult-book': [CLIENT], consult: [CLIENT],
  'fut-multi': [MULTI('Tell us your locations on your Discovery Call, and we map them.')], 'fut-x-multi': [MULTI('Tell us your locations on your Discovery Call, and we map them.')],
  'fut-c-multi': [MULTI('We plan which one to start with on your Discovery Call.')], agents: [MULTI('We plan which one to start with on your Discovery Call.')],
  'fut-endgame': [END('AVA')], 'fut-x-endgame': [END('AI100X')], 'fut-c-endgame': [END('AI Chauffeur')],
  'fut-one-brain': [BRAIN('AVA', 'facts, hours and prices')], 'fut-x-one-brain': [BRAIN('AI100X', 'facts, hours and prices')], 'fut-c-one-brain': [BRAIN('AI Chauffeur', 'rates, vehicles and policies')],
  'fut-webchat': [WEB], 'fut-x-webchat': [WEB], 'fut-c-webchat': [WEB]
};
// answers the 55-question check found missing. [id, ava question, aic question or null, words for ava and ai100x, words for aic]
const BOXP = 'The website box is priced separately on your Discovery Call. $497/month + talk time covers your AI phone agent.';
const ADDP = 'That part is priced separately on your Discovery Call. $497/month + talk time covers your AI phone agent.';
const NEW = [
  ['addon-price', 'What do the add-ons cost?', '', ADDP, ADDP, true],
  ['box-price', 'What does this website box cost?', '', BOXP, BOXP, true],
  ['which-price', 'What does this cost?', '', 'Do you mean the AI phone agent or this website box? The phone agent price is on the price card. The website box is priced separately on your Discovery Call. Tell me which one you want.', '=', true],
  ['call-now', 'Can you call me right now?', '', 'You can talk to NAME right now at 414-240-8930. It answers day and night. Want our team instead? Book your Discovery Call and pick a time that works for you.', 'You can talk to AI Chauffeur right now at (414) 775-0019. It answers day and night. Want our team instead? Book your Discovery Call and pick a time that works for you.'],
  ['hear-it', 'Can I hear it first?', '', 'Yes. Call 414-240-8930 and talk to NAME yourself. Ask it what your customers ask you. It is live day and night.', 'Yes. Call (414) 775-0019 and talk to AI Chauffeur yourself. Ask it what your riders ask you. It is live day and night.'],
  ['calendar-full', 'What if the calendar is full?', '', 'NAME offers the next open times on your connected calendar. If none of them work, it takes the details and what days are best. Your team gets the note and follows up. A job is booked only after the caller picks an open time.', 'AI Chauffeur takes the trip details and the times that work for the rider. Your team gets the trip sheet and picks the car. A trip is set only after your team or your connected calendar has room.'],
  ['beside-team', 'Does it replace my phone team?', '', 'NAME works beside your team. It takes the calls your people are too busy to get, plus nights and weekends if you want. Your team keeps the calls that need a person. You choose which calls it answers.', 'AI Chauffeur works beside your team. It takes the calls your office is too busy to get, plus nights and weekends if you want. Your dispatchers keep the cars, the drivers and the calls that need a person.'],
  ['solar-panels', 'Do you sell solar panels?', null, 'We build AI phone agents for solar companies. Your own crew quotes, sells and installs the panels. NAME answers the call, asks about the home and the power bill, and sets the visit with your team. Do you run a solar company?'],
  ['solar-battery', 'How do you handle a solar battery lead?', null, 'NAME asks if the home has solar now, what they want the battery for, the ZIP code and the best day. Then it sets the visit with the person on your team who does storage, or makes a Live Transfer. You choose the questions.'],
  ['book-flight', null, 'Can I book a flight?', '', 'The airline books the flight. AI Chauffeur takes the ride to or from the airport for your limo company. It asks for the flight number, pickup time, riders and bags, then writes up the trip sheet.'],
  ['do-dispatch', null, 'Do you do dispatch?', '', 'AI Chauffeur takes the reservation and hands your team a full trip sheet. Your dispatchers pick the car and the driver. A caller who needs dispatch gets a Live Transfer to your team.'],
  ['change-trip', null, 'I need to change a reservation', '', 'Is it your own ride? Call the limo company you booked with, and its team makes the change. Do you run the limo company? AI Chauffeur writes down the change and gives it to your team, or makes a Live Transfer.']
];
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
const log = [], pairs = D.pairs.filter(p => p.src !== TAG).map(p0 => {
  const p = Object.assign({}, p0), was = p.a; delete p.price;
  if (ASKED.has(p.id) || /^What does it cost\?$/i.test(p.q) || /^How much does (an AI phone agent|AI Chauffeur) cost/i.test(p.q)) { p.a = PRICE; p.price = true; }
  else if (SETA[p.id]) { p.a = SETA[p.id][0]; if (SETA[p.id][1]) p.price = true; }
  else { p.a = flat(p.a) === p.a ? p.a : p.a; for (const [f, t] of SWAP) { const ix = flat(p.a).indexOf(flat(f)); if (ix > -1) p.a = p.a.slice(0, ix) + t + p.a.slice(ix + f.length); } }
  p.a = p.a.replace(/\s{2,}/g, ' ').trim();
  // a question that carries the price loses it too (the box never brings the number up first)
  p.q = p.q.replace('Can one $497/month brain run', 'Can one brain run').replace('How does $497/month + talk time work?', 'What does it cost?').replace('What is in the free Basic Dashboard vs. custom dashboards?', 'What does each dashboard show?').replace('can I run on one $497 fee?', 'can I run on one brain?').replace('What does the one-time setup cover?', 'What does the setup cover?')
    // Override 8 (Dec 25 2026): a question card is an owner asking us. It never has the visitor play a rider, and it never promises a roof lookup.
    .replace('Can you change a mini coach to a 12-passenger van?', 'What if a rider wants a different vehicle?').replace("Can it check a caller's roof for solar or roofing leads?", 'How does it help solar and roofing companies?');
  if (p.a !== was) log.push({ id: p.id || '', b: p.b, q: p0.q, price: !!p.price, was, now: p.a });
  return p;
});
// two pairs may now ask the same thing: keep the first of each brand
const seen = new Set(), out = pairs.filter(p => { const k = p.b + '|' + p.q.toLowerCase(); if (seen.has(k) && !p.id) return false; seen.add(k); return true; });
for (const [b, w] of [['ava', 'calls, leads and recordings'], ['ai100x', 'calls, leads and recordings'], ['aic', 'trips, leads and recordings']]) out.push({ b, id: 'terms-' + b, q: 'Is there a contract?', a: 'It is month to month. To stop, give 30 days\u2019 written notice. We settle the final talk time and send you a full export of your ' + w + '. Your phone number always stays yours.', src: TAG });
for (const [id, qa, qc, wa, wc, price] of NEW) for (const [b, who] of [['ava', 'AVA'], ['ai100x', 'AI100X'], ['aic', 'AI Chauffeur']]) {
  const q = b === 'aic' ? (qc === '' ? qa : qc) : qa; if (!q) continue;
  out.push(Object.assign({ b, id: id + '-' + b, q, a: (b === 'aic' && wc !== '=' ? wc : wa).replace(/NAME/g, who), src: TAG }, price ? { price: true } : {}));
}
const bad = out.filter(p => !(p.price && (p.a === PRICE || p.a === BOXP || p.a === ADDP)) && (PRICEY.test(p.a) || PRICEY.test(p.q)));
if (bad.length) { bad.forEach(p => console.log('STILL PRICED [' + p.b + '] ' + (p.id || '') + ' · ' + p.q + ' · ' + p.a)); process.exit(1); }
// any plain way to ask our price goes to the one answer. A price the visitor's own business charges is not that.
const asks = { cat: 'pricing', b: ['ava', 'ai100x', 'aic'], to: { ava: 'fut-offer', ai100x: 'fut-x-offer', aic: 'aic-offer' },
  rx: ["^\\W*(so |ok(ay)? |and |but |hey |hi )*(what'?s|what is|what are|whats|what does|what do|what would|how much|how pricey|how expensive|tell me|give me|is it|is this|are you)\\b.{0,40}\\b(cost|costs|price|prices|pricing|charge|charges|fee|fees|rate|rates|expensive|cheap|pricey|run me|set me back)\\b(?!.{0,30}\\b(missed|voicemail|csr|receptionist|hire|hiring|staff|no-?shows?)\\b)",
    "^\\W*(price|pricing|cost|costs|how much|the price|your price|rates)\\W*$", "\\bhow much\\b.{0,20}\\b(is it|is this|are you|do you|does it|does this|for (it|this|ava|ai100x|you)|a month|per month|monthly)\\b", "\\b(monthly|setup) (fee|cost|price)\\b", "\\$ ?497\\b", "\\bwhat do i pay\\b", "\\bcan i afford\\b"],
  not: ["\\b(quote|quotes|quoted|tell|give) (my|our|the|a) (customers?|callers?|riders?|passengers?|clients?)\\b", "\\b(roof|water heater|trip|ride|airport|job|repair)s?\\b.{0,20}\\b(cost|price)\\b", "\\bdashboards?\\b", "\\b(missed calls?|voice ?mail|csr|receptionists?|hire|hiring|staff|no-?shows?|phone person)\\b", "\\b((chat|ask) ?box|this box|(a|the|this) box|web ?chat|chat widget|on my (web)?site|avatars?|emails?|consultation)\\b"] };
const all3 = id => ({ ava: id + '-ava', ai100x: id + '-ai100x', aic: id + '-aic' }), B3 = ['ava', 'ai100x', 'aic'], B2 = ['ava', 'ai100x'];
const BOXW = "((chat|ask|action|ai|web(site)?) ?box|(this|the|a|your) (little |white |website |web |chat |ask |action )*(box|chat|chatbot|widget)|web(site)? ?chat|chat ?bot|chat widget|box (on|for) (my|our|the) (web)?site)";
const COSTW = "(how much|costs?|price[sd]?|pricing|charges?|fees?|extra|includ(e|es|ed|ing)|part of|come with|comes with|free|\\$ ?\\d+|497)";
const box = { cat: 'pricing', b: B3, to: all3('box-price'),
  rx: ["\\b" + COSTW + "(?!\\w).{0,60}\\b" + BOXW + "\\b", "\\b" + BOXW + "\\b.{0,60}(\\b|(?=\\$))" + COSTW + "(?!\\w)"],
  not: ["\\bfeel free\\b", "\\b(both|and|plus)\\b.{0,24}\\b(phone|agent)\\b", "\\b(phone|agent)\\b.{0,24}\\b(and|plus)\\b"] };
const addon = { cat: 'pricing', b: B3, to: all3('addon-price'),
  rx: ["\\b(how much|costs?|price[sd]?|pricing|charges?|fees?)\\b.{0,60}\\b(dashboards?|avatars?|dms?|social|instagram|facebook|messenger|emails?|tap[- ]to[- ]talk|talk button|add-?ons?)\\b", "\\b(dashboards?|avatars?|dms?|dm replies|email draft\\w*|tap[- ]to[- ]talk|add-?ons?)\\b.{0,30}\\b(costs?|prices?|pricing|fees?)\\b"], not: ["\\b(email|message|dm) me\\b", "\\bfacebook (ads?|leads?)\\b"] };
// it could be the phone agent or the box: ask which one, with no number in the answer
const which = { cat: 'pricing', b: B3, to: all3('which-price'),
  rx: ["^\\W*(so |ok(ay)? |and |but |hey |hi )*(how much|what)('?s| is| does| do| for| would)? (this|this thing|that|both|all of (it|this)|everything|the whole thing)( all)?( cost| run( me)?| price)?\\W*$",
    "\\b" + COSTW + "(?!\\w).{0,40}\\b(phone|agent)\\b.{0,24}\\b(and|plus)\\b.{0,24}\\b(box|chat|website)\\b", "\\b" + COSTW + "(?!\\w).{0,40}\\b(box|chat|website)\\b.{0,24}\\b(and|plus)\\b.{0,24}\\b(phone|agent)\\b"] };
const THEM = "\\b(customers?|callers?|leads?|people|they|clients?|riders?|patients?|homeowners?|someone|somebody|when .{0,20} calls?)\\b";
const TOPICS = [
  { cat: 'pricing', b: B3, to: { ava: 'qa-002', ai100x: 'qa-002', aic: 'talk' }, rx: ["\\b(per|a|each|by the) minutes?\\b", "\\bminutes?\\b.{0,20}\\b(rate|price|cost|charge)s?\\b", "\\b(how|what)\\b.{0,20}\\btalk time\\b"], not: ["\\b(wait|give|take|have|got|in|last|every|calls?) (a|per) minute\\b", "\\bcalls? (per|a) minute\\b", "\\$ ?497"] },
  { cat: 'getting_started', b: B3, to: all3('call-now'), rx: ["^\\W*((hi|hey|hello|ok(ay)?|yes|please|can|could|will|would|you|u|just|someone|somebody|anyone|your team|have|get) ){0,6}(please )?(call|ring|phone) (me|us)\\b", "\\b(want|need|like|get|request|schedule)\\b.{0,14}\\b(a |the )?(call ?back|return call|phone call from you)\\b", "\\bcall me (back|now|right now|asap|today|tomorrow|please)\\b"], not: [THEM, "\\bcall (me|us) back (leads?|customers?)\\b"] },
  { cat: 'getting_started', b: B3, to: all3('hear-it'), rx: ["\\b(send|show|give|see|get|have|try|hear|watch|play)\\b.{0,16}\\b(a |the |your |it )?(live )?demo\\b", "\\b(can|could) (i|we) (hear|try|test) (it|ava|one)\\b"], not: ["\\bdemo (account|company|dashboard)\\b"] },
  { cat: 'calendar_booking', b: B3, to: all3('calendar-full'), rx: ["\\b(calendars?|schedules?|days?|slots?|appointments?|we|i)\\b.{0,20}\\b(is|are|get|gets|all|completely|totally|'?re|'?m) (all )?(full|booked (up|solid)|filled up|packed)\\b", "\\bno (more )?(openings?|open (times?|slots?)|times? (left|open)|slots?|availability)\\b", "\\b(double|over)[- ]?book"] },
  { cat: 'team', b: B3, to: all3('beside-team'), rx: ["\\b(replace|get rid of|instead of|take over (for|from)|let go|lay off|fire)\\b.{0,24}\\b(teams?|staff|people|employees?|workers?|csrs?|receptionists?|dispatchers?|office (girl|lady|manager|person)|front desk|phone room|setters?)\\b", "\\b(take|taking|steal|cost)\\b.{0,14}\\b(jobs?|work) (from|away)\\b"], not: ["\\bpress 1\\b", "\\bphone (menu|tree)\\b", "\\b(how much|cost of|salary|wages?|pay)\\b"] },
  { cat: 'solar', b: B2, to: { ava: 'solar-battery-ava', ai100x: 'solar-battery-ai100x' }, rx: ["\\b(batter(y|ies)|storage|power ?wall)\\b.{0,30}\\b(leads?|callers?|calls?|inquir\\w+|homeowners?|requests?)\\b", "\\b(leads?|callers?|calls?|homeowners?)\\b.{0,30}\\b(batter(y|ies)|storage|power ?wall)\\b"], not: ["\\b(car|phone|golf|truck) batter"] },
  { cat: 'solar', b: B2, to: { ava: 'solar-panels-ava', ai100x: 'solar-panels-ai100x' }, rx: ["\\b(sell|buy|install|quote|order|get|offer|provide|need|want|carry|price)\\b.{0,24}\\b(solar (panels?|system|batter(y|ies)|power|roof)|panels?|power ?wall|solar)\\b"], not: ["\\b(leads?|callers?|calls?|customers?|homeowners?|phones?|agent|company|companies|team|appointments?|setters?|work with|business)\\b"] },
  { cat: 'hours_overflow', b: B3, to: { ava: 'fut-hours', ai100x: 'fut-x-hours', aic: 'fut-c-hours' }, rx: ["\\bwhat happens\\b.{0,50}\\b(after[- ]hours|at night|when (you|we|i)('?re| are|'?m| am) closed|on (the )?weekends?)\\b", "\\b(call|calls|calling) (you |in )?(after[- ]hours|at night|on (the )?weekends?)\\b"], not: ["\\b(law|legal|attorney|matter|clinic|patients?|vet|dental|triage|servicetitan|emergency)\\b", "\\b(quote|limo fleet|existing clients)\\b"] },
  { cat: 'flight', b: ['aic'], to: { aic: 'book-flight-aic' }, rx: ["\\b(book|buy|get|reserve|find|need)\\b.{0,14}\\b(flights?|airfare|plane tickets?|airline tickets?|a plane)\\b"], not: ["\\b(ride|car|pick ?up|transfer|limo|numbers?|track\\w*|late|delay\\w*|status|info\\w*|details?)\\b"] },
  { cat: 'dispatch', b: ['aic'], to: { aic: 'do-dispatch-aic' }, rx: ["\\b(do|does|can|will) (you|it|ai chauffeur)\\b.{0,14}\\bdispatch(ing)?\\b(?! (software|system|team|sheet))"], not: ["\\b(connect|work|integrate|call|reach|transfer|pick up|answer|automate|part)\\b"] },
  { cat: 'change_trip', b: ['aic'], to: { aic: 'change-trip-aic' }, rx: ["\\b(change|cancel|move|update|reschedule|modify|edit)\\b.{0,16}\\b(my |a |an |the |our )?(reservations?|bookings?|trips?|rides?|pick ?ups?( time)?)\\b"], not: ["\\b(customers?|riders?|callers?|passengers?|clients?|van|coach|sprinter|suv|sedan|vehicle|bus|limo|car)\\b"] }
];
// "is there a contract" is not a price question: it gets the month-to-month answer, with no number in it
const contract = { cat: 'terms', b: ['ava', 'ai100x', 'aic'], to: { ava: 'terms-ava', ai100x: 'terms-ai100x', aic: 'terms-aic' },
  rx: ["\\b(is there|do i|do we|do you|have to|need to|sign|long[- ]term|any|a)\\b.{0,24}\\bcontracts?\\b", "\\bmonth[- ]to[- ]month\\b", "\\bcancel\\b.{0,20}\\b(any ?time|service|my plan|subscription)\\b"], not: ["\\b(corporate|service|maintenance|affiliate) contracts?\\b"] };
const base = D.intents.filter(x => x.t !== TAG), at = base.map(x => x.cat).lastIndexOf('consent_negation') + 1;
const STAFF = '\\b(missed calls?|voice ?mail|csr|receptionists?|hire|hiring|phone person|front desk person)\\b';
const old = base.map(x => x.cat === 'pricing' && !(x.not || []).includes(STAFF) ? Object.assign({}, x, { not: (x.not || []).concat([STAFF]) }) : x);
const mine = [which, box, addon, contract, ...TOPICS, asks].map(x => Object.assign({}, x, { t: TAG }));
for (const x of mine) for (const b of x.b) if (!out.some(p => p.id === x.to[b])) throw new Error(x.cat + ' points at a missing answer: ' + x.to[b]);
const intents = old.slice(0, at).concat(mine, old.slice(at));
const OUT = Object.assign({}, D, { v: '2026-12-24-living-preview', n: out.length, note: 'Preview only. One price card per site: no answer brings up the price first. Built by tools/living-brain-build.mjs.', intents, pairs: out });
OUT.hash = crypto.createHash('sha256').update(JSON.stringify([out, intents])).digest('hex').slice(0, 12);
const json = o => JSON.stringify(o, null, 1) + '\n';
const targets = [['preview-living-box/brain.json', OUT], ['ai100x/preview-living-box/brain.json', OUT]];
if (AIC) {
  const only = Object.assign({}, OUT, { fallback: { aic: D.fallback.aic }, pairs: out.filter(p => p.b === 'aic'), intents: intents.filter(x => x.b.includes('aic')).map(x => Object.assign({}, x, { b: ['aic'], to: { aic: x.to.aic } })) });
  only.n = only.pairs.length; targets.push([path.join(AIC, 'preview-living-box/brain.json'), only]);
}
if (SET) {
  const live = Object.assign({}, OUT, { v: D.v, note: D.note }); targets.push(['assets/ask-band/brain.json', live], ['ai100x/assets/ask-band/brain.json', live], ['api/_ask/brain-band.json', live]);
  if (AIC) targets.push([path.join(AIC, 'assets/ask-band/brain.json'), Object.assign({}, targets[2][1], { v: D.v, note: D.note })]);
}
for (const [f, o] of targets) { const full = path.isAbsolute(f) ? f : path.join(ROOT, f); if (WRITE) { fs.mkdirSync(path.dirname(full), { recursive: true }); fs.writeFileSync(full, json(o)); } console.log((WRITE ? 'written ' : 'would write ') + f + ' · ' + o.pairs.length + ' answers'); }
if (LIST) fs.writeFileSync(process.argv[process.argv.indexOf('--list') + 1], JSON.stringify(log, null, 1));
console.log('answers changed ' + log.length + ' · price taken out where nobody asked ' + log.filter(l => !l.price).length + ' · price answers made one short line ' + log.filter(l => l.price).length + ' · hash ' + OUT.hash);
