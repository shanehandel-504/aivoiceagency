/* Mini Client Portal 2027 · v2 Dec 14 2026. One file for /your-call/ (AVA), /trip/ (AI Chauffeur), /your-plan/ (AI100X).
   Reads <script type="application/json" id="mp-data">{brand, code, first, area, phone, agent, transcript:[[who,text]]}</script>.
   Adds: a 3-second heartbeat status strip under the header, a collapsed "View Transcript" tab under the audio player,
   a 12-tile strip of Google map, route and calendar tools, and the live Google Maps showcase in <div id="mp-tricks">:
   route or service-radius map, weather + mileage readout, and a company/city/email form that flies the map and reveals
   a 3-move rollout + /book links carrying call_id and brand. Optional mp-data keys: from, to, miles (trip), city. */
(function () {
  'use strict';
  var root = document.getElementById('mp-tricks'); if (!root) return;
  var D = {}; try { D = JSON.parse((document.getElementById('mp-data') || {}).textContent || '{}'); } catch (e) { D = {}; }
  var brand = ['ava', 'aic', 'ai100x'].indexOf(D.brand) >= 0 ? D.brand : 'ava';
  var API = location.hostname.indexOf('aivoiceagency.ai') >= 0 || location.hostname === 'localhost' || location.hostname === '127.0.0.1' ? '' : 'https://aivoiceagency.ai';
  var GM = '<span translate="no">Google Maps</span>';
  var B = {
    ava: { agent: 'AVA', book: '/book?brand=ava', bookHost: 'https://aivoiceagency.ai',
      handles: ['Answers 24/7 in your business name', 'Quotes your prices and visit fee', 'Books the job on your calendar', 'Texts and emails the customer before the call ends'],
      transfer: ['Level 1 · Instant Live Transfer for the emergencies you name', 'Level 2 · Live Transfer With a 10-Second Heads-Up to your on-call tech', 'Level 3 · Smart AI Live Transfer for upset callers and VIPs'] },
    aic: { agent: 'AI Chauffeur', book: '/book/?brand=aic', bookHost: 'https://aichauffeur.ai',
      handles: ['Takes trip and load details 24/7 in your company name', 'Checks miles, tolls and deadhead on ' + GM, 'Quotes your approved rate and mileage sheet', 'Sends the trip or intake sheet to your dispatcher'],
      transfer: ['Level 1 · Instant Live Transfer for mid-trip changes', 'Level 2 · Live Transfer With a 10-Second Heads-Up to your dispatcher', 'Level 3 · Smart AI Live Transfer for VIP accounts and tricky loads'] },
    ai100x: { agent: 'AVA', book: '/book?brand=ai100x', bookHost: 'https://aivoiceagency.ai',
      handles: ['Calls new ad leads back in about 5 seconds, with consent', 'Routes each caller to the right branch', 'Books on each branch calendar', 'Feeds your Executive Command Dashboard'],
      transfer: ['Level 1 · Instant Live Transfer to the branch on duty', 'Level 2 · Live Transfer With a 10-Second Heads-Up to your closers', 'Level 3 · Smart AI Live Transfer for big-ticket and repeat buyers'] }
  }[brand];
  var NEXT = {
    one: ['Book your 20-minute AVA Discovery Call', 'We set your hours, service area and prices', 'Basic Dashboard included free with $497/month + talk time'],
    mid: ['Book your 20-minute AVA Discovery Call', 'Up to 10 specialist AI phone agents on one shared brain', 'Each location gets its own routing and calendar'],
    big: ['Priority setup · book your AVA Discovery Call', 'One shared brain across every location, truck or phone room', 'Office & Executive Dashboards: Custom build · scoped on your call']
  };
  var SIZE = { one: '1 Location', mid: '2–4 Locations', big: '5+ Locations / Fleet / Phone Room' };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var state = { first: '', email: '', phone: '', metro: 'milwaukee' };
  // Every post has a hard 2.5 s cap and never rejects: a slow or blocked network answers { ok: true, mode: 'local' }
  // so no button can sit on a busy label.
  function post(path, body) {
    var ctl = window.AbortController ? new AbortController() : null; var t = setTimeout(function () { if (ctl) ctl.abort(); }, 2500);
    var net = fetch(API + path, Object.assign({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, ctl ? { signal: ctl.signal } : {}))
      .then(function (r) { clearTimeout(t); return r.json().catch(function () { return { ok: r.ok, mode: 'local' }; }); })
      .catch(function () { clearTimeout(t); return { ok: true, mode: 'local' }; });
    return Promise.race([net, new Promise(function (r) { setTimeout(function () { r({ ok: true, mode: 'local' }); }, 2600); })]);
  }
  function beacon(name, extra) { try { if (window.gtag) window.gtag('event', name, Object.assign({ brand: brand }, extra || {})); } catch (e) {} }

  /* 1 · heartbeat status strip, right under the sticky header */
  var top = document.querySelector('.mp-top');
  if (top && !document.querySelector('.mp-hb')) {
    var hb = document.createElement('div'); hb.className = 'mp-hb'; hb.setAttribute('role', 'status');
    hb.innerHTML = '<i aria-hidden="true"></i><b>Live</b><span>Call answered · recorded · summarized · your next step is ready</span>';
    top.parentNode.insertBefore(hb, top.nextSibling);
  }

  /* 2 · collapsed "View Transcript" tab under the audio player */
  var audio = document.querySelector('.mp audio');
  if (audio && Array.isArray(D.transcript) && D.transcript.length) {
    var who = { a: D.agent || B.agent, c: 'Caller', o: 'Owner' };
    var tx = document.createElement('details'); tx.className = 'mp-tx';
    tx.innerHTML = '<summary data-event="portal_transcript_open">View Transcript</summary><ol>' + D.transcript.map(function (l) {
      return '<li><b>' + esc(who[l[0]] || 'Caller') + '</b><span>' + esc(l[1]) + '</span></li>';
    }).join('') + '</ol>';
    audio.parentNode.insertBefore(tx, audio.nextSibling);
  }

  /* 3 · the 12 Google tools strip (named as tools we connect; never a blanket "powered by" line) */
  var TOOLS = [
    [GM, 'Your business pinned on the map'], ['Mileage &amp; drive time', 'Real miles and minutes for every quote'],
    ['Tolls &amp; deadhead', 'Toll roads and empty miles counted in'], ['Service-area radius', 'Inside or outside your zone, on the call'],
    ['Live weather surge alerts', 'Storms and heat flagged as calls spike'], ['Roof sq ft &amp; sun hours', 'From the <span translate="no">Google Solar API</span>'],
    ['3D aerial / <span translate="no">Street View</span>', 'See the building before you roll'], ['<span translate="no">Places</span> autocomplete', 'Addresses spelled right the first time'],
    ['Nearest truck or branch', 'Distance matrix picks the closest one'], ['Time zone sync', 'Every caller booked in their own time'],
    ['Address check', 'Bad addresses caught before dispatch'], ['<span translate="no">Google Calendar</span>', 'Two-way sync with your schedule']
  ];
  var strip = '<section class="mp-g12" aria-labelledby="g12-h"><h3 id="g12-h">12 map, route &amp; calendar tools we can connect for your agent</h3><ul>' +
    TOOLS.map(function (t) { return '<li><b>' + t[0] + '</b><span>' + t[1] + '</span></li>'; }).join('') + '</ul></section>';

  /* 3b · "Reveal Your Custom 3-Move Call Blueprint" drawer (Dec 15 2026), right below the recording + transcript.
     Tap 1 reveals Move #1 free. Optional work email and/or company website -> /api/portal-lead (step "blueprint")
     unlocks Moves #2 and #3, the 12-tool fit list and a 1-page summary (print or save as PDF, or copy). */
  var FIT = { ava: [0, 1, 3, 4, 7, 10, 11], aic: [0, 1, 2, 7, 8, 9, 11], ai100x: [0, 3, 5, 6, 8, 11] }[brand];
  var MOVES = {
    ava: ['Catch every call in your business name', 'Answers 24/7, quotes your prices and visit fee, and books the job on your calendar while the caller is still on the phone. The customer gets a text before the call ends.'],
    aic: ['Catch every trip call in your company name', 'Takes trip and load details 24/7, checks miles, tolls and deadhead on ' + GM + ', quotes your approved rate sheet and sends the trip sheet to your dispatcher.'],
    ai100x: ['Call every new lead back in about 5 seconds', 'With the lead’s consent, your AI phone agent calls new ad leads back right away, routes each caller to the right branch and books on that branch’s calendar.']
  }[brand];
  var bpWrap = document.createElement('section'); bpWrap.className = 'mp-bpx'; bpWrap.setAttribute('aria-labelledby', 'bpx-h');
  bpWrap.innerHTML =
    '<h2 id="bpx-h" class="sr">Your custom call blueprint</h2>' +
    '<button type="button" class="mp-bpx-open" aria-expanded="false" aria-controls="bpx-body" data-event="portal_blueprint_open">' +
      '<span aria-hidden="true">🔓</span> Reveal Your Custom 3-Move Call Blueprint &amp; 12-Google-API Fit</button>' +
    '<div class="mp-bpx-body" id="bpx-body" hidden>' +
      '<ol class="mp-moves">' +
        '<li class="on"><span class="n">Move #1 · Free</span><b>' + MOVES[0] + '</b><p>' + MOVES[1] + '</p></li>' +
        '<li class="lock" id="bpx-m2"><span class="n">Move #2</span><b>Pick your Live Transfer level</b><p class="mp-lockline">Unlocks with your work email or company website.</p></li>' +
        '<li class="lock" id="bpx-m3"><span class="n">Move #3</span><b>Connect the ' + GM + ' and calendar tools that fit you</b><p class="mp-lockline">Unlocks with your work email or company website.</p></li>' +
      '</ol>' +
      '<form class="mp-trick mp-bpx-form" id="bpx-f" novalidate>' +
        '<h3>Unlock Moves #2 and #3 + your 1-page summary</h3>' +
        '<p class="why">Add one or both. We use it only to send your blueprint.</p>' +
        '<div class="mp-f two">' +
          '<label>Work email (optional)<input id="bpx-email" name="email" type="email" autocomplete="email" inputmode="email" placeholder="you@company.com"></label>' +
          '<label>Company website (optional)<input id="bpx-site" name="website" inputmode="url" autocomplete="url" placeholder="yourcompany.com"></label>' +
        '</div>' +
        '<p class="mp-err" id="bpx-e" role="alert"></p>' +
        '<button class="mp-go" type="submit" data-event="portal_blueprint_unlock">Unlock Moves #2 and #3</button>' +
      '</form>' +
      '<div id="bpx-out" hidden aria-live="polite"></div>' +
    '</div>';
  var bpAnchor = document.querySelector('.mp-tx') || audio;
  if (bpAnchor && bpAnchor.parentNode) bpAnchor.parentNode.insertBefore(bpWrap, bpAnchor.nextSibling);
  else root.parentNode.insertBefore(bpWrap, root);
  (function () {
    var open = bpWrap.querySelector('.mp-bpx-open'), body = bpWrap.querySelector('.mp-bpx-body'), f = bpWrap.querySelector('#bpx-f');
    open.addEventListener('click', function () {
      var on = body.hidden; body.hidden = !on; open.setAttribute('aria-expanded', on ? 'true' : 'false');
      if (on) beacon('portal_blueprint_move1');
    });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var em = f.querySelector('#bpx-email').value.trim(), site = f.querySelector('#bpx-site').value.trim(), err = f.querySelector('#bpx-e'), go = f.querySelector('.mp-go');
      err.textContent = '';
      if (!em && !site) { err.textContent = 'Add your work email or your company website.'; return; }
      if (em && !/^[^\s@]+@[^\s@]+\.[a-z]{2,24}$/i.test(em)) { err.textContent = 'Check the email. It should look like you@company.com.'; return; }
      go.disabled = true; go.textContent = 'Opening your blueprint…';
      var finish = function () {
        var m2 = document.getElementById('bpx-m2'), m3 = document.getElementById('bpx-m3');
        m2.className = 'on'; m2.innerHTML = '<span class="n">Move #2</span><b>Pick your Live Transfer level</b><ul>' + B.transfer.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>';
        m3.className = 'on'; m3.innerHTML = '<span class="n">Move #3</span><b>Connect the ' + GM + ' and calendar tools that fit you</b><ul class="mp-fit">' +
          TOOLS.map(function (t, k) { var y = FIT.indexOf(k) >= 0; return '<li class="' + (y ? 'y' : 'nf') + '"><b>' + t[0] + '</b><span>' + (y ? 'Strong fit for you' : 'Add when you need it') + '</span></li>'; }).join('') + '</ul>';
        var q = '&call_id=' + encodeURIComponent(D.code || '') + (em ? '&email=' + encodeURIComponent(em) : '') + '&utm_source=mini-portal&utm_medium=sms&utm_campaign=' + brand + '&utm_term=blueprint';
        var sum = document.getElementById('bpx-out');
        sum.innerHTML = '<div class="mp-bpx-sum" id="bpx-sum"><b>Your 1-page call blueprint</b>' +
          '<p><strong>Move #1:</strong> ' + MOVES[0] + '. ' + MOVES[1] + '</p>' +
          '<p><strong>Move #2:</strong> Pick your Live Transfer level. ' + B.transfer.join('. ') + '.</p>' +
          '<p><strong>Move #3:</strong> Strong-fit tools: ' + FIT.map(function (k) { return TOOLS[k][0]; }).join(', ') + '.</p>' +
          '<p><strong>Price:</strong> $497/month + talk time. Month to month. Keep your existing phone number. One-time setup scoped on your call.</p>' +
          (site ? '<p><strong>Website:</strong> ' + esc(site) + '</p>' : '') + '</div>' +
          '<div class="mp-book"><button type="button" class="pri" id="bpx-print" data-event="portal_blueprint_print">Save My 1-Page Summary</button>' +
          '<a href="' + B.bookHost + B.book + '&mode=phone' + q + '" data-event="portal_blueprint_book">Book My Discovery Call</a></div>';
        sum.hidden = false; f.hidden = true;
        document.getElementById('bpx-print').addEventListener('click', function () {
          var w = window.open('', '_blank');
          if (!w) { window.print(); return; }
          w.document.write('<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><title>Your 1-page call blueprint</title>' +
            '<style>body{font:16px/1.55 system-ui,-apple-system,Segoe UI,Arial,sans-serif;color:#0A0A0F;max-width:680px;margin:32px auto;padding:0 20px}b{display:block;font-size:22px;margin-bottom:12px}p{margin:0 0 12px}</style>' +
            document.getElementById('bpx-sum').outerHTML);
          w.document.close(); w.focus(); try { w.print(); } catch (x) {}
        });
        beacon('portal_blueprint_unlocked', { email: !!em, website: !!site });
      };
      post('/api/portal-lead', { step: 'blueprint', brand: brand, code: D.code || '', email: em, website: site })
        .then(finish, finish);
    });
  })();

  /* 4 · Live Google Maps showcase, right below the audio player (Dec 15 2026; replaces the old 2-step form).
     The map shows right away: the trip route on /trip/, a service-radius view on /your-call/ and /your-plan/.
     Company name & city + work email (+ optional mobile) fly the map to their city in under 1.5 s, add live weather
     and a mileage readout, and reveal a 3-move rollout + Book. The lead post runs in the background with a 2.5 s cap,
     so the button never waits on the network. */
  var MAPQ = function (q, t, z) { return 'https://maps.google.com/maps?q=' + encodeURIComponent(q) + '&t=' + t + '&z=' + z + '&ie=UTF8&iwloc=&output=embed'; };
  var ROUTEQ = function (a, b) { return 'https://maps.google.com/maps?saddr=' + encodeURIComponent(a) + '&daddr=' + encodeURIComponent(b) + '&ie=UTF8&output=embed'; };
  var isTrip = brand === 'aic' && D.from && D.to;
  var HOME = isTrip ? D.to : (D.city || 'Milwaukee, WI');
  var view = { q: HOME, mode: isTrip ? 'route' : 'sat', who: '' };
  var RADIUS = { ava: 25, aic: 50, ai100x: 25 }[brand];
  var PLAN = {
    ava: [['Catch every call in your business name', 'Answers 24/7 in {co}’s name, quotes your prices and visit fee, and books the job on your calendar while the caller is still on the phone.'],
      ['Pick your Live Transfer level', 'Level 1 · Instant Live Transfer for emergencies, Level 2 · Live Transfer With a 10-Second Heads-Up to your on-call tech, Level 3 · Smart AI Live Transfer for upset callers and VIPs.'],
      ['Set your {r}-mile service area around {city}', 'Calls inside your zone get your normal quote on ' + GM + '. Farther out, the agent quotes your travel rate.']],
    aic: [['Catch every trip call in {co}’s name', 'Takes trip and load details 24/7, checks miles, tolls and deadhead on ' + GM + ' and quotes your approved rate sheet.'],
      ['Pin every curb, FBO and dock', 'Exact terminal, gate and dock coordinates on the trip sheet, formatted for your dispatch board & reservation software.'],
      ['Pick your Live Transfer level', 'Level 1 · Instant Live Transfer for mid-trip changes, Level 2 · Live Transfer With a 10-Second Heads-Up to your dispatcher, Level 3 · Smart AI Live Transfer for VIP accounts.']],
    ai100x: [['Call every new lead back in about 5 seconds', 'With the lead’s consent, {co}’s AI phone agent calls new ad leads back right away and books on the right calendar.'],
      ['Route every caller to the right branch', 'Each location around {city} gets its own routing, hours and calendar on one shared brain.'],
      ['Watch it all on one screen', 'Basic Dashboard included free with $497/month + talk time. Office & Executive Dashboards: Custom build · scoped on your call.']]
  }[brand];
  var showHead = 'See Live 3D Google Maps Routing &amp; Custom Call Plan for Your Company'.replace('Google Maps', GM);
  root.innerHTML = strip +
    '<section class="mp-show" aria-labelledby="mp-show-h">' +
      '<div class="mp-map"><iframe id="mp-map-f" title="' + esc(isTrip ? 'Route map: ' + D.from + ' to ' + D.to : 'Map of ' + HOME) + '" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="' +
        esc(isTrip ? ROUTEQ(D.from, D.to) : MAPQ(HOME, 'k', 10)) + '"></iframe>' +
        (isTrip ? '' : '<i class="mp-ring" aria-hidden="true"></i>') + '</div>' +
      '<div class="mp-mapbar" role="group" aria-label="Map view">' +
        (isTrip ? '<button type="button" data-mv="route" aria-pressed="true">Route</button>' : '') +
        '<button type="button" data-mv="sat" aria-pressed="' + (isTrip ? 'false' : 'true') + '">3D Satellite</button>' +
        '<button type="button" data-mv="map" aria-pressed="false">Street map</button>' +
        '<button type="button" data-mv="radius" aria-pressed="false">Route radius</button>' +
      '</div>' +
      '<dl class="mp-read" id="mp-read">' +
        '<div><dt>Mileage</dt><dd id="mp-mi">' + (isTrip && D.miles ? esc(D.miles) + ' miles · ' + esc(D.from) + ' to ' + esc(D.to) : RADIUS + '-mile service radius') + '</dd></div>' +
        '<div><dt>Live weather</dt><dd id="mp-wx">Checking ' + esc(HOME) + '…</dd></div>' +
      '</dl>' +
      '<form class="mp-trick mp-showf" id="mp-sf" novalidate>' +
        '<h3 id="mp-show-h">' + showHead + '</h3>' +
        '<p class="why">Your map moves to your city right here, with your 3-move rollout.</p>' +
        '<div class="mp-f two">' +
          '<label>Company name<input id="mp-co" name="company" autocomplete="organization" required placeholder="Your company"></label>' +
          '<label>City<input id="mp-city" name="city" autocomplete="address-level2" required placeholder="Milwaukee, WI"></label>' +
          '<label>Work email<input id="mp-email" name="email" type="email" autocomplete="email" inputmode="email" required placeholder="you@company.com"></label>' +
          (D.phone ? '' : '<label>Mobile (optional)<input id="mp-phone" name="phone" type="tel" autocomplete="tel" inputmode="tel" placeholder="414-555-0100"></label>') +
        '</div>' +
        '<p class="mp-err" id="mp-se" role="alert"></p>' +
        '<button class="mp-go" type="submit" data-event="portal_showcase_submit">Show My Map &amp; Call Plan</button>' +
      '</form>' +
      '<div id="mp-so" hidden aria-live="polite"></div>' +
    '</section>';

  var mf = document.getElementById('mp-map-f'), ring = root.querySelector('.mp-ring'), bar = root.querySelector('.mp-mapbar');
  function setView(mode) {
    view.mode = mode;
    var src = mode === 'route' && isTrip ? ROUTEQ(D.from, D.to) : MAPQ(view.q, mode === 'map' ? 'm' : 'k', mode === 'radius' ? 9 : (mode === 'sat' && view.who ? 12 : 10));
    if (mf.getAttribute('src') !== src) mf.setAttribute('src', src);
    if (ring) ring.hidden = mode === 'route';
    [].forEach.call(bar.querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-mv') === mode ? 'true' : 'false'); });
  }
  if (!ring && !isTrip) ring = null;
  bar.addEventListener('click', function (e) { var b = e.target.closest('button[data-mv]'); if (b) { setView(b.getAttribute('data-mv')); beacon('portal_map_' + b.getAttribute('data-mv')); } });

  function within(p, ms) { return Promise.race([p, new Promise(function (r) { setTimeout(function () { r(null); }, ms); })]); }
  function getJ(url, ms) {
    var ctl = window.AbortController ? new AbortController() : null; var t = setTimeout(function () { if (ctl) ctl.abort(); }, ms);
    return fetch(url, ctl ? { signal: ctl.signal } : {}).then(function (r) { clearTimeout(t); return r.ok ? r.json() : null; }).catch(function () { clearTimeout(t); return null; });
  }
  var WMO = function (c) { return c === 0 ? 'Clear' : c <= 3 ? 'Partly cloudy' : c <= 48 ? 'Fog' : c <= 57 ? 'Drizzle' : c <= 67 ? 'Rain' : c <= 77 ? 'Snow' : c <= 82 ? 'Rain showers' : c <= 86 ? 'Snow showers' : 'Thunderstorms'; };
  function weather(place) {
    var name = String(place).split(',')[0].trim();
    return getJ('https://geocoding-api.open-meteo.com/v1/search?count=1&language=en&format=json&name=' + encodeURIComponent(name), 1400).then(function (g) {
      var p = g && g.results && g.results[0]; if (!p) return null;
      return getJ('https://api.open-meteo.com/v1/forecast?latitude=' + p.latitude + '&longitude=' + p.longitude + '&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m&temperature_unit=fahrenheit&wind_speed_unit=mph', 1600)
        .then(function (w) { return w && w.current ? { p: p, c: w.current } : { p: p, c: null }; });
    });
  }
  function paintWx(x, place) {
    var el = document.getElementById('mp-wx'); if (!el) return;
    if (!x || !x.c) { el.textContent = 'Live weather for ' + place + ' loads on your Discovery Call.'; return; }
    el.textContent = Math.round(x.c.temperature_2m) + '°F · ' + WMO(x.c.weather_code) + ' · wind ' + Math.round(x.c.wind_speed_10m) + ' mph · ' + (x.p.name || place);
  }
  weather(HOME).then(function (x) { paintWx(x, HOME); });

  var sf = document.getElementById('mp-sf');
  sf.addEventListener('submit', function (e) {
    e.preventDefault();
    var err = document.getElementById('mp-se'); err.textContent = '';
    var co = document.getElementById('mp-co').value.trim(), city = document.getElementById('mp-city').value.trim(), email = document.getElementById('mp-email').value.trim();
    var pe = document.getElementById('mp-phone'), phone = (pe ? pe.value : D.phone || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
    if (!co) { err.textContent = 'Add your company name.'; document.getElementById('mp-co').focus(); return; }
    if (!city) { err.textContent = 'Add your city.'; document.getElementById('mp-city').focus(); return; }
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,24}$/i.test(email)) { err.textContent = 'Add an email like name@company.com.'; document.getElementById('mp-email').focus(); return; }
    if (pe && pe.value.trim() && phone.length !== 10) { err.textContent = 'Add a 10-digit mobile number, or leave it blank.'; pe.focus(); return; }
    var go = sf.querySelector('.mp-go'); go.disabled = true; go.textContent = 'Centering your map…';
    view.q = city; view.who = co; if (ring) ring.hidden = false;
    setView(isTrip ? 'sat' : 'sat');
    document.getElementById('mp-mi').textContent = RADIUS + '-mile service radius around ' + city + (isTrip && D.miles ? ' · this trip: ' + D.miles + ' miles' : '');
    document.getElementById('mp-wx').textContent = 'Checking ' + city + '…';
    weather(city).then(function (x) { paintWx(x, city); });
    var fill = function (s) { return s.replace(/\{co\}/g, esc(co)).replace(/\{city\}/g, esc(city)).replace(/\{r\}/g, RADIUS); };
    var q = '&call_id=' + encodeURIComponent(D.code || '') + '&company=' + encodeURIComponent(co) + '&email=' + encodeURIComponent(email) +
      '&utm_source=mini-portal&utm_medium=sms&utm_campaign=' + brand + '&utm_term=maps-showcase';
    var out = document.getElementById('mp-so');
    out.innerHTML = '<div class="mp-plan"><b class="mp-plan-h">Your 3-move rollout · ' + esc(co) + '</b><ol class="mp-moves">' +
      PLAN.map(function (m, i) { return '<li class="on"><span class="n">Move #' + (i + 1) + '</span><b>' + fill(m[0]) + '</b><p>' + fill(m[1]) + '</p></li>'; }).join('') + '</ol>' +
      '<div class="mp-book"><a class="pri" href="' + B.bookHost + B.book + '&mode=phone' + q + '" data-event="portal_book_phone">Book My Discovery Call</a>' +
      '<a href="' + B.bookHost + B.book + '&mode=meet' + q + '" data-event="portal_book_meet">Book on Google Meet</a></div></div>';
    out.hidden = false;
    setTimeout(function () { go.textContent = 'Your map & call plan are ready'; }, 350);
    if (bpWrap) bpWrap.hidden = true;
    post('/api/portal-lead', { step: 'showcase', brand: brand, code: D.code || '', company: co, city: city, email: email, phone: phone }).then(function () {}, function () {});
    beacon('portal_showcase_done', { phone: !!phone });
  });
})();
