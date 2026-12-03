// render.js — fills template.html with a data block. Plain JavaScript, no packages.
// Local:  node render.js template.html sample-data.json out.html
// n8n:    paste fill() into a Code node; pass the template text and the data object.
//
// Tags: {{key}} (safe text) · {{#key}}...{{/key}} (repeat for a list, show if set)
//       {{^key}}...{{/key}} (show when empty) · dotted keys like {{money_move.text}}.

function fill(tpl, data) {
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const look = (stack, key) => {
    for (let i = stack.length - 1; i >= 0; i--) {
      let v = stack[i], ok = true;
      for (const p of key.split('.')) {
        if (v != null && typeof v === 'object' && p in v) v = v[p]; else { ok = false; break; }
      }
      if (ok) return v;
    }
    return undefined;
  };
  const empty = v => v == null || v === false || v === '' || (Array.isArray(v) && v.length === 0);
  const run = (t, stack) => {
    const re = /\{\{([#^])\s*([\w.]+)\s*\}\}([\s\S]*?)\{\{\/\s*\2\s*\}\}/;
    let m;
    while ((m = re.exec(t))) {
      const [all, kind, key, inner] = m;
      const v = look(stack, key);
      let out = '';
      if (kind === '^') out = empty(v) ? run(inner, stack) : '';
      else if (Array.isArray(v)) out = v.map(item => run(inner, stack.concat([item]))).join('');
      else if (!empty(v)) out = run(inner, typeof v === 'object' ? stack.concat([v]) : stack);
      t = t.slice(0, m.index) + out + t.slice(m.index + all.length);
    }
    return t.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, k) => {
      const v = look(stack, k);
      return v == null ? '' : esc(v);
    });
  };
  return run(tpl, [data]);
}

if (typeof module !== 'undefined') module.exports = { fill };

if (typeof require !== 'undefined' && require.main === module) {
  const fs = require('fs');
  const [, , tplPath, dataPath, outPath] = process.argv;
  const html = fill(fs.readFileSync(tplPath, 'utf8'), JSON.parse(fs.readFileSync(dataPath, 'utf8')));
  fs.writeFileSync(outPath, html);
  const left = html.match(/\{\{[^}]*\}\}/g);
  console.log('bytes', Buffer.byteLength(html), left ? 'UNFILLED: ' + left.join(' ') : 'all tags filled');
}
