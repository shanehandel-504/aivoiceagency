// future-brain-build.mjs · Dec 22 2026 · the one place the "Future of AI" answer repairs are written.
// It edits the canonical answer set (api/_ask/brain-band.json) and then copies it to every preview brain.json,
// so the three previews can never drift from the source.
//
//   node tools/future-brain-build.mjs                 check only: prints what would change
//   node tools/future-brain-build.mjs --write         write the canonical set and the two previews in this repo
//   node tools/future-brain-build.mjs --write --aic ../aichauffeur    also write the AI Chauffeur preview copy
//   node tools/future-brain-build.mjs --data [--write] [--aic ../aichauffeur]    future-data.js only: the words around the box and the
//                                                     starter questions. No answer set is read for writing or written.
//
// It sends nothing and calls nothing. Safe to run again: the same input gives the same files.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WRITE = process.argv.includes('--write');
const aicArg = process.argv.indexOf('--aic');
const AIC = aicArg > -1 ? path.resolve(process.argv[aicArg + 1]) : null;
const SRC = path.join(ROOT, 'api/_ask/brain-band.json');
const B = JSON.parse(fs.readFileSync(SRC, 'utf8'));

// ---- what each site's console needs before the answer set loads: words, names, links and the 16 starter questions
// The words around the box are Shane's (Dec 23 2026, 10:54 PM CT), and the sub line is his of Dec 28 2026, 10:11 PM CT.
// Dec 28 2026 (Shane, 1:36 PM CT): the box is named "Have any questions? Ask Chirp." It is the one place to type. It has no 1-2-3 row
// and no talk sentence: voice is the "Push to talk" button. No price and no shop roleplay in any of it.
const WORDS = { h: 'Have any questions? Ask Chirp.', sub: 'Ask Chirp how we can help your business.',
  hint: 'Ask Chirp anything about your business...', offer: 'Want this box on your website? We build it and teach it your company. Then it answers your customers.',   // Dec 27 2026: on a phone the comma after "it" read as a period
  btn: 'Book Your Discovery Call' };
// the "+ Examples" button (Shane, Dec 28 2026, Prompt 4B): five things an owner wants, four short steps each, then the question that goes
// in the box for the visitor to change or send. A tap opens the steps and fills the empty box. Nothing is ever sent by itself.
// Every question here has its own answer (tools/ask-chirp-build.mjs checks it).
const EXAMPLES = {
  ava: [
    ['Answer my missed calls', 'You forward your calls to AVA with one setting.', 'AVA answers when you can\'t.', 'It gets the name, address and job.', 'Urgent call? AVA makes a Live Transfer to your team.', 'How do you answer my missed calls?'],
    ['Call my consented ad leads back', 'A person checks the box and asks for a call.', 'AVA calls them right back.', 'It asks what they need.', 'It books the visit on your calendar.', 'Can you call my ad leads back?'],
    ['Book jobs on my calendar', 'Tell us your hours and your service area.', 'AVA checks your open times on the call.', 'The caller picks a time.', 'The job goes on your calendar.', 'Can you book jobs on my calendar?'],
    ['Change my prices & specials any day', 'We build your custom dashboard.', 'You change a price or turn on a special.', 'You mark a day open or sold out.', 'AVA tells callers what you set.', 'Can I change my prices and specials any day?'],
    ['Will it work with my phone number & software?', 'Yes. You keep your existing phone number.', 'You forward calls to AVA with one setting.', 'AVA books open times and texts your team.', 'We plan your software connection on your Discovery Call.', 'Will it work with my phone number and software?']],
  aic: [
    ['Quote my rate sheet & book more rides', 'You give us your rate sheet and your packages.', 'AI Chauffeur gets the pickup, drop-off, date and time.', 'It quotes only the rates you approve.', 'It books the ride. Your team gets the trip sheet.', 'Can you quote my rate sheet and book rides?'],
    ['Cover nights, weekends & busy rushes', 'Your office is closed or every line is busy.', 'AI Chauffeur answers many calls at the same time.', 'It takes reservations and answers rider questions.', 'A rider needs a person? It makes a Live Transfer.', 'Can you cover nights, weekends and busy rushes?'],
    ['Capture charter, freight & shuttle details', 'Tell us which jobs you take.', 'AI Chauffeur asks what, where and when.', 'It asks about the size, the stops and the hours.', 'Your team gets the details by text.', 'Can you take charter, freight and shuttle details?'],
    ['Change my rates & specials any day', 'We build your custom dashboard.', 'You change a rate or turn on a special.', 'You mark a vehicle open or sold out.', 'AI Chauffeur tells callers what you set.', 'Can I change my rates and specials any day?'],
    ['Will it work with my phone number & reservation software?', 'Yes. You keep your existing phone number.', 'You forward calls to AI Chauffeur with one setting.', 'Each trip sheet is formatted for your reservation software.', 'We plan your software connection on your Discovery Call.', 'Will it work with my phone number and reservation software?']],
  ai100x: [
    ['Answer every location in its own name', 'Each location keeps its own phone number.', 'AI100X answers with that location\'s name.', 'It knows each location\'s hours and prices.', 'It answers many calls at the same time.', 'Can you answer every location in its own name?'],
    ['Call back consented ad leads fast', 'A person checks the box and asks for a call.', 'AI100X calls them right back.', 'It asks what they need and where.', 'It books them at the right location.', 'Can you call back my ad leads fast?'],
    ['Route overflow to open branches', 'One location is busy or full.', 'AI100X checks the next closest one.', 'It offers the caller that open time.', 'The visit goes on that location\'s calendar.', 'Can you send overflow calls to open branches?'],
    ['Update prices & specials across locations', 'We build your custom dashboard.', 'You change a price or a special one time.', 'You pick the locations that get it.', 'AI100X tells callers what you set.', 'Can I update prices and specials across my locations?'],
    ['Will it work with all our numbers & software?', 'Yes. Every location keeps its own phone number.', 'You forward calls to AI100X with one setting.', 'AI100X books on each location\'s calendar.', 'We plan your software connections on your Discovery Call.', 'Will it work with all our numbers and software?']]
};
const SITE = {
  ava: { name: 'AVA', tel: 'tel:+14142408930', num: '414-240-8930', book: '/book' },
  ai100x: { name: 'AI100X', tel: 'tel:+14142408930', num: '414-240-8930', book: '/book/' },
  aic: { name: 'AI Chauffeur', tel: 'tel:+14147750019', num: '(414) 775-0019', book: '/book/' }
};
// the questions under the box: four at a time, sixteen a brand, dealt in this order. No price, no dashboard and no "demo" in one.
// The fourth row of each brand is made by tools/ask-ai-16-build.mjs (Dec 27 2026). Dec 28 2026: the card about changing the phone number left
// it, because the fifth example ("Will it work with my phone number") says the same thing. No two of the sixteen ask one thing.
const DEAL = {
  ava: ['a-box a-ideas a-first a-brain', 'live-transfer calendar after testing', 'hours software discovery prep', 'a-how email a-heads-up a-daily'],
  aic: ['c-box c-ideas c-riders c-first', 'c-quote c-live-transfer c-after c-software', 'c-hours c-testing c-discovery c-prep', 'c-how chirp-aic-fleets c-heads-up c-daily'],
  ai100x: ['x-box x-ideas x-leads x-managers', 'x-live-transfer x-calendar x-after x-testing', 'x-hours x-software x-discovery x-prep', 'x-how x-email x-heads-up x-daily']
};
// Override 8 (Dec 25 2026): nothing around an Ask box may carry a price or have the visitor play a shop's customer. The build stops on one.
const NO_PRICE = /\$\s?\d|\b497\b|custom build|scoped on (your|a)\b/i;
const ROLEPLAY = /\b(my (sink|toilet|furnace|pipe|drain|dog|cat|car|roof|water heater|flight|ride)\b|book me\b|pick me up|can you come (out |over )?(today|tomorrow|now)|i need a (ride|plumber|tech|tow|quote on))/i;
for (const [k, v] of Object.entries(WORDS)) for (const t of [].concat(v)) {
  if (NO_PRICE.test(t)) throw new Error('a price sits in the words around the box: ' + k);
  if (ROLEPLAY.test(t)) throw new Error('shop roleplay sits in the words around the box: ' + k);
}
for (const [b, list] of Object.entries(EXAMPLES)) {
  if (list.length !== 5) throw new Error(b + ' needs five examples');
  for (const x of list) {
    if (x.length !== 6) throw new Error('four steps and one question for each example: ' + x[0]);
    if (!/\?$/.test(x[5]) || x[5].length > 64) throw new Error('not a question for the box: ' + x[5]);
    for (const t of x) {
      if (NO_PRICE.test(t) || ROLEPLAY.test(t)) throw new Error('a price or shop roleplay sits in an example: ' + t);
      if (/\b(notion|google docs?|api|upload|file|crm|desk|alert|traffic|simple|handoff|whisper|night dispatch|recorded)\b/i.test(t)) throw new Error('a word that may not sit in an example: ' + t);
      if (t.split(/[.?!] /).some(z => z.split(/\s+/).length > 10)) throw new Error('too long for an example step: ' + t);
    }
  }
}
// ---- --data: write future-data.js only (the words, names, links and starter questions), from the answer set the pages load now.
// It never touches an answer set, so it is safe after tools/living-brain-build.mjs has put the price rule on top.
if (process.argv.includes('--data')) {
  const D = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/ask-band/brain.json'), 'utf8'));
  const sets = b => DEAL[b].map(r => r.split(' ').map(k => {
    const p = D.pairs.find(x => x.b === b && x.id === (/^chirp-/.test(k) ? k : 'fut-' + k)); if (!p) throw new Error(b + ' has no question ' + k);
    if (/\$|dashboard|demo/i.test(p.q) || ROLEPLAY.test(p.q)) throw new Error('not a starter: ' + p.q);
    return { id: p.id, q: p.q, tags: p.tags || [] }; }));
  const v = D.hash || crypto.createHash('sha256').update(JSON.stringify([D.pairs, D.intents, D.fallback])).digest('hex').slice(0, 12);
  const js = brands => '/* future-data.js · made by tools/future-brain-build.mjs. Do not edit by hand. */\nwindow.futureData = ' +
    JSON.stringify(Object.assign({ v }, Object.fromEntries(brands.map(b => [b, Object.assign({}, WORDS, SITE[b], { ex: EXAMPLES[b], sets: sets(b) })])))) + ';\n';
  const out = [[path.join(ROOT, 'assets/ask-band/future-data.js'), js(['ava', 'ai100x'])], [path.join(ROOT, 'ai100x/assets/ask-band/future-data.js'), js(['ava', 'ai100x'])]];
  if (AIC) out.push([path.join(AIC, 'assets/ask-band/future-data.js'), js(['aic'])]);
  for (const [file, next] of out) {
    const had = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
    console.log((had === next ? 'same     ' : WRITE ? 'written  ' : 'would write ') + path.relative(ROOT, file));
    if (WRITE && had !== next) fs.writeFileSync(file, next);
  }
  console.log('future-data only · answer set ' + v);
  process.exit(0);
}

