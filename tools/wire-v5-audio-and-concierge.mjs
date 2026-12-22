#!/usr/bin/env node
/* wire-v5-audio-and-concierge.mjs · one command that wires finished recordings and closer films into the three sites.
   It renders nothing, uploads nothing and spends nothing. It only READS the drop folder. It never edits a file there.

   node tools/wire-v5-audio-and-concierge.mjs --from <drop folder> [--aic <aichauffeur clone>] [--only calls|films] [--write] [--no-probe]

   Default is a dry run: it checks every file and prints what would change. --write copies the files and edits the pages.
   "approved" is never turned on by this tool. Films land in their slots switched off, and the live pages stay at 0 video.

   What it reads in the drop folder (first match wins, any depth up to 2):
     calls  audio-manifest-v5-2027.json · audio-manifest*.json · calls.json
     films  explainer-handoff-v10.json · explainer-handoff*.json
   Every file found is read for BOTH halves: "calls" (or "recordings") and "films" (or "slots"). One file may hold both, so may two.
   The same call or film in two files lands once. Two different versions of it stop the run: other bytes, another title, or for a film
   another "both", description, note, captions or sha256. The line names what differs.
   --only calls (or --only films) lands one half while the other half still waits for a fix.
   Paths inside a manifest are read from that manifest's own folder.

   Calls:  { "calls": [ {
       "id": "ava-plumbing-v5",                 file name on the site: letters, digits and dashes
       "site": "ava" | "aic" | "ai100x",        which site gets the file (also accepted: "brand")
       "replaces": "ava-home-service-emergency",the recording it takes over: the current file name without its ending
       "title": "Recorded Plumbing Call",       optional: the words on the player
       "files": { "m4a": "x.m4a", "mp3": "x.mp3" },      both are needed (also accepted: "m4a", "mp3" at the top)
       "sha256": { "m4a": "…", "mp3": "…" },              checked when given
       "duration_s": 73.1 } ] }                 optional: must match the file within 1 second
   Films:  { "films": { "ava_booked": { "mp4": "x.mp4", "vtt": "x.vtt", "poster": "x.jpg",
       "mp4Wide": "", "vttWide": "", "posterWide": "", "title": "", "description": "", "note": "Made with AI.",
       "sha256": { "mp4": "…" }, "duration": "PT30S", "uploadDate": "2026-12-22", "captions": "" }, … } }
     A film plays only for its own case. If one film really fits both, fill <brand>_unbooked and add "both": true.
     Slot keys: ava_booked · ava_unbooked · aic_booked · aic_unbooked · ai100x_booked · ai100x_unbooked. They may also sit at the top of the file.

   Checks (a failed check stops --write, nothing half-lands):
     sha256 · m4a is AAC with the index at the front (plays before it is fully loaded) · -14.0 LUFS within 0.7 · true peak -1.5 dBTP or lower ·
     no leftover tags · m4a and mp3 the same length · film is .mp4 with the index at the front · captions start with WEBVTT · a wide film brings its
     own captions (vttWide) unless "captions" is "in-picture" · names and captions clear of the black-box list. Loudness, codec and tags need ffprobe and ffmpeg on the machine. Without them the tool stops, unless --no-probe is given.
   On the pages: .m4a first, then .mp3, with a new ?v= from the file's own fingerprint, and the real length on first paint.
   One player at a time is already handled by clean-2027.js for every player on a page, films included. */
