/* bands-2027.js · small page behaviors for the 2027 color-band pages. Plain vanilla JS.
   Audio rows (one <audio> per row, m4a with mp3 fallback, 0.4s half-ring while it loads),
   the call-flow drop, phone accordions, the live board and scroll reveals. */
(function () {
  'use strict';
  var rm = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
  var phone = window.matchMedia && matchMedia('(max-width:1023px)').matches;
  var $$ = function (s, p) { return [].slice.call((p || document).querySelectorAll(s)); };
  if (!rm) window.addEventListener('load', function () { document.body.classList.add('motion-ok'); reveal(); });

  /* ---- live call chips: Caller Need -> Your Hours & Prices -> Address Verified ->
     Appointment Set or Level 2 Live Transfer -> Owner Text Sent, in step with the recording ---- */
  var lc = document.querySelector('[data-lchips]'), lcItems = lc ? $$('li', lc) : [];
  function chips(btn, frac) {
    if (!lc) return;
    var end = btn ? btn.getAttribute('data-end') : 'book';
    lcItems.forEach(function (li) {
      var alt = li.getAttribute('data-' + end); if (alt) li.lastChild.textContent = alt;
      li.classList.toggle('on', !!btn && frac >= parseFloat(li.getAttribute('data-at')));
    });
  }

  /* ---- audio ---- */
  var V = '?v=20261212', cur = null;
  function fmt(s) { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  $$('.call').forEach(function (b) {
    var src = b.getAttribute('data-src'), tm = b.querySelector('.tm'), bar = b.parentNode.querySelector('.bar i');
    var a = null, fb = false, dog = 0, last = -1;
    function label() { tm.textContent = a && a.duration ? (a.currentTime > 0 ? fmt(a.currentTime) + ' / ' : '') + fmt(a.duration) : ''; }
    function idle() { b.setAttribute('aria-pressed', 'false'); b.classList.remove('wait'); clearInterval(dog); }
    function swap() {
      if (fb) return false; fb = true; var t = a.currentTime || 0; a.src = src.replace(/\.m4a$/, '.mp3') + V; a.load();
      a.addEventListener('loadedmetadata', function f() { a.removeEventListener('loadedmetadata', f); try { a.currentTime = t; } catch (e) {} }, false); return true;
    }
    function make() { /* the audio element is made on first tap, so the page loads no audio up front */
      a = document.createElement('audio'); a.preload = 'auto'; a.setAttribute('playsinline', ''); a.src = src + V; b.parentNode.appendChild(a);
      a.addEventListener('stop', function () { idle(); a.currentTime = 0; bar.style.width = '0'; label(); chips(null, 0); });
      a.addEventListener('loadedmetadata', label);
      a.addEventListener('waiting', function () { if (!a.paused) b.classList.add('wait'); });
      a.addEventListener('playing', function () { b.classList.remove('wait'); label(); });
      a.addEventListener('timeupdate', function () { if (!a.duration) return; bar.style.width = (a.currentTime / a.duration * 100) + '%'; label(); chips(b, a.currentTime / a.duration); });
      a.addEventListener('error', function () { if (cur === a && swap()) go(); else idle(); });
      a.addEventListener('ended', function () { idle(); a.currentTime = 0; bar.style.width = '0'; label(); chips(b, 1); if (cur === a) cur = null; });
    }
    function go() {
      b.setAttribute('aria-pressed', 'true'); if (a.readyState < 3) b.classList.add('wait');
      var p = a.play();
      if (p && p.catch) p.catch(function () { if (swap()) { var p2 = a.play(); if (p2 && p2.catch) p2.catch(idle); } else idle(); });
      clearInterval(dog); last = -1;
      dog = setInterval(function () { if (a.paused) { clearInterval(dog); return; } if (a.currentTime === last) { if (swap()) go(); } last = a.currentTime; }, 4000);
    }
    if (b) b.addEventListener('click', function () {
      if (!a) make();
      if (cur === a) { if (a.paused) go(); else { a.pause(); idle(); } return; }
      if (cur) { cur.pause(); cur.dispatchEvent(new Event('stop')); }
      cur = a; go();
    });
  });

  /* ---- call-flow drop: curves are drawn from the real pill positions ---- */
  $$('[data-cfd]').forEach(function (c) {
    var acts = $$('.cfd-act', c), k = c.querySelector('[data-cfd-k]'), t = c.querySelector('[data-cfd-t]');
    var out = JSON.parse(c.getAttribute('data-out'));
    function set(i) { c.setAttribute('data-on', i); acts.forEach(function (b, j) { b.setAttribute('aria-pressed', j === i ? 'true' : 'false'); }); k.textContent = out[i][0]; t.textContent = out[i][1]; }
    acts.forEach(function (b, i) { b.addEventListener('click', function () { set(i); }); });
    document.addEventListener('t27:flow', function (e) { if (out[e.detail]) set(e.detail); });
    function draw() {
      var box = c.getBoundingClientRect(), pills = $$('.cfd-pill', c), w1 = c.querySelector('.w1'), w2 = c.querySelector('.w2'), top = c.querySelector('.cfd-top').getBoundingClientRect();
      if (!pills.length || !box.width) return;
      var W = w1.getBoundingClientRect(), H1 = W.height, H2 = w2.getBoundingClientRect().height, cx = top.left + top.width / 2 - W.left;
      w1.setAttribute('viewBox', '0 0 ' + W.width + ' ' + H1); w2.setAttribute('viewBox', '0 0 ' + W.width + ' ' + H2);
      w1.setAttribute('preserveAspectRatio', 'none'); w2.setAttribute('preserveAspectRatio', 'none');
      var p1 = w1.querySelectorAll('path'), p2 = w2.querySelectorAll('path');
      pills.forEach(function (p, i) {
        var r = p.getBoundingClientRect(), x = r.left + r.width / 2 - W.left;
        p1[i].setAttribute('d', 'M' + cx + ' 0C' + cx + ' ' + H1 * 0.62 + ' ' + x + ' ' + H1 * 0.38 + ' ' + x + ' ' + H1);
        p2[i].setAttribute('d', 'M' + x + ' 0V' + H2);
      });
    }
    draw(); window.addEventListener('resize', draw); window.addEventListener('load', draw);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  });

  /* ---- dashboards: open cards on desktop, tap-open on phones (same HTML) ---- */
  if (phone) $$('details.tier').forEach(function (d, i) { if (i > 0) d.removeAttribute('open'); });

  /* ---- live board: rows land one at a time, then hold ---- */
  $$('[data-board] li').forEach(function (li, i, all) {
    if (rm) return;
    li.style.opacity = '0'; li.style.transition = 'opacity .4s ease';
    var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); setTimeout(function () { li.style.opacity = '1'; }, 350 * i); } });
    io.observe(li.parentNode);
  });

  /* ---- scroll reveal ---- */
  function reveal() {
    if (!('IntersectionObserver' in window)) { $$('.rv').forEach(function (e) { e.classList.add('in'); }); return; }
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -8% 0px' });
    $$('.rv').forEach(function (e) { io.observe(e); });
  }
})();

