#!/usr/bin/env node
// ============================================================================
// stamp-sitemap.mjs — content-aware sitemap <lastmod>
// INDEXING RUN 1 · Sep 28 2026 · content fingerprint rewrite · Dec 22 2026
// ----------------------------------------------------------------------------
// A <lastmod> moves only when the page behind it says something new.
//
//   sitemap.xml            aivoiceagency.ai  (Vercel project rooted at /)
//   ai100x/sitemap.xml     ai100x.ai         (Vercel project rooted at ai100x/)
//   (aichauffeur.ai moved to shanehandel-504/aichauffeur on 2026-10-22; that repo
//    carries the same script with its own SITES list.)
//
// WHY (Shane, Dec 22 2026): the Sep 28 version dated every page with
// `git log -1 --format=%cI -- <file>`, so a footer restamp, a nav restamp, a
// schema-graph restamp or a ?v= cache-token bump moved every date on the site.
// On Dec 21 2026, 218 of the 219 URLs in the three sitemaps carried one of two
// timestamps a minute apart. A crawler that sees every date move on every push
// stops trusting lastmod for the whole site.
//
// THE CONTENT FINGERPRINT
// For each <url>, the <loc> is mapped to the file Vercel serves for it. The
// fingerprint of that file is the sha256 of its text after these are taken out:
//
//   machine-stamped marker regions (the tool owns every byte between them)
//     <!-- BRIDGE:<NAME> --> … <!-- /BRIDGE:<NAME> -->   tools/stamp.py: HEAD,
//         NAV, CRUMB, CRUMBLD, PILL, CALLBAR and FOOTER (the shared link footer,
//         the $497 offer band / price strip and the 3-brand band live in FOOTER)
//     <!-- ENTITY:GRAPH --> … <!-- /ENTITY:GRAPH -->     scripts/entity_schema.py
//     <!-- F360:START --> … <!-- F360:END -->            tools/stamp_chauffeur.py
//     <!-- MESH:W3 --> … <!-- /MESH:W3 -->               tools/mesh_w3.py
//   site chrome typed into the page with no marker comments: the top nav, the
//     phone menu, the call rail, the "scan to call" box, the brand header and
//     the site footers. The SITE_CHROME list below names each container. It is
//     taken out only outside <main>, <article> and <blockquote>.
//   page plumbing, which holds no words: <style> blocks, stylesheet / font /
//     favicon / preload links, <script src="…"></script> tags, the charset,
//     viewport, theme-color and site-name meta tags, three inline helpers that
//     every page shares, and HTML comments
//   stamp-owned attributes on the opening <html> tag
//     data-theme, data-t27 (tools/stamp.py) · data-brand, data-skin, data-t27
//     (tools/stamp_chauffeur.py)
//   the brand tag tools/book_brand.py writes on booking links
//     href="/book?brand=ava", href="/book/?brand=aic", …ai/book?brand=ai100x
//   the brand entity nodes scripts/entity_schema.py lifts out of a page's own
//     JSON-LD on every run (Organization / LocalBusiness with one of its @ids).
//     Page JSON-LD is parsed and printed back compact, so its spacing never counts.
//   the brand share-card tags, the same picture on every page of a site
//     <meta og:image…>, <meta twitter:image…>, <meta twitter:card>
//   cache tokens
//     ?v=<token> on a first-party asset URL (.css .js .json .png .mp3 …)
//     window.__ASSET_V='<token>'
//
// Line endings are normalised and runs of whitespace collapse to one space.
// Everything else is content and moves the date: the <title>, the meta
// description, every word a visitor reads in the body, its links and pictures,
// the page's own inline scripts, and page-specific JSON-LD (FAQPage, Article,
// Service, VideoObject …). Blocks a build tool wrote once for a single page
// (w6:*, XV:PLAYERS, VIDEO:SCHEMA, WI:CORRIDOR, BOOK:BRAND) are that page's own
// content and count too.
// A new stamped region? Add its marker pair to STAMPED_REGIONS. A new nav, menu
// or footer container? Add it to SITE_CHROME. Do it in both repos, then run
// --content-dates once.
//
// Vanilla Node, zero npm deps.
//
// USAGE
//   node scripts/stamp-sitemap.mjs                  repair: rewrite only the dates that are out of step
//   node scripts/stamp-sitemap.mjs --content-dates  date every URL from history
//   node scripts/stamp-sitemap.mjs --dry-run        print what would change, write nothing
//                                                   (add --content-dates to preview that mode)
//   node scripts/stamp-sitemap.mjs --check          write nothing; exit 1 on drift
//   node scripts/stamp-sitemap.mjs --hook           the pre-commit hook (below)
//   node scripts/stamp-sitemap.mjs --why=<file|url> show one page's history walk
//   add --exact   to --check: only the commit date itself is in step (below)
//   add --verbose to list every URL, not only the ones that move
//
// HISTORY: WHERE A PAGE'S DATE COMES FROM
// Walk the file's commits on the first-parent line, newest to oldest, following
// renames, and take the date of the newest commit whose fingerprint differs from
// the version before it (or the commit that created the file). A page with
// uncommitted content edits in the working tree is left alone: the commit hook
// dates it when it is committed.
// The walk follows the URL, not only the file. A commit whose vercel.json sends the
// URL to another file is one of its versions: other words than the URL served
// until then, and the switch is the date, however old the new file is; the same
// words, and the walk goes on in the file that was served before.
//
// --content-dates writes that commit date into every lastmod.
// --check, and the plain run, accept one more thing: the date the hook wrote.
// The hook stamps the time of the commit it runs in, and a squash-merge on the
// host gives the same change a later commit date on main. So an earlier value is
// in step only when it is later than the words before it: the date of the commit
// that wrote those older words. Footer, nav and cache-token runs in between do not
// count, so two branches merged minutes apart both stay in step.
// An amend, a rebase or a cherry-pick keeps the author date and takes a new commit
// date, whether its words changed or not. There an earlier value needs proof: a
// commit of that date, still in this clone (reflog, ORIG_HEAD, another branch),
// that served the same words for the URL. No proof, and the value is drift.
// A value a few minutes later than the commit is in step too (a hook that had to
// read its own clock). Everything else is drift: a value from before that window
// is the date of an older version of the page, which is what a commit made
// without the hook (--no-verify, an API push) leaves behind. Two merges that both
// change the words of one page can still put a hook date outside the window; the
// plain run then swaps it for the commit date, which is right as well.
// --check --exact passes when --content-dates would change nothing.
// After a `git revert`, run the plain mode: the revert puts the old date back
// together with the old words.
//
// SHALLOW CLONES (cloud sessions, CI): history stops at the clone's edge. When a
// page did not change inside the clone, its real date is not in the clone. That
// lastmod is left exactly as it is (a blank one stays blank), counted as "not
// verifiable" and reported; the edge's date is never written. A value later than
// the edge is reported as drift, because nothing changed since. Run git fetch
// --unshallow to check and date those pages.
//
// THE PRE-COMMIT HOOK — .githooks/pre-commit
// One-time setup per clone:   git config core.hooksPath .githooks
//
// For each sitemap URL whose source file is staged, or that a staged vercel.json
// sends to another file, the hook compares the fingerprint of the staged blob with
// the fingerprint of the blob HEAD serves for that URL.
//   different, or the URL is new to the sitemap, or it has no lastmod
//       -> lastmod becomes the committer date the commit is about to receive
//          (the timestamp `git commit` hands its hooks, printed the way %cI
//          prints it, UTC as +00:00)
//   same fingerprint (a footer, nav, schema or cache-token run)
//       -> the lastmod already in the sitemap stays, byte for byte
// A URL whose source file is not staged is never moved. (A URL that has no
// <lastmod> at all and an unstaged source gets its date from history.)
// The stamped sitemap is written to the index, so it lands in this very commit,
// and the same values go into the working tree, whose line endings and unstaged
// edits are left alone. The hook does nothing unless the commit stages a
// sitemap page, a sitemap, or a vercel.json.
//   git commit <path>    the dates also go into the real staging area, and one
//                        line says so
//   a merge that stopped on a conflict: a page that ends up with one side's
//                        content takes that side's date, not the merge's, also
//                        when the other side restamped its footer or nav
//   git commit --amend   a page the amend sets back to its earlier content takes
//                        its earlier date back
//
// EXIT CODES  0 = done / in step · 1 = drift (--check), or a <loc> with no
//             source file in the commit. A sitemap URL that cannot be mapped to
//             a file is a URL that will not deploy, so this refuses rather than
//             guess a date. · 2 = unknown argument (nothing is written)
// ============================================================================

