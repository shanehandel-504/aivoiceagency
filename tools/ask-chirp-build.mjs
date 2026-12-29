// ask-chirp-build.mjs · Dec 28 2026 · the answers behind "Have any questions? Ask Chirp."
// It adds, for each brand: the answers to four questions Shane named (What is Chirp? Can I put this on my website? Can I change my
// prices? Can you call back my solar leads?), and one plain answer for every question the moving dashboard card can put in the box.
// Dec 28 2026, 10:11 PM CT (Shane): who the founder is, on all three sites, and one clear yes for shuttle, charter, bus, freight, trucking,
// towing and delivery fleets on AI Chauffeur. keep:1 on an answer means: the page always gives this one itself, also in the middle of a chat.
// "What does it cost?" keeps its one approved answer; the box shows the price card link and both buttons under it.
// door:1 on an answer means: end it with Push to talk and our own /book page.
//
//   node tools/ask-chirp-build.mjs                               check only
//   node tools/ask-chirp-build.mjs --write --aic ../aichauffeur  write every copy of the answer set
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
const SRC = 'ask-chirp-2026-12-28';
const need = createRequire(import.meta.url);
const main = path.join(ROOT, 'assets/ask-band/brain.json');
const D = JSON.parse(fs.readFileSync(main, 'utf8'));
const BRANDS = ['ava', 'ai100x', 'aic'], NAME = { ava: 'AVA', ai100x: 'AI100X', aic: 'AI Chauffeur' };

