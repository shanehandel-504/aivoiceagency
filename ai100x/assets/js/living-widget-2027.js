/* living-widget-2027.js · Dec 25 2026 · v11.1 · the living widget, staged on /preview-living-widget/ only.
   Three identical copies: assets/js/, ai100x/assets/js/ and the aichauffeur repo assets/js/. Change all three together.
   Load order: audio-session-2027.js, tap-talk-2027.js, clean-2027.js, the Ask box files, then this file.
   What it adds:
   1. The living icon on the Talk Live capsule. Three timers (5.3s, 7.9s, 11.7s) take turns at six small poses: blink, bounce,
      breath, tilt, glance, and a voice wave while a live talk is on. It rests when the tab is hidden, when the visitor asks for
      less motion, and when they push Pause motion. Only transform and opacity move.
   2. The 380ms press on Talk Live: 65ms down 3px, 115ms of light from the finger, 200ms to settle. A short buzz on Android.
      A soft press sound only when the visitor turned Sound cues on.
   3. The tour pill above the box you type in ("Play · How this page works"), the explainer slot in the offer band, and the
      recorded call players a studio master can replace. All of them play through the one session owner, so plays are counted
      only when sound is really heard, and nothing plays while a live talk is on.
   4. One nudge a tab, after 45 seconds of a still, visible page. It never opens the mic: only a tap on Talk Live does.
   5. The thinking pill and ONE phone plan card. Each step follows a real event on the page. The avatar slot stays empty.
   6. Keep Your Phone Plan: a dark one-thumb card. The plan and its download need no sign-up. Two separate yes boxes, both empty
      at the start, each with its own receipt (the words shown and the time). Nothing is ever shown as sent or delivered.
   A cold page is silent: this file asks for no microphone and no call. tel: links are never touched here. */
