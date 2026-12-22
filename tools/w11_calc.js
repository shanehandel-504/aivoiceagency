/* w11_calc.js · the shared page script for the three Worker 11 owner calculators (Dec 14 2026).
   Inlined into each page by tools/seo_tools_w11.py (aivoiceagency + ai100x) and
   tools/seo_tools_w11_aic.py (aichauffeur, same file copied there). Vanilla JS, no packages.
   - Data comes from /api/google-pro-suite (weather, routes, aerial, speed). With no key the endpoint answers
     from presets marked example:true. If the endpoint cannot be reached at all, the same presets below answer,
     marked the same way, so the calculator always works at $0.
   - The money and call math only multiplies the visitor's own numbers.
   - Every box that shows endpoint data gets "Source: <brand>" bottom-right in the same box
     (window.GoogleAttributionKit when loaded, the same markup inline when not).
   - Lane 4 listens for: ava:track {event:'book_whale_tier_click', tier} and {event:'call_live_tap'}. */
(function () {
  'use strict';
  var C = JSON.parse(document.getElementById('w11-cfg').textContent);
  var $ = function (s, p) { return (p || document).querySelector(s); };
  var $$ = function (s, p) { return [].slice.call((p || document).querySelectorAll(s)); };
  function track(d) { try { window.dispatchEvent(new CustomEvent('ava:track', { detail: d })); } catch (e) {} }
  function val(id) { var el = document.getElementById(id); if (!el) return NaN; var v = parseFloat(String(el.value).replace(/[^0-9.]/g, '')); return isFinite(v) ? v : NaN; }
  function n0(v) { return isFinite(v) ? Math.round(v).toLocaleString('en-US') : '—'; }
  function n1(v) { return isFinite(v) ? (Math.round(v * 10) / 10).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '—'; }
  function usd(v) { return isFinite(v) ? '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function set(k, t) { $$('[data-o="' + k + '"]').forEach(function (el) { el.textContent = t; }); }

  /* ---- big-buyer tag on every booking link that carries data-whale ---- */
  var tier = 'whale-2-4';
  function setTier(n) {
    tier = isFinite(n) && n >= 5 ? 'whale-5plus' : 'whale-2-4';
    $$('a[data-whale]').forEach(function (a) { a.setAttribute('href', C.book + '&utm_term=' + tier); });
  }
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a') : null; if (!a) return;
    if (a.hasAttribute('data-whale')) track({ event: 'book_whale_tier_click', tier: tier });
    else if (/^tel:/.test(a.getAttribute('href') || '')) track({ event: 'call_live_tap' });
  }, true);

  /* ---- Source chip, bottom-right, inside the same box as the data ---- */
  function chip(box, brand) {
    if (!box) return;
    var K = window.GoogleAttributionKit;
    if (K && K.dataChip) { K.dataChip(box, { prefix: 'Source:', brand: brand || 'Google Maps' }); return; }
    var old = box.querySelector(':scope > .gak-chip'); if (old) old.remove();
    var el = document.createElement('div'); el.className = 'gak-chip';
    el.style.cssText = 'display:flex;justify-content:flex-end;align-items:center;gap:6px;font-size:12px;line-height:1.4;opacity:.86;margin-top:8px;white-space:nowrap';
    var p = document.createElement('span'); p.textContent = 'Source:';
    var b = document.createElement('span'); b.setAttribute('translate', 'no'); b.className = 'gak-brand'; b.style.cssText = 'font-weight:600;white-space:nowrap'; b.textContent = brand || 'Google Maps';
    el.appendChild(p); el.appendChild(b); box.appendChild(el);
  }
  function aerialCaption(video, place) {
    var K = window.GoogleAttributionKit;
    if (K && K.aerialCaption) return K.aerialCaption(video, place);
    var p = document.createElement('p'); p.className = 'gak-aerial'; p.style.cssText = 'font-size:12px;line-height:1.4;opacity:.86;margin:6px 0 0';
    p.appendChild(document.createTextNode('Photorealistic aerial view of ' + place + ' provided by '));
    var b = document.createElement('span'); b.setAttribute('translate', 'no'); b.style.cssText = 'font-weight:600;white-space:nowrap'; b.textContent = 'Google Maps';
    p.appendChild(b); p.appendChild(document.createTextNode('.')); video.insertAdjacentElement('afterend', p); return p;
  }

  /* ---- presets: the same numbers /api/google-pro-suite answers with when it has no key ---- */
  var METROS = { milwaukee: ['Milwaukee, WI', true], madison: ['Madison, WI', true], 'green-bay': ['Green Bay, WI', true], chicago: ['Chicago, IL', true], phoenix: ['Phoenix-Scottsdale, AZ', false] };
  var ROUTES = {
    phoenix: { garage: 'Scottsdale fleet garage', pickup: 'Phoenix airport, Terminal 4', drop: 'North Scottsdale resort', legs: [[17.4, 24], [31.2, 38], [11.8, 17]], rush: 9, tolls: 0 },
    chicago: { garage: 'Elk Grove Village fleet garage', pickup: "O'Hare airport, Terminal 1", drop: 'Downtown Chicago hotel', legs: [[6.2, 13], [17.9, 41], [22.6, 37]], rush: 19, tolls: 4.1 },
    milwaukee: { garage: 'Milwaukee fleet garage', pickup: 'Milwaukee airport', drop: 'Lake Geneva resort', legs: [[8.3, 14], [51.7, 58], [47.9, 55]], rush: 7, tolls: 0 }
  };
  function local(body) {
    if (body.action === 'weather') {
      var m = METROS[body.metro] || METROS.milwaukee, cold = m[1];
      return { ok: true, action: 'weather', example: true, attribution: 'Google Maps', label: m[0], temperatureF: cold ? 24 : 71, feelsLikeF: cold ? 15 : 71,
        conditionText: cold ? 'Light snow' : 'Clear', rain: false, snow: cold, wind: false, windGustMph: cold ? 21 : 6,
        alerts: { hail: false, freeze: cold, heat: false }, alertTitles: cold ? ['Hard freeze warning'] : [] };
    }
    if (body.action === 'routes') {
      var r = ROUTES[body.preset] || ROUTES.phoenix, L = r.legs.map(function (x) { return { miles: x[0], minutes: x[1] }; });
      return { ok: true, action: 'routes', example: true, attribution: 'Google Maps', garage: r.garage, pickup: r.pickup, drop: r.drop,
        legs: { outboundDeadhead: L[0], loadedTrip: L[1], returnDeadhead: L[2] }, rushBufferMinutes: r.rush, tollsUsd: r.tolls, tollsKnown: true };
    }
    if (body.action === 'aerial') return { ok: true, action: 'aerial', example: true, attribution: 'Google Maps', place: body.address || 'a downtown hotel', found: false, video: null };
    if (body.action === 'speed') return { ok: true, action: 'speed', example: true, attribution: 'Google PageSpeed Insights', site: body.url || 'https://example-shop.com',
      performanceScore: 54, seoScore: 83, labLcpMs: 5200, fieldLcpMs: 3900, fieldInpMs: 240, fieldCls: 0.08, verdict: 'needs work' };
    return null;
  }
  function api(body) {
    return new Promise(function (res) {
      var done = false;
      function fin(j) { if (done) return; done = true; res(j && j.ok ? j : local(body)); }
      setTimeout(function () { fin(null); }, 9000);
      try {
        fetch(C.api, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
          .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(fin);
      } catch (e) { fin(null); }
    });
  }
  function busy(box, on) { if (box) box.setAttribute('aria-busy', on ? 'true' : 'false'); }
  function press(group, btn) { $$('[data-preset]', group).forEach(function (b) { b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); }); }
  var EX = '<p class="w-ex">Typical example</p>';

  /* ================= storm call-surge (aivoiceagency.ai) ================= */
  function storm() {
    var wx = $('#w-wx'), form = $('#w-city');
    function key(t) {
      t = String(t || '').toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
      if (!t) return '';
      if (/green ?bay/.test(t)) return 'green-bay';
      if (/milwaukee|wauwatosa|west allis|brookfield/.test(t)) return 'milwaukee';
      if (/madison/.test(t)) return 'madison';
      if (/chicago/.test(t)) return 'chicago';
      if (/phoenix|scottsdale|tempe|mesa/.test(t)) return 'phoenix';
      return '';
    }
    function show(j) {
      var a = j.alertTitles && j.alertTitles.length ? j.alertTitles : [];
      wx.innerHTML = (j.example ? EX : '') +
        '<p class="w-k">Weather right now · ' + esc(j.label) + '</p>' +
        '<p class="w-big">' + esc(j.temperatureF) + '°F</p>' +
        '<dl class="w-dl"><div><dt>Feels like</dt><dd>' + esc(j.feelsLikeF) + '°F</dd></div>' +
        '<div><dt>Sky</dt><dd>' + esc(j.conditionText) + '</dd></div>' +
        '<div><dt>Wind gusts</dt><dd>' + esc(j.windGustMph) + ' mph</dd></div>' +
        '<div><dt>Rain</dt><dd>' + (j.rain ? 'Yes' : 'No') + '</dd></div>' +
        '<div><dt>Snow</dt><dd>' + (j.snow ? 'Yes' : 'No') + '</dd></div>' +
        '<div><dt>Active weather alerts</dt><dd>' + (a.length ? esc(a.join(' · ')) : 'None right now') + '</dd></div></dl>';
      chip(wx, j.attribution || 'Google Maps');
      busy(wx, false);
    }
    function go(k, btn) {
      press(form, btn); busy(wx, true);
      api({ action: 'weather', metro: k }).then(show);
    }
    $$('[data-preset]', form).forEach(function (b) { b.addEventListener('click', function () { $('#w-city-in').value = b.textContent; go(b.getAttribute('data-preset'), b); }); });
    form.addEventListener('submit', function (e) {
      e.preventDefault(); var k = key($('#w-city-in').value), msg = $('#w-city-msg');
      if (!k) { msg.textContent = 'Tap the city nearest you below to see its weather.'; return; }
      msg.textContent = ''; go(k, $('[data-preset="' + k + '"]', form));
    });
    function calc() {
      var N = val('s-calls'), P = val('s-people'), M = val('s-surge'), L = val('s-mins'), loc = val('s-loc');
      setTier(loc);
      var ok = N > 0 && P >= 0 && M > 0 && L > 0;
      var rush = ok ? N * M * 2 : NaN, once = ok ? Math.ceil(N * M * L / 60) : NaN;
      var can = ok ? Math.floor(P * (60 / L) * 2) : NaN, miss = ok ? Math.max(0, rush - can) : NaN;
      set('rush', n0(rush)); set('once', n0(once)); set('people', isFinite(P) ? n0(P) : '—'); set('can', n0(can)); set('miss', n0(miss));
      var t = !ok ? 'Fill in every box to see your numbers.' : miss > 0 ? 'About ' + n0(miss) + ' calls in that 2-hour rush could go to voicemail or a busy signal.' : 'Your team can keep up with the rush you typed in.';
      set('verdict', t);
      var max = Math.max(once || 0, P || 0, 1);
      var a = $('[data-bar="once"]'), b = $('[data-bar="people"]');
      if (a) a.style.width = (ok ? Math.min(100, once / max * 100) : 0) + '%';
      if (b) b.style.width = (ok ? Math.min(100, P / max * 100) : 0) + '%';
    }
    $$('#w-calc input').forEach(function (i) { i.addEventListener('input', calc); });
    calc();
    $('#w-city-in').value = 'Milwaukee'; go('milwaukee', $('[data-preset="milwaukee"]', form));
  }

  /* ================= limo toll + deadhead quote (aichauffeur.ai) ================= */
  function limo() {
    var form = $('#w-route'), out = $('#w-legs'), last = null;
    function quote() {
      setTier(val('q-loc'));
      if (!last) return;
      var lg = last.legs, out1 = lg.outboundDeadhead, ld = lg.loadedTrip, bk = lg.returnDeadhead;
      var tollsOn = $('#q-tolls').checked;
      var rush = Number(last.rushBufferMinutes || 0);
      var tripMin = ld.minutes + rush, g2gMin = out1.minutes + ld.minutes + bk.minutes + rush;
      var tripMi = ld.miles, g2gMi = out1.miles + ld.miles + bk.miles, dhMi = out1.miles + bk.miles, dhMin = out1.minutes + bk.minutes;
      set('loaded', n1(tripMi) + ' mi'); set('drive', n0(tripMin) + ' min');
      set('dh-out', n1(out1.miles) + ' mi · ' + n0(out1.minutes) + ' min'); set('dh-back', n1(bk.miles) + ' mi · ' + n0(bk.minutes) + ' min');
      set('dh', n1(dhMi) + ' mi · ' + n0(dhMin) + ' min'); set('rushmin', '+' + n0(rush) + ' min');
      /* the toll is a passenger-car estimate: it shows on its own line and never goes into a quote */
      set('tolls', !tollsOn ? 'Hidden' : last.tollsKnown === false ? 'Not listed' : usd(Number(last.tollsUsd || 0)));
      var mode = ($('input[name="q-mode"]:checked') || {}).value || 'hour', rate = val('q-rate');
      var lab = mode === 'hour' ? 'hourly' : 'per-mile';
      $$('[data-rate-lab]').forEach(function (el) { el.textContent = mode === 'hour' ? 'Your hourly rate ($)' : 'Your per-mile rate ($)'; });
      var a = NaN, b = NaN;
      if (rate > 0) {
        if (mode === 'hour') { a = rate * tripMin / 60; b = rate * g2gMin / 60; }
        else { a = rate * tripMi; b = rate * g2gMi; }
      }
      set('q-trip', usd(a)); set('q-g2g', usd(b)); set('q-gap', isFinite(a) ? usd(b - a) : '—');
      set('q-how', rate > 0 ? 'Your ' + lab + ' rate × ' + (mode === 'hour' ? 'drive time' : 'miles') + '.' + (tollsOn ? ' Tolls have their own line.' : '') : 'Type your rate to see your quote.');
    }
    function show(j) {
      last = j; var lg = j.legs;
      out.innerHTML = (j.example ? EX : '') + '<p class="w-k">Route · garage to pickup to drop to garage</p>' +
        '<ol class="w-route"><li><b>' + esc(j.garage) + '</b><span>Garage</span></li><li><b>' + esc(j.pickup) + '</b><span>Pickup</span></li><li><b>' + esc(j.drop) + '</b><span>Drop</span></li><li><b>' + esc(j.garage) + '</b><span>Back to the garage</span></li></ol>' +
        '<dl class="w-dl"><div><dt>Loaded passenger miles</dt><dd data-o="loaded"></dd></div><div><dt>Drive time with the rush-hour buffer</dt><dd data-o="drive"></dd></div>' +
        '<div><dt>Rush-hour buffer</dt><dd data-o="rushmin"></dd></div><div><dt>Unpaid outbound deadhead</dt><dd data-o="dh-out"></dd></div>' +
        '<div><dt>Unpaid return deadhead</dt><dd data-o="dh-back"></dd></div><div><dt>Total garage-to-garage deadhead</dt><dd data-o="dh"></dd></div>' +
        '<div><dt>Tolls, car-rate estimate</dt><dd data-o="tolls"></dd></div></dl>';
      chip(out, j.attribution || 'Google Maps');
      busy(out, false); quote(); chip($('#w-quote'), j.attribution || 'Google Maps');
      aerial(j.pickup);
    }
    function run(body, btn) { press(form, btn); busy(out, true); api(body).then(show); }
    $$('[data-preset]', form).forEach(function (b) {
      b.addEventListener('click', function () {
        var r = ROUTES[b.getAttribute('data-preset')];
        $('#r-garage').value = r.garage; $('#r-pickup').value = r.pickup; $('#r-drop').value = r.drop;
        run({ action: 'routes', preset: b.getAttribute('data-preset') }, b);
      });
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var g = $('#r-garage').value.trim(), p = $('#r-pickup').value.trim(), d = $('#r-drop').value.trim(), msg = $('#w-route-msg');
      if (!g || !p || !d) { msg.textContent = 'Fill in the garage, the pickup and the drop, or tap a city above.'; return; }
      msg.textContent = ''; run({ action: 'routes', garage: g, pickup: p, drop: d }, null);
    });
    $$('#w-quote-in input').forEach(function (i) { i.addEventListener('input', quote); i.addEventListener('change', quote); });
    var av = $('#w-aerial');
    function aerial(place) {
      busy(av, true);
      api({ action: 'aerial', address: place }).then(function (j) {
        var v = j.video;
        if (j.found && v && (v.landscape || v.portrait)) {
          var tall = window.matchMedia && matchMedia('(max-width:767px)').matches;
          av.innerHTML = '<p class="w-k">3D aerial flyover · ' + esc(j.place) + '</p>';
          var vid = document.createElement('video');
          vid.muted = true; vid.loop = true; vid.playsInline = true; vid.setAttribute('playsinline', ''); vid.controls = true; vid.preload = 'metadata';
          vid.poster = (tall ? v.posterPortrait : v.posterLandscape) || '';
          vid.src = (tall ? v.portrait : v.landscape) || v.landscape || v.portrait;
          vid.className = 'w-vid'; av.appendChild(vid); aerialCaption(vid, j.place);
          chip(av, 'Google Maps');
        } else {
          av.innerHTML = EX + '<p class="w-k">3D aerial flyover · ' + esc(j.place) + '</p>' +
            '<div class="w-sky" role="img" aria-label="Drawing of a pickup seen from above"><svg viewBox="0 0 320 150" aria-hidden="true"><path d="M0 120 L320 70" /><path d="M0 140 L320 92" /><rect x="138" y="40" width="70" height="34" /><rect x="214" y="28" width="38" height="46" /><path d="M40 30 h60 M70 18 v24" /></svg></div>' +
            '<p class="w-note">The aerial flyover of the pickup plays in this box when one is ready for the address.</p>';
        }
        busy(av, false);
      });
    }
    run({ action: 'routes', preset: 'chicago' }, $('[data-preset="chicago"]', form));
    $('#r-garage').value = ROUTES.chicago.garage; $('#r-pickup').value = ROUTES.chicago.pickup; $('#r-drop').value = ROUTES.chicago.drop;
  }

  /* ================= site speed + phone leak (ai100x.ai) ================= */
  function leak() {
    var form = $('#w-site'), box = $('#w-speed');
    function sec(ms) { return isFinite(ms) && ms !== null ? (Math.round(ms / 100) / 10).toLocaleString('en-US', { minimumFractionDigits: 1 }) + ' seconds' : 'Not enough visits to measure'; }
    function word(ms, good, ok) { return !isFinite(ms) || ms === null ? '' : ms <= good ? 'Fast' : ms <= ok ? 'Needs work' : 'Slow'; }
    function show(j) {
      var lcp = j.fieldLcpMs != null ? j.fieldLcpMs : j.labLcpMs, inp = j.fieldInpMs;
      box.innerHTML = (j.example ? EX : '') + '<p class="w-k">Phone speed · ' + esc(String(j.site || '').replace(/^https?:\/\//, '')) + '</p>' +
        '<p class="w-big">' + esc(sec(lcp)) + '</p><p class="w-sub">until the biggest picture or headline shows on a phone (LCP) · ' + esc(word(lcp, 2500, 4000)) + '</p>' +
        '<dl class="w-dl"><div><dt>Reacts to a tap in (INP)</dt><dd>' + (inp != null && isFinite(inp) ? n0(inp) + ' milliseconds · ' + word(inp, 200, 500) : 'Not enough visits to measure') + '</dd></div>' +
        '<div><dt>Page jumps while loading (CLS)</dt><dd>' + (j.fieldCls != null ? esc(j.fieldCls) : '—') + '</dd></div>' +
        '<div><dt>Phone speed score</dt><dd>' + (j.performanceScore != null ? esc(j.performanceScore) + ' of 100' : '—') + '</dd></div>' +
        '<div><dt>Search basics score</dt><dd>' + (j.seoScore != null ? esc(j.seoScore) + ' of 100' : '—') + '</dd></div></dl>';
      chip(box, j.attribution || 'Google PageSpeed Insights'); busy(box, false);
    }
    function go(url, btn) { press(form, btn); busy(box, true); api({ action: 'speed', url: url }).then(show); }
    form.addEventListener('submit', function (e) {
      e.preventDefault(); var u = $('#w-site-in').value.trim(), msg = $('#w-site-msg');
      if (!/\.[a-z]{2,}/i.test(u)) { msg.textContent = 'Type your website, like yourshop.com.'; return; }
      msg.textContent = ''; go(u, null);
    });
    $$('[data-preset]', form).forEach(function (b) { b.addEventListener('click', function () { go('', b); }); });
    function calc() {
      setTier(val('l-loc'));
      var leads = val('l-leads'), calls = val('l-calls'), mc = val('l-miss'), ml = val('l-slow'), buy = val('l-buy'), sale = val('l-sale');
      var mCalls = calls >= 0 && mc >= 0 ? calls * mc / 100 : NaN, mLeads = leads >= 0 && ml >= 0 ? leads * ml / 100 : NaN;
      var tot = (isFinite(mCalls) ? mCalls : 0) + (isFinite(mLeads) ? mLeads : 0);
      var any = isFinite(mCalls) || isFinite(mLeads);
      set('m-calls', n0(mCalls)); set('m-leads', n0(mLeads)); set('m-tot', any ? n0(tot) : '—'); set('m-year', any ? n0(tot * 12) : '—');
      set('m-val', any && buy >= 0 && sale >= 0 ? '$' + n0(tot * buy / 100 * sale) : '—');
      var g = $$('#w-gmap input[type=checkbox]'), on = g.filter(function (x) { return x.checked; }).length;
      set('g-score', on + ' of ' + g.length);
    }
    $$('#w-leak input').forEach(function (i) { i.addEventListener('input', calc); i.addEventListener('change', calc); });
    calc();
    go('', $('[data-preset]', form));
  }

  function init() {
    if (C.kind === 'storm') storm(); else if (C.kind === 'limo') limo(); else if (C.kind === 'leak') leak();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
