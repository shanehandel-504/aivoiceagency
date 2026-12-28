#!/usr/bin/env node
/* one-price-card.mjs · ONE PRICE CARD PER PRICED PAGE (Shane, Dec 25 2026, v11.1 · Override 8). Same file in both site repos.
   A priced page shows "$497/month + talk time" in one card only, marked data-ava-price-card="1". Every other "$497", "Custom build" and
   "scoped on your call" a visitor can read leaves the body. tools/shane-overrides-guard.mjs holds the pages to it.

     node tools/one-price-card.mjs               dry run: the before-to-after table, nothing is written
     node tools/one-price-card.mjs --write       write the pages (and the FAQ search data that mirrors a changed answer)
     node tools/one-price-card.mjs --only=<text> only pages whose path holds <text>
     node tools/one-price-card.mjs --quiet       totals only

   What it does to a priced page, in order:
     1 CARD    marks the page's one card (homepage #start band · the stamped o27 band · the .plan box on a tool page) or sets one above
               the page links when the search data carries the 497.00 Offer and the page has no card yet.
     2 RULES   exact rewrites of the repeated lines (hero line, table header, "What you pay" row, dashboard chips, answer capsule).
     3 PAGES   exact one-page rewrites (PAGE_RULES below) for lines that need their own words.
     4 DROP    any sentence left outside the card that still holds a price word leaves. A list item or paragraph left empty goes with it.
               An answer left empty gets the one fallback line that points at the card.
     5 DATA    a FAQ answer or question in the page's search data that mirrored a changed line is changed the same way, word for word.
   It never edits inside <script>, <style>, <head> or a comment (the search data swap is an exact string swap of one JSON string).
   Pages it leaves alone: /pricing, cost answers, legal pages, after-call pages, deal rooms, legacy and every noindex page except the two
   homepage mirrors (preview-clean, preview-living-box). /book, /future-of-ai/ and /voice-live/ must stay at zero and are only checked.
   Run it again any time: a clean page prints no row. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { servedPages, priceCards, priceExempt, priceZero, priceFindings, shownWords, offer497, HOMEPAGES, PRICE_MIRRORS } from './shane-overrides-guard.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AIC = !fs.existsSync(path.join(ROOT, 'ai100x'));
const ARG = process.argv.slice(2), WRITE = ARG.includes('--write'), QUIET = ARG.includes('--quiet'), ONLY = (ARG.find((a) => a.startsWith('--only=')) || '').slice(7);

export const ANALOGY = 'One shared AI brain runs your phones. Specialist plug-ins handle each job. Talk time works like your electric or water bill. You pay for what you use. More talk time means more calls answered. More calls answered means more work captured.';
export const BIG = '$497/month + talk time';
export const ITEMS = ['100% Done-For-You', 'Month to month', 'Keep your existing phone number', 'One-time setup scoped on your call', 'System Dashboard included · Custom company &amp; department dashboards available, scoped on your call'];
export const OFFER_LINE = ITEMS.join(' · ');                     // the big price sits right above it, so the card reads as the one offer line
const FALLBACK = (a) => `One monthly price plus talk time. <a href="${a}">See the price card</a> on this page.`;
const CAPSULE = 'One monthly price plus talk time · ';

const BRANDS = {
  ava: { label: 'AVA price', kick: 'Put It on Your Phones', book: '/book?brand=ava', tel: '+14142408930', telText: '(414) 240-8930', ink: '#0B0F17', line: '#0B0F17', go: '#D92D20', goInk: '#FFFFFF', ground: '#F4F6F9' },
  ai100x: { label: 'AI100X price', kick: 'One done-for-you phone room for every location', book: '/book/?brand=ai100x', tel: '+14142408930', telText: '(414) 240-8930', ink: '#0A0D14', line: '#0A0D14', go: '#0052FF', goInk: '#FFFFFF', ground: '#F4F6FA' },
  aic: { label: 'AI Chauffeur price', kick: 'Built, tested and managed for your fleet', book: '/book/?brand=aic', tel: '+14147750019', telText: '(414) 775-0019', ink: '#0D0C0A', line: '#C9933B', go: '#C9933B', goInk: '#0A0A0F', ground: '#F7F5F0' },
};
const brandOf = (page) => (AIC ? 'aic' : page.startsWith('ai100x/') ? 'ai100x' : 'ava');
const site = (page) => page.replace(/^ai100x\//, '');

/* ---------- the cards ---------- */
export const O27_OLD = `<section class="o27" aria-label="AVA price"><div class="o27-c">
<p class="o27-k">100% Done-For-You</p>
<p class="o27-h">$497/month + talk time</p>
<p class="o27-p">We build it. We test it. We run it. Your AI phone agent picks up 24/7 and books the job.</p>
<ul class="o27-l"><li>Month to month</li><li>Keep your existing phone number</li><li>One-time setup scoped on your call</li></ul>
<div class="o27-b"><a class="o27-go" href="/book?brand=ava" data-event="book_click_offer27">Book Your Discovery Call</a><a class="o27-tel" href="tel:+14142408930" data-event="tel_tap_offer27">Call Live &mdash; (414) 240-8930</a></div>
</div></section>`;
export const O27_NEW = `<section class="o27" id="price-card" aria-label="AVA price" data-ava-price-card="1"><div class="o27-c">
<p class="o27-k">Put It on Your Phones</p>
<p class="o27-h">$497/month + talk time</p>
<ul class="o27-l">${ITEMS.map((i) => '<li>' + i + '</li>').join('')}</ul>
<p class="o27-p">${ANALOGY}</p>
<p class="o27-p">We build it. We test it. We run it. Your AI phone agent picks up 24/7 and books the job.</p>
<div class="o27-b"><a class="o27-go" href="/book?brand=ava" data-event="book_click_offer27">Book Your Discovery Call</a><a class="o27-tel" href="tel:+14142408930" data-event="tel_tap_offer27">Call Live &mdash; (414) 240-8930</a></div>
</div></section>`;

