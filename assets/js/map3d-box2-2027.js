/* map3d-box2-2027.js · PREVIEW ONLY (Dec 13 2026): 4.8 s three-stage camera (1.2 s pull-out, 2.0 s route glide, 1.6 s zoom-in + 360° orbit), 350 ms center-scroll first.
   Copy of map3d-box2.js · Box #2, the live address and service-area check. Plain vanilla JS.
   $0 by default: with no map key the box runs on the built-in presets and the isometric
   SVG city already in the page (it paints with the page, no network).
   With a restricted browser key (handed out by /api/maps-quote?config=1, never printed in
   the page) the Google 3D map loads lazily, only when the box is near the screen or tapped:
   <gmp-map-3d>, cooperative gestures so a thumb scroll never gets trapped, a 256 MB memory
   cap on phones, flyCameraTo on every pick and a short flyCameraAround settle.
   Typed lookups go through /api/maps-quote (15 an hour per visitor, server side). */
(function () {
  'use strict';
  var box = document.getElementById('livecheck'), cfgEl = document.getElementById('lq-data');
  if (!box || !cfgEl) return;
  var C = JSON.parse(cfgEl.textContent);
  (function () {
    if (document.getElementById('t27-orbit-css')) return;
    var st = document.createElement('style'); st.id = 't27-orbit-css';
    st.textContent = '.t27 .stage{overflow:hidden}.t27 svg.iso{transform-origin:50% 44%}' +
      '.t27 svg.iso.t27-orbit{animation:t27orbit 1.6s cubic-bezier(.45,.05,.35,1) both}' +
      '@keyframes t27orbit{0%{transform:perspective(900px) rotateX(0) rotateZ(0) scale(1)}25%{transform:perspective(900px) rotateX(26deg) rotateZ(90deg) scale(1.28)}75%{transform:perspective(900px) rotateX(26deg) rotateZ(270deg) scale(1.28)}100%{transform:perspective(900px) rotateX(0) rotateZ(360deg) scale(1)}}' +
      '@media (prefers-reduced-motion:reduce){.t27 svg.iso.t27-orbit{animation:none}}';
    document.head.appendChild(st);
  })();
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
    src.textContent = d.live ? 'Live lookup: real miles and drive time.' : 'Miles and minutes rounded, from ' + C.shop.label + ', ' + C.radius + '-mile service area.';
  }

  /* ---- $0 isometric camera: pan and zoom the drawn city toward the pick ---- */
  var seq = 0;
  function isoStage(p, my) {
    var svg = stage.querySelector('svg.iso'); if (!svg || !cam) return;
    var hx = (p.hx != null ? p.hx : C.shop.x), hy = (p.hy != null ? p.hy : C.shop.y);
    var r = document.getElementById('route-' + p.id), pin = document.getElementById('pin-' + p.id);
    [].forEach.call(box.querySelectorAll('.route,.pin:not(.home)'), function (e) { e.classList.remove('on'); e.style.transition = ''; });
    svg.classList.remove('t27-orbit');
    /* stage 1 · 1.2 s high-altitude pull-out: the whole metro in view */
    cam.style.transition = 'transform 1.2s cubic-bezier(.4,0,.2,1)';
    cam.style.transform = 'translate(' + (VB.w * 0.11).toFixed(1) + 'px,' + (VB.h * 0.1).toFixed(1) + 'px) scale(0.78)';
    setTimeout(function () {
      if (my !== seq) return;
      /* stage 2 · 2.0 s progressive route glide, camera drifts to the midpoint */
      var mx = (hx + p.x) / 2, mY = (hy + p.y) / 2;
      cam.style.transition = 'transform 2s cubic-bezier(.45,.05,.35,1)';
      cam.style.transform = 'translate(' + (VB.w / 2 - 1.05 * mx).toFixed(1) + 'px,' + (VB.h * 0.46 - 1.05 * mY).toFixed(1) + 'px) scale(1.05)';
      if (r) { r.style.transition = 'stroke-dashoffset 2s linear 0s'; void r.getBoundingClientRect(); r.classList.add('on'); }
      setTimeout(function () {
        if (my !== seq) return;
        /* stage 3 · 1.6 s zoom-in on the destination + one 360° orbit */
        if (pin) { pin.style.transition = 'opacity .25s ease'; pin.classList.add('on'); }
        cam.style.transition = 'transform 1.6s cubic-bezier(.3,.05,.2,1)';
        cam.style.transform = 'translate(' + (VB.w / 2 - 1.9 * p.x).toFixed(1) + 'px,' + (VB.h * 0.44 - 1.9 * p.y).toFixed(1) + 'px) scale(1.9)';
        void svg.getBoundingClientRect(); svg.classList.add('t27-orbit');
      }, 2000);
    }, 1200);
  }
  function isoFly(p) {
    if (!cam) return;
    if (!rm && p._chor) { isoStage(p, p._chor); return; }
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
    var my = t._chor || ++seq, home = { lat: C.shop.lat, lng: C.shop.lng };
    var mi = miles(home, t), meters = Math.max(8000, mi * 1609);
    var mid = { lat: (home.lat + t.lat) / 2, lng: (home.lng + t.lng) / 2 };
    var line = path && path.length > 1 ? path : (function () { var a = []; for (var i = 0; i <= 48; i++) a.push({ lat: home.lat + (t.lat - home.lat) * i / 48, lng: home.lng + (t.lng - home.lng) * i / 48 }); return a; })();
    function after(fn) { var once = function () { map3d.removeEventListener('gmp-animationend', once); if (my === seq) fn(); }; map3d.addEventListener('gmp-animationend', once); }
    /* stage 1 · 1.2 s high-altitude pull-out over the whole route */
    after(function () {
      /* stage 2 · 2.0 s: the route line draws itself while the camera glides toward the caller */
      var pl = null;
      try { if (lib.Polyline3DElement) { pl = new lib.Polyline3DElement({ altitudeMode: 'RELATIVE_TO_GROUND', strokeColor: C.acc, strokeWidth: 8, drawsOccludedSegments: true }); map3d.appendChild(pl); overlays.push(pl); } } catch (e) {}
      var t0 = performance.now();
      (function grow(now) {
        if (my !== seq || !pl) return;
        var k = Math.min(1, (now - t0) / 2000), n = Math.max(2, Math.ceil(line.length * k));
        try { pl.coordinates = line.slice(0, n).map(function (c) { return { lat: c.lat, lng: c.lng, altitude: 4 }; }); } catch (e) {}
        if (k < 1) requestAnimationFrame(grow);
      })(t0);
      after(function () {
        /* stage 3 · 1.6 s: zoom in on the caller, then one full 360° orbit */
        path = null; dress();
        after(function () { try { map3d.flyCameraAround({ camera: end, durationMillis: 1100, rounds: 1 }); } catch (e) {} });
        map3d.flyCameraTo({ endCamera: end, durationMillis: 500 });
      });
      map3d.flyCameraTo({ endCamera: { center: { lat: t.lat, lng: t.lng, altitude: 45 }, range: Math.max(4000, meters * 0.55), tilt: 52, heading: (end.heading || 28) - 20 }, durationMillis: 2000 });
    });
    map3d.flyCameraTo({ endCamera: { center: { lat: mid.lat, lng: mid.lng, altitude: 0 }, range: meters * 2.6, tilt: 30, heading: (end.heading || 28) - 45 }, durationMillis: 1200 });
  }

  /* ---- picks ---- */
  function pick(id, user) {
    var p = C.presets[id]; if (!p) return; p.id = id; p._chor = user ? ++seq : 0; last = { addr: p.addr, lat: p.lat, lng: p.lng, live: false };
    chips.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-id') === id ? 'true' : 'false'); });
    input.value = p.addr;
    show({ verified: true, miles: p.miles, minutes: p.minutes, inside: p.miles <= C.radius, branch: p.branch, transfer: p.transfer, live: false });
    isoFly(p);
    if (server.browserKey) boot(function () { fly3d({ lat: p.lat, lng: p.lng, label: p.addr, _chor: p._chor }, null); });
  }
  function tap(id) {
    if (rm) { pick(id, false); return; }
    var st = box.querySelector('.stage') || box, r = st.getBoundingClientRect();
    if (Math.abs(r.top + r.height / 2 - innerHeight / 2) < 40) { pick(id, true); return; } /* already centered */
    try { st.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
    setTimeout(function () { pick(id, true); }, 350);
  }
  chips.forEach(function (b) { b.addEventListener('click', function () { tap(b.getAttribute('data-id')); }); });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = input.value.trim(), hit = null;
    Object.keys(C.presets).forEach(function (k) { if (C.presets[k].addr.toLowerCase() === v.toLowerCase()) hit = k; });
    if (hit) { tap(hit); return; }
    if (!v) return;
    chips.forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
    if (!server.live) { src.textContent = 'Tap one of the places above to see the check run.'; return; }
    src.textContent = 'Checking…';
    fetch(C.api + '?mode=zone&addr=' + encodeURIComponent(v)).then(function (x) { return x.json(); }).then(function (d) {
      if (!d || !d.ok) { src.textContent = d && d.reason === 'rate' ? 'That is a lot of checks for one hour. Try again later.' : 'We could not look that one up. Try a fuller address.'; return; }
      show(d); last = { addr: d.formatted || v, lat: null, lng: null, live: true }; if (xOut) xOut.textContent = '';
      var path = d.polyline ? decode(d.polyline) : null;
      if (path && path.length && server.browserKey) boot(function () { var last = path[path.length - 1]; fly3d({ lat: last.lat, lng: last.lng, label: d.formatted || v, _chor: ++seq }, path); });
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
        xOut.innerHTML = '<ul>' + rows.map(function (r, i) { return '<li' + (i ? '' : ' class="near"') + '><b>' + esc(r.name) + '</b><span>about ' + esc(r.miles + ' mi · ' + mins(r.minutes)) + '</span></li>'; }).join('') + '</ul><p>Estimated from a straight line.</p>';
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
      xOut.innerHTML = curbSvg(t.addr) + '<p>Drawn view of the pickup street.</p>';
    }
    btns.forEach(function (b) { b.addEventListener('click', function () { run(b.getAttribute('data-x')); }); });
  })();
})();
