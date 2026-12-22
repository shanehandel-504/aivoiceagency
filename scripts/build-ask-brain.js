#!/usr/bin/env node
// build-ask-brain.js · compiles the shared Ask Box brain for aivoiceagency.ai, ai100x.ai and aichauffeur.ai.
// Every pair is lifted word for word from a page that is live in a sitemap today (FAQ schema, the
// Everything Box cards, the Free Info Box cards), plus a short CORE list that quotes the sitewide price
// strip, the Live Transfer levels, the Discovery Call hours and the 8 free tools. Nothing is invented.
// Pairs that break the words law (banned words, per-minute cents, "starts at", retired prices, vendor
// names, "never ..." lines) are dropped, never rewritten here.
//
// Run:  node scripts/build-ask-brain.js <path-to-aichauffeur-checkout>
// Out:  assets/ask-brain.json  (read by api/ask.js and by the client fallback)
'use strict';
const fs = require('fs');
const path = require('path');
const BLACKBOX = require('../api/_ask/blackbox.js');

const AVA = path.resolve(__dirname, '..');
const AIC = process.argv[2] ? path.resolve(process.argv[2]) : null;

const BANNED = /\bAI receptionist|sounds?\s+(like\s+a\s+)?human|guarantee|unlimited|warm transfer|whisper|\bsamples?\b|\bstarts?\s+at\b|\bstart\s+at\b|plans start|\bfrom \$\d|\d+\s*(cents|¢)|per[-\s]minute|a minute\b|\$9\d\d\b|\$1,6\d\d|no setup fee|never made up|never invent|never guess|\bshe\b|\bher\b|live handoff|appointment centers?|hoping someone picks up/i;

const strip = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/&#39;|&rsquo;/g, '’').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const ok = (q, a) => q && a && a.length > 20 && !BANNED.test(q + ' ' + a) && !BLACKBOX.named(q + ' ' + a);

function sitemapFiles(root, sm, host) {
  if (!fs.existsSync(path.join(root, sm))) return [];
  const xml = fs.readFileSync(path.join(root, sm), 'utf8');
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]).map(u => {
    const p = u.replace(/^https?:\/\/[^/]+/, '').replace(/\/$/, '');
    const cands = [path.join(root, p, 'index.html'), path.join(root, p + '.html'), path.join(root, p)];
    const f = cands.find(c => fs.existsSync(c) && fs.statSync(c).isFile());
    return f ? { url: u, file: f } : null;
  }).filter(Boolean);
}

function faqs(html) {
  const out = [];
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let j; try { j = JSON.parse(m[1]); } catch (e) { continue; }
    const nodes = [].concat(j['@graph'] || j);
    for (const n of nodes) {
      if (!n || n['@type'] !== 'FAQPage') continue;
      for (const e of [].concat(n.mainEntity || [])) {
        if (e && e.name && e.acceptedAnswer) out.push({ q: strip(e.name), a: strip(e.acceptedAnswer.text) });
      }
    }
  }
  return out;
}

function jsonBlock(html, id) {
  const m = html.match(new RegExp('<script type="application/json" id="' + id + '">([\\s\\S]*?)</script>'));
  if (!m) return null; try { return JSON.parse(m[1]); } catch (e) { return null; }
}

const pairs = [];
function add(brand, q, a, src, extra) {
  q = strip(q); a = strip(a);
  if (!ok(q, a)) return;
  pairs.push(Object.assign({ b: brand, q, a, src }, extra || {}));
}

