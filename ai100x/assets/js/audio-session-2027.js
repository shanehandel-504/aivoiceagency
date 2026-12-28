/* audio-session-2027.js · ONE owner for sound and the microphone on a page (Dec 25 2026, v11.1).
   Three identical copies: assets/js/, ai100x/assets/js/ and the aichauffeur repo assets/js/. Change all three together.
   Load it BEFORE tap-talk-2027.js, clean-2027.js, the Ask box files and living-widget-2027.js. Each of those works without it too.
   What it holds:
   1. A cold page is silent. This file plays nothing, asks for no microphone and asks for no call by itself.
   2. Honest play counts. A tap sends audio_play_requested. audio_playing is sent only after play() comes back AND the sound is
      really moving (a "playing" event, or the clock passed where it started). One count per recording. A try that fails sends
      audio_play_failed, and the next try on that recording can still count.
   3. One voice at a time. Every Talk Live button asks here first. The tap pauses any recording on the spot. While a live talk is on,
      a recording does not start: the player shows "Finish talking to play this recording".
   4. The sound list: assets/audio/audio-widget-manifest.json. A slot plays its studio master when the list names one, and a
      recording we already have until then. tel: links never come through here: a phone call is not a browser talk.
   5. Studio masters move Chirp without Web Audio. The sound list holds a level track for each master (one number every 50 ms,
      measured from the studio file). While a master plays, that track drives AVAPuff.voice(). When the clip says "Let's Chat",
      Chirp points once and the button gets one ring. Pause, seek, end or error set the level back to 0. No recording is ever
      wired into an AudioContext here: that froze iPhone Safari before.
   6. One owner for the whole page and for every tab of the same site (Dec 27 2026). Every recording that starts pauses the one
      before it, whoever made the player: a player in the page, or one a script made with new Audio() and never put in the page.
      A tab that starts a recording tells the site's other open tabs, and they pause theirs. A tab that holds a live talk answers
      "talk", so no other tab plays over it. Nothing here reaches another site.
   7. One question after a clip. A clip may carry a silent "Example" note and one question. ask() stops every recording and hands
      the question to the page's chat box as words the visitor can change. It sends nothing and asks for no microphone.
   No keys, no numbers and no call requests live in this file. */
