// tools/store-stand-in.js · a stand-in for the private file store, for local tests only. No network, $0.
// It answers the same two calls api/_maps/counter.js makes:
//   read   GET  https://<store>.private.blob.vercel-storage.com/<path>?cache=0   -> the file + a version tag (etag header)
//   write  PUT  https://vercel.com/api/blob/?pathname=<path>                      -> honors x-if-match and x-allow-overwrite
// A write that carries a version tag is applied only when the tag still matches (compare and swap, one step, no await
// between the check and the change), which is the promise the real store makes.
// mode: 'ok' | 'down' (HTTP 500) | 'throw' (no answer) | 'hang' (never answers until the caller gives up) |
//       'garbage' (a body that is not JSON) | 'no-tag' (reads carry no version tag) | 'weak-tag' (reads carry it as W/"...") |
//       'other-tag' (reads carry a tag the store itself then refuses) | 'accepts-anything' (ignores the tag)
// delay: milliseconds before each answer, a number or a function of the method ('GET' or 'PUT')
'use strict';

const TOKEN = 'vercel_blob_rw_standin0store_0000000000000000';
const READ_HOST = 'https://standin0store.private.blob.vercel-storage.com/';
const API = 'https://vercel.com/api/blob/';

function standIn(opts) {
  const S = Object.assign({ mode: 'ok', delay: 0, failWrites: 0 }, opts || {});
  S.files = new Map();                       // path -> { body, tag }
  S.n = 0;
  S.log = { reads: 0, writes: 0, refused: 0, bodies: [], urls: [] };
  const answer = (status, body, etag) => ({ status, ok: status >= 200 && status < 300,
    headers: { get: (k) => (String(k).toLowerCase() === 'etag' && etag ? etag : null) },
    text: async () => (typeof body === 'string' ? body : JSON.stringify(body)), json: async () => (typeof body === 'string' ? JSON.parse(body) : body) });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // A good count file made before `day`, as a server finds it on a normal day (a file made today gives nothing out until tomorrow).
  S.seedDay = (day) => S.seed({ v: 1, id: 'seeded', from: '2026-11-30', month: day.slice(0, 7), day, seq: 0, used: {}, today: {}, proof: day });
  S.is = (url) => { url = String(url); return url.startsWith(READ_HOST) || url.startsWith(API); };
  S.doc = (path) => { const f = S.files.get(path || 'gcounters/v1/state.json'); return f ? JSON.parse(f.body) : null; };
  S.seed = (doc, path) => { S.files.set(path || 'gcounters/v1/state.json', { body: JSON.stringify(doc), tag: '"v' + (++S.n) + '"' }); };

  S.fetch = async (url, init) => {
    url = String(url); init = init || {};
    S.log.urls.push((init.method || 'GET') + ' ' + url);
    if (S.mode === 'hang') return new Promise((_, rej) => { const sig = init.signal; if (sig) sig.addEventListener('abort', () => rej(new Error('aborted'))); });
    if (S.delay) await wait(typeof S.delay === 'function' ? S.delay(init.method || 'GET') : S.delay);
    if (S.mode === 'throw') throw new Error('store unreachable');
    if (S.mode === 'down') return answer(500, {});
    const h = {}; Object.keys(init.headers || {}).forEach((k) => { h[k.toLowerCase()] = init.headers[k]; });
    if (!/^Bearer vercel_blob_rw_standin0store_/.test(h.authorization || '')) return answer(403, { error: { code: 'forbidden' } });

    if (url.startsWith(READ_HOST)) {
      S.log.reads++;
      const f = S.files.get(url.slice(READ_HOST.length).split('?')[0]);
      if (!f) return answer(404, { error: { code: 'not_found' } });
      if (S.mode === 'garbage') return answer(200, '<html>not the file</html>', f.tag);
      return answer(200, f.body, S.mode === 'no-tag' ? '' : S.mode === 'weak-tag' ? 'W/' + f.tag : S.mode === 'other-tag' ? '"another-kind-of-tag"' : f.tag);
    }
    const q = new URL(url).searchParams;
    if (init.method !== 'PUT') return answer(405, {});
    S.log.writes++;
    const path = q.get('pathname') || '', body = typeof init.body === 'string' ? init.body : '';
    if (S.failWrites > 0) { S.failWrites--; return answer(503, { error: { code: 'service_unavailable' } }); }
    // ---- compare and swap: one step from here to the set() below, no await in between ----
    const f = S.files.get(path), want = h['x-if-match'];
    if (want && S.mode !== 'accepts-anything' && (!f || f.tag !== want)) { S.log.refused++; return answer(412, { error: { code: 'precondition_failed', message: 'ETag mismatch' } }); }
    if (h['x-allow-overwrite'] === '0' && f) { S.log.refused++; return answer(400, { error: { code: 'bad_request', message: 'This blob already exists' } }); }
    const tag = '"v' + (++S.n) + '"';
    S.files.set(path, { body, tag });
    S.log.bodies.push({ path, body });
    return answer(200, { pathname: path, etag: tag });
  };
  return S;
}

module.exports = { standIn, TOKEN, READ_HOST, API };
