#!/usr/bin/env node
/* living-box-build.mjs · makes the hidden living Ask box previews from the live pages (Dec 24 2026).
   Reads the live files and writes noindex copies. It never writes to a live page. Every swap must match the exact number of times it
   expects, so a change on a live page stops the build instead of making a half-right copy.
   node tools/living-brain-build.mjs --write --aic <aichauffeur folder>      first: the answer set
   node tools/living-box-build.mjs --aic <aichauffeur folder>                then: the pages
   Routes: /preview-living-box/ on all three sites, plus shane, plumber, milwaukee and calculator (AVA) and future-of-ai (AI100X). */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const at = process.argv.indexOf('--aic'), AIC = at > 0 ? path.resolve(process.argv[at + 1]) : '';
const DIR = 'preview-living-box';
const PRICEY = /\$\s?497|\$\s?250|\b497\b|custom build|scoped on (your|a)\b[^.]{0,20}\bcall|one-time setup|included free|\bfree Basic Dashboard/i;      // same list as tools/living-brain-build.mjs
const read = f => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const write = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); console.log('written', path.relative(ROOT, f)); };
const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/* swap by exact text; a function replacement keeps "$" as it is */
function swap(html, from, to, n = 1) {
  const got = html.split(from).length - 1;
  if (got !== n) throw new Error(`expected ${n}, found ${got}: ${String(from).slice(0, 110)}`);
  return html.split(from).join(to);
}
function cut(html, a, b, to) {                                   /* from the first a to the next b, both included */
  const i = html.indexOf(a), j = html.indexOf(b, i + a.length);
  if (i < 0 || j < 0 || html.indexOf(a, i + a.length) > -1 && html.indexOf(a, i + a.length) < j) throw new Error('cut: ' + a.slice(0, 90));
  return html.slice(0, i) + to + html.slice(j + b.length);
}
const slim = (brand, line, q, cls = '') => `<a class="lv-slim${cls ? ' ' + cls : ''}" href="#ask-band" data-ask-slim data-brand="${brand}" data-q="${esc(q)}" data-event="ask_slim_open"><span data-nosnippet>${line}</span><b>Ask</b></a>`;

const shared = ['living.js', 'living.css', 'lines.js'];
const V = crypto.createHash('sha1').update(shared.map(f => read(path.join(ROOT, DIR, f))).join('') + read(path.join(ROOT, DIR, 'brain.json'))).digest('hex').slice(0, 10);
const band = (brand, page, price) => `<!-- living-box:start --><link rel="stylesheet" href="/assets/ask-band/future-console.css"><link rel="stylesheet" href="/${DIR}/living.css?v=${V}"><section class="askband future-band living" data-nosnippet id="ask-band" data-living-band data-brand="${brand}" data-page="${page}" data-brain="/${DIR}/brain.json?v=${V}" data-price="${price}"></section><script src="/assets/ask-band/future-data.js" defer></script><script src="/assets/ask-band/future-match.js" defer></script><script src="/${DIR}/lines.js?v=${V}" defer></script><script src="/${DIR}/living.js?v=${V}" defer></script><!-- living-box:end -->`;
const putBand = (h, brand, page, price) => cut(h, '<!-- ask-band:start -->', '<!-- ask-band:end -->', band(brand, page, price));

/* title and H1 stay word for word. A preview carries no canonical, no share card, no schema and no visit counter. */
function hide(h) {
  h = h.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\n?/g, '')
    .replace(/<link rel="(canonical|alternate)"[^>]*>\n?/g, '').replace(/<meta (property="(og|article):|name="(twitter:|robots|googlebot))[^>]*>\n?/g, '')
    .replace(/<script[^>]*src="[^"]*(tracking|visit-pulse|aic-track|aic-ads-config|_vercel\/insights\/script)[^"]*"[^>]*><\/script>\n?/g, '')
    .replace(/<script>window\.va=window\.va[^<]*<\/script>\n?/g, '');
  return h.replace(/<head>/, () => '<head>\n<meta name="robots" content="noindex, nofollow, noarchive">');
}
/* The price in the page's data sits only where the price card can be seen. Every other preview carries no offer and no price question in its data. */
const NAMES = { ava: ['AI Voice Agency', 'https://aivoiceagency.ai/'], ai100x: ['AI100X', 'https://ai100x.ai/'], aic: ['AI Chauffeur', 'https://aichauffeur.ai/'] };
const offerData = (h, brand) => h.replace('</head>', () => '<script type="application/ld+json">' + JSON.stringify({ '@context': 'https://schema.org', '@type': 'Service', name: 'AI phone agent', provider: { '@type': 'Organization', name: NAMES[brand][0], url: NAMES[brand][1] },
  offers: { '@type': 'Offer', price: '497.00', priceCurrency: 'USD', description: '$497/month + talk time', url: NAMES[brand][1] + '#start' } }) + '</script>\n</head>');
