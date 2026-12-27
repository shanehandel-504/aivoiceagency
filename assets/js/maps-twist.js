/* maps-twist.js · three small map cards for the Ask boxes, plain vanilla JS. 0 KB of map scripts load.
   It fills any of these containers it finds on the page:
     <div data-twist="shop" data-brand="ava|ai100x|aic"></div>   above the Everything Box
        Type a business name and city: the call card, the box's prompt and the booking link take that name.
     <div data-twist="hub"></div>     nearest demo hub, backup hub and the caller's local clock
     <div data-twist="solar"></div>   roof area, pitch, sunshine and panel fit for one home
   Answers come from /api/maps-twist (data-api on the container to point elsewhere). With the map
   service off, the server answers at once with a typical example, and the card says so. */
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
      '.tw-close{margin:10px 0 0;font-size:14px;line-height:1.5}';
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
      card.hidden = false; card.textContent = 'Setting up your preview…';
      post(api, { action: 'places', input: v }).then(function (j) {
        var name = (j && j.shopName) || v.replace(/\b([a-z])/g, function (m) { return m.toUpperCase(); });
        apply(name, j);
      });
    }
    function apply(name, j) {
      card.textContent = '';
      card.appendChild(el('b', null, 'Live preview · ' + name));
      card.appendChild(el('span', null, '“Thanks for calling ' + name + '. How can I help you today?”'));
      var note = j && j.live ? (j.address ? j.address : '') : 'Preview on this page. The 3D map fly-in over your building runs once the map service is switched on.';
      if (note) card.appendChild(el('span', 'tw-note', note));
      /* the demo call card on the page, when there is one */
      var bh = document.querySelector('[data-board] .board-h span');
      if (bh) bh.textContent = name;
      /* the Everything Box prompt */
      var q = document.querySelector('#askq, #ask-in');
      if (q) {
        var ph = 'Ask how ' + who + ' backs up ' + name + ' for $497/month + talk time…';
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
    var tick = null;
    function run(body) {
      outEl.textContent = 'Checking drive times…';
      post(api, body).then(function (j) {
        outEl.textContent = '';
        if (!j || !j.closest) { outEl.textContent = 'Pick a city above to see the example.'; return; }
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
        show(); clearInterval(tick); tick = setInterval(show, 30000);
        outEl.appendChild(el('p', 'tw-note', j.example ? 'Typical example with demo company hubs' + (j.label ? ' · caller in ' + j.label : '') + '. Live drive times answer for the real address once the map service is switched on.' : 'Live drive times' + (j.label ? ' from ' + j.label : '') + '.'));
      });
    }
  }
  function pill(k, v, sub) {
    var li = el('li'); li.appendChild(el('span', null, k)); li.appendChild(el('strong', null, v));
    if (sub) li.appendChild(document.createTextNode(sub)); return li;
  }
  function press(group, on) { [].forEach.call(group.querySelectorAll('.tw-chip'), function (b) { b.setAttribute('aria-pressed', b === on ? 'true' : 'false'); }); }

  /* ---- Twist 3: one roof, five numbers ---- */
  var HOMES = [['wi-ranch', 'Ranch home · WI'], ['wi-two-story', 'Two-story · WI'], ['az-tile', 'Tile roof · AZ'], ['tx-hip', 'Hip roof · TX']];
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
    function run(body) {
      outEl.textContent = 'Reading the roof…';
      post(api, body).then(function (j) {
        outEl.textContent = '';
        if (!j || !j.roofSqFt) { outEl.textContent = 'Pick a home above to see the example.'; return; }
        var ul = el('ul', 'tw-pills');
        ul.appendChild(pill('Roof area', j.roofSqFt.toLocaleString('en-US') + ' sq ft', j.roofingSquares + ' roofing squares'));
        ul.appendChild(pill('Main pitch', j.pitchLabel, ''));
        ul.appendChild(pill('Sunshine', j.sunshineHours.toLocaleString('en-US') + ' hrs/yr', ''));
        ul.appendChild(pill('Panel fit', 'Up to ' + j.maxPanels + ' panels', ''));
        outEl.appendChild(ul);
        outEl.appendChild(el('p', 'tw-note', j.example ? 'Typical example home (' + j.label + ').' : 'Live roof data' + (j.label ? ' for ' + j.label : '') + '.'));
        var src = el('p', 'tw-note', 'Source: Includes solar data from Google. Map data: '); var gm = el('span', null, 'Google Maps'); gm.setAttribute('translate', 'no'); src.appendChild(gm); src.appendChild(document.createTextNode('.')); outEl.appendChild(src);
        outEl.appendChild(el('p', 'tw-close', 'When a homeowner sends your ad form and asks for a call, your AI phone agent calls back in about 5 seconds, asks your questions, then books the inspection or makes a Level 2 Live Transfer With a 10-Second Heads-Up.'));
      });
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
