/* map3d-box2.js · Box #2, the live address and service-area check. Plain vanilla JS.
   $0 by default: with no map key the box runs on the built-in presets and the isometric
   SVG city already in the page (it paints with the page, no network).
   With a restricted browser key (handed out by /api/maps-quote?config=1, never printed in
   the page) the Google 3D map loads lazily, only when the box is near the screen or tapped:
   <gmp-map-3d>, cooperative gestures so a thumb scroll never gets trapped, a 256 MB memory
   cap on phones, flyCameraTo on every pick and a short flyCameraAround settle.
   Typed lookups go through /api/maps-quote (15 an hour per visitor, server side).
   Dec 14 2026: the two Google map pills at the end of this file (.gps markup in the page) call
   /api/google-pro-suite. Same file serves ai100x.ai from ai100x/preview-unified/map3d-box2.js; keep both identical. */
(function () {
  'use strict';
  var box = document.getElementById('livecheck'), cfgEl = document.getElementById('lq-data');
  if (!box || !cfgEl) return;
  var C = JSON.parse(cfgEl.textContent);
  var rm = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
  var phone = window.matchMedia && matchMedia('(max-width:767px)').matches;
  var stage = box.querySelector('.stage'), cam = box.querySelector('.cam'), mount = box.querySelector('.mount');
  var badge = box.querySelector('.badge'), src = box.querySelector('.src');
  var chips = [].slice.call(box.querySelectorAll('.presets .chip'));
  var form = box.querySelector('form'), input = form.querySelector('input');
  var server = { live: false }, map3d = null, lib = null, booting = false, overlays = [];
  var VB = { w: 800, h: 480 };
  var last = null, xOut = null;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function mins(m) { return m >= 60 ? Math.floor(m / 60) + ' hr ' + (m % 60) + ' min' : m + ' min'; }

  /* ---- result badge ---- */
  function show(d) {
    var html;
    if (d.verified === false) {
      html = '<span class="v out"><i></i>Address not verified</span><span class="mono">The caller would be asked to spell it</span>';
    } else if (C.mode === 'branch' && d.branch) {
      html = '<span class="v"><i></i>Nearest location: ' + esc(d.branch) + '</span><span class="mono">' + esc(d.miles + ' mi · ' + mins(d.minutes)) + '</span><span class="mono">' + esc(d.transfer || '') + '</span>';
    } else {
      html = (d.inside ? '<span class="v"><i></i>' + esc(C.words.inside) + '</span>' : '<span class="v out"><i></i>' + esc(C.words.outside) + '</span>') +
        '<span class="mono">' + esc(d.miles + ' mi from ' + C.shop.label + ' · ' + mins(d.minutes)) + '</span>';
    }
    badge.innerHTML = html;
    src.textContent = d.live ? 'Live lookup: real miles and drive time.' : 'Preset numbers, rounded. Demo shop: ' + C.shop.label + ', ' + C.radius + '-mile service area.';
  }

  /* ---- $0 isometric camera: pan and zoom the drawn city toward the pick ---- */
  function isoFly(p) {
    if (!cam) return;
    [].forEach.call(box.querySelectorAll('.route,.pin:not(.home)'), function (e) { e.classList.remove('on'); });
    var hx = (p.hx != null ? p.hx : C.shop.x), hy = (p.hy != null ? p.hy : C.shop.y);
    var mx = (hx + p.x) / 2, my = (hy + p.y) / 2, dist = Math.hypot(p.x - hx, p.y - hy);
    var r0 = stage.getBoundingClientRect(), vis = Math.min(VB.w, VB.h * (r0.width / Math.max(r0.height, 1)));
    var s = Math.max(0.9, Math.min(2.1, vis * 0.42 / Math.max(dist, 60)));
    cam.style.transform = 'translate(' + (VB.w / 2 - s * mx).toFixed(1) + 'px,' + (VB.h * 0.44 - s * my).toFixed(1) + 'px) scale(' + s.toFixed(3) + ')';
    var r = document.getElementById('route-' + p.id), pin = document.getElementById('pin-' + p.id);
    /* force a restart of the route draw */
    if (r) { void r.getBoundingClientRect(); r.classList.add('on'); }
    if (pin) pin.classList.add('on');
  }

  /* ---- Google 3D map (only with a key) ---- */
  function decode(str) { /* encoded polyline -> [{lat,lng}] */
    var i = 0, lat = 0, lng = 0, out = [];
    while (i < str.length) {
      var b, sh = 0, r = 0; do { b = str.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32); lat += (r & 1) ? ~(r >> 1) : (r >> 1);
      sh = 0; r = 0; do { b = str.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32); lng += (r & 1) ? ~(r >> 1) : (r >> 1);
      out.push({ lat: lat / 1e5, lng: lng / 1e5 });
    }
    return out;
  }
  function boot(then) {
    if (map3d) { then(); return; }
    if (booting || !server.browserKey) return;
    booting = true;
    var cb = '__t27map' + Date.now();
    var loaded = window.google && google.maps && google.maps.importLibrary; /* the map pills may have loaded it already */
    window[cb] = function () {
      google.maps.importLibrary('maps3d').then(function (l) {
        lib = l;
        var el = new l.Map3DElement({ center: { lat: C.shop.lat, lng: C.shop.lng, altitude: 45 }, range: 9000, tilt: 55, heading: 20, mode: 'HYBRID' });
        el.setAttribute('gesture-handling', 'COOPERATIVE');
        try { el.gestureHandling = 'COOPERATIVE'; } catch (e) {}
        el.setAttribute('max-memory-megabytes', phone ? '256' : '512');
        if (phone) el.setAttribute('quality-mode', 'PERFORMANCE');
        mount.appendChild(el); mount.hidden = false;
        var svg = stage.querySelector('svg.iso'); if (svg) svg.setAttribute('aria-hidden', 'true'), svg.style.visibility = 'hidden';
        map3d = el; booting = false; then();
      }).catch(function () { booting = false; });
    };
    if (loaded) { window[cb](); return; }
    var s = document.createElement('script');
    s.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(server.browserKey) + '&v=beta&libraries=maps3d&loading=async&callback=' + cb;
    s.async = true; s.onerror = function () { booting = false; };
    document.head.appendChild(s);
  }
  function fly3d(t, path) {
    if (!map3d || !lib) return;
    try { map3d.stopCameraAnimation(); } catch (e) {}
    overlays.forEach(function (o) { try { o.remove(); } catch (e) {} }); overlays = [];
    var end = { center: { lat: t.lat, lng: t.lng, altitude: 45 }, range: t.range || 1650, tilt: 62, heading: t.heading || 28 };
    function dress() {
      try {
        if (path && path.length > 1 && lib.Polyline3DElement) {
          var pl = new lib.Polyline3DElement({ altitudeMode: 'RELATIVE_TO_GROUND', strokeColor: C.acc, strokeWidth: 8, drawsOccludedSegments: true });
          pl.coordinates = path.map(function (c) { return { lat: c.lat, lng: c.lng, altitude: 4 }; });
          map3d.appendChild(pl); overlays.push(pl);
        }
        var M = lib.Marker3DInteractiveElement || lib.Marker3DElement;
        if (M) [[C.shop, C.shop.label], [t, t.label || 'Caller']].forEach(function (x) {
          var m = new M({ position: { lat: x[0].lat, lng: x[0].lng, altitude: 20 }, altitudeMode: 'RELATIVE_TO_GROUND', label: x[1], extruded: true });
          map3d.appendChild(m); overlays.push(m);
        });
      } catch (e) {}
    }
    if (rm) { Object.assign(map3d, end); dress(); return; }
    var once = function (ev) {
      map3d.removeEventListener('gmp-animationend', once);
      dress();
      try { map3d.flyCameraAround({ camera: end, durationMillis: 4500, rounds: 0.15 }); } catch (e) {}
    };
    map3d.addEventListener('gmp-animationend', once);
    map3d.flyCameraTo({ endCamera: end, durationMillis: 2000 });
  }

  /* ---- picks ---- */
  function pick(id) {
    var p = C.presets[id]; if (!p) return; p.id = id; last = { addr: p.addr, lat: p.lat, lng: p.lng, live: false };
    chips.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-id') === id ? 'true' : 'false'); });
    input.value = p.addr;
    show({ verified: true, miles: p.miles, minutes: p.minutes, inside: p.miles <= C.radius, branch: p.branch, transfer: p.transfer, live: false });
    isoFly(p);
    if (server.browserKey) boot(function () { fly3d({ lat: p.lat, lng: p.lng, label: p.addr }, null); });
  }
  chips.forEach(function (b) { b.addEventListener('click', function () { pick(b.getAttribute('data-id')); }); });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = input.value.trim(), hit = null;
    Object.keys(C.presets).forEach(function (k) { if (C.presets[k].addr.toLowerCase() === v.toLowerCase()) hit = k; });
    if (hit) { pick(hit); return; }
    if (!v) return;
    chips.forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
    if (!server.live) { src.textContent = 'Typed lookups switch on at launch. Tap one of the callers above to see the check run.'; return; }
    src.textContent = 'Checking…';
    fetch(C.api + '?mode=zone&addr=' + encodeURIComponent(v)).then(function (x) { return x.json(); }).then(function (d) {
      if (!d || !d.ok) { src.textContent = d && d.reason === 'rate' ? 'That is a lot of checks for one hour. Try again later.' : 'We could not look that one up. Try a fuller address.'; return; }
      show(d); last = { addr: d.formatted || v, lat: null, lng: null, live: true }; if (xOut) xOut.textContent = '';
      var path = d.polyline ? decode(d.polyline) : null;
      if (path && path.length && server.browserKey) boot(function () { var last = path[path.length - 1]; fly3d({ lat: last.lat, lng: last.lng, label: d.formatted || v }, path); });
    }).catch(function () { src.textContent = 'We could not look that one up. Try again in a moment.'; });
  });

  /* ---- start: first preset paints at once; the server config and the 3D map wait until the box is near ---- */
  var first = Object.keys(C.presets)[0];
  var started = false;
  function near() {
    if (started) return; started = true;
    fetch(C.api + '?config=1').then(function (x) { return x.json(); }).then(function (j) {
      if (j && j.ok) { server = j; if (j.browserKey) boot(function () { var p = C.presets[first]; fly3d({ lat: p.lat, lng: p.lng, label: p.addr }, null); }); }
    }).catch(function () {});
    pick(first);
  }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); near(); } }, { rootMargin: '200px' });
    io.observe(box);
  } else near();
  box.addEventListener('pointerdown', near, { once: true });
  /* before the box is near, show the first result without moving the camera */
  (function () { var p = C.presets[first]; show({ verified: true, miles: p.miles, minutes: p.minutes, inside: p.miles <= C.radius, branch: p.branch, transfer: p.transfer, live: false }); })();
  /* ---- Wave 2 extras: 360° curbside view, nearest branch, local time lock.
     $0 by default: the curbside view is a drawn street, nearest branch is a straight-line
     estimate from the branch list, local time comes from the state (no call to anyone).
     With live keys (server.live) curbside and nearest branch ask /api/maps-quote, which
     keeps its own daily caps (mode=street is a free metadata check; mode=nearest is one
     route matrix call). ---- */
  var BR = C.branches || [
    { name: 'Milwaukee', lat: 43.0389, lng: -87.9065 }, { name: 'Madison', lat: 43.0731, lng: -89.4012 },
    { name: 'Green Bay', lat: 44.5133, lng: -88.0133 }, { name: 'West Bend', lat: 43.4253, lng: -88.1834 },
    { name: 'Waukesha', lat: 43.0117, lng: -88.2315 }];
  var TZ = { AL: 'America/Chicago', AK: 'America/Anchorage', AZ: 'America/Phoenix', AR: 'America/Chicago', CA: 'America/Los_Angeles', CO: 'America/Denver', CT: 'America/New_York', DE: 'America/New_York', DC: 'America/New_York', FL: 'America/New_York', GA: 'America/New_York', HI: 'Pacific/Honolulu', ID: 'America/Boise', IL: 'America/Chicago', IN: 'America/Indiana/Indianapolis', IA: 'America/Chicago', KS: 'America/Chicago', KY: 'America/New_York', LA: 'America/Chicago', ME: 'America/New_York', MD: 'America/New_York', MA: 'America/New_York', MI: 'America/Detroit', MN: 'America/Chicago', MS: 'America/Chicago', MO: 'America/Chicago', MT: 'America/Denver', NE: 'America/Chicago', NV: 'America/Los_Angeles', NH: 'America/New_York', NJ: 'America/New_York', NM: 'America/Denver', NY: 'America/New_York', NC: 'America/New_York', ND: 'America/Chicago', OH: 'America/New_York', OK: 'America/Chicago', OR: 'America/Los_Angeles', PA: 'America/New_York', RI: 'America/New_York', SC: 'America/New_York', SD: 'America/Chicago', TN: 'America/Chicago', TX: 'America/Chicago', UT: 'America/Denver', VT: 'America/New_York', VA: 'America/New_York', WA: 'America/Los_Angeles', WV: 'America/New_York', WI: 'America/Chicago', WY: 'America/Denver' };
  function miles(a, b) {
    var R = 3958.8, r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function stateOf(addr) { var m = /,\s*([A-Z]{2})\b/.exec(String(addr || '')); return m ? m[1] : 'WI'; }
  (function () {
    var host = box.querySelector('.b2-a'); if (!host) return;
    var x = document.createElement('div'); x.className = 'b2x';
    x.innerHTML = '<p class="b2x-h">More checks AVA runs on the call</p><div class="b2x-row" role="group" aria-label="More checks">' +
      '<button type="button" class="chip" data-x="curb" aria-pressed="false">360° Curbside View</button>' +
      '<button type="button" class="chip" data-x="near" aria-pressed="false">Nearest Branch</button>' +
      '<button type="button" class="chip" data-x="time" aria-pressed="false">Caller’s Local Time</button></div><div class="b2x-out" aria-live="polite"></div>';
    host.appendChild(x); xOut = x.querySelector('.b2x-out');
    var btns = [].slice.call(x.querySelectorAll('[data-x]'));
    function curbSvg(label) {
      return '<div class="b2x-curb"><svg viewBox="0 0 640 360" role="img" aria-label="Drawn curbside view of ' + esc(label) + '">' +
        '<rect width="640" height="360" fill="#1B1F27"/><rect y="250" width="640" height="110" fill="#2A2F3A"/><rect y="240" width="640" height="12" fill="#3A404C"/>' +
        '<g fill="#232833" stroke="#3A404C"><rect x="40" y="120" width="150" height="120"/><rect x="230" y="90" width="180" height="150"/><rect x="450" y="130" width="150" height="110"/></g>' +
        '<polygon points="230,90 320,40 410,90" fill="#2E3440" stroke="#3A404C"/><rect x="300" y="180" width="40" height="60" fill="' + esc(C.acc) + '"/>' +
        '<g fill="#3A404C"><rect x="255" y="120" width="34" height="28"/><rect x="351" y="120" width="34" height="28"/><rect x="65" y="150" width="30" height="26"/><rect x="135" y="150" width="30" height="26"/><rect x="475" y="160" width="30" height="26"/><rect x="545" y="160" width="30" height="26"/></g>' +
        '<g stroke="#5B6372" stroke-width="4" stroke-dasharray="24 18"><line x1="0" y1="305" x2="640" y2="305"/></g>' +
        '<circle cx="320" cy="248" r="9" fill="#16A34A"/><text x="320" y="345" fill="#CBD5E1" font-size="18" text-anchor="middle" font-family="sans-serif">' + esc(label) + '</text></svg></div>';
    }
    function run(kind) {
      btns.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-x') === kind ? 'true' : 'false'); });
      var t = last || { addr: input.value || C.shop.label, lat: C.shop.lat, lng: C.shop.lng };
      if (kind === 'time') {
        var st = stateOf(t.addr), tz = TZ[st] || 'America/Chicago', now;
        try { now = new Date().toLocaleTimeString('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }); } catch (e) { now = ''; }
        xOut.innerHTML = '<b>' + esc(now) + '</b> where the caller is (' + esc(st) + '). Callbacks and texts follow the caller’s local hours.';
        return;
      }
      if (kind === 'near') {
        if (server.live && t.live) {
          xOut.textContent = 'Checking…';
          fetch(C.api + '?mode=nearest&addr=' + encodeURIComponent(t.addr)).then(function (r) { return r.json(); }).then(function (d) {
            if (!d || !d.ok || !d.rows) { xOut.textContent = 'We could not look that one up. Try a fuller address.'; return; }
            xOut.innerHTML = '<ul>' + d.rows.map(function (r, i) { return '<li' + (i ? '' : ' class="near"') + '><b>' + esc(r.name) + '</b><span>' + esc(r.miles + ' mi · ' + mins(r.minutes)) + '</span></li>'; }).join('') + '</ul><p>Live drive times. The call goes to the closest branch.</p>';
          }).catch(function () { xOut.textContent = 'We could not look that one up. Try again in a moment.'; });
          return;
        }
        if (t.lat == null) { xOut.textContent = 'Tap one of the callers above to see the nearest branch.'; return; }
        var rows = BR.map(function (b) { var m = miles(t, b) * 1.25; return { name: b.name, miles: Math.round(m), minutes: Math.max(5, Math.round(m * 1.3)) }; }).sort(function (a, b) { return a.miles - b.miles; }).slice(0, 3);
        xOut.innerHTML = '<ul>' + rows.map(function (r, i) { return '<li' + (i ? '' : ' class="near"') + '><b>' + esc(r.name) + '</b><span>about ' + esc(r.miles + ' mi · ' + mins(r.minutes)) + '</span></li>'; }).join('') + '</ul><p>Estimated from a straight line. Live drive times turn on at launch.</p>';
        return;
      }
      if (server.live && server.browserKey) {
        xOut.textContent = 'Checking…';
        fetch(C.api + '?mode=street&addr=' + encodeURIComponent(t.addr)).then(function (r) { return r.json(); }).then(function (d) {
          if (!d || !d.ok || !d.pano) { xOut.innerHTML = curbSvg(t.addr) + '<p>No street photo here yet. Your team still gets the verified address.</p>'; return; }
          var u = 'https://maps.googleapis.com/maps/api/streetview?size=640x360&fov=80&location=' + d.lat + ',' + d.lng + '&key=' + encodeURIComponent(server.browserKey);
          xOut.innerHTML = '<img alt="Street view at ' + esc(t.addr) + '" loading="lazy" src="' + esc(u) + '"><p>Curbside at the caller’s address, so your driver knows what to look for.</p>';
        }).catch(function () { xOut.innerHTML = curbSvg(t.addr); });
        return;
      }
      xOut.innerHTML = curbSvg(t.addr) + '<p>Drawn preview. The real 360° street photo turns on at launch.</p>';
    }
    btns.forEach(function (b) { b.addEventListener('click', function () { run(b.getAttribute('data-x')); }); });
  })();
  /* ---- Google map pills (Dec 14 2026): 3D Aerial Drone View · Live Weather & Roof Surge ----
     Markup lives in the page (.gps, data-api = /api/google-pro-suite, data-kit = the attribution kit).
     Nothing loads until a pill is tapped: then one status read and one lookup, the attribution kit,
     and (only with a browser map key) the Maps JS 3D library. The card's full height is drawn on the
     tap itself, and the answer fills it in place, so the layout never moves after the tap.
     No map key: the endpoint answers from its preset, marked "Typical example". The aerial pill then
     shows a drawn still frame, never Google imagery. Every card carries Source: Google Maps (or the
     source the endpoint names) bottom-right, inside the card. Taps fire window 'ava:track' events. */
  (function () {
    var G = box.querySelector('.gps'); if (!G) return;
    var API = G.getAttribute('data-api'), KIT = G.getAttribute('data-kit');
    var pills = [].slice.call(G.querySelectorAll('[data-pill]')), out = G.querySelector('.gps-out');
    var statusP = null, kitP = null, mapsP = null, seq = 0;
    function track(d) { try { window.dispatchEvent(new CustomEvent('ava:track', { detail: d })); } catch (e) {} }
    function getJ(url, ms) {
      var ctl = window.AbortController ? new AbortController() : null, t = ctl ? setTimeout(function () { ctl.abort(); }, ms || 7000) : 0;
      return fetch(url, { credentials: 'omit', signal: ctl ? ctl.signal : undefined }).then(function (r) { clearTimeout(t); if (!r.ok) throw new Error('http'); return r.json(); });
    }
    function status() { if (!statusP) statusP = getJ(API, 4000).catch(function () { return { ok: false, live: false, browserMaps: false }; }); return statusP; }
    function kit() {
      if (window.GoogleAttributionKit) return Promise.resolve(window.GoogleAttributionKit);
      if (!kitP) kitP = new Promise(function (ok) {
        var s = document.createElement('script'); s.src = KIT; s.async = true;
        s.onload = function () { ok(window.GoogleAttributionKit || null); }; s.onerror = function () { ok(null); };
        document.head.appendChild(s);
      });
      return kitP;
    }
    function chip(card, brand) {
      var K = window.GoogleAttributionKit;
      if (K) return K.dataChip(card, { prefix: 'Source:', brand: brand || 'Google Maps' });
      var old = card.querySelector('.gak-chip'); if (old) old.remove();
      var el = document.createElement('div'); el.className = 'gak-chip';
      el.innerHTML = '<span>Source:</span> <span translate="no" class="gak-brand">' + esc(brand || 'Google Maps') + '</span>';
      card.appendChild(el); return el;
    }
    function maps(key) {
      if (window.google && google.maps && google.maps.importLibrary) return google.maps.importLibrary('maps3d');
      if (!mapsP) mapsP = new Promise(function (ok, no) {
        var cb = '__gpsMaps' + Date.now(), t = setTimeout(no, 10000);
        window[cb] = function () { clearTimeout(t); google.maps.importLibrary('maps3d').then(ok, no); };
        var s = document.createElement('script');
        s.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(key) + '&v=beta&libraries=maps3d&loading=async&callback=' + cb;
        s.async = true; s.onerror = function () { clearTimeout(t); no(); }; document.head.appendChild(s);
      });
      mapsP.catch(function () { mapsP = null; });
      return mapsP;
    }
    function isoBox(x, y, w, h, cls) { /* one iso block: left, right, top faces */
      var d = w / 2, e = w / 4;
      return '<polygon class="' + cls + ' l" points="' + [x - d, y, x, y + e, x, y + e - h, x - d, y - h].join(',') + '"/>' +
        '<polygon class="' + cls + ' r" points="' + [x + d, y, x, y + e, x, y + e - h, x + d, y - h].join(',') + '"/>' +
        '<polygon class="' + cls + ' t" points="' + [x, y - e - h, x + d, y - h, x, y + e - h, x - d, y - h].join(',') + '"/>';
    }

    /* Dec 15 2026: the drone pill flies at once, $0 and keyless. Transform-only CSS (60fps on the compositor) tilts,
       zooms and orbits the drawn city; the drone circles on SMIL. Reduced motion keeps the still frame. */
    (function () {
      if (document.getElementById('gfly-css')) return;
      var st = document.createElement('style'); st.id = 'gfly-css';
      st.textContent = '.gps-media{overflow:hidden}.gps-media svg.gfly{display:block;width:100%;height:100%;transform-origin:50% 55%;will-change:transform;animation:gfly 12s cubic-bezier(.45,0,.25,1) infinite}' +
        '@keyframes gfly{0%{transform:perspective(900px) rotateX(0deg) rotateZ(0deg) scale(1)}22%{transform:perspective(900px) rotateX(34deg) rotateZ(-10deg) scale(1.28)}50%{transform:perspective(900px) rotateX(46deg) rotateZ(14deg) scale(1.5)}78%{transform:perspective(900px) rotateX(30deg) rotateZ(-6deg) scale(1.22)}100%{transform:perspective(900px) rotateX(0deg) rotateZ(0deg) scale(1)}}' +
        '.gps-media svg.gfly .gpin circle{animation:gpin 1.6s ease-out infinite;transform-box:fill-box;transform-origin:center}@keyframes gpin{0%{transform:scale(1)}50%{transform:scale(1.6)}100%{transform:scale(1)}}' +
        '@media (prefers-reduced-motion:reduce){.gps-media svg.gfly,.gps-media svg.gfly .gpin circle{animation:none}}';
      document.head.appendChild(st);
    })();
    function stillFrame(label) { /* a drawn flyover still: no photo, no Google imagery */
      var b = '', blocks = [[120, 150, 34, 26], [158, 126, 30, 40], [242, 126, 30, 34], [280, 150, 34, 22], [158, 176, 30, 18], [242, 176, 30, 28], [120, 104, 26, 16], [280, 104, 26, 20], [200, 210, 30, 14]];
      blocks.forEach(function (k) { b += isoBox(k[0], k[1], k[2], k[3], 'gb'); });
      return '<svg class="gfly" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Drawn 3D drone flyover of ' + esc(label) + ', a typical example">' +
        '<rect width="400" height="300" class="gsky"/><polygon class="gground" points="200,62 384,154 200,246 16,154"/>' +
        '<path class="gst" d="M108 98L292 190M108 210L292 118M154 75L338 167M62 167L246 75"/>' + b + isoBox(200, 150, 38, 64, 'gt') +
        '<ellipse class="gorbit" cx="200" cy="140" rx="104" ry="48"/>' +
        '<g class="gdrone"><rect x="-7" y="-4" width="14" height="8"/><path d="M-13 -8h8M5 -8h8M-9 -8v4M9 -8v4"/>' +
        (rm ? '<animateMotion dur="1s" fill="freeze" path="M304 140"/>' : '<animateMotion dur="6s" repeatCount="indefinite" path="M304 140a104 48 0 1 1 -208 0a104 48 0 1 1 208 0"/>') + '</g>' +
        '<g class="gpin" transform="translate(200 72)"><circle r="5"/></g></svg>';
    }
    function where() { /* the caller the box shows right now */
      var p = C.presets[first] || {};
      return last && last.addr ? last : { addr: p.addr || C.shop.label, lat: p.lat != null ? p.lat : C.shop.lat, lng: p.lng != null ? p.lng : C.shop.lng };
    }
    function skeleton(kind, place) {
      out.innerHTML = '<div class="gps-card" data-kind="' + kind + '"><div class="gps-top"><span class="gps-tag"><i></i>Checking…</span><span class="gps-place">' + esc(place) + '</span></div>' +
        '<div class="gps-media' + (kind === 'aerial' ? '' : ' data') + '">' + (kind === 'aerial' ? stillFrame(place) : '<p class="gps-wait">Looking it up…</p>') + '</div><p class="gps-cap">' + (kind === 'aerial' ? '3D drone flyover: tilt, zoom and orbit.' : '') + '</p></div>';
      var card = out.firstChild; chip(card, 'Google Maps'); return card;
    }
    function top(card, j, place) {
      card.querySelector('.gps-top').innerHTML = (j.example ? '<span class="gps-tag"><i></i>Typical example</span>' : '<span class="gps-tag live"><i></i>Live now</span>') +
        '<span class="gps-place">' + esc(place) + '</span>';
    }
    /* the endpoint's own presets, used only if it cannot be reached */
    function fallback(action, t) {
      if (action === 'aerial') return { ok: true, action: 'aerial', example: true, found: false, place: t.addr, attribution: 'Google Maps' };
      return { ok: true, action: 'weather', example: true, source: 'preset', attribution: 'Google Maps', label: t.addr, temperatureF: 24, feelsLikeF: 15,
        conditionText: 'Light snow', snow: true, rain: false, wind: false, windGustMph: 21, alerts: { hail: false, freeze: true, heat: false }, alertTitles: ['Hard freeze warning'] };
    }
    function aerial(card, j, t, st, my) {
      var media = card.querySelector('.gps-media'), cap = card.querySelector('.gps-cap'), place = j.place || t.addr;
      top(card, j, place);
      if (j.video && (j.video.landscape || j.video.portrait)) { /* Google's ready-made aerial video */
        var src = phone ? (j.video.portrait || j.video.landscape) : (j.video.landscape || j.video.portrait);
        var poster = phone ? (j.video.posterPortrait || j.video.posterLandscape) : (j.video.posterLandscape || j.video.posterPortrait);
        var v = document.createElement('video');
        v.className = 'gps-media'; v.muted = true; v.loop = true; v.controls = true; v.playsInline = true;
        v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.setAttribute('preload', 'metadata');
        if (poster) v.poster = poster; v.src = src;
        v.addEventListener('playing', function once() { v.removeEventListener('playing', once); track({ event: 'aerial_drone_play', pill: 'aerial_drone_view' }); });
        media.replaceWith(v); cap.remove();
        var K = window.GoogleAttributionKit;
        if (K) K.aerialCaption(v, place);
        else { var p = document.createElement('p'); p.className = 'gak-aerial'; p.innerHTML = 'Photorealistic aerial view of ' + esc(place) + ' provided by <span translate="no">Google Maps</span>.'; v.insertAdjacentElement('afterend', p); }
        chip(card, j.attribution);
        if (!rm) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); }
        return;
      }
      if (st.browserMaps && st.browserKey && t.lat != null) { /* no video: Google's 3D map, orbiting the place */
        media.innerHTML = '<p class="gps-wait">Loading the 3D view…</p>';
        cap.textContent = '3D view of ' + place + '. Drag to look around.';
        chip(card, 'Google Maps');
        maps(st.browserKey).then(function (L) {
          if (my !== seq) return;
          var cam = { center: { lat: t.lat, lng: t.lng, altitude: 0 }, range: 900, tilt: 67, heading: 0 };
          var m = new L.Map3DElement(Object.assign({ mode: 'HYBRID' }, cam));
          try { m.setAttribute('gesture-handling', 'COOPERATIVE'); m.setAttribute('max-memory-megabytes', phone ? '256' : '512'); if (phone) m.setAttribute('quality-mode', 'PERFORMANCE'); } catch (e) {}
          media.innerHTML = ''; media.appendChild(m);
          var went = false;
          function go() { if (went || rm || my !== seq) return; went = true; try { m.flyCameraAround({ camera: cam, durationMillis: 16000, rounds: 1 }); track({ event: 'aerial_drone_play', pill: 'aerial_drone_view' }); } catch (e) {} }
          m.addEventListener('gmp-steadychange', function (e) { if (e && e.isSteady) go(); });
          setTimeout(go, 4000);
        }).catch(function () { if (my !== seq) return; media.innerHTML = stillFrame(place); cap.textContent = 'Drawn view of ' + place + '.'; var gc2 = card.querySelector('.gak-chip'); if (gc2) gc2.remove(); });
        return;
      }
      if (!media.querySelector('svg.gfly')) media.innerHTML = stillFrame(place);
      cap.textContent = j.example ? 'Drawn flyover, a typical example. Real aerial video plays here for places Google has filmed.'
        : 'Drawn view. A real aerial video plays here for any address Google has filmed.';
      var gc = card.querySelector('.gak-chip, .gps-src'); if (gc) gc.remove();
    }
    function weather(card, j, t) {
      var label = j.label || t.addr, a = j.alerts || {}, why = [];
      if (a.hail) why.push('hail'); if (j.wind) why.push('high wind'); if (a.freeze) why.push('hard freeze'); if (j.snow) why.push('snow'); if (a.heat) why.push('heat');
      top(card, j, label);
      var titles = (j.alertTitles || []).slice(0, 2).join(' · ');
      card.querySelector('.gps-media').innerHTML = '<div class="gps-wx"><b class="gps-temp">' + esc(j.temperatureF) + '°F</b><span><b>' + esc(j.conditionText || '') + '</b>Feels like ' + esc(j.feelsLikeF) + '°F · Gusts ' + esc(j.windGustMph) + ' mph</span></div>' +
        '<p class="gps-al">' + (titles ? 'Active now: ' + esc(titles) : 'No weather warnings right now.') + '</p>' +
        (why.length ? '<p class="gps-surge on"><b>Roof surge watch: on</b> · ' + esc(why.join(', ')) + '. Roof and furnace calls come in a rush. AVA answers the extra calls at the same time.</p>'
          : '<p class="gps-surge"><b>Roof surge watch: calm</b>. When hail, wind or a hard freeze hits, AVA answers the rush of roof and furnace calls at the same time.</p>');
      card.querySelector('.gps-cap').textContent = j.example ? 'Live readings fill in for the caller’s own town.' : 'Weather right now near ' + label + '.';
      chip(card, j.attribution);
    }
    function tap(b) {
      var name = b.getAttribute('data-pill'), action = name === 'weather_surge' ? 'weather' : 'aerial', my = ++seq, t = where();
      var wx = t.lat != null ? t : { addr: C.shop.label, lat: C.shop.lat, lng: C.shop.lng }; /* a typed address has no point yet: use the shop's town */
      track({ event: 'google_map_3d_twist', pill: name });
      pills.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      var q = action === 'aerial' ? '?action=aerial_drone_view&address=' + encodeURIComponent(t.addr)
        : '?action=weather_surge&lat=' + wx.lat + '&lng=' + wx.lng + '&label=' + encodeURIComponent(wx.addr);
      if (action === 'weather') t = wx;
      var card = skeleton(action, t.addr);
      Promise.all([status(), getJ(API + q, 8000).catch(function () { return fallback(action, t); }), kit()]).then(function (r) {
        if (my !== seq) return;
        var j = r[1] && r[1].ok ? r[1] : fallback(action, t);
        if (action === 'aerial') aerial(card, j, t, r[0] || {}, my); else weather(card, j, t);
      });
    }
    pills.forEach(function (b) { b.addEventListener('click', function () { tap(b); }); });
  })();
})();
