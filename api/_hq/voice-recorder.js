// api/_hq/voice-recorder.js · the server side of the AVA HQ voice recorder (/hq/hq-recorder.js). Jan 1 2027. Plain Node, no packages.
// It sits behind the existing HQ door, so the project keeps its function count.
//
//   GET  /api/hq?op=voice_status     -> { ok: true, drive: true|false }   may this phone send, and can a file be made in Google Drive
//                                       { ok: false, reason: 'locked' }   200 on purpose, so the lock screen's console stays clean
//   POST /api/hq?op=voice_chunk      one bundle: up to 10 pieces of 3 seconds -> { ok, held }
//   POST /api/hq?op=voice_finalize   the note is finished -> ONE audio file in Drive, checked -> { ok, verified, words }
//
// Who may send, checked on every call: a signed-in HQ, or the send-only key the phone gets at sign-in. The phone's own HQ cookie only
// says which phone this is. Everybody else gets 401 before a byte is read, so a stranger can never write to Drive or to the private store.
//
// A bundle waits in the private store. Every piece is checked against its own fingerprint when it comes in, and again before the file is
// made. The file's Drive number is set aside and written down BEFORE the file is made, and Drive takes a number only once, so a lost
// answer, a second try or a second server can never make a second file. Nothing is ever deleted here.
//
// Settings (names only, the values live in the hosting settings):
//   HQ_DRIVE_CLIENT_ID · HQ_DRIVE_CLIENT_SECRET · HQ_DRIVE_REFRESH_TOKEN   the owner's Google sign-in for Drive
//   HQ_VOICE_FOLDER_ID                                                    the folder 00-CLOUD-PASTE/voice-notes
// Without them nothing leaves the phone.
//
// Words (off). TRANSCRIBE_API_APPROVED is false unless it is exactly "true", and no paid call is ever made without it.
//   HQ_LOCAL_WORDS_URL       optional, $0: a faster-whisper server of our own (the usual /v1/audio/transcriptions address)
//   TRANSCRIBE_API_APPROVED  with OPENAI_API_KEY: gpt-transcribe, $0.0045 a minute, $0.27 an hour
'use strict';

const crypto = require('crypto');
const { stitch } = require('./voice-stitch.js');

const GROUP = 10, MAX_BUNDLE = 3000000, MAX_PARTS = 12000;   // ten pieces a bundle · 3 MB a bundle · ten hours a note
const ID = /^vn_(\d{13})_[0-9a-f]{12}$/, SUM = /^[0-9a-f]{64}$/;
const DRIVE = 'https://www.googleapis.com/drive/v3/files', UP = 'https://www.googleapis.com/upload/drive/v3/files', SIGN = 'https://oauth2.googleapis.com/token';
const FIELDS = 'id,size,sha256Checksum,md5Checksum';
const PAID = { url: 'https://api.openai.com/v1/audio/transcriptions', model: 'gpt-transcribe', perMinute: 0.0045 };

const env = k => String(process.env[k] || '').trim();
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const wait = ms => new Promise(r => setTimeout(r, module.exports._fast ? 1 : ms));
const gone = why => Object.assign(new Error(why), { why });

/* ---------- the phone's send-only key ---------- */
// It adds voice notes and nothing else: no screen and no other door takes it. With "Remember this device" on it is tied to this phone's own
// cookie, so a copied key is no use anywhere else. A new passcode ends every key.
const b64u = b => Buffer.from(b).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const sign = (src, body) => b64u(crypto.createHmac('sha256', crypto.createHmac('sha256', src.v).update('ava-hq-voice-v1').digest()).update(body).digest());
function key(src, dev, until) { const body = 'vt1.' + Math.round(until) + '.' + (dev || 'x'); return body + '.' + sign(src, body); }
function keyOk(src, raw, dev) {
  const m = /^(vt1\.(\d{13})\.(x|[0-9a-f]{8}[A-Za-z0-9_-]{24}))\.([A-Za-z0-9_-]{43})$/.exec(String(raw || '').slice(0, 200));
  if (!m || Number(m[2]) < Date.now() || !crypto.timingSafeEqual(Buffer.from(sign(src, m[1])), Buffer.from(m[4]))) return false;
  return m[3] === 'x' || m[3] === dev;
}