const CUSTOM = 'Custom build · scoped on your call';
const OFFER = '$497/month + talk time. 100% Done-For-You. Month to month. Keep your existing phone number. One-time setup is scoped on your Discovery Call, and talk time is simply the minutes your agent spends on calls.';
const CONSENT = 'No. If you do not check the consent box or ask for a callback or text, we do not call or text you from that form. You can ask questions right here or book a Discovery Call whenever you choose.';

const CORE = 'Your Day-1 Core is a custom-built AI phone agent on your existing number for $497/month + talk time.';
const ADDON = 'Connected Front-Office Add-On';
const LT = (who, team) => who + ' runs a Live Transfer to your team. Level 1 · Instant Live Transfer sends the caller straight through. Level 2 · Live Transfer With a 10-Second Heads-Up tells your ' + team + ' who is calling and why first. Level 3 · Smart AI Live Transfer reads the whole call and gives your team a heads-up made for that caller.';
const KEEP = who => 'Yes. You keep your existing phone number. It stays yours and stays with your phone company. You forward calls to ' + who + ' with one setting. Forward every call, only the busy times, or only nights and weekends. You can switch the forward off any time.';
const ENDGAME = who => 'Once one ' + who + ' brain knows your phones, website, social messages and email rules, that same voice and brain can power a face-to-face AI Avatar Sales Agent. It lives inside private buyer links. It explains your services and books appointments. This next phase is a ' + CUSTOM + '. Day one stays your AI phone agent for $497/month + talk time, month to month.';
const MULTI = 'Yes. One $497 a month service fee runs your shared company brain. That brain can power up to 10 specialist AI phone agents, like after-hours answering, daytime overflow booking and quote follow-up. All agents share one talk-time meter. Each added agent has a one-time setup scoped on your call.';
const DASH = job => 'Your System Dashboard is included with $497/month + talk time, 100% Done-For-You, month to month. It shows every call, recording, transcript, booked ' + job + ' and your talk-time total. Office & Department Dashboards and the Pro Executive Command Dashboard add team and owner views. Each one is a ' + CUSTOM + '.';
const LADDER = 'Day one is your AI phone agent: $497/month + talk time · 100% Done-For-You · Month to month, with a System Dashboard.';
const Q_PREP = 'What should I bring to my 20-minute Discovery Call?';
const Q_DISC = 'What happens on the 20-minute Discovery Call?';
const PREP = (facts, tools) => 'Just a few facts about your business. Know about how many calls you get and when you miss them. Have ' + facts + '. Tell us ' + tools + '. Think about who on your team should get a Live Transfer. If you have past call recordings, those help too. Rough numbers are fine.';
const DISC = job => 'It is 20 focused minutes with our operator team. We look at your call volume, the software you use and who should get a Live Transfer. We map how your AI phone agent should answer and ' + job + '. You get an exact setup scope, with the full price in writing before you start. Pick any open time on our booking calendar.';
const Q_END = 'What is the end game once my company brain is trained?';
const Q_DASH = 'What is in the System Dashboard vs. custom dashboards?';

