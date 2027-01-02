// scripts/hq-gate/voice-world.js · a stand-in for the private store and for Google Drive, for the voice recorder's tests (Jan 1 2027).
// Nothing leaves this machine: any other address is counted in W.strange and refused. Every name, key and number in here is made up.
'use strict';
const crypto = require('crypto');

const SETTINGS = { BLOB_READ_WRITE_TOKEN: 'vercel_blob_rw_TESTSTORE_abcdef', HQ_DRIVE_CLIENT_ID: 'test-client', HQ_DRIVE_CLIENT_SECRET: 'test-secret', HQ_DRIVE_REFRESH_TOKEN: 'test-refresh', HQ_VOICE_FOLDER_ID: 'test-folder' };
const sum = (kind, b) => crypto.createHash(kind).update(b).digest('hex');
const say = (status, body, headers) => new Response(body == null ? null : Buffer.isBuffer(body) ? body : JSON.stringify(body), { status, headers });

function world() {
  const W = { store: new Map(), tags: new Map(), drive: new Map(), open: new Map(), calls: [], strange: [], creates: 0, updates: 0, sent: 0, pass: 0, words: [], signIn: true, storeDown: false, faults: [] };
  // W.faults: [{ when: /pattern of "METHOD host/path"/, times: n, give: (real) => answer }]. give gets a function that does the real thing.
  W.count = re => W.calls.filter(x => re.test(x)).length;
  const tag = at => '"v' + (W.tags.get(at) || 1) + '"';
  const meta = (id, x) => ({ id, size: String(x.data.length), sha256Checksum: sum('sha256', x.data), md5Checksum: sum('md5', x.data) });
  const real = (u, m, h, body) => {
    const p = u.pathname, q = u.searchParams;
    if (u.hostname === 'vercel.com' && p === '/api/blob/' && m === 'PUT') {
      if (W.storeDown) return say(503, {}); const at = q.get('pathname');
      if (h.get('x-vercel-blob-access') !== 'private') return say(400, { error: 'not private' });
      if (W.store.has(at) && h.get('x-allow-overwrite') !== '1') return say(400, { error: 'already there' });
      if (h.get('x-if-match') && h.get('x-if-match') !== tag(at)) return say(412, {});
      W.store.set(at, Buffer.from(body)); W.tags.set(at, (W.tags.get(at) || 0) + 1); return say(200, { pathname: at });
    }
    if (u.hostname === 'TESTSTORE.private.blob.vercel-storage.com'.toLowerCase() && m === 'GET') {
      if (W.storeDown) return say(503, {}); const b = W.store.get(p.slice(1)); return b ? say(200, b, { etag: 'W/' + tag(p.slice(1)) }) : say(404, {});
    }
    if (u.hostname === 'oauth2.googleapis.com' && m === 'POST') return W.signIn ? say(200, { access_token: 'pass-' + (++W.pass), expires_in: 3600 }) : say(400, { error: 'invalid_grant' });
    if (u.hostname === 'www.googleapis.com') {
      if (p.startsWith('/upload/session/')) {
        const s = W.open.get(p), r = h.get('content-range') || '', part = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(r); if (!s) return say(404, {});
        if (s.done) return say(200, meta(s.id, W.drive.get(s.id)));                     // a finished upload stays finished: sending again makes nothing new
        if (/^bytes \*\//.test(r)) return new Response(null, { status: 308, headers: s.got.length ? { range: 'bytes=0-' + (s.got.length - 1) } : {} });
        if (part && Number(part[1]) !== s.got.length) return say(400, {});
        W.sent += body.length; s.got = Buffer.concat([part ? s.got : Buffer.alloc(0), body]); if (s.got.length !== s.size) return new Response(null, { status: 308 });
        s.done = true; if (s.made) W.creates++; else W.updates++; W.drive.set(s.id, Object.assign({}, W.drive.get(s.id), s.info, { data: s.got })); return say(200, meta(s.id, W.drive.get(s.id)));
      }
      if (!/^Bearer pass-\d+$/.test(h.get('authorization') || '')) return say(401, {});
      if (p === '/drive/v3/files/generateIds') return say(200, { ids: Array.from({ length: Number(q.get('count')) }, () => 'file-' + crypto.randomBytes(6).toString('hex')) });
      const up = /^\/upload\/drive\/v3\/files(?:\/([\w-]+))?$/.exec(p);
      if (up && (m === 'POST' || m === 'PATCH')) {
        const info = JSON.parse(body.toString('utf8')), id = up[1] || info.id; if (m === 'POST' && W.drive.has(id)) return say(409, {}); if (m === 'PATCH' && !W.drive.has(id)) return say(404, {});
        const at = '/upload/session/' + crypto.randomBytes(6).toString('hex'); W.open.set(at, { id, info, made: m === 'POST', got: Buffer.alloc(0), size: Number(h.get('x-upload-content-length')) });
        return say(200, {}, { location: 'https://www.googleapis.com' + at });
      }
      const one = /^\/drive\/v3\/files\/([\w-]+)$/.exec(p); if (one && m === 'GET') return W.drive.has(one[1]) ? say(200, meta(one[1], W.drive.get(one[1]))) : say(404, {});
    }
    if (W.wordsAt && u.href === W.wordsAt) { W.words.push({ key: h.get('authorization') || '', model: body.get('model'), name: body.get('file').name, size: body.get('file').size, fields: [...body.keys()] }); return W.say ? say(200, { text: W.say[(W.words.length - 1) % W.say.length] }) : say(500, {}); }
    W.strange.push(m + ' ' + u.hostname + p); return say(599, {});
  };
  W.f = async (url, o = {}) => {
    const u = new URL(url), m = o.method || 'GET', at = m + ' ' + u.hostname + u.pathname, h = new Headers(o.headers || {}), body = o.body == null ? Buffer.alloc(0) : o.body instanceof FormData ? o.body : Buffer.from(o.body);
    W.calls.push(at); const go = b => real(u, m, h, b || body), x = W.faults.find(y => y.times > 0 && y.when.test(at));
    if (x) { x.times--; return x.give(go, body, h); } return go();
  };
  return W;
}

module.exports = { world, SETTINGS, sum };
