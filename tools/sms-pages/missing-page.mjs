// node tools/sms-pages/missing-page.mjs <outDir> · the page a caller sees when a texted link has no saved call: one brand, a booking button, a call button.
// Writes missing.ava.txt (an n8n expression that picks AVA or AI100X) and missing.aic.txt for the "Respond Not Found" node.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const B = {
  ava: { name: 'AI VOICE AGENCY', host: 'https://aivoiceagency.ai', line: '(414) 240-8930', tel: '+14142408930', book: 'https://aivoiceagency.ai/book?brand=ava', bg: '#F7F8FA', ink: '#0A0A0F', soft: '#343B4A', btn: '#C81E1E', word: '#FFFFFF', edge: '#0A0A0F' },
  ai100x: { name: 'AI100X', host: 'https://ai100x.ai', line: '(414) 240-8930', tel: '+14142408930', book: 'https://ai100x.ai/book?brand=ai100x', bg: '#F5F7FB', ink: '#0B1020', soft: '#33405C', btn: '#0043D1', word: '#FFFFFF', edge: '#0B1020' },
  aic: { name: 'AI CHAUFFEUR', host: 'https://aichauffeur.ai', line: '(414) 775-0019', tel: '+14147750019', book: 'https://aichauffeur.ai/book/?brand=aic', bg: '#0A0D12', ink: '#F2EEE6', soft: '#C9CED8', btn: '#C9933B', word: '#0A0D12', edge: '#C9933B' }
};
export const html = (k) => { const b = B[k], u = b.book + '&utm_source=sms&utm_medium=post_call&utm_campaign=box008';
  const btn = 'display:block;box-sizing:border-box;width:100%;min-height:52px;line-height:24px;padding:12px 18px;border-radius:999px;border:2px solid ' + b.edge + ';font-weight:700;font-size:17px;text-align:center;text-decoration:none;margin:0 0 12px;';
  return '<!DOCTYPE html><html lang="en" style="background:' + b.bg + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>' + b.name + '</title></head>'
    + '<body style="margin:0;background:' + b.bg + ';color:' + b.ink + ';font-family:Geist,-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif;">'
    + '<div style="padding:18px 20px;border-bottom:2px solid ' + b.edge + ';"><a href="' + b.host + '/" style="color:' + b.ink + ';text-decoration:none;font-weight:800;letter-spacing:.04em;font-size:15px;">' + b.name + '</a></div>'
    + '<main style="max-width:460px;margin:0 auto;padding:36px 20px 48px;"><h1 style="font-size:30px;line-height:1.12;margin:0 0 14px;">Let\u2019s Find Your Call.</h1>'
    + '<p style="font-size:17px;line-height:1.5;margin:0 0 24px;color:' + b.soft + ';">This link has no call saved to it yet. Book a time or call us now. We help you right away.</p>'
    + '<a href="' + u + '" style="' + btn + 'background:' + b.btn + ';color:' + b.word + ';">Book Your 20-Minute Discovery Call</a>'
    + '<a href="tel:' + b.tel + '" style="' + btn + 'color:' + b.ink + ';">Call Live \u2014 ' + b.line + '</a>'
    + '<p style="font-size:15px;line-height:1.5;margin:20px 0 0;color:' + b.soft + ';"><strong style="color:' + b.ink + '">$497/month + talk time</strong> \u00b7 100% Done-For-You \u00b7 Month to month \u00b7 Keep your existing phone number</p></main></body></html>'; };
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = process.argv[2]; if (!out) { console.log('usage: missing-page.mjs <outDir>'); process.exit(1); } fs.mkdirSync(out, { recursive: true });
  for (const k in B) if (/\{\{|\}\}|`/.test(html(k))) throw new Error('would break the expression: ' + k);
  const q = (h) => JSON.stringify(h).split('<').join('\\u003c');
  const ava = "={{ String(($('Call Webhook').first().json.query || {}).brand || '').toLowerCase() === 'ai100x' ? " + q(html('ai100x')) + ' : ' + q(html('ava')) + ' }}';
  const run = (brand) => new Function('$', 'return ' + ava.slice(3, -2))(() => ({ first: () => ({ json: { query: brand ? { brand } : {} } }) }));
  if (run('ai100x') !== html('ai100x') || run('') !== html('ava')) throw new Error('the expression does not read back');
  fs.writeFileSync(path.join(out, 'missing.ava.txt'), ava); fs.writeFileSync(path.join(out, 'missing.aic.txt'), html('aic')); for (const k in B) fs.writeFileSync(path.join(out, 'missing-' + k + '.html'), html(k)); console.log('missing pages written: ' + Object.keys(B).join(', '));
}
