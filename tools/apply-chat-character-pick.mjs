#!/usr/bin/env node
/* apply-chat-character-pick.mjs · staged Dec 25 2026 for Shane's pick on /preview-chat-character/.
   Shane's word (Dec 25 2026, 7:23 PM CT): "Talk Live" puts pressure on people. He wants "chat" or "push to chat", and a better little character.
   This tool finds every place the old button words sit in both site repos, and, once Shane names his pick, swaps them in one pass.

   node tools/apply-chat-character-pick.mjs [--aic ../aichauffeur]                      audit: counts only, changes nothing
   node tools/apply-chat-character-pick.mjs --pick A1 [--aic ../aichauffeur]            dry run of "Pack A + Character 1": what would change
   node tools/apply-chat-character-pick.mjs --pick A1 --write [--aic ../aichauffeur]    writes the change. ONLY after Shane names his pick.
   Extra flags:
     --json <file>          also save the audit as JSON
     --with-suggested       also swap "Hear AVA Live" and "Live line" (the brief gave no new words for those: see SUGGESTED below)
     --builders             also swap inside the stamp and build tools (default: they are listed for a hand change)
     --masters <file.json>  bind finished wrapped audio into the sound list: { "ava.tour": "/audio/widget/ava-tour-v1", "ava.practice.0": "…" }

   How it writes:
   - whole, exact phrases only (split and join), longest phrase first. No pattern replace.
   - HTML: text outside <script> is swapped. A <script> block is swapped on its own and then syntax-checked; a block that fails stops that file.
   - .js and .json files are syntax-checked after the swap. A file that fails is not written.
   - never touches reports, docs, tests, legacy pages or the picker page itself.
   After a write: rebuild cache tokens (node tools/living-widget-build.mjs --write --roots --aic …), then run every guard in AGENTS.md section 5. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/* the six strings the brief names. The audit also counts other spellings (LIVE AI AGENT is "Live AI agent" in some files). */
export const NEEDLES = ['Talk Live', 'Uses your mic.', 'LIVE AI AGENT', 'Call Live', 'Hear AVA Live', 'Live line'];
export const KINDS = { 1: 'spark', 2: 'pebble', 3: 'orbit', 4: 'sprite' };
const A = {
  name: "Let's Chat", chat: "Let's Chat", chatSub: 'Talk right here. No phone call.', call: 'Call Us', callSub: 'Answers on the first ring.',
  badge: 'HERE 24/7 \u00b7 CHAT OR TYPE', tour: 'Hear how it works (12s)', tourDone: "Ready? Let's Chat",
  bubble: "Got a question? Let's chat.", micOff: 'Mic is off \u2014 type right below, or call us anytime.'
};
/* word for word from the Dec 25 2026 brief. Pack B and C carry the Pack A line where the brief gave none. */
export const PACKS = {
  A,
  B: { ...A, name: 'Push to Chat', chat: 'Push to Chat', chatSub: 'Just talk out loud \u2014 or type below.', call: 'Give Us a Call', badge: 'ASK OR CHAT ANYTIME', tour: 'Hear how setup works', tourDone: 'Push to Chat', bubble: 'Got a question? Push to chat.' },
  C: { ...A, name: 'Ask Anything', chatSub: 'Talk or type \u2014 zero pressure.' }
};
/* the brief gave no new words for these two. They are swapped only with --with-suggested, after Shane says the words are ok. */
export const SUGGESTED = [['Hear AVA Live', 'Hear AVA Answer'], ['Live line', 'Call us']];

/* old phrase -> new phrase, longest first, exact spelling */
export function wordMap(pack, withSuggested = false) {
  const P = PACKS[pack]; if (!P) throw new Error('pick a pack: A, B or C');
  const rules = [
    ['Psst\u2026 want to map your phones? I can talk live right now.', P.bubble],
    ['Psst\\u2026 want to map your phones? I can talk live right now.', P.bubble],
    ['Push once, then talk. Uses your mic.', P.chatSub],
    ['Or tap Talk Live and just talk.', `Or tap ${P.chat} and just talk.`],
    ['Ready? Tap Talk Live', P.tourDone],
    ['Push Talk Live to', `Tap ${P.chat} to`],
    ['Tap Talk Live to', `Tap ${P.chat} to`],
    ['Talk Live in Browser', P.chat],
    ['Talk Live', P.chat],
    ['Uses your mic.', P.chatSub],
    ['LIVE AI AGENT', P.badge],
    ['Live AI Agent', P.badge],
    ['Live AI agent', P.badge],
    ['Call Live', P.call],
    ...(withSuggested ? SUGGESTED : [])
  ];
  return rules.sort((a, b) => b[0].length - a[0].length);
}