/* ---------- the private store ---------- */
const storeKey = () => { const t = env('BLOB_READ_WRITE_TOKEN'); return /^vercel_blob_rw_[A-Za-z0-9]+_/.test(t) ? t : ''; };
const place = (id, b) => 'hq-voice/' + id + '/' + String(b).padStart(5, '0') + '.bin', ledger = id => 'hq-voice/' + id + '/drive.json';
async function storeGet(f, path) {                 // the bytes, or null when there is no such file. Anything else throws: try again later
  const t = storeKey(); if (!t) throw gone('store');
  const r = await f('https://' + t.split('_')[3] + '.private.blob.vercel-storage.com/' + path + '?cache=0', { headers: { authorization: 'Bearer ' + t }, signal: AbortSignal.timeout(20000) });
  if (r.status === 404) return null; if (!r.ok) throw gone('store');
  return Buffer.from(await r.arrayBuffer());
}
async function storePut(f, path, data, type, once) {   // once: it may only make the file, never replace it -> false when it is already there
  const t = storeKey(); if (!t) throw gone('store');
  const r = await f('https://vercel.com/api/blob/?pathname=' + encodeURIComponent(path), { method: 'PUT', body: data, signal: AbortSignal.timeout(30000), headers: { authorization: 'Bearer ' + t, 'x-api-version': '13', 'x-vercel-blob-store-id': t.split('_')[3],
    'x-vercel-blob-access': 'private', 'x-content-type': type, 'x-add-random-suffix': '0', 'x-allow-overwrite': once ? '0' : '1', 'x-cache-control-max-age': '60' } });
  if (r.ok) return true; if (once && r.status >= 400 && r.status < 500 && r.status !== 429) return false; throw gone('store');
}

/* ---------- a bundle ---------- */
async function readBytes(req, max) {
  const big = () => Object.assign(new Error('too big'), { big: true });
  if (Number((req.headers || {})['content-length'] || 0) > max) throw big();
  let raw = req.body;                              // the host may have read it already
  if (raw == null) { const list = []; let n = 0; for await (const c of req) { n += c.length; if (n > max) throw big(); list.push(c); } raw = Buffer.concat(list); }
  if (!(raw instanceof Uint8Array)) throw new Error('not bytes'); if (raw.length > max) throw big();
  return Buffer.isBuffer(raw) ? raw : Buffer.from(raw);
}
// 4 bytes: how long the list is · the list, as JSON · the sound of every piece, in order. Any byte out of place and it is not a bundle.
function openBundle(b) {
  if (!b || b.length < 8) return null;
  const n = b.readUInt32BE(0); if (n < 2 || n > 20000 || n + 4 >= b.length) return null;
  let h; try { h = JSON.parse(b.toString('utf8', 4, 4 + n)); } catch (e) { return null; }
  if (!h || h.v !== 1 || !ID.test(h.note_id) || !int(h.bundle, 0, MAX_PARTS / GROUP) || !Array.isArray(h.pieces) || !h.pieces.length || h.pieces.length > GROUP) return null;
  const pieces = []; let at = 4 + n;
  for (const p of h.pieces) {
    if (!p || p.seq !== h.bundle * GROUP + pieces.length + 1 || !int(p.seg, 1, 9999) || !int(p.ms, 0, 1e9) || !int(p.bytes, 1, MAX_BUNDLE) || at + p.bytes > b.length) return null;
    const data = b.subarray(at, at + p.bytes); if (sha(data) !== p.sha256) return null;
    pieces.push({ seq: p.seq, seg: p.seg, ms: p.ms, sha256: p.sha256, data }); at += p.bytes;
  }
  return at === b.length ? { id: h.note_id, bundle: h.bundle, pieces } : null;
}