const card = (b, key, q, a, k, door) => Object.assign({ b, q, a, src: SRC, k, id: 'chirp-' + b + '-' + key }, door ? { door: 1 } : {});
const CARDS = [];
for (const b of BRANDS) {
  const who = NAME[b], calls = b === 'aic' ? 'books rides' : 'books visits';
  CARDS.push(
    card(b, 'what', 'What is Chirp?',
      'Chirp is the little helper on this page. Push to talk, and you talk out loud with our AI phone agent right in your browser. You can type here too. The same kind of agent answers your phone, ' + calls + ' and runs a Live Transfer to your team.', 'chirp helper character', 1),
    card(b, 'website', 'Can I put this on my website?',
      'Yes. We build it for your website and teach it your company: your services, hours, area and approved prices. Your visitors can type a question or push to talk. It uses the same facts as your AI phone agent. We plan it with you on a 20-minute Discovery Call.', 'website put add box talk button', 1),
    card(b, 'prices', 'Can I change my prices?',
      b === 'aic'
        ? 'Yes. AI Chauffeur quotes only the rates you approve. Want to change them yourself? A custom dashboard can give you the controls. You change a rate, turn on a weekend special or mark a vehicle sold out. Then AI Chauffeur tells callers what you set. We plan it with you on a 20-minute Discovery Call.'
        : who + ' says only the prices you approve. Want to change them yourself? Yes, a custom dashboard can give you the controls. You change a price, turn on a weekend special or mark a day sold out. Then ' + who + ' tells callers what you set. We plan it with you on a 20-minute Discovery Call.',
      'change price rate special sold out dashboard control', 1),
    card(b, 'solar', 'Can you call back my solar leads?',
      b === 'aic'
        ? 'Yes, when the person asked for a call. They check the box on your form and leave their number. Then your AI phone agent calls them back and books the next step on your calendar. People who did not ask are not called. This site is for limo and car service fleets, so tell us about your solar business on a 20-minute Discovery Call.'
        : 'Yes, when the person asked for a call. They check the box on your form and leave their number. Then ' + who + ' calls them back and says it is an automated AI phone agent. It asks about the home, the ZIP code and the best day. Then it books the visit on your calendar. People who did not ask are not called.',
      'solar lead call back consent', 1));
}
const many = who => 'Yes. ' + who + ' answers many calls at the same time. We test it with your call volume before you go live.';
const PRICEQ = who => 'Yes. You give us the prices you want callers to hear. ' + who + ' says only those. For a job that needs a look first, it books a visit or gets the caller to your team.';
CARDS.push(
  card('ava', 'noheat', 'Can you book a no-heat call for me?', 'Yes. AVA asks for the address, what is wrong and who is home. It checks your open times and books the visit. If you call it urgent, AVA runs a Live Transfer to your team.', 'no heat furnace urgent book'),
  card('ava', 'priceq', 'Can you answer price questions for me?', PRICEQ('AVA'), 'caller price question answer approved'),
  card('ava', 'many', 'Can you answer many calls at the same time?', many('AVA'), 'many calls same time busy'),
  card('ava', 'heater', 'Can you book a water heater job for me?', 'Yes. AVA asks for the address, the problem and the best time. It checks that you work in that area. Then it books the job on your calendar and texts your team the details.', 'water heater job book'),
  card('ava', 'urgent', 'Can you send an urgent call to my team?', 'Yes. You choose what counts as urgent, like a burst pipe. AVA runs a Live Transfer to the person you pick. With a 10-second heads-up, your team hears who is calling and why first.', 'urgent emergency call team live transfer'),
  card('ava', 'closed', 'Can you answer when my office is closed?', 'Yes. AVA answers nights, weekends and holidays. It books the visit or takes a message, and your team gets the details by text.', 'closed night weekend holiday office answer'),
  card('ai100x', 'every', 'Can you answer every location at once?', 'Yes. AI100X answers many calls at the same time, for all your locations. It knows each location\'s hours, area and approved prices. Each location can keep its own phone number.', 'every location at once calls'),
  card('ai100x', 'visits', 'Can you book visits for each location?', 'Yes. AI100X asks where the caller is and checks that location\'s open times. Then it books the visit on that location\'s calendar and texts that team the details.', 'book visit location calendar'),
  card('ai100x', 'priceq', 'Can you answer price questions for me?', PRICEQ('AI100X'), 'caller price question answer approved'),
  card('ai100x', 'share', 'Can you share openings between my branches?', 'Yes. We can set it up so AI100X checks the next closest location when one is full. It offers the caller that open time. We connect your calendars and plan the order with you on a 20-minute Discovery Call.', 'share opening branch location full next closest'),
  card('ai100x', 'adleads', 'Can you call back my ad leads?', 'Yes, when the person asked for a call. They check the box on your ad form and leave their number. Then AI100X calls them back, asks what they need and books them at the right location. People who did not ask are not called.', 'ad lead call back facebook google form'),
  card('ai100x', 'upset', 'Can you send an upset customer to a manager?', 'Yes. Level 3 · Smart AI Live Transfer is made for that. AI100X tells your manager what happened first. Then it connects the call.', 'upset angry customer manager live transfer'),
  card('ai100x', 'messages', 'Can you send messages to the right manager?', 'Yes. AI100X takes the message and texts it to the manager for that location. You tell us who gets what.', 'message manager location text'),
  card('aic', 'many', 'Can you answer many calls at the same time?', many('AI Chauffeur'), 'many calls same time busy'),
  card('aic', 'airport', 'Can you book an airport ride for me?', 'Yes. AI Chauffeur asks for the airport, date, time, riders and bags. It quotes from your approved rate sheet. Then it books the reservation and texts your team the trip sheet.', 'airport ride book flight'),
  Object.assign(card('aic', 'freight', 'Can you take freight and delivery calls?', 'Yes. AI Chauffeur asks what it is, the size, the pickup, the drop-off and the time. Then it sends the details to your team, or runs a Live Transfer. You choose which jobs you take.', 'freight delivery package courier hotshot', 1), { keep: 1 }),
  card('aic', 'wedding', 'Can you book a wedding shuttle for me?', 'Yes. AI Chauffeur asks for the date, the stops, the number of guests and the hours. It quotes from your approved rate sheet and books it. For a big event, it can run a Live Transfer to your team.', 'wedding shuttle guests event'),
  card('aic', 'message', 'Can you take a message from a rider?', 'Yes. AI Chauffeur takes the message, like a bag left in the car. Your team gets it by text with the name and number.', 'message rider left bag lost'),
  card('aic', 'night', 'Can you cover nights and weekends for me?', 'Yes. AI Chauffeur answers nights and weekends. It takes new reservations and rider questions. When a rider needs a person, it runs a Live Transfer to your on-call team.', 'night weekend overnight cover after hours'));
