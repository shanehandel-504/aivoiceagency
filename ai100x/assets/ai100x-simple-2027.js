/* ai100x.ai live root + /preview-simple/ (Dec 15 2026). Plain browser JavaScript, no libraries.
   1. 5-second callback card  2. recorded-call players  3. question box  4. power tabs  5. tab tools */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var BRAND = 'ai100x', TEL = '+14142408930', LINE = '(414) 240-8930';
  var OPENED = Date.now();

  /* ---------- 0. Header: hides on scroll down, comes back on scroll up ---------- */
  (function () {
    var hd = $('#hd'); if (!hd) return;
    var lastY = Math.max(0, window.pageYOffset || 0), queued = false;
    function paint() {
      queued = false;
      var y = Math.max(0, window.pageYOffset || 0), dy = y - lastY;
      if (y <= 16) { hd.classList.remove('is-hid', 'is-line'); lastY = y; return; }
      if (Math.abs(dy) < 8) return;
      if (dy > 0 && y > 64) { hd.classList.add('is-hid'); hd.classList.remove('is-line'); }
      else if (dy < 0) { hd.classList.remove('is-hid'); hd.classList.add('is-line'); }
      lastY = y;
    }
    window.addEventListener('scroll', function () { if (!queued) { queued = true; requestAnimationFrame(paint); } }, { passive: true });
    hd.addEventListener('focusin', function () { hd.classList.remove('is-hid'); });
  })();

  /* ---------- 1. Callback card ---------- */
  (function () {
    var form = $('#callback'); if (!form) return;
    var name = $('#cb-name'), tel = $('#cb-tel'), ok = $('#cb-ok'), hp = $('#cb-hp'), msg = $('#cb-msg'), go = $('.cb-go', form);
    var busy = false, timer = null;

    function say(text, isErr) {
      msg.className = 'cb-msg' + (isErr ? ' err' : '');
      msg.textContent = text;
    }
    function ringLink(text) {
      msg.className = 'cb-msg';
      msg.textContent = text + ' ';
      var a = document.createElement('a');
      a.href = 'tel:' + TEL; a.setAttribute('data-event', 'tel_tap_callback');
      a.textContent = 'Tap to call ' + LINE;
      msg.appendChild(a);
    }
    function digits(v) { var d = String(v || '').replace(/\D/g, ''); if (d.length === 11 && d[0] === '1') d = d.slice(1); return d; }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy) return;
      var d = digits(tel.value);
      if (name && !name.value.trim()) { say('Type your first name.', true); name.focus(); return; }
      if (d.length !== 10) { say('Type a 10-digit mobile number, like 414-555-0123.', true); tel.focus(); return; }
      if (!ok.checked) { say('Tick the box first. We only call when you ask.', true); ok.focus(); return; }

      busy = true; go.setAttribute('aria-disabled', 'true');
      var left = 5, result = null, done = false;
      msg.className = 'cb-msg';
      function paint() {
        msg.textContent = '';
        var b = document.createElement('span'); b.className = 'cb-count';
        b.textContent = left > 0 ? 'Calling you in ' + left + '…' : 'Calling now…';
        msg.appendChild(b);
      }
      function finish() {
        if (done || left > 0 || result === null) return;
        done = true; busy = false; go.removeAttribute('aria-disabled');
        if (result && result.ok && result.mode === 'queued') say(result.msg || ('Ringing your phone now from ' + LINE + '. Keep your phone close.'));
        else if (result && result.ok) ringLink(result.msg || 'Thanks. The fastest way to hear it:');
        else if (result && result.msg && result.bad) say(result.msg, true);
        else ringLink('Our line is open right now.');
      }
      paint();
      timer = setInterval(function () {
        left -= 1; if (left <= 0) { clearInterval(timer); left = 0; }
        if (!done) paint();
        finish();
      }, 1000);

      var body = { phone: d, consent: true, brand: BRAND, page: location.pathname, hp: hp.value, ms: Date.now() - OPENED, first_name: name ? name.value.trim().slice(0, 40) : '' };
      fetch(form.getAttribute('data-api'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
        .then(function (r) { return r.json().then(function (j) { if (!r.ok) j.bad = true; return j; }); })
        .then(function (j) { result = j || {}; finish(); })
        .catch(function () { result = {}; finish(); });
    });

    /* "Call Me in 5 Seconds" buttons anywhere on the page jump to the card */
    document.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('[data-cb-jump]') : null;
      if (!a) return;
      e.preventDefault();
      var dd = document.getElementById('cbd'); if (dd) dd.open = true;
      form.scrollIntoView({ block: 'center' });
      setTimeout(function () { try { (name && !name.value ? name : tel).focus({ preventScroll: true }); } catch (x) {} }, 350);
    });
  })();

  /* ---------- 2. Recorded calls: plain <audio>, play() runs inside the tap ---------- */
  (function () {
    var recs = $$('[data-rec]');
    function fmt(s) { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
    recs.forEach(function (rec) {
      var a = $('audio', rec), b = $('.rec-b', rec), tm = $('.rec-tm', rec), bar = $('.rec-bar i', rec);
      var total = tm.textContent.split('/')[1].trim();
      var label = b.getAttribute('aria-label');
      function paint() {
        var dur = isFinite(a.duration) && a.duration > 0 ? a.duration : 0;
        tm.textContent = fmt(a.currentTime) + ' / ' + (dur ? fmt(dur) : total);
        bar.style.width = (dur ? Math.min(100, a.currentTime / dur * 100) : 0) + '%';
      }
      function state(on) { b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.setAttribute('aria-label', (on ? 'Pause' : 'Play') + label.replace(/^Play/, '')); }
      b.addEventListener('click', function () {
        if (a.paused) {
          recs.forEach(function (o) { var oa = $('audio', o); if (oa !== a && !oa.paused) oa.pause(); });
          var p = a.play(); if (p && p.catch) p.catch(function () { state(false); });
        } else a.pause();
      });
      a.addEventListener('play', function () { state(true); });
      a.addEventListener('pause', function () { state(false); });
      a.addEventListener('ended', function () { state(false); a.currentTime = 0; paint(); });
      a.addEventListener('timeupdate', paint);
      a.addEventListener('loadedmetadata', paint);
    });
  })();

  /* ---------- 3. Question box ---------- */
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

  /* ---------- 4. Power tabs (every panel is already in the page) ---------- */
  (function () {
    var tabs = $$('[role="tab"]'); if (!tabs.length) return;
    function pick(t, focus) {
      tabs.forEach(function (o) {
        var on = o === t;
        o.setAttribute('aria-selected', on ? 'true' : 'false');
        o.tabIndex = on ? 0 : -1;
        var p = document.getElementById(o.getAttribute('aria-controls'));
        if (p) p.hidden = !on;
      });
      if (focus) t.focus();
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { pick(t); });
      t.addEventListener('keydown', function (e) {
        var n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
        if (n === null) return;
        e.preventDefault(); pick(tabs[(n + tabs.length) % tabs.length], true);
      });
    });
  })();

  /* ---------- 5a. Nearest open branch (typical example numbers) ---------- */
  (function () {
    var root = $('#nb'); if (!root) return;
    var STORES = ['Milwaukee', 'Waukesha', 'West Bend', 'Madison', 'Green Bay'];
    var CALLERS = {
      brookfield: { name: 'Brookfield', min: [18, 13, 38, 68, 115], mi: [12, 8, 32, 68, 122], closed: '' },
      kewaskum: { name: 'Kewaskum', min: [45, 50, 12, 85, 80], mi: [42, 46, 8, 78, 82], closed: '' },
      sunprairie: { name: 'Sun Prairie', min: [75, 62, 80, 19, 125], mi: [72, 60, 70, 12, 125], closed: '' },
      wauwatosa: { name: 'Wauwatosa', min: [13, 20, 40, 75, 110], mi: [7, 14, 34, 73, 115], closed: 'Milwaukee' }
    };
    var mode = '5', who = 'brookfield', rows = $('#nb-rows'), out = $('#nb-out'), clock = $('#nb-clock');

    function draw() {
      var c = CALLERS[who], list = STORES.map(function (s, i) { return { s: s, m: c.min[i], d: c.mi[i], open: s !== c.closed }; });
      if (mode === '1') list = [{ s: 'Milwaukee', m: c.min[0], d: c.mi[0], open: true }];
      list.sort(function (a, b) { return a.m - b.m; });
      var first = list.filter(function (x) { return x.open; })[0];
      rows.textContent = '';
      list.forEach(function (x) {
        var tr = document.createElement('tr'), th = document.createElement('th'), a = document.createElement('td'), b = document.createElement('td');
        th.scope = 'row'; th.textContent = x.s + ' store'; a.textContent = x.d + ' mi · ' + x.m + ' min';
        b.textContent = !x.open ? 'Closed today' : x === first ? 'Open · offered first' : 'Open';
        if (x === first) tr.className = 'pick';
        tr.appendChild(th); tr.appendChild(a); tr.appendChild(b); rows.appendChild(tr);
      });
      out.textContent = mode === '1'
        ? 'A ' + c.name + ' caller hears the drive to your store: ' + first.d + ' miles, ' + first.m + ' minutes.'
        : 'A ' + c.name + ' caller is offered the ' + first.s + ' store first: ' + first.d + ' miles, ' + first.m + ' minutes away and open.';
    }
    function tick() {
      try { clock.textContent = new Date().toLocaleTimeString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' }) + ' Central Time'; } catch (e) {}
    }
    root.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.pill') : null; if (!b) return;
      var key = b.hasAttribute('data-loc') ? 'data-loc' : 'data-caller';
      $$('[' + key + ']', root).forEach(function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
      if (key === 'data-loc') mode = b.getAttribute(key); else who = b.getAttribute(key);
      draw();
    });
    draw(); tick(); setInterval(tick, 30000);
  })();

  /* ---------- 5b. Solar rooftop lookup (typical example presets, no live lookups) ---------- */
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

  /* ---------- 5c. Setter payroll and ad-leak calculator (your numbers, math stays in the page) ---------- */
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

/* Dec 17 2026: on widescreen (>=1024px) the 5-second callback form stays open inside the hero dock card */
(function(){var c=document.getElementById('cbd');if(!c||!window.matchMedia)return;var m=window.matchMedia('(min-width:1024px)');function s(){if(m.matches)c.open=true}s();if(m.addEventListener)m.addEventListener('change',s);c.addEventListener('toggle',function(){if(m.matches&&!c.open)c.open=true})})();
