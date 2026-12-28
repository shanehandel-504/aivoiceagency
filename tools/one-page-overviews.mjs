#!/usr/bin/env node
// one-page-overviews.mjs · Dec 23 2026 · the one source for the three one-page overview PDFs.
//   node tools/one-page-overviews.mjs --aic <aichauffeur repo>     writes all three, then reads each one back
// Shane, Dec 23 2026: no $250 box on any of them (that add-on is for active clients only), and people "meet with our team".
// Playwright comes from PLAYWRIGHT_DIR (a folder with node_modules/playwright) or the normal lookup. Dev tool, never served.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ai = process.argv.indexOf('--aic'), AIC = ai > -1 ? path.resolve(process.argv[ai + 1]) : '';
const require = createRequire(process.env.PLAYWRIGHT_DIR ? path.join(process.env.PLAYWRIGHT_DIR, 'x.js') : import.meta.url);
const { chromium } = require('playwright');
const FONT = 'data:font/woff2;base64,' + fs.readFileSync(path.join(ROOT, 'fonts/geist-variable.woff2')).toString('base64');
const B = {
  ava: { out: path.join(ROOT, 'ava-one-page-overview.pdf'), name: 'AI VOICE AGENCY', acc: '#B42318', lite: '#FF8A7A', edge: '#E63926', dark: '#090A0D', soft: '#F4F5F1',
    h: 'Answers Your Missed Calls. Sets Your Appointments. Closes Your Deals.', sub: 'A 100% Done-For-You 24/7 AI phone system for service businesses, trades and offices. Built, tested and run for you.',
    c: [['24/7 on Ring 1', 'Every missed, overflow, night and weekend call gets answered.'], ['24/7 Appointment Setters', 'Books the job on your calendar while the caller is still on the phone.'], ['Appointment Setter to Live Transfer', 'Hot callers reach your team with the right level of Live Transfer.']],
    keep: 'Keep your existing phone number', url: 'https://aivoiceagency.ai/book', show: 'aivoiceagency.ai/book', tel: '(414) 240-8930', bio: 'Built by U.S. Phone-Room Operators — 30 years in business, 25 years running high-volume phone rooms.' },
  ai100x: { out: path.join(ROOT, 'ai100x/ai100x-one-page-overview.pdf'), name: 'AI100X', acc: '#0043D1', lite: '#9CC0FF', edge: '#0052FF', dark: '#060E20', soft: '#EFF4FD',
    h: 'Answers Every Location. Sets Appointments in 5 Seconds. Closes Deals.', sub: 'A 100% Done-For-You AI phone room for multi-location businesses, franchises and solar teams. Built, tested and run for you.',
    c: [['Answers Every Location', 'One AI phone agent for every store, in that store’s own name.'], ['5-Second Lead Callbacks', 'New ad leads get a consented callback in 5 seconds.'], ['Closes Your Deals', 'Appointment Setters pass hot callers to your team by Live Transfer.']],
    keep: 'Keep all existing store phone numbers', url: 'https://ai100x.ai/book/', show: 'ai100x.ai/book', tel: '(414) 240-8930', bio: 'Built by U.S. Phone-Room Operators — 30 years in business, 25 years running high-volume phone rooms.' },
  aic: { out: AIC && path.join(AIC, 'ai-chauffeur-one-page-overview.pdf'), name: 'AI CHAUFFEUR', acc: '#7A5208', lite: '#E8C27A', edge: '#C9933B', dark: '#0D0C0A', soft: '#FAF5EB',
    h: 'Answers Missed Calls. Quotes Your Rate Sheet. Books Reservations 24/7.', sub: 'A 100% Done-For-You 24/7 AI phone system for limo, black car, charter, towing and trucking fleets. Built, tested and run for you.',
    c: [['Answers Your Missed & Overnight Calls', '24/7 on ring 1, with the full trip details captured.'], ['Quotes Your Rate Sheet', 'Live route mileage, drive time and tolls on every quote.'], ['Books Your Reservations', 'Trip sheets go to your team, formatted for your reservation software.']],
    keep: 'Keep your existing phone number', url: 'https://aichauffeur.ai/book/', show: 'aichauffeur.ai/book', tel: '(414) 775-0019', bio: 'Built by Fleet & Phone-Room Operators — 30 years in business, 25 years running high-volume phone rooms, 14-year 25-car limousine fleet operator.' }
};
const esc = s => s.replace(/&/g, '&amp;');
const html = b => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${b.name} one-page overview</title><style>
@font-face{font-family:G;src:url(${FONT}) format("woff2");font-weight:100 900}
@page{size:8.5in 11in;margin:0}*{box-sizing:border-box;margin:0;padding:0}
body{width:8.5in;height:11in;padding:.44in .58in .42in;font-family:G,sans-serif;color:#0A0A0F;font-size:10.6pt;line-height:1.42;display:flex;flex-direction:column;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.top{display:flex;justify-content:space-between;font-size:8pt;font-weight:800;letter-spacing:.05em}.top b{color:${b.acc}}
h1{font-size:24.5pt;line-height:1.1;letter-spacing:-.025em;font-weight:800;margin-top:.14in;text-wrap:balance}
.sub{margin-top:.09in;font-size:11.4pt;color:#333B49;max-width:6.9in;text-wrap:pretty}
.g3{display:grid;grid-template-columns:repeat(3,1fr);gap:.14in;margin-top:.17in}.bx{border:1.5px solid #14161C;border-radius:9px;padding:.12in .14in}.g3 .bx{background:${b.soft}}
h3{font-size:10.7pt;line-height:1.2;letter-spacing:-.01em;font-weight:750;margin-bottom:.04in}.bx p{color:#333B49;font-size:9.2pt;line-height:1.42}
.plan{margin-top:.17in;background:${b.dark};color:#fff;border:2px solid ${b.edge};border-radius:10px;padding:.17in .22in .19in}
.k{font-size:7.8pt;font-weight:800;letter-spacing:.09em;color:${b.lite}}.pr{font-size:25pt;line-height:1.15;font-weight:800;letter-spacing:-.02em;margin-top:.02in}
.plan ul{list-style:none;display:grid;grid-template-columns:1fr 1fr;gap:.065in .3in;margin-top:.09in}.plan li{position:relative;padding-left:.16in;font-size:9.2pt;line-height:1.4;color:#EDEFF3}.plan li::before{content:"";position:absolute;left:0;top:.06in;width:.07in;height:.07in;background:${b.edge}}
.act{display:flex;align-items:center;gap:.18in;margin-top:.14in;font-size:10.4pt;font-weight:700}.act a{color:#fff;text-decoration:none}.act a.b{background:#fff;color:#0A0A0F;border-radius:99px;padding:.085in .19in;font-weight:800}
.lt{margin-top:.18in}.lt .k{color:${b.acc}}.lt .r{display:grid;grid-template-columns:3.55in 1fr;padding:.07in 0;border-bottom:1px solid #C9CED8;font-size:9.2pt;color:#333B49}.lt .r:first-of-type{border-top:2.5px solid #0A0A0F;margin-top:.06in}.lt .r b{color:#0A0A0F;font-size:10pt}
.g2{display:grid;grid-template-columns:1fr 1fr;gap:.12in;margin-top:.17in}
.ft{margin-top:auto;border-top:1.5px solid #0A0A0F;padding-top:.08in;font-size:7.6pt;line-height:1.45}.ft b{font-size:7.8pt;letter-spacing:.07em;display:block}
</style></head><body>
<div class="top"><span>${b.name}</span><b>100% DONE-FOR-YOU · SERVING ALL 50 U.S. STATES</b></div>
<h1>${b.h}</h1><p class="sub">${b.sub}</p>
<div class="g3">${b.c.map(([h, p]) => `<div class="bx"><h3>${esc(h)}</h3><p>${esc(p)}</p></div>`).join('')}</div>
<div class="plan"><p class="k">ONE PLAN · BUILT ON ENTERPRISE-GRADE VOICE INFRASTRUCTURE</p><p class="pr">$497/month + talk time</p>
<ul><li>100% Done-For-You</li><li>Month to month</li><li>${b.keep}</li><li>System Dashboard included · Custom company &amp; department dashboards available</li><li>Up to 10 specialist AI phone agents on one shared brain</li><li>One-time setup scoped on your call</li></ul>
<p class="act"><a class="b" href="${b.url}">Book Your Discovery Call</a><a href="${b.url}">${b.show}</a><span>Live line ${b.tel}</span></p></div>
<div class="lt"><p class="k">THREE LEVELS OF LIVE TRANSFER</p>
<div class="r"><b>Level 1 · Instant Live Transfer</b><span>Urgent callers go straight to your team. Zero hold.</span></div>
<div class="r"><b>Level 2 · Live Transfer With a 10-Second Heads-Up</b><span>Your team hears who is calling and why before they pick up.</span></div>
<div class="r"><b>Level 3 · Smart AI Live Transfer</b><span>Reads the whole call first. Built for upset callers, VIPs and tricky problems.</span></div></div>
<div class="g2"><div class="bx"><h3>Your 20-Minute Discovery Call</h3><p>Meet with our team by phone. We go over your calls and map your setup. You get your full price.</p></div>
<div class="bx"><h3>How talk time works</h3><p>One shared meter, like an electric meter. You pay for the minutes your agents are on the phone. A report every month.</p></div>
<div class="bx"><h3>Dashboards</h3><p>System Dashboard: included with $497/month + talk time. Office &amp; Executive Dashboards: custom build · scoped on your call.</p></div>
<div class="bx"><h3>Month to month</h3><p>Keep your existing phone number. Stop with 30 days’ written notice and a full export.</p></div></div>
<div class="ft"><b>SERVING ALL 50 U.S. STATES</b>${esc(b.bio)}</div>
</body></html>`;
const br = await chromium.launch(); let bad = 0;
for (const [k, b] of Object.entries(B)) {
  if (!b.out) { console.log(k + ': skipped, no --aic folder'); continue; }
  const p = await br.newPage({ viewport: { width: 816, height: 1056 } });
  await p.setContent(html(b), { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready); await p.emulateMedia({ media: 'print' });
  // nothing may run past the page or sit on top of the box after it
  const m = await p.evaluate(() => { const k = [...document.body.children].map(e => e.getBoundingClientRect()); return { over: document.body.scrollHeight - document.body.clientHeight, gaps: k.slice(1).map((r, i) => Math.round(r.top - k[i].bottom)) }; });
  const pdf = await p.pdf({ width: '8.5in', height: '11in', printBackground: true, preferCSSPageSize: true, tagged: true });
  const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g) || []).length;
  const ok = pages === 1 && m.over <= 0 && Math.min(...m.gaps) >= 8; if (!ok) bad++;
  fs.writeFileSync(b.out, pdf); console.log((ok ? 'ok   ' : 'BAD  ') + k + ' · pages ' + pages + ' · ' + pdf.length + ' bytes · gaps ' + m.gaps.join(' ') + ' · over ' + m.over); await p.close();
}
await br.close(); process.exit(bad ? 1 : 0);