/* a page with the 497.00 Offer in its search data and no card of its own gets this one. It carries its own few styles, so no shared file changes. */
export function newCard(brand) {
  const b = BRANDS[brand];
  return `<!-- PRICE-CARD:START · one price card per priced page (tools/one-price-card.mjs) -->
<style>.pc27{background:${b.ground};padding:48px 16px;font-family:inherit}.pc27-c{max-width:760px;margin:0 auto;padding:32px 22px;background:${b.ink};border:2px solid ${b.line};border-radius:14px;color:#E5E7EB;text-align:center}.pc27 .pc27-k{margin:0 0 10px;font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#CBD5E1}.pc27 .pc27-h{margin:0;font-size:clamp(30px,8vw,44px);line-height:1.08;font-weight:800;letter-spacing:-.03em;color:#FFFFFF}.pc27 .pc27-l{list-style:none;margin:18px 0 0;padding:0;display:flex;flex-wrap:wrap;justify-content:center;gap:8px}.pc27 .pc27-l li{margin:0;padding:7px 12px;border:1px solid #4A5060;border-radius:999px;font-size:14px;line-height:1.35;color:#F8FAFC}.pc27 .pc27-l li::before{content:none}.pc27 .pc27-p{margin:16px auto 0;max-width:34em;font-size:16px;line-height:1.55;color:#E5E7EB}.pc27-b{margin-top:22px;display:flex;flex-wrap:wrap;justify-content:center;gap:10px}.pc27-b a{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 22px;border-radius:999px;font-weight:700;font-size:16px;text-decoration:none}.pc27-b .pc27-go{background:${b.go};color:${b.goInk}}.pc27-b .pc27-tel{border:2px solid #8A93A6;color:#FFFFFF}.pc27 a:focus-visible{outline:2px solid #FFFFFF;outline-offset:3px}@media(min-width:821px){.pc27{padding:64px 32px}.pc27-c{padding:44px 40px}}</style>
<section class="pc27" id="price-card" aria-label="${b.label}" data-ava-price-card="1"><div class="pc27-c">
<p class="pc27-k">${b.kick}</p>
<p class="pc27-h">$497/month + talk time</p>
<ul class="pc27-l">${ITEMS.map((i) => '<li>' + i + '</li>').join('')}</ul>
<p class="pc27-p">${ANALOGY}</p>
<div class="pc27-b"><a class="pc27-go" href="${b.book}" data-event="book_click_price_card">Book Your Discovery Call</a><a class="pc27-tel" href="tel:${b.tel}" data-event="tel_tap_price_card">Call Live ${b.telText}</a></div>
</div></section>
<!-- PRICE-CARD:END -->
`;
}

