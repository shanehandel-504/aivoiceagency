#!/usr/bin/env node
// ============================================================================
// faq-schema-verify.mjs — FAQPage JSON-LD must say what the page shows.
// ----------------------------------------------------------------------------
// The law: a FAQPage node is a machine-readable copy of questions and answers
// a visitor can read on that same page. A question or answer that is only in
// the JSON-LD is a claim the page does not make, so it does not ship.
//
// WHAT IT DOES, PER SERVED HTML PAGE
//   1. Parses every <script type="application/ld+json"> block. A block that
//      does not JSON.parse is reported as BROKEN.
//   2. Walks the whole document (top level, arrays, @graph, nested nodes) and
//      takes every FAQPage -> mainEntity Question -> name + acceptedAnswer.text.
//   3. Checks each question and each answer against the page's VISIBLE text and
//      reports one of three levels:
//        exact       the schema string sits verbatim inside one visible text
//                    run of the HTML source (no tag, entity or fold needed)
//        normalized  it matches only after folding whitespace, HTML entities,
//                    curly/straight quotes, non-breaking spaces and inline tags
//        mismatch    it is not on the page. The schema text and the closest
//                    visible text are printed so a human can see the gap.
//                    Three more cases read mismatch: a schema string with no
//                    words in it ("<p></p>", "&nbsp;"), an answer that is cut
//                    short (the page shows more words in the same block), and
//                    an answer that sits under another question on the page.
//   4. Flags (reported, not fatal unless --strict): a Person node, a founder
//      field, more than one FAQPage on a page, a FAQPage with zero questions,
//      a Question with no name or no answer text, a repeated question, and any
//      "$250 ... Consultation" pitch in JSON-LD outside the one client-gated
//      /pricing answer.
//
// VISIBLE = the text of <body> outside <script>, <style>, <template>,
// <noscript>, <svg>, comments and elements that are permanently hidden
// ([hidden], inline display:none / visibility:hidden, screen-reader-only
// classes). Content a tap opens counts as visible: <details> bodies, <dialog>,
// and hidden panels that a control points at with aria-controls (or a
// data-target style attribute). Class-driven hiding from a stylesheet is not
// evaluated: this reads the HTML, it does not render it. A FAQ block that a
// stylesheet hides (display:none on a class, a media query) passes here, so a
// change to FAQ markup or its CSS still needs a rendered look at 390 and 1440
// before a push.
//
// NOTES: "partial" = the visible block also holds a link label the schema
// answer leaves out (never fatal). "apart" = the answer is on the page but not
// right after its question, with no proof that it belongs to another one
// (fatal with --strict only: a page may keep its questions in one row).
//
// USAGE
//   node tools/faq-schema-verify.mjs --all        every served page (default)
//   node tools/faq-schema-verify.mjs --changed    only pages that differ from
//                                                 origin/main or are uncommitted
//   node tools/faq-schema-verify.mjs path/a.html path/b/index.html
//   --selftest  planted defects, in memory: passes only if every one is caught
//   --json      machine-readable report on stdout
//   --verbose   print every question row, not only the ones that are not exact
//   --strict    flags and "apart" notes also make the exit code non-zero
//   --skip=a/,b/   leave out pages under these repo-relative prefixes
//
// --all = every <loc> in the repo's sitemap files, resolved to its source file,
// plus every index.html that is not under reports/, runs/, audits/, docs/,
// node_modules/, tools/, scripts/, .claude/, infra/, voice-stack/,
// retell-backups/ or work/.
// --changed = the .html files `git diff --name-only origin/main` lists, the
// uncommitted ones (`git diff --name-only HEAD`) and the untracked ones,
// outside those same folders.
// One of those folders can still hold served pages: the deploy ignore file
// (.vercelignore) drops tools/* and re-includes single folders with "!" lines,
// and the sitemap lists them. Both modes keep a page there when the sitemap
// points at it or a "!" line re-includes it.
//
// EXIT 0 = no mismatch and no broken JSON-LD block in the selected pages.
//      1 = at least one (or, with --strict, at least one flag or apart note).
//      2 = bad usage, a named file that does not exist, or git could not
//          answer for --changed.
// Vanilla Node 18+, zero npm deps. Read-only: it writes nothing.
// ============================================================================

import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// ---------------------------------------------------------------- args ------
const argv = process.argv.slice(2);
const has = (name) => argv.includes(`--${name}`);
const valueOf = (name) => {
  const hit = argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : undefined;
};
const KNOWN = ['--all', '--changed', '--json', '--verbose', '--strict', '--selftest', '--help', '-h'];
const unknown = argv.filter((a) => a.startsWith('-') && !KNOWN.includes(a) && !a.startsWith('--skip='));
const positional = argv.filter((a) => !a.startsWith('-'));
const USAGE = 'usage: node tools/faq-schema-verify.mjs [--all | --changed | --selftest | <file.html> ...] [--json] [--verbose] [--strict] [--skip=prefix,prefix]';
if (has('help') || argv.includes('-h') || unknown.length) {
  if (unknown.length) console.error(`unknown argument(s): ${unknown.join(' ')}`);
  console.error(USAGE);
  process.exit(unknown.length ? 2 : 0);
}
const JSON_OUT = has('json');
const VERBOSE = has('verbose');
const STRICT = has('strict');
const SKIP = (valueOf('skip') || '').split(',').map((s) => s.trim().replace(/^\.?\//, '')).filter(Boolean);
if (has('all') && has('changed')) { console.error('pick one of --all and --changed'); process.exit(2); }
const MODE = positional.length ? 'files' : has('changed') ? 'changed' : 'all';

// ---------------------------------------------------------------- pages -----
const NOT_SERVED = new Set(['reports', 'runs', 'audits', 'docs', 'node_modules', 'tools', 'scripts',
  '.claude', 'infra', 'voice-stack', 'retell-backups', 'work']);
const rel = (abs) => { const r = path.relative(ROOT, abs).split(path.sep).join('/'); return r.startsWith('../') ? abs : r; };
const firstSeg = (r) => r.split('/')[0];
const servedPath = (r) => !NOT_SERVED.has(firstSeg(r)) && !r.split('/').some((s) => s === 'node_modules' || (s.startsWith('.') && s.length > 1));

// The deploy ignore file, read with gitignore rules: the last line that matches
// a path wins, and a path under an ignored folder stays ignored. It is the one
// place that says tools/<slug>/ is a served page while tools/ is build input.
function parseIgnore(text) {
  const rules = [];
  for (const raw of String(text).split(/\r?\n/)) {
    let line = raw.replace(/\s+$/, '');
    if (!line || line.startsWith('#')) continue;
    const neg = line.startsWith('!');
    if (neg) line = line.slice(1);
    const dirOnly = line.endsWith('/');
    const rooted = line.startsWith('/');
    line = line.replace(/^\/+|\/+$/g, '');
    if (!line) continue;
    const re = line.split(/(\*\*\/|\/\*\*|\*\*|\*|\?)/).map((part) => (
      part === '**/' ? '(?:.*/)?' : part === '/**' ? '(?:/.*)?' : part === '**' ? '.*'
        : part === '*' ? '[^/]*' : part === '?' ? '[^/]' : part.replace(/[.+^${}()|[\]\\]/g, '\\$&'))).join('');
    rules.push({ src: line, neg, dirOnly, anchored: rooted || line.includes('/'), re: new RegExp(`^${re}$`) });
  }
  return rules;
}
// 'ignored' = never deployed | 'kept' = a "!" line re-includes it | 'unlisted'
function deployState(rules, relPath) {
  const segs = relPath.split('/');
  let kept = false;
  for (let i = 1; i <= segs.length; i++) {
    const sub = segs.slice(0, i).join('/');
    let last = null;
    for (const r of rules) {
      if (r.dirOnly && i === segs.length) continue;
      if (r.re.test(r.anchored ? sub : segs[i - 1])) last = r;
    }
    if (last && !last.neg) return 'ignored';
    if (last) kept = true;
  }
  return kept ? 'kept' : 'unlisted';
}
const IGNORE_RULES = (() => {
  try { return parseIgnore(readFileSync(path.join(ROOT, '.vercelignore'), 'utf8')); } catch { return []; }
})();
// A page is in play when it sits outside the NOT_SERVED folders, or the sitemap
// points at it, or the deploy ignore file re-includes it.
const inPlay = (r, sitemapSet, rules = IGNORE_RULES) => servedPath(r) || sitemapSet.has(r) || deployState(rules, r) === 'kept';

function walk(dir, onFile, depth = 0) {
  let entries;
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
      if (depth === 0 && NOT_SERVED.has(e.name)) continue;
      walk(abs, onFile, depth + 1);
    } else if (e.isFile()) onFile(abs, e.name);
  }
}