import { readFileSync, writeFileSync, existsSync, statSync, realpathSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

// root = the directory that host's Vercel project serves from.
const SITES = [
  { host: 'aivoiceagency.ai', sitemap: 'sitemap.xml', root: '', vercel: 'vercel.json' },
  // aichauffeur.ai left this repo on 2026-10-22 (shanehandel-504/aichauffeur, its own hook and sitemap).
  // ai100x.ai: its own Vercel project rooted at ai100x/ (Dec 12 2026).
  { host: 'ai100x.ai', sitemap: 'ai100x/sitemap.xml', root: 'ai100x/', vercel: 'ai100x/vercel.json' },
];

function git(args, input, env) {
  return execFileSync('git', args, {
    encoding: 'utf8',
    input,
    env: env ? { ...process.env, ...env } : process.env,
    stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'],
    maxBuffer: 256 * 1024 * 1024,
  });
}

// ---------------------------------------------------------------------------
// content fingerprint
// ---------------------------------------------------------------------------
// Marker regions a stamping tool owns.
const STAMPED_REGIONS = [
  /<!--\s*BRIDGE:([A-Z0-9_]+)\s*-->[\s\S]*?<!--\s*\/BRIDGE:\1\s*-->/g,   // tools/stamp.py
  /<!--\s*ENTITY:GRAPH\s*-->[\s\S]*?<!--\s*\/ENTITY:GRAPH\s*-->/g,       // scripts/entity_schema.py
  /<!--\s*F360:START\s*-->[\s\S]*?<!--\s*F360:END\s*-->/g,               // tools/stamp_chauffeur.py
  /<!--\s*MESH:W3\s*-->[\s\S]*?<!--\s*\/MESH:W3\s*-->/g,                 // tools/mesh_w3.py
];

// Site chrome typed into a page with no marker comments around it: the same
// container, with the same words, on every page that shares the template.
// tag.class, tag#id or tag[attribute]; "footer" alone is a <footer> with no
// attributes. A container is taken out only when it sits outside <main>,
// <article> and <blockquote> and holds no <h1>, so a header, nav or footer
// that belongs to the page's own words always counts as content.
// Left in on purpose, because their words are the page's own: breadcrumbs
// (nav.crumbs), related links (nav.cmp27-links), hero headers, the headers
// inside /overview/ and /dashboard/, header.bk-head on /book, and the price card
// section.s27wrap.
// The list is the same in both repos: the three sites share these templates.
const SITE_CHROME = new Set([
  // the white Ask band above the footer, the same block on every page (Dec 22 2026)
  'section.askband',
  // aichauffeur.ai: about 79 pages type these by hand
  'nav.top', 'div#nav-drawer', 'div.rail', 'footer[data-rail-hide]', 'dialog#call-qr',
  // aichauffeur.ai /for/ pages, /book and /dashboard; aivoiceagency.ai /lsa
  'footer.f360', 'footer', 'header.bkb',
  // the legal-links row under the footer: /book, and one tool on aichauffeur.ai
  'div.bkf', 'nav.foot-l',
  // aivoiceagency.ai and ai100x.ai tool, answer and research pages; three /for/ pages and one tool on aichauffeur.ai
  'header.nav', 'footer.foot', 'header.s27bar', 'header.h27', 'section.f360', 'div.sbar',
  // aivoiceagency.ai: the wrapper around section.f360, and the footer of /live
  'div.t27f', 'footer.lfoot',
  // the three homepages (first pair: since the Dec 22 2026 root swap)
  'header.ch', 'footer.cf', 'header#hd', 'footer.ft',
  // the four-row footer every shared page wears since Dec 28 2026 (tools/envelope_footer.py)
  'footer.ef',
  // the skip link at the top of every page
  'a.skip',
]);
// Tag attributes, quoted values first, so a ">" inside a value does not end the tag.
const ATTRS = '((?:[^>"\']|"[^"]*"|\'[^\']*\')*)';
const CHROME_SCAN_RE = new RegExp(`<(/?)(main|article|blockquote|${[...new Set([...SITE_CHROME].map((k) => k.match(/^[a-z]+/)[0]))].join('|')})\\b${ATTRS}>`, 'gi');
function isSiteChrome(tag, attrs) {
  if (tag === 'footer' && !attrs.trim() && SITE_CHROME.has('footer')) return true;
  const id = /(?:^|\s)id="([^"]*)"/i.exec(attrs);
  if (id && SITE_CHROME.has(`${tag}#${id[1]}`)) return true;
  const cls = /(?:^|\s)class="([^"]*)"/i.exec(attrs);
  if (cls) return cls[1].split(/\s+/).some((c) => SITE_CHROME.has(`${tag}.${c}`));
  return [...attrs.matchAll(/(?:^|\s)([a-z][a-z0-9-]*)(?=[\s=]|$)/gi)].some((m) => SITE_CHROME.has(`${tag}[${m[1]}]`));
}
// Where the element opened just before `from` ends (0: it is never closed).
function endOfElement(s, tag, from) {
  const edge = new RegExp(`<(/?)${tag}\\b${ATTRS}>`, 'gi');
  edge.lastIndex = from;
  for (let depth = 1, m; (m = edge.exec(s));) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) return edge.lastIndex;
  }
  return 0;
}
function cutSiteChrome(s) {
  let out = '', from = 0, inContent = 0;
  CHROME_SCAN_RE.lastIndex = 0;
  for (let m; (m = CHROME_SCAN_RE.exec(s));) {
    const tag = m[2].toLowerCase();
    if (tag === 'main' || tag === 'article' || tag === 'blockquote') {
      inContent = Math.max(0, inContent + (m[1] ? -1 : 1));
      continue;
    }
    if (m[1] || inContent || !isSiteChrome(tag, m[3])) continue;
    const end = endOfElement(s, tag, CHROME_SCAN_RE.lastIndex);
    if (!end || /<(?:h1|main|article)\b/i.test(s.slice(m.index, end))) continue;
    out += s.slice(from, m.index) + CUT;
    from = CHROME_SCAN_RE.lastIndex = end;
  }
  return out + s.slice(from);
}

// Page plumbing: how a page loads and paints, with no words in it. A new
// stylesheet, script, font or favicon tag on every page is a template run.
const LINK_PLUMBING_RE = new RegExp('<link\\b(?=[^>]*\\brel=["\']?(?:stylesheet|(?:shortcut )?icon|apple-touch-icon(?:-precomposed)?|' +
  `mask-icon|manifest|preload|modulepreload|prefetch|preconnect|dns-prefetch)\\b)${ATTRS}>`, 'gi');
const META_PLUMBING_RE = new RegExp('<meta\\s(?=[^>]*(?:\\bcharset=|\\bname="(?:viewport|theme-color|color-scheme|format-detection)"|' +
  `\\bproperty="og:(?:site_name|locale)"))${ATTRS}>`, 'gi');
// Three inline helpers every page of a site carries byte for byte: the analytics
// queue, the light/dark switch, and the desktop "scan to call" box. Any other
// inline script is the page's own and counts.
const SHARED_SCRIPT_RE = new RegExp('^\\s*(?:window\\.va\\s*=\\s*window\\.va\\s*\\|\\|[^{]*\\{[^}]*\\};?\\s*$|' +
  '\\(function\\(\\)\\{try\\{var t=localStorage\\.getItem\\(\'bs-theme\'\\)|' +
  '\\(function \\(\\) \\{\\s*var ua = navigator\\.userAgent[\\s\\S]{0,400}?getElementById\\(\'call-qr\'\\))');