/* ---------- Google Drive ---------- */
let pass = { v: '', until: 0 };
const driveSet = () => !!(storeKey() && env('HQ_DRIVE_CLIENT_ID') && env('HQ_DRIVE_CLIENT_SECRET') && env('HQ_DRIVE_REFRESH_TOKEN') && env('HQ_VOICE_FOLDER_ID'));
async function drivePass(f, fresh) {               // '' when Google does not take the sign-in. A network fault throws
  if (!fresh && pass.v && Date.now() < pass.until) return pass.v;
  pass = { v: '', until: 0 };
  const r = await f(SIGN, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, signal: AbortSignal.timeout(15000),
    body: new URLSearchParams({ client_id: env('HQ_DRIVE_CLIENT_ID'), client_secret: env('HQ_DRIVE_CLIENT_SECRET'), refresh_token: env('HQ_DRIVE_REFRESH_TOKEN'), grant_type: 'refresh_token' }).toString() });
  if (r.status === 400 || r.status === 401 || r.status === 403) return ''; if (!r.ok) throw gone('drive-busy');
  const j = await r.json(); if (!j || !j.access_token) return '';
  pass = { v: j.access_token, until: Date.now() + Math.max(60, (Number(j.expires_in) || 3600) - 300) * 1000 };
  return pass.v;
}
// One Drive call. When Google says "slow down" or has a fault, it waits 1, 2, 4, 8 seconds and a little more, then tries again.
async function drive(f, url, o) {
  for (let i = 0, renewed = false; ; i++) {
    const t = await drivePass(f); if (!t) throw gone('drive-off');
    let r = null, why = '';
    try { r = await f(url, Object.assign({}, o, { headers: Object.assign({}, o && o.headers, { authorization: 'Bearer ' + t }), signal: AbortSignal.timeout((o && o.ms) || 30000) })); } catch (e) {}
    if (r && r.status === 401) { if (renewed) throw gone('drive-off'); renewed = true; await drivePass(f, true); continue; }
    if (r && r.status === 403) { why = await r.text().catch(() => ''); if (!/rateLimitExceeded/i.test(why)) throw gone('drive-off'); }
    if (r && r.status !== 403 && r.status !== 429 && r.status < 500) return r;
    if (i >= 4) throw gone('drive-busy');
    await wait(1000 * 2 ** i + Math.random() * 500);
  }
}
async function look(f, id) {                       // what Drive holds under this number, or null
  const r = await drive(f, DRIVE + '/' + id + '?supportsAllDrives=true&fields=' + FIELDS);
  if (r.status === 404) return null; if (!r.ok) throw gone('drive-busy');
  return r.json();
}
const sameFile = (m, file) => !!m && Number(m.size) === file.data.length && (m.sha256Checksum ? m.sha256Checksum === sha(file.data) : m.md5Checksum === crypto.createHash('md5').update(file.data).digest('hex'));
async function send(f, method, url, info, file) {  // one upload that picks up where it stopped
  const r = await drive(f, url + '?uploadType=resumable&supportsAllDrives=true&fields=' + FIELDS, { method, headers: { 'content-type': 'application/json; charset=UTF-8', 'x-upload-content-type': file.type, 'x-upload-content-length': String(file.data.length) }, body: JSON.stringify(info) });
  if (r.status === 409) return;                    // this number is used already: the file is there
  const to = r.headers.get('location'); if (!r.ok || !to) throw gone(r.status === 404 ? 'drive-off' : 'drive-busy');   // 404: this sign-in does not see the folder
  for (let i = 0, from = 0; i < 5; i++) {
    let x = null; const all = file.data.length;
    try { x = await f(to, { method: 'PUT', headers: from ? { 'content-range': 'bytes ' + from + '-' + (all - 1) + '/' + all } : {}, body: from ? file.data.subarray(from) : file.data, signal: AbortSignal.timeout(120000) }); } catch (e) {}
    if (x && x.ok) return; if (x && x.status === 409) return;
    if (x && x.status >= 400 && x.status < 500 && x.status !== 408 && x.status !== 429) throw gone('drive-busy');
    await wait(1000 * 2 ** i);
    let s = null; try { s = await f(to, { method: 'PUT', headers: { 'content-range': 'bytes */' + all }, signal: AbortSignal.timeout(20000) }); } catch (e) {}
    if (s && s.ok) return; const m = s && s.status === 308 && /-(\d+)$/.exec(s.headers.get('range') || ''); from = m ? Number(m[1]) + 1 : 0;
  }
  throw gone('drive-busy');
}
// One file under one number: made once, checked by size and fingerprint. If a late last piece made the note longer, the same file is
// brought up to date, so a note never has two.
async function ensure(f, id, file) {
  const was = await look(f, id);
  if (sameFile(was, file)) return;
  const info = { name: file.name, mimeType: file.type, description: file.about };
  if (was) await send(f, 'PATCH', UP + '/' + id, info, file);
  else await send(f, 'POST', UP, Object.assign({ id, parents: [env('HQ_VOICE_FOLDER_ID')], appProperties: { ava_note: file.note } }, info), file);
  if (!sameFile(await look(f, id), file)) throw gone('drive-busy');
}
async function numbers(f, note, count) {           // this note's Drive numbers: written down once, before any file is made
  const read = async () => { const b = await storeGet(f, ledger(note)); const j = b && JSON.parse(b.toString('utf8')); return j && Array.isArray(j.ids) ? j : null; };
  let j = await read(); if (j && j.ids.length >= count) return j.ids;
  const r = await drive(f, DRIVE + '/generateIds?space=drive&type=files&count=' + (count - (j ? j.ids.length : 0))); if (!r.ok) throw gone('drive-busy');
  const got = ((await r.json()) || {}).ids || [], ids = (j ? j.ids : []).concat(got); if (ids.length < count) throw gone('drive-busy');
  if (!(await storePut(f, ledger(note), JSON.stringify({ v: 1, ids }), 'application/json', !j))) { j = await read(); if (!j || j.ids.length < count) throw gone('store'); return j.ids; }
  return ids;
}

/* ---------- names and times ---------- */
const two = n => String(n).padStart(2, '0');
const mmss = ms => { const s = Math.max(0, Math.round(ms / 1000)); return two(Math.floor(s / 60)) + ':' + two(s % 60); };
function ctName(ms) { const p = {}; for (const x of new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms))) p[x.type] = x.value; return p.year + '-' + p.month + '-' + p.day + ' ' + p.hour + '.' + p.minute + ' CT'; }
const pauseMark = (n, g) => '[Call/Lock Pause: ' + mmss(g.paused_at_ms - n.started_at_ms) + '–' + mmss(g.resumed_at_ms - n.started_at_ms) + ']';   // minutes and seconds since the note began

/* ---------- words (off) ---------- */
function wordsWay() {
  const own = env('HQ_LOCAL_WORDS_URL');
  if (/^https?:\/\//.test(own)) return { url: own, model: env('HQ_LOCAL_WORDS_MODEL') || 'faster-whisper', key: '' };
  if (env('TRANSCRIBE_API_APPROVED') === 'true' && env('OPENAI_API_KEY')) return { url: PAID.url, model: PAID.model, key: env('OPENAI_API_KEY') };
  return null;
}
async function wordsOf(f, way, n, parts) {         // each stretch on its own, with the pauses marked between them, and the first five words on top
  const out = [];
  for (const [i, p] of parts.entries()) {
    const form = new FormData(); form.append('file', new Blob([p.data], { type: p.type }), 'note.' + p.ext); form.append('model', way.model); form.append('response_format', 'json');
    const r = await f(way.url, { method: 'POST', headers: way.key ? { authorization: 'Bearer ' + way.key } : {}, body: form, signal: AbortSignal.timeout(180000) });
    if (!r.ok) throw gone('words'); const t = String(((await r.json()) || {}).text || '').replace(/\s+/g, ' ').trim();
    if (i && n.gaps[i - 1]) out.push(pauseMark(n, n.gaps[i - 1])); if (t) out.push(t);
  }
  const said = out.filter(x => !/^\[Call\/Lock Pause/.test(x)).join(' ');
  return said ? said.split(' ').slice(0, 5).join(' ') + '\n\n' + out.join('\n\n') + '\n' : '';
}

/* ---------- finishing a note ---------- */
function readNote(b) {
  if (!b || typeof b !== 'object' || !ID.test(b.note_id) || !int(b.total_parts, 1, MAX_PARTS) || !int(b.total_bytes, 1, 1e9) || !SUM.test(b.proof)) return null;
  const began = Number(ID.exec(b.note_id)[1]), at = int(b.started_at_ms, 1e12, 9e12) ? b.started_at_ms : began, mimes = {};
  for (const s of Array.isArray(b.segments) ? b.segments.slice(0, 9999) : []) if (s && int(s.idx, 1, 9999)) mimes[s.idx] = String(s.mime || '').slice(0, 80);
  const gaps = (Array.isArray(b.gaps) ? b.gaps.slice(0, 9999) : []).filter(g => g && int(g.paused_at_ms, 1e12, 9e12) && int(g.resumed_at_ms, g.paused_at_ms, 9e12)).map(g => ({ paused_at_ms: g.paused_at_ms, resumed_at_ms: g.resumed_at_ms }));
  return { id: b.note_id, total: b.total_parts, bytes: b.total_bytes, proof: b.proof, mime: String(b.mime || '').slice(0, 80), started_at_ms: at, mimes, gaps };
}
async function finalize(f, n) {
  const count = Math.ceil(n.total / GROUP), got = new Array(count), missing = from => ({ ok: false, reason: 'missing', from });
  for (let a = 0; a < count; a += 6) {
    const bad = [];
    await Promise.all(got.slice(a, a + 6).fill(0).map(async (z, i) => {
      const b = a + i, x = openBundle(await storeGet(f, place(n.id, b)));
      if (x && x.id === n.id && x.bundle === b && x.pieces.length === Math.min(GROUP, n.total - b * GROUP)) got[b] = x.pieces; else bad.push(b);
    }));
    if (bad.length) return missing(Math.min(...bad));
  }
  const pieces = [].concat(...got);
  if (pieces.reduce((s, p) => s + p.data.length, 0) !== n.bytes || sha(pieces.map(p => p.seq + ':' + p.seg + ':' + p.data.length + ':' + p.sha256).join('\n')) !== n.proof) return missing(0);
  const list = []; for (const p of pieces) { const z = list[list.length - 1]; if (z && z.idx === p.seg) { z.bits.push(p.data); z.ms += p.ms; } else list.push({ idx: p.seg, mime: n.mimes[p.seg] || n.mime, bits: [p.data], ms: p.ms }); }
  const parts = list.map(s => ({ idx: s.idx, mime: s.mime, data: Buffer.concat(s.bits), ms: s.ms })), files = stitch(parts, { at: n.started_at_ms });
  const ms = files.reduce((s, x) => s + x.ms, 0), long = Math.floor(ms / 60000) + 'm' + two(Math.floor(ms / 1000) % 60) + 's', name = ctName(n.started_at_ms) + ' · voice note · ' + long;
  const about = 'Voice note from AVA HQ. ' + ctName(n.started_at_ms) + '. ' + mmss(ms) + ' of sound, ' + n.total + ' pieces, all checked.' + (n.gaps.length ? ' ' + n.gaps.map(g => pauseMark(n, g)).join(' ') : '');
  files.forEach((x, i) => { x.note = n.id; x.about = about.slice(0, 4000); x.name = name + (files.length > 1 ? ' · part ' + (i + 1) + ' of ' + files.length : '') + '.' + x.ext; });
  const way = wordsWay(), ids = await numbers(f, n.id, files.length + (way ? 1 : 0));
  for (const [i, x] of files.entries()) await ensure(f, ids[i], x);
  let words = 'off';
  if (way) try {                                   // the sound is safe already. A fault in this step never touches it
    const text = await wordsOf(f, way, n, parts.length > 1 ? parts.map(p => stitch([p], { at: n.started_at_ms })[0]) : files);
    if (text) await ensure(f, ids[files.length], { name: name + ' · words.txt', type: 'text/plain', data: Buffer.from(text, 'utf8'), about, note: n.id });
    words = text ? 'complete' : 'failed';
  } catch (e) { words = 'failed'; }
  return { ok: true, verified: n.total, words };
}

/* ---------- the three doors ---------- */
const busy = new Map();                            // one note is finished once at a time in this copy of the server
async function handle(op, req, { f, allowed, limit }) {
  const say = (code, body) => ({ code, body }), want = op === 'voice_status' ? 'GET' : 'POST';
  if (req.method !== want) return say(405, { ok: false });
  if (!allowed) return !limit('refused', 60) ? say(429, { ok: false, reason: 'slow' }) : say(op === 'voice_status' ? 200 : 401, { ok: false, reason: 'locked' });
  if (!limit('ok', 1500)) return say(429, { ok: false, reason: 'slow' });
  try {
    if (op === 'voice_status') return say(200, { ok: true, drive: driveSet() && !!(await drivePass(f)) });
    if (op === 'voice_chunk') {
      let raw; try { raw = await readBytes(req, MAX_BUNDLE); } catch (e) { return say(e && e.big ? 413 : 400, { ok: false, reason: e && e.big ? 'too-big' : 'damaged' }); }
      const x = openBundle(raw); if (!x) return say(400, { ok: false, reason: 'damaged' });
      await storePut(f, place(x.id, x.bundle), raw, 'application/octet-stream');
      return say(200, { ok: true, held: x.pieces.length });
    }
    let body; try { body = JSON.parse(Buffer.isBuffer(req.body) || req.body == null ? (await readBytes(req, 400000)).toString('utf8') : typeof req.body === 'string' ? req.body : JSON.stringify(req.body)); } catch (e) { return say(e && e.big ? 413 : 400, { ok: false }); }
    const n = readNote(body); if (!n) return say(400, { ok: false });
    if (!driveSet()) return say(200, { ok: false, reason: 'drive-off' });
    if (!busy.has(n.id)) busy.set(n.id, finalize(f, n).finally(() => busy.delete(n.id)));
    return say(200, await busy.get(n.id));
  } catch (e) {                                    // never the error's own words: they could quote an address or a key
    return e && e.why === 'drive-off' ? say(200, { ok: false, reason: 'drive-off' }) : say(503, { ok: false, reason: (e && e.why) || 'busy' });
  }
}

module.exports = { handle, key, keyOk, openBundle, PAID, _reset: () => { pass = { v: '', until: 0 }; busy.clear(); } };
