/* ava-home-2027.js · Dec 26 2026 · STAGED for the three homepages. Not live until the owner picks a shape and types GO.
   Three identical copies: assets/js/, ai100x/assets/js/ and the aichauffeur repo assets/js/. Change all three together.
   Load order: audio-session-2027.js, tap-talk-2027.js, clean-2027.js, the Ask box files, living-widget-2027.js,
   ava-awakens-2027.js, then this file.
   What it does: one AVA, one chat, five spots on the page.
   1. Hero: AVA greets above the "Let's Chat" pill, next to the Call, Talk Live and Book buttons. Those buttons are not touched.
   2. Ask box: AVA runs the top rail of the page's own Ask box. No second box to type in is added, and no price sits near it.
   3. Mid page: the somersault bar.
   4. Price card: AVA peeks toward the page's one price card. No price words are added.
   5. Above the footer: the goodbye wave.
   Only the spot on screen holds AVA. The spot bars are real links, so they still go to the booking page with no script.
   A cold page is silent: no microphone and no call until a visitor taps "Talk instead" inside the open chat.
   The pick: <html data-aa-shape="fox|flick|comet|wink" data-aa-mode="A|B">. With no pick it is Sonic-Fox and Mode A. */
(function (w, d) {
  'use strict';
  var A = w.AvaAwakens, root = d.documentElement, heroEl = d.getElementById('aa-hero');
  if (!A || !heroEl || w.__aaHome) return;
  var brand = root.getAttribute('data-brand') || 'ava'; if (!/^(ava|aic|ai100x)$/.test(brand)) brand = 'ava';
  var HOME = /(^|\.)aichauffeur\.ai$/.test(location.hostname) ? 'https://aivoiceagency.ai' : '';   /* the one answer service lives on the parent site */
  var band = d.getElementById('ask-band');
  function form() { return band ? band.querySelector('form') : null; }
  function field() { return band ? band.querySelector('textarea,input[type=text]') : null; }

  /* the hero: the plain link gives way to the living button */
  var plain = heroEl.querySelector('[data-aa-nojs]'); if (plain) plain.parentNode.removeChild(plain);
  var k = A.dock(heroEl, { brand: brand, shape: root.getAttribute('data-aa-shape') || 'fox', mode: root.getAttribute('data-aa-mode') === 'B' ? 'B' : 'A',
    bar: false, rail: form, railInput: field, api: HOME + '/api/ask' });
  w.__aaHome = k; root.setAttribute('data-aa-live', 'true');

  /* the page's own Pause motion switch (on the Talk Live button) holds AVA still too */
  function hold() { A.pause(root.classList.contains('lw-still')); }
  hold(); if (w.MutationObserver) new MutationObserver(hold).observe(root, { attributes: true, attributeFilter: ['class'] });

  /* the Ask box is built by its own script, so its spot is built here, right on top of its rail */
  var f = form();
  if (f && !d.getElementById('aa-ask')) {
    var a = d.createElement('div'), b = d.createElement('button'), pill = d.createElement('span'), word = d.createElement('span'), perch = d.createElement('span');
    a.id = 'aa-ask'; a.className = 'aa-dock aa-spot aa-home-ask'; a.setAttribute('data-aa-spot', 'ask');
    b.type = 'button'; b.className = 'aa-go aa-row'; b.setAttribute('data-aa-go', ''); b.setAttribute('data-event', 'chat_open_ask');
    pill.className = 'aa-pill'; word.className = 'aa-pill-a'; word.textContent = A.words.chat; perch.className = 'aa-perch'; perch.setAttribute('data-aa-perch', '');
    pill.appendChild(word); b.appendChild(pill); b.appendChild(perch); a.appendChild(b); f.parentNode.insertBefore(a, f);
  }
  var all = d.querySelectorAll('[data-aa-spot]'), i;
  for (i = 0; i < all.length; i++) k.spot(all[i]);
  k.auto = true;

  /* AVA follows the page's own Ask box, and only while standing at it. Typing is never shown as listening.
     A cheer needs a checked answer: the fallback line and a failed request never get one. */
  var asked = 0, calmT = 0;
  function near() { var h = k.at(); return !!h && h.kind === 'ask' && !k.isOpen(); }
  function calm(ms) { clearTimeout(calmT); calmT = setTimeout(function () { k.small.rise(0); k.small.recover(); k.small.core('calm'); }, ms); }
  if (band) band.addEventListener('input', function () { if (near() && !asked) k.small.core('draft', 1600); }, true);
  d.addEventListener('askband:sent', function () { if (!near()) return; asked = 1; clearTimeout(calmT); k.small.rise(.34); k.small.core('think'); });
  d.addEventListener('askband:answered', function (e) {
    if (!asked) return; asked = 0;
    var v = e.detail || {};
    if (v.hasVerifiedAnswer === true) { k.small.rise(1); k.small.toss(v.n % 2 ? 'thumb' : 'spark'); if (v.hasVerifiedPlan === true) k.small.kaboom({ roll: true }); calm(1400); }
    else { k.small.rise(0); k.small.stepBack(); calm(2600); }
  });
})(window, document);
