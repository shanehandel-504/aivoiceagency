/* tap-talk-2027.js · the three hero buttons: Call plus the number · Push to talk · Book Your Discovery Call.
   Three identical copies: assets/js/, ai100x/assets/js/ and the aichauffeur repo assets/js/. Change all three together.
   Load it BEFORE clean-2027.js and desktop-call.js. Dec 23 2026: the tested preview version, now live.
   1. The microphone comes first. The page waits for Allow, then asks for a call. No mic, no call request, nothing spent.
   2. While it connects the button reads "Tap to cancel". A cancel lets go of the microphone on the spot.
   3. A second tap inside 0.6 seconds is a double tap and does nothing.
   4. Mic off, no mic or a missed connection shows one line under the buttons. No pop-up covers the page.
   5. Live: a "Live · Listening" pill with three moving bars, and its own End Call button.
   On a phone the first button is a plain tel: link. On a computer desktop-call.js starts the talk right in that button; a page
   without that file shows the number and a code to scan.
   Sound: the tap itself unlocks audio (iPhone rule), before anything waits. No keys or private numbers live here.
   The codes come from tools/tap-talk-qr.py. Run it with --check after a number changes.
   Dec 25 2026 (v11.1): every Talk button asks audio-session-2027.js for the floor inside the tap. That pauses any recording on the
   spot, and a second Talk button on the page starts nothing while a talk is on. The words follow the real steps:
   "Allow your mic", then "Connecting…", then "Live · Listening". A tel: link never touches the microphone.
   Dec 27 2026 (Push to talk on every page): the call request also carries the page the button was pushed on (entry_page), a
   per-tab token (sid) and test_mode for an automated browser or a preview build. window.__pwc.fail says why a talk did not
   start ('mic', 'limit' or 'line'), so push-talk-2027.js can show its calm card. An ended or canceled talk stops every
   microphone track it can reach. A preview build of aivoiceagency.ai asks its own address for the call. */
