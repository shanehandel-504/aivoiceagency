/* book-energy-2027.js · Dec 20 2026 · /book on all three brands: the multi-location line, the "Jump to Calendar"
   button and the brand on screen. The size pick itself still belongs to the WHALE:FILTER script in the page. */
(function () {
  'use strict';
  var box = document.querySelector('[data-scale]'), pill = document.querySelector('[data-multi]'), jump = document.querySelector('[data-jump-cal]'), frame = document.querySelector('.cal-frame');
  if (!box) return;
  function multi() { var r = box.querySelector('input[name="scale"]:checked'); return !!r && (r.value === 'mid' || r.value === 'big'); }
  function sync() { if (pill) pill.hidden = !multi(); }
  box.addEventListener('change', sync); sync();
  if (jump && frame) jump.addEventListener('click', function () {
    /* A visitor who already said "2–4 Locations" keeps that answer; only an empty or one-location pick moves to 5+. */
    var big = box.querySelector('input[value="big"]');
    if (big && !multi()) { big.checked = true; big.dispatchEvent(new Event('change', { bubbles: true })); }
    var still = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
    frame.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
    frame.setAttribute('tabindex', '-1'); frame.focus({ preventScroll: true });
  });
  /* the shared page (?brand=aic | ai100x) shows that brand's own name, line and footer mark */
  var m = /[?&]brand=(aic|ai100x)(?:&|$)/.exec(location.search), b = m && m[1];
  if (!b || /(^|\.)aichauffeur\.ai$/.test(location.hostname)) return;
  var B = { aic: ['AI CHAUFFEUR', 'https://aichauffeur.ai/', '+14147750019', '(414) 775-0019'], ai100x: ['AI100X', 'https://ai100x.ai/', '+14142408930', '(414) 240-8930'] }[b];
  var home = document.querySelector('.h27-l'), mark = document.querySelector('.h27-mark'), tel = document.querySelector('.h27-tel'), bk = document.querySelector('.h27-bk'), c = document.querySelector('[data-bk-call]');
  if (home && mark) { home.href = B[1]; home.setAttribute('aria-label', B[0] + ' home'); mark.textContent = B[0]; }
  if (tel) { tel.href = 'tel:' + B[2]; tel.textContent = B[3]; tel.setAttribute('aria-label', 'Call ' + B[3]); }
  if (bk) bk.href = '/book?brand=' + b;
  if (c) { c.href = 'tel:' + B[2]; var n = c.querySelector('.nb'); if (n) n.textContent = B[3]; }
  var here = document.querySelector('.f360-brands>a[href*="' + (b === 'aic' ? 'aichauffeur.ai' : 'ai100x.ai') + '"]');
  if (here) { var was = document.querySelector('.f360-brands>a[aria-current]'); if (was) was.removeAttribute('aria-current'); here.setAttribute('aria-current', 'page'); }
})();