const HOME_OFFER_OLD = '<p class="offer">100% Done-For-You · Month to month · Keep your existing phone number · One-time setup scoped on your call</p>';
const HOME_OFFER_NEW = `<p class="offer">${OFFER_LINE}</p>`;
const HOME_DRAWER = `<details name="start"><summary>How Talk Time Works</summary>\n<div class="tm-drawer" id="d-meter">\n<h3>How Talk Time Works</h3>\n<p>${ANALOGY}</p>\n</div>\n</details>\n`;
const PLAN_UL_OLD = '<ul><li>Month to month</li><li>Keep your existing phone number</li><li>One-time setup scoped on your call</li>';
const PLAN_UL_NEW = '<ul>' + ITEMS.map((i) => '<li>' + i + '</li>').join('');

function swap(html, from, to, n = 1, what = '') {
  const got = html.split(from).length - 1;
  if (got !== n) throw new Error(`${what}: expected ${n}, found ${got}: ${String(from).slice(0, 90)}`);
  return html.split(from).join(to);
}

/* 1 CARD. Returns [html, kind, anchor]. */
function card(page, html) {
  const p = site(page), brand = brandOf(page), cards = priceCards(html);
  if (HOMEPAGES.has(page) || (AIC && page === 'index.html') || PRICE_MIRRORS.has(p)) {
    if (cards.length) return [html, 'home', '#start'];
    const i = html.search(/<section\b[^>]*\bid="start"[^>]*>/), j = html.indexOf('</section>', i);
    if (i < 0 || j < 0) throw new Error('no #start band');
    let s = html.slice(i, j);
    s = s.replace(/(<section\b[^>]*\bid="start")/, '$1 data-ava-price-card="1"');
    s = swap(s, HOME_OFFER_OLD, HOME_OFFER_NEW, 1, 'home offer line');
    if (s.includes('<summary>How Talk Time Works</summary>')) s = swap(s, '<div class="tm-drawer" id="d-talk"><div class="faq">', `<div class="tm-drawer" id="d-talk"><p>${ANALOGY}</p>\n<div class="faq">`, 1, 'talk drawer');
    else s = swap(s, '<div class="tm-pills">\n<details name="start">', '<div class="tm-pills">\n' + HOME_DRAWER + '<details name="start">', 1, 'home drawers');
    if (brand === 'ai100x') s = swap(s, '<summary>How Talk Time Works</summary>', '<summary>Talk Time</summary>', 1, 'short drawer name');   // keeps the band under 60 shown words
    return [html.slice(0, i) + s + html.slice(j), 'home', '#start'];
  }
  if (html.includes('data-ava-price-card="1"')) return [html, 'kept', /class="plan"/.test(html.slice(cards[0][0], cards[0][0] + 200)) ? '#price' : '#price-card'];
  if (html.includes(O27_OLD)) return [swap(html, O27_OLD, O27_NEW, 1, 'o27'), 'o27', '#price-card'];
  if (html.includes('<div class="plan">\n<div class="plan-l">') && html.includes(PLAN_UL_OLD) && html.includes('id="price"')) {
    html = swap(html, '<div class="plan">\n<div class="plan-l">', '<div class="plan" data-ava-price-card="1">\n<div class="plan-l">', 1, 'plan');
    html = swap(html, PLAN_UL_OLD, PLAN_UL_NEW, 1, 'plan list');
    const i = html.indexOf('data-ava-price-card="1"'), j = html.indexOf('</dl>', i);
    if (j < 0) throw new Error('plan: no dashboard list');
    return [html.slice(0, j + 5) + `\n<p class="note mt">${ANALOGY}</p>` + html.slice(j + 5), 'plan', '#price'];
  }
  const s27 = /(<section class="s27wrap" aria-label="Price")(><div class="s27card"><div class="s27c-price">\$497\/month \+ talk time<\/div>)<p>[^<]*<\/p>/;
  if (s27.test(html)) return [html.replace(s27, (m, a, b) => `${a} id="price-card" data-ava-price-card="1"${b}<p>${OFFER_LINE}</p><p>${ANALOGY}</p>`), 's27', '#price-card'];
  for (const [where, from, to, anchor] of CARD_MARKS) if (where === page && html.includes(from)) return [swap(html, from, to, 1, 'card mark'), 'marked', anchor];
  if (!offer497(html)) return [html, 'none', '/pricing'];
  const at = ['<!-- MESH:W3 -->', '</main>', '<!-- ask-band:start -->', '<footer'].map((m) => html.lastIndexOf(m)).find((i) => i > 0);
  if (!at) throw new Error('no place for a card');
  return [html.slice(0, at) + newCard(brand) + html.slice(at), 'new', '#price-card'];
}