(function () {
  'use strict';
  var d = document, w = window, S = w.avaSession;
  if (!S || w.__lw) return;
  var root = d.documentElement, brand = root.getAttribute('data-brand') || 'ava'; if (!/^(ava|aic|ai100x)$/.test(brand)) brand = 'ava';
  var B = {
    ava: { name: 'AI Voice Agency', who: 'AVA', vcf: '/assets/vcf/ai-voice-agency.vcf', site: 'aivoiceagency.ai', pol: ['/terms', '/privacy', '/sms-policy'] },
    aic: { name: 'AI Chauffeur', who: 'AI Chauffeur', vcf: '/assets/vcf/ai-chauffeur.vcf', site: 'aichauffeur.ai', pol: ['/terms', '/privacy', '/sms-policy'] },
    ai100x: { name: 'AI100X', who: 'AI100X', vcf: '/assets/vcf/ai100x.vcf', site: 'ai100x.ai', pol: ['/terms', '/privacy', '/sms-policy'] }
  }[brand];
  var HOME = /(^|\.)aichauffeur\.ai$/.test(location.hostname) ? 'https://aivoiceagency.ai' : '';   /* the one plan endpoint lives on the parent site */
  var mq = w.matchMedia ? w.matchMedia('(prefers-reduced-motion:reduce)') : { matches: false };
  var L = w.__lw = { log: [] };
  var AA = !!d.getElementById('aa-hero');   /* the big AVA character is staged on this page (ava-home-2027.js) */
  function note(n) { L.log.push(n); if (L.log.length > 120) L.log.shift(); }
  function keep(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function tab(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } }
  function el(tag, cls, text, attrs) {
    var n = d.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text;
    if (attrs) for (var k in attrs) n.setAttribute(k, attrs[k]);
    for (var i = 4; i < arguments.length; i++) if (arguments[i]) n.appendChild(arguments[i]);
    return n;
  }
  function btn(cls, ev, text, attrs) { var b = el('button', cls, text, attrs); b.type = 'button'; if (ev) b.setAttribute('data-event', ev); return b; }
  function each(list, f) { Array.prototype.forEach.call(list, f); }
  function mmss(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  var PLAY = '<svg class="i-pl" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3.5v13l11-6.5z"/></svg>', PAUSE = '<svg class="i-pa" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3.5h3.6v13H5zM11.4 3.5H15v13h-3.6z"/></svg>';

  /* ================= 1. the living icon ================= */
  var paused = keep('lw-still') === '1', sound = keep('lw-sound') === '1', icons = [], uid = 0, main = null;
  function still() { return paused || mq.matches || d.hidden; }
  function icon(small) {
    var g = 'lwg' + (++uid), s = el('span', 'lw-icon' + (small ? ' is-s' : ''), null, { 'aria-hidden': 'true' });
    s.innerHTML = '<svg viewBox="0 0 52 56" focusable="false"><defs>' +
      '<radialGradient id="' + g + 'a" cx="36%" cy="26%" r="80%"><stop offset="0" style="stop-color:var(--lw-hi)"/><stop offset=".48" style="stop-color:var(--lw-a)"/><stop offset="1" style="stop-color:var(--lw-lo)"/></radialGradient>' +
      '<linearGradient id="' + g + 'b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--lw-face-hi)"/><stop offset="1" style="stop-color:var(--lw-face)"/></linearGradient></defs>' +
      '<ellipse class="lw-sh" cx="26" cy="52.4" rx="15" ry="2.8" fill="#000"/>' +
      '<g class="lw-bd">' +
      '<circle cx="26" cy="5" r="3.1" fill="url(#' + g + 'a)"/><rect x="25.1" y="7" width="1.8" height="4" style="fill:var(--lw-lo)"/>' +
      '<path d="M26 9.500c11.4 0 20 8.300 20 19.400S37.400 49 26 49 6 40 6 28.900 14.600 9.500 26 9.500z" fill="url(#' + g + 'a)"/>' +
      '<path d="M7.600 35.500c3.200 7.400 10 11.400 18.400 11.400s15.200-4 18.400-11.400C42.600 44 35.400 49 26 49S9.400 44 7.600 35.500z" fill="#000" opacity=".24"/>' +
      '<rect x="11.500" y="18.500" width="29" height="20" rx="10" fill="url(#' + g + 'b)" stroke="#000" stroke-opacity=".28" stroke-width="1"/>' +
      '<g class="lw-eyes"><rect class="lw-e" x="18.300" y="23.500" width="4.600" height="8.200" rx="2.300" style="fill:var(--lw-eye)"/><rect class="lw-e" x="29.100" y="23.500" width="4.600" height="8.200" rx="2.300" style="fill:var(--lw-eye)"/></g>' +
      '<rect class="lw-mo" x="23.400" y="33.800" width="5.200" height="1.700" rx=".85" style="fill:var(--lw-eye)"/>' +
      '<g class="lw-wv" style="fill:var(--lw-eye)"><rect x="19.600" y="32.400" width="2" height="4.400" rx="1"/><rect x="23.200" y="32.400" width="2" height="4.400" rx="1"/><rect x="26.800" y="32.400" width="2" height="4.400" rx="1"/><rect x="30.400" y="32.400" width="2" height="4.400" rx="1"/></g>' +
      '<ellipse cx="17.500" cy="15" rx="7" ry="3.200" fill="#fff" opacity=".46" transform="rotate(-26 17.500 15)"/>' +
      '<path d="M44.200 23.500c2.200 6.600.9 14-3.800 19" fill="none" stroke="#fff" stroke-opacity=".34" stroke-width="1.600" stroke-linecap="round"/>' +
      '</g></svg>';
    icons.push(s); if (S.mode() === 'live') s.setAttribute('data-live', 'true');
    return s;
  }
  function pose(p, ms) {
    if (!main || still() || main.hasAttribute('data-pose')) return false;
    main.setAttribute('data-pose', p); note('pose:' + p);
    main.__t = setTimeout(function () { main.removeAttribute('data-pose'); }, ms);
    return true;
  }
  /* the eyes look toward the card the visitor is using */
  function lookAt() {
    if (!main) return null;
    var list = [d.querySelector('.lw-dock'), d.querySelector('.future-band .fc'), d.querySelector('.cp[data-call]')], vh = w.innerHeight, hit = null;
    list.some(function (x) { if (!x) return false; var r = x.getBoundingClientRect(); if (r.bottom > 0 && r.top < vh) { hit = r; return true; } return false; });
    return hit;
  }
  function glance() {
    var r = lookAt(); if (!r || still() || main.hasAttribute('data-pose')) return;
    var m = main.getBoundingClientRect(), dx = r.left + r.width / 2 - (m.left + m.width / 2), dy = r.top + r.height / 2 - (m.top + m.height / 2), n = Math.sqrt(dx * dx + dy * dy) || 1;
    main.style.setProperty('--gx', (dx / n * 2.2).toFixed(2) + 'px'); main.style.setProperty('--gy', (dy / n * 1.6).toFixed(2) + 'px');
    main.setAttribute('data-pose', 'glance'); note('pose:glance');
    main.__t = setTimeout(function () { main.style.removeProperty('--gx'); main.style.removeProperty('--gy'); main.removeAttribute('data-pose'); }, 1300);
  }
  var clocks = [], turnB = 0, turnC = 0;
  function rest() { clocks.forEach(clearInterval); clocks = []; }
  function wake() {
    rest(); if (!main || still() || AA) return;   /* one living character a page: where the big AVA is staged, this icon stays still */
    clocks.push(setInterval(function () { pose('blink', 340); }, 5300));
    clocks.push(setInterval(function () { if (turnB++ % 2) pose('breath', 1520); else pose('bounce', 640); }, 7900));
    clocks.push(setInterval(function () { if (turnC++ % 2) glance(); else pose('tilt', 1120); }, 11700));
  }
  d.addEventListener('visibilitychange', wake);
  if (mq.addEventListener) mq.addEventListener('change', wake);
  function setStill(on) { paused = !!on; keep('lw-still', paused ? '1' : '0'); root.classList.toggle('lw-still', paused); wake(); }
  root.classList.toggle('lw-still', paused);
  w.addEventListener('ava-session:mode', function (e) {
    var live = e.detail && e.detail.mode === 'live';
    icons.forEach(function (i) { if (live) i.setAttribute('data-live', 'true'); else { i.removeAttribute('data-live'); i.removeAttribute('data-voice'); } });
  });
  w.addEventListener('ava-session:voice', function (e) { var t = !!(e.detail && e.detail.talking) && !still(); icons.forEach(function (i) { if (t) i.setAttribute('data-voice', 'true'); else i.removeAttribute('data-voice'); }); });

  /* ================= 2. the seat, the capsule and the 380ms press ================= */
  var talk = d.querySelector('[data-tt-talk]'), perch = null, me = null, vap = null, menu = null, ac = null;
  function cue() {
    if (!sound) return;
    try {
      var C = w.AudioContext || w.webkitAudioContext; if (!C) return; ac = ac || new C();
      var o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
      o.type = 'sine'; o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(780, t + 0.07);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.12); note('cue');
    } catch (e) {}
  }
  function sw(label, on, ev, flip) {
    var b = btn('lw-sw', ev, null, { role: 'switch', 'aria-checked': on ? 'true' : 'false' }); b.appendChild(el('span', '', label)); b.appendChild(el('i'));
    b.addEventListener('click', function () { var v = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', v ? 'true' : 'false'); flip(v); });
    return b;
  }
  function shutMenu(back) { if (!menu) return; menu.remove(); menu = null; me.setAttribute('aria-expanded', 'false'); if (back) me.focus({ preventScroll: true }); }
  function openMenu() {
    if (menu) { shutMenu(true); return; }
    shutNudge();
    menu = el('div', 'lw-menu lw-x', null, { role: 'group', 'aria-label': 'Motion and sound' });
    menu.appendChild(sw('Pause motion', paused, 'lw_pause_motion', setStill));
    menu.appendChild(sw('Sound cues on', sound, 'lw_sound_cues', function (v) { sound = v; keep('lw-sound', v ? '1' : '0'); if (v) cue(); }));
    perch.appendChild(menu); me.setAttribute('aria-expanded', 'true'); menu.firstChild.focus({ preventScroll: true });
  }
  /* a page with no Talk Live button in its hero keeps Pause motion as one quiet switch at the end of the footer (Dec 26 2026) */
  if (!talk) {
    var spot = d.querySelector('footer [data-lw-pause]');   /* the four-row footer names its own spot, beside the policy links */
    var fw = spot || d.querySelector('footer .wrap') || d.querySelector('footer');
    if (fw) { var pm = sw('Pause motion', paused, 'lw_pause_motion', setStill); pm.classList.add('lw-fsw');
      if (spot) { pm.classList.add('lw-x'); pm.setAttribute('data-nosnippet', ''); spot.appendChild(pm); }
      else fw.appendChild(el('p', 'lw-fp lw-x', null, { 'data-nosnippet': '' }, pm)); }
  }
  if (talk) {
    var seat = el('div', 'lw-seat lw-x', null, { 'data-nosnippet': '' }); talk.parentNode.insertBefore(seat, talk); seat.appendChild(talk);
    main = icon(false);
    me = btn('lw-me', 'lw_icon_menu', null, { 'aria-haspopup': 'true', 'aria-expanded': 'false', 'aria-label': B.who + ' companion. Motion and sound settings.' }); me.appendChild(main);
    vap = el('span', 'lw-vap', null, { 'aria-hidden': 'true' }, el('i'), el('i'), el('i'));
    perch = el('div', 'lw-perch', null, {}, me, vap); seat.insertBefore(perch, talk);
    me.addEventListener('click', openMenu);
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (menu) shutMenu(true); else if (bubble) shutNudge(true); } });
    d.addEventListener('pointerdown', function (e) { if (menu && !perch.contains(e.target)) shutMenu(false); }, true);

    talk.classList.add('lw-cap');
    var burst = el('span', 'lw-burst', null, { 'aria-hidden': 'true' }); talk.insertBefore(burst, talk.firstChild);
    var px = null, py = null;
    talk.addEventListener('pointerdown', function (e) { px = e.clientX; py = e.clientY; });
    /* runs first on the tap, before the call logic: the press only shows when this tap can start a talk */
    talk.addEventListener('click', function () {
      if (S.mode() !== 'idle') { px = py = null; return; }
      var r = talk.getBoundingClientRect(), x = px == null ? r.width / 2 : px - r.left, y = py == null ? r.height / 2 : py - r.top; px = py = null;
      var far = Math.max(x, r.width - x), tall = Math.max(y, r.height - y);
      talk.style.setProperty('--bx', x.toFixed(1) + 'px'); talk.style.setProperty('--by', y.toFixed(1) + 'px');
      talk.style.setProperty('--bd', (Math.sqrt(far * far + tall * tall) * 2.5).toFixed(0) + 'px');   /* the light dies out at 80 percent of the disc: it still reaches the far corner */
      note('burst:' + Math.round(x) + ',' + Math.round(y)); S.count('talk_live_press');
      if (!mq.matches) { talk.classList.remove('is-burst'); void talk.offsetWidth; talk.classList.add('is-burst'); setTimeout(function () { talk.classList.remove('is-burst'); }, 400); }
      try { if (navigator.vibrate) navigator.vibrate([18, 25, 35]); } catch (e) {}
      cue(); shutNudge(false); shutMenu(false);
    }, true);
    wake();
  }

  /* ================= 3. the tour pill, the explainer slot, the practice players ================= */
  function readCall(title) {
    var first = String(title || '').trim().split(/\s+/)[0].toLowerCase(), hit = null; if (!first) return false;
    each(d.querySelectorAll('.tm-drawer'), function (x) { var h = x.querySelector('h3'); if (!hit && h && h.textContent.trim().toLowerCase().indexOf(first) === 0) hit = x; });
    if (!hit) return false;
    var det = hit.closest('details'); if (det) det.open = true;
    hit.scrollIntoView({ block: 'start', behavior: mq.matches ? 'auto' : 'smooth' }); return true;
  }
  function target(k) {
    if (k === 'type') return d.querySelector('.future-band .fc-ta');
    if (k === 'chat') return d.querySelector('.aa-rimbar') || d.querySelector('.future-band [data-aa-go] .aa-pill') || d.querySelector('[data-aa-go] .aa-pill') || target('talk');
    if (k === 'talk') return d.querySelector('.future-band .lv-act[data-event=talk_live_future_btn]:not([hidden])') || d.querySelector('.future-band .fc-mic:not([hidden])') || talk;
    return null;
  }
  function flash(n) { if (!n || mq.matches) return; var c = n === talk ? 'is-ready' : 'lw-hi-once'; n.classList.remove(c); void n.offsetWidth; n.classList.add(c); setTimeout(function () { n.classList.remove(c); }, 420); }
  (function tour() {
    /* Dec 26 2026: a page with a hero hook gets one slim row there (the play pill and a closed Read the words toggle).
       Its room is kept by the hook, so nothing moves when the row lands. A page with no hook keeps the pill in its Ask box. */
    var hook = d.querySelector('[data-lw-tour]'), ta = d.querySelector('.future-band .fc-form .fc-ta'); if (!hook && !ta) return;
    var LBL = hook ? 'Hear how this page works' : 'Play \u00b7 How this page works';
    S.slot(brand, 'tour').then(function (slot) {
      if (!slot) return;
      var a = S.clip(slot), row = el('div', 'lw-tour lw-x' + (hook ? ' is-hero' : ''), null, { 'data-nosnippet': '' });
      var play = btn('lw-tb', 'tour_play'); play.innerHTML = PLAY + '<span></span>'; play.lastChild.textContent = LBL;
      var st = el('span', 'lw-ts', '', { role: 'status' }), rp = btn('lw-tb', 'tour_replay', 'Replay'), again = btn('lw-tb is-fill', 'audio_play_retry', 'Try Play again'), read = btn('lw-tb' + (hook ? ' lw-tr' : ''), 'audio_read_transcript', hook ? 'Read the words' : 'Read transcript', hook ? { 'aria-expanded': 'false' } : null);
      var tag = el('p', 'lw-tg', ''), tx = el('p', 'lw-tx', ''), lit = null, on = false;
      /* Dec 27 2026: the guide may carry one silent "Example" note and one question (the sound list: note, ask). The question
         shows when the guide has played to its end. A tap hands it to the Let's Chat box as words the visitor can change. */
      var askB = btn('lw-tb lw-ask', 'ask_suggest'); askB.hidden = true;
      askB.addEventListener('click', function () { S.ask(slot.ask, slot.key); });
      rp.hidden = again.hidden = tx.hidden = true; read.hidden = !hook;
      var len = el('span', 'lw-tl', slot.len ? mmss(slot.len) : '', { 'aria-hidden': 'true' });
      a.addEventListener('loadedmetadata', function () { if (slot.master && isFinite(a.duration) && a.duration > 0) len.textContent = mmss(a.duration); });
      row.appendChild(play); row.appendChild(len); if (hook) row.appendChild(read); row.appendChild(st); row.appendChild(rp); row.appendChild(again); if (!hook) row.appendChild(read); row.appendChild(tag); row.appendChild(askB); row.appendChild(tx); row.appendChild(a);
      if (hook) hook.appendChild(row); else ta.parentNode.insertBefore(row, ta);
      function said() { return slot.words || slot.cues.map(function (c) { return c.say; }).join(' '); }
      function unlit() { if (lit) { lit.classList.remove('lw-hi'); lit = null; } }
      function word(t) { if (st.textContent !== t) st.textContent = t; }
      function fail() { on = false; unlit(); word(''); st.classList.remove('is-ready'); play.hidden = true; rp.hidden = true; again.hidden = false; read.hidden = false; tag.textContent = 'The sound did not start.'; }
      function go(fromStart) {
        again.hidden = true; if (!hook) read.hidden = tx.hidden = true; st.classList.remove('is-ready');
        if (fromStart) { try { a.currentTime = slot.start || 0; } catch (e) {} }
        S.play(a, { name: 'tour_playing',
          onPlaying: function () { on = true; play.hidden = false; rp.hidden = true; play.lastChild.textContent = 'Pause'; tag.textContent = slot.note || slot.tag; },
          onFailed: fail, onBusy: function (line) { word(line + '.'); } });
      }
      play.addEventListener('click', function () { if (on && !a.paused) { a.pause(); return; } go(a.ended); });
      rp.addEventListener('click', function () { go(true); });
      again.addEventListener('click', function () { go(true); });
      read.addEventListener('click', function () {
        if (hook) { var show = tx.hidden; tx.hidden = !show; if (show) tx.textContent = said(); read.setAttribute('aria-expanded', show ? 'true' : 'false'); return; }
        tx.hidden = false; tx.textContent = said(); read.hidden = true;
      });
      a.addEventListener('timeupdate', function () {
        if (!on || a.paused) return;
        var t = a.currentTime - (slot.start || 0), c = null; slot.cues.forEach(function (x) { if (t >= x.at && t < x.to) c = x; });
        if (!c) return; word(c.say);
        var n = target(c.target); if (n !== lit) { unlit(); if (n) { n.classList.add('lw-hi'); lit = n; } }
      });
      a.addEventListener('pause', function () { if (!on || a.ended) return; unlit(); play.lastChild.textContent = LBL; word(''); if (S.busy()) word(S.BUSY_LINE + '.'); });
      /* the clip is over: the pill itself turns into the next step. It lights the button once. It never opens the mic. */
      a.addEventListener('ended', function () {
        on = false; unlit(); play.hidden = true; rp.hidden = false; tag.textContent = slot.note || '';
        if (slot.ask && askB.hidden) { askB.textContent = 'You could ask \u00b7 ' + slot.ask; askB.hidden = false; }
        word(slot.master ? "Ready? Tap Let's Chat" : 'Ready? Tap Talk Live'); if (!mq.matches) { st.classList.remove('is-ready'); void st.offsetWidth; st.classList.add('is-ready'); }
        flash(target(slot.master ? 'chat' : 'talk')); note('tour:ready'); S.count('tour_ready');
      });
      w.addEventListener('ava-session:mode', function (e) { if (e.detail && e.detail.mode === 'idle' && st.textContent === S.BUSY_LINE + '.') word(''); });
    });
  })();
  (function flagship() {
    var band = d.querySelector('#start .wrap'), after = band && band.querySelector('.offer'); if (!after) return;
    S.slot(brand, 'flagship').then(function (slot) {
      if (!slot) return;
      var a = S.clip(slot), box = el('div', 'lw-flag lw-x', null, { 'data-nosnippet': '' }), name = slot.master ? slot.title : 'Hear a Recorded Call';
      var b = btn('lw-fb', 'flagship_play', null, { 'aria-pressed': 'false', 'aria-label': 'Play: ' + name }); b.innerHTML = PLAY + PAUSE;
      var line = el('span', '', (slot.tag ? slot.tag + ' \u00b7 ' : '') + mmss(slot.len)), txt = el('div', 'lw-ft', null, {}, el('b', '', name), line);
      var again = btn('lw-tb is-fill', 'audio_play_retry', 'Try Play again'), read = btn('lw-tb', 'audio_read_transcript', 'Read transcript'); again.hidden = read.hidden = true;
      txt.appendChild(again); txt.appendChild(read); box.appendChild(b); box.appendChild(txt); box.appendChild(a);
      after.parentNode.insertBefore(box, after.nextSibling);
      var base = line.textContent;
      function go() {
        again.hidden = read.hidden = true;
        S.play(a, { name: 'flagship_playing', onPlaying: function () { b.setAttribute('aria-pressed', 'true'); line.textContent = base; },
          onFailed: function () { b.setAttribute('aria-pressed', 'false'); line.textContent = 'The sound did not start.'; again.hidden = false; read.hidden = false; },
          onBusy: function (t) { line.textContent = t + '.'; } });
      }
      b.addEventListener('click', function () { if (!a.paused) { a.pause(); return; } go(); });
      again.addEventListener('click', go);
      read.addEventListener('click', function () { if (slot.words) { line.textContent = slot.words; read.hidden = true; } else if (!readCall(slot.title)) { line.textContent = 'The words are in the recorded calls on this page.'; read.hidden = true; } });
      /* moving captions: one sentence at a time, big enough to read at a glance */
      a.addEventListener('timeupdate', function () {
        if (a.paused || !slot.caps.length) return; var t = a.currentTime, c = null;
        slot.caps.forEach(function (x) { if (t >= x.at && t < x.to) c = x; });
        if (c && line.textContent !== c.say) { line.textContent = c.say; line.classList.add('lw-fc'); }
      });
      function rest() { b.setAttribute('aria-pressed', 'false'); if (line.classList.contains('lw-fc')) { line.classList.remove('lw-fc'); line.textContent = base; } }
      a.addEventListener('pause', rest);
      a.addEventListener('ended', rest);
      w.addEventListener('ava-session:mode', function (e) { if (e.detail && e.detail.mode === 'idle') line.textContent = base; });
    });
  })();
  var textLine = '';
  S.brand(brand).then(function (b) {
    if (!b) return; textLine = b.text_line;
    b.practice.forEach(function (p) {                              /* a studio master takes the place of the recorded call it wraps */
      each(d.querySelectorAll('.cp[data-call]'), function (cp) {
        var s = cp.querySelector('source'); if (!s || !cp._load) return;
        if (String(s.getAttribute('src')).replace(/\.(m4a|mp3).*$/, '') === p.wraps) cp._load({ src: p.master.src, len: p.master.len, t: p.master.title });
      });
    });
  });

  /* ================= 4. the 45-second nudge ================= */
  var NUDGE = 45000, last = Date.now(), nudged = tab('lw-nudge') === '1', seen = false, bubble = null, watch = 0, hear = null;
  function shutNudge(back) { if (!bubble) return; var had = bubble.contains(d.activeElement); bubble.remove(); bubble = null; if (hear) { try { hear.pause(); } catch (e) {} } if (vap) vap.classList.remove('is-on'); if (back && had && me) me.focus({ preventScroll: true }); }
  function quietPage() {
    var f = d.activeElement;
    if (S.busy() || S.playing()) return false;
    if (f && /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName)) return false;
    if (d.querySelector('dialog[open],main details[open],.lv-gift:not([hidden]),.lw-menu,.lw-dock,.xq-a:not([hidden]),.lw-ask:not([hidden]),.aa-chat:not([hidden])')) return false;   /* a question or the chat is up: no nudge */
    return seen;
  }
  function showNudge() {
    bubble = el('div', 'lw-nudge lw-x', null, { role: 'group', 'aria-label': 'A note from ' + B.who, 'data-nosnippet': '' });
    var x = btn('lw-nx', 'nudge_dismiss', '\u00d7', { 'aria-label': 'Close this note' }), go = btn('lw-nb is-go', 'nudge_talk_live'), hm = btn('lw-nb', 'nudge_hear_me', 'Hear me'), tip = el('p', 'lw-nt', '');
    go.appendChild(el('span', '', 'Talk Live')); go.appendChild(el('small', '', 'Uses your mic'));
    bubble.appendChild(el('p', '', 'Psst\u2026 want to map your phones? I can talk live right now.', { role: 'status' }));
    bubble.appendChild(el('div', 'lw-nr', null, {}, go, hm)); bubble.appendChild(tip); bubble.appendChild(x);
    perch.appendChild(bubble); note('nudge:shown'); S.count('nudge_shown');
    S.slot(brand, 'nudge').then(function (slot) { if (!slot) { hm.hidden = true; hm.style.display = 'none'; } });   /* no sound in the list: no Hear me button (Dec 27 2026) */
    x.addEventListener('click', function () { shutNudge(true); });
    go.addEventListener('click', function () { shutNudge(false); talk.focus({ preventScroll: true }); talk.click(); });   /* the same deliberate tap as the capsule itself */
    function say(auto) {
      S.slot(brand, 'nudge').then(function (slot) {
        if (!slot || !bubble) return; if (!hear) { hear = S.clip(slot); perch.appendChild(hear); }
        try { hear.currentTime = slot.start || 0; } catch (e) {}
        S.play(hear, { name: 'nudge_heard', onPlaying: function () { tip.textContent = slot.tag; }, onFailed: function () { if (!auto) { tip.textContent = 'The sound did not start. Tap Hear me again.'; } }, onBusy: function (t) { tip.textContent = t + '.'; } });
      });
    }
    hm.addEventListener('click', function () { say(false); });
    if (sound) say(true);                                         /* only for a visitor who turned Sound cues on */
  }
  function puff() {
    nudged = true; tab('lw-nudge', '1'); clearInterval(watch);
    if (still()) { showNudge(); return; }
    clearTimeout(main.__t); main.setAttribute('data-pose', 'pucker'); note('pose:pucker');         /* 0 to 90ms: lean and pucker */
    setTimeout(function () { vap.classList.add('is-on'); }, 90);                                   /* 90 to 200ms: three dots rise */
    setTimeout(function () { main.removeAttribute('data-pose'); showNudge(); }, 200);              /* 200 to 380ms: the bubble */
  }
  if (talk && perch && !nudged && !AA) {   /* the big AVA brings the one 45-second note on its own */
    ['scroll', 'keydown', 'pointerdown', 'input', 'touchstart', 'wheel'].forEach(function (n) { w.addEventListener(n, function () { last = Date.now(); }, { passive: true, capture: true }); });
    d.addEventListener('visibilitychange', function () { last = Date.now(); });
    if ('IntersectionObserver' in w) new IntersectionObserver(function (es) { seen = es[es.length - 1].isIntersecting; }, { threshold: 0.6 }).observe(talk); else seen = true;
    watch = setInterval(function () { if (d.hidden) { last = Date.now(); return; } if (Date.now() - last >= NUDGE && quietPage()) puff(); }, 1000);
  }

  /* ================= 5. the thinking pill, the avatar slot, ONE phone plan card ================= */
  var STEPS = ['Listening', 'Checking your hours & rules', 'Mapping your call flow', 'Updating that branch', 'Ready for your review'];
  var ROWS = [
    { k: 'routine', label: 'Routine calls', opts: brand === 'aic' ? ['AI Chauffeur quotes your rate sheet and books the trip.', 'AI Chauffeur takes a message and texts your team.'] : brand === 'ai100x' ? ['Your phone room answers and books the visit at the right location.', 'Your phone room takes a message and texts that location.'] : ['AVA answers and books the visit on your calendar.', 'AVA takes a message and texts your team.'] },
    { k: 'urgent', label: 'Urgent calls \u00b7 Live Transfer', opts: brand === 'aic' ? ['Live Transfer to your dispatcher.', 'Live Transfer to the owner.', 'Live Transfer to the on-call manager.'] : ['Live Transfer to the owner.', 'Live Transfer to the on-call person.', 'Live Transfer to the office manager.'] },
    { k: 'second', label: 'Second question', opts: brand === 'aic' ? ['Your dispatcher gets it by text right after the call.', 'The owner gets it by text right after the call.', 'Your team inbox gets it by email.'] : ['The office manager gets it by text right after the call.', 'The owner gets it by text right after the call.', 'Your team inbox gets it by email.'] }
  ];
  var pick = [0, 0, 0], past = [], at = -1, dock = null, thinkB = null, lis = [], card = null, heard = false, asks = 0, editing = false, cardSeen = null;
  L.step = function () { return at; }; L.plan = function () { return planRows(); };
  function planRows() { return ROWS.map(function (r, i) { return [r.label, r.opts[pick[i]]]; }); }
  function step(i) {
    if (!dock || i === at) return; at = i; thinkB.textContent = STEPS[i]; lis.forEach(function (li, k) { li.classList.toggle('is-done', k <= i); });
    note('step:' + i); S.count('think_step_' + (i + 1));
  }
  function mountDock(where) {
    if (!dock) {
      thinkB = el('b', '', ''); var ol = el('ol', '', null, { 'aria-hidden': 'true' }); STEPS.forEach(function () { var li = el('li'); lis.push(li); ol.appendChild(li); });
      var slot = el('div', '', null, { id: 'ava-stage2-avatar-dock', 'data-stage2': 'live-sales-avatar-slot', 'aria-hidden': 'true' });
      dock = el('section', 'lw-dock lw-x', null, { 'aria-label': 'Your phone plan', 'data-nosnippet': '' },
        el('div', 'lw-dh', null, {}, icon(true), el('p', 'lw-think', null, { role: 'status' }, thinkB, ol), slot));
    }
    var hook = d.querySelector('[data-lw-plan-hook]');             /* a page can say where its plan card goes */
    if (hook) { if (dock.parentNode !== hook) hook.appendChild(dock); shutNudge(false); return true; }
    var host = where === 'ask' ? d.querySelector('.future-band .fc') : (talk && (talk.closest('.cap') || talk.closest('.tt')));
    if (!host) host = d.querySelector('.future-band .fc') || (talk && talk.closest('.tt')); if (!host) return false;
    if (dock.previousElementSibling !== host) host.parentNode.insertBefore(dock, host.nextSibling);
    shutNudge(false); return true;
  }
  function paintCard() {
    if (!dock) return;
    if (!card) {
      card = el('div', 'lw-plan'); dock.appendChild(card);
      if ('IntersectionObserver' in w) { cardSeen = new IntersectionObserver(function (es) { if (es[es.length - 1].isIntersecting && at === 2 && !editing) step(4); }, { threshold: 0.5 }); cardSeen.observe(card); }
    }
    card.textContent = '';
    card.appendChild(el('h3', '', 'Your Custom Phone Plan'));
    card.appendChild(el('p', 'lw-pn', editing ? 'Pick what fits. Then push Done.' : 'A starter plan. Push Edit to make it yours.'));
    var dl = el('dl'), sels = [];
    ROWS.forEach(function (r, i) {
      var dd = el('dd', '', editing ? null : r.opts[pick[i]]);
      if (editing) { var s = el('select', '', null, { 'aria-label': r.label }); r.opts.forEach(function (o, k) { var op = el('option', '', o, { value: String(k) }); if (k === pick[i]) op.selected = true; s.appendChild(op); }); dd.appendChild(s); sels.push(s); }
      dl.appendChild(el('div', '', null, {}, el('dt', '', r.label), dd));
    });
    card.appendChild(dl);
    var edit = btn('lw-pb', editing ? 'plan_edit_done' : 'plan_edit', editing ? 'Done' : 'Edit'), undo = btn('lw-pb', 'plan_undo', 'Undo'), dn = btn('lw-pb is-wide', 'plan_download', 'Download Plan'), kp = btn('lw-pb is-wide is-go', 'plan_keep_open', 'Keep Your Phone Plan');
    var book = el('a', 'lw-pb is-wide', 'Book Your Discovery Call', { href: '/book?brand=' + brand, 'data-event': 'book_click_plan_card' });
    undo.disabled = !past.length || editing;
    var acts = el('div', 'lw-pa', null, {}, edit, undo, dn, kp, book); card.appendChild(acts);
    /* Start My Setup Now: shown only when the server says checkout is open. The card is paid on the payment company's own page. */
    payOpen().then(function (o) {
      if (!o || !o.checkout || !acts.isConnected || editing) return;
      var pay = btn('lw-pb is-wide', 'setup_checkout_open', 'Start My Setup Now ($497/mo + talk time)'), tip = el('p', 'lw-pn', o.checkout_mode === 'test' ? 'Test mode. No charge is made.' : 'Opens a secure payment page in a new tab.');
      acts.appendChild(pay); card.appendChild(tip);
      pay.addEventListener('click', function () {
        if (pay.disabled) return; pay.disabled = true;
        var tabw = null; try { tabw = w.open('about:blank', '_blank'); } catch (e) {}     /* a new tab, so a live talk on this page keeps going */
        fetch(HOME + '/api/plan', { method: 'POST', cache: 'no-store', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'checkout', brand: brand, page: location.pathname, call_id: S.callId || '' }) })
          .then(function (r) { return r.json().catch(function () { return {}; }); })
          .then(function (j) {
            pay.disabled = false;
            if (j && j.ok && /^https:\/\/checkout\./.test(String(j.url))) { note('checkout:' + j.checkout_mode); S.count('setup_checkout_' + j.checkout_mode); if (tabw) { try { tabw.opener = null; } catch (e) {} tabw.location.replace(j.url); } else location.href = j.url; tip.textContent = 'Your payment page is open in a new tab. We confirm by email once it clears.'; }
            else { if (tabw) tabw.close(); tip.textContent = (j && j.error) || 'Checkout is not open right now. Book your Discovery Call.'; }
          }, function () { pay.disabled = false; if (tabw) tabw.close(); tip.textContent = 'Checkout is not open right now. Book your Discovery Call.'; });
      });
    });
    edit.addEventListener('click', function () {
      if (!editing) { editing = true; step(3); paintCard(); card.querySelector('select').focus({ preventScroll: true }); return; }   /* the visitor is changing a branch */
      var next = sels.map(function (s) { return Number(s.value) || 0; }), changed = next.some(function (v, i) { return v !== pick[i]; });
      if (changed) { past.push(pick.slice()); pick = next; }
      editing = false; paintCard(); step(4); card.querySelector('[data-event=plan_edit]').focus({ preventScroll: true });        /* the change is on the card */
    });
    undo.addEventListener('click', function () { if (!past.length) return; pick = past.pop(); step(3); paintCard(); step(4); card.querySelector('[data-event=plan_edit]').focus({ preventScroll: true }); });
    dn.addEventListener('click', function () { download(dn); });
    kp.addEventListener('click', function () { openSheet(kp); });
  }
  var payAsk = null;
  function payOpen() { if (!payAsk) payAsk = fetch(HOME + '/api/plan?checkout=1', { credentials: 'omit', cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); return payAsk; }
  /* a live talk: the pill follows the call itself */
  w.addEventListener('ava-session:mode', function (e) {
    var m = e.detail && e.detail.mode;
    if (m === 'live') { heard = false; if (mountDock(e.detail.who === 'ask-box' ? 'ask' : 'hero')) { at = -1; step(0); } }
  });
  w.addEventListener('ava-session:voice', function (e) {
    if (!dock || S.mode() !== 'live' || editing) return;
    if (e.detail.talking) { if (at < 1) step(1); }                           /* it is answering from the business details */
    else if (at === 1 && !heard) { heard = true; step(2); paintCard(); }      /* its first answer is done: the plan goes on the card */
  });
  /* a typed chat, from the second question on */
  d.addEventListener('askband:sent', function () { asks++; if (asks < 2 || S.mode() === 'live' || editing) return; if (mountDock('ask')) { at = -1; step(1); } });
  d.addEventListener('askband:answered', function () { if (!dock || asks < 2 || S.mode() === 'live' || editing || at !== 1) return; step(2); paintCard(); });

  w.addEventListener('ava-session:state', function (e) {
    if (!card || !e.detail || e.detail.key !== 'consent_submitted' || !e.detail.value) return;
    var n = card.querySelector('.lw-pn'); if (n) n.textContent = 'Your follow-up choice is saved with this plan.';
  });

  /* ================= 6. Download Plan and Keep Your Phone Plan ================= */
  function pdf(title, lines) {
    function esc(s) { return String(s).replace(/[\u2018\u2019]/g, "'").replace(/[\u00b7\u2014\u2013]/g, '-').replace(/\u2026/g, '...').replace(/[^\x20-\x7E]/g, '').replace(/([\\()])/g, '\\$1'); }
    var y = 730, body = 'BT /F2 22 Tf 56 ' + y + ' Td (' + esc(title) + ') Tj ET\n';
    lines.forEach(function (l) {
      var words = String(l.t).split(' '), row = '', rows = [];
      words.forEach(function (x) { if ((row + ' ' + x).length > 78) { rows.push(row); row = x; } else row = row ? row + ' ' + x : x; }); rows.push(row);
      y -= l.b ? 30 : 18;
      rows.forEach(function (r, i) { if (i) y -= 16; body += 'BT /' + (l.b ? 'F2' : 'F1') + ' 12 Tf 56 ' + y + ' Td (' + esc(r) + ') Tj ET\n'; });
    });
    var objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>',
      '<< /Length ' + body.length + ' >>\nstream\n' + body + 'endstream', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'];
    var out = '%PDF-1.4\n', off = [];
    objs.forEach(function (o, i) { off.push(out.length); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
    var x = out.length; out += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n';
    off.forEach(function (n) { out += ('0000000000' + n).slice(-10) + ' 00000 n \n'; });
    return out + 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + x + '\n%%EOF\n';
  }
  L.pdf = function () { return planPdf(); };
  function planPdf() {
    var lines = []; planRows().forEach(function (r) { lines.push({ t: r[0], b: 1 }); lines.push({ t: r[1] }); });
    lines.push({ t: 'Next step', b: 1 }); lines.push({ t: 'Book Your Discovery Call at ' + B.site + '/book' }); lines.push({ t: 'A starter plan from ' + B.name + '. We build and manage the real one with you.' });
    return pdf('My Custom Phone Plan', lines);
  }
  function download(b) {
    try {
      var url = URL.createObjectURL(new Blob([planPdf()], { type: 'application/pdf' })), a = el('a', '', null, { href: url, download: 'my-phone-plan.pdf' });
      d.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      note('download'); S.count('plan_download'); if (b) { var t = b.textContent; b.textContent = 'Plan Downloaded'; setTimeout(function () { b.textContent = t; }, 2200); }
    } catch (e) { if (b) b.textContent = 'Could not make the file'; }
  }
  var SMS_WORDS = 'Yes, text me my phone plan and setup follow-ups from ' + B.name + ' at this number. Msg frequency varies. Msg & data rates may apply. Reply STOP to opt out, HELP for help.';
  var MAIL_WORDS = 'Yes, email me my phone plan and setup ideas from ' + B.name + '. Unsubscribe anytime.';
  var receipts = { sms: { on: false, text: '', at: '' }, email_ok: { on: false, text: '', at: '' } };
  L.receipts = function () { return JSON.parse(JSON.stringify(receipts)); };
  function sheet(asPage, texting) {
    var n = 'lws' + (++uid), box = el(asPage ? 'section' : 'dialog', 'lw-sheet lw-x' + (asPage ? ' is-page' : ''), null, { 'aria-labelledby': n + 'h', 'data-nosnippet': '' }), inn = el('div', 'lw-sin');
    var x = asPage ? null : btn('lw-sx', 'plan_keep_close', '\u00d7', { 'aria-label': 'Close' });
    inn.appendChild(el('div', 'lw-sh1', null, {}, icon(true), el('h2', '', 'Keep Your Phone Plan', { id: n + 'h' }), x));
    var sum = el('ol', 'lw-sum'); planRows().forEach(function (r) { var li = el('li'); li.appendChild(el('b', '', r[0])); li.appendChild(d.createTextNode(r[1])); sum.appendChild(li); });
    inn.appendChild(sum);
    var dn = btn('lw-pb', 'plan_download_sheet', 'Download Plan'); dn.addEventListener('click', function () { download(dn); }); inn.appendChild(dn);
    inn.appendChild(el('p', '', 'Your plan is yours to keep. No sign-up needed to see it or download it.'));
    var form = el('form', 'lw-sa', null, { novalidate: '' });
    function field(id, label, type, auto, mode) {
      var i = el('input', '', null, { id: n + id, name: id, type: type, autocomplete: auto, maxlength: id === 'first' ? '40' : '120' }); if (mode) i.setAttribute('inputmode', mode);
      var err = el('span', 'lw-err', '', { id: n + id + 'e', role: 'alert' }); i.setAttribute('aria-describedby', n + id + 'e');
      var wrap = el('div', 'lw-f', null, {}, el('label', '', label, { 'for': n + id }), i, err); return { wrap: wrap, i: i, err: err };
    }
    var first = field('first', 'First name', 'text', 'given-name'), mail = field('email', 'Email', 'email', 'email', 'email'), cell = field('phone', 'Mobile number', 'tel', 'tel', 'tel');
    var real = '';                                                    /* the mobile number is held here and shown masked when the field is not in use */
    function digits(v) { v = String(v).replace(/\D/g, ''); return v.length === 11 && v[0] === '1' ? v.slice(1) : v; }
    cell.i.addEventListener('focus', function () { if (real) cell.i.value = '(' + real.slice(0, 3) + ') ' + real.slice(3, 6) + '-' + real.slice(6); });
    cell.i.addEventListener('blur', function () { var v = digits(cell.i.value); if (v.length === 10) { real = v; cell.i.value = '(\u2022\u2022\u2022) \u2022\u2022\u2022-' + v.slice(6); } else real = ''; });
    cell.wrap.hidden = !texting;
    function check(key, head, words) {
      var c = el('input', '', null, { type: 'checkbox', name: key, id: n + key }), lab = el('label', 'lw-ck', null, { 'for': n + key }, c, el('span', '', null, {}, el('b', '', head), d.createTextNode(words)));
      c.checked = false;
      c.addEventListener('change', function () {
        receipts[key] = c.checked ? { on: true, text: words, at: new Date().toISOString() } : { on: false, text: '', at: '' };
        note('consent:' + key + ':' + (c.checked ? 'on' : 'off'));
        if (key === 'sms') { cell.wrap.hidden = !c.checked && !texting; }
      });
      return { lab: lab, c: c };
    }
    var cs = check('sms', 'SMS Follow-Up', SMS_WORDS), ce = check('email_ok', 'Email Follow-Up', MAIL_WORDS);
    receipts = { sms: { on: false, text: '', at: '' }, email_ok: { on: false, text: '', at: '' } };
    var legal = el('p', 'lw-lg'); [['Terms', B.pol[0]], ['Privacy', B.pol[1]], ['SMS Policy', B.pol[2]]].forEach(function (p) { legal.appendChild(el('a', '', p[0], { href: p[1], target: '_blank', rel: 'noopener' })); });
    var hp = el('input', 'lw-hp', null, { type: 'text', name: 'website', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true' });
    var send = el('button', 'lw-pb is-go', 'Keep My Phone Plan', { type: 'submit', 'data-event': 'plan_keep_submit' }), msg = el('p', 'lw-msg', '', { role: 'status' });
    form.appendChild(el('h3', '', 'Want follow-ups? Your choice.')); form.appendChild(first.wrap); form.appendChild(mail.wrap); form.appendChild(cs.lab); form.appendChild(cell.wrap); form.appendChild(ce.lab);
    form.appendChild(legal); form.appendChild(hp); form.appendChild(send); form.appendChild(msg);
    inn.appendChild(form);
    /* contact and message: one tap each, no hops through other apps */
    var acts = el('div', 'lw-sa');
    acts.appendChild(el('a', 'lw-pb', 'Save ' + B.who + ' Contact', { href: B.vcf, download: B.vcf.split('/').pop(), type: 'text/vcard', 'data-event': 'contact_save' }));
    if (textLine) {
      var body = 'Send my custom phone plan', cp = btn('lw-pb', 'message_copy', 'Copy the Message');
      acts.appendChild(el('a', 'lw-pb', 'Open Messages', { href: 'sms:' + textLine + '?&body=' + encodeURIComponent(body), 'data-event': 'message_open' }));
      cp.addEventListener('click', function () {
        var done = function () { cp.textContent = 'Message Copied'; setTimeout(function () { cp.textContent = 'Copy the Message'; }, 2200); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(body).then(done, function () { cp.textContent = body; }); else cp.textContent = body;
      });
      acts.appendChild(cp);
    }
    inn.appendChild(acts); box.appendChild(inn);
    function err(f, t) { f.err.textContent = t || ''; if (t) f.i.setAttribute('aria-invalid', 'true'); else f.i.removeAttribute('aria-invalid'); }
    form.addEventListener('submit', function (e) {
      e.preventDefault(); if (send.disabled) return;
      var v = { first: first.i.value.trim(), email: mail.i.value.trim(), phone: real || digits(cell.i.value) }, bad = null;
      err(first); err(mail); err(cell); msg.textContent = '';
      if (!v.first) { err(first, 'Add your first name.'); bad = bad || first.i; }
      if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email)) { err(mail, 'Check the email.'); bad = bad || mail.i; }
      if (ce.c.checked && !v.email) { err(mail, 'Add your email.'); bad = bad || mail.i; }
      if (cs.c.checked && v.phone.length !== 10) { err(cell, 'Add your mobile number for texts.'); bad = bad || cell.i; }
      if (!cs.c.checked && !ce.c.checked) { msg.textContent = 'Check a box so we know how to reach you. Or just download your plan.'; bad = bad || cs.c; }
      if (bad) { bad.focus(); return; }
      send.disabled = true; msg.textContent = 'One moment.';
      fetch(HOME + '/api/plan', { method: 'POST', cache: 'no-store', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'phone-plan', brand: brand, first: v.first, email: v.email, phone: cs.c.checked ? v.phone : '', plan: planRows(), sms: receipts.sms, email_ok: receipts.email_ok, page: location.pathname, call_id: S.callId || '', website: hp.value }) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (o) {
          send.disabled = false;
          if (!o.ok || !o.j.ok) { var es = o.j.errors || {}; err(first, es.first); err(mail, es.email); err(cell, es.phone); msg.textContent = es.consent || o.j.error || 'That did not go through. Please try again.'; return; }
          note('keep:' + o.j.mode); S.count('plan_keep_' + o.j.mode);
          /* the page and a live talk on it both learn this the moment the server says yes */
          S.note('consent_submitted', true); S.note('consent_channels', { sms: !!o.j.consent_sms, email: !!o.j.consent_email });
          /* "queued" only when the server really handed it on. Never "sent" and never "delivered": this page has no receipt for either. */
          msg.textContent = o.j.queued ? (o.j.consent_email ? 'Confirmed \u00b7 Plan queued to your inbox' : 'Confirmed \u00b7 Plan request queued') : 'Confirmed \u00b7 Your plan is on this page. Download it now.';
        }, function () { send.disabled = false; msg.textContent = 'That did not go through. Please try again.'; });
    });
    return { box: box, x: x };
  }
  var open = null;
  function openSheet(from) {
    if (open) return;
    var s = sheet(false, false); open = s.box; d.body.appendChild(s.box);
    function shut() { if (!open) return; if (s.box.open && s.box.close) s.box.close(); s.box.remove(); open = null; if (from && from.isConnected) from.focus({ preventScroll: true }); }
    s.x.addEventListener('click', shut);
    s.box.addEventListener('cancel', function (e) { e.preventDefault(); shut(); });
    s.box.addEventListener('click', function (e) { if (e.target === s.box) shut(); });
    if (s.box.showModal) s.box.showModal(); else s.box.setAttribute('open', '');
    note('sheet:open'); S.count('plan_keep_open');
  }
  /* the same card as a page: the link in a text message opens it. The address holds one opaque token and nothing about the person. */
  var page = d.querySelector('[data-lw-plan-page]');
  if (page) {
    var draw = function () { page.textContent = ''; page.appendChild(sheet(true, true).box); };
    var tok = ''; try { tok = new URLSearchParams(location.search).get('ctx') || ''; } catch (e) {}
    draw();
    if (/^[A-Za-z0-9._~-]{16,900}$/.test(tok)) fetch(HOME + '/api/callback?ctx=' + encodeURIComponent(tok), { credentials: 'omit', cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { var c = j && j.ctx && j.ctx.selected_chip; if (c === 'message') { pick[0] = 1; draw(); } note('ctx:' + (j && j.ok ? 'ok' : 'none')); }, function () {});
  }
})();