import { readFileSync, writeFileSync, existsSync, statSync, readdirSync, mkdirSync, copyFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const SLOTS = ['ava_booked', 'ava_unbooked', 'aic_booked', 'aic_unbooked', 'ai100x_booked', 'ai100x_unbooked'];
const TAG_OK = /^(major_brand|minor_version|compatible_brands|encoder|language|handler_name|vendor_id|creation_time|duration)$/i;
const BLACKBOX = /\b(gemini|claude|chatgpt|openai|anthropic|perplexity|retell|n8n|gohighlevel|highlevel|doppler|vercel|higgsfield|hyperframes|elevenlabs|eleven labs|heygen|system prompt|prompt engineering)\b/i;
const PAGES = {
  ava: ['index.html', 'preview-clean/index.html', 'watch/index.html', 'videos/index.html'],
  ai100x: ['ai100x/index.html', 'ai100x/preview-clean/index.html'],
  aic: ['index.html', 'preview-clean/index.html'] };

export const mmss = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
export const sha = f => createHash('sha256').update(readFileSync(f)).digest('hex');

// MP4 / M4A: read the top boxes. Gives the length and says whether the index (moov) comes before the sound (mdat).
export function mp4Info(file) {
  const b = readFileSync(file); let p = 0, moov = -1, mdat = -1, secs = 0, brand = '';
  while (p + 8 <= b.length) {
    let n = b.readUInt32BE(p), h = 8; const k = b.toString('latin1', p + 4, p + 8);
    if (n === 1) { n = Number(b.readBigUInt64BE(p + 8)); h = 16; } else if (n === 0) n = b.length - p;
    if (n < h) break;
    if (k === 'ftyp') brand = b.toString('latin1', p + 8, p + 12);
    if (k === 'mdat' && mdat < 0) mdat = p;
    if (k === 'moov' && moov < 0) {
      moov = p; let q = p + h; const end = Math.min(p + n, b.length);
      while (q + 8 <= end) {
        const m = b.readUInt32BE(q); if (m < 8) break;
        if (b.toString('latin1', q + 4, q + 8) === 'mvhd') { const v = b[q + 8]; secs = v === 1 ? Number(b.readBigUInt64BE(q + 32)) / b.readUInt32BE(q + 28) : b.readUInt32BE(q + 24) / b.readUInt32BE(q + 20); }
        q += m;
      }
    }
    p += n;
  }
  return { ok: !!brand && moov >= 0, front: moov >= 0 && (mdat < 0 || moov < mdat), secs };
}
const run = (c, a) => spawnSync(c, a, { encoding: 'utf8', maxBuffer: 1 << 26 });
const have = c => { const r = run(c, ['-version']); return !r.error && r.status === 0; };
export function probe(file) {
  const r = run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:format_tags:stream=codec_name,codec_type:stream_tags', '-of', 'json', file]);
  if (r.status !== 0) return null;
  const j = JSON.parse(r.stdout || '{}'), tags = Object.keys((j.format || {}).tags || {}).concat(...(j.streams || []).map(s => Object.keys(s.tags || {})));
  return { secs: Number((j.format || {}).duration) || 0, audio: ((j.streams || []).find(s => s.codec_type === 'audio') || {}).codec_name || '', extra: [...new Set(tags.filter(t => !TAG_OK.test(t)))] };
}
export function loud(file) {
  const r = run('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-']), t = String(r.stderr || ''), s = t.slice(t.lastIndexOf('Summary:'));
  const I = /I:\s*(-?[\d.]+)\s*LUFS/.exec(s), P = /Peak:\s*(-?[\d.]+)\s*dBFS/.exec(s);
  return { lufs: I ? Number(I[1]) : NaN, peak: P ? Number(P[1]) : NaN };
}

// One player on a page: new files, new length, optional new words. Index slices only, so a script on the page is never touched.
export function swapCall(html, old, c, v) {
  let n = 0, at = 0;
  for (;;) {
    const hit = html.indexOf('/audio/calls/' + old + '.', at); if (hit < 0) break;
    const aStart = html.lastIndexOf('<audio', hit), aEnd = html.indexOf('</audio>', hit); if (aStart < 0 || aEnd < 0) { at = hit + 1; continue; }
    const open = html.slice(aStart, html.indexOf('>', aStart) + 1);
    const src = '<source src="/audio/calls/' + c.id + '.m4a?v=' + v.m4a + '" type="audio/mp4"><source src="/audio/calls/' + c.id + '.mp3?v=' + v.mp3 + '" type="audio/mpeg">';
    let from = aStart, head = '';
    const box = html.lastIndexOf('<div class="cp', aStart), bs = box < 0 ? -1 : html.lastIndexOf(' data-call ', aStart);
    if (bs > 0) {
      const b0 = html.lastIndexOf('<div class="cp', bs); let part = html.slice(b0, aStart);
      if (part.indexOf('</audio>') < 0 && part.indexOf('</section>') < 0) {
        const put = (a, z, val) => { const i = part.indexOf(a); if (i < 0) return; const j = part.indexOf(z, i + a.length); if (j > 0) part = part.slice(0, i + a.length) + val + part.slice(j); };
        put('data-len="', '"', String(Math.round(c.secs * 1000) / 1000)); put('aria-valuemax="', '"', String(Math.round(c.secs))); put('<span class="cp-time">', '</span>', '0:00 / ' + mmss(c.secs));
        if (c.title) { const t = c.title.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); put('<div class="cp-t"><span>', '</span>', t); put('class="cp-b" aria-label="', '"', 'Play: ' + t); put('tabindex="0" aria-label="', '"', 'Position in: ' + t); }
        from = b0; head = part;
      }
    }
    const next = html.slice(0, from) + head + open + src; html = next + html.slice(aEnd); at = next.length; n++;
  }
  return { html, n };
}

// The two halves of one manifest. Calls: a list, or { id: {…} }. Films: { slot: {…} }, or a list whose rows name their slot.
// A studio name such as "concierge-ava-booked-28s" counts as the slot it names.
const slotOf = k => { k = String(k || ''); const h = SLOTS.includes(k) ? null : /(?:^|[-_])(ava|aic|ai100x)[-_](booked|unbooked)(?:[-_]|$)/i.exec(k); return h ? (h[1] + '_' + h[2]).toLowerCase() : k; };
export function halves(m) {
  const obj = x => x && typeof x === 'object' && !Array.isArray(x) ? x : null, o = obj(m) || {}, c = Array.isArray(m) ? m : o.calls || o.recordings || o.items || [], f = o.films || o.slots || o;
  const calls = (Array.isArray(c) ? c : Object.entries(obj(c) || {}).map(([id, r]) => ({ id, ...obj(r) }))).filter(obj);
  const rows = Array.isArray(f) ? f.filter(obj).map(r => [slotOf(r.slot || r.key || r.id), r]) : Object.entries(obj(f) || {}).filter(([k, r]) => obj(r) && (o.films || o.slots || SLOTS.includes(k))).map(([k, r]) => [slotOf(k), r]);
  return { calls, films: rows.filter(([k]) => SLOTS.includes(k)), strays: rows.filter(([k]) => !SLOTS.includes(k)).map(([k]) => k || '(no slot)') };
}

function findManifest(dir, names) {
  const list = []; const walk = (d, k) => { for (const e of readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) { if (k < 2) walk(f, k + 1); } else list.push(f); } }; walk(dir, 0);
  for (const re of names) { const hit = list.filter(f => re.test(path.basename(f))).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0]; if (hit) return hit; }
  return '';
}

