/* ai100x.ai homepage tools: question box, roof check and ad-leak calculator. Header, players and drawers are in js/home-bands-2027.js, the phone bar is in js/callback-inline-2027.js. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var BRAND = 'ai100x', TEL = '+14142408930', LINE = '(414) 240-8930';

  /* ---------- 1. Question box ---------- */
  (function () {
    var form = $('#askf'); if (!form) return;
    var box = $('#askq'), out = $('#ask-out'), tpl = $('#ask-tpl'), busy = false;
    var BACKUP = 'Our live line can answer that right now. Call ' + LINE + ', or book a Discovery Call.';

    function card(q, text) {
      var node = tpl.content.cloneNode(true);
      $('.ans-q', node).textContent = q;
      $('.ans-a', node).textContent = text;
      out.textContent = '';
      out.appendChild(node);
    }
    function ask(q) {
      q = String(q || '').replace(/\s+/g, ' ').trim().slice(0, 280);
      if (!q || busy) return;
      busy = true;
      card(q, 'Finding your answer…');
      fetch(form.getAttribute('data-api'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ q: q, brand: BRAND }) })
        .then(function (r) { return r.json(); })
        .then(function (j) { card(q, (j && typeof j.reply === 'string' && j.reply.trim()) ? j.reply.trim() : BACKUP); })
        .catch(function () { card(q, BACKUP); })
        .then(function () { busy = false; });
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      /* empty box + Search runs the grayed-out question in one tap */
      ask(box.value.trim() || box.getAttribute('placeholder'));
    });
    box.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit ? form.requestSubmit() : ask(box.value.trim() || box.getAttribute('placeholder')); } });
    $$('.pills [data-q]').forEach(function (p) { p.addEventListener('click', function () { box.value = p.getAttribute('data-q'); ask(box.value); }); });
  })();

  /* ---------- 2. Solar rooftop lookup (typical example presets, no live lookups) ---------- */
  (function () {
    var root = $('#sr'); if (!root) return;
    var ROOFS = {
      phx: { sqft: '1,450 sq ft', sun: 'About 3,800 hours a year', fit: 'Whole-home battery plus a lease or PPA',
        out: 'Your setter room hears the roof size and sun hours before the closer picks up. On a lease or PPA, the solar company that owns the system plans the Section 48E business credit with its tax advisor.' },
      mke: { sqft: '1,100 sq ft', sun: 'About 2,500 hours a year', fit: 'Whole-home battery backup plus a lease or PPA',
        out: 'The setter leads with battery backup for winter outages. On a lease or PPA, the solar company that owns the system plans the Section 48E business credit with its tax advisor.' },
      tpo: { sqft: '22,000 sq ft', sun: 'About 2,800 hours a year', fit: 'Commercial flat roof with a TPO surface',
        out: 'The roof check goes to your commercial closer with a note for the building owner’s tax advisor about the Section 48E business credit.' }
    };
    root.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-roof]') : null; if (!b) return;
      $$('[data-roof]', root).forEach(function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
      var r = ROOFS[b.getAttribute('data-roof')];
      $('#sr-sqft').textContent = r.sqft; $('#sr-sun').textContent = r.sun; $('#sr-fit').textContent = r.fit; $('#sr-out').textContent = r.out;
    });
  })();

  /* ---------- 3. Setter payroll and ad-leak calculator (your numbers, math stays in the page) ---------- */
  (function () {
    var root = $('#calc'); if (!root) return;
    function n(id, max) { var v = parseFloat($(id).value); if (!isFinite(v) || v < 0) v = 0; return max ? Math.min(v, max) : v; }
    function usd(v) { return '$' + Math.round(v).toLocaleString('en-US'); }
    function run() {
      var ads = n('#c-ads'), leads = n('#c-leads'), slow = n('#c-slow', 100), set = n('#c-set'), pay = n('#c-pay');
      $('#c-cpl').textContent = leads > 0 ? usd(ads / leads) : 'Add your leads';
      $('#c-leak').textContent = usd(ads * slow / 100) + ' a month';
      $('#c-roll').textContent = usd(set * pay) + ' a month';
    }
    root.addEventListener('input', run); run();
  })();
})();