/* the promises in plain, true words: who gets a call, which calendar, who gets the urgent ones. [page name, live words, preview words] */
const SCOPE = [
  ['AVA home', 'Books the job. Urgent callers get a Live Transfer.', 'Books the job when connected to your approved calendar. Routes urgent calls to your team.'],
  ['AVA home', 'AVA answers on ring one, books the job and sends urgent callers by Live Transfer.', 'AVA answers on ring one, books the job when connected to your approved calendar, and routes urgent calls to your team.'],
  ['AVA home', 'Calls new website quote forms in seconds. Books jobs right onto your calendar.', 'Calls new leads who asked for a call. Books jobs when connected to your approved calendar.'],
  ['AI100X home', 'Four ways to call new leads and answer every location.', 'Four ways to call new leads who asked for a call, and answer every location.'],
  ['AI100X home', '<th scope="row">First call to a new lead</th>', '<th scope="row">First call to a lead who asked for one</th>'],
  ['Plumber page', 'A slow drip gets a visit on your calendar.', 'A slow drip gets a visit when connected to your approved calendar.'],
  ['Milwaukee page', 'books the job and passes along urgent calls.', 'books the job and routes urgent calls to your team.']
];
/* what a visitor can read */
const seen = h => h.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<head>[\s\S]*?<\/head>/, ' ').replace(/<(script|style|noscript)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const bad = [];
function check(name, before, after, card) {
  const t = h => (h.match(/<title>([\s\S]*?)<\/title>/) || [])[1], h1 = h => (h.match(/<h1[\s\S]*?<\/h1>/) || [])[0];
  if (t(before) !== t(after)) bad.push(name + ': title changed');
  if (h1(before) !== h1(after)) bad.push(name + ': H1 changed');
  let rest = after, inCard = 0;
  if (card) {
    const i = after.indexOf(card), j = after.indexOf('</section>', i);
    if (i < 0 || after.indexOf(card, i + 5) > -1) bad.push(name + ': the one price card is missing or doubled');
    inCard = (seen(after.slice(i, j)).match(new RegExp(PRICEY.source, 'gi')) || []).length;
    rest = after.slice(0, i) + after.slice(j);
  }
  const left = seen(rest).match(new RegExp('.{0,50}(' + PRICEY.source + ').{0,40}', 'gi')) || [];
  if (left.length) bad.push(name + ': price left outside the card: ' + left.join(' | '));
  if (/[“"]?\bdata-h="[^"]*\$497/.test(after)) bad.push(name + ': price in a table label');
  if (!/noindex, nofollow, noarchive/.test(after) || /rel="canonical"|tracking\.js/.test(after)) bad.push(name + ': preview head is not clean');
  if ((after.match(/ld\+json/g) || []).length !== (card ? 1 : 0) || (after.match(/"@type":"Offer"/g) || []).length !== (card ? 1 : 0)) bad.push(name + ': offer data and price card do not match');
  if (/id="ask-band"/.test(after) && !/<section class="askband[^>]*data-nosnippet/.test(after)) bad.push(name + ': the Ask box is not marked data-nosnippet');
  console.log(name.padEnd(28), 'slim boxes', (after.match(/data-ask-slim/g) || []).length, '· price words before', (seen(before).match(new RegExp(PRICEY.source, 'gi')) || []).length, '· after', left.length, card ? '+ ' + inCard + ' in the one card' : '');
}

/* ---------- the three homepages ---------- */
const COL = '100% Done-For-You Stress-Tested Operator Build ($497/month + talk time)', COLNEW = '100% Done-For-You Build';
const OFFER = '<p class="offer"><b>$497/month + talk time</b> · 100% Done-For-You · Month to month · Keep your existing phone number · System Dashboard included · Custom company &amp; department dashboards available</p>';
const SHORT = ' $497/month + talk time · 100% Done-For-You · Month to month · Keep your existing phone number · System Dashboard included · Custom company &amp; department dashboards available.';
function bars(h, list) { for (const [open, line, q] of list) h = swap(h, open, open.slice(0, -1) + ` data-bar="${esc(line)}" data-bar-q="${esc(q)}">`); return h; }
function home(src, brand, hero, more) {
  let h = read(src); const before = h;
  h = swap(h, OFFER, slim(brand, hero[0], hero[1]));
  h = swap(h, SHORT, '');
  const rows = h.split('data-h="' + COL + '"').length - 1;
  h = swap(h, '<th scope="col">' + COL + '</th>', '<th scope="col">' + COLNEW + '</th>');
  h = swap(h, 'data-h="' + COL + '"', 'data-h="' + COLNEW + '"', rows);
  h = cut(h, '<tr><th scope="row">What you pay</th>', '</tr>\n', '');
  h = more(h);
  h = putBand(h, brand, 'home', '#start');
  h = hide(h);
  return [before, h];
}
const ava = home(path.join(ROOT, 'index.html'), 'ava', ['I answer your phone and book the job. Ask me how.', 'How do you book a job on the call?'], h => {
  h = swap(h, '<span class="tier">Included with $497/month + talk time</span>', '');
  h = swap(h, '<span class="tier">Custom build · scoped on your call</span>', '', 2);
  h = swap(h, 'Custom software connections are scoped on your Discovery Call.', 'We plan custom software connections on your Discovery Call.');
  return bars(h, [['<section class="band cb t-obsidian split" id="calls">', 'Heard a call? Ask me how I would answer yours.', 'How would you answer calls for my company?'],
    ['<section class="band cb t-stone" id="how">', 'Want to know how this works? Ask me.', 'What happens on a call, step by step?'],
    ['<section class="band cb t-obsidian closer" id="start">', 'Ask me how we get you started.', 'How fast can you be on my phones?']]);
});
const x = home(path.join(ROOT, 'ai100x/index.html'), 'ai100x', ['I answer for every location, in its own name. Ask me how.', 'How do you answer for each location?'], h => {
  h = swap(h, '<p>One $497/month base runs the shared company brain. It can power up to 10 specialist phone setups on one talk time meter.</p>', slim('ai100x', 'One shared brain runs every setter. Want to see how that works for your stores?', 'How does one shared brain run all my stores?'));
  h = swap(h, '<h4>System Dashboard</h4><p>Included with $497/month + talk time</p>', '<h4>System Dashboard</h4><p>Every location’s calls on one screen.</p>');
  h = swap(h, '<h4>Office &amp; Department Dashboards</h4><p>Custom build · scoped on your call</p>', '<h4>Office &amp; Department Dashboards</h4><p>A screen for each office, crew or department.</p>');
  h = swap(h, '<h4>Pro Executive Command Dashboard</h4><p>Custom build · scoped on your call</p>', '<h4>Pro Executive Command Dashboard</h4><p>The whole company in one owner view.</p>');
  h = swap(h, '<h4>$497/month + talk time</h4>', '<h4>One shared AI phone room</h4>');
  h = swap(h, '<li>One service fee for the whole company</li>', '<li>One shared brain for the whole company</li>');
  /* how talk time works: out of the page, into the one price card */
  const i = h.indexOf('<div><h3>How does shared talk time work?</h3>'), j = h.indexOf('</div>', i) + 6, faq = h.slice(i, j);
  if (i < 0 || !/\$497/.test(faq)) throw new Error('shared meter question not found');
  h = h.slice(0, i) + h.slice(j);
  h = swap(h, '<details name="start"><summary>What You Get</summary>', '<details name="start"><summary>How Talk Time Works</summary>\n<div class="tm-drawer" id="d-talk"><div class="faq">' + faq + '</div></div>\n</details>\n<details name="start"><summary>What You Get</summary>');
  return bars(h, [['<section class="band cb t-navy split" id="calls">', 'Heard a call? Ask me how I would answer yours.', 'How would you answer calls for my stores?'],
    ['<section class="band cb t-mist" id="how">', 'Want to know how this works? Ask me.', 'How do you pick the right location for a caller?'],
    ['<section class="band cb t-noir closer" id="start">', 'Ask me how we get you started.', 'How do we get started?']]);
});
const pages = [[ROOT, `${DIR}/index.html`, ava, 'AVA home', 'id="start"'], [ROOT, `ai100x/${DIR}/index.html`, x, 'AI100X home', 'id="start"']];
if (AIC) {
  const c = home(path.join(AIC, 'index.html'), 'aic', ['I answer your phone and take the trip details. Ask me how.', 'How do you take the trip details on a call?'], h => {
    h = swap(h, '<h4>System Dashboard</h4><p>Included with $497/month + talk time</p>', '<h4>System Dashboard</h4><p>Every call and trip on one screen.</p>');
    h = swap(h, '<h4>Office &amp; Dispatch Dashboards</h4><p>Custom build · scoped on your call</p>', '<h4>Office &amp; Dispatch Dashboards</h4><p>A screen for each office and your dispatch team.</p>');
    h = swap(h, '<h4>Pro Executive Command Dashboard</h4><p>Custom build · scoped on your call</p>', '<h4>Pro Executive Command Dashboard</h4><p>The whole company in one owner view.</p>');
    return bars(h, [['<section class="band cb t-champagne" id="how">', 'Want to know how this works? Ask me.', 'What does my team get after each call?'],
      ['<section class="band cb t-gunmetal split" id="compare">', 'Ask me how I quote your trips.', 'Can you quote my rates?'],
      ['<section class="band cb t-espresso closer frame" id="start">', 'Ask me how we get you started.', 'How do we get started?']]);
  });
  pages.push([AIC, `${DIR}/index.html`, c, 'AI Chauffeur home', 'id="start"']);
}

/* ---------- AVA inner pages: one trade page, one city page, one tool page, and Shane's contact page ---------- */
const HERO = '<p class="hero-offer"><span>$497/month + talk time</span> · <span>100% Done-For-You</span> · <span>Month to month</span> · <span>Keep your existing phone number</span></p>';
const HOMECARD = `/${DIR}/#start`;
function o27(h, line, q) {                                         /* the second price card goes. Its /book link stays. */
  h = swap(h, '<section class="o27" aria-label="AVA price">', '<section class="o27" aria-label="Talk to us">');
  h = swap(h, '<p class="o27-h">$497/month + talk time</p>', '<p class="o27-h">We build it. We test it. We run it.</p>');
  h = swap(h, '<p class="o27-p">We build it. We test it. We run it. Your AI phone agent picks up 24/7 and books the job.</p>', '<p class="o27-p">Your AI phone agent picks up 24/7 and books the job.</p>');
  return swap(h, '<ul class="o27-l"><li>Month to month</li><li>Keep your existing phone number</li><li>One-time setup scoped on your call</li></ul>', '<div style="margin:18px 0">' + slim('ava', line, q) + '</div>');
}
const TH = '100% Done-For-You Stress-Tested Operator Build<small>$497/month + talk time</small>';
function dp(h) {
  h = swap(h, TH, COLNEW);
  h = h.split('data-h="100% Done-For-You Stress-Tested Operator Build"').join('data-h="' + COLNEW + '"');
  return cut(h, '<tr><th scope="row">What you pay</th>', '</tr>', '');
}
{
  let h = read(path.join(ROOT, 'plumber-answering-service/index.html')); const b = h;
  const T = ['This page is about how I answer the phone for your trade. Ask me about a real call.', 'What happens when a burst pipe call comes in?'];
  h = swap(h, HERO, slim('ava', ...T));
  h = swap(h, '<div class="meta-label">// Price</div>\n      <div class="meta-value">$497/month + talk time</div>', '<div class="meta-label">// Build</div>\n      <div class="meta-value">100% Done-For-You</div>');
  h = swap(h, '<h2>What does a plumber answering service cost?</h2>', '<h2>What does AVA do for a plumbing company?</h2>');
  h = swap(h, SHORT, '');
  h = dp(h);
  h = swap(h, 'AVA is $497/month + talk time. Month to month. You keep', 'AVA is month to month. You keep');
  h = swap(h, '<div class="stat-value">$497<span style="font-size:.5em;letter-spacing:.05em;">/month + talk time</span></div>', '<div class="stat-value">24/7</div>');
  h = o27(h, T[0], 'What do you ask a caller with a leak?');
  h = hide(putBand(h, 'ava', 'trade', HOMECARD));
  h = swap(h, 'What does AVA cost, and what is included?', 'What is included with AVA?');
  h = swap(h, 'AVA is $497/month + talk time, month to month. That covers answering', 'AVA is 100% Done-For-You and month to month. That covers answering');
  pages.push([ROOT, `${DIR}/plumber/index.html`, [b, h], 'Plumber page', '']);
}
{
  let h = read(path.join(ROOT, 'milwaukee/index.html')); const b = h;
  const T = ['I can answer for your shop in this town. Ask me how.', 'How do you check that an address is in my area?'];
  h = swap(h, HERO, slim('ava', ...T));
  h = swap(h, '<h2>What does an AI phone agent cost in Milwaukee?</h2>', '<h2>What does an AI phone agent do for a Milwaukee shop?</h2>');
  h = swap(h, SHORT, '');
  h = dp(h);
  h = swap(h, '<div class="stat-label">// Month to month, plus talk time</div>\n        <div class="stat-value stat-number" data-target="497" data-prefix="$" data-suffix="/month">$497/month</div>', '<div class="stat-label">// Hours a day AVA answers</div>\n        <div class="stat-value stat-number" data-target="24">24</div>');
  h = o27(h, T[0], 'How would you answer calls for my company?');
  h = hide(putBand(h, 'ava', 'city', HOMECARD));
  pages.push([ROOT, `${DIR}/milwaukee/index.html`, [b, h], 'Milwaukee page', '']);
}
{
  let h = read(path.join(ROOT, 'tools/missed-call-csr-calculator/index.html')); const b = h;
  const T = 'Got your number? Ask me what I’d do about it.';
  h = swap(h, '<div class="offer"><b>$497/month + talk time</b><span>Month to month · Keep your existing phone number · One-time setup scoped on your call</span></div>', slim('ava', T, 'Which calls should I hand you first?'));
  h = cut(h, '<div class="row"><span>AVA backup</span>', '</div>\n', '');
  h = swap(h, 'AVA is $497/month + talk time. Talk time works like the electric meter at your building — you only pay for active call minutes, on one shared meter across up to 10 AI phone agents. Your exact numbers are set on your call. This calculator', 'This calculator');
  h = swap(h, 'staff, ava=497*12;', 'staff;');
  h = swap(h, "out('ava',usd(ava)+' + talk time');", '');
  h = swap(h, 'Math.max(csr,ava,1)', 'Math.max(csr,1)');
  h = swap(h, `    document.querySelector('[data-f="ava"]').style.width=(ava/mx*100)+'%';\n`, '');
  h = cut(h, '<p class="eyebrow">The price</p>', '<p class="note mt">Every call, quote, and transfer lands on one live screen.</p></div>\n</div>', '<p class="eyebrow">Your phones</p>\n<h2 class="mt">Built around how your business runs.</h2>\n<div style="margin-top:20px">' + slim('ava', T, 'What does my team see after a call?') + '</div>');
  h = h.replace(/<details><summary>[^<]*<\/summary><p>[^<]*<\/p><\/details>/g, m => PRICEY.test(m) ? '' : m);
  h = swap(h, '<p class="line">$497/month + talk time. Month to month. Keep your existing phone number.</p>', '<p class="line">100% Done-For-You. Month to month. Keep your existing phone number.</p>');
  h = hide(putBand(h, 'ava', 'tool', HOMECARD));
  pages.push([ROOT, `${DIR}/calculator/index.html`, [b, h], 'Calculator page', '']);
}
{
  let h = read(path.join(ROOT, 'shane/index.html')); const b = h;
  h = swap(h, 'Custom AI phone agents that answer your calls and book the job. <b>$497/month + talk time.</b> Month to month. Keep your existing phone number.', 'Custom AI phone agents that answer your calls and book the job.');
  pages.push([ROOT, `${DIR}/shane/index.html`, [b, hide(h)], 'Shane contact page', '']);
}

/* ---------- Future of AI: the friendly text code ---------- */
{
  let h = read(path.join(ROOT, 'ai100x/future-of-ai/index.html')); const b = h;
  h = h.replace(/<p class="ab-jump"><a href="#ask-band"[^>]*>[^<]*<\/a><\/p>/, () => slim('ai100x', 'Ask me about anything on this page.', 'How would a box like this work for my company?'));
  h = h.replace(/\/future-of-ai\/action-box\.js\?v=[^"]+/, `/${DIR}/future-of-ai/action-box.js?v=${V}`);
  h = hide(putBand(h, 'ai100x', 'foa', HOMECARD));
  if (/SMS Code Verified/.test(h)) throw new Error('old text code words left');
  pages.push([ROOT, `ai100x/${DIR}/future-of-ai/index.html`, [b, h], 'Future of AI page', '']);

  const s = read(path.join(ROOT, 'ai100x/future-of-ai/action-box.js'));   // the text code lives in the page's own script since Dec 24: copied as it is
  if (/\bprove\b|Wrong Code|homeowner, on a real/.test(s)) throw new Error('old text code words left in the script');
  write(path.join(ROOT, `ai100x/${DIR}/future-of-ai/action-box.js`), s);
}

for (const pg of pages) {
  for (const [n, from, to] of SCOPE) if (n === pg[3]) pg[2][1] = swap(pg[2][1], from, to);
  if (pg[4]) pg[2][1] = offerData(pg[2][1], pg[0] === AIC ? 'aic' : pg[1].startsWith('ai100x/') ? 'ai100x' : 'ava');
}
for (const [root, rel, [before, after], name, card] of pages) { check(name, before, after, card); write(path.join(root, rel), after); }
for (const f of shared) { const s = read(path.join(ROOT, DIR, f)); write(path.join(ROOT, 'ai100x', DIR, f), s); if (AIC) write(path.join(AIC, DIR, f), s); }
if (bad.length) { console.error('\nFAILED\n' + bad.join('\n')); process.exit(1); }
console.log('\nall previews clean · version ' + V);