function sitemapFiles() {
  const found = [];
  const look = (dir) => {
    let entries;
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) if (e.isFile() && /sitemap[^/]*\.xml$/i.test(e.name)) found.push(path.join(dir, e.name));
  };
  look(ROOT);
  // a second site served from a folder of this repo keeps its own sitemap there
  for (const e of readdirSync(ROOT, { withFileTypes: true })) {
    if (e.isDirectory() && !e.name.startsWith('.') && !NOT_SERVED.has(e.name)) look(path.join(ROOT, e.name));
  }
  return found;
}

function vercelCfg(base) {
  try { return JSON.parse(readFileSync(path.join(base, 'vercel.json'), 'utf8')); } catch { return {}; }
}

// Same rules as scripts/entity_schema.py source_file(): a literal rewrite wins,
// "/x/" is x/index.html, "/x.ext" is itself, "/x" is x/index.html or x.html.
function sourceFor(base, cfg, host, loc) {
  const m = /^https?:\/\/([^/]+)(\/[^?#]*)?/.exec(loc);
  if (!m) return { err: 'unparseable <loc>' };
  if (m[1].replace(/^www\./, '') !== host) return { err: 'foreign host' };
  let p = m[2] || '/';
  try { p = decodeURIComponent(p); } catch {}
  const rewrites = (cfg.rewrites || []).filter((r) => typeof r.source === 'string' && !/[:(*]/.test(r.source)
    && String(r.destination || '').startsWith('/')
    && (r.has || []).every((h) => h.type === 'host' && h.value === host));
  const hit = rewrites.find((r) => r.source === p);
  let cands;
  if (hit) cands = [hit.destination.slice(1)];
  else if (p.endsWith('/')) cands = [p.slice(1) + 'index.html'];
  else if (/\.[a-z0-9]+$/i.test(p)) cands = [p.slice(1)];
  else cands = [p.slice(1) + '/index.html', p.slice(1) + '.html'];
  const found = cands.filter((c) => { try { return statSync(path.join(base, c)).isFile(); } catch { return false; } });
  if (!found.length) return { err: `no source file (tried ${cands.join(', ')})` };
  return { file: path.join(base, found[0]) };
}

function sitemapPages() {
  const set = new Set();
  const warnings = [];
  for (const sm of sitemapFiles()) {
    let xml;
    try { xml = readFileSync(sm, 'utf8'); } catch { continue; }
    xml = xml.replace(/<!--[\s\S]*?-->/g, '');
    const base = path.dirname(sm);
    const cfg = vercelCfg(base);
    const locs = [...xml.matchAll(/<loc\b[^>]*>\s*([\s\S]*?)\s*<\/loc>/gi)].map((m) => decodeEntities(m[1].trim()));
    const pageLocs = locs.filter((l) => !/\.(xml|mp4|webm|mov|jpe?g|png|webp|gif|svg|pdf|mp3|wav|vtt)(\?|$)/i.test(l));
    if (!pageLocs.length) continue;
    const host = (/^https?:\/\/([^/]+)/.exec(pageLocs[0]) || [, ''])[1].replace(/^www\./, '');
    for (const loc of pageLocs) {
      const r = sourceFor(base, cfg, host, loc);
      if (r.err) { warnings.push(`${rel(sm)}: ${loc}: ${r.err}`); continue; }
      if (/\.html?$/i.test(r.file)) set.add(rel(r.file));
    }
  }
  return { set, warnings };
}

function allPages() {
  const { set, warnings } = sitemapPages();
  walk(ROOT, (abs, name) => { if (name === 'index.html') set.add(rel(abs)); });
  // served folders inside a NOT_SERVED one, re-included by a "!" line
  for (const d of NOT_SERVED) {
    if (d === 'node_modules' || d.startsWith('.') || !IGNORE_RULES.some((r) => r.neg && r.src.startsWith(`${d}/`))) continue;
    walk(path.join(ROOT, d), (abs, name) => {
      if (name === 'index.html' && deployState(IGNORE_RULES, rel(abs)) === 'kept') set.add(rel(abs));
    }, 1);
  }
  return { pages: [...set].sort(), warnings };
}

function changedPages() {
  const run = (args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
  let out;
  try {
    out = run(['diff', '--name-only', 'origin/main']) + '\n' + run(['ls-files', '--others', '--exclude-standard']);
  } catch (err) {
    const said = String(err.stderr || '').trim().split('\n')[0];
    console.error(`--changed needs git and an origin/main ref: ${String(err.message || err).split('\n')[0]}${said ? ` (${said})` : ''}`);
    process.exit(2);
  }
  // uncommitted work that origin/main already carries is still a changed page here
  try { out += '\n' + run(['diff', '--name-only', 'HEAD']); } catch { /* no commit yet: the two lists above stand */ }
  const inSitemap = sitemapPages().set;
  const set = new Set();
  for (const line of out.split(/\r?\n/)) {
    const f = line.trim();
    if (!f || !/\.html?$/i.test(f) || !inPlay(f, inSitemap)) continue;
    if (existsSync(path.join(ROOT, f))) set.add(f);
  }
  return { pages: [...set].sort(), warnings: [] };
}

function namedPages() {
  const pages = [];
  const missing = [];
  for (const a of positional) {
    const abs = path.resolve(process.cwd(), a);
    if (!existsSync(abs) || !statSync(abs).isFile()) { missing.push(a); continue; }
    pages.push(rel(abs));
  }
  // a misspelled or deleted path must not read as a pass on zero pages
  if (missing.length) {
    missing.forEach((m) => console.error(`no such file: ${m}`));
    console.error(USAGE);
    process.exit(2);
  }
  return { pages, warnings: [] };
}

// ---------------------------------------------------------------- text ------
const ENT = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', ensp: '\u2002', emsp: '\u2003', thinsp: '\u2009',
  zwnj: '\u200c', zwj: '\u200d', shy: '\u00ad', lsquo: '\u2018', rsquo: '\u2019', sbquo: '\u201a', ldquo: '\u201c',
  rdquo: '\u201d', bdquo: '\u201e', prime: '\u2032', Prime: '\u2033', mdash: '\u2014', ndash: '\u2013', minus: '\u2212',
  hellip: '\u2026', middot: '\u00b7', bull: '\u2022', times: '\u00d7', divide: '\u00f7', plusmn: '\u00b1',
  rarr: '\u2192', larr: '\u2190', uarr: '\u2191', darr: '\u2193', harr: '\u2194', rArr: '\u21d2', lArr: '\u21d0',
  copy: '\u00a9', reg: '\u00ae', trade: '\u2122', deg: '\u00b0', sect: '\u00a7', para: '\u00b6', dagger: '\u2020',
  cent: '\u00a2', pound: '\u00a3', euro: '\u20ac', yen: '\u00a5', dollar: '$', num: '#', percnt: '%', commat: '@',
  frac12: '\u00bd', frac14: '\u00bc', frac34: '\u00be', sup2: '\u00b2', sup3: '\u00b3', micro: '\u00b5',
  laquo: '\u00ab', raquo: '\u00bb', lsaquo: '\u2039', rsaquo: '\u203a', iexcl: '\u00a1', iquest: '\u00bf',
  check: '\u2713', cross: '\u2717', star: '\u2606', starf: '\u2605', phone: '\u260e', hearts: '\u2665',
  le: '\u2264', ge: '\u2265', ne: '\u2260', asymp: '\u2248', infin: '\u221e', sol: '/', colon: ':', comma: ',',
  period: '.', excl: '!', quest: '?', lpar: '(', rpar: ')', lsqb: '[', rsqb: ']', lbrace: '{', rbrace: '}',
  hyphen: '\u2010', dash: '\u2010', lowbar: '_', ast: '*', equals: '=', plus: '+', semi: ';', tilde: '\u02dc',
  eacute: '\u00e9', egrave: '\u00e8', aacute: '\u00e1', agrave: '\u00e0', ntilde: '\u00f1', uuml: '\u00fc',
  ouml: '\u00f6', auml: '\u00e4', ccedil: '\u00e7', iacute: '\u00ed', oacute: '\u00f3', uacute: '\u00fa',
  Tab: '\t', NewLine: '\n',
};
function decodeEntities(s) {
  if (s.indexOf('&') === -1) return s;
  return s
    .replace(/&#x([0-9a-fA-F]{1,6});?/g, (m, h) => { const c = parseInt(h, 16); return c > 0 && c <= 0x10ffff ? String.fromCodePoint(c) : m; })
    .replace(/&#(\d{1,7});?/g, (m, d) => { const c = parseInt(d, 10); return c > 0 && c <= 0x10ffff ? String.fromCodePoint(c) : m; })
    .replace(/&([a-zA-Z][a-zA-Z0-9]*);/g, (m, n) => (Object.prototype.hasOwnProperty.call(ENT, n) ? ENT[n] : m));
}

// Folds applied to BOTH sides for the "normalized" level. Dashes, case, digits
// and punctuation are never folded: those have to match.
function fold(s) {
  return s
    .replace(/[\u2018\u2019\u201a\u201b\u2032\u02bc\u0060\u00b4]/g, "'")
    .replace(/[\u201c\u201d\u201e\u201f\u2033]/g, '"')
    .replace(/[\u00a0\u1680\u2000-\u200a\u202f\u205f\u3000]/g, ' ')
    .replace(/[\u00ad\u200b-\u200d\u2060\ufeff]/g, '')
    .replace(/\u2011/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}
const BLOCK = new Set(['address', 'article', 'aside', 'blockquote', 'body', 'br', 'button', 'caption', 'dd', 'details',
  'dialog', 'div', 'dl', 'dt', 'fieldset', 'figcaption', 'figure', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'header', 'hgroup', 'hr', 'label', 'legend', 'li', 'main', 'menu', 'nav', 'ol', 'optgroup', 'option', 'p', 'pre',
  'section', 'summary', 'table', 'tbody', 'td', 'tfoot', 'th', 'thead', 'tr', 'ul']);
// A schema string may itself carry markup or entities ("<p>Yes.</p>", "&amp;").
function schemaToText(s) {
  let t = s;
  if (/<\/?[a-zA-Z][^>]*>/.test(t)) {
    t = t.replace(/<\/?([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>/g, (m, n) => (BLOCK.has(n.toLowerCase()) ? ' ' : ''));
  }
  return decodeEntities(t);
}
const collapse = (s) => s.replace(/\s+/g, ' ').trim();
const squash = (s) => s.replace(/\s+/g, '');
// squash() of a whole text, plus the way back: from[i]..to[i] is the slice of the
// text that squashed character i came from. It asks squash() about one character
// at a time, so the map always follows its rule, and it steps by whole character,
// so an emoji (two code units) is never cut in half.
function squashMap(text) {
  const rule = new Map();     // squash() of each different character, worked out once
  const from = [];
  const to = [];
  let s = '';
  let i = 0;
  for (const ch of text) {
    let kept = rule.get(ch);
    if (kept === undefined) { kept = squash(ch); rule.set(ch, kept); }
    for (let k = 0; k < kept.length; k++) { from.push(i); to.push(i + ch.length); }
    s += kept;
    i += ch.length;
  }
  return { s, from, to };
}
// a run of text with the given strings taken out, and whether real words are left
const without = (s, drops) => { let t = ` ${s} `; for (const d of drops) if (d) t = t.split(d).join(' '); return t.trim(); };
const wordy = (s) => (s.match(/[\p{L}\p{N}]/gu) || []).length > 2;
const words = (s) => fold(s).toLowerCase().match(/[a-z0-9$%]+(?:['.,/-][a-z0-9$%]+)*/g) || [];
function dice(a, b) {
  if (!a.length || !b.length) return 0;
  const bag = new Map();
  for (const t of a) bag.set(t, (bag.get(t) || 0) + 1);
  let inter = 0;
  for (const t of b) { const c = bag.get(t); if (c) { inter++; bag.set(t, c - 1); } }
  return (2 * inter) / (a.length + b.length);
}
const clip = (s, n = 600) => (s.length > n ? s.slice(0, n - 1) + '\u2026' : s);

// ---------------------------------------------------------------- html ------
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const RAWTEXT = new Set(['script', 'style', 'textarea', 'title', 'xmp', 'noembed', 'noframes']);
// never part of what a visitor reads on the page
const NO_TEXT = new Set(['head', 'script', 'style', 'template', 'noscript', 'svg', 'title', 'textarea', 'select', 'datalist',
  'iframe', 'object', 'canvas', 'audio', 'video', 'xmp', 'noembed', 'noframes', 'math']);
const SR_ONLY = /(^|\s)(sr-only|visually-hidden|screen-reader-text|screen-reader-only|bs-sr-only)(\s|$)/;
const OPENER_ATTRS = ['aria-controls', 'aria-owns', 'data-target', 'data-controls', 'data-open', 'data-drawer', 'data-panel',
  'data-tab', 'data-toggle', 'data-bs-target', 'popovertarget', 'commandfor'];

function parseTag(html, at) {
  // at = index of "<" of an opening tag. Returns { name, attrs, end, selfClose }.
  const n = html.length;
  let j = at + 1;
  while (j < n && !/[\s/>]/.test(html[j])) j++;
  const name = html.slice(at + 1, j).toLowerCase();
  const attrs = {};
  let selfClose = false;
  while (j < n) {
    while (j < n && /\s/.test(html[j])) j++;
    if (j >= n) break;
    if (html[j] === '>') { j++; break; }
    if (html[j] === '/') { selfClose = html[j + 1] === '>'; j++; continue; }
    let k = j;
    while (k < n && !/[\s=>]/.test(html[k]) && !(html[k] === '/' && html[k + 1] === '>')) k++;
    const an = html.slice(j, k).toLowerCase();
    j = k;
    while (j < n && /\s/.test(html[j])) j++;
    let av = '';
    if (html[j] === '=') {
      j++;
      while (j < n && /\s/.test(html[j])) j++;
      const q = html[j];
      if (q === '"' || q === "'") {
        const close = html.indexOf(q, j + 1);
        const stop = close === -1 ? n : close;
        av = html.slice(j + 1, stop);
        j = Math.min(stop + 1, n);
      } else {
        k = j;
        while (k < n && !/[\s>]/.test(html[k])) k++;
        av = html.slice(j, k);
        j = k;
      }
    }
    if (an && !(an in attrs)) attrs[an] = decodeEntities(av);
  }
  return { name, attrs, end: j, selfClose };
}

function tokenize(html) {
  const out = [];
  const n = html.length;
  let i = 0;
  while (i < n) {
    const lt = html.indexOf('<', i);
    if (lt === -1) { out.push({ t: 'text', s: i, e: n }); break; }
    if (lt > i) out.push({ t: 'text', s: i, e: lt });
    if (html.startsWith('<!--', lt)) {
      const end = html.indexOf('-->', lt + 4);
      const e = end === -1 ? n : end + 3;
      out.push({ t: 'comment', s: lt, e });
      i = e; continue;
    }
    const c1 = html[lt + 1];
    if (c1 === '!' || c1 === '?') {
      const end = html.indexOf('>', lt + 2);
      const e = end === -1 ? n : end + 1;
      out.push({ t: 'comment', s: lt, e });
      i = e; continue;
    }
    if (c1 === '/' && /[a-zA-Z]/.test(html[lt + 2] || '')) {
      const end = html.indexOf('>', lt + 2);
      const e = end === -1 ? n : end + 1;
      const name = (/^[a-zA-Z][^\s/>]*/.exec(html.slice(lt + 2, lt + 66)) || [''])[0].toLowerCase();
      out.push({ t: 'close', name, s: lt, e });
      i = e; continue;
    }
    if (!/[a-zA-Z]/.test(c1 || '')) { out.push({ t: 'text', s: lt, e: lt + 1 }); i = lt + 1; continue; }
    const tag = parseTag(html, lt);
    out.push({ t: 'open', name: tag.name, attrs: tag.attrs, s: lt, e: tag.end, selfClose: tag.selfClose });
    i = tag.end;
    if (RAWTEXT.has(tag.name) && !tag.selfClose) {
      const re = new RegExp(`</${tag.name}(?=[\\s/>])`, 'ig');
      re.lastIndex = i;
      const m = re.exec(html);
      const stop = m ? m.index : n;
      out.push({ t: 'raw', name: tag.name, s: i, e: stop });
      i = stop;
    }
  }
  return out;
}

const idsOf = (v) => String(v || '').split(/[\s,]+/).map((x) => x.replace(/^#/, '')).filter(Boolean);

// What makes an element start hidden. null = it does not hide itself.
function hiddenWhy(tok) {
  const a = tok.attrs;
  if ('hidden' in a && String(a.hidden).toLowerCase() !== 'until-found') return 'hidden attribute';
  const st = a.style || '';
  if (/(^|;)\s*display\s*:\s*none/i.test(st)) return 'inline display:none';
  if (/(^|;)\s*visibility\s*:\s*(hidden|collapse)/i.test(st)) return 'inline visibility:hidden';
  if (a.class && SR_ONLY.test(a.class)) return 'screen-reader-only class';
  return null;
}

function readPage(html) {
  const toks = tokenize(html);
  // pass 1: every id a control can open
  const openable = new Set();
  for (const tk of toks) {
    if (tk.t !== 'open') continue;
    for (const an of OPENER_ATTRS) if (tk.attrs[an]) idsOf(tk.attrs[an]).forEach((id) => openable.add(id));
    const href = tk.attrs.href;
    if (href && href[0] === '#' && href.length > 1 && ('aria-expanded' in tk.attrs || /^(button|tab)$/i.test(tk.attrs.role || ''))) openable.add(href.slice(1));
  }

  const ld = [];            // { index, line, raw }
  const blocks = [];        // visible text, one entry per block-level run
  const hiddenBits = [];    // { why, tag, text } for permanently hidden runs
  const scriptText = [];    // non-JSON-LD script bodies, to say "only in a script"
  const stack = [];         // { name, hide: null | reason }
  const rawParts = [];      // source of each visible text run, exactly as written
  const links = [];         // { text, block } for each visible <a> label
  let linkDepth = 0;
  let linkText = '';
  let cur = '';
  let hideDepth = 0;        // > 0 while inside a hiding element
  let hideOwner = null;
  let hiddenText = '';
  let ldIndex = 0;
  const lineAt = (pos) => { let c = 1; for (let k = html.indexOf('\n'); k !== -1 && k < pos; k = html.indexOf('\n', k + 1)) c++; return c; };
  const flush = () => { const t = fold(cur); if (t) blocks.push(t); cur = ''; };
  const startHide = (owner) => { if (hideDepth === 0) { flush(); hideOwner = owner; hiddenText = ''; } hideDepth++; };
  const endHide = () => {
    hideDepth--;
    if (hideDepth === 0) {
      const t = fold(hiddenText);
      if (t && hideOwner && hideOwner.why !== 'element') hiddenBits.push({ why: hideOwner.why, tag: hideOwner.tag, text: t });
      hideOwner = null; hiddenText = '';
    }
  };
  const pop = () => {
    const el = stack.pop();
    if (el.name === 'a' && --linkDepth === 0) {
      const t = fold(linkText);
      if (t) links.push({ text: t, block: blocks.length });   // the block still being read
      linkText = '';
    }
    if (el.hide) endHide();
    if (BLOCK.has(el.name) && hideDepth === 0) flush();
  };
  const closeUntil = (name) => {
    let k = stack.length - 1;
    while (k >= 0 && stack[k].name !== name) k--;
    if (k < 0) return;
    while (stack.length > k) pop();
  };
  const IMPLIED = { li: ['ul', 'ol', 'menu'], dt: ['dl'], dd: ['dl'], tr: ['table', 'tbody', 'thead', 'tfoot'],
    td: ['tr'], th: ['tr'], option: ['select', 'datalist', 'optgroup'] };

  for (let x = 0; x < toks.length; x++) {
    const tk = toks[x];
    if (tk.t === 'comment') continue;
    if (tk.t === 'text') {
      const src = html.slice(tk.s, tk.e);
      const txt = decodeEntities(src);
      if (hideDepth === 0) { cur += txt; rawParts.push(src); if (linkDepth > 0) linkText += txt; } else hiddenText += txt;
      continue;
    }
    if (tk.t === 'raw') {
      const prev = toks[x - 1];
      if (prev && prev.t === 'open' && prev.name === 'script') {
        const type = String(prev.attrs.type || '').trim().toLowerCase();
        if (type === 'application/ld+json') ld.push({ index: ++ldIndex, line: lineAt(prev.s), raw: html.slice(tk.s, tk.e) });
        else scriptText.push(html.slice(tk.s, tk.e));
      }
      continue;
    }
    if (tk.t === 'open') {
      const name = tk.name;
      // implied end tags, enough to keep a missing </p> or </li> from leaking state
      if (BLOCK.has(name) && name !== 'br' && name !== 'button' && name !== 'label' && stack.length && stack[stack.length - 1].name === 'p') pop();
      if (IMPLIED[name]) {
        for (let k = stack.length - 1; k >= 0; k--) {
          if (IMPLIED[name].includes(stack[k].name)) break;
          if (stack[k].name === name || (name === 'dt' && stack[k].name === 'dd') || (name === 'dd' && stack[k].name === 'dt')
            || (name === 'td' && stack[k].name === 'th') || (name === 'th' && stack[k].name === 'td')) { while (stack.length > k) pop(); break; }
        }
      }
      let hide = null;
      if (NO_TEXT.has(name)) hide = { why: 'element', tag: name };
      else {
        const why = hiddenWhy(tk);
        if (why && name !== 'dialog' && !(tk.attrs.id && openable.has(tk.attrs.id))) {
          hide = { why, tag: `<${name}${tk.attrs.id ? ` id="${tk.attrs.id}"` : ''}${tk.attrs.class ? ` class="${tk.attrs.class}"` : ''}>` };
        }
      }
      const isVoid = VOID.has(name) || tk.selfClose;
      if (BLOCK.has(name) && hideDepth === 0) flush();
      if (isVoid) continue;
      if (hide) startHide(hide);
      if (name === 'a') linkDepth++;
      stack.push({ name, hide });
      continue;
    }
    if (tk.t === 'close') {
      if (tk.name === 'br' || tk.name === 'p' && !stack.some((el) => el.name === 'p')) { if (hideDepth === 0) flush(); continue; }
      closeUntil(tk.name);
    }
  }
  while (stack.length) pop();
  flush();

  const offsets = [];
  let pos = 0;
  for (const b of blocks) { offsets.push(pos); pos += b.length + 1; }
  const text = blocks.join(' ');
  return {
    ld, blocks, offsets, text, links,
    rawVisible: rawParts.join('\u0001'),
    squashed: squashMap(text),
    blockWords: blocks.map(words),
    hiddenBits, scriptText: scriptText.join('\n'),
  };
}

// ---------------------------------------------------------------- match -----
// Every place a folded string shows in page.text, in page order, as { at, len }.
// It looks with the spaces taken out on both sides, which finds each ordinary
// match and also the words an inline tag splits with no space around it. len is
// counted in page.text, so spaces inside the visible words are part of it.
function placesOf(page, folded) {
  const { s, from, to } = page.squashed;
  const sq = squash(folded);
  const out = [];
  if (!sq) return out;        // an empty needle would "match" everywhere
  for (let i = s.indexOf(sq); i !== -1; i = s.indexOf(sq, i + 1)) out.push({ at: from[i], len: to[i + sq.length - 1] - from[i] });
  return out;
}
// The place that stands for the string when rows are put in order: the first one,
// however it is spaced. Picking the first copy with the same spaces would place
// one row by the list at the top of a page and the next row by the list below it,
// and right pairs would then read as out of order.
const firstPlace = (page, folded) => placesOf(page, folded)[0] || null;

function levelOf(page, value) {
  const schema = String(value);
  if (!schema.trim()) return { level: 'mismatch', why: 'empty string in the schema' };
  const plain = collapse(schemaToText(schema));
  const folded = fold(plain);
  // "<p></p>", "<br>", "&nbsp;" or a zero-width space: there are no words to look
  // for, and an empty needle would "match" at position 0 of every page.
  if (!folded) return { level: 'mismatch', why: 'nothing left after stripping markup and entities' };
  // Every match says where it is, so no level can skip the checks that need a
  // place. A string that sits in the source but not in the text a visitor reads
  // (it ends in the middle of an entity) has no place, and that is a mismatch.
  const here = firstPlace(page, folded);
  if (!here) return { level: 'mismatch' };
  if (page.rawVisible.includes(schema)) return { level: 'exact', ...here };
  // which fold was needed, so a human knows what "normalized" hid
  const reasons = [];
  if (plain !== collapse(schema)) reasons.push('markup or entities in the schema text');
  if (!page.text.includes(folded)) reasons.push('spacing only (a tag or line break sits where the schema has a space, or the reverse)');
  else {
    if (folded !== plain) reasons.push('quotes or non-breaking spaces');
    if (!reasons.length) reasons.push('whitespace, entities or inline tags on the page');
  }
  return { level: 'normalized', why: reasons.join('; '), ...here };
}

function blockAt(page, pos) {
  let lo = 0, hi = page.offsets.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (page.offsets[mid] <= pos) lo = mid; else hi = mid - 1; }
  return lo;
}

// Closest visible text to a schema string. `after` = block index to start from
// (the block holding the question) when the question itself was found.
function closest(page, schema, after) {
  const target = words(schemaToText(schema));
  const want = fold(collapse(schemaToText(schema))).length;
  let best = { score: 0, text: '', where: '' };
  const consider = (i, maxSpan, where, firstText) => {
    let acc = [];
    let parts = [];
    for (let k = 0; k < maxSpan && i + k < page.blocks.length; k++) {
      const t = k === 0 && firstText !== undefined ? firstText : page.blocks[i + k];
      if (!t) continue;
      acc = acc.concat(k === 0 && firstText !== undefined ? words(t) : page.blockWords[i + k]);
      parts.push(t);
      const joined = parts.join(' ');
      const sc = dice(target, acc);
      if (sc > best.score + 1e-9) best = { score: sc, text: joined, where };
      if (joined.length > want * 2.2 + 120) break;
    }
  };
  if (after && after.block !== undefined) {
    const tail = page.blocks[after.block].slice(Math.max(0, after.end - page.offsets[after.block])).trim();
    if (tail) consider(after.block, 12, 'right after its question', tail);
    consider(after.block + 1, 12, 'right after its question');
    if (best.score >= 0.5) return best;
  }
  const local = best;
  best = { score: 0, text: '', where: '' };
  for (let i = 0; i < page.blocks.length; i++) {
    if (!page.blockWords[i].length) continue;
    consider(i, 6, 'elsewhere on the page');
  }
  return local.score >= best.score - 0.05 && local.score > 0 ? local : best;
}

function diffHint(a, b) {
  const x = fold(collapse(schemaToText(a)));
  const y = fold(b);
  let p = 0;
  while (p < x.length && p < y.length && x[p] === y[p]) p++;
  let s = 0;
  while (s < x.length - p && s < y.length - p && x[x.length - 1 - s] === y[y.length - 1 - s]) s++;
  const cut = (t) => {
    const from = Math.max(0, p - 30);
    const to = Math.min(t.length, t.length - s + 30);
    return `${from > 0 ? '\u2026' : ''}${t.slice(from, p)}[[${clip(t.slice(p, t.length - s), 240)}]]${t.slice(t.length - s, to)}${to < t.length ? '\u2026' : ''}`;
  };
  return { schema: cut(x), visible: cut(y) };
}

function whereElse(page, schema) {
  const folded = fold(collapse(schemaToText(schema)));
  const sq = squash(folded);
  if (!sq) return '';
  const hid = page.hiddenBits.find((h) => squash(h.text).includes(sq));
  if (hid) return `the schema text exists only inside a permanently hidden element ${hid.tag} (${hid.why}, no control opens it)`;
  if (page.scriptText && (page.scriptText.includes(schema) || page.scriptText.includes(folded))) return 'the schema text exists only inside a <script> on this page (drawn by code, not in the HTML)';
  return '';
}

// ---------------------------------------------------------------- json-ld ---
const typesOf = (node) => [].concat(node && node['@type'] !== undefined ? node['@type'] : []).map(String);
const asList = (v) => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]);
// The only "$250 ... Consultation" wording allowed in JSON-LD: the client-gated
// answer on a /pricing page, whole.
const ALLOWED_250 = 'Active Voice Client Add-On \u00b7 $250 Pro AI Setup Consultation. Reserved exclusively for active $497/month + talk time voice clients expanding into full-office AI or custom dashboards.';

function visit(node, pathStr, fn) {
  if (Array.isArray(node)) { node.forEach((v, i) => visit(v, `${pathStr}[${i}]`, fn)); return; }
  if (!node || typeof node !== 'object') { fn(node, pathStr, true); return; }
  fn(node, pathStr, false);
  for (const [k, v] of Object.entries(node)) visit(v, pathStr ? `${pathStr}.${k}` : k, fn);
}

const checkPage = (relPath) => checkHtml(relPath, readFileSync(path.resolve(ROOT, relPath), 'utf8'));

function checkHtml(relPath, html) {
  const page = readPage(html);
  const res = { page: relPath, ldBlocks: page.ld.length, broken: [], faqPages: 0, questions: [], flags: [] };
  const flag = (kind, detail) => res.flags.push({ kind, detail });
  const faqNodes = [];
  for (const blk of page.ld) {
    let doc;
    const src = blk.raw.trim();
    if (!src) { res.broken.push({ block: blk.index, line: blk.line, error: 'empty JSON-LD block' }); continue; }
    try { doc = JSON.parse(src); } catch (err) {
      res.broken.push({ block: blk.index, line: blk.line, error: String(err.message || err) });
      continue;
    }
    visit(doc, '', (node, p, leaf) => {
      if (leaf) {
        if (typeof node === 'string' && /\$\s?250\b/.test(node) && /consult|pro ai setup/i.test(node)) {
          const gated = /(^|\/)pricing\/index\.html$/.test(relPath) && fold(node) === fold(ALLOWED_250);
          if (!gated) flag('consult-250', `block ${blk.index} ${p}: "${clip(collapse(node), 260)}"`);
        }
        return;
      }
      const types = typesOf(node);
      if (types.includes('Person')) flag('person-node', `block ${blk.index} ${p || '(root)'}${node.name ? ` name="${clip(String(node.name), 80)}"` : ''}`);
      for (const k of Object.keys(node)) if (/^founders?$/i.test(k)) flag('founder-field', `block ${blk.index} ${p ? p + '.' : ''}${k} = ${clip(JSON.stringify(node[k]), 160)}`);
      if (types.includes('FAQPage')) faqNodes.push({ node, block: blk.index, path: p || '(root)' });
    });
  }
  res.faqPages = faqNodes.length;
  if (faqNodes.length > 1) flag('duplicate-faqpage', `${faqNodes.length} FAQPage nodes (${faqNodes.map((f) => `block ${f.block} ${f.path}`).join(' | ')})`);
  faqNodes.forEach((fq, fi) => {
    const items = asList(fq.node.mainEntity);
    if (!items.length) { flag('empty-faqpage', `FAQPage ${fi + 1} (block ${fq.block} ${fq.path}) has zero questions`); return; }
    const seen = new Map();
    const rows = [];      // this FAQPage's rows, with where each question and answer first shows
    items.forEach((q, qi) => {
      const label = `FAQPage ${fi + 1} Q${qi + 1}`;
      if (!q || typeof q !== 'object') { flag('bad-question', `${label}: mainEntity item is not an object`); return; }
      if (!typesOf(q).includes('Question')) flag('bad-question', `${label}: @type is ${JSON.stringify(q['@type'])}, not Question`);
      const name = typeof q.name === 'string' ? q.name : '';
      const answers = asList(q.acceptedAnswer).concat(asList(q.suggestedAnswer));
      const answer = answers.map((a) => (a && typeof a.text === 'string' ? a.text : '')).find((t) => t) || '';
      if (!name.trim()) flag('bad-question', `${label}: no name`);
      if (!answer.trim()) flag('bad-question', `${label}: no acceptedAnswer.text`);
      const key = fold(name).toLowerCase();
      if (key) { if (seen.has(key)) flag('repeated-question', `${label} repeats Q${seen.get(key)}: "${clip(name, 120)}"`); else seen.set(key, qi + 1); }

      const row = { faq: fi + 1, n: qi + 1, block: fq.block, question: name, answer, q: null, a: null, notes: [] };
      if (name.trim()) {
        row.q = levelOf(page, name);
        if (row.q.level === 'mismatch') {
          const c = closest(page, name);
          row.q.closest = c.score >= 0.5 ? c.text : '';
          row.q.similarity = Number(c.score.toFixed(2));
          row.q.where = whereElse(page, name) || (c.score >= 0.5 ? '' : 'no visible counterpart on this page');
          if (row.q.closest) row.q.diff = diffHint(name, row.q.closest);
        }
      }
      if (answer.trim()) {
        row.a = levelOf(page, answer);
        // where the question sits, to pair the answer with it
        let qEnd;
        const qf = fold(collapse(schemaToText(name)));
        const qHere = firstPlace(page, qf);
        if (qHere) qEnd = { block: blockAt(page, qHere.at + qHere.len - 1), end: qHere.at + qHere.len };
        row.pos = { q: qHere ? qHere.at : -1, a: row.a.at === undefined ? -1 : row.a.at, qEnd };
        if (row.a.level === 'mismatch') {
          const c = closest(page, answer, qEnd);
          row.a.closest = c.score >= 0.3 ? c.text : '';
          row.a.similarity = Number(c.score.toFixed(2));
          row.a.where = whereElse(page, answer) || (c.score >= 0.3 ? c.where : 'no visible counterpart on this page');
          if (row.a.closest) row.a.diff = diffHint(answer, row.a.closest);
        } else {
          // Every place the answer shows. It is "whole" where it fills its block(s)
          // edge to edge (its own question may share the block), "linked" where
          // all that is left over is a link label, and "paired" where it starts
          // right after its question with no words between the two.
          const af = fold(collapse(schemaToText(answer)));
          const qPlaces = placesOf(page, qf);
          // the question as the page spells it, spaces and all, to leave it out of the count
          const qShown = [...new Set(qPlaces.map((p) => page.text.slice(p.at, p.at + p.len)))];
          let whole = false;
          let label = null;     // first place where the only extra words are a link label
          let cut = null;       // first place where the block says more than the answer
          let paired = !qHere;
          for (const { at, len } of placesOf(page, af)) {
            const b0 = blockAt(page, at);
            const b1 = blockAt(page, at + len - 1);
            const blockEnd = page.offsets[b1] + page.blocks[b1].length;
            const before = without(page.text.slice(page.offsets[b0], at), qShown);
            const afterTxt = without(page.text.slice(at + len, blockEnd), qShown);
            if (!wordy(before) && !wordy(afterTxt)) whole = true;
            else {
              const labels = page.links.filter((l) => l.block >= b0 && l.block <= b1).map((l) => l.text).sort((x, y) => y.length - x.length);
              if (!wordy(without(before, labels)) && !wordy(without(afterTxt, labels))) { if (!label) label = { before, afterTxt }; }
              else if (!cut) cut = { before, afterTxt, block: page.text.slice(page.offsets[b0], blockEnd) };
            }
            if (!paired) {
              // the nearest one before the answer decides: from any earlier one there are only more words between
              const near = qPlaces.findLast((p) => p.at + p.len <= at);
              paired = near !== undefined && !wordy(page.text.slice(near.at + near.len, at));
            }
          }
          const show = (x) => `${wordy(x.before) ? ` | before: "${clip(x.before, 200)}"` : ''}${wordy(x.afterTxt) ? ` | after: "${clip(x.afterTxt, 200)}"` : ''}`;
          if (!whole && label) {
            row.notes.push({ kind: 'partial', detail: `the visible block also holds a link label the schema answer leaves out${show(label)}` });
          } else if (!whole && cut) {
            // the page says more in the same block than the schema does: not the same answer
            row.a = { level: 'mismatch', why: `cut short: the page shows more words in the same block than the schema answer has${show(cut)}`,
              closest: cut.block, similarity: Number(dice(words(schemaToText(answer)), words(cut.block)).toFixed(2)),
              where: 'the block that holds the answer', diff: diffHint(answer, cut.block) };
          }
          if (!paired) row.notes.push({ kind: 'apart', detail: 'the answer is on the page but not right after its question' });
        }
        delete row.a.at; delete row.a.len;
      }
      if (row.q) { delete row.q.at; delete row.q.len; }
      rows.push(row);
      res.questions.push(row);
    });
    // An answer that is apart from its question AND out of order against another
    // pair (its question shows before that one's, its answer after, or the
    // reverse) sits under the wrong question: the schema pairs what the page
    // does not. Layouts that keep every question in one row and the answers
    // below it stay in order, so they are left as a note.
    for (const row of rows) {
      const k = row.notes.findIndex((nt) => nt.kind === 'apart');
      if (k === -1 || !row.pos || row.pos.q < 0 || row.pos.a < 0) continue;
      const other = rows.find((o) => o !== row && o.pos && o.pos.q >= 0 && o.pos.a >= 0 && (row.pos.q - o.pos.q) * (row.pos.a - o.pos.a) < 0);
      if (!other) continue;
      row.notes.splice(k, 1);
      const qEnd = row.pos.qEnd;
      const tail = page.blocks[qEnd.block].slice(Math.max(0, qEnd.end - page.offsets[qEnd.block])).trim();
      const shown = wordy(tail) ? tail : (page.blocks[qEnd.block + 1] || '');
      row.a = { level: 'mismatch', why: `wrong pair: on the page this answer does not follow this question, and it is out of order against Q${other.n}`,
        closest: shown, similarity: Number(dice(words(schemaToText(row.answer)), words(shown)).toFixed(2)), where: 'right after its question' };
      if (shown) row.a.diff = diffHint(row.answer, shown);
    }
    rows.forEach((row) => { delete row.pos; });
  });
  return res;
}

// ---------------------------------------------------------------- selftest --
// A gate that cannot fail is not a gate. Each fixture is one FAQ pair on a tiny
// page; the control holds only when the checker gives the level written here.
function selftest() {
  const ld = (q, a, extra = '') => `<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"FAQPage","mainEntity":[{"@type":"Question","name":${JSON.stringify(q)},"acceptedAnswer":{"@type":"Answer","text":${JSON.stringify(a)}}}]}${extra}]}</script>`;
  const doc = (head, body) => `<!doctype html><html><head><title>t</title><meta name="description" content="Only in meta.">${head}</head><body>${body}</body></html>`;
  const Q = 'Do I keep my number?';
  const cases = [
    ['a plain pair reads exact', doc(ld(Q, 'Yes. You keep it.'), `<details><summary>${Q}</summary><p>Yes. You keep it.</p></details>`), 'exact', 'exact'],
    ['entities, inline tags and curly quotes read normalized', doc(ld(Q, 'It\'s $497/month + talk time.'), `<h3>${Q}</h3><p>It&rsquo;s <strong>$497/month</strong> +&nbsp;talk time.</p>`), 'exact', 'normalized'],
    ['a changed answer reads mismatch', doc(ld(Q, 'Yes. You keep it. There is no contract.'), `<h3>${Q}</h3><p>Yes. You keep it.</p>`), 'exact', 'mismatch'],
    ['a question that is not on the page reads mismatch', doc(ld('Is this anywhere?', 'Yes. You keep it.'), `<h3>${Q}</h3><p>Yes. You keep it.</p>`), 'mismatch', 'exact'],
    ['a hidden panel nothing opens reads mismatch', doc(ld(Q, 'Yes. You keep it.'), `<h3>${Q}</h3><div hidden id="x">Yes. You keep it.</div>`), 'exact', 'mismatch'],
    ['a hidden drawer a button opens reads exact', doc(ld(Q, 'Yes. You keep it.'), `<button aria-expanded="false" aria-controls="x">${Q}</button><div hidden id="x"><p>Yes. You keep it.</p></div>`), 'exact', 'exact'],
    ['inline display:none reads mismatch', doc(ld(Q, 'Yes. You keep it.'), `<h3>${Q}</h3><p style="display:none">Yes. You keep it.</p>`), 'exact', 'mismatch'],
    ['template, noscript and comment text read mismatch', doc(ld(Q, 'Yes. You keep it.'), `<h3>${Q}</h3><template><p>Yes. You keep it.</p></template><noscript>Yes. You keep it.</noscript><!-- Yes. You keep it. -->`), 'exact', 'mismatch'],
    ['text that is only in an attribute or in meta reads mismatch', doc(ld(Q, 'Only in meta.'), `<h3 title="Only in meta." data-a="Only in meta.">${Q}</h3>`), 'exact', 'mismatch'],
    ['text only a script draws reads mismatch', doc(ld(Q, 'Yes. You keep it.'), `<h3>${Q}</h3><div id="a"></div><script>document.getElementById("a").textContent = "Yes. You keep it.";</script>`), 'exact', 'mismatch'],
    // a schema string with no words in it used to match at position 0 and never return
    ['an answer that is only markup reads mismatch', doc(ld(Q, '<p></p>'), `<h3>${Q}</h3><p>Yes. You keep it.</p>`), 'exact', 'mismatch'],
    ['an answer that is only a line break reads mismatch', doc(ld(Q, '<br>'), `<h3>${Q}</h3><p>Yes. You keep it.</p>`), 'exact', 'mismatch'],
    ['an answer that is only an entity reads mismatch', doc(ld(Q, '&nbsp;'), `<h3>${Q}</h3><p>Yes.&nbsp;You keep it.</p>`), 'exact', 'mismatch'],
    ['an answer that is only a zero-width space reads mismatch', doc(ld(Q, '&#8203;'), `<h3>${Q}</h3><p>Yes. You keep it.</p>`), 'exact', 'mismatch'],
    ['a question that is only markup reads mismatch', doc(ld('<p></p>', 'Yes. You keep it.'), `<h3>${Q}</h3><p>Yes. You keep it.</p>`), 'mismatch', 'exact'],
    // the same block says more than the schema answer
    ['an answer cut short inside its block reads mismatch', doc(ld(Q, 'Yes. You keep your number'), `<h3>${Q}</h3><p>Yes. You keep your number only if your carrier allows it, and porting costs extra.</p>`), 'exact', 'mismatch'],
    ['an answer missing its last sentence reads mismatch', doc(ld(Q, 'Yes. You keep it.'), `<h3>${Q}</h3><p>Yes. You keep it. Porting costs extra.</p>`), 'exact', 'mismatch'],
    ['a link label after the answer still reads exact', doc(ld(Q, 'Yes. You keep it.'), `<h3>${Q}</h3><p>Yes. You keep it. <a href="/x">Read how it works</a></p>`), 'exact', 'exact'],
    ['a question and its answer in one paragraph read exact', doc(ld(Q, 'Yes. You keep it.'), `<p><strong>${Q}</strong> Yes. You keep it.</p>`), 'exact', 'exact'],
    // the schema text ends inside an entity: it sits in the source, but no visitor reads "&amp"
    ['an answer cut off inside an entity reads mismatch', doc(ld(Q, 'Yes. Parts &amp'), `<h3>${Q}</h3><p>Yes. Parts &amp; labor.</p>`), 'exact', 'mismatch'],
  ];
  const dead = [];
  for (const [name, html, wantQ, wantA] of cases) {
    const r = checkHtml('selftest.html', html);
    const row = r.questions[0];
    if (!row || !row.q || !row.a || row.q.level !== wantQ || row.a.level !== wantA) dead.push(`${name} (got question=${row && row.q ? row.q.level : 'none'} answer=${row && row.a ? row.a.level : 'none'})`);
  }
  const broken = checkHtml('selftest.html', doc('<script type="application/ld+json">{"@type":"FAQPage","mainEntity":[{broken</script>', '<p>x</p>'));
  if (broken.broken.length !== 1) dead.push('a JSON-LD block that does not parse is reported broken');
  const flagged = checkHtml('selftest.html', doc(ld(Q, 'Book the $250 Pro AI Setup Consultation.', ',{"@type":"Organization","founder":{"@type":"Person","name":"A B"}},{"@type":"FAQPage","mainEntity":[]}'), `<h3>${Q}</h3><p>Book the $250 Pro AI Setup Consultation.</p>`));
  const kinds = new Set(flagged.flags.map((f) => f.kind));
  for (const k of ['person-node', 'founder-field', 'duplicate-faqpage', 'empty-faqpage', 'consult-250']) if (!kinds.has(k)) dead.push(`the ${k} flag is raised`);
  const gated = checkHtml('pricing/index.html', doc(ld(Q, ALLOWED_250), `<h3>${Q}</h3><p>${ALLOWED_250}</p>`));
  if (gated.flags.length || gated.questions[0].a.level !== 'exact') dead.push('the client-gated /pricing answer is left alone');
  // pairing: an answer under the wrong question is a mismatch, whatever the layout
  const Q2 = 'Is there a contract?';
  const A1 = 'Yes. You keep it.';
  const A2 = 'No. It is month to month.';
  const pairLd = (qa) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qa.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) })}</script>`;
  const stacked = `<h3>${Q}</h3><p>${A1}</p><h3>${Q2}</h3><p>${A2}</p>`;
  const pillRow = `<div><button aria-expanded="false" aria-controls="d1">${Q}</button><button aria-expanded="false" aria-controls="d2">${Q2}</button></div><div hidden id="d1"><p>${A1}</p></div><div hidden id="d2"><p>${A2}</p></div>`;
  const wrongPairs = (r) => r.questions.filter((row) => row.a.level === 'mismatch' && /^wrong pair/.test(row.a.why || '')).length;
  const apartRows = (r) => r.questions.filter((row) => row.notes.some((nt) => nt.kind === 'apart')).length;
  const mismatched = (r) => r.questions.filter((row) => row.q.level === 'mismatch' || row.a.level === 'mismatch').length;
  const right = [[Q, A1], [Q2, A2]];
  const swap = [[Q, A2], [Q2, A1]];
  if (wrongPairs(checkHtml('selftest.html', doc(pairLd(swap), stacked))) !== 2) dead.push('a swapped pair reads mismatch on both rows');
  // (there the last question touches the first answer, so one of the two rows can look paired)
  if (wrongPairs(checkHtml('selftest.html', doc(pairLd(swap), pillRow))) < 1) dead.push('a swapped pair reads mismatch when the questions sit in one row');
  const rightStacked = checkHtml('selftest.html', doc(pairLd(right), stacked));
  if (mismatched(rightStacked) || apartRows(rightStacked)) dead.push('a right pair reads clean');
  const rightRow = checkHtml('selftest.html', doc(pairLd(right), pillRow));
  if (mismatched(rightRow) || apartRows(rightRow) !== 2) dead.push('right pairs with the questions in one row stay a note, not a mismatch');
  const linkNote = checkHtml('selftest.html', doc(ld(Q, A1), `<h3>${Q}</h3><p>${A1} <a href="/x">Read how it works</a></p>`)).questions[0].notes;
  if (linkNote.length !== 1 || linkNote[0].kind !== 'partial') dead.push('a link label after the answer is noted partial');
  // Words an inline tag splits with no space around it ("First<span>answer.</span>")
  // match only once the spaces are taken out. That match has a place on the page
  // like any other, so the pairing and cut-short checks have to hold for it too.
  const S1 = 'First answer.';
  const S2 = 'Second answer.';
  const splitA1 = 'First<span>answer.</span>';
  const splitA2 = 'Second<span>answer.</span>';
  const splitQ1 = 'Do I keep<span>my number?</span>';
  const splitQ2 = 'Is there<span>a contract?</span>';
  const party = '\u{1f389}';     // two code units: an offset counted in characters would drift here
  // a zero-width no-break space: the schema side reads it as a space, the page side drops it
  const bomA1 = 'First\ufeffanswer.';
  const bomA2 = 'Second\ufeffanswer.';
  const twoUp = (q1, a1, q2, a2) => `<h3>${q1}</h3><p>${a1}</p><h3>${q2}</h3><p>${a2}</p>`;
  const run = (qa, body) => checkHtml('selftest.html', doc(pairLd(qa), body));
  const clean = (r) => !mismatched(r) && r.questions.every((row) => !row.notes.length);
  const cutAfter = (r, extra) => r.questions[0].a.level === 'mismatch' && r.questions[0].a.why.startsWith('cut short') && r.questions[0].a.why.endsWith(`| after: "${extra}"`);
  const splitSwap = run([[Q, S2], [Q2, S1]], twoUp(Q, splitA1, Q2, splitA2));
  const splitRight = run([[Q, S1], [Q2, S2]], twoUp(Q, splitA1, Q2, splitA2));
  const splitRow = run([[Q, S1], [Q2, S2]], pillRow.replace(A1, splitA1).replace(A2, splitA2));
  // the questions show twice, in a jump list and in one row; one copy in the list is split
  const splitList = run(right, `<ul><li>${splitQ1}</li><li>${Q2}</li></ul>${pillRow.replace(A1, 'Yes.<span>You keep it.</span>')}`);
  // 300 copies of each: about 40 ms, or many seconds if every copy is held against every other
  const started = Date.now();
  run([[Q, A1]], `<h3>${Q}</h3>`.repeat(300) + '<p>Words between.</p>' + `<p>${A1} Porting costs extra.</p>`.repeat(300));
  const repeatMs = Date.now() - started;
  const splitLabel = run([[Q, S1]], `<h3>${Q}</h3><p>${splitA1}<a href="/x">Read how it works</a></p>`).questions[0].notes;
  const split = [
    ['swapped answers that match by spacing only read mismatch on both rows', wrongPairs(splitSwap) === 2],
    ['right answers that match by spacing only read normalized and clean', clean(splitRight) && splitRight.questions.every((row) => row.a.level === 'normalized')],
    ['an answer that matches by spacing only and is cut short reads mismatch', cutAfter(run([[Q, S1]], `<h3>${Q}</h3><p>${splitA1} Porting costs extra.</p>`), 'Porting costs extra.')],
    ['the cut is measured in page text when emoji sit before and inside the answer', cutAfter(run([[Q, `First ${party} answer ${party}`]], `<p>${party} Hi ${party}</p><h3>${Q}</h3><p>First${party}<span>answer${party}</span> Porting costs extra.</p>`), 'Porting costs extra.')],
    ['a link label after an answer that matches by spacing only is noted partial', splitLabel.length === 1 && splitLabel[0].kind === 'partial'],
    ['answers that match by spacing only are noted apart when the questions sit in one row', !mismatched(splitRow) && apartRows(splitRow) === 2],
    ['right pairs stay a note when only one copy of one question is split', !mismatched(splitList) && apartRows(splitList) === 2],
    ['a page that repeats a question and an answer 300 times is read within 5 seconds', repeatMs < 5000],
    ['a swapped pair reads mismatch when the questions match by spacing only', wrongPairs(run(swap, twoUp(splitQ1, A1, splitQ2, A2))) === 2],
    ['a right pair reads clean when the questions match by spacing only', clean(run(right, twoUp(splitQ1, A1, splitQ2, A2)))],
    ['a question that matches by spacing only may share a paragraph with its answer', clean(run([[Q, A1]], `<p><strong>${splitQ1}</strong> ${A1}</p>`))],
    ['swapped answers that sit word for word in the source but match by spacing only read mismatch', wrongPairs(run([[Q, bomA2], [Q2, bomA1]], twoUp(Q, bomA1, Q2, bomA2))) === 2],
    ['an answer quoted in an intro and whole under its question reads clean when the whole one is split', clean(run([[Q, S1]], `<p>${S1} More below.</p><h3>${Q}</h3><p>${splitA1}</p>`))],
  ];
  for (const [name, held] of split) if (!held) dead.push(name);
  // page selection: a served page under tools/ is a changed page, a build input there is not
  const rules = parseIgnore('# deploy exclusions\nreports\ntools/*\n!tools/jobber-missed-calls\n!tools/email-brief\ntools/email-brief/*\n!tools/email-brief/template.html\n');
  const none = new Set();
  const picks = [
    ['tools/jobber-missed-calls/index.html', none, true],
    ['tools/aic-video/cover.html', none, false],
    ['tools/email-brief/index.html', none, false],
    ['tools/email-brief/template.html', none, true],
    ['tools/new-calculator/index.html', new Set(['tools/new-calculator/index.html']), true],
    ['tools/new-calculator/index.html', none, false],
    ['reports/2026/index.html', none, false],
    ['pricing/index.html', none, true],
  ];
  for (const [f, inSitemap, want] of picks) if (inPlay(f, inSitemap, rules) !== want) dead.push(`${f} is ${want ? 'kept' : 'left out'} as a changed page${inSitemap.size ? ' when the sitemap lists it' : ''}`);
  const total = cases.length + 1 + 5 + 1 + 5 + split.length + picks.length;
  dead.forEach((d) => console.log(`  ABORT  control did not hold: ${d}`));
  console.log(dead.length ? `SELFTEST FAILED  ${dead.length} of ${total} controls did not hold` : `SELFTEST OK  ${total} of ${total} controls held (planted mismatches, hidden text, wordless and cut-short answers, swapped pairs, spacing-only matches, broken JSON-LD, flags and page selection all caught)`);
  return dead.length === 0;
}

// ---------------------------------------------------------------- run -------
if (has('selftest')) process.exit(selftest() ? 0 : 1);
const picked = MODE === 'files' ? namedPages() : MODE === 'changed' ? changedPages() : allPages();
const pages = picked.pages.filter((p) => !SKIP.some((s) => p === s || p.startsWith(s.endsWith('/') ? s : s + '/')));
const results = [];
for (const p of pages) {
  try { results.push(checkPage(p)); } catch (err) { results.push({ page: p, ldBlocks: 0, broken: [{ block: 0, line: 0, error: `could not read the page: ${String(err.message || err)}` }], faqPages: 0, questions: [], flags: [] }); }
}

const sum = { mode: MODE, pagesChecked: results.length, pagesWithJsonLd: 0, jsonLdBlocks: 0, brokenBlocks: 0, pagesWithFaqPage: 0,
  faqPageNodes: 0, questions: 0, q: { exact: 0, normalized: 0, mismatch: 0 }, a: { exact: 0, normalized: 0, mismatch: 0 },
  mismatchedPages: 0, notes: { partial: 0, apart: 0 }, flags: {} };
for (const r of results) {
  if (r.ldBlocks) sum.pagesWithJsonLd++;
  sum.jsonLdBlocks += r.ldBlocks;
  sum.brokenBlocks += r.broken.length;
  if (r.faqPages) sum.pagesWithFaqPage++;
  sum.faqPageNodes += r.faqPages;
  sum.questions += r.questions.length;
  let bad = false;
  for (const row of r.questions) {
    if (row.q) { sum.q[row.q.level]++; if (row.q.level === 'mismatch') bad = true; }
    if (row.a) { sum.a[row.a.level]++; if (row.a.level === 'mismatch') bad = true; }
    for (const nt of row.notes) sum.notes[nt.kind] = (sum.notes[nt.kind] || 0) + 1;
  }
  if (bad) sum.mismatchedPages++;
  for (const f of r.flags) sum.flags[f.kind] = (sum.flags[f.kind] || 0) + 1;
}
const mismatches = sum.q.mismatch + sum.a.mismatch;
const flagCount = Object.values(sum.flags).reduce((x, y) => x + y, 0);
const apartCount = sum.notes.apart || 0;
const failed = mismatches > 0 || sum.brokenBlocks > 0 || (STRICT && (flagCount > 0 || apartCount > 0));

// process.exitCode, never process.exit(): a piped stdout drains after this
// script's last line, and exit() would cut a long report short.
process.exitCode = failed ? 1 : 0;
if (JSON_OUT) {
  process.stdout.write(JSON.stringify({ root: ROOT, summary: { ...sum, mismatches, flagCount, pass: !failed }, warnings: picked.warnings, pages: results }, null, 2) + '\n');
} else printReport();

function printReport() {
const pad = (s, n) => (String(s).length >= n ? String(s) : String(s) + ' '.repeat(n - String(s).length));
console.log(`FAQ SCHEMA VERIFY  ${path.basename(ROOT)}  mode=${MODE}  ${results.length} page(s)`);
picked.warnings.forEach((w) => console.log(`  warn  ${w}`));
const table = [];
for (const r of results) {
  if (!r.faqPages && !r.broken.length && !r.flags.length) continue;
  const c = { qe: 0, qn: 0, qm: 0, ae: 0, an: 0, am: 0 };
  for (const row of r.questions) {
    if (row.q) c[`q${row.q.level[0]}`]++;
    if (row.a) c[`a${row.a.level[0]}`]++;
  }
  const apartHere = r.questions.some((row) => row.notes.some((nt) => nt.kind === 'apart'));
  const state = r.broken.length || c.qm || c.am || (STRICT && (r.flags.length || apartHere)) ? 'FAIL' : 'ok  ';
  console.log(`\n${state}  ${r.page}   FAQPage ${r.faqPages}  questions ${r.questions.length}  Q exact/normalized/mismatch ${c.qe}/${c.qn}/${c.qm}  A ${c.ae}/${c.an}/${c.am}${r.broken.length ? `  BROKEN JSON-LD ${r.broken.length}` : ''}`);
  for (const b of r.broken) {
    console.log(`  BROKEN  JSON-LD block ${b.block} (line ${b.line}): ${b.error}`);
    table.push([r.page, `JSON-LD block ${b.block}`, 'broken']);
  }
  for (const f of r.flags) console.log(`  FLAG  ${f.kind}: ${f.detail}`);
  for (const row of r.questions) {
    const ql = row.q ? row.q.level : 'none';
    const al = row.a ? row.a.level : 'none';
    const quiet = ql === 'exact' && al === 'exact' && !row.notes.length;
    if (quiet && !VERBOSE) continue;
    console.log(`  Q${row.n}${r.faqPages > 1 ? ` (FAQPage ${row.faq})` : ''}  question=${ql}  answer=${al}${row.notes.length ? ` [${row.notes.map((nt) => nt.kind).join(', ')}]` : ''}  "${clip(collapse(row.question), 110)}"`);
    if (row.q && row.q.level === 'normalized') console.log(`      question matches after: ${row.q.why}`);
    if (row.a && row.a.level === 'normalized') console.log(`      answer matches after: ${row.a.why}`);
    for (const nt of row.notes) console.log(`      note ${nt.kind}: ${nt.detail}`);
    for (const [field, m, val] of [['question', row.q, row.question], ['answer', row.a, row.answer]]) {
      if (!m || m.level !== 'mismatch') continue;
      table.push([r.page, `Q${row.n} ${field}: ${clip(collapse(row.question), 70)}`, 'mismatch']);
      console.log(`      MISMATCH ${field}`);
      console.log(`        schema : ${clip(collapse(val), 900)}`);
      console.log(`        visible: ${m.closest ? clip(m.closest, 900) : '(nothing close)'}${m.closest ? `   [similarity ${m.similarity}]` : ''}`);
      if (m.where) console.log(`        where  : ${m.where}`);
      if (m.why) console.log(`        why    : ${m.why}`);
      if (m.diff) { console.log(`        differs: schema  ${m.diff.schema}`); console.log(`                 visible ${m.diff.visible}`); }
    }
  }
}

if (table.length) {
  console.log('\nMISMATCH TABLE (page | item | level)');
  const w = Math.min(64, Math.max(...table.map((t) => t[0].length)));
  for (const t of table) console.log(`  ${pad(t[0], w)} | ${t[1]} | ${t[2]}`);
}
console.log('\nSUMMARY');
console.log(`  pages checked ${sum.pagesChecked} | with JSON-LD ${sum.pagesWithJsonLd} | JSON-LD blocks ${sum.jsonLdBlocks} | broken blocks ${sum.brokenBlocks}`);
console.log(`  pages with FAQPage ${sum.pagesWithFaqPage} | FAQPage nodes ${sum.faqPageNodes} | questions ${sum.questions}`);
console.log(`  questions  exact ${sum.q.exact} | normalized ${sum.q.normalized} | mismatch ${sum.q.mismatch}`);
console.log(`  answers    exact ${sum.a.exact} | normalized ${sum.a.normalized} | mismatch ${sum.a.mismatch}`);
console.log(`  notes      partial ${sum.notes.partial || 0} | apart ${sum.notes.apart || 0}`);
console.log(`  flags      ${flagCount ? Object.entries(sum.flags).map(([k, v]) => `${k} ${v}`).join(' | ') : 'none'}`);
console.log(failed ? `RED  ${mismatches} mismatch(es) on ${sum.mismatchedPages} page(s), ${sum.brokenBlocks} broken JSON-LD block(s)${STRICT && flagCount ? `, ${flagCount} flag(s) (--strict)` : ''}${STRICT && apartCount ? `, ${apartCount} answer(s) apart from their question (--strict)` : ''}` : 'GREEN  every FAQPage question and answer is visible on its page');
}