/* which kind of file is this? Only some kinds are ever written. */
export function surface(rel) {
  rel = rel.replace(/\\/g, '/');
  if (/(^|\/)preview-chat-character\//.test(rel) || /chat-character-2027\./.test(rel) || /apply-chat-character-pick/.test(rel)) return 'self';
  if (/^(ai100x\/)?(reports|docs|legacy|audits|bricks|archive|runs|research|retell-backups|config-snapshots|ops|infra|automation|voice-stack|\.claude|\.github|\.githooks)\//.test(rel) || /(^|\/)tests?\//.test(rel) || /\.md$/i.test(rel)) return 'internal';
  if (/^tools\/[^/]+\/index\.html$/.test(rel)) return 'page';
  if (/^(tools|scripts)\//.test(rel)) return 'builder';
  if (/(^|\/)audio-widget-manifest\.json$/.test(rel)) return 'audio-manifest';
  if (/^(ai100x\/)?llms[\w-]*\.txt$/.test(rel)) return 'llms';
  if (/^(ai100x\/)?api\//.test(rel)) return 'api';
  if (/(^|\/)(assets|css|js)\//.test(rel) || /^(site\.js|styles\.css)$/.test(rel)) return 'shared-asset';
  if (/(^|\/)preview-[\w-]+\//.test(rel)) return 'preview';
  if (/\.html$/i.test(rel)) return 'page';
  return 'other';
}
const WRITES = ['page', 'preview', 'shared-asset', 'llms', 'api', 'audio-manifest'];
const TEXT = /\.(html|js|mjs|cjs|css|json|txt|py|xml|svg|vtt)$/i;

/* code = the text is JavaScript or Python source, where a plain ' inside the new words would end a quoted string, so it is written as \' there */
function swapAll(text, rules, code = false) {
  let n = 0;
  for (const [from, to] of rules) { const parts = text.split(from); if (parts.length > 1) { n += parts.length - 1; text = parts.join(code ? to.split("'").join("\\'") : to); } }
  return [text, n];
}
const isJson = open => /\btype\s*=\s*["']?[^"'\s>]*json/i.test(open);
function scriptOk(open, body) {
  const type = (open.match(/\btype\s*=\s*["']?([^"'\s>]+)/i) || [])[1] || '';
  if (/\bsrc\s*=/i.test(open) || !body.trim()) return true;
  try {
    if (/json/i.test(type)) JSON.parse(body); else if (!type || /javascript|module/i.test(type)) new vm.Script(/module/i.test(type) ? '(async()=>{' + body.replace(/^\s*(import|export)\b.*$/gm, '') + '\n})' : body);
    return true;
  } catch (e) { return false; }
}
/* swap an HTML page: the text between scripts, then each script on its own with a syntax check */
export function swapHtml(html, rules) {
  let out = '', i = 0, n = 0; const lower = html.toLowerCase();
  for (;;) {
    const s = lower.indexOf('<script', i);
    if (s < 0) { const [t, k] = swapAll(html.slice(i), rules); out += t; n += k; break; }
    const openEnd = html.indexOf('>', s), e = lower.indexOf('</script', openEnd);
    if (openEnd < 0 || e < 0) throw new Error('a <script> that never closes');
    const [before, k1] = swapAll(html.slice(i, s), rules), open = html.slice(s, openEnd + 1), [body, k2] = swapAll(html.slice(openEnd + 1, e), rules, !isJson(open));
    if (k2 && !scriptOk(open, body)) throw new Error('a <script> block would not parse after the swap');
    out += before + open + body; n += k1 + k2; i = e;
  }
  return [out, n];
}
/* swap any file by its kind, with the check that fits */
export function swapFile(rel, text, rules) {
  if (/\.html$/i.test(rel)) return swapHtml(text, rules);
  const [out, n] = swapAll(text, rules, /\.(js|mjs|cjs|py)$/i.test(rel));
  if (n && /\.json$/i.test(rel)) JSON.parse(out);
  if (n && /\.js$/i.test(rel) && !/\b(import|export)\b/.test(out)) new vm.Script(out);
  return [out, n];
}
/* lines to read before a write: the new words beside a doubled word, or with the word live still next to them */
export function oddLines(text, pack) {
  const P = PACKS[pack], out = new Set();
  for (const phrase of new Set([P.chat, P.call, P.badge, P.tourDone, P.bubble, P.chatSub])) {
    const after = new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s+live\\b', 'i'); let i = -1;
    while ((i = text.indexOf(phrase, i + 1)) > -1) {
      const w = text.slice(Math.max(0, i - 28), i + phrase.length + 28).replace(/\s+/g, ' ');
      if (/\b([A-Za-z]{3,}) \1\b/i.test(w) || after.test(w)) out.add(w);
    }
  }
  return [...out];
}
/* what is still on the page after the swap, in any spelling: short pieces a person reads and words by hand */
const MAPPED = ['Talk Live', 'Uses your mic.', 'LIVE AI AGENT', 'Call Live'];
export function leftovers(text) {
  const out = new Set(), low = text.toLowerCase();
  for (const needle of MAPPED) { let i = -1; while ((i = low.indexOf(needle.toLowerCase(), i + 1)) > -1) out.add(text.slice(Math.max(0, i - 24), i + needle.length + 24).replace(/\s+/g, ' ')); }
  return [...out];
}

function listFiles(repo) {
  try { return execFileSync('git', ['-C', repo, 'ls-files'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).split('\n').filter(Boolean); }
  catch (e) { throw new Error('not a git repo: ' + repo); }
}
function count(text, needle, anyCase) {
  if (!anyCase) return text.split(needle).length - 1;
  return text.toLowerCase().split(needle.toLowerCase()).length - 1;
}
/* audit one repo: needle x surface counts, and the files that hold them */
export function audit(repo) {
  const rows = {}, files = {}; let scanned = 0;
  for (const rel of listFiles(repo)) {
    if (!TEXT.test(rel)) continue;
    const kind = surface(rel); if (kind === 'self') continue;
    let text; try { text = fs.readFileSync(path.join(repo, rel), 'utf8'); } catch (e) { continue; }
    scanned++;
    for (const needle of NEEDLES) {
      const exact = count(text, needle, false), loose = count(text, needle, true);
      if (!loose) continue;
      const r = (rows[needle] = rows[needle] || {}), c = (r[kind] = r[kind] || { files: 0, exact: 0, otherSpelling: 0 });
      c.files++; c.exact += exact; c.otherSpelling += loose - exact;
      (files[rel] = files[rel] || { surface: kind, hits: {} }).hits[needle] = loose;
    }
  }
  return { repo: path.basename(repo), scanned, rows, files };
}
function table(a) {
  const lines = [`\n${a.repo}: ${a.scanned} text files read`];
  for (const needle of NEEDLES) {
    const r = a.rows[needle];
    if (!r) { lines.push(`  "${needle}": 0`); continue; }
    const total = Object.values(r).reduce((s, c) => s + c.exact + c.otherSpelling, 0);
    lines.push(`  "${needle}": ${total} in ${Object.values(r).reduce((s, c) => s + c.files, 0)} files`);
    for (const [kind, c] of Object.entries(r).sort((x, y) => y[1].exact + y[1].otherSpelling - x[1].exact - x[1].otherSpelling))
      lines.push(`      ${kind.padEnd(15)} ${String(c.exact + c.otherSpelling).padStart(5)} hits · ${c.files} files${c.otherSpelling ? ` · ${c.otherSpelling} in another spelling` : ''}${WRITES.includes(kind) ? '' : kind === 'builder' ? '   (stamp or build tool: change by hand, or pass --builders)' : '   (never rewritten)'}`);
  }
  return lines.join('\n');
}

/* plan or write one repo */
export function rollout(repo, pack, { write = false, withSuggested = false, builders = false } = {}) {
  const rules = wordMap(pack, withSuggested), kinds = builders ? [...WRITES, 'builder'] : WRITES;
  const done = [], failed = [], odd = [], left = {}, leftLines = new Map(); let swaps = 0;
  for (const rel of listFiles(repo)) {
    if (!TEXT.test(rel)) continue;
    const kind = surface(rel); if (!kinds.includes(kind)) continue;
    const file = path.join(repo, rel); let text; try { text = fs.readFileSync(file, 'utf8'); } catch (e) { continue; }
    if (!NEEDLES.some(n => count(text, n, true)) && !rules.some(([from]) => text.includes(from))) continue;
    let out, n;
    try { [out, n] = swapFile(rel, text, rules); } catch (e) { failed.push(`${rel}: ${e.message}`); continue; }
    for (const needle of NEEDLES) { const k = count(out, needle, true); if (k) left[needle] = (left[needle] || 0) + k; }
    for (const piece of leftovers(out)) if (!leftLines.has(piece)) leftLines.set(piece, rel);
    if (!n) continue;
    { const was = oddLines(text, pack); for (const line of oddLines(out, pack)) if (!was.includes(line)) odd.push(`${rel}: …${line}…`); }
    swaps += n; done.push([rel, kind, n]);
    if (write) fs.writeFileSync(file, out);
  }
  return { repo: path.basename(repo), swaps, done, failed, odd, left, leftLines: [...leftLines].map(([piece, rel]) => `${rel}: …${piece}…`) };
}

/* put the picked character's two files beside the living widget (three copies) and load them on every page that loads the widget */
export function mountCharacter(repo, kindName, { write = false, from = ROOT } = {}) {
  const css = 'assets/css/chat-character-2027.css', js = 'assets/js/chat-character-2027.js', pages = [], copies = [];
  const roots = ['', 'ai100x/'].filter(r => fs.existsSync(path.join(repo, r, 'assets/js/living-widget-2027.js')));
  for (const r of roots) for (const f of [css, js]) {
    const to = path.join(repo, r, f), src = path.join(from, f);
    if (path.resolve(to) === path.resolve(src)) continue;
    copies.push(path.join(r, f)); if (write) { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(src, to); }
  }
  for (const rel of listFiles(repo)) {
    if (!/\.html$/i.test(rel) || !WRITES.includes(surface(rel))) continue;
    const file = path.join(repo, rel); let h = fs.readFileSync(file, 'utf8');
    const at = h.indexOf('<script src="/assets/js/living-widget-2027.js'); if (at < 0 || h.includes('/assets/js/chat-character-2027.js')) continue;
    const link = h.indexOf('<link rel="stylesheet" href="/assets/css/living-widget-2027.css'); if (link < 0) continue;
    const linkEnd = h.indexOf('>', link) + 1;
    h = h.slice(0, linkEnd) + '\n<link rel="stylesheet" href="/assets/css/chat-character-2027.css?v=cc1">' + h.slice(linkEnd);
    const at2 = h.indexOf('<script src="/assets/js/living-widget-2027.js');
    h = h.slice(0, at2) + `<script src="/assets/js/chat-character-2027.js?v=cc1" data-chat-character="${kindName}" defer></script>\n` + h.slice(at2);
    pages.push(rel); if (write) fs.writeFileSync(file, h);
  }
  return { repo: path.basename(repo), copies, pages };
}

/* bind finished wrapped audio into the sound list. Every file must be in the repo first. */
export function bindMasters(repo, map, { write = false } = {}) {
  const out = [];
  for (const r of ['', 'ai100x/']) {
    const file = path.join(repo, r, 'assets/audio/audio-widget-manifest.json'); if (!fs.existsSync(file)) continue;
    const m = JSON.parse(fs.readFileSync(file, 'utf8')); let n = 0;
    for (const [key, src] of Object.entries(map)) {
      const [brand, slot, i] = key.split('.'), b = m.brands && m.brands[brand]; if (!b || !b[slot]) throw new Error('no such slot in the sound list: ' + key);
      const target = i === undefined ? b[slot] : b[slot][+i]; if (!target || !('master' in target)) throw new Error('no master field at ' + key);
      const base = path.join(repo, r, src.replace(/^\//, ''));
      if (!['.m4a', '.mp3', '.opus'].some(x => fs.existsSync(base + x)) && !fs.existsSync(base)) throw new Error('the sound file is not in the repo yet: ' + src);
      target.master = src; n++;
    }
    out.push([path.join(r, 'assets/audio/audio-widget-manifest.json'), n]);
    if (write) fs.writeFileSync(file, JSON.stringify(m, null, 1) + '\n');
  }
  return out;
}

function main() {
  const args = process.argv.slice(2), flag = f => args.includes(f), val = f => { const i = args.indexOf(f); return i > -1 ? args[i + 1] : ''; };
  const repos = [ROOT, ...(val('--aic') ? [path.resolve(val('--aic'))] : [])];
  const pick = (val('--pick') || '').toUpperCase().replace(/[^A-C1-4]/g, ''), write = flag('--write');
  const audits = repos.map(audit);
  console.log('CHAT BUTTON WORDS · where the old words sit today' + audits.map(table).join('\n'));
  if (val('--json')) { fs.writeFileSync(val('--json'), JSON.stringify({ made: new Date().toISOString(), needles: NEEDLES, repos: audits }, null, 1) + '\n'); console.log('\nsaved ' + val('--json')); }
  if (!pick) { console.log('\nAudit only. Nothing changed. Add --pick A1 (pack A, B or C + character 1 to 4) for a dry run of the rollout.'); return; }
  const pack = pick[0], kind = KINDS[pick[1]];
  if (!PACKS[pack] || !kind) { console.error('\n--pick needs a pack and a character, like A1 or B3'); process.exit(2); }
  if (write && !val('--aic')) console.log('\nNOTE: no --aic folder given. Only this repo is written; the three shared copies will not match until aichauffeur is done too.');
  console.log(`\n${write ? 'WRITING' : 'DRY RUN'} · Pack ${pack} (${PACKS[pack].name}) + Character ${pick[1]} (${kind})`);
  console.log('word map:'); for (const [from, to] of wordMap(pack, flag('--with-suggested'))) console.log(`  "${from}"  ->  "${to}"`);
  if (!flag('--with-suggested')) console.log('  not swapped without --with-suggested (no new words in the brief): ' + SUGGESTED.map(([f, t]) => `"${f}" (idea: "${t}")`).join(', '));
  let bad = 0;
  for (const repo of repos) {
    const r = rollout(repo, pack, { write, withSuggested: flag('--with-suggested'), builders: flag('--builders') });
    const by = {}; for (const [, k, n] of r.done) { by[k] = by[k] || [0, 0]; by[k][0]++; by[k][1] += n; }
    console.log(`\n${r.repo}: ${r.swaps} swaps in ${r.done.length} files ` + Object.entries(by).map(([k, v]) => `· ${k} ${v[1]} in ${v[0]}`).join(' '));
    if (Object.keys(r.left).length) console.log('  still there after the swap: ' + Object.entries(r.left).map(([k, v]) => `"${k}" ${v}`).join(', '));
    if (r.leftLines.length) { console.log(`  ${r.leftLines.length} different leftovers in another spelling (word these by hand; first 12):`); r.leftLines.slice(0, 12).forEach(l => console.log('    ' + l)); }
    if (r.odd.length) { console.log(`  READ THESE ${r.odd.length} LINES BEFORE A WRITE (a doubled word or a leftover):`); r.odd.slice(0, 25).forEach(l => console.log('    ' + l)); }
    if (r.failed.length) { bad += r.failed.length; console.log('  NOT WRITTEN (the check failed):'); r.failed.forEach(l => console.log('    ' + l)); }
    const c = mountCharacter(repo, kind, { write });
    console.log(`  character files: ${c.copies.length} copies to place, ${c.pages.length} widget pages to load them`);
  }
  if (val('--masters')) for (const repo of repos) for (const [f, n] of bindMasters(repo, JSON.parse(fs.readFileSync(val('--masters'), 'utf8')), { write })) console.log(`  sound list ${path.basename(repo)}/${f}: ${n} masters ${write ? 'bound' : 'to bind'}`);
  console.log(`\nSTILL BY HAND after a write:
  1. assets/js/living-widget-2027.js draws its own face. Swap that for ChatCharacter.mount(icon, { kind: '${kind}' }) in all three copies.
  2. Stamp and build tools that print the old words (listed above as "builder"), or pass --builders.
  3. Cache tokens: node tools/living-widget-build.mjs --write --roots --aic ../aichauffeur
  4. Override 1 in the Drive overrides file still says "Talk Live in Browser". Only Shane changes that file.
  5. Every guard in AGENTS.md section 5, then the 390, 360 and 1440 sweep. "Live Transfer" is a locked term and stays.`);
  if (!write) console.log('\nDry run. Nothing changed.');
  process.exit(bad ? 1 : 0);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