// the questions the five "+ Examples" of each brand put in the box (Prompt 4B). Each ends with Push to talk and Book.
const LEADS = (who, where) => 'Yes, when the person asked for a call. They check the box on your ad form and leave their number. Then ' + who + ' calls them right back, asks what they need and ' + where + '. People who did not ask are not called.';
const KEEPS = who => 'Yes. You keep your existing phone number and forward calls to ' + who + ' with one setting.';
CARDS.push(
  card('ava', 'ex-missed', 'How do you answer my missed calls?', 'You forward your calls to AVA with one setting. Pick every call, only the busy times, or only nights and weekends. AVA answers in your company name and gets the name, address and job. Then it books the visit or takes a message. For a call you marked as urgent, AVA runs a Live Transfer to your team.', 'missed call answer forward urgent', 1),
  card('ava', 'ex-leads', 'Can you call my ad leads back?', LEADS('AVA', 'books the visit on your calendar'), 'ad lead call back consent form', 1),
  card('ava', 'ex-book', 'Can you book jobs on my calendar?', 'Yes. AVA checks your open times while the caller is on the phone. It makes sure the address is in your area. Then it books the job and texts your team the details. It works with Google Calendar. We plan any other calendar with you on a 20-minute Discovery Call.', 'book job calendar appointment', 1),
  card('ava', 'ex-software', 'Will it work with my phone number and software?', KEEPS('AVA') + ' AVA books open calendar times and texts your team every detail. On your Discovery Call we look at how you use software like Jobber, ServiceTitan or Housecall Pro. Then we plan the connection that fits.', 'phone number software work connect', 1),
  card('aic', 'ex-quote', 'Can you quote my rate sheet and book rides?', 'Yes. You give us your rate sheet and your packages. AI Chauffeur asks for the pickup, drop-off, date, time and riders. It quotes only the rates you approve. Then it books the reservation and texts your team the trip sheet.', 'quote rate sheet package book ride', 1),
  card('aic', 'ex-cover', 'Can you cover nights, weekends and busy rushes?', 'Yes. AI Chauffeur answers at night, on weekends and when every line is busy. It answers many calls at the same time. It takes reservations and rider questions. When a rider needs a person, it runs a Live Transfer to your team.', 'night weekend busy rush cover', 1),
  card('aic', 'ex-jobs', 'Can you take charter, freight and shuttle details?', 'Yes. AI Chauffeur asks what it is, the size, the stops, the date and the hours. Your team gets the details by text, or it runs a Live Transfer. You choose which jobs you take.', 'charter freight shuttle delivery details', 1),
  card('aic', 'ex-software', 'Will it work with my phone number and reservation software?', KEEPS('AI Chauffeur') + ' Every quote and reservation is formatted for the reservation and dispatch software your fleet runs, like Limo Anywhere, Moovs, FASTTRAK or Book Rides Online. We plan the connection with you on a 20-minute Discovery Call.', 'phone number reservation software work connect', 1),
  card('ai100x', 'ex-names', 'Can you answer every location in its own name?', 'Yes. Each location keeps its own phone number, and AI100X answers with that location\'s name. It knows each location\'s hours, area and approved prices. It answers many calls at the same time.', 'answer every location own name number', 1),
  card('ai100x', 'ex-leads', 'Can you call back my ad leads fast?', LEADS('AI100X', 'books them at the right location'), 'ad lead call back fast consent form', 1),
  card('ai100x', 'ex-overflow', 'Can you send overflow calls to open branches?', 'Yes. When one location is busy or full, AI100X checks the next closest one and offers the caller that open time. The visit goes on that location\'s calendar, and that team gets the details. We connect your calendars and plan the order with you on a 20-minute Discovery Call.', 'overflow busy full branch open location', 1),
  card('ai100x', 'ex-prices', 'Can I update prices and specials across my locations?', 'Yes, with a custom dashboard. You change a price or turn on a special one time and pick the locations that get it. Then AI100X tells callers what you set. We plan it with you on a 20-minute Discovery Call.', 'update price special across locations dashboard', 1),
  card('ai100x', 'ex-software', 'Will it work with all our numbers and software?', 'Yes. Every location keeps its own phone number and forwards calls to AI100X with one setting. AI100X books on each location\'s calendar and texts that team the details. On your Discovery Call we look at the software you use and plan the connections that fit.', 'all numbers software work connect locations', 1));