// ---- the cards. set: which starter set a card opens in (1 to 3; 0 = follow-up only). tags: used to deal related follow-up cards.
// Three tiers, in Shane's words (11:26 PM CT Dec 22): Day-1 Core ($497/month + talk time) · Connected Front-Office
// Add-Ons (Custom build · scoped on your call) · End-Game Phase 3 (Custom build, for active clients).
// Dec 23 2026 (Shane, word for word): the software answer on aichauffeur.ai, and the one answer to "am I talking to a real person?"
const AIC_SOFTWARE = 'Yes. Every quote and reservation is captured cleanly and formatted for the reservation and dispatch software your fleet already runs — including Limo Anywhere, Moovs, FASTTRAK, Book Rides Online, Google Calendar, and custom rate sheets — with instant trip sheets, recordings, and transcripts sent to your team. We map your exact workflow on your 20-minute Discovery Call.';
const IS_AI = "You're chatting with our automated assistant trained on our business. On the phone, our automated front-desk agent answers on the first ring — and anytime a caller wants a person, Live Transfer (Levels 1, 2, or 3) brings in your team or books a 20-minute Discovery Call.";
const CARDS = [
  { id: 'fut-webchat', b: 'ava', set: 1, tags: ['web', 'channels'], q: 'How do I get this chat box and tap-to-talk on my website?',
    a: 'Start with your Day-1 Core: an AI phone agent on your existing number for $497/month + talk time, 100% Done-For-You, month to month. Then add this Website Chat Box and Browser Tap-to-Talk as a ' + ADDON + '. It is a ' + CUSTOM + '. Website visitors get answers from the same trained brain that answers your phones. Book your Discovery Call and we map it for your site.' },
  { id: 'fut-one-brain', b: 'ava', set: 1, tags: ['channels', 'social', 'email'], q: 'Can one AVA brain answer my phones, emails, and social DMs?',
    a: 'Yes. ' + CORE + ' The same trained brain can then expand to your website chat box, Facebook and Instagram messages, and trained email drafts. Each added channel is a ' + CUSTOM + '. Every channel uses your approved facts, hours and prices.' },
  { id: 'fut-offer', b: 'ava', set: 1, tags: ['price'], q: 'How does $497/month + talk time work?',
    a: OFFER + ' Your System Dashboard is included. Talk time works like an electric meter. Quiet months stay small.' },
  { id: 'fut-keep-number', b: 'ava', set: 1, tags: ['price', 'setup'], q: 'Can I keep my existing business phone number?', a: KEEP('AVA') },
  { id: 'fut-live-transfer', b: 'ava', set: 2, tags: ['team', 'calls'], q: 'What happens when a caller needs a real person on my team?', a: LT('AVA', 'team') },
  { id: 'fut-calendar', b: 'ava', set: 2, tags: ['calls', 'software'], q: 'How does AVA book appointments on my calendar?',
    a: 'While your caller is on the phone, AVA checks your open calendar times. It confirms the address is in your service area. Then it books the appointment and texts your team the details. It works with Google Calendar. We scope any other software connection on your Discovery Call.' },
  { id: 'fut-software', b: 'ava', set: 2, tags: ['software'], q: 'Does it connect with software like Jobber or ServiceTitan?',
    a: 'We review how your shop uses Jobber, ServiceTitan, or Housecall Pro on your Discovery Call and scope the exact connection that fits. Right out of the box, AVA captures every job detail, books open calendar times, and texts your team the key points. Every call recording sits in your System Dashboard.' },
  { id: 'fut-endgame', b: 'ava', set: 2, tags: ['channels', 'web'], q: Q_END, a: ENDGAME('AVA') },
  { id: 'fut-testing', b: 'ava', set: 3, tags: ['setup', 'calls'], q: 'How do you test my AI phone agent before launch?',
    a: 'We build around your real calls, your hours, your service area and your prices. Then we stress-test it with practice calls before one real customer hears it. We test background noise, accents, interruptions, booking and Live Transfers. We tune what we find. You call it yourself last, and it goes live on your word.' },
  { id: 'fut-after', b: 'ava', set: 3, tags: ['calls', 'web', 'team'], q: 'What do I receive after every call or website chat?',
    a: 'After every phone call, AVA texts you the key points, so you know who called and what they need. Every call, recording, transcript and booked appointment shows in your System Dashboard. Website chat is a ' + ADDON + '. It answers from the same company brain, so your team and your customers always get the same facts.' },
  { id: 'fut-multi', b: 'ava', set: 3, tags: ['price', 'locations'], q: 'Can one $497/month brain run multiple locations?', a: MULTI + ' We map your locations on your Discovery Call.' },
  { id: 'fut-dash', b: 'ava', set: 3, tags: ['team', 'price'], q: Q_DASH, a: DASH('job') },
  { id: 'fut-hours', b: 'ava', set: 0, tags: ['calls', 'team'], q: 'Does AVA answer after hours and when my team is busy?',
    a: 'Yes. AVA answers 24/7. You choose when it picks up: every call, only when your team is busy, or only nights and weekends. It answers questions, books appointments on your calendar, and texts your team the details. When a caller needs a person, AVA runs a Live Transfer to your team.' },
  // three more channel cards: dealt as follow-ups, and matched when a visitor types the question
  { id: 'fut-social-email', b: 'ava', set: 0, tags: ['social', 'email', 'channels'], q: 'How do social media and email replies follow my rules?',
    a: 'Every reply comes from the facts you approve: your hours, prices, policies and booking links. AVA answers Facebook and Instagram messages. On email, it writes trained drafts. Custom or high-ticket requests go to your team. Each is a ' + CUSTOM + '. ' + LADDER },
  { id: 'fut-social', b: 'ava', set: 0, tags: ['social', 'channels'], q: 'Can AVA reply to my Facebook and Instagram messages?',
    a: 'Yes. Facebook and Instagram DM Replies are a ' + ADDON + '. It is a ' + CUSTOM + '. AVA replies to customer messages with your approved facts, hours and booking links. Anything outside your approved facts goes to your team. ' + LADDER },
  { id: 'fut-email', b: 'ava', set: 0, tags: ['email', 'channels'], q: 'Can AVA answer my customer emails?',
    a: 'Yes. Trained Email Drafts are a ' + ADDON + '. It is a ' + CUSTOM + '. The shared AVA brain drafts replies to routine customer emails around your approved policies. You review each draft before it goes out. ' + LADDER },
  // Discovery Call: getting ready for it, and what happens on it, are two different questions with two different answers
  { id: 'fut-prep', b: 'ava', set: 0, tags: ['setup'], q: Q_PREP, a: PREP('your hours, your service area and your main prices', 'the calendar or software you use') },
  { id: 'fut-discovery', b: 'ava', set: 0, tags: ['setup', 'price'], q: Q_DISC, a: DISC('book') },
  { id: 'fut-c-prep', b: 'aic', set: 0, tags: ['setup'], q: Q_PREP, a: PREP('your vehicles, your service area and your rate sheet', 'the reservation software you use') },
  { id: 'fut-c-discovery', b: 'aic', set: 0, tags: ['setup', 'price'], q: Q_DISC, a: DISC('quote') },
  // consent: one card per brand, the same words
  { id: 'consent-no-ava', b: 'ava', q: 'What happens if I leave the callback consent box unchecked?', a: CONSENT },
  { id: 'consent-no-ai100x', b: 'ai100x', q: 'What happens if I leave the callback consent box unchecked?', a: CONSENT },
  { id: 'consent-no-aic', b: 'aic', q: 'What happens if I leave the callback consent box unchecked?', a: CONSENT },
  // AI100X (its 12 starter cards are made from the AVA cards further down, with the AI100X name)
  { id: 'ai100x-callback', b: 'ai100x', set: 0, tags: ['calls', 'price'], q: 'How does the 5-second callback work?',
    a: 'When a lead checks the consent box on your form or ad and asks for a call, AI100X calls them in about 5 seconds. It says up front that it is an automated AI phone agent. It answers questions, books an appointment on your calendar, or runs a Live Transfer to your team. Leads who do not ask for a call are not called.' },
  // AI Chauffeur: its own 12 starter cards, in fleet words
  { id: 'aic-offer', b: 'aic', set: 1, tags: ['price'], q: 'How does $497/month + talk time work?', a: OFFER + ' Your System Dashboard is included.' },
  { id: 'fut-c-keep-number', b: 'aic', set: 1, tags: ['price', 'setup'], q: 'Can I keep my existing business phone number?', a: KEEP('AI Chauffeur') },
  { id: 'fut-c-quote', b: 'aic', set: 1, tags: ['calls', 'software'], q: 'How does AI Chauffeur quote and book a trip on the call?',
    a: 'While the caller is on the phone, AI Chauffeur gets the pickup, drop-off, date, time, passengers and bags. It quotes from your approved rate sheet. Then it books the reservation and texts your team the trip sheet. Every trip is formatted for your reservation and dispatch software. Anything outside your rate sheet goes to your team.' },
  { id: 'fut-c-one-brain', b: 'aic', set: 1, tags: ['channels', 'web'], q: 'Can one AI Chauffeur brain answer my phones, website chat, and messages?',
    a: 'Yes. ' + CORE + ' The same trained brain can then expand to your website chat box, Facebook and Instagram messages, and trained email drafts. Each added channel is a ' + CUSTOM + '. Every channel uses your approved rates, vehicles and policies.' },
  { id: 'fut-c-live-transfer', b: 'aic', set: 2, tags: ['team', 'calls'], q: 'What happens when a caller needs a dispatcher right now?', a: LT('AI Chauffeur', 'dispatcher') },
  { id: 'fut-c-software', b: 'aic', set: 2, tags: ['software'], q: 'Does it work with my reservation and dispatch software?',
    a: AIC_SOFTWARE },
  { id: 'fut-c-after', b: 'aic', set: 2, tags: ['calls', 'team'], q: 'What does my team receive after every call?',
    a: 'Right after the call, your team gets a text with the trip sheet: pickup, drop-off, time, passengers, bags and the quoted price. Every trip is formatted for your reservation and dispatch software. Each call, recording and transcript shows in your System Dashboard.' },
  { id: 'fut-c-endgame', b: 'aic', set: 2, tags: ['channels', 'web'], q: Q_END, a: ENDGAME('AI Chauffeur') },
  { id: 'fut-c-testing', b: 'aic', set: 3, tags: ['setup', 'calls'], q: 'How do you test my AI phone agent before launch?',
    a: 'We build around your real calls, your vehicles, your service area and your rate sheet. Then we stress-test it with practice calls before one real customer hears it. We test background noise, accents, interruptions, quotes and Live Transfers. We tune what we find. You call it yourself last, and it goes live on your word.' },
  { id: 'fut-c-webchat', b: 'aic', set: 3, tags: ['web', 'channels'], q: 'How do I get this chat box on my website?',
    a: 'Start with your Day-1 Core: an AI phone agent on your existing number for $497/month + talk time, 100% Done-For-You, month to month. Then add a Website Chat Box as a ' + ADDON + '. It is a ' + CUSTOM + '. Website visitors get answers from the same trained brain that answers your phones. Book your Discovery Call and we map it for your site.' },
  { id: 'fut-c-multi', b: 'aic', set: 3, tags: ['price'], q: 'Can one $497/month brain run more than one AI phone agent?', a: MULTI },
  { id: 'fut-c-dash', b: 'aic', set: 3, tags: ['team', 'price'], q: Q_DASH, a: DASH('reservation') },
  { id: 'fut-c-hours', b: 'aic', set: 0, tags: ['calls', 'team'], q: 'Does AI Chauffeur answer after hours and when my team is busy?',
    a: 'Yes. AI Chauffeur answers 24/7. You choose when it picks up: every call, only when your team is busy, or only nights and weekends. It quotes from your approved rate sheet, books the reservation, and texts your team the trip sheet. When a caller needs a person, it runs a Live Transfer to your team.' },
  { id: 'aic-software-named', b: 'aic', q: 'Do you book directly in Limo Anywhere?',
    a: AIC_SOFTWARE },
  { id: 'aic-dispatch-out', b: 'aic', q: "What happens if dispatch doesn't pick up?",
    a: "AI Chauffeur captures the request and follows your company's rules for reaching the right person on your dispatch team, including Level 1, Level 2, or Level 3 Live Transfer or instant team texts. On a Level 2 · Live Transfer With a 10-Second Heads-Up, it comes back to the caller if nobody answers." },
  { id: 'aic-vehicle-change', b: 'aic', q: 'What if a rider wants a different vehicle?',
    a: 'AI Chauffeur records the vehicle-change request and checks your approved vehicle capacity and rate rules. Anything outside your preset rules goes straight to your dispatch team for review.' },
  { id: 'aic-mileage-rules', b: 'aic', q: 'How do you handle circular miles?',
    a: 'Your company sets the mileage rules. AI Chauffeur follows the exact rate sheet and garage-to-garage or point-to-point rules you approve — never its own guess.' }
];
// AI100X starter cards: the AVA cards under the AI100X name (ids fut-x-…). The callback card takes the testing card's seat.
const XID = id => id.replace(/^fut-/, 'fut-x-');
const toX = s => s.replace(/\bAVA\b/g, 'AI100X');
for (const c of CARDS.filter(c => /^fut-(?!c-|x-)/.test(c.id))) CARDS.push(Object.assign({}, c, { id: XID(c.id), b: 'ai100x', q: toX(c.q), a: toX(c.a) }));
// Dec 23 2026 (Shane, 10:24 PM CT): the four questions under the two-row Ask box, one set a brand. Business ideas and what it can do.
// No price and no made-up scene in a question. Every other card above keeps its answer and is dealt as a follow-up.
const STARTERS = [
  { id: 'fut-a-box', b: 'ava', tags: ['web', 'channels'], q: 'What could an AI box like this do on my website?',
    a: 'It answers questions from what your company knows: your services, hours, area and approved prices. It helps a visitor think through a job. It can be built to take their details and send them to your booking page. With the microphone, they can talk live. Our team builds it on the same facts your AI phone agent uses.' },
  { id: 'fut-a-ideas', b: 'ava', tags: ['calls', 'web'], q: 'Give me 3 ways AI could help my business.',
    a: 'First, answer every call, even at night and when your team is busy. Second, book jobs on your calendar while the caller is still on the phone. Third, answer the same questions on your website that your phone gets all day. Start with the one that costs you the most time. What kind of business do you run, and what do callers ask most?' },
  { id: 'fut-a-first', b: 'ava', tags: ['calls', 'team'], q: 'Which calls should I let AI answer first?',
    a: 'Start with nights, weekends and the hours your phones pile up. AVA answers, takes the details and books an open time. Next, give it the questions you hear every day, like hours, service area and prices. Keep the tricky calls with your people. When a caller needs a person, AVA runs a Live Transfer to your team.' },
  { id: 'fut-a-brain', b: 'ava', tags: ['channels', 'social', 'email'], q: 'Can one brain run my phones, website and messages?',
    a: 'Yes. Your business facts live in one place: services, hours, area and approved prices. Your AI phone agent starts with them. The same facts can then answer your website box and your Facebook and Instagram messages, and draft your email replies. Every channel uses the facts you approve. Your Discovery Call maps which one to add first.' },
  { id: 'fut-x-box', b: 'ai100x', tags: ['web', 'locations'], q: 'What could a box like this do across my locations?',
    a: 'It answers from one set of facts and knows the hours, area and services of each location. A visitor asks once, and the box points them to the right store. They can type or talk live with the microphone. It can be built to take their details and set a visit. Our team builds it on the same facts your AI phone agents use.' },
  { id: 'fut-x-ideas', b: 'ai100x', tags: ['calls', 'team'], q: 'Give me 3 ways AI can grow my sales floor.',
    a: 'First, call new ad leads back in about 5 seconds when they checked the box for a call. Second, answer the overflow, so a busy store still gets its calls answered. Third, have the answers from each lead ready before your rep picks up. How many locations do you run, and where do your leads come from?' },
  { id: 'fut-x-leads', b: 'ai100x', tags: ['calls'], q: 'How fast can AI call back a new lead?',
    a: 'About 5 seconds after a person checks the consent box and asks for a call. The AI phone agent says up front that it is automated. It asks your questions, sets a time on your calendar or runs a Live Transfer to your rep. People who do not ask for a call are not called. We set your questions with you before launch.' },
  { id: 'fut-x-managers', b: 'ai100x', tags: ['team', 'locations'], q: 'What could my managers see for every location?',
    a: 'Each call shows up with its recording, its transcript and what the caller needed. Your System Dashboard shows calls, booked appointments and talk time in one place. From there, we can build views by location, by team or for the owner. Tell us what you check each morning, and we map it on your Discovery Call.' },
  { id: 'fut-c-box', b: 'aic', tags: ['web', 'channels'], q: 'What could a box like this do on my fleet website?',
    a: 'It answers rider questions from your own rules: vehicles, service area, hours and approved rates. A rider can type the trip or talk live with the microphone. It can be built to take the pickup, the drop-off, the date and the bags, then send your team a clean trip request. Our team can build one for your site.' },
  { id: 'fut-c-ideas', b: 'aic', tags: ['calls', 'software'], q: 'Give me 3 ways AI fits my fleet.',
    a: 'First, answer every call, even at 2 AM and during a busy airport rush. Second, quote from your approved rate sheet while the rider is still on the phone. Third, send your team a clean trip sheet after each call. Anything outside your rules goes to your dispatcher. What do your riders call about most: airports, weddings or corporate trips?' },
  { id: 'fut-c-riders', b: 'aic', tags: ['calls', 'team'], q: 'How can AI help my regular riders?',
    a: 'It answers on the first ring, day or night. It can use the notes you approve for a regular rider, like the usual pickup or the vehicle they like. Then it quotes from your rate sheet and books the trip. When a rider wants a person, it runs a Live Transfer to your team. Tell us how your best accounts like to book.' },
  { id: 'fut-c-first', b: 'aic', tags: ['calls', 'team'], q: 'Which calls should AI answer first?',
    a: 'Start with nights, weekends and the hours your phones pile up. AI Chauffeur answers, takes the trip details and quotes from your rate sheet. Next, give it the questions riders ask every day, like vehicles, wait time and service area. Keep special trips with your people. When a rider needs a person, it runs a Live Transfer to your dispatcher.' }
];
for (const c of CARDS) if (c.set) c.set = 0;
for (const c of STARTERS) CARDS.push(Object.assign({ set: 1 }, c));

