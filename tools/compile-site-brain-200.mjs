#!/usr/bin/env node
// compile-site-brain-200.mjs · builds assets/data/site-brain-2027.json, the 200-pair Ask brain that
// api/_ask/brain.js reads for aivoiceagency.ai, ai100x.ai and aichauffeur.ai. Plain Node, no packages.
//
// Sources, in priority order (first one wins on a duplicate):
//   1. assets/data/site-brain-core-60.json   the core owner Q&A pack (already scrubbed by hand)
//   2. assets/ask-brain.json                 the pairs already live through /api/ask
//   3. FAQPage JSON-LD on every sitemap page of aivoiceagency (and its ai100x folder) and aichauffeur
// Every pair passes the same guards or it is dropped (never rewritten here):
//   words law (banned words, per-minute prices, "starts at", retired prices, she/her),
//   black-box law (api/_ask/blackbox.js), positive wording (says what it does),
//   phones (only 414-240-8930 and 414-775-0019), no client counts, reviews or results,
//   and the AI Chauffeur words ("the office" or "your team", texts instead of alerts) on aic pairs.
// It keeps the first 200 clean pairs. With fewer than 200 clean pairs it writes what is clean and
// says the real count. Nothing is invented.
//
// Run from the aivoiceagency repo root:
//   node tools/compile-site-brain-200.mjs [path-to-aichauffeur-checkout]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BLACKBOX = require(path.join(ROOT, 'api', '_ask', 'blackbox.js'));
const TARGET = 210; // Dec 14 2026: +10 Maps, weather, solar, consultation and limo pairs on top of the 200

const aicArg = process.argv[2] ? path.resolve(process.argv[2]) : null;
const AIC = [aicArg, path.resolve(ROOT, '..', 'aichauffeur')].find(p => p && fs.existsSync(path.join(p, 'sitemap.xml'))) || null;

// ---- guards
const BANNED = /\bAI receptionist|sounds?\s+(like\s+a\s+)?human|guarantee|unlimited|warm transfer|whisper|\bsamples?\b|\bstart(s|ing)?\s+at\b|plans start|\bfrom \$\d|\d+\s*(cents|¢)|per[-\s]minute|a minute\b|\$9\d\d\b|\$1,6\d\d|no setup fee|never made up|never invent|never guess|\bshe\b|\bher\b|live handoff|appointment centers?|hoping someone picks up/i;
const NEGATIVE = /\b(never|not|no|none|nobody|nothing|cannot|without|zero|neither|nor)\b|n['’]t\b/i;
const RESULTS = /\b\d[\d,]*\+?\s*(clients|customers|businesses|companies|shops|fleets|reviews|stars?)\b|\b(5|five)[-\s]star|testimonial|case stud|\b100\s*%|\btrusted by\b/i;
const PHONE = /\(?\b\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g;
const OK_PHONES = new Set(['4142408930', '4147750019']);
const AIC_WORDS = /\bdesk\b|\balerts?\b|ai reservation desk/i;

function failing(p) {
  const t = p.q + ' ' + p.a;
  if (!p.q || !p.a || p.a.length < 20) return 'empty';
  if (BANNED.test(t)) return 'words';
  if (BLACKBOX.named(t)) return 'blackbox';
  if (NEGATIVE.test(p.a)) return 'positive';
  if (RESULTS.test(t)) return 'results';
  for (const m of t.match(PHONE) || []) if (!OK_PHONES.has(m.replace(/\D/g, ''))) return 'phone';
  if (p.b === 'aic' && AIC_WORDS.test(t)) return 'aic-words';
  return '';
}

const strip = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/&#39;|&rsquo;/g, '’').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const norm = s => strip(s).toLowerCase().replace(/[^a-z0-9$ ]+/g, ' ').replace(/\s+/g, ' ').trim();
const toks = s => new Set(norm(s).split(' ').filter(w => w.length > 2));
const jac = (a, b) => { let i = 0; a.forEach(x => { if (b.has(x)) i++; }); return i / (a.size + b.size - i || 1); };
const POOL = b => (b === 'aic' ? ['aic'] : ['ava', 'ai100x']);

const kept = [];
const dropped = {};
const seenQ = new Set();
function offer(p, from) {
  p.q = strip(p.q); p.a = strip(p.a);
  const why = failing(p);
  if (why) { dropped[why] = (dropped[why] || 0) + 1; return; }
  const key = p.b + '|' + norm(p.q);
  if (seenQ.has(key)) { dropped.duplicate = (dropped.duplicate || 0) + 1; return; }
  const qa = toks(p.q), aa = toks(p.a);
  if (kept.some(k => POOL(p.b).includes(k.p.b) && (jac(qa, k.qa) > 0.75 || jac(aa, k.aa) > 0.7))) {
    dropped['near-duplicate'] = (dropped['near-duplicate'] || 0) + 1; return;
  }
  seenQ.add(key);
  kept.push({ p, qa, aa, from });
}

// ---- 1. core pack
const core = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'data', 'site-brain-core-60.json'), 'utf8'));
const HOME = { ava: 'https://aivoiceagency.ai/', ai100x: 'https://ai100x.ai/', aic: 'https://aichauffeur.ai/' };
for (const c of core.cards) {
  const tool = c.site === 'tools';
  const b = c.site === 'aic' ? 'aic' : c.site === 'ai100x' ? 'ai100x' : 'ava';
  const p = { b, q: c.question, a: c.answer, src: tool ? 'https://aivoiceagency.ai/tools/' : HOME[b], k: (c.keywords || []).join(' '), id: c.id, core: 1 };
  if (tool) p.tool = 1;
  offer(p, 'core');
}

