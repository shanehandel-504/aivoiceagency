#!/usr/bin/env node
// SHANE OVERRIDES GUARD (Dec 23 2026). Keeps the owner's standing overrides on the pages we serve.
// The overrides themselves live in Drive: 00-LIVE-BRAIN/00-SHANE-LOCKED-OVERRIDES.md. Same file in both site repos.
//
//   node tools/shane-overrides-guard.mjs            every served page. Exit 1 on anything that is not on the known list
//   node tools/shane-overrides-guard.mjs --strict   the known list counts too
//   node tools/shane-overrides-guard.mjs --report   list everything, always exit 0
//   node tools/shane-overrides-guard.mjs --staged   read what is about to be committed (the git index), not the files on disk. The pre-commit hook uses this
//   node tools/shane-overrides-guard.mjs --write-known   save today's findings as the known list (owner's say only)
//
// It fails on: (a) a link that sends a visitor to the outside booking widget, (b) the "in 5 seconds" callback words on a homepage,
// (c) the callback form on a homepage, (d) "meet with the founder", (e) a visible "Made with AI" label,
// (g) HOMEPAGE DOORS (Shane, Dec 26 2026, Wave 1): each homepage carries a 1-tap Call link, a link to our own /book page and one
//     1-tap browser talk door. The door is the Chirp "Push to talk" button or the Talk Live button. Either passes.
// (h) TALK WORDS (Shane, Dec 27 2026): the browser voice door is named "Push to talk" on every page. "Let's Chat", "Push to Chat" and
//     "Talk or type" are retired, and the word "chat" belongs to the Ask Chirp box alone. The words of a recording are left as recorded: a
//     "Read the words" drawer (data-rw-box) and a transcript in the search data quote the audio word for word. Pages marked noindex keep
//     their own words, apart from the homepage copies listed in PRICE_MIRRORS.
// (f) ONE PRICE CARD PER PRICED PAGE (Shane, Dec 25 2026, v11.1): a page that shows $497 carries exactly one element marked
//     data-ava-price-card="1", and every visible "$497", "Custom build" and "scoped on your call" sits inside it. /book, /future-of-ai/ and
//     /voice-live/ carry no card and no $497. A 497.00 USD Offer in the page's search data needs the one card; the three zero pages carry none.
//     /pricing, cost answers, legal pages, after-call pages, deal rooms and noindex pages keep their own words (at most one card).
//
// THE ONE SWITCH: tools/shane-overrides-known.json holds what was already live when the guard arrived. Those lines are reported and
// do not fail a run. Set "hardFail" to true in that file and every finding fails, known or not.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const HOMEPAGES = new Set(['index.html', 'ai100x/index.html']);
export const RULES = {
  'booking-link': 'A link sends the visitor out to the booking widget. Keep the calendar on our own /book page.',
  'five-seconds': 'The "in 5 seconds" callback words are on a homepage.',
  'callback-form': 'The callback form is on a homepage.',
  'founder': 'Say "meet with our team".',
  'made-with-ai': 'A written "Made with AI" label is visible.',
  'home-doors': 'A homepage must carry a 1-tap Call link, a link to our own /book page and one browser talk door ("Push to talk" or Talk Live).',
  'talk-words': 'The browser voice door is named "Push to talk". Take out "Let\'s Chat", "Push to Chat" and "Talk or type".',
  'chat-word': 'The word "chat" belongs to the Ask Chirp box alone. Say "Push to talk" for voice, or move the words into the Ask Chirp box.',
  'price-card-count': 'A page that shows $497 carries exactly one price card: one element marked data-ava-price-card="1".',
  'price-card-words': 'The one price card must show "$497/month + talk time".',
  'price-outside-card': '"$497", "Custom build" or "scoped on your call" is visible outside the one price card. Move it into the card or take it out.',
  'price-zero-page': '/book, /future-of-ai/ and /voice-live/ show no price card and no $497, and carry no 497.00 Offer in their search data.',
  'price-offer-data': 'The search data has a 497.00 USD Offer, so the page needs exactly one price card.',
};