// ---- intents: checked before any scoring. First match wins. rx are plain regular expressions, case ignored.
// An explicit opt-out always wins, whatever else the message mentions (missed calls, voicemail, avatars, prices). It has no
// "not" list on purpose. SUBJ keeps "my customers do not call back" out: there somebody else is the one not calling.
// Written without lookbehind, so older Safari can read it.
const SUBJ = "(?:customers?|callers?|leads?|they|people|clients?|patients?|who|that|which|i|we|riders?|passengers?|guests?|drivers?|staff|team)";
// "My customers often don't call back": the same somebody else, with one small word in between.
const OFTEN = "(?:often|usually|sometimes|always|just|still|really|simply|mostly|normally|typically|rarely|even|also|then|probably|generally)";
const INTENTS = [
  { cat: 'consent_negation', b: ['ava', 'ai100x', 'aic'], to: { ava: 'consent-no-ava', ai100x: 'consent-no-ai100x', aic: 'consent-no-aic' },
    rx: ["(?:^|^" + OFTEN + "\\s+|(?:^|\\s)(?!(?:" + SUBJ + "|" + OFTEN + ")\\s)\\S+\\s+|(?:^|\\s)(?!" + SUBJ + "\\s)\\S+\\s+" + OFTEN + "\\s+)(?:do not|do ?n.?t|never)\\s+(?:(?:ever|you|dare|try|to|even|keep|please|just)\\s+){0,3}(?:call|text|contact|message|phone)(?:ing)?\\b",
      "\\bnot (?:to )?(?:call|text|contact|message|phone)\\b.{0,16}\\b(?:me|us|my)\\b",
      "\\b(?:no more|stop (?:your|these|the|all|sending|making)(?: me)?)\\b.{0,16}\\b(?:calls|texts|messages|emails)\\b",
      "^(?!.*\\bhow (?:do|can|could|would) (?:i|we) stop (?:calling|texting|contacting|messaging)\\b(?!.{0,4}\\b(?:me|us)\\b)).*\\bstop (?:calling|texting|contacting|messaging)\\b",
      "\\bunsubscribe", "\\bopt(?:ing|ed|s)?[- ]?out\\b", "\\b(?:no|without|did not give|didn.?t give|never gave)\\b.{0,14}\\bconsent\\b",
      "\\bun-?(?:checked|ticked)\\b",
      "\\b(?:do not|do ?n.?t|never)\\b.{0,8}\\bwant\\b.{0,24}\\b(?:calls?|callbacks?|texts?|messages?)\\b.{0,14}\\bfrom (?:you|your)\\b",
      "\\b(?:do not|do ?n.?t|never)\\b.{0,8}\\bwant (?:you |anyone )?(?:to )?(?:be )?(?:call|text|contact|message)(?:ed|ing)?\\b",
      "\\b(?:take|remove)\\b.{0,16}\\b(?:off|from)\\b.{0,16}\\blist\\b", "^\\s*(?:please )?stop\\s*[.!]*\\s*$"] },
  { cat: 'consent_negation', b: ['ava', 'ai100x', 'aic'], to: { ava: 'consent-no-ava', ai100x: 'consent-no-ai100x', aic: 'consent-no-aic' },
    rx: ["\\b(un-?checked|un-?ticked|not checked|not ticked|n.?t check|n.?t tick|without (checking|ticking))\\b",
      "\\b(leave|left|skip|skipped)\\b.{0,40}\\b(consent|box)\\b.{0,20}\\b(blank|empty|off|open)\\b",
      "\\b(do not|don.?t|did not|didn.?t|never|no|not)\\b.{0,24}\\b(consent|agree|opt(ed)? in)\\b",
      "\\bno (calls?|callbacks?|texts?|messages?)\\b.{0,8}\\b(to me|to us|to my)\\b",
      "\\b(do not|don.?t|never|no|stop)\\b.{0,24}\\b(calls?|callbacks?|texts?|messages?)\\b.{0,14}\\b(from you|from your|please|at all|ever)\\b",
      "\\b(do not|don.?t|never)\\b.{0,12}\\bwant\\b.{0,24}\\b(calls?|callbacks?|texts?|contacted|called|texted)\\b"],
    // a visitor talking about their own customers' calls is asking about the service, not declining contact
    not: ["\\b(miss|missed|missing|voice ?mail|on hold|hold|unanswered|los(e|ing|t) (a |any |more )?(calls?|jobs?|customers?)|drop(ped)? calls?|ring(ing)? out|go(es|ing)? to|my (customers?|callers?|clients?)|our (customers?|callers?|clients?))\\b"] },
  // the Discovery Call itself: what to bring, what happens, and booking one with us. All three come before calendar booking.
  { cat: 'discovery_prep', b: ['ava', 'ai100x', 'aic'], to: { ava: 'fut-prep', ai100x: 'fut-prep', aic: 'fut-c-prep' },
    rx: ["\\b(should|do|can|must|need)\\b.{0,6}\\b(i|we)\\b.{0,24}\\b(bring|prepare|prep|have ready|get ready)\\b.{0,60}\\b(discovery|call|meeting)\\b", "\\b(prepare|prep|get ready|ready)\\b.{0,20}\\bdiscovery\\b"] },
  { cat: 'discovery_what', b: ['ava', 'ai100x', 'aic'], to: { ava: 'fut-discovery', ai100x: 'fut-discovery', aic: 'fut-c-discovery' },
    rx: ["\\bwhat\\b.{0,30}\\b(happens?|go over|goes on|covers?|covered|expect|talk about|discuss|is)\\b.{0,30}\\bdiscovery (call|meeting)\\b"] },
  { cat: 'getting_started', b: ['ava', 'ai100x', 'aic'], to: { ava: 'ava-start', ai100x: 'ava-start', aic: 'band-aic-start' },
    rx: ["\\b(book|booking|schedule|set ?up|make|get|arrange|reserve|have)\\b.{0,40}\\bdiscovery\\b",
      "\\b(book|booking|schedule|set ?up|make|get|arrange|reserve)\\b.{0,30}\\b(appointments?|meetings?|calls?|time|demo|slot)\\b.{0,16}\\bwith (you|your (team|people|company|staff|office)|someone (on|from) your team)\\b(?!r)"],
    not: ["\\b(my|our) (customers?|callers?|clients?|leads?|patients?|passengers?)\\b"] },
  // what booking costs is a price question, not a calendar question
  { cat: 'pricing', b: ['ava', 'ai100x', 'aic'], to: { ava: 'fut-offer', ai100x: 'fut-offer', aic: 'aic-offer' },
    rx: ["\\b(how much|what (does|do|will|would|is|are)\\b.{0,24}\\b(cost|price|fee|charge)|do(es)? (you|it|ava|ai100x|ai chauffeur) charge|(do|does|will|would) (it|that|this|you|ava|ai100x|ai chauffeur) (cost|charge)|is there (a |an |any )?(extra )?(fee|charge|cost))\\b.{0,40}\\b(book|books|booking|booked|set|sets|setting|schedul\\w+)\\b.{0,20}\\b(appointments?|jobs?|visits?|reservations?|trips?|rides?|calls?)\\b",
      "\\b(how much|cost|price|fee|charge|pay)\\b.{0,20}\\bper (booked )?(appointment|job|booking|reservation)\\b"],
    not: ["\\b(dashboards?|cockpit|chat ?box|website chat|web ?chat|emails?|social|dms?|avatars?|call ?backs?)\\b"] },
  { cat: 'software_named', b: ['ava', 'ai100x'], to: { ava: 'fut-software', ai100x: 'fut-software' },
    rx: ["\\b(jobber|service ?titan|housecall ?pro|house ?call ?pro|field ?edge|limo ?anywhere|fast ?trak)\\b",
      "\\b(my|our|the|your)\\b.{0,30}\\b(software|crm|system)\\b", "\\b(reservation|dispatch|scheduling|booking|field service)\\b.{0,20}\\bsoftware\\b",
      "\\bbook(s|ing)?\\b.{0,12}\\b(directly|straight|right)\\b.{0,8}\\b(in|into)\\b"] },
  { cat: 'software_named', b: ['aic'], to: { aic: 'aic-software-named' },
    rx: ["\\blimo ?anywhere\\b", "\\bbook(s|ing)?\\b.{0,12}\\b(directly|straight|right)\\b.{0,8}\\b(in|into)\\b"] },
  { cat: 'software_named', b: ['aic'], to: { aic: 'fut-c-software' },
    rx: ["\\b(jobber|service ?titan|housecall ?pro|fast ?trak|moovs|livery ?coach|gnet|hudson|santa ?cruz|ground ?widgets|limo ?express|a to z dispatch|ride ?bits|book ?rides ?online|google calendar)\\b",
      "\\b(connect|connects|integrate|integrates|integration|sync|syncs|hook|plug|link|links|compatible|work|works)\\b.{0,40}\\b(software|platform|tms|(reservation|dispatch|booking|limo) systems?)\\b",
      "\\b(what|which)\\b.{0,16}\\bsoftware\\b", "\\b(my|our)\\b.{0,24}\\b(software|(reservation|dispatch|booking|limo) systems?)\\b"],
    not: ["\\bwho (assigns|dispatches|picks)\\b"] },
  { cat: 'calendar_booking', b: ['ava', 'ai100x'], to: { ava: 'fut-calendar', ai100x: 'fut-calendar' },
    rx: ["\\bbook(s|ing)?\\b.{0,30}\\b(appointments?|jobs?|visits?|service calls?)\\b", "\\b(my|our|the|google|outlook)\\b.{0,12}\\bcalendars?\\b"] },
  { cat: 'calendar_booking', b: ['aic'], to: { aic: 'fut-c-quote' },
    rx: ["\\bbook(s|ing)?\\b.{0,30}\\b(appointments?|reservations?|trips?|rides?|transfers?)\\b", "\\b(my|our|the|google|outlook)\\b.{0,12}\\bcalendars?\\b"] },
  // starting service with us only: onboarding, signing up, or booking the Discovery Call. Software and calendar questions are checked first.
  { cat: 'getting_started', b: ['ava', 'ai100x', 'aic'], to: { ava: 'ava-start', ai100x: 'ava-start', aic: 'band-aic-start' },
    rx: ["\\bhow\\b.{0,12}\\b(do|can|would|should)\\b.{0,6}\\b(i|we)\\b.{0,12}\\b(start|begin|sign ?up|get started|get going|get this|get set ?up|onboard)\\b",
      "\\bbook\\b.{0,24}\\b(discovery|with you|with your team)\\b", "\\bbook (a|my|the|your) (call|time|demo)\\b", "^\\s*(get started|sign ?up|book( a| my)? call)\\s*[?.!]*$"],
    not: ["\\b(customers?|callers?|clients?|leads?|patients?|passengers?|riders?)\\b"] },
  // the same question with "for my customers" on the end is still about starting with us
  { cat: 'getting_started', b: ['ava', 'ai100x', 'aic'], to: { ava: 'ava-start', ai100x: 'ava-start', aic: 'band-aic-start' },
    rx: ["\\bhow\\b.{0,12}\\b(do|can|would|should)\\b.{0,6}\\b(i|we)\\b.{0,12}\\b(start (using|with)|begin (using|with)|sign ?up|get started|get going|get set ?up|onboard)\\b.{0,40}\\b(for|with) (my|our|all my|all our) (customers?|callers?|clients?|leads?|patients?|passengers?|riders?|business|company|shop|team|fleet)\\b"] },
  { cat: 'vehicle_change', b: ['aic'], to: { aic: 'aic-vehicle-change' },
    rx: ["\\b(change|swap|switch|upgrade|downgrade|move)\\b.{0,60}\\b(van|coach|sprinter|suv|sedan|vehicle|bus|limo|car)\\b"] },
  { cat: 'mileage_rules', b: ['aic'], to: { aic: 'aic-mileage-rules' },
    rx: ["\\bcircular\\b", "\\bgarage[- ]to[- ]garage\\b", "\\bdead ?head", "\\bmileage rules?\\b"] },
  { cat: 'live_transfer', b: ['aic'], to: { aic: 'aic-dispatch-out' },
    rx: ["\\bdispatch\\w*\\b.{0,40}\\b(does ?n.?t|do ?n.?t|is ?n.?t|not|no answer|unavailable|busy|away|closed)\\b",
      "\\b(nobody|no one)\\b.{0,30}\\b(dispatch|office|pick|answer)"] },
  // "Am I talking to a real person?" is about this chat and the voice on the phone. A caller who wants a person is the Live Transfer card below.
  { cat: 'is_ai', b: ['ava', 'ai100x', 'aic'], to: { ava: 'ava-is-ai', ai100x: 'ai100x-is-ai', aic: 'aic-is-ai' },
    rx: ["\\b(are|r) (you|u)\\b.{0,12}\\b(an? )?(ai|bot|robot|human|person|machine|computer|chat ?bot|automated|real)\\b(?! (company|business|phone|estate))",
      "\\b(am|m) i\\b.{0,12}\\b(talking|speaking|chatting|texting|typing|messaging)\\b.{0,12}\\b(to|with)\\b",
      "\\bwho am i (talking|speaking|chatting)\\b",
      "\\bis (this|that|it|there)\\b.{0,12}\\b(an? )?(ai|bot|robot|human|person|machine|computer|chat ?bot|automated)\\b(?! (phone|receptionist|agent|system))",
      "\\b(human|person) or (a |an )?(ai|bot|robot|machine|computer)\\b", "\\b(ai|bot|robot|machine|computer) or (a )?(real |live )?(human|person)\\b"],
    not: ["\\b(my|our|a|the|when|if|does|do|can|will) (customers?|callers?|clients?|riders?|passengers?|patients?)\\b"] },
  // "Are my customers talking to a real person?" asks who answers the phone: the honest answer comes first, then Live Transfer
  { cat: 'is_ai', b: ['ava', 'ai100x', 'aic'], to: { ava: 'ava-is-ai', ai100x: 'ai100x-is-ai', aic: 'aic-is-ai' },
    rx: ["\\b(are|is|will|would) (my|our|the) (customers?|callers?|clients?|riders?|passengers?|patients?)\\b.{0,14}\\b(talk|speak|talking|speaking)\\b.{0,8}\\b(to|with)\\b.{0,24}\\b(person|human|ai|bot|robot|machine|computer)\\b"] },
  { cat: 'live_transfer', b: ['ava', 'ai100x', 'aic'], to: { ava: 'fut-live-transfer', ai100x: 'fut-live-transfer', aic: 'fut-c-live-transfer' },
    rx: ["\\blive transfers?\\b.{0,30}\\b(work|works|mean|means|is|happen|happens)\\b", "\\bwhat (is|are) .{0,8}live transfers?\\b", "\\b(real|live|actual)\\b.{0,6}\\b(person|human|people)\\b", "\\b(speak|talk)\\b.{0,8}\\b(to|with)\\b.{0,8}\\b(a person|someone|a human|my team|staff)\\b"] },
  { cat: 'pricing', b: ['ai100x'], to: { ai100x: 'ai100x-callback' },
    rx: ["\\b(5|five)[- ]second\\b", "\\bcall ?backs?\\b.{0,30}\\b(work|happen|fast|quick)"] },
  { cat: 'ecosystem_channels', b: ['ava', 'ai100x', 'aic'], to: { ava: 'fut-one-brain', ai100x: 'fut-one-brain', aic: 'fut-c-one-brain' },
    rx: ["\\b(phones?|calls?)\\b.{0,40}\\bemails?\\b.{0,40}\\b(social|dms?)\\b"] },
  { cat: 'ecosystem_channels', b: ['ava', 'ai100x'], to: { ava: 'fut-social-email', ai100x: 'fut-social-email' },
    rx: ["\\bsocial\\b.{0,40}\\bemails?\\b", "\\bemails?\\b.{0,40}\\bsocial\\b"] },
  { cat: 'ecosystem_channels', b: ['ava', 'ai100x', 'aic'], to: { ava: 'fut-webchat', ai100x: 'fut-webchat', aic: 'fut-c-webchat' },
    rx: ["\\b(how much|cost|costs|price|priced|pricing|pay|charge|fee)\\b.{0,60}\\b(chat ?box|website chat|web ?chat|chat widget|ask ?box|ask console|tap[- ]to[- ]talk)\\b", "\\b(chat ?box|website chat|web ?chat|chat widget|ask ?box|ask console|tap[- ]to[- ]talk)\\b.{0,60}\\b(how much|cost|costs|price|priced|pricing|pay|charge|fee)\\b",
      "\\b(chat ?box|website chat|web ?chat|chat widget|tap[- ]to[- ]talk)\\b.{0,60}\\b(my|our|website|site|get|add|put)\\b", "\\b(get|add|put)\\b.{0,40}\\b(chat ?box|website chat|web ?chat|tap[- ]to[- ]talk)\\b"] },
  { cat: 'ecosystem_channels', b: ['ava', 'ai100x', 'aic'], to: { ava: 'fut-social', ai100x: 'fut-social', aic: 'fut-c-one-brain' },
    rx: ["\\b(facebook|instagram|social media|social)\\b", "\\bdms?\\b"] },
  { cat: 'ecosystem_channels', b: ['ava', 'ai100x', 'aic'], to: { ava: 'fut-email', ai100x: 'fut-email', aic: 'fut-c-one-brain' },
    rx: ["\\b(how much|cost|costs|price|priced|pricing|pay|charge|fee)\\b.{0,60}\\bemails?\\b", "\\bemail (drafts?|drafting|replies)\\b", "\\b(answer|reply|replies|respond|draft|write)\\b.{0,30}\\bemails?\\b", "\\bemails?\\b.{0,20}\\b(replies|reply|answers?|drafts?)\\b"] },
  { cat: 'dashboards', b: ['ava', 'ai100x', 'aic'], to: { ava: 'fut-dash', ai100x: 'fut-dash', aic: 'fut-c-dash' },
    rx: ["\\b(dashboards?|cockpit)\\b"] },
  { cat: 'pricing', b: ['ava', 'ai100x', 'aic'], to: { ava: 'fut-offer', ai100x: 'fut-offer', aic: 'aic-offer' },
    rx: ["\\$ ?497\\b.{0,40}\\b(work|works|mean|means|include|includes|cover|covers)\\b", "^(how much\\b|what does (it|this|that) cost|what is the price|what.?s the price|what (is|are) (your|the) pric)"] }
];