/* 2 RULES. [name, find, put]. They run only on words outside the card, never inside a script, a style, the head or a comment. */
const P = '\\$497/month \\+ talk time';
const RULES = [
  ['hero line', new RegExp(`<(span|b)>${P}</\\1> · `, 'g'), ''],
  ['hero box', new RegExp(`<div class="offer"><b>${P}</b><span>Month to month · Keep your existing phone number · One-time setup scoped on your call</span></div>`, 'g'), '<div class="offer"><b>100% Done-For-You</b><span>Month to month · Keep your existing phone number</span></div>'],
  ['answer capsule', new RegExp(`${P} · (?=100% Done-For-You)`, 'g'), CAPSULE],
  ['table header', new RegExp(`(Stress-Tested Operator Build)(?:<small>${P}</small>| \\(${P}\\))`, 'g'), '$1'],
  ['what you pay row', new RegExp(`(<td\\b[^>]*>)${P}(?:, month to month)?(</td>)`, 'g'), (m, a, b, A) => `${a}<a href="${A}">See the price card</a>${b}`],
  ['hero price tile', new RegExp(`<div class="meta-label">// Price</div>(\\s*)<div class="meta-value">${P}</div>`, 'g'), '<div class="meta-label">// Build</div>$1<div class="meta-value">100% Done-For-You</div>'],
  ['stat tile', /<div class="stat-value">\$497<span style="font-size:\.5em;letter-spacing:\.05em;">\/month \+ talk time<\/span><\/div>/g, '<div class="stat-value">24/7</div>'],
  ['stat tile', /<div class="stat-label">\/\/ Month to month, plus talk time<\/div>(\s*)<div class="stat-value stat-number" data-target="497" data-prefix="\$" data-suffix="\/month">\$497\/month<\/div>/g, '<div class="stat-label">// Hours a day AVA answers</div>$1<div class="stat-value stat-number" data-target="24">24</div>'],
  ['column name', new RegExp(`<h4>${P}</h4>`, 'g'), '<h4>One shared AI phone room</h4>'],
  ['column name', new RegExp(`(<th\\b[^>]*>|data-label=")(AVA|AI Chauffeur|AI100X) at ${P}`, 'g'), '$1$2, 100% Done-For-You'],
  ['dashboard chip', new RegExp(`<span class="tier">(?:Included (?:free )?with ${P}|Custom build · scoped on your call)</span>`, 'g'), ''],
  ['dashboard tile', new RegExp(`(<h4>System Dashboard</h4>)<p>Included with ${P}</p>`, 'g'), '$1<p>Comes with your phone room.</p>'],
  ['dashboard tile', /(<h4>(?:Office &amp; (?:Department|Dispatch) Dashboards|Pro Executive Command Dashboard)<\/h4>)<p>Custom build · scoped on your call<\/p>/g, '$1<p>Built around your company. Planned on your Discovery Call.</p>'],
  ['closing line', new RegExp(`(<p class="line">)${P}\\. (Month to month\\. Keep your existing phone number\\.</p>)`, 'g'), '$1100% Done-For-You. $2'],
  ['brand is price, month to month', new RegExp(`\\b(AVA|AI Chauffeur|AI100X) is ${P}, month to month\\. (?=[A-Z])`, 'g'), '$1 is 100% Done-For-You and month to month. '],
  ['brand is price. Month to month', new RegExp(`\\b(AVA|AI Chauffeur|AI100X) is ${P}\\. Month to month\\.`, 'g'), '$1 is month to month.'],
  ['price clause', new RegExp(`,? (?:for|at) ${P}(, month to month)?\\.`, 'g'), '$1.'],
  ['service fee', /\bThe \$497\/month service fee runs\b/g, 'One monthly service fee runs'],
  ['service fee', /\bOne \$497 a month service fee runs\b/g, 'One monthly service fee runs'],
];

