/* moneyline.js · Dec 15 2026 · the "boom-boom" call and talk buttons + hero orb speed-up.
   Marks every Call Live / Call AVA Live / Call AI Chauffeur / Talk to ... / Talk Live in Browser
   button with .ml and adds aria-hidden effect spans (halo rings, light sweep, ringing phone icon).
   On tap: a light burst from the tap point, a short vibration on phones, a 160ms pickup chime
   (Web Audio oscillator made inside the tap; it never touches an <audio> tag and is skipped on
   the browser-call buttons so the mic gets a clean start), and for 1.4s the button face reads
   "Connecting Ring 1..." with a 7-bar waveform. The button's own text, href and click handlers
   are never changed, so phone dialing and the desktop in-browser call work exactly as before.
   Same file on all 3 roots. */
(function () {
  'use strict';
  if (!document.querySelectorAll || !document.addEventListener) return;
  var SEL = [
    'a.btn[data-event^="tel_tap"]:not([data-event="tel_tap_nav"])',
    '.eb-act a[data-talk]', '.ebx-acts a[data-talk]', 'a.btn[data-talk]',
    '.thumb .btn.pri[href^="tel:"]', '.fib-btn', '.pwc-btn', '[data-moneyline]'
  ].join(',');
  var NS = 'http://www.w3.org/2000/svg';
  var PHONE = 'M20.5 15.9v2.7a1.8 1.8 0 0 1-2 1.8 17.8 17.8 0 0 1-7.8-2.8 17.5 17.5 0 0 1-5.4-5.4 17.8 17.8 0 0 1-2.8-7.8A1.8 1.8 0 0 1 4.3 2.5H7a1.8 1.8 0 0 1 1.8 1.5c.1.9.3 1.7.6 2.5a1.8 1.8 0 0 1-.4 1.9L7.9 9.5a14.4 14.4 0 0 0 5.4 5.4l1.1-1.1a1.8 1.8 0 0 1 1.9-.4c.8.3 1.6.5 2.5.6a1.8 1.8 0 0 1 1.7 1.9z';

  function el(tag, cls) { var e = document.createElement(tag); if (cls) e.className = cls; e.setAttribute('aria-hidden', 'true'); return e; }
  function svgEl(tag, attrs) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; }
  function icon() {
    var s = svgEl('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false', 'class': 'ml-skip' });
    var g = svgEl('g', { 'class': 'ml-g' });
    g.appendChild(svgEl('path', { d: PHONE }));
    s.appendChild(g);
    s.appendChild(svgEl('path', { 'class': 'ml-a1', d: 'M15 3.2a6.2 6.2 0 0 1 5.8 5.8' }));
    s.appendChild(svgEl('path', { 'class': 'ml-a2', d: 'M15 6.6a2.9 2.9 0 0 1 2.4 2.4' }));
    var w = el('span', 'ml-ico'); w.appendChild(s); return w;
  }
  function arm(b) {
    var kids = b.children;
    for (var k = 0; k < kids.length; k++) if (kids[k].classList && kids[k].classList.contains('ml-fx')) return;
    b.classList.add('ml');
    var fx = el('span', 'ml-fx'); fx.appendChild(el('i', 'ml-h ml-h1')); fx.appendChild(el('i', 'ml-h ml-h2'));
    var clip = el('span', 'ml-clip'); clip.appendChild(el('i', 'ml-sw'));
    b.insertBefore(clip, b.firstChild); b.insertBefore(fx, b.firstChild);
    if (!b.querySelector('svg')) { b.insertBefore(icon(), clip.nextSibling); b.classList.add('ml-ic'); }
    else b.classList.add('ml-ic');
  }
  function scan() { var bs = document.querySelectorAll(SEL); for (var i = 0; i < bs.length; i++) arm(bs[i]); }

  var ctx = null;
  function chime() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ctx = ctx || new AC();
      if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
      var t = ctx.currentTime, g = ctx.createGain(), o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
      o1.type = 'sine'; o2.type = 'sine';
      o1.frequency.setValueAtTime(880, t); o2.frequency.setValueAtTime(1320, t + 0.07);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.09, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o1.connect(g); o2.connect(g); g.connect(ctx.destination);
      o1.start(t); o1.stop(t + 0.08); o2.start(t + 0.07); o2.stop(t + 0.16);
    } catch (e) {}
  }
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function ignite(b, ev) {
    var r = b.getBoundingClientRect();
    if (!still) {
      var x = ev && ev.clientX ? ev.clientX - r.left : r.width / 2, y = ev && ev.clientY ? ev.clientY - r.top : r.height / 2;
      var burst = el('span', 'ml-burst'); burst.style.left = x + 'px'; burst.style.top = y + 'px';
      var clip = b.querySelector('.ml-clip'); (clip || b).appendChild(burst);
      setTimeout(function () { if (burst.parentNode) burst.parentNode.removeChild(burst); }, 700);
    }
    if (navigator.vibrate) { try { navigator.vibrate([18, 36, 26]); } catch (e) {} }
    var browserCall = b.classList.contains('pwc-btn') || b.hasAttribute('data-webcall');
    if (!browserCall) chime();
    if (b.querySelector('.ml-face')) return;
    // Face appears after the page's own click handlers ran, so nothing they save includes it.
    setTimeout(function () {
      var face = el('span', 'ml-face');
      face.appendChild(el('i', 'ml-led'));
      face.appendChild(document.createTextNode('Connecting Ring 1...'));
      var bars = el('span', 'ml-bars'); for (var i = 0; i < 7; i++) bars.appendChild(el('i'));
      face.appendChild(bars);
      b.appendChild(face);
      setTimeout(function () { if (face.parentNode) face.parentNode.removeChild(face); }, 1400);
    }, 0);
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.ml') : null;
    if (b) ignite(b, e);
  }, true);

  // Hero orb spins faster (2.4s) while any call audio plays.
  var html = document.documentElement;
  function audioState() {
    var m = document.querySelectorAll('audio,video'), on = false;
    for (var i = 0; i < m.length; i++) if (!m[i].paused && !m[i].muted && m[i].tagName === 'AUDIO') { on = true; break; }
    html.classList.toggle('ml-audio', on);
  }
  ['play', 'pause', 'ended'].forEach(function (t) { document.addEventListener(t, audioState, true); });

  scan();
  if (window.MutationObserver) {
    var pend = 0;
    new MutationObserver(function () { if (pend) return; pend = setTimeout(function () { pend = 0; scan(); }, 120); })
      .observe(document.body, { childList: true, subtree: true });
  }
})();
