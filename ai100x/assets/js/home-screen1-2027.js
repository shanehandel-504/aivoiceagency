/* home-screen1-2027.js · BOX-001 (Dec 21 2026) · header and recorded-call players for the three new homepages.
   Three copies, kept identical: assets/, ai100x/assets/, aichauffeur assets/. Plain JS, no packages.
   The + pill drawers and the one focal light live in aurora-governor.js. */
(function () {
  'use strict';
  var d = document, hd = d.getElementById('hd');
  function all(s, r) { return [].slice.call((r || d).querySelectorAll(s)); }
  if (hd) {
    var last = Math.max(0, window.pageYOffset || 0), q = false;
    window.addEventListener('scroll', function () {
      if (q) return; q = true;
      requestAnimationFrame(function () {
        q = false; var y = Math.max(0, window.pageYOffset || 0), dy = y - last;
        if (y <= 16) hd.classList.remove('is-hid');
        else if (Math.abs(dy) < 8) return;
        else hd.classList.toggle('is-hid', dy > 0 && y > 64);
        last = y;
      });
    }, { passive: true });
    hd.addEventListener('focusin', function () { hd.classList.remove('is-hid'); });
  }
  function mmss(s) { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  /* one recorded call plays at a time. Markup: [data-call] > .pb + .bar(>i>b) + .pt + audio (+ .pulse li[data-t]) */
  all('[data-call]').forEach(function (c) {
    var au = c.querySelector('audio'), b = c.querySelector('.pb'), bar = c.querySelector('.bar'), fill = c.querySelector('.bar b'), pt = c.querySelector('.pt'), steps = all('.pulse li', c);
    if (!au || !b || !bar) return;
    var total = Number(bar.getAttribute('aria-valuemax')) || 0, name = (b.getAttribute('aria-label') || '').replace(/^Play /, '');
    function dur() { return isFinite(au.duration) && au.duration > 0 ? au.duration : total; }
    function paint() {
      var t = au.currentTime || 0, D = dur();
      if (fill) fill.style.transform = 'scaleX(' + (D ? Math.min(1, t / D) : 0) + ')';
      if (pt) pt.textContent = t > 0 ? mmss(t) : mmss(D);
      bar.setAttribute('aria-valuenow', String(Math.floor(t))); bar.setAttribute('aria-valuetext', mmss(t) + ' of ' + mmss(D));
      steps.forEach(function (li) { li.classList.toggle('on', t > 0 && t >= Number(li.getAttribute('data-t'))); });
    }
    function seek(t) { try { au.currentTime = Math.max(0, Math.min(dur() - 0.25, t)); } catch (e) {} paint(); }
    function mark(on) { c.classList.toggle('playing', on); b.setAttribute('aria-label', (on ? 'Pause ' : 'Play ') + name); }
    b.addEventListener('click', function () {
      if (!au.paused) { au.pause(); return; }
      all('audio').forEach(function (o) { if (o !== au && !o.paused) o.pause(); });
      var p = au.play(); if (p && p.catch) p.catch(function () { mark(false); });
    });
    au.addEventListener('play', function () { mark(true); });
    au.addEventListener('pause', function () { mark(false); });
    au.addEventListener('ended', function () { mark(false); });
    au.addEventListener('timeupdate', paint); au.addEventListener('loadedmetadata', paint);
    bar.addEventListener('click', function (e) { var r = bar.getBoundingClientRect(); if (r.width) seek((e.clientX - r.left) / r.width * dur()); });
    bar.addEventListener('keydown', function (e) {
      var t = au.currentTime || 0, k = { ArrowRight: t + 5, ArrowUp: t + 5, ArrowLeft: t - 5, ArrowDown: t - 5, Home: 0, End: dur() }[e.key];
      if (k === undefined) return; e.preventDefault(); seek(k);
    });
  });
  /* print reads every folded transcript */
  window.addEventListener('beforeprint', function () { all('details').forEach(function (x) { x.open = true; }); });
})();
