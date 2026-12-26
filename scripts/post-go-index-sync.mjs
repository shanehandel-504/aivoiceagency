#!/usr/bin/env node
// ============================================================================
// post-go-index-sync.mjs · the three steps that follow a merge to main (v11.1, Dec 25 2026)
// ----------------------------------------------------------------------------
// Same file in the aivoiceagency and aichauffeur repos. Run it from the repo root, on main, right after the squash-merge.
//
//   1. Sitemap dates. The commit hook (scripts/stamp-sitemap.mjs --hook) already moved <lastmod> on the pages whose
//      words changed, and only on those. This script checks that and stops when a date is out of step.
//   2. IndexNow. It sends only the addresses whose <lastmod> moved (or that are new) between --base and --head.
//      A page with a new cache token and the same words is not sent.
//   3. Search Console. Google is not part of IndexNow, so the same list is written into the morning queue file for the
//      8:45 AM CT Request Indexing run (--queue). Nothing here signs in to Search Console.
//
//   node scripts/post-go-index-sync.mjs --base <main sha before the merge>              dry run: prints the list, sends nothing
//   node scripts/post-go-index-sync.mjs --base <sha> --send                             sends the list to IndexNow
//   node scripts/post-go-index-sync.mjs --base <sha> --queue tools/gsc-priority-queue-2026-12-26.json
//                                                                                        also writes the list into that file ("changed_on_merge")
//   --head <sha>   default HEAD        --json   print the list as JSON and nothing else
//
// EXIT CODES  0 = done · 1 = a sitemap date is out of step, or IndexNow turned a host down · 2 = bad arguments
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const val = k => { const i = args.indexOf(k); return i > -1 ? args[i + 1] : ''; };
const BASE = val('--base'), HEAD = val('--head') || 'HEAD', SEND = args.includes('--send'), JSON_ONLY = args.includes('--json'), QUEUE = val('--queue');
const say = (...a) => { if (!JSON_ONLY) console.log(...a); };
if (!/^[0-9a-f]{7,40}$/.test(BASE) || !/^(HEAD|[0-9a-f]{7,40})$/.test(HEAD)) { console.error('usage: node scripts/post-go-index-sync.mjs --base <sha> [--head <sha>] [--send] [--queue <file>] [--json]'); process.exit(2); }

// every sitemap this repo serves: [host, file]
const SITES = [['aivoiceagency.ai', 'sitemap.xml'], ['ai100x.ai', 'ai100x/sitemap.xml'], ['aichauffeur.ai', 'sitemap.xml']]
  .filter(([host, f]) => fs.existsSync(path.join(ROOT, f)) && fs.readFileSync(path.join(ROOT, f), 'utf8').includes('https://' + host + '/'));

const git = a => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });
export function dates(xml) {
  const out = new Map();
  for (const m of String(xml).matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const loc = (m[1].match(/<loc>\s*([^<\s]+)\s*<\/loc>/) || [])[1], mod = (m[1].match(/<lastmod>\s*([^<\s]+)\s*<\/lastmod>/) || [])[1] || '';
    if (loc) out.set(loc, mod);
  }
  return out;
}
export function moved(before, after) { return [...after].filter(([loc, mod]) => before.get(loc) !== mod).map(([loc]) => loc); }

function main() {
  // 1 · the dates
  const chk = spawnSync(process.execPath, ['scripts/stamp-sitemap.mjs', '--check'], { cwd: ROOT, encoding: 'utf8' });
  say((chk.stdout || '').trim().split('\n').slice(-2).join('\n'));
  if (chk.status !== 0) { console.error('A sitemap date is out of step. Run: node scripts/stamp-sitemap.mjs   then commit, then run this again.'); process.exit(1); }

  // 2 · the list
  const list = [];
  for (const [host, file] of SITES) {
    let before = ''; try { before = git(['show', `${BASE}:${file}`]); } catch (e) { before = ''; }
    const after = HEAD === 'HEAD' ? fs.readFileSync(path.join(ROOT, file), 'utf8') : git(['show', `${HEAD}:${file}`]);
    const urls = moved(dates(before), dates(after)).filter(u => u.startsWith('https://' + host + '/'));
    list.push({ host, property: 'sc-domain:' + host, urls });
    say(`${host}: ${urls.length} changed address(es)`); urls.forEach(u => say('  ' + u));
  }
  if (JSON_ONLY) console.log(JSON.stringify(list, null, 2));

  // 3 · IndexNow, one host at a time (it turns down a list that mixes hosts)
  let bad = 0;
  for (const { host, urls } of list) {
    if (!urls.length) continue;
    const a = ['scripts/indexnow-ping.mjs', '--host=' + host, '--urls=' + urls.join(',')].concat(SEND ? [] : ['--dry-run']);
    const r = spawnSync(process.execPath, a, { cwd: ROOT, encoding: 'utf8' });
    say((r.stdout || '').trim().split('\n').slice(-4).join('\n')); if (r.status !== 0) { bad++; console.error((r.stderr || '').trim()); }
  }
  say(SEND ? 'IndexNow: sent.' : 'IndexNow: dry run, nothing sent. Add --send after the merge is live.');

  // 4 · the morning list for Search Console
  if (QUEUE) {
    const f = path.resolve(ROOT, QUEUE), q = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { created: new Date().toISOString().slice(0, 10), queue: [] };
    const have = new Map((q.changed_on_merge || []).map(x => [x.property, new Set(x.urls)]));
    for (const { property, urls } of list) { const s = have.get(property) || new Set(); urls.forEach(u => s.add(u)); have.set(property, s); }
    q.changed_on_merge = [...have].filter(([, s]) => s.size).map(([property, s]) => ({ property, urls: [...s] }));
    q.changed_on_merge_note = 'Written by scripts/post-go-index-sync.mjs: the addresses whose sitemap date moved on the merge. Ask for these after the top ten, never twice.';
    fs.writeFileSync(f, JSON.stringify(q, null, 2) + '\n');
    say('queue file updated: ' + path.relative(ROOT, f));
  }
  process.exit(bad ? 1 : 0);
}
if (import.meta.url === `file://${process.argv[1]}`) main();
