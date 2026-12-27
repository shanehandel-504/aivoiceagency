/* ava-home-2027.js · Dec 26 2026 · Chirp on the three homepages (Wave 1, Dec 26 2026).
   Three identical copies: assets/js/, ai100x/assets/js/ and the aichauffeur repo assets/js/. Change all three together.
   Load order: audio-session-2027.js, tap-talk-2027.js, clean-2027.js, the Ask box files, living-widget-2027.js,
   ava-awakens-2027.js, then this file.
   What it does (Dec 26 2026, the calm page): one Chirp, one chat, two places.
   1. Hero: Chirp sits on the right rim of the "Let's Chat" pill. No room is kept above the pill.
      The hero's three doors are Let's Chat, Call and Book.
   2. After the hero pill leaves the screen: one small "Let's Chat" pill at the bottom right. It hides while the chat is open,
      near the page's own Ask box and the footer, and whenever it would sit on a link, a button or a box.
   Chirp breathes slowly, holds still while the page scrolls and for 900ms after, and says one short hello a tab.
   A cold page is silent: no microphone and no call until a visitor taps "Talk instead" inside the open chat. */
(function (w, d) {
  'use strict';
  var A = w.AvaAwakens, root = d.documentElement, heroEl = d.getElementById('aa-hero');
  if (!A || !heroEl || w.__aaHome) return;
  var brand = root.getAttribute('data-brand') || 'ava'; if (!/^(ava|aic|ai100x)$/.test(brand)) brand = 'ava';
  var HOME = /(^|\.)aichauffeur\.ai$/.test(location.hostname) ? 'https://aivoiceagency.ai' : '';   /* the one answer service lives on the parent site */
  /* the hero: the plain link gives way to the living button */
  var plain = heroEl.querySelector('[data-aa-nojs]'); if (plain) plain.parentNode.removeChild(plain);
  var k = A.dock(heroEl, { brand: brand, mode: 'A', bar: false, rim: true, calm: true, away: '#ask-band,footer', api: HOME + '/api/ask' });
  w.__aaHome = k; root.setAttribute('data-aa-live', 'true'); root.classList.add('aa-calm');   /* the small pill is the one bottom thing: the slim Ask bar steps aside (css) */

  /* the page's own Pause motion switch holds Chirp still too */
  function hold() { A.pause(root.classList.contains('lw-still')); }
  hold(); if (w.MutationObserver) new MutationObserver(hold).observe(root, { attributes: true, attributeFilter: ['class'] });

})(window, document);
