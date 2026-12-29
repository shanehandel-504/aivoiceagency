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
   Dec 28 2026 (Shane: slow and cute, "his little feet bouncing around ... he needs to point at how it works, that's the player move"):
   once a visit, Chirp tiptoes in along the clear track above the hero pill, does one slow somersault, hops down onto its seat and says
   "Go ahead. Push my buttons." A moment later it points at the "Meet Chirp" player and looks back at Push to talk. The move itself is
   AvaAwakens.opening. It is the only opening move on the page. The track is kept by the css, so nothing shifts. A tap, a key, a scroll
   or an open talk panel ends it at once, and Chirp is on its seat.
   After 45 quiet seconds push-talk-2027.js asks for one gentle hop and one line. While the hero pill is on screen, this Chirp does it.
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
  hold(); if (w.MutationObserver) new MutationObserver(function () { hold(); if (root.classList.contains('pt-open') || A.paused()) { end(); arrive(); } }).observe(root, { attributes: true, attributeFilter: ['class'] });

  /* ---------- the opening of the visit ---------- */
  var KEY = 'chirp-open', body = k.small, stops = ['pointerdown', 'touchstart', 'keydown', 'wheel', 'resize'], on = false, P = w.AVAPuff;
  var pill = heroEl.querySelector('.aa-rimbar'), perch = heroEl.querySelector('.aa-perch'), play = d.querySelector('.aa-meet .pt-xp');
  function seen() { try { return sessionStorage.getItem(KEY) === '1'; } catch (e) { return true; } }   /* no storage: no opening, so it can never repeat */
  function arrive() { heroEl.classList.remove('aa-soon'); }
  function end() { if (!on) return; off(); body.cancel(); if (P) { P.hush(); P.touch(); } }
  function off() { on = false; stops.forEach(function (n) { w.removeEventListener(n, end, true); }); w.removeEventListener('scroll', end); }
  /* Chirp's line, in the clear track above the pill, with its point down at Chirp. Nothing sits under it, and it is never on the button. */
  function line(text, ms) {
    return !!P && P.say(heroEl, text, function (e) {
      var h = heroEl.getBoundingClientRect(), p = pill.getBoundingClientRect(), c = perch.getBoundingClientRect();
      e.setAttribute('data-tail', 'down'); e.style.right = (h.right - p.right + 6).toFixed(1) + 'px'; e.style.top = (p.top - h.top - e.offsetHeight - 7).toFixed(1) + 'px';
      e.style.setProperty('--tail', (p.right - 6 - c.left - c.width / 2 - 7).toFixed(1) + 'px');
    }, ms, w.pushTalk && w.pushTalk.clear);
  }
  function show() {
    var above = heroEl.previousElementSibling;
    if (!pill || !perch || !above || !play || !A.opening || !P || seen() || A.paused() || w.scrollY > 4 || (w.pushTalk && w.pushTalk.isOpen())) return arrive();
    var p = pill.getBoundingClientRect(), m = play.getBoundingClientRect();
    if (p.top < 0 || p.bottom > w.innerHeight) return arrive();   /* the button is off the screen: Chirp is on its seat */
    if (!A.opening({ body: body, pill: pill, perch: perch, play: m.bottom > w.innerHeight ? null : play, roof: above.getBoundingClientRect().bottom, start: arrive,
      say: function (ms) { line(A.cues[0], ms); }, done: function () { off(); P.touch(); } })) return arrive();
    try { sessionStorage.setItem(KEY, '1'); } catch (e) {}
    on = true; stops.forEach(function (n) { w.addEventListener(n, end, { capture: true, passive: true }); }); w.addEventListener('scroll', end, { passive: true });
  }
  /* until it steps out, the seat is empty, so Chirp never jumps from its seat to the start of the track. Whatever happens, it is back in four seconds. */
  if (!seen() && !A.paused() && P && w.scrollY < 5) { heroEl.classList.add('aa-soon'); setTimeout(function () { if (!on) arrive(); }, 4000); ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (n) { w.addEventListener(n, arrive, { capture: true, passive: true, once: true }); }); }
  function soon() { setTimeout(function () { (w.requestIdleCallback || function (f) { f(); })(show, { timeout: 1500 }); }, 700); }
  if (d.readyState === 'complete') soon(); else w.addEventListener('load', soon);

  /* the 45 quiet seconds, while the hero pill is on screen: one gentle hop and the line. push-talk-2027.js keeps the clock and asks once. */
  k.idle = function (text, ms) {
    var p = pill.getBoundingClientRect(); if (on || body.busy() || body.frozen() || p.top < 0 || p.bottom > w.innerHeight || !line(text, ms)) return false;
    var f = body.puff(); if (f) f.star().hop().happy(1400); return true;
  };

})(window, document);
