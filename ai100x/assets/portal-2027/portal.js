/* Post-call Studio 2027 · v11 Dec 15 2026. One file for /your-call/ (AVA), /trip/ (AI Chauffeur), /your-plan/ (AI100X).
   Builds <div id="p11">: a 1020px 4-finish studio (Signature Light default · Pure White · Layered Slate · Obsidian),
   then MOVES the page's own recording player, transcript drawer and trip sheet into it (DOM moves only, no HTML splicing,
   so the page's inline player script keeps working). Reads <script type="application/json" id="mp-data">
   {brand, code, first, area, phone, from, to, miles, minutes, city, transcript:[[who,text]]}.
   Band 1 recording + transcript + highlights · Band 2 3D map studio (keyless Google Maps embed on a tilted plane)
   · Band 3 12-tile workbench · Band 4 3-move rollout, offer, Live Transfer levels, Discovery Call. */
(function () {
  'use strict';
  if (document.getElementById('p11') || !document.body) return;
  var D = {}; try { D = JSON.parse((document.getElementById('mp-data') || {}).textContent || '{}'); } catch (e) { D = {}; }
  var brand = ['ava', 'aic', 'ai100x'].indexOf(D.brand) >= 0 ? D.brand : 'ava';
  var TRIP = brand === 'aic' || !!D.from;
  var host = location.hostname;
  var API = host.indexOf('aivoiceagency.ai') >= 0 || host === 'localhost' || host === '127.0.0.1' ? '' : 'https://aivoiceagency.ai';
  var GM = '<span translate="no">Google Maps</span>';
  var B = {
    ava: { name: 'AI Voice Agency', home: 'https://aivoiceagency.ai/', phone: '414-240-8930', tel: '+14142408930', book: 'https://aivoiceagency.ai/book?brand=ava', agent: 'AVA' },
    aic: { name: 'AI Chauffeur', home: 'https://aichauffeur.ai/', phone: '414-775-0019', tel: '+14147750019', book: 'https://aichauffeur.ai/book/?brand=aic', agent: 'AI Chauffeur' },
    ai100x: { name: 'AI100X', home: 'https://ai100x.ai/', phone: '414-240-8930', tel: '+14142408930', book: 'https://aivoiceagency.ai/book?brand=ai100x', agent: 'AVA' }
  }[brand];
  var code = String(D.code || '');
  var bookUrl = B.book + '&call_id=' + encodeURIComponent(code) + '&utm_source=sms&utm_medium=post_call&utm_campaign=studio_v11';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var txt = function (n) { return n ? String(n.textContent || '').replace(/\s+/g, ' ').trim() : ''; };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- harvest what the page already has ----------
  var oldH1 = $('main h1') || $('h1');
  var h1 = TRIP ? 'Your trip sheet is ready.' : 'Your call. Ideas for your business.';
  if (oldH1 && !TRIP) { var t0 = txt(oldH1); if (t0 && t0.length < 90) h1 = t0; }
  var pl = document.getElementById('pl');
  var aud = pl ? null : $('audio');
  // Safari's built-in audio controls throw on a NaN duration while preload is none; load the length up front.
  if (aud) { try { aud.preload = 'metadata'; } catch (e) {} }
  var trDet = document.getElementById('transcript');
  if (trDet && trDet.tagName !== 'DETAILS') trDet = null;
  var moves = $$('.p81-sec[data-moves] .move-card').map(function (c) { return { t: txt($('.p81-t', c)), s: txt($('.p81-s', c)) }; }).filter(function (m) { return m.t; });
  var KEYS = ['Airport', 'From', 'To', 'Date', 'Time', 'Passengers', 'Bags', 'Vehicle', 'Miles', 'Trip total', 'Flight'];
  var rows = [];
  $$('td').forEach(function (td) { var k = txt(td); if (KEYS.indexOf(k) >= 0 && td.nextElementSibling && rows.length < 10) rows.push([k, txt(td.nextElementSibling)]); });
  $$('dl.mp-sum dt').forEach(function (dt) { if (dt.nextElementSibling) rows.push([txt(dt), txt(dt.nextElementSibling)]); });
  var rateNote = '';
  $$('p').forEach(function (p) { var s = txt(p); if (!rateNote && /demo rate card/i.test(s)) rateNote = s; });

  // ---------- content ----------
  var from = D.from || (TRIP ? 'PHX Sky Harbor Terminal 4' : '');
  var to = D.to || (TRIP ? 'Scottsdale Resort, Scottsdale AZ' : '');
  var city = D.city || ({ '414': 'Milwaukee, WI', '262': 'Waukesha, WI', '602': 'Phoenix, AZ', '480': 'Scottsdale, AZ' }[D.area] || (TRIP ? '' : 'Milwaukee, WI'));
  var TOOLS = [
    ['Google Routes', 'Mileage & Traffic', 'Caller: "How far is it to the job?"', 'Routes returns live miles and drive time with traffic', 'mode:' + (TRIP ? 'route' : 'zone')],
    ['Places', 'Places & Landmarks', 'Caller: "By the big hotel on the corner."', 'Places matches the landmark to a real address', 'mode:' + (TRIP ? 'route' : 'lot')],
    ['Address Validation', 'Address Check', 'Caller spells the street fast', 'Address Validation fixes the typo before it books', ''],
    ['3D Aerial', '3D Aerial & Curb Pin', 'Caller: "Meet us at the side gate."', 'The exact curb or gate pin lands on the job', 'mode:' + (TRIP ? 'curb' : 'lot')],
    ['Live Weather', 'Weather & Storm Surge', 'Storm rolls in at 4 PM', 'Weather check flags the surge so your team gets ready', ''],
    ['Solar Roof Data', 'Google Solar Roof Data', 'Caller: "Is my roof good for panels?"', 'Solar data reads roof size and sun hours for the address', 'mode:solar'],
    ['Calendar Sync', 'Live Calendar Slot Sync', 'Caller: "Anything tomorrow morning?"', 'Reads your open slots and books one on the call', ''],
    ['Caller Memory', 'Returning Caller Memory', 'A repeat customer calls back', 'Greets them by name with their last job on screen', ''],
    ['Texted Link', 'Instant Texted 3D Showcase Link', 'Call ends', 'A page like this one is texted in seconds', ''],
    ['Level 1', 'Instant Live Transfer', 'Caller: "This is an emergency."', 'Straight to your team, no hold', ''],
    ['Level 2', 'Live Transfer With a 10-Second Heads-Up', 'Caller asks for a person', 'Your team hears who is calling and why first', ''],
    ['Level 3', 'Smart AI Live Transfer', 'A VIP or upset caller', 'The agent reads the whole call and briefs your team before connecting', '']
  ];
  if (TRIP) {
    TOOLS[5] = ['Places FBO', 'FBO & Terminal Finder', 'Caller: "We land at the private terminal."', 'Places finds the FBO and its curb for the chauffeur', 'mode:curb'];
    TOOLS[6] = ['Rate Sheet', 'Rate-Sheet Quote', 'Caller: "What will it cost?"', 'Miles, deadhead and tolls run through your own rate sheet', 'mode:rate'];
  }
  var TRADES = {
    turf: ['Turf, Putting Greens & Pavers', ['Quote each backyard from the address on the call', 'Show the 3D lot while the owner is still on the phone', 'Book the site visit straight onto your calendar']],
    gc: ['Commercial GC & Facilities', ['Take every bid request and service call 24/7', 'Pin the exact site, gate and dock for your crew', 'Live Transfer With a 10-Second Heads-Up to the right project manager']],
    roof: ['Roofing & Solar', ['Pull roof size and sun hours from the address', 'Book the inspection on the first call', 'Storm-surge alerts so your phones are ready']],
    hvac: ['HVAC, Plumbing & Electrical', ['Answer every emergency call in your business name', 'Route the nearest truck inside your 25-mile zone', 'Quote your visit fee and book the slot']],
    fleet: ['Limo, Charter & Trucking Fleet', ['Take every ride or load with the full trip details', 'Quote with live miles, deadhead and tolls', 'Send the trip sheet to your dispatch board and reservation software']],
    clinic: ['Vet & Dental Clinic', ['Answer every new patient call, day and night', 'Book straight onto your schedule', 'Instant Live Transfer for urgent cases']],
    auto: ['Auto Dealership Group', ['Call every new ad lead back in about 5 seconds, with consent', 'Route each caller to the nearest store', 'One Executive Command Dashboard for every location']]
  };
  var tradeKey = TRIP ? 'fleet' : (brand === 'ai100x' ? 'auto' : 'hvac');
  if (!moves.length) moves = TRADES[tradeKey][1].map(function (t) { return { t: t, s: '' }; });
  var MODES = TRIP
    ? [['route', 'Airport-to-Destination Route'], ['curb', 'Curb / FBO Pin'], ['rate', 'Rate-Sheet Visualizer']]
    : [['lot', '3D Property & Lot Rendering'], ['zone', '25-Mile Service Zone & Nearest-Truck Route'], ['solar', 'Google Solar Roof & Battery Scan'], ['matrix', 'Multi-Location Nearest-Branch Matrix']];

  // ---------- build ----------
  var finishes = [['light', 'Signature Light'], ['white', 'Pure White'], ['slate', 'Layered Slate'], ['obsidian', 'Obsidian']];
  var saved = 'light'; try { saved = localStorage.getItem('p11-finish') || 'light'; } catch (e) { saved = 'light'; }
  if (!finishes.some(function (f) { return f[0] === saved; })) saved = 'light';
  var hlRows = rows.slice(0, 8);
  if (!hlRows.length) {
    hlRows = [['Recording', 'Ready'], ['Transcript', 'Ready'], ['Call code', code || 'n/a']];
    if (D.first) hlRows.unshift(['Caller', D.first]);
  } else { hlRows.push(['Call code', code || 'n/a']); }
  var tripLine = TRIP ? esc(from) + ' &rarr; ' + esc(to) + (D.miles ? ' · ' + esc(D.miles) + ' mi' : '') : '';

  var R = document.createElement('div');
  R.id = 'p11'; R.setAttribute('data-brand', brand); R.setAttribute('data-finish', saved);
  R.innerHTML =
    '<header class="t11"><div class="w11"><a class="brand" href="' + B.home + '"><i class="orb11" aria-hidden="true"></i>' + esc(B.name) + '</a>' +
    '<div class="fin" role="group" aria-label="Page finish"><span>Finish</span>' + finishes.map(function (f) { return '<button type="button" data-f="' + f[0] + '" aria-pressed="' + (f[0] === saved) + '">' + f[1] + '</button>'; }).join('') + '</div>' +
    '<button type="button" class="pbtn" data-print>Save as PDF</button></div></header>' +
    '<section class="b11" id="b1"><div class="w11">' +
      '<div class="live" role="status"><i aria-hidden="true"></i><span>LIVE CALL SUMMARY · RECORDED &amp; TRANSCRIBED</span></div>' +
      '<h1>' + esc(h1) + '</h1>' +
      '<p class="lede">' + (TRIP ? 'Trip sheet, recording and every word, formatted for your dispatch board and reservation software.' + (tripLine ? ' ' + tripLine + '.' : '') : 'Hear your call, read every word, and see how ' + esc(B.agent) + ' would work for your business.') + '</p>' +
      '<div class="g1"><div class="deck" id="deck"><p class="dk-l">The recording</p></div>' +
      '<div class="card"><p class="eyebrow">Captured on the call</p><ul class="hl">' + hlRows.map(function (r) { return '<li><b>' + esc(r[0]) + '</b><span>' + esc(r[1]) + '</span></li>'; }).join('') + '</ul>' +
      (rateNote ? '<p class="note">' + esc(rateNote) + '</p>' : '') + '</div></div>' +
    '</div></section>' +
    '<section class="b11 alt" id="b2"><div class="w11">' +
      '<p class="eyebrow">' + (TRIP ? '3D route studio' : '3D property studio') + '</p>' +
      '<h2>' + (TRIP ? '3D Airport-to-Destination Route, Curb / FBO Pin & Rate-Sheet Visualizer' : '3D Property, Lot & Service-Zone Visualizer') + '</h2>' +
      '<p class="lede">' + (TRIP ? 'Live miles, deadhead and tolls from Google Routes, the exact curb or FBO pin, address check and live weather, all on the call.' : 'Your address in 3D, your 25-mile zone, roof data and your nearest truck or branch, all on the call with ' + GM + '.') + '</p>' +
      '<div class="modes" role="group" aria-label="Map mode">' + MODES.map(function (m, i) { return '<button type="button" data-m="' + m[0] + '" aria-pressed="' + (i === 0) + '">' + m[1] + '</button>'; }).join('') + '</div>' +
      '<div class="g2"><div><div class="stage" id="stage"><button type="button" class="tilt" id="tilt" aria-pressed="false">Flat map</button><div class="plane"><iframe id="map" title="Live map" loading="eager" referrerpolicy="no-referrer-when-downgrade"></iframe></div>' +
        '<svg class="ov" id="ov" viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true"></svg><div class="tag" id="tag"></div></div>' +
        (TRIP ? '<div class="chips" role="group" aria-label="Route presets"><button type="button" data-p="this">' + (D.from ? 'This trip: ' + esc(D.from) + ' &rarr; ' + esc(D.to || '') : 'PHX Sky Harbor T4 &rarr; Scottsdale Resort') + '</button><button type="button" data-p="phx">Example: PHX Sky Harbor T4 &rarr; Scottsdale Resort · 22 mi · 26 min</button></div>' : '') +
      '</div><div class="read" id="read"></div></div>' +
      '<div class="card cust"><h3>Customize This 3D Map &amp; 3-Move Rollout for Your Company</h3><p class="note" style="margin:0">Updates this page instantly. Nothing is sent to anyone.</p>' +
      '<form id="cf" novalidate><label>Company Name<input name="co" autocomplete="organization" required></label><label>City / Address<input name="city" autocomplete="street-address" required></label>' +
      '<label>Trade<select name="trade">' + Object.keys(TRADES).map(function (k) { return '<option value="' + k + '"' + (k === tradeKey ? ' selected' : '') + '>' + TRADES[k][0] + '</option>'; }).join('') + '</select></label>' +
      '<label>Work Email (optional)<input name="email" type="email" autocomplete="email" inputmode="email"></label>' +
      '<div class="full"><button class="btn acc" type="submit">Customize My 3D Map &amp; Rollout</button></div></form></div>' +
    '</div></section>' +
    '<section class="b11" id="b3"><div class="w11"><p class="eyebrow">Workbench</p><h2>12 Live APIs &amp; Automations Plugged Into Your Phone Line</h2>' +
      '<p class="lede">Tap any tile to watch it run mid-call.</p><div class="tiles" role="group" aria-label="Live tools">' +
      TOOLS.map(function (t, i) { return '<button type="button" data-t="' + i + '" aria-pressed="false"><b>' + String(i + 1).padStart(2, '0') + ' · ' + esc(t[0]) + '</b><span>' + esc(t[1]) + '</span></button>'; }).join('') +
      '</div><div class="deck run" id="run" aria-live="polite"><p class="dk-l">Mid-call example</p><p style="margin:0">Pick a tile above.</p></div></div></section>' +
    '<section class="b11 alt" id="b4"><div class="w11"><p class="eyebrow">Your rollout</p><h2 id="mvh">3 Moves for Your Business</h2><div class="moves" id="mv"></div>' +
      '<div class="g1"><div class="card"><ul class="offer"><li>$497/month + talk time</li><li>Month to month</li><li>Keep your existing phone number</li><li>One-time setup scoped on your call</li><li>Basic Dashboard included free</li><li>Office &amp; Executive Dashboards · Custom build · scoped on your call</li></ul></div>' +
      '<ul class="lt"><li>Level 1 · Instant Live Transfer<small>Straight to your team, no hold.</small></li><li>Level 2 · Live Transfer With a 10-Second Heads-Up<small>Your team hears who is calling and why first.</small></li><li>Level 3 · Smart AI Live Transfer<small>The agent reads the whole call and briefs your team.</small></li></ul></div>' +
      '<div class="consult"><span><b>$250 Pro AI Setup Consultation</b> · a working session on your phones, calendar and software.</span></div>' +
      '<div class="ctas"><a class="btn acc" id="bk" href="' + esc(bookUrl) + '" data-event="book_click_studio">Book Discovery Call (1:00 PM – 7:00 PM CT)</a><a class="btn ghost" href="tel:' + B.tel + '" data-event="tel_tap_studio">Call ' + B.phone + '</a></div>' +
    '</div></section>' +
    '<footer class="f11"><div class="w11"><b>One team, three brands</b><a href="https://aivoiceagency.ai/">AI Voice Agency · aivoiceagency.ai</a><a href="https://aichauffeur.ai/">AI Chauffeur · aichauffeur.ai</a><a href="https://ai100x.ai/">AI100X · ai100x.ai</a>' +
      '<p class="note">Google, Google Maps and related marks are trademarks of Google LLC.</p></div></footer>';
  document.body.appendChild(R);

  // ---------- move the page's own recording and transcript into the deck ----------
  var deck = $('#deck', R);
  if (pl) deck.appendChild(pl);
  else if (aud) { aud.controls = true; aud.removeAttribute('style'); deck.appendChild(aud); }
  else deck.appendChild(Object.assign(document.createElement('p'), { textContent: 'Your recording is getting ready. Check back in a minute.' }));
  if (trDet) { trDet.open = false; deck.appendChild(trDet); }
  else if (!pl && Array.isArray(D.transcript) && D.transcript.length) {
    var d = document.createElement('details'); d.id = 'transcript';
    var s = document.createElement('summary'); s.textContent = 'View Transcript';
    s.style.cssText = 'display:block;min-height:48px;padding:13px 16px;font-weight:700;text-align:center;cursor:pointer;border:1px solid #3A4356;border-radius:12px;color:#F5F6F8';
    var box = document.createElement('div'); box.style.padding = '14px 0 0';
    D.transcript.forEach(function (l) { var p = document.createElement('p'); var b = document.createElement('b'); b.textContent = (l[0] === 'a' ? B.agent : 'Caller') + ' '; b.style.color = l[0] === 'a' ? '#9FE7C0' : '#C9CED8'; p.appendChild(b); p.appendChild(document.createTextNode(String(l[1] || ''))); p.style.margin = '0 0 10px'; box.appendChild(p); });
    d.appendChild(s); d.appendChild(box); deck.appendChild(d);
  }
  document.documentElement.classList.add('p11-on');
  try { window.dispatchEvent(new Event('resize')); } catch (e) {}

  // ---------- finish switcher + print ----------
  $$('.fin button', R).forEach(function (b) {
    b.addEventListener('click', function () {
      var f = b.getAttribute('data-f'); R.setAttribute('data-finish', f);
      $$('.fin button', R).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      document.documentElement.style.background = getComputedStyle(R).backgroundColor;
      try { localStorage.setItem('p11-finish', f); } catch (e) {}
    });
  });
  $('[data-print]', R).addEventListener('click', function () { try { window.print(); } catch (e) {} });

  // ---------- band 2: map studio ----------
  var MAPQ = function (q, t, z) { return 'https://maps.google.com/maps?q=' + encodeURIComponent(q) + '&t=' + t + '&z=' + z + '&ie=UTF8&iwloc=&output=embed'; };
  var ROUTEQ = function (a, b) { return 'https://maps.google.com/maps?saddr=' + encodeURIComponent(a) + '&daddr=' + encodeURIComponent(b) + '&ie=UTF8&output=embed'; };
  var map = $('#map', R), ov = $('#ov', R), tag = $('#tag', R), read = $('#read', R), stage = $('#stage', R);
  var S = { mode: MODES[0][0], from: from, to: to, miles: D.miles || '', mins: D.minutes || '', city: city || to || from, co: '', weather: '' };
  if (!D.from && TRIP) { S.miles = '22'; S.mins = '26'; }
  var PIN = function (x, y) { return '<circle class="pulse" cx="' + x + '" cy="' + y + '" r="10"/><circle class="pin" cx="' + x + '" cy="' + y + '" r="8"/>'; };
  function overlay() {
    var m = S.mode, h = '';
    if (m === 'route' || m === 'rate') h = '<path class="rt2" d="M60 240 C 130 200, 150 120, 230 110 S 330 70, 350 50"/><path class="rt" d="M60 240 C 130 200, 150 120, 230 110 S 330 70, 350 50"/>' + PIN(60, 240) + PIN(350, 50);
    else if (m === 'curb') h = '<rect class="zone" x="120" y="90" width="170" height="110" rx="6"/>' + PIN(205, 196) + '<path class="rt" d="M40 260 L 205 196"/>';
    else if (m === 'lot') h = '<polygon class="lot" points="120,80 300,95 285,230 110,215"/><rect class="zone" x="165" y="120" width="80" height="60"/>' + PIN(205, 150);
    else if (m === 'zone') h = '<circle class="zone" cx="200" cy="150" r="118"/><path class="rt" d="M90 230 C 140 200, 160 170, 200 150"/>' + PIN(200, 150) + '<rect class="pin" x="84" y="224" width="14" height="12" rx="2"/><rect class="pin" x="300" y="80" width="14" height="12" rx="2"/>';
    else if (m === 'solar') { h = '<rect class="sun" x="0" y="0" width="200" height="300"/>'; for (var r = 0; r < 3; r++) for (var c = 0; c < 6; c++) h += '<rect class="pv" x="' + (120 + c * 28) + '" y="' + (100 + r * 30) + '" width="24" height="26"/>'; }
    else if (m === 'matrix') { var P = [[70, 70], [330, 60], [80, 240], [320, 235]]; P.forEach(function (p, i) { h += '<path class="' + (i === 0 ? 'rt' : 'rt2') + '" d="M200 150 L ' + p[0] + ' ' + p[1] + '"/>'; }); P.forEach(function (p) { h += PIN(p[0], p[1]); }); h += PIN(200, 150); }
    ov.innerHTML = h;
  }
  function readout() {
    var w = S.weather || 'Checking…';
    var cards = TRIP ? [
      ['Route', esc(S.from) + ' &rarr; ' + esc(S.to), ''],
      ['Miles', S.miles ? esc(S.miles) + ' mi' : 'Live on the call', 'Google Routes, with deadhead and tolls'],
      ['Drive time', S.mins ? esc(S.mins) + ' min' : 'Live on the call', 'Traffic-aware'],
      ['Weather now', esc(w), 'At the destination']
    ] : [
      ['Address', esc(S.co ? S.co + ' · ' + S.city : S.city), 'Checked with Address Validation'],
      ['Service zone', '25-mile radius', 'Only book jobs you can reach'],
      ['Weather now', esc(w), 'Storm-surge alerts on'],
      ['Nearest truck', 'Picked on the call', 'Routes Matrix finds the closest']
    ];
    if (S.mode === 'rate') cards[3] = ['Rate sheet', 'Base + miles + deadhead + tolls', rateNote ? 'Demo rate card on this page' : 'Your own rates'];
    if (S.mode === 'solar') cards[3] = ['Roof scan', 'Roof size & sun hours', 'Google Solar data for the address'];
    if (S.mode === 'matrix') cards[3] = ['Branch match', 'Nearest of every location', 'One shared brain, up to 10 agents'];
    read.innerHTML = cards.map(function (c) { return '<div class="card"><b>' + c[0] + '</b><span>' + c[1] + '</span>' + (c[2] ? '<small>' + c[2] + '</small>' : '') + '</div>'; }).join('');
  }
  function paint() {
    var m = S.mode, q = S.city || S.to || 'Milwaukee, WI', src;
    if (m === 'route' || m === 'rate') src = ROUTEQ(S.from, S.to);
    else if (m === 'curb') src = MAPQ(S.from, 'k', 18);
    else if (m === 'lot') src = MAPQ(q, 'k', 19);
    else if (m === 'solar') src = MAPQ(q, 'k', 20);
    else if (m === 'zone') src = MAPQ(q, 'm', 10);
    else src = MAPQ(q, 'm', 9);
    if (map.getAttribute('src') !== src) map.setAttribute('src', src);
    overlay(); readout();
    var label = MODES.filter(function (x) { return x[0] === m; })[0];
    tag.innerHTML = '<b>' + (label ? label[1] : '') + '</b><b>' + esc(m === 'route' || m === 'rate' || m === 'curb' ? (m === 'curb' ? S.from : S.from + ' → ' + S.to) : (S.co || q)) + '</b>';
  }
  function setMode(m) {
    if (!MODES.some(function (x) { return x[0] === m; })) return;
    S.mode = m; $$('.modes button', R).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-m') === m)); }); paint();
  }
  $$('.modes button', R).forEach(function (b) { b.addEventListener('click', function () { setMode(b.getAttribute('data-m')); }); });
  $('#tilt', R).addEventListener('click', function () { var f = stage.classList.toggle('flat'); this.setAttribute('aria-pressed', String(f)); this.textContent = f ? '3D tilt' : 'Flat map'; });
  $$('.chips button', R).forEach(function (b) {
    b.addEventListener('click', function () {
      if (b.getAttribute('data-p') === 'phx') { S.from = 'PHX Sky Harbor Terminal 4'; S.to = 'Scottsdale Resort, Scottsdale AZ'; S.miles = '22'; S.mins = '26'; }
      else { S.from = from; S.to = to; S.miles = D.miles || (D.from ? '' : '22'); S.mins = D.minutes || (D.from ? '' : '26'); }
      S.weather = ''; setMode('route'); weather(S.to);
    });
  });
  function getJ(u, ms) {
    return new Promise(function (res) {
      var done = false, t = setTimeout(function () { if (!done) { done = true; res(null); } }, ms);
      fetch(u).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (!done) { done = true; clearTimeout(t); res(j); } }, function () { if (!done) { done = true; clearTimeout(t); res(null); } });
    });
  }
  var WX = { 0: 'Clear', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Cloudy', 45: 'Fog', 48: 'Fog', 51: 'Drizzle', 61: 'Rain', 63: 'Rain', 65: 'Heavy rain', 71: 'Snow', 73: 'Snow', 75: 'Heavy snow', 80: 'Showers', 95: 'Storms' };
  function weather(place) {
    var name = String(place || '').split(',')[0].replace(/(Terminal|T)\s*\d+|Sky Harbor|Airport|Resort/gi, '').trim() || 'Milwaukee';
    getJ('https://geocoding-api.open-meteo.com/v1/search?count=1&language=en&format=json&name=' + encodeURIComponent(name), 1800).then(function (g) {
      var p = g && g.results && g.results[0]; if (!p) { S.weather = 'Live on the call'; readout(); return null; }
      return getJ('https://api.open-meteo.com/v1/forecast?latitude=' + p.latitude + '&longitude=' + p.longitude + '&current=temperature_2m,weather_code&temperature_unit=fahrenheit', 1800).then(function (f) {
        var c = f && f.current; S.weather = c ? Math.round(c.temperature_2m) + '°F · ' + (WX[c.weather_code] || 'Mixed') : 'Live on the call'; readout();
      });
    });
  }
  paint(); weather(TRIP ? S.to : S.city);

  // ---------- customize bar (instant, local) ----------
  var TR = $('#cf', R);
  function renderMoves(list, head) {
    $('#mvh', R).textContent = head || '3 Moves for Your Business';
    $('#mv', R).innerHTML = list.slice(0, 3).map(function (m, i) { return '<div class="card"><b>MOVE ' + (i + 1) + '</b><strong>' + esc(m.t) + '</strong>' + (m.s ? '<span>' + esc(m.s) + '</span>' : '') + '</div>'; }).join('');
  }
  renderMoves(moves);
  TR.addEventListener('submit', function (e) {
    e.preventDefault();
    var co = TR.co.value.trim(), ct = TR.city.value.trim(), tk = TR.trade.value, em = TR.email.value.trim();
    if (!co || !ct) { (co ? TR.city : TR.co).focus(); return; }
    S.co = co; S.city = ct; S.weather = '';
    if (TRIP) { S.to = ct; S.miles = ''; S.mins = ''; }
    renderMoves(TRADES[tk][1].map(function (t) { return { t: t, s: '' }; }), '3-Move Rollout for ' + co);
    setMode(TRIP ? 'route' : 'lot'); weather(ct);
    $('#b2', R).scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    var bk = $('#bk', R); bk.href = bookUrl + '&company=' + encodeURIComponent(co);
    try {
      var body = JSON.stringify({ step: 'showcase', brand: brand, code: code, company: co, city: ct, trade: tk, email: em });
      var ctl = window.AbortController ? new AbortController() : null; setTimeout(function () { if (ctl) ctl.abort(); }, 2500);
      fetch(API + '/api/portal-lead', Object.assign({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body }, ctl ? { signal: ctl.signal } : {})).catch(function () {});
    } catch (er) {}
  });

  // ---------- band 3: workbench ----------
  var run = $('#run', R), timer = [];
  $$('.tiles button', R).forEach(function (b) {
    b.addEventListener('click', function () {
      var t = TOOLS[+b.getAttribute('data-t')];
      $$('.tiles button', R).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      timer.forEach(clearTimeout); timer = [];
      var ms = 180 + Math.floor(Math.random() * 220);
      run.innerHTML = '<p class="dk-l">Mid-call example · ' + esc(t[1]) + '</p><ol><li><b>HEARD</b><span>' + esc(t[2]) + '</span></li><li><b>RUNS</b><span>' + esc(t[3]) + '</span></li><li><b>DONE</b><span>Answered in <span class="ms">' + ms + ' ms</span>. The call keeps going.</span></li></ol>';
      $$('li', run).forEach(function (li, i) { timer.push(setTimeout(function () { li.classList.add('in'); }, reduce ? 0 : 40 + i * 140)); });
      if (t[4]) setMode(t[4].split(':')[1]);
    });
  });

  // ---------- beacon ----------
  try { if (window.va) window.va('event', { name: 'post_call_studio_view', data: { brand: brand } }); } catch (e) {}
})();
