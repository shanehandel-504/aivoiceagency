// future-brain-build.mjs · Dec 22 2026 · the one place the "Future of AI" answer repairs are written.
// It edits the canonical answer set (api/_ask/brain-band.json) and then copies it to every preview brain.json,
// so the three previews can never drift from the source.
//
//   node tools/future-brain-build.mjs                 check only: prints what would change
//   node tools/future-brain-build.mjs --write         write the canonical set and the two previews in this repo
//   node tools/future-brain-build.mjs --write --aic ../aichauffeur    also write the AI Chauffeur preview copy
//
// It sends nothing and calls nothing. Safe to run again: the same input gives the same files.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WRITE = process.argv.includes('--write');
const aicArg = process.argv.indexOf('--aic');
const AIC = aicArg > -1 ? path.resolve(process.argv[aicArg + 1]) : null;
const SRC = path.join(ROOT, 'api/_ask/brain-band.json');
const B = JSON.parse(fs.readFileSync(SRC, 'utf8'));

const CUSTOM = 'Custom build · scoped on your call';
const OFFER = '$497/month + talk time. 100% Done-For-You. Month to month. Keep your existing phone number. One-time setup is scoped on your Discovery Call, and talk time is simply the minutes your agent spends on calls.';
const CONSENT = 'No. If you do not check the consent box or ask for a callback or text, we do not call or text you from that form. You can ask questions right here or book a Discovery Call whenever you choose.';

