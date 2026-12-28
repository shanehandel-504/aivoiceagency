// Dec 27 2026: the /hq/ button counter under two servers at once. Before this fix each server read the day file, added its own
// counts and wrote the file back, so the later write wiped the earlier one's counts. The store now refuses a write made from an
// old copy (version mark), the loser reads again, and every batch of counts carries a number so one that landed is never added twice.
// Run: node --test tools/tests/hq-visit-counter-race-1227.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const FILE = require.resolve('../../api/_hq/visits.js');
const server = () => { delete require.cache[FILE]; return require(FILE); };   // a fresh copy = one more server with its own memory

const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1';
const req = () => ({ headers: { 'user-agent': UA, origin: 'https://aivoiceagency.ai' } });
let n = 0; const id = () => 'racevisit' + String(1000 + n++);
const seen = (c) => ({ e: 'seen', c, id: id(), p: '/', h: 'aivoiceagency.ai', r: '', u: {} });
const tel = () => ({ e: 'tel', id: id(), p: '/', h: 'aivoiceagency.ai', r: '', u: {} });
const tick = (ms) => new Promise((r) => setTimeout(r, ms));

// A stand-in for the private file store. It keeps a version mark per file and honors the two write conditions the real one has:
// "only if the file still carries this mark" (x-if-match) and "only if there is no file yet" (x-allow-overwrite 0).
function store() {
  const files = new Map(); let ver = 0;
  const s = { files, puts: 0, refused: 0, beforePut: null, afterPut: null };
  s.fetch = async (url, opt) => {
    opt = opt || {};
    if (opt.method === 'PUT') {
      if (s.beforePut) await s.beforePut();
      const key = new URL(url).searchParams.get('pathname'), h = opt.headers || {}, cur = files.get(key);
      if (h['x-if-match'] && (!cur || cur.etag !== h['x-if-match'])) { s.refused++; return { ok: false, status: 412 }; }
      if (h['x-allow-overwrite'] === '0' && cur) { s.refused++; return { ok: false, status: 409 }; }
      files.set(key, { body: opt.body, etag: '"v' + (++ver) + '"' }); s.puts++;
      if (s.afterPut) { const x = s.afterPut; s.afterPut = null; x(); }
      return { ok: true, status: 200 };
    }
    const key = new URL(url).pathname.replace(/^\//, ''), cur = files.get(key);
    if (!cur) return { ok: false, status: 404 };
    return { ok: true, status: 200, headers: { get: (k) => (k === 'etag' ? 'W/' + cur.etag : '') }, json: async () => JSON.parse(cur.body) };
  };
  s.cta = () => { const k = [...files.keys()][0]; return k ? JSON.parse(files.get(k).body).cta : null; };
  return s;
}
// Holds every write until `count` of them are waiting, so the servers all read the same copy before any one writes.
function together(s, count) {
  let waiting = 0, open; const gate = new Promise((r) => { open = r; });
  s.beforePut = async () => { if (++waiting >= count) open(); await gate; };
}

test('1 · two servers write at the same moment, the file already there: every count lands', async () => {
  process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_teststore_abcdef';
  const s = store(), A = server(), B = server(), C = server();
  await C.record(s.fetch, req(), seen('book'), '9.0.0.1'); await C.record(s.fetch, req(), tel(), '9.0.0.1');   // makes the day file
  assert.deepEqual(s.cta().AVA.call, [0, 1, 0, 0]);
  together(s, 2);
  const a = (async () => { for (let i = 0; i < 3; i++) await A.record(s.fetch, req(), seen('call'), '9.0.0.2'); await A.record(s.fetch, req(), tel(), '9.0.0.2'); })();
  const b = (async () => { for (let i = 0; i < 2; i++) await B.record(s.fetch, req(), seen('call'), '9.0.0.3'); await B.record(s.fetch, req(), tel(), '9.0.0.3'); })();
  await Promise.all([a, b]);
  assert.deepEqual(s.cta().AVA.call, [5, 3, 0, 0]);
  assert.deepEqual(s.cta().AVA.book, [1, 0, 0, 0]);
  assert.equal(s.refused, 1);   // the store turned one stale write away, and that server wrote again from a fresh copy
});

test('2 · two servers both see "no file yet" and both try to make it: one file, every count', async () => {
  process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_teststore_abcdef';
  const s = store(), A = server(), B = server();
  together(s, 2);
  await Promise.all([
    (async () => { await A.record(s.fetch, req(), seen('talk'), '9.0.1.1'); await A.record(s.fetch, req(), tel(), '9.0.1.1'); })(),
    (async () => { await B.record(s.fetch, req(), seen('talk'), '9.0.1.2'); await B.record(s.fetch, req(), tel(), '9.0.1.2'); })()
  ]);
  assert.equal(s.files.size, 1);
  assert.deepEqual(s.cta().AVA.talk, [2, 0, 0, 0]);
  assert.deepEqual(s.cta().AVA.call, [0, 2, 0, 0]);
});

test('3 · six servers, staggered writes with slow answers: the stored totals equal what was sent', async () => {
  process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_teststore_abcdef';
  const s = store(); s.beforePut = () => tick(Math.floor(Math.random() * 8));
  const want = { seen: 0, tap: 0 };
  await Promise.all([0, 1, 2, 3, 4, 5].map(async (k) => {
    const S = server(), ip = '9.0.2.' + k, m = 2 + k;
    await tick(Math.floor(Math.random() * 6));
    for (let i = 0; i < m; i++) { await S.record(s.fetch, req(), seen('chat'), ip); want.seen++; }
    await S.record(s.fetch, req(), { e: 'tap', c: 'chat', id: id(), p: '/', h: 'aivoiceagency.ai', r: '', u: {} }, ip); want.tap++;
    await S.record(s.fetch, req(), tel(), ip);
  }));
  assert.deepEqual(s.cta().AVA.chat, [want.seen, want.tap, 0, 0]);
  assert.deepEqual(s.cta().AVA.call, [0, 6, 0, 0]);
});

test('4 · a write lands but its answer is lost: the retry does not add the same counts twice', async () => {
  process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_teststore_abcdef';
  const s = store(), A = server();
  let lose = true;
  const f = async (url, opt) => { const r = await s.fetch(url, opt); if (opt && opt.method === 'PUT' && r.ok && lose) { lose = false; throw new Error('answer lost on the way back'); } return r; };
  await A.record(f, req(), seen('call'), '9.0.3.1'); await A.record(f, req(), tel(), '9.0.3.1');   // stored, but the server never hears so
  assert.deepEqual(s.cta().AVA.call, [1, 1, 0, 0]);
  assert.deepEqual((await A.feed(f)).today.cta.AVA.call, [1, 1, 0, 0]);                             // the owner feed does not double it either
  assert.equal(s.puts, 2);                                                                         // the feed wrote once more and found the batch already in the file
  assert.deepEqual(s.cta().AVA.call, [1, 1, 0, 0]);
  A._days.forEach((x) => { x.lastPut = 0; });                                                      // skip the 10-second spacing between writes
  await A.record(f, req(), seen('book'), '9.0.3.1'); await A.record(f, req(), tel(), '9.0.3.1');   // the next write
  assert.deepEqual(s.cta().AVA.call, [1, 2, 0, 0]);
  assert.deepEqual(s.cta().AVA.book, [1, 0, 0, 0]);
});

test('5 · a write the store turns down for good keeps the counts in memory for the next one', async () => {
  process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_teststore_abcdef';
  const s = store(), A = server();
  let down = true;
  const f = async (url, opt) => (opt && opt.method === 'PUT' && down ? { ok: false, status: 500 } : s.fetch(url, opt));
  await A.record(f, req(), seen('call'), '9.0.4.1'); await A.record(f, req(), tel(), '9.0.4.1');
  assert.equal(s.cta(), null);
  assert.deepEqual((await A.feed(f)).today.cta.AVA.call, [1, 1, 0, 0]);
  down = false;
  await A.record(f, req(), tel(), '9.0.4.1');
  assert.deepEqual(s.cta().AVA.call, [1, 2, 0, 0]);
});

test('6 · the same visitor row written by two servers at once is kept once, with the longer stay', async () => {
  process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_teststore_abcdef';
  const s = store(), A = server(), B = server(), one = id();
  together(s, 2);
  await Promise.all([
    A.record(s.fetch, req(), { e: 'tel', id: one, p: '/pricing', h: 'aivoiceagency.ai', r: '', u: {}, s: 5 }, '9.0.5.1'),
    B.record(s.fetch, req(), { e: 'tel', id: one, p: '/pricing', h: 'aivoiceagency.ai', r: '', u: {}, s: 40 }, '9.0.5.2')
  ]);
  const doc = JSON.parse([...s.files.values()][0].body);
  assert.equal(doc.items.filter((r) => r.id === one).length, 1);
  assert.equal(doc.items[0].s, 40);
  assert.deepEqual(doc.cta.AVA.call, [0, 2, 0, 0]);
});
