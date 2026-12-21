/* book-energy-2027.js · Dec 20 2026 · /book on all three brands: the multi-location confirmation line and the
   "Jump to Calendar" button. The size pick itself still belongs to the WHALE:FILTER script in the page. */
(function () {
  'use strict';
  var box = document.querySelector('[data-scale]'), pill = document.querySelector('[data-multi]'), jump = document.querySelector('[data-jump-cal]'), frame = document.querySelector('.cal-frame');
  if (!box) return;
  function sync() { var r = box.querySelector('input[name="scale"]:checked'); if (pill) pill.hidden = !(r && (r.value === 'mid' || r.value === 'big')); }
  box.addEventListener('change', sync); sync();
  if (jump && frame) jump.addEventListener('click', function () {
    var big = box.querySelector('input[value="big"]');
    if (big && !big.checked) { big.checked = true; big.dispatchEvent(new Event('change', { bubbles: true })); }
    var still = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
    frame.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
    frame.setAttribute('tabindex', '-1'); frame.focus({ preventScroll: true });
  });
  /* ?brand=aic on the shared page shows that brand's own line */
  if (/[?&]brand=aic(?:&|$)/.test(location.search)) { var c = document.querySelector('[data-bk-call]'); if (c) { c.href = 'tel:+14147750019'; c.innerHTML = 'Call Live Now — <span style="white-space:nowrap">(414) 775-0019</span>'; } }
  /* the footer badge follows the brand on screen */
  var bm = /[?&]brand=(aic|ai100x)(?:&|$)/.exec(location.search), here = bm && document.querySelector('.f360-brands>a[href*="' + (bm[1] === 'aic' ? 'aichauffeur.ai' : 'ai100x.ai') + '"]');
  if (here) { var was = document.querySelector('.f360-brands>a[aria-current]'); if (was) was.removeAttribute('aria-current'); here.setAttribute('aria-current', 'page'); }
})();
