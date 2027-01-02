// Voice recorder gate for /hq/ (Jan 1 2027, Ticket 4). Local, $0, nothing leaves this machine, a made-up passcode on every run.
//   node scripts/hq-gate/voice.js                     every group, prints JSON, exits 1 on any fail. About a minute
//   ONLY=offline,full node scripts/hq-gate/voice.js   only those groups. OUT=folder is where the pictures go, SHOTS=all takes them at all four sizes
// A real Chromium records from a pretend microphone that plays a rising tone, so a missing or misplaced piece shows up in the finished file.
// The private store and Google Drive are stand-ins (voice-world.js). Every group has its own server, browser and made-up Drive.
//   offline   no signal and no sign-in: recording, the phone's own store, then sign-in, 30-second bundles and ONE Drive file, the 7-day clean-up
//   closed    the whole browser is killed in the middle of a note, and a page is closed in the middle of a note
//   paused    a call, a locked screen, another app: last words saved, microphone off, the banner, the same note goes on. Shaky double taps
//   full      the warning before a note when the phone is nearly full, a phone that fills up in the middle of one, one that is full from the start
//   weak      bad signal, Drive not connected, a changed passcode
//   again     a note made after Lock, two open windows, signal that comes back without a word, a last piece that comes very late
//   hour      SIMULATED hour: 1,200 pieces, 22.5 MB, from a pretend recorder and a pretend clock
//   looks     every state at four screen sizes: button size, contrast, no sideways scroll, no console errors, all seven tabs
//   desk      tap-count cards on Pulse, and the Inbox warning with its 4-second Undo on a made-up zz-test-noop card
// This is NOT a real iPhone. Gates 4.1 to 4.6 (20 minutes in airplane mode, a real call, screen lock, a hard close, a full phone, one hour)
// stay open until they are run on the phone itself.
'use strict';
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), { spawn, spawnSync, execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..'), OUT = process.env.OUT || path.join(__dirname, 'shots'), NAMES = ['paused', 'weak', 'again', 'offline', 'hour', 'full', 'closed', 'looks', 'desk'];

/* ---------- the parent: four groups at a time ---------- */
if (!process.env.GROUP) {
  const todo = (process.env.ONLY || NAMES.join(',')).split(',').filter(Boolean), res = {}, t0 = Date.now(); let at = 0;
  const run = (name) => new Promise((done) => {
    const k = spawn(process.execPath, [__filename], { env: Object.assign({}, process.env, { GROUP: name, PORT: String(8781 + NAMES.indexOf(name)) }), stdio: ['ignore', 'pipe', 'inherit'] }); let out = '';
    k.stdout.on('data', (d) => { out += d; }); k.on('close', () => { let j; try { j = JSON.parse(out.trim().split('\n').pop()); } catch (e) { j = { passed: 0, fails: ['the group stopped early: ' + out.slice(-300)] }; } res[name] = j; done(); });
  });
  const lane = async () => { while (at < todo.length) await run(todo[at++]); };
  Promise.all([lane(), lane(), lane(), lane()]).then(() => {
    const fails = Object.values(res).reduce((n, r) => n + r.fails.length, 0), passed = Object.values(res).reduce((n, r) => n + r.passed, 0);
    console.log(JSON.stringify(res, null, 1)); console.log((fails ? 'FAIL' : 'PASS') + ' · ' + passed + ' checks passed, ' + fails + ' failed · ' + Math.round((Date.now() - t0) / 1000) + ' s · real iPhone gates 4.1 to 4.6: NOT YET RUN ON REAL IPHONE'); process.exit(fails ? 1 : 0);
  });
  return;
}

/* ---------- one group: its server ---------- */
const PORT = Number(process.env.PORT), BASE = 'http://localhost:' + PORT, { chromium } = require('playwright'), { world, SETTINGS } = require('./voice-world.js');
const hq = require(ROOT + '/api/_hq/index.js'), BOARD = require(ROOT + '/api/_hq/board.js'), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'hq-voice-'));
const S = { dark: false, W: world(), voice: [], before: null }, R = { passed: 0, fails: [], seen: {} }; let CODE = '';
const ok = (name, good, got) => { if (good) R.passed++; else R.fails.push(name + (got === undefined ? '' : ' · got ' + JSON.stringify(got).slice(0, 400))); };
const newCode = () => { CODE = Array.from({ length: 4 + crypto.randomInt(5) }, () => crypto.randomInt(10)).join(''); process.env.HQ_PASSCODE_HASH = hq.hashFor(CODE); };
Object.assign(process.env, SETTINGS); for (const k of ['HQ_LOCAL_WORDS_URL', 'TRANSCRIBE_API_APPROVED', 'OPENAI_API_KEY', 'ANALYTICS_BRIDGE_TOKEN']) delete process.env[k];
newCode(); hq._fetch = (u, o) => S.W.f(u, o); hq._cert = async () => ({ days: 60, until: '2027-02-26', trusted: true });
BOARD.get = async () => ({ ok: true, at: '', html: require('./board-fixture.js') }); BOARD.links = async () => ({ ok: true, at: '', rooms: [], deals: [] });
// The header lines come from vercel.json itself, so a wrong line there fails here.
const HEADS = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')).headers, headsFor = (p) => HEADS.filter((x) => { try { return new RegExp('^' + x.source + '$').test(p); } catch (e) { return false; } }).flatMap((x) => x.headers);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.json': 'application/json', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.mp4': 'video/mp4', '.webm': 'audio/webm', '.wav': 'audio/wav' };
const srv = http.createServer(async (q, s) => {
  const u = new URL(q.url, BASE), p = decodeURIComponent(u.pathname);
  if (S.dark) return q.socket.destroy();                                   // no signal: nobody answers
  if (p === '/api/hq') {
    const op = u.searchParams.get('op') || ''; if (/^voice_/.test(op)) { S.voice.push(op); if (S.before && await S.before(op, q, s)) return; }
    q.query = Object.assign({ fn: 'hq' }, Object.fromEntries(u.searchParams)); return require(ROOT + '/api/analytics.js')(q, s);
  }
  for (const h of headsFor(p)) s.setHeader(h.key, h.value);
  let f = p.startsWith('/__tmp/') ? path.join(TMP, path.basename(p)) : path.join(ROOT, p.endsWith('/') ? p + 'index.html' : p); if (!f.startsWith(ROOT) && !f.startsWith(TMP)) { s.statusCode = 403; return s.end(); }
  fs.readFile(f, (e, b) => {
    if (e) { s.statusCode = 404; return s.end(); } s.setHeader('Content-Type', TYPES[path.extname(f)] || 'application/octet-stream'); s.setHeader('Accept-Ranges', 'bytes');
    const r = /bytes=(\d+)-(\d*)/.exec(q.headers.range || ''); if (r) { const a = +r[1], z = r[2] ? +r[2] : b.length - 1; s.statusCode = 206; s.setHeader('Content-Range', `bytes ${a}-${z}/${b.length}`); return s.end(b.subarray(a, z + 1)); } s.end(b);
  });
});

/* ---------- its browser ---------- */
const has = (x) => !spawnSync(x, ['-version']).error, FF = has('ffmpeg') && has('ffprobe'), TONE = path.join(TMP, 'tone.wav');
// The pretend microphone plays 300 Hz at second 0 and rises 20 Hz every second. It starts again each time the microphone is opened.
if (FF) spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', "aevalsrc='0.5*sin(2*PI*(300*t+10*t*t))':s=48000:d=90", '-c:a', 'pcm_s16le', TONE]); else R.seen.sound = 'ffmpeg is not on this machine: the length and tone checks were skipped';
const ARGS = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'].concat(FF ? ['--use-file-for-fake-audio-capture=' + TONE] : []);
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, permissions: ['microphone'] };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Runs before the page's own code: it keeps hold of every microphone stream, counts the keep-awake requests, and can play "the screen was locked".
const SPY = () => {
  window.__mic = []; window.__wake = { on: 0, off: 0, type: '' };
  const g = navigator.mediaDevices && navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); if (g) navigator.mediaDevices.getUserMedia = (o) => g(o).then((s) => { window.__mic.push(s); return s; });
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: (type) => { window.__wake.on++; window.__wake.type = type; const x = new EventTarget(); x.release = () => { window.__wake.off++; x.dispatchEvent(new Event('release')); return Promise.resolve(); }; return Promise.resolve(x); } } });
  window.__hide = (v) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (v ? 'hidden' : 'visible') }); document.dispatchEvent(new Event('visibilitychange')); };
};
async function page(c) {
  const p = await c.newPage(); p.errs = []; await p.addInitScript(SPY);
  p.on('console', (m) => { if (m.type() === 'error' && !S.dark && !(S.quiet && S.quiet.test(m.text()))) p.errs.push(m.text()); }); p.on('pageerror', (e) => p.errs.push(e.message)); return p;
}
const press = (p, sel) => p.locator(sel).filter({ visible: true }).first()[p.viewportSize().width < 900 ? 'tap' : 'click']();
const look = (p) => p.evaluate(() => { const c = [...document.querySelectorAll('.rec')].find((x) => x.offsetParent) || document.querySelector('.rec'), q = (s) => c.querySelector(s).textContent; return { s: c.getAttribute('data-s'), say: q('.rec-say'), phone: q('.rec-phone'), sent: q('.rec-sent'), drive: q('.rec-drive'), msg: q('.rec-msg'), clock: q('.rec-clock'), fin: !c.querySelector('.rec-fin').hidden }; });
const until = (p, want, ms) => p.waitForFunction((w) => { const c = [...document.querySelectorAll('.rec')].find((x) => x.offsetParent); return !!c && Object.entries(w).every(([k, v]) => k === 's' ? c.getAttribute('data-s') === v : new RegExp(v).test(c.querySelector('.rec-' + k).textContent)); }, want, { timeout: ms || 15000, polling: 40 }).catch(async (e) => { throw new Error('waited for ' + JSON.stringify(want) + ' but the card says ' + JSON.stringify(await look(p).catch(() => null)) + ' | ' + String(e.stack || e).split('\n').filter((l) => /voice\.js:\d+/.test(l)).map((l) => l.trim().split('/').pop()).join(' | ')); });
// The phone's own store, read the way a stranger to the recorder would: every piece's fingerprint is worked out again here.
const phone = (p, all) => p.evaluate((all) => new Promise((done, no) => {
  const r = indexedDB.open('ava_hq_recorder_v1', 1); r.onupgradeneeded = () => r.transaction.abort(); r.onerror = () => no(new Error('no store on the phone'));
  r.onsuccess = () => { const d = r.result, t = d.transaction(['notes', 'chunks']), out = {}; t.objectStore('notes').getAll().onsuccess = (e) => { out.notes = e.target.result; }; t.objectStore('chunks').getAll().onsuccess = (e) => { out.rows = e.target.result.filter((x) => all || !/^zz_/.test(x.note_id)); };   // zz_ rows are only the app asking the phone for room
    t.oncomplete = async () => { d.close(); for (const x of out.rows) { x.again = [...new Uint8Array(await crypto.subtle.digest('SHA-256', x.audio_blob))].map((v) => v.toString(16).padStart(2, '0')).join(''); x.size = x.audio_blob.byteLength; delete x.audio_blob; } done(out); }; };
}), !!all);
const whole = (rows) => rows.length > 0 && rows.every((x, i) => x.part_seq === i + 1 && x.again === x.sha256_hex && x.size === x.byte_length && x.size > 0);
async function ready(p) {                    // the first visit, with signal: the app is saved on the phone for later
  await p.goto(BASE + '/hq/', { waitUntil: 'networkidle' });
  await p.waitForFunction(async () => { const k = await caches.keys(); if (!k.length || !navigator.serviceWorker.controller) return false; const c = await caches.open(k[0]); return !!(await c.match('/hq/')) && !!(await c.match('/hq/hq-recorder.js', { ignoreSearch: true })); }, null, { timeout: 15000 });
}
async function signal(c, on) { S.dark = !on; await c.setOffline(!on); }
async function signIn(p) { for (const d of CODE) await press(p, `#pad [data-k="${d}"]`); await press(p, '#pad-go'); await p.waitForSelector('#app:not([hidden])', { timeout: 10000 }); }
// The app counts two taps within 0.7 seconds as one shaky tap. So these taps are never that close together.
async function tapRec(p) { await wait(800 - (Date.now() - (p.tapped || 0))); await press(p, '.rec-btn'); p.tapped = Date.now(); }
// Two taps a third of a second apart, the way a shaky thumb does it.
async function shaky(p) { const r = await p.locator('.rec-btn').filter({ visible: true }).first().boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2; await p.touchscreen.tap(x, y); await wait(300); await p.touchscreen.tap(x, y); }

