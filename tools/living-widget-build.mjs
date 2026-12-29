#!/usr/bin/env node
/* living-widget-build.mjs · puts the living widget on a page (Dec 25 2026, v11.1 / v11.2).
   The widget is three shared files (three identical copies each): assets/js/audio-session-2027.js, assets/js/living-widget-2027.js,
   assets/css/living-widget-2027.css, plus the sound list assets/audio/audio-widget-manifest.json.
   Every swap must match the exact number of times it expects, so a changed page stops the build instead of making a half-right copy.
   It only swaps whole, exact strings. It never touches text inside a <script>.

   node tools/living-widget-build.mjs [--aic ../aichauffeur]            dry run: says what it would write
   node tools/living-widget-build.mjs --write [--aic ../aichauffeur]    the hidden previews: /preview-living-widget/ and /preview-living-widget/plan/ on all three sites
   node tools/living-widget-build.mjs --write --roots [--aic …]         also the three live homepages (ONLY on Shane's word: v11.2, Dec 25 2026)
   Safe to run twice: a page that already has the widget only gets the new cache token. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), WRITE = args.includes('--write'), ROOTS = args.includes('--roots');
const at = args.indexOf('--aic'), AIC = at > -1 ? path.resolve(args[at + 1]) : '';
const read = f => fs.readFileSync(f, 'utf8');
const hash = files => files.reduce((h, f) => h.update(read(f).replace(/\r\n/g, '\n')), crypto.createHash('sha256')).digest('hex').slice(0, 10);
function swap(h, from, to, n = 1) {
  const got = h.split(from).length - 1;
  if (got !== n) throw new Error(`expected ${n}, found ${got}: ${String(from).slice(0, 110)}`);
  return h.split(from).join(to);
}
export const TOKENS = { tt: 'tt4', clean: 'box027b' };
export function widgetize(h, site) {
  const LW = 'lw-' + hash(['assets/js/audio-session-2027.js', 'assets/js/living-widget-2027.js', 'assets/css/living-widget-2027.css', 'assets/audio/audio-widget-manifest.json'].map(f => path.join(site, f)));
  if (h.includes('/assets/js/living-widget-2027.js')) {   // already there: only its cache token moves, in the three src and href values
    const out = h.replace(/(\/assets\/(?:js\/audio-session-2027\.js|js\/living-widget-2027\.js|css\/living-widget-2027\.css)\?v=)lw[a-z0-9-]*/g, '$1' + LW);
    return [out, LW, out !== h];
  }
  // the session owner goes first of all deferred scripts, so every Talk Live button on the page finds it
  h = swap(h, '<link rel="stylesheet" href="/assets/css/tap-talk-2027.css?v=tt3">',
    `<link rel="stylesheet" href="/assets/css/tap-talk-2027.css?v=${TOKENS.tt}">\n<link rel="stylesheet" href="/assets/css/living-widget-2027.css?v=${LW}">\n<script src="/assets/js/audio-session-2027.js?v=${LW}" defer></script>`);
  h = swap(h, '<link rel="stylesheet" href="/assets/css/clean-2027.css?v=box027a">', `<link rel="stylesheet" href="/assets/css/clean-2027.css?v=${TOKENS.clean}">`);
  h = swap(h, '<script src="/assets/js/tap-talk-2027.js?v=tt3" defer></script>', `<script src="/assets/js/tap-talk-2027.js?v=${TOKENS.tt}" defer></script>`);
  h = swap(h, '<script src="/assets/js/clean-2027.js?v=box027a" defer></script>',
    `<script src="/assets/js/clean-2027.js?v=${TOKENS.clean}" defer></script>\n<script src="/assets/js/living-widget-2027.js?v=${LW}" defer></script>`);
  // the capsule says what it is
  h = swap(h, 'data-pwc-text>Push to Talk Right Here</b><small data-pwc-sub>Push once, then talk. Uses your mic.</small>', 'data-pwc-text>Talk Live</b><small data-pwc-sub>Uses your mic.</small>');
  return [h, LW, true];
}
function preview(site) {
  const dir = path.join(site, 'preview-living-box'); let h = read(path.join(dir, 'index.html'));
  if (!/<meta name="robots" content="noindex, nofollow, noarchive">/.test(h)) throw new Error('the source preview is not hidden: ' + dir);
  const old = (h.match(/living\.js\?v=([a-z0-9]+)/) || [])[1]; if (!old) throw new Error('no living box on ' + dir);
  const LB = hash(['living.js', 'lines.js', 'living.css', 'brain.json'].map(f => path.join(dir, f)));
  h = h.split('?v=' + old).join('?v=' + LB);
  h = swap(h, ' data-living-band ', ' data-living-band data-talk-word="Talk Live" ');
  const [out, LW] = widgetize(h, site);
  return [out, LW];
}
/* the plan page has a Push to talk button too, so it carries the same button style and script, with the same tokens, as that site's homepage */
function planPage(brand, name, LW, home) {
  const css = (home.match(/<link rel="stylesheet" href="\/assets\/css\/push-talk-2027\.css\?v=[\w-]+">/) || [''])[0], js = (home.match(/<script defer src="\/assets\/js\/push-talk-2027\.js\?v=[\w-]+" data-brand="\w+"><\/script>/) || [''])[0];
  return `<!doctype html>
<html lang="en" data-brand="${brand}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow, noarchive">
<meta name="referrer" content="no-referrer">
<title>Keep Your Phone Plan | ${name}</title>
<meta name="theme-color" content="#050608">
<link rel="stylesheet" href="/assets/css/living-widget-2027.css?v=${LW}">
${css}
<script src="/assets/js/audio-session-2027.js?v=${LW}" defer></script>
<script src="/assets/js/chirp-2027.js?v=${LW}" defer></script>
<script src="/assets/js/living-widget-2027.js?v=${LW}" defer></script>
${js}
</head>
<body class="lw-page" data-brand="${brand}">
<main id="main"><h1 class="lw-sr">Keep Your Phone Plan</h1><div data-lw-plan-page></div>
<noscript><p>Turn on JavaScript to see your phone plan, or call us.</p></noscript></main>
</body>
</html>
`;
}
const SITES = [[ROOT, 'ava', 'AI Voice Agency'], [path.join(ROOT, 'ai100x'), 'ai100x', 'AI100X']].concat(AIC ? [[AIC, 'aic', 'AI Chauffeur']] : []);
if (import.meta.url === `file://${process.argv[1]}`) {
  for (const [site, brand, name] of SITES) {
    // the hidden preview is built once from /preview-living-box/; after that only its cache token moves, like every other page (Dec 27 2026)
    const out = path.join(site, 'preview-living-widget'), had = path.join(out, 'index.html');
    const [h, LW] = fs.existsSync(had) && read(had).includes('/assets/js/living-widget-2027.js') ? widgetize(read(had), site) : preview(site);
    console.log(`${WRITE ? 'written' : 'would write'} ${path.relative(ROOT, out) || out}/index.html and plan/index.html · ${brand} · ${LW}`);
    if (WRITE) { fs.mkdirSync(path.join(out, 'plan'), { recursive: true }); fs.writeFileSync(path.join(out, 'index.html'), h); fs.writeFileSync(path.join(out, 'plan/index.html'), planPage(brand, name, LW, read(path.join(site, 'index.html')))); }
    // pages that already carry the widget (the voice lab hubs, and the homepages once --roots has run) get the new cache token
    const carry = (brand === 'ai100x' ? ['voice-lab/index.html', 'voice-lab/grok-eve-sal-voice-benchmark/index.html', 'voice-lab/elevenlabs-v4-expressive-business-voices/index.html'] : []).concat('index.html');
    for (const rel of carry) {
      const f = path.join(site, rel), src = read(f), has = src.includes('/assets/js/living-widget-2027.js');
      if (!has && !(ROOTS && rel === 'index.html')) continue;
      const [r, , changed] = widgetize(src, site);
      console.log(`${!changed ? 'in step' : WRITE ? 'written' : 'would write'} ${path.relative(ROOT, f) || f}${rel === 'index.html' ? ' · LIVE ROOT' : ''}`);
      if (WRITE && changed) fs.writeFileSync(f, r);
    }
  }
  if (!WRITE) console.log('dry run, nothing written');
}
