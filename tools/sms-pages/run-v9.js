// node run-v9.js <kind trip|call> <in.html> <out.html> [brand-query]  · runs Page Fix v9 on a saved Page Portal v8 output
const fs = require('fs');
const [kind, inp, out, qb] = process.argv.slice(2);
const code = fs.readFileSync(__dirname + '/page-fix-v9.js', 'utf8').split("'__KIND__'").join("'" + kind + "'");
const rows = { 'Lookup Trip': JSON.parse(process.env.ROW_JSON || '{}'), 'Call Webhook': { query: qb ? { brand: qb } : {}, headers: {} } };
const $ = (n) => ({ first: () => ({ json: rows[n] || {} }) });
const $input = { first: () => ({ json: { page: fs.readFileSync(inp, 'utf8') } }) };
const res = new Function('$input', '$', code)($input, $);
fs.writeFileSync(out, res[0].json.page);
console.log(kind, 'ok', res[0].json.page.length);