// ---- the cards. set: which starter set a card opens in (1 to 3). tags: used to deal related follow-up cards.
const CARDS = [
  { id: 'fut-webchat', b: 'ava', set: 1, tags: ['web', 'channels'], q: 'How do I get this chat box and tap-to-talk on my website?',
    a: 'Clients on the $497/month + talk time shared AVA phone brain can add this exact Website Chat Box and browser Tap-to-Talk. It is a ' + CUSTOM + '. Your website visitors get instant answers and voice help from the same company brain that answers your phones. Book your Discovery Call and we map it for your site.' },
  { id: 'fut-one-brain', b: 'ava', set: 1, tags: ['channels', 'social', 'email'], q: 'Can one AVA brain answer my phones, emails, and social DMs?',
    a: 'Yes. One shared AVA brain answers your phones on $497/month + talk time. The same brain can also power your website chat, texts, email replies and social messages. Each added channel is a ' + CUSTOM + '. Every channel uses your approved facts, hours and prices, so customers get one clear answer everywhere.' },
  { id: 'fut-offer', b: 'ava', set: 1, tags: ['price'], q: 'How does $497/month + talk time work?',
    a: OFFER + ' Talk time works like an electric meter. Quiet months stay small.' },
  { id: 'fut-keep-number', b: 'ava', set: 1, tags: ['price', 'setup'], q: 'Can I keep my existing business phone number?',
    a: 'Yes. You keep your existing phone number. It stays yours and stays with your phone company. You forward calls to AVA with one setting. Forward every call, only the busy times, or only nights and weekends. You can switch the forward off any time.' },
  { id: 'fut-live-transfer', b: 'ava', set: 2, tags: ['team', 'calls'], q: 'What happens when a caller needs a real person on my team?',
    a: 'AVA runs a Live Transfer to your team. Level 1 · Instant Live Transfer sends the caller straight through. Level 2 · Live Transfer With a 10-Second Heads-Up tells your team who is calling and why first. Level 3 · Smart AI Live Transfer reads the whole call and gives your team a heads-up made for that caller.' },
  { id: 'fut-calendar', b: 'ava', set: 2, tags: ['calls', 'software'], q: 'How does AVA book appointments on my calendar?',
    a: 'While your caller is on the phone, AVA checks your open calendar times. It confirms the address is in your service area. Then it books the appointment and sends your team a text and email recap. It works with Google Calendar. We scope any other software connection on your Discovery Call.' },
  { id: 'fut-software', b: 'ava', set: 2, tags: ['software'], q: 'Does it connect with software like Jobber or ServiceTitan?',
    a: 'We review how your shop uses Jobber, ServiceTitan, or Housecall Pro on your Discovery Call and scope the exact connection that fits. Right out of the box, AVA captures every job detail, books open calendar times, and sends your team the summary and recording.' },
  { id: 'fut-social-email', b: 'ava', set: 2, tags: ['social', 'email', 'channels'], q: 'How do social media and email replies follow my rules?',
    a: 'Every reply comes from the facts you approve: your hours, prices, policies and booking links. On social pages, AVA answers customer messages and honors opt-outs. On email, it drafts or answers routine questions. Custom or high-ticket requests go straight to you or your team. Both are a ' + CUSTOM + '.' },
  { id: 'fut-testing', b: 'ava', set: 3, tags: ['setup', 'calls'], q: 'How do you test my AI phone agent before launch?',
    a: 'We build around your real calls, your hours, your service area and your prices. Then we stress-test it with practice calls before one real customer hears it. We test background noise, accents, interruptions, booking and Live Transfers. We tune what we find. You call it yourself last, and it goes live on your word.' },
  { id: 'fut-after', b: 'ava', set: 3, tags: ['calls', 'web', 'team'], q: 'What do I receive after every call or website chat?',
    a: 'After every phone call, AVA sends a custom text and a short 3-line summary email with the call recording and key points. Website chat answers come from the same company brain. Phone, text and web stay on one brain, so your team and your customers always get the same facts.' },
  { id: 'fut-multi', b: 'ava', set: 3, tags: ['price', 'locations'], q: 'Can one $497/month brain run multiple locations?',
    a: 'Yes. One $497/month + talk time plan runs your shared company brain. It can power up to 10 specialist AI phone agents across your locations. Each store keeps its local phone number. Each added agent has a one-time setup scoped on your call. All agents share one talk-time meter, with a report every month.' },
  { id: 'fut-dash', b: 'ava', set: 3, tags: ['team', 'price'], q: 'What is in the free Basic Dashboard vs. custom dashboards?',
    a: 'Your Basic Dashboard is included free with $497/month + talk time. It shows every call, recording, transcript, booked job and your talk-time total. Office & Department Dashboards and the Pro Executive Command Dashboard add team and owner views. Each one is a ' + CUSTOM + '.' },
  // two more channel cards: dealt as follow-ups, and matched when a visitor types the question
  { id: 'fut-social', b: 'ava', set: 0, tags: ['social', 'channels'], q: 'Can AVA reply to my Facebook and Instagram messages?',
    a: 'Yes. AVA can connect to your business Facebook and Instagram pages as a ' + CUSTOM + '. It replies to customer messages and comments with your approved facts, hours and booking links. It honors opt-outs automatically. Anything outside your approved facts goes to your team.' },
  { id: 'fut-email', b: 'ava', set: 0, tags: ['email', 'channels'], q: 'Can AVA answer my customer emails?',
    a: 'Yes. The shared AVA brain can draft or answer routine customer emails around your approved policies. It is a ' + CUSTOM + '. Custom or high-ticket requests get flagged for you or your team. You choose which emails it answers and which ones it only drafts for your review.' },
  // consent: one card per brand, the same words
  { id: 'consent-no-ava', b: 'ava', q: 'What happens if I leave the callback consent box unchecked?', a: CONSENT },
  { id: 'consent-no-ai100x', b: 'ai100x', q: 'What happens if I leave the callback consent box unchecked?', a: CONSENT },
  { id: 'consent-no-aic', b: 'aic', q: 'What happens if I leave the callback consent box unchecked?', a: CONSENT },
  // AI100X
  { id: 'ai100x-callback', b: 'ai100x', q: 'How does the 5-second callback work?',
    a: 'When a lead checks the consent box on your form or ad and asks for a call, AI100X calls them in about 5 seconds. It says up front that it is an automated AI phone agent. It answers questions, offers your open calendar times, or runs a Live Transfer to your team. Leads who do not ask for a call are not called.' },
  // AI Chauffeur
  { id: 'aic-software-named', b: 'aic', q: 'Do you book directly in Limo Anywhere?',
    a: 'AI Chauffeur captures every trip detail, quotes from your approved rate sheet, and formats the trip sheet for your reservation and dispatch software, including Limo Anywhere. We scope your exact software workflow on your Discovery Call.' },
  { id: 'aic-dispatch-out', b: 'aic', q: "What happens if dispatch doesn't pick up?",
    a: "AI Chauffeur captures the request and follows your company's rules for reaching the right person on your dispatch team, including Level 1, Level 2, or Level 3 Live Transfer or instant team texts." },
  { id: 'aic-vehicle-change', b: 'aic', q: 'Can you change a mini coach to a 12-passenger van?',
    a: 'AI Chauffeur records the vehicle-change request and checks your approved vehicle capacity and rate rules. Anything outside your preset rules goes straight to your dispatch team for review.' },
  { id: 'aic-mileage-rules', b: 'aic', q: 'How do you handle circular miles?',
    a: 'Your company sets the mileage rules. AI Chauffeur follows the exact rate sheet and garage-to-garage or point-to-point rules you approve — never its own guess.' },
  { id: 'aic-offer', b: 'aic', q: 'How does $497/month + talk time work?', a: OFFER }
];