(function () {
  'use strict';
  if (window.callKit) return; window.__tt27 = 1;
  var d = document, host = location.hostname;
  var REAL = /(^|\.)(aivoiceagency\.ai|ai100x\.ai|aichauffeur\.ai)$/.test(host);
  var ORIGIN = /(^|\.)aivoiceagency\.ai$/.test(host) || host === 'localhost' || host === '127.0.0.1' || /^aivoiceagency-[a-z0-9-]+\.vercel\.app$/.test(host) ? '' : 'https://aivoiceagency.ai';
  var API = ORIGIN + '/api/create-web-call', SDK = ORIGIN + '/assets/js/vendor/voice-web-3.0.2.js';
  var CAP_MS = 12 * 60 * 1000, HEAR_MS = 5000, DOUBLE_MS = 600, REST_MS = 900;
  var MIC = { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } };
  var SILENT = 'data:audio/wav;base64,UklGRqQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==';
  var MIC_OFF = 'Your mic is off in this browser. Call us here';
  var MISS = 'That didn\'t connect. Tap to try again, or call us now.';   /* one honest line for every talk that did not start, also when a count said no: never "lots of calls" (Shane, Dec 28 2026) */
  var BOOK = { ava: '/book?brand=ava', ai100x: '/book/', aic: '/book/' };
  /* Who can dial: a phone, also one that asks for the desktop site. The same test sits in desktop-call.js. */
  function isPhone() {
    var ua = navigator.userAgent || '', hint = navigator.userAgentData, sc = window.screen, small = !!sc && Math.min(sc.width, sc.height) < 600;
    if (/iPad/.test(ua)) return false;
    if (/iPhone|iPod/.test(ua) || (hint && hint.mobile)) return true;
    if (/Android/.test(ua)) return /Mobile/.test(ua) || small;
    return /Mobi/.test(ua) || (navigator.maxTouchPoints > 1 && small);
  }
  var canDial = isPhone();
  var QR = {
    '+14142408930': 'M4 4.5h7m1 0h1m3 0h2m1 0h1m2 0h7m-25 1h1m5 0h1m2 0h1m3 0h3m2 0h1m5 0h1m-25 1h1m1 0h3m1 0h1m2 0h2m1 0h2m1 0h1m2 0h1m1 0h3m1 0h1m-25 1h1m1 0h3m1 0h1m3 0h2m2 0h2m2 0h1m1 0h3m1 0h1m-25 1h1m1 0h3m1 0h1m1 0h3m1 0h1m2 0h1m2 0h1m1 0h3m1 0h1m-25 1h1m5 0h1m1 0h1m1 0h3m2 0h1m2 0h1m5 0h1m-25 1h7m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h7m-16 1h1m1 0h2m1 0h2m-15 1h7m1 0h4m2 0h2m2 0h2m3 0h1m-25 1h1m3 0h2m7 0h2m2 0h1m4 0h1m-21 1h1m1 0h4m1 0h1m2 0h5m1 0h1m2 0h1m1 0h2m-24 1h1m2 0h1m2 0h1m5 0h1m5 0h1m1 0h1m1 0h2m-25 1h1m1 0h7m1 0h1m1 0h1m1 0h3m1 0h3m1 0h3m-25 1h1m2 0h1m1 0h1m2 0h2m1 0h2m4 0h1m3 0h2m-23 1h1m1 0h2m1 0h5m5 0h5m1 0h4m-25 1h1m3 0h1m2 0h1m2 0h6m2 0h1m2 0h1m2 0h1m-25 1h1m2 0h1m2 0h1m1 0h1m2 0h1m2 0h1m1 0h9m-17 1h3m1 0h3m1 0h1m3 0h4m-24 1h7m1 0h1m1 0h5m1 0h1m1 0h1m1 0h1m1 0h3m-25 1h1m5 0h1m1 0h1m1 0h1m1 0h1m2 0h2m3 0h2m2 0h1m-25 1h1m1 0h3m1 0h1m1 0h6m1 0h6m1 0h1m1 0h1m-25 1h1m1 0h3m1 0h1m1 0h1m3 0h4m2 0h4m1 0h2m-25 1h1m1 0h3m1 0h1m1 0h2m1 0h3m1 0h3m6 0h1m-25 1h1m5 0h1m1 0h3m3 0h1m1 0h1m1 0h1m2 0h1m2 0h1m-25 1h7m2 0h1m1 0h1m3 0h1m2 0h2m2 0h3',
    '+14147750019': 'M4 4.5h7m1 0h1m4 0h1m1 0h1m2 0h7m-25 1h1m5 0h1m2 0h7m2 0h1m5 0h1m-25 1h1m1 0h3m1 0h1m2 0h1m1 0h1m1 0h1m1 0h1m2 0h1m1 0h3m1 0h1m-25 1h1m1 0h3m1 0h1m2 0h2m1 0h1m1 0h2m2 0h1m1 0h3m1 0h1m-25 1h1m1 0h3m1 0h1m1 0h5m2 0h1m2 0h1m1 0h3m1 0h1m-25 1h1m5 0h1m1 0h1m1 0h1m1 0h1m2 0h2m1 0h1m5 0h1m-25 1h7m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h7m-16 1h3m2 0h2m-15 1h7m2 0h1m5 0h1m2 0h2m3 0h1m-25 1h4m6 0h5m2 0h1m4 0h1m-23 1h1m3 0h1m1 0h2m1 0h1m3 0h6m2 0h1m1 0h2m-25 1h1m2 0h3m2 0h1m2 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h2m-24 1h2m3 0h1m1 0h3m1 0h1m1 0h3m1 0h3m1 0h3m-25 1h1m1 0h3m3 0h1m1 0h1m6 0h1m3 0h2m-23 1h1m1 0h1m1 0h1m1 0h2m6 0h2m1 0h3m1 0h4m-25 1h1m2 0h1m1 0h1m1 0h4m1 0h1m1 0h2m1 0h1m3 0h1m2 0h1m-25 1h1m1 0h1m3 0h1m1 0h6m1 0h10m-17 1h1m5 0h1m1 0h1m3 0h4m-24 1h7m1 0h3m1 0h3m1 0h1m1 0h1m1 0h1m1 0h3m-25 1h1m5 0h1m1 0h5m1 0h3m3 0h2m2 0h1m-25 1h1m1 0h3m1 0h1m1 0h2m1 0h1m1 0h8m1 0h1m1 0h1m-25 1h1m1 0h3m1 0h1m1 0h2m1 0h5m2 0h4m1 0h2m-25 1h1m1 0h3m1 0h1m1 0h1m5 0h2m1 0h1m6 0h1m-25 1h1m5 0h1m1 0h2m1 0h2m3 0h3m2 0h1m2 0h1m-25 1h7m2 0h2m2 0h1m1 0h1m1 0h3m2 0h3'
  };
  var T = window.__pwc = { state: 'idle', events: [], errors: [], posts: 0, last: null, fail: '', out: { routed: false, peak: 0, playing: false } };
  var sdk = null, client = null, act = null, run = 0, cut = 0, hearT = 0, routeT = 0, pressAt = 0, endAt = 0;
  var probe = null, net = null, AC = null, OUT = null, peakT = 0;
  var S = window.avaSession || null, ME = { who: 'tap-talk' };   /* the page's one sound and microphone owner, when it is loaded */
  function floor(m) { if (S) S.set(ME, m); }

  function track(n) { try { if (window.gtag) window.gtag('event', n, { page: location.pathname }); if (window.va) window.va('event', { name: n }); } catch (e) {} }
  /* a visitor who came from an ad may see a tracking line on aichauffeur.ai: its code sits in that site's ads file */
  function codeFor(n) {
    if (QR[n]) return QR[n];
    var A = window.AIC_ADS || {}, N = A.NUMBERS || {}, Q = A.QR || {};
    for (var k in N) if (N[k] === n && Q[k]) return Q[k];
    return '';
  }
  function el(t, c, x, at) { var n = d.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; if (at) for (var k in at) n.setAttribute(k, at[k]); return n; }
  function log(e) { T.events.push({ e: e, t: Date.now() }); if (T.events.length > 80) T.events.shift(); }
  function err(e) { T.errors.push(String(e && e.message || e)); if (T.errors.length > 20) T.errors.shift(); }
  function quiet(p) { try { if (p && p.catch) p.catch(function () {}); } catch (e) {} }
  /* Dec 26 2026: the call request carries where the visitor came from (AI engine or Google, and the first page), read from
     the site's own analytics file. Nothing personal: two short words the server checks again before it passes them on. */
  function withSource(o) {
    try {
      var A = window.AVA_ANALYTICS, e = A && A.engine && A.engine(), l = A && A.landing && A.landing();
      if (!e && window.AIC_ATTRIB && window.AIC_ATTRIB.channel !== 'web') e = window.AIC_ATTRIB.channel;   /* aichauffeur.ai: a visitor from an ad */
      if (e) o.engine = String(e).slice(0, 40);
      if (l) o.landing = String(l).slice(0, 100);
    } catch (x) {}
    return o;
  }
  /* Push to talk: the page, a per-tab token and the test word. The server checks each one again before it passes it on. */
  function tabId() {
    var k = 'pt-sid', v = '', i, a;
    try { v = sessionStorage.getItem(k) || ''; } catch (e) {}
    if (/^[a-z0-9]{24}$/.test(v)) return v;
    v = ''; a = new Uint8Array(24);
    try { window.crypto.getRandomValues(a); } catch (e) { for (i = 0; i < 24; i++) a[i] = Math.floor(Math.random() * 256); }
    for (i = 0; i < 24; i++) v += 'abcdefghijklmnopqrstuvwxyz0123456789'.charAt(a[i] % 36);
    try { sessionStorage.setItem(k, v); } catch (e) {}
    return v;
  }
  function withPage(o) {
    var p = String(location.pathname || '/').slice(0, 100);
    if (/^\/[A-Za-z0-9/_.-]{0,99}$/.test(p)) o.entry_page = p;
    o.sid = tabId();
    if (navigator.webdriver === true || !REAL) o.test_mode = true;   /* a check or a preview build never books or saves a lead */
    return o;
  }
  function within(p, ms) { return Promise.race([p, new Promise(function (_, no) { setTimeout(function () { no(new Error('timeout')); }, ms); })]); }
  function loadSdk() { return sdk || (sdk = import(SDK).catch(function (e) { sdk = null; throw e; })); }
  function pretty(n) { var x = n.replace(/\D/g, '').slice(-10); return '(' + x.slice(0, 3) + ') ' + x.slice(3, 6) + '-' + x.slice(6); }

  /* ---------- sound: runs inside the tap, before anything waits ---------- */
  function outEl() {
    if (OUT) return OUT;
    OUT = el('audio', '', null, { playsinline: '', 'webkit-playsinline': '', 'data-pwc-out': '' });
    OUT.playsInline = true; OUT.autoplay = true; OUT.preload = 'auto';
    OUT.style.cssText = 'position:absolute;width:1px;height:1px;opacity:0;pointer-events:none';
    d.body.appendChild(OUT);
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
        var s = AC.createBufferSource(); s.buffer = AC.createBuffer(1, 1, 22050); s.connect(AC.destination); s.start(0);
      }
    } catch (e) { err(e); }
    try { Array.prototype.forEach.call(d.querySelectorAll('audio,video'), function (m) { if (m !== OUT && !m.paused) m.pause(); }); } catch (e) {}
    try { var o = outEl(); o.muted = false; o.srcObject = null; o.src = SILENT; quiet(o.play()); } catch (e) { err(e); }
  }
  /* a soft phone half-ring, made here in the tap: two tones for four tenths of a second, about -16 LUFS. No file, no call. */
  function halfRing() {
    try {
      if (!AC) return;
      var now = AC.currentTime + 0.01, g = AC.createGain();
      g.connect(AC.destination); g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(0.158, now + 0.03); g.gain.setValueAtTime(0.158, now + 0.34); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
      [440, 480].forEach(function (f) { var o = AC.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(g); o.start(now); o.stop(now + 0.42); });
    } catch (e) { err(e); }
  }
  function chime() {
    try {
      if (!AC) return;
      quiet(AC.resume());
      var now = AC.currentTime + 0.02, g = AC.createGain();
      g.connect(AC.destination); g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(0.07, now + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      [880, 1318.5].forEach(function (f, i) { var o = AC.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(g); o.start(now + i * 0.12); o.stop(now + 0.44); });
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
            (t.attachedElements || []).forEach(function (x) { if (x !== OUT) x.muted = true; });
          });
        });
      } else if (tr.audioEl && tr.audioEl.srcObject) { ms = tr.audioEl.srcObject; tr.audioEl.muted = true; }
    } catch (e) { err(e); }
    return ms;
  }
  function ids(s) { return s.getAudioTracks().map(function (t) { return t.id; }).sort().join(); }
  function route() {
    var ms = remoteStream();
    if (!ms || !ms.getAudioTracks().length) return false;
    var o = outEl();
    if (!o.srcObject || ids(o.srcObject) !== ids(ms)) { o.removeAttribute('src'); o.srcObject = ms; }
    o.muted = false; o.volume = 1;
    if (o.paused) quiet(o.play());
    T.out.routed = true; watchLevel(ms);
    return true;
  }
  /* Live levels, for the three bars and for the character beside the chat. They are read from copies of the two call
     tracks (the agent's voice and the visitor's mic), each through its own small analyser, so the call's own tracks and
     the page's <audio> element are never wired into anything. Only during a live call. Muted means the mic level is zero. */
  var LV = T.lv = { out: 0, mic: 0, now: 0 }, taps = { out: null, mic: null }, failed = { out: new Set(), mic: new Set() };   /* failed: every track whose reader failed in this call, per kind */
  function tap(kind, track) {
    var t = taps[kind]; if (t && t.id === track.id) return;
    untap(kind);   /* the track changed: the old reader and its copied track go first, also when the new track is skipped below */
    if (failed[kind].has(track.id)) return;   /* this track's reader failed once in this call: one try per track, never one per tick */
    var c = null, src = null, an = null;
    try {
      c = track.clone(); src = AC.createMediaStreamSource(new MediaStream([c])); an = AC.createAnalyser();
      an.fftSize = 256; an.smoothingTimeConstant = .6; src.connect(an);
      taps[kind] = { id: track.id, c: c, src: src, an: an, f: new Uint8Array(an.frequencyBinCount), w: new Uint8Array(an.fftSize) };
    } catch (e) {
      /* anything above can throw before the tap is stored: undo the half-made tap now, so no copied mic or voice track is ever left running */
      taps[kind] = null; LV[kind] = 0;
      if (failed[kind].size >= 32) failed[kind].delete(failed[kind].values().next().value);   /* bounded: the oldest id leaves first */
      failed[kind].add(track.id);
      if (src) { try { src.disconnect(); } catch (x) {} }
      if (an) { try { an.disconnect(); } catch (x) {} }
      if (c) { try { c.stop(); } catch (x) {} }
      err(e);
    }
  }
  function untap(kind) { var t = taps[kind]; LV[kind] = 0; if (kind === 'mic') LV.now = 0; if (!t) return; taps[kind] = null; try { t.src.disconnect(); } catch (e) {} try { t.c.stop(); } catch (e) {} }
  /* how far the mic wave swings right now (0..1): quick to fall when the visitor stops, so "Thinking" can be told from "Listening" */
  function swing(t) { var m = 0, i, v; t.an.getByteTimeDomainData(t.w); for (i = 0; i < t.w.length; i++) { v = Math.abs(t.w[i] - 128); if (v > m) m = v; } return Math.min(1, m / 96); }
  function loud(t) { var s = 0, i; t.an.getByteFrequencyData(t.f); for (i = 2; i < 40; i++) s += t.f[i]; return Math.min(1, s / 38 / 140); }
  function micTrack() {
    var out = null;
    try { var lp = client.transport.room.localParticipant, pubs = lp.audioTrackPublications || lp.audioTracks; pubs.forEach(function (p) { if (!out && p && p.track && p.track.mediaStreamTrack) out = p.track.mediaStreamTrack; }); } catch (e) {}
    return out;
  }
  function watchLevel(ms) {
    if (!AC) return;
    var tr = ms && ms.getAudioTracks()[0]; if (tr) tap('out', tr);
    if (peakT) return;
    peakT = setInterval(function () {
      var o = taps.out, m = 0, i, v, mt;
      if (o) {
        o.an.getByteTimeDomainData(o.w);
        for (i = 0; i < o.w.length; i++) { v = Math.abs(o.w[i] - 128); if (v > m) m = v; }
        if (m > T.out.peak) T.out.peak = m;
        LV.out = loud(o);
        if (act) act.pill.style.setProperty('--lv', Math.min(1, m / 48).toFixed(2));
      }
      if (T.state === 'live' && !T.muted && (mt = micTrack()) && mt.readyState === 'live') { tap('mic', mt); if (taps.mic) { LV.mic = loud(taps.mic); LV.now = swing(taps.mic); } }
      else if (taps.mic) untap('mic');
    }, 50);
  }
  function stopAudio() {
    clearInterval(peakT); clearTimeout(hearT); clearInterval(routeT); peakT = hearT = routeT = 0;
    untap('out'); untap('mic'); failed.out.clear(); failed.mic.clear();
    if (OUT) { try { OUT.pause(); OUT.srcObject = null; OUT.removeAttribute('src'); } catch (e) {} }
    T.out.routed = T.out.playing = false;
  }
  function letGoMic() { if (probe) { try { probe.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} probe = null; log('mic released'); } }
  /* the call's own microphone track: stopped by hand as the call closes, so the browser's mic light goes out at once */
  function stopCallMic(c) {
    try {
      var lp = c.transport.room.localParticipant, pubs = lp.audioTrackPublications || lp.audioTracks;
      pubs.forEach(function (p) { var t = p && p.track && p.track.mediaStreamTrack; if (t && t.readyState === 'live') t.stop(); });
    } catch (e) {}
  }

  /* ---------- the call ---------- */
  function reset(k, msg) {
    run++; clearTimeout(cut); cut = 0;
    letGoMic();
    if (net) { try { net.abort(); } catch (e) {} net = null; }
    var c = client; client = null;
    if (c) { try { c.removeAllListeners(); c.stopCall(); } catch (e) {} stopCallMic(c); }
    stopAudio(); act = null; T.state = 'idle'; T.muted = false; T.talking = false; endAt = Date.now(); floor('idle');
    if (k) { k.idle(); k.say(msg || ''); }
  }
  /* One call a page, whoever started it. A second surface (the chat stage) can show it and end or mute it through these three,
     so it never needs a call of its own. They act only on the call that is on right now. */
  T.talking = false;
  T.owner = function () { return act ? act.box : null; };
  T.end = function (msg) { if (act) { reset(act, msg || 'Call ended. Tap to talk again.'); log('end:stage'); return true; } return false; };
  /* Retry on a silent talk: the page ended that talk itself, inside the visitor's tap. The short rest that follows a visitor's own
     End is skipped once, so the new talk starts in the same tap, which is what lets a phone play its sound. */
  T.rested = function () { if (T.state === 'idle') endAt = 0; };
  T.mute = function (on) { if (!act || !act.sw || T.state !== 'live') return false; act.sw.checked = !!on; act.sw.dispatchEvent(new Event('change')); return !!T.muted === !!on; };
  function live(k) {
    if (T.state === 'live') return;
    T.state = 'live'; log('live'); k.live(); track('talk_live_connected'); floor('live');
    try { window.dispatchEvent(new CustomEvent('talk-live:connected')); } catch (e) {}   /* aichauffeur.ai counts it as its one call tap a page */
    chime(); route(); watchLevel(null);
    var n = 0; clearInterval(routeT);
    routeT = setInterval(function () { route(); if (++n >= 16) { clearInterval(routeT); routeT = 0; } }, 400);
    clearTimeout(hearT); hearT = setTimeout(function () { check(k); }, HEAR_MS);
    cut = setTimeout(function () { reset(k, 'That was 12 minutes. Continue by typing.'); }, CAP_MS);
  }
  function check(k) {
    if (T.state !== 'live' || act !== k) return;
    route();
    if (T.out.routed && OUT && !OUT.paused && T.out.peak > 3) return;
    k.rescue();
  }
  async function start(k) {
    var mine = ++run;
    act = k; T.state = 'connecting'; T.fail = ''; T.out.peak = 0; pressAt = Date.now(); log('press');
    k.connecting('Allow your mic');
    var lib = loadSdk(); quiet(lib);                       /* a file from our own site: no call, no cost */
    /* 1. the microphone, and nothing else, until the visitor taps Allow */
    var got;
    try { got = await navigator.mediaDevices.getUserMedia(MIC); }
    catch (e) { err(e); if (mine === run) { reset(k); T.fail = 'mic'; k.banner(MIC_OFF); log('mic off'); } return; }
    if (mine !== run) { got.getTracks().forEach(function (t) { t.stop(); }); log('mic released'); return; }
    probe = got; log('mic on');
    /* 2. only now ask for a call */
    try {
      floor('connecting'); k.connecting('Connecting\u2026');
      net = typeof AbortController === 'function' ? new AbortController() : null;
      T.posts++; log('post');
      var r = await within(fetch(API, { method: 'POST', cache: 'no-store', credentials: ORIGIN ? 'omit' : 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(withPage(withSource({ slug: k.slug, brand: k.brand }))), signal: net ? net.signal : undefined }), 15000);
      var j = await r.json().catch(function () { return {}; });
      if (mine !== run) return;
      net = null; T.last = { status: r.status, ok: !!j.ok };
      if (!r.ok || !j.access_token) throw new Error(r.status === 429 ? 'limit' : 'start ' + r.status);
      if (S) S.call(ME, j.call_id);
      var mod = await within(lib, 15000);
      if (mine !== run) return;
      letGoMic();                                          /* the call opens the mic itself */
      var Client = mod[Object.keys(mod).filter(function (n) { return /WebClient$/.test(n); })[0]], c = client = new Client();
      c.on('call_started', function () { if (mine === run) live(k); });
      c.on('call_ready', function () { if (mine === run) route(); });
      c.on('call_ended', function () { if (mine === run) reset(k, 'Call ended. Tap to talk again.'); });
      c.on('agent_start_talking', function () { if (mine === run) { route(); T.talking = true; k.pill.classList.add('is-talk'); if (S) S.voice(ME, true); } });
      c.on('agent_stop_talking', function () { if (mine !== run) return; T.talking = false; k.pill.classList.remove('is-talk'); if (S) S.voice(ME, false); });
      c.on('update', function (u) { if (mine === run && T.state === 'live' && T.words) try { T.words(u); } catch (e) {} });   /* the live talk's own words, handed to talk-reveal-2028.js in this page and kept nowhere */
      c.on('error', function (e) { err(e); if (mine === run) { reset(k); T.fail = 'line'; k.banner(MISS); } });
      await c.startCall({ callId: j.call_id, accessToken: j.access_token, transport: j.transport, iceServers: j.ice_servers, url: j.url, emitRawAudioSamples: false });
      if (mine !== run) { try { c.removeAllListeners(); c.stopCall(); } catch (e) {} return; }
      try { if (c.startAudioPlayback) quiet(c.startAudioPlayback()); } catch (e) {}
      try { var room = c.transport && c.transport.room; if (room && room.on) room.on('trackSubscribed', function () { if (mine === run) route(); }); } catch (e) {}
      live(k);
    } catch (e) {
      err(e);
      if (mine === run) { var lim = String(e && e.message) === 'limit'; reset(k); T.fail = lim ? 'limit' : 'line'; k.banner(MISS); }
    }
  }

  /* ---------- one set of buttons ---------- */
  function mount(box) {
    if (!box || box.__ck) return; box.__ck = 1;
    var link = box.querySelector('[data-tt-call]'), talk = box.querySelector('[data-tt-talk]'), sayAt = box.querySelector('[data-pwc-status]');
    var dialBtn = link, card = null;
    function num() { return link ? (link.getAttribute('href') || '').replace('tel:', '') : ''; }   /* read at the tap: an ad line can change it */
    if (link && !canDial && !d.querySelector('script[src*="/desktop-call.js"]')) {
      /* a computer: desktop-call.js starts the talk right in this button. A page without that file shows the number and a code to scan */
      var b = el('button', link.className, null, { type: 'button', 'aria-haspopup': 'dialog', 'data-event': 'dial_card_open' });
      b.innerHTML = link.innerHTML;
      link.parentNode.insertBefore(b, link); link.hidden = true; link.removeAttribute('data-event'); dialBtn = b;
      b.addEventListener('click', openCard);
    }
    /* the number on the button is always the number it dials, an ad line too */
    function showNum() { var n = pretty(num()); if (/\d{4}$/.test(n)) Array.prototype.forEach.call(box.querySelectorAll('[data-tt-num]'), function (x) { if (x.textContent !== n) x.textContent = n; }); }
    showNum(); if (link && window.MutationObserver) new MutationObserver(showNum).observe(link, { attributes: true, attributeFilter: ['href'] });
    if (link && canDial) link.addEventListener('click', function () { if (sayAt) sayAt.textContent = "Your phone opens with our number. Tap Call and I'll answer."; });
    function openCard() {
      if (card) card.remove();
      var tel = num(), code = codeFor(tel);
      var mine = card = el('dialog', 'tt-card', null, { 'aria-label': 'Call our live line' });
      card.appendChild(el('p', 'tt-h', 'Call Our Live Line', { role: 'heading', 'aria-level': '2' }));
      var n = el('p', 'tt-num'), a = el('a', '', pretty(tel), { href: 'tel:' + tel }); n.appendChild(a); card.appendChild(n);
      if (code) {
        var NS = 'http://www.w3.org/2000/svg', s = d.createElementNS(NS, 'svg'), p = d.createElementNS(NS, 'path');
        [['viewBox', '0 0 33 33'], ['class', 'tt-qr'], ['role', 'img'], ['aria-label', 'Code that dials ' + pretty(tel)], ['shape-rendering', 'crispEdges']].forEach(function (x) { s.setAttribute(x[0], x[1]); });
        p.setAttribute('d', code); p.setAttribute('stroke', '#0A0A0F'); p.setAttribute('fill', 'none'); s.appendChild(p); card.appendChild(s);
        card.appendChild(el('p', 'tt-how', 'Point your phone camera here. Tap the number to call.'));
      } else card.appendChild(el('p', 'tt-how', 'Dial it from your phone.'));
      var x = el('button', 'tt-b', 'Close', { type: 'button' }); card.appendChild(x);
      function shut() { if (mine.open && mine.close) mine.close(); mine.remove(); if (card === mine) card = null; dialBtn.focus({ preventScroll: true }); }
      x.addEventListener('click', shut);
      mine.addEventListener('cancel', function (e) { e.preventDefault(); shut(); });
      mine.addEventListener('click', function (e) { if (e.target === mine) shut(); });
      box.appendChild(mine);
      if (mine.showModal) mine.showModal(); else mine.setAttribute('open', '');
    }
    if (!talk) return;

    var T1 = talk.querySelector('[data-pwc-text]') || talk, T2 = talk.querySelector('[data-pwc-sub]'), W1 = T1.textContent, W2 = T2 ? T2.textContent : '';
    var row = el('div', 'tt-live', null, { hidden: '' }), pill = el('p', 'tt-pill', null, { role: 'status' });
    pill.appendChild(bars()); pill.appendChild(el('span', '', 'Live \u00b7 Listening'));
    var end = el('button', 'tt-b tt-end', 'End Call', { type: 'button', 'data-event': 'talk_live_end' });
    /* Mute: a real switch input, so an iPhone gives its own small tap you can feel */
    var mute = el('label', 'tt-mute'), sw = el('input', '', null, { type: 'checkbox', 'switch': '', 'data-event': 'talk_live_mute' });
    mute.appendChild(sw); mute.appendChild(el('span', '', 'Mute my mic'));
    sw.addEventListener('change', function () {
      if (T.state !== 'live' || act !== k || !client) { sw.checked = false; return; }
      try { if (sw.checked) client.mute(); else client.unmute(); } catch (e) { err(e); }
      T.muted = sw.checked; log(sw.checked ? 'mute' : 'unmute'); pill.lastChild.textContent = sw.checked ? 'Live \u00b7 Mic muted' : 'Live \u00b7 Listening';
    });
    row.appendChild(pill); row.appendChild(end); row.appendChild(mute);
    talk.parentNode.insertBefore(row, talk.nextSibling);
    var ban = null;
    function clearBan() { box.classList.remove('has-ban'); if (ban) { ban.remove(); ban = null; } }
    function note(kids) {
      clearBan(); ban = el('div', 'tt-ban', null, { role: 'alert', 'data-nosnippet': '' }); kids.forEach(function (n) { ban.appendChild(n); });
      row.parentNode.insertBefore(ban, row.nextSibling); return ban;
    }
    function words(a, b) { T1.textContent = a; if (T2) { T2.textContent = b; T2.hidden = !b; } }   /* at rest the button says "Push to talk" alone; its second line shows only while a talk connects */
    var k = {
      slug: talk.getAttribute('data-slug') || 'guest', brand: talk.getAttribute('data-brand') || 'ava', pill: pill, box: box, sw: sw,
      say: function (m) { if (sayAt) sayAt.textContent = m; },
      idle: function () { var had = row.contains(d.activeElement); sw.checked = false; pill.lastChild.textContent = 'Live \u00b7 Listening'; words(W1, W2); talk.classList.remove('is-wait'); talk.removeAttribute('aria-busy'); talk.hidden = false; row.hidden = true; pill.classList.remove('is-talk'); pill.style.removeProperty('--lv'); clearBan(); if (had) talk.focus({ preventScroll: true }); },
      connecting: function (m) { clearBan(); k.say(''); talk.classList.add('is-wait'); talk.setAttribute('aria-busy', 'true'); words('Tap to cancel', m); },
      live: function () { var had = d.activeElement === talk; talk.classList.remove('is-wait'); talk.removeAttribute('aria-busy'); talk.hidden = true; row.hidden = false; if (had) end.focus({ preventScroll: true }); },
      banner: function (m) {
        var n = note([el('p', '', m)]), tel = num(), bk = box.querySelector('a[href*="/book"]'); box.classList.add('has-ban');
        if (tel) n.appendChild(canDial ? el('a', '', 'Call ' + pretty(tel), { href: 'tel:' + tel, 'data-event': 'tel_tap_mic_line' }) : el('b', '', pretty(tel)));
        n.appendChild(el('a', '', 'Book', { href: bk ? bk.getAttribute('href') : BOOK[k.brand] || '/book', 'data-event': 'book_tap_mic_line' }));
      },
      rescue: function () {
        var u = el('button', 'tt-b', 'No sound? Tap here', { type: 'button', 'data-event': 'webcall_unmute' });
        u.addEventListener('click', function () { try { if (AC) quiet(AC.resume()); var o = outEl(); o.muted = false; quiet(o.play()); if (client && client.startAudioPlayback) quiet(client.startAudioPlayback()); } catch (e) {} route(); clearBan(); clearTimeout(hearT); hearT = setTimeout(function () { check(k); }, 4000); });
        note([u]);
      }
    };
    talk.addEventListener('click', function () {
      var now = Date.now();
      if (T.state === 'idle') {
        if (now - endAt < REST_MS) return;                 /* the second half of a double tap on End Call or cancel */
        if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) { T.fail = 'mic'; k.banner(MIC_OFF); return; }
        if (S && !S.claim(ME)) { k.say('You are already on a call on this page.'); return; }   /* the Ask box mic holds the floor */
        unlock(); halfRing(); start(k); return;
      }
      if (act !== k) { k.say('You are already on a call on this page.'); return; }
      if (now - pressAt < DOUBLE_MS) return;               /* a double tap */
      reset(k, 'Canceled. Your mic is off.'); log('cancel');
    });
    end.addEventListener('click', function () { if (act === k) reset(k, 'Call ended. Tap to talk again.'); });
    ['pointerenter', 'touchstart', 'focus'].forEach(function (n) { talk.addEventListener(n, function () { quiet(loadSdk()); }, { once: true, passive: true }); });
  }
  function bars() { var b = el('span', 'tt-eq', null, { 'aria-hidden': 'true' }); for (var i = 0; i < 3; i++) b.appendChild(el('i')); return b; }

  /* the same three buttons, made by script (the row under an Ask box reply) */
  var IC = {
    phone: '<svg class="tt-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 16.4v2.8a2 2 0 0 1-2.2 2 18 18 0 0 1-7.8-2.8 17.6 17.6 0 0 1-5.4-5.4A18 18 0 0 1 2.8 5.2 2 2 0 0 1 4.8 3h2.8a2 2 0 0 1 2 1.7c.1.9.3 1.7.6 2.5a2 2 0 0 1-.4 2.100L8.6 10.5a14.4 14.4 0 0 0 5.4 5.4l1.2-1.2a2 2 0 0 1 2.1-.4c.8.3 1.6.5 2.5.6a2 2 0 0 1 1.2 1.5z"/></svg>',
    mic: '<svg class="tt-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/></svg>'
  };
  function make(o) {
    var x = el('div', 'tt ' + (o.cls || ''), null, { 'data-tt': '' });
    if (o.tone) x.setAttribute('data-tone', o.tone);
    x.innerHTML = '<a class="tt-b tt-go" data-tt-call>' + IC.phone + '<span class="tt-w"><b>Call <span data-tt-num></span></b><small data-tt-sub>Dials from your phone.</small></span></a>' +
      '<button type="button" class="tt-b tt-ink" data-tt-talk data-slug="guest">' + IC.mic + '<span class="tt-w"><b data-pwc-text>Push to talk</b><small data-pwc-sub hidden></small></span></button>' +
      '<a class="tt-b tt-book">Book Your Discovery Call</a><p class="tt-say" data-pwc-status aria-live="polite"></p>';
    x.querySelector('[data-tt-call]').setAttribute('href', o.tel); if (!canDial) x.querySelector('[data-tt-sub]').remove();
    x.querySelector('[data-tt-talk]').setAttribute('data-brand', o.brand);
    x.querySelector('.tt-book').setAttribute('href', o.book);
    return x;
  }
  window.callKit = { mount: mount, make: make, canDial: canDial, icons: IC };
  function boot() { Array.prototype.forEach.call(d.querySelectorAll('[data-tt]'), mount); }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', boot); else boot();
  window.addEventListener('pagehide', function () { if (act) reset(act); });
})();