/* a page whose own price box becomes the card as it stands: [page, exact opening tag, the same tag with the mark, anchor] */
const CARD_MARKS = [];
export const addCardMarks = (list) => CARD_MARKS.push(...list);

/* exact swaps on the whole file, for the one calculator that prints a yearly price from its script: [page, exact text, new text, times] */
const FILE_SWAPS = [];
export const addFileSwaps = (list) => FILE_SWAPS.push(...list);

/* 3 PAGES. [page path or /pattern/, exact text, new text, times]. One page, one line, its own words. Filled per repo below. */
const PAGE_RULES = [];
export const addPageRules = (list) => PAGE_RULES.push(...list);

/* ---------- reading a page ---------- */
const TAG = /<(?:"[^"]*"|'[^']*'|[^'">])*>/g;
const INLINE = /^<\/?(?:a|abbr|b|bdi|em|i|mark|small|span|strong|sup|sub|u|wbr)\b/i;
const ENT = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', middot: '·', mdash: '—', ndash: '–', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…' };
const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => (e[0] !== '#' ? ENT[e.toLowerCase()] ?? m : String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10))));
const plain = (s) => decode(s.replace(TAG, '')).replace(/[\u00a0\s]+/g, ' ').trim();
const fold = (s) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
const PRICE = /\$\s?497|custom\s+build|scoped\s+on\s+your\s+call/i;
const hasPrice = (s) => PRICE.test(decode(s));
const NOINDEX = /<meta\b[^>]*\bname\s*=\s*["']?(?:robots|googlebot)\b[^>]*\bnoindex/i;

/* the parts of the page the rules may touch: body, outside the card, outside scripts, styles and comments */
function outside(html, fn) {
  const body = html.search(/<body\b/i), keep = [[0, body < 0 ? 0 : body]];
  for (const m of html.matchAll(/<!--[\s\S]*?-->|<(script|style|template)\b[\s\S]*?<\/\1\s*>/gi)) keep.push([m.index, m.index + m[0].length]);
  for (const c of priceCards(html)) keep.push(c);
  keep.sort((a, b) => a[0] - b[0]);
  let out = '', at = 0;
  for (const [a, b] of keep) { if (a < at) { at = Math.max(at, b); continue; } out += fn(html.slice(at, a)) + html.slice(a, b); at = b; }
  return out + fn(html.slice(at));
}

/* 4 DROP. Sentence by sentence inside one block of words. */
function sentences(block) {
  const mask = block.replace(TAG, (t) => '\u0001'.repeat(t.length)), cuts = [0];
  for (const m of mask.matchAll(/[.?!]["'”’)]*\u0001*\s+(?=\u0001*["“(]?[A-Z0-9$])/g)) {
    if (/(?:U\.S|a\.m|p\.m|\bvs|\bNo|\bSt|\bDr|\bMr|\bMs)$/.test(mask.slice(Math.max(0, m.index - 4), m.index))) continue;
    cuts.push(m.index + m[0].length);
  }
  cuts.push(block.length);
  return cuts.slice(0, -1).map((c, i) => block.slice(c, cuts[i + 1]));
}
const balanced = (s) => { let d = 0; for (const t of s.match(TAG) || []) if (INLINE.test(t) && !/^<wbr/i.test(t)) d += t[1] === '/' ? -1 : 1; return d === 0; };
export function dropSentences(block) {
  const lead = block.match(/^\s*/)[0], tail = block.match(/\s*$/)[0], parts = sentences(block.trim()), kept = [];
  for (const s of parts) { if (!hasPrice(s)) kept.push(s); else if (!balanced(s)) return null; }
  return lead + kept.join('').trim() + tail;
}

function strip(page, html, anchor, log) {
  const note = (rule, from, to) => log.push({ rule, from: plain(from).slice(0, 900), to: plain(to).slice(0, 900) });
  return outside(html, (chunk) => {
    if (!hasPrice(chunk)) return chunk;
    for (const [name, rx, put] of RULES) chunk = chunk.replace(rx, (...m) => { const to = typeof put === 'function' ? put(...m.slice(0, -2), anchor) : put.replace(/\$(\d)/g, (_, d) => m[d] ?? ''); note(name, m[0], to); return to; });
    for (const [where, from, to, n] of PAGE_RULES) {
      if (!(where instanceof RegExp ? where.test(page) : where === page) || !chunk.includes(from)) continue;
      const got = chunk.split(from).length - 1; if (n && got !== n) throw new Error(`${page}: expected ${n}, found ${got}: ${from.slice(0, 80)}`);
      chunk = chunk.split(from).join(to.replace(/\{A\}/g, anchor)); note('page rule', from, to);
    }
    if (!hasPrice(chunk)) return chunk;
    /* block by block: a block is the words between two tags that are not inline */
    const toks = []; let at = 0;
    for (const m of chunk.matchAll(TAG)) { if (INLINE.test(m[0])) continue; if (m.index > at) toks.push({ text: chunk.slice(at, m.index) }); toks.push({ tag: m[0] }); at = m.index + m[0].length; }
    if (at < chunk.length) toks.push({ text: chunk.slice(at) });
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i]; if (t.tag !== undefined || !hasPrice(t.text)) continue;
      const next = dropSentences(t.text);
      if (next === null) { log.push({ rule: 'LEFT (tags cross the sentence)', from: plain(t.text).slice(0, 200), to: '' }); continue; }
      if (plain(next)) { note('drop sentence', t.text, next); t.text = next; continue; }
      const open = toks[i - 1]?.tag || '', close = toks[i + 1]?.tag || '', name = (open.match(/^<([a-z0-9]+)/i) || [])[1], before = toks.slice(0, i - 1).reverse().find((x) => x.tag || (x.text || '').trim())?.tag || '';
      if (!name || !new RegExp('^</' + name + '\\s*>$', 'i').test(close)) { log.push({ rule: 'LEFT (no home for the line)', from: plain(t.text).slice(0, 200), to: '' }); continue; }
      if (/^(p|dd)$/i.test(name) && /^<\/(summary|h[2-6]|dt)\s*>$/i.test(before)) { t.text = FALLBACK(anchor); note('answer points at the card', next || toks[i].text, t.text); continue; }
      if (/^(p|li|small)$/i.test(name)) { note('drop the whole ' + name, t.text, ''); t.text = ''; toks[i - 1].tag = ''; toks[i + 1].tag = ''; continue; }
      log.push({ rule: 'LEFT (the whole <' + name + '> is price words)', from: plain(t.text).slice(0, 200), to: '' });
    }
    return toks.map((x) => x.tag ?? x.text).join('');
  });
}

