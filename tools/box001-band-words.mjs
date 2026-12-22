#!/usr/bin/env node
/* box001-band-words.mjs · BOX-001 words gate (static pre-check, no browser, no packages).
   Counts the words a visitor can SEE in each <section class="band"> with every drawer closed.
   Not counted: script, style, template, svg, audio, anything with the hidden attribute, the
   visually-hidden helpers (.sr, .vh, .cbi-hp), and the inside of a closed <details> (its
   <summary> is counted). A word is any run of non-space text holding a letter or a digit.
   Usage: node tools/box001-band-words.mjs <file.html> [more.html] [--max 59] [--show]
   Exit 1 when any band holds more than --max words (default 59, the "<60" law). */
import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const files = args.filter(a => !a.startsWith('--') && !/^\d+$/.test(a));
const max = args.includes('--max') ? Number(args[args.indexOf('--max') + 1]) : 59;
const show = args.includes('--show');
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const SKIP = new Set(['script', 'style', 'template', 'svg', 'audio', 'noscript', 'select', 'textarea']);
const HIDE = /(^|\s)(sr|vh|cbi-hp)(\s|$)/;

function words(s) {
  return s.replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&[a-z#0-9]+;/gi, 'x')
    .split(/\s+/).filter(t => /[A-Za-z0-9]/.test(t));
}

function scan(html) {
  html = html.replace(/<!--[\s\S]*?-->/g, '');
  const re = /<\/?([a-zA-Z][a-zA-Z0-9-]*)((?:\s+[^\s"'>\/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)\s*(\/?)>/g;
  const stack = []; const bands = []; let band = null; let last = 0; let m;
  const hiddenDepth = () => stack.some(n => n.hide);
  const take = (text) => { if (band && !hiddenDepth()) { const w = words(text); band.n += w.length; if (show) band.w.push(...w); } };
  while ((m = re.exec(html))) {
    take(html.slice(last, m.index)); last = re.lastIndex;
    const close = m[0][1] === '/'; const tag = m[1].toLowerCase(); const attrs = m[2] || '';
    if (close) {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].tag === tag) { const gone = stack.splice(i); if (gone.some(n => n.band)) band = null; break; }
      }
      continue;
    }
    const cls = (/\sclass\s*=\s*"([^"]*)"/.exec(attrs) || [])[1] || '';
    const id = (/\sid\s*=\s*"([^"]*)"/.exec(attrs) || [])[1] || '';
    const parent = stack[stack.length - 1];
    let hide = SKIP.has(tag) || /\shidden(\s|=|$)/.test(attrs + ' ') || HIDE.test(cls);
    // inside a closed <details> only the <summary> shows
    if (parent && parent.tag === 'details' && !parent.open && tag !== 'summary') hide = true;
    const node = { tag, hide, open: /\sopen(\s|=|$)/.test(attrs + ' '), band: false };
    if (tag === 'section' && /(^|\s)band(\s|$)/.test(cls) && !band) {
      band = { id: id || '(no id)', n: 0, w: [] }; bands.push(band); node.band = true;
    }
    if (SKIP.has(tag) && tag !== 'svg' && tag !== 'select' && tag !== 'audio') {
      // raw-text elements: jump straight to the closing tag
      const end = html.toLowerCase().indexOf('</' + tag, re.lastIndex);
      if (end > -1) { re.lastIndex = end; last = end; }
    }
    if (!VOID.has(tag) && !m[3]) stack.push(node);
  }
  return bands;
}

let bad = 0;
for (const f of files) {
  const bands = scan(readFileSync(f, 'utf8'));
  console.log(f);
  for (const b of bands) {
    const over = b.n > max; if (over) bad++;
    console.log(`  ${over ? 'OVER' : 'ok  '}  #${b.id.padEnd(10)} ${String(b.n).padStart(3)} words${show ? '  ' + b.w.join(' ') : ''}`);
  }
  if (!bands.length) { console.log('  no <section class="band"> found'); bad++; }
}
console.log(bad ? `WORDS GATE: FAIL (${bad} band${bad > 1 ? 's' : ''} over ${max})` : `WORDS GATE: PASS (every band at or under ${max} words)`);
process.exit(bad ? 1 : 0);