// ---- 2. the live brain
const live = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'ask-brain.json'), 'utf8'));
for (const x of live.pairs) offer(Object.assign({}, x), 'ask-brain');

// ---- 3. FAQPage JSON-LD on sitemap pages (verified: in a sitemap, not noindex)
function sitemapFiles(root, sm) {
  const f = path.join(root, sm);
  if (!fs.existsSync(f)) return [];
  return [...fs.readFileSync(f, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]).map(u => {
    const p = u.replace(/^https?:\/\/[^/]+/, '').replace(/\/$/, '');
    const cands = [path.join(root, p, 'index.html'), path.join(root, p + '.html'), path.join(root, p)];
    const file = cands.find(c => fs.existsSync(c) && fs.statSync(c).isFile());
    return file ? { url: u, file } : null;
  }).filter(Boolean);
}
function faqs(html) {
  const out = [];
  for (const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    let j; try { j = JSON.parse(m[1]); } catch (e) { continue; }
    for (const n of [].concat(j['@graph'] || j)) {
      if (!n || n['@type'] !== 'FAQPage') continue;
      for (const e of [].concat(n.mainEntity || [])) if (e && e.name && e.acceptedAnswer) out.push({ q: e.name, a: e.acceptedAnswer.text });
    }
  }
  return out;
}
const pages = sitemapFiles(ROOT, 'sitemap.xml').map(x => Object.assign(x, { b: 'ava' }))
  .concat(sitemapFiles(path.join(ROOT, 'ai100x'), 'sitemap.xml').map(x => Object.assign(x, { b: 'ai100x' })))
  .concat(AIC ? sitemapFiles(AIC, 'sitemap.xml').map(x => Object.assign(x, { b: 'aic' })) : []);
let faqSeen = 0;
for (const pg of pages) {
  const h = fs.readFileSync(pg.file, 'utf8');
  if (/name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(h)) continue;
  for (const f of faqs(h)) {
    faqSeen++;
    const p = { b: pg.b, q: f.q, a: f.a, src: pg.url };
    if (/\/tools\//.test(pg.url)) p.tool = 1;
    offer(p, 'faq');
  }
}

// ---- write
const brain = kept.slice(0, TARGET).map(({ p }) => {
  const o = { b: p.b, q: p.q, a: p.a, src: p.src };
  if (p.k) o.k = p.k; if (p.id) o.id = p.id; if (p.core) o.core = 1; if (p.tool) o.tool = 1;
  return o;
});
const by = (arr, f) => arr.reduce((o, x) => (o[f(x)] = (o[f(x)] || 0) + 1, o), {});
const out = {
  v: '2026-12-13',
  n: brain.length,
  note: 'Compiled by tools/compile-site-brain-200.mjs from the core pack, assets/ask-brain.json and live FAQPage schema. Positive wording only.',
  pairs: brain
};
fs.mkdirSync(path.join(ROOT, 'assets', 'data'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'assets', 'data', 'site-brain-2027.json'), JSON.stringify(out) + '\n');
console.log('clean pairs available:', kept.length, '· written:', brain.length, '(target ' + TARGET + ')');
console.log('from:', by(kept.slice(0, TARGET), k => k.from), '· brands:', by(brain, p => p.b));
console.log('faq entries read:', faqSeen, '· aichauffeur checkout:', AIC ? 'yes' : 'not found');
console.log('dropped:', dropped);
if (brain.length < TARGET) console.log('NOTE: fewer than ' + TARGET + ' clean pairs exist; shipped the real count.');
