/* maps-twist.js · three small map cards for the Ask boxes, plain vanilla JS. 0 KB of map scripts load.
   It fills any of these containers it finds on the page:
     <div data-twist="shop" data-brand="ava|ai100x|aic"></div>   above the Everything Box
        Type a business name and city: the call card, the box's prompt and the booking link take that name.
     <div data-twist="hub"></div>     nearest demo hub, backup hub and the caller's local clock
     <div data-twist="solar"></div>   roof area, pitch, sunshine and panel fit for one home
   Answers come from /api/maps-twist (data-api on the container to point elsewhere).
   Every card says where its numbers came from (Dec 27 2026):
     example  "Example only · No live lookup". No map credit, because nothing was looked up.
     error    "We couldn't check that" with Try again and View an example. An example shows only after a tap.
     live     the numbers the map service sent, with its credit right beside them.
   The roof card adds two more live states: "No panel layout available" and "Check the building". */
(function () {
  'use strict';
  var DEF_API = '/api/maps-twist';
  var NAMES = { ava: 'AVA', ai100x: 'AVA', aic: 'AI Chauffeur' };

  function css() {
    if (document.getElementById('tw-css')) return;
    var s = document.createElement('style'); s.id = 'tw-css';
    s.textContent = '.tw{font:inherit;color:inherit;margin:0 0 14px}' +
      '.tw *{box-sizing:border-box}' +
      '.tw-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:10px 12px;border:1px solid rgba(127,127,127,.45);border-radius:12px}' +
      '.tw-l{flex:1 1 100%;font-size:14px;font-weight:600;line-height:1.35;margin:0}' +
      '.tw-in{flex:1 1 220px;min-width:0;min-height:44px;padding:8px 12px;font:inherit;font-size:16px;color:inherit;background:transparent;border:1px solid rgba(127,127,127,.6);border-radius:10px}' +
      '.tw-go{min-height:44px;padding:8px 16px;font:inherit;font-size:15px;font-weight:600;color:inherit;background:transparent;border:1px solid currentColor;border-radius:10px;cursor:pointer}' +
      '.tw-go:focus-visible,.tw-in:focus-visible,.tw-chip:focus-visible{outline:2px solid currentColor;outline-offset:2px}' +
      '.tw-card{flex:1 1 100%;margin-top:4px;padding:10px 12px;border-radius:10px;background:rgba(127,127,127,.1);font-size:14px;line-height:1.45}' +
      '.tw-card b{display:block;font-size:12px;letter-spacing:.12em;text-transform:uppercase;margin-bottom:2px}' +
      '.tw-note{display:block;margin-top:4px;font-size:13px;opacity:.8}' +
      '.tw-h{font-size:18px;font-weight:700;margin:0 0 6px;line-height:1.3}' +
      '.tw-chips{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}' +
      '.tw-chip{min-height:40px;padding:6px 14px;font:inherit;font-size:14px;color:inherit;background:transparent;border:1px solid rgba(127,127,127,.6);border-radius:999px;cursor:pointer}' +
      '.tw-chip[aria-pressed="true"]{border-color:currentColor;font-weight:700}' +
      '.tw-pills{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px;margin-top:10px;padding:0;list-style:none}' +
      '.tw-pills li{padding:10px 12px;border:1px solid rgba(127,127,127,.45);border-radius:10px;font-size:14px;line-height:1.4}' +
      '.tw-pills li span{display:block;font-size:12px;letter-spacing:.1em;text-transform:uppercase;opacity:.8}' +
      '.tw-pills li strong{display:block;font-size:17px}' +
      '.tw-close{margin:10px 0 0;font-size:14px;line-height:1.5}' +
      '.tw-tag{display:block;margin:10px 0 0;font-size:12px;font-weight:700;letter-spacing:.1em;text-transform:uppercase}' +
      '.tw-state{margin:10px 0 2px;font-size:17px;font-weight:700;line-height:1.3}' +
      '.tw-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.tw-acts .tw-go{min-height:48px}';
    document.head.appendChild(s);
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function post(api, body) {
    if (!window.fetch) return Promise.resolve(null);
    var ctl = window.AbortController ? new AbortController() : null;
    var t = setTimeout(function () { if (ctl) ctl.abort(); }, 7000);
    return fetch(api, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
      .then(function (j) { clearTimeout(t); return j; });
  }
  function form(label, ph, btn, onGo) {
    var f = el('form', 'tw-bar'); f.setAttribute('autocomplete', 'off');
    var id = 'tw-' + Math.random().toString(36).slice(2, 8);
    var l = el('label', 'tw-l', label); l.setAttribute('for', id);
    var i = el('input', 'tw-in'); i.id = id; i.type = 'text'; i.maxLength = 90; i.placeholder = ph;
    var b = el('button', 'tw-go', btn); b.type = 'submit';
    f.appendChild(l); f.appendChild(i); f.appendChild(b);
    f.addEventListener('submit', function (e) { e.preventDefault(); var v = i.value.trim(); if (v) onGo(v); });
    return { f: f, i: i };
  }
  var EXAMPLE = 'Example only · No live lookup';
  /* live = the map service really answered for what was asked. Anything else is an example or a miss. */
  function isLive(j) { return !!j && j.live === true && j.example !== true; }
  /* the map credit: one unbroken, untranslated name, printed only beside a live answer */
  function credit(p) { var gm = el('span', null, 'Google Maps'); gm.setAttribute('translate', 'no'); gm.style.whiteSpace = 'nowrap'; p.appendChild(gm); return p; }
  /* a lookup that did not come back: no numbers, no credit, two plain choices */
  function miss(outEl, again, example) {
    outEl.textContent = '';
    outEl.appendChild(el('p', 'tw-state', 'We couldn\'t check that'));
    var row = el('div', 'tw-acts');
    var a = el('button', 'tw-go', 'Try again'); a.type = 'button'; a.addEventListener('click', again);
    var b = el('button', 'tw-go', 'View an example'); b.type = 'button'; b.addEventListener('click', example);
    row.appendChild(a); row.appendChild(b); outEl.appendChild(row);
  }

  /* ---- Twist 1: answer as your shop ---- */
  function shop(box) {
    var brand = box.getAttribute('data-brand') || (/aichauffeur/.test(location.hostname) ? 'aic' : /ai100x/.test(location.hostname) ? 'ai100x' : 'ava');
    var api = box.getAttribute('data-api') || DEF_API;
    var who = NAMES[brand] || 'AVA';
    var line = brand === 'aic' ? 'Type your company name & city to see AI Chauffeur answer as your company'
      : 'Type your business name & city to see AVA answer as your shop';
    var ui = form(line, brand === 'aic' ? 'e.g. Lakeshore Limo Milwaukee' : 'e.g. Northside Heating Milwaukee', 'Show me', go);
    var card = el('div', 'tw-card'); card.hidden = true; card.setAttribute('aria-live', 'polite');
    ui.f.appendChild(card);
    box.classList.add('tw'); box.appendChild(ui.f);
    /* a link that arrives with ?shop=Company+City fills the bar and runs the preview once */
    try {
      var arrive = (new URLSearchParams(location.search).get('shop') || '').trim().slice(0, 90);
      if (arrive && !shop.ran) { shop.ran = true; ui.i.value = arrive; setTimeout(function () { go(arrive); }, 0); }
    } catch (e) { /* older browsers */ }

    function go(v) {
      card.hidden = false; card.textContent = 'Setting up your example…';
      post(api, { action: 'places', input: v }).then(function (j) {
        var name = (j && j.shopName) || v.replace(/\b([a-z])/g, function (m) { return m.toUpperCase(); });
        apply(name, j);
      });
    }
    function apply(name, j) {
      card.textContent = '';
      card.appendChild(el('b', null, 'Your example · ' + name));
      card.appendChild(el('span', null, '“Thanks for calling ' + name + '. How can I help you today?”'));
      /* a real address only when the lookup was live, with its credit. Otherwise the plain example label. */
      if (isLive(j) && j.address) { var ad = el('span', 'tw-note', j.address + ' · '); card.appendChild(credit(ad)); }
      else card.appendChild(el('span', 'tw-note', EXAMPLE));
      /* the demo call card on the page, when there is one */
      var bh = document.querySelector('[data-board] .board-h span');
      if (bh) bh.textContent = name;
      /* the Everything Box prompt */
      var q = document.querySelector('#askq, #ask-in');
      if (q) {
        var ph = 'Ask how ' + who + ' backs up ' + name + '…';
        try { Object.defineProperty(q, 'placeholder', { configurable: true, get: function () { return ph; }, set: function () {} }); } catch (e) { /* older browsers */ }
        q.setAttribute('placeholder', ph);
      }
      /* the booking links carry the shop name */
      [].forEach.call(document.querySelectorAll('a[href*="/book"]'), function (a) {
        try {
          var u = new URL(a.getAttribute('href'), location.href);
          if (!/\/book\/?$/.test(u.pathname)) return;
          u.searchParams.set('shop', name.slice(0, 60));
          a.setAttribute('href', u.origin === location.origin ? u.pathname + u.search + u.hash : u.href);
        } catch (e) { /* skip */ }
      });
    }
  }

  /* ---- Twist 2: nearest hub + the caller's local clock ---- */
  var METROS = [['milwaukee', 'Milwaukee'], ['madison', 'Madison'], ['green-bay', 'Green Bay'], ['phoenix', 'Phoenix-Scottsdale']];
  function hub(box) {
    var api = box.getAttribute('data-api') || DEF_API;
    box.classList.add('tw');
    box.appendChild(el('p', 'tw-h', 'Nearest hub + the caller’s local clock'));
    box.appendChild(el('p', null, 'Pick where a caller is. The AI phone agent picks the closest location and calls back inside the caller’s own time zone.'));
    var chips = el('div', 'tw-chips'); chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', 'Pick a caller city');
    METROS.forEach(function (m) {
      var b = el('button', 'tw-chip', m[1]); b.type = 'button'; b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', function () { press(chips, b); run({ action: 'matrix', preset: m[0] }); });
      chips.appendChild(b);
    });
    box.appendChild(chips);
    var ui = form('Or type a caller address', 'City or street address', 'Find hub', function (v) { press(chips, null); run({ action: 'matrix', address: v }); });
    box.appendChild(ui.f);
    var outEl = el('div'); outEl.setAttribute('aria-live', 'polite'); box.appendChild(outEl);
    var tick = null, seq = 0;
    function first() { var b = chips.querySelector('.tw-chip'); press(chips, b); run({ action: 'matrix', preset: METROS[0][0] }); }
    function run(body) {
      var mine = ++seq; clearInterval(tick);
      outEl.textContent = 'Checking drive times…';   /* this also clears the last result */
      post(api, body).then(function (j) {
        if (mine !== seq) return;
        outEl.textContent = '';
        var live = isLive(j);
        /* no answer, or a typed address that came back as an example: say so and let the visitor choose */
        if (!j || !j.closest || (!body.preset && !live)) { miss(outEl, function () { run(body); }, first); return; }
        if (!live) outEl.appendChild(el('p', 'tw-tag', EXAMPLE));
        var ul = el('ul', 'tw-pills');
        ul.appendChild(pill('Closest hub', j.closest.name, j.closest.miles + ' mi · ' + j.closest.minutes + ' min'));
        if (j.backup) ul.appendChild(pill('Backup hub', j.backup.name, j.backup.miles + ' mi · ' + j.backup.minutes + ' min'));
        var clock = pill('Caller local clock', '', 'Callback window follows this clock');
        ul.appendChild(clock); outEl.appendChild(ul);
        var strong = clock.querySelector('strong');
        function show() {
          try { strong.textContent = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: j.timeZoneId || 'America/Chicago', timeZoneName: 'short' }).format(new Date()); }
          catch (e) { strong.textContent = new Date().toLocaleTimeString(); }
        }
        show(); tick = setInterval(show, 30000);
        if (live) outEl.appendChild(credit(el('p', 'tw-note', 'Drive times' + (j.label ? ' from ' + j.label : '') + ' to the example company hubs. Map data: ')));
        else outEl.appendChild(el('p', 'tw-note', 'Example company hubs' + (j.label ? ' · caller in ' + j.label : '') + '.'));
      });
    }
  }
  function pill(k, v, sub) {
    var li = el('li'); li.appendChild(el('span', null, k)); li.appendChild(el('strong', null, v));
    if (sub) li.appendChild(document.createTextNode(sub)); return li;
  }
  function press(group, on) { [].forEach.call(group.querySelectorAll('.tw-chip'), function (b) { b.setAttribute('aria-pressed', b === on ? 'true' : 'false'); }); }

  /* ---- Twist 3: one roof card, four honest states ----
     example            a labeled example home. No map credit.
     matched            the map service found this building and a panel layout: the numbers, then the source line.
     matched_no_panels  it found this building and placed no panels: "No panel layout available", then the source line.
     check_building     the closest roof may be a neighbor: "Check the building", no numbers, no credit.
     A lookup that did not come back shows "We couldn't check that". */
  var HOMES = [['wi-ranch', 'Ranch home · WI'], ['wi-two-story', 'Two-story · WI'], ['az-tile', 'Tile roof · AZ'], ['tx-hip', 'Hip roof · TX']];
  var CLOSE = 'When a homeowner asks for a call, your AI phone agent asks your questions, then books the inspection or makes a Level 2 Live Transfer With a 10-Second Heads-Up.';
  function num(v) { return Number(v).toLocaleString('en-US'); }
  function solar(box) {
    var api = box.getAttribute('data-api') || DEF_API;
    box.classList.add('tw');
    box.appendChild(el('p', 'tw-h', 'A roof card for one home'));
    box.appendChild(el('p', null, 'Pick a home. You see roof size, pitch, sunshine and panel fit on this page.'));
    var chips = el('div', 'tw-chips'); chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', 'Pick a home');
    HOMES.forEach(function (h) {
      var b = el('button', 'tw-chip', h[1]); b.type = 'button'; b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', function () { press(chips, b); run({ action: 'solar', preset: h[0] }); });
      chips.appendChild(b);
    });
    box.appendChild(chips);
    var ui = form('Or type a home address', 'Street address, city', 'Check roof', function (v) { press(chips, null); run({ action: 'solar', address: v }); });
    box.appendChild(ui.f);
    var outEl = el('div'); outEl.setAttribute('aria-live', 'polite'); box.appendChild(outEl);
    var seq = 0;
    function first() { var b = chips.querySelector('.tw-chip'); press(chips, b); run({ action: 'solar', preset: HOMES[0][0] }); }
    function run(body) {
      var mine = ++seq;
      outEl.textContent = 'Reading the roof…';   /* this also clears the last result, so an old roof never stays on screen */
      post(api, body).then(function (j) { if (mine !== seq) return; outEl.textContent = ''; paint(j, body); });
    }
    function paint(j, body) {
      var live = isLive(j);
      /* an example is shown only when an example was asked for. A typed address that comes back as an example is a miss. */
      if (!live) { if (j && j.example === true && body.preset && Number(j.roofSqFt) > 0) example(j); else miss(outEl, function () { run(body); }, first); return; }
      if (j.state === 'matched' || j.state === 'matched_no_panels') matched(j); else unsure();
    }
    function example(j) {
      outEl.appendChild(el('p', 'tw-tag', EXAMPLE));
      var ul = el('ul', 'tw-pills');
      ul.appendChild(pill('Roof area', num(j.roofSqFt) + ' sq ft', j.roofingSquares + ' roofing squares'));
      ul.appendChild(pill('Main pitch', j.pitchLabel, ''));
      ul.appendChild(pill('Sunshine', num(j.sunshineHours) + ' hrs/yr', ''));
      ul.appendChild(pill('Panel fit', 'Up to ' + j.maxPanels + ' panels', ''));
      outEl.appendChild(ul);
      outEl.appendChild(el('p', 'tw-note', 'Example home' + (j.label ? ': ' + j.label : '') + '.'));
      outEl.appendChild(el('p', 'tw-close', CLOSE));
    }
    function matched(j) {
      outEl.appendChild(el('p', 'tw-tag', 'Roof found' + (j.label ? ' · ' + j.label : '')));
      var ul = el('ul', 'tw-pills');
      /* only what the map service sent. Roofing squares are our own math on its roof area, and say so. */
      if (Number(j.roofSqFt) > 0) ul.appendChild(pill('Roof area', num(j.roofSqFt) + ' sq ft', 'Our math: ' + j.roofingSquares + ' roofing squares'));
      if (j.pitchLabel) ul.appendChild(pill('Main pitch', j.pitchLabel, 'Largest roof face'));
      if (Number(j.sunshineHours) > 0) ul.appendChild(pill('Sunshine', num(j.sunshineHours) + ' hrs/yr', 'Sunniest spot on the roof'));
      if (j.state === 'matched' && Number(j.maxPanels) > 0) ul.appendChild(pill('Panel fit', 'Up to ' + j.maxPanels + ' panels', 'Most that fit'));
      else ul.appendChild(pill('Panel fit', 'No panel layout available', ''));
      outEl.appendChild(ul);
      var src = el('p', 'tw-note', 'Source: Includes solar data from Google' + (j.imageryDate ? ' · Imagery from ' + j.imageryDate : '') + '. Map data: ');
      credit(src); src.appendChild(document.createTextNode('.')); outEl.appendChild(src);
      outEl.appendChild(el('p', 'tw-note', 'Estimates from aerial imagery. Your crew confirms on the roof.'));
      outEl.appendChild(el('p', 'tw-close', CLOSE));
    }
    function unsure() {
      outEl.appendChild(el('p', 'tw-state', 'Check the building'));
      outEl.appendChild(el('p', 'tw-note', 'The closest roof on file may be the building next door. Type the full street address with the house number.'));
      var row = el('div', 'tw-acts'); var b = el('button', 'tw-go', 'View an example'); b.type = 'button'; b.addEventListener('click', first);
      row.appendChild(b); outEl.appendChild(row);
    }
  }

  function init() {
    var boxes = document.querySelectorAll('[data-twist]');
    if (!boxes.length) return;
    css();
    [].forEach.call(boxes, function (b) {
      if (b.getAttribute('data-tw-on')) return; b.setAttribute('data-tw-on', '1');
      var k = b.getAttribute('data-twist');
      if (k === 'shop') shop(b); else if (k === 'hub') hub(b); else if (k === 'solar') solar(b);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
