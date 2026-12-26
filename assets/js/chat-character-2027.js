/* chat-character-2027.js · Dec 25 2026 · four small living characters that sit inside the chat button.
   Staged for the hidden /preview-chat-character/ picker only. No live page loads this file until Shane picks one.
   Pairs with assets/css/chat-character-2027.css.

   var c = ChatCharacter.mount(spanInsideTheButton, { kind: 'spark' });   kinds: spark, pebble, orbit, sprite
   c.set('pebble')                 swap the drawing
   c.bounce()                      the hop (each character has its own)
   c.state('listening', read)      idle | listening | speaking. read() gives five sound levels from 0 to 1.
                                   With no read() the levels are a stand-in rhythm, for previews only.
   c.glance(inputEl)               the pebble looks at the box twice
   ChatCharacter.fromStream(s)     a read() made from a real mic or call stream (Web Audio)
   ChatCharacter.tick()            one light tap you can feel: the iPhone switch click, or a short buzz on Android

   Nothing here opens the mic, plays a sound or calls a server. */
(function (w, d) {
  'use strict';
  if (w.ChatCharacter) return;
  var KINDS = ['spark', 'pebble', 'orbit', 'sprite'];
  var NAMES = { spark: 'AVA Spark-Drop', pebble: 'AVA Pulse-Pebble', orbit: 'AVA Magnetic Orbit', sprite: 'AVA Sound-Sprite' };
  var HOP = { spark: 1500, pebble: 1700, orbit: 1000, sprite: 1100 };
  var still = w.matchMedia ? w.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var raf = w.requestAnimationFrame ? w.requestAnimationFrame.bind(w) : function (f) { return setTimeout(function () { f(Date.now()); }, 33); };
  var caf = w.cancelAnimationFrame ? w.cancelAnimationFrame.bind(w) : clearTimeout;
  var n = 0, all = [];
  var DROP = 'M27 3.5C25 9.5 8 17 8 29.5 8 38 15.2 44 24.2 44 33.2 44 40 38 40 29.2 40 19 30 12.5 27 3.5z';
  var PEBBLE = 'M7 27.5C6 17.5 15 10.5 26.5 11.5 36.5 12.4 43 18.5 42 27.5 41 35.8 33.5 40 24 40 14.5 40 7.8 35.5 7 27.500z';
  function stop(at, v, more) { return '<stop offset="' + at + '" style="stop-color:var(' + v + ')' + (more || '') + '"/>'; }
  var ART = {
    spark: function (id) {
      var bars = '', i;
      for (i = 0; i < 5; i++) bars += '<rect class="cc-bar cc-p" x="' + (7.4 + i * 7.2) + '" y="8" width="4.4" height="32" rx="2.2" fill="url(#' + id + 'b)"/>';
      return '<defs><radialGradient id="' + id + 'a" cx=".36" cy=".3" r=".85">' + stop(0, '--cc-hi') + stop(.48, '--cc') + stop(1, '--cc-deep') + '</radialGradient>' +
        '<linearGradient id="' + id + 'b" x1="0" y1="0" x2="0" y2="1">' + stop(0, '--cc-hi') + stop(1, '--cc') + '</linearGradient>' +
        '<clipPath id="' + id + 'c"><path d="' + DROP + '"/></clipPath></defs>' +
        '<g class="cc-body cc-p">' +
        '<path class="cc-drop cc-p" d="' + DROP + '" fill="url(#' + id + 'a)" style="stroke:var(--cc-hi)" stroke-opacity=".55" stroke-width="1"/>' +
        '<path d="M14.5 27c0-5 3.5-9 7.5-12" fill="none" stroke="#fff" stroke-opacity=".62" stroke-width="2.6" stroke-linecap="round"/>' +
        '<circle cx="13.8" cy="31.6" r="1.3" fill="#fff" fill-opacity=".55"/>' +
        '<g clip-path="url(#' + id + 'c)"><path d="M4 24.2Q24 29.8 44 24.4V32.4Q24 38.6 4 32.6z" fill="#07080B" fill-opacity=".93"/></g>' +
        '<path class="cc-slit cc-p" d="M14.6 28.9Q24.4 32.6 34.4 28.7" fill="none" style="stroke:var(--cc-hi)" stroke-width="2.7" stroke-linecap="round"/>' +
        '</g><g class="cc-wave cc-p">' + bars + '</g>';
    },
    pebble: function (id) {
      return '<defs><linearGradient id="' + id + 'a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4A5163"/><stop offset=".55" stop-color="#1A1D26"/><stop offset="1" stop-color="#07080B"/></linearGradient>' +
        '<radialGradient id="' + id + 'b" cx=".5" cy=".5" r=".5">' + stop(0, '--cc-hi') + stop(.45, '--cc') + stop(1, '--cc', ';stop-opacity:0') + '</radialGradient>' +
        '<clipPath id="' + id + 'c"><path d="' + PEBBLE + '"/></clipPath></defs>' +
        '<path d="' + PEBBLE + '" fill="url(#' + id + 'a)"/>' +
        '<g clip-path="url(#' + id + 'c)"><ellipse class="cc-ember cc-p" cx="25" cy="41" rx="20" ry="15" fill="url(#' + id + 'b)"/></g>' +
        '<path d="' + PEBBLE + '" fill="none" style="stroke:var(--cc)" stroke-width="2"/>' +
        '<path d="M13.2 22.6c1.6-4.6 5.6-7.6 10.8-8.1" fill="none" stroke="#fff" stroke-opacity=".38" stroke-width="2" stroke-linecap="round"/>' +
        '<g class="cc-eyes cc-p"><ellipse class="cc-dot cc-p" cx="20.4" cy="25" rx="2.3" ry="2.7" style="fill:var(--cc-hi)"/><ellipse class="cc-dot cc-p" cx="30.6" cy="24.2" rx="2.3" ry="2.7" style="fill:var(--cc-hi)"/></g>';
    },
    orbit: function (id) {
      var arc = '<circle class="cc-arc" cx="24" cy="24" r="16" fill="none" stroke="url(#' + id + 'a)" stroke-width="4.4" stroke-linecap="round" pathLength="100"';
      return '<defs><linearGradient id="' + id + 'a" x1="0" y1="0" x2="1" y2="1">' + stop(0, '--cc-m1') + stop(.4, '--cc-m2') + stop(.62, '--cc-m3') + stop(1, '--cc-m4') + '</linearGradient>' +
        '<radialGradient id="' + id + 'b" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff"/>' + stop(.34, '--cc-hi') + stop(.68, '--cc') + stop(1, '--cc', ';stop-opacity:0') + '</radialGradient></defs>' +
        '<g class="cc-lean"><g class="cc-heart"><circle class="cc-halo" cx="24" cy="24" r="14" fill="url(#' + id + 'b)"/>' +
        '<circle class="cc-core" cx="24" cy="24" r="8.6" fill="url(#' + id + 'b)"/></g>' +
        '<g class="cc-ring-s"><g class="cc-ring">' + arc + '/>' + arc + ' transform="rotate(180 24 24)"/></g></g></g>';
    },
    sprite: function (id) {
      return '<defs><linearGradient id="' + id + 'a" x1="0" y1="0" x2="0" y2="1">' + stop(0, '--cc-hi') + stop(1, '--cc') + '</linearGradient></defs>' +
        '<rect class="cc-sb cc-p" x="8" y="15" width="8" height="18" rx="4" fill="url(#' + id + 'a)"/>' +
        '<rect class="cc-sb cc-p" x="20" y="9" width="8" height="30" rx="4" fill="url(#' + id + 'a)"/>' +
        '<rect class="cc-sb cc-p" x="32" y="15" width="8" height="18" rx="4" fill="url(#' + id + 'a)"/>';
    }
  };

  /* a stand-in talking rhythm, for previews and for "reduce motion" */
  function sim(t) {
    var s = t / 1000, gate = .34 + .66 * Math.min(1, Math.max(0, Math.sin(s * 5.1) * .6 + Math.sin(s * 1.7 + 1) * .5 + .45)), out = [], i;
    for (i = 0; i < 5; i++) out.push(gate * (.45 + .55 * Math.abs(Math.sin(s * (6.3 + i * 1.9) + i * 1.3))));
    return out;
  }
  /* five levels from a real stream: the mic, or the sound of a call */
  function fromStream(stream) {
    var AC = w.AudioContext || w.webkitAudioContext; if (!AC || !stream) return null;
    var ctx, an, node, buf, edge = [2, 5, 9, 15, 24, 40];
    try { ctx = new AC(); an = ctx.createAnalyser(); an.fftSize = 256; an.smoothingTimeConstant = .6; node = ctx.createMediaStreamSource(stream); node.connect(an); buf = new Uint8Array(an.frequencyBinCount); if (ctx.state === 'suspended') ctx.resume(); } catch (e) { return null; }
    function read() {
      var out = [], i, j, s; an.getByteFrequencyData(buf);
      for (i = 0; i < 5; i++) { s = 0; for (j = edge[i]; j < edge[i + 1]; j++) s += buf[j]; out.push(Math.min(1, s / (edge[i + 1] - edge[i]) / 150)); }
      return out;
    }
    read.stop = function () { try { node.disconnect(); ctx.close(); } catch (e) {} };
    return read;
  }
  /* one light tap you can feel. iPhone: a hidden switch gives the system click when its label is pressed in a tap. Android: a short buzz. */
  var sw = null;
  function tick() {
    try { if (navigator.vibrate) navigator.vibrate(8); } catch (e) {}
    try {
      if (!sw) {
        sw = d.createElement('label'); sw.setAttribute('aria-hidden', 'true');
        sw.style.cssText = 'position:fixed;left:-99px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none';
        var i = d.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); i.tabIndex = -1; sw.appendChild(i); d.body.appendChild(sw);
      }
      sw.click();
    } catch (e) {}
  }

  function mount(host, opt) {
    opt = opt || {};
    var id = 'cc' + (++n) + '-', kind = '', timer = 0, loop = 0, read = null, half = false, lv = [0, 0, 0, 0, 0], me;
    host.classList.add('cc'); host.setAttribute('aria-hidden', 'true'); host.setAttribute('data-state', 'idle');
    function once(cls, ms) { host.classList.remove(cls); void host.offsetWidth; host.classList.add(cls); setTimeout(function () { host.classList.remove(cls); }, ms); }
    function wait() {
      clearTimeout(timer); if (still.matches || kind === 'orbit') return;
      timer = setTimeout(function () {
        if (!host.isConnected) return;
        if (!d.hidden && host.getAttribute('data-state') === 'idle') {
          if (kind === 'sprite') me.bounce(); else once(kind === 'spark' ? 'is-wink' : 'is-blink', 600);
        }
        wait();
      }, kind === 'sprite' ? 7000 : 5000 + Math.random() * 2000);
    }
    function levels(v) {
      var sum = 0, i, x;
      for (i = 0; i < 5; i++) { x = Math.max(0, Math.min(1, v[i] || 0)); lv[i] += (x - lv[i]) * .5; sum += lv[i]; host.style.setProperty('--l' + (i + 1), lv[i].toFixed(3)); }
      host.style.setProperty('--lv', (sum / 5).toFixed(3));
    }
    function frame(t) { loop = raf(frame); half = !half; if (half) return; levels(read ? read(t) : sim(t)); }
    me = {
      el: host,
      kind: function () { return kind; },
      set: function (k) {
        if (KINDS.indexOf(k) < 0) k = 'spark';
        kind = k; host.setAttribute('data-cc', k);
        host.innerHTML = '<span class="cc-rig"><svg viewBox="0 0 48 48" focusable="false" aria-hidden="true">' + ART[k](id) + '</svg></span>';
        wait(); return me;
      },
      bounce: function () { if (!still.matches) once('is-hop', HOP[kind]); return me; },
      state: function (s, source) {
        s = s === 'listening' || s === 'speaking' ? s : 'idle';
        host.setAttribute('data-state', s); caf(loop); loop = 0; read = source || null;
        if (s === 'idle') { lv = [0, 0, 0, 0, 0]; ['--l1', '--l2', '--l3', '--l4', '--l5', '--lv'].forEach(function (p) { host.style.removeProperty(p); }); }
        else if (still.matches) { lv = [.5, .8, .6, .9, .5]; levels(lv); levels(lv); levels(lv); }
        else loop = raf(frame);
        return me;
      },
      glance: function (target) {
        if (still.matches || !target || !target.getBoundingClientRect) return me;
        var a = host.getBoundingClientRect(), b = target.getBoundingClientRect(), x = b.left + b.width / 2 - (a.left + a.width / 2), y = b.top + b.height / 2 - (a.top + a.height / 2), m = Math.sqrt(x * x + y * y) || 1;
        host.style.setProperty('--gx', (x / m * 2.4).toFixed(2) + 'px'); host.style.setProperty('--gy', (y / m * 2).toFixed(2) + 'px');
        once('is-glance', 1600); return me;
      },
      lean: function (x, y) {
        if (kind !== 'orbit' || still.matches) return;
        if (x == null) { host.style.setProperty('--mx', '0px'); host.style.setProperty('--my', '0px'); return; }
        var a = host.getBoundingClientRect(), dx = x - (a.left + a.width / 2), dy = y - (a.top + a.height / 2), m = Math.sqrt(dx * dx + dy * dy) || 1, pull = 3.4 * Math.min(1, 150 / m);
        host.style.setProperty('--mx', (dx / m * pull).toFixed(2) + 'px'); host.style.setProperty('--my', (dy / m * pull).toFixed(2) + 'px');
      },
      destroy: function () { clearTimeout(timer); caf(loop); if (see) see.unobserve(host); var i = all.indexOf(me); if (i > -1) all.splice(i, 1); host.innerHTML = ''; }
    };
    if (see) see.observe(host);
    all.push(me);
    return me.set(opt.kind || host.getAttribute('data-cc') || 'spark');
  }

  /* the orbit leans toward the finger or the cursor */
  var px = 0, py = 0, busy = false;
  function move(e) { px = e.clientX; py = e.clientY; if (busy) return; busy = true; raf(function () { busy = false; all.forEach(function (c) { c.lean(px, py); }); }); }
  d.addEventListener('pointermove', move, { passive: true });
  d.addEventListener('pointerdown', move, { passive: true });
  d.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') setTimeout(function () { all.forEach(function (c) { c.lean(null); }); }, 700); }, { passive: true });
  /* the two looping parts of the orbit rest while it is off screen */
  var see = 'IntersectionObserver' in w ? new IntersectionObserver(function (list) { list.forEach(function (it) { it.target.classList.toggle('is-paused', !it.isIntersecting); }); }) : null;

  w.ChatCharacter = { mount: mount, kinds: KINDS, names: NAMES, fromStream: fromStream, tick: tick };
})(window, document);