// ---- intents: checked before any scoring. First match wins. rx are plain regular expressions, case ignored.
const INTENTS = [
  { cat: 'consent_negation', b: ['ava', 'ai100x', 'aic'], to: { ava: 'consent-no-ava', ai100x: 'consent-no-ai100x', aic: 'consent-no-aic' },
    rx: ["\\b(un-?checked|un-?ticked|not checked|not ticked|n.?t check|n.?t tick|without (checking|ticking))\\b",
      "\\b(leave|left|skip|skipped)\\b.{0,40}\\b(consent|box)\\b.{0,20}\\b(blank|empty|off|open)\\b",
      "\\b(do not|don.?t|did not|didn.?t|never|no|not)\\b.{0,24}\\b(consent|agree|opt(ed)? in)\\b",
      "\\b(do not|don.?t|never|stop|no)\\b.{0,12}\\b(call|text|contact|phone|message)(ing)?\\b.{0,8}\\b(me|us|my)\\b",
      "\\b(do not|don.?t|never|no|stop)\\b.{0,24}\\b(calls?|callbacks?|texts?|messages?)\\b.{0,14}\\b(from you|from your|please|at all|ever)\\b",
      "\\b(no|without)\\b.{0,6}\\bconsent\\b",
      "\\b(do not|don.?t|never)\\b.{0,12}\\bwant\\b.{0,24}\\b(calls?|callbacks?|texts?|contacted|called|texted)\\b"] },
  { cat: 'getting_started', b: ['ava', 'ai100x', 'aic'], to: { ava: 'ava-start', ai100x: 'ava-start', aic: 'band-aic-start' },
    rx: ["\\bhow\\b.{0,12}\\b(do|can|would|should)\\b.{0,6}\\b(i|we)\\b.{0,12}\\b(book|start|begin|sign ?up|get started|get going|get this)\\b", "^\\s*(get started|sign ?up|book( a| my)? call)\\s*[?.!]*$"] },
  { cat: 'software_named', b: ['ava', 'ai100x'], to: { ava: 'fut-software', ai100x: 'fut-software' },
    rx: ["\\b(jobber|service ?titan|housecall ?pro|house ?call ?pro|field ?edge)\\b"] },
  { cat: 'software_named', b: ['aic'], to: { aic: 'aic-software-named' },
    rx: ["\\blimo ?anywhere\\b", "\\bbook(s|ing)?\\b.{0,12}\\b(directly|straight|right)\\b.{0,8}\\b(in|into)\\b"] },
  { cat: 'vehicle_change', b: ['aic'], to: { aic: 'aic-vehicle-change' },
    rx: ["\\b(change|swap|switch|upgrade|downgrade|move)\\b.{0,60}\\b(van|coach|sprinter|suv|sedan|vehicle|bus|limo|car)\\b"] },
  { cat: 'mileage_rules', b: ['aic'], to: { aic: 'aic-mileage-rules' },
    rx: ["\\bcircular\\b", "\\bgarage[- ]to[- ]garage\\b", "\\bdead ?head", "\\bmileage rules?\\b"] },
  { cat: 'live_transfer', b: ['aic'], to: { aic: 'aic-dispatch-out' },
    rx: ["\\bdispatch\\w*\\b.{0,40}\\b(does ?n.?t|do ?n.?t|is ?n.?t|not|no answer|unavailable|busy|away|closed)\\b",
      "\\b(nobody|no one)\\b.{0,30}\\b(dispatch|office|pick|answer)"] },
  { cat: 'live_transfer', b: ['ava', 'ai100x'], to: { ava: 'fut-live-transfer', ai100x: 'fut-live-transfer' },
    rx: ["\\b(real|live|actual)\\b.{0,6}\\b(person|human|people)\\b", "\\b(speak|talk)\\b.{0,8}\\b(to|with)\\b.{0,8}\\b(a person|someone|a human|my team|staff)\\b"] },
  { cat: 'pricing', b: ['ai100x'], to: { ai100x: 'ai100x-callback' },
    rx: ["\\b(5|five)[- ]second\\b", "\\bcall ?backs?\\b.{0,30}\\b(work|happen|fast|quick)"] },
  { cat: 'ecosystem_channels', b: ['ava', 'ai100x'], to: { ava: 'fut-one-brain', ai100x: 'fut-one-brain' },
    rx: ["\\b(phones?|calls?)\\b.{0,40}\\bemails?\\b.{0,40}\\b(social|dms?)\\b"] },
  { cat: 'ecosystem_channels', b: ['ava', 'ai100x'], to: { ava: 'fut-social-email', ai100x: 'fut-social-email' },
    rx: ["\\bsocial\\b.{0,40}\\bemails?\\b", "\\bemails?\\b.{0,40}\\bsocial\\b"] },
  { cat: 'ecosystem_channels', b: ['ava', 'ai100x'], to: { ava: 'fut-webchat', ai100x: 'fut-webchat' },
    rx: ["\\b(chat ?box|website chat|web ?chat|chat widget|tap[- ]to[- ]talk)\\b.{0,60}\\b(my|our|website|site|get|add|put)\\b", "\\b(get|add|put)\\b.{0,40}\\b(chat ?box|website chat|web ?chat|tap[- ]to[- ]talk)\\b"] },
  { cat: 'ecosystem_channels', b: ['ava', 'ai100x'], to: { ava: 'fut-social', ai100x: 'fut-social' },
    rx: ["\\b(facebook|instagram|social media|social)\\b", "\\bdms?\\b"] },
  { cat: 'ecosystem_channels', b: ['ava', 'ai100x'], to: { ava: 'fut-email', ai100x: 'fut-email' },
    rx: ["\\b(answer|reply|replies|respond|draft|write)\\b.{0,30}\\bemails?\\b", "\\bemails?\\b.{0,20}\\b(replies|reply|answers?|drafts?)\\b"] },
  { cat: 'pricing', b: ['ava', 'ai100x', 'aic'], to: { ava: 'fut-offer', ai100x: 'fut-offer', aic: 'aic-offer' },
    rx: ["\\$ ?497\\b.{0,40}\\b(work|works|mean|means|include|includes|cover|covers)\\b", "^(how much\\b|what does (it|this|that) cost|what is the price|what.?s the price|what (is|are) (your|the) pric)"] }
];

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
  ['aic', 'Who assigns the car once the trip is in my software?', 'The trip is written straight into your software.', 'The trip sheet is formatted for your software.'],
  ['aic', 'What do we go over on the FASTTRAK discovery call?', "That's how the trip gets written straight into FASTTRAK.", "That's how we scope the exact FASTTRAK workflow for your fleet."],
  ['aic', 'What part of dispatch does AI Chauffeur actually automate?', 'Right after the call, the reservation is written straight into your reservation and dispatch software, and we text you the trip sheet, the recording and the transcript.', 'Right after the call, we text you the trip sheet, the recording and the transcript, formatted for your reservation and dispatch software.'],
  ['ava', 'How does talk time work across multiple AI phone agents?', 'Quiet months stay low, and busier months simply reflect more answered calls and booked jobs, with a clean per-agent report every month.', 'Quiet months stay low, and busier months reflect more minutes on the phone, with a clean per-agent report every month.'],
  ['ava', 'How does live calendar booking work during a phone call?', 'locks in the appointment', 'books the appointment'],
  ['ava', 'How do Jobber contractors catch missed calls while working on a jobsite?', 'turns every ring into an organized Jobber request and instant owner text', 'turns every ring into an organized job request for your Jobber workflow and an instant owner text'],
  ['ai100x', 'How does the AI100X 5-second consented ad-lead callback work?', 'It qualifies their project, locks an appointment onto your calendar, or connects them to your closer', 'It qualifies their project, offers open times on your calendar, or connects them to your closer']
];
// whole answers replaced by a card's words (same brand, same question kept)
const REPLACE = [
  ['aic', 'How does AI Chauffeur work with Limo Anywhere?', 'aic-software-named'],
  ['ava', 'Does AVA work with ServiceTitan, Jobber, Housecall Pro, or FieldEdge?', 'fut-software']
];

