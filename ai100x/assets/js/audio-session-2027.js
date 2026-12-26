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
   No keys, no numbers and no call requests live in this file. */
(function () {
  'use strict';
  if (window.avaSession) return;
  var d = document, mode = 'idle', owner = null, man = null;
  var MAN = '/assets/audio/audio-widget-manifest.json?v=lw1';
  var BUSY_LINE = 'Finish talking to play this recording';

  function count(n) {
    S.log.push(n); if (S.log.length > 80) S.log.shift();
    try { if (window.gtag) window.gtag('event', n, { page: location.pathname }); if (window.va) window.va('event', { name: n }); } catch (e) {}
  }
  function tell(type, detail) { try { window.dispatchEvent(new CustomEvent('ava-session:' + type, { detail: detail || {} })); } catch (e) {} }
  /* recordings only: a live talk plays a stream, and its own hidden player is marked data-pwc-out */
  function clips() { return Array.prototype.filter.call(d.querySelectorAll('audio,video'), function (m) { return !m.srcObject && !m.hasAttribute('data-pwc-out'); }); }
  function pauseClips(but) { clips().forEach(function (m) { if (m !== but && !m.paused) { try { m.pause(); } catch (e) {} } }); }

  var S = window.avaSession = {
    log: [], BUSY_LINE: BUSY_LINE,
    mode: function () { return mode; },                       /* idle · mic · connecting · live */
    busy: function () { return mode !== 'idle'; },
    playing: function () { return clips().some(function (m) { return !m.paused && !m.ended; }); },
    pauseClips: pauseClips, count: count,

    /* A Talk Live button calls this inside the tap. false: a talk is already on its way, so the tap starts nothing new. */
    claim: function (who) {
      if (mode !== 'idle') return false;
      owner = who; pauseClips(); mode = 'mic'; tell('mode', { mode: mode, who: who && who.who });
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
      if (!man) man = fetch(MAN, { credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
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
        return { key: key, title: String((ms ? '' : x.title) || s.title || ''), tag: ms ? '' : String(x.tag || ''), src: String(x.src), len: ms ? Number(ms.len) : (end ? end - start : Number(x.len) || 0),
          start: start, end: end, cues: Array.isArray(s.cues) ? s.cues : [], practice: null, words: String((ms ? ms.words : x.words) || s.words || ''), master: !!ms };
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
})();
