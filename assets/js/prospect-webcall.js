/* Talk Live in Browser · one button, one short browser call with the AI phone agent. Dec 14 2026 · iPhone fix Dec 18 2026.
 * Markup:  <div data-pwc-wrap> <button data-pwc data-slug="x" data-brand="ava|aic|ai100x" data-label="..."> ... </button>
 *          <p data-pwc-status aria-live="polite"></p> </div>
 * The slug comes from data-slug, else ?p=<slug>, else the page path (/<slug>).
 * Dec 18 2026 (iPhone Safari silent call):
 *   1. Inside the tap itself, before any await: resume one shared AudioContext, play a silent buffer, start a page-owned
 *      <audio playsinline autoplay> with a silent clip, and pause any other playing audio or video. iPhone then treats
 *      that element as started by the visitor, so the agent's voice can play through it later.
 *   2. The voice client is served from our own domain (vendor/voice-web-3.0.2.js beside this file), warmed on idle.
 *      The microphone comes first. Only after Allow does the page ask for a call (Dec 23 2026).
 *   3. The agent's audio is routed into the page-owned element. A short chime plays when the line is live.
 *      If no voice is heard 5 seconds after connect, a rescue bar shows: Tap Here to Unmute, or call live.
 * Dec 26 2026 (clean starts and stops):
 *   4. One press is one try. A cancel during the mic prompt, during the call request or on a double tap leaves no open
 *      mic and no call: the mic check is let go, the request is called off, and a late answer from an old try is dropped.
 *   5. The button says up front that it is an AI phone agent. Only the live voice says that calls are recorded (Shane, Dec 28 2026). A soft half-ring plays in
 *      the tap while the line connects. A Mute switch shows while the call is live.
 * Events: the button fires a bubbling 'pwc' CustomEvent, detail.type = connecting | live | talk | quiet | update | ended |
 *         micoff | fail | noaudio | unmuted | mute.
 * No names, numbers or keys live in this file or come back from the server.
 */
