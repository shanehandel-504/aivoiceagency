/* Mini Client Portal 2027 · Dec 14 2026. One file for /your-call/ (AVA), /trip/ (AI Chauffeur), /your-plan/ (AI100X).
   Reads <script type="application/json" id="mp-data">{brand, code, first, area, phone}</script> and fills
   <div id="mp-tricks"></div> with the 2-step "Unlock Live Trick" form right under the audio player.
   Step 1 (3 dots): first name + email, phone shown pre-filled (masked) -> /api/portal-lead, then live weather
   (/api/google-pro-suite) + a service-zone card. Step 2 (2 optional dots): website + street address / fleet count ->
   aerial roof card + a custom call-flow map + the booking buttons (phone call or Google Meet), [WHALE] at 10+ units. */
(function () {
  'use strict';
  var root = document.getElementById('mp-tricks'); if (!root) return;
  var D = {}; try { D = JSON.parse((document.getElementById('mp-data') || {}).textContent || '{}'); } catch (e) { D = {}; }
  var brand = ['ava', 'aic', 'ai100x'].indexOf(D.brand) >= 0 ? D.brand : 'ava';
  var API = location.hostname.indexOf('aivoiceagency.ai') >= 0 || location.hostname === 'localhost' || location.hostname === '127.0.0.1' ? '' : 'https://aivoiceagency.ai';
  var B = {
    ava: { unit: 'trucks or vans on the road', unitLabel: 'Trucks or vans (optional)', book: '/book?brand=ava', bookHost: 'https://aivoiceagency.ai',
      flow: ['Answers in your name', 'Quotes your prices', 'Books the job', 'Live Transfer to your team'] },
    aic: { unit: 'vehicles or trucks', unitLabel: 'Fleet or truck count (optional)', book: '/book/?brand=aic', bookHost: 'https://aichauffeur.ai',
      flow: ['Answers in your company name', 'Miles, tolls & weather', 'Quotes your rate sheet', 'Sends it to your dispatcher'] },
    ai100x: { unit: 'locations', unitLabel: 'Locations or branches (optional)', book: '/book?brand=ai100x', bookHost: 'https://aivoiceagency.ai',
      flow: ['5-second ad-lead callback', 'Routes to the right branch', 'Books on your calendar', 'Command dashboard'] }
  }[brand];
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var state = { first: '', email: '', metro: 'milwaukee' };
  function post(path, body) {
    return fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return { ok: false }; }); });
  }
  function beacon(name) { try { if (window.gtag) window.gtag('event', name, { brand: brand }); } catch (e) {} }

  root.innerHTML =
    '<form class="mp-trick" id="mp-s1" novalidate>' +
      '<div class="mp-dots" aria-hidden="true"><span class="on"></span><span class="on"></span><span class="on"></span><span class="opt"></span><span class="opt"></span></div>' +
      '<h3>Unlock Live Trick #1: See your business on a 3D <span translate="no">Google Map</span> + live local weather &amp; mileage radius check</h3>' +
      '<p class="why">Two boxes. Your results show up right here.</p>' +
      '<div class="mp-f two">' +
        '<label>First name<input id="mp-first" name="first" autocomplete="given-name" required value="' + esc(D.first || '') + '"></label>' +
        '<label>Email<input id="mp-email" name="email" type="email" autocomplete="email" inputmode="email" required></label>' +
      '</div>' +
      '<div class="mp-f" style="margin-top:12px"><span class="lab"><b style="font-size:14px">Phone</b><span class="ro">' + esc(D.phone || 'The number you called from') + '</span></span></div>' +
      '<label class="mp-chk"><input type="checkbox" id="mp-ok" required><span>Send me my results and follow-up by email. Reply STOP to texts at any time.</span></label>' +
      '<p class="mp-err" id="mp-e1" role="alert"></p>' +
      '<button class="mp-go" type="submit" data-event="portal_trick1_submit">Unlock Trick #1</button>' +
      '<div class="mp-out" id="mp-o1" hidden aria-live="polite"></div>' +
    '</form>' +
    '<form class="mp-trick" id="mp-s2" novalidate hidden>' +
      '<div class="mp-dots" aria-hidden="true"><span class="on"></span><span class="on"></span><span class="on"></span><span class="on"></span><span class="on"></span></div>' +
      '<h3>Unlock Live Trick #2: Pull your building\'s Satellite Roof / 3D Aerial View + generate your custom Multi-Agent Call-Flow Map</h3>' +
      '<p class="why">Both boxes are optional. Fill one or both.</p>' +
      '<div class="mp-f two">' +
        '<label>Company website<input id="mp-site" name="website" inputmode="url" autocomplete="url" placeholder="yourcompany.com"></label>' +
        '<label>Street address<input id="mp-addr" name="address" autocomplete="street-address" placeholder="123 Main St, Milwaukee, WI"></label>' +
        '<label>' + esc(B.unitLabel) + '<input id="mp-fleet" name="fleet" inputmode="numeric" pattern="[0-9]*" maxlength="5"></label>' +
      '</div>' +
      '<p class="mp-err" id="mp-e2" role="alert"></p>' +
      '<button class="mp-go" type="submit" data-event="portal_trick2_submit">Unlock Trick #2</button>' +
      '<div id="mp-o2" hidden aria-live="polite"></div>' +
    '</form>';

  var s1 = document.getElementById('mp-s1'), s2 = document.getElementById('mp-s2');
  function busy(f, on) { var b = f.querySelector('.mp-go'); b.disabled = on; b.textContent = on ? 'Working…' : (f === s1 ? 'Unlock Trick #1' : 'Unlock Trick #2'); }

  function zoneSvg(label) {
    return '<svg class="mp-zone" viewBox="0 0 320 180" role="img" aria-label="Service zone around ' + esc(label) + '">' +
      '<rect width="320" height="180" fill="#fff"/><g stroke="#E4E4DE">' + [40, 80, 120, 160, 200, 240, 280].map(function (x) { return '<path d="M' + x + ' 0V180"/>'; }).join('') +
      [30, 60, 90, 120, 150].map(function (y) { return '<path d="M0 ' + y + 'H320"/>'; }).join('') + '</g>' +
      '<circle cx="160" cy="90" r="70" fill="none" stroke="var(--ac)" stroke-width="2" stroke-dasharray="5 5"/>' +
      '<circle cx="160" cy="90" r="40" fill="none" stroke="var(--ac)" stroke-width="1.5"/>' +
      '<circle cx="160" cy="90" r="6" fill="var(--ac)"/><text x="172" y="86" font-size="12" font-weight="700" fill="#0A0A0F">' + esc(label) + '</text>' +
      '<text x="222" y="40" font-size="11" fill="#475467">25 mi</text><text x="196" y="66" font-size="11" fill="#475467">10 mi</text></svg>';
  }
  function flowSvg(name) {
    var steps = B.flow, w = 340, y0 = 64;
    var nodes = steps.map(function (t, i) {
      var y = y0 + i * 52;
      return '<path d="M60 ' + (i ? y - 30 : 40) + 'V' + (y - 4) + '" stroke="#8A93A6" stroke-width="1.5"/>' +
        '<rect x="20" y="' + (y - 4) + '" width="300" height="38" fill="#fff" stroke="var(--ac)" stroke-width="1.5"/>' +
        '<text x="34" y="' + (y + 20) + '" font-size="13" font-weight="600" fill="#0A0A0F">Agent ' + (i + 1) + ' · ' + esc(t) + '</text>';
    }).join('');
    return '<svg class="mp-flow" viewBox="0 0 ' + w + ' ' + (y0 + steps.length * 52) + '" role="img" aria-label="Call-flow map for ' + esc(name) + '">' +
      '<rect x="20" y="8" width="300" height="32" fill="#0A0A0F"/><text x="34" y="29" font-size="13" font-weight="700" fill="#fff">Call comes in · ' + esc(name) + '</text>' + nodes + '</svg>';
  }

  s1.addEventListener('submit', function (e) {
    e.preventDefault();
    var err = document.getElementById('mp-e1'); err.textContent = '';
    var first = document.getElementById('mp-first').value.trim(), email = document.getElementById('mp-email').value.trim(), ok = document.getElementById('mp-ok').checked;
    if (!first) { err.textContent = 'Add your first name.'; document.getElementById('mp-first').focus(); return; }
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,24}$/i.test(email)) { err.textContent = 'Add an email like name@company.com.'; document.getElementById('mp-email').focus(); return; }
    if (!ok) { err.textContent = 'Tick the box so we can send your results.'; document.getElementById('mp-ok').focus(); return; }
    busy(s1, true);
    post('/api/portal-lead', { step: 1, brand: brand, code: D.code || '', area: D.area || '', first: first, email: email, consent: true })
      .then(function (r) {
        if (!r || !r.ok) { err.textContent = (r && r.msg) || 'That did not go through. Try again.'; busy(s1, false); return null; }
        state.first = first; state.email = email; state.metro = r.metro || 'milwaukee'; beacon('portal_trick1_done');
        return post('/api/google-pro-suite', { action: 'weather', metro: state.metro }).catch(function () { return null; });
      })
      .then(function (w) {
        if (w === null && !state.first) return;
        var out = document.getElementById('mp-o1');
        var label = (w && w.label) || 'Your area';
        var wx = w && w.ok && isFinite(w.temperatureF) ? ('<span class="big">' + esc(Math.round(w.temperatureF)) + '°F</span><p>' + esc(w.conditionText || '') + (w.feelsLikeF != null ? ' · feels like ' + esc(Math.round(w.feelsLikeF)) + '°F' : '') + '</p>' +
          ((w.alertTitles || []).length ? '<p><b style="display:inline;color:#B42318">' + esc(w.alertTitles[0]) + '</b></p>' : '') +
          '<span class="ex">' + (w.example ? 'Typical example' : 'Live · ' + esc(w.attribution || '')) + '</span>') : '<p>Weather is a tap away on your Discovery Call.</p>';
        out.innerHTML = '<div class="mp-card"><b>Live weather · ' + esc(label) + '</b>' + wx + '</div>' +
          '<div class="mp-card"><b>Service-zone radius check</b>' + zoneSvg(label) + '<p>Calls inside 10 and 25 miles get your normal quote. Outside, the agent quotes your travel rate.</p></div>';
        out.hidden = false; busy(s1, false);
        s1.querySelector('.mp-go').textContent = 'Trick #1 unlocked'; s1.querySelector('.mp-go').disabled = true;
        s2.hidden = false;
      });
  });

  s2.addEventListener('submit', function (e) {
    e.preventDefault();
    var err = document.getElementById('mp-e2'); err.textContent = '';
    var site = document.getElementById('mp-site').value.trim(), addr = document.getElementById('mp-addr').value.trim(), fleet = document.getElementById('mp-fleet').value.replace(/\D/g, '');
    if (!site && !addr && !fleet) { err.textContent = 'No boxes filled, so here is a starter map and your booking buttons.'; }
    busy(s2, true);
    var name = site ? site.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0] : (state.first ? state.first + '’s company' : 'Your company');
    post('/api/portal-lead', { step: 2, brand: brand, code: D.code || '', area: D.area || '', website: site, address: addr, fleet: fleet })
      .then(function (r) {
        r = r || {};
        return (addr ? post('/api/google-pro-suite', { action: 'aerial', address: addr }).catch(function () { return null; }) : Promise.resolve(null))
          .then(function (a) { return { r: r, a: a }; });
      })
      .then(function (x) {
        var r = x.r, a = x.a, out = document.getElementById('mp-o2');
        var q = '&first_name=' + encodeURIComponent(state.first) + '&email=' + encodeURIComponent(state.email) + '&utm_source=mini-portal&utm_medium=sms' + (r.whale ? '&utm_content=whale' : '');
        var aerial = addr ? ('<div class="mp-card"><b>Satellite roof / 3D aerial view</b><p>' + esc((a && (a.caption || a.place)) || addr) + '</p><span class="ex">' + (a && a.example === false ? 'Live · Google Maps' : 'Typical example · your live fly-over is pulled on your Discovery Call') + '</span></div>') : '';
        out.innerHTML = '<div class="mp-out">' + aerial + '<div class="mp-card" style="grid-column:1/-1"><b>Your custom multi-agent call-flow map</b>' + flowSvg(name) + '</div></div>' +
          (r.whale ? '<span class="mp-whale">Priority setup · ' + esc(fleet) + ' ' + esc(B.unit) + '</span>' : '') +
          '<div class="mp-book"><a class="pri" href="' + B.bookHost + B.book + '&mode=phone' + q + '" data-event="portal_book_phone">Book My Discovery Call · Phone Call</a>' +
          '<a href="' + B.bookHost + B.book + '&mode=meet' + q + '" data-event="portal_book_meet">Book on Google Meet</a></div>';
        out.hidden = false; busy(s2, false); beacon(r.whale ? 'portal_trick2_whale' : 'portal_trick2_done');
        s2.querySelector('.mp-go').textContent = 'Trick #2 unlocked'; s2.querySelector('.mp-go').disabled = true;
      });
  });
})();
