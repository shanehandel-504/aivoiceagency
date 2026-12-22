// box008-contact-sheet.mjs · stitches the six /preview-clean/ full-page captures into one labeled sheet.
// Reads <shotsDir>/<label>-<view>-full.png (written by tools/box008-live-gate.mjs). 3 across, 2 down, dark title bar per tile.
// node box008-contact-sheet.mjs <shotsDir> <view> <outPng> "<sheet title>" [tileWidthPx]
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');

const [shotsDir, view, outPng, title = 'BOX-008 contact sheet', tw = '390'] = process.argv.slice(2);
if (!shotsDir || !view || !outPng) { console.error('usage: node box008-contact-sheet.mjs <shotsDir> <view> <outPng> "<title>" [tileWidthPx]'); process.exit(2); }
const TILES = [
  ['ava-home', 'aivoiceagency.ai/preview-clean/', '#D92D20'], ['aic-home', 'aichauffeur.ai/preview-clean/', '#C9933B'], ['x-home', 'ai100x.ai/preview-clean/', '#2A6DFF'],
  ['ava-call', 'aivoiceagency.ai/preview-clean/your-call/', '#D92D20'], ['aic-trip', 'aichauffeur.ai/preview-clean/trip/', '#C9933B'], ['x-plan', 'ai100x.ai/preview-clean/your-plan/', '#2A6DFF']];
const W = Number(tw) || 390; const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const missing = TILES.filter(([l]) => !fs.existsSync(path.join(shotsDir, `${l}-${view}-full.png`))).map(([l]) => l);
if (missing.length) { console.error('missing captures: ' + missing.join(', ')); process.exit(1); }
const tile = ([label, url, hue]) => `<figure><figcaption><i style="background:${hue}"></i><b>${esc(url)}</b></figcaption><img src="${pathToFileURL(path.resolve(shotsDir, `${label}-${view}-full.png`)).href}" width="${W}" alt="${esc(url)}"></figure>`;
const html = `<!doctype html><meta charset="utf-8"><title>${esc(title)}</title><style>
*{box-sizing:border-box;margin:0}body{background:#0A0D12;color:#F2F4F8;font:600 15px/1.3 system-ui,"Segoe UI",Arial,sans-serif;padding:20px;width:${W * 3 + 20 * 4}px}
h1{font-size:19px;padding:2px 2px 14px;letter-spacing:.01em}h1 span{color:#A8AFBD;font-weight:500}
.row{display:flex;gap:20px;align-items:flex-start;margin-bottom:20px}
figure{width:${W}px;border:2px solid #3A4458;background:#11141C}
figcaption{display:flex;gap:9px;align-items:center;padding:10px 11px;background:#161A24;border-bottom:2px solid #3A4458;font-size:${W < 500 ? 12.5 : 15}px;overflow-wrap:anywhere}
figcaption i{flex:none;width:11px;height:11px;border-radius:50%}img{display:block;width:${W}px;height:auto}
</style><h1>${esc(title)} <span>· six noindex preview pages · full page, drawers shut</span></h1>
<div class="row">${TILES.slice(0, 3).map(tile).join('')}</div><div class="row">${TILES.slice(3).map(tile).join('')}</div>`;
const htmlPath = path.join(shotsDir, `sheet-${view}.html`); fs.writeFileSync(htmlPath, html);
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: W * 3 + 20 * 4, height: 900 }, deviceScaleFactor: 1 });
await p.goto(pathToFileURL(path.resolve(htmlPath)).href, { waitUntil: 'load' });
await p.evaluate(() => Promise.all([...document.images].map(i => i.decode().catch(() => null))));
const size = await p.evaluate(() => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight }));
await p.screenshot({ path: outPng, fullPage: true }); await b.close();
console.log(`sheet ${outPng} ${size.w}x${size.h} ${fs.statSync(outPng).size} bytes`);
