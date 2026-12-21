/* quick-trips-dock.js · Dec 20 2026 · one map dock for the three homepages. Plain JS, no packages.
   <div class="qtd" data-qtd="ava|aic|ai100x"></div> becomes: address bar with one-tap location, quick-trip buttons,
   a map and sorted result cards. Before any network call it paints rounded examples that say so.
   Calls: /api/maps-quote (route + traffic), /api/maps-twist (four shops, roof), /api/google-pro-suite (weather).
   Every daily cap lives on the server. The visitor's location is rounded to about 100 yards and is never stored. */
[].forEach.call(document.querySelectorAll('[data-qtd]'), function (root, nth) {
  'use strict';
  if (root._qtd) return; root._qtd = 1;
  var brand = root.getAttribute('data-qtd'), AIC = brand === 'aic', X = brand === 'ai100x';
  var HOST = /(^|\.)aivoiceagency\.ai$/.test(location.hostname) ? '' : 'https://aivoiceagency.ai';
  var CT = 'America/Chicago', AZ = 'America/Phoenix';
  var GM = '<span translate="no">Google Maps</span>';
  var HUBS = [['West Bend', 43.4253, -88.1834], ['Waukesha', 43.0117, -88.2315], ['Milwaukee', 43.0389, -87.9065], ['Fond du Lac', 43.7730, -88.4470]];
  var TRIPS = {
    mke: { t: 'MKE Airport → Downtown Milwaukee', a: 'Milwaukee Mitchell International Airport, WI', b: 'Downtown Milwaukee, WI 53202', an: 'MKE Airport', bn: 'Downtown', p: [42.9472, -87.8966], q: [43.0389, -87.9065], mi: 10, min: 15, tz: CT, toll: 'No toll road on this run.' },
    ord: { t: 'O’Hare → Lake Geneva', a: 'O\'Hare International Airport, IL', b: 'Lake Geneva, WI', an: 'O’Hare', bn: 'Lake Geneva', p: [41.9742, -87.9073], q: [42.5917, -88.4334], mi: 63, min: 71, tz: CT, toll: 'Illinois tollway is likely. The toll is added on a real quote.' },
    fbo: { t: 'West Bend → MKE Jet Center FBO', a: 'West Bend, WI', b: 'Milwaukee Mitchell International Airport, WI', an: 'West Bend', bn: 'MKE Jet Center', p: [43.4253, -88.1834], q: [42.9472, -87.8966], mi: 42, min: 47, tz: CT, toll: 'No toll road on this run.' },
    phx: { t: 'Sky Harbor → North Scottsdale', a: 'Phoenix Sky Harbor International Airport, AZ', b: 'North Scottsdale, AZ 85255', an: 'Sky Harbor', bn: 'N. Scottsdale', p: [33.4343, -112.0116], q: [33.6900, -111.8900], mi: 26, min: 31, tz: AZ, toll: 'No toll road on this run.' }
  };
  var SPOTS = {
    group: { t: 'West Bend + SE Wisconsin Multi-Location Group', a: 'West Bend, WI', p: [43.4180, -88.1720], tz: CT },
    clinic: { t: 'Waukesha Clinic Group', a: 'Waukesha, WI', p: [43.0050, -88.2200], tz: CT },
    trade: { t: 'Wauwatosa Home Services', a: 'Wauwatosa, WI', p: [43.0495, -88.0076], tz: CT },
    north: { t: 'Kewaskum Caller', a: 'Kewaskum, WI', p: [43.5208, -88.2290], tz: CT }
  };
  var SET = AIC ? TRIPS : SPOTS, ZONE = 25, FIRST = Object.keys(SET)[0];
  var $ = function (s) { return root.querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function mins(m) { return m >= 60 ? Math.floor(m / 60) + ' hr ' + (m % 60) + ' min' : m + ' min'; }
  function far(a, b) { var r = Math.PI / 180, x = Math.sin((b[0] - a[0]) * r / 2), y = Math.sin((b[1] - a[1]) * r / 2); return 7917.6 * Math.asin(Math.sqrt(x * x + Math.cos(a[0] * r) * Math.cos(b[0] * r) * y * y)); }
  function getJ(u, o) {
    var c = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (c) c.abort(); }, 9000);
    return fetch(HOST + u, Object.assign(c ? { signal: c.signal } : {}, o || {})).then(function (r) { clearTimeout(t); return r.json(); }, function (e) { clearTimeout(t); throw e; });
  }
  function post(b) { return getJ('/api/maps-twist', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); }
  function track(n) { try { if (window.gtag) window.gtag('event', n, { dock: brand }); } catch (e) {} }

  /* ---------- markup ---------- */
  var gps = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><path d="M12 2v3.5M12 18.5V22M2 12h3.5M18.5 12H22"/></svg>';
  function field(id, label, ph, loc) {
    if (nth) id += nth;
    return '<div><label class="qtd-l" for="' + id + '">' + label + '</label><div class="qtd-bar"><input id="' + id + '" type="text" autocomplete="off" maxlength="120" placeholder="' + ph + '" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="' + id + '-l">' +
      (loc ? '<button type="button" class="qtd-gps" data-gps data-event="dock_use_location">' + gps + '<span>Use My Current Location</span></button>' : '') + '<ul class="qtd-sug" id="' + id + '-l" role="listbox" aria-label="Address suggestions" hidden></ul></div></div>';
  }
  root.setAttribute('data-ge', brand); root.setAttribute('data-ge-state', 'idle');
  root.innerHTML = '<div class="ge-rim qtd-in"><div class="qtd-left"><p class="qtd-h" role="heading" aria-level="4">' + (AIC ? 'Try a Run. See the Miles and the Quote.' : 'Which Location Is Closest to This Caller?') + '</p>' +
    '<div class="qtd-pills" role="group" aria-label="' + (AIC ? 'Quick trips' : 'Quick checks') + '">' + Object.keys(SET).map(function (k, i) { return '<button type="button" class="qtd-pill" data-k="' + k + '" data-event="dock_quick_' + k + '" aria-pressed="' + (i ? 'false' : 'true') + '">' + SET[k].t + '</button>'; }).join('') + '</div>' +
    '<form class="qtd-f" novalidate>' + (AIC ? field('qtd-a', 'Pickup', 'Airport, hotel or address', 1) + field('qtd-b', 'Drop-off', 'City, venue or address') : field('qtd-a', 'Caller’s address, city or ZIP', 'Address, city or ZIP', 1)) +
    '<button type="button" class="ge-btn qtd-gps2" data-gps data-event="dock_use_location">' + gps + 'Use My Current Location</button>' +
    '<button type="submit" class="ge-btn solid qtd-go" data-event="dock_check">' + (AIC ? 'Show Miles &amp; Quote' : 'Find the Closest Location') + '</button><p class="qtd-msg" role="status" aria-live="polite"></p></form></div>' +
    '<div class="qtd-right"><div class="qtd-map"><div class="qtd-sk"></div><div class="gm" hidden></div><div class="qtd-badge"></div></div>' +
    '<ul class="qtd-cards" aria-live="polite"></ul><p class="qtd-src"></p></div></div>';
  var A = root.querySelectorAll('.qtd-bar input')[0], Bx = root.querySelectorAll('.qtd-bar input')[1] || null, msg = $('.qtd-msg'), cards = $('.qtd-cards'), src = $('.qtd-src'), badge = $('.qtd-badge'), pills = [].slice.call(root.querySelectorAll('.qtd-pill')), roof = null;
  function say(t) { msg.textContent = t || ''; }
  function state(s) { root.setAttribute('data-ge-state', s); }

  /* ---------- drawn map: the real points, to scale. Shows until the live map is ready. ---------- */
  function sketch(pts, line) {
    var all = pts.map(function (p) { return p.at; }), la = all.map(function (p) { return p[0]; }), ln = all.map(function (p) { return p[1]; });
    var k = Math.cos(la[0] * Math.PI / 180), y0 = Math.min.apply(0, la), y1 = Math.max.apply(0, la), x0 = Math.min.apply(0, ln), x1 = Math.max.apply(0, ln);
    var s = Math.min(330 / Math.max((x1 - x0) * k, 0.02), 185 / Math.max(y1 - y0, 0.02)), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    var P = function (p) { return [300 + (p[1] - cx) * k * s, 155 - (p[0] - cy) * s]; };
    var h = '<svg class="sk" viewBox="0 0 600 320" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Map of ' + esc(pts.map(function (p) { return p.name; }).join(', ')) + '"><g stroke="#fff" stroke-width="6"><path d="M-300 70h1200M-300 160h1200M-300 250h1200M90-300v900M230-300v900M370-300v900M510-300v900M-50-300v900M650-300v900"/></g><g stroke="#fff" stroke-width="3"><path d="M-300 115h1200M-300 205h1200M-300 25h1200M-300 295h1200M160-300v900M300-300v900M440-300v900M20-300v900M580-300v900"/></g>';
    line.forEach(function (l) { var a = P(l[0]), b = P(l[1]); h += '<path d="M' + a.map(Math.round) + 'Q' + Math.round((a[0] + b[0]) / 2 + 14) + ',' + Math.round((a[1] + b[1]) / 2 - 14) + ' ' + b.map(Math.round) + '" fill="none" stroke="#090B0F" stroke-width="' + (l[2] ? 6 : 2) + '"' + (l[2] ? '' : ' stroke-dasharray="5 6"') + ' stroke-linecap="round"/>'; });
    pts.forEach(function (p) {
      var q = P(p.at), w = p.name.length * 10 + 22, x = Math.max(70 + w / 2, Math.min(530 - w / 2, q[0])), up = p.you ? -42 : 12;
      h += '<circle cx="' + Math.round(q[0]) + '" cy="' + Math.round(q[1]) + '" r="8" fill="' + (p.you ? '#D91E18' : '#090B0F') + '" stroke="#fff" stroke-width="3"/><rect x="' + Math.round(x - w / 2) + '" y="' + Math.round(q[1] + up) + '" width="' + Math.round(w) + '" height="29" rx="14" fill="#090B0F"/><text x="' + Math.round(x) + '" y="' + Math.round(q[1] + up + 20) + '" fill="#fff" font-size="17" font-weight="700" text-anchor="middle" font-family="system-ui,sans-serif">' + esc(p.name) + '</text>';
    });
    $('.qtd-sk').innerHTML = h + '</svg>';
  }

  /* ---------- live map ---------- */
  var G = { on: false, p: null, map: null, bits: [] }, view = null;
  function maps() {
    if (G.p) return G.p;
    G.p = window.__qtdMaps = window.__qtdMaps || getJ('/api/maps-quote?config=1').then(function (c) {
      if (!c || !c.browserKey) throw new Error('no map'); window.__qtdMapId = c.mapId;
      if (window.google && google.maps && google.maps.importLibrary) return;
      return new Promise(function (ok, no) {
        var cb = '__qtd' + Date.now(); window[cb] = ok; var old = window.gm_authFailure;
        window.gm_authFailure = function () { window.__qtdDead = 1; [].forEach.call(document.querySelectorAll('.qtd .gm'), function (g) { g.hidden = true; }); if (old) old(); };
        var s = document.createElement('script'); s.async = true; s.onerror = no;
        s.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(c.browserKey) + '&v=weekly&loading=async&callback=' + cb; document.head.appendChild(s);
      });
    });
    G.p.catch(function () {}); return G.p;
  }
  function decode(str) {
    var i = 0, a = 0, o = 0, out = [];
    function n() { var b, s = 0, r = 0; do { b = str.charCodeAt(i++) - 63; r |= (b & 31) << s; s += 5; } while (b >= 32); return (r & 1) ? ~(r >> 1) : (r >> 1); }
    while (i < str.length) { a += n(); o += n(); out.push({ lat: a / 1e5, lng: o / 1e5 }); } return out;
  }
  function draw() {
    if (!view || window.__qtdDead) return;
    var v = view;
    maps().then(function () { return Promise.all([google.maps.importLibrary('maps'), google.maps.importLibrary('marker'), google.maps.importLibrary('core')]); }).then(function (l) {
      if (v !== view || window.__qtdDead) return; var M = l[0], K = l[1];
      if (!G.map) {
        var el = $('.gm'); el.hidden = false;
        G.map = new M.Map(el, { mapId: window.__qtdMapId || 'DEMO_MAP_ID', center: { lat: v.pts[0].at[0], lng: v.pts[0].at[1] }, zoom: 10, disableDefaultUI: true, zoomControl: true, gestureHandling: 'cooperative', clickableIcons: false });
        new M.TrafficLayer().setMap(G.map);
      }
      G.bits.forEach(function (b) { if (b.setMap) b.setMap(null); else b.map = null; }); G.bits = [];
      var box = new l[2].LatLngBounds();
      v.pts.forEach(function (p) { var d = document.createElement('div'); d.className = 'qtd-pin' + (p.you ? ' you' : ''); d.textContent = p.name; if (p.you && !AIC) d.style.transform = 'translateY(-30px)'; if (p.name === 'Milwaukee') d.style.transform = 'translate(38px,6px)'; var at = { lat: p.at[0], lng: p.at[1] }; box.extend(at); G.bits.push(new K.AdvancedMarkerElement({ map: G.map, position: at, content: d, title: p.name })); });
      if (v.path) {
        v.path.forEach(function (q) { box.extend(q); });
        G.bits.push(new M.Polyline({ map: G.map, path: v.path, strokeColor: '#090B0F', strokeWeight: 9, strokeOpacity: 0.9 }));
        var ln = new M.Polyline({ map: G.map, path: [], strokeColor: AIC ? '#FBBF24' : X ? '#00E5FF' : '#FF5E7E', strokeWeight: 5 }); G.bits.push(ln);
        if (window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches) ln.setPath(v.path);
        else { var t0 = performance.now(); (function grow(t) { var k = Math.min(1, Math.max(0, t - t0) / 700); ln.setPath(v.path.slice(0, Math.max(2, Math.ceil(v.path.length * k)))); if (k < 1 && v === view) requestAnimationFrame(grow); })(t0); }
      }
      G.map.fitBounds(box, { top: 60, right: 56, bottom: 30, left: 56 });
    }).catch(function () {});
  }
  function look(pts, lines, path) { view = { pts: pts, path: path || null }; sketch(pts, lines); if (G.on) draw(); }

  /* ---------- cards ---------- */
  function clock(tz) { try { return new Date().toLocaleTimeString('en-US', { timeZone: tz || undefined, hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; } }
  function card(cls, l, r, w) { return '<li class="qtd-card' + cls + '"><b>' + l + '</b><span class="r">' + r + '</span>' + (w || []).filter(Boolean).map(function (t) { return '<span class="w">' + t + '</span>'; }).join('') + '</li>'; }
  var wxMemo = {}, seq = 0, cur = null;
  function weather(at) {
    var k = at[0].toFixed(2) + ',' + at[1].toFixed(2);
    return wxMemo[k] || (wxMemo[k] = getJ('/api/google-pro-suite?action=weather&lat=' + at[0].toFixed(2) + '&lng=' + at[1].toFixed(2)).then(function (j) {
      return j && j.live && isFinite(j.temperatureF) && j.conditionText ? { t: Math.round(j.temperatureF) + '°F, ' + String(j.conditionText).toLowerCase(), s: j.source === 'nws' ? 'National Weather Service' : 'Google Maps' } : null;
    }).catch(function () { return null; }));
  }
  function wxLine(d) {
    var at = AIC ? 'pickup' : 'the caller';
    return d.wx ? 'Weather at ' + at + ': ' + esc(d.wx.t) + (d.tz ? ' · ' + clock(d.tz) + ' local time' : '') : (d.tz ? 'Local time at ' + at + ': ' + clock(d.tz) : '');
  }
  function source(d) {
    src.innerHTML = (d.live ? 'Miles and minutes: ' + GM + '.' : 'Typical example, rounded.') + (d.wx ? ' Weather: ' + (d.wx.s === 'Google Maps' ? GM : d.wx.s) + '.' : '') + (AIC ? ' Quote: demo fleet rate sheet.' : ' Demo company with four shops and a ' + ZONE + '-mile zone.');
  }
  function paintTrip(d) {
    var time = d.live ? mins(d.min) + (d.traffic ? ' in live traffic' : ' typical') : 'about ' + mins(d.min);
    badge.innerHTML = esc(d.an) + ' to ' + esc(d.bn) + ' · ' + d.mi + ' mi';
    cards.innerHTML = card(' top', 'Demo quote', '<span class="big">$' + d.quote + '</span>', ['Sedan · $60 base + $4 a mile · $95 minimum']) +
      card('', d.mi + ' miles', time, [d.traffic && d.typ ? (d.min - d.typ > 1 ? (d.min - d.typ) + ' minutes slower than a typical drive.' : 'Traffic is moving at a typical pace.') : '', esc(d.toll || 'Tolls are checked on a real quote.'), 'Empty drive back: about ' + d.mi + ' miles.']) +
      (wxLine(d) ? card('', 'Pickup right now', '', [wxLine(d)]) : '');
    source(d);
  }
  function paintHubs(d) {
    var n = d.rows[0]; badge.innerHTML = 'Closest: ' + esc(n.name) + ' · ' + (d.live ? '' : 'about ') + n.mi + ' mi';
    cards.innerHTML = d.rows.map(function (r, i) {
      var z = Number(r.mi) <= ZONE;
      return card(i ? '' : ' top', esc(r.name), (d.live ? '' : 'about ') + r.mi + ' mi · ' + mins(r.min), [(z ? '<span class="inz">Inside Zone</span>' : 'Outside the ' + ZONE + '-mile zone') + (i ? '' : ' · Offered first · Ready to book'), !i && d.traffic ? 'Drive time includes live traffic.' : '', !i ? wxLine(d) : '']);
    }).join('');
    source(d); if (roof) { roof.hidden = !d.addr; roof.lastChild.textContent = ''; }
  }

  /* ---------- runs ---------- */
  function run(d, user) {
    var my = ++seq; cur = d; if (user) state('lookup');
    var fresh = function () { return my === seq; };
    var sky = function (paint) { if (d.p && !d.wx) weather(d.p).then(function (w) { if (w && fresh()) { d.wx = w; if (d.ready) paint(d); } }); };
    if (AIC) {
      var both = function (path) { if (d.p && d.q) look([{ name: d.an, at: d.p, you: 1 }, { name: d.bn, at: d.q }], [[d.p, d.q, 1]], path); };
      if (d.p && d.q) { d.quote = Math.max(95, Math.round(60 + 4 * d.mi)); d.ready = 1; paintTrip(d); both(); }
      if (!G.on) return;
      sky(paintTrip);
      getJ('/api/maps-quote?mode=trip&traffic=1&from=' + encodeURIComponent(d.a) + '&to=' + encodeURIComponent(d.b)).then(function (j) {
        if (!fresh()) return; if (!j || !j.ok || !j.live) throw j;
        d.ready = 1; d.live = true; d.mi = j.miles; d.min = j.minutes; d.traffic = j.traffic; d.typ = j.typical; d.quote = j.quote.total;
        var path = j.polyline ? decode(j.polyline) : null;
        if (path && path.length) { d.p = d.p || [path[0].lat, path[0].lng]; var e = path[path.length - 1]; d.q = d.q || [e.lat, e.lng]; }
        paintTrip(d); both(path); sky(paintTrip); if (user) state('booked'); say('');
      }).catch(function (j) { fail(j, my, d); });
      return;
    }
    var order = function (at) { return HUBS.map(function (h) { var m = far(at, [h[1], h[2]]) * 1.22; return { name: h[0], mi: m < 10 ? m.toFixed(1) : String(Math.round(m)), min: Math.max(3, Math.round(m < 15 ? m * 1.8 + 2 : m * 1.15 + 6)), at: [h[1], h[2]] }; }).sort(function (a, b) { return a.mi - b.mi; }); };
    var show = function (path) { d.ready = 1; paintHubs(d); look([{ name: 'Caller', at: d.p, you: 1 }].concat(d.rows.map(function (r) { return { name: r.name, at: r.at }; })), d.rows.map(function (r, i) { return [d.p, r.at, !i]; }), path); };
    if (d.p) { d.rows = order(d.p); show(); }
    if (!G.on) return;
    sky(paintHubs);
    post(Object.assign({ action: 'matrix', group: 'sewi' }, d.p ? { lat: d.p[0], lng: d.p[1] } : { address: d.a })).then(function (j) {
      if (!fresh()) return; if (!j || !j.ok || !j.all) throw j;
      d.p = d.p || [j.lat, j.lng]; d.live = true;
      d.rows = j.all.map(function (r) { var h = HUBS.filter(function (x) { return x[0] === r.name; })[0]; return { name: r.name, mi: r.miles, min: r.minutes, at: [h[1], h[2]] }; });
      show(); if (user) state('booked'); say(''); sky(paintHubs);
      var n = d.rows[0]; if (Number(n.mi) > 150) return;
      return getJ('/api/maps-quote?mode=trip&traffic=1&from=' + d.p.map(function (x) { return x.toFixed(4); }).join(',') + '&to=' + n.at.join(',')).then(function (t) { if (!fresh() || !t || !t.ok || !t.live) return; n.min = t.minutes; d.traffic = t.traffic; show(t.polyline ? decode(t.polyline) : null); }).catch(function () {});
    }).catch(function (j) { fail(j, my, d); });
  }
  function fail(j, my, d) { if (my !== seq) return; state('idle'); if (d.ready) { say(''); return; } say(j && j.reason === 'rate' ? 'That is a lot of checks for one hour. Tap a quick button above.' : 'We could not find that one. Add the city and state, then try again.'); }
  function press(k) { pills.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-k') === k)); }); }
  function preset(k, user) { press(k); var s = SET[k]; if (user) { A.value = s.a; if (Bx) Bx.value = s.b; G.on = true; } say(''); run(Object.assign({}, s), user); }
  function short(v) { return v.split(',')[0].slice(0, 22); }
  function submit() {
    var a = A.value.trim(), b = Bx ? Bx.value.trim() : ''; press('');
    if (a.length < 3) { say(AIC ? 'Type a pickup, or tap Use My Current Location.' : 'Type an address, city or ZIP.'); A.focus(); return; }
    if (AIC && b.length < 3) { say('Now type the drop-off.'); Bx.focus(); return; }
    say('Checking the map…'); G.on = true;
    var here = A._at && A.value === A._txt ? A._at : null, tz = here ? A._tz : '';
    run(AIC ? { a: here ? here.join(',') : a, b: b, an: here ? 'You' : short(a), bn: short(b), p: here, tz: tz } : { a: a, addr: here ? here.join(',') : a, p: here, tz: tz }, true);
  }
  pills.forEach(function (b) { b.addEventListener('click', function () { track('dock_quick_trip'); preset(b.getAttribute('data-k'), true); }); });
  $('form').addEventListener('submit', function (e) { e.preventDefault(); submit(); });
  [].forEach.call(root.querySelectorAll('[data-gps]'), function (b) {
    b.addEventListener('click', function () {
      track('dock_use_location');
      var no = function () { b.classList.remove('busy'); state('idle'); say('Location is off. Type your ZIP or city instead.'); A.focus(); };
      if (!navigator.geolocation) return no();
      b.classList.add('busy'); state('gather'); say('Finding your spot…');
      navigator.geolocation.getCurrentPosition(function (g) {
        b.classList.remove('busy'); A._at = [+g.coords.latitude.toFixed(3), +g.coords.longitude.toFixed(3)]; A._txt = A.value = 'My current location';
        try { A._tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) {}
        if (AIC && Bx.value.trim().length < 3) { state('idle'); press(''); say('Got it. Now type the drop-off.'); Bx.focus(); return; }
        submit();
      }, no, { timeout: 9000, maximumAge: 300000 });
    });
  });

  /* ---------- address suggestions while typing (40 lookups a visit) ---------- */
  var left = 40, tok = null;
  [A, Bx].forEach(function (inp) {
    if (!inp) return; var ul = document.getElementById(inp.id + '-l'), t = 0, at = -1, last = 0;
    function close() { last++; ul.hidden = true; ul.innerHTML = ''; at = -1; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); }
    function take(li) { inp.value = li.textContent; tok = null; close(); if (AIC && Bx.value.trim().length < 3) Bx.focus(); else submit(); }
    inp.addEventListener('focus', function () { maps(); }, { once: true });
    inp.addEventListener('input', function () {
      clearTimeout(t); var v = inp.value.trim(), my = ++last; if (v.length < 3 || left < 1 || window.__qtdDead) return close();
      t = setTimeout(function () {
        if (!(window.google && google.maps && google.maps.importLibrary)) return; left--;
        google.maps.importLibrary('places').then(function (P) { if (!P.AutocompleteSuggestion) return null; tok = tok || new P.AutocompleteSessionToken(); return P.AutocompleteSuggestion.fetchAutocompleteSuggestions({ input: v, includedRegionCodes: ['us'], sessionToken: tok }); }).then(function (r) {
          if (!r || my !== last || document.activeElement !== inp) return; var s = r.suggestions.filter(function (x) { return x.placePrediction; }).slice(0, 5); if (!s.length) return close();
          ul.innerHTML = s.map(function (x, i) { return '<li role="option" id="' + inp.id + '-o' + i + '" aria-selected="false">' + esc(x.placePrediction.text.toString()) + '</li>'; }).join('') + '<li class="by" role="presentation">' + GM + '</li>'; ul.hidden = false; at = -1; inp.setAttribute('aria-expanded', 'true');
        }).catch(function () { left = 0; });
      }, 280);
    });
    ul.addEventListener('mousedown', function (e) { var li = e.target.closest('[role=option]'); e.preventDefault(); if (li) take(li); });
    inp.addEventListener('keydown', function (e) {
      var o = ul.querySelectorAll('[role=option]'); if (ul.hidden || !o.length) return;
      if (e.key === 'Escape') return close();
      if (e.key === 'Enter' && at >= 0) { e.preventDefault(); return take(o[at]); }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; e.preventDefault();
      at = (at + (e.key === 'ArrowDown' ? 1 : at < 0 ? 0 : -1) + o.length) % o.length; [].forEach.call(o, function (x, i) { x.setAttribute('aria-selected', String(i === at)); }); inp.setAttribute('aria-activedescendant', o[at].id);
    });
    inp.addEventListener('blur', function () { setTimeout(close, 150); });
  });

  /* roof check, ai100x only: one typed address, one lookup */
  if (X) {
    roof = document.createElement('div'); roof.className = 'qtd-act'; roof.hidden = true;
    roof.innerHTML = '<button type="button" class="ge-btn" data-event="dock_roof"><span><span translate="no">Google</span> Rooftop Sunshine for This Address</span></button><p role="status"></p>'; $('.qtd-right').appendChild(roof);
    roof.firstChild.addEventListener('click', function () {
      var o = roof.lastChild, a = cur && cur.addr; if (!a) return; o.textContent = 'Checking the roof…';
      post({ action: 'solar', address: a }).then(function (j) {
        if (j && j.live) o.textContent = Number(j.roofSqFt).toLocaleString('en-US') + ' sq ft of roof · about ' + Number(j.sunshineHours).toLocaleString('en-US') + ' hours of sun a year · room for ' + j.maxPanels + ' panels.';
        else o.textContent = 'No roof view for that spot yet. Try a full street address.';
      }).catch(function () { o.textContent = 'The roof check did not load. Try again.'; });
    });
  }

  /* ---------- start: examples at once; live data and the live map only when the dock is on screen ---------- */
  preset(FIRST, false);
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { if (!es.some(function (e) { return e.isIntersecting; })) return; io.disconnect(); if (G.on) return; G.on = true; run(Object.assign({}, SET[FIRST]), false); }, { threshold: 0.35 });
    io.observe($('.qtd-map'));
  }
});