/* the same change on a plain string: used for the FAQ search data that mirrors a changed line */
function rewritePlain(page, text) {
  let s = text;
  for (const [, rx, put] of RULES) if (typeof put === 'string' && !/[<>]/.test(rx.source + put)) s = s.replace(rx, put);
  for (const [where, from, to] of PAGE_RULES) { const f = plain(from), t = plain(to.replace(/\{A\}/g, '#')); if ((where instanceof RegExp ? where.test(page) : where === page) && f && s.includes(f)) s = s.split(f).join(t); }
  if (!PRICE.test(s)) return s;
  const d = dropSentences(s);
  return d === null ? null : d.trim() || plain(FALLBACK('#'));
}

/* 5 DATA. Only "text" and "name" strings that were word for word on the page before and are not after. */
function syncData(page, before, html, log) {
  const tidy = (t) => fold(t.replace(/\s+/g, ' ').replace(/ ([.,;:!?)])/g, '$1').replace(/\( /g, '(').trim());   // the space an inline tag leaves before a full stop
  const flatWords = (h) => tidy(shownWords(h).replace(/\s*\u0001\s*/g, ' ')), was = flatWords(before), now = flatWords(html);
  return html.replace(/(<script\b[^>]*ld\+json[^>]*>)([\s\S]*?)(<\/script\s*>)/gi, (all, a, body, z) => a + body.replace(/("(?:text|name)"\s*:\s*)("(?:[^"\\]|\\.)*")/g, (m, key, lit) => {
    let v; try { v = JSON.parse(lit); } catch { return m; }
    const n = tidy(v);
    if (!PRICE.test(v) || n.length < 12 || (/name/.test(key) && !/\?$/.test(n)) || !was.includes(n) || now.includes(n)) return m;
    const to = rewritePlain(page, v.replace(/\s+/g, ' ').trim());
    if (to === null || !now.includes(tidy(to))) { log.push({ rule: 'LEFT (search data line has no twin on the page)', from: v.slice(0, 200), to: to || '' }); return m; }
    log.push({ rule: 'search data follows the page', from: v.slice(0, 200), to: to.slice(0, 200) });
    return key + JSON.stringify(to);
  }) + z);
}

