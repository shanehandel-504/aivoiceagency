// node tools/google-counter-race.mjs · 8 separate server processes race for the same day of Google units (Dec 22 2026)
// One stand-in store runs on 127.0.0.1. Each child process loads the real api/_maps/counter.js and asks as fast as it can.
// No outside network, no Google call, $0. Pass = the units handed out never pass the room, and every unit handed out is
// in the store. The control run removes the version-tag condition from every write: it must over-count, or this test is blind.
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url), HERE = fileURLToPath(import.meta.url), ROOT = path.resolve(path.dirname(HERE), '..');
const C = require(path.join(ROOT, 'api', '_maps', 'counter.js'));
const { standIn, TOKEN, READ_HOST } = require('./store-stand-in.js');
const NOW = Date.UTC(2026, 11, 22, 20), DAY = '2026-12-22', SERVERS = 8;
const CAPS = { q: { routes: 300, validate: 160, traffic: 150 }, t: { places: 250, matrix: 45, solar: 150, suggest: 300 } };

if (process.argv[2] === 'child') {
  const [, , , port, strip] = process.argv, given = {};
  process.env.BLOB_READ_WRITE_TOKEN = TOKEN;
  const f = (url, init) => {
    const h = Object.assign({}, init && init.headers); if (strip === '1') delete h['x-if-match'];
    return fetch('http://127.0.0.1:' + port + '/', Object.assign({}, init, { method: 'POST', body: JSON.stringify({ url: String(url), method: (init && init.method) || 'GET', headers: h, body: (init && init.body) || '' }), headers: { 'content-type': 'application/json' } }));
  };
  const t0 = performance.now(), now = () => NOW + (performance.now() - t0);
  const q = C.create('q', CAPS.q, { fetch: f, now }), t = C.create('t', CAPS.t, { fetch: f, now });
  const add = (k, n) => { given[k] = (given[k] || 0) + n; };
  for (let i = 0; i < 220; i++) {
    const [a, b, c] = await Promise.all([q.take({ routes: 1, validate: 1 }), t.take({ matrix: i % 2 ? 7 : 4 }), t.take({ places: 1 })]);
    if (a) { add('q.routes', 1); add('q.validate', 1); } if (b) add('t.matrix', i % 2 ? 7 : 4); if (c) add('t.places', 1);
    if (i % 10 === 0) await new Promise((r) => setTimeout(r, 5 + Math.random() * 25));
  }
  process.stdout.write(JSON.stringify(given)); process.exit(0);
}

async function race(strip) {
  const S = standIn({ delay: () => Math.random() * 8 });
  S.seed({ v: 1, id: 'seeded', from: '2026-11-30', month: DAY.slice(0, 7), day: DAY, seq: 0, used: {}, today: {}, proof: DAY });
  const srv = createServer(async (req, res) => {
    let s = ''; for await (const c of req) s += c; const m = JSON.parse(s);
    const r = await S.fetch(m.url, { method: m.method, headers: m.headers, body: m.body });
    res.writeHead(r.status, r.headers.get('etag') ? { etag: r.headers.get('etag') } : {}); res.end(await r.text());
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const outs = await Promise.all(Array.from({ length: SERVERS }, () => new Promise((resolve, reject) => {
    const p = spawn(process.execPath, [HERE, 'child', String(srv.address().port), strip ? '1' : '0'], { stdio: ['ignore', 'pipe', 'inherit'], env: { PATH: process.env.PATH } });
    let o = ''; p.stdout.on('data', (d) => { o += d; }); p.on('close', (code) => (code === 0 ? resolve(JSON.parse(o)) : reject(new Error('child ' + code))));
  })));
  srv.close();
  const given = {}; outs.forEach((o) => Object.keys(o).forEach((k) => { given[k] = (given[k] || 0) + o[k]; }));
  return { given, today: S.doc().today, refused: S.log.refused, writes: S.log.writes, read: READ_HOST };
}

let fail = 0; const check = (n, ok, d) => { if (!ok) fail++; process.stdout.write((ok ? 'PASS  ' : 'FAIL  ') + n + (ok ? '' : '  ->  ' + JSON.stringify(d)) + '\n'); };
const ROOM = { 'q.routes': 300, 'q.validate': 160, 't.matrix': 45, 't.places': 250 };
for (let round = 1; round <= 3; round++) {
  const r = await race(false);
  const over = Object.keys(ROOM).filter((k) => (r.given[k] || 0) > ROOM[k] || (r.today[k] || 0) > ROOM[k] || (r.given[k] || 0) > (r.today[k] || 0));
  check('round ' + round + ' · 8 processes · address checks ' + r.given['q.validate'] + ' of 160, matrix ' + r.given['t.matrix'] + ' of 45, places ' + r.given['t.places'] + ' of 250 · 0 over (' + r.refused + ' racing writes refused, ' + r.writes + ' writes)', over.length === 0, { over, r });
  // Refused writes are metered too, so in a full-tilt race the typing relay can reach its write share (112) before its 250 places. That is the safe side.
  check('round ' + round + ' · the race was real: 40 or more refused writes, matrix used up, and the other rooms well used', r.refused >= 40 && r.given['q.validate'] >= 100 && r.given['t.matrix'] >= 38 && r.given['t.places'] >= 60, r);
}
const bad = await race(true);
const over = Object.keys(ROOM).filter((k) => (bad.given[k] || 0) > (bad.today[k] || 0) || (bad.given[k] || 0) > ROOM[k]);
check('control · the same race with the version-tag condition removed does over-count, so this test can see one', over.length > 0, bad);
process.stdout.write('\n' + (fail ? 'RESULT  ' + fail + ' FAILED' : 'RESULT  all checks passed · no outside network · $0') + '\n');
process.exit(fail ? 1 : 0);
