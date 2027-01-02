// node --test tools/tests/hq-voice-recorder.test.mjs · Jan 1 2027 · the server side of the AVA HQ voice recorder: who may send, 30-second
// bundles, ONE audio file in Drive, and the words step that stays off. No browser, no network, no spend: the store and Google Drive are
// stand-ins (scripts/hq-gate/voice-world.js) and every passcode is made up fresh on each run. The phone side is tested in a real browser
// by scripts/hq-gate/voice.js.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { createRequire } from 'node:module'; import { spawnSync } from 'node:child_process'; import crypto, { pbkdf2Sync, randomBytes } from 'node:crypto';
const require = createRequire(import.meta.url), ROOT = new URL('../../', import.meta.url), read = (p) => fs.readFileSync(new URL(p, ROOT), 'utf8'), clip = (n) => fs.readFileSync(new URL('tools/tests/fixtures/voice/' + n, ROOT));
const { world, SETTINGS, sum } = require('../../scripts/hq-gate/voice-world.js'), HQ = require('../../api/_hq/index.js'), REC = require('../../api/_hq/voice-recorder.js'), { stitch } = require('../../api/_hq/voice-stitch.js');
const OFF = ['HQ_LOCAL_WORDS_URL', 'HQ_LOCAL_WORDS_MODEL', 'TRANSCRIBE_API_APPROVED', 'OPENAI_API_KEY', 'ANALYTICS_BRIDGE_TOKEN'], DAY = 86400000;
REC._fast = true;   // the waits between tries are 1 ms here

let PASS = '', W = null;
function fresh(o = {}) {   // a clean server, a clean store, a clean Drive, a new passcode
  const s = randomBytes(16); PASS = randomBytes(9).toString('base64url'); process.env.HQ_PASSCODE_HASH = 'pbkdf2$1000$' + s.toString('hex') + '$' + pbkdf2Sync(PASS, s, 1000, 32, 'sha256').toString('hex');
  for (const k of OFF) delete process.env[k]; Object.assign(process.env, SETTINGS, o.env || {}); for (const k of o.no || []) delete process.env[k]; HQ._reset(); W = world(); return W;
}
let turn = 0;
async function go(op, o = {}) {
  const set = {}, seen = { read: false }; let out = ''; const res = { statusCode: 0, setHeader(k, v) { set[k.toLowerCase()] = v; }, end(x) { out = x; } };
  const req = { method: o.method || (o.body === undefined ? 'GET' : 'POST'), url: '/api/hq?' + (o.alias ? 'action=' : 'op=') + op, headers: Object.assign({ 'x-forwarded-for': o.ip || '198.51.100.' + (turn++ % 250) }, o.cookie ? { cookie: o.cookie } : {}, o.token ? { authorization: 'Bearer ' + o.token } : {}, o.key ? { 'x-hq-voice': o.key } : {}, o.headers || {}) };
  if (o.stream) { req[Symbol.asyncIterator] = async function* () { seen.read = true; for (let i = 0; i < o.body.length; i += 1000) yield o.body.subarray(i, i + 1000); }; } else Object.defineProperty(req, 'body', { get() { seen.read = true; return o.body; } });
  await HQ.handler(req, res, W.f); return { s: res.statusCode, j: JSON.parse(out), text: out, cookie: (set['set-cookie'] || '').split(';')[0], read: seen.read };
}
const signIn = async (remember = true) => { const r = await go('unlock', { body: { passcode: PASS, remember } }); assert.equal(r.j.ok, true); return { token: r.j.token, exp: r.j.exp, key: r.j.voice, cookie: r.cookie }; };

