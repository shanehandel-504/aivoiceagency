/* ava-awakens-2027.js · Dec 26 2026 · AVA Awakens v3: four character shapes, six color states, real talk, one traveling AVA.
   Staged for the hidden /preview-ava-awakens/ page only. No live page loads this file until Shane types GO.
   Pairs with assets/css/ava-awakens-2027.css.

   var k = AvaAwakens.dock(el, { brand: 'ava', shape: 'fox', mode: 'A' });     AVA on top of the Let's Chat pill, the typing bar and the chat
   k.open()  k.close()  k.send('a question')  k.move('peek' | 'hop' | 'kaboom' | 'parkour' | 'somersault' | 'steps' | 'upset' | 'nudge' | 'typing' | 'voice' | 'fail')
   k.setBrand('aic')  k.setShape('flick')  k.setMode('B')  k.setRoll(false)  k.spot(el)  k.travel()  k.tour(el, data)

   var c = AvaAwakens.character(span, { shape: 'comet' });      the character alone
   c.look(x, y)  c.lookAt(el)  c.blink()  c.wink()              eyes: x and y run from -1 to 1
   c.kaboom()  c.hop()  c.peek()  c.toss('thumb')  c.stepBack()  c.recover()  c.state('speaking', read)  c.core('curious', 3000)

   Every move follows a real event on the page: a tap, a key press, a question that was sent, an answer that came back.
   A step pill is shown only while that step is really happening. Answers come from /api/ask, the same service as every Ask box.
   AVA cheers only for a checked answer or a checked plan (hasVerifiedAnswer, hasVerifiedPlan). A failed or late reply never cheers.
   Six color states flow through the core, the eyes and the ears, crest, tail or fins: calm, curious, working, listening and speaking,
   the burst, and concerned. Each one also shows as words and an icon, so color is never the only sign.
   Talk instead is the page's own mic-first talk button (tap-talk-2027.js): nothing touches the mic, asks for a call or makes a sound
   before that tap. The listening glow follows the real mic and the speaking wave follows the real voice. Typing works the whole time.
   Only transform and opacity move. One reaction at a time. Everything holds still with "reduce motion" or Pause Motion. */