const ENT = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };
const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
  if (e[0] !== '#') return ENT[e.toLowerCase()] ?? m;
  const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
});
const flat = (s) => decode(s).replace(/[\u00a0\u2011\s]+/g, (m) => (m.includes('\u2011') ? '-' : ' ')).trim();
const TAG = /<(?:"[^"]*"|'[^']*'|[^'">])*>/g;

// The words a person (or a search engine) reads: text, spoken labels, share-card words and the schema block. No code, no styles.
export function wordsOf(html) {
  const out = [];
  let h = html.replace(/<!--[\s\S]*?-->/g, ' ');
  h = h.replace(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi, (_, attrs, body) => { if (/ld\+json/i.test(attrs)) out.push(body); return ' '; });
  h = h.replace(/<style\b[\s\S]*?<\/style\s*>/gi, ' ');
  for (const t of h.match(TAG) || []) for (const a of t.matchAll(/\s(?:alt|title|aria-label|placeholder|content|value)\s*=\s*("[^"]*"|'[^']*')/gi)) out.push(a[1].slice(1, -1));
  // An inline tag or a line break is a space ("in <b>5</b><br>seconds"); a block tag is a wall, so two boxes never read as one sentence.
  out.push(h.replace(TAG, (t) => (/^<\/?(?:a|abbr|b|bdi|em|i|mark|small|span|strong|sup|sub|u|wbr|br)\b/i.test(t) ? ' ' : ' \u0001 ')));
  return out.map(flat).join(' \u0001 ');
}

export function outsideBookingLinks(html) {
  // Inline scripts stay in on purpose: a link written by a script is still a link the visitor taps.
  const h = html.replace(/<!--[\s\S]*?-->/g, ' '), hits = [];
  for (const m of h.matchAll(/<a\b(?:"[^"]*"|'[^']*'|[^'">])*?\shref\s*=\s*\\?(?:"([^"]*)|'([^']*)|([^\s"'>]+))/gi)) {
    const url = decode(m[1] ?? m[2] ?? m[3] ?? '').trim();
    if (/^(?:https?:)?\/\/(?:[\w-]+\.)*(?:leadconnectorhq|msgsndr)\.com(?:[:/?#\\]|$)/i.test(url)) hits.push(url.replace(/[?#].*$/, '').slice(0, 60));
  }
  return hits;
}

const COUNT = (s, rx) => [...s.matchAll(rx)].map((m) => m[0]);

// ---- HOMEPAGE DOORS (Shane, Dec 26 and 27 2026): 1-tap Call + our own /book + one browser talk door ("Push to talk" or Talk Live) ----
export function missingDoors(html) {
  const h = html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|template)\b[\s\S]*?<\/\1\s*>/gi, ' '), out = [];
  const hrefs = [...h.matchAll(/<a\b(?:"[^"]*"|'[^']*'|[^'">])*?\shref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi)].map((m) => decode(m[1] ?? m[2] ?? m[3] ?? '').trim());
  if (!hrefs.some((u) => /^tel:\+?\d/i.test(u))) out.push('no 1-tap Call link');
  if (!hrefs.some((u) => /^(?:https:\/\/(?:www\.)?(?:aivoiceagency|aichauffeur|ai100x)\.ai)?\/book(?:[\/?#]|$)/i.test(u))) out.push('no link to our own /book page');
  const push = /<(?:"[^"]*"|'[^']*'|[^'">])*?\sdata-(?:aa|pt)-go(?=[\s=>\/])/i.test(h) && /\bpush to talk\b/i.test(shownWords(html) + ' ' + wordsOf(html));
  const talk = /<(?:"[^"]*"|'[^']*'|[^'">])*?\sdata-tt-talk(?=[\s=>\/])/i.test(h);
  if (!push && !talk) out.push('no browser talk door ("Push to talk" or Talk Live)');
  return out;
}

