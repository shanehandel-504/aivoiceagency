/* book-energy-2027.js · Dec 20 2026, BOX-021 and BOX-024 Dec 22 2026 · /book on all three brands: the multi-location line and the
   brand on screen. The size pick itself still belongs to the WHALE:FILTER script in the page. */
(function () {
  'use strict';
  var box = document.querySelector('[data-scale]'), pill = document.querySelector('[data-multi]');
  if (!box) return;
  function multi() { var r = box.querySelector('input[name="scale"]:checked'); return !!r && (r.value === 'mid' || r.value === 'big'); }
  function sync() { if (pill) pill.hidden = !multi(); }
  box.addEventListener('change', sync); sync();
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
