/* ava-awakens-2027.js · Dec 25 2026 · AVA Awakens v2: four character shapes, seven moves, one traveling AVA.
   Staged for the hidden /preview-ava-awakens/ page only. No live page loads this file until Shane types GO.
   Pairs with assets/css/ava-awakens-2027.css.

   var k = AvaAwakens.dock(el, { brand: 'ava', shape: 'chirp', mode: 'A' });   AVA on top of the Let's Chat pill, the typing bar and the chat
   k.open()  k.close()  k.send('a question')  k.move('peek' | 'hop' | 'kaboom' | 'parkour' | 'somersault' | 'steps' | 'upset')
   k.setBrand('aic')  k.setShape('flick')  k.setMode('B')  k.setAlt(true)  k.setRoll(false)  k.spot(el)  k.travel()  k.tour(el, data)

   var c = AvaAwakens.character(span, { shape: 'comet' });      the character alone
   c.look(x, y)  c.lookAt(el)  c.blink()  c.wink()              eyes: x and y run from -1 to 1
   c.kaboom()  c.hop()  c.peek()  c.toss('✨')  c.stepBack()  c.recover()  c.state('speaking', read)

   Every move follows a real event on the page: a tap, a key press, a question that was sent, an answer that came back.
   A step pill is shown only while that step is really happening. Answers come from /api/ask, the same service as every Ask box.
   AVA cheers only for a checked answer or a checked plan (hasVerifiedAnswer, hasVerifiedPlan). A failed or late reply never cheers.
   Nothing here opens the mic, asks for a call or sends a message to anyone. Sound plays only after a tap on the tour button.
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
  var GAZE = { working: [-.5, -.85], listening: [0, .1], speaking: [0, 0], idle: [0, 0], draft: [0, 0] };

  /* ================= the four shapes (each one is our own drawing) ================= */
  var SHAPES = {
    chirp: { name: 'AVA Chirp', tag: 'Sonic-Ears', spec: 12,
      body: 'M55 30C78 27 103 41 106 66c3 23-16 41-45 42C32 109 13 94 14 70 15 47 33 32 55 30z',
      eyes: [45, 64, 7, 10, 75, 62, 7, 10], mouth: [60, 85],
      parts: [
        { c: 'aa-tail', o: [25, 90], ink: ['M30 88c0 11-8 19-21 21 5-5 7-12 4-21z'] },
        { c: 'aa-ear aa-ear-l', o: [36, 42], ink: ['M24 49C16 35 15 17 24 10c8-6 17 1 20 14 2 8 2 14 1 20z'], lit: ['M29 40c-5-9-6-19-2-23 4-3 9 2 11 10 1 5 1 9 1 13z'], wave: ['M13 13c-4 6-5 12-4 19', 'M6 9c-6 8-7 17-6 26'] },
        { c: 'aa-ear aa-ear-r', o: [84, 38], ink: ['M72 37c-1-13 3-25 11-30 9-5 16 3 15 16-1 8-4 15-8 20z'], lit: ['M78 33c-1-9 2-17 6-20 5-3 9 3 8 11-1 5-3 9-5 12z'], wave: ['M105 10c4 6 5 12 4 19', 'M112 6c6 8 7 17 5 26'] }
      ] },
    flick: { name: 'AVA Flick', tag: 'Sound-Crest', spec: 10,
      body: 'M50 27C75 20 104 38 106 66c2 24-18 42-47 42C31 108 13 92 14 68 15 50 28 33 50 27z',
      eyes: [44, 67, 8, 11, 76, 59, 6, 8.5], mouth: [61, 86],
      parts: [
        { c: 'aa-crest', o: [54, 31], ink: ['M66 30C56 17 40 9 18 10c9 6 14 13 16 24 8-4 20-6 32-4z'], lit: ['M56 26c-8-7-17-11-27-12 6 5 9 10 11 16 5-2 10-3 16-4z'], wave: ['M12 20c-3 5-4 10-3 16', 'M5 17c-4 7-5 14-4 22'] }
      ] },
    comet: { name: 'AVA Comet', tag: 'Kinetic Tail + Gyro-Halo', spec: 21, halo: true,
      body: 'M60 40c27-2 47 10 48 31s-19 36-48 36S13 91 12 71c-1-20 21-29 48-31z',
      eyes: [44, 70, 7, 9.5, 76, 69, 7, 9.5], mouth: [60, 88],
      parts: [
        { c: 'aa-tail', o: [21, 85], ink: ['M22 76C9 77 0 86 3 97c3 10 15 12 21 4-6 2-11-2-10-8 1-5 5-8 10-9z'] }
      ] },
    wink: { name: 'AVA Wink', tag: 'Sculpted Fins', spec: 13,
      body: 'M54 30c9-1 17 0 24 3l6 6 6-3c11 8 17 19 16 32-1 24-19 40-47 40C31 108 13 92 13 68 13 46 31 32 54 30z',
      eyes: [45, 66, 7, 10, 75, 64, 7, 10], mouth: [60, 87],
      parts: [
        { c: 'aa-fin aa-fin-l', o: [19, 65], ink: ['M20 60C9 55 1 60 0 69c6 5 14 4 21-3z'], wave: ['M14 62c-5-1-8 1-10 5'] },
        { c: 'aa-fin aa-fin-r', o: [101, 65], ink: ['M100 60c11-5 19 0 20 9-6 5-14 4-21-3z'], wave: ['M106 62c5-1 8 1 10 5'] }
      ] }
  };
  var ORDER = ['chirp', 'flick', 'comet', 'wink'];

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function stop(at, v, more) { return '<stop offset="' + at + '" style="stop-color:var(' + v + ')' + (more || '') + '"/>'; }
  function paths(list, cls) { return (list || []).map(function (p, i) { return '<path class="' + cls + (i ? ' aa-w2' : '') + '" d="' + p + '"/>'; }).join(''); }
  function art(id, key) {
    var S = SHAPES[key], e = S.eyes, m = S.mouth;
    function eye(side, x, y, rx, ry) {
      return '<g class="aa-eye ' + side + '"><ellipse class="aa-open" cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '"/>' +
        '<path class="aa-arc" d="M' + (x - rx - .5) + ' ' + (y + 4) + 'Q' + x + ' ' + (y - 8) + ' ' + (x + rx + .5) + ' ' + (y + 4) + '"/></g>';
    }
    return '<defs><radialGradient id="' + id + 'a" cx=".34" cy=".24" r=".92"><stop offset="0" stop-color="#5E677C"/><stop offset=".5" stop-color="#222632"/><stop offset="1" stop-color="#07080B"/></radialGradient>' +
      '<radialGradient id="' + id + 'b" cx=".5" cy=".5" r=".5">' + stop(0, '--aa-hi') + stop(.42, '--aa-c') + stop(1, '--aa-c', ';stop-opacity:0') + '</radialGradient>' +
      '<clipPath id="' + id + 'c"><path d="' + S.body + '"/></clipPath></defs>' +
      '<g class="aa-tilt">' +
      S.parts.map(function (p) { return '<g class="aa-p ' + p.c + '" style="transform-origin:' + p.o[0] + 'px ' + p.o[1] + 'px">' + paths(p.ink, 'aa-ink') + paths(p.lit, 'aa-lit') + paths(p.wave, 'aa-wave') + '</g>'; }).join('') +
      '<path d="' + S.body + '" fill="url(#' + id + 'a)"/>' +
      '<g clip-path="url(#' + id + 'c)"><g class="aa-core"><ellipse class="aa-ember" cx="61" cy="120" rx="54" ry="40" fill="url(#' + id + 'b)"/></g>' +
      '<ellipse cx="36" cy="' + (38 + S.spec) + '" rx="27" ry="17" transform="rotate(-32 36 ' + (38 + S.spec) + ')" fill="#fff" fill-opacity=".07"/></g>' +
      '<path class="aa-rim" d="' + S.body + '" fill="none" stroke-width="3" stroke-linejoin="round"/>' +
      '<g class="aa-spec"><g transform="translate(0 ' + S.spec + ')"><path d="M26 44c5-12 14-19 27-21" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="4" stroke-linecap="round"/><circle cx="23.5" cy="54" r="2.3" fill="#fff" fill-opacity=".45"/></g></g>' +
      (S.halo ? '<g class="aa-halo"><g transform="translate(60 31) rotate(-9) scale(1 .26)"><circle class="aa-h1" r="31"/><circle class="aa-h2" r="31"/></g></g>' : '') +
      '<g class="aa-face">' + eye('aa-l', e[0], e[1], e[2], e[3]) + eye('aa-r', e[4], e[5], e[6], e[7]) +
      '<ellipse class="aa-mouth" cx="' + m[0] + '" cy="' + m[1] + '" rx="5.2" ry="3.4"/>' +
      '<path class="aa-smile" d="M' + (m[0] - 8) + ' ' + (m[1] - 3) + 'Q' + m[0] + ' ' + (m[1] + 5.5) + ' ' + (m[0] + 8) + ' ' + (m[1] - 3) + '"/>' +
      '<path class="aa-frown" d="M' + (m[0] - 7) + ' ' + (m[1] + 2.5) + 'Q' + m[0] + ' ' + (m[1] - 4.5) + ' ' + (m[0] + 7) + ' ' + (m[1] + 2.5) + '"/>' +
      '</g></g>';
  }
  /* the same shape in one flat color, for tiny sizes: the box seat, the 64px and 24px checks */
  function glyph(key) {
    var S = SHAPES[key] || SHAPES.chirp, e = S.eyes, out = '<svg class="aa-glyph" viewBox="0 0 120 120" focusable="false" aria-hidden="true">';
    S.parts.forEach(function (p) { out += (p.ink || []).map(function (q) { return '<path d="' + q + '" fill="currentColor"/>'; }).join('') + (p.wave || []).map(function (q) { return '<path d="' + q + '" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>'; }).join(''); });
    if (S.halo) out += '<ellipse cx="60" cy="31" rx="31" ry="8" transform="rotate(-9 60 31)" fill="none" stroke="currentColor" stroke-width="5"/>';
    return out + '<path d="' + S.body + '" fill="currentColor"/><ellipse class="aa-glyph-eye" cx="' + e[0] + '" cy="' + e[1] + '" rx="' + (e[2] + 1) + '" ry="' + (e[3] + 1) + '"/><ellipse class="aa-glyph-eye" cx="' + e[4] + '" cy="' + e[5] + '" rx="' + (e[6] + 1) + '" ry="' + (e[7] + 1) + '"/></svg>';
  }

  /* a stand-in talking rhythm, used only with "reduce motion" off and no real sound source given */
  function sim(t) { var s = t / 1000; return clamp((.34 + .66 * clamp(Math.sin(s * 5.1) * .6 + Math.sin(s * 1.7 + 1) * .5 + .45, 0, 1)) * (.45 + .55 * Math.abs(Math.sin(s * 7.3))), 0, 1); }
  /* sound levels from a real stream. Used only after the visitor starts a talk. */
  function fromStream(stream) {
    var AC = w.AudioContext || w.webkitAudioContext; if (!AC || !stream) return null;
    var ctx, an, node, buf;
    try { ctx = new AC(); an = ctx.createAnalyser(); an.fftSize = 256; an.smoothingTimeConstant = .6; node = ctx.createMediaStreamSource(stream); node.connect(an); buf = new Uint8Array(an.frequencyBinCount); if (ctx.state === 'suspended') ctx.resume(); } catch (e) { return null; }
    function read() { var s = 0, i; an.getByteFrequencyData(buf); for (i = 2; i < 40; i++) s += buf[i]; return Math.min(1, s / 38 / 140); }
    read.stop = function () { try { node.disconnect(); ctx.close(); } catch (e) {} };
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

  /* ================= the character ================= */
  function character(host, opt) {
    opt = opt || {};
    var id = 'aa' + (++n) + '-', timers = [], anims = [], poseT = 0, loop = 0, read = null, lv = 0, half = false, busy = false, queued = null, state = 'idle', trackT = 0, shape = SHAPES[opt.shape] ? opt.shape : 'chirp', me;
    host.classList.add('aa'); host.setAttribute('aria-hidden', 'true'); host.setAttribute('data-state', 'idle'); host.setAttribute('data-shape', shape);
    host.innerHTML = '<span class="aa-fly"><span class="aa-rig"><svg viewBox="0 0 120 120" focusable="false" aria-hidden="true">' + art(id, shape) + '</svg></span><span class="aa-fx"></span></span>';
    var fly = host.firstChild, rig = fly.firstChild, fx = fly.lastChild;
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
        if (!still() && !d.hidden && !busy && !trackT && !me.off && !host.classList.contains('is-back') && host.offsetParent !== null) {
          if (state === 'idle') idlePose(); else if (state === 'working' || state === 'listening' || state === 'draft') blink();
        }
        wait();
      }, 2300 + Math.random() * 3100);
    }
    function frame(t) {
      loop = raf(frame);
      if (still()) { if (lv !== .5) { lv = .5; host.style.setProperty('--lv', '.5'); } return; }   /* Pause Motion mid-tour: hold the still level */
      half = !half; if (half) return;
      var v = read ? read(t) : sim(t); if (v && v.length) v = (v[0] + v[1] + v[2] + v[3] + v[4]) / 5;
      lv += (clamp(v || 0, 0, 1) - lv) * .5; host.style.setProperty('--lv', lv.toFixed(3));
    }
    me = {
      el: host, fly: fly, off: false,
      busy: function () { return busy; },
      shape: function (s) {
        if (s === undefined) return shape;
        if (!SHAPES[s] || s === shape) return me;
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
      /* the tap: 65ms down, one ring of light and eight sparks, a spring out, and a full roll when asked. 380ms. */
      kaboom: function (o) {
        o = o || {};
        if (!o.quiet) tick();
        if (still()) return me;
        begin(760); once('is-boom', 740); once('is-press', 380); once('p-perk', 700);
        if (o.roll) A(fly, [{ transform: T3(0, 0, 1, 0) }, { transform: T3(0, 0, 1, 360) }], 380, { easing: 'cubic-bezier(.3,.1,.25,1)' });
        var s = '<span class="aa-boom"><i class="aa-ring"></i><i class="aa-ring aa-r2"></i>', i;
        for (i = 0; i < 8; i++) s += '<i class="aa-spark" style="--a:' + (i * 45 + 22) + 'deg"></i>';
        spawn(s + '</span>', 480);
        later(function () { once('is-happy', 320); }, 300);
        return me;
      },
      press: function () { return me.kaboom({}); },
      /* squat, leap to 1.85 times inside the reserved zone, land like a marshmallow, glance down at the button */
      hop: function () {
        if (still()) return me;
        begin(2150); once('p-perk', 1000);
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
        begin(3700);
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
      /* throw one emoji up and watch it go */
      toss: function (emoji, side) {
        /* with motion off the emoji is a still badge beside AVA for a moment: no throw, no bounce */
        if (still()) { var b = spawn('<span class="aa-toss is-badge"><span></span></span>', 1400); b.firstChild.textContent = emoji || '\u2728'; return me; }
        side = side < 0 ? -1 : 1; begin(1350); once('is-throw', 600);
        var k = spawn('<span class="aa-toss"><span></span></span>', 1270); k.firstChild.textContent = emoji || '\u2728'; k.style.setProperty('--tx', (.72 * side).toFixed(2));
        later(function () { look(.25 * side, -1); }, 110); later(function () { look(.7 * side, -.9); }, 420);
        later(function () { look(.95 * side, -.3); }, 780); later(function () { look(0, 0); blink(); }, 1180);
        return me;
      },
      /* a compliment: one small heart, a grin and a happy hop */
      love: function () {
        if (still()) return me;
        begin(1500); once('is-bounce', 900); once('is-happy', 1300); once('is-smile', 1300); once('p-wag', 1000);
        var k = spawn('<span class="aa-toss"><span></span></span>', 1270); k.firstChild.textContent = '\u2764\uFE0F'; k.style.setProperty('--tx', '.6');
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
      wave: function () { if (still()) return me; begin(1500); once('p-wave', 1400); once('p-wag', 1400); once('is-rock', 1000); once('is-smile', 1300); return me; },
      /* pop in at a new spot */
      pop: function () { if (still()) return me; begin(520); A(fly, [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.08)', opacity: 1, offset: .6, easing: SPRING }, { transform: 'scale(1)', opacity: 1 }], 480); return me; },
      /* an upset or urgent visitor: every joke stops, the ears or crest or fins droop, the glow goes to calm slate, AVA steps back */
      stepBack: function () {
        cancel(); host.setAttribute('data-mood', 'calm'); POSE.forEach(function (c) { host.classList.add(c); }); look(0, .35);
        return me;
      },
      recover: function () {
        var was = host.classList.contains('is-back');
        POSE.forEach(function (c) { host.classList.remove(c); }); host.removeAttribute('data-mood'); rest();
        if (was && !still()) { begin(600); once('is-nod', 560); }
        return me;
      },
      upset: function () { return host.classList.contains('is-back'); },
      /* the wake-up after a long quiet: look up, puff three dots, the note appears, a small spring, eyes to the pill */
      nudge: function (step) {
        step = step || {};
        if (still()) { if (step.bubble) step.bubble(); return me; }
        begin(3000); look(.1, -.9);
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
      state: function (s, source) {
        s = GAZE[s] ? s : 'idle'; state = s; host.setAttribute('data-state', s);
        caf(loop); loop = 0; read = source || null;
        if (s === 'listening' || s === 'speaking') { if (still()) host.style.setProperty('--lv', '.5'); else loop = raf(frame); }
        else { lv = 0; host.style.removeProperty('--lv'); }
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
      destroy: function () { cancel(); clearTimeout(poseT); clearTimeout(trackT); caf(loop); var i = all.indexOf(me); if (i > -1) all.splice(i, 1); host.innerHTML = ''; }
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
    fail: 'That did not go through. Tap Try again, or call us anytime.', voiceSoon: 'Voice turns on here after your GO. Type for now.',
    practiceQ: 'How would you answer my phones?', practice: 'Here is a practice plan. It shows how a checked plan lands.', planNote: 'Practice example only.',
    tour: 'Hear how it works (12s)', tourStop: 'Stop', tourRead: 'Read the words', tourFail: 'Sound did not start. Here are the words.'
  };
  /* the fifteen lines from the notes folder, in their order there. Line 2 has two spellings; Shane picks one. */
  var CUES = ["I'm not just here to look cute.", 'Go ahead. Push my buttons.', 'I can do more than bounce.', 'Small button. Big ideas.', "I'm good on the phone. Put me to work.",
    "Psst. I'm more than a button.", 'You found me. Now what?', "I've got ideas for your phones.", "Bet you've got a good question.", 'Think you can stump me?',
    'I was made for questions.', 'A little tap could be interesting.', 'Your toughest phone question. Go.', 'Fancy a chat?', 'Show me how your phones work.'];
  var ALT = 'Go ahead and push my buttons.', POKE = 'Poke me. I talk back.', PSST = 'Psst. Down here.';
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
  var OURS = /https:\/\/(?:www\.)?(?:aivoiceagency\.ai|ai100x\.ai|aichauffeur\.ai)(?:\/[^\s<>"')]*)?/g;
  function tab(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } }

  /* ================= the dock, the spots and the chat ================= */
  function dock(el, opt) {
    opt = opt || {};
    if (el.__aa) return el.__aa;
    var host = el.closest ? el.closest('[data-brand]') : null;
    var brand = opt.brand || el.getAttribute('data-brand') || (host && host.getAttribute('data-brand')) || 'ava'; if (!WHO[brand]) brand = 'ava';
    var shape = SHAPES[opt.shape] ? opt.shape : 'chirp', mode = opt.mode === 'B' ? 'B' : 'A', alt = !!opt.alt, roll = opt.roll !== false;
    var API = opt.api || '/api/ask', uid = 'aaq' + (++n);
    var state = 'idle', open = false, mood = '', asks = 0, typedAt = 0, pending = null, talked = false, turns = 0, concerned = false, parked = false;
    var nudgeMs = opt.nudgeAfter == null ? 45000 : opt.nudgeAfter, quiet = 0, nudged = !opt.nudgeAgain && tab('aa-nudged') === '1', clock = 0, cueAt = 0, me;
    var log = [], cheers = [], spots = [], here = null, io = null, pickT = 0, cycleT = 0, cycles = 0, held = 0, pokeAt = 0;

    function net(q, ctx) {
      return w.fetch(API, { method: 'POST', credentials: 'omit', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, signal: ctx.signal,
        body: JSON.stringify({ q: q, brand: ctx.brand, page: location.pathname }) }).then(function (r) { return r.ok ? r.json() : null; });
    }
    function cue(i) { var c = CUES[((i % CUES.length) + CUES.length) % CUES.length]; return c === CUES[1] && alt ? ALT : c; }

    /* ---- the hero: AVA on top of the pill, one button ---- */
    var smallEl = make('span'), pillA = make('span', 'aa-pill-a', T.chat), pillB = make('span', 'aa-pill-b', '', { 'aria-hidden': 'true' });
    var pill = make('span', 'aa-pill', null, null, pillA, pillB);
    var go = make('button', 'aa-go', null, { type: 'button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'data-event': 'chat_open_dock' }, smallEl, pill);
    var zone = make('div', 'aa-zone');
    el.classList.add('aa-dock'); el.setAttribute('data-brand', brand); el.setAttribute('data-state', 'idle'); el.setAttribute('data-mode', mode);
    el.appendChild(make('div', 'aa-stage', null, null, zone, go)); el.appendChild(make('p', 'aa-line', T.line));
    var small = character(smallEl, { shape: shape });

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
    var voice = make('button', 'aa-voice', null, { type: 'button', 'data-event': 'chat_voice_tap' }); voice.innerHTML = MIC + '<span></span>'; voice.lastChild.textContent = T.voice;
    var note = make('p', 'aa-note', null, { role: 'status' });
    var chat = make('section', 'aa-chat', null, { role: 'dialog', 'aria-modal': 'false', tabindex: '-1', hidden: '', 'data-brand': brand },
      make('header', 'aa-head', null, null, bigEl, who, x), list, steps, ask, make('div', 'aa-foot', null, null, voice, note), sr);
    var veil = make('div', 'aa-veil', null, { hidden: '', 'data-brand': brand });
    d.body.appendChild(veil); d.body.appendChild(chat);
    var big = character(bigEl, { shape: shape }); big.off = true;

    function words() {
      var W = WHO[brand];
      who.textContent = ''; who.appendChild(make('b', null, W)); who.appendChild(d.createTextNode(' \u00b7 ' + T.line));
      chat.setAttribute('aria-label', 'Chat with ' + W);
      spots.forEach(function (sp) { sp.btn.setAttribute('aria-label', T.chat + ' with ' + W + '. ' + T.line); });
    }
    function set(s) { state = s; el.setAttribute('data-state', s); chat.setAttribute('data-state', s); log.push(s); if (log.length > 80) log.shift(); }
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
      sp.btn.addEventListener('click', function () { tapped(sp); });
      sp.bubGo.addEventListener('click', function () { tapped(sp); });
      sp.bubX.addEventListener('click', function () { hideSay(sp); if (here === sp) small.blink(); });
      ['pointerdown', 'touchstart'].forEach(function (ev) { sp.btn.addEventListener(ev, function () { held = Date.now() + 6000; }, { passive: true }); });
      if (node !== el) { node.classList.add('aa-dock', 'aa-spot'); node.setAttribute('data-brand', brand); node.setAttribute('data-mode', mode); }
      spots.push(sp); if (io) io.observe(node); words();
      return sp;
    }
    var hero = spot(el, { kind: 'hero', btn: go, perch: go, pill: pill, zone: zone });
    here = hero;
    /* the tap on AVA or its pill: the burst, the click you can feel, then the chat opens with AVA's comeback */
    function tapped(sp) {
      if (open) return;
      held = 0; hideSay(); unseat(true);
      if (here === sp) small.kaboom({ roll: roll }); else tick();
      setTimeout(function () { show(false, true); }, still() || here !== sp ? 0 : 400);
    }
    function put(sp) {
      if (here === sp) return;
      unseat(true); small.cancel(); small.recover(); hideSay();
      if (sp === hero) go.insertBefore(small.el, pill); else sp.perch.appendChild(small.el);
      here = sp; cycles = Math.min(cycles, CUES.length - 3);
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
      }
      if (state !== 'idle' && state !== 'draft' && state !== 'result' && state !== 'error') return;
      if (!has) { if (state === 'draft') { set('idle'); c.state('idle'); } return; }
      if (state !== 'draft') { set('draft'); c.state('draft'); }
      if (c.busy() || concerned) return;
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
      steps.textContent = ''; steps.setAttribute('data-rows', run.staged ? '3' : '2'); set('submitted');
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
        set('error'); big.state('idle'); big.worry(); say(T.fail);
      }
      function next(label) { if (!turn.live) return; shown++; step(label); if (shown > 1 && state !== 'working') { set('working'); big.state('working'); } }
      try { t = run(q, { brand: brand, signal: ctl ? ctl.signal : undefined, step: next, wait: opt.practiceWait }); } catch (e) { t = null; }
      if (!t || !t.then) { fail(); return true; }
      /* the question is on its way: one small sign that AVA took it */
      next(T.s1); asks++;
      if (mood === 'calm') big.look(0, .35); else if (tone === 'warm') big.love(); else big.toss(asks % 2 ? '\ud83d\udc4d' : '\u2728');
      if (!run.staged) slow = setTimeout(function () { if (turn.live && shown === 1) next(T.work); }, 350);
      out = setTimeout(function () { if (ctl) { try { ctl.abort(); } catch (e) {} } fail(); }, opt.timeout || 9000);
      t.then(null, function () { return null; }).then(function (j) {
        if (!turn.live) return;
        if (!j || j.ok !== true || typeof j.reply !== 'string' || !j.reply.trim()) { fail(); return; }
        /* both gates read the turn while it is still the live one */
        var okA = hasVerifiedAnswer(j, turn), okP = hasVerifiedPlan(j, turn);
        end(); if (!open) { set('idle'); cheers.push('none'); return; }
        msg(j.reply); if (okP) card(j.plan);
        set('result'); big.state('idle'); cheers.push(mood === 'calm' ? 'calm' : okP ? 'plan' : okA ? 'answer' : 'none');
        big.then(function () {
          if (state !== 'result' && state !== 'idle' && state !== 'draft') return;
          if (mood === 'calm') { if (!still()) { big.begin(600); big.once('is-nod', 560); } }
          else if (okP) { big.kaboom({ roll: roll, quiet: true }); big.later(function () { big.once('is-smile', 900); big.once('p-wag', 900); }, 420); }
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
      if (!still() && !typed) big.bounce();
      fit(); list.scrollTop = list.scrollHeight;
      /* a mouse or keyboard visitor lands in the box. A phone keeps its keyboard down until the visitor taps the box. */
      var fine = w.matchMedia && w.matchMedia('(hover:hover) and (pointer:fine)').matches;
      try { (fine ? askIn : chat).focus({ preventScroll: true }); } catch (e) {}
    }
    function hide() {
      if (!open) return; open = false;
      if (pending) pending.drop();
      steps.textContent = ''; chat.hidden = true; veil.hidden = true; chat.classList.remove('is-in'); chat.style.height = ''; chat.style.bottom = '';
      spots.forEach(function (sp) { sp.btn.setAttribute('aria-expanded', 'false'); });
      big.cancel(); big.state('idle'); big.off = true; small.el.classList.remove('is-away'); small.off = false; small.state('idle'); concerned = false; small.recover();
      set('closed'); set('idle');
      try { (here || hero).btn.focus({ preventScroll: true }); } catch (e) {}
      if (!still()) small.nod();
      cycle();
    }
    x.addEventListener('click', hide); veil.addEventListener('click', hide);
    chat.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); hide(); } });
    voice.addEventListener('click', function () { note.textContent = opt.voiceNote || T.voiceSoon; if (opt.onVoice) opt.onVoice(me); });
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
    function parkour() {
      if (!barHost || open) return false;
      unseat(true); small.cancel(); hideSay();
      var line = cue(12);
      if (still()) { speak(line); return true; }
      var h = rect(small.el), b = rect(bar), i = rect(barIn), s = seatAt(), cx = h.left + h.width / 2;
      function P(X, k, r, lift) { return T3(X - cx, b.top - h.bottom + h.height * k * .1 - (lift || 0), k, r); }
      var x0 = b.left + 34, x1 = i.left + i.width * .5, x2 = clamp(b.right - 34, h.width * .95 + 6, w.innerWidth - h.width * .95 - 6), q = (x1 - x0) / 3;
      small.begin(5000);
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
      small.later(function () { parked = true; seat.classList.add('is-taken'); small.hold(T3(s.x, s.y, s.k, 0)); bar.classList.add('is-hot'); }, 4780);
      small.later(function () { bar.classList.remove('is-hot'); }, 5900);
      /* the owner's test tap never opens the keyboard. AVA waits in the seat, then goes home if nobody types. */
      setTimeout(function () { if (parked && here === hero && !barIn.value && d.activeElement !== barIn && !small.busy()) unseat(); }, 9500);
      return true;
    }
    /* 5 · the somersault bar: fly in from the left, roll across the slot, the chat bar appears behind AVA */
    function somersault(sp) {
      sp = sp || spots.filter(function (s) { return s.kind === 'reveal'; })[0];
      if (!sp || open) return false;
      var line = (pokeAt++ % 2) ? POKE : cue(6);
      put(sp); small.cancel(); sp.seen = true;
      if (still()) { uncover(sp); speak(line, sp); return true; }
      var h = rect(small.el), s = rect(sp.el), from = -(h.left + h.width * 1.4), span = Math.max(1, h.left + h.width / 2 - s.left);
      function sx(X) { return clamp(-X / span, 0, 1); }
      var xs = [from, from * .5, from * .22, 0], cur = cover(sp);
      small.begin(2500); small.once('p-tuck', 1700);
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
      peek: function () { put(hero); view(el); hideSay(); var l = cue(0); small.peek({ line: function () { speak(l, hero); } }); return true; },
      /* 2 · hop and squash */
      hop: function () { put(hero); view(el); hideSay(); var l = cue(2); small.hop(); if (still()) speak(l, hero); else small.later(function () { speak(l, hero); }, 1350); return true; },
      /* 3 · charge, then the burst, then the chat opens with AVA's comeback */
      kaboom: function () {
        put(hero); view(el); tick(); speak(cue(1), hero, 1500); small.el.classList.add('is-full'); small.part('p-perk', 1300);
        setTimeout(function () { small.el.classList.remove('is-full'); if (open) return; hideSay(); small.kaboom({ roll: roll, quiet: true }); setTimeout(function () { show(false, true); }, still() ? 0 : 420); }, still() ? 600 : 1500);
        return true;
      },
      parkour: function () { put(hero.el === barHost || !barHost ? hero : (spots.filter(function (s) { return s.kind === 'ask'; })[0] || hero)); view(bar); return parkour(); },
      somersault: function () { var sp = spots.filter(function (s) { return s.kind === 'reveal'; })[0]; if (!sp) return false; view(sp.el); return somersault(sp); },
      /* 6 · one emoji and the real steps: a practice question through the practice service */
      steps: function () { return send(T.practiceQ, false, practice); },
      /* 7 · an upset visitor: the same guard a typed message trips, shown on a draft that is never sent */
      upset: function () {
        if (open) return false;
        put(hero); view(el); hideSay(); cycle(true); concerned = true; small.stepBack();
        setTimeout(function () { if (!concerned || barIn.value) return; concerned = false; small.recover(); cycle(); }, opt.upsetFor || 2600);
        return true;
      }
    };

    /* ================= one traveling AVA: whichever spot is on screen gets it ================= */
    function arrive(sp) {
      put(sp); sp.seen = true;
      if (sp.kind === 'reveal') { somersault(sp); return; }
      if (sp.kind === 'ask') { small.pop(); small.then(function () { if (here === sp && !open) parkour(); }); return; }
      small.pop();
      small.then(function () {
        if (here !== sp || open) return;
        if (sp.kind === 'price') { if (sp.target) small.lookAt(sp.target); small.lean(sp.target && rect(sp.target).left > rect(small.el).left ? 7 : -7, 1500); small.part('p-perk', 1500); small.later(function () { small.rest(); }, 1700); }
        else if (sp.kind === 'footer') small.wave();
        else { small.wave(); }
        speak(sp.line || cue(cueAt++), sp);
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
        if (!au || key !== brand) {
          if (au) { try { au.pause(); } catch (e) {} }
          au = d.createElement('audio'); au.preload = 'none'; key = brand;
          [['m4a', 'audio/mp4'], ['mp3', 'audio/mpeg']].forEach(function (f) { var s = d.createElement('source'); s.src = D.src + '.' + f[0]; s.type = f[1]; au.appendChild(s); });
          au.addEventListener('playing', function () { playing = true; t.playing = true; if (state === 'idle') set('speaking'); small.state('speaking', level); clearInterval(tk); tk = setInterval(tickT, 100); });
          au.addEventListener('ended', function () { stop(true); });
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
      move: function (name) { if (!MOVES[name]) return false; if (name !== 'steps' && open) return false; return MOVES[name](); },
      spot: spot, travel: travel, tour: tour, arrive: arrive, home: function () { put(hero); small.pop(); return me; },
      mood: function (m) { mood = m || ''; if (mood === 'calm') big.stepBack(); else big.recover(); return me; },
      setBrand: function (b) {
        if (!WHO[b]) return me;
        if (b !== brand) {
          /* a new brand starts a clean chat: no answer from one brand shows under another */
          if (pending) pending.drop();
          talked = false; asks = 0; mood = ''; list.textContent = ''; big.cancel(); big.recover(); big.state('idle');
          if (state !== 'idle' && state !== 'draft') set('idle');
          me.tours.forEach(function (t) { t.stop(); });
        }
        brand = b;
        [el, chat, veil, barHost].concat(spots.map(function (sp) { return sp.el; })).forEach(function (k) { if (k) k.setAttribute('data-brand', b); });
        d.querySelectorAll('.aa-tourbox').forEach(function (k) { k.setAttribute('data-brand', b); });
        me.tours.forEach(function (t) { t.paint(); }); words(); return me;
      },
      setShape: function (s) { if (!SHAPES[s]) return me; shape = s; small.shape(s); big.shape(s); seat.innerHTML = glyph(s); return me; },
      setMode: function (m) {
        mode = m === 'B' ? 'B' : 'A'; hideSay(); cycles = 0;
        spots.forEach(function (sp) { sp.el.setAttribute('data-mode', mode); }); reseat(); cycle(mode !== 'B'); return me;
      },
      setAlt: function (v) { alt = !!v; return me; }, setRoll: function (v) { roll = !!v; return me; },
      cue: cue, brand: function () { return brand; }, shape: function () { return shape; }, mode: function () { return mode; }
    };
    travel(); cycle();
    return me;
  }

  w.AvaAwakens = {
    dock: dock, character: character, glyph: glyph, shapes: SHAPES, order: ORDER, cues: CUES, fromStream: fromStream, tick: tick, toneOf: toneOf, words: T,
    hasVerifiedAnswer: hasVerifiedAnswer, hasVerifiedPlan: hasVerifiedPlan, practice: practice,
    pause: function (v) { paused = !!v; d.documentElement.classList.toggle('aa-paused', paused); if (paused) all.forEach(function (c) { c.cancel(); }); return paused; },
    paused: function () { return still(); }
  };
})(window, document);
