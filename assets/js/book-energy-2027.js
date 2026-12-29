/* book-energy-2027.js · Dec 20 2026, BOX-021 and BOX-024 Dec 22 2026 · /book on all three brands: the multi-location line and the
   brand on screen. The size pick itself still belongs to the WHALE:FILTER script in the page. */
(function () {
  'use strict';
  var box = document.querySelector('[data-scale]'), pill = document.querySelector('[data-multi]');
  if (!box) return;
  function multi() { var r = box.querySelector('input[name="scale"]:checked'); return !!r && (r.value === 'mid' || r.value === 'big'); }
  function sync() { if (pill) pill.hidden = !multi(); }
  box.addEventListener('change', sync); sync();
  /* Safari drops the keyboard ring when an arrow key moves the pick, so the page remembers that the keyboard is in use. A press clears it. */
  box.addEventListener('keydown', function () { box.classList.add('is-keys'); });
  window.addEventListener('pointerdown', function () { box.classList.remove('is-keys'); }, true);
  /* The shared page (?brand=aic | ai100x) shows that brand's own name and line. The name is plain text there:
     the booking page sends nobody to another site. */
  var m = /[?&]brand=(aic|ai100x)(?:&|$)/.exec(location.search), b = m && m[1];
  if (!b || /(^|\.)(aichauffeur|ai100x)\.ai$/.test(location.hostname)) return; /* those two have a booking page of their own */
  var B = { aic: ['AI CHAUFFEUR', '+14147750019', '(414) 775-0019'], ai100x: ['AI100X', '+14142408930', '(414) 240-8930'] }[b];
  var home = document.querySelector('.h27-l'), mark = document.querySelector('.h27-mark'), tel = document.querySelector('.h27-tel'), bk = document.querySelector('.h27-bk'), c = document.querySelector('[data-bk-call]');
  if (home && mark) { home.removeAttribute('href'); home.removeAttribute('aria-label'); mark.textContent = B[0]; }
  if (tel) { tel.href = 'tel:' + B[1]; tel.textContent = B[2]; tel.setAttribute('aria-label', 'Call ' + B[2]); }
  if (bk) bk.href = '/book?brand=' + b;
  if (c) { c.href = 'tel:' + B[1]; var n = c.querySelector('.nb'); if (n) n.textContent = B[2]; }
})();

/* EXPAND (Dec 23 2026): the calendar opens to the whole screen on this page. The frame stays where it is, so nothing reloads,
   a picked day stays picked, and the address bar keeps our own address. Close, Escape or the shade puts it back. */
(function () {
  'use strict';
  var card = document.querySelector('.cal-card'), open = document.querySelector('[data-bk-full]');
  if (!card || !open) return;
  var bar = card.querySelector('.cal-bar'), x = document.createElement('button'), H = document.documentElement, y = 0;
  x.type = 'button'; x.className = 'cal-x'; x.hidden = true; x.textContent = 'Close'; x.setAttribute('aria-label', 'Close the full-screen calendar'); x.setAttribute('data-event', 'book_fullscreen_close');
  card.insertBefore(x, card.firstChild);
  if (bar && !bar.id) bar.id = 'cal-bar';
  function set(on) {
    if (on) y = window.pageYOffset;
    // every box around the card steps up with it, so no later band of the page can sit on top
    for (var p = card.parentElement; p && p !== document.body; p = p.parentElement) p.classList.toggle('cal-up', on);
    H.classList.toggle('cal-full', on); x.hidden = !on; open.setAttribute('aria-expanded', String(on));
    if (on) { card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); if (bar) card.setAttribute('aria-labelledby', bar.id); card.scrollTop = 0; x.focus(); }
    else { ['role', 'aria-modal', 'aria-labelledby'].forEach(function (a) { card.removeAttribute(a); }); window.scrollTo(0, y); open.focus({ preventScroll: true }); }
  }
  open.addEventListener('click', function () { set(true); });
  x.addEventListener('click', function () { set(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !x.hidden) set(false); });
  document.addEventListener('focusin', function (e) { if (!x.hidden && !card.contains(e.target)) x.focus(); });
})();