// who the founder is: the same words on every site. No last name, ever.
for (const b of BRANDS) CARDS.push(Object.assign(card(b, 'founder', 'Who is Shane?', 'Shane is our founder. Book a 20-minute Discovery Call to meet with our team.', 'shane founder owner', 1), { keep: 1 }));
// the fleets AI Chauffeur answers for, next to limo and black car. It is also one of the sixteen starter questions there.
CARDS.push(Object.assign(card('aic', 'fleets', 'Do you answer calls for shuttle and tow fleets?', 'Yes. AI Chauffeur asks what it is, the size, the pickup, the drop-off and the time. It answers for shuttle, charter, bus, freight, trucking, towing and delivery fleets. Your team gets the details by text, or it runs a Live Transfer. You choose which jobs you take.', 'fleet kinds shuttle charter bus freight truck tow delivery', 1), { keep: 1 }));

const to = key => Object.fromEntries(BRANDS.map(b => [b, 'chirp-' + b + '-' + key]));
const COST = '\\b(how much|costs?|pay|expensive|cheap|per month|monthly)\\b';
const MONEY = '\\b(price[sd]?|pricing|fees?|charges?|quotes?|rates?|rate sheet|invoice|tolls?)\\b';
// a fleet by what it moves, said the way an owner types it or says it out loud
const JOB = '(freight|truck(ing|ers?)?|semis?|box ?trucks?|hot ?shots?|haul(ing|ers?|age)?|cargo|shuttles?|charters?|(mini|school|tour|party|charter)? ?bus(s?es)?|motor ?coach(es)?|tow(ing| ?trucks?|s)?|wreckers?|roadside|deliver(y|ies)|couriers?|packages?|parcels?|last[- ]mile)';
const ASKS = '(can|could|do|does|will|would|are|is)\\b.{0,40}\\b(you|it|this|ai chauffeur|agent|chirp)|i|we|my|our|what about|how about|for|also|handle|take|answer|book|help|work';
// a question about what happens on a call can name an owner too. That one is never about who we are.
const BUSY = '.*\\b(transfer\\w*|heads[- ]?up|put through|before|during|gets?|hears?|alerts?|alerted|notif\\w+|told|called|texted|recordings?|numbers?|data)\\b';
const INTENTS = [
  { cat: 'founder', b: BRANDS, to: to('founder'), t: SRC, rx: [
    '\\b(shane|shayne|shain)(\'?s)?\\b',
    '^(?!' + BUSY + ').*\\b(who(\'?s| is| are| was)?|name of|tell me about|meet|where(\'?s| is| are)?|(can|could|may|let me|want to|like to|need to) (i )?(please )?(talk|speak|chat) (to|with))( (the|your|this|its|it\'?s|our|company\'?s?|company|business|real|actual|current|ai|voice|agency\'?s?|ava\'?s?|ai ?100x\'?s?|chauffeur\'?s?)){0,5} (founders?|co-?founders?|owners?|ceo|president|boss)\\b.{0,30}$',
    '^(?!' + BUSY + ').*\\b(who|whos|who\'s|who is)\\b( \\w+)? ?\\b(founded|started|owns?|runs|created|behind|leads)( (the|your|this))?( (company|business|agency|brand|team|site|website|ava|ai ?100x|ai chauffeur|ai voice agency|this|it|you))( (company|business|agency|guys|now|here|and\\b.*))?\\W*$',
    '^\\W*(please )?(talk|speak|chat) (to|with) (the|your) (founder|owner|ceo|president|boss)\\W*$'],
    not: [COST, '\\b(my|our|an?|every|each|shop|business|fleet|limo|home) (owner|boss|ceo|president|founder)s?\\b', '\\b(owners?|founders?|boss|ceo)\\b.{0,12}\\b(cell|on call|alerts?|gets?|hears?)\\b', '\\b(do|does|did) (business |shop |home )?owners\\b'] },
  { cat: 'fleets', b: ['aic'], to: { aic: 'chirp-aic-fleets' }, t: SRC, rx: [
    '\\b(' + ASKS + ')\\b.{0,60}\\b' + JOB + '\\b', '^\\W*(and |so |ok(ay)? |hey |hi |yes |um |uh )*' + JOB + '\\b.{0,40}$', '\\b' + JOB + '\\b.{0,20}\\b(compan(y|ies)|business(es)?|fleets?|firms?|services?|operators?|calls?|jobs?|loads?)\\b'],
    not: [COST, MONEY, '\\b(limo ?anywhere|moovs|fast ?trak|software|system|integrat\\w+|connect\\w*|sync\\w*|dead ?head|circular|garage|miles?|mileage)\\b', '\\b(change|swap|switch|cancel|upgrade|downgrade|different|bigger|smaller|broke|breaks?|late|lost|left)\\b',
      '\\b(deliver(y|ies)?|haul)\\b.{0,12}\\b(results?|leads?|value|on time|the details|messages?|reports?)\\b', '\\bi (need|want|am looking for|\'?m looking for) (an? |to (book|get|rent|find) an? )?(' + JOB + ')\\b(?!.{0,20}\\b(compan|business|fleet|agent|calls?))',
      '\\b(deposits?|package deals?|deals?|refunds?|payments?|receipts?|track(ing|ed)?|transfer\\w*|another call|where is my)\\b',
      '\\b(dispatch(er)?s?)\\b.{0,30}\\b(not|n.t|busy|pick)\\b', '\\b(wedding|airport|prom|casino|wine|night|weekend|hours|languages?|spanish|test(ed|ing)?|contracts?|cancel|how long|how fast|how soon)\\b'] },
  { cat: 'chirp_what', b: BRANDS, to: to('what'), t: SRC, rx: ['\\b(what|who|whats|whos|tell me about|meet|explain)\\b.{0,24}\\bchirp\\b', '^\\W*chirp\\W*$'], not: [COST, '\\b(human|real person|robot|website|web site|price|prices|my)\\b'] },
  { cat: 'chirp_website', b: BRANDS, to: to('website'), t: SRC, rx: ['\\b(put|add|have|install|use|place|want)\\b.{0,30}\\b(this|it|that|chirp|one|something like this)\\b.{0,16}\\b(on|to|in|for)\\b.{0,6}\\b(my|our)\\b.{0,16}\\b(web ?site|site|web ?page)\\b'], not: [COST, '\\b(price|prices|fee|charge)\\b'] },
  { cat: 'chirp_prices', b: BRANDS, to: to('prices'), t: SRC, rx: ['\\b(can|could|how (do|can|would)|do|may|let me|able to|want to|need to)\\b.{0,20}\\b(change|update|raise|lower|edit|adjust|control)\\b.{0,16}\\b(my|our|the|own|daily|today\'?s?)\\b.{0,16}\\b(prices?|pricing|rates?|specials?|deals?|discounts?)\\b'], not: ['\\b(sold[- ]out|each location|your (price|pricing|rate)s?|how often|rate sheet)\\b', COST] },
  { cat: 'chirp_solar', b: BRANDS, to: to('solar'), t: SRC, rx: ['\\b(call|calls|calling|phone)\\b.{0,24}\\b(back)?\\b.{0,24}\\bsolar\\b.{0,16}\\b(leads?|requests?|forms?|homeowners?)\\b', '\\bsolar\\b.{0,24}\\bleads?\\b.{0,30}\\bcall(ed|s|ing)?[- ]?back\\b'], not: ['\\b(batter(y|ies)|power ?wall|storage)\\b', COST] }
];