// ---- CORE: sitewide lines, quoted from the live price strip, Live Transfer rule, booking page and tools.
const PRICE = '$497/month + talk time. Month to month. Keep your existing phone number. One-time setup is scoped on your call and put in writing before you start.';
const LT = 'Three Live Transfer options. Level 1 · Instant Live Transfer: the call goes straight to your team, no hold. Level 2 · Live Transfer With a 10-Second Heads-Up: a short hold, and your team gets a 10-second heads-up on who is calling and why before the call connects. If nobody is free, the agent comes back to the caller. Level 3 · Smart AI Live Transfer: the agent reads the whole conversation, works out what matters for upset callers, VIPs and tricky problems, and gives your team a heads-up made for that call before it connects.';
const HOURS = 'Pick any open time with the team for a 20-minute Discovery Call. We scope your setup on the call and put the full price in writing before you start.';
const IDS = { ava: { cost: 'cost', number: 'number', lt: 'levels', dash: 'office' }, aic: { cost: 'price', number: 'number', lt: 'lt', dash: 'dash', consult: 'consult' } };
for (const b of ['ava', 'aic']) {
  const id = IDS[b];
  const home = b === 'aic' ? 'https://aichauffeur.ai/' : 'https://aivoiceagency.ai/';
  add(b, 'What does it cost?', PRICE, home, { core: 1, k: 'cost price pricing much fee monthly 497 pay charge', id: id.cost });
  add(b, 'Do I keep my number? Is there a contract?', 'You keep your number and forward it to us. There is no contract. It is month to month, and you can turn it off any time.', home, { core: 1, k: 'contract cancel commitment month to month turn off keep number phone number forward port', id: id.number });
  add(b, 'What are the three Live Transfer levels?', LT, home, { core: 1, k: 'live transfer person human level 1 2 3 levels connect team heads-up', id: id.lt });
  add(b, 'When are Discovery Calls?', HOURS, b === 'aic' ? 'https://aichauffeur.ai/book/' : 'https://aivoiceagency.ai/book', { core: 1, k: 'discovery call book hours time when schedule meeting appointment talk to team 1:00 7:00 ct' });
  add(b, 'What is the $250 Pro AI Setup Consultation?', 'Active Voice Client Add-On · $250 Pro AI Setup Consultation. Reserved exclusively for active $497/month + talk time voice clients expanding into full-office AI or custom dashboards.', home, { core: 1, k: '250 consultation consult plan office ai advice', id: id.consult });
  add(b, 'What dashboards do I get?', 'Every call, quote, and transfer lands on one live screen. Basic Dashboard: Included free with $497/month + talk time. Office & Department Dashboards: Custom build · scoped on your call. Pro Executive Command Dashboard: Custom build · scoped on your call.', home, { core: 1, k: 'dashboard screen executive command office department basic', id: id.dash });
}
add('ava', 'How do I hear it live?', 'Call AVA live at 414-240-8930 and talk to it like a customer would.', 'https://aivoiceagency.ai/live', { core: 1, k: 'hear live demo call listen try phone number' });
add('aic', 'How do I hear it live?', 'Call the demo line at (414) 775-0019 and book a trip like a customer would.', 'https://aichauffeur.ai/', { core: 1, k: 'hear live demo call listen try phone number' });

// ---- the 8 free tools: title + the page's own description line.
const toolsNames = [];
for (const t of sitemapFiles(AVA, 'sitemap.xml').filter(x => /\/tools\//.test(x.url))) {
  const h = fs.readFileSync(t.file, 'utf8');
  const title = strip((h.match(/<title>([^<]*)/) || [])[1]);
  const desc = strip((h.match(/<meta name="description" content="([^"]*)/) || [])[1]);
  const name = title.replace(/\s*[:|·].*$/, '');
  toolsNames.push(name);
  add('ava', 'What is the ' + name + ' tool?', desc + ' Free, no login: ' + t.url, t.url, { tool: 1, k: name.toLowerCase() + ' tool calculator free' });
}
if (toolsNames.length) add('ava', 'What free tools do you have?', 'Eight free tools for owners, no login: ' + toolsNames.join(' · ') + '. Find them under aivoiceagency.ai/tools/.', 'https://aivoiceagency.ai/', { core: 1, k: 'free tools tool calculator calculators checker guide' });

// ---- AVA + AI100X pages
const avaPages = sitemapFiles(AVA, 'sitemap.xml').map(x => Object.assign(x, { b: 'ava' }))
  .concat(sitemapFiles(path.join(AVA, 'ai100x'), 'sitemap.xml').map(x => Object.assign(x, { b: 'ai100x' })));
