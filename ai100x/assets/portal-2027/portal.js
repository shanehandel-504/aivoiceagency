/* Mini Client Portal 2027 · v2 Dec 14 2026. One file for /your-call/ (AVA), /trip/ (AI Chauffeur), /your-plan/ (AI100X).
   Reads <script type="application/json" id="mp-data">{brand, code, first, area, phone, agent, transcript:[[who,text]]}</script>.
   Adds: a 3-second heartbeat status strip under the header, a collapsed "View Transcript" tab under the audio player,
   a 12-tile strip of Google map, route and calendar tools, and the 2-step "Unlock Live Trick" form in <div id="mp-tricks">.
   Step 1 (3 required dots + 1 optional): first name, mobile phone, work email, optional text/callback consent ->
   /api/portal-lead, then live weather (/api/google-pro-suite, $0 preset fallback) + a mileage-radius service-zone card.
   Step 2: company website, business address or city, operation size -> aerial card + a 3-column blueprint
   (What Your AI Handles / Live Transfer Rules / Next Step) + /book links carrying call_id, brand and the whale tag. */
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
  function post(path, body) {
    return fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return { ok: false }; }); });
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
      go.disabled = true; go.textContent = 'Working…';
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

  var dot = function (req) { return '<i class="mp-d ' + (req ? 'req' : 'opt') + '" aria-hidden="true"></i>'; };
  root.innerHTML = strip +
    '<form class="mp-trick" id="mp-s1" novalidate>' +
      '<div class="mp-dots" aria-hidden="true"><span class="on"></span><span class="on"></span><span class="on"></span><span class="opt"></span></div>' +
      '<h3>Unlock Live Trick #1: Your location on a ' + GM + ' radius, 3D roof view &amp; live local weather</h3>' +
      '<p class="why">Three boxes. Your results show up right here. <span class="mp-key">' + dot(1) + 'required ' + dot(0) + 'optional</span></p>' +
      '<div class="mp-f three">' +
        '<label>' + dot(1) + 'First name<input id="mp-first" name="first" autocomplete="given-name" required value="' + esc(D.first || '') + '"></label>' +
        '<label>' + dot(1) + 'Mobile phone<input id="mp-phone" name="phone" type="tel" autocomplete="tel" inputmode="tel" required placeholder="414-555-0100"></label>' +
        '<label>' + dot(1) + 'Work email<input id="mp-email" name="email" type="email" autocomplete="email" inputmode="email" required placeholder="you@company.com"></label>' +
      '</div>' +
      '<label class="mp-chk">' + dot(0) + '<input type="checkbox" id="mp-ok"><span>Yes, text me my results and call me back at this number. Message and data rates may apply. Reply STOP to opt out.</span></label>' +
      '<p class="mp-err" id="mp-e1" role="alert"></p>' +
      '<button class="mp-go" type="submit" data-event="portal_trick1_submit">Unlock Trick #1</button>' +
      '<div class="mp-out" id="mp-o1" hidden aria-live="polite"></div>' +
    '</form>' +
    '<form class="mp-trick" id="mp-s2" novalidate hidden>' +
      '<div class="mp-dots" aria-hidden="true"><span class="on"></span><span class="opt"></span><span class="opt"></span></div>' +
      '<h3>Unlock Live Trick #2: Your custom AI phone blueprint</h3>' +
      '<p class="why">Pick your size. Website and address are optional.</p>' +
      '<fieldset class="mp-size"><legend>' + dot(1) + 'Operation size</legend>' +
        Object.keys(SIZE).map(function (k) { return '<label><input type="radio" name="opsize" value="' + k + '" data-event="portal_size_' + k + '"><span>' + SIZE[k] + '</span></label>'; }).join('') +
      '</fieldset>' +
      '<div class="mp-f two">' +
        '<label>' + dot(0) + 'Company website<input id="mp-site" name="website" inputmode="url" autocomplete="url" placeholder="yourcompany.com"></label>' +
        '<label>' + dot(0) + 'Business address or city<input id="mp-addr" name="address" autocomplete="street-address" placeholder="123 Main St, Milwaukee, WI"></label>' +
      '</div>' +
      '<p class="mp-err" id="mp-e2" role="alert"></p>' +
      '<button class="mp-go" type="submit" data-event="portal_trick2_submit">Unlock Trick #2</button>' +
      '<div id="mp-o2" hidden aria-live="polite"></div>' +
    '</form>';

  var s1 = document.getElementById('mp-s1'), s2 = document.getElementById('mp-s2');
  function busy(f, on) { var b = f.querySelector('.mp-go'); b.disabled = on; b.textContent = on ? 'Working…' : (f === s1 ? 'Unlock Trick #1' : 'Unlock Trick #2'); }

  function zoneSvg(label) {
    return '<svg class="mp-zone" viewBox="0 0 320 180" role="img" aria-label="Mileage radius around ' + esc(label) + '">' +
      '<rect width="320" height="180" fill="#fff"/><g stroke="#E4E4DE">' + [40, 80, 120, 160, 200, 240, 280].map(function (x) { return '<path d="M' + x + ' 0V180"/>'; }).join('') +
      [30, 60, 90, 120, 150].map(function (y) { return '<path d="M0 ' + y + 'H320"/>'; }).join('') + '</g>' +
      '<circle cx="160" cy="90" r="70" fill="none" stroke="var(--ac)" stroke-width="2" stroke-dasharray="5 5"/>' +
      '<circle cx="160" cy="90" r="40" fill="none" stroke="var(--ac)" stroke-width="1.5"/>' +
      '<circle cx="160" cy="90" r="6" fill="var(--ac)"/><text x="172" y="86" font-size="12" font-weight="700" fill="#0A0A0F">' + esc(label) + '</text>' +
      '<text x="222" y="40" font-size="11" fill="#475467">25 mi</text><text x="196" y="66" font-size="11" fill="#475467">10 mi</text></svg>';
  }
  function col(title, items) { return '<div class="mp-col"><b>' + title + '</b><ul>' + items.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul></div>'; }

  s1.addEventListener('submit', function (e) {
    e.preventDefault();
    var err = document.getElementById('mp-e1'); err.textContent = '';
    var first = document.getElementById('mp-first').value.trim(), email = document.getElementById('mp-email').value.trim();
    var phone = document.getElementById('mp-phone').value.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''), sms = document.getElementById('mp-ok').checked;
    if (!first) { err.textContent = 'Add your first name.'; document.getElementById('mp-first').focus(); return; }
    if (phone.length !== 10) { err.textContent = 'Add a 10-digit mobile number.'; document.getElementById('mp-phone').focus(); return; }
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,24}$/i.test(email)) { err.textContent = 'Add an email like name@company.com.'; document.getElementById('mp-email').focus(); return; }
    busy(s1, true);
    post('/api/portal-lead', { step: 1, brand: brand, code: D.code || '', area: phone.slice(0, 3) || D.area || '', first: first, phone: phone, email: email, sms: sms })
      .then(function (r) {
        if (!r || !r.ok) { err.textContent = (r && r.msg) || 'That did not go through. Try again.'; busy(s1, false); return null; }
        state.first = first; state.email = email; state.phone = phone; state.metro = r.metro || 'milwaukee'; beacon('portal_trick1_done', { sms: sms });
        return post('/api/google-pro-suite', { action: 'weather', metro: state.metro }).catch(function () { return {}; });
      })
      .then(function (w) {
        if (w === null) return;
        var out = document.getElementById('mp-o1');
        var label = (w && w.label) || 'Your area';
        var wx = w && w.ok && isFinite(w.temperatureF) ? ('<span class="big">' + esc(Math.round(w.temperatureF)) + '°F</span><p>' + esc(w.conditionText || '') + (w.feelsLikeF != null ? ' · feels like ' + esc(Math.round(w.feelsLikeF)) + '°F' : '') + '</p>' +
          ((w.alertTitles || []).length ? '<p><b style="display:inline;color:#B42318">' + esc(w.alertTitles[0]) + '</b></p>' : '') +
          '<span class="ex">' + (w.example ? 'Typical example' : 'Live · ' + esc(w.attribution || '')) + '</span>') : '<p>Live weather for your area is pulled on your Discovery Call.</p><span class="ex">Typical example</span>';
        out.innerHTML = '<div class="mp-card"><b>Live weather · ' + esc(label) + '</b>' + wx + '</div>' +
          '<div class="mp-card"><b>Mileage radius · ' + GM + '</b>' + zoneSvg(label) + '<p>Calls inside 10 and 25 miles get your normal quote. Farther out, the agent quotes your travel rate.</p></div>';
        out.hidden = false; busy(s1, false);
        s1.querySelector('.mp-go').textContent = 'Trick #1 unlocked'; s1.querySelector('.mp-go').disabled = true;
        s2.hidden = false;
      });
  });

  s2.addEventListener('submit', function (e) {
    e.preventDefault();
    var err = document.getElementById('mp-e2'); err.textContent = '';
    var pick = s2.querySelector('input[name="opsize"]:checked'), opsize = pick ? pick.value : '';
    var site = document.getElementById('mp-site').value.trim(), addr = document.getElementById('mp-addr').value.trim();
    if (!opsize) { err.textContent = 'Pick your operation size.'; s2.querySelector('input[name="opsize"]').focus(); return; }
    busy(s2, true);
    post('/api/portal-lead', { step: 2, brand: brand, code: D.code || '', area: state.phone.slice(0, 3) || D.area || '', website: site, address: addr, opsize: opsize })
      .then(function (r) {
        r = r || {};
        return (addr ? post('/api/google-pro-suite', { action: 'aerial', address: addr }).catch(function () { return null; }) : Promise.resolve(null))
          .then(function (a) { return { r: r, a: a }; });
      })
      .then(function (x) {
        var r = x.r, a = x.a, out = document.getElementById('mp-o2'), whale = !!r.whale || opsize === 'big';
        var q = '&call_id=' + encodeURIComponent(D.code || '') + '&first_name=' + encodeURIComponent(state.first) + '&email=' + encodeURIComponent(state.email) +
          '&utm_source=mini-portal&utm_medium=sms&utm_campaign=' + brand + '&utm_term=' + encodeURIComponent((whale ? 'whale-' : '') + 'ops-' + opsize);
        var aerial = addr ? ('<div class="mp-card"><b>3D aerial / roof view</b><p>' + esc((a && (a.caption || a.place)) || addr) + '</p><span class="ex">' + (a && a.example === false ? 'Live · ' + GM : 'Typical example · your live fly-over is pulled on your Discovery Call') + '</span></div>') : '';
        out.innerHTML = (aerial ? '<div class="mp-out">' + aerial + '</div>' : '') +
          '<div class="mp-bp" role="group" aria-label="Your AI phone blueprint">' +
            col('What Your AI Handles', B.handles) + col('Live Transfer Rules', B.transfer) + col('Next Step', NEXT[opsize]) +
          '</div>' +
          (whale ? '<span class="mp-whale">Priority setup · ' + esc(SIZE[opsize]) + '</span>' : '') +
          '<div class="mp-book"><a class="pri" href="' + B.bookHost + B.book + '&mode=phone' + q + '" data-event="portal_book_phone">Book My Discovery Call · Phone Call</a>' +
          '<a href="' + B.bookHost + B.book + '&mode=meet' + q + '" data-event="portal_book_meet">Book on Google Meet</a></div>';
        out.hidden = false; busy(s2, false); beacon(whale ? 'portal_trick2_whale' : 'portal_trick2_done', { opsize: opsize });
        s2.querySelector('.mp-go').textContent = 'Trick #2 unlocked'; s2.querySelector('.mp-go').disabled = true;
      });
  });
})();
