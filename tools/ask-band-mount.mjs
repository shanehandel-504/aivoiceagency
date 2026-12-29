#!/usr/bin/env node
// ask-band-mount.mjs · puts the "Future of AI" Ask console right above the footer on every public content page. Dec 22 2026.
// Same file in the aivoiceagency and aichauffeur repos. Safe to run twice: a page that has the band is left alone,
// or refreshed in place with --refresh. It writes one marked block and nothing else.
//
//   node tools/ask-band-mount.mjs --dry                 list what would change, write nothing
//   node tools/ask-band-mount.mjs --write               mount on every public content page (ONLY on Shane's typed GO)
//   node tools/ask-band-mount.mjs --write --refresh     also rewrite a block that is already there (new cache token)
//   node tools/ask-band-mount.mjs --unmount --write     take the block back out everywhere
//   node tools/ask-band-mount.mjs --file a.html --brand ava [--local] --write    one file (used for the previews)
//   node tools/ask-band-mount.mjs --words --dry         list the "demo" button words and their staged swaps
//   node tools/ask-band-mount.mjs --words --write       apply those swaps (ONLY on Shane's typed WORDS OK)
import fs from 'node:fs';
import path from 'node:path'; import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// the version is a hash of all four served files, so a change to any of them reaches every visitor
const V = '3-' + ['future-console.css', 'future-data.js', 'future-match.js', 'future-console.js'].reduce((h, f) =>
  h.update(fs.readFileSync(path.join(ROOT, 'assets/ask-band', f), 'utf8').replace(/\r\n/g, '\n')), createHash('sha256')).digest('hex').slice(0, 12);
const args = process.argv.slice(2);
const has = f => args.includes(f);
const val = f => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : ''; };
const WRITE = has('--write');
const isAic = fs.existsSync(path.join(ROOT, 'tools', 'stamp_chauffeur.py'));

const START = '<!-- ask-band:start -->', END = '<!-- ask-band:end -->';
// These pages say in their own words that nothing typed leaves the page, so their box answers from the page alone.
const PRIVATE = new Set(['ai100x/5-second-lead-callback/index.html', 'ai100x/facebook-lead-ads-instant-callback/index.html',
  'ai100x/tools/shop-speed-and-missed-call-leak-audit/index.html', 'tools/storm-weather-call-surge-readiness/index.html',
  'tools/limo-toll-and-deadhead-quote-calculator/index.html']);
const block = (brand, local, priv) => START +
  `<link rel="stylesheet" href="/assets/ask-band/future-console.css?v=${V}">` +
  `<section class="askband future-band" data-nosnippet id="ask-band" data-future-band data-brand="${brand}"${local ? ' data-local="1"' : ''}${priv ? ' data-private' : ''}></section>` +
  `<script src="/assets/ask-band/future-data.js?v=${V}" defer></script>` +
  `<script src="/assets/ask-band/future-match.js?v=${V}" defer></script>` +
  `<script src="/assets/ask-band/future-console.js?v=${V}" defer></script>` + END + '\n';
const RE_BLOCK = /<!-- ask-band:start -->[\s\S]*?<!-- ask-band:end -->\n?/;

// Never mounted: booking, legal, private, personal and staging paths. First path segment, per site.
const SKIP = new Set(['book', 'booked', 'privacy', 'terms', 'sms-policy', 'hq', 'look', 'command-board', 'proposal', 'for',
  'your-call', 'trip', 'your-plan', 'shane', 'cockpit', 'legacy', 'templates', 'site', 'roger', 'tanya', 'staging', 'next',
  'card', 'deck', 'try', 'thanks', 'thank-you', '404', 'offline', 'unsubscribe', 'portal', 'dashboard', 'call', 'go']);
if (isAic) SKIP.delete('dashboard');   // Dec 28 2026 (Shane): the AI Chauffeur dashboard page has the moving card, and a tap on it fills this box
const SKIP_DIRS = new Set(['.git', 'node_modules', '.claude', '.vercel', 'reports', 'scripts', 'docs', 'automation', 'infra', 'archive',
  'ops', 'audits', 'bricks', 'api', 'assets', 'audio', 'video', 'img', 'images', 'css', 'js', 'fonts', 'retell-backups',
  'config-snapshots', '.ava_build_tmp', 'AVA_WEBSITE', '.githooks']);
// tools/ is not served, apart from the public tool pages each repo lists in .vercelignore
const servedTool = rel => /^(ai100x\/)?tools\/[^/]+\/index\.html$/.test(rel) && (() => {
  const ig = fs.existsSync(path.join(ROOT, '.vercelignore')) ? fs.readFileSync(path.join(ROOT, '.vercelignore'), 'utf8') : '';
  return rel.startsWith('ai100x/') || ig.includes('!' + rel.replace(/\/index\.html$/, ''));
})();