export function transform(page, html) {
  const log = [], before = html;
  if (priceZero(page)) return { html, log, kind: 'left alone' };
  if (priceExempt(page, html)) {                                  // their own words stay. An indexed one that carries the stamped band gets the same stamped card
    if (NOINDEX.test(html) || !html.includes(O27_OLD)) return { html, log, kind: 'left alone' };
    return { html: swap(html, O27_OLD, O27_NEW, 1, 'o27'), log: [{ rule: 'card: o27 (stamped band only)', from: '', to: 'data-ava-price-card="1"' }], kind: 'stamped band only' };
  }
  let kind, anchor; [html, kind, anchor] = card(page, html);
  if (kind !== 'kept' && kind !== 'none' && html !== before) log.push({ rule: 'card: ' + kind, from: '', to: 'data-ava-price-card="1"' });
  for (const [where, from, to, n] of FILE_SWAPS) if (where === page && html.includes(from)) { html = swap(html, from, to, n || 1, 'file swap'); log.push({ rule: 'file swap', from: from.trim().slice(0, 200), to: to.trim().slice(0, 200) }); }
  html = strip(page, html, anchor, log);
  html = syncData(page, before, html, log);
  for (const m of html.matchAll(/<script\b[^>]*ld\+json[^>]*>([\s\S]*?)<\/script\s*>/gi)) JSON.parse(m[1]);   // every search data block still parses, or the run stops here
  return { html, log, kind };
}

async function main() {
  const extra = path.join(path.dirname(fileURLToPath(import.meta.url)), AIC ? 'one-price-card.aic.mjs' : 'one-price-card.ava.mjs');
  if (fs.existsSync(extra)) { const x = await import(extra); addPageRules(x.default); addCardMarks(x.marks || []); addFileSwaps(typeof x.swaps === 'function' ? x.swaps({ ANALOGY, ITEMS }) : x.swaps || []); }
  const count = {}, rows = []; let changed = 0, left = 0;
  for (const page of servedPages(ROOT)) {
    if (ONLY && !page.includes(ONLY)) continue;
    const file = path.join(ROOT, page), html = fs.readFileSync(file, 'utf8');
    let r; try { r = transform(page, html); } catch (e) { console.log(`STOPPED ${page}: ${e.message}`); left++; continue; }
    const still = priceFindings(page, r.html);
    if (r.html === html && !still.length) continue;
    if (r.html !== html) { changed++; if (WRITE) fs.writeFileSync(file, r.html); }
    for (const l of r.log) { count[l.rule] = (count[l.rule] || 0) + 1; if (/^LEFT/.test(l.rule)) left++; }
    rows.push({ page, kind: r.kind, log: r.log, still });
  }
  if (!QUIET) for (const r of rows) {
    console.log(`\n${r.page}  [${r.kind}]`);
    for (const l of r.log) console.log(`  ${l.rule}\n      - ${l.from}\n      + ${l.to}`);
    for (const f of r.still) console.log(`  STILL ${f.rule} x${f.count}: ${f.first}`);
  }
  console.log('\nRULE COUNTS'); for (const [k, v] of Object.entries(count).sort((a, b) => b[1] - a[1])) console.log(String(v).padStart(5) + '  ' + k);
  const bad = rows.filter((r) => r.still.length).length;
  console.log(`\nONE PRICE CARD: ${changed} page(s) ${WRITE ? 'written' : 'would change (dry run)'} · ${bad} page(s) still break the rule · ${left} line(s) left for a page rule`);
  return bad || left ? 1 : 0;
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) process.exitCode = await main();