/* explainer band: plays muted only while in view (and never under reduced motion); always muted (Dec 13) */
(function () {
  var f = document.querySelector('[data-xv]');
  if (!f) return;
  var v = f.querySelector('video'), b = f.querySelector('.xv-snd');
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function play() { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
  if (!calm && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { v.preload = 'auto'; play(); } else v.pause(); });
    }, { threshold: 0.4 }).observe(f);
  }
  if (b) b.addEventListener('click', function () {
    var on = v.muted;
    v.muted = !on;
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.textContent = on ? 'Sound on · tap to mute' : 'Tap for sound';
    if (on) { v.currentTime = v.ended ? 0 : v.currentTime; play(); }
  });
})();

/* TAP TO HEAR LIVE CALL (Dec 13 2026 · 1213d). Silent motion by default; one tap swaps in the 45-second
   orb film with the real recorded call and plays it with sound. Ends or second tap = back to the silent loop. */
(function () {
  var f = document.querySelector('[data-xv]');
  var b = f && f.querySelector('[data-xv-live]');
  if (!b) return;
  var v = f.querySelector('video'), s0 = v.querySelector('source'), src0 = s0 ? s0.getAttribute('src') : v.getAttribute('src'), html0 = b.innerHTML;
  function back() {
    delete v.dataset.live; v.muted = true; v.loop = true;
    v.setAttribute('src', src0); v.load();
    b.setAttribute('aria-pressed', 'false'); b.innerHTML = html0;
  }
  b.addEventListener('click', function () {
    if (v.dataset.live) { back(); return; }
    v.dataset.live = '1'; v.loop = false; v.setAttribute('src', b.getAttribute('data-src')); v.load();
    v.muted = false; var p = v.play(); if (p && p.catch) p.catch(function () {});
    b.setAttribute('aria-pressed', 'true'); b.innerHTML = '<span aria-hidden="true">\u{1F50A}</span> Playing live call · tap to stop';
    if (window.va) window.va('event', { name: 'xv_live_call_play' });
  });
  v.addEventListener('ended', function () { if (v.dataset.live) back(); });
})();