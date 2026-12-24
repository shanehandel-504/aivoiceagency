/* solar-preview-build.mjs · Dec 24 2026 · reissued Prompt 2. Makes the two hidden solar previews from the live solar pages, word swap by word swap.
   /preview-solar/ comes from /solar/ (aivoiceagency.ai). /preview-solar-rooms/ comes from /for/solar-phone-rooms/ (ai100x.ai).
   Title, description, H1, canonical and every /book link stay word for word. A swap that no longer matches the live page stops the build.
   The Dec 23 designs are kept at /preview-solar/dec-23/ and /preview-solar-rooms/dec-23/.   node tools/solar-preview-build.mjs [--table] */
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), DIR = 'preview-living-box', read = f => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;'), log = [], bad = [];
const plain = h => h.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const slim = (brand, line, q) => `<a class="lv-slim" href="#ask-band" data-ask-slim data-brand="${brand}" data-q="${esc(q)}" data-event="ask_slim_open"><span data-nosnippet>${line}</span><b>Ask</b></a>`;
const V = b => crypto.createHash('sha1').update(['living.js', 'living.css', 'lines.js', 'brain.json'].map(f => read(b + DIR + '/' + f)).join('')).digest('hex').slice(0, 10);
const band = (b, brand, own, card) => { const v = V(b); return `<!-- living-box:start --><link rel="stylesheet" href="/assets/ask-band/future-console.css"><link rel="stylesheet" href="/${DIR}/living.css?v=${v}"><section class="askband future-band living" data-nosnippet id="ask-band" data-living-band data-brand="${brand}" data-page="solar" data-brain="/${DIR}/brain.json?v=${v}" data-price="${card}"></section><script src="/assets/ask-band/future-data.js" defer></script><script src="/assets/ask-band/future-match.js" defer></script><script src="/${DIR}/lines.js?v=${v}" defer></script><script src="/${own}/lines-solar.js" defer></script><script src="/${DIR}/living.js?v=${v}" defer></script><!-- living-box:end -->`; };
function page(name, src, out, make) {
  const live = read(src); let h = live;
  const p = {
    swap(from, to, why) { const n = h.split(from).length - 1; if (n !== 1) throw new Error(`${name}: expected 1, found ${n}: ${from.slice(0, 100)}`); h = h.split(from).join(to); if (why) log.push([name, plain(from), plain(to), why]); },
    cut(a, b, to, was, why) { const i = h.indexOf(a), j = h.indexOf(b, i + a.length); if (i < 0 || j < 0) throw new Error(`${name}: cut ${a.slice(0, 80)}`); h = h.slice(0, i) + to + h.slice(j + b.length); if (why) log.push([name, was, plain(to).slice(0, 420), why]); },
    data(fn) { h = h.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, (all, j) => { const o = JSON.parse(j); return '<script type="application/ld+json">' + JSON.stringify(fn(o) || o) + '</script>'; }); },
    band(b, brand, own, card) { p.cut('<!-- ask-band:start -->', '<!-- ask-band:end -->', band(b, brand, own, card)); }
  };
  make(p);
  h = h.replace(/<meta name="(robots|googlebot)"[^>]*>\n?/g, '').replace('<head>', () => '<head>\n<meta name="robots" content="noindex, nofollow, noarchive">')
    .replace(/<script[^>]*src="[^"]*(tracking|visit-pulse|_vercel\/insights\/script)[^"]*"[^>]*><\/script>\n?/g, '').replace(/<script>window\.va=window\.va[^<]*<\/script>\n?/g, '');
  /* the promises this page has to keep */
  for (const rx of [/<title>[\s\S]*?<\/title>/, /<meta name="description"[^>]*>/, /<h1[\s\S]*?<\/h1>/, /<link rel="canonical"[^>]*>/]) if ((live.match(rx) || [])[0] !== (h.match(rx) || [])[0]) bad.push(name + ': changed ' + rx);
  const books = x => (x.match(/href="\/book[^"]*"/g) || []).sort().join(); if (books(live) !== books(h)) bad.push(name + ': book links changed');
  const body = plain(h.replace(/<head>[\s\S]*?<\/head>/, '')), data = (h.match(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g) || []).join(' ');
  for (const [rx, w] of [[/\$\s?250|Setup Consultation/i, '$250'], [/48E|25D|tax|\bIRS\b|incentive/i, 'tax'], [/loan|financ|\blease\b|\bPPA\b|credit check/i, 'money advice'], [/google solar|sun hours|roof size|panels that fit|looks up the roof/i, 'roof lookup'],
    [/nobody picks up|is gone|goes cold|do not reach|ad-leak|sits in an inbox|sits and waits|cost a lot/i, 'fear words'], [/puts? every job in (your|the company's) CRM/i, 'CRM promise'], [/Handel/i, 'last name']]) { const m = (body + ' ' + data).match(rx); if (m) bad.push(`${name}: ${w}: ${m[0]}`); }
  const n = (body.match(/\$497/g) || []).length; if (n < 1) bad.push(name + ': no price card'); 
  const i = h.indexOf(make.card), rest = plain(h.slice(0, i).replace(/<head>[\s\S]*?<\/head>/, '') + h.slice(h.indexOf(make.end, i))); if (i < 0 || /\$497|scoped on your call|custom build/i.test(rest)) bad.push(name + ': price words outside the one card: ' + (rest.match(/.{30}(\$497|scoped on your call|custom build).{30}/i) || [''])[0]);
  if (!/"price":"497.00"/.test(data)) bad.push(name + ': no 497.00 Offer'); if (/undefined|NaN/.test(body)) bad.push(name + ': broken text');
  for (const q of data.matchAll(/"@type":"Question","name":"([^"]+)"/g)) if (!body.includes(q[1])) bad.push(name + ': question only in the data: ' + q[1]);
  fs.mkdirSync(path.dirname(path.join(ROOT, out)), { recursive: true }); fs.writeFileSync(path.join(ROOT, out), h);
}
const faq = (o, drop, edits) => { for (const g of o['@graph'] || []) { if (g['@type'] === 'FAQPage') { g.mainEntity = g.mainEntity.filter(q => !drop.includes(q.name)); for (const q of g.mainEntity) for (const [was, name, text] of edits) if (q.name === was) { q.name = name; q.acceptedAnswer.text = text; } } } return o; };

/* ---------- aivoiceagency.ai ---------- */
const A = {
  what: ['What is an AI appointment setter for solar?', 'It is an AI phone agent that answers your calls and asks the questions your closer needs. It takes the visit request in your company name, day and night. When your calendar is connected, it books the time too.'],
  fast: ['How fast does AVA answer a new lead?', 'AVA answers calls right away, day and night. It calls back only people who asked for a call or said yes to one.'],
  asks: ['What does AVA ask the homeowner?', 'Six things: do you own the home, what is the address, who is your power company and about how much is the bill, how old is the roof, do you want a battery, and when is everyone who decides at home.'],
  crm: ['Does AVA work with my CRM?', 'After each call, your team gets a summary and the recording. Calendar and CRM hookups are scoped on your 20-minute Discovery Call.'],
  team: ['Can AVA send a caller to my team?', 'Yes. That is a Live Transfer With a 10-Second Heads-Up. Your closer hears who is calling and why before the call connects.']
};
const ava = p => {
  p.swap("Solar leads cost a lot. AVA answers every call and books the appointment on your closer's calendar.", 'AVA answers each call, asks what your closer needs and sends your team a clear note.', 'Positive words. No calendar promise before a hookup.');
  p.cut('<section id="problem">', '</section>', `<section id="service">
  <h2>System down? Installer closed? AVA takes the call.</h2>
  <p>Some homeowners call about a system another company put in. AVA takes the name, the address and what the system is doing.</p>
  <p>If they want a battery too, AVA marks it in the same note. Your team reads one clear note and calls back.</p>
  ${slim('ava', 'Ask how I take a service call.', 'How do you take a call about a solar system from a closed installer?')}
</section>`, 'A solar lead goes cold fast. You pay a lot for every solar lead. Then the phone rings at 7 PM, or on a Saturday, or while your setters are on other calls. Nobody picks up. The homeowner calls the next installer on the list. The lead you paid for is gone.', 'Loss and fear words off. Workflow A: closed-installer service intake and the battery note.');
  p.swap('<li><b>Calls back web leads</b> who asked to hear from you, in seconds.</li>', '<li><b>Calls back web leads</b>, only when they asked for a call or said yes to one.</li>', 'Consent said plainly.');
  p.swap("<li><b>Books the appointment</b> on your closer's calendar, or puts the caller through to your team live.</li>", '<li><b>Sets the visit</b> once your calendar is connected, or brings in your team by Live Transfer.</li>', 'Calendar only when connected.');
  p.swap('<li><b>Works your old leads</b> in your CRM who asked to hear from you.</li>', '<li><b>Calls your older leads</b> who gave you their okay for a call.</li>', 'Consent said plainly. No CRM promise.');
  p.swap('<li><b>Puts every job in your CRM.</b></li>', '<li><b>Sends your team a summary</b> and the recording after every call.</li>\n        <li><b>Calendar and CRM hookups</b> are scoped on your 20-minute Discovery Call.</li>', 'CRM was a bundled promise. Now the approved truth.');
  p.swap(`<li>Do you own the home?</li>
        <li>About how much is your power bill?</li>
        <li>Who is your utility?</li>
        <li>How is the roof, and is there shade?</li>
        <li>Will both decision makers be home?</li>`, `<li>Do you own the home?</li>
        <li>What is the address?</li>
        <li>Who is your power company, and about how much is the bill?</li>
        <li>About how old is the roof?</li>
        <li>Do you want a battery too?</li>
        <li>When is everyone who decides at home? Or do you want a person now?</li>`, 'Workflow B: the 6 questions. The last one ends in a visit request or a Live Transfer.');
  p.swap('The first company to talk to a homeowner often gets the meeting. AVA answers every call, so no lead sits and waits for a callback.', 'AVA answers while your setters are on other calls. Homeowners who asked for a call hear back fast.', 'Fear words off, consent in.');
  p.swap('Our founder spent about 25 years building and running phone rooms and appointment setter teams.', 'Shane · Founder · AI Voice Agency. Shane owned a solar company in Scottsdale for 8 years and ran its setter phone room.', 'The founder story, first name only.');
  p.swap('AVA does the job a good setter does: answer fast, ask the right questions, set the appointment.', 'The team followed up for 7 days and sent ready homeowners to a closer by Live Transfer. AVA is built on that playbook.', 'The 7-day follow-up and Live Transfers.');
  const live = { what: 'It is an AI phone agent that answers your calls, asks the questions your closer needs, and books the appointment on your calendar. AVA does this in your company name, day and night.', fast: 'Right away. AVA answers every call, day and night, so a homeowner who calls you does not wait for a callback.', asks: 'The basics a closer needs: do they own the home, about how much is the power bill, who is the utility, how the roof and shade look, and whether both decision makers will be home.', crm: 'Yes. AVA puts every job in your CRM. We connect to HubSpot and the other customer software you already use, and we go over yours on the AVA Discovery Call.', team: "Yes. AVA books the appointment on your closer's calendar, or puts the caller through to your team live." };
  for (const k of Object.keys(A)) p.swap(`<p>${live[k]}</p>`, `<p>${A[k][1]}</p>`, 'Answer matches the new page and its data.');
  p.swap('\n  <details><summary>How much does AVA cost?</summary><p>AVA is $497 plus talk time. It is month to month and includes putting every job in your CRM.</p></details>', '', 'Second price spot off. The one price card stays.');
  p.swap('<section class="o27" aria-label="AVA price">', '<section class="o27" id="solar-price" aria-label="AVA price">');
  p.swap('Your AI phone agent picks up 24/7 and books the job.</p>', 'Your AI phone agent picks up 24/7 and sends your team a clear note.</p>', 'No booking promise before a hookup.');
  p.data(o => { faq(o, ['How much does AVA cost?'], Object.values(A).map(([q, a]) => [q, q, a])); for (const g of o['@graph'] || []) if (g['@type'] === 'Service') { g.description = "AVA answers calls for a solar company in its own name, asks the questions a closer needs, and sends the team a summary and the recording. Calendar and CRM hookups are scoped on a 20-minute Discovery Call."; g.offers.description = '$497/month + talk time · 100% Done-For-You · Month to month · Keep your existing phone number · One-time setup scoped on your call'; } return o; });
  p.band('', 'ava', 'preview-solar', '#solar-price');
}; ava.card = '<section class="o27" id="solar-price"'; ava.end = '</section>';

/* ---------- ai100x.ai ---------- */
const R = {
  calc: ['How does the Lead Reach Calculator work?', 'You type in your ad spend, your lead count and how many leads you reach today. It divides and multiplies those numbers for you. It keeps nothing and sends nothing.'],
  cb: ['What is a 5-second lead callback?', 'When a lead fills out your form and asks for a call, AVA calls them back within seconds. AVA asks your questions and sets the visit once your calendar is connected.'],
  who: ['Who does AVA call?', 'Only leads who asked for a call or gave their okay for one.']
};
const rooms = p => {
  p.swap('<p class="lede">Homeowners who ask for a quote talk to whoever calls first. AVA, your AI phone agent, backs up your setters on every new solar lead, nights and weekends included: it calls back in seconds, asks your questions, checks the address is in your service area and books the appointment. Use the calculator with your own numbers.</p>', '<p class="lede">AVA, your AI phone agent, backs up your setters on each new solar lead who asked for a call, nights and weekends included. It asks your questions, checks the address is in your service area and helps set the visit. Try the calculator with your own numbers.</p>', 'Consent in, positive words.');
  p.swap('<div class="offer"><b>$497/month + talk time</b><span>Month to month · Keep your existing phone number · One-time setup scoped on your call</span></div>', `<div style="margin:24px 0 0">${slim('ai100x', 'Ask how I call a solar lead back.', 'How do you call back a solar lead who asked for a call?')}</div>`, 'Second price spot becomes the slim Ask box.');
  p.swap('<h2>What does a solar phone room cost?</h2>', '<h2>What does a solar phone room do?</h2>', 'Price question off this spot.');
  p.swap('AI100X calls each consented solar lead back in 5 seconds, nights and weekends included. An AI phone agent checks the address and books the visit. $497/month + talk time · 100% Done-For-You · Month to month · Keep your existing phone number · Basic Dashboard included free. Hear it at', 'AI100X calls back solar leads who asked for a call in about 5 seconds, nights and weekends included. An AI phone agent asks your questions, checks the address and sends your team a clear note. Hear it at', 'Price off, consent in.');
  p.swap('100% Done-For-You Stress-Tested Operator Build<small>$497/month + talk time</small></th>', '100% Done-For-You Stress-Tested Operator Build</th>', 'Price off the table head.');
  p.cut('<tr><th scope="row">What you pay</th>', '</tr>', '', 'What you pay: $497/month + talk time, month to month, and three other columns', 'Price row off the table.');
  p.swap('<h2>Ad-Leak Calculator</h2><p>How many of your paid leads hear back from you? Type your own numbers. Every answer comes only from the boxes you fill in.</p>', '<h2>Lead Reach Calculator</h2><p>See how many leads who asked for a call you could talk to. Type your own numbers. Every answer comes only from the boxes you fill in.</p>', 'Positive name and words.');
  p.swap('<dt>Leads you do not reach each month</dt><dd data-o="unreached">', '<dt>Leads who asked for a call that you reach now</dt><dd data-o="reachnow">', 'Loss row becomes a reach row.');
  p.swap('<dt>Ad dollars spent on leads you do not reach</dt><dd data-o="unspent">', '<dt>Leads you could reach with a fast callback</dt><dd data-o="reachfast">', 'Loss row becomes a reach row.');
  p.swap("put('unreached',num(un));put('unspent',usd(un*sp/ld))}", "put('reachnow',num(ld-un))}");
  p.swap("put('gain',num(gain));", "put('reachfast',num(ld*Math.min(fast,100)/100));put('gain',num(gain));");
  p.cut('<section class="band b-obs sr" id="roof-check"', '<div class="sr-geo" id="solar-compare">', `<section class="band b-obs sr" id="solar-calls" aria-labelledby="sr-h"><div class="wrap">
<p class="eyebrow">Two calls solar teams get</p>
<h2 id="sr-h" class="mt">AVA takes the call. Your team gets one clear note.</h2>
<h3 class="mt">A new homeowner</h3>
<p class="lede mt">AVA asks these six things, one at a time.</p>
<ol class="sr-gates">
<li>Do you own the home?</li>
<li>What is the address?</li>
<li>Who is your power company, and about how much is the bill?</li>
<li>About how old is the roof?</li>
<li>Do you want battery backup?</li>
<li>When is everyone who decides at home? Or do you want a person now?</li>
</ol>
<div class="sr-heads"><p class="eyebrow">The 10-second heads-up your closer hears</p><blockquote>New lead who asked for a call, in Scottsdale. Owns the home. Roof is about six years old. Wants battery backup. Connecting now.</blockquote><p class="sr-small">Example. Level 2 · Live Transfer With a 10-Second Heads-Up. If your closer is busy, AVA comes back to the homeowner and takes the visit request.</p></div>
<h3 class="mt">A system from a closed installer</h3>
<p class="lede mt">AVA takes the name, the address and what the system is doing. If the homeowner wants a battery too, AVA marks it in the same note. Your team calls back with the answers.</p>
<p class="mt">${slim('ai100x', 'Ask how I take a service call.', 'How do you take a call about a solar system from a closed installer?')}</p>
<div class="sr-geo" id="solar-compare">`, 'See the roof before AVA calls the homeowner back. AVA looks up the roof, the sun and the weather at that address. Roof size, sun hours and panels that fit from Google Solar data. Section 48E tax credit lines, buy, finance, lease or PPA question, and business buildings.', 'Roof lookup is not proven, so the claim is off. All tax and money lines are off. Workflows A and B are in.');
  p.cut('<tr><th scope="row">How you pay</th>', '</tr>', '', 'How you pay: $497/month + talk time, month to month, and two other columns', 'Price row off the table.');
  p.cut('<tr><th scope="row">Sees the roof first</th>', '</tr>', '', 'Sees the roof first: roof size, squares, pitch and sun hours before the first ring', 'Roof lookup claim off.');
  p.swap('Basic Dashboard included free · Office &amp; Pro Executive Command Dashboards: Custom build · scoped on your call</td>', 'Every call on one live screen</td>', 'Price words stay in the one card.');
  p.swap('<h2 class="mt">Five steps to call every new lead in seconds.</h2>', '<h2 class="mt">Five steps to call back leads who asked for a call.</h2>', 'Consent in.');
  p.swap('all point to one place, so no lead sits in an inbox.', 'all point to one place, so each lead who asked gets a quick call.', 'Positive words.');
  p.swap('<h3>AVA books a time on your calendar</h3><p>The lead gets a text with the time.', '<h3>AVA sets the visit</h3><p>With your calendar connected, the lead gets a text with the time.', 'Calendar only when connected.');
  p.swap('<h2 class="mt">AVA backs up your team on every new lead.</h2>', '<h2 class="mt">AVA backs up your team on each lead who asked for a call.</h2>', 'Consent in.');
  p.swap('<h3>Books the time</h3><p>AVA asks your questions and puts the job on your calendar.</p>', '<h3>Sets the visit</h3><p>AVA asks your questions and sets the time when your calendar is connected.</p>', 'Calendar only when connected.');
  p.swap('then the call connects. If nobody picks up, AVA comes back to the caller and takes the details.</p></div>', 'then the call connects. If your team is busy, AVA comes back to the caller and takes the details.</p></div>', 'Positive words.');
  p.swap('<details><summary>What is a 5-second lead callback?</summary><p>When a lead fills out your form and asks for a call, AVA calls them back within seconds, while they are still on their phone. AVA asks your questions and books a time on your calendar.</p>', `<details><summary>${R.cb[0]}</summary><p>${R.cb[1]}</p>`, 'Calendar only when connected.');
  p.swap('<p>AVA calls leads who checked the box on your form saying they want a call or text about their request.</p>', `<p>${R.who[1]}</p>`, 'Consent said plainly.');
  p.swap('<summary>How does the Ad-Leak Calculator work?</summary>', `<summary>${R.calc[0]}</summary>`, 'Positive name.');
  p.cut('<details><summary>What does AVA cost?</summary>', '</details>', '', 'What does AVA cost? $497/month + talk time. Month to month. Keep your existing phone number. One-time setup is scoped on your call.', 'Second price spot off. The one price card stays.');
  p.swap('<p class="line">$497/month + talk time. Month to month. Keep your existing phone number.</p>', '<p class="line">Call the line, or pick a time to talk.</p>', 'Price off the closing band.');
  p.data(o => faq(o, ['What does AVA cost?'], [[R.cb[0], ...R.cb], [R.who[0], ...R.who], ['How does the Ad-Leak Calculator work?', ...R.calc]]));
  p.cut("<script>\n(function(){\n  var S=document.getElementById('roof-check')", '</script>', '');
  p.swap('</main>', band('ai100x/', 'ai100x', 'preview-solar-rooms', '#price') + '\n</main>');
}; rooms.card = '<div class="plan">'; rooms.end = '<div class="sub">';

page('AVA solar', 'solar/index.html', 'preview-solar/index.html', ava);
page('AI100X solar', 'ai100x/for/solar-phone-rooms/index.html', 'ai100x/preview-solar-rooms/index.html', rooms);
if (process.argv.includes('--table')) { const c = s => s.replace(/\|/g, '/').replace(/\$/g, '$'); console.log('| Page | Live now | Preview | Why |\n|---|---|---|---|\n' + log.map(r => '| ' + r.map(c).join(' | ') + ' |').join('\n')); }
if (bad.length) { console.error('PROBLEMS\n' + bad.join('\n')); process.exit(1); } if (!process.argv.includes('--table')) console.log('both solar previews clean · ' + log.length + ' lines changed');