// the same stops the other builds use: no price, no shop roleplay, nothing that names how the service is built, none of the words we never say
const NO_PRICE = /\$\s?\d|\b497\b|custom build|scoped on (your|a)\b/i;
const NEVER = /\b(receptionist|sounds human|sample|speed[- ]to[- ]lead|simple|standard jobs?|API|unlimited|locked|guarantee[ds]?|whisper|handoff|warm transfer|demo)\b/i;
const match = need('../assets/ask-band/future-match.js');
for (const c of CARDS) {
  if (c.q.length > 64) throw new Error('too long for a question: ' + c.q);
  if (NO_PRICE.test(c.q + ' ' + c.a)) throw new Error('a price sits in: ' + c.id);
  if (NEVER.test(c.q + ' ' + c.a)) throw new Error('a word we never say sits in: ' + c.id + ' · ' + NEVER.exec(c.q + ' ' + c.a)[0]);
  if (c.b === 'aic' && /\b(crm|desk|alert|traffic)\b/i.test(c.q + ' ' + c.a)) throw new Error('a word AI Chauffeur never says sits in: ' + c.id);
  if (/\b(she|her|hers)\b/i.test(c.a)) throw new Error('our agent is "it": ' + c.id);
}

const ids = new Set(CARDS.map(c => c.id)), cats = new Set(INTENTS.map(i => i.cat));
const pairs = D.pairs.filter(p => !ids.has(p.id)).concat(CARDS);
const rest = D.intents.filter(i => !cats.has(i.cat)), at = rest.findIndex(i => i.cat === 'consent_negation');   // the "no" to calls always comes first
let last = at; while (rest[last + 1] && rest[last + 1].cat === 'consent_negation') last++;
const intents = rest.slice(0, last + 1).concat(INTENTS, rest.slice(last + 1));
const OUT = Object.assign({}, D, { n: pairs.length, intents, pairs });
OUT.hash = crypto.createHash('sha256').update(JSON.stringify([pairs, intents])).digest('hex').slice(0, 12);

// proof before anything is written: every new question gets its own answer on its own site, and so does every way of asking listed here
const M = match.build(OUT), say = (q, b) => M.answer(q, b);
for (const c of CARDS) { const r = say(c.q, c.b); if (r.id !== c.id || r.a !== c.a || !!r.door !== !!c.door) throw new Error('the box does not give ' + c.id + ' its own answer: ' + JSON.stringify(r).slice(0, 200)); }
const WAYS = { what: ['what is chirp', 'Who is Chirp?', 'whats chirp', 'What does Chirp do?', 'chirp'], website: ['can i add this to my website', 'Can you put Chirp on our site?', 'I want this on my website'],
  founder: ['Who is Shane?', 'whos shane', "Where's Shane at?", 'where is shane', 'Is Shane there?', 'can I talk to Shane', 'who is the founder', 'Who owns this company?', 'who started this', 'who runs this company', 'Who is the owner?', 'tell me about Shane', 'who founded AI Voice Agency', 'can i speak with the owner', 'talk to the owner', "Who's the CEO of this company?", 'who is behind this', 'who actually owns this', 'may I speak to your CEO', "What's the name of the owner"],
  prices: ['can I change our rates', 'How do I update my prices?', 'can i change the prices any day', 'Can I raise my prices on weekends?'], solar: ['can you call my solar leads back', 'Do you call back solar leads?', 'could AVA call my solar leads'] };
