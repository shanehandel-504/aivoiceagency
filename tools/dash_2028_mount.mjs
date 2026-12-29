#!/usr/bin/env node
/* dash_2028_mount.mjs · Dec 28 2026 · writes the moving dashboard card into its four pages.
   The words and the made-up day live in assets/js/dash-2028.js. This tool turns them into plain HTML, so the card reads the same
   before any script runs and for a search engine: the finished day, still.
     node tools/dash_2028_mount.mjs --aic ../aichauffeur            check: exit 1 when a page or a copy is out of step
     node tools/dash_2028_mount.mjs --aic ../aichauffeur --write    write
   Homepages: right under the one price card, the last thing in <main>, so Ask Chirp comes next. aichauffeur.ai/dashboard/: under the
   page's own headline, without the custom part, because the page's own two cards tell it. The card holds no price of ours: node tools/shane-overrides-guard.mjs still counts one price card a page. */
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), args = process.argv.slice(2), WRITE = args.includes('--write');
const AIC = args.includes('--aic') ? path.resolve(args[args.indexOf('--aic') + 1]) : '';
const D = createRequire(import.meta.url)(path.join(ROOT, 'assets/js/dash-2028.js'));
const FILES = ['assets/js/dash-2028.js', 'assets/css/dash-2028.css'];
const V = 'd' + crypto.createHash('sha256').update(FILES.map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('')).digest('hex').slice(0, 8);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const MORE = 'Custom company, department & wall-screen dashboards';
export function card(brand, tone, short) {
  const x = D.DAYS[brand], s = D.SHOP[brand], day = x.day, c = D.count(day, day.length), last = day.slice(-3).reverse();
  return `<!-- dash-2028:start · written by tools/dash_2028_mount.mjs -->
<link rel="stylesheet" href="/assets/css/dash-2028.css?v=${V}">
<section class="band cb ${tone} ds" data-nosnippet id="dashboards" data-dash data-brand="${brand}" aria-labelledby="ds-h"><div class="wrap ds-in">
<div class="ds-card">
<p class="ds-eye"><span>Example day ·</span> <span>Made-up calls and amounts</span></p>
<h2 id="ds-h">${esc(x.title)}</h2>
<div class="ds-top"><div><p class="ds-lab">Booked today</p><span class="ds-money" data-ds="money">${D.usd(c.money)}</span></div><button type="button" class="ds-play" data-event="dash_play" hidden>Pause</button></div>
<span class="ds-day" aria-hidden="true">${day.map(e => `<i class="${e.usd > 0 ? 'is-usd ' : ''}is-in" style="left:${D.spot(e)}%"></i>`).join('')}</span>
<dl class="ds-nums"><div><dt>Calls answered</dt><dd data-ds="calls">${c.calls}</dd></div><div><dt>${esc(x.booked)}</dt><dd data-ds="booked">${c.booked}</dd></div><div><dt>Messages taken</dt><dd data-ds="messages">${c.messages}</dd></div></dl>
<div class="ds-list" role="group" aria-label="The latest three. Tap one to ask about it.">
${last.map(e => `<button type="button" class="ds-ev" data-event="dash_event_ask" data-q="${esc(e.q)}"><span class="ds-at">${e.at}</span><span class="ds-tag">${esc(D.tag(e))}</span><span class="ds-t">${esc(e.t)}</span></button>`).join('\n')}
</div>
</div>
<div class="ds-say">
<p class="ds-p">${esc(x.say)}</p>
<div class="ds-xp" data-xp="M-S10" hidden></div>
${short ? '' : `<div class="ds-more"><h3>${esc(MORE)}</h3><p>${esc(x.more)}</p><p class="ds-lab">Scoped on your Discovery Call</p></div>
`}<details class="ds-dr"><summary data-event="dash_prices_open">Change my prices &amp; specials</summary>
<div class="ds-b">
<p class="ds-lab">Custom dashboard option · Example only</p>
<div class="ds-xp" data-xp="M-S03" hidden></div>
<div class="ds-set"><p class="ds-lab" id="ds-rate">${esc(s.rate)}</p><div class="ds-rate" role="group" aria-labelledby="ds-rate"><button type="button" data-ds-by="-1" aria-label="Lower the price">−</button><output data-ds="rate">$${s.usd}</output><button type="button" data-ds-by="1" aria-label="Raise the price">+</button></div></div>
<button type="button" class="ds-off" data-ds-off aria-pressed="false">${esc(s.off)}<b>Off</b></button>
<div class="ds-set"><p class="ds-lab" id="ds-open">${esc(s.open)}</p><div class="ds-seg" role="group" aria-labelledby="ds-open"><button type="button" data-ds-open="1" aria-pressed="true">Open spots</button><button type="button" data-ds-open="0" aria-pressed="false">Sold out</button></div></div>
<div class="ds-hear"><h3>What callers would hear (example only)</h3><p data-ds="says" aria-live="polite">“${esc(D.line(brand, { usd: s.usd, off: false, open: true }))}”</p></div>
<div class="ds-ask"><p>Want to update rates from your dashboard? Push to talk.</p><button type="button" class="ds-go" data-pt-go data-brand="${brand}" data-event="push_talk_dash_prices">Push to talk<span data-pt-chirp aria-hidden="true"></span></button></div>
<button type="button" class="ds-reset" data-ds-reset data-event="dash_prices_reset">Reset</button>
</div>
</details>
</div>
</div></section>
<script defer src="/assets/js/dash-2028.js?v=${V}"></script>
<!-- dash-2028:end -->
`;
}
const PAGES = [[ROOT, 'index.html', 'ava', 't-paper'], [ROOT, 'ai100x/index.html', 'ai100x', 't-pearl'], ...(AIC ? [[AIC, 'index.html', 'aic', 't-champagne'], [AIC, 'dashboard/index.html', 'aic', 't-champagne', true]] : [])];
const BLOCK = /<!-- dash-2028:start[\s\S]*?<!-- dash-2028:end -->\n/;
let stale = 0;
for (const [root, file, brand, tone, short] of PAGES) {
  const f = path.join(root, file), html = fs.readFileSync(f, 'utf8'); let out;
  /* a seat that already holds an approved recording keeps it: tools/v4_audio_mount.py fills the seats, this tool only places them */
  const full = Object.fromEntries([...html.matchAll(/<div class="ds-xp" data-xp="([^"]+)"[^>]*>(?:(?!<div class="ds-xp").)*?<\/div><!-- \/xp -->/gs)].map(m => [m[1], m[0]]));
  const want = card(brand, tone, short).replace(/<div class="ds-xp" data-xp="([^"]+)" hidden><\/div>/g, (m, id) => full[id] || m);
  if (BLOCK.test(html)) out = html.replace(BLOCK, () => want);
  else {
    const mark = file === 'dashboard/index.html' ? '\n<section class="band cb t-espresso" id="yours">' : '</main>\n\n<!-- ask-band:here -->';
    if (html.split(mark).length !== 2) throw new Error('no single place for the card in ' + f);
    out = html.replace(mark, () => want + mark);
  }
  const same = out === html; if (!same) { stale++; if (WRITE) fs.writeFileSync(f, out); }
  console.log((same ? 'same     ' : WRITE ? 'written  ' : 'stale    ') + path.relative(path.dirname(ROOT), f));
}
for (const root of [path.join(ROOT, 'ai100x'), ...(AIC ? [AIC] : [])]) for (const f of FILES) {
  const a = fs.readFileSync(path.join(ROOT, f)), t = path.join(root, f), same = fs.existsSync(t) && fs.readFileSync(t).equals(a);
  if (!same) { stale++; if (WRITE) fs.writeFileSync(t, a); }
  console.log((same ? 'same     ' : WRITE ? 'written  ' : 'stale    ') + path.relative(path.dirname(ROOT), t));
}
if (stale && !WRITE) process.exit(1);