export function main(argv) {
  const val = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : ''; }, write = argv.includes('--write'), noProbe = argv.includes('--no-probe'), only = argv.includes('--only') ? String(val('--only')) : '';
  const root = path.resolve(val('--root') || path.join(path.dirname(fileURLToPath(import.meta.url)), '..')), drop = val('--from');
  const aic = path.resolve(val('--aic') || path.join(root, '..', 'aichauffeur')); const out = [], bad = [], say = s => { out.push(s); console.log(s); }, no = s => { bad.push(s); console.log('FAIL  ' + s); };
  if (!drop || !existsSync(drop) || (argv.includes('--only') && !/^(calls|films)$/.test(only))) { console.error('usage: node tools/wire-v5-audio-and-concierge.mjs --from <drop folder> [--aic <aichauffeur clone>] [--only calls|films] [--write] [--no-probe]'); return 2; }
  const canProbe = have('ffprobe') && have('ffmpeg');
  if (!canProbe && !noProbe) { console.error('ffprobe and ffmpeg are needed for the loudness, codec and tag checks. Run it where they are installed, or add --no-probe to skip those three checks.'); return 3; }
  if (!canProbe) say('NOTE  loudness, codec and tag checks skipped (--no-probe)');
  const read = f => JSON.parse(readFileSync(f, 'utf8').replace(/^\uFEFF/, ''));
  const mA = findManifest(drop, [/^audio-manifest-v5-2027\.json$/i, /^audio-manifest.*\.json$/i, /^calls\.json$/i]), mF = findManifest(drop, [/^explainer-handoff-v10\.json$/i, /^explainer-handoff.*\.json$/i]);
  if (!mA && !mF) { console.error('No manifest in ' + drop + '. Looked for audio-manifest*.json, calls.json and explainer-handoff*.json.'); return 2; }
  const jobs = [], edits = new Map(), load = f => edits.get(f) ?? readFileSync(f, 'utf8');
  const siteDir = s => s === 'aic' ? aic : s === 'ai100x' ? path.join(root, 'ai100x') : root;
  const checkSha = (name, f, want) => { const got = sha(f); if (want && String(want).toLowerCase() !== got) no(name + ': the sha256 does not match the manifest'); return got; };
  const words = (name, t) => { if (BLACKBOX.test(String(t || ''))) no(name + ': the words name a tool we keep private'); };

  // Each file is read for both halves, once, from its own folder.
  const parts = [...new Set([mA, mF].filter(Boolean))].map(f => ({ f, base: path.dirname(f), ...halves(read(f)) })), seen = new Map();
  // The same item in two files: true = skip the copy, false = first time seen. Two versions, in the bytes or in the details, are a failed check.
  const twice = (name, files, details) => {
    const now = { files: files.map(f => existsSync(f) ? sha(f) : f).join(' '), ...details }, was = seen.get(name); if (!was) { seen.set(name, now); return false; }
    const off = Object.keys(now).filter(k => now[k] !== was[k]); if (off.length) no(name + ': named in two files, and they are not the same (' + off.join(', ') + ')'); return true; };
  const text = t => String(t || '').replace(/\s+/g, ' ').trim();
  // The checksums a manifest expects, by key. One it leaves out counts as the file's own, so only a different one is a conflict.
  const sums = (S, files) => Object.entries(files).filter(([, f]) => f).map(([k, f]) => k + ':' + String(S[k] || (existsSync(f) ? sha(f) : '')).toLowerCase()).join(' ');
  for (const p of parts) if (p.strays.length) say('NOTE  ' + path.basename(p.f) + ': left out, not a closer film: ' + p.strays.join(', ') + '. Slot keys: ' + SLOTS.join(', '));
  if (only) say('NOTE  --only ' + only + ': the ' + (only === 'calls' ? 'films' : 'calls') + ' are left out on purpose');
  if (!parts.some(p => p.calls.length || p.films.length)) no('no calls and no films in ' + parts.map(p => path.basename(p.f)).join(' and '));

  if (only !== 'films') for (const { f: from, base, calls } of parts) {
    if (!calls.length) continue; say('calls  ' + from + ' · ' + calls.length);
    for (const raw of calls) {
      const id = String(raw.id || raw.slug || ''), site = String(raw.site || raw.brand || '').toLowerCase().replace(/^aichauffeur.*/, 'aic').replace(/^aivoiceagency.*/, 'ava').replace(/^ai100x.*/, 'ai100x'), fl = raw.files || raw, name = 'call ' + (id || '(no id)'), b0 = bad.length;
      if (!/^[a-z0-9][a-z0-9-]{2,60}$/i.test(id)) { no(name + ': the id needs letters, digits and dashes'); continue; }
      if (!PAGES[site]) { no(name + ': site must be ava, aic or ai100x'); continue; }
      if (!fl.m4a || !fl.mp3) { no(name + ': needs both an .m4a and an .mp3'); continue; }
      const A = path.resolve(base, fl.m4a), M = path.resolve(base, fl.mp3); if (!existsSync(A) || !existsSync(M)) { no(name + ': file not found'); continue; } const S = raw.sha256 || {}; if (twice(name, [A, M], { site, replaces: String(raw.replaces || ''), title: text(raw.title), sha256: sums(S, { m4a: A, mp3: M }) })) continue;
      const ha = checkSha(name + ' m4a', A, S.m4a), hm = checkSha(name + ' mp3', M, S.mp3), info = mp4Info(A); let secs = info.secs;
      if (!info.ok) no(name + ': the .m4a is not a real m4a file'); if (info.ok && !info.front) no(name + ': the .m4a index sits at the end, so it loads slowly');
      if (canProbe) {
        const pa = probe(A), pm = probe(M), l = loud(A);
        if (!pa || !pm) { no(name + ': a file does not open'); continue; }
        if (pa.audio !== 'aac') no(name + ': the .m4a holds ' + (pa.audio || 'no sound') + ', not AAC'); if (pm.audio !== 'mp3') no(name + ': the .mp3 holds ' + (pm.audio || 'no sound'));
        const extra = [...new Set([...pa.extra, ...pm.extra])]; if (extra.length) no(name + ': leftover tags: ' + extra.join(', '));
        if (Math.abs(pa.secs - pm.secs) > 1) no(name + ': the two files differ in length'); if (!(Math.abs(l.lufs + 14) <= 0.7)) no(name + ': loudness is ' + l.lufs + ' LUFS, not -14'); if (!(l.peak <= -1.5)) no(name + ': true peak is ' + l.peak + ' dBTP, above -1.5');
        secs = pa.secs || secs;
      }
      if (!(secs > 3)) no(name + ': no usable length'); if (raw.duration_s && Math.abs(Number(raw.duration_s) - secs) > 1) no(name + ': the manifest length does not match the file'); words(name, raw.title);
      const dir = path.join(siteDir(site), 'audio', 'calls'); jobs.push([A, path.join(dir, id + '.m4a')], [M, path.join(dir, id + '.mp3')]);
      const old = String(raw.replaces || ''), v = { m4a: ha.slice(0, 8), mp3: hm.slice(0, 8) }; let n = 0;
      if (old) for (const rel of PAGES[site]) { const f = path.join(site === 'aic' ? aic : root, rel); if (!existsSync(f)) continue; const c = { id, secs, title: String(raw.title || '') }; let r = swapCall(load(f), old, c, v); if (!r.n) r = swapCall(load(f), id, c, v); if (r.n) { edits.set(f, r.html); n += r.n; } }
      if (old && !n) no(name + ': no page plays "' + old + '" today'); say((bad.length > b0 ? 'NOT OK ' : 'ok     ') + name + ' · ' + site + ' · ' + mmss(secs) + (old ? ' · takes over ' + old + ' in ' + n + ' place(s)' : ' · file only, no "replaces" given'));
    }
  }
  if (only !== 'calls') for (const { f: from, base, films } of parts) {
    if (!films.length) continue;
    const exp = path.join(root, 'assets/video/explainer.json'), E0 = JSON.parse(readFileSync(exp, 'utf8')), E = JSON.parse(load(exp)), dir = path.join(root, 'assets', 'video', 'closer'), KEYS = ['mp4', 'poster', 'vtt', 'mp4Wide', 'posterWide', 'vttWide']; let n = 0; say('films  ' + from + ' · ' + films.length);
    const at = u => path.resolve(base, path.basename(String(u)) === String(u) ? u : existsSync(path.resolve(base, String(u))) ? u : path.basename(String(u)));
    for (const [key, s] of films) {
      if (!s.mp4) { if (s.mp4Wide) no('film ' + key + ': a wide film needs the phone film too'); continue; } const name = 'film ' + key, set = {}, S = s.sha256 || {}, b0 = bad.length, F = Object.fromEntries(KEYS.map(k => [k, s[k] ? at(s[k]) : ''])), old = E0[key] || {}, both = s.both ?? old.both;
      // What the page would show or do with this entry, read against the slot as it was before this run.
      if (twice(name, Object.values(F), { both: both === true, title: text(s.title || old.title), description: text(s.description || old.description), note: text(s.note || 'Made with AI.'), captions: String(s.captions || old.captions || ''), sha256: sums(S, F) })) continue;
      for (const k of KEYS) {
        set[k] = ''; if (!s[k]) continue; const f = at(s[k]);
        if (!existsSync(f)) { no(name + ': ' + k + ' file not found'); continue; } const h = checkSha(name + ' ' + k, f, S[k]), ext = path.extname(f).toLowerCase();
        if (/^mp4/.test(k)) { const i = mp4Info(f); if (ext !== '.mp4' || !i.ok) no(name + ': ' + k + ' is not a real .mp4'); else if (!i.front) no(name + ': ' + k + ' index sits at the end, so it loads slowly');
          if (canProbe) { const p = probe(f), l = loud(f); if (!p || p.extra.length) no(name + ': leftover tags: ' + (p ? p.extra.join(', ') : 'does not open')); if (!(Math.abs(l.lufs + 14) <= 0.7)) no(name + ': loudness is ' + l.lufs + ' LUFS, not -14'); if (!(l.peak <= -1.5)) no(name + ': true peak is ' + l.peak + ' dBTP, above -1.5'); } }
        if (/^vtt/.test(k)) { const t = readFileSync(f, 'utf8').replace(/^\uFEFF/, ''); if (!t.startsWith('WEBVTT')) no(name + ': the captions file does not start with WEBVTT'); words(name + ' captions', t); }
        if (/^poster/.test(k) && !/^\.(jpe?g|png|webp)$/.test(ext)) no(name + ': the poster must be a picture');
        const file = key + (/Wide$/.test(k) ? '-16x9' : '-9x16') + '-' + h.slice(0, 8) + ext; jobs.push([f, path.join(dir, file)]); set[k] = '/assets/video/closer/' + file;
      }
      words(name, [s.title, s.description, s.note].join(' ')); if (!s.vtt && s.captions !== 'in-picture') no(name + ': no captions'); if (s.mp4Wide && !s.vttWide && s.captions !== 'in-picture') no(name + ': no captions for the wide film');
      const now = E[key] || {}; E[key] = { ...now, ...set, approved: false, title: s.title || now.title || '', description: s.description || now.description || '', note: s.note || 'Made with AI.', duration: s.duration || '', uploadDate: s.uploadDate || '', ...(s.captions ? { captions: s.captions } : {}), ...(typeof (s.both ?? now.both) === 'boolean' ? { both: s.both ?? now.both } : {}) }; n++;
      say((bad.length > b0 ? 'NOT OK ' : 'ok     ') + name + ' · switched off · see it at ?video=preview' + (/_booked$/.test(key) ? '&booked=1' : ''));
    }
    if (n) edits.set(exp, JSON.stringify(E, null, 1) + '\n'); else if (!films.some(([k]) => seen.has('film ' + k))) say('NOTE  no closer slot is filled in this file. Slot keys: ' + SLOTS.join(', '));
  }
  for (const [f, t] of edits) if (f.endsWith('.html') && /<video[\s>]/i.test(t)) no(path.relative(root, f) + ': has a video element');
  say(''); say('files to copy: ' + jobs.length + ' · pages and lists to edit: ' + edits.size + ' · failed checks: ' + bad.length);
  if (bad.length) { say(write ? 'Nothing was written. Fix the lines above first.' : 'Dry run. Fix the lines above first.'); return 1; }
  if (!write) { say('Dry run. Add --write to land it.'); return 0; }
  for (const [a, b] of jobs) { mkdirSync(path.dirname(b), { recursive: true }); copyFileSync(a, b); if (sha(a) !== sha(b)) { console.error('copy check failed: ' + b); return 1; } }
  for (const [f, t] of edits) writeFileSync(f, t);
  say('Written. Films stay switched off ("approved": false). Next: node tools/box008-live-gate.mjs on the local clones, then the usual gates.'); return 0;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main(process.argv.slice(2)));
