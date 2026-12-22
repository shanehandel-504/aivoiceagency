// node --test tools/tests/wire-v5.test.mjs · Dec 22 2026 (BOX-023, BOX-024A) · the media importer and the closer film picker.
// Stand-in bytes only: no picture, no sound, no network. Every file lives in a throwaway folder.
import test from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'; import { tmpdir } from 'node:os'; import path from 'node:path';
import { main } from '../wire-v5-audio-and-concierge.mjs';
const CORE = createRequire(import.meta.url)('../../assets/js/clean-2027.js');
process.env.PATH = '';   // the byte fixtures hold no real media, so the loudness, codec and tag checks stay out of this test

const box = (k, b = Buffer.alloc(0)) => { const h = Buffer.alloc(8); h.writeUInt32BE(8 + b.length, 0); h.write(k, 4, 'latin1'); return Buffer.concat([h, b]); };
function mp4(secs, salt) { const v = Buffer.alloc(100); v.writeUInt32BE(1000, 12); v.writeUInt32BE(secs * 1000, 16); return Buffer.concat([box('ftyp', Buffer.from('isom\0\0\0\0isom')), box('moov', box('mvhd', v)), box('mdat', Buffer.from(salt))]); }
const PLAYER = '<div class="cp" data-call data-len="73.148" data-event="play_call_hero"><button type="button" class="cp-b" aria-label="Play"></button><div class="cp-t"><span>Old</span><span class="cp-time">0:00 / 1:13</span></div><audio preload="none"><source src="/audio/calls/old-call.m4a" type="audio/mp4"><source src="/audio/calls/old-call.mp3" type="audio/mpeg"></audio></div>';
function kit() {
  const base = mkdtempSync(path.join(tmpdir(), 'wire-')), root = path.join(base, 'ava'), aic = path.join(base, 'aic'), drop = path.join(base, 'drop');
  for (const d of [path.join(root, 'assets/video'), aic, drop]) mkdirSync(d, { recursive: true });
  writeFileSync(path.join(root, 'index.html'), '<body>' + PLAYER + '</body>'); writeFileSync(path.join(root, 'assets/video/explainer.json'), JSON.stringify({ approved: false }));
  const put = (n, b) => writeFileSync(path.join(drop, n), b);
  put('new-call.m4a', mp4(70, 'call')); put('new-call.mp3', 'mp3'); put('f.mp4', mp4(28, 'tall')); put('w.mp4', mp4(28, 'wide')); put('f.jpg', 'jpg'); put('f.vtt', 'WEBVTT\n'); put('w.vtt', 'WEBVTT\n\nNOTE wide\n');
  const said = []; const go = (...x) => { const l = console.log, e = console.error; console.log = console.error = (s) => said.push(String(s)); try { return main(['--from', drop, '--root', root, '--aic', aic, '--no-probe', ...x]); } finally { console.log = l; console.error = e; } };
  return { root, put, go, said, page: () => readFileSync(path.join(root, 'index.html'), 'utf8'), slots: () => JSON.parse(readFileSync(path.join(root, 'assets/video/explainer.json'), 'utf8')), has: (p) => existsSync(path.join(root, p)) };
}
const CALL = { id: 'new-call', site: 'ava', replaces: 'old-call', files: { m4a: 'new-call.m4a', mp3: 'new-call.mp3' } };
const FILM = { mp4: 'f.mp4', vtt: 'f.vtt', poster: 'f.jpg', title: 'Your Next Step' };

for (const name of ['calls.json', 'audio-manifest-v5-2027.json', 'explainer-handoff-v10.json'])
  test('one file with both halves lands both: ' + name, () => {
    const k = kit(); k.put(name, JSON.stringify({ calls: [CALL], films: { ava_booked: FILM } })); assert.equal(k.go('--write'), 0, k.said.join('\n'));
    assert.match(k.page(), /\/audio\/calls\/new-call\.m4a\?v=/); assert.match(k.page(), /0:00 \/ 1:10/); assert.ok(k.has('audio/calls/new-call.mp3'));
    const s = k.slots().ava_booked; assert.match(s.mp4, /^\/assets\/video\/closer\/ava_booked-9x16-/); assert.equal(s.approved, false); assert.ok(k.has(s.mp4.slice(1)));
  });
