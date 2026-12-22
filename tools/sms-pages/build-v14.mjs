// node tools/sms-pages/build-v14.mjs <outDir> [aichauffeur repo folder] · writes page-clean-v14.ava.js (AVA + AI100X) and page-clean-v14.aic.js
// The shells are the noindex /preview-clean/ closer pages, word for word. A cut point that is missing or doubled stops the build.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), ava = path.resolve(here, '../..'), out = process.argv[2], aic = process.argv[3] || path.resolve(ava, '../aichauffeur');
if (!out) { console.log('usage: build-v14.mjs <outDir> [aichauffeur folder]'); process.exit(1); }
const rd = (f) => fs.readFileSync(f, 'utf8').split('\r\n').join('\n');
const one = (s, a, from = 0) => { const i = s.indexOf(a, from); if (i < 0) throw new Error('missing: ' + a.slice(0, 80)); if (!from && s.indexOf(a, i + 1) >= 0) throw new Error('doubled: ' + a.slice(0, 80)); return i; };
const cut = (s, a, b, mark, keepA, keepB) => { const i = one(s, a) + (keepA ? a.length : 0), j = one(s, b, i + (keepA ? 0 : a.length)) + (keepB ? 0 : b.length); return [s.slice(0, i) + '<!--%' + mark + '%-->' + s.slice(j), s.slice(i, j)]; };
const shell = (file, host) => {
  let s = rd(file), was, player;
  [s] = cut(s, '<title>', '<meta name="robots"', 'HEAD', false, true); s = s.split('<!--%HEAD%--><meta name="robots"').join('<!--%HEAD%-->\n<meta name="robots"');
  [s] = cut(s, '<h1 data-pc="h1">', '</h1>', 'H1', false, false);
  [s, player] = cut(s, '<div class="cp cap sheen" data-call', '<div class="tm-pills" data-pc="txpill">', 'PLAYER', false, true);
  [s] = cut(s, '<div class="tm-pills" data-pc="txpill">', '<div class="tm">', 'TX', false, true);
  [s] = cut(s, '<div class="tm">', '</div></section>', 'BUBBLES', false, true);
  [s] = cut(s, '<div class="kcs">\n', '</div>\n<div class="tm-pills"><button type="button" aria-expanded="false" aria-controls="d-connect">', 'MOVES', true, true);
  [s, was] = cut(s, '<a class="btn go wide sheen"', '</a>', 'BOOK', false, false); if (!/data-event="book_click_textpage">Book Your 20-Minute Discovery Call</.test(was)) throw new Error('book button changed');
  [s, was] = cut(s, '<a class="btn go "', '</a>', 'BAR', false, false); if (!/data-event="book_click_sticky">Book Your 20-Minute Discovery Call</.test(was)) throw new Error('book bar changed');
  [s] = cut(s, '<script type="application/json" id="mp-data">', '</script>', 'DATA', true, true);
  s = s.split('href="/preview-clean/"').join('href="' + host + '/"').split('href="/').join('href="' + host + '/').split('src="/').join('src="' + host + '/').split('url("/').join('url("' + host + '/');
  player = player.trimEnd(); const sw = (a, b) => { const i = one(player, a); let j = player.indexOf('"', i + a.length); player = player.slice(0, i) + b + player.slice(j + 1); };
  sw(' data-len="', '<!--%LEN%-->'); const t = one(player, '<span class="cp-time">') + 22; player = player.slice(0, t) + '<!--%TIME%-->' + player.slice(player.indexOf('</span>', t));
  sw(' aria-valuemax="', ' aria-valuemax="<!--%MAX%-->"'); sw('<source src="', '<source src="<!--%SRC%-->"'); sw(' type="audio/', ' type="<!--%TYPE%-->"');
  for (const x of ['PREVIEW-', 'preview-clean', 'Live Call Map', 'Google Maps</button>', '<video', 'Enter your business name']) if ((s + player).includes(x)) throw new Error('left in the shell: ' + x);
  return { page: s, player };
};
const js = rd(path.join(ava, 'assets/js/clean-2027.js')), a0 = one(js, 'var CORE = (function () {'), a1 = one(js, "\n  if (typeof module !== 'undefined'");
let core = js.slice(a0 + 'var CORE = '.length, a1).trim(); if (!core.endsWith('})();')) throw new Error('CORE shape'); core = core.slice(0, -1);
const src = rd(path.join(here, 'page-clean-v14.js')), fmt = rd(path.join(here, 'aic-formatter-v1.js')).trim();
const build = (site, shells) => { let s = src; for (const [k, v] of [['__SHELLS__', JSON.stringify(shells)], ['__AICF__', site === 'aic' ? fmt : 'const AICF = null;'], ['__CORE__', core]]) { const p = s.split('\n').map((l) => l.startsWith('//') ? l : l.split(k).join(v)); s = p.join('\n'); } return s.split("const SITE = '__SITE__'").join("const SITE = '" + site + "'"); };
fs.mkdirSync(out, { recursive: true });
const A = build('ava', { ava: shell(path.join(ava, 'preview-clean/your-call/index.html'), 'https://aivoiceagency.ai'), ai100x: shell(path.join(ava, 'ai100x/preview-clean/your-plan/index.html'), 'https://ai100x.ai') });
const C = build('aic', { aic: shell(path.join(aic, 'preview-clean/trip/index.html'), 'https://aichauffeur.ai') });
for (const [n, c] of [['ava', A], ['aic', C]]) { new Function('$input', '$', 'DateTime', c); fs.writeFileSync(path.join(out, `page-clean-v14.${n}.js`), c); console.log(n, c.length, 'characters'); }
