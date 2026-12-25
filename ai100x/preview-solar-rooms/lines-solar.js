/* lines-solar.js · the moving lines for the two solar previews only. It adds a solar set to the living Ask box. Preview only, Dec 24 2026.
   No price, no roof lookup, no tax or loan words, and callbacks only for people who asked for a call. */
(function () {
  'use strict';
  var L = window.livingLines, was = L && L.bank; if (!was) return;
  var OWN = [
    'Ask me what I ask a homeowner before a visit.',
    'Homeowner wants battery backup? I put it in the note for your team.',
    'System is down and the installer closed? Ask me how I take that call.',
    'I call back people who asked for a call. Ask me how that works.',
    'Your closer gets a 10-second heads-up first. Ask me what I say.',
    'Setters on other calls? I can take the next one.'
  ];
  L.bank = function (brand, page) {
    var out = was(brand, page === 'solar' ? 'trade' : page);
    if (page !== 'solar') return out;
    return OWN.map(function (t, i) { return { id: 'solar' + i, t: t, own: 1 }; }).concat(out.filter(function (x) { return !x.own; }));
  };
})();