test('a broken film inside calls.json is reported', () => { const k = kit(); k.put('calls.json', JSON.stringify({ calls: [], films: { ava_booked: { ...FILM, mp4: 'gone.mp4' } } })); assert.equal(k.go(), 1); assert.match(k.said.join('\n'), /film ava_booked: mp4 file not found/); });
test('a "slots" section and a films list work too', () => {
  let k = kit(); k.put('calls.json', JSON.stringify({ calls: [CALL], slots: { ava_booked: FILM } })); assert.equal(k.go('--write'), 0); assert.ok(k.slots().ava_booked.mp4);
  k = kit(); k.put('explainer-handoff-v10.json', JSON.stringify({ films: [{ slot: 'ava_unbooked', ...FILM }] })); assert.equal(k.go('--write'), 0); assert.ok(k.slots().ava_unbooked.mp4);
  k = kit(); k.put('explainer-handoff-v10.json', JSON.stringify({ films: { 'concierge-ava-booked-28s': FILM, 'wybi-ep01-same-call': FILM } })); assert.equal(k.go('--write'), 0); assert.ok(k.slots().ava_booked.mp4); assert.match(k.said.join('\n'), /left out, not a closer film: wybi-ep01-same-call/);
  k = kit(); k.put('calls.json', JSON.stringify({ calls: [], films: {} })); assert.equal(k.go(), 1); assert.match(k.said.join('\n'), /no calls and no films/);
});
test('two files, one half each, still work, and slot keys may sit at the top', () => { const k = kit(); k.put('audio-manifest-v5-2027.json', JSON.stringify({ calls: [CALL] })); k.put('explainer-handoff-v10.json', JSON.stringify({ ava_booked: FILM })); assert.equal(k.go('--write'), 0, k.said.join('\n')); assert.match(k.page(), /new-call\.m4a/); assert.ok(k.slots().ava_booked.mp4); });
test('the same call or film in two files lands once, and two versions of it stop the run', () => {
  let k = kit(); const m = { calls: [CALL], films: { ava_booked: FILM } }; k.put('calls.json', JSON.stringify(m)); k.put('explainer-handoff-v10.json', JSON.stringify(m)); assert.equal(k.go(), 0, k.said.join('\n')); assert.equal(k.said.filter((s) => /^ok +call new-call/.test(s)).length, 1); assert.equal(k.said.filter((s) => /^ok +film ava_booked/.test(s)).length, 1);
  k = kit(); k.put('other.mp4', mp4(28, 'other')); k.put('calls.json', JSON.stringify(m)); k.put('explainer-handoff-v10.json', JSON.stringify({ films: { ava_booked: { ...FILM, mp4: 'other.mp4' } } })); assert.equal(k.go(), 1); assert.match(k.said.join('\n'), /film ava_booked: named in two files/);
});
test('the same film with other details in two files stops the run, whichever file is read first', () => {
  const hex = 'a'.repeat(64), two = (a, b) => { const k = kit(); k.put('calls.json', JSON.stringify({ calls: [CALL], films: { ava_unbooked: { ...FILM, ...a } } })); k.put('explainer-handoff-v10.json', JSON.stringify({ films: { 'concierge-ava-unbooked-28s': { ...FILM, ...b } } })); return [k.go('--write'), k.said.join('\n'), k]; };
  for (const [key, x] of [['both', { both: true }], ['title', { title: 'Another Title' }], ['title', { title: '' }], ['description', { description: 'What happens next.' }], ['note', { note: 'Another note.' }], ['captions', { captions: 'in-picture' }], ['sha256', { sha256: { mp4: hex } }]])
    for (const pair of [[x, {}], [{}, x]]) { const [c, t, k] = two(...pair); assert.equal(c, 1, key); assert.ok(t.includes('film ava_unbooked: named in two files, and they are not the same (' + key + ')'), key + '\n' + t); assert.equal(k.slots().ava_unbooked, undefined); assert.ok(!k.has('audio/calls/new-call.m4a')); }
  const [c, t, k] = two({}, { both: false, title: ' Your  Next Step ', note: 'Made with AI.' }); assert.equal(c, 0, t); assert.ok(k.slots().ava_unbooked.mp4);   // the same thing said another way is no conflict
  assert.equal(two({ both: true }, { both: true })[0], 0);
});
test('the same call with another title or checksum in two files stops the run', () => {
  for (const [key, x] of [['title', { title: 'Another Call' }], ['sha256', { sha256: { m4a: 'b'.repeat(64) } }]]) { const k = kit(); k.put('calls.json', JSON.stringify({ calls: [CALL] })); k.put('explainer-handoff-v10.json', JSON.stringify({ calls: [{ ...CALL, ...x }] })); assert.equal(k.go(), 1); assert.ok(k.said.join('\n').includes('call new-call: named in two files, and they are not the same (' + key + ')')); }
});
test('--only films lands the films while a call still waits for a fix', () => { const k = kit(); k.put('explainer-handoff-v10.json', JSON.stringify({ calls: [{ ...CALL, files: { m4a: 'gone.m4a', mp3: 'gone.mp3' } }], films: { ava_booked: FILM } })); assert.equal(k.go(), 1); assert.equal(k.go('--only', 'films', '--write'), 0, k.said.join('\n')); assert.ok(k.slots().ava_booked.mp4); assert.match(k.page(), /old-call\.m4a/); assert.equal(k.go('--only', 'sound'), 2); });
test('a wide film needs its own captions unless the words are in the picture', () => {
  const run = (x) => { const k = kit(); k.put('explainer-handoff-v10.json', JSON.stringify({ films: { ava_booked: { ...FILM, mp4Wide: 'w.mp4', ...x } } })); const c = k.go(); return [c, k.said.join('\n')]; };
  const [c, t] = run({}); assert.equal(c, 1); assert.match(t, /film ava_booked: no captions for the wide film/);
  assert.equal(run({ vttWide: 'w.vtt' })[0], 0); assert.equal(run({ captions: 'in-picture' })[0], 0);
});
test('the page falls back to the phone captions on a wide screen, and never the other way', () => {
  const U = 'https://aivoiceagency.ai/v/', s = { approved: false, mp4: U + 'f.mp4', vtt: U + 'f.vtt', mp4Wide: U + 'w.mp4', vttWide: '' }, f = (x, wide) => CORE.film({ approved: false, ava_booked: { ...s, ...x } }, 'ava_booked', true, wide);
  assert.equal(f({}, true).mp4, U + 'w.mp4'); assert.equal(f({}, true).vtt, U + 'f.vtt'); assert.equal(f({ vttWide: U + 'w.vtt' }, true).vtt, U + 'w.vtt'); assert.equal(f({ vttWide: 'https://elsewhere.example/w.vtt' }, true).vtt, U + 'f.vtt');
  assert.equal(f({ vttWide: U + 'w.vtt' }, false).vtt, U + 'f.vtt'); assert.equal(CORE.film({ approved: false, ava_booked: s }, 'ava_booked', false, true), null);
});
test('the two copies of clean-2027.js in this repo are the same', () => { const r = (p) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8'); assert.equal(r('assets/js/clean-2027.js'), r('ai100x/assets/js/clean-2027.js')); });