INTENTS.splice(INTENTS.length - 1, 0,
  { cat: 'testing', b: ['ava', 'ai100x', 'aic'], to: { ava: 'fut-testing', ai100x: 'fut-testing', aic: 'fut-c-testing' },
    rx: ["\\b(how|do|does|will|is|did)\\b.{0,16}\\b(you|it|this|agent)\\b.{0,24}\\b(test|tested|testing|stress[- ]?test(ed)?)\\b", "\\b90[- ]days?\\b.{0,40}\\b(tests?|testing|scenarios?)\\b", "\\btest(ed|ing)?\\b.{0,40}\\b(before|scenarios?)\\b", "\\bready before launch\\b"] },
  { cat: 'pricing', b: ['ava', 'ai100x', 'aic'], to: { ava: 'fut-offer', ai100x: 'fut-offer', aic: 'aic-offer' },
    rx: ["\\b(is there|do i|do we|do you|have to|need to|sign|long[- ]term|any|a)\\b.{0,24}\\bcontracts?\\b", "\\bmonth[- ]to[- ]month\\b", "\\bcancel\\b.{0,20}\\b(any ?time|service|my plan|subscription)\\b"],
    not: ["\\b(corporate|service|maintenance|affiliate) contracts?\\b"] },
  { cat: 'languages', b: ['ava', 'ai100x', 'aic'], to: { ava: 'qa-012', ai100x: 'qa-012', aic: 'aic-languages' },
    rx: ["\\b(speak|speaks|answer|answers|talk|handle|in|support)\\b.{0,24}\\b(spanish|bilingual|other languages?|another language|french|polish|hmong)\\b"] },
  { cat: 'hours_overflow', b: ['ava', 'ai100x', 'aic'], to: { ava: 'fut-hours', ai100x: 'fut-hours', aic: 'fut-c-hours' },
    rx: ["\\boverflow\\b", "\\b24 ?/ ?7\\b", "\\b(missed calls?|miss(ing)? (a |any )?calls?|voice ?mail|unanswered|los(e|ing) calls?)\\b", "\\bafter[- ]hours?\\b.{0,40}\\b(busy|backup|calls?)\\b", "\\b(work|works|answer|answers|cover|covers|available|open|run|runs)\\b.{0,20}\\bafter[- ]hours?\\b", "\\b(at night|nights? (and|or) weekends?|when (my|our|the) (team|office|staff) is busy)\\b"] },
  { cat: 'multi_location', b: ['ava', 'ai100x'], to: { ava: 'fut-multi', ai100x: 'fut-multi' },
    rx: ["\\bmulti[- ]?(location|site|shop|office|branch)s?\\b", "\\b(several|multiple|many|all (my|our)|more than one) (locations?|shops?|offices?|branches|stores?)\\b"] });
