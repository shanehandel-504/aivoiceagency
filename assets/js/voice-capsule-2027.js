/* voice-capsule-2027.js · BOX-001 (Dec 21 2026) · aivoiceagency.ai only. Plain JS, no packages.
   1. The rule chips on the Voice Capsule: three set examples, zero network calls.
   2. The service-radius checker in Band 2: four 1-tap towns painted from built-in examples
      (zero network), and a typed address checked by /api/maps-quote (zone mode, POST so the
      typed text never sits in a URL). Any miss paints a labeled "Typical example". */
(function () {
  'use strict';
  var d = document;
  function $(s, r) { return (r || d).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || d).querySelectorAll(s)); }
  function fire(el, name) { try { el.dispatchEvent(new CustomEvent(name, { bubbles: true })); } catch (e) {} }

  /* ---------- 1. rule chips ---------- */
  var RULES = { book: 'Booked: tomorrow, 8:00 AM', transfer: 'Live Transfer: your phone rings', message: 'Message texted to you' };
  var out = $('#vc-out'), chips = $$('.vc [data-rule]');
  chips.forEach(function (b) {
    b.addEventListener('click', function () {
      chips.forEach(function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
      if (!out) return;
      out.textContent = RULES[b.getAttribute('data-rule')] || '';
      out.classList.remove('slide'); void out.offsetWidth; out.classList.add('slide');
    });
  });

  /* ---------- 2. service-radius checker ---------- */
  var zc = $('[data-zone]'); if (!zc) return;
  var host = location.hostname;
  var API = (/(^|\.)aivoiceagency\.ai$/.test(host) || /^(localhost|127\.0\.0\.1)$/.test(host) ? '' : 'https://aivoiceagency.ai') + '/api/maps-quote';
  var RADIUS = 25, MAX = 6, used = 0, busy = false;
  /* the same four examples the endpoint holds: miles and typical minutes from the example shop in Milwaukee */
  var EX = {
    brookfield: { town: 'Brookfield', miles: 15, minutes: 21, deg: 272 },
    waukesha: { town: 'Waukesha', miles: 19, minutes: 25, deg: 258 },
    racine: { town: 'Racine', miles: 29, minutes: 35, deg: 172 },
    madison: { town: 'Madison', miles: 79, minutes: 80, deg: 275 }
  };
  var qEl = $('#zc-q'), nEl = $('#zc-n'), tEl = $('#zc-t'), tag = $('#zc-tag'), dot = $('#zc-dot'), ln = $('#zc-ln');
  var form = $('#zc-f'), addr = $('#zc-addr'), shop = $('#zc-shop'), towns = $$('[data-town]', zc);

  function place(miles, deg) {
    if (!dot || !ln) return;
    var r = Math.min(miles / RADIUS, 1.45) * 38, a = (deg == null ? 300 : deg) * Math.PI / 180;
    var x = (60 + r * Math.sin(a)).toFixed(1), y = (60 - r * Math.cos(a)).toFixed(1);
    dot.setAttribute('cx', x); dot.setAttribute('cy', y); ln.setAttribute('x2', x); ln.setAttribute('y2', y);
  }
  function paint(o) {
    var miles = Number(o.miles) || 0, inside = o.inside != null ? !!o.inside : miles <= RADIUS;
    var mt = o.milesText || miles.toFixed(1), min = Math.round(Number(o.minutes) || 0);
    qEl.textContent = o.q;
    nEl.textContent = mt + ' miles · ' + min + (min === 1 ? ' min' : ' mins');
    tEl.textContent = (o.timeLabel || 'typical drive time') + '. ' + (o.zoneLabel || (inside ? 'Inside Priority Service Zone' : 'Outside the zone')) +
      '. Rule: ' + (o.ruleChip || (inside ? 'Book the Next Open Time' : 'Take a Message')) + '.';
    tag.textContent = o.live ? 'Live answer' : 'Typical example';
    place(miles, o.deg);
  }
  function example(k, q) {
    var e = EX[k] || EX.waukesha;
    paint({ q: q || ('Do you service ' + e.town + '?'), miles: e.miles, minutes: e.minutes, deg: e.deg, live: false });
  }
  function press(k) { towns.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-town') === k ? 'true' : 'false'); }); }

  towns.forEach(function (b) {
    b.addEventListener('click', function () { var k = b.getAttribute('data-town'); press(k); example(k); });
  });

  function done() { busy = false; fire(zc, 'au:done'); }
  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    var a = (addr.value || '').trim(), s = shop ? (shop.value || '').trim() : '';
    if (a.length < 3) { addr.focus(); return; }
    if (busy) return;
    press('');
    if (used >= MAX || !window.fetch) { example('waukesha', 'Do you service this address?'); return; }
    used += 1; busy = true; fire(zc, 'au:work');
    qEl.textContent = 'Do you service this address?'; tag.textContent = 'Checking';
    var c = window.AbortController ? new AbortController() : null, stop = setTimeout(function () { if (c) c.abort(); }, 9000);
    var body = { mode: 'zone', addr: a.slice(0, 120) }; if (s) body.shop = s.slice(0, 120);
    fetch(API, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: c ? c.signal : undefined })
      .then(function (r) { return r.json().catch(function () { return null; }); })
      .then(function (j) {
        clearTimeout(stop);
        var f = j && j.example && j.fallback ? j.fallback : j;
        if (!j || !f || f.miles == null) { example('waukesha', 'Do you service this address?'); done(); return; }
        if (j.verified === false) { example('waukesha', 'Do you service this address?'); tag.textContent = 'Address not found · Typical example'; done(); return; }
        paint({ q: 'Do you service this address?', miles: f.miles, milesText: f.milesText, minutes: f.minutes, timeLabel: f.timeLabel,
          inside: f.inside, zoneLabel: f.zoneLabel, ruleChip: f.ruleChip, live: !!(j.live && !j.example) });
        done();
      })
      .catch(function () { clearTimeout(stop); example('waukesha', 'Do you service this address?'); done(); });
  });
})();
