#!/usr/bin/env node
// tools/indexnow-ledger.mjs · Dec 27 2026 · the record of what IndexNow was last sent. Same file in the aivoiceagency and aichauffeur repos.
// Why: the nightly diff-only send had no baseline, so a blank record could send every address again. The ledger holds, for each sitemap
// address, the <lastmod> and the content hash (the git blob id of the page file) that IndexNow last got, plus the main commit it was sent from.
// It sends nothing and reads no network. scripts/post-go-index-sync.mjs still does the sending.
//
//   node tools/indexnow-ledger.mjs --seed <main sha>      write the ledger from that commit (use right after a send from that commit)
//   node tools/indexnow-ledger.mjs --diff [--head <sha>]   list the addresses a diff-only send would carry now (default HEAD); writes nothing
//   node tools/indexnow-ledger.mjs --check                 exit 1 when the ledger is missing, blank or not valid
//   --json   print the result as JSON
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILE = path.join(ROOT, 'tools', 'indexnow-ledger.json');
const SITES = [['aivoiceagency.ai', 'sitemap.xml', ''], ['ai100x.ai', 'ai100x/sitemap.xml', 'ai100x/'], ['aichauffeur.ai', 'sitemap.xml', '']];
const git = a => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'] });
const show = (sha, f) => { try { return git(['show', sha + ':' + f]); } catch { return ''; } };

export function entries(xml) {
  const out = [];
  for (const m of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const loc = (m[1].match(/<loc>\s*([^<\s]+)\s*<\/loc>/) || [])[1], lastmod = (m[1].match(/<lastmod>\s*([^<\s]+)\s*<\/lastmod>/) || [])[1] || '';
    if (loc) out.push({ loc, lastmod });
  }
  return out;
}
// the page file behind an address: /x/ is x/index.html, /x is x.html or x/index.html
export function candidates(loc, host, prefix) {
  const p = decodeURIComponent(loc.replace('https://' + host, '').replace(/[?#].*$/, '')).replace(/^\//, '');
  if (!p) return [prefix + 'index.html'];
  if (p.endsWith('/')) return [prefix + p + 'index.html'];
  return /\.[a-z0-9]+$/i.test(p) ? [prefix + p] : [prefix + p + '.html', prefix + p + '/index.html'];
}
export function snapshot(sha) {
  const blobs = new Map(git(['ls-tree', '-r', sha]).split('\n').filter(Boolean).map(l => { const [meta, f] = l.split('\t'); return [f, meta.split(' ')[2]]; }));
  const urls = {};
  for (const [host, map, prefix] of SITES) {
    const xml = show(sha, map); if (!xml.includes('https://' + host + '/')) continue;
    for (const e of entries(xml)) { const f = candidates(e.loc, host, prefix).find(c => blobs.has(c)); urls[e.loc] = { lastmod: e.lastmod, hash: f ? blobs.get(f) : null }; }
  }
  return urls;
}
// An address goes in the next send when it is new or its <lastmod> moved. A new cache token with the same date is not a send.
export function diff(ledger, now) {
  return Object.keys(now).filter(u => !ledger.urls[u] || ledger.urls[u].lastmod !== now[u].lastmod).sort();
}
const valid = l => l && /^[0-9a-f]{40}$/.test(l.last_main_sha_sent || '') && l.urls && Object.keys(l.urls).length > 0;

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), val = k => { const i = a.indexOf(k); return i > -1 ? a[i + 1] : ''; }, asJson = a.includes('--json');
  const read = () => { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return null; } };
  if (a.includes('--seed')) {
    const sha = git(['rev-parse', val('--seed') + '^{commit}']).trim(), urls = snapshot(sha);
    if (!Object.keys(urls).length) { console.error('STOP: no sitemap address found at ' + sha); process.exit(1); }
    const l = { note: 'What IndexNow was last sent. Written by tools/indexnow-ledger.mjs --seed. Do not edit by hand.', last_main_sha_sent: sha, sent_on: val('--date') || new Date().toISOString().slice(0, 10), count: Object.keys(urls).length, urls };
    fs.writeFileSync(FILE, JSON.stringify(l, null, 1) + '\n');
    console.log(asJson ? JSON.stringify({ sha, count: l.count }) : `LEDGER written · ${l.count} addresses · sent from ${sha.slice(0, 8)}`);
  } else if (a.includes('--diff')) {
    const l = read(); if (!valid(l)) { console.error('STOP: the ledger is missing or blank. Send nothing. Seed it first.'); process.exit(1); }
    const list = diff(l, snapshot(git(['rev-parse', (val('--head') || 'HEAD') + '^{commit}']).trim()));
    console.log(asJson ? JSON.stringify({ since: l.last_main_sha_sent, send: list }) : [`DIFF since ${l.last_main_sha_sent.slice(0, 8)} · ${list.length} address(es) to send`, ...list].join('\n'));
  } else if (a.includes('--check')) {
    const l = read(), ok = valid(l);
    console.log(ok ? `LEDGER OK · ${Object.keys(l.urls).length} addresses · sent from ${l.last_main_sha_sent.slice(0, 8)} on ${l.sent_on}` : 'LEDGER BLANK'); process.exit(ok ? 0 : 1);
  } else { console.error('usage: node tools/indexnow-ledger.mjs --seed <main sha> | --diff [--head <sha>] | --check   [--json]'); process.exit(2); }
}