function walk(dir, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name), rel = path.relative(ROOT, p).split(path.sep).join('/');
    if (e.isDirectory()) {
      const top = rel.replace(/^ai100x\//, '').split('/')[0];
      if (SKIP_DIRS.has(e.name) && e.name !== 'tools') continue;
      if (e.name === 'tools' && rel !== 'tools' && rel !== 'ai100x/tools') continue;
      if (SKIP.has(top) || /^preview/.test(top) || top.startsWith('.')) continue;
      walk(p, out);
    } else if (e.name.endsWith('.html')) out.push(rel);
  }
  return out;
}
function pages() {
  return walk(ROOT, []).filter(rel => {
    if (/^(ai100x\/)?tools\//.test(rel) && !servedTool(rel)) return false;
    const base = rel.replace(/^ai100x\//, '');
    if (!base.includes('/') && SKIP.has(base.replace(/\.html$/, ''))) return false;
    return true;
  }).sort();
}
const brandOf = rel => isAic ? 'aic' : rel.startsWith('ai100x/') ? 'ai100x' : 'ava';

function mountOne(html, brand, local, refresh, priv) {
  let did = 'mounted';
  if (RE_BLOCK.test(html)) {
    if (!refresh) return { html, did: 'has it' };
    html = html.replace(RE_BLOCK, ''); did = 'refreshed'; // taken out and put back, so it always lands above the whole footer
  }
  // a page can name the exact spot for the box (the one-screen demo page: under the whole demo, not above its small footer)
  const here = html.indexOf('<!-- ask-band:here -->');
  if (here >= 0) { const at = here + 23; return { html: html.slice(0, at) + block(brand, local, priv) + html.slice(at), did }; }
  const low = html.toLowerCase();
  let at = low.lastIndexOf('<footer');
  if (at < 0) return { html, did: 'no footer' };
  // a contact footer (.f360) sits right on top of the site footer: the band goes above both, never between them
  const prev = low.lastIndexOf('<footer', at - 1);
  if (prev >= 0 && /^<footer[^>]*class="[^"]*\bf360\b[^"]*"[\s\S]*<\/footer>(\s|<!--[\s\S]*?-->)*$/.test(low.slice(prev, at))) {
    at = prev;
  }
  // the contact footer's own start marker travels with it, on pages with two footers and on pages with that one footer only
  const mark = /<!--\s*f360:start\s*-->\s*$/.exec(low.slice(0, at));
  if (mark) at = mark.index;
  if (/<meta[^>]+name=["']robots["'][^>]+noindex/i.test(html) && !val('--file')) return { html, did: 'noindex page' };
  return { html: html.slice(0, at) + block(brand, local, priv) + html.slice(at), did };
}

// ---- the "demo" button words: visible text only, staged for Shane's WORDS OK ----
const WORDS = [
  [/>Call the demo · \(/g, '>Call Live · ('], [/>Call the demo · </g, '>Call Live · <'],
  [/>Call the demo\. Hear it take a trip\.</g, '>Call Live. Hear it take a trip.<'],
  [/>Call the demo</g, '>Call Live<'], [/>Try our demo</g, '>Talk Live<'], [/>Call our AI demo</g, '>Give Us a Call<'],
  [/>Test the demo</g, '>Talk Live<'], [/>Call Demo \(/g, '>Call Live ('], [/>&rarr; CALL DEMO \(/g, '>&rarr; CALL LIVE ('],
  [/>\/\/ Call demo</g, '>// Call live<'], [/>Live demo line for limo &amp; fleet: </g, '>Live line for limo &amp; fleet: <']
];
const WORD_FILES = isAic ? [] : ['tanya/index.html', 'templates/prospect-page/index.html', 'templates/vertical.html', 'templates/city.html'];

const tally = {};
const note = (k, rel) => { (tally[k] = tally[k] || []).push(rel); };

if (has('--words')) {
  const files = WORD_FILES.concat(pages().filter(r => !WORD_FILES.includes(r)));
  let n = 0;
  for (const rel of files) {
    const p = path.join(ROOT, rel); if (!fs.existsSync(p)) continue;
    const before = fs.readFileSync(p, 'utf8'); let after = before, hits = 0;
    for (const [re, to] of WORDS) after = after.replace(re, m => { hits++; console.log(`  ${rel}: ${m}  ->  ${to}`); return to; });
    if (hits) { n += hits; if (WRITE) fs.writeFileSync(p, after); }
  }
  console.log(`${n} button word(s) ${WRITE ? 'swapped' : 'found (dry run, nothing written)'}`);
} else if (val('--file')) {
  const p = path.resolve(val('--file')), brand = val('--brand') || brandOf(path.relative(ROOT, p));
  // a private page stays private: by its path, or because the box already on it says so
  const html = fs.readFileSync(p, 'utf8'), rel = path.relative(ROOT, p).split(path.sep).join('/');
  const priv = PRIVATE.has(rel) || /<section[^>]*\bdata-future-band\b[^>]*\bdata-private\b/.test(html);
  const r = mountOne(html, brand, has('--local'), true, priv);
  if (WRITE) fs.writeFileSync(p, r.html);
  console.log(`${path.relative(ROOT, p)}: ${r.did}${WRITE ? '' : ' (dry run)'}`);
} else {
  for (const rel of pages()) {
    const p = path.join(ROOT, rel), html = fs.readFileSync(p, 'utf8');
    if (has('--unmount')) { if (RE_BLOCK.test(html)) { note('removed', rel); if (WRITE) fs.writeFileSync(p, html.replace(RE_BLOCK, '')); } continue; }
    const r = mountOne(html, brandOf(rel), false, has('--refresh'), PRIVATE.has(rel));
    note(r.did, rel); if (WRITE && r.html !== html) fs.writeFileSync(p, r.html);
  }
  for (const k of Object.keys(tally)) console.log(`${k}: ${tally[k].length}`);
  if (has('--list')) for (const k of Object.keys(tally)) console.log(`\n[${k}]\n` + tally[k].join('\n'));
  if (!WRITE) console.log('dry run, nothing written');
}