// where each element that an opening-tag pattern finds starts and ends: that tag through its own closing tag
function elementSpans(html, openRx) {
  const dead = [...html.matchAll(/<!--[\s\S]*?-->|<(script|style|template)\b[\s\S]*?<\/\1\s*>/gi)].map((m) => [m.index, m.index + m[0].length]);
  const live = (i) => !dead.some(([a, b]) => i >= a && i < b), spans = [];
  for (const m of html.matchAll(openRx)) {
    if (!live(m.index)) continue;
    const rx = new RegExp('<(/?)' + m[1] + '\\b(?:"[^"]*"|\'[^\']*\'|[^\'">])*>', 'gi'); rx.lastIndex = m.index + m[0].length;
    let depth = 1, end = html.length;
    for (let t; (t = rx.exec(html));) { if (!live(t.index)) continue; depth += t[1] ? -1 : (/\/>$/.test(t[0]) ? 0 : 1); if (!depth) { end = t.index + t[0].length; break; } }
    spans.push([m.index, end]);
  }
  return spans;
}
const marked = (attr) => new RegExp('<([a-z][\\w-]*)\\b(?:"[^"]*"|\'[^\']*\'|[^\'">])*?\\s(?:' + attr + ')(?=[\\s=>\\/])(?:"[^"]*"|\'[^\']*\'|[^\'">])*>', 'gi');

