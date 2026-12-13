/* box2-modes.js · ai100x.ai unified Box 2: one place, 1-tap mode pills, one input bar at a time. */
(function () {
  function init() {
    var box = document.querySelector('.box2[data-mode]'); if (!box) return;
    var pills = box.querySelectorAll('.sg-mode');
    [].forEach.call(pills, function (b) {
      b.addEventListener('click', function () {
        var m = b.getAttribute('data-mode');
        box.setAttribute('data-mode', m);
        [].forEach.call(pills, function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        try { if (window.gtag) gtag('event', 'box2_mode_' + m); } catch (e) {}
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
