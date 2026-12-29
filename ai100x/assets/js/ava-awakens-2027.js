/* ava-awakens-2027.js · Dec 26 2026 · AVA Awakens v4: Chirp the pearl-white chat bubble, six color states, real talk, one traveling AVA.
   Staged for the hidden /preview-ava-awakens/ page only. No live page loads this file until Shane types GO.
   Pairs with assets/css/ava-awakens-2027.css.

   var k = AvaAwakens.dock(el, { brand: 'ava', mode: 'A' });     AVA on top of the Let's Chat pill, the typing bar and the chat
   k.open()  k.close()  k.send('a question')  k.move('peek' | 'hop' | 'kaboom' | 'parkour' | 'somersault' | 'steps' | 'upset' | 'nudge' | 'typing' | 'voice' | 'fail')
   k.setBrand('aic')  k.setShape('flick')  k.setMode('B')  k.setRoll(false)  k.spot(el)  k.travel()  k.tour(el, data)

   var c = AvaAwakens.character(span, { brand: 'aic' });      the character alone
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
  /* a plain count of what Chirp did, for the page checks: moves started, notes shown, hellos said */
  var STAT = w.__aaStat = w.__aaStat || { moves: 0, bubbles: 0 };
  var raf = w.requestAnimationFrame ? w.requestAnimationFrame.bind(w) : function (f) { return setTimeout(function () { f(Date.now()); }, 33); };
  var caf = w.cancelAnimationFrame ? w.cancelAnimationFrame.bind(w) : clearTimeout;
  var n = 0, all = [];
  var SPRING = 'cubic-bezier(.34,1.56,.64,1)', OUT = 'cubic-bezier(.2,.8,.3,1)', FALL = 'cubic-bezier(.55,0,.9,.45)';
  var ONCE = ['is-blink', 'is-wink', 'is-happy', 'is-smile', 'is-worry', 'is-bright', 'is-boom', 'is-breath', 'is-rock', 'is-nod', 'is-press', 'is-throw', 'is-bounce', 'is-lean', 'is-behind',
    'p-perk', 'p-tuck', 'p-wag', 'p-wave', 'p-point', 'p-trail', 'p-shrug'];
  var POSE = ['p-droop', 'is-frown', 'is-back'];
  var CORE = { idle: 'calm', draft: 'draft', working: 'think', listening: 'listen', speaking: 'speak' };
  var GAZE = { working: [-.5, -.85], listening: [0, .1], speaking: [0, 0], idle: [0, 0], draft: [0, 0] };

  /* ================= one character: Chirp, the pearl-white chat bubble (drawn by chirp-2027.js, window.AVAPuff) ================= */
  var SHAPES = { chirp: { name: 'Chirp' } }, ORDER = ['chirp'];
  function norm() { return 'chirp'; }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  /* the still Chirp in the brand color: the seat in the typing box and every small check */
  function glyph(brand) { return w.AVAPuff ? w.AVAPuff.svg(brand || 'ava') : ''; }
  /* what Chirp does for each color state and each short move */
  var MOOD = { calm: 'idle', curious: 'perk', draft: 'perk', think: 'think', listen: 'ear', speak: 'talk', burst: 'yay', concern: 'sad' };
  var MOVE = { 'is-wink': 'happy', 'is-happy': 'happy', 'is-smile': 'happy', 'is-worry': 'sad', 'is-bright': 'yay', 'is-boom': 'yay', 'is-bounce': 'hop', 'is-nod': 'hop',
    'p-perk': 'perk', 'p-wag': 'hi', 'p-wave': 'hi', 'p-trail': 'hi', 'p-point': 'big', 'p-shrug': 'peek', 'p-tuck': 'peek' };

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
    var id = 'aa' + (++n) + '-', timers = [], anims = [], poseT = 0, loop = 0, frozen = false, read = null, lv = 0, half = false, busy = false, queued = null, state = 'idle', trackT = 0, shape = 'chirp', base = 'calm', coreT = 0, me, puff = null, gone = false;
    host.classList.add('aa'); host.setAttribute('aria-hidden', 'true'); host.setAttribute('data-state', 'idle'); host.setAttribute('data-shape', shape); host.setAttribute('data-core', 'calm');
    host.innerHTML = '<span class="aa-fly"><span class="aa-rig"><span class="aa-chirp"></span></span><span class="aa-fx"></span></span>';
    var fly = host.firstChild, rig = fly.firstChild, fx = fly.lastChild;
    /* Chirp fills the body. One Chirp per page is drawn live (the star); the others hold the still drawing. */
    if (w.AVAPuff) puff = w.AVAPuff.slot(rig.firstChild, { brand: opt.brand || 'ava', rank: opt.rank || 1, fit: true, calm: !!opt.calm });
    function pose() { if (puff) puff.mood(host.classList.contains('is-back') ? 'sad' : MOOD[host.getAttribute('data-core')] || 'idle'); }
    if (eyeIO) eyeIO.observe(host);
    /* the color state. With a time it is a visit: the color goes back to where the state left it. */
    function paint(c) { if (host.getAttribute('data-core') !== c) { host.setAttribute('data-core', c); if (opt.onCore) opt.onCore(c); } pose(); }
    function core(c, ms) {
      clearTimeout(coreT); coreT = 0;
      if (host.classList.contains('is-back')) { paint('concern'); if (!ms) base = c || 'calm'; return; }
      if (ms) { paint(c); coreT = setTimeout(function () { coreT = 0; paint(host.classList.contains('is-back') ? 'concern' : base); }, ms); }
      else { base = c || 'calm'; paint(base); }
    }
    function later(f, ms) { var t = setTimeout(function () { var i = timers.indexOf(t); if (i > -1) timers.splice(i, 1); f(); }, ms); timers.push(t); return t; }
    function once(cls, ms) {
      if (frozen) return;   /* the page is scrolling: no move starts */
      if (cls !== 'is-blink') STAT.moves++;
      host.classList.remove(cls); void host.offsetWidth; host.classList.add(cls); later(function () { host.classList.remove(cls); }, ms);
      var m = MOVE[cls]; if (!puff || !m) { if (puff && cls === 'is-blink') puff.blink(); return; }
      if (m === 'happy') puff.happy(ms); else if (m === 'hop') { puff.hop(); if (cls === 'is-bounce') puff.happy(ms); } else puff.mood(m, ms);
    }
    function spawn(html, ms) { var s = d.createElement('span'); s.innerHTML = html; var k = s.firstChild; fx.appendChild(k); later(function () { if (k.parentNode) k.parentNode.removeChild(k); }, ms); return k; }
    /* a move on the body: only transform, run by the browser's own animation clock */
    function A(el, frames, ms, o) {
      if (!el.animate || frozen) return null;
      STAT.moves++;
      var a, k, cfg = { duration: ms, easing: 'linear', fill: 'none' };
      if (o) for (k in o) cfg[k] = o[k];
      try { a = el.animate(frames, cfg); } catch (e) { return null; }
      anims.push(a); a.onfinish = a.oncancel = function () { var i = anims.indexOf(a); if (i > -1) anims.splice(i, 1); };
      return a;
    }
    function look(x, y) {
      x = clamp(x || 0, -1, 1); y = clamp(y || 0, -1, 1);
      if (puff) puff.look(x, -y);
      host.style.setProperty('--fx', x.toFixed(3)); host.style.setProperty('--fy', y.toFixed(3));
      host.style.setProperty('--sl', (1 - Math.max(0, -x) * .24).toFixed(3)); host.style.setProperty('--sr', (1 - Math.max(0, x) * .24).toFixed(3));
    }
    function rest() { var g = GAZE[state] || GAZE.idle; look(g[0], g[1]); }
    function cancel() {
      timers.forEach(clearTimeout); timers = []; queued = null; busy = false;
      anims.slice().forEach(function (a) { try { a.cancel(); } catch (e) {} }); anims = [];
      ONCE.forEach(function (c) { host.classList.remove(c); }); fx.innerHTML = ''; if (puff) puff.mood(puff.base());
      if (me && me.onCancel) { var undo = me.onCancel; me.onCancel = null; undo(); }
    }
    /* one reaction at a time: a new one ends the one before it */
    function begin(ms) { cancel(); busy = true; later(function () { busy = false; rest(); var q = queued; queued = null; if (q) q(); }, ms); }
    function blink() { if (!still()) once('is-blink', 150); }
    function idlePose() {
      var r = Math.random();
      if (opt.calm) { if (r < .6) blink(); return; }   /* calm: the slow breath and the one ear perk are drawn by Chirp itself */
      if (r < .34) blink();
      else if (r < .42) { blink(); later(blink, 310); }
      else if (r < .66) { look((Math.random() < .5 ? -1 : 1) * (.45 + Math.random() * .5), (Math.random() - .5) * .9); later(function () { if (!busy && !trackT) rest(); }, 900 + Math.random() * 900); }
      else if (r < .76) { look(.05, .95); later(function () { if (!busy && !trackT) { rest(); blink(); } }, 1000); }
      else if (r < .84) once('is-breath', 2600);
      else if (r < .92) once('p-perk', 700);
      else once('is-rock', 1000);
    }
    function wait() {
      clearTimeout(poseT);
      poseT = setTimeout(function () {
        if (host.isConnected === false) { wait(); return; }
        if (!still() && !frozen && !d.hidden && !busy && !trackT && !me.off && !host.classList.contains('is-back') && !host.classList.contains('is-asleep') && host.offsetParent !== null) {
          if (state === 'idle') idlePose(); else if (state === 'working' || state === 'listening' || state === 'draft') blink();
        }
        wait();
      }, 2300 + Math.random() * 3100);
    }
    function frame(t) {
      loop = raf(frame);
      if (still()) { if (lv !== .5) { lv = .5; host.style.setProperty('--lv', '.5'); } if (puff) puff.voice(0); return; }   /* Pause Motion mid-tour: hold the still level */
      half = !half; if (half) return;
      var v = read ? read(t) : 0; if (v && v.length) v = (v[0] + v[1] + v[2] + v[3] + v[4]) / 5;
      lv += (clamp(v || 0, 0, 1) - lv) * .5; host.style.setProperty('--lv', lv.toFixed(3));
      if (puff) puff.voice(Math.max(read && lv > .02 ? lv : 0, w.__avaClipLv || 0));   /* the belly light and the mouth move only with real sound: a live talk, or a studio clip's measured level */
    }
    me = {
      el: host, fly: fly,
      /* off: this body is put away (the small one while the chat is open, the big one while it is closed) */
      get off() { return gone; }, set off(v) { gone = !!v; if (puff) puff.off(gone); },
      busy: function () { return busy; },
      shape: function (s) {
        if (s === undefined) return shape;
        return me;   /* one character now: Chirp */
      },
      brand: function (b) { if (puff) puff.brand(b); return me; },
      puff: function () { return puff; },
      look: function (x, y) { look(x, y); return me; },
      lookAt: function (target) {
        if (!target || !target.getBoundingClientRect) return me;
        var a = rect(host), b = rect(target), x = b.left + b.width / 2 - (a.left + a.width / 2), y = b.top + b.height / 2 - (a.top + a.height / 2), m = Math.sqrt(x * x + y * y) || 1;
        look(x / m, y / m); return me;
      },
      blink: function () { blink(); return me; },
      /* held still while the page scrolls: the move in flight ends, and none starts until it is let go */
      freeze: function (v) { v = !!v; if (v === frozen) return me; if (v) { cancel(); rest(); } frozen = v; if (puff && puff.freeze) puff.freeze(v); host.classList.toggle('is-frozen', v); return me; },
      frozen: function () { return frozen; },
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
        cancel(); host.setAttribute('data-mood', 'calm'); POSE.forEach(function (c) { host.classList.add(c); }); clearTimeout(coreT); coreT = 0; paint('concern'); pose(); look(0, .35);
        return me;
      },
      recover: function () {
        var was = host.classList.contains('is-back');
        POSE.forEach(function (c) { host.classList.remove(c); }); host.removeAttribute('data-mood'); paint(base); pose(); rest();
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
      destroy: function () { cancel(); clearTimeout(poseT); clearTimeout(trackT); clearTimeout(coreT); caf(loop); if (eyeIO) eyeIO.unobserve(host); var i = all.indexOf(me); if (i > -1) all.splice(i, 1); if (puff) puff.destroy(); host.innerHTML = ''; }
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
    chat: 'Push to talk', line: 'AI phone agent', hint: 'Type a question', send: 'Send your question', close: 'Close', voice: 'Talk instead',
    noteX: 'Close this note', retry: 'Try again',
    s1: 'Reading your question', s2: 'Checking your business rules', s3: 'Building your phone plan', work: 'Working on it',
    tap: "Ha. Knew you would. What's your toughest phone question?",
    fail: 'That did not go through. Tap Try again, or call us anytime.',
    voiceSub: 'AI phone agent', talkOn: 'You are talking with an AI phone agent. You can type anytime.',
    voiceOff: 'Voice did not start. Type here, or call us anytime.', tourBusy: 'Finish talking to play this recording', voiceNone: 'Voice is not on this page. Type here.',
    voiceDemo: 'Practice rhythm. No mic. No call.', failQ: 'Show me a failed request.',
    cReady: 'Ready', cType: 'You are typing', cListen: 'Listening', cTalk: 'Speaking', cThink: 'Thinking', cMuted: 'Mic muted', stEnd: 'End', stMute: 'Mute my mic', stType: 'Type instead', stHere: 'Your talk is on. I am right here.', cPlan: 'Plan ready', cAnswer: 'Answered', cCare: 'Here to help', cFail: 'Did not go through', cConn: 'Connecting',
    practiceQ: 'How would you answer my phones?', practice: 'Here is a practice plan. It shows how a checked plan lands.', planNote: 'Practice example only.',
    tour: 'Hear how it works', tourStop: 'Stop', tourRead: 'Read the words', tourFail: 'Sound did not start. Here are the words.'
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
    var shape = 'chirp', mode = opt.mode === 'B' ? 'B' : 'A', roll = opt.roll !== false;
    var API = opt.api || '/api/ask', uid = 'aaq' + (++n);
    var state = 'idle', open = false, mood = '', asks = 0, typedAt = 0, pending = null, talked = false, turns = 0, concerned = false, parked = false;
    var nudgeMs = opt.nudgeAfter == null ? 45000 : opt.nudgeAfter, quiet = 0, nudged = !opt.nudgeAgain && tab('aa-nudged') === '1', clock = 0, cueAt = 0, me;
    var log = [], cheers = [], spots = [], here = null, hero = null, io = null, pickT = 0, cycleT = 0, cycles = 0, held = 0, stepAt = '', lastRes = '', chipHold = 0;
    var talkT = 0, talkSeen = false, talkIdle = 0, talkSaid = false, demoT = 0;
    /* Dec 26 2026, the calm homepage: rim = Chirp sits on the right rim of the hero pill (no room kept above it);
       calm = two places only (the hero pill, then one small pill at the bottom right), slow motion, still while the page scrolls. */
    var rim = !!opt.rim, calm = !!opt.calm, frozenU = 0, scrollT = 0, scrolling = false;
    var tuck = null, tuckSp = null, heroOn = true, blocked = 0, covered = false, coverT = 0, dot = false, pillW = 0, away = false, awayT = 0;

    function net(q, ctx) {
      return w.fetch(API, { method: 'POST', credentials: 'omit', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, signal: ctx.signal,
        body: JSON.stringify({ q: q, brand: ctx.brand, page: location.pathname }) }).then(function (r) { return r.ok ? r.json() : null; });
    }
    function cue(i) { return CUES[((i % CUES.length) + CUES.length) % CUES.length]; }

    /* ---- the hero: AVA on top of the pill, one button ---- */
    var smallEl = make('span'), pillA = make('span', 'aa-pill-a', T.chat), pillB = make('span', 'aa-pill-b', '', { 'aria-hidden': 'true' });
    var pill = make('span', 'aa-pill', null, null, pillA, pillB), go, zone;
    var goA = { type: 'button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'data-event': 'push_talk_hero' };
    el.classList.add('aa-dock'); el.setAttribute('data-brand', brand); el.setAttribute('data-state', 'idle'); el.setAttribute('data-mode', mode);
    if (rim) {
      /* one pill: the words in the middle, Chirp on the right rim. The button says "Push to talk" and nothing else (Shane, Dec 28 2026). */
      goA['data-aa-go'] = '';
      go = make('button', 'aa-go aa-rbar aa-rimbar', null, goA, pill, make('span', 'aa-perch', null, { 'data-aa-perch': '' }, smallEl));
      zone = el; el.classList.add('aa-rim'); el.appendChild(go);
    } else {
      go = make('button', 'aa-go', null, goA, smallEl, pill); zone = make('div', 'aa-zone');
      el.appendChild(make('div', 'aa-stage', null, null, zone, go)); el.appendChild(make('p', 'aa-line', T.line));
    }
    /* the color state shows on the pill AVA is standing at, too */
    var small = character(smallEl, { brand: brand, rank: 1, calm: calm, onCore: function (c) { var sp = here || hero; if (sp) sp.el.setAttribute('data-core', c); } });

    /* ---- the typing box, with a seat on its left for AVA ---- */
    var seat = make('span', 'aa-seat', null, { 'aria-hidden': 'true' }); seat.innerHTML = glyph(brand);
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
    /* the voice stage: while any talk on this page is on, the chat is its stage. End and Mute act on that one call
       (they show here only when another button started it: the chat's own talk row already has both). Type instead ends it. */
    var stEnd = make('button', 'aa-st-b is-end', T.stEnd, { type: 'button', 'data-event': 'chat_voice_end' });
    var stSw = make('input', null, null, { type: 'checkbox', 'switch': '', 'data-event': 'chat_voice_mute' }), stMute = make('label', 'aa-st-m', null, null, stSw, make('span', null, T.stMute));
    var stType = make('button', 'aa-st-b', T.stType, { type: 'button', 'data-event': 'chat_type_instead' });
    var stage = make('div', 'aa-stage', null, { hidden: '', role: 'group', 'aria-label': 'Talk controls' }, stEnd, stMute, stType);
    var chat = make('section', 'aa-chat', null, { role: 'dialog', 'aria-modal': 'false', tabindex: '-1', hidden: '', 'data-brand': brand },
      make('header', 'aa-head', null, null, bigEl, who, chip, x), list, steps, ask, stage, foot, sr);
    var veil = make('div', 'aa-veil', null, { hidden: '', 'data-brand': brand });
    d.body.appendChild(veil); d.body.appendChild(chat);
    var big = character(bigEl, { brand: brand, rank: 2, calm: calm, onCore: function (c) { chat.setAttribute('data-core', c); } }); big.off = true;
    function paintChip(kind, text) { chip.setAttribute('data-k', kind); chipI.innerHTML = CHIP[kind] || CHIP.ready; chipT.textContent = text; }

    function words() {
      var W = WHO[brand];
      who.textContent = ''; who.appendChild(make('b', null, W)); who.appendChild(d.createTextNode(' \u00b7 ' + T.line));
      chat.setAttribute('aria-label', 'Chat with ' + W);
      spots.forEach(function (sp) { sp.btn.setAttribute('aria-label', T.chat); });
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
      if (calm && (scrolling || Date.now() < frozenU)) return;   /* nothing pops up while the page scrolls */
      STAT.bubbles++;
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
      clearTimeout(cycleT); if (stop || calm || mode !== 'B' || still()) return;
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
      if (node !== el) { node.classList.add('aa-dock'); if (!o.bare) node.classList.add('aa-spot'); node.setAttribute('data-brand', brand); node.setAttribute('data-mode', mode); }
      spots.push(sp); if (io && !o.bare) io.observe(node); words();
      return sp;
    }
    hero = spot(el, { kind: 'hero', btn: go, perch: rim ? go.lastChild : go, pill: pill, zone: zone });
    here = hero; el.setAttribute('data-core', 'calm');
    /* the tap on Chirp or its pill (Dec 27 2026): Push to talk. The voice sheet opens and the talk starts, mic first
       (push-talk-2027.js). No box to type in: Ask AI is the one place to type. The old typed panel opens only where that
       file did not load. */
    function tapped(sp) {
      if (open) return;
      held = 0; hideSay(); unseat(true); tick();
      if (w.pushTalk && opt.voice !== false) { w.pushTalk.open({ from: sp && sp.btn ? sp.btn : go }); return; }
      show(false, true);
    }
    function put(sp) {
      if (here === sp) return;
      unseat(true); small.cancel(); small.recover(); hideSay();
      if (here) here.el.removeAttribute('data-core');
      if (sp === hero && !rim) go.insertBefore(small.el, pill); else sp.perch.appendChild(small.el);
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
      if (mood === 'calm' || calm) big.look(0, .35); else if (tone === 'warm') big.love(); else big.toss(asks % 2 ? 'thumb' : 'spark');   /* calm page: no toss on a plain send */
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
          else if (okP && !calm) { big.kaboom({ roll: roll }); big.later(function () { big.once('is-smile', 900); big.once('p-wag', 900); }, 420); }
          else if (okP) big.once('is-smile', 900);   /* the calm page: a smile, no burst and no rings */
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
      var hk = calm ? 'maxHeight' : 'height';   /* the calm chat is only as tall as its words, up to the room above the keyboard */
      if (!open || !vv || w.innerWidth >= 768) { chat.style[hk] = ''; chat.style.bottom = ''; chat.classList.toggle('is-tight', open && w.innerHeight < 540); return; }
      var under = Math.max(0, w.innerHeight - vv.height - vv.offsetTop);
      if (under > 120) { chat.style[hk] = Math.round(vv.height) + 'px'; chat.style.bottom = Math.round(under) + 'px'; chat.classList.add('is-tight'); }
      else { chat.style[hk] = ''; chat.style.bottom = ''; chat.classList.toggle('is-tight', w.innerHeight < 540); }
      list.scrollTop = list.scrollHeight;
    }
    function show(typed, byTap) {
      if (open) return; open = true; hideSay(); cycle(true); nudged = true; unseat(true); place();
      chat.hidden = false; veil.hidden = false; spots.forEach(function (sp) { sp.btn.setAttribute('aria-expanded', 'true'); });
      chat.classList.remove('is-in'); void chat.offsetWidth; chat.classList.add('is-in');
      small.el.classList.add('is-away'); small.off = true; small.cancel(); big.off = false; big.state('idle');
      if (byTap && !talked) { talked = true; msg(T.tap, false, true); }
      /* a tap on Let's Chat stops any recording that is playing on the page (Dec 27 2026). Each one keeps its place. */
      if (byTap && w.avaSession && w.avaSession.stopAll) w.avaSession.stopAll();
      mountTalk();
      if (!talkT) { var P0 = kit(); if (P0 && P0.state !== 'idle' && !mine()) follow(); }   /* a talk is already on from another button: show it here */
      /* Dec 27 2026, the calm page: the chat slides open and Chirp stays at rest. No burst, no bounce, no rings.
         The one cheer is kept for a finished plan (see the answer code above). */
      if (!still() && !typed && !calm) { if (byTap) big.kaboom({ roll: roll, quiet: true }); else big.bounce(); }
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
      if (!still() && !calm) small.nod();
      cycle(); place();
    }
    x.addEventListener('click', hide); veil.addEventListener('click', hide);
    chat.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); hide(); } });

    /* ---- Talk instead: the page's own talk button does the work. This part only watches it and moves AVA with what is real. ---- */
    function mountTalk() { if (opt.voice !== false && foot.hasAttribute('data-tt') && w.callKit && w.callKit.mount && !foot.__ck) { try { w.callKit.mount(foot); } catch (e) {} } }
    function kit() { return foot.__ck && w.__pwc ? w.__pwc : null; }
    /* the live levels come from the talk button: copies of the agent's voice track and the visitor's mic track, read only
       while the call is connected (and, for the mic, not muted). Nothing here opens a mic or touches an <audio> element. */
    function micLevel() { var P = kit(); return P && P.lv && P.state === 'live' && !P.muted ? P.lv.mic : 0; }
    function outLevel() { var P = kit(); return P && P.lv && P.state === 'live' ? P.lv.out : 0; }
    function talkTap() {
      var P = kit();
      if (opt.onVoice) opt.onVoice(me);
      if (!P) { note.textContent = T.voiceNone; return; }
      if (P.state !== 'idle' || talkT) return;               /* a tap while it connects is the cancel: the talk button owns it */
      clearTimeout(demoT); me.tours.forEach(function (t) { t.stop(); });   /* a playing walkthrough clip stops first */
      if (!talkSaid) { talkSaid = true; msg(T.talkOn, false, true); }
      talkSeen = false; talkIdle = 0; guest = false; heard = 0; pickup();
      talkT = setInterval(talkTick, 120); stageOn();
    }
    /* ---- the voice stage ---- */
    var guest = false, heard = 0, quietAt = 0;
    function mine() { var P = kit(); return !!(P && P.owner && P.owner() === foot); }
    function stageOn() { var g = guest; stage.hidden = false; stEnd.hidden = stMute.hidden = !g; stSw.checked = false; chat.classList.add('is-stage'); fit(); }
    function stageOff() { stage.hidden = true; chat.classList.remove('is-stage'); fit(); }
    /* a talk started by another button on the page (the hero's Talk button, the Ask box): Chirp grows into the chat and shows it.
       The chat places no call of its own here: one call a page. */
    function follow() {
      if (talkT || opt.voice === false || w.pushTalk) return;   /* the voice sheet shows a talk started anywhere on the page */
      mountTalk(); var P = kit(); if (!P || P.state === 'idle' || mine()) return;
      if (!open) { show(false, false); if (talkT) return; }   /* opening the chat already picked the talk up */
      clearTimeout(demoT); me.tours.forEach(function (t) { t.stop(); });
      guest = true; heard = 0; talkSeen = false; talkIdle = 0; pickup();
      if (!talkSaid) { talkSaid = true; msg(T.stHere, false, true); }
      talkT = setInterval(talkTick, 120); stageOn();
    }
    w.addEventListener('ava-session:mode', function (e) { var m = e.detail && e.detail.mode; if (m === 'connecting' || m === 'live') follow(); });
    stEnd.addEventListener('click', function () { var P = kit(); if (P && P.end) P.end(); });
    stSw.addEventListener('change', function () { var P = kit(); if (!P || !P.mute || !P.mute(stSw.checked)) stSw.checked = !!(P && P.muted); });
    stType.addEventListener('click', function () {
      var P = kit(); if (P && P.end && P.state !== 'idle') P.end('Call ended. Your mic is off.');
      talkDone(); try { askIn.focus({ preventScroll: true }); } catch (e) {}
    });
    /* the pickup: while the line connects Chirp peeks its ears, flips and says hi */
    function pickup() {
      var p = big.puff && big.puff(); if (!p || still()) return;
      p.star(); p.mood('perk', 420); big.later(function () { if (talkT) p.mood('flip', 700); }, 430); big.later(function () { if (talkT) p.mood('hi', 900); }, 1140);
    }
    function talkDone() {
      clearInterval(talkT); talkT = 0; guest = false; stageOff();
      if (state === 'listening' || state === 'speaking') { big.state('idle'); set('idle'); } else if (state === 'idle' || state === 'draft') set(state);
      if (foot.classList.contains('has-ban')) note.textContent = T.voiceOff;
    }
    function talkTick() {
      var P = kit(), st = P ? P.state : 'idle', p;
      if (st === 'idle') { if (talkSeen || foot.classList.contains('has-ban') || ++talkIdle > 12) talkDone(); return; }
      talkSeen = true;
      if (state === 'draft' || state === 'submitted' || state === 'working' || state === 'result') return;   /* typing keeps the stage until its answer has shown */
      if (st === 'connecting') { if (state !== 'listening' && state !== 'speaking') paintChip('mic', guest ? T.cConn : (voice.querySelector('small').textContent || T.cConn)); return; }
      p = foot.querySelector('.tt-pill');
      if (P.talking || (p && p.classList.contains('is-talk'))) { heard = 0; if (state !== 'speaking') { set('speaking'); big.state('speaking', outLevel); } return; }
      if (state !== 'listening') { set('listening'); big.state('listening', micLevel); }
      /* Thinking: the visitor spoke, has been quiet for a moment, and the answer has not started. Read from the real mic level. */
      if (P.muted) { heard = 0; paintChip('mic', T.cMuted); }
      else if ((P.lv && P.lv.now != null ? P.lv.now : micLevel()) > .06) { heard = 1; quietAt = Date.now(); paintChip('mic', T.cListen); }
      else if (heard && Date.now() - quietAt > 650) { paintChip('think', T.cThink); p = big.puff && big.puff(); if (p && !still()) p.mood('think', 300); }
      else paintChip('mic', T.cListen);
      if (guest && stSw.checked !== !!P.muted) stSw.checked = !!P.muted;
    }
    /* the chat closes or the brand changes: the talk ends, the mic is let go */
    function endTalk() {
      var P = kit(), v = voice, f = foot;
      if (!talkT || !P) return;
      if (guest) { talkDone(); return; }   /* another button's talk: closing the chat only stops showing it. That button keeps its own End and Mute. */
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
    if (!nudged && nudgeMs > 0 && !calm) clock = setInterval(function () {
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

    /* a studio clip on the page just said "Let's Chat": one ring on the pill AVA sits on (the sound session sends this) */
    w.addEventListener('ava-session:cue', function () {
      var sp = here || hero; if (!sp || !sp.btn) return;
      sp.btn.classList.add('is-cue'); setTimeout(function () { sp.btn.classList.remove('is-cue'); }, 900);
    });

    /* a finished clip offered one question (audio-session-2027.js, ask): the chat opens the calm way, with no burst, and the
       question goes into the box as words the visitor can change. Words already in a box stay as they are. Nothing is sent and
       no microphone is asked for: the visitor presses Send, or taps the talk button. */
    w.addEventListener('ava-session:ask', function (e) {
      var det = e.detail || {}, q = String(det.q || '').replace(/\s+/g, ' ').trim().slice(0, 160);
      if (!q || det.taken || state === 'submitted' || state === 'working') return;
      if (w.pushTalk && d.querySelector('[data-future-band]')) return;   /* Dec 27 2026: the question goes to the Ask AI box, the one place to type */
      clearTimeout(demoT); me.tours.forEach(function (t) { t.stop(); });
      if (!open) show(true);
      if (!open) return;
      det.taken = true;
      if (!askIn.value.trim() && !barIn.value.trim()) { askIn.value = q; typing(askIn, big); }
    });
    /* that clip played to its end: one soft ear perk, once. None with motion paused, and none while the chat is open. */
    w.addEventListener('ava-session:glance', function () {
      if (open || still() || d.documentElement.classList.contains('lw-still')) return;
      try { if (w.AVAPuff && w.AVAPuff.mood) w.AVAPuff.mood('earPeek', 700); } catch (x) {}
    });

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
        var D = cur(), parts = D.text.split(/(Type a question|Let's Chat|Push to talk)/);
        text.textContent = '';
        parts.forEach(function (p) { if (!p) return; text.appendChild(p === 'Type a question' ? make('span', 'aa-cue-type', p) : p === "Let's Chat" || p === 'Push to talk' ? make('span', 'aa-cue-chat', p) : d.createTextNode(p)); });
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

    /* ================= the calm page: two places, slow motion, still while the page scrolls (Dec 26 2026) ================= */
    /* where Chirp is: on the hero pill while that pill is on screen, else on the one small pill at the bottom right.
       The small pill hides while the chat is open, near the Ask box and the footer, and whenever it would sit on a link, a button or a box. */
    function place() {
      if (!tuck) return;
      var to = heroOn ? hero : tuckSp, on = !heroOn && !open && !blocked && !covered && !away;
      if (here !== to) put(to);
      if (on !== tuck.classList.contains('is-in')) { tuck.classList.toggle('is-in', on); if (!on) tuckSp.pill.classList.remove('is-b'); }
      /* nothing is drawn for a Chirp nobody can see: the chat is open, or the small pill is tucked away */
      var rest = open || (!heroOn && !on); if (small.off !== rest) small.off = rest;
    }
    /* is a link, a button or a box under this patch of the screen? With soft, a wide button may show a corner (under a fifth of it,
       never its middle); a box to type in or a link may not show at all. */
    function inked(n, L, T, W, H) {
      var rg = d.createRange(), rs, i; rg.selectNodeContents(n); rs = rg.getClientRects();
      for (i = 0; i < rs.length; i++) if (rs[i].right > L && rs[i].left < L + W && rs[i].bottom > T && rs[i].top < T + H) return true;
      return false;
    }
    function under(L, T, W, H, soft) {
      var seen = [], i, j, k, at, n, c, r, ox, oy, cx, cy;
      for (i = 0; i <= 8; i++) for (j = 0; j <= 4; j++) {   /* nine points across on five lines, edge to edge */
        at = d.elementsFromPoint(L + .5 + (W - 1) * i / 8, T + .5 + (H - 1) * j / 4);
        for (k = 0; k < at.length; k++) {
          n = at[k]; if (tuck.contains(n) || !n.closest) continue;
          c = n.closest('a[href],button,input,textarea,select,summary,label,audio,h1,h2,h3,h4,[role=button],[role=slider]');
          if (!c || seen.indexOf(c) > -1) continue; seen.push(c);
          if (/^H[1-4]$/.test(c.tagName)) { if (inked(c, L, T, W, H)) return true; continue; }   /* a heading counts where its words are, not its whole row */
          if (!soft || /^(A|INPUT|TEXTAREA|SELECT)$/.test(c.tagName)) return true;
          r = rect(c); ox = Math.max(0, Math.min(r.right, L + W) - Math.max(r.left, L)); oy = Math.max(0, Math.min(r.bottom, T + H) - Math.max(r.top, T));
          cx = r.left + r.width / 2; cy = r.top + r.height / 2;
          if (ox * oy > .2 * r.width * r.height || (cx >= L && cx <= L + W && cy >= T && cy <= T + H)) return true;
        }
      }
      return false;
    }
    /* the small pill at a stop: the full pill where nothing is under it; else just Chirp in a 48px circle; else gone */
    function cover() {
      if (!tuck || !d.elementsFromPoint) return;
      var r = rect(tuck.firstChild); if (!r.width) return;
      if (!dot) pillW = r.width;
      /* Dec 27 2026: on a phone the small pill keeps to a 56px gutter at the right edge, as Chirp alone in a 48px circle. It steps
         away when a button, a link, a box, a pill or a heading reaches into that gutter, and while the keyboard is up. */
      var vv = w.visualViewport, ae = d.activeElement, narrow = w.innerWidth < 760;
      var kb = (!!vv && w.innerHeight - vv.height - vv.offsetTop > 120) || (narrow && !!ae && /^(INPUT|TEXTAREA)$/.test(ae.tagName));
      var full = narrow || under(r.right - pillW, r.top, pillW, r.height, false);
      var small2 = kb || (full && (narrow ? under(w.innerWidth - 56, r.top - 4, 56, r.height + 8, false) : under(r.right - r.height, r.top, r.height, r.height, true)));
      var nd = full && !small2;
      if (nd !== dot || small2 !== covered) { dot = nd; covered = small2; tuck.classList.toggle('is-dot', dot || narrow); if (dot) tuckSp.pill.classList.remove('is-b'); place(); }   /* on a phone it keeps the round form while it fades, so no wide pill flashes */
    }
    function coverSoon() { clearTimeout(coverT); coverT = setTimeout(cover, 140); }
    /* the page is moving: Chirp holds its resting pose, and for 900ms after the last move. No hop, no flip, no note. */
    function onScroll() {
      if (!scrolling) { scrolling = true; hideSay(); small.freeze(true); }
      frozenU = Date.now() + 900;
      /* Dec 27 2026: on a phone the small pill steps away while the page moves, so it never rides over a pill, a button or a heading
         that scrolls past. It comes back a moment after the page stops, and only where the gutter is clear. */
      if (w.innerWidth < 760) { if (!away) { away = true; place(); } clearTimeout(awayT); awayT = setTimeout(function () { away = false; cover(); place(); }, 260); }
      clearTimeout(scrollT); scrollT = setTimeout(function () { scrolling = false; small.freeze(false); cover(); }, 900);
      coverSoon();
    }
    function calmStart() {
      /* Dec 27 2026: with tuck false the page's one small button at the bottom right belongs to push-talk-2027.js, the same
         on every page. Chirp then lives on the hero pill only. */
      if (opt.tuck !== false) {
        var tp = make('span', 'aa-pill', null, null, make('span', 'aa-pill-a', T.chat));
        var tb = make('button', 'aa-go aa-tuck', null, { type: 'button', 'data-aa-go': '', 'data-event': 'push_talk_tuck', 'aria-label': T.chat }, tp, make('span', 'aa-perch', null, { 'data-aa-perch': '' }));
        tuck = make('div', 'aa-tuckbox', null, { 'data-nosnippet': '' }, tb); d.body.appendChild(tuck);
        tuckSp = spot(tuck, { kind: 'tuck', bare: true });
      }
      if (w.IntersectionObserver) {
        new IntersectionObserver(function (es) { heroOn = es[es.length - 1].isIntersecting; place(); }, { threshold: 0 }).observe(go);
        var seenA = [], ioA = !tuck ? null : new IntersectionObserver(function (es) {
          es.forEach(function (e) { var i = seenA.indexOf(e.target); if (e.isIntersecting && i < 0) seenA.push(e.target); if (!e.isIntersecting && i > -1) seenA.splice(i, 1); });
          blocked = seenA.length; place();
        }, { threshold: 0 });
        if (ioA) Array.prototype.forEach.call(d.querySelectorAll(opt.away || '#ask-band,footer'), function (x) { ioA.observe(x); });
      }
      w.addEventListener('scroll', onScroll, { passive: true });
      w.addEventListener('resize', coverSoon);
      if (w.visualViewport) w.visualViewport.addEventListener('resize', coverSoon);
      ['toggle', 'focusin', 'focusout'].forEach(function (ev) { d.addEventListener(ev, coverSoon, true); });   /* a drawer opened, or the keyboard came or went */
      coverSoon();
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
        small.brand(b); big.brand(b); seat.innerHTML = glyph(b);
        me.tours.forEach(function (t) { t.paint(); }); words(); return me;
      },
      setShape: function () { return me; },   /* kept for older pages: there is one character now */
      setMode: function (m) {
        mode = m === 'B' ? 'B' : 'A'; hideSay(); cycles = 0;
        spots.forEach(function (sp) { sp.el.setAttribute('data-mode', mode); }); reseat(); cycle(mode !== 'B'); return me;
      },
      setRoll: function (v) { roll = !!v; return me; },
      cue: cue, brand: function () { return brand; }, shape: function () { return shape; }, mode: function () { return mode; },
      tuck: function () { return tuck; }, calm: function () { return calm; }, place: place, stat: STAT,
      talk: function () { return { on: !!talkT, mounted: !!foot.__ck, hooked: false, button: voice, foot: foot }; }, chip: function () { return [chip.getAttribute('data-k'), chipT.textContent]; }
    };
    if (calm) calmStart(); else { travel(); cycle(); }
    return me;
  }

  /* ---------- the trot (Dec 28 2026, Shane: slow and cute, little feet bouncing, then "the player move") ----------
     Chirp hops off its seat onto the clear track above a button, trots along it on little bouncing feet, stops, points at the sound
     player, then hops back down onto its seat. It never leaves the track: the track is the button's own top edge, the room above it is kept
     by the page's css, and the whole move is measured once before it starts. Only transform and opacity move.
     o.body  the character on the seat          o.pill   the button it trots along      o.perch  its seat (the resting place)
     o.roof  the lowest edge of what is above   o.play   the player it points at        o.done   called when Chirp is back on its seat
     Returns how long the move takes, or 0 when there is no room, motion is off, or Chirp is busy: then Chirp just stays on its seat. */
  function stroll(o) {
    var b = o && o.body, fly = b && b.fly, puff = b && b.puff && b.puff();
    if (!fly || !fly.animate || !o.pill || !o.perch || still() || d.hidden || b.busy() || b.frozen()) return 0;
    var p = rect(o.pill), c = rect(o.perch), m = o.play ? rect(o.play) : null, size = c.height, gap = p.top - o.roof;
    if (!size || gap < 26 || !m || !m.width) return 0;
    var s = Math.min(1, (gap - 2) / (1.34 * size)), half = size * s * .66;      /* ears to feet Chirp is 1.34 times its seat, arms 1.32 times */
    var up = p.top - c.bottom + .06 * size * s, home = c.left + size / 2;       /* the feet stand on the button's top edge */
    var mx = m.left + Math.min(26, m.width / 2), my = m.top + m.height / 2;     /* the round play button */
    var right = m.left > p.right - 4;                                           /* the player is beside the button (a wide screen), else it is under it (a phone) */
    var far = Math.max(p.left + half + 4, right ? home - Math.min(230, p.width * .42) : Math.min(mx + 44, home - 90)) - home;   /* how far left it goes */
    if (far > -60) return 0;
    var go = clamp(-far / 84 * 1000, 900, 3300), hop = 560, turn = 220, aim = o.aim || 2000, all = hop + go + (right ? turn + go + aim : aim + turn + go) + hop;
    function at(x, y, k) { return 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) scale(' + k.toFixed(3) + ')'; }
    var F = [], t = 0, soft = 'cubic-bezier(.35,.1,.65,.9)', st;
    function key(tr, ms, ease) { F.push({ transform: tr, offset: Math.min(1, t / all), easing: ease || 'linear' }); t += ms; }
    key(at(0, 0, 1), 120, 'ease-out');
    key(at(0, 2, .96), hop - 120, 'cubic-bezier(.25,.8,.4,1)');
    key(at(0, up, s), go, soft);
    st = right ? 0 : aim; if (st) key(at(far, up, s), st);
    key(at(far, up, s), turn); key(at(far, up, s), go, soft);
    if (right) key(at(0, up, s), aim);
    key(at(0, up, s), hop * .62, 'cubic-bezier(.45,0,.7,.6)');
    key(at(0, 2, .96), hop * .38, 'ease-out');
    F.push({ transform: at(0, 0, 1), offset: 1 });
    b.begin(all + 60); if (!b.anim(fly, F, all)) { b.cancel(); return 0; }
    var ring = null;
    function tidy() { b.onCancel = null; if (ring && ring.parentNode) ring.parentNode.removeChild(ring); ring = null; if (puff) puff.rank(o.rank || 1); }
    b.onCancel = tidy; if (puff) puff.rank(5);        /* while it trots, this is the Chirp that is drawn live */
    function step(dir, wait) { b.later(function () { b.look(dir * .7, .1); if (puff) puff.face(dir).mood('trot', go + 320); }, Math.max(0, wait - 240)); }   /* the feet are out before it lands and stay out through the turn */
    function show(wait) {
      b.later(function () {
        var x = right ? 1 : -.8, y = right ? clamp((p.top - my) / 60, -.5, .8) : -.55;
        b.look(x, right ? -.2 : .7); if (puff) puff.point(x, y).mood('handPoint', aim - 120);
        /* one soft ring around the player while Chirp points at it: it grows and fades, twice. It holds no words. */
        ring = make('span', 'aa-cue', null, { 'aria-hidden': 'true' }); o.play.appendChild(ring);
        b.anim(ring, [{ opacity: 0, transform: 'scale(.97)' }, { opacity: 1, transform: 'scale(1)', offset: .3 }, { opacity: 0, transform: 'scale(1.06)' }], aim / 2 - 40, { iterations: 2, easing: 'ease-out' });
      }, wait);
    }
    step(-1, hop);
    if (right) { step(1, hop + go + turn); show(hop + 2 * go + turn); } else { show(hop + go); step(1, hop + go + aim + turn); }
    /* no 3D on this device: the still Chirp gets its small bounce from here */
    if (!puff || !puff.live()) { var rig = fly.firstChild, bit = { iterations: Math.max(1, Math.round(go / 380)), delay: hop }, hopF = [{ transform: 'translateY(0) rotate(-3deg)' }, { transform: 'translateY(-4px) rotate(0)', offset: .5 }, { transform: 'translateY(0) rotate(3deg)' }];
      b.anim(rig, hopF, 380, bit); b.anim(rig, hopF, 380, { iterations: bit.iterations, delay: right ? hop + go + turn : hop + go + aim + turn }); }
    b.later(function () { tidy(); b.look(0, 0); if (puff) puff.happy(700); if (o.done) o.done(); }, all);
    return all;
  }
  w.AvaAwakens = {
    dock: dock, character: character, stroll: stroll, glyph: glyph, shapes: SHAPES, order: ORDER, norm: norm, cues: CUES, lines: LINE, fromStream: fromStream, sim: sim, tick: tick, toneOf: toneOf, words: T,
    hasVerifiedAnswer: hasVerifiedAnswer, hasVerifiedPlan: hasVerifiedPlan, practice: practice,
    pause: function (v) { paused = !!v; d.documentElement.classList.toggle('aa-paused', paused); if (paused) all.forEach(function (c) { c.cancel(); }); return paused; },
    paused: function () { return still(); }
  };
})(window, document);
