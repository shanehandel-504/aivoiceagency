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
// (c) the callback form on a homepage, (d) "meet with the founder", (e) a visible "Made with AI" label.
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
  }
  add('founder', COUNT(words, /\bmeet(?:ing|s)?\s+(?:up\s+)?(?:with\s+)?(?:the|our)\s+founder\b/gi));
  add('made-with-ai', COUNT(words, /\bmade\s+with\s+ai\b/gi));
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