(function () {
  'use strict';
  var me = document.currentScript;
  var API = (me && me.getAttribute('data-api')) || '/api/create-web-call';
  var BASE = me && me.src ? me.src.replace(/[?#].*$/, '').replace(/[^\/]*$/, '') : '/assets/js/';
  var SDK = (me && me.getAttribute('data-sdk')) || BASE + 'vendor/voice-web-3.0.2.js';
  var CAP_MS = 5 * 60 * 1000, HEAR_MS = 5000;
  var MIC = { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } };
  var SILENT = 'data:audio/wav;base64,UklGRqQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==';
  var T = window.__pwc = { state: 'idle', events: [], errors: [], last: null, mic: null, out: { routed: false, peak: 0, playing: false, ctx: '' } };
  var sdk = null, client = null, act = null, run = 0, tick = 0, cut = 0, t0 = 0, hearT = 0, routeT = 0;
  var AC = null, OUT = null, AN = null, anSrc = null, anStream = null, peakT = 0;
  var probe = null, net = null, pressAt = 0, TAP_MS = 600, TOLD = 'AI phone agent.';

  function log(e) { T.events.push({ e: e, t: Date.now() }); if (T.events.length > 80) T.events.shift(); }
  function emit(b, type, data) { try { b.dispatchEvent(new CustomEvent('pwc', { bubbles: true, detail: { type: type, data: data || null } })); } catch (e) {} }
  function err(e) { T.errors.push(String(e && e.message || e)); if (T.errors.length > 20) T.errors.shift(); }
  function loadSdk() { return sdk || (sdk = import(SDK).catch(function (e) { sdk = null; throw e; })); }
  function within(p, ms) { return Promise.race([p, new Promise(function (_, no) { setTimeout(function () { no(new Error('timeout')); }, ms); })]); }
  function quiet(p) { try { if (p && p.catch) p.catch(function () {}); } catch (e) {} }

  // ---------- audio: everything here runs inside the visitor's tap, before any await ----------
  function outEl() {
    if (OUT) return OUT;
    OUT = document.createElement('audio');
    OUT.setAttribute('playsinline', ''); OUT.setAttribute('webkit-playsinline', ''); OUT.playsInline = true;
    OUT.autoplay = true; OUT.preload = 'auto'; OUT.setAttribute('data-pwc-out', '');
    OUT.style.cssText = 'position:absolute;width:1px;height:1px;opacity:0;pointer-events:none';
    document.body.appendChild(OUT);
    OUT.addEventListener('playing', function () { T.out.playing = true; });
    OUT.addEventListener('pause', function () { T.out.playing = false; });
    return OUT;
  }
  function unlock() {
    try {
      var C = window.AudioContext || window.webkitAudioContext;
      if (C) {
        if (!AC) AC = new C();
        if (AC.state !== 'running') quiet(AC.resume());
        var buf = AC.createBuffer(1, 1, 22050), s = AC.createBufferSource();
        s.buffer = buf; s.connect(AC.destination); s.start(0);
      }
    } catch (e) { err(e); }
    try { Array.prototype.forEach.call(document.querySelectorAll('audio,video'), function (m) { if (m !== OUT && !m.paused) m.pause(); }); } catch (e) {}
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) {}
    try { var o = outEl(); o.muted = false; o.srcObject = null; o.src = SILENT; quiet(o.play()); } catch (e) { err(e); }
    T.out.ctx = AC ? AC.state : 'none';
  }
  /* a soft phone half-ring, made here in the tap: two tones for four tenths of a second, about -16 LUFS. No file, no call. */
  function halfRing() {
    try {
      if (!AC) return;
      var now = AC.currentTime + 0.01, g = AC.createGain();
      g.connect(AC.destination);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.158, now + 0.03);
      g.gain.setValueAtTime(0.158, now + 0.34);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
      [440, 480].forEach(function (f) { var o = AC.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(g); o.start(now); o.stop(now + 0.42); });
    } catch (e) { err(e); }
  }
  /* the mic check from the Allow prompt is let go the moment it is not needed */
  function letGo() { if (probe) { try { probe.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} probe = null; } }
  function chime() {
    try {
      if (!AC) return;
      quiet(AC.resume());
      var now = AC.currentTime + 0.02, g = AC.createGain();
      g.connect(AC.destination);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.07, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      [880, 1318.5].forEach(function (f, i) {
        var o = AC.createOscillator(); o.type = 'sine'; o.frequency.value = f;
        o.connect(g); o.start(now + i * 0.12); o.stop(now + 0.44);
      });
    } catch (e) { err(e); }
  }
  function remoteStream() {
    var tr = client && client.transport, ms = null;
    if (!tr) return null;
    try {
      if (tr.room && tr.room.remoteParticipants) {
        tr.room.remoteParticipants.forEach(function (p) {
          var pubs = p.audioTrackPublications || p.audioTracks;
          if (!pubs) return;
          pubs.forEach(function (pub) {
            var t = pub && pub.track;
            if (!t || !t.mediaStreamTrack) return;
            ms = ms || new MediaStream(); ms.addTrack(t.mediaStreamTrack);
            (t.attachedElements || []).forEach(function (el) { if (el !== OUT) el.muted = true; });
          });
        });
      } else if (tr.audioEl && tr.audioEl.srcObject) {
        ms = tr.audioEl.srcObject; tr.audioEl.muted = true;
      }
    } catch (e) { err(e); }
    return ms;
  }
  function sameTracks(a, b) {
    if (!a || !b) return false;
    var x = a.getAudioTracks().map(function (t) { return t.id; }).sort().join(), y = b.getAudioTracks().map(function (t) { return t.id; }).sort().join();
    return x === y;
  }
  function route() {
    var ms = remoteStream();
    if (!ms || !ms.getAudioTracks().length) return false;
    var o = outEl();
    if (!sameTracks(o.srcObject, ms)) { o.removeAttribute('src'); o.srcObject = ms; }
    o.muted = false; o.volume = 1;
    if (o.paused) quiet(o.play());
    T.out.routed = true;
    watchLevel(ms);
    return true;
  }
  function watchLevel(ms) {
    if (!AC || anStream === ms) return;
    try {
      if (anSrc) { try { anSrc.disconnect(); } catch (e) {} }
      anStream = ms; anSrc = AC.createMediaStreamSource(ms);
      AN = AC.createAnalyser(); AN.fftSize = 512; anSrc.connect(AN);
      var d = new Uint8Array(AN.fftSize);
      clearInterval(peakT);
      peakT = setInterval(function () {
        if (!AN) return;
        AN.getByteTimeDomainData(d);
        var m = 0; for (var i = 0; i < d.length; i++) { var v = Math.abs(d[i] - 128); if (v > m) m = v; }
        if (m > T.out.peak) T.out.peak = m;
      }, 120);
    } catch (e) { err(e); }
  }
  function stopAudio() {
    clearInterval(peakT); clearTimeout(hearT); clearInterval(routeT); peakT = hearT = routeT = 0;
    try { if (anSrc) anSrc.disconnect(); } catch (e) {}
    anSrc = AN = anStream = null;
    if (OUT) { try { OUT.pause(); OUT.srcObject = null; OUT.removeAttribute('src'); } catch (e) {} }
    T.out.routed = false; T.out.playing = false;
  }

  // ---------- rescue bar ----------
  function telOf(b) {
    var aic = brandOf(b) === 'aic';
    return { href: b.getAttribute('data-tel') || (aic ? 'tel:+14147750019' : 'tel:+14142408930'), text: b.getAttribute('data-tel-label') || (aic ? '(414) 775-0019' : '(414) 240-8930') };
  }
  function css() {
    if (document.getElementById('pwc-css')) return;
    var s = document.createElement('style'); s.id = 'pwc-css';
    s.textContent = '.pwc-rescue{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:12px 0 0;padding:12px;background:#090A0D;border:1px solid #3A3F4B;color:#FFFFFF}' +
      '.pwc-rescue[hidden]{display:none}.pwc-rescue button,.pwc-rescue a{min-height:48px;display:inline-flex;align-items:center;justify-content:center;padding:0 16px;font:inherit;font-weight:700;text-decoration:none;cursor:pointer;border-radius:0}' +
      '.pwc-rescue button{background:#FFFFFF;color:#0A0A0F;border:2px solid #FFFFFF}.pwc-rescue a{background:transparent;color:#FFFFFF;border:2px solid #FFFFFF}' +
      '.pwc-rescue button:focus-visible,.pwc-rescue a:focus-visible{outline:3px solid #FFFFFF;outline-offset:2px}' +
      '.pwc-mute{display:flex;align-items:center;gap:10px;min-height:48px;margin:8px 0 0;font:600 16px/1.3 inherit;cursor:pointer}.pwc-mute[hidden]{display:none}.pwc-mute input{width:28px;height:28px;margin:0;flex:0 0 auto}';
    document.head.appendChild(s);
  }
  function rescueOf(b, make) {
    var w = b.closest('[data-pwc-wrap]') || b.parentNode;
    var r = w.querySelector('.pwc-rescue');
    if (r || !make) return r;
    css();
    var tel = telOf(b);
    r = document.createElement('div'); r.className = 'pwc-rescue'; r.setAttribute('role', 'alert'); r.hidden = true;
    var u = document.createElement('button'); u.type = 'button'; u.className = 'pwc-unmute'; u.setAttribute('data-event', 'webcall_unmute');
    u.textContent = 'Audio blocked by Safari? Tap Here to Unmute';
    var a = document.createElement('a'); a.href = tel.href; a.setAttribute('data-event', 'tel_tap_webcall_rescue');
    a.textContent = 'Or Call Live ' + tel.text;
    r.appendChild(u); r.appendChild(a);
    var anchor = statusOf(b) || b;
    anchor.parentNode.insertBefore(r, anchor.nextSibling);
    u.addEventListener('click', function () {
      unmute();
      r.hidden = true; log('unmute'); emit(b, 'unmuted');
      clearTimeout(hearT);
      hearT = setTimeout(function () { check(b, 'retry'); }, 4000);
    });
    return r;
  }
  function unmute() {
    try { if (AC) quiet(AC.resume()); } catch (e) {}
    try { var o = outEl(); o.muted = false; quiet(o.play()); } catch (e) {}
    try { if (client && client.startAudioPlayback) quiet(client.startAudioPlayback()); } catch (e) {}
    route();
  }
  function check(b, why) {
    if (T.state !== 'live' || act !== b) return;
    route();
    var o = OUT, heard = T.out.peak > 3;
    var ok = T.out.routed && o && !o.paused && heard;
    log('check:' + why + ':' + (ok ? 'ok' : 'no') + ':' + T.out.peak);
    if (ok) return;
    var r = rescueOf(b, true); r.hidden = false;
    emit(b, 'noaudio', { routed: T.out.routed, playing: !!(o && !o.paused), peak: T.out.peak, ctx: AC ? AC.state : 'none' });
  }

  // ---------- the call ----------
  function slugOf(b) {
    var s = b.getAttribute('data-slug');
    if (!s) { try { s = new URLSearchParams(location.search).get('p'); } catch (e) { s = ''; } }
    if (!s) { s = (location.pathname.split('/').filter(Boolean)[0] || ''); }
    s = String(s || '').toLowerCase();
    return /^[a-z0-9][a-z0-9-]{1,59}$/.test(s) ? s : 'guest';
  }
  function brandOf(b) { var v = b.getAttribute('data-brand'); return v === 'aic' ? 'aic' : (v === 'ai100x' ? 'ai100x' : 'ava'); }
  function statusOf(b) { var w = b.closest('[data-pwc-wrap]'); return w ? w.querySelector('[data-pwc-status]') : null; }
  function say(b, msg) { var s = statusOf(b); if (s) s.textContent = msg; }
  function label(b, txt) { var l = b.querySelector('[data-pwc-text]') || b; l.textContent = txt; }
  function idleLabel(b) { return b.getAttribute('data-label') || 'Talk Live in Browser'; }
  function mmss(ms) { var s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }

  function reset(b, msg) {
    run++;
    clearInterval(tick); clearTimeout(cut); tick = cut = 0;
    letGo();
    if (net) { try { net.abort(); } catch (e) {} net = null; }
    var c = client; client = null;
    if (c) { try { c.removeAllListeners(); c.stopCall(); } catch (e) {} }
    stopAudio();
    if (b) {
      var r = rescueOf(b, false); if (r) r.hidden = true;
      var m = muteOf(b, false); if (m) { m.hidden = true; m.querySelector('input').checked = false; }
      b.removeAttribute('aria-busy'); b.setAttribute('aria-pressed', 'false'); b.classList.remove('is-live'); label(b, idleLabel(b)); if (msg != null) say(b, msg);
    }
    act = null; T.state = 'idle';
    if (b) emit(b, 'ended', msg);
  }
  function live(b) {
    if (T.state === 'live') return;
    T.state = 'live'; log('live'); emit(b, 'live');
    b.removeAttribute('aria-busy'); b.setAttribute('aria-pressed', 'true'); b.classList.add('is-live');
    t0 = Date.now();
    label(b, 'End Call · 0:00');
    say(b, 'You are live. Talk like you would on the phone.');
    muteOf(b, true).hidden = false;
    chime();
    route();
    var n = 0; clearInterval(routeT);
    routeT = setInterval(function () { route(); if (++n >= 16) { clearInterval(routeT); routeT = 0; } }, 400);
    clearTimeout(hearT); hearT = setTimeout(function () { check(b, '5s'); }, HEAR_MS);
    tick = setInterval(function () { label(b, 'End Call · ' + mmss(Date.now() - t0)); }, 1000);
    cut = setTimeout(function () { reset(b, 'Call ended at the 5-minute mark. Tap to talk again.'); }, CAP_MS);
  }

  /* the Mute switch: a real switch input, so an iPhone gives its own small tap you can feel */
  function muteOf(b, make) {
    var w = b.closest('[data-pwc-wrap]') || b.parentNode, m = w.querySelector('.pwc-mute');
    if (m || !make) return m;
    css();
    m = document.createElement('label'); m.className = 'pwc-mute'; m.hidden = true;
    var i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); i.setAttribute('data-event', 'webcall_mute');
    var t = document.createElement('span'); t.textContent = 'Mute my mic';
    m.appendChild(i); m.appendChild(t);
    var anchor = statusOf(b) || b; anchor.parentNode.insertBefore(m, anchor.nextSibling);
    i.addEventListener('change', function () {
      if (T.state !== 'live' || !client) { i.checked = false; return; }
      try { if (i.checked) client.mute(); else client.unmute(); } catch (e) { err(e); }
      T.muted = i.checked; log(i.checked ? 'mute' : 'unmute'); emit(b, 'mute', { on: i.checked });
      say(b, i.checked ? 'Your mic is muted.' : 'You are live. Talk like you would on the phone.');
    });
    return m;
  }

  async function start(b) {
    var mine = ++run, c = null;
    act = b; T.state = 'connecting'; log('press'); pressAt = Date.now();
    T.out.peak = 0; T.muted = false;
    b.setAttribute('aria-busy', 'true');
    label(b, 'Connecting…');
    say(b, 'Allow your microphone when your browser asks.');
    emit(b, 'connecting');
    var lib = loadSdk(); quiet(lib);
    var got = null;
    /* 1. the microphone, and nothing else, until the visitor taps Allow */
    try {
      got = await navigator.mediaDevices.getUserMedia(MIC);
      if (mine !== run) { got.getTracks().forEach(function (t) { t.stop(); }); return; }   /* a late Allow after a cancel: nothing stays open */
      probe = got;
      var tr = probe.getAudioTracks()[0];
      T.mic = tr && tr.getSettings ? (function (s) { return { echoCancellation: s.echoCancellation, noiseSuppression: s.noiseSuppression, autoGainControl: s.autoGainControl }; })(tr.getSettings()) : null;
    } catch (e) { err(e); if (mine === run) { reset(b, 'Your microphone is off for this site. Turn it on, or tap the phone number to call instead.'); emit(b, 'micoff'); } return; }
    try {
      say(b, 'Connecting you now…');
      // 2. Dec 23 2026: the call is asked for only now, after the visitor allows the mic. A mic that is off spends nothing.
      //    Dec 26 2026: a cancel calls the request off.
      var ctl = net = typeof AbortController === 'function' ? new AbortController() : null;
      var r = await within(fetch(API, { method: 'POST', cache: 'no-store', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: slugOf(b), brand: brandOf(b) }), signal: ctl ? ctl.signal : undefined }), 15000);
      var j = await r.json().catch(function () { return {}; });
      if (mine !== run) return;
      net = null;
      T.last = { status: r.status, ok: !!j.ok, call_id: j.call_id || '', vars_check: j.vars_check || null, transport: j.transport || 'livekit' };
      if (!r.ok || !j.access_token) throw new Error(r.status === 429 ? 'limit' : 'start ' + r.status);
      var mod = await within(lib, 15000);
      if (mine !== run) return;
      letGo();                                                      /* the call opens the mic itself */
      c = client = new mod.RetellWebClient();
      c.on('call_started', function () { if (mine !== run) return; log('call_started'); live(b); });
      c.on('call_ready', function () { if (mine !== run) return; log('call_ready'); route(); });
      c.on('call_ended', function () { if (mine !== run) return; log('call_ended'); reset(b, 'Call ended. Tap to talk again.'); });
      c.on('agent_start_talking', function () { if (mine !== run) return; log('agent_talking'); route(); emit(b, 'talk'); });
      c.on('agent_stop_talking', function () { if (mine === run) emit(b, 'quiet'); });
      c.on('update', function (u) { if (mine !== run) return; var t = u && u.transcript; if (t && t.length) { var x = t[t.length - 1]; emit(b, 'update', { role: x.role, content: String(x.content || '').slice(-400) }); } });
      c.on('error', function (e) { err(e); if (mine !== run) return; reset(b, 'The line dropped. Tap to try again, or tap the phone number.'); });
      await c.startCall({ callId: j.call_id, accessToken: j.access_token, transport: j.transport, iceServers: j.ice_servers, url: j.url, emitRawAudioSamples: false });
      if (mine !== run) { try { c.removeAllListeners(); c.stopCall(); } catch (e) {} return; }   /* an old try that connected late is hung up */
      try { if (c.startAudioPlayback) quiet(c.startAudioPlayback()); } catch (e) {}
      try { var room = c.transport && c.transport.room; if (room && room.on) room.on('trackSubscribed', function () { if (mine === run) route(); }); } catch (e) {}
      live(b);
    } catch (e) {
      if (mine !== run) return;                                     /* a cancel: reset already cleaned up */
      err(e);
      reset(b, String(e && e.message) === 'limit' ? 'Lots of calls right now. Tap the phone number to talk.' : 'Could not connect. Tap to try again, or tap the phone number.'); emit(b, 'fail');
    }
  }

  function bind(b) {
    if (b.__pwc) return; b.__pwc = 1;
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) { b.hidden = true; return; }
    label(b, idleLabel(b));
    b.setAttribute('aria-pressed', 'false');
    if (!((statusOf(b) || {}).textContent || '').trim()) say(b, TOLD);   /* said up front, before any tap */
    b.addEventListener('click', function () {
      if (T.state === 'idle') { unlock(); halfRing(); start(b); return; }
      if (act !== b) return;
      if (T.state === 'connecting' && Date.now() - pressAt < TAP_MS) return;   /* a double tap is one press, not a cancel */
      reset(b, T.state === 'live' ? 'Call ended. Tap to talk again.' : TOLD);
    });
  }
  function boot() {
    var list = document.querySelectorAll('[data-pwc]');
    Array.prototype.forEach.call(list, bind);
    // warm the voice client while the visitor reads, so the tap connects fast
    if (list.length && me && me.getAttribute('data-warm') === 'touch') {
      // data-warm="touch" (Dec 23 2026, the homepage heroes): fetch the voice client on the first touch, hover or focus only
      Array.prototype.forEach.call(list, function (b) {
        ['pointerenter', 'touchstart', 'focus'].forEach(function (n) { b.addEventListener(n, function () { quiet(loadSdk()); }, { once: true, passive: true }); });
      });
    } else if (list.length) {
      var warm = function () { quiet(loadSdk()); };
      if ('requestIdleCallback' in window) window.requestIdleCallback(warm, { timeout: 2500 }); else setTimeout(warm, 1200);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.addEventListener('pagehide', function () { if (act) reset(act); });
})();