// the end-game card is checked right after consent, so an opt-out that mentions avatars is still an opt-out
INTENTS.splice(INTENTS.map(i => i.cat).lastIndexOf('consent_negation') + 1, 0, { cat: 'end_game', b: ['ava', 'ai100x', 'aic'], to: { ava: 'fut-endgame', ai100x: 'fut-endgame', aic: 'fut-c-endgame' },
  rx: ["\\bend[- ]?game\\b", "\\bavatars?\\b", "\\b(phase (3|three)|next phase)\\b"] });
for (const it of INTENTS) if (it.to.ai100x && /^fut-(?!x-)/.test(it.to.ai100x)) it.to.ai100x = XID(it.to.ai100x);

const FALLBACK = {
  ava: 'Our team can walk through how that works for your exact business on a 20-Minute Discovery Call — or tap one of the questions below to explore phones, website chat, texts, emails, and social replies.',
  ai100x: 'Our team can walk through how that works for your exact business on a 20-Minute Discovery Call — or tap one of the questions below to explore phones, website chat, texts, emails, and social replies.',
  aic: 'Our team can walk through how that works for your exact fleet on a 20-Minute Discovery Call — or tap one of the questions below.'
};

// ---- honesty repairs to answers already in the set (exact text swaps; each must hit or the build stops)
const SWAPS = [
  ['aic', 'How does talk time work?', ' Unlike an electric bill, a bigger talk-time bill means more booked trips.', ''],
  ['aic', 'What do I see after every call?', 'Your reservation software: the trip is written straight in.', 'Your reservation software: the trip sheet is formatted for it.'],
  ['aic', 'Who dispatches the trip?', 'The trip is written straight into the software you already run, whether that is Limo Anywhere, FASTTRAK or SantaCruz.', 'The trip sheet is formatted for the software you already run, whether that is Limo Anywhere, FASTTRAK or SantaCruz.'],
  ['aic', 'What happens on day one, before the connection is set up?', 'Right after the call, the reservation is written straight into your reservation and dispatch software, and we text you the trip sheet, the recording and the transcript.', 'Right after the call, we text you the trip sheet, the recording and the transcript, formatted for your reservation and dispatch software.'],
  ['aic', 'Who assigns the car once the trip is booked?', 'The trip is written straight into your software.', 'The trip sheet is formatted for your software.'],
  ['aic', 'What do we go over on the FASTTRAK discovery call?', "That's how the trip gets written straight into FASTTRAK.", "That's how we scope the exact FASTTRAK workflow for your fleet."],
  ['aic', 'What part of dispatch does AI Chauffeur actually automate?', 'Right after the call, the reservation is written straight into your reservation and dispatch software, and we text you the trip sheet, the recording and the transcript.', 'Right after the call, we text you the trip sheet, the recording and the transcript, formatted for your reservation and dispatch software.'],
  ['ava', 'How does talk time work across multiple AI phone agents?', 'Quiet months stay low, and busier months simply reflect more answered calls and booked jobs, with a clean per-agent report every month.', 'Quiet months stay low, and busier months reflect more minutes on the phone, with a clean per-agent report every month.'],
  ['ava', 'How does live calendar booking work during a phone call?', 'locks in the appointment', 'books the appointment'],
  ['ava', 'How do Jobber contractors catch missed calls while working on a jobsite?', 'turns every ring into an organized Jobber request and instant owner text', 'turns every ring into an organized job request for your Jobber workflow and an instant owner text'],
  ['ai100x', 'How does the AI100X 5-second consented ad-lead callback work?', 'offers open times on your calendar', 'books an appointment on your calendar']
];
// whole answers replaced by a card's words (same brand, same question kept)
const REPLACE = [
  ['aic', 'How does AI Chauffeur work with Limo Anywhere?', 'aic-software-named'],
  ['aic', 'Does AI Chauffeur connect to Moovs?', 'aic-software-named'],
  ['ava', 'Does AVA work with ServiceTitan, Jobber, Housecall Pro, or FieldEdge?', 'fut-software']
];

// whole answers set by pair id (Shane's 11:04 PM CT Dec 22 brief: plain job terms, and honest that it is AI)
const JOB = 'the phone work a front-desk person, customer support rep, sales rep, or reservation agent handles — answering questions, checking your calendar or rate sheet, booking appointments, or running a Live Transfer to your team';
const JOB_AIC = 'the phone work a reservation agent, customer support rep, or sales rep handles — answering questions, checking your rate sheet, booking reservations, or running a Live Transfer to your team';
const SETA = [
  ['band-ava-how', 'It is an AI phone agent. It handles ' + JOB + '. It is built around how your business runs.'],
  ['band-ai100x-how', 'They are AI phone agents. They handle ' + JOB + ', at every location.'],
  ['band-aic-how', 'It is an AI phone agent. It handles ' + JOB_AIC + '. It is built around how your fleet runs.'],
  ['ava-is-ai', IS_AI],
  ['ai100x-is-ai', IS_AI],
  ['aic-is-ai', IS_AI],
  ['aic-bookrides', AIC_SOFTWARE],
  ['software', AIC_SOFTWARE],
  ['ava-software', null, 'fut-software'],
  ['tested', null, 'fut-c-testing']   // the short testing answer now explains the practice-call stress test
];
// The $250 consultation is for active clients only: its answer stays for people who ask for it by name, and never sits in a
// deck of starter or follow-up cards.
const CLIENT_ONLY = p => /\$250/.test(p.a);
// ids for older pairs an intent points at
const SETID = [['aic', 'Does it speak other languages?', 'aic-languages']];

