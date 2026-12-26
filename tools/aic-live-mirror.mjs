// Mirror the live aichauffeur.ai files the living-widget sweep needs into a local folder (read-only GETs of our own site).
// node aic-mirror.mjs <outDir> [extraPath ...]
import fs from 'node:fs';
import path from 'node:path';
const ORIGIN = 'https://www.aichauffeur.ai';
const OUT = path.resolve(process.argv[2]);
const seeds = ['/', '/preview-living-widget/', '/preview-living-widget/plan/', '/book', '/terms', '/privacy', '/sms-policy'].concat(process.argv.slice(3));
const EXT = 'html|js|mjs|css|json|svg|png|jpg|jpeg|webp|avif|ico|mp3|m4a|opus|ogg|wav|woff2|woff|txt|xml|vcf|pdf|webmanifest';
const seen = new Set(), queue = [...seeds];
const isText = t => /text|javascript|json|xml|svg/.test(t || '');
function dest(p, type) {
  if (p.endsWith('/')) return path.join(OUT, p, 'index.html');
  if (!/\.[a-z0-9]{2,11}$/i.test(p) && /html/.test(type || '')) return path.join(OUT, p + '.html');
  return path.join(OUT, p);
}
function harvest(text, from) {
  const out = new Set();
  const re = new RegExp(`(?:["'\`(=\\s]|^)((?:\\.{0,2}/)?[A-Za-z0-9_\\-./%]+\\.(?:${EXT}))(?:\\?[^"'\`)\\s]*)?(?=["'\`)\\s>]|$)`, 'g');
  let m; while ((m = re.exec(text))) { const raw = m[1]; if (/^\/\//.test(raw)) continue; try { const u = new URL(raw, ORIGIN + from); if (u.origin === ORIGIN) out.add(u.pathname); } catch (e) {} }
  const re2 = /(?:href|src|action)=["'](\/[^"'#?]*)["']/g;
  while ((m = re2.exec(text))) { if (/^\/(?:_vercel|api)\//.test(m[1]) || m[1].startsWith('//')) continue; if (/\.[a-z0-9]{2,11}$/i.test(m[1])) out.add(m[1]); }
  return out;
}
let ok = 0, miss = 0;
while (queue.length) {
  const p = queue.shift(); if (seen.has(p)) continue; seen.add(p);
  if (/^\/(api|_vercel)\//.test(p) || p.includes('..')) continue;
  let r; try { r = await fetch(ORIGIN + p, { redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0 site-mirror' } }); } catch (e) { miss++; continue; }
  if (!r.ok) { miss++; continue; }
  const type = r.headers.get('content-type') || '', buf = Buffer.from(await r.arrayBuffer());
  const f = dest(p, type); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, buf); ok++;
  if (isText(type) && buf.length < 4e6) { const base = p.endsWith('/') ? p : p.replace(/[^/]*$/, ''); for (const n of harvest(buf.toString('utf8'), base)) if (!seen.has(n)) queue.push(n); }
}
console.log(`mirror: ${ok} files saved, ${miss} misses, into ${OUT}`);