for (const pg of avaPages) {
  const h = fs.readFileSync(pg.file, 'utf8');
  if (/name="robots" content="[^"]*noindex/i.test(h)) continue;
  faqs(h).forEach(f => add(pg.b, f.q, f.a, pg.url));
  const eb = jsonBlock(h, 'eb-data');
  if (eb) eb.cards.forEach(c => add(pg.b, c.t, c.a, pg.url, { id: c.id, k: (c.k || []).join(' ') }));
  const fib = jsonBlock(h, 'fib-data');
  if (fib) fib.cards.filter(c => !c.calc && c.a).forEach(c => add(pg.b, c.t, c.a + (c.steps ? ' ' + c.steps.join(' ') : ''), pg.url, { k: (c.k || []).join(' ') }));
}

// ---- AI Chauffeur pages + its Everything Box cards
if (AIC) {
  for (const pg of sitemapFiles(AIC, 'sitemap.xml')) {
    const h = fs.readFileSync(pg.file, 'utf8');
    if (/name="robots" content="[^"]*noindex/i.test(h)) continue;
    faqs(h).forEach(f => add('aic', f.q, f.a, pg.url));
  }
  const js = fs.readFileSync(path.join(AIC, 'assets/js/everything-box-aic.js'), 'utf8');
  const m = js.match(/var LINE = '([^']+)';\s*var CARDS = (\[[\s\S]*?\n  \]);/);
  if (m) {
    const CARDS = new Function('LINE', 'return ' + m[2])(m[1]);
    CARDS.forEach(c => add('aic', c.q, c.a.join(' ') + (c.list ? ' ' + c.list.join('. ') + '.' : ''), 'https://aichauffeur.ai/', { id: c.id, k: c.k }));
  }
}

// ---- trim to about 200: keep the sitewide lines and box cards first, then answer pages, then trade and
// city pages; drop near-duplicates (same brand, mostly the same words) so each pair says something new.
const CAP = { ava: 115, ai100x: 25, aic: 90 };
const rank = p => p.core ? 0 : p.tool ? 1 : p.id ? 2 : /\/(pricing|book)?\/?$|\/(how-setup-works|works-with-your-software)/.test(p.src.replace(/^https?:\/\/[^/]+/, '')) ? 3 : /\/answers\//.test(p.src) ? 4 : /\/integrations\//.test(p.src) ? 5 : 6;
const toks = s => new Set(s.toLowerCase().replace(/[^a-z0-9$ ]+/g, ' ').split(/\s+/).filter(w => w.length > 2));
const jac = (a, b) => { let i = 0; a.forEach(x => { if (b.has(x)) i++; }); return i / (a.size + b.size - i || 1); };
const kept = [], used = {};
pairs.map((p, i) => Object.assign(p, { _r: rank(p), _i: i })).sort((x, y) => x._r - y._r || x._i - y._i).forEach(p => {
  if ((used[p.b] || 0) >= CAP[p.b]) return;
  const qa = toks(p.q), aa = toks(p.a);
  const pool = p.b === 'aic' ? ['aic'] : ['ava', 'ai100x'];
  if (kept.some(k => pool.includes(k.b) && (jac(qa, k._q) > 0.7 || jac(aa, k._a) > 0.55))) return;
  kept.push(Object.assign(p, { _q: qa, _a: aa })); used[p.b] = (used[p.b] || 0) + 1;
});
const brain = kept.map(p => { const o = { b: p.b, q: p.q, a: p.a, src: p.src }; if (p.k) o.k = p.k; if (p.id) o.id = p.id; if (p.core) o.core = 1; if (p.tool) o.tool = 1; return o; });

const counts = brain.reduce((o, p) => (o[p.b] = (o[p.b] || 0) + 1, o), {});
const outFile = path.join(AVA, 'assets', 'ask-brain.json');
fs.writeFileSync(outFile, JSON.stringify({ v: new Date().toISOString().slice(0, 10), n: brain.length, pairs: brain }) + '\n');
console.log('pairs', brain.length, counts, '->', path.relative(AVA, outFile));