// ---- TALK WORDS (Shane, Dec 27 2026): the voice door is "Push to talk"; "chat" belongs to the Ask Chirp box alone ----
export const OLD_TALK = /\blet['\u2019]s\s+chat\b|\bpush\s+to\s+chat\b|\btalk\s+or\s+type\b/gi;
export const CHAT_WORD = /\bchat(?:s|ting|ted)?\b(?![\s-]*bots?\b)/gi;   // "chatbot" and "chat bot" name other people's products, not a door of ours
// What a visitor or a search engine reads, without the words of a recording. With { ask: true } the Ask Chirp box is left out too.
export function talkWords(html, { ask = false } = {}) {
  let h = html.replace(/<!--[\s\S]*?-->/g, ' ');
  const out = [], cut = (attr) => { for (const [a, b] of elementSpans(h, marked(attr)).sort((x, y) => y[0] - x[0])) h = h.slice(0, a) + ' \u0001 ' + h.slice(Math.max(a, b)); };
  cut('data-rw-box'); if (ask) cut('data-future-band|data-ask-ai');
  const read = (o, key) => {
    if (typeof o === 'string') { if (key !== 'transcript' && !/^(?:[a-z][\w+.-]*:|\/|#)/i.test(o.trim())) out.push(o); return; }
    if (Array.isArray(o)) return o.forEach((v) => read(v, key));
    if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) read(v, k);
  };
  h = h.replace(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi, (_, attrs, body) => { if (/ld\+json/i.test(attrs)) { try { read(JSON.parse(body)); } catch { /* the search audit reports a block that does not parse */ } } return ' '; });
  h = h.replace(/<(style|template)\b[\s\S]*?<\/\1\s*>/gi, ' ');
  for (const t of h.match(TAG) || []) {
    const url = /^<meta\b/i.test(t) && /\b(?:property|name)\s*=\s*["']?[\w:.-]*(?:url|image)\b/i.test(t);
    for (const a of t.matchAll(/\s(alt|title|aria-label|placeholder|content|value|data-h|data-q)\s*=\s*("[^"]*"|'[^']*')/gi)) if (!url && !/^["'](?:https?:)?\/\//i.test(a[2])) out.push(a[2].slice(1, -1));
  }
  out.push(h.replace(TAG, (t) => (/^<\/?(?:a|abbr|b|bdi|em|i|mark|small|span|strong|sup|sub|u|wbr|br)\b/i.test(t) ? ' ' : ' \u0001 ')));
  return out.map(flat).join(' \u0001 ');
}
export const talkExempt = (page, html) => !PRICE_MIRRORS.has(site(page)) && (/^legacy(?:\/|$)/.test(site(page)) || /<meta\b[^>]*\bname\s*=\s*["']?(?:robots|googlebot)\b[^>]*\bnoindex/i.test(html));
export function talkFindings(page, html) {
  if (talkExempt(page, html)) return [];
  const out = [], add = (rule, s, rx) => {
    const n = COUNT(s, rx).length, near = n && s.match(new RegExp('.{0,30}(?:' + rx.source + ').{0,30}', 'i'));
    if (n) out.push({ rule, page, count: n, first: near[0].replace(/\u0001/g, '|').trim().slice(0, 80) });
  };
  add('talk-words', talkWords(html), OLD_TALK);
  add('chat-word', talkWords(html, { ask: true }).replace(OLD_TALK, ' '), CHAT_WORD);
  return out;
}

// ---- ONE PRICE CARD PER PRICED PAGE (Shane, Dec 25 2026, v11.1) ----
export const PRICE_WORDS = /\$\s?497|custom\s+build|scoped\s+on\s+your\s+call/gi;
const site = (page) => page.replace(/^ai100x\//, '');
export const PRICE_MIRRORS = new Set(['preview-clean/index.html', 'preview-living-box/index.html', 'preview-round2/index.html', 'preview-master-2028/index.html']);   // noindex copies of a homepage, held to the homepage rule
export const priceZero = (page) => /^(?:book|future-of-ai|voice-live)(?:\/|\.html$)/.test(site(page));
export function priceExempt(page, html) {
  const p = site(page);
  if (PRICE_MIRRORS.has(p)) return false;
  if (/^(?:pricing|proposal|legacy|your-call|your-plan|trip|booked)(?:\/|\.html$)/.test(p) || /^(?:terms|privacy|sms-policy)(?:\/|\.html$)/.test(p)) return true;
  if (/^answers\/[^/]*(?:cost|how-much|worth-it)[^/]*(?:\/|\.html$)/.test(p)) return true;   // answers whose topic is what it costs
  return /<meta\b[^>]*\bname\s*=\s*["']?(?:robots|googlebot)\b[^>]*\bnoindex/i.test(html);
}
// where each card starts and ends: the tag that carries the mark, through its own closing tag
export function priceCards(html) {
  return elementSpans(html, /<([a-z][\w-]*)\b(?:"[^"]*"|'[^']*'|[^'">])*?\sdata-ava-price-card\s*=\s*(?:"1"|'1'|1(?=[\s>\/]))(?:"[^"]*"|'[^']*'|[^'">])*>/gi);
}
// what a visitor reads in the body: text, plus the labels a browser shows or speaks (data-h is the phone table label, data-q a preset question)
export function shownWords(html) {
  const at = html.search(/<body\b/i); let h = (at < 0 ? html : html.slice(at)).replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|template)\b[\s\S]*?<\/\1\s*>/gi, ' ');
  const out = [];
  for (const t of h.match(TAG) || []) for (const a of t.matchAll(/\s(alt|title|aria-label|placeholder|value|data-[\w-]+)\s*=\s*("[^"]*"|'[^']*')/gi)) if (!/^data-(?:event|ava-price-card)$/i.test(a[1])) out.push(a[2].slice(1, -1));
  out.push(h.replace(TAG, (t) => (/^<\/?(?:a|abbr|b|bdi|em|i|mark|small|span|strong|sup|sub|u|wbr|br)\b/i.test(t) ? ' ' : ' \u0001 ')));
  return out.map(flat).join(' \u0001 ');
}
export function offer497(html) {
  let n = 0;
  const walk = (o) => {
    if (Array.isArray(o)) return o.forEach(walk);
    if (!o || typeof o !== 'object') return;
    if ([].concat(o['@type'] || []).includes('Offer') && parseFloat(o.price) === 497 && String(o.priceCurrency || 'USD').toUpperCase() === 'USD') n++;
    Object.values(o).forEach(walk);
  };
  for (const m of html.replace(/<!--[\s\S]*?-->/g, ' ').matchAll(/<script\b[^>]*ld\+json[^>]*>([\s\S]*?)<\/script\s*>/gi)) { try { walk(JSON.parse(m[1])); } catch { /* the search audit reports a block that does not parse */ } }
  return n;
}
export function priceFindings(page, html) {
  const cards = priceCards(html), n = cards.length, out = [], add = (rule, count, first) => out.push({ rule, page, count, first: String(first).slice(0, 80) });
  if (priceZero(page)) {
    const hits = COUNT(shownWords(html), /\$\s?497/g), offers = offer497(html);
    if (n || hits.length || offers) add('price-zero-page', n + hits.length + offers, n ? 'a price card' : hits[0] || 'a 497.00 Offer in the search data');
    return out;
  }
  if (priceExempt(page, html)) { if (n > 1) add('price-card-count', n, n + ' price cards'); return out; }
  let rest = html; for (const [a, b] of [...cards].reverse()) rest = rest.slice(0, a) + ' ' + rest.slice(b);
  const all = shownWords(html), outside = [...shownWords(rest).matchAll(new RegExp('.{0,30}(?:' + PRICE_WORDS.source + ').{0,30}', 'gi'))].map((m) => m[0].replace(/\u0001/g, '|').trim());
  const shows = /\$\s?497/.test(all), offers = offer497(html);
  if (n > 1 || (shows && n !== 1)) add('price-card-count', Math.max(n, 1), n + ' price cards on a page that shows $497');
  if (n === 1 && !/\$497\s?\/\s?month \+ talk time/.test(shownWords(html.slice(cards[0][0], cards[0][1])))) add('price-card-words', 1, 'the card does not show $497/month + talk time');
  if (outside.length) add('price-outside-card', outside.length, outside[0]);
  if (offers && n !== 1) add('price-offer-data', 1, n + ' price cards beside a 497.00 Offer');
  return out;
}
export function check(page, html) {
  const found = [], words = wordsOf(html), add = (rule, hits) => { if (hits.length) found.push({ rule, page, count: hits.length, first: hits[0].slice(0, 80) }); };
  add('booking-link', outsideBookingLinks(html));
  if (HOMEPAGES.has(page)) {
    add('five-seconds', COUNT(words, /\bcall(?:s|ed|ing)?\s+(?:my\s+phone|me|you|your\s+phone)(?:\s+back)?\s+in\s+(?:5|five)\s+sec(?:ond)?s?\b/gi));
    const live = html.replace(/<!--[\s\S]*?-->/g, ' '), marks = COUNT(live, /<(?:"[^"]*"|'[^']*'|[^'">])*?\sdata-(?:cbx|cbi|cb)(?=[\s=>\/])/gi).map(() => 'callback box');
    for (const f of live.match(/<form\b[\s\S]*?<\/form\s*>/gi) || []) {
      if (/data-cbi/i.test(f)) continue;   // counted above
      if (/type\s*=\s*["']?tel\b/i.test(f) && (f.match(/type\s*=\s*["']?checkbox\b/gi) || []).length >= 2) marks.push('phone form with two boxes');
    }
    add('callback-form', marks);
    add('home-doors', missingDoors(html));
  }
  add('founder', COUNT(words, /\bmeet(?:ing|s)?\s+(?:up\s+)?(?:with\s+)?(?:the|our)\s+founder\b/gi));
  add('made-with-ai', COUNT(words, /\bmade\s+with\s+ai\b/gi));
  found.push(...priceFindings(page, html));
  found.push(...talkFindings(page, html));
  return found;
}

// ---- which files the site serves: .vercelignore, last match wins, read from the top folder down ----
export function servedFilter(text) {
  const rules = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map((l) => {
    const keep = l.startsWith('!'), p = (keep ? l.slice(1) : l).replace(/\/$/, ''), top = p.includes('/');
    const body = p.replace(/^\//, '').replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '\u0002').replace(/\*/g, '[^/]*').replace(/\u0002/g, '.*').replace(/\?/g, '[^/]');
    return { keep, rx: new RegExp('^' + (top ? '' : '(?:.*/)?') + body + '$') };
  });
  return (file) => {
    const parts = file.split('/');
    for (let i = 1; i <= parts.length; i++) {
      const sub = parts.slice(0, i).join('/'), hit = rules.findLast((r) => r.rx.test(sub));
      if (hit && !hit.keep) return false;
    }
    return true;
  };
}
export function servedPages(root) {
  const list = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z', '--', '*.html'], { cwd: root, encoding: 'utf8', maxBuffer: 64e6 }).split('\0').filter(Boolean);
  const ig = path.join(root, '.vercelignore'), ok = servedFilter(fs.existsSync(ig) ? fs.readFileSync(ig, 'utf8') : '');
  return [...new Set(list)].filter((f) => ok(f) && fs.existsSync(path.join(root, f))).sort();
}

// What the commit will hold: every page in the git index, with the text the index has. One git process reads them all.
export function stagedPages(root) {
  const git = (args, input) => execFileSync('git', args, { cwd: root, input, maxBuffer: 512e6 });
  const ig = git(['ls-files', '-s', '-z', '--', '.vercelignore']).toString('utf8');
  const ok = servedFilter(ig ? git(['cat-file', 'blob', ig.split(/\s/)[1]]).toString('utf8') : '');
  const rows = git(['ls-files', '-s', '-z', '--', '*.html']).toString('utf8').split('\0').filter(Boolean)
    .map((r) => { const [meta, file] = r.split('\t'), [mode, oid, stage] = meta.split(' '); return { mode, oid, stage, file }; })
    .filter((r) => r.stage === '0' && r.mode !== '160000' && ok(r.file)).sort((a, b) => (a.file < b.file ? -1 : 1));
  if (!rows.length) return [];
  const buf = git(['cat-file', '--batch'], rows.map((r) => r.oid).join('\n') + '\n'); let at = 0;
  return rows.map((r) => {
    const nl = buf.indexOf(10, at), head = buf.toString('utf8', at, nl).split(' '), size = Number(head[2]);
    if (head[0] !== r.oid || head[1] !== 'blob' || !Number.isInteger(size)) throw new Error('git index read failed at ' + r.file);
    at = nl + 1 + size + 1;
    return { page: r.file, html: buf.toString('utf8', nl + 1, nl + 1 + size) };
  });
}

// A known line covers one rule on one page, up to the count it had. One more on the same page is new.
export function judge(found, known, hard) {
  const have = new Map((known || []).map((k) => [k.rule + '|' + k.page, k.count]));
  const old = [], fresh = [];
  for (const f of found) (f.count <= (have.get(f.rule + '|' + f.page) || 0) ? old : fresh).push(f);
  return { old, fresh, fail: fresh.length > 0 || (hard && old.length > 0) };
}

function main() {
  const root = path.join(HERE, '..'), file = path.join(HERE, 'shane-overrides-known.json'), arg = new Set(process.argv.slice(2));
  const odd = [...arg].filter((a) => !['--strict', '--report', '--write-known', '--staged'].includes(a));
  if (odd.length) { console.error('Unknown option: ' + odd.join(' ')); return 2; }
  const saved = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { hardFail: true, known: [] };
  if (arg.has('--staged') && arg.has('--write-known')) { console.error('--staged only checks. Save the known list without it.'); return 2; }
  const pages = arg.has('--staged') ? stagedPages(root) : servedPages(root).map((page) => ({ page, html: fs.readFileSync(path.join(root, page), 'utf8') }));
  const found = pages.flatMap((p) => check(p.page, p.html));
  if (!pages.length) { console.error('SHANE OVERRIDES GUARD: no pages found, nothing was checked'); return 2; }
  if (arg.has('--write-known')) {
    fs.writeFileSync(file, JSON.stringify({ note: saved.note || 'Already live when the guard arrived. Set hardFail to true and these fail too.', hardFail: saved.hardFail === true && fs.existsSync(file), known: found.map(({ rule, page, count }) => ({ rule, page, count })) }, null, 1) + '\n');
    console.log('saved ' + found.length + ' known lines'); return 0;
  }
  const hard = saved.hardFail !== false || arg.has('--strict'), { old, fresh, fail } = judge(found, saved.known, hard);
  const show = (list, head) => { if (list.length) { console.log('\n' + head); for (const f of list) console.log(`  ${f.rule}  ${f.page}  x${f.count}  "${f.first}"\n      ${RULES[f.rule]}`); } };
  show(fresh, 'NEW, fix these:'); show(old, hard ? 'KNOWN, and the switch is on, fix these:' : 'KNOWN, already live, not failing yet:');
  console.log(`\nSHANE OVERRIDES GUARD: ${pages.length} pages · ${fresh.length} new · ${old.length} known · hard fail ${hard ? 'ON' : 'off'} · ${fail ? 'FAIL' : 'PASS'}`);
  return fail && !arg.has('--report') ? 1 : 0;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main();
