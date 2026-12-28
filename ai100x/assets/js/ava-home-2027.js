/* ava-home-2027.js · Dec 26 2026 · Chirp on the three homepages (Wave 1, Dec 26 2026).
   Three identical copies: assets/js/, ai100x/assets/js/ and the aichauffeur repo assets/js/. Change all three together.
   Load order: audio-session-2027.js, tap-talk-2027.js, clean-2027.js, the Ask box files, living-widget-2027.js,
   ava-awakens-2027.js, then this file, then push-talk-2027.js.
   What it does (Dec 27 2026, the calm page): one Chirp on the hero, one voice sheet.
   1. Hero: Chirp sits on the right rim of the "Push to talk" pill. No room is kept above the pill.
      The hero's three doors are Push to talk, Call and Book. A tap on the pill opens the voice sheet and starts a talk,
      mic first (push-talk-2027.js). Ask Chirp, lower on the page, is the one place to type.
   2. After the hero pill leaves the screen: the one small "Push to talk" button at the bottom right. It belongs to
      push-talk-2027.js and is the same on every page of the site.
   Dec 28 2026: once a visit, Chirp takes a few quick steps along the clear gap above the hero pill, turns one somersault, hops onto
   its seat and waves for 0.8 seconds. The gap is measured one time before it starts, and the whole move stays inside it. A tap, a
   key, a scroll or an open talk panel ends it at once. Only transform and opacity move.
   Chirp breathes slowly, holds still while the page scrolls and for 900ms after.
   A cold page is silent: no microphone and no call until a visitor taps "Push to talk". */
(function (w, d) {
  'use strict';
  var A = w.AvaAwakens, root = d.documentElement, heroEl = d.getElementById('aa-hero');
  if (!A || !heroEl || w.__aaHome) return;
  var brand = root.getAttribute('data-brand') || 'ava'; if (!/^(ava|aic|ai100x)$/.test(brand)) brand = 'ava';
  var HOME = /(^|\.)aichauffeur\.ai$/.test(location.hostname) ? 'https://aivoiceagency.ai' : '';   /* the one answer service lives on the parent site */
  /* the hero: the plain link gives way to the living button */
  var plain = heroEl.querySelector('[data-aa-nojs]'); if (plain) plain.parentNode.removeChild(plain);
  var k = A.dock(heroEl, { brand: brand, mode: 'A', bar: false, rim: true, calm: true, tuck: false, away: '#ask-band,footer', api: HOME + '/api/ask' });   /* tuck false: the small bottom-right button is push-talk-2027.js, the same on every page */
  w.__aaHome = k; root.setAttribute('data-aa-live', 'true'); root.classList.add('aa-calm');   /* the small pill is the one bottom thing: the slim Ask bar steps aside (css) */

  /* the page's own Pause motion switch holds Chirp still too */
  function hold() { A.pause(root.classList.contains('lw-still')); }
  hold(); if (w.MutationObserver) new MutationObserver(function () { hold(); if (root.classList.contains('pt-open')) end(); }).observe(root, { attributes: true, attributeFilter: ['class'] });

  /* ---------- the one somersault of the visit ---------- */
  var KEY = 'aa-rolled', body = k.small, stops = ['pointerdown', 'touchstart', 'keydown', 'wheel'], on = false, t = 0;
  function seen() { try { return sessionStorage.getItem(KEY) === '1'; } catch (e) { return true; } }   /* no storage: no roll, so it can never repeat */
  function end() { if (!on) return; on = false; clearTimeout(t); drop(); body.cancel(); if (w.AVAPuff && w.AVAPuff.touch) w.AVAPuff.touch(); }
  function drop() { stops.forEach(function (n) { w.removeEventListener(n, end, true); }); w.removeEventListener('scroll', end); }
  function roll() {
    var pill = heroEl.querySelector('.aa-rimbar'), perch = heroEl.querySelector('.aa-perch'), above = heroEl.previousElementSibling, fly = body && body.fly;
    if (!pill || !perch || !above || !fly || !fly.animate || !w.AVAPuff || seen() || d.hidden || A.paused() || body.busy() || (body.frozen && body.frozen()) || w.scrollY > 4) return;
    if (w.pushTalk && w.pushTalk.isOpen()) return;
    var p = pill.getBoundingClientRect(), c = perch.getBoundingClientRect(), gap = p.top - above.getBoundingClientRect().bottom, size = c.height;
    if (gap < 14 || p.bottom > w.innerHeight || p.top < 0) return;   /* no clear track above the pill: Chirp stays on its seat */
    /* on the track Chirp is as tall as the gap allows. Its feet stand on the pill's top edge, clear of the headline and of the words in the pill. */
    var s = Math.min(1, gap / 37 * 38 / size), up = p.top - 1 - (c.bottom - .1 * size * s), left = p.left + 14 - c.left, z = ' scale(' + s.toFixed(3) + ')', turn = fly.firstChild;
    function at(x, y, k2) { return 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)' + k2; }
    try { sessionStorage.setItem(KEY, '1'); } catch (e) { return; }
    on = true; stops.forEach(function (n) { w.addEventListener(n, end, { capture: true, passive: true }); }); w.addEventListener('scroll', end, { passive: true });
    body.begin(3000);
    body.anim(fly, [
      { transform: at(left, up, z), opacity: 0, offset: 0, easing: 'linear' },
      { transform: at(left, up, z), opacity: 1, offset: .08, easing: 'cubic-bezier(.45,.1,.6,1)' },
      { transform: at(0, up, z), opacity: 1, offset: .78, easing: 'cubic-bezier(.4,0,.6,1)' },
      { transform: at(0, up * .5, ' scale(' + (s + (1 - s) * .45).toFixed(3) + ')'), opacity: 1, offset: .89, easing: 'cubic-bezier(.3,.4,.4,1)' },
      { transform: 'translate(0,0) scale(1)', opacity: 1, offset: 1 }], 2000);
    turn.style.transformOrigin = '50% 56%';
    /* quick steps first, a small crouch, then one full turn */
    var c1 = body.puff(); if (c1) c1.face(1).mood('fullRun', 760);
    body.anim(turn, [{ transform: 'rotate(0) scale(1,1)', offset: 0 }, { transform: 'rotate(0) scale(1,1)', offset: .32, easing: 'ease-out' }, { transform: 'rotate(-10deg) scale(1.08,.86)', offset: .4, easing: 'cubic-bezier(.35,0,.3,1)' },
      { transform: 'rotate(360deg) scale(1,1)', offset: .78 }, { transform: 'rotate(360deg) scale(1,1)', offset: 1 }], 2000);
    t = setTimeout(function () { if (w.AVAPuff.touch) w.AVAPuff.touch(); var c2 = body.puff(); if (on && c2) c2.mood('sayHi', 800); t = setTimeout(function () { on = false; drop(); }, 820); }, 2010);
  }
  function soon() { setTimeout(function () { (w.requestIdleCallback || function (f) { f(); })(roll, { timeout: 1500 }); }, 900); }
  if (d.readyState === 'complete') soon(); else w.addEventListener('load', soon);

})(window, document);