// A note the way the phone makes it: each stretch is cut into pieces at odd places, ten pieces to a bundle.
function note(stretches, o = {}) {
  const at = o.at || 1767326400000, id = 'vn_' + at + '_' + randomBytes(6).toString('hex'), pieces = [];
  stretches.forEach(([file, ms, mime], i) => { const b = Buffer.isBuffer(file) ? file : clip(file), n = o.cut || 7, step = Math.ceil(b.length / n); for (let k = 0; k < n && k * step < b.length; k++) pieces.push({ seg: i + 1, mime: mime || 'audio/mp4', ms: Math.round(ms / n), data: b.subarray(k * step, (k + 1) * step) }); });
  pieces.forEach((p, i) => { p.seq = i + 1; p.sha256 = sum('sha256', p.data); });
  const bundle = (b, edit) => { const list = pieces.slice(b * 10, b * 10 + 10), h = { v: 1, note_id: id, bundle: b, pieces: list.map((p) => ({ seq: p.seq, seg: p.seg, ms: p.ms, bytes: p.data.length, sha256: p.sha256 })) }; let sound = Buffer.concat(list.map((p) => p.data)); if (edit) sound = edit(h, sound) || sound; const t = Buffer.from(JSON.stringify(h)), n = Buffer.alloc(4); n.writeUInt32BE(t.length); return Buffer.concat([n, t, sound]); };
  const end = (more) => Object.assign({ note_id: id, total_parts: pieces.length, total_bytes: pieces.reduce((s, p) => s + p.data.length, 0), proof: sum('sha256', pieces.map((p) => [p.seq, p.seg, p.data.length, p.sha256].join(':')).join('\n')), mime: 'audio/mp4', started_at_ms: at, duration_ms: 1, segments: stretches.map((s, i) => ({ idx: i + 1, mime: s[2] || 'audio/mp4' })), gaps: o.gaps || [] }, more);
  return { id, at, pieces, bundles: Math.ceil(pieces.length / 10), bundle, end };
}
const sendAll = async (n, who) => { for (let b = 0; b < n.bundles; b++) { const r = await go('voice_chunk', { ...who, body: n.bundle(b) }); assert.deepEqual([r.s, r.j.ok, r.j.held], [200, true, Math.min(10, n.pieces.length - b * 10)]); } };
const files = () => [...W.drive.values()], TWO = [['first.mp4', 6000], ['second.mp4', 4000]];
const length = (data, ext) => { const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', '-f', ext === 'webm' ? 'matroska' : 'mp4', '-i', 'pipe:0'], { input: data }); return r.error ? null : Number(String(r.stdout)); };

/* ---------- who may send ---------- */
test('a stranger can never write: no bundle, no note, no Drive, and the body is not even read', async () => {
  fresh(); const n = note(TWO), no = [{}, { token: 'v1.9999999999999.' + 'a'.repeat(43) }, { key: 'vt1.9999999999999.x.' + 'a'.repeat(43) }, { cookie: 'ava_hq_d=d1.' + 'a'.repeat(32) + '.' + 'b'.repeat(43) }];
  for (const who of no) for (const [op, body] of [['voice_chunk', n.bundle(0)], ['voice_finalize', n.end()]]) { const r = await go(op, { ...who, body }); assert.deepEqual([r.s, r.j, r.read], [401, { ok: false, reason: 'locked' }, false]); }
  const s = await go('voice_status'); assert.deepEqual([s.s, s.j], [200, { ok: false, reason: 'locked' }]); assert.deepEqual([W.calls.length, W.store.size, W.drive.size], [0, 0, 0]);
});
test('two ways in: the sign-in, and the send-only key on its own phone', async () => {
  fresh(); const me = await signIn(), n = note(TWO);
  for (const who of [{ token: me.token }, { key: me.key, cookie: me.cookie }]) { const r = await go('voice_chunk', { ...who, body: n.bundle(0) }); assert.deepEqual([r.s, r.j.held], [200, 10]); assert.deepEqual((await go('voice_status', who)).j, { ok: true, drive: true }); }
  assert.equal((await go('voice_status', { alias: true, token: me.token })).j.drive, true, '?action= works too'); assert.equal((await go('boot', { alias: true, token: me.token })).s, 404, 'for the recorder only');
});
test('the phone\'s cookie only says which phone it is: by itself it sends nothing, and the body is not even read', async () => {
  fresh(); const me = await signIn(), n = note(TWO); assert.match(me.cookie, /^ava_hq_d=d1\./); const calls = W.calls.length;
  for (const [op, body] of [['voice_chunk', n.bundle(0)], ['voice_finalize', n.end()]]) { const r = await go(op, { cookie: me.cookie, body }); assert.deepEqual([r.s, r.j, r.read], [401, { ok: false, reason: 'locked' }, false], op); }
  assert.deepEqual((await go('voice_status', { cookie: me.cookie })).j, { ok: false, reason: 'locked' }); assert.deepEqual([W.calls.length - calls, W.drive.size, [...W.store.keys()].filter((k) => k.startsWith('hq-voice/')).length], [0, 0, 0]);
});
test('the send-only key: one phone, one sign-in, one job', async () => {
  fresh(); const me = await signIn(), other = await signIn(), n = note(TWO), body = n.bundle(0);
  assert.equal((await go('voice_chunk', { key: me.key, body })).s, 401, 'a copied key without its phone is no use'); assert.equal((await go('voice_chunk', { key: me.key.slice(0, -2) + (me.key.endsWith('AA') ? 'BB' : 'AA'), body })).s, 401);
  assert.match(me.key, /^vt1\.\d{13}\.[0-9a-f]{8}[\w-]{24}\.[\w-]{43}$/); assert.equal(Number(me.key.split('.')[1]), me.exp, 'it ends with the sign-in'); assert.notEqual(me.key.split('.')[2], other.key.split('.')[2]);
  for (const op of ['boot', 'pulse', 'visits', 'board', 'responder-feed', 'usage', 'closer-list', 'sign-in-tries']) { const r = await go(op, { token: me.key, key: me.key, cookie: me.cookie }); assert.equal(r.j.ok, false, op); assert.ok(!r.j.config && !r.j.items, op); }
  const src = { kind: 'hash', v: process.env.HQ_PASSCODE_HASH }; assert.equal(REC.keyOk(src, REC.key(src, '', Date.now() - 1000), ''), false, 'an old key is over'); assert.equal(REC.keyOk(src, REC.key(src, '', Date.now() + 1000), ''), true); assert.equal(REC.keyOk({ kind: 'hash', v: src.v + 'x' }, REC.key(src, '', Date.now() + 1000), ''), false, 'a new passcode ends every key');
});
test('Remember off: a key for this visit only, and no lasting mark. Opening the app again never makes it longer', async () => {
  fresh(); const r = await go('unlock', { body: { passcode: PASS, remember: false } }); assert.equal(r.cookie, ''); assert.match(r.j.voice, /^vt1\.\d{13}\.x\./); assert.equal(Number(r.j.voice.split('.')[1]), r.j.exp); assert.ok(r.j.exp - Date.now() <= DAY / 2);
  const b = await go('boot', { token: r.j.token }); assert.equal(b.cookie, ''); assert.equal(b.j.voice, r.j.voice); assert.equal((await go('voice_chunk', { key: b.j.voice, body: note(TWO).bundle(0) })).s, 200);
  const me = await signIn(), again = await go('boot', { token: me.token }); assert.ok(again.cookie, 'a remembered sign-in from before gets its mark'); assert.equal((await go('voice_status', { key: again.j.voice, cookie: again.cookie })).j.ok, true); assert.equal(Number(again.j.voice.split('.')[1]), me.exp);
});

/* ---------- a bundle ---------- */
test('a bundle is saved once, and sending it again changes nothing', async () => {
  fresh(); const me = await signIn(), n = note(TWO); for (let i = 0; i < 3; i++) assert.equal((await go('voice_chunk', { token: me.token, body: n.bundle(0) })).j.held, 10);
  const held = [...W.store.keys()].filter((k) => k.startsWith('hq-voice/')); assert.deepEqual(held, ['hq-voice/' + n.id + '/00000.bin']); assert.ok(W.store.get(held[0]).equals(n.bundle(0))); assert.equal(W.count(/googleapis/), 0, 'Drive is not touched by a bundle');
  assert.equal((await go('voice_chunk', { token: me.token, body: n.bundle(1), stream: true })).j.held, 4, 'a body that comes in as a stream works too');
});
test('a damaged bundle is refused and nothing is kept', async () => {
  fresh(); const me = await signIn(), n = note(TWO); const bad = { 'one byte changed': n.bundle(0, (h, s) => { const x = Buffer.from(s); x[500] ^= 1; return x; }), 'a wrong fingerprint': n.bundle(0, (h) => { h.pieces[3].sha256 = 'a'.repeat(64); }), 'a piece is missing': n.bundle(0, (h) => { h.pieces.splice(2, 1); }), 'bytes left over': n.bundle(0, (h, s) => Buffer.concat([s, Buffer.from('x')])), 'cut short': n.bundle(0).subarray(0, -5), 'another number': n.bundle(1, (h) => { h.bundle = 0; }), 'a strange name': n.bundle(0, (h) => { h.note_id = '../../board'; }), 'another version': n.bundle(0, (h) => { h.v = 2; }), 'no stretch': n.bundle(0, (h) => { h.pieces[0].seg = 0; }), 'not a bundle': Buffer.from('hello there, this is not a bundle'), empty: Buffer.alloc(0) };
  for (const [why, body] of Object.entries(bad)) { const r = await go('voice_chunk', { token: me.token, body }); assert.deepEqual([r.s, r.j.reason], [400, 'damaged'], why); }
  assert.equal((await go('voice_chunk', { token: me.token, body: Buffer.alloc(3000001) })).s, 413); assert.equal((await go('voice_chunk', { token: me.token, body: Buffer.alloc(3000001), stream: true })).s, 413); assert.equal((await go('voice_chunk', { token: me.token, method: 'GET' })).s, 405);
  assert.equal([...W.store.keys()].filter((k) => k.startsWith('hq-voice/')).length, 0); W.storeDown = true; const r = await go('voice_chunk', { token: me.token, body: n.bundle(0) }); assert.deepEqual([r.s, r.j.ok], [503, false], 'the store is down: try again later, never "saved"');
});

/* ---------- one file in Drive ---------- */
test('a whole note with a call in the middle is ONE file in Drive: right folder, right name, right length, every piece checked', async () => {
  fresh(); const me = await signIn(), at = Date.UTC(2027, 0, 2, 4, 45, 10), n = note(TWO, { at, gaps: [{ paused_at_ms: at + 6000, resumed_at_ms: at + 71000, audio_ms: 6000, reason: 'call' }] }); await sendAll(n, { token: me.token });
  const before = W.calls.length, r = await go('voice_finalize', { token: me.token, body: n.end() }); assert.deepEqual([r.s, r.j], [200, { ok: true, verified: n.pieces.length, words: 'off' }]);
  assert.equal(files().length, 1); assert.deepEqual([W.creates, W.updates], [1, 0]); const x = files()[0]; assert.deepEqual(x.parents, ['test-folder']); assert.equal(x.name, '2027-01-01 22.45 CT · voice note · 0m10s.m4a'); assert.equal(x.mimeType, 'audio/mp4'); assert.match(x.description, /14 pieces, all checked\. \[Call\/Lock Pause: 00:06–01:11\]$/); assert.equal(x.appProperties.ava_note, n.id);
  const s = length(x.data, 'm4a'); if (s !== null) assert.ok(Math.abs(s - 10.06) < 0.1, 'plays ' + s + ' s'); assert.ok(W.calls.length - before < 20, 'a handful of calls, not one for each piece'); assert.ok(!/file-|http|test-/.test(r.text), 'no numbers, links or keys in an answer'); assert.deepEqual(W.strange, []);
});
test('finishing again never makes a second file or a second upload', async () => {
  fresh(); const me = await signIn(), n = note(TWO); await sendAll(n, { token: me.token }); const sent = []; for (let i = 0; i < 3; i++) { assert.equal((await go('voice_finalize', { token: me.token, body: n.end() })).j.verified, 14); sent.push(W.sent); }
  assert.deepEqual([files().length, W.creates, W.updates, new Set(sent).size], [1, 1, 0, 1]); HQ._reset(); assert.equal((await go('voice_finalize', { token: me.token, body: n.end() })).j.ok, true, 'another copy of the server'); assert.deepEqual([files().length, W.creates, W.sent], [1, 1, sent[0]]);
});
test('two finishes at the same moment make one file', async () => {
  fresh(); const me = await signIn(), n = note(TWO); await sendAll(n, { token: me.token }); const r = await Promise.all([1, 2, 3].map(() => go('voice_finalize', { token: me.token, body: n.end() }))); assert.ok(r.every((x) => x.j.verified === 14)); assert.deepEqual([files().length, W.creates], [1, 1]);
});
test('Drive made the file but its answer was lost: still one file', async () => {
  fresh(); const me = await signIn(), n = note(TWO); await sendAll(n, { token: me.token }); W.faults.push({ when: /PUT .*\/upload\/session\//, times: 1, give: (real) => { real(); throw new Error('the line dropped'); } });
  assert.equal((await go('voice_finalize', { token: me.token, body: n.end() })).j.verified, 14); assert.deepEqual([files().length, W.creates], [1, 1]);
  fresh(); const you = await signIn(), m = note(TWO); await sendAll(m, { token: you.token }); W.faults.push({ when: /PUT .*\/upload\/session\//, times: 20, give: (real, b) => { if (b.length) real(); throw new Error('the line dropped'); } });
  const r = await go('voice_finalize', { token: you.token, body: m.end() }); assert.deepEqual([r.s, r.j.ok], [503, false], 'not sure is never "saved"'); W.faults = []; assert.equal((await go('voice_finalize', { token: you.token, body: m.end() })).j.verified, 14); assert.deepEqual([files().length, W.creates], [1, 1]);
});
test('an upload that breaks in the middle goes on from there', async () => {
  fresh(); const me = await signIn(), n = note(TWO); await sendAll(n, { token: me.token }); W.faults.push({ when: /PUT .*\/upload\/session\//, times: 1, give: (real, b) => { real(b.subarray(0, 12000)); throw new Error('the line dropped'); } });
  assert.equal((await go('voice_finalize', { token: me.token, body: n.end() })).j.verified, 14); assert.equal(files()[0].data.length, W.sent, 'no byte went twice'); assert.equal(files().length, 1);
});
test('Google says slow down: it waits and tries again. A pass that ran out is renewed once', async () => {
  fresh(); const me = await signIn(), n = note(TWO), no = (status, reason) => () => new Response(JSON.stringify({ error: { errors: [{ reason }] } }), { status }); await sendAll(n, { token: me.token });
  W.faults.push({ when: /generateIds/, times: 2, give: no(429, 'x') }, { when: /POST .*\/upload\/drive/, times: 2, give: no(403, 'userRateLimitExceeded') }, { when: /GET .*drive\/v3\/files\/file-/, times: 1, give: no(500, 'x') }, { when: /GET .*drive\/v3\/files\/file-/, times: 1, give: no(401, 'x') });
  assert.equal((await go('voice_finalize', { token: me.token, body: n.end() })).j.verified, 14); assert.deepEqual([files().length, W.pass], [1, 2]);
});
test('a bundle that did not arrive, or went bad, is asked for again. A store that is down is not "missing"', async () => {
  fresh(); const me = await signIn(), n = note([['first.mp4', 6000], ['second.mp4', 4000], ['first.mp4', 6000], ['second.mp4', 4000]]), at = (b) => 'hq-voice/' + n.id + '/0000' + b + '.bin'; await go('voice_chunk', { token: me.token, body: n.bundle(0) });
  const end = () => go('voice_finalize', { token: me.token, body: n.end() }); assert.deepEqual((await end()).j, { ok: false, reason: 'missing', from: 1 }); await sendAll(n, { token: me.token }); const good = W.store.get(at(1)), bad = Buffer.from(good); bad[bad.length - 9] ^= 1; W.store.set(at(1), bad); assert.deepEqual((await end()).j, { ok: false, reason: 'missing', from: 1 });
  W.store.set(at(1), good); W.storeDown = true; const r = await end(); assert.deepEqual([r.s, r.j.reason], [503, 'store']); W.storeDown = false; const p = await go('voice_finalize', { token: me.token, body: n.end({ proof: 'b'.repeat(64) }) }); assert.deepEqual(p.j, { ok: false, reason: 'missing', from: 0 }); assert.equal(W.drive.size, 0, 'nothing in Drive until every piece is right'); assert.equal((await end()).j.verified, 28);
  for (const wrong of [{ note_id: 'x' }, { total_parts: 0 }, { total_parts: 99999 }, { proof: 'x' }, { total_bytes: -1 }]) assert.equal((await go('voice_finalize', { token: me.token, body: n.end(wrong) })).s, 400);
});
test('a last piece that turns up late goes into the same file', async () => {
  fresh(); const me = await signIn(), at = 1767326400000, all = note([['first.mp4', 6000], ['second.mp4', 4000]], { at }), short = note([['first.mp4', 6000]], { at }); short.id = all.id;
  const id = all.id, early = (b) => { const h = { v: 1, note_id: id, bundle: 0, pieces: short.pieces.map((p) => ({ seq: p.seq, seg: p.seg, ms: p.ms, bytes: p.data.length, sha256: p.sha256 })) }, t = Buffer.from(JSON.stringify(h)), n = Buffer.alloc(4); n.writeUInt32BE(t.length); return Buffer.concat([n, t, ...short.pieces.map((p) => p.data)]); };
  await go('voice_chunk', { token: me.token, body: early() }); assert.equal((await go('voice_finalize', { token: me.token, body: short.end({ note_id: id }) })).j.verified, 7); const was = files()[0]; await sendAll(all, { token: me.token }); assert.equal((await go('voice_finalize', { token: me.token, body: all.end() })).j.verified, 14);
  assert.deepEqual([files().length, W.creates, W.updates], [1, 1, 1]); assert.ok(files()[0].data.length > was.data.length); assert.match(files()[0].name, /0m10s/);
});
test('Drive is not connected: the phone is told, and nothing leaves it', async () => {
  for (const no of [['HQ_DRIVE_REFRESH_TOKEN'], ['HQ_VOICE_FOLDER_ID'], ['HQ_DRIVE_CLIENT_ID', 'HQ_DRIVE_CLIENT_SECRET']]) { fresh({ no }); const me = await signIn(), n = note(TWO); assert.deepEqual((await go('voice_status', { token: me.token })).j, { ok: true, drive: false }); const r = await go('voice_finalize', { token: me.token, body: n.end() }); assert.deepEqual([r.s, r.j], [200, { ok: false, reason: 'drive-off' }]); assert.equal(W.count(/googleapis/), 0); }
  fresh(); W.signIn = false; const me = await signIn(), n = note(TWO); assert.equal((await go('voice_status', { token: me.token })).j.drive, false, 'Google does not take the sign-in'); await sendAll(n, { token: me.token }); assert.equal((await go('voice_finalize', { token: me.token, body: n.end() })).j.reason, 'drive-off'); W.signIn = true; assert.equal((await go('voice_finalize', { token: me.token, body: n.end() })).j.verified, 14);
  fresh(); const you = await signIn(); W.faults.push({ when: /oauth2/, times: 1, give: () => { throw new Error('no line'); } }); assert.equal((await go('voice_status', { token: you.token })).s, 503, 'a passing fault is not "not connected"');
});
test('a microphone that changed in the middle gives two numbered files, and not a word less', async () => {
  fresh(); const me = await signIn(), n = note([['first.mp4', 6000], ['headset.mp4', 3000]]); await sendAll(n, { token: me.token }); for (let i = 0; i < 2; i++) assert.equal((await go('voice_finalize', { token: me.token, body: n.end() })).j.verified, 14);
  assert.deepEqual(files().map((x) => x.name.split(' · ').pop()), ['part 1 of 2.m4a', 'part 2 of 2.m4a']); assert.equal(W.creates, 2);
});

/* ---------- words: off ---------- */
test('the words step is off: no paid call, even with a key in the settings', async () => {
  for (const env of [{}, { OPENAI_API_KEY: 'test-key' }, { OPENAI_API_KEY: 'test-key', TRANSCRIBE_API_APPROVED: 'false' }, { OPENAI_API_KEY: 'test-key', TRANSCRIBE_API_APPROVED: 'TRUE' }, { OPENAI_API_KEY: 'test-key', TRANSCRIBE_API_APPROVED: '1' }, { TRANSCRIBE_API_APPROVED: 'true' }]) { fresh({ env }); const me = await signIn(), n = note(TWO); await sendAll(n, { token: me.token }); assert.equal((await go('voice_finalize', { token: me.token, body: n.end() })).j.words, 'off'); assert.deepEqual([W.strange, files().length], [[], 1]); }
  assert.deepEqual(REC.PAID, { url: 'https://api.openai.com/v1/audio/transcriptions', model: 'gpt-transcribe', perMinute: 0.0045 }); assert.equal(Math.round(REC.PAID.perMinute * 60 * 100) / 100, 0.27);
  for (const f of ['api/_hq/voice-recorder.js', 'api/_hq/voice-stitch.js', 'api/_hq/index.js', 'hq/hq-recorder.js', 'hq/hq-app.js']) assert.doesNotMatch(read(f), /whisper-1|gpt-4o[\w-]*transcribe/, f + ' names a model that is being shut off');
});
test('the words step, once it is turned on: our own $0 server first, then the approved paid one. A fault never hurts the sound', async () => {
  const at = 1767326400000, gaps = [{ paused_at_ms: at + 6000, resumed_at_ms: at + 71000 }], run = async (env, set) => { fresh({ env }); Object.assign(W, set); const me = await signIn(), n = note(TWO, { at, gaps }); await sendAll(n, { token: me.token }); return (await go('voice_finalize', { token: me.token, body: n.end() })).j; };
  const own = 'http://127.0.0.1:9911/v1/audio/transcriptions', say = ['Call the shop back at noon', 'and order two more']; assert.equal((await run({ HQ_LOCAL_WORDS_URL: own, OPENAI_API_KEY: 'test-key', TRANSCRIBE_API_APPROVED: 'true' }, { wordsAt: own, say })).words, 'complete');
  assert.equal(W.words.length, 2); assert.ok(W.words.every((x) => x.key === '' && x.model === 'faster-whisper'), 'our own server never gets the paid key'); const t = files().find((x) => /words\.txt$/.test(x.name)).data.toString('utf8'); assert.equal(t, 'Call the shop back at\n\nCall the shop back at noon\n\n[Call/Lock Pause: 00:06–01:11]\n\nand order two more\n'); assert.equal(files().length, 2);
  assert.equal((await run({ OPENAI_API_KEY: 'test-key', TRANSCRIBE_API_APPROVED: 'true' }, { wordsAt: REC.PAID.url, say })).words, 'complete'); assert.ok(W.words.every((x) => x.model === 'gpt-transcribe' && x.key === 'Bearer test-key' && /\.m4a$/.test(x.name)));
  assert.deepEqual(await run({ HQ_LOCAL_WORDS_URL: own }, { wordsAt: own, say: null }), { ok: true, verified: 14, words: 'failed' }); assert.equal(files().length, 1);
});

/* ---------- joining ---------- */
const join = (...list) => stitch(list.map(([file, ms, mime], i) => ({ idx: i + 1, mime: mime || 'audio/mp4', data: Buffer.isBuffer(file) ? file : clip(file), ms })), { at: 1767326400000 });
test('joined sound: same frames in the same order, the full length, and a file a second join reads the same way', () => {
  const [x] = join(['first.mp4', 6000], ['second.mp4', 4000]); assert.deepEqual([x.ext, x.raw, x.from], ['m4a', false, [1, 2]]); assert.ok(Math.abs(x.ms - 10064) < 60, x.ms); assert.equal(x.data.toString('latin1', 4, 12), 'ftypM4A '); assert.ok(x.data.indexOf('moov') < x.data.indexOf('mdat'), 'the index comes first');
  const [again] = join([x.data, 10000]); assert.ok(again.data.subarray(again.data.indexOf('mdat')).equals(x.data.subarray(x.data.indexOf('mdat'))), 'the sound itself did not change'); assert.equal(Math.round(again.ms), Math.round(x.ms));
  const [w] = join(['first.webm', 5000, 'audio/webm'], ['second.webm', 3000, 'audio/webm']); assert.deepEqual([w.ext, w.raw], ['webm', false]); assert.ok(Math.abs(w.ms - 8040) < 60, w.ms); for (const [f, e] of [[x, 'm4a'], [w, 'webm']]) { const s = length(f.data, e); if (s !== null) assert.ok(Math.abs(s * 1000 - f.ms) < 40, s); }
});
test('no words are ever dropped: a stretch that cannot be read fully is kept just as it came', () => {
  const b = clip('first.mp4'), hole = Buffer.concat([b.subarray(0, 9000), Buffer.alloc(5000, 1), b.subarray(9000)]); for (const [why, x, ms] of [['its opening is gone', b.subarray(3000), 6000], ['strange bytes inside', hole, 6000], ['much shorter than the phone says', b, 60000], ['not sound at all', Buffer.alloc(9000, 7), 3000]]) { const r = join([x, ms], ['second.mp4', 4000]); assert.equal(r.length, 2, why); assert.equal(r[0].raw, true, why); assert.ok(r[0].data.equals(x), why); assert.equal(r[1].raw, false); }
  const cut = join([b.subarray(0, b.length - 100), 6000], ['second.mp4', 4000]); assert.equal(cut.length, 1, 'half a last frame holds no sound, so the rest still joins'); assert.ok(cut[0].ms > 9900);
});
test('an hour of sound joins in a moment', () => {
  const t = Date.now(), list = Array.from({ length: 600 }, () => ['first.mp4', 6000]), [x] = join(...list); assert.equal(x.raw, false); assert.ok(x.ms > 3590000 && x.ms < 3650000, x.ms); assert.ok(Date.now() - t < 20000); const s = length(x.data, 'm4a'); if (s !== null) assert.ok(Math.abs(s * 1000 - x.ms) < 100);
});

/* ---------- house rules ---------- */
test('house rules: still 12 server files, no logs, no keys, the phone may use its microphone on /hq/ only', () => {
  assert.equal(fs.readdirSync(new URL('api/', ROOT)).filter((f) => f.endsWith('.js')).length, 12); for (const f of ['api/_hq/voice-recorder.js', 'api/_hq/voice-stitch.js', 'hq/hq-recorder.js']) { const s = read(f); assert.doesNotMatch(s, /console\./, f); assert.doesNotMatch(s, /AIza|sk-[A-Za-z0-9]{20}|vercel_blob_rw_[A-Za-z0-9]{8,}_|ya29\.|1\/\/0/, f); }
  const v = JSON.parse(read('vercel.json')), on = v.headers.filter((h) => h.headers.some((x) => x.key === 'Permissions-Policy' && x.value === 'microphone=(self)')).map((h) => h.source).sort(); assert.deepEqual(on, ['/hq', '/hq/(.*)']);
  const sw = read('hq/sw.js'); for (const f of ['/hq/', '/hq/hq-app.css', '/hq/hq-app.js', '/hq/hq-recorder.js']) assert.ok(sw.includes('"' + f + '"') || sw.includes("'" + f + "'"), f + ' opens with no signal'); const r = read('hq/hq-recorder.js'); for (const w of ['Paused, tap to keep going', 'ava_hq_recorder_v1', '52428800', '604800000']) assert.ok(r.includes(w), w);
});
