// node run-v12.js <in.html> <out.html> · runs Page Bands v12 on a saved Page Fix v9 output and syntax-checks every inline script
const fs = require('fs');
const [inp, out] = process.argv.slice(2);
const code = fs.readFileSync(__dirname + '/page-bands-v12.js', 'utf8');
const $input = { first: () => ({ json: { page: fs.readFileSync(inp, 'utf8') } }) };
const page = new Function('$input', code)($input)[0].json.page;
let n = 0;
for (const part of page.split('<script').slice(1)) {
  const head = part.slice(0, part.indexOf('>')); const body = part.slice(part.indexOf('>') + 1, part.indexOf('</script>'));
  if (/application\/(ld\+)?json/.test(head)) { JSON.parse(body); n++; continue; }
  if (/\ssrc=/.test(head) || !body.trim()) continue;
  new Function(body); n++;
}
fs.writeFileSync(out, page);
console.log('ok', page.length, 'inline scripts checked', n);
