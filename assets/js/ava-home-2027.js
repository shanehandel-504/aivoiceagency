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
   Dec 28 2026, evening (Shane: "He runs way too fast, it should be his little feet bouncing around ... he needs to point at how it works,
   that's the player move"): once a visit, Chirp hops onto the clear track above the hero pill, trots along it on little bouncing feet,
   stops, points at the "Meet Chirp" player, and hops back onto its seat. The move itself is AvaAwakens.stroll. It is the only
   opening move on the page. The track is kept by the css, so nothing shifts. A tap, a key, a scroll or an open talk panel ends it at once.
   Only transform and opacity move.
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

  /* ---------- the one trot of the visit ---------- */
  var KEY = 'aa-trot1', body = k.small, stops = ['pointerdown', 'touchstart', 'keydown', 'wheel', 'resize'], on = false;
  function seen() { try { return sessionStorage.getItem(KEY) === '1'; } catch (e) { return true; } }   /* no storage: no trot, so it can never repeat */
  function end() { if (!on) return; off(); body.cancel(); if (w.AVAPuff && w.AVAPuff.touch) w.AVAPuff.touch(); }
  function off() { on = false; stops.forEach(function (n) { w.removeEventListener(n, end, true); }); w.removeEventListener('scroll', end); }
  function trot() {
    var pill = heroEl.querySelector('.aa-rimbar'), perch = heroEl.querySelector('.aa-perch'), above = heroEl.previousElementSibling, play = d.querySelector('.aa-meet .pt-xp');
    if (!pill || !perch || !above || !play || !A.stroll || !w.AVAPuff || seen() || A.paused() || w.scrollY > 4) return;
    if (w.pushTalk && w.pushTalk.isOpen()) return;
    var p = pill.getBoundingClientRect(), m = play.getBoundingClientRect();
    if (p.top < 0 || p.bottom > w.innerHeight || m.bottom > w.innerHeight) return;   /* the button or the player is off the screen: Chirp stays on its seat */
    if (!A.stroll({ body: body, pill: pill, perch: perch, play: play, roof: above.getBoundingClientRect().bottom, done: function () { off(); if (w.AVAPuff.touch) w.AVAPuff.touch(); } })) return;
    try { sessionStorage.setItem(KEY, '1'); } catch (e) {}
    on = true; stops.forEach(function (n) { w.addEventListener(n, end, { capture: true, passive: true }); }); w.addEventListener('scroll', end, { passive: true });
  }
  function soon() { setTimeout(function () { (w.requestIdleCallback || function (f) { f(); })(trot, { timeout: 1500 }); }, 900); }
  if (d.readyState === 'complete') soon(); else w.addEventListener('load', soon);

})(window, document);