const norm = s => String(s).toLowerCase().replace(/[^a-z0-9$]+/g, ' ').trim();
const cardById = Object.fromEntries(CARDS.map(c => [c.id, c]));
const log = [];
let pairs = B.pairs.filter(p => !cardById[p.id]); // drop an earlier run's cards, then add them fresh
// a card replaces an older pair that asks the very same question for the same brand
for (const c of CARDS) {
  const before = pairs.length;
  pairs = pairs.filter(p => !(p.b === c.b && norm(p.q) === norm(c.q)));
  if (pairs.length !== before) log.push('replaced older pair: [' + c.b + '] ' + c.q);
}
for (const [b, q, from, to] of SWAPS) {
  const p = pairs.find(x => x.b === b && x.q === q);
  if (!p) throw new Error('swap target missing: [' + b + '] ' + q);
  if (p.a.includes(from)) { p.a = p.a.replace(from, to).replace(/\s{2,}/g, ' ').trim(); log.push('repaired: [' + b + '] ' + q); }
  else if (to && !p.a.includes(to)) throw new Error('swap text missing: [' + b + '] ' + q);
}
for (const [b, q, id] of REPLACE) {
  const p = pairs.find(x => x.b === b && x.q === q);
  if (!p) throw new Error('replace target missing: [' + b + '] ' + q);
  if (p.a !== cardById[id].a) { p.a = cardById[id].a; log.push('replaced answer: [' + b + '] ' + q); }
}
for (const [id, text, from] of SETA) {
  const p = pairs.find(x => x.id === id);
  if (!p) throw new Error('pair id missing: ' + id);
  const t = text || cardById[from].a;
  if (p.a !== t) { p.a = t; log.push('set answer: ' + id); }
}
for (const [b, q, id] of SETID) {
  const p = pairs.find(x => x.b === b && x.q === q);
  if (!p) throw new Error('id target missing: [' + b + '] ' + q);
  if (p.id !== id) { p.id = id; log.push('named: [' + b + '] ' + q); }
}
for (const p of pairs) if (CLIENT_ONLY(p) && p.core) { delete p.core; log.push('client-only card taken out of the decks: [' + p.b + '] ' + p.id); }
const words = s => s.trim().split(/\s+/).length;
for (const c of CARDS.filter(c => c.id.startsWith('fut-') || c.set)) {
  const n = words(c.a);
  if (n < 40 || n > 75) throw new Error(c.id + ' is ' + n + ' words (40 to 75 wanted)');
}
pairs = pairs.concat(CARDS.map(c => Object.assign({ b: c.b, q: c.q, a: c.a, src: 'future-2026-12-22', k: (c.tags || []).join(' '), id: c.id, core: true },
  c.set !== undefined ? { set: c.set } : {}, c.tags ? { tags: c.tags } : {})));

const json = o => JSON.stringify(o, null, 1) + '\n';
const OUT = { v: '2026-12-23-future', n: pairs.length, note: 'Repaired answer set with the Future of AI cards, the intent list and the no-match line. Built by tools/future-brain-build.mjs. Preview copies are made from this file.',
  fallback: FALLBACK, intents: INTENTS, pairs };
const setsOf = b => DEAL[b].map(r => r.split(' ').map(k => {
  const p = pairs.find(x => x.b === b && x.id === 'fut-' + k); if (!p) throw new Error(b + ' has no question fut-' + k);
  if (/\$|dashboard|demo/i.test(p.q)) throw new Error('not a starter: ' + p.q);
  return { id: p.id, q: p.q, tags: p.tags || [] }; }));
const hash = crypto.createHash('sha256').update(JSON.stringify([pairs, INTENTS, FALLBACK])).digest('hex').slice(0, 12);
OUT.hash = hash;
const dataJs = brands => '/* future-data.js · made by tools/future-brain-build.mjs. Do not edit by hand. */\nwindow.futureData = ' +
  JSON.stringify(Object.assign({ v: hash }, Object.fromEntries(brands.map(b => [b, Object.assign({}, WORDS, SITE[b], { sets: setsOf(b) })])))) + ';\n';
const targets = [[SRC, json(OUT)], [path.join(ROOT, 'assets/ask-band/brain.json'), json(OUT)], [path.join(ROOT, 'ai100x/assets/ask-band/brain.json'), json(OUT)],
  [path.join(ROOT, 'assets/ask-band/future-data.js'), dataJs(['ava', 'ai100x'])], [path.join(ROOT, 'ai100x/assets/ask-band/future-data.js'), dataJs(['ava', 'ai100x'])]];
if (AIC) {
  const aic = Object.assign({}, OUT, { n: 0, fallback: { aic: FALLBACK.aic },
    intents: INTENTS.filter(i => i.b.includes('aic')).map(i => Object.assign({ cat: i.cat, b: ['aic'], to: { aic: i.to.aic }, rx: i.rx }, i.not ? { not: i.not } : {})),
    pairs: pairs.filter(p => p.b === 'aic') });
  aic.n = aic.pairs.length;
  targets.push([path.join(AIC, 'assets/ask-band/brain.json'), json(aic)], [path.join(AIC, 'assets/ask-band/future-data.js'), dataJs(['aic'])]);
}
// an intent that points at a missing card would be skipped in silence: stop the build instead
for (const it of INTENTS) for (const b of it.b) if (!pairs.some(p => p.id === it.to[b])) throw new Error(it.cat + ' points at a missing card: ' + b + ' ' + it.to[b]);
// the hand-written console files are the same in all three folders
for (const f of ['future-console.css', 'future-console.js', 'future-match.js']) {
  const src = fs.readFileSync(path.join(ROOT, 'assets/ask-band', f), 'utf8');
  targets.push([path.join(ROOT, 'ai100x/assets/ask-band', f), src]); if (AIC) targets.push([path.join(AIC, 'assets/ask-band', f), src]);
}
for (const [file, next] of targets) {
  const had = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  console.log((had === next ? 'same     ' : WRITE ? 'written  ' : 'would write ') + path.relative(ROOT, file));
  if (WRITE && had !== next) fs.writeFileSync(file, next);
}
log.forEach(l => console.log('  ' + l));
console.log('answer set ' + OUT.v + ' · hash ' + hash);
console.log('cards ' + CARDS.length + ' · intents ' + INTENTS.length + ' · pairs ' + pairs.length);