(function () {
  'use strict';
  if (window.avaSession) return;
  var d = document, mode = 'idle', owner = null, man = null;
  var MAN = '/assets/audio/audio-widget-manifest.json?v=lw3';
  var BUSY_LINE = 'Finish talking to play this recording';

  function count(n) {
    S.log.push(n); if (S.log.length > 80) S.log.shift();
    try { if (window.gtag) window.gtag('event', n, { page: location.pathname }); if (window.va) window.va('event', { name: n }); } catch (e) {}
  }
  function tell(type, detail) { try { window.dispatchEvent(new CustomEvent('ava-session:' + type, { detail: detail || {} })); } catch (e) {} }
  /* recordings only: a live talk plays a stream, and its own hidden player is marked data-pwc-out */
  var loose = [];                                             /* players a script made and never put in the page */
  function clips() {
    var all = Array.prototype.slice.call(d.querySelectorAll('audio,video')).concat(loose.filter(function (m) { return !m.isConnected; }));
    return all.filter(function (m) { return !m.srcObject && !m.hasAttribute('data-pwc-out'); });
  }
  /* the other open tabs of this same site: one short word each way, never a recording, a name or a number */
  var bc = null, TAB = Math.random().toString(36).slice(2), mine = 0;   /* mine: when this tab last started a recording */
  function say(t) { if (bc) { try { bc.postMessage({ t: t, id: TAB, at: mine }); } catch (e) {} } }
  function tune() {
    if (bc || typeof BroadcastChannel !== 'function') return;
    try {
      bc = new BroadcastChannel('ava-audio-owner');
      bc.onmessage = function (e) {
        var m = e.data || {}; if (!m.t || m.id === TAB) return;
        if (m.t === 'play') {
          if (mode !== 'idle') say('talk');                                     /* a talk here keeps the floor: the other tab pauses again */
          else if (!(m.at < mine || (m.at === mine && m.id < TAB))) pauseClips();   /* two tabs start in the same instant: the later one keeps playing, never neither */
        }
        else if (m.t === 'talk') pauseClips();
      };
    } catch (e) { bc = null; }
  }
  function pauseClips(but) { clips().forEach(function (m) { if (m !== but && !m.paused) { try { m.pause(); } catch (e) {} } }); }

  var S = window.avaSession = {
    log: [], BUSY_LINE: BUSY_LINE,
    mode: function () { return mode; },                       /* idle · mic · connecting · live */
    busy: function () { return mode !== 'idle'; },
    playing: function () { return clips().some(function (m) { return !m.paused && !m.ended; }); },
    pauseClips: pauseClips, count: count,
    /* every recording on the page stops where it is. Nothing is rewound and nothing starts. */
    stopAll: function () { pauseClips(); },
    /* A finished clip can offer one question. The tap stops every recording and hands the words to the page's chat box as a
       suggestion the visitor can change. Nothing is sent and no microphone is asked for. true: a chat box took it. */
    ask: function (q, from) {
      q = String(q || '').replace(/\s+/g, ' ').trim().slice(0, 160); if (!q) return false;
      pauseClips();
      var det = { q: q, from: String(from || '').slice(0, 60), taken: false };
      count('ask_suggested'); tell('ask', det);
      return det.taken;
    },

    /* A Talk Live button calls this inside the tap. false: a talk is already on its way, so the tap starts nothing new. */
    claim: function (who) {
      if (mode !== 'idle') return false;
      owner = who; pauseClips(); say('talk'); mode = 'mic'; tell('mode', { mode: mode, who: who && who.who });
      return true;
    },
    /* only the button that holds the floor can move it: mic · connecting · live · idle */
    set: function (who, m) {
      if (owner !== who || mode === m) return;
      mode = m; if (m === 'idle') { owner = null; S.callId = ''; }
      tell('mode', { mode: m, who: who && who.who });
    },
    voice: function (who, talking) { if (owner === who) tell('voice', { talking: !!talking }); },
    /* the live talk's own id, set by the button that holds the floor. It is passed along with a plan request, never shown. */
    callId: '',
    call: function (who, id) { if (owner === who && /^[A-Za-z0-9_-]{8,80}$/.test(String(id || ''))) S.callId = String(id); },
    /* small facts the page and the live talk share, such as consent_submitted. Every change is told to the page. */
    state: {},
    note: function (k, v) { S.state[k] = v; tell('state', { key: k, value: v }); },

    /* Start one recording, and count it only when it is really heard.
       o = { name, onPlaying(), onFailed(why), onBusy(line) }. Returns false when a live talk holds the floor. */
    play: function (a, o) {
      o = o || {};
      if (mode !== 'idle') { if (o.onBusy) o.onBusy(BUSY_LINE); return false; }
      pauseClips(a);
      var t = a.__try = {}, t0 = a.currentTime || 0, back = false, moving = false, done = false, wait = 0;
      var last = a.querySelector ? a.querySelector('source:last-of-type') : null;
      count('audio_play_requested');
      function off() {
        clearTimeout(wait); a.removeEventListener('playing', onPlaying); a.removeEventListener('timeupdate', onTime); a.removeEventListener('error', onErr);
        if (last) last.removeEventListener('error', onErr);
      }
      function good() {
        if (done || t !== a.__try || !back || !moving) return;
        done = true; off();
        if (!a.__counted) { a.__counted = 1; count('audio_playing'); if (o.name) count(o.name); }
        if (o.onPlaying) o.onPlaying();
      }
      function bad(why) {
        if (done || t !== a.__try) return;
        done = true; off(); try { a.pause(); } catch (e) {}
        count('audio_play_failed');
        if (o.onFailed) o.onFailed(why || 'error');
      }
      function onPlaying() { moving = true; good(); }
      function onTime() { if ((a.currentTime || 0) > t0) { moving = true; good(); } }
      function onErr() { bad('error'); }
      a.addEventListener('playing', onPlaying); a.addEventListener('timeupdate', onTime); a.addEventListener('error', onErr);
      if (last) last.addEventListener('error', onErr);
      wait = setTimeout(function () { bad('timeout'); }, 10000);
      var p;
      try { p = a.play(); } catch (e) { bad('blocked'); return true; }
      if (p && p.then) p.then(function () { back = true; if (!a.paused && (a.currentTime || 0) > t0) moving = true; good(); }, function () { bad('blocked'); });
      else { back = true; good(); }
      return true;
    },
    /* a new sound went into this player: its next real play counts again */
    fresh: function (a) { if (a) { a.__counted = 0; a.__try = null; } },

    /* ---------- the sound list ---------- */
    manifest: function () {
      if (!man) man = fetch(MAN, { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
      return man;
    },
    /* One slot, ready to play: the studio master when the list names one, the recording we already have until then.
       -> { key, title, tag, src, len, start, end, cues, words, master } or null */
    slot: function (brand, key) {
      return S.manifest().then(function (m) {
        var b = m && m.brands && m.brands[brand], s = b && b[key]; if (!s) return null;
        var ms = s.master && OWN.test(String(s.master.src || '')) && Number(s.master.len) > 0 ? s.master : null, x = ms || s.interim;
        if (!x || !OWN.test(String(x.src || ''))) return null;
        var start = ms ? 0 : Math.max(0, Number(x.start) || 0), end = ms ? 0 : Math.max(0, Number(x.end) || 0);
        return { key: key, title: String((ms ? ms.title : x.title) || s.title || ''), tag: String((ms ? ms.tag : x.tag) || ''), src: String(x.src), len: ms ? Number(ms.len) : (end ? end - start : Number(x.len) || 0),
          start: start, end: end, cues: Array.isArray(s.cues) ? s.cues : [], practice: null, words: String((ms ? ms.words : x.words) || s.words || ''), master: !!ms,
          caps: ms && Array.isArray(ms.caps) ? ms.caps : [], note: line((ms && ms.note) || s.note), ask: line((ms && ms.ask) || s.ask) };
      });
    },
    /* the page's recorded call players a studio master can replace, and this brand's public text line (null until Shane names one) */
    brand: function (brand) {
      return S.manifest().then(function (m) {
        var b = m && m.brands && m.brands[brand]; if (!b) return null;
        return { text_line: /^\+1\d{10}$/.test(String(b.text_line || '')) ? String(b.text_line) : '',
          practice: (Array.isArray(b.practice) ? b.practice : []).filter(function (p) { return p && OWN.test(String(p.wraps || '')) && p.master && OWN.test(String(p.master.src || '')) && Number(p.master.len) > 0 && p.master.title; }) };
      });
    },
    /* an <audio> for a slot. It loads nothing until play. A piece of a longer recording stops at its end mark. */
    clip: function (slot) {
      var a = d.createElement('audio'); a.preload = 'none'; a.setAttribute('playsinline', ''); a.setAttribute('data-slot', slot.key);
      [['.m4a', 'audio/mp4'], ['.mp3', 'audio/mpeg']].forEach(function (x) { var s = d.createElement('source'); s.src = slot.src + x[0] + '?v=' + (slot.master ? 'm1' : 'v5'); s.type = x[1]; a.appendChild(s); });
      a.style.cssText = 'position:absolute;width:1px;height:1px;opacity:0;pointer-events:none';
      if (slot.start) a.addEventListener('loadedmetadata', function () { try { if (a.currentTime < slot.start) a.currentTime = slot.start; } catch (e) {} });
      if (slot.end) a.addEventListener('timeupdate', function () {
        if (a.currentTime >= slot.end && !a.paused) { a.pause(); try { a.currentTime = slot.start || 0; } catch (e) {} a.dispatchEvent(new Event('ended')); }
      });
      return a;
    }
  };
  /* only our own recordings: /audio/calls/<name> or /assets/audio/masters/<name>, no dots, no other site */
  var OWN = /^\/(?:audio\/calls|assets\/audio\/masters)\/[a-z0-9][a-z0-9-]{1,80}$/;
  S.OWN = OWN;
  function line(t) { return String(t || '').replace(/\s+/g, ' ').trim().slice(0, 160); }

  /* ---------- 5. the level bridge: a playing studio master moves Chirp ---------- */
  var MASTER = /\/assets\/audio\/masters\/([a-z0-9][a-z0-9-]{1,80})\.(m4a|mp3)(?:\?|$)/, live = null, tick = 0;
  var raf = window.requestAnimationFrame || function (f) { return setTimeout(f, 50); }, caf = window.cancelAnimationFrame || clearTimeout;
  function level(v) {
    S.level = window.__avaClipLv = v;
    try { if (window.AVAPuff && window.AVAPuff.voice) window.AVAPuff.voice(v); } catch (e) {}
  }
  function hush(a) {
    if (a && (!live || live.a !== a)) return;
    caf(tick); tick = 0; live = null; level(0);
  }
  function step() {
    tick = 0; if (!live) return;
    var a = live.a; if (a.paused || a.ended || a.seeking) { hush(); return; }
    var ms = a.currentTime * 1000 - live.off, i = Math.floor(ms / 50), e = live.e, k;
    level(i >= 0 && i < e.length ? e[i] / 100 : 0);
    for (k = 0; k < live.c.length; k++) {
      if (ms < live.c[k]) live.hit[k] = 0;                                   /* played again from before the cue */
      else if (!live.hit[k] && ms < live.c[k] + 900) {
        live.hit[k] = 1; count('lets_chat_cue');
        try { if (window.AVAPuff && window.AVAPuff.mood) window.AVAPuff.mood('big', 900); } catch (x) {}   /* Chirp points at the button, once */
        tell('cue', { name: live.name, at: live.c[k] });
      }
    }
    tick = raf(step);
  }
  function wake(a) {
    var m = MASTER.exec(String(a.currentSrc || '')); if (!m) return;
    pauseClips(a);                                                           /* one player at a time, whoever started it */
    S.manifest().then(function (list) {
      var t = list && list.levels && list.levels[m[1]];
      if (!t || !Array.isArray(t.e) || a.paused || a.ended) return;
      caf(tick); live = { a: a, name: m[1], e: t.e, c: Array.isArray(t.c) ? t.c : [], hit: [], off: m[2] === 'mp3' ? 23 : 0 };
      (live.c || []).forEach(function (c, k) { live.hit[k] = a.currentTime * 1000 - live.off > c + 900 ? 1 : 0; });
      tick = raf(step);
    });
  }
  function isClip(n) { return n && n.tagName === 'AUDIO' && !n.srcObject && !n.hasAttribute('data-pwc-out'); }
  /* a plain player on the page (the words block has some) keeps the same two rules: never over a live talk, one at a time */
  function started(a) {
    if (mode !== 'idle') { try { a.pause(); } catch (x) {} return; }
    if (a.paused) return;                                                    /* paused again before its start was heard here: it is not a start, so nothing is told */
    var t = a.__avaT || 0, now = Date.now(); a.__avaT = 0;
    mine = now - t < 1500 ? t : now;                                         /* the start is the moment play() was asked, when a script asked */
    pauseClips(a); say('play');
  }
  d.addEventListener('play', function (e) { if (isClip(e.target)) started(e.target); }, true);
  /* a player a script made with new Audio() is not in the page, so the listener above never hears it. It is taken in at its
     first play and then keeps the same two rules. The browser's own play() runs exactly as before. */
  function adopt(a) {
    if (!a || a.__avaOwn || a.isConnected || a.tagName !== 'AUDIO') return;
    a.__avaOwn = 1; if (loose.length >= 24) loose.shift(); loose.push(a);
    a.addEventListener('play', function () { if (!a.isConnected && isClip(a)) started(a); });
  }
  try {
    var MP = window.HTMLMediaElement && window.HTMLMediaElement.prototype, play0 = MP && MP.play;
    if (play0 && !MP.__avaWrap) {
      MP.__avaWrap = 1;
      MP.play = function () {
        /* the start is stamped here, before the browser's own play event: late news of an older start in another tab then
           cannot pause a recording that was just asked for */
        try { adopt(this); if (this.paused && isClip(this) && mode === 'idle') { this.__avaT = Date.now(); mine = this.__avaT; } } catch (e) {}
        return play0.apply(this, arguments);
      };
    }
  } catch (e) {}
  /* the line to the other tabs is closed when the page is put away, so the browser can keep the page for the Back button */
  tune();
  window.addEventListener('pagehide', function () { if (bc) { try { bc.close(); } catch (e) {} bc = null; } });
  window.addEventListener('pageshow', function (e) { if (e.persisted) tune(); });
  d.addEventListener('playing', function (e) { if (isClip(e.target)) wake(e.target); }, true);
  d.addEventListener('seeked', function (e) { if (isClip(e.target) && !e.target.paused && (!live || live.a !== e.target)) wake(e.target); }, true);
  ['pause', 'seeking', 'ended', 'error', 'emptied', 'abort'].forEach(function (n) { d.addEventListener(n, function (e) { if (isClip(e.target)) hush(e.target); }, true); });
  d.addEventListener('visibilitychange', function () { if (live && !d.hidden && !tick) tick = raf(step); });
  S.level = 0;
})();