for (const [key, list] of Object.entries(WAYS)) for (const q of list) for (const b of BRANDS) { const r = say(q, b); if (r.id !== 'chirp-' + b + '-' + key) throw new Error('[' + b + '] "' + q + '" went to ' + (r.id || r.kind)); }
// a fleet question gets the clear yes, said or typed, and a money, software, mileage or change question still gets its own answer
const YES = 'Yes. AI Chauffeur asks what it is, the size, the pickup, the drop-off and the time.';
for (const q of ['Do you do freight?', 'can you answer calls for my freight company', 'I run a trucking company can this help me', 'trucking', 'Do you work with trucking companies?', 'Does this work for a shuttle service', 'can you do shuttles', 'We have a charter bus company',
  'do you do charter', 'charter buses', 'can you handle bus calls', 'motor coach company', 'I own a towing company', 'Can you answer calls for my towing company?', 'tow truck company', 'do you do towing', 'delivery', 'we do deliveries', 'can it work for a delivery fleet', 'courier company', 'what about box trucks', 'can you take hotshot loads',
  'hey do you guys do like freight and trucking and stuff like that', 'Can AI Chauffeur answer for a school bus company', 'is this only for limos or can it do shuttles too']) { const r = say(q, 'aic'); if (!r.a.startsWith(YES) || !r.door || !r.keep) throw new Error('[aic] "' + q + '" did not get the clear yes: ' + (r.id || r.kind) + ' · ' + r.a.slice(0, 80)); }
for (const [q, no] of [['How much does it cost for a trucking company?', /fleets|freight/], ['Does it work with my trucking software?', /fleets|freight/], ['What if a rider wants a bigger bus?', /fleets|freight/], ['How do you handle circular miles for a bus?', /fleets|freight/], ['Do you connect to Limo Anywhere for my shuttle fleet?', /fleets|freight/],
  ['What does my team receive after every call?', /fleets|freight/], ['Can you book a wedding shuttle for me?', /fleets/], ['Who answers when my dispatcher is busy?', /founder/], ['Do you offer a package deal?', /fleets/], ['how do I track a package', /fleets/], ['Can AI Chauffeur take a deposit for a charter?', /fleets/], ['can it transfer a tow call to my driver', /fleets/]]) { const r = say(q, 'aic'); if (no.test(r.id || '')) throw new Error('[aic] "' + q + '" went to ' + r.id); }
for (const b of BRANDS) for (const q of ['Can the owner get a text?', 'What does my boss hear before a transfer?', 'Who runs the calls at night?', 'Do shop owners like it?', 'Who speaks to the owner before a live transfer?', 'Who calls the owner back?', 'Who tells the owner about missed calls?', 'Who owns the recordings?', 'Who owns my phone number?', 'who owns the data']) { const r = say(q, b); if (/founder/.test(r.id || '')) throw new Error('[' + b + '] "' + q + '" went to the founder answer'); }
for (const b of BRANDS) for (const q of ['What does it cost?', 'How much is Chirp?', 'how much does it cost to put this on my website']) { const r = say(q, b); if (!r.price && !/box-price|price|offer/.test(r.id || '')) throw new Error('[' + b + '] "' + q + '" is not a price answer: ' + r.id); }
// every question the moving dashboard card can put in the box has a real answer (the hourly rate one was in the set already)
const DASH = need('../assets/js/dash-2028.js').DAYS;
for (const b of BRANDS) for (const e of Object.values(DASH[b]).find(Array.isArray)) { const r = say(e.q, b); if (!/^chirp-|^qa-014$/.test(r.id || '')) throw new Error('[' + b + '] the dashboard question "' + e.q + '" has no answer of its own: ' + (r.id || r.kind)); }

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
console.log('answer set ' + OUT.hash + ' · ' + CARDS.length + ' new answers · ' + INTENTS.length + ' new ways of asking');
