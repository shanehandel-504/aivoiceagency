/* frame.js · the A and B switch on the hidden preview page. ?box=b opens version B first. */
(function () {
  'use strict';
  var d = document, tabs = d.querySelectorAll('[data-pv]'), top = d.querySelector('.pv a[href="#top"]');
  function show(v, go) {
    d.body.setAttribute('data-show', v);
    ['A', 'B'].forEach(function (x) { var s = d.getElementById('ask-' + x.toLowerCase()); if (s) s.hidden = x !== v; });
    Array.prototype.forEach.call(tabs, function (t) { if (t.getAttribute('data-pv') === v) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current'); });
    if (go) d.getElementById('ask-' + v.toLowerCase()).scrollIntoView({ block: 'start' });
  }
  Array.prototype.forEach.call(tabs, function (t) { t.addEventListener('click', function (e) { e.preventDefault(); show(t.getAttribute('data-pv'), true); }); });
  var b = /[?&]box=b\b/i.test(location.search) || location.hash === '#ask-b';
  show(b ? 'B' : 'A', b || location.hash === '#ask-a');
})();
