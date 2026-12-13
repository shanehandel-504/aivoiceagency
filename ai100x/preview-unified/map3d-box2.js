/* map3d-box2.js · Box #2, the live address and service-area check. Plain vanilla JS.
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
  var rm = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
  var phone = window.matchMedia && matchMedia('(max-width:767px)').matches;
  var stage = box.querySelector('.stage'), cam = box.querySelector('.cam'), mount = box.querySelector('.mount');
  var badge = box.querySelector('.badge'), src = box.querySelector('.src');
  var chips = [].slice.call(box.querySelectorAll('.presets .chip'));
  var form = box.querySelector('form'), input = form.querySelector('input');
  var server = { live: false }, map3d = null, lib = null, booting = false, overlays = [];
  var VB = { w: 800, h: 480 };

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
    var p = C.presets[id]; if (!p) return; p.id = id;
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
      show(d);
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
})();