// whole answers set by pair id (Shane's 11:04 PM CT Dec 22 brief: plain job terms, and honest that it is AI)
const JOB = 'the phone work a front-desk person, customer support rep, sales rep, or reservation agent handles — answering questions, checking your calendar or rate sheet, booking appointments, or running a Live Transfer to your team';
const JOB_AIC = 'the phone work a reservation agent, customer support rep, or sales rep handles — answering questions, checking your rate sheet, booking reservations, or running a Live Transfer to your team';
const SETA = [
  ['band-ava-how', 'It is an AI phone agent. It handles ' + JOB + '. It is built around how your business runs.'],
  ['band-ai100x-how', 'They are AI phone agents. They handle ' + JOB + ', at every location.'],
  ['band-aic-how', 'It is an AI phone agent. It handles ' + JOB_AIC + '. It is built around how your fleet runs.'],
  ['ava-is-ai', 'Yes, it is AI. You are chatting with an AI helper right now. On the phone, AVA handles ' + JOB + '.'],
  ['ai100x-is-ai', 'Yes, it is AI. You are chatting with an AI helper right now. On the phone, your AI phone agents handle ' + JOB + '.'],
  ['aic-is-ai', 'Yes, it is AI. You are chatting with an AI helper right now. On the phone, AI Chauffeur handles ' + JOB_AIC + '.'],
  ['ava-software', null, 'fut-software']
];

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
const words = s => s.trim().split(/\s+/).length;
for (const c of CARDS.filter(c => c.id.startsWith('fut-'))) {
  const n = words(c.a);
  if (n < 40 || n > 75) throw new Error(c.id + ' is ' + n + ' words (40 to 75 wanted)');
}
pairs = pairs.concat(CARDS.map(c => Object.assign({ b: c.b, q: c.q, a: c.a, src: 'future-2026-12-22', k: (c.tags || []).join(' '), id: c.id, core: true },
  c.set !== undefined ? { set: c.set } : {}, c.tags ? { tags: c.tags } : {})));