// The skin switches both stamp tools write on the opening <html> tag.
const HTML_OPEN_RE = /<html\b[^>]*>/i;
const STAMPED_HTML_ATTR_RE = /\s+data-(?:theme|t27|brand|skin)="[^"]*"/g;
// tools/book_brand.py: /book, /book/ and either one with ?brand=<slug> are one booking link.
const BOOK_BRAND_RE = /(href=\\?["'](?:https:\/\/(?:aivoiceagency|aichauffeur)\.ai)?\/book)\/?(?:\?brand=[a-z0-9]+)?(?=\\?["'])/g;
// Cache armor. A token counts only right after a static-asset extension on a
// first-party URL (root-relative, relative, or one of our three hosts), so a
// link such as youtube.com/watch?v=<id> is content and stays.
const ASSET_EXT = 'css|js|mjs|json|webmanifest|mp3|wav|ogg|m4a|mp4|webm|vtt|png|jpe?g|webp|avif|gif|svg|ico|woff2?';
const CACHE_TOKEN_RE = new RegExp(
  '((?:^|["\'(=,\\s])(?:https?:\\/\\/(?:www\\.)?(?:aivoiceagency|aichauffeur|ai100x)\\.ai)?' +
  '(?![a-z][a-z0-9+.-]*:|\\/\\/)[^"\'()<>?#,\\s]*\\.(?:' + ASSET_EXT + '))\\?v=[^"\'()<>&#,\\s]*', 'gi');
const ASSET_V_RE = /(__ASSET_V\s*=\s*)(["'])[^"']*\2/g;
// The brand share card: one picture per brand, the same tags on every page of the site.
const SHARE_CARD_RE = /<meta\s+(?:property|name)="(?:og:image(?::[a-z_]+)?|twitter:image(?::[a-z_]+)?|twitter:card)"\s+content="[^"]*"\s*\/?>/gi;

// scripts/entity_schema.py owns the brand entity nodes wherever they sit on a
// page: every run cuts them out of the page's own JSON-LD and prints them once,
// inside ENTITY:GRAPH. So a page's JSON-LD is read without those nodes, and
// re-serialised, so its spacing never counts. A block that does not parse is
// left exactly as written. The bare WebSite node (site name, address, language)
// is typed into every page of a host word for word, so it is left out too.
const ENTITY_IDS = new Set([
  'https://aivoiceagency.ai/#website', 'https://aichauffeur.ai/#website', 'https://ai100x.ai/#website',
  'https://aivoiceagency.ai/#organization', 'https://aichauffeur.ai/#organization',
  'https://ai100x.ai/#organization', 'https://ai100x.ai/#org',
  'https://aivoiceagency.ai/#localbusiness', 'https://aivoiceagency.ai/#founder',
]);
const ENTITY_NAMES = new Set(['AI Voice Agency', 'AI Chauffeur', 'AI100X']);
function isEntityNode(n) {
  if (n === null || typeof n !== 'object' || Array.isArray(n)) return false;
  if (ENTITY_IDS.has(n['@id'])) return true;
  const types = Array.isArray(n['@type']) ? n['@type'] : [n['@type']];
  return types.includes('Organization') && !('@id' in n) && ENTITY_NAMES.has(n.name);
}
// "isPartOf": this website. Some pages spell the WebSite node out there, most give its @id.
const isSiteRef = (key, v) => key === 'isPartOf' && v !== null && typeof v === 'object' && (v['@type'] === 'WebSite' || ENTITY_IDS.has(v['@id']));
function pageJsonLd(whole, open, body, close) {
  let data;
  try { data = JSON.parse(body); } catch { return whole; }
  if (isEntityNode(data)) return CUT;
  if (data !== null && typeof data === 'object' && !Array.isArray(data) && Array.isArray(data['@graph'])) {
    const keep = data['@graph'].filter((n) => !isEntityNode(n));
    if (keep.length === 0 && data['@graph'].length > 0) return CUT;
    data = { ...data, '@graph': keep };
  }
  return open + JSON.stringify(data, (key, v) => (isSiteRef(key, v) ? undefined : v)) + close;
}

// The text that is hashed. Exported so a test can print exactly what counts.
// CUT marks where something was taken out. A run of blanks and CUTs becomes one
// space, or nothing when there was no blank in it, so a region that appears or
// disappears leaves no trace.
const CUT = '\u0002';
const NOT_WORDS_RE = /(<script\b[^>]*>)([\s\S]*?)(<\/script\s*>)|<style\b[^>]*>[\s\S]*?<\/style\s*>|<!--[\s\S]*?-->/gi;
export function contentText(html) {
  let s = html.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/[\u0001\u0002]/g, '');
  for (const re of STAMPED_REGIONS) s = s.replace(re, CUT);
  // Scripts that count are set aside while the markup is read: a script can hold a tag in a string.
  const held = [];
  s = s.replace(NOT_WORDS_RE, (whole, open, body, close) => {
    if (open === undefined) return CUT;                                    // <style> or a comment
    let keep = whole;
    if (/\btype\s*=\s*["']application\/ld\+json["']/i.test(open)) keep = pageJsonLd(whole, open, body, close);
    else if (!body.trim() && /\ssrc\s*=/i.test(open)) return CUT;         // <script src="…"></script>
    else if (body.length < 2500 && SHARED_SCRIPT_RE.test(body)) return CUT;
    if (keep === CUT) return CUT;
    held.push(keep);
    return `\u0001${held.length - 1}\u0001`;
  });
  return cutSiteChrome(s)
    .replace(HTML_OPEN_RE, (tag) => tag.replace(STAMPED_HTML_ATTR_RE, ''))
    .replace(LINK_PLUMBING_RE, CUT)
    .replace(META_PLUMBING_RE, CUT)
    .replace(SHARE_CARD_RE, CUT)
    .replace(/\u0001(\d+)\u0001/g, (_, i) => held[Number(i)])
    .replace(BOOK_BRAND_RE, '$1')
    .replace(ASSET_V_RE, '$1$2$2')
    .replace(CACHE_TOKEN_RE, '$1')
    .replace(/[\s\u0002]+/g, (run) => (/\s/.test(run) ? ' ' : ''))
    .trim();
}

// buf: the file's bytes. Pages go through contentText; any other file a sitemap
// can list (a PDF, an image) is hashed as it is.
export function fingerprint(buf, file) {
  const h = createHash('sha256');
  if (/\.html?$/i.test(file)) h.update(contentText(buf.toString('utf8')));
  else h.update(buf);
  return h.digest('hex');
}

// ---------------------------------------------------------------------------
// sitemap text
// ---------------------------------------------------------------------------
function decodeEntities(s) {
  return s
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&amp;/g, '&');
}

// Comments are masked before any markup is read: both sitemaps carry long
// explanatory comment blocks, and prose that mentions a tag is not an entry.
function mapUrlBlocks(xml, fn) {
  const masks = [];
  const masked = xml.replace(/<!--[\s\S]*?-->/g, (m) => {
    masks.push(m);
    return `\u0000C${masks.length - 1}\u0000`;
  });
  return masked
    .replace(/<url\b[^>]*>[\s\S]*?<\/url>/gi, fn)
    .replace(/\u0000C(\d+)\u0000/g, (_, i) => masks[Number(i)]);
}

function readEntries(xml) {
  const entries = [];
  mapUrlBlocks(xml, (block) => {
    const loc = block.match(/<loc\b[^>]*>([\s\S]*?)<\/loc>/i);
    const lastmod = block.match(/<lastmod\b[^>]*>([\s\S]*?)<\/lastmod>/i);
    if (loc) entries.push({ loc: decodeEntities(loc[1].trim()), lastmod: lastmod ? lastmod[1].trim() : null });
    return block;
  });
  return entries;
}

// Rewrites only the text inside <lastmod>, and only for a <loc> dateFor() answers.
// Everything else, line endings included, passes through byte for byte.
function stampXml(xml, dateFor) {
  const eol = xml.includes('\r\n') ? '\r\n' : '\n';
  return mapUrlBlocks(xml, (block) => {
    const loc = block.match(/<loc\b[^>]*>([\s\S]*?)<\/loc>/i);
    if (!loc) return block;
    const next = dateFor(decodeEntities(loc[1].trim()));
    if (!next) return block;
    if (/<lastmod\b[^>]*>[\s\S]*?<\/lastmod>/i.test(block)) {
      return block.replace(/(<lastmod\b[^>]*>)[\s\S]*?(<\/lastmod>)/i, (_, open, close) => open + next + close);
    }
    const indent = (block.match(/\n([ \t]*)<loc\b/) || [null, '    '])[1];
    return block.replace(/<\/loc>/i, (close) => `${close}${eol}${indent}<lastmod>${next}</lastmod>`);
  });
}

// The date format the file already uses: plain YYYY-MM-DD when every lastmod in
// it is a plain day, the full git timestamp (%cI) otherwise.
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
function formatterFor(entries) {
  const dated = entries.filter((e) => e.lastmod);
  const dayOnly = dated.length > 0 && dated.every((e) => DAY_RE.test(e.lastmod));
  return (iso) => (dayOnly ? iso.slice(0, 10) : iso);
}

// ---------------------------------------------------------------------------
// <loc> -> the file Vercel serves for it
// ---------------------------------------------------------------------------
// The config in this text, or null where the host would refuse to deploy it: it does
// not parse, or it parses to something that is no config (null, "rewrites": {}).
function parseVercel(text) {
  const plain = (x) => typeof x === 'object' && x !== null && !Array.isArray(x);
  const listed = (x) => x === undefined || (Array.isArray(x) && x.every(plain));
  try {
    const cfg = JSON.parse(text);
    return plain(cfg) && listed(cfg.rewrites) && (cfg.rewrites ?? []).every((r) => listed(r.has)) ? cfg : null;
  } catch { return null; }
}
function readVercel(site) {
  try { return parseVercel(readFileSync(site.vercel, 'utf8')) ?? {}; } catch { return {}; }
}

// Static rewrites only (no params), and only those that apply to this host.
function staticRewrites(site, cfg) {
  return (cfg.rewrites || []).filter((r) =>
    typeof r.source === 'string' && !/[:(*]/.test(r.source) &&
    typeof r.destination === 'string' && r.destination.startsWith('/') &&
    (!r.has || r.has.every((h) => h.type === 'host' && h.value === site.host)));
}

// The paths a <loc> can be served from, in the working tree or in any commit.
function sourcePaths(site, cfg, rewrites, loc) {
  let u;
  try { u = new URL(loc); } catch { return { error: 'unparseable <loc>' }; }
  if (u.hostname !== site.host) return { error: `foreign host ${u.hostname} in ${site.sitemap}` };
  let p;
  try { p = decodeURIComponent(u.pathname); } catch { return { error: 'undecodable path' }; }

  const hit = rewrites.find((r) => r.source === p);
  let candidates;
  if (hit) candidates = [hit.destination.slice(1)];
  else if (p.endsWith('/')) candidates = [`${p.slice(1)}index.html`];
  else if (/\.[a-z0-9]+$/i.test(p)) candidates = [p.slice(1)];
  // Without cleanUrls, Vercel serves /x from x/index.html and never from x.html.
  else candidates = cfg.cleanUrls ? [`${p.slice(1)}/index.html`, `${p.slice(1)}.html`] : [`${p.slice(1)}/index.html`];

  return { paths: candidates.map((c) => site.root + c) };
}

function resolveSource(site, cfg, rewrites, loc) {
  const { error, paths } = sourcePaths(site, cfg, rewrites, loc);
  if (error) return { error };
  const found = paths.filter((f) => existsSync(f) && statSync(f).isFile());
  if (found.length === 0) return { error: `no source file (tried ${paths.join(', ')})` };
  if (found.length > 1) return { error: `ambiguous source (${found.join(', ')})` };
  return { file: found[0] };
}

// ---------------------------------------------------------------------------
// git objects
// ---------------------------------------------------------------------------
// One `git cat-file --batch` for a list of object names (a blob id, HEAD:path,
// :path). Returns one Buffer per name, or null where git has no such blob.
function catFile(names) {
  const out = [];
  for (let at = 0; at < names.length; at += 256) {
    const part = names.slice(at, at + 256);
    const raw = execFileSync('git', ['cat-file', '--batch'], {
      input: part.join('\n') + '\n', maxBuffer: 2 * 1024 * 1024 * 1024,
    });
    let p = 0;
    for (let i = 0; i < part.length; i++) {
      const nl = raw.indexOf(10, p);
      const head = raw.toString('latin1', p, nl);
      p = nl + 1;
      const m = head.match(/^[0-9a-f]{40,64} (\w+) (\d+)$/);
      if (!m) { out.push(null); continue; }            // "<name> missing"
      const size = Number(m[2]);
      out.push(m[1] === 'blob' ? raw.subarray(p, p + size) : null);
      p += size + 1;
    }
  }
  return out;
}

// Object names -> blob ids (null where missing), in one `git cat-file --batch-check`.
function blobIds(names) {
  if (names.length === 0) return [];
  const lines = git(['cat-file', '--batch-check'], names.join('\n') + '\n').split('\n');
  return names.map((_, i) => {
    const m = (lines[i] || '').match(/^([0-9a-f]{40,64}) blob \d+$/);
    return m ? m[1] : null;
  });
}

// blob id -> fingerprint, read lazily and never twice.
const fpByBlob = new Map();
function loadFingerprints(wanted /* Map blob id -> file path */) {
  const todo = [...wanted].filter(([id]) => id && !fpByBlob.has(id));
  const bufs = catFile(todo.map(([id]) => id));
  todo.forEach(([id, file], i) => fpByBlob.set(id, bufs[i] ? fingerprint(bufs[i], file) : null));
}

// The rewrites a commit had. vercel.json is read once per version ({} where there is none,
// `broken` where it is no config the host would deploy).
const routingByBlob = new Map();
function routingAt(asks /* [{ rev, site }] */) {
  const ids = blobIds(asks.map(({ rev, site }) => `${rev}:${site.vercel}`));
  const key = (i) => `${asks[i].site.host} ${ids[i]}`;
  const todo = [...new Map(ids.map((id, i) => [key(i), { id, site: asks[i].site }]))].filter(([k]) => !routingByBlob.has(k));
  const texts = catFile(todo.map(([, { id }]) => id ?? 'none'));
  todo.forEach(([k, { site }], i) => {
    const read = texts[i] ? parseVercel(texts[i].toString('utf8')) : {};
    const cfg = read ?? {}, broken = read === null;
    const rewrites = staticRewrites(site, cfg);
    routingByBlob.set(k, { cfg, rewrites, broken, print: JSON.stringify([!!cfg.cleanUrls, rewrites.map((r) => [r.source, r.destination])]) });
  });
  return asks.map((_, i) => routingByBlob.get(key(i)));
}

// The file a URL was served from in one commit, by that commit's own rewrites and
// its own tree: { file, blob }, or null where the URL served nothing.
function servedAt(asks /* [{ rev, site, loc }] */) {
  const paths = routingAt(asks).map(({ cfg, rewrites }, i) => sourcePaths(asks[i].site, cfg, rewrites, asks[i].loc).paths ?? []);
  const ids = blobIds(paths.flatMap((list, i) => list.map((f) => `${asks[i].rev}:${f}`)));
  let at = 0;
  return paths.map((list) => {
    const found = list.map((file) => ({ file, blob: ids[at++] })).filter((x) => x.blob);
    return found.length === 1 ? found[0] : null;
  });
}

// UTC is always written +00:00. `git log --format=%cI` prints +00:00 before git
// 2.45 and Z from 2.45 on; one spelling keeps the file the same on every machine.
const utcOffset = (iso) => iso.replace(/Z$/, '+00:00');

// The committer date the pending commit will carry, printed the way %cI prints
// it (`±hh:mm`).
// `git commit` reads the clock once, before it starts the hook. A hook that asks
// for the time itself (`git var GIT_COMMITTER_IDENT`) reads a later clock: late
// by as long as the hook has been running (the two guards in the aichauffeur
// hook take a few seconds). git hands the hook the commit's own reading as
// GIT_AUTHOR_DATE ("@<epoch> <tz>"), and on a plain commit the committer date is
// that very second. It is not when the author date is reused or typed (--amend,
// -C, --date, a cherry-pick that stopped on a conflict): then it is old, or it is
// the author date of the commit it was taken from (HEAD, ORIG_HEAD after an undo,
// CHERRY_PICK_HEAD), and the hook's own clock is the closer reading.
// GIT_COMMITTER_DATE, when the caller sets one, wins.
const HOOK_CLOCK_GRACE_S = 300;
function pendingCommitDate() {
  const ident = git(['var', 'GIT_COMMITTER_IDENT']).trim();
  const m = ident.match(/(\d+) ([+-])(\d{2})(\d{2})$/);
  if (!m) throw new Error('cannot read the pending commit date from GIT_COMMITTER_IDENT');
  const [, clock, sign, hh, mm] = m;
  let epoch = Number(clock);
  const fixed = /^@(\d+) [+-]\d{4}$/.exec(process.env.GIT_AUTHOR_DATE || '');
  if (!process.env.GIT_COMMITTER_DATE && fixed) {
    const at = Number(fixed[1]);
    let reused = [];
    try { reused = git(['log', '--no-walk', '--ignore-missing', '--format=%at', 'HEAD', 'ORIG_HEAD', 'CHERRY_PICK_HEAD']).split('\n'); } catch { /* the first commit */ }
    if (at <= epoch && epoch - at <= HOOK_CLOCK_GRACE_S && !reused.includes(fixed[1])) epoch = at;
  }
  const offsetMin = (sign === '-' ? -1 : 1) * (Number(hh) * 60 + Number(mm));
  const d = new Date((epoch + offsetMin * 60) * 1000);
  const p = (n) => String(n).padStart(2, '0');
  const base = `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}` +
    `T${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}`;
  return offsetMin === 0 ? `${base}+00:00` : `${base}${sign}${hh}:${mm}`;
}

// ---------------------------------------------------------------------------
// history: the last content change of a file
// ---------------------------------------------------------------------------
// One walk of HEAD's first-parent line. Per commit: what it changed against its
// first parent, with renames paired (-M). Newest first.
function loadHistory() {
  const raw = git(['log', '-z', '--first-parent', '--diff-merges=first-parent', '-M', '--name-status',
    '--format=%x01%H%x09%cI%x09%aI', 'HEAD']);
  const commits = [];
  for (const chunk of raw.split('\x01').slice(1)) {
    const parts = chunk.split('\0');
    const [hash, date, authored] = parts[0].split('\t');
    const changes = new Map();                         // path after the commit -> { status, from }
    for (let i = 1; i < parts.length;) {
      const st = parts[i].replace(/^\n+/, '');
      if (!st) { i += 1; continue; }
      if (st[0] === 'R' || st[0] === 'C') { changes.set(parts[i + 2], { status: st[0], from: parts[i + 1] }); i += 3; }
      else { changes.set(parts[i + 1], { status: st[0] }); i += 2; }
    }
    commits.push({ hash, date: utcOffset(date), authored: utcOffset(authored), changes });
  }
  let shallow = new Set();
  try {
    if (git(['rev-parse', '--is-shallow-repository']).trim() === 'true') {
      shallow = new Set(readFileSync(git(['rev-parse', '--git-path', 'shallow']).trim(), 'utf8').split('\n').filter(Boolean));
    }
  } catch { /* not shallow */ }
  return { commits, shallow };
}

// The commits that sent a URL to another file, by editing vercel.json.
// <loc> -> Map of (place in history.commits -> the file it was served from until
// then, null when it served nothing). Only the commits that touch the site's
// vercel.json are read, and most of those change a header or a redirect and drop
// out at the first comparison. At the edge of a shallow clone the rewrites before
// are not known, so that commit is never called a switch. Nor is a broken
// vercel.json: the host refuses to deploy it, and the site keeps the rewrites it
// had, so the next good one is compared with the last good one.
function routeSwitches(targets, history) {
  const switches = new Map(targets.map((t) => [t.loc, new Map()]));
  const asks = [];
  for (const site of new Set(targets.map((t) => t.site).filter(Boolean))) {
    const at = [...history.commits.keys()].filter((i) => history.commits[i].changes.has(site.vercel) && history.commits[i + 1]);
    const routing = routingAt(at.flatMap((i) => [history.commits[i], history.commits[i + 1]]).map((c) => ({ rev: c.hash, site })));
    for (const [n, i] of at.entries()) {
      let last = n;
      while (routing[2 * last + 1].broken && last + 1 < at.length) last += 1;
      const after = routing[2 * n], before = routing[2 * last + 1];
      if (after.broken || before.broken || after.print === before.print) continue;
      const paths = ({ cfg, rewrites }, loc) => String(sourcePaths(site, cfg, rewrites, loc).paths);
      for (const t of targets) {
        if (t.site === site && paths(after, t.loc) !== paths(before, t.loc)) asks.push({ rev: history.commits[at[last] + 1].hash, site, loc: t.loc, i });
      }
    }
  }
  servedAt(asks).forEach((was, n) => switches.get(asks[n].loc).set(asks[n].i, was?.file ?? null));
  return switches;
}

// The versions of one page, newest first: every commit that changed its file, back
// to the commit that created it. A rename (R) is followed to the old path. The walk
// ends where the file was added: a new file is new content, whatever it was
// copied from.
// A commit that sent the URL to another file is a version too (`was` names the file
// before it), and the walk goes on in that file: what counts is the words the URL
// served, not the age of the file they sit in. Rewrites that change and still name the
// same file (cleanUrls turned on) are no version.
function versionsOf(file, history, switches = new Map()) {
  const v = [];
  let cur = file;
  for (const [i, c] of history.commits.entries()) {
    if (switches.has(i) && switches.get(i) !== cur) {
      const was = switches.get(i);
      v.push({ hash: c.hash, date: c.date, authored: c.authored, path: cur, born: was === null, edge: false, was, at: i,
        parent: history.commits[i + 1] });
      if (was === null) break;
      cur = was;
      continue;
    }
    const e = c.changes.get(cur);
    if (!e || e.status === 'D') continue;
    const born = e.status === 'A' || e.status === 'C';
    v.push({ hash: c.hash, date: c.date, authored: c.authored, path: cur, born, edge: born && history.shallow.has(c.hash),
      parent: history.commits[i + 1] ?? null });
    if (born) break;
    if (e.status === 'R') cur = e.from;
  }
  return v;
}

// For each file: the index of the newest version whose fingerprint differs from
// the version before it. The oldest version counts as a change (the file was
// created there). Blobs are read a few versions at a time, so a long run of
// token-only commits costs one read each and no more.
function lastChange(files, versions) {
  const found = new Map();
  let active = files.map((f) => ({ f, v: versions.get(f), i: 0 })).filter((s) => s.v.length > 0);
  while (active.length) {
    const wanted = new Map();
    for (const s of active) {
      for (let k = s.i; k <= Math.min(s.i + 4, s.v.length - 1); k++) wanted.set(s.v[k].blob, s.v[k].path);
    }
    loadFingerprints(wanted);
    const next = [];
    for (const s of active) {
      const last = s.v.length - 1;
      const stop = Math.min(s.i + 4, last);
      while (s.i < stop && fpByBlob.get(s.v[s.i].blob) === fpByBlob.get(s.v[s.i + 1].blob)) s.i += 1;
      if (s.i < stop || s.i === last) found.set(s.f, s.i);
      else next.push(s);
    }
    active = next;
  }
  return found;
}

// A lastmod as a comparable number: milliseconds for a timestamp, and for a
// plain day the last millisecond of that day (so a day never reads as "before"
// a commit made on it).
function when(value) {
  if (DAY_RE.test(value)) return Date.parse(`${value}T23:59:59.999Z`);
  const t = Date.parse(value);
  return Number.isNaN(t) ? null : t;
}

// ---------------------------------------------------------------------------
// --hook
// ---------------------------------------------------------------------------
// Commits, besides HEAD, whose version of a page is not news. A page that ends
// up with the content one of them already has takes the date it has there.
//   the other side of a merge: after `git merge` stops on a conflict, the commit
//     that ends it stages every page the other side changed
//   HEAD's parent, when the commit amends HEAD: an amend can take an edit back
//     out. git does not tell a hook that it is amending; it hands over HEAD's own
//     author date, and that is what is read here.
function otherBases() {
  const bases = [];
  try {
    const f = git(['rev-parse', '--git-path', 'MERGE_HEAD']).trim();
    if (existsSync(f)) bases.push(...readFileSync(f, 'utf8').split('\n').filter(Boolean).map((rev) => ({ rev, merge: true })));
  } catch { /* not a merge */ }
  const fixed = /^@(\d+) [+-]\d{4}$/.exec(process.env.GIT_AUTHOR_DATE || '');
  if (fixed && !bases.length) {
    try {
      const [at, parent] = git(['log', '-1', '--format=%at %P', 'HEAD']).trim().split(' ');
      if (at === fixed[1] && parent) bases.push({ rev: parent, merge: false });
    } catch { /* the first commit */ }
  }
  return bases;
}

// `git commit <path>` (a pathspec commit) hands the hook a throwaway index and
// keeps the real one, already written, as index.lock until the commit is done.
// A date written to the throwaway index alone would reach the commit, and the
// next ordinary commit would put the old date back. So the same dates go into
// the index that is about to become the real one.
const THROWAWAY_INDEX_RE = /next-index-\d+\.lock$/;
function writeIndex(site, dateFor, env) {
  let xml;
  try { xml = git(['show', `:${site.sitemap}`], undefined, env); } catch { return false; }
  const next = stampXml(xml, dateFor);
  if (next === xml) return false;
  const sha = git(['hash-object', '-w', '--stdin'], next).trim();
  const mode = git(['ls-files', '-s', '--', site.sitemap], undefined, env).split(/\s+/)[0] || '100644';
  git(['update-index', '--cacheinfo', `${mode},${sha},${site.sitemap}`], undefined, env);
  return true;
}

// More pages than this in one commit is worth a second look.
const MANY_PAGES = 20;

function runHook() {
  // path after the commit -> { status, from } for everything staged (renames paired)
  const staged = new Map();
  {
    const parts = git(['diff', '--cached', '--name-status', '-M', '-z', '--diff-filter=ACMRT']).split('\0');
    for (let i = 0; i + 1 < parts.length;) {
      const st = parts[i];
      if (st[0] === 'R' || st[0] === 'C') { staged.set(parts[i + 2], { status: st[0], from: parts[i + 1] }); i += 3; }
      else { staged.set(parts[i + 1], { status: st[0] }); i += 2; }
    }
  }
  if (staged.size === 0) return 0;

  const show = (name) => { try { return git(['show', name]); } catch { return null; } };
  const plan = SITES.map((site) => {
    const wt = existsSync(site.sitemap) ? readFileSync(site.sitemap, 'utf8') : null;
    const idx = show(`:${site.sitemap}`);
    const cfg = readVercel(site);
    const rewrites = staticRewrites(site, cfg);
    // The entries this commit will carry (the index copy); the working copy only when the file is untracked.
    const entries = readEntries(idx ?? wt ?? '');
    const rows = entries.map((e) => ({ loc: e.loc, before: e.lastmod, ...resolveSource(site, cfg, rewrites, e.loc) }));
    return { site, wt, idx, cfg, rewrites, rows, fmt: formatterFor(entries) };
  });

  const touched = [...staged.keys()].some((f) =>
    SITES.some((s) => s.sitemap === f || s.vercel === f) || plan.some((p) => p.rows.some((r) => r.file === f)));
  if (!touched) return 0;

  const unresolved = plan.flatMap((p) => p.rows.filter((r) => r.error).map((r) => `  ${r.loc}  —  ${r.error}`));
  if (unresolved.length) {
    console.error(`stamp-sitemap: ${unresolved.length} <loc> cannot be mapped to a source file:\n${unresolved.join('\n')}`);
    return 1;
  }

  // A page the sitemap lists has to be in the commit: an untracked file will not deploy.
  const files = [...new Set(plan.flatMap((p) => p.rows.map((r) => r.file)))];
  const tracked = new Set(git(['ls-files', '--cached', '-z', '--', ...files]).split('\0').filter(Boolean));
  const untracked = plan.flatMap((p) => p.rows.filter((r) => !tracked.has(r.file))
    .map((r) => `  ${r.loc}  —  ${r.file} is not in the commit (untracked?)`));
  if (untracked.length) {
    console.error(`stamp-sitemap: ${untracked.length} page(s) in the sitemap are not committed:\n${untracked.join('\n')}`);
    return 1;
  }

  // Which URLs were already in the sitemap, and where each pointed, before this commit.
  for (const p of plan) {
    const headXml = show(`HEAD:${p.site.sitemap}`);
    p.known = new Set(headXml === null ? [] : readEntries(headXml).map((e) => e.loc));
    p.remap = new Map();
    // A rewrite can point a URL at another file. (A HEAD whose vercel.json does not parse tells nothing about where they pointed.)
    if (staged.has(p.site.vercel) && !routingAt([{ rev: 'HEAD', site: p.site }])[0].broken) {
      // Read from HEAD's own tree: the old file can be gone from the working copy (renamed in this commit).
      const was = servedAt(p.rows.map((r) => ({ rev: 'HEAD', site: p.site, loc: r.loc })));
      p.rows.forEach((r, i) => { if (was[i]?.file !== r.file) p.remap.set(r.loc, was[i]?.file ?? null); });
    }
  }

  // Fingerprint the staged blob and the HEAD blob of every staged sitemap page, in one read.
  const pairs = [];
  for (const p of plan) {
    for (const r of p.rows) {
      const s = staged.get(r.file);
      const remapped = p.remap.has(r.loc);
      if (!s && !remapped) continue;
      r.staged = true;
      const from = remapped ? p.remap.get(r.loc) : (s.status === 'R' ? s.from : (s.status === 'A' || s.status === 'C' ? null : r.file));
      pairs.push({ r, now: `:${r.file}`, was: from ? `HEAD:${from}` : null });
    }
  }
  const names = pairs.flatMap((x) => (x.was ? [x.now, x.was] : [x.now]));
  const bufs = catFile(names);
  let at = 0;
  for (const x of pairs) {
    const now = bufs[at++];
    const was = x.was ? bufs[at++] : null;
    x.r.changed = !now || !was || fingerprint(now, x.r.file) !== fingerprint(was, x.r.file);
  }

  // Whose words does this commit carry? The words it stages are compared with what the
  // other commit served for the same URL (its own rewrites, its own files).
  //   changed against HEAD, but the other commit has them already (the other side of a
  //     merge, or an edit an amend takes back): that commit's date, older than HEAD's or
  //     not. A branch that merges main and takes main's page leaves main's date alone
  //   the same words as HEAD, and the other side of the merge says something else: HEAD's
  //     date, when settling the sitemap conflict lost it. The page can be staged all the
  //     same: the other side brought it a new footer, not new words.
  //   both sides say the same: the date the conflict was settled on stays
  const bases = otherBases();
  for (const { rev, merge } of bases) {
    for (const p of plan) {
      const dates = headEntries(p.site.sitemap, rev), head = merge ? headEntries(p.site.sitemap) : new Map();
      const rows = p.rows.filter((r) => (r.changed ? !r.carried && dates.get(r.loc) : head.get(r.loc) && r.before !== head.get(r.loc)));
      const now = blobIds(rows.map((r) => `:${r.file}`)), theirs = servedAt(rows.map((r) => ({ rev, site: p.site, loc: r.loc })));
      loadFingerprints(new Map(rows.flatMap((r, i) => [[now[i], r.file], [theirs[i]?.blob, r.file]])));
      rows.forEach((r, i) => {
        const same = theirs[i] !== null && fpByBlob.get(now[i]) === fpByBlob.get(theirs[i].blob);
        if (r.changed && same) r.carried = dates.get(r.loc);
        if (!r.changed && !same) r.carried = head.get(r.loc);
      });
    }
  }

  // A URL with no <lastmod> and an unstaged source: its date comes from history.
  const blank = plan.flatMap((p) => p.rows.filter((r) => !r.staged && !r.before).map((r) => ({ site: p.site, loc: r.loc, file: r.file })));
  const fill = blank.length ? contentDates(blank) : new Map();

  // Read last, so the gap to the commit's own timestamp is as short as it can be.
  const pending = pendingCommitDate();
  let moved = 0, kept = 0, filled = 0, carried = 0, blanks = 0;
  for (const p of plan) {
    for (const r of p.rows) {
      if (r.carried) { r.after = r.carried; carried += 1; }
      else if (r.staged) {
        if (r.changed || !p.known.has(r.loc) || !r.before) { r.after = p.fmt(pending); moved += 1; }
        else kept += 1;
      } else if (!r.before && fill.get(r.loc)) {
        if (fill.get(r.loc).edge) blanks += 1;           // a shallow clone: the date is not known here
        else { r.after = p.fmt(fill.get(r.loc).date); filled += 1; }
      }
    }
  }

  const partial = THROWAWAY_INDEX_RE.test(process.env.GIT_INDEX_FILE || '');
  const realIndex = partial ? { GIT_INDEX_FILE: process.env.GIT_INDEX_FILE.replace(THROWAWAY_INDEX_RE, 'index.lock') } : null;
  const inBoth = [], byHand = [];
  for (const p of plan) {
    const dateFor = (loc) => p.rows.find((r) => r.loc === loc)?.after;
    const wrote = p.idx !== null && writeIndex(p.site, dateFor);
    if (p.wt !== null) {
      const nextWt = stampXml(p.wt, dateFor);
      if (nextWt !== p.wt) writeFileSync(p.site.sitemap, nextWt);
    }
    if (partial && wrote) {
      try {
        if (!existsSync(realIndex.GIT_INDEX_FILE)) throw new Error('no index.lock');
        writeIndex(p.site, dateFor, realIndex);
        inBoth.push(p.site.sitemap);
      } catch { byHand.push(p.site.sitemap); }
    }
  }

  if (moved || kept || filled || carried || blanks) {
    const bits = [];
    if (moved) bits.push(`${moved} lastmod(s) -> ${pending} (content changed)`);
    if (kept) bits.push(`${kept} staged page(s) keep their date (template or cache token only)`);
    if (carried) bits.push(`${carried} page(s) take the date they already had (${bases.some((b) => b.merge) ? 'the merge brought them' : 'the amend took the edit back'})`);
    if (filled) bits.push(`${filled} missing lastmod(s) filled from history`);
    if (blanks) bits.push(`${blanks} lastmod(s) left blank: this shallow clone does not hold the page's history (git fetch --unshallow, then --content-dates)`);
    console.error(`stamp-sitemap: ${bits.join(' · ')}`);
  }
  if (moved >= MANY_PAGES) {
    console.error(`stamp-sitemap: that is ${moved} pages with new content in one commit. If this was a nav, footer or template run, ` +
      'one of its containers is not on the SITE_CHROME list in scripts/stamp-sitemap.mjs: add it there and run the script once with --content-dates');
  }
  if (inBoth.length) {
    console.error(`stamp-sitemap: PARTIAL COMMIT (git commit <path>): ${inBoth.join(' and ')} ${inBoth.length > 1 ? 'are' : 'is'} part of this commit too, ` +
      'with the new date. Your staging area and working copy got the same date, so there is nothing left to do');
  }
  if (byHand.length) {
    console.error(`stamp-sitemap: PARTIAL COMMIT (git commit <path>): the new date is in this commit and in your working copy, but NOT in your staging area. ` +
      `RUN THIS NOW, or the next commit puts the old date back:  git add ${byHand.join(' ')}`);
  }
  return 0;
}

// ---------------------------------------------------------------------------
// history mode
// ---------------------------------------------------------------------------
// <loc> -> what is known about its last content change, for committed content.
// Each target names the URL and the file HEAD serves for it. A target with no site
// (--why=<file>) is one file on its own, and its loc is only a name.
//   date, authored, hash, blob   the commit that made it, and the page it left
//   floor   the date of the commit that wrote the words before it (for a page
//           created there: the commit just before it on the branch)
//   floorLag  seconds the hook may have been late when it stamped that commit
//   edge    true when the walk ran into the edge of a shallow clone: the real
//           change is not in this clone, and `date` is only "on or before"
function contentDates(targets /* [{ loc, file, site? }] */) {
  const history = loadHistory();
  const switches = routeSwitches(targets, history);
  const versions = new Map(targets.map((t) => [t.loc, versionsOf(t.file, history, switches.get(t.loc))]));
  const all = [...versions.values()].flat();
  const ids = blobIds(all.map((v) => `${v.hash}:${v.path}`));
  all.forEach((v, i) => { v.blob = ids[i]; });

  const out = new Map();
  const changes = lastChange([...versions.keys()], versions);
  // The change before that one: the older words were dated by the commit that wrote
  // them, however many footer runs came after it.
  const older = new Map([...changes].map(([loc, i]) => [loc, versions.get(loc).slice(i + 1)]));
  const olderChange = lastChange([...older.keys()], older);
  // A route switch: the new file has edits of its own from before the URL served it, and the date
  // of the last one that changed its words is too old as well. A footer run is no such edit.
  const own = new Map([...changes].map(([loc, i]) => [versions.get(loc)[i], loc]).filter(([v]) => v.was !== undefined)
    .map(([v, loc]) => [loc, versionsOf(v.path, { ...history, commits: history.commits.slice(v.at + 1) })]));
  const owned = [...own.values()].flat();
  blobIds(owned.map((v) => `${v.hash}:${v.path}`)).forEach((id, i) => { owned[i].blob = id; });
  const ownChange = lastChange([...own.keys()], own);
  for (const [loc, i] of changes) {
    const v = versions.get(loc);
    let before = older.get(loc)[olderChange.get(loc)] ?? v[i].parent;
    const mine = own.get(loc)?.[ownChange.get(loc)];
    if (mine && Date.parse(mine.date) > Date.parse(before.date)) before = mine;
    out.set(loc, {
      date: v[i].date, authored: v[i].authored, hash: v[i].hash, blob: v[i].blob, edge: v[i].edge && i === v.length - 1, at: i, versions: v,
      floor: before?.date ?? null, floorLag: before && rewritten(before) ? HOOK_LAG_S : 0,
    });
  }
  return out;
}

// Is this lastmod the date of that content change? (--content-dates and --exact
// ask for the commit date itself; this is the everyday rule.)
//   the commit date                                                       yes
//   up to five minutes after it: a hook that had to read its own clock    yes
//   a few seconds before it, on a commit that reuses an author date (an
//   amend): git reads the clock for its commit date after the hook is done yes
//   later than the words before it, earlier than the commit itself:
//   the hook stamped the change on a branch, the host squash-merged it    yes
//   the same, but the commit was amended, rebased or cherry-picked        only with proof
//   anything older                                                        no
// "Older" is what a commit made without the hook leaves behind: the date still
// names an earlier version of the page.
const HOOK_LAG_S = 30;                                  // an amend is stamped a few seconds off its commit date
function namesTheChange(have, d, fmt) {
  const at = (iso) => when(fmt(iso));
  const top = at(d.date);
  if (have >= top - (rewritten(d) ? HOOK_LAG_S * 1000 : 0)) return have - top <= HOOK_CLOCK_GRACE_S * 1000;
  return !rewritten(d) && d.floor !== null && have > at(d.floor) + d.floorLag * 1000;
}

// Was this commit written more than once? A plain commit, and a squash merge made
// by the host, carry one moment as author date and commit date (in two time zones,
// so the moments are compared, not the text). An amend, a rebase and a cherry-pick
// keep the old author date and take a new commit date.
const rewritten = (c) => Date.parse(c.authored) !== Date.parse(c.date);

// An amend can carry new words under the old author date, and a rebase can carry
// the same words under a new commit date. The two dates look the same in both, so
// they prove nothing; the words do. A date from before such a commit is in step
// only when this clone still holds a commit
//   made at that date (the hook stamps the commit's own time, a few seconds off at most), and
//   whose page for this URL has the same fingerprint as today, and
//   which is an earlier copy of this one: it has the same author date. Two commits
//   folded into one keep the first one's author date and the last one's words, so
//   any commit later than the version before the change will do too.
// The commits an amend or a rebase leaves behind are in the reflog (90 days, or 30
// after a rewrite), and a cherry-pick has its branch. No such commit, in a fresh
// clone say: no proof, and the plain run writes the commit date. Nor is it proof when
// the sitemap already named a later date just before this commit: the branch was put
// on top of newer words, and a date must not run backwards when the words change.
function provenDates(claims /* [{ r, d, fmt }] */) {
  if (!claims.length) return [];
  let held = [];
  try {
    let orig = [];
    try { orig = [git(['rev-parse', '-q', '--verify', 'ORIG_HEAD^{commit}']).trim()]; } catch { /* nothing was moved here yet */ }
    held = git(['log', '--all', '--reflog', '--format=%H%x09%cI%x09%aI', ...orig]).split('\n').filter(Boolean).map((line) => {
      const [hash, date, authored] = line.split('\t');
      return { hash, date: utcOffset(date), authored: utcOffset(authored) };
    });
  } catch { /* unreadable: no proof */ }
  const sitemaps = new Map();                            // the sitemap as it was just before a commit, read once
  const dateBefore = ({ r, d }) => {
    const key = `${d.hash} ${r.site.sitemap}`;
    if (!sitemaps.has(key)) sitemaps.set(key, headEntries(r.site.sitemap, `${d.hash}^`));
    return sitemaps.get(key).get(r.loc);
  };
  const asks = claims.flatMap((claim) => {
    const { r, d, fmt } = claim;
    const have = when(r.before);
    const afterFloor = d.floor !== null && have > when(fmt(d.floor)) + d.floorLag * 1000;
    if (when(dateBefore(claim)) > have) return [];
    return held.filter((c) => {
      const late = have - when(fmt(c.date));
      return c.hash !== d.hash && late >= -HOOK_LAG_S * 1000 && late <= HOOK_CLOCK_GRACE_S * 1000 &&
        (afterFloor || Date.parse(c.authored) === Date.parse(d.authored));
    }).map((c) => ({ rev: c.hash, site: r.site, loc: r.loc, claim }));
  });
  const served = servedAt(asks);
  loadFingerprints(new Map(served.filter(Boolean).map((s) => [s.blob, s.file])));
  return [...new Set(asks.filter((a, i) => served[i] && fpByBlob.get(served[i].blob) === fpByBlob.get(a.claim.d.blob)).map((a) => a.claim.r))];
}

// <loc> -> lastmod in a committed copy of a sitemap (an empty map when there is none).
function headEntries(sitemap, rev = 'HEAD') {
  try { return new Map(readEntries(git(['show', `${rev}:${sitemap}`])).map((e) => [e.loc, e.lastmod])); } catch { return new Map(); }
}

function runHistory({ check, dry, verbose, exact }) {
  const plan = SITES.map((site) => {
    const wt = readFileSync(site.sitemap, 'utf8');
    const cfg = readVercel(site);
    const rewrites = staticRewrites(site, cfg);
    const entries = readEntries(wt);
    const rows = entries.map((e) => ({ site, loc: e.loc, before: e.lastmod, ...resolveSource(site, cfg, rewrites, e.loc) }));
    return { site, wt, rows, fmt: formatterFor(entries) };
  });

  const unresolved = plan.flatMap((p) => p.rows.filter((r) => r.error).map((r) => `  ${r.loc}  —  ${r.error}`));
  if (unresolved.length) {
    console.error(`stamp-sitemap: ${unresolved.length} <loc> cannot be mapped to a source file:\n${unresolved.join('\n')}`);
    return 1;
  }

  // Uncommitted content: the working file's fingerprint against the page HEAD serves for the same URL
  // (another file, when a new rewrite is not committed yet).
  const rows = plan.flatMap((p) => p.rows);
  const served = servedAt(rows.map((r) => ({ rev: 'HEAD', site: r.site, loc: r.loc })));
  loadFingerprints(new Map(served.filter(Boolean).map((s) => [s.blob, s.file])));
  const working = new Map([...new Set(rows.map((r) => r.file))].map((f) => [f, fingerprint(readFileSync(f), f)]));
  rows.forEach((r, i) => { r.pending = !served[i] || fpByBlob.get(served[i].blob) !== working.get(r.file); });

  const dates = contentDates(rows.flatMap((r, i) => (r.pending ? [] : [{ site: r.site, loc: r.loc, file: served[i].file }])));

  const claims = [];
  for (const p of plan) {
    for (const r of p.rows) {
      r.after = r.before;
      if (r.pending) { r.state = 'pending'; continue; }
      const d = dates.get(r.loc);
      if (!d) { r.state = 'pending'; continue; }      // tracked nowhere on the first-parent line
      const want = p.fmt(d.date);
      const have = r.before ? when(r.before) : null;
      // The change is older than this shallow clone. Its date is not known here,
      // so the value is left as it is. One thing can still be told: a date later
      // than the clone's edge is wrong, because nothing changed since the edge.
      if (d.edge) {
        r.state = have !== null && have > when(want) + HOOK_CLOCK_GRACE_S * 1000 ? 'late' : 'unknown';
        r.edgeDate = want;
        continue;
      }
      if (have !== null && (r.before === want || have === when(want) || (!exact && namesTheChange(have, d, p.fmt)))) r.state = 'ok';
      else {
        r.state = 'move';
        r.after = want;
        if (!exact && have !== null && have < when(want) && rewritten(d)) claims.push({ r, d, fmt: p.fmt });
      }
    }
  }
  for (const r of provenDates(claims)) { r.state = 'ok'; r.after = r.before; }

  const count = (state) => plan.reduce((n, p) => n + p.rows.filter((r) => r.state === state).length, 0);
  const total = plan.reduce((n, p) => n + p.rows.length, 0);
  const moved = count('move'), waiting = count('pending'), unknown = count('unknown'), late = count('late');
  const drift = moved + late;
  const verified = total - waiting - unknown;

  for (const p of plan) {
    const n = p.rows.filter((r) => r.state === 'move' || (check && r.state === 'late')).length;
    const w = p.rows.filter((r) => r.state === 'pending').length;
    const u = p.rows.filter((r) => r.state === 'unknown' || (!check && r.state === 'late')).length;
    console.log(`\n${p.site.sitemap}  ·  ${p.site.host}  ·  ${p.rows.length} <url>  ·  ${n} ${check ? 'out of step' : 'to change'}` +
      (w ? `  ·  ${w} waiting for a commit` : '') + (u ? `  ·  ${u} left alone, older than this clone` : ''));
    for (const r of p.rows) {
      if ((r.state === 'ok' || r.state === 'unknown') && !verbose) continue;
      const path = new URL(r.loc).pathname;
      const mark = { move: check ? '✗ ' : '~ ', late: '✗ ', pending: '… ', unknown: '? ', ok: '  ' }[r.state];
      const to = {
        pending: 'uncommitted content, the commit hook dates it',
        unknown: `left alone: last change is on or before ${r.edgeDate}`,
        late: `too new: nothing changed since ${r.edgeDate}, the clone's edge`,
      }[r.state] ?? r.after;
      console.log(`${mark}${path.padEnd(46)} ${String(r.before).padEnd(26)} -> ${to.padEnd(28)} ${r.file}`);
    }
  }

  const notes = [];
  if (waiting) notes.push(`${waiting} page(s) have uncommitted content; the commit hook dates them`);
  if (unknown) notes.push(`${unknown} lastmod value(s) could not be verified: this is a shallow clone and those pages last changed before its edge. They are left as they are. Run in a full clone (git fetch --unshallow) to check them`);
  if (late) notes.push(`${late} lastmod value(s) are later than this shallow clone's edge although nothing changed since; the true date is outside this clone. Run git fetch --unshallow, then --content-dates`);
  for (const p of plan) {
    const head = headEntries(p.site.sitemap);
    const n = p.rows.filter((r) => head.has(r.loc) && head.get(r.loc) !== r.before).length;
    if (n) notes.push(`${n} date(s) in the working copy of ${p.site.sitemap} differ from the committed copy; they go live with your next commit of that file`);
  }

  if (check) {
    console.log(`\n${drift === 0 ? 'IN STEP' : 'DRIFT'}  ${verified - drift}/${verified} lastmod values match the last content change of their page` +
      (drift ? `  ·  ${drift} out of step` : '') + (unknown ? `  ·  ${unknown} not verifiable in this shallow clone` : ''));
    for (const n of notes) console.log(`note: ${n}`);
    return drift === 0 ? 0 : 1;
  }

  if (!dry) {
    for (const p of plan) {
      const next = stampXml(p.wt, (loc) => {
        const r = p.rows.find((x) => x.loc === loc);
        return r && r.state === 'move' ? r.after : undefined;
      });
      if (next !== p.wt) writeFileSync(p.site.sitemap, next);
    }
  }
  console.log(`\n${dry ? 'DRY RUN — would change' : 'WROTE'}  ${moved} lastmod value(s)  ·  ${count('ok')} already in step` +
    (unknown + late ? `  ·  ${unknown + late} left alone (older than this shallow clone)` : ''));
  for (const n of notes) console.log(`note: ${n}`);
  return 0;
}

// --why=<file|url>: every commit that touched one page, and which of them changed its content.
// A URL also shows the commits that sent it to another file.
function runWhy(target) {
  let file = target, site;
  if (/^https?:\/\//.test(target)) {
    site = SITES.find((s) => { try { return new URL(target).hostname === s.host; } catch { return false; } });
    const cfg = site ? readVercel(site) : {};
    const res = site ? resolveSource(site, cfg, staticRewrites(site, cfg), target) : { error: 'not one of this repo\'s hosts' };
    if (res.error) { console.error(`stamp-sitemap: ${target}  —  ${res.error}`); return 1; }
    file = servedAt([{ rev: 'HEAD', site, loc: target }])[0]?.file ?? res.file;
  }
  const d = contentDates([{ site, loc: target, file }]).get(target);
  if (!d) { console.error(`stamp-sitemap: ${file} has no commit on HEAD's first-parent line`); return 1; }
  const v = d.versions;
  loadFingerprints(new Map(v.map((x) => [x.blob, x.path])));
  console.log(`${file}  ·  ${v.length} commit(s)  ·  last content change ${d.edge ? '<= ' : ''}${d.date}`);
  v.forEach((x, i) => {
    const changed = i === v.length - 1 || fpByBlob.get(x.blob) !== fpByBlob.get(v[i + 1].blob);
    const what = x.was !== undefined ? (x.was ? `URL sent here from ${x.was}${changed ? '' : ', same words'}` : 'URL sent here, it served nothing before')
      : i === v.length - 1 ? (x.edge ? 'edge of the shallow clone' : (x.born ? 'file created' : 'oldest commit'))
      : (changed ? 'content changed' : 'template or cache token only');
    console.log(`${i === d.at ? '>' : ' '} ${x.hash.slice(0, 9)}  ${x.date.padEnd(26)} ${changed ? '*' : '='} ${what}${x.path !== file ? `  (as ${x.path})` : ''}`);
  });
  return 0;
}

// ---------------------------------------------------------------------------
// main
// ---------------------------------------------------------------------------
const USAGE = `usage: node scripts/stamp-sitemap.mjs [--content-dates | --check | --hook | --why=<file|url>] [--dry-run] [--exact] [--verbose]

  (no flag)        rewrite only the <lastmod> values that are out of step with their page's content
  --content-dates  set every <lastmod> to the date of the commit that last changed its page's content
  --dry-run        print what would change, write nothing
  --check          write nothing; exit 1 when a <lastmod> is out of step with its page's content
  --hook           the pre-commit hook: date only the staged pages whose content changed
  --why=<x>        list one page's commits and mark the ones that changed its content
  --exact          with --check: only the commit date itself is in step
                   (no allowance for a time the hook wrote before a squash-merge)
  --verbose        list every URL, not only the ones that move`;

function main(argv) {
  const known = ['--content-dates', '--check', '--hook', '--dry-run', '--verbose', '--exact'];
  if (argv.includes('-h') || argv.includes('--help')) { console.log(USAGE); return 0; }
  const bad = argv.filter((a) => !known.includes(a) && !a.startsWith('--why='));
  if (bad.length) {
    console.error(`stamp-sitemap: unknown argument: ${bad.join(' ')} (nothing written)\n\n${USAGE}`);
    return 2;
  }
  process.chdir(git(['rev-parse', '--show-toplevel']).trim());
  const why = argv.find((a) => a.startsWith('--why='));
  if (why) return runWhy(why.slice('--why='.length));
  if (argv.includes('--hook')) return runHook();
  const check = argv.includes('--check');
  return runHistory({
    check, dry: argv.includes('--dry-run'), verbose: argv.includes('--verbose'),
    exact: argv.includes('--exact') || (argv.includes('--content-dates') && !check),
  });
}

const invoked = process.argv[1] ? realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)) : false;
if (invoked) process.exitCode = main(process.argv.slice(2));