/* Google colors flip (html.ge-live only): the voice orb sits in the hero and the Ask box and follows what the visitor does. */
(function () {
  'use strict';
  var H = document.documentElement; if (!H.classList.contains('ge-live')) return;
  function orb(host, before, size) { if (!host || !before) return null; var o = document.createElement('span'); o.className = 'ge-orb'; o.style.cssText = '--orb:' + size + 'px;margin:0 0 14px'; o.setAttribute('aria-hidden', 'true'); before.parentNode.insertBefore(o, before); host.setAttribute('data-ge-state', 'idle'); return host; }
  var hero = document.querySelector('.hero') || document.getElementById('offer'), ask = document.getElementById('ask'), dock = document.querySelector('[data-qtd]');
  orb(hero, hero && hero.querySelector('h1'), 64);
  var box = ask && ask.querySelector('textarea,input[type=text],input:not([type])'); if (box) orb(ask, ask.querySelector('h2,h3') || box, 48);
  if (ask && box) {
    var calm = 0, set = function (s, ms) { clearTimeout(calm); ask.setAttribute('data-ge-state', s); if (ms) calm = setTimeout(function () { ask.setAttribute('data-ge-state', 'idle'); }, ms); };
    box.addEventListener('input', function () { set('gather', 1600); });
    ask.addEventListener('submit', function () { set('lookup', 3500); }, true);
  }
  if (hero && dock && window.MutationObserver) new MutationObserver(function () { var s = dock.getAttribute('data-ge-state'); hero.setAttribute('data-ge-state', s); if (s === 'booked') setTimeout(function () { hero.setAttribute('data-ge-state', 'idle'); }, 6000); }).observe(dock, { attributes: true, attributeFilter: ['data-ge-state'] });
})();