const OUT = { v: '2026-12-22-future', n: pairs.length, note: 'Repaired answer set with the Future of AI cards, the intent list and the no-match line. Built by tools/future-brain-build.mjs. Preview copies are made from this file.',
  fallback: FALLBACK, intents: INTENTS, pairs };
const json = o => JSON.stringify(o, null, 1) + '\n';
const targets = [[SRC, OUT], [path.join(ROOT, 'preview-ask-box/brain.json'), OUT], [path.join(ROOT, 'ai100x/preview-ask-box/brain.json'), OUT]];
if (AIC) {
  const aic = Object.assign({}, OUT, { n: 0, fallback: { aic: FALLBACK.aic },
    intents: INTENTS.filter(i => i.b.includes('aic')).map(i => ({ cat: i.cat, b: ['aic'], to: { aic: i.to.aic }, rx: i.rx })),
    pairs: pairs.filter(p => p.b === 'aic') });
  aic.n = aic.pairs.length;
  targets.push([path.join(AIC, 'preview-ask-box/brain.json'), aic]);
}
for (const [file, data] of targets) {
  const next = json(data), had = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  console.log((had === next ? 'same     ' : WRITE ? 'written  ' : 'would write ') + path.relative(ROOT, file) + ' · ' + data.pairs.length + ' pairs');
  if (WRITE && had !== next) fs.writeFileSync(file, next);
}
log.forEach(l => console.log('  ' + l));
console.log('cards ' + CARDS.length + ' · intents ' + INTENTS.length + ' · pairs ' + pairs.length);