/* ---------- the finished sound ---------- */
const files = () => [...S.W.drive.values()].filter((x) => x.data);
const ext = (x) => x.name.split('.').pop();
const save = (x) => { const f = path.join(TMP, crypto.randomBytes(4).toString('hex') + '.' + ext(x)); fs.writeFileSync(f, x.data); return f; };
const long = (x) => FF ? Number(String(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', save(x)]).stdout)) : null;
// A real player in the page plays the finished file from the first moment to the last, four times as fast. One unbroken stretch: no hole.
const plays = async (p, x) => { const r = await p.evaluate((u) => new Promise((done) => { const a = new Audio(u), t = setTimeout(() => end('stuck'), 20000), end = (how) => { clearTimeout(t); done({ how, long: a.duration, at: a.currentTime, parts: Array.from({ length: a.played.length }, (v, i) => [a.played.start(i), a.played.end(i)]) }); }; a.playbackRate = 4; a.onended = () => end('ended'); a.onerror = () => end('error ' + (a.error && a.error.code)); a.play().catch((e) => end(String(e))); }), '/__tmp/' + path.basename(save(x)));
  return Object.assign(r, { good: r.how === 'ended' && r.parts.length === 1 && r.parts[0][0] < 0.1 && Math.abs(r.parts[0][1] - r.long) < 0.2 }); };
function pitch(x) {                          // the tone in the middle of every second of the finished file
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', save(x), '-f', 's16le', '-ac', '1', '-ar', '16000', 'pipe:1'], { maxBuffer: 1 << 28 }), b = r.stdout, n = Math.floor(b.length / 2), out = [];
  for (let s = 0; (s + 1) * 16000 <= n; s++) { let first = -1, last = -1, c = 0, was = 0; for (let i = s * 16000 + 4800; i < s * 16000 + 11200; i++) { const v = b.readInt16LE(i * 2); if (was < 0 && v >= 0) { const at = i - v / (v - was); if (first < 0) first = at; else c++; last = at; } was = v || was; } out.push(c ? Math.round(c * 16000 / (last - first)) : 0); }
  return { out, err: String(r.stderr).trim() };
}
// The finished file as a list of [Hz, seconds], for the groups where the pretend microphone is a tone this test sets by hand.
function tones(x) {
  const b = spawnSync('ffmpeg', ['-v', 'error', '-i', save(x), '-f', 's16le', '-ac', '1', '-ar', '16000', 'pipe:1'], { maxBuffer: 1 << 28 }).stdout, n = Math.floor(b.length / 2), out = [];
  for (let s = 0; s + 640 <= n; s += 640) { let c = 0, loud = 0; for (let i = s + 1; i < s + 640; i++) { const v = b.readInt16LE(i * 2); if (b.readInt16LE(i * 2 - 2) < 0 && v >= 0) c++; loud = Math.max(loud, Math.abs(v)); } const hz = loud < 600 ? 0 : Math.round(c * 25 / 500) * 500, l = out[out.length - 1]; if (l && l[0] === hz) l[1] += 0.04; else out.push([hz, 0.04]); }
  return out.filter((v) => v[1] > 0.05).map((v) => [v[0], Number(v[1].toFixed(2))]);
}
// A pretend microphone this test can "speak" into: window.__say(Hz). Every time the microphone is opened it starts at 500 Hz.
const SAY = () => { navigator.mediaDevices.getUserMedia = async () => { const a = new AudioContext(), o = a.createOscillator(), g = a.createGain(), d = a.createMediaStreamDestination(); g.gain.value = 0.5; o.frequency.value = 500; o.connect(g); g.connect(d); o.start(); await a.resume(); window.__say = (hz) => { o.frequency.value = hz; }; window.__mic.push(d.stream); return d.stream; }; };
const WEBM = () => { const was = MediaRecorder.isTypeSupported.bind(MediaRecorder); MediaRecorder.isTypeSupported = (t) => !/mp4/.test(t) && was(t); };   // a browser that only knows the second choice
const G = {};

/* ---------- no signal, no sign-in ---------- */
G.offline = async () => {
  const b = await chromium.launch({ args: ARGS }), c = await b.newContext(PHONE), p = await page(c);
  await ready(p); await signal(c, false); const again = await p.reload(); await p.waitForSelector('#rec-lock .rec-btn');
  ok('the lock screen and the recorder open with no signal, from the phone itself', again.fromServiceWorker() && await p.locator('#lock').isVisible() && !await p.locator('#app').isVisible());
  let x = await look(p); ok('it is ready to record before any sign-in', x.s === 'idle' && x.phone === 'Saved on phone: 0 pieces (00:00)' && x.sent === 'Uploaded: 0 of 0 pieces' && x.drive === 'Saved in Drive: 0 of 0 pieces', x);
  const t0 = Date.now(); await tapRec(p); await until(p, { s: 'recording' });
  await until(p, { phone: ' 1 pieces' }); let d = await phone(p); ok('the first 3 seconds are on the phone right away', d.rows.length === 1 && Date.now() - t0 < 5500 && d.rows[0].duration_ms > 2500 && d.rows[0].duration_ms < 3600, [Date.now() - t0, d.rows[0] && d.rows[0].duration_ms]);
  ok('a piece says everything the store needs', d.rows[0].sync_state === 'local_only' && d.rows[0].segment_idx === 1 && /^vn_\d{13}_[0-9a-f]{12}$/.test(d.rows[0].note_id) && /^[0-9a-f]{64}$/.test(d.rows[0].sha256_hex));
  const kept = await p.evaluate(() => navigator.storage.persisted ? navigator.storage.persisted() : null); R.seen.persist = kept;
  await until(p, { phone: ' 11 pieces' }, 45000); x = await look(p); ok('a full 30-second bundle waits on the phone: nothing was sent', S.voice.length === 0 && x.sent === 'Uploaded: 0 of 11 pieces' && x.drive === 'Saved in Drive: 0 of 11 pieces', [S.voice.length, x]);
  ok('the screen is kept awake', JSON.stringify(await p.evaluate(() => window.__wake)) === '{"on":1,"off":0,"type":"screen"}', await p.evaluate(() => window.__wake));
  await wait(1200); await tapRec(p); await until(p, { s: 'idle', msg: 'No signal' }); const made = Date.now() - t0;
  d = await phone(p); const n = d.notes[0], ms = d.rows.reduce((s, r) => s + r.duration_ms, 0);
  ok('every piece is whole: its fingerprint, size and place are right', whole(d.rows) && d.rows.length === 12, d.rows.length); ok('no piece is much longer than 3 seconds', d.rows.every((r) => r.duration_ms < 3900), d.rows.map((r) => r.duration_ms)); ok('the last short piece was saved too', d.rows[11].duration_ms < 2900 && d.rows[11].duration_ms > 200, d.rows[11].duration_ms);
  ok('the note adds up', d.notes.length === 1 && n.local_parts_saved === 12 && n.total_parts === 12 && n.duration_ms === ms && Math.abs(ms - made) < 2500 && n.segments_count === 1 && n.gaps.length === 0 && n.status === 'syncing' && n.transcript_status === 'pending' && n.drive_parts_verified === 0 && n.purge_after_ms === null, { made, ms, n });
  x = await look(p); ok('it says so in plain words', x.msg === 'No signal. Your note is safe on this phone. With signal, it goes up by itself.' && x.phone === `Saved on phone: 12 pieces (00:${String(Math.floor(ms / 1000)).padStart(2, '0')})` && x.sent === 'Uploaded: 0 of 12 pieces' && x.drive === 'Saved in Drive: 0 of 12 pieces', x);
  const mic = await p.evaluate(() => window.__mic.every((s) => s.getTracks().every((t) => t.readyState === 'ended')) && window.__wake.off === 1); ok('the microphone and the keep-awake are let go', mic);
  // Signal comes back. Nobody is signed in, so nothing may leave.
  await signal(c, true); await until(p, { msg: 'Enter your passcode once' }); x = await look(p); ok('with signal but no sign-in, no sound leaves the phone', x.msg === 'Your note is safe on this phone. Enter your passcode once and it goes up by itself.' && !S.voice.includes('voice_chunk') && !S.voice.includes('voice_finalize') && S.W.store.size === 0 && files().length === 0, [x.msg, S.voice]);
  await signIn(p); await until(p, { drive: '12 of 12 pieces' }, 20000); x = await look(p); ok('the passcode sends it by itself', x.msg === 'Done. Your note is in Google Drive.' && x.sent === 'Uploaded: 12 of 12 pieces' && x.s === 'idle', x);
  ok('12 pieces went up in 2 bundles and ONE Drive file was made', S.voice.filter((o) => o === 'voice_chunk').length === 2 && S.voice.filter((o) => o === 'voice_finalize').length === 1 && S.W.creates === 1 && S.W.updates === 0 && files().length === 1, [S.voice, S.W.creates]);
  const f = files()[0]; R.seen.file = { name: f.name, bytes: f.data.length, kind: n.mime_type, kbps: Math.round(f.data.length * 8 / ms) };
  ok('the file is in the right folder with the right name', JSON.stringify(f.parents) === '["test-folder"]' && /^\d{4}-\d\d-\d\d \d\d\.\d\d CT · voice note · 0m\d\ds\.(m4a|mp4|webm)$/.test(f.name), [f.parents, f.name]);
  if (FF) { const s = long(f), t = pitch(f), up = t.out.slice(1).map((v, i) => v - t.out[i]); R.seen.sound = { seconds: s, clock: ms / 1000, first: t.out[1], last: t.out[t.out.length - 1] }; ok('the finished file is as long as the recording, less the moment the pretend microphone takes to wake up', s <= ms / 1000 + 0.1 && ms / 1000 - s < 1, [s, ms / 1000]); ok('the file starts at the very first sound', Math.abs(t.out[0] - 310) <= 8, t.out[0]); ok('the tone rises 20 Hz every second from start to end: no piece is missing, doubled or out of place', !t.err && t.out.length >= 33 && up.every((v) => Math.abs(v - 20) <= 10), [t.err, t.out]); }
  d = await phone(p); const week = d.notes[0].purge_after_ms - Date.now(); ok('the pieces stay on the phone for 7 days after that', d.rows.length === 12 && d.rows.every((r) => r.sync_state === 'drive_ack') && d.notes[0].status === 'synced' && Math.abs(week - 604800000) < 60000, [d.rows.length, week]);
  // Clean-up: only after 7 days, and only when every piece was checked in Drive.
  const age = (id, fn) => p.evaluate(([i, body]) => new Promise((done) => { const r = indexedDB.open('ava_hq_recorder_v1', 1); r.onsuccess = () => { const t = r.result.transaction('notes', 'readwrite'), N = t.objectStore('notes'); N.get(i).onsuccess = (e) => { const m = e.target.result; new Function('m', body)(m); N.put(m); }; t.oncomplete = () => { r.result.close(); done(); }; }; }), [id, fn]);
  await p.reload({ waitUntil: 'networkidle' }); ok('opening the app again keeps it', (await phone(p)).rows.length === 12);
  await age(n.note_id, 'm.purge_after_ms = Date.now() - 1000; m.drive_parts_verified = 11;'); await p.reload({ waitUntil: 'networkidle' }); ok('a note with one unchecked piece is never cleaned up', (await phone(p)).rows.length === 12);
  await age(n.note_id, 'm.drive_parts_verified = 12;'); await p.reload({ waitUntil: 'networkidle' }); await wait(400); d = await phone(p); ok('a fully checked note leaves the phone after 7 days', d.rows.length === 0 && d.notes.length === 0, [d.rows.length, d.notes.length]); ok('Drive keeps the file', files().length === 1);
  ok('0 console errors', p.errs.length === 0, p.errs); await b.close();
};

/* ---------- the app dies in the middle of a note ---------- */
G.closed = async () => {
  const dir = path.join(TMP, 'phone'), start = async () => { const c = await chromium.launchPersistentContext(dir, Object.assign({ args: ARGS }, PHONE)); return { c, p: await page(c) }; };
  let { c, p } = await start(); await ready(p); await signal(c, false); await p.reload(); await p.waitForSelector('#rec-lock .rec-btn');
  await tapRec(p); await until(p, { s: 'recording', phone: ' 2 pieces' }, 20000); await wait(900); const before = await phone(p), id = before.notes[0].note_id, at = Date.now();
  // Not a polite goodbye: every process of this browser is killed at once, the way a phone ends an app.
  const pids = execFileSync('pgrep', ['-f', '--', '--user-data-dir=' + dir]).toString().trim().split('\n').map(Number).filter((x) => x && x !== process.pid); for (const x of pids) try { process.kill(x, 'SIGKILL'); } catch (e) {}
  await wait(700); for (const x of ['SingletonLock', 'SingletonCookie', 'SingletonSocket']) fs.rmSync(path.join(dir, x), { force: true });
  ({ c, p } = await start()); await c.setOffline(true); await p.goto(BASE + '/hq/'); await until(p, { s: 'paused' });
  let x = await look(p), d = await phone(p); const n = d.notes[0], g = n.gaps[0];
  ok('killed in the middle of a note, every saved piece is still there and whole', d.notes.length === 1 && n.note_id === id && whole(d.rows) && d.rows.length >= before.rows.length && d.rows.length >= 2, [before.rows.length, d.rows.length]);
  ok('it opens with the banner and says what happened', x.say === 'Paused, tap to keep going' && x.msg === 'Your last note was cut off. Every saved piece is here.' && x.fin && x.phone.startsWith('Saved on phone: ' + d.rows.length + ' pieces ('), x);
  ok('the time it stopped is written down', d.notes[0].gaps.length === 1 && g.reason === 'page_closed' && g.resumed_at_ct === null && /CT$/.test(g.paused_at_ct) && Math.abs(g.paused_at_ms - at) < 5500 && n.status === 'paused', [g, at]);
  await tapRec(p); await until(p, { s: 'recording' }); await wait(1900);
  // The second kind: swiped away. A phone first hides the app, then ends it.
  await p.evaluate(() => window.__hide(true)); await wait(400); await p.close(); p = await page(c); await p.goto(BASE + '/hq/'); await until(p, { s: 'paused' }); d = await phone(p); const m = d.notes[0];
  ok('tap to keep going stays in the SAME note, as a second stretch', d.notes.length === 1 && m.note_id === id && m.segments_count === 2 && m.segments.map((s) => s.idx).join() === '1,2' && m.gaps[0].resumed_at_ct !== null && m.gaps[0].resumed_at_ms > m.gaps[0].paused_at_ms, [d.notes.length, m.segments, m.gaps]);
  ok('the last words before the app was swiped away are saved', whole(d.rows) && d.rows.filter((r) => r.segment_idx === 2).reduce((q, r) => q + r.duration_ms, 0) > 1700, d.rows.map((r) => [r.segment_idx, r.duration_ms])); ok('no piece is much longer than 3 seconds', d.rows.every((r) => r.duration_ms < 3900), d.rows.map((r) => r.duration_ms)); R.seen.pieces = d.rows.map((r) => [r.segment_idx, r.duration_ms]);
  await press(p, '.rec-fin'); await until(p, { s: 'idle', msg: 'No signal' }); d = await phone(p); ok('Finish note closes it where it stopped', d.notes[0].status === 'syncing' && d.notes[0].gaps.length === 1 && d.notes[0].ended_at_ct !== null, d.notes[0].gaps);
  await signal(c, true); await until(p, { msg: 'Enter your passcode once' }); await signIn(p); await until(p, { msg: '^Done' }, 20000);
  const f = files(), ms = d.notes[0].duration_ms; ok('both stretches are in ONE Drive file with the pause written on it', f.length === 1 && S.W.creates === 1 && (f[0].description.match(/\[Call\/Lock Pause: \d\d:\d\d–\d\d:\d\d\]/g) || []).length === 1, f.map((y) => y.description));
  if (FF) { const s = long(f[0]), t = pitch(f[0]); R.seen.sound = { seconds: s, clock: ms / 1000, tone: t.out }; ok('the joined file plays clean from end to end', !t.err && s > 0 && ms / 1000 - s < 2 && s <= ms / 1000 + 0.1, [t.err, s, ms / 1000]); }
  const heard = await plays(p, f[0]); R.seen.player = heard; ok('a real player plays both stretches as one file, from the start to the end', heard.good && Math.abs(heard.long - ms / 1000) < 2, [heard, ms / 1000]);
  ok('0 console errors', p.errs.length === 0, p.errs); await c.close();
};

/* ---------- a call, a locked screen, another app ---------- */
// A phone can drop the app's store while the app sleeps. __lose('dead'): every step on it fails from now on. __lose('closed'): it is closed for real.
// __mum = true: the next save is really made, but the app hears that it failed.
const LOSE = () => {
  const real = IDBDatabase.prototype.transaction, known = new Set(), dead = new Set(); window.__lost = 0; window.__lose = (how) => { known.forEach((d) => { if (how === 'closed') d.close(); else dead.add(d); }); };
  IDBDatabase.prototype.transaction = function () { known.add(this); let t; try { t = real.apply(this, arguments); } catch (e) { window.__lost++; throw e; } if (window.__mum && arguments[1] === 'readwrite') { window.__mum = false; window.__lost++; Object.defineProperty(t, 'oncomplete', { set() { t.addEventListener('complete', () => t.onabort()); } }); } if (dead.has(this)) { window.__lost++; queueMicrotask(() => { try { t.abort(); } catch (e) {} }); } return t; };
};
G.paused = async () => {
  const b = await chromium.launch({ args: ARGS }), c = await b.newContext(PHONE), p = await page(c); await p.addInitScript(SAY); await p.addInitScript(WEBM); await p.addInitScript(LOSE); await ready(p);
  const mic = () => p.evaluate(() => window.__mic.map((s) => s.getTracks().map((t) => t.readyState).join()).join()), say = (hz) => p.evaluate((x) => window.__say(x), hz), fire = (ev) => p.evaluate((x) => window.__mic[window.__mic.length - 1].getTracks()[0].dispatchEvent(new Event(x)), ev);
  // 1 · the screen is locked, or another app is opened. The last half second has its own tone, to find it again in the file.
  await tapRec(p); await until(p, { s: 'recording', phone: ' 1 pieces' }); await wait(700); await say(1500); await wait(600); await p.evaluate(() => { window.__lose('dead'); window.__hide(true); }); await until(p, { s: 'paused', phone: ' 2 pieces' });
  let x = await look(p), d = await phone(p), n = d.notes[0]; const id = n.note_id; ok('the banner says exactly: Paused, tap to keep going', x.say === 'Paused, tap to keep going', x.say);
  ok('the last words are saved as a short piece', whole(d.rows) && d.rows.length === 2 && d.rows[1].duration_ms > 1000 && d.rows[1].duration_ms < 3000, d.rows.map((r) => r.duration_ms)); ok('the microphone is off and the screen may sleep', await mic() === 'ended' && await p.evaluate(() => window.__wake.on === 1 && window.__wake.off === 1), await mic());
  const g = n.gaps[0]; ok('the pause is written down with its time', n.gaps.length === 1 && g.reason === 'mic_interrupted' && g.cause === 'hidden' && / CT$/.test(g.paused_at_ct) && g.resumed_at_ct === null && g.audio_ms === n.duration_ms && n.status === 'paused', [g, n.duration_ms, n.status]);
  ok('the phone had dropped the store just before: it was opened again, and nothing says the phone is full', x.msg === '' && await p.evaluate(() => window.__lost) >= 1, [x.msg, await p.evaluate(() => window.__lost)]);
  await wait(1500); await p.evaluate(() => window.__hide(false)); await wait(300); x = await look(p); ok('it never starts again by itself', x.s === 'paused' && await mic() === 'ended', x.s);
  // 2 · tap: the same note goes on. Then a phone call takes the microphone.
  await tapRec(p); await until(p, { s: 'recording' }); await wait(1500); await say(2000); await wait(600); await p.evaluate(() => { window.__lost = 0; window.__lose('closed'); }); await fire('mute'); await until(p, { s: 'paused', phone: ' 3 pieces' }); d = await phone(p); n = d.notes[0];
  ok('the same note goes on after a tap', d.notes.length === 1 && n.note_id === id && n.segments_count === 2 && n.gaps[0].resumed_at_ms - n.gaps[0].paused_at_ms > 1700 && / CT$/.test(n.gaps[0].resumed_at_ct), [d.notes.length, n.segments_count, n.gaps[0]]); ok('a call is written down as a call', n.gaps.length === 2 && n.gaps[1].cause === 'call_or_mute' && await mic() === 'ended,ended', n.gaps[1]); ok('also when the phone had closed the store', await p.evaluate(() => window.__lost) >= 1 && (await look(p)).msg === '', await p.evaluate(() => window.__lost));
  // 3 · the banner itself takes the tap. Then the phone takes the microphone away for good.
  await press(p, '.rec-t'); await until(p, { s: 'recording' }); await wait(1500); await say(2500); await wait(600); await fire('ended'); await until(p, { s: 'paused', phone: ' 4 pieces' }); ok('the banner takes the tap too', (await phone(p)).notes[0].segments_count === 3);
  // 4 · and the normal end. The save of its last words is made, but the phone says that it failed.
  await tapRec(p); await until(p, { s: 'recording' }); await wait(1500); await say(3000); await wait(600); await p.evaluate(() => { window.__lost = 0; window.__mum = true; }); await tapRec(p); await until(p, { s: 'idle', msg: 'passcode' }); d = await phone(p); n = d.notes[0];
  ok('one note, four stretches, three pauses', d.notes.length === 1 && n.note_id === id && n.segments_count === 4 && n.gaps.length === 3 && n.gaps.every((y) => y.resumed_at_ct) && whole(d.rows) && d.rows.length === 5 && n.mime_type === 'audio/webm;codecs=opus', [n.segments_count, n.gaps.length, d.rows.length, n.mime_type]);
  ok('a save that was made although the phone said it failed is not made twice', await p.evaluate(() => window.__lost) === 1 && new Set(d.rows.map((y) => y.sha256_hex)).size === d.rows.length, [await p.evaluate(() => window.__lost), d.rows.map((y) => [y.part_seq, y.byte_length])]);
  await signIn(p); await until(p, { msg: '^Done' }, 20000); const f = files(); ok('ONE Drive file with the three pauses written on it', f.length === 1 && S.W.creates === 1 && (f[0].description.match(/\[Call\/Lock Pause: \d\d:\d\d–\d\d:\d\d\]/g) || []).length === 3, f.map((y) => y.description)); R.seen.pauses = f[0].description.match(/\[Call[^\]]*\]/g);
  if (FF) { const t = tones(f[0]), end = (hz) => t.filter((v) => v[0] === hz).reduce((s, v) => s + v[1], 0); R.seen.tones = t; ok('the last words before every pause and before Stop are in the file, in order', [1500, 2000, 2500, 3000].every((hz) => end(hz) > 0.45 && end(hz) < 0.95) && t.map((v) => v[0]).filter((v) => v > 500).join() === '1500,2000,2500,3000', t); }
  const heard = await plays(p, f[0]); R.seen.player = heard; ok('a real player plays all four stretches as one file, from the start to the end', heard.good && Math.abs(heard.long - n.duration_ms / 1000) < 2, [heard, n.duration_ms]);
  // 5 · sound that plays in HQ stops when a note starts, and HQ sound never plays into a note.
  const tab = async (t) => { await press(p, `#tabbar [data-tab="${t}"]`); await p.waitForSelector(`#v-${t}:not([hidden])`); }, sounds = () => p.evaluate(() => [...document.querySelectorAll('audio,video')].filter((a) => !a.paused).length), chip = p.locator('.rec-chip'), chipWords = async () => { await chip.waitFor({ state: 'visible' }); return [await chip.innerText(), Math.round((await chip.boundingBox()).height)]; };
  await p.evaluate(() => { const a = document.createElement('audio'); a.src = '/__tmp/tone.wav'; a.id = 'zz-sound'; document.getElementById('v-pulse').appendChild(a); return a.play(); }); ok('something is playing', await sounds() === 1); await tapRec(p); await until(p, { s: 'recording' }); ok('it stops when a note starts', await sounds() === 0);
  // 6 · on another tab, a small key in the top bar shows the note. It stops it and it picks it up again.
  await tab('calls'); await p.waitForSelector('#v-calls .pl-btn'); let k = await chipWords(); ok('the top bar shows that a note is running', /^Stop \d\d:\d\d$/.test(k[0]) && k[1] >= 44, k); await press(p, '#v-calls .pl-btn'); await wait(400); ok('a recorded call does not play into the note', await sounds() === 0);
  await p.evaluate(() => window.__hide(true)); await wait(300); await p.evaluate(() => window.__hide(false)); await p.waitForFunction(() => document.querySelector('.rec-chip').textContent === 'Paused'); await press(p, '#v-calls .pl-btn'); await p.waitForFunction(() => [...document.querySelectorAll('audio')].some((a) => !a.paused), null, { timeout: 8000 }); ok('while the note is paused, a recorded call can be played', await sounds() === 1);
  await chip.tap(); await p.waitForFunction(() => /^Stop/.test(document.querySelector('.rec-chip').textContent)); ok('picking the note up again stops the recorded call', await sounds() === 0); await wait(800); await chip.tap(); await p.waitForFunction(() => document.querySelector('.rec-chip').hidden, null, { timeout: 8000 }); await tab('pulse'); await until(p, { s: 'idle', msg: '^Done' }, 15000); ok('that note is in Drive too', files().length === 2 && S.W.creates === 2);
  // 7 · a shaky thumb: two taps a third of a second apart count as one.
  await wait(800); let mics = await p.evaluate(() => window.__mic.length); await shaky(p); await wait(1500); x = await look(p); ok('a shaky double tap starts one note and does not stop it', x.s === 'recording' && await p.evaluate(() => window.__mic.length) === mics + 1, x); await shaky(p); await wait(1500); x = await look(p);
  ok('a shaky double tap stops it and does not start the next one', x.s === 'idle' && await p.evaluate(() => window.__mic.length) === mics + 1 && (await phone(p)).notes.length === 3, x); await until(p, { msg: '^Done' }, 15000); ok('and that is one note in Drive', files().length === 3 && S.W.creates === 3);
  ok('0 console errors', p.errs.length === 0, p.errs); await b.close();
};

/* ---------- a phone that is nearly full, and one that fills up ---------- */
// What a phone SAYS about its space is set here (says). What it really takes is this browser's own limit (left): then its store refuses a save by its
// own rules. All four phones start with 5 MB, so they refuse the 8 MB the app asks for when it opens. They run side by side.
G.full = async () => {
  const LOW = 'Phone storage is nearly full — free space or sync saved notes before starting a long note', FULL = 'This phone is full. Keep this page open, free up some space, then tap to keep going.', GB = 1073741824, MB = 1048576, KB = 1024, b = await chromium.launch({ args: ARGS });
  const SAYS = () => { navigator.storage.estimate = async () => ({ quota: window.__space[0], usage: window.__space[1] }); window.__space = JSON.parse(localStorage.getItem('zz-space') || '[161061273600,1048576]'); };
  // This browser remembers the room it found for up to 30 seconds. One save that is far too big makes it look again.
  const PUSH = () => new Promise((done) => { const r = indexedDB.open('ava_hq_recorder_v1'); r.onerror = () => done('no store'); r.onsuccess = () => { const d = r.result, t = d.transaction('chunks', 'readwrite'), end = (w) => { d.close(); done(w); }; t.objectStore('chunks').put({ note_id: 'zz_push', part_seq: 1, audio_blob: new ArrayBuffer(8388608) }); t.oncomplete = () => end('saved'); t.onabort = () => end(t.error && t.error.name); }; });
  const handset = async () => {
    const c = await b.newContext(PHONE), p = await page(c), cdp = await c.newCDPSession(await c.newPage()), h = { c, p };   // the limit is set from an empty page beside it: set from the same page, this browser forgets that the signal is cut
    h.left = async (n) => { if (n === null) return cdp.send('Storage.overrideQuotaForOrigin', { origin: BASE }); const u = await cdp.send('Storage.getUsageAndQuota', { origin: BASE }); await cdp.send('Storage.overrideQuotaForOrigin', { origin: BASE, quotaSize: n ? u.usage + n : 1 });
      if (/^http/.test(p.url()) && await p.evaluate(PUSH) !== 'QuotaExceededError') throw new Error('the browser did not keep to the limit this test set'); };
    h.back = async () => { await p.evaluate(() => window.__hide(true)); await wait(200); await h.left(null); await p.evaluate(() => window.__hide(false)); };   // the person leaves, makes room, and comes back
    h.says = async (quota, used) => { await p.evaluate((v) => localStorage.setItem('zz-space', JSON.stringify(v)), [quota, used]); await p.reload(); await p.waitForSelector('#rec-lock .rec-btn'); await wait(400); };
    h.first = async (twice) => { await (twice ? shaky(p) : tapRec(p)); await wait(450); return Object.assign(await look(p), { mics: await p.evaluate(() => window.__mic.length) }); };
    h.mine = async () => { const d = await phone(p), n = d.notes.sort((x, y) => x.started_at_ms - y.started_at_ms).pop(); return { n, count: d.notes.length, rows: d.rows.filter((r) => n && r.note_id === n.note_id) }; };
    await p.addInitScript(SAYS); await h.left(5 * MB); await ready(p); await c.setOffline(true); await wait(400); return h;
  };
  const warned = (x) => x.msg === LOW && x.s === 'idle' && x.mics === 0 && x.say === 'Tap again to record anyway', stop = async (p) => { await tapRec(p); await until(p, { s: 'idle', msg: 'No signal' }); };
  const micOff = (p) => p.evaluate(() => window.__mic[window.__mic.length - 1].getTracks().every((t) => t.readyState === 'ended')), sum = (rows) => rows.reduce((s, r) => s + r.duration_ms, 0);

  const nearly = async (h) => { const p = h.p;
    // The phone says it has 150 GB left, but it does not take 8 more megabytes. An iPhone can answer that way: its number comes from its whole size.
    let x = await h.first(); ok('the phone says 150 GB but takes only 5 MB: the warning comes before any recording', warned(x), x); await h.back(); await until(p, { say: '^Record a voice note$' }, 4000); x = await look(p); ok('with room again the warning goes away by itself', x.msg === '' && x.s === 'idle', x);
    ok('the 8 megabytes it asked for are gone again', (await phone(p, true)).rows.length === 0);
    // What the ticket asks: less than 50 MB, or 90 percent used.
    for (const [what, quota, used, twice] of [['less than 50 MB left', GB, GB - 49 * MB], ['90 percent used, and a shaky double tap', 100 * GB, 90 * GB, true]]) { await h.says(quota, used); x = await h.first(twice); ok(what + ': the warning comes before any recording', warned(x), x); }
    await wait(800); await tapRec(p); await until(p, { s: 'recording', phone: ' 1 pieces' }); ok('a second tap records anyway', (await look(p)).msg === ''); await stop(p);
    await h.says(100 * GB, 89 * GB); x = await h.first(); ok('89 percent used and 11 GB left: no warning', x.msg === '' && x.s !== 'idle', x); await until(p, { s: 'recording' }); await wait(700); await stop(p); };

  const middle = async (h) => { const p = h.p; await h.left(30 * KB); ok('a phone with room for one more piece warns first', warned(await h.first())); await tapRec(p); await until(p, { s: 'recording', phone: ' 1 pieces' }); await h.left(0);
    await until(p, { s: 'paused', msg: '^This phone is full' }, 8000); let x = await look(p); ok('it fills up in the middle of a note: the note stops and says what to do', x.msg === FULL && x.say === 'Paused, tap to keep going' && x.phone.startsWith('Saved on phone: 1 pieces') && x.fin, x); ok('the microphone is off', await micOff(p));
    await wait(400); let m = await h.mine(); ok('the phone took nothing more, and no half piece', m.rows.length === 1 && m.n.local_parts_saved === 1 && m.n.gaps.length === 0 && whole(m.rows), [m.rows.length, m.n.gaps]);
    await h.back(); await until(p, { s: 'paused', phone: ' [234] pieces' }, 5000); x = await look(p); ok('with room again, what it held on to is saved without a tap', x.msg === '' && x.say === 'Paused, tap to keep going' && x.fin, x); const had = (await h.mine()).rows.length; await tapRec(p); await until(p, { s: 'recording', phone: ' ' + (had + 1) + ' pieces' }, 8000); await stop(p);
    m = await h.mine(); const g = m.n.gaps[0] || {}, one = m.rows.filter((r) => r.segment_idx === 1); ok('nothing is lost: every piece is whole and in order', whole(m.rows) && m.rows.length === m.n.local_parts_saved && one.length >= 2 && m.rows.length > one.length && m.rows.every((r, i) => !i || r.segment_idx >= m.rows[i - 1].segment_idx) && m.n.duration_ms === sum(m.rows), m.rows.map((r) => [r.part_seq, r.segment_idx, r.duration_ms]));
    ok('the pause it had no room to write down is in the note now', m.n.gaps.length === 1 && g.cause === 'phone_full' && g.resumed_at_ms > g.paused_at_ms && g.audio_ms === sum(one) && m.n.segments.map((s) => s.idx).join() === '1,2', [m.n.gaps, m.n.segments]); };

  const start = async (h) => { const p = h.p; await h.left(0); await h.first(); await tapRec(p); await until(p, { s: 'recording' }); await until(p, { s: 'paused', msg: '^This phone is full' }, 8000); await wait(400); let m = await h.mine(), x = await look(p);
    ok('full from the first second: it stops after 3 seconds and says so, with 0 pieces on the phone', x.msg === FULL && x.phone === 'Saved on phone: 0 pieces (00:00)' && m.count === 0 && await micOff(p), [x, m.count]);
    await h.back(); await until(p, { s: 'paused', phone: ' [123] pieces' }, 5000); ok('with room again that note and its first words are saved', whole((await h.mine()).rows) && (await look(p)).msg === ''); await press(p, '.rec-fin'); await until(p, { s: 'idle', msg: 'No signal' });
    m = await h.mine(); ok('and it can be finished', whole(m.rows) && m.n.status === 'syncing' && m.n.total_parts === m.rows.length && m.n.gaps.length === 0 && m.n.segments_count === 1 && m.n.duration_ms === sum(m.rows), [m.rows.length, m.n]); };

  const ending = async (h) => { const p = h.p; await h.left(30 * KB); await h.first(); await tapRec(p); await until(p, { s: 'recording', phone: ' 1 pieces' }); await wait(2200); await h.left(0); await tapRec(p); await until(p, { s: 'paused', msg: '^This phone is full' }, 8000); const x = await look(p);
    ok('full at the moment of Stop: the note stays open and says so', x.msg === FULL && x.phone.startsWith('Saved on phone: 1 pieces') && x.fin && await micOff(p), x); await wait(900); await h.back(); await until(p, { s: 'paused', phone: ' [23] pieces' }, 5000); await press(p, '.rec-fin'); await until(p, { s: 'idle', msg: 'No signal' });
    const m = await h.mine(), end = Date.parse(m.n.ended_at_ct.replace(' CT', '')), from = Date.parse(m.n.started_at_ct.replace(' CT', '')); ok('with room again Finish note closes it, with the last words and the time it really ended', whole(m.rows) && m.rows.length >= 2 && m.n.status === 'syncing' && m.n.gaps.length === 0 && m.n.duration_ms > 4800 && Math.abs(end - from - m.n.duration_ms) <= 1500, [m.rows.map((r) => r.duration_ms), m.n.started_at_ct, m.n.ended_at_ct, m.n.gaps]); };

  S.dark = false; const all = await Promise.all([handset(), handset(), handset(), handset()]); S.dark = true; await Promise.all([nearly(all[0]), middle(all[1]), start(all[2]), ending(all[3])]);
  S.dark = false; await Promise.all(all.map((h) => h.c.setOffline(false))); const heard = [];
  for (const h of all) {
    await until(h.p, { msg: 'passcode' }); const had = files().length; await signIn(h.p); await until(h.p, { msg: '^Done' }, 30000); const d = (await phone(h.p)).notes.sort((x, y) => x.started_at_ms - y.started_at_ms), f = files().slice(had); ok('every note of that phone is one Drive file', f.length === d.length && d.every((n) => n.status === 'synced' && n.drive_parts_verified === n.total_parts), [f.length, d.length]);
    if (FF) f.forEach((y, i) => { const t = pitch(y), s = long(y), ms = d[i].duration_ms / 1000, odd = t.out.slice(1).filter((v, k) => Math.abs(v - t.out[k] - 20) > 10).length; heard.push({ seconds: s, clock: ms, tone: t.out.join(' '), good: !t.err && Math.abs(t.out[0] - 310) <= 8 && ms - s < (d[i].segments_count > 1 ? 1.6 : 1) && s <= ms + 0.1 && odd <= 2 * (d[i].segments_count - 1) }); });
  }
  ok('five notes, five files, each made once', files().length === 5 && S.W.creates === 5 && S.W.updates === 0 && S.voice.filter((o) => o === 'voice_finalize').length === 5, [files().length, S.W.creates, S.W.updates]);
  if (FF) { R.seen.sound = heard; ok('every note from a full phone plays from end to end, with no piece missing or out of place', heard.length === 5 && heard.every((x) => x.good), heard); }
  ok('0 console errors', all.every((h) => h.p.errs.length === 0), all.map((h) => h.p.errs)); await b.close();
};

/* ---------- bad signal, no Drive, a new passcode ---------- */
const note = async (q, ms) => { await tapRec(q); await until(q, { s: 'recording' }); await wait(ms || 1100); await tapRec(q); }, sent = (op) => S.voice.filter((o) => o === op).length;
G.weak = async () => {
  S.quiet = /Failed to load resource/; const b = await chromium.launch({ args: ARGS }), c = await b.newContext(PHONE), p = await page(c); await ready(p); await signIn(p);
  const at = [];
  // 1 · the first two tries get an error, the third is cut in the middle (this browser sends that one again at once), and the answer about the finished file never arrives.
  let n = 0, lost = 0; S.before = async (op, q, s) => {
    if (op === 'voice_chunk') { at.push(Date.now()); n++; if (n < 3) { q.resume(); s.statusCode = 503; s.end('{}'); return true; } if (n === 3) { q.socket.destroy(); return true; } }
    if (op === 'voice_finalize' && !lost++) s.end = () => setTimeout(() => q.socket.destroy(), 1200); return false;
  };
  await note(p, 3600); await until(p, { s: 'idle', msg: '^Weak signal' }); ok('bad signal: it says so, and that the note is safe', (await look(p)).msg === 'Weak signal. Your note is safe on this phone. Trying again by itself.', (await look(p)).msg);
  await until(p, { sent: '^Uploaded: ([1-9]) of \\1 pieces$', drive: '^Saved in Drive: 0 of ' }, 25000); const mid = await look(p); ok('every piece is up, and the answer about the file is not here yet: Saved in Drive still says 0', mid.msg === 'All sent. Making one audio file in Drive…' && /^Saved in Drive: 0 of/.test(mid.drive), mid); await until(p, { msg: '^Done', drive: '^Saved in Drive: ([1-9]) of \\1 pieces$' }, 30000);
  const gap = at.slice(1).map((t, i) => t - at[i]); R.seen.waits = gap; ok('it tries again by itself after 2 seconds, then 5', gap.length >= 2 && gap[0] > 1900 && gap[0] < 3500 && gap[1] > 4900 && gap[1] < 6500, gap); ok('the file was made once, also when its answer got lost', files().length === 1 && S.W.creates === 1 && sent('voice_finalize') === 2, [files().length, S.W.creates, sent('voice_finalize')]); S.before = null;
  // 2 · Drive is not connected. That is asked before any sound leaves the phone.
  const key = process.env.HQ_DRIVE_REFRESH_TOKEN, was = sent('voice_chunk'); delete process.env.HQ_DRIVE_REFRESH_TOKEN; await p.reload(); await p.waitForSelector('#app:not([hidden]) .rec-btn'); await note(p); await until(p, { s: 'idle', msg: 'not connected' });
  ok('no Drive yet: it says so, and no sound leaves the phone', (await look(p)).msg === 'Google Drive is not connected yet. Your note is safe on this phone.' && sent('voice_chunk') === was && /^Saved in Drive: 0 of/.test((await look(p)).drive), [(await look(p)).msg, sent('voice_chunk') - was]);
  process.env.HQ_DRIVE_REFRESH_TOKEN = key; await p.evaluate(() => { window.__hide(true); window.__hide(false); }); await until(p, { msg: '^Done' }, 15000); ok('once Drive is connected, the waiting note goes up by itself', files().length === 2 && S.W.creates === 2);
  // 3 · a new passcode ends every old key. The note waits on the lock screen.
  newCode(); hq._reset && hq._reset(); await note(p); await p.waitForSelector('#lock:not([hidden]) .rec-btn', { timeout: 70000 }); await until(p, { s: 'idle', msg: 'passcode once' }); ok('after a passcode change the note waits for the new one', files().length === 2 && (await look(p)).msg === 'Your note is safe on this phone. Enter your passcode once and it goes up by itself.', (await look(p)).msg); await signIn(p); await until(p, { msg: '^Done' }, 15000); ok('with the new passcode it goes up', files().length === 3);
  const out = S.W.strange.filter((x) => !/^GET (aivoiceagency|aichauffeur|ai100x)\.ai\//.test(x)); ok('nothing went anywhere else (the three site checks on Pulse are older)', out.length === 0, out);
  ok('0 page errors', p.errs.length === 0, p.errs); await b.close();
};

/* ---------- after Lock, two windows, a silent return of the signal, a last piece that comes very late ---------- */
// A phone that hands over the last sound seconds after Stop, and never says that it stopped: window.__late, in milliseconds.
const LATE = () => { const R = window.MediaRecorder; window.MediaRecorder = class extends R { set ondataavailable(fn) { super.ondataavailable = (e) => { if (window.__late && this.state === 'inactive') setTimeout(() => fn.call(this, e), window.__late); else fn.call(this, e); }; } set onstop(fn) { super.onstop = (e) => { if (!window.__late && fn) fn.call(this, e); }; } }; };
G.again = async () => {
  S.quiet = /Failed to load resource/; const b = await chromium.launch({ args: ARGS }), c = await b.newContext(PHONE), p = await page(c); await ready(p); await signIn(p);
  // 1 · locked again: the phone's own send-only key still works, so a note made on the lock screen goes up without typing anything.
  await press(p, '#lock-btn'); await p.waitForSelector('#lock:not([hidden]) .rec-btn'); ok('Lock takes the sign-in away', await p.evaluate(() => !localStorage.getItem('avahq.t') && !sessionStorage.getItem('avahq.t'))); await note(p); await until(p, { s: 'idle', msg: '^Done' }, 15000); ok('a note made on the lock screen goes up by itself', files().length === 1 && await p.locator('#app').isHidden());
  ok('that key opens nothing else', await p.evaluate(async () => { const k = localStorage.getItem('avahq.v') || sessionStorage.getItem('avahq.v'), o = []; for (const op of ['boot', 'pulse', 'visits', 'responder-feed', 'board', 'usage']) for (const h of [{ 'X-HQ-Voice': k }, { Authorization: 'Bearer ' + k }]) { const r = await fetch('/api/hq?op=' + op, { headers: h }), j = await r.json().catch(() => ({})); o.push(r.status !== 200 || j.ok !== true); } return !!k && o.every(Boolean); }));
  // 2 · the app is open twice.
  const p2 = await page(c); await p2.goto(BASE + '/hq/'); await p2.waitForSelector('#rec-lock .rec-btn'); await tapRec(p); await until(p, { s: 'recording' }); await tapRec(p2); await until(p2, { s: 'idle', msg: 'another window' }, 8000); ok('a second window does not record over the first', (await look(p2)).msg === 'AVA HQ is already recording in another window.' && await p2.evaluate(() => window.__mic.every((s) => s.getTracks().every((t) => t.readyState === 'ended'))), (await look(p2)).msg);
  await tapRec(p); await until(p, { s: 'idle', msg: '^Done' }, 15000); await note(p2); await until(p2, { s: 'idle', msg: '^Done' }, 15000); await wait(500); ok('each note is sent once, by one window', files().length === 3 && S.W.creates === 3 && S.W.updates === 0, [files().length, S.W.creates, S.W.updates]);
  // 3 · the signal comes back, but the phone does not say so.
  await p2.evaluate(() => { window.__line = false; Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => window.__line }); }); const had = sent('voice_chunk'); await note(p2); await until(p2, { s: 'idle', msg: '^No signal' }); ok('no signal: nothing is sent', sent('voice_chunk') === had && files().length === 3); await p2.evaluate(() => { window.__line = true; }); await until(p2, { msg: '^Done' }, 20000); ok('when the signal comes back without a word, the note still goes up by itself', files().length === 4 && S.W.creates === 4);
  const d = await phone(p); ok('all four notes are kept on the phone for 7 more days', d.notes.length === 4 && d.notes.every((x) => x.status === 'synced' && x.drive_parts_verified === x.total_parts && Math.abs(x.purge_after_ms - x.drive_verified_at_ms - 604800000) < 50)); const out = S.W.strange.filter((x) => !/^GET (aivoiceagency|aichauffeur|ai100x)\.ai\//.test(x)); ok('nothing went anywhere else (the three site checks on Pulse are older)', out.length === 0, out);
  // 4 · the last sound arrives after the file was made. The same file is made again with it.
  const c3 = await b.newContext(PHONE), p3 = await page(c3); await p3.addInitScript(LATE); await ready(p3); await signIn(p3); await tapRec(p3); await until(p3, { s: 'recording', phone: ' 1 pieces' }); await wait(1500); await p3.evaluate(() => { window.__late = 6000; }); await tapRec(p3); await until(p3, { s: 'idle', msg: '^Done', drive: '1 of 1 pieces' }, 5500); const short = files().pop(), len = short.data.length;
  await until(p3, { msg: '^Done', drive: '([2-9]) of \\1 pieces' }, 15000); const d3 = await phone(p3), full = files().pop(); ok('a very late last piece is saved, goes up, and the SAME file is made again with it', whole(d3.rows) && d3.notes.length === 1 && d3.notes[0].status === 'synced' && d3.notes[0].drive_parts_verified === d3.rows.length && files().length === 5 && S.W.creates === 5 && S.W.updates === 1 && full.data.length > len, [d3.rows.length, files().length, S.W.creates, S.W.updates, len, full.data.length]);
  ok('its time still ends where Stop was tapped, not where the phone handed it over', d3.notes[0].duration_ms > 4300 && d3.notes[0].duration_ms < 6000, d3.rows.map((y) => y.duration_ms));
  // 5 · the same with a note so short that this is its only piece.
  await p3.evaluate(() => { window.__late = 0; }); await tapRec(p3); await until(p3, { s: 'recording' }); await wait(1200); await p3.evaluate(() => { window.__late = 3000; }); await tapRec(p3); await until(p3, { s: 'idle', msg: '^Done' }, 12000); const d4 = (await phone(p3)).notes.sort((y, z) => y.started_at_ms - z.started_at_ms).pop(); ok('a very short note waits for its only piece', files().length === 6 && S.W.creates === 6 && d4.local_parts_saved >= 1 && d4.drive_parts_verified === d4.local_parts_saved && d4.duration_ms > 1000 && d4.duration_ms < 2200, [files().length, d4.local_parts_saved, d4.duration_ms]);
  // 6 · the sign-in is over. The phone still has its own cookie, and that alone sends nothing.
  await p3.evaluate(() => { window.__late = 0; }); await press(p3, '#lock-btn'); await p3.waitForSelector('#lock:not([hidden]) .rec-btn'); await p3.evaluate(() => { localStorage.removeItem('avahq.v'); sessionStorage.removeItem('avahq.v'); }); await p3.reload(); await p3.waitForSelector('#rec-lock .rec-btn'); const up = sent('voice_chunk'), mine = (await c3.cookies(BASE + '/api/hq')).some((y) => y.name === 'ava_hq_d');
  await note(p3); await until(p3, { s: 'idle', msg: 'passcode once', sent: '^Uploaded: 0 of ' }, 8000); ok('when the sign-in is over the note waits on the phone, also with the phone\'s own cookie', mine && sent('voice_chunk') === up && files().length === 6, [mine, sent('voice_chunk') - up, files().length]); await signIn(p3); await until(p3, { msg: '^Done' }, 15000); ok('and the passcode sends it', files().length === 7 && S.W.creates === 7);
  ok('0 page errors', p.errs.length + p2.errs.length + p3.errs.length === 0, p.errs.concat(p2.errs, p3.errs)); await b.close();
};

/* ---------- SIMULATED hour: a pretend recorder and a pretend clock, real pieces, the real store, the real joiner ---------- */
G.hour = async () => {
  if (!FF) { R.seen.skipped = 'this group needs ffmpeg'; return; }
  // Half an hour of sound, 10.8 MB, in the same kind of file a phone makes. It is used twice, as the two stretches of one note.
  const one = path.join(TMP, 'one.m4a'), half = path.join(TMP, 'half.mp4'); spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', "aevalsrc='0.4*sin(2*PI*(200+10*floor(t))*t)+0.05*random(0)':s=48000:d=60", '-ac', '1', '-c:a', 'aac', '-b:a', '48k', one]);
  spawnSync('ffmpeg', ['-v', 'error', '-stream_loop', '29', '-i', one, '-c', 'copy', '-movflags', '+empty_moov+default_base_moof+frag_keyframe', '-frag_duration', '3000000', half]); const data = fs.readFileSync(half), HALF = 600, size = Math.ceil(data.length / HALF);
  const FAKE = () => {
    let now = 1000; performance.now = () => now; window.__jump = (ms) => { now += ms; };
    window.MediaRecorder = class { constructor(s, o) { this.mimeType = o.mimeType; this.state = 'inactive'; window.__rec = this; } static isTypeSupported(t) { return /mp4a/.test(t); } start() { this.state = 'recording'; } requestData() {} stop() { this.state = 'inactive'; setTimeout(() => this.onstop && this.onstop(), 0); } };
    window.__give = async (list, from) => { for (let i = 0; i < list.length; i++) { const raw = atob(list[i]), u = new Uint8Array(raw.length); for (let k = 0; k < u.length; k++) u[k] = raw.charCodeAt(k); window.__jump(3000); window.__rec.ondataavailable({ data: new Blob([u.buffer], { type: 'audio/mp4' }) }); const want = 'Saved on phone: ' + (from + i).toLocaleString('en-US') + ' pieces'; while (!document.querySelector('.rec-phone').textContent.startsWith(want)) await new Promise((r) => setTimeout(r, 1)); } };
  };
  const b = await chromium.launch({ args: ARGS }), c = await b.newContext(PHONE), p = await page(c); await p.addInitScript(FAKE); await ready(p); const cdp = await c.newCDPSession(p); await cdp.send('HeapProfiler.enable');
  const give = async (a, z) => { for (let i = a; i <= z; i += 20) await p.evaluate(([l, f]) => window.__give(l, f), [Array.from({ length: Math.min(20, z - i + 1) }, (q, k) => { const at = ((i + k - 1) % HALF) * size; return data.subarray(at, Math.min(data.length, at + size)).toString('base64'); }), i]); };
  const memory = async () => { await cdp.send('HeapProfiler.collectGarbage'); const m = await cdp.send('Runtime.getHeapUsage'); return [m.usedSize, m.backingStorageSize || 0].map((v) => Math.round(v / 1024)); };
  // 1 · twenty minutes with no signal and no sign-in: 400 pieces.
  await signal(c, false); await tapRec(p); await until(p, { s: 'recording' }); await give(1, 200); const m1 = await memory(); await give(201, 400); let x = await look(p); ok('20 minutes with no signal: 400 pieces on the phone, none sent', x.phone === 'Saved on phone: 400 pieces (20:00)' && x.drive === 'Saved in Drive: 0 of 400 pieces' && S.voice.length === 0, x);
  // 2 · signal and sign-in in the middle of the note. What was waiting goes up while the recording goes on.
  await signal(c, true); await signIn(p); await give(401, 600); await p.evaluate(() => { window.__hide(true); window.__hide(false); }); await until(p, { s: 'paused' }); await p.evaluate(() => window.__jump(60000)); await tapRec(p); await until(p, { s: 'recording' }); await give(601, 1200); const m2 = await memory();
  await until(p, { sent: '^Uploaded: 1,200 of 1,200 pieces$' }, 20000); x = await look(p); ok('one hour: 1,200 pieces on the phone and uploaded, and none is called saved in Drive while the note still runs', x.phone === 'Saved on phone: 1,200 pieces (60:00)' && x.drive === 'Saved in Drive: 0 of 1,200 pieces' && x.s === 'recording' && files().length === 0, x); R.seen.memoryKB = { at200: m1, at1200: m2 }; ok('memory stays flat from piece 200 to piece 1,200', m2[0] + m2[1] - m1[0] - m1[1] < 6000, [m1, m2]);
  const t0 = Date.now(); await tapRec(p); await until(p, { s: 'idle', msg: '^Done' }, 60000); R.seen.afterStopSeconds = (Date.now() - t0) / 1000; const d = await phone(p), n = d.notes[0], f = files(), chunks = S.voice.filter((o) => o === 'voice_chunk').length; x = await look(p);
  ok('every one of the 1,200 pieces is whole on the phone', whole(d.rows) && d.rows.length === 1200 && n.bytes === data.length * 2 && d.rows.every((r) => r.sync_state === 'drive_ack'), [d.rows.length, n.bytes]); ok('1,200 of 1,200 are checked in Drive', x.drive === 'Saved in Drive: 1,200 of 1,200 pieces' && n.drive_parts_verified === 1200, x);
  ok('120 bundles, one finish, ONE Drive file', chunks === 120 && S.voice.filter((o) => o === 'voice_finalize').length === 1 && f.length === 1 && S.W.creates === 1 && S.W.updates === 0, [chunks, f.length, S.W.creates, S.W.updates]);
  const s = long(f[0]), e = String(spawnSync('ffmpeg', ['-v', 'error', '-i', save(f[0]), '-f', 'null', '-']).stderr).trim(); R.seen.file = { MB: Number((f[0].data.length / 1e6).toFixed(1)), seconds: s, name: f[0].name.replace(/^.*CT · /, '') }; ok('the file plays for one hour with no fault in it', !e && Math.abs(s - 3600) < 5, [s, e.slice(0, 200)]);
  const t1 = Date.now(); await p.reload(); await p.waitForSelector('#app:not([hidden]) .rec-btn'); await until(p, { phone: '1,200 pieces' }); R.seen.openAgainSeconds = (Date.now() - t1) / 1000; ok('the app still opens fast with an hour of sound on the phone', Date.now() - t1 < 4000, Date.now() - t1); ok('0 console errors', p.errs.length === 0, p.errs); await b.close();
};

/* ---------- every state at four screen sizes ---------- */
G.looks = async () => {
  const b = await chromium.launch({ args: ARGS }); fs.mkdirSync(OUT, { recursive: true }); const CONTRAST = new Function('return ' + fs.readFileSync(path.join(__dirname, 'gate.js'), 'utf8').match(/const CONTRAST=(`[\s\S]*?`);/)[1])();
  const SPACE = () => { navigator.storage.estimate = async () => ({ quota: 1e11, usage: window.__low ? 9.5e10 : 1e6 }); };
  const one = async (w, hgt) => {
    const mob = w < 900, size = w + 'x' + hgt, c = await b.newContext(mob ? Object.assign({}, PHONE, { viewport: { width: w, height: hgt } }) : { viewport: { width: w, height: hgt }, deviceScaleFactor: 2, permissions: ['microphone'] }), p = await page(c); await p.addInitScript(SPACE); await ready(p);
    const see = async (where, state) => {
      const at = size + ' ' + where + ' ' + state; await wait(220);
      const m = await p.evaluate(() => { const c = [...document.querySelectorAll('.rec')].find((x) => x.offsetParent), q = c.querySelector('.rec-btn'), r = q.getBoundingClientRect(), f = c.querySelector('.rec-fin'), g = f.offsetParent && f.getBoundingClientRect(), k = c.getBoundingClientRect(), rgb = (s) => s.match(/[\d.]+/g).slice(0, 3).map(Number), lum = (v) => { const a = v.map((y) => { y /= 255; return y <= 0.03928 ? y / 12.92 : Math.pow((y + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; }, s = getComputedStyle(q), A = lum(rgb(s.color)), B = lum(rgb(s.backgroundColor));
        const cut = [...c.querySelectorAll('.rec-say,.rec-phone,.rec-sent,.rec-drive,.rec-msg,.rec-fin')].filter((x) => x.offsetParent && (x.scrollWidth > x.clientWidth + 1 || x.getBoundingClientRect().right > innerWidth)).map((x) => x.className); return { btn: [r.width, r.height], fin: g ? g.height : null, side: document.documentElement.scrollWidth - innerWidth, in: k.left >= 8 && k.right <= innerWidth - 8, icon: (Math.max(A, B) + 0.05) / (Math.min(A, B) + 0.05), cut }; });
      ok(at + ': button 64 or more', m.btn[0] >= 64 && m.btn[1] >= 64, m.btn); ok(at + ': button contrast 7.0 or more', m.icon >= 7, m.icon); ok(at + ': no sideways scroll, nothing cut off', m.side <= 0 && m.in && !m.cut.length, m); if (m.fin !== null) ok(at + ': Finish note 44 or more', m.fin >= 44, m.fin);
      if (where === 'lock') { const g = await p.evaluate(() => [document.getElementById('pad-go').getBoundingClientRect().bottom + scrollY, innerHeight]); (R.seen.unlock = R.seen.unlock || {})[at] = g.map(Math.round).join(' of '); ok(at + ': Unlock is on the first screen', g[0] <= g[1], g); }
      const t = await p.evaluate(CONTRAST), mine = t.bad.filter((y) => /rec-/.test(y.cls || '')); ok(at + ': words 7.0 or more', !mine.length && (await p.evaluate(() => { const c = [...document.querySelectorAll('.rec')].find((x) => x.offsetParent); return [...c.querySelectorAll('.rec-say,.rec-clock,.rec-phone,.rec-sent,.rec-drive,.rec-msg,.rec-fin')].filter((x) => x.offsetParent && x.textContent.trim()).map((x) => { const lum = (v) => { const a = v.map((y) => { y /= 255; return y <= 0.03928 ? y / 12.92 : Math.pow((y + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; }, rgb = (s) => s.match(/[\d.]+/g).map(Number); let e = x, g = [0, 0, 0, 0]; while (e && !(g.length < 4 || g[3] > 0.99)) { g = rgb(getComputedStyle(e).backgroundColor); e = e.parentElement; } const A = lum(rgb(getComputedStyle(x).color).slice(0, 3)), B = lum(g.slice(0, 3)); return [x.className, Number(((Math.max(A, B) + 0.05) / (Math.min(A, B) + 0.05)).toFixed(2))]; }); })).every((y) => y[1] >= 7), mine);
      if (size === '390x844' || size === '1440x900' || process.env.SHOTS === 'all') await p.screenshot({ path: path.join(OUT, size + '-' + where + '-' + state.replace(/ /g, '-') + '.png') });
    };
    const round = async (where, last) => {
      await p.evaluate(() => { window.__low = true; window.__hide(true); window.__hide(false); }); await wait(80); await tapRec(p); await until(p, { msg: '^Phone storage is nearly full' }); await see(where, 'nearly full'); await p.evaluate(() => { window.__low = false; window.__hide(true); window.__hide(false); }); await wait(700);
      await tapRec(p); await until(p, { s: 'recording' }); await wait(700); await see(where, 'recording'); await p.evaluate(() => window.__hide(true)); await until(p, { s: 'paused' }); await p.evaluate(() => window.__hide(false)); await see(where, 'paused'); await press(p, '.rec-fin'); await until(p, { s: 'idle', msg: last }, 15000); await see(where, 'after');
    };
    await see('lock', 'start');
    const gap = await p.evaluate(() => { const x = document.querySelector('.lk-x'); if (!x.getClientRects().length) return null; const at = (n, a) => { const r = document.createRange(); r.setStart(n, a); r.setEnd(n, a + 1); return r.getBoundingClientRect(); }, t = x.previousSibling; return at(x.firstChild, 1).left - at(t, t.length - 1).right; }); if (gap !== null) ok(size + ': the links line keeps the space before its dot', gap >= 3, gap);
    await round('lock', 'passcode once'); await signIn(p); await until(p, { msg: '^Done' }, 15000); await see('pulse', 'start'); await round('pulse', '^Done');
    // While a note runs, every tab still opens and the top bar keeps the small key.
    await tapRec(p); await until(p, { s: 'recording' }); const tabs = await p.locator('#tabbar [data-tab]').evaluateAll((l) => l.map((x) => x.getAttribute('data-tab'))); ok(size + ': seven tabs', tabs.length === 7, tabs);
    for (const t of tabs.slice(1)) { await press(p, `#tabbar [data-tab="${t}"]`); await p.waitForSelector(`#v-${t}:not([hidden])`); await wait(120); const m = await p.evaluate(() => { const k = document.querySelector('.rec-chip'), r = k.getBoundingClientRect(), l = document.getElementById('lock-btn').getBoundingClientRect(); return { on: !k.hidden && /^Stop \d\d:\d\d$/.test(k.textContent), h: r.height, side: document.documentElement.scrollWidth - innerWidth, clear: r.left >= 0 && r.right <= l.left + 0.5 && l.right <= innerWidth }; }); ok(size + ' ' + t + ': the key is there and nothing overlaps', m.on && m.h >= 44 && m.side <= 0 && m.clear, m); if (t === 'inbox' && size === '390x844') await p.screenshot({ path: path.join(OUT, size + '-inbox-while-recording.png') }); }
    await press(p, '.rec-chip'); await p.waitForFunction(() => document.querySelector('.rec-chip').hidden); ok(size + ': 0 console errors', p.errs.length === 0, p.errs); await c.close();
  };
  await Promise.all([[320, 568], [360, 800], [390, 844], [1440, 900]].map((x) => one(x[0], x[1]))); await b.close();
};

/* ---------- tap counts on Pulse (Fix A), then the Inbox warning and its Undo (Check 7) ---------- */
G.desk = async () => {
  const V = require(ROOT + '/api/_hq/visits.js'), IB = require(ROOT + '/api/_hq/inbox.js'), CORE = require(ROOT + '/api/_hq/responder-core.js'); let n = 0; fs.mkdirSync(OUT, { recursive: true }); S.quiet = /Failed to load resource/;
  const b = await chromium.launch({ args: ARGS }), c = await b.newContext(PHONE), p = await page(c), posts = []; p.on('request', (q) => { if (/op=responder-approve/.test(q.url())) posts.push(q.method()); });
  const did = (x) => V.record(S.W.f, { headers: { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) Mobile', 'x-vercel-ip-city': 'Milwaukee' } }, Object.assign({ id: 'gatevisit' + (++n), p: '/', h: 'aivoiceagency.ai', r: '', u: {} }, x), 'gate' + n);
  const cards = () => p.evaluate(() => { const o = {}; for (const id of ['pz-vstats', 'pz-vai', 'pz-vcta']) for (const c of document.getElementById(id).children) o[c.querySelector('h3').textContent] = [c.querySelector('.num').textContent, ...[...c.querySelectorAll('.sub')].map((s) => s.textContent)]; o.note = document.getElementById('pz-vcta-note').hidden ? '' : document.getElementById('pz-vcta-note').textContent; o.all = ['pz-vstats', 'pz-vai', 'pz-vcta'].map((id) => document.getElementById(id).textContent).join(' '); return o; });
  const fits = async (name) => { for (const w of [320, 390, 1440]) { await p.setViewportSize({ width: w, height: 844 }); await wait(150); const bad = await p.evaluate(() => [document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll('#pz-vstats .card *,#pz-vai .card *,#pz-vcta .card *,#pz-vcta-note')].filter((x) => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).display !== 'inline').map((x) => x.textContent)].filter((x) => x && x !== 0 && !(x < 0))); ok(name + ' fits at ' + w, !bad.length, bad); } await p.setViewportSize({ width: 390, height: 844 }); };
  const TAP = 'Recorded only. Total not verified.', shot = (sel, name) => p.locator(sel).first().screenshot({ path: path.join(OUT, '390-' + name + '.png') });
  // 1 · the saved counts cannot be read. No zero is shown as if it was counted.
  await p.goto(BASE + '/hq/', { waitUntil: 'load' }); await signIn(p); S.W.storeDown = true; V._reset(); await p.reload(); await p.waitForFunction(() => document.querySelectorAll('#pz-vcta .card').length === 4); let k = await cards();
  const names = ['Visits', 'Room opens', 'Pricing + book', 'AI referrals', 'Phone taps', 'Phone taps from AI', 'Ask box', 'Call button', 'Talk Live button', "Let's Chat button", 'Book button'];
  ok('unread counts: all eleven cards say "No count available"', names.every((x) => k[x] && k[x][0] === 'No count available' && k[x][1] === 'It tries again by itself.'), k); ok('unread counts: the note says so', k.note === "Today's saved counts could not be read. No count available until they are.", k.note); ok('unread counts: no 0, no "None", no percent', !/\b0\b|none|%/i.test(k.all + k.note), k.all); await fits('unread counts');
  // 2 · read, and nothing was tapped yet.
  S.W.storeDown = false; V._reset(); await p.reload(); await p.waitForFunction(() => /yet today for/.test(document.getElementById('pz-vcta-note')?.textContent || ''), null, { timeout: 15000 }); k = await cards();
  ok('nothing recorded yet: the four button cards say so in words', ['Call button', 'Talk Live button', "Let's Chat button", 'Book button'].every((x) => k[x][0] === 'No count available' && k[x][1] === 'Nothing recorded for this button yet today.'), k); ok('nothing recorded yet: the three sites are named', k.note === 'No count available yet today for AVA, AI100X and AI Chauffeur.', k.note);
  // 3 · taps without a page view, more taps than page views, a call tap, and a tap that came from an AI answer.
  for (let i = 0; i < 3; i++) await did({ e: 'tap', c: 'book' }); await did({ e: 'seen', c: 'talk' }); for (let i = 0; i < 5; i++) await did({ e: 'tap', c: 'talk' }); await did({ e: 'tel' }); await did({ e: 'tap', c: 'chat', r: 'https://chatgpt.com/' }); await did({ e: 'seen', c: 'chat', h: 'ai100x.ai' });
  await p.reload(); await p.waitForFunction(() => /taps today/.test(document.getElementById('pz-vcta')?.textContent || ''), null, { timeout: 15000 }); k = await cards(); R.seen.cards = Object.fromEntries(['Call button', 'Talk Live button', "Let's Chat button", 'Book button', 'Phone taps'].map((x) => [x, k[x]]));
  ok('taps stay when no page view was counted', k['Book button'][0] === '3' && k['Book button'][1] === 'taps today · page views: no count available', k['Book button']); ok('5 taps on 1 page view: both as they are, no percent', k['Talk Live button'][0] === '5' && k['Talk Live button'][1] === 'taps today · on screen in 1 page view', k['Talk Live button']);
  ok('a phone tap counts once', k['Call button'][0] === '1' && /^tap today/.test(k['Call button'][1]) && k['Phone taps'][0] === '1', [k['Call button'], k['Phone taps']]); ok('a tap from an AI answer is shown', k["Let's Chat button"][0] === '1' && k["Let's Chat button"][2] === 'From AI search: 1 tap · page views: no count available', k["Let's Chat button"]);
  ok('every tap count carries the "recorded only" line', ['Call button', 'Talk Live button', "Let's Chat button", 'Book button', 'Phone taps', 'Phone taps from AI', 'Ask box'].every((x) => k[x][k[x].length - 1] === TAP), k); ok('no percent anywhere on the cards', !/%/.test(k.all), k.all); ok('a site with no count yet is named', k.note === 'No count available yet today for AI Chauffeur.', k.note); await fits('tap counts'); await shot('#pz-vcta', 'tap-counts');

  // 4 · Check 7 on two made-up zz-test-noop cards. Only this stand-in ever sees them. The first is not marked as a test, so the real words can be read.
  const KEY = crypto.randomBytes(24).toString('hex'), BRAIN = require(ROOT + '/assets/data/site-brain-2027.json').pairs || []; process.env.HQ_FEED_SECRET = KEY;
  for (const text of ['How much is it?', 'ZZ-TEST How much is it?']) {
    const at = Date.now(), msg = CORE.normalize({ brand: 'ava', direction: 'inbound', contact_id: 'zz-test-noop', e164_phone: '+1414555' + '0' + (100 + (++n)), channel: 'sms', message_text: text, received_at: at }), card = CORE.finish(CORE.decide(msg, { now: at, brain: BRAIN, modelState: 'ok', modelText: "It's $497/month + talk time. Month to month.", contactName: 'zz-test-noop', standIn: /^ZZ/.test(text) }), at, { threadUrl: '' }).hq_feed;
    const r = await IB.ingest(S.W.f, { headers: { 'x-hq-responder-secret': KEY } }, card, 'gate'); ok('the made-up card is in the Inbox: ' + text, r.body && r.body.ok, r);
  }
  await press(p, '#tabbar [data-tab="inbox"]'); await p.waitForFunction(() => document.querySelectorAll('#ib-cols .ibcard').length === 2, null, { timeout: 15000 });
  const inbox = () => p.evaluate(() => ({ warn: document.getElementById('ib-warn').textContent, above: document.getElementById('ib-warn').getBoundingClientRect().bottom <= Math.min(...[...document.querySelectorAll('.ibcard')].map((x) => x.getBoundingClientRect().top)), mode: document.getElementById('ib-mode').textContent, cards: [...document.querySelectorAll('.ibcard')].map((x) => ({ name: x.querySelector('h3').textContent, test: !!x.querySelector('.ibtest'), btn: x.querySelector('.ibgo').textContent, line: x.querySelector('.ibline').hidden ? '' : x.querySelector('.ibline').textContent })) })), real = '.ibcard:not(:has(.ibtest)) .ibgo', test = '.ibcard:has(.ibtest) .ibgo', card = async (t) => (await inbox()).cards.find((x) => x.test === t);
  let i = await inbox(); ok('the warning is there before any tap, above the first card', i.warn === 'Approve & Send sends a real message to a real person. Nothing sends by itself.' && i.above, i); ok('the stage lock is on, 0 sends by itself', i.mode === 'STAGE LOCK ON · 0 AUTO-SENDS', i.mode); ok('both cards are zz-test-noop', i.cards.every((x) => x.name === 'zz-test-noop') && i.cards.filter((x) => x.test).length === 1, i.cards); await p.screenshot({ path: path.join(OUT, '390-inbox-warning.png') });
  await p.locator(real).scrollIntoViewIfNeeded(); await wait(200); const t0 = Date.now(); await press(p, real); await p.waitForFunction(() => [...document.querySelectorAll('.ibline')].some((x) => /^Sending a real/.test(x.textContent)), null, { timeout: 2000, polling: 20 }); i = await card(false); ok('one tap starts the 4 seconds, in words', i.line === 'Sending a real message in 4. Tap Undo to stop.' && i.btn === 'Sending in 4… Undo', i);
  await press(p, real); ok('the second half of a double tap does nothing', Date.now() - t0 < 700 ? /^Sending in 4/.test((await card(false)).btn) : 'too slow to tell', [(await card(false)).btn, Date.now() - t0]); await p.screenshot({ path: path.join(OUT, '390-inbox-countdown.png') });
  await p.waitForFunction(() => [...document.querySelectorAll('.ibline')].some((x) => x.textContent === 'Sending a real message in 2. Tap Undo to stop.'), null, { timeout: 4000, polling: 20 }); ok('the words count down', true); await press(p, real); i = await card(false); ok('Undo stops it', i.btn === 'Approve & Send' && i.line === '' && /Stopped\. Nothing was sent\./.test(await p.evaluate(() => document.body.innerText)), i); await press(p, real); await wait(100); ok('a double tap on Undo does not start it again', (await card(false)).btn === 'Approve & Send', await card(false));
  await wait(900); await press(p, test); await p.waitForFunction(() => [...document.querySelectorAll('.ibline')].some((x) => x.textContent === 'Sending a test message in 4. Tap Undo to stop.'), null, { timeout: 2000, polling: 20 }); ok('a card marked as a test says "test"', true); await press(p, '#tabbar [data-tab="pulse"]'); await wait(4600); await press(p, '#tabbar [data-tab="inbox"]'); await wait(400); i = await card(true); ok('leaving the Inbox stops the count, so nothing goes out unseen', /^Not sent:/.test(i.line), i);
  ok('0 sends: the page never asked for one', posts.length === 0, posts); const out = S.W.strange.filter((x) => !/^GET (aivoiceagency|aichauffeur|ai100x)\.ai\//.test(x)); ok('0 messages: no sender was called', out.length === 0, out); ok('0 page errors', p.errs.length === 0, p.errs); await b.close();
};

(async () => {
  const t0 = Date.now(); await new Promise((r) => srv.listen(PORT, r));
  try { await G[process.env.GROUP](); } catch (e) { R.fails.push('stopped: ' + String(e.stack || e).split('\n').slice(0, 6).join(' | ').slice(0, 900)); }
  R.seconds = Math.round((Date.now() - t0) / 1000); fs.rmSync(TMP, { recursive: true, force: true }); process.stdout.write(JSON.stringify(R) + '\n', () => process.exit(R.fails.length ? 1 : 0));
})();