(function (w, d) {
  'use strict';
  if (w.AvaAwakens) return;
  var mq = w.matchMedia ? w.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var paused = false;
  function still() { return mq.matches || paused; }
  var raf = w.requestAnimationFrame ? w.requestAnimationFrame.bind(w) : function (f) { return setTimeout(function () { f(Date.now()); }, 33); };
  var caf = w.cancelAnimationFrame ? w.cancelAnimationFrame.bind(w) : clearTimeout;
  var n = 0, all = [];
  var SPRING = 'cubic-bezier(.34,1.56,.64,1)', OUT = 'cubic-bezier(.2,.8,.3,1)', FALL = 'cubic-bezier(.55,0,.9,.45)';
  var ONCE = ['is-blink', 'is-wink', 'is-happy', 'is-smile', 'is-worry', 'is-bright', 'is-boom', 'is-breath', 'is-rock', 'is-nod', 'is-press', 'is-throw', 'is-bounce', 'is-lean', 'is-behind',
    'p-perk', 'p-tuck', 'p-wag', 'p-wave', 'p-point', 'p-trail', 'p-shrug'];
  var POSE = ['p-droop', 'is-frown', 'is-back'];
  var CORE = { idle: 'calm', draft: 'draft', working: 'think', listening: 'listen', speaking: 'speak' };
  var GAZE = { working: [-.5, -.85], listening: [0, .1], speaking: [0, 0], idle: [0, 0], draft: [0, 0] };

  /* ================= the four shapes (each one is our own drawing) ================= */
  var SHAPES = {
    fox: { name: 'Sonic-Fox', tag: 'Acoustic Wave-Ears', spec: 17,
      body: 'M58 27c5-2 9-1 13 2 17 12 34 27 34 47 0 19-20 32-45 32S15 95 15 76c0-20 18-36 34-45 3-2 6-3 9-4z',
      eyes: [44, 71, 7, 10, 76, 71, 7, 10], mouth: [60, 91],
      parts: [
        { c: 'aa-ear aa-ear-l', o: [38, 46], ink: ['M26 54c-7-10-10-22-9-32l14 0c6 4 13 10 18 16z'], lit: ['M27 42c-3-5-4-10-4-15l7 0c4 3 8 6 11 10z'], eq: [[17.6, 15, 3.6, 7], [22.2, 10, 3.6, 12], [26.8, 15, 3.6, 7]] },
        { c: 'aa-ear aa-ear-r', o: [82, 46], ink: ['M94 54c7-10 10-22 9-32l-14 0c-6 4-13 10-18 16z'], lit: ['M93 42c3-5 4-10 4-15l-7 0c-4 3-8 6-11 10z'], eq: [[98.8, 15, 3.6, 7], [94.2, 10, 3.6, 12], [89.6, 15, 3.6, 7]] }
      ] },
    flick: { name: 'AVA Flick', tag: 'Sound-Crest', spec: 10,
      body: 'M50 27C75 20 104 38 106 66c2 24-18 42-47 42C31 108 13 92 14 68 15 50 28 33 50 27z',
      eyes: [44, 67, 8, 11, 76, 59, 6, 8.5], mouth: [61, 86],
      parts: [
        { c: 'aa-crest', o: [54, 31], ink: ['M66 30C56 17 40 9 18 10c9 6 14 13 16 24 8-4 20-6 32-4z'], lit: ['M56 26c-8-7-17-11-27-12 6 5 9 10 11 16 5-2 10-3 16-4z'], wave: ['M12 20c-3 5-4 10-3 16', 'M5 17c-4 7-5 14-4 22'] }
      ] },
    comet: { name: 'AVA Comet', tag: 'Kinetic Tail', spec: 21,
      body: 'M60 40c27-2 47 10 48 31s-19 36-48 36S13 91 12 71c-1-20 21-29 48-31z',
      eyes: [44, 70, 7, 9.5, 76, 69, 7, 9.5], mouth: [60, 88],
      parts: [
        { c: 'aa-tail', o: [21, 85], ink: ['M22 76C9 77 0 86 3 97c3 10 15 12 21 4-6 2-11-2-10-8 1-5 5-8 10-9z'] }
      ] },
    wink: { name: 'AVA Wink', tag: 'Dual Side-Fins', spec: 13,
      body: 'M54 30c9-1 17 0 24 3l6 6 6-3c11 8 17 19 16 32-1 24-19 40-47 40C31 108 13 92 13 68 13 46 31 32 54 30z',
      eyes: [45, 66, 7, 10, 75, 64, 7, 10], mouth: [60, 87],
      parts: [
        { c: 'aa-fin aa-fin-l', o: [19, 65], ink: ['M20 60C9 55 1 60 0 69c6 5 14 4 21-3z'], wave: ['M14 62c-5-1-8 1-10 5'] },
        { c: 'aa-fin aa-fin-r', o: [101, 65], ink: ['M100 60c11-5 19 0 20 9-6 5-14 4-21-3z'], wave: ['M106 62c5-1 8 1 10 5'] }
      ] }
  };
  var ORDER = ['fox', 'flick', 'comet', 'wink'], ALIAS = { chirp: 'fox' };
  function norm(k) { k = ALIAS[k] || k; return SHAPES[k] ? k : 'fox'; }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function stop(at, v, more) { return '<stop offset="' + at + '" style="stop-color:var(' + v + ')' + (more || '') + '"/>'; }
  function paths(list, cls) { return (list || []).map(function (p, i) { return '<path class="' + cls + (i ? ' aa-w2' : '') + '" d="' + p + '"/>'; }).join(''); }
  function bars(list) { return (list || []).map(function (b) { return '<rect class="aa-eq" x="' + b[0] + '" y="' + b[1] + '" width="' + b[2] + '" height="' + b[3] + '" rx="1.8"/>'; }).join(''); }
  function rad(id, a, b) { return '<radialGradient id="' + id + '" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="' + a + '"/><stop offset=".42" stop-color="' + b + '"/><stop offset="1" stop-color="' + b + '" stop-opacity="0"/></radialGradient>'; }
  function art(id, key) {
    var S = SHAPES[key], e = S.eyes, m = S.mouth;
    function eye(side, x, y, rx, ry) {
      return '<g class="aa-eye ' + side + '"><ellipse class="aa-open" cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '"/>' +
        '<path class="aa-arc" d="M' + (x - rx - .5) + ' ' + (y + 4) + 'Q' + x + ' ' + (y - 8) + ' ' + (x + rx + .5) + ' ' + (y + 4) + '"/></g>';
    }
    return '<defs><radialGradient id="' + id + 'a" cx=".34" cy=".24" r=".92"><stop offset="0" stop-color="#5E677C"/><stop offset=".5" stop-color="#222632"/><stop offset="1" stop-color="#07080B"/></radialGradient>' +
      '<radialGradient id="' + id + 'b" cx=".5" cy=".5" r=".5">' + stop(0, '--aa-hi') + stop(.42, '--aa-c') + stop(1, '--aa-c', ';stop-opacity:0') + '</radialGradient>' +
      /* the state colors: silver-cyan mist, crisp cyan, indigo to violet, aqua teal, cool slate. The brand color is the ember. */
      rad(id + 'm', '#E3F6FA', '#9FD8E6') + rad(id + 'y', '#E0FBFF', '#22D3EE') + rad(id + 'l', '#CCFBF1', '#2DD4BF') + rad(id + 's', '#C5CEDA', '#6F86A8') +
      '<linearGradient id="' + id + 't" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#4F46E5"/><stop offset=".55" stop-color="#8B5CF6"/><stop offset=".86" stop-color="#C084FC" stop-opacity=".7"/><stop offset="1" stop-color="#C084FC" stop-opacity="0"/></linearGradient>' +
      '<clipPath id="' + id + 'c"><path d="' + S.body + '"/></clipPath></defs>' +
      '<g class="aa-tilt">' +
      '<path class="aa-out" d="' + S.body + '" fill="none" stroke-width="3" stroke-linejoin="round"/>' +
      S.parts.map(function (p) { return '<g class="aa-p ' + p.c + '" style="transform-origin:' + p.o[0] + 'px ' + p.o[1] + 'px">' + paths(p.ink, 'aa-ink') + paths(p.lit, 'aa-lit') + bars(p.eq) + paths(p.wave, 'aa-wave') + '</g>'; }).join('') +
      '<path d="' + S.body + '" fill="url(#' + id + 'a)"/>' +
      '<g clip-path="url(#' + id + 'c)"><g class="aa-core">' +
      '<ellipse class="aa-mist" cx="60" cy="78" rx="52" ry="42" fill="url(#' + id + 'm)"/>' +
      '<ellipse class="aa-ember" cx="61" cy="120" rx="54" ry="40" fill="url(#' + id + 'b)"/>' +
      '<ellipse class="aa-k aa-k-cy" cx="61" cy="114" rx="52" ry="46" fill="url(#' + id + 'y)"/>' +
      '<g class="aa-k aa-k-th"><rect class="aa-th" x="4" y="18" width="112" height="104" fill="url(#' + id + 't)"/></g>' +
      '<ellipse class="aa-k aa-k-te" cx="61" cy="104" rx="54" ry="52" fill="url(#' + id + 'l)"/>' +
      '<ellipse class="aa-k aa-k-sl" cx="61" cy="118" rx="54" ry="42" fill="url(#' + id + 's)"/></g>' +
      '<ellipse cx="36" cy="' + (38 + S.spec) + '" rx="27" ry="17" transform="rotate(-32 36 ' + (38 + S.spec) + ')" fill="#fff" fill-opacity=".07"/></g>' +
      '<path class="aa-rim" d="' + S.body + '" fill="none" stroke-width="3" stroke-linejoin="round"/>' +
      '<g class="aa-spec"><g transform="translate(0 ' + S.spec + ')"><path d="M26 44c5-12 14-19 27-21" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="4" stroke-linecap="round"/><circle cx="23.5" cy="54" r="2.3" fill="#fff" fill-opacity=".45"/></g></g>' +
      '<g class="aa-face">' + eye('aa-l', e[0], e[1], e[2], e[3]) + eye('aa-r', e[4], e[5], e[6], e[7]) +
      '<ellipse class="aa-mouth" cx="' + m[0] + '" cy="' + m[1] + '" rx="5.2" ry="3.4"/>' +
      '<path class="aa-smile" d="M' + (m[0] - 8) + ' ' + (m[1] - 3) + 'Q' + m[0] + ' ' + (m[1] + 5.5) + ' ' + (m[0] + 8) + ' ' + (m[1] - 3) + '"/>' +
      '<path class="aa-frown" d="M' + (m[0] - 7) + ' ' + (m[1] + 2.5) + 'Q' + m[0] + ' ' + (m[1] - 4.5) + ' ' + (m[0] + 7) + ' ' + (m[1] + 2.5) + '"/>' +
      '</g></g>';
  }
  /* the same shape in one flat color, for tiny sizes: the box seat, the 64px and 24px checks */
  function glyph(key) {
    var S = SHAPES[norm(key)], e = S.eyes, out = '<svg class="aa-glyph" viewBox="0 0 120 120" focusable="false" aria-hidden="true">';
    S.parts.forEach(function (p) {
      out += (p.ink || []).map(function (q) { return '<path d="' + q + '" fill="currentColor"/>'; }).join('') + (p.wave || []).map(function (q) { return '<path d="' + q + '" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>'; }).join('') +
        (p.eq || []).map(function (b) { return '<rect x="' + (b[0] - .6) + '" y="' + b[1] + '" width="' + (b[2] + 1.2) + '" height="' + (b[3] + 2) + '" rx="2" fill="currentColor"/>'; }).join('');
    });
    return out + '<path d="' + S.body + '" fill="currentColor"/><ellipse class="aa-glyph-eye" cx="' + e[0] + '" cy="' + e[1] + '" rx="' + (e[2] + 1) + '" ry="' + (e[3] + 1) + '"/><ellipse class="aa-glyph-eye" cx="' + e[4] + '" cy="' + e[5] + '" rx="' + (e[6] + 1) + '" ry="' + (e[7] + 1) + '"/></svg>';
  }

  /* a practice rhythm for the owner's test buttons only. A real talk never uses it: with no real sound the level stays at zero. */
  function sim(t) { var s = t / 1000; return clamp((.34 + .66 * clamp(Math.sin(s * 5.1) * .6 + Math.sin(s * 1.7 + 1) * .5 + .45, 0, 1)) * (.45 + .55 * Math.abs(Math.sin(s * 7.3))), 0, 1); }
  /* sound levels from a real stream. Used only after the visitor starts a talk. */
  function fromStream(stream, own) {
    var AC = w.AudioContext || w.webkitAudioContext; if (!(own || AC) || !stream) return null;
    var ctx, an, node, buf;
    try { ctx = own || new AC(); an = ctx.createAnalyser(); an.fftSize = 256; an.smoothingTimeConstant = .6; node = ctx.createMediaStreamSource(stream); node.connect(an); buf = new Uint8Array(an.frequencyBinCount); if (ctx.state === 'suspended') ctx.resume(); } catch (e) { return null; }
    function read() { var s = 0, i; an.getByteFrequencyData(buf); for (i = 2; i < 40; i++) s += buf[i]; return Math.min(1, s / 38 / 140); }
    read.stop = function () { try { node.disconnect(); if (!own) ctx.close(); } catch (e) {} };
    return read;
  }
  /* one light tap you can feel: a short buzz on Android, the switch click on iPhone */
  var sw = null;
  function tick() {
    try { if (navigator.vibrate) navigator.vibrate(18); } catch (e) {}
    try {
      if (!sw) {
        sw = d.createElement('label'); sw.setAttribute('aria-hidden', 'true');
        sw.style.cssText = 'position:fixed;left:-99px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none';
        var i = d.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); i.tabIndex = -1; sw.appendChild(i); d.body.appendChild(sw);
      }
      sw.click();
    } catch (e) {}
  }
  /* one transform for every flight: move, grow from the feet, spin around the middle of the body */
  function T3(x, y, k, r) { return 'translate3d(' + (x || 0).toFixed(1) + 'px,' + (y || 0).toFixed(1) + 'px,0) scale(' + (k == null ? 1 : k) + ') translate3d(0,-50%,0) rotate(' + (r || 0) + 'deg) translate3d(0,50%,0)'; }
  function rect(e) { return e.getBoundingClientRect(); }
  /* the three things AVA can toss, drawn here so every phone shows the same crisp shape */
  var TOSS = {
    thumb: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 10.5h4V21h-4z"/><path d="M6.5 10.5 10.8 3c1.8.1 3 1.4 3 3.200v3.300h5.300c1.500 0 2.600 1.400 2.300 2.800l-1.400 6.600c-.3 1.200-1.300 2.100-2.600 2.100H6.500z"/></svg>',
    spark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.500l2.600 7.900 7.900 2.600-7.900 2.600-2.600 7.900-2.600-7.900L1.500 12l7.900-2.600z"/></svg>',
    heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C7 17.500 2.500 13.800 2.500 9.200 2.500 6.300 4.700 4 7.400 4c1.800 0 3.500 1 4.600 2.600C13.100 5 14.800 4 16.600 4c2.700 0 4.900 2.300 4.900 5.200 0 4.600-4.500 8.300-9.500 11.800z"/></svg>'
  };
  /* the mist rests while its AVA is off screen or the tab is hidden */
  var eyeIO = w.IntersectionObserver ? new IntersectionObserver(function (list) { list.forEach(function (en) { en.target.classList.toggle('is-asleep', !en.isIntersecting); }); }, { rootMargin: '60px' }) : null;
  d.addEventListener('visibilitychange', function () { d.documentElement.classList.toggle('aa-hid', !!d.hidden); });

  /* ================= the character ================= */
  function character(host, opt) {
    opt = opt || {};
    var id = 'aa' + (++n) + '-', timers = [], anims = [], poseT = 0, loop = 0, read = null, lv = 0, half = false, busy = false, queued = null, state = 'idle', trackT = 0, shape = norm(opt.shape), base = 'calm', coreT = 0, me;
    host.classList.add('aa'); host.setAttribute('aria-hidden', 'true'); host.setAttribute('data-state', 'idle'); host.setAttribute('data-shape', shape); host.setAttribute('data-core', 'calm');
    host.innerHTML = '<span class="aa-fly"><span class="aa-rig"><svg viewBox="0 0 120 120" focusable="false" aria-hidden="true">' + art(id, shape) + '</svg></span><span class="aa-fx"></span></span>';
    var fly = host.firstChild, rig = fly.firstChild, fx = fly.lastChild;
    if (eyeIO) eyeIO.observe(host);
    /* the color state. With a time it is a visit: the color goes back to where the state left it. */
    function paint(c) { if (host.getAttribute('data-core') !== c) { host.setAttribute('data-core', c); if (opt.onCore) opt.onCore(c); } }
    function core(c, ms) {
      clearTimeout(coreT); coreT = 0;
      if (host.classList.contains('is-back')) { paint('concern'); if (!ms) base = c || 'calm'; return; }
      if (ms) { paint(c); coreT = setTimeout(function () { coreT = 0; paint(host.classList.contains('is-back') ? 'concern' : base); }, ms); }
      else { base = c || 'calm'; paint(base); }
    }
    function later(f, ms) { var t = setTimeout(function () { var i = timers.indexOf(t); if (i > -1) timers.splice(i, 1); f(); }, ms); timers.push(t); return t; }
    function once(cls, ms) { host.classList.remove(cls); void host.offsetWidth; host.classList.add(cls); later(function () { host.classList.remove(cls); }, ms); }
    function spawn(html, ms) { var s = d.createElement('span'); s.innerHTML = html; var k = s.firstChild; fx.appendChild(k); later(function () { if (k.parentNode) k.parentNode.removeChild(k); }, ms); return k; }
    /* a move on the body: only transform, run by the browser's own animation clock */
    function A(el, frames, ms, o) {
      if (!el.animate) return null;
      var a, k, cfg = { duration: ms, easing: 'linear', fill: 'none' };
      if (o) for (k in o) cfg[k] = o[k];
      try { a = el.animate(frames, cfg); } catch (e) { return null; }
      anims.push(a); a.onfinish = a.oncancel = function () { var i = anims.indexOf(a); if (i > -1) anims.splice(i, 1); };
      return a;
    }
    function look(x, y) {
      x = clamp(x || 0, -1, 1); y = clamp(y || 0, -1, 1);
      host.style.setProperty('--fx', x.toFixed(3)); host.style.setProperty('--fy', y.toFixed(3));
      host.style.setProperty('--sl', (1 - Math.max(0, -x) * .24).toFixed(3)); host.style.setProperty('--sr', (1 - Math.max(0, x) * .24).toFixed(3));
    }
    function rest() { var g = GAZE[state] || GAZE.idle; look(g[0], g[1]); }
    function cancel() {
      timers.forEach(clearTimeout); timers = []; queued = null; busy = false;
      anims.slice().forEach(function (a) { try { a.cancel(); } catch (e) {} }); anims = [];
      ONCE.forEach(function (c) { host.classList.remove(c); }); fx.innerHTML = '';
      if (me && me.onCancel) { var undo = me.onCancel; me.onCancel = null; undo(); }
    }
    /* one reaction at a time: a new one ends the one before it */
    function begin(ms) { cancel(); busy = true; later(function () { busy = false; rest(); var q = queued; queued = null; if (q) q(); }, ms); }
    function blink() { if (!still()) once('is-blink', 150); }
    function idlePose() {
      var r = Math.random();
      if (r < .34) blink();
      else if (r < .42) { blink(); later(blink, 310); }
      else if (r < .66) { look((Math.random() < .5 ? -1 : 1) * (.45 + Math.random() * .5), (Math.random() - .5) * .9); later(function () { if (!busy && !trackT) rest(); }, 900 + Math.random() * 900); }
      else if (r < .76) { look(.05, .95); later(function () { if (!busy && !trackT) { rest(); blink(); } }, 1000); }
      else if (r < .84) once('is-breath', 2600);
      else if (r < .92) once(shape === 'wink' ? 'is-wink' : 'p-perk', shape === 'wink' ? 420 : 700);
      else once('is-rock', 1000);
    }
    function wait() {
      clearTimeout(poseT);
      poseT = setTimeout(function () {
        if (host.isConnected === false) { wait(); return; }
        if (!still() && !d.hidden && !busy && !trackT && !me.off && !host.classList.contains('is-back') && !host.classList.contains('is-asleep') && host.offsetParent !== null) {
          if (state === 'idle') idlePose(); else if (state === 'working' || state === 'listening' || state === 'draft') blink();
        }
        wait();
      }, 2300 + Math.random() * 3100);
    }
    function frame(t) {
      loop = raf(frame);
      if (still()) { if (lv !== .5) { lv = .5; host.style.setProperty('--lv', '.5'); } return; }   /* Pause Motion mid-tour: hold the still level */
      half = !half; if (half) return;
      var v = read ? read(t) : 0; if (v && v.length) v = (v[0] + v[1] + v[2] + v[3] + v[4]) / 5;
      lv += (clamp(v || 0, 0, 1) - lv) * .5; host.style.setProperty('--lv', lv.toFixed(3));
    }
    me = {
      el: host, fly: fly, off: false,
      busy: function () { return busy; },
      shape: function (s) {
        if (s === undefined) return shape;
        s = norm(s); if (s === shape) return me;
        shape = s; host.setAttribute('data-shape', s); rig.firstChild.innerHTML = art(id, s); return me;
      },
      look: function (x, y) { look(x, y); return me; },
      lookAt: function (target) {
        if (!target || !target.getBoundingClientRect) return me;
        var a = rect(host), b = rect(target), x = b.left + b.width / 2 - (a.left + a.width / 2), y = b.top + b.height / 2 - (a.top + a.height / 2), m = Math.sqrt(x * x + y * y) || 1;
        look(x / m, y / m); return me;
      },
      blink: function () { blink(); return me; },
      wink: function () { if (!still()) once('is-wink', 420); return me; },
      rest: function () { rest(); return me; },
      cancel: function () { cancel(); rest(); return me; },
      begin: function (ms) { begin(ms); return me; },
      later: later, once: once, anim: A,
      part: function (cls, ms) { if (!still()) once(cls, ms || 800); return me; },
      then: function (f) { if (busy) queued = f; else f(); return me; },
      /* parked: a fixed spot away from home, such as the seat in the typing box */
      hold: function (t) { fly.style.transform = t || ''; return me; },
      nod: function () { if (still()) return me; begin(600); once('is-nod', 560); return me; },
      lean: function (deg, ms) { if (still()) return me; host.style.setProperty('--lean', (deg || 5) + 'deg'); once('is-lean', ms || 800); return me; },
      bounce: function () { if (still()) return me; begin(950); once('is-bounce', 900); once('is-happy', 800); return me; },
      /* the burst: 65ms down, the brand color and the cyan fuse, two rings spin against each other, AVA swells to 1.85 times
         and settles. A full roll when asked. 380ms. */
      kaboom: function (o) {
        o = o || {};
        if (!o.quiet) tick();
        if (still()) return me;
        var k = o.k || 1.85;
        begin(760); core('burst', 760); once('is-boom', 740); once('is-press', 380); once('p-perk', 700);
        A(fly, [{ transform: T3(0, 0, 1, 0), easing: OUT }, { transform: T3(0, 0, k, o.roll ? 170 : 0), offset: .45, easing: 'cubic-bezier(.5,0,.6,1)' }, { transform: T3(0, 0, 1, o.roll ? 360 : 0) }], 380);
        var s = '<span class="aa-boom"><i class="aa-ring"></i><i class="aa-ring aa-r2"></i><i class="aa-gyro"></i><i class="aa-gyro aa-g2"></i>', i;
        for (i = 0; i < 8; i++) s += '<i class="aa-spark" style="--a:' + (i * 45 + 22) + 'deg"></i>';
        spawn(s + '</span>', 560);
        later(function () { once('is-happy', 320); }, 300);
        return me;
      },
      press: function () { return me.kaboom({}); },
      /* squat, leap to 1.85 times inside the reserved zone, land like a marshmallow, glance down at the button */
      hop: function () {
        if (still()) return me;
        begin(2150); core('curious', 2150); once('p-perk', 1000);
        A(rig, [
          { transform: 'none', offset: 0 }, { transform: 'translateY(5%) scale(1.15,.8)', offset: .13, easing: 'cubic-bezier(.3,1.3,.5,1)' },
          { transform: 'scale(.93,1.1)', offset: .3 }, { transform: 'none', offset: .42 }, { transform: 'none', offset: .62, easing: FALL },
          { transform: 'scale(.95,1.08)', offset: .75 }, { transform: 'translateY(4%) scale(1.26,.72)', offset: .83, easing: SPRING },
          { transform: 'scale(.96,1.05)', offset: .92 }, { transform: 'none', offset: 1 }], 1600);
        A(fly, [
          { transform: 'translate3d(0,0,0) scale(1)', offset: 0 }, { transform: 'translate3d(0,0,0) scale(1)', offset: .13, easing: OUT },
          { transform: 'translate3d(0,-8%,0) scale(1.85)', offset: .42 }, { transform: 'translate3d(0,-8%,0) scale(1.85)', offset: .62, easing: FALL },
          { transform: 'translate3d(0,0,0) scale(1)', offset: .8 }, { transform: 'translate3d(0,0,0) scale(1)', offset: 1 }], 1600);
        later(function () { once('is-happy', 500); }, 500);
        later(function () { look(.05, 1); }, 1500); later(function () { look(0, 0); blink(); }, 2050);
        return me;
      },
      /* dip behind the button, ears or crest pop over the rim first, then the eyes, a look down at the words, a wink, and back up */
      peek: function (step) {
        step = step || {};
        if (still()) { if (step.line) step.line(); return me; }
        begin(3700); core('curious', 3700);
        A(rig, [{ transform: 'none' }, { transform: 'translateY(4%) scale(1.1,.86)', offset: .5 }, { transform: 'none' }], 240);
        A(fly, [
          { transform: 'translate3d(0,0,0)', offset: 0, easing: OUT }, { transform: 'translate3d(0,-26%,0)', offset: .09, easing: FALL },
          { transform: 'translate3d(0,106%,0)', offset: .17 }, { transform: 'translate3d(0,106%,0)', offset: .27, easing: SPRING },
          { transform: 'translate3d(0,66%,0)', offset: .36 }, { transform: 'translate3d(0,66%,0)', offset: .47, easing: SPRING },
          { transform: 'translate3d(0,16%,0)', offset: .56 }, { transform: 'translate3d(0,16%,0)', offset: .86, easing: OUT },
          { transform: 'translate3d(0,-26%,0)', offset: .93, easing: FALL }, { transform: 'translate3d(0,0,0)', offset: 1 }], 3500);
        later(function () { host.classList.add('is-behind'); look(0, .2); }, 330);
        later(function () { once('p-perk', 2200); }, 950);
        later(function () { look(0, 1); if (step.line) step.line(); }, 1750);
        later(function () { once('is-wink', 420); }, 2450);
        later(function () { host.classList.remove('is-behind'); look(0, 0); }, 3250);
        later(function () { once('is-nod', 400); }, 3500);
        return me;
      },
      /* throw one thumbs-up or one sparkle up and watch it go */
      toss: function (kind, side) {
        kind = TOSS[kind] ? kind : 'spark';
        /* with motion off it is a still badge beside AVA for a moment: no throw, no bounce */
        if (still()) { var b = spawn('<span class="aa-toss is-badge" data-toss="' + kind + '"><span>' + TOSS[kind] + '</span></span>', 1400); return me; }
        side = side < 0 ? -1 : 1; begin(1350); once('is-throw', 600);
        var k = spawn('<span class="aa-toss" data-toss="' + kind + '"><span>' + TOSS[kind] + '</span></span>', 1270); k.style.setProperty('--tx', (.72 * side).toFixed(2));
        later(function () { look(.25 * side, -1); }, 110); later(function () { look(.7 * side, -.9); }, 420);
        later(function () { look(.95 * side, -.3); }, 780); later(function () { look(0, 0); blink(); }, 1180);
        return me;
      },
      /* a compliment: one small heart, a grin and a happy hop */
      love: function () {
        if (still()) return me;
        begin(1500); once('is-bounce', 900); once('is-happy', 1300); once('is-smile', 1300); once('p-wag', 1000);
        var k = spawn('<span class="aa-toss" data-toss="heart"><span>' + TOSS.heart + '</span></span>', 1270); k.style.setProperty('--tx', '.6');
        return me;
      },
      /* the answer is on the page: turn to it, and brighten only when told the answer was checked */
      answer: function (plain) {
        if (still()) return me;
        begin(950); look(0, .95);
        if (!plain) { once('is-bright', 800); once('is-smile', 760); once('p-wag', 900); }
        later(blink, 520);
        return me;
      },
      /* something failed: a soft worried tilt, never a celebration */
      worry: function () { if (still()) return me; begin(1900); once('is-worry', 1800); look(0, .5); return me; },
      /* a wave hello: the tail, a fin or the crest does the waving */
      wave: function () { if (still()) return me; begin(1500); core('curious', 1500); once('p-wave', 1400); once('p-wag', 1400); once('is-rock', 1000); once('is-smile', 1300); return me; },
      /* pop in at a new spot */
      pop: function () { if (still()) return me; begin(520); A(fly, [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.08)', opacity: 1, offset: .6, easing: SPRING }, { transform: 'scale(1)', opacity: 1 }], 480); return me; },
      /* an upset or urgent visitor: every joke stops, the ears or crest or fins droop, the glow goes to calm slate, AVA steps back */
      stepBack: function () {
        cancel(); host.setAttribute('data-mood', 'calm'); POSE.forEach(function (c) { host.classList.add(c); }); clearTimeout(coreT); coreT = 0; paint('concern'); look(0, .35);
        return me;
      },
      recover: function () {
        var was = host.classList.contains('is-back');
        POSE.forEach(function (c) { host.classList.remove(c); }); host.removeAttribute('data-mood'); paint(base); rest();
        if (was && !still()) { begin(600); once('is-nod', 560); }
        return me;
      },
      upset: function () { return host.classList.contains('is-back'); },
      /* the wake-up after a long quiet: look up, puff three dots, the note appears, a small spring, eyes to the pill */
      nudge: function (step) {
        step = step || {};
        if (still()) { if (step.bubble) step.bubble(); return me; }
        begin(3000); core('curious', 3000); look(.1, -.9);
        later(function () { spawn('<span><i class="aa-puff"></i><i class="aa-puff"></i><i class="aa-puff"></i></span>', 900); }, 420);
        later(function () { if (step.bubble) step.bubble(); }, 1050);
        later(function () {
          look(0, 0); blink(); once('p-perk', 900); once('is-happy', 500);
          A(fly, [{ transform: 'translate3d(0,0,0) scale(1)', offset: 0, easing: OUT }, { transform: 'translate3d(0,-6%,0) scale(1.85)', offset: .45 }, { transform: 'translate3d(0,-6%,0) scale(1.85)', offset: .6, easing: FALL },
            { transform: 'translate3d(0,0,0) scale(1)', offset: .9 }, { transform: 'translate3d(0,0,0) scale(1)', offset: 1 }], 900);
        }, 1400);
        later(function () { look(.05, .95); }, 2200);
        later(function () { look(0, 0); blink(); }, 2900);
        return me;
      },
      mood: function (m) { if (m) host.setAttribute('data-mood', m); else host.removeAttribute('data-mood'); return me; },
      /* the color state: 'calm' | 'curious' | 'draft' | 'think' | 'listen' | 'speak' | 'burst' | 'concern' */
      core: function (c, ms) { core(c, ms); return me; },
      /* how far the working color has risen through the body: 0 to 1, moved only by a real step */
      rise: function (v) { host.style.setProperty('--rise', clamp(v || 0, 0, 1).toFixed(2)); return me; },
      state: function (s, source) {
        s = GAZE[s] ? s : 'idle'; state = s; host.setAttribute('data-state', s);
        caf(loop); loop = 0; read = source || null;
        if (s === 'listening' || s === 'speaking') { if (still()) host.style.setProperty('--lv', read ? '.5' : '0'); else loop = raf(frame); }
        else { lv = 0; host.style.removeProperty('--lv'); }
        core(CORE[s] || 'calm');
        if (!busy) rest();
        return me;
      },
      /* eyes follow the finger or the cursor while it moves close by */
      track: function (x, y) {
        if (still() || busy || me.off || (state !== 'idle' && state !== 'draft') || host.classList.contains('is-back') || host.offsetParent === null) return;
        var a = rect(host), dx = x - (a.left + a.width / 2), dy = y - (a.top + a.height / 2);
        if (dx * dx + dy * dy > 360000) return;
        look(dx / 240, dy / 200); clearTimeout(trackT);
        trackT = setTimeout(function () { trackT = 0; if (!busy) rest(); }, 1500);
      },
      destroy: function () { cancel(); clearTimeout(poseT); clearTimeout(trackT); clearTimeout(coreT); caf(loop); if (eyeIO) eyeIO.unobserve(host); var i = all.indexOf(me); if (i > -1) all.splice(i, 1); host.innerHTML = ''; }
    };
    all.push(me); wait();
    return me;
  }
  var px = 0, py = 0, moving = false;
  function move(e) { px = e.clientX; py = e.clientY; if (moving) return; moving = true; raf(function () { moving = false; all.forEach(function (c) { c.track(px, py); }); }); }
  d.addEventListener('pointermove', move, { passive: true });
  d.addEventListener('pointerdown', move, { passive: true });

  /* ================= the words ================= */
  var WHO = { ava: 'AVA', aic: 'AI Chauffeur', ai100x: 'AI100X' };
  var T = {
    chat: "Let's Chat", line: 'Talk or type. Your choice.', hint: 'Type a question', send: 'Send your question', close: 'Close chat', voice: 'Talk instead',
    noteX: 'Close this note', retry: 'Try again',
    s1: 'Reading your question', s2: 'Checking your business rules', s3: 'Building your phone plan', work: 'Working on it',
    tap: "Ha. Knew you would. What's your toughest phone question?",
    fail: 'That did not go through. Tap Try again, or call us anytime.',
    voiceSub: 'AI phone agent. May be recorded.', talkOn: 'You are talking with an AI phone agent. This talk may be recorded. You can type anytime.',
    voiceOff: 'Voice did not start. Type here, or call us anytime.', tourBusy: 'Finish talking to play this recording', voiceNone: 'Voice is not on this page. Type here.',
    voiceDemo: 'Practice rhythm. No mic. No call.', failQ: 'Show me a failed request.',
    cReady: 'Ready', cType: 'You are typing', cListen: 'Listening', cTalk: 'Talking', cPlan: 'Plan ready', cAnswer: 'Answered', cCare: 'Here to help', cFail: 'Did not go through', cConn: 'Connecting',
    practiceQ: 'How would you answer my phones?', practice: 'Here is a practice plan. It shows how a checked plan lands.', planNote: 'Practice example only.',
    tour: 'Hear how it works (12s)', tourStop: 'Stop', tourRead: 'Read the words', tourFail: 'Sound did not start. Here are the words.'
  };
  /* the fifteen lines, in the order of the Dec 25 brief. AVA says these and nothing else of its own. */
  var CUES = ['Go ahead. Push my buttons.', 'I can do more than bounce.', "I'm not just here to look cute.", 'Small button. Big ideas.', "I'm good on the phone. Put me to work.",
    "Psst. I'm more than a button.", 'You found me. Now what?', "I've got ideas for your phones.", "Bet you've got a good question.", 'Think you can stump me?',
    'I was made for questions.', 'A little tap could be interesting.', 'Your toughest phone question. Go.', 'Fancy a chat?', 'Show me how your phones work.'];
  /* which line goes with which move */
  var LINE = { kaboom: 0, hop: 1, peek: 2, price: 4, footer: 5, reveal: 6, parkour: 12 };
  var PLANS = {
    ava: { title: 'Your phone plan', rows: [['Answers', 'Every call, day and night'], ['Books', 'Jobs on your calendar'], ['Urgent callers', 'Live Transfer With a 10-Second Heads-Up']] },
    aic: { title: 'Your phone plan', rows: [['Quotes', 'From your rate sheet'], ['Books', 'Reservations 24/7'], ['Mid-trip changes', 'Live Transfer With a 10-Second Heads-Up']] },
    ai100x: { title: 'Your phone plan', rows: [['Answers', 'Every location, one phone room'], ['Books', 'Jobs on each calendar'], ['Urgent callers', 'Live Transfer With a 10-Second Heads-Up']] }
  };
  /* the tone of what the visitor typed. calm wins: no emoji, no hop, no jokes for a worried or upset visitor. */
  var CALM = /\b(urgent|emergency|asap|angry|upset|frustrat\w*|furious|mad at|terrible|awful|horrible|worst|scam|rip.?off|refund|cancel\w*|complain\w*|lawyer|lawsuit|broken|wrong|failed|failing|not working|doesn'?t work|never works|hate|useless|stupid|waste of|died|death|funeral|hospital|accident|hurt|injur\w*|scared|worried|can'?t afford|bankrupt\w*|going under|laid off)\b/i;
  var WARM = /\b(thanks?|thank you|thx|love (it|this|that|you)|awesome|amazing|great job|nice work|so cool|you'?re (so )?(cute|great|awesome|the best|funny|sweet|adorable)|good job|well done|impressive|perfect|wow)\b/i;
  function toneOf(q) {
    q = String(q || '');
    if (CALM.test(q) || /!{3,}/.test(q) || (q.length > 14 && q === q.toUpperCase() && /[A-Z]{6}/.test(q))) return 'calm';
    return WARM.test(q) ? 'warm' : '';
  }
  /* the two gates. turn.live turns false the moment a question is dropped, so a late reply can never pass. */
  /* replies that are shown plainly and never cheered: the stand-in line, an error, the house card and the hello ping */
  var PLAIN = ['fallback', 'error', 'card', 'hello'];
  function hasVerifiedAnswer(j, turn) {
    return !!(turn && turn.live === true && j && j.ok === true && typeof j.reply === 'string' && j.reply.trim() && PLAIN.indexOf(j.mode) < 0);
  }
  function hasVerifiedPlan(j, turn) {
    return hasVerifiedAnswer(j, turn) && !!j.plan && j.plan.verified === true && Array.isArray(j.plan.rows) && j.plan.rows.length > 0 &&
      j.plan.rows.every(function (r) { return Array.isArray(r) && r.length === 2 && String(r[0]).trim() && String(r[1]).trim(); });
  }
  /* a practice service for the owner's test button. It runs its three stages for real, on this page, and says so in its reply. */
  function practice(q, ctx) {
    return new Promise(function (ok) {
      var P = PLANS[ctx.brand] || PLANS.ava, ms = ctx.wait == null ? 650 : ctx.wait;
      setTimeout(function () {
        ctx.step(T.s2);
        setTimeout(function () {
          ctx.step(T.s3);
          setTimeout(function () { ok({ ok: true, mode: 'practice', reply: T.practice, plan: { verified: true, title: P.title, rows: P.rows, note: T.planNote } }); }, ms);
        }, ms);
      }, ms);
    });
  }
  practice.staged = true;
  function make(tag, cls, text, attrs) {
    var e = d.createElement(tag), k; if (cls) e.className = cls; if (text != null) e.textContent = text;
    if (attrs) for (k in attrs) e.setAttribute(k, attrs[k]);
    for (k = 4; k < arguments.length; k++) if (arguments[k]) e.appendChild(arguments[k]);
    return e;
  }
  var ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5.500 11.500 12 5l6.500 6.500"/></svg>';
  var MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21"/></svg>';
  var CHECK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.500l3.200 3.200L13 4.800"/></svg>';
  var PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="aa-ic-play" d="M8 5.500v13l11-6.500z"/><path class="aa-ic-stop" d="M7 6h10v12H7z"/></svg>';
  /* one small icon for each state, so the state reads without color */
  function ic(inner) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + inner + '</svg>'; }
  var CHIP = {
    ready: ic('<circle cx="12" cy="12" r="4.500"/>'), type: ic('<path d="M4 20l4.500-1L20 7.500 16.500 4 5 15.500z"/>'),
    think: ic('<circle cx="5" cy="12" r="1.500"/><circle cx="12" cy="12" r="1.500"/><circle cx="19" cy="12" r="1.500"/>'),
    mic: ic('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21"/>'), talk: ic('<path d="M5 10v4M10 5v14M15 8v8M20 10.500v3"/>'),
    ok: ic('<path d="M4 12.500l5 5L20 6.500"/>'), care: ic('<path d="M12 20C7.500 16.800 4 13.800 4 10a4 4 0 0 1 8-1.500A4 4 0 0 1 20 10c0 3.800-3.500 6.800-8 10z"/>'), warn: ic('<path d="M12 4v10M12 18.500v.500"/>')
  };
  var OURS = /https:\/\/(?:www\.)?(?:aivoiceagency\.ai|ai100x\.ai|aichauffeur\.ai)(?:\/[^\s<>"')]*)?/g;
  function tab(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } }

  /* ================= the dock, the spots and the chat ================= */
  function dock(el, opt) {
    opt = opt || {};
    if (el.__aa) return el.__aa;
    var host = el.closest ? el.closest('[data-brand]') : null;
    var brand = opt.brand || el.getAttribute('data-brand') || (host && host.getAttribute('data-brand')) || 'ava'; if (!WHO[brand]) brand = 'ava';
    var shape = norm(opt.shape), mode = opt.mode === 'B' ? 'B' : 'A', roll = opt.roll !== false;
    var API = opt.api || '/api/ask', uid = 'aaq' + (++n);
    var state = 'idle', open = false, mood = '', asks = 0, typedAt = 0, pending = null, talked = false, turns = 0, concerned = false, parked = false;
    var nudgeMs = opt.nudgeAfter == null ? 45000 : opt.nudgeAfter, quiet = 0, nudged = !opt.nudgeAgain && tab('aa-nudged') === '1', clock = 0, cueAt = 0, me;
    var log = [], cheers = [], spots = [], here = null, hero = null, io = null, pickT = 0, cycleT = 0, cycles = 0, held = 0, stepAt = '', lastRes = '', chipHold = 0;
    var talkT = 0, talkSeen = false, talkIdle = 0, talkSaid = false, gum = null, micRead = null, micCtx = null, demoT = 0;

    function net(q, ctx) {
      return w.fetch(API, { method: 'POST', credentials: 'omit', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, signal: ctx.signal,
        body: JSON.stringify({ q: q, brand: ctx.brand, page: location.pathname }) }).then(function (r) { return r.ok ? r.json() : null; });
    }
    function cue(i) { return CUES[((i % CUES.length) + CUES.length) % CUES.length]; }

    /* ---- the hero: AVA on top of the pill, one button ---- */
    var smallEl = make('span'), pillA = make('span', 'aa-pill-a', T.chat), pillB = make('span', 'aa-pill-b', '', { 'aria-hidden': 'true' });
    var pill = make('span', 'aa-pill', null, null, pillA, pillB);
    var go = make('button', 'aa-go', null, { type: 'button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'data-event': 'chat_open_dock' }, smallEl, pill);
    var zone = make('div', 'aa-zone');
    el.classList.add('aa-dock'); el.setAttribute('data-brand', brand); el.setAttribute('data-state', 'idle'); el.setAttribute('data-mode', mode);
    el.appendChild(make('div', 'aa-stage', null, null, zone, go)); el.appendChild(make('p', 'aa-line', T.line));
    /* the color state shows on the pill AVA is standing at, too */
    var small = character(smallEl, { shape: shape, onCore: function (c) { var sp = here || hero; if (sp) sp.el.setAttribute('data-core', c); } });

    /* ---- the typing box, with a seat on its left for AVA ---- */
    var seat = make('span', 'aa-seat', null, { 'aria-hidden': 'true' }); seat.innerHTML = glyph(shape);
    var barIn = make('input', null, null, { id: uid, type: 'text', inputmode: 'text', autocomplete: 'off', enterkeyhint: 'send', maxlength: '280', placeholder: T.hint });
    var barSend = make('button', 'aa-send', null, { type: 'submit', 'aria-label': T.send, 'data-event': 'chat_send_bar' }); barSend.innerHTML = ARROW;
    var bar = make('form', 'aa-bar', null, { novalidate: '' }, seat, make('label', 'aa-sr', T.hint, { 'for': uid }), barIn, barSend);
    var barHost = opt.bar && opt.bar.nodeType === 1 ? opt.bar : (opt.bar === false ? null : el);
    if (barHost) { barHost.appendChild(bar); if (barHost !== el) { barHost.classList.add('aa-dock', 'aa-dock-bar'); barHost.setAttribute('data-brand', brand); } }

    /* ---- the chat ---- */
    var bigEl = make('span'), who = make('p', 'aa-who'), x = make('button', 'aa-x', '\u00d7', { type: 'button', 'aria-label': T.close });
    var list = make('div', 'aa-log', null, { role: 'log', 'aria-live': 'polite' }), steps = make('div', 'aa-steps', null, { 'aria-hidden': 'true' }), sr = make('p', 'aa-sr', null, { role: 'status' });
    var askIn = make('input', null, null, { id: uid + 'c', type: 'text', inputmode: 'text', autocomplete: 'off', enterkeyhint: 'send', maxlength: '280', placeholder: T.hint });
    var askSend = make('button', 'aa-send', null, { type: 'submit', 'aria-label': T.send, 'data-event': 'chat_send_panel' }); askSend.innerHTML = ARROW;
    var ask = make('form', 'aa-ask', null, { novalidate: '' }, make('label', 'aa-sr', T.hint, { 'for': uid + 'c' }), askIn, askSend);
    var chipI = make('span', 'aa-chip-i'), chipT = make('span', null, T.cReady), chip = make('p', 'aa-chip', null, { 'data-k': 'ready' }, chipI, chipT); chipI.innerHTML = CHIP.ready;
    /* Talk instead is the page's own mic-first talk button. Its words name the AI and the recording before any tap. */
    var voice, note, foot;
    /* The call service picks the brand from the site the page is on, and takes the Chauffeur brand from any of our sites.
       A skin this site cannot connect gets no live talk button here, so one brand's phone agent never answers under another's name. */
    function reach() {
      var h = String(opt.host || (w.location && w.location.hostname) || '').toLowerCase();
      var site = /(^|\.)aichauffeur\.ai$/.test(h) ? 'aic' : /(^|\.)ai100x\.ai$/.test(h) ? 'ai100x' : 'ava';
      return site === 'aic' || brand === 'aic' ? 'aic' : site;
    }
    function buildFoot() {
      var live = reach() === brand, va = { type: 'button', 'data-slug': 'guest', 'data-brand': brand, 'data-event': 'chat_voice_tap' }, fa = {};
      if (live) { va['data-tt-talk'] = ''; fa['data-tt'] = ''; }
      voice = make('button', 'aa-voice', null, va);
      voice.innerHTML = MIC + '<span class="aa-vw"><b data-pwc-text></b><small data-pwc-sub></small></span>';
      voice.querySelector('b').textContent = T.voice; voice.querySelector('small').textContent = T.voiceSub;
      note = make('p', 'aa-note', null, { 'data-pwc-status': '', 'aria-live': 'polite' });
      voice.addEventListener('click', talkTap);
      return make('div', 'aa-foot', null, fa, voice, note);
    }
    foot = buildFoot();
    var chat = make('section', 'aa-chat', null, { role: 'dialog', 'aria-modal': 'false', tabindex: '-1', hidden: '', 'data-brand': brand },
      make('header', 'aa-head', null, null, bigEl, who, chip, x), list, steps, ask, foot, sr);
    var veil = make('div', 'aa-veil', null, { hidden: '', 'data-brand': brand });
    d.body.appendChild(veil); d.body.appendChild(chat);
    var big = character(bigEl, { shape: shape, onCore: function (c) { chat.setAttribute('data-core', c); } }); big.off = true;
    function paintChip(kind, text) { chip.setAttribute('data-k', kind); chipI.innerHTML = CHIP[kind] || CHIP.ready; chipT.textContent = text; }

    function words() {
      var W = WHO[brand];
      who.textContent = ''; who.appendChild(make('b', null, W)); who.appendChild(d.createTextNode(' \u00b7 ' + T.line));
      chat.setAttribute('aria-label', 'Chat with ' + W);
      spots.forEach(function (sp) { sp.btn.setAttribute('aria-label', T.chat + ' with ' + W + '. ' + T.line); });
    }
    function set(s) {
      state = s; el.setAttribute('data-state', s); chat.setAttribute('data-state', s); log.push(s); if (log.length > 80) log.shift();
      if (s === 'draft') paintChip('type', T.cType);
      else if (s === 'submitted' || s === 'working') paintChip('think', stepAt || T.s1);
      else if (s === 'listening') paintChip('mic', T.cListen);
      else if (s === 'speaking') paintChip('talk', T.cTalk);
      else if (s === 'error') paintChip('warn', T.cFail);
      else if (s === 'result') paintChip(lastRes === 'calm' ? 'care' : 'ok', lastRes === 'plan' ? T.cPlan : lastRes === 'calm' ? T.cCare : T.cAnswer);
      else if (s === 'idle' && Date.now() < chipHold) return;   /* the answer's label stays up a few seconds */
      else restChip();
    }
    function restChip() { var care = mood === 'calm' || big.upset(); paintChip(care ? 'care' : 'ready', care ? T.cCare : T.cReady); }
    function say(t) { sr.textContent = t; }
    function msg(text, mine, quietly) {
      var m = make('div', 'aa-m' + (mine ? ' is-me' : '') + (quietly ? '' : ' is-new'));
      String(text).split(/\n+/).forEach(function (line) {
        if (!line.trim()) return;
        var p = make('p'), at = 0, hit; OURS.lastIndex = 0;
        while (!mine && (hit = OURS.exec(line))) {
          var url = hit[0].replace(/[.,;:!?]+$/, '');
          p.appendChild(d.createTextNode(line.slice(at, hit.index))); p.appendChild(make('a', null, url.replace(/^https:\/\/(www\.)?/, ''), { href: url })); at = hit.index + url.length; OURS.lastIndex = at;
        }
        p.appendChild(d.createTextNode(line.slice(at))); m.appendChild(p);
      });
      list.appendChild(m); list.scrollTop = list.scrollHeight;
      return m;
    }
    function card(plan) {
      var c = make('div', 'aa-plan is-new', null, null, make('p', 'aa-plan-t', plan.title || 'Your phone plan')), dl = make('dl');
      plan.rows.forEach(function (r) { dl.appendChild(make('dt', null, r[0])); dl.appendChild(make('dd', null, r[1])); });
      c.appendChild(dl); if (plan.note) c.appendChild(make('p', 'aa-plan-n', plan.note));
      list.appendChild(c); list.scrollTop = list.scrollHeight; return c;
    }
    function step(text) {
      var last = steps.lastChild;
      if (last) { last.className = 'aa-step is-done'; last.firstChild.innerHTML = CHECK; }
      steps.appendChild(make('span', 'aa-step is-on', null, null, make('i'), d.createTextNode(text))); say(text);
      stepAt = text; if (state === 'submitted' || state === 'working') paintChip('think', text);
    }

    /* ---- one line of AVA's own: in the note above it (Mode A), or cross-faded into the pill (Mode B) ---- */
    function hideSay(sp) {
      (sp ? [sp] : spots).forEach(function (s) { clearTimeout(s.sayT); s.bub.hidden = true; s.pill.classList.remove('is-b'); });
    }
    function speak(line, sp, ms) {
      sp = sp || here || spots[0]; if (!sp || open) return;
      hideSay(); ms = ms || 4200;
      if (mode === 'B') { sp.pillB.textContent = line; sp.pill.classList.add('is-b'); sp.sayT = setTimeout(function hold() { if (resting(sp)) sp.sayT = setTimeout(hold, 1500); else sp.pill.classList.remove('is-b'); }, ms); }
      else {
        sp.bubGo.textContent = line; sp.bub.hidden = false; sp.bub.style.animation = 'none'; void sp.bub.offsetWidth; sp.bub.style.animation = '';
        sp.sayT = setTimeout(function tuck() { if (resting(sp)) sp.sayT = setTimeout(tuck, 3000); else sp.bub.hidden = true; }, Math.max(ms, 6000));
      }
      if (!small.upset() && !small.busy()) small.core('curious', Math.min(ms, 5200));
      me.said.push(line); if (me.said.length > 40) me.said.shift();
    }
    /* the visitor is on it: a hover, a focus or a finger. Lines hold still until they let go. */
    function resting(sp) { return Date.now() < held || sp.btn.matches(':hover') || sp.btn.contains(d.activeElement) || sp.bub.matches(':hover') || sp.bub.contains(d.activeElement); }
    /* Mode B at rest: the pill fades gently between Let's Chat and one line, one pass through the lines, then it rests */
    function cycle(stop) {
      clearTimeout(cycleT); if (stop || mode !== 'B' || still()) return;
      cycleT = setTimeout(function () {
        var sp = here || spots[0];
        if (!open && !d.hidden && state === 'idle' && !concerned && !small.busy() && sp && !resting(sp) && cycles < CUES.length) { cycles++; speak(cue(cueAt++), sp, 3600); }
        if (cycles < CUES.length) cycle();
      }, 8200);
    }

    /* ---- a spot: a perch for AVA beside a Let's Chat pill. The hero is spot one. ---- */
    function spot(node, o) {
      o = o || {};
      var sp = { el: node, kind: o.kind || node.getAttribute('data-aa-spot') || 'spot', line: o.line || node.getAttribute('data-aa-line') || '', seen: false, ratio: 0 };
      sp.btn = o.btn || node.querySelector('[data-aa-go]'); sp.perch = o.perch || node.querySelector('[data-aa-perch]'); sp.pill = o.pill || sp.btn.querySelector('.aa-pill');
      sp.pillB = sp.pill.querySelector('.aa-pill-b') || sp.pill.appendChild(make('span', 'aa-pill-b', '', { 'aria-hidden': 'true' }));
      sp.bubGo = make('button', 'aa-bub-go', '', { type: 'button', 'data-event': 'chat_open_note' }); sp.bubX = make('button', 'aa-bub-x', '\u00d7', { type: 'button', 'aria-label': T.noteX });
      sp.bub = make('div', 'aa-bub', null, { hidden: '' }, sp.bubGo, sp.bubX);
      (o.zone || node).appendChild(sp.bub);
      sp.target = o.target ? d.querySelector(o.target) : (node.getAttribute('data-aa-target') ? d.querySelector(node.getAttribute('data-aa-target')) : null);
      sp.btn.setAttribute('aria-haspopup', 'dialog'); sp.btn.setAttribute('aria-expanded', 'false');
      if (sp.btn.tagName === 'A') sp.btn.setAttribute('role', 'button');   /* a link with no script, a chat button with it */
      sp.btn.addEventListener('click', function (e) { if (sp.btn.tagName === 'A') e.preventDefault(); tapped(sp); });
      if (sp.btn.tagName === 'A') sp.btn.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); tapped(sp); } });
      sp.bubGo.addEventListener('click', function () { tapped(sp); });
      sp.bubX.addEventListener('click', function () { hideSay(sp); if (here === sp) small.blink(); });
      ['pointerdown', 'touchstart'].forEach(function (ev) { sp.btn.addEventListener(ev, function () { held = Date.now() + 6000; }, { passive: true }); });
      if (node !== el) { node.classList.add('aa-dock', 'aa-spot'); node.setAttribute('data-brand', brand); node.setAttribute('data-mode', mode); }
      spots.push(sp); if (io) io.observe(node); words();
      return sp;
    }
    hero = spot(el, { kind: 'hero', btn: go, perch: go, pill: pill, zone: zone });
    here = hero; el.setAttribute('data-core', 'calm');
    /* the tap on AVA or its pill: the click you can feel, and the chat opens at once. The burst plays on AVA inside the chat. */
    function tapped(sp) {
      if (open) return;
      held = 0; hideSay(); unseat(true); tick();
      show(false, true);
    }
    function put(sp) {
      if (here === sp) return;
      unseat(true); small.cancel(); small.recover(); hideSay();
      if (here) here.el.removeAttribute('data-core');
      if (sp === hero) go.insertBefore(small.el, pill); else sp.perch.appendChild(small.el);
      here = sp; sp.el.setAttribute('data-core', small.el.getAttribute('data-core') || 'calm'); cycles = Math.min(cycles, CUES.length - 3);
    }

    /* ---- the seat: on focus AVA hops to the left of the typing box, clear of the words, the cursor and the send button ---- */
    function seatAt() {
      var h = rect(small.el), s = rect(seat), k = s.width / h.width;
      return { x: s.left + s.width / 2 - (h.left + h.width / 2), y: s.bottom - h.bottom + h.height * k * .06, k: k };
    }
    function near() { return barHost && (here === hero ? barHost === el : here && here.kind === 'ask'); }
    function sit(quick) {
      if (parked || !near() || open || small.upset()) return;
      var s = seatAt(); parked = true; seat.classList.add('is-taken');
      small.hold(T3(s.x, s.y, s.k, 0));
      if (still() || quick) return;
      small.begin(560);
      small.anim(small.fly, [{ transform: T3(0, 0, 1, 0), offset: 0, easing: OUT }, { transform: T3(s.x * .5, Math.min(s.y, 0) - 34, (1 + s.k) / 2, 0), offset: .5, easing: FALL }, { transform: T3(s.x, s.y, s.k, 0), offset: 1 }], 520);
      small.once('p-tuck', 420);
    }
    function unseat(quick) {
      if (!parked) return;
      var s = seatAt(); parked = false; seat.classList.remove('is-taken'); small.hold('');
      if (still() || quick) return;
      small.begin(560);
      small.anim(small.fly, [{ transform: T3(s.x, s.y, s.k, 0), offset: 0, easing: OUT }, { transform: T3(s.x * .5, Math.min(s.y, 0) - 34, (1 + s.k) / 2, 0), offset: .5, easing: FALL }, { transform: T3(0, 0, 1, 0), offset: 1 }], 520);
    }
    function reseat() { if (parked) { var s = seatAt(); small.hold(T3(s.x, s.y, s.k, 0)); } }
    w.addEventListener('resize', function () { if (parked) { small.hold(''); reseat(); } });

    /* ---- typing: AVA watches the box. Nothing is sent until the visitor sends it. An upset draft stops every joke. ---- */
    function typing(input, c) {
      var v = input.value, has = !!v.trim(), now = Date.now(), tone = has ? toneOf(v) : '';
      quiet = 0;
      if (c === small) {
        if (tone === 'calm' && !concerned) { concerned = true; hideSay(); cycle(true); small.stepBack(); }
        else if (tone !== 'calm' && concerned) { concerned = false; small.recover(); }
      } else if (c === big && state !== 'submitted' && state !== 'working') {
        if (tone === 'calm' && !big.upset()) { big.stepBack(); paintChip('care', T.cCare); }
        else if (tone !== 'calm' && big.upset() && mood !== 'calm' && state !== 'error') big.recover();
      }
      if (state !== 'idle' && state !== 'draft' && state !== 'result' && state !== 'error') return;
      if (!has) { if (state === 'draft') { set('idle'); c.state('idle'); } return; }
      if (state !== 'draft') { set('draft'); c.state('draft'); }
      if (c.busy() || concerned || c.upset()) return;
      if (!parked) c.lookAt(input); else c.look(1, .1);
      if (now - typedAt > 4000) { typedAt = now; if (!parked) c.lean(input === barIn ? 4 : -3, 900); c.blink(); }
    }
    barIn.addEventListener('input', function () { typing(barIn, small); });
    askIn.addEventListener('input', function () { typing(askIn, big); });
    barIn.addEventListener('focus', function () { quiet = 0; hideSay(); if (!small.busy() || parked) sit(); });
    barIn.addEventListener('blur', function () { setTimeout(function () { if (!barIn.value && d.activeElement !== barIn && !small.busy()) unseat(); }, 120); });

    /* ---- one question: sent, worked on, then answered or failed. Each step is a real one. ---- */
    function send(q, again, via) {
      q = String(q || '').trim().slice(0, 280);
      if (!q || state === 'submitted' || state === 'working') return false;
      if (!open) show(true);
      var tone = toneOf(q), run = via || opt.transport || net;
      if (tone === 'calm') mood = 'calm'; else if (tone === 'warm') mood = '';
      if (mood === 'calm') big.stepBack(); else big.recover();
      talked = true;
      if (!again) msg(q, true);
      chipHold = 0; steps.textContent = ''; steps.setAttribute('data-rows', run.staged ? '3' : '2'); stepAt = T.s1; set('submitted');
      var total = run.staged ? 3 : 2;
      big.rise(0); big.core('think');
      var ctl = w.AbortController ? new AbortController() : null, turn = { id: ++turns, live: true }, slow = 0, out = 0, shown = 0, req, t;
      function end() { turn.live = false; clearTimeout(slow); clearTimeout(out); steps.textContent = ''; if (pending === req) pending = null; }
      /* drop(): this question is over for good. Its late answer or late failure can no longer touch a newer one. */
      req = { turn: turn, drop: function () { if (!turn.live) return; end(); if (ctl) { try { ctl.abort(); } catch (e) {} } } };
      pending = req;
      function fail() {
        if (!turn.live) return; end(); cheers.push('none'); if (!open) { set('idle'); return; }
        var m = msg(T.fail), b = make('button', 'aa-retry', T.retry, { type: 'button', 'data-event': 'chat_retry' });
        b.addEventListener('click', function () { if (m.parentNode) m.parentNode.removeChild(m); send(q, true, via); });
        m.appendChild(b); list.scrollTop = list.scrollHeight;
        /* a failed request: no joke, no cheer. The color cools, AVA steps back and the calm way forward shows. */
        set('error'); big.state('idle'); big.rise(0); big.stepBack(); say(T.fail);
      }
      /* the working color climbs one stage for each real step, and only then */
      function next(label) { if (!turn.live) return; shown++; step(label); big.rise(shown / total); if (shown > 1 && state !== 'working') { set('working'); big.state('working'); } }
      try { t = run(q, { brand: brand, signal: ctl ? ctl.signal : undefined, step: next, wait: opt.practiceWait }); } catch (e) { t = null; }
      if (!t || !t.then) { fail(); return true; }
      /* the question is on its way: one small sign that AVA took it */
      next(T.s1); asks++;
      if (mood === 'calm') big.look(0, .35); else if (tone === 'warm') big.love(); else big.toss(asks % 2 ? 'thumb' : 'spark');
      if (!run.staged) slow = setTimeout(function () { if (turn.live && shown === 1) next(T.work); }, 350);
      out = setTimeout(function () { if (ctl) { try { ctl.abort(); } catch (e) {} } fail(); }, opt.timeout || 9000);
      t.then(null, function () { return null; }).then(function (j) {
        if (!turn.live) return;
        if (!j || j.ok !== true || typeof j.reply !== 'string' || !j.reply.trim()) { fail(); return; }
        /* both gates read the turn while it is still the live one */
        var okA = hasVerifiedAnswer(j, turn), okP = hasVerifiedPlan(j, turn);
        end(); if (!open) { set('idle'); cheers.push('none'); return; }
        msg(j.reply); if (okP) card(j.plan);
        lastRes = mood === 'calm' ? 'calm' : okP ? 'plan' : okA ? 'answer' : 'none';
        big.rise(1); set('result'); big.state('idle'); cheers.push(lastRes);
        chipHold = Date.now() + 4200; setTimeout(function () { if (state === 'idle') restChip(); }, 4300);
        setTimeout(function () { if (state !== 'submitted' && state !== 'working') big.rise(0); }, 700);
        big.then(function () {
          if (state !== 'result' && state !== 'idle' && state !== 'draft') return;
          if (mood === 'calm') { if (!still()) { big.begin(600); big.once('is-nod', 560); } }
          else if (okP) { big.kaboom({ roll: roll }); big.later(function () { big.once('is-smile', 900); big.once('p-wag', 900); }, 420); }
          else big.answer(!okA);
        });
        setTimeout(function () { if (state === 'result') set('idle'); }, 1000);
      });
      return true;
    }
    bar.addEventListener('submit', function (e) {
      e.preventDefault(); var q = barIn.value.trim();
      if (!q) { barIn.focus(); return; }
      if (state === 'submitted' || state === 'working') return;   /* one question at a time: the draft stays in the box */
      barIn.value = ''; concerned = false; small.cancel(); send(q);
    });
    ask.addEventListener('submit', function (e) {
      e.preventDefault(); var q = askIn.value.trim();
      if (!q) { askIn.focus(); return; }
      if (send(q)) askIn.value = '';
    });

    /* ---- open and close: AVA, any pill or the typing box opens the one chat ---- */
    function fit() {
      var vv = w.visualViewport;
      if (!open || !vv || w.innerWidth >= 768) { chat.style.height = ''; chat.style.bottom = ''; chat.classList.toggle('is-tight', open && w.innerHeight < 540); return; }
      var under = Math.max(0, w.innerHeight - vv.height - vv.offsetTop);
      if (under > 120) { chat.style.height = Math.round(vv.height) + 'px'; chat.style.bottom = Math.round(under) + 'px'; chat.classList.add('is-tight'); }
      else { chat.style.height = ''; chat.style.bottom = ''; chat.classList.toggle('is-tight', w.innerHeight < 540); }
      list.scrollTop = list.scrollHeight;
    }
    function show(typed, byTap) {
      if (open) return; open = true; hideSay(); cycle(true); nudged = true; unseat(true);
      chat.hidden = false; veil.hidden = false; spots.forEach(function (sp) { sp.btn.setAttribute('aria-expanded', 'true'); });
      chat.classList.remove('is-in'); void chat.offsetWidth; chat.classList.add('is-in');
      small.el.classList.add('is-away'); small.off = true; small.cancel(); big.off = false; big.state('idle');
      if (byTap && !talked) { talked = true; msg(T.tap, false, true); }
      mountTalk();
      if (!still() && !typed) { if (byTap) big.kaboom({ roll: roll, quiet: true }); else big.bounce(); }
      fit(); list.scrollTop = list.scrollHeight;
      /* a mouse or keyboard visitor lands in the box. A phone keeps its keyboard down until the visitor taps the box. */
      var fine = w.matchMedia && w.matchMedia('(hover:hover) and (pointer:fine)').matches;
      try { (fine ? askIn : chat).focus({ preventScroll: true }); } catch (e) {}
    }
    function hide() {
      if (!open) return; endTalk(); clearTimeout(demoT); open = false;
      if (pending) pending.drop();
      steps.textContent = ''; chat.hidden = true; veil.hidden = true; chat.classList.remove('is-in'); chat.style.height = ''; chat.style.bottom = '';
      spots.forEach(function (sp) { sp.btn.setAttribute('aria-expanded', 'false'); });
      big.cancel(); big.recover(); big.rise(0); big.state('idle'); big.off = true; small.el.classList.remove('is-away'); small.off = false; small.state('idle'); concerned = false; small.recover();
      set('closed'); set('idle');
      try { (here || hero).btn.focus({ preventScroll: true }); } catch (e) {}
      if (!still()) small.nod();
      cycle();
    }
    x.addEventListener('click', hide); veil.addEventListener('click', hide);
    chat.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); hide(); } });

    /* ---- Talk instead: the page's own talk button does the work. This part only watches it and moves AVA with what is real. ---- */
    function mountTalk() { if (opt.voice !== false && foot.hasAttribute('data-tt') && w.callKit && w.callKit.mount && !foot.__ck) { try { w.callKit.mount(foot); } catch (e) {} } }
    function kit() { return foot.__ck && w.__pwc ? w.__pwc : null; }
    /* the listening glow reads the same mic stream the talk opens. Nothing is captured twice and nothing is kept. */
    function hookMic() {
      var md = navigator.mediaDevices, AC = w.AudioContext || w.webkitAudioContext;
      if (gum || !md || !md.getUserMedia) return;
      try { micCtx = AC ? new AC() : null; } catch (e) { micCtx = null; }
      var real = md.getUserMedia;
      gum = function (c) {
        return real.call(md, c).then(function (stream) {
          try { if (talkT && micCtx && stream && stream.getAudioTracks().length) { if (micRead && micRead.stop) micRead.stop(); micRead = fromStream(stream, micCtx); } } catch (e) {}
          return stream;
        });
      };
      gum.real = real;
      try { md.getUserMedia = gum; } catch (e) { gum = null; }
    }
    function unhookMic() {
      var md = navigator.mediaDevices;
      if (gum && md && md.getUserMedia === gum) { try { delete md.getUserMedia; } catch (e) {} if (md.getUserMedia !== gum.real) { try { md.getUserMedia = gum.real; } catch (e) {} } }
      gum = null;
      if (micRead && micRead.stop) micRead.stop(); micRead = null;
      if (micCtx) { try { micCtx.close(); } catch (e) {} micCtx = null; }
    }
    function micLevel() { return micRead ? micRead() : 0; }
    function outLevel() { var p = foot.querySelector('.tt-pill'); return p ? parseFloat(p.style.getPropertyValue('--lv')) || 0 : 0; }
    function talkTap() {
      var P = kit();
      if (opt.onVoice) opt.onVoice(me);
      if (!P) { note.textContent = T.voiceNone; return; }
      if (P.state !== 'idle' || talkT) return;               /* a tap while it connects is the cancel: the talk button owns it */
      clearTimeout(demoT); me.tours.forEach(function (t) { t.stop(); });   /* a playing walkthrough clip stops first */
      if (!talkSaid) { talkSaid = true; msg(T.talkOn, false, true); }
      hookMic(); talkSeen = false; talkIdle = 0;
      talkT = setInterval(talkTick, 120);
    }
    function talkDone() {
      clearInterval(talkT); talkT = 0; unhookMic();
      if (state === 'listening' || state === 'speaking') { big.state('idle'); set('idle'); } else if (state === 'idle' || state === 'draft') set(state);
      if (foot.classList.contains('has-ban')) note.textContent = T.voiceOff;
    }
    function talkTick() {
      var P = kit(), st = P ? P.state : 'idle', p;
      if (st === 'idle') { if (talkSeen || foot.classList.contains('has-ban') || ++talkIdle > 12) talkDone(); return; }
      talkSeen = true;
      if (state === 'draft' || state === 'submitted' || state === 'working' || state === 'result') return;   /* typing keeps the stage until its answer has shown */
      if (st === 'connecting') { if (state !== 'listening' && state !== 'speaking') paintChip('mic', voice.querySelector('small').textContent || T.cConn); return; }
      p = foot.querySelector('.tt-pill');
      if (p && p.classList.contains('is-talk')) { if (state !== 'speaking') { set('speaking'); big.state('speaking', outLevel); } }
      else if (state !== 'listening') { set('listening'); big.state('listening', micLevel); }
    }
    /* the chat closes or the brand changes: the talk ends, the mic is let go */
    function endTalk() {
      var P = kit(), v = voice, f = foot;
      if (!talkT || !P) return;
      /* each press goes to this chat's own talk button, so it can only end the talk this chat started */
      function stop() { var e; if (P.state === 'live') { e = f.querySelector('.tt-end'); if (e) e.click(); } else if (P.state === 'connecting') v.click(); }
      stop(); talkDone();
      if (P.state !== 'idle') setTimeout(function () { if (P.state !== 'idle') stop(); }, 700);   /* a press in the first half second is read as a double tap: ask once more */
    }
    if (w.visualViewport) { w.visualViewport.addEventListener('resize', fit); w.visualViewport.addEventListener('scroll', fit); }
    w.addEventListener('resize', fit);

    /* ---- the charge: the glow grows richer while AVA's spot is on screen and drains when it scrolls away ---- */
    function charge(on) { small.el.classList.toggle('is-charged', !!on); }

    /* ---- one note a tab, after 45 still seconds. It never opens the mic and it makes no sound. ---- */
    function nudge(i) {
      if (open) return;
      nudged = true; tab('aa-nudged', '1'); clearInterval(clock);
      var line = i == null ? cue(cueAt++) : cue(i), sp = here || hero;
      small.nudge({ bubble: function () { speak(line, sp, opt.noteFor || 20000); } });
    }
    if (!nudged && nudgeMs > 0) clock = setInterval(function () {
      if (nudged) { clearInterval(clock); return; }
      var r = rect((here || hero).el), seen = r.bottom > 0 && r.top < w.innerHeight;
      if (d.hidden || !seen || open || state !== 'idle' || barIn.value || d.activeElement === barIn || small.busy()) { if (state !== 'idle' || barIn.value) quiet = 0; return; }
      quiet += 1000; if (quiet >= nudgeMs) nudge();
    }, 1000);

    /* ================= the seven moves ================= */
    function view(node) { try { var r = rect(node); if (r.top < 150 || r.bottom > w.innerHeight - 10) node.scrollIntoView({ block: 'center', behavior: still() ? 'auto' : 'smooth' }); } catch (e) {} }
    /* 4 · the box run: shrink, scurry along the top rail, dip the head in, grow at the corner, hop to the seat */
    function railOf(k) { var r = opt[k]; return typeof r === 'function' ? r() : (r && r.nodeType === 1 ? r : null); }
    function parkour() {
      var R = railOf('rail'), RI = railOf('railInput') || R;
      if ((!barHost && !R) || open) return false;
      unseat(true); small.cancel(); hideSay();
      var line = cue(LINE.parkour);
      if (still()) { speak(line); return true; }
      var h = rect(small.el), b = rect(R || bar), i = rect(R ? RI : barIn), s = R ? { x: 0, y: 0, k: 1 } : seatAt(), cx = h.left + h.width / 2;
      function P(X, k, r, lift) { return T3(X - cx, b.top - h.bottom + h.height * k * .1 - (lift || 0), k, r); }
      var x0 = b.left + 34, x1 = i.left + i.width * .5, x2 = clamp(b.right - 34, h.width * .95 + 6, w.innerWidth - h.width * .95 - 6), q = (x1 - x0) / 3;
      small.begin(5000); small.core('curious', 5000);
      small.anim(small.fly, [
        { transform: T3(0, 0, 1, 0), offset: 0, easing: OUT },
        { transform: P(x0, .75, -8, 18), offset: .08, easing: FALL }, { transform: P(x0, .75, 0, 0), offset: .12 },
        { transform: P(x0 + q, .75, 8, 5), offset: .17 }, { transform: P(x0 + q * 2, .75, -8, 0), offset: .22 }, { transform: P(x1, .75, 6, 4), offset: .27 },
        { transform: P(x1, .75, 0, 0), offset: .3, easing: OUT }, { transform: P(x1 + 6, .75, 48, -13), offset: .37 }, { transform: P(x1 + 6, .75, 48, -13), offset: .5, easing: OUT },
        { transform: P(x1, .75, 0, 0), offset: .55 }, { transform: P((x1 + x2) / 2, .75, -8, 5), offset: .6 }, { transform: P(x2, .75, 0, 0), offset: .65, easing: SPRING },
        { transform: P(x2, 1.8, 0, 0), offset: .75 }, { transform: P(x2, 1.8, 0, 0), offset: .89, easing: OUT },
        { transform: T3((x2 - cx + s.x) / 2, Math.min(s.y, b.top - h.bottom) - 40, .8, -190), offset: .95, easing: FALL }, { transform: T3(s.x, s.y, s.k, -360), offset: 1 }], 4800);
      small.once('p-tuck', 600); small.once('p-trail', 3100);
      small.later(function () { small.look(.9, .2); }, 500);
      small.later(function () { small.look(.3, 1); }, 1500);
      small.later(function () { small.look(.9, .1); }, 2600);
      small.later(function () { small.once('p-perk', 1100); small.once('is-happy', 700); small.look(0, 0); speak(line); }, 3300);
      if (!R) {
      small.later(function () { parked = true; seat.classList.add('is-taken'); small.hold(T3(s.x, s.y, s.k, 0)); bar.classList.add('is-hot'); }, 4780);
      small.later(function () { bar.classList.remove('is-hot'); }, 5900);
      }
      /* the owner's test tap never opens the keyboard. AVA waits in the seat, then goes home if nobody types. */
      setTimeout(function () { if (parked && here === hero && !barIn.value && d.activeElement !== barIn && !small.busy()) unseat(); }, 9500);
      return true;
    }
    /* 5 · the somersault bar: fly in from the left, roll across the slot, the chat bar appears behind AVA */
    function somersault(sp) {
      sp = sp || spots.filter(function (s) { return s.kind === 'reveal'; })[0];
      if (!sp || open) return false;
      var line = cue(LINE.reveal);
      put(sp); small.cancel(); sp.seen = true;
      if (still()) { uncover(sp); speak(line, sp); return true; }
      var h = rect(small.el), s = rect(sp.el), from = -(h.left + h.width * 1.4), span = Math.max(1, h.left + h.width / 2 - s.left);
      function sx(X) { return clamp(-X / span, 0, 1); }
      var xs = [from, from * .5, from * .22, 0], cur = cover(sp);
      small.begin(2500); small.core('curious', 2500); small.once('p-tuck', 1700);
      small.onCancel = function () { uncover(sp); };   /* cut short by another move or Pause Motion: never leave the bar covered */
      small.anim(small.fly, [
        { transform: T3(xs[0], -h.height * .9, 1, -720), offset: 0, easing: 'cubic-bezier(.3,.5,.5,1)' }, { transform: T3(xs[1], 0, 1, -400), offset: .42 },
        { transform: T3(xs[2], 0, 1, -176), offset: .64 }, { transform: T3(xs[3], 0, 1, 0), offset: .86, easing: SPRING },
        { transform: T3(0, -h.height * .16, 1, 0), offset: .93, easing: FALL }, { transform: T3(0, 0, 1, 0), offset: 1 }], 2200);
      small.anim(cur, [
        { transform: 'scaleX(' + sx(xs[0]) + ')', offset: 0, easing: 'cubic-bezier(.3,.5,.5,1)' }, { transform: 'scaleX(' + sx(xs[1]) + ')', offset: .42 },
        { transform: 'scaleX(' + sx(xs[2]) + ')', offset: .64 }, { transform: 'scaleX(0)', offset: .86 }, { transform: 'scaleX(0)', offset: 1 }], 2200, { fill: 'forwards' });
      small.later(function () { small.onCancel = null; uncover(sp); small.once('is-happy', 600); small.once('p-perk', 900); speak(line, sp); }, 2230);
      return true;
    }
    function cover(sp) {
      uncover(sp);
      sp.curtain = make('span', 'aa-curtain', null, { 'aria-hidden': 'true' }); sp.el.appendChild(sp.curtain);
      return sp.curtain;
    }
    function uncover(sp) { if (sp.curtain && sp.curtain.parentNode) sp.curtain.parentNode.removeChild(sp.curtain); sp.curtain = null; }
    var MOVES = {
      /* 1 · rim peek */
      peek: function () { put(hero); view(el); hideSay(); var l = cue(LINE.peek); small.peek({ line: function () { speak(l, hero); } }); return true; },
      /* 2 · hop and squash */
      hop: function () { put(hero); view(el); hideSay(); var l = cue(LINE.hop); small.hop(); if (still()) speak(l, hero); else small.later(function () { speak(l, hero); }, 1350); return true; },
      /* 3 · charge, then the burst, then the chat opens with AVA's comeback */
      kaboom: function () {
        put(hero); view(el); tick(); speak(cue(LINE.kaboom), hero, 1500); small.el.classList.add('is-full'); small.part('p-perk', 1300);
        setTimeout(function () { small.el.classList.remove('is-full'); if (open) return; hideSay(); small.kaboom({ roll: roll, quiet: true }); setTimeout(function () { show(false, true); }, still() ? 0 : 420); }, still() ? 600 : 1500);
        return true;
      },
      parkour: function () { put(hero.el === barHost ? hero : (spots.filter(function (s) { return s.kind === 'ask'; })[0] || hero)); view(railOf('rail') || bar); return parkour(); },
      somersault: function () { var sp = spots.filter(function (s) { return s.kind === 'reveal'; })[0]; if (!sp) return false; view(sp.el); return somersault(sp); },
      /* 6 · one emoji and the real steps: a practice question through the practice service */
      steps: function () { return send(T.practiceQ, false, practice); },
      /* 7 · an upset visitor: the same guard a typed message trips, shown on a draft that is never sent */
      upset: function () {
        if (open) return false;
        put(hero); view(el); hideSay(); cycle(true); concerned = true; small.stepBack();
        setTimeout(function () { if (!concerned || barIn.value) return; concerned = false; small.recover(); cycle(); }, opt.upsetFor || 2600);
        return true;
      },
      /* 8 · the quiet-time note, on demand */
      nudge: function () { if (open) return false; put(hero); view(el); hideSay(); nudge(); return true; },
      /* typing, then working: the words land in the box (AVA leans in, no mic color), then the practice question goes through its three stages */
      typing: function () {
        if (!open) show(true);
        if (state === 'submitted' || state === 'working') return false;
        askIn.value = T.practiceQ; typing(askIn, big);
        clearTimeout(demoT); demoT = setTimeout(function () { if (!open || askIn.value !== T.practiceQ) return; askIn.value = ''; send(T.practiceQ, false, practice); }, still() ? 500 : 1700);
        return true;
      },
      /* listening, then speaking, on a practice rhythm. It says so. No mic and no call. */
      voice: function () {
        if (!open) show(true);
        if (talkT || state === 'submitted' || state === 'working') return false;
        clearTimeout(demoT); note.textContent = T.voiceDemo; big.recover(); set('listening'); big.state('listening', sim);
        demoT = setTimeout(function () {
          if (!open || state !== 'listening' || talkT) return;
          set('speaking'); big.state('speaking', sim);
          demoT = setTimeout(function () { if (open && state === 'speaking' && !talkT) { big.state('idle'); set('idle'); note.textContent = ''; } }, 3200);
        }, 2600);
        return true;
      },
      /* a failed request: AVA cools, steps back and shows the calm way forward */
      fail: function () { return send(T.failQ, false, broken); }
    };
    function broken() { return new Promise(function (ok, no) { setTimeout(no, 500); }); }
    broken.staged = true;

    /* ================= one traveling AVA: whichever spot is on screen gets it ================= */
    function arrive(sp) {
      put(sp); sp.seen = true;
      if (sp.kind === 'reveal') { somersault(sp); return; }
      if (sp.kind === 'ask') { small.pop(); small.then(function () { if (here === sp && !open) parkour(); }); return; }
      small.pop();
      small.then(function () {
        if (here !== sp || open) return;
        if (sp.kind === 'price') { small.core('curious', 1700); if (sp.target) small.lookAt(sp.target); small.lean(sp.target && rect(sp.target).left > rect(small.el).left ? 7 : -7, 1500); small.part('p-perk', 1500); small.later(function () { small.rest(); }, 1700); }
        else if (sp.kind === 'footer') small.wave();
        else { small.wave(); }
        speak(sp.line || (LINE[sp.kind] != null ? cue(LINE[sp.kind]) : cue(cueAt++)), sp);
      });
    }
    function pick() {
      clearTimeout(pickT);
      pickT = setTimeout(function () {
        if (open || d.activeElement === barIn || barIn.value) { pick(); return; }
        if (small.busy() && here && here.ratio > .2) { pick(); return; }
        var mid = w.innerHeight / 2, best = null, bd = 1e9;
        spots.forEach(function (sp) { if (sp.ratio < .6) return; var r = rect(sp.el), dist = Math.abs(r.top + r.height / 2 - mid); if (dist < bd) { bd = dist; best = sp; } });
        charge(here && here.ratio > .5);
        if (best && best !== here) arrive(best);
      }, 260);
    }
    function travel() {
      if (!w.IntersectionObserver || io) return me;
      io = new IntersectionObserver(function (list) {
        list.forEach(function (en) { spots.forEach(function (sp) { if (sp.el === en.target) sp.ratio = en.intersectionRatio; }); });
        if (me.auto) pick(); else charge(here && here.ratio > .5);
      }, { threshold: [0, .2, .4, .6, .8, 1] });
      spots.forEach(function (sp) { io.observe(sp.el); });
      return me;
    }

    /* ================= the short tour: real sound, only after a tap ================= */
    function tour(box, data) {
      var b = make('button', 'aa-tour', null, { type: 'button', 'aria-pressed': 'false', 'data-event': 'tour_play' }), lab = make('span', 'aa-tour-l', T.tour), time = make('span', 'aa-tour-t', '', { 'aria-hidden': 'true' });
      var icon = make('span', 'aa-tour-i', null, { 'aria-hidden': 'true' }); icon.innerHTML = PLAY;
      b.appendChild(icon); b.appendChild(lab); b.appendChild(time);
      var readB = make('button', 'aa-tour-r', T.tourRead, { type: 'button', 'aria-expanded': 'false' }), text = make('p', 'aa-tour-w', null, { hidden: '' }), status = make('p', 'aa-sr', null, { role: 'status' });
      var au = null, key = '', tk = 0, playing = false, t = { el: b, text: text };
      box.classList.add('aa-dock', 'aa-tourbox'); box.setAttribute('data-brand', brand);
      box.appendChild(b); box.appendChild(readB); box.appendChild(text); box.appendChild(status);
      function cur() { return data[brand] || data.ava; }
      function mmss(s) { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60); }
      function paint() {
        var D = cur(), parts = D.text.split(/(Type a question|Let's Chat)/);
        text.textContent = '';
        parts.forEach(function (p) { if (!p) return; text.appendChild(p === 'Type a question' ? make('span', 'aa-cue-type', p) : p === "Let's Chat" ? make('span', 'aa-cue-chat', p) : d.createTextNode(p)); });
        time.textContent = '0:00 / ' + mmss(D.len);
      }
      function level() { var D = cur(); if (!au) return 0; return (D.env.charCodeAt(Math.min(D.env.length - 1, Math.floor(au.currentTime / .05))) - 48) / 9; }
      function marks(ms) {
        var D = cur(), off = au && /\.mp3(\?|$)/.test(au.currentSrc || '') ? 23 : 0, a = ms >= D.type + off && ms < D.chat + off, c = ms >= D.chat + off && ms < D.end + off + 600;
        bar.classList.toggle('is-cue', a); text.classList.toggle('is-type', a);
        if (c !== hero.btn.classList.contains('is-cue')) { spots.forEach(function (sp) { sp.btn.classList.toggle('is-cue', c && sp === (here || hero)); }); text.classList.toggle('is-chat', c); if (c && !small.busy()) small.look(0, 1); }
      }
      function tickT() { if (!au) return; time.textContent = mmss(au.currentTime) + ' / ' + mmss(cur().len); marks(au.currentTime * 1000); }
      function stop(done) {
        clearInterval(tk); playing = false; b.setAttribute('aria-pressed', 'false'); b.classList.remove('is-on'); lab.textContent = T.tour;
        if (au) { try { au.pause(); if (!done) au.currentTime = 0; } catch (e) {} }
        marks(-1); if (state === 'speaking') set('idle'); small.state('idle'); time.textContent = '0:00 / ' + mmss(cur().len); t.playing = false;
      }
      function failed() { stop(); text.hidden = false; readB.setAttribute('aria-expanded', 'true'); status.textContent = T.tourFail; t.failed = true; }
      function start() {
        var D = cur();
        /* one voice at a time: no recording starts over a live talk */
        if (talkT || (w.avaSession && w.avaSession.busy())) { status.textContent = T.tourBusy; lab.textContent = T.tourBusy; setTimeout(function () { if (!b.classList.contains('is-on')) lab.textContent = T.tour; }, 2600); return; }
        if (!au || key !== brand) {
          if (au) { try { au.pause(); } catch (e) {} }
          au = d.createElement('audio'); au.preload = 'none'; key = brand;
          [['m4a', 'audio/mp4'], ['mp3', 'audio/mpeg']].forEach(function (f) { var s = d.createElement('source'); s.src = D.src + '.' + f[0]; s.type = f[1]; au.appendChild(s); });
          au.addEventListener('playing', function () { playing = true; t.playing = true; if (state === 'idle') set('speaking'); small.state('speaking', level); clearInterval(tk); tk = setInterval(tickT, 100); });
          au.addEventListener('ended', function () { stop(true); });
          au.addEventListener('pause', function () { if (playing && !au.ended) stop(); });   /* a live talk took the floor */
          au.addEventListener('error', failed); au.lastChild.addEventListener('error', failed);
          t.audio = au;
        }
        b.setAttribute('aria-pressed', 'true'); b.classList.add('is-on'); lab.textContent = T.tourStop; text.hidden = false; readB.setAttribute('aria-expanded', 'true'); status.textContent = '';
        var p; try { au.currentTime = 0; } catch (e) {}
        try { p = au.play(); } catch (e) { failed(); return; }
        if (p && p.then) p.then(null, failed);
      }
      b.addEventListener('click', function () { if (b.classList.contains('is-on')) stop(); else start(); });
      readB.addEventListener('click', function () { var on = text.hidden; text.hidden = !on; readB.setAttribute('aria-expanded', on ? 'true' : 'false'); });
      t.stop = stop; t.paint = paint; t.level = level; paint(); me.tours.push(t);
      return t;
    }

    words();
    me = el.__aa = {
      el: el, chat: chat, bar: bar, input: barIn, seat: seat, log: log, cheers: cheers, said: [], tours: [], spots: spots, auto: false,
      open: function () { show(false); return me; }, close: function () { hide(); return me; },
      send: send, nudge: nudge, speak: speak, small: small, big: big, char: function () { return open ? big : small; },
      state: function () { return state; }, isOpen: function () { return open; }, at: function () { return here; }, parked: function () { return parked; },
      move: function (name) { if (!MOVES[name]) return false; if (open && !/^(steps|typing|voice|fail)$/.test(name)) return false; return MOVES[name](); },
      spot: spot, travel: travel, tour: tour, arrive: arrive, home: function () { put(hero); small.pop(); return me; },
      mood: function (m) { mood = m || ''; if (mood === 'calm') big.stepBack(); else big.recover(); return me; },
      setBrand: function (b) {
        if (!WHO[b]) return me;
        if (b !== brand) {
          /* a new brand starts a clean chat: no answer from one brand shows under another */
          if (pending) pending.drop();
          endTalk(); clearTimeout(demoT); talked = false; talkSaid = false; asks = 0; mood = ''; list.textContent = ''; big.cancel(); big.recover(); big.rise(0); big.state('idle');
          if (state !== 'idle' && state !== 'draft') set('idle');
          me.tours.forEach(function (t) { t.stop(); });
        }
        var was = brand; brand = b;
        /* the talk button starts a talk for the brand on screen: a new brand gets a new button */
        if (b !== was) { var old = foot; foot = buildFoot(); chat.replaceChild(foot, old); if (open) mountTalk(); }
        [el, chat, veil, barHost].concat(spots.map(function (sp) { return sp.el; })).forEach(function (k) { if (k) k.setAttribute('data-brand', b); });
        d.querySelectorAll('.aa-tourbox').forEach(function (k) { k.setAttribute('data-brand', b); });
        me.tours.forEach(function (t) { t.paint(); }); words(); return me;
      },
      setShape: function (s) { shape = norm(s); small.shape(shape); big.shape(shape); seat.innerHTML = glyph(shape); return me; },
      setMode: function (m) {
        mode = m === 'B' ? 'B' : 'A'; hideSay(); cycles = 0;
        spots.forEach(function (sp) { sp.el.setAttribute('data-mode', mode); }); reseat(); cycle(mode !== 'B'); return me;
      },
      setRoll: function (v) { roll = !!v; return me; },
      cue: cue, brand: function () { return brand; }, shape: function () { return shape; }, mode: function () { return mode; },
      talk: function () { return { on: !!talkT, mounted: !!foot.__ck, hooked: !!gum, button: voice, foot: foot }; }, chip: function () { return [chip.getAttribute('data-k'), chipT.textContent]; }
    };
    travel(); cycle();
    return me;
  }

  w.AvaAwakens = {
    dock: dock, character: character, glyph: glyph, shapes: SHAPES, order: ORDER, norm: norm, cues: CUES, lines: LINE, fromStream: fromStream, sim: sim, tick: tick, toneOf: toneOf, words: T,
    hasVerifiedAnswer: hasVerifiedAnswer, hasVerifiedPlan: hasVerifiedPlan, practice: practice,
    pause: function (v) { paused = !!v; d.documentElement.classList.toggle('aa-paused', paused); if (paused) all.forEach(function (c) { c.cancel(); }); return paused; },
    paused: function () { return still(); }
  };
})(window, document);
