/* Post-call page · v15 Dec 20 2026 (solid bands: recording, map, 3 outcome cards, price; no effects) · v14 Dec 20 2026 (map and quick-trip card) · v13 Dec 19 2026 (Screen 1: recording first, every word in one drawer, only real highlights,
   two actions, studio explainer slot that shows itself when a real .mp4 lands; Dec 19 2026: 9:16 on phones, 16:9 wider, captions track, AI note). Was v12 Dec 15 2026. One file for /your-call/ (AVA), /trip/ (AI Chauffeur), /your-plan/ (AI100X).
   Reads what the page already carries (recording, transcript, trip details, <script id="mp-data">) and builds
   <div id="p12">: four full-width solid bands.
   Band 1 the recording, up to 3 highlights, every word in a drawer · Band 2 the map, loaded on a tap · Band 3 what happened in 3 plain cards · Band 4 price + one button.
   All nodes are built with createElement / textContent. No HTML string splicing of page content. */
(function () {
  'use strict';
  if (!document.body || document.getElementById('p12')) return;
  var ME = document.currentScript && document.currentScript.src ? document.currentScript.src : '';
  try {
    var D = {}; try { D = JSON.parse((document.getElementById('mp-data') || {}).textContent || '{}'); } catch (e) { D = {}; }
    var brand = ['ava', 'aic', 'ai100x'].indexOf(D.brand) >= 0 ? D.brand : (document.body.getAttribute('data-brand') || 'ava');
    if (['ava', 'aic', 'ai100x'].indexOf(brand) < 0) brand = 'ava';
    var TRIP = brand === 'aic';
    var INTENT = ['call', 'quote', 'booked', 'plan'].indexOf(D.intent) >= 0 ? D.intent : (brand === 'ai100x' ? 'plan' : 'call');
    var host = location.hostname;
    var API = host.indexOf('aivoiceagency.ai') >= 0 || host === 'localhost' || host === '127.0.0.1' ? '' : 'https://aivoiceagency.ai';
    var B = {
      ava: { name: 'AI Voice Agency', home: 'https://aivoiceagency.ai/', phone: '414-240-8930', tel: '+14142408930', book: 'https://aivoiceagency.ai/book?brand=ava', agent: 'AVA',
        head: 'Every Call Answered and Booked',
        cards: [['Answers Every Call 24/7 on Ring 1', 'Missed calls, busy rushes, nights and weekends all get a real answer.'],
          ['Books Your Calendar or Live-Transfers Hot Callers', 'It books open slots or runs a Live Transfer With a 10-Second Heads-Up.'],
          ['Texts You the Recording & Summary Automatically', 'Both land on your phone right after hang-up.']] },
      aic: { name: 'AI Chauffeur', home: 'https://aichauffeur.ai/', phone: '414-775-0019', tel: '+14147750019', book: 'https://aichauffeur.ai/book/?brand=aic', agent: 'AI Chauffeur',
        head: 'Every Ride Quoted and Captured',
        cards: [['Quotes Your Exact Rate Sheet & Miles 24/7', 'Every caller hears your real price from live miles, day or night.'],
          ['Sends Trips Straight to Your Dispatch Board and Reservation Software', 'Each trip arrives formatted and ready for your dispatcher.'],
          ['Level 2 Live Transfer With a 10-Second Heads-Up', 'Multi-stop changes and custom charters reach your team with a heads-up first.']] },
      ai100x: { name: 'AI100X', home: 'https://ai100x.ai/', phone: '414-240-8930', tel: '+14142408930', book: 'https://aivoiceagency.ai/book?brand=ai100x', agent: 'AVA',
        head: 'Every Lead Called Back Fast',
        cards: [['Calls New Ad & Web Leads in 5 Seconds', 'Every consented lead gets a call while they are still looking.'],
          ['Routes Every Location Without "Press 1, Press 2"', 'Callers say what they need and reach the right location.'],
          ['Books Qualified Appointments or Live-Transfers Closers', 'Ready buyers go on the calendar or straight to your closers.']] }
    }[brand];
    var code = String(D.code || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 40);
    var bookUrl = B.book + '&call_id=' + encodeURIComponent(code) + '&utm_source=sms&utm_medium=post_call&utm_campaign=bands_v15';
    var txt = function (n) { return n ? String(n.textContent || '').replace(/\s+/g, ' ').trim() : ''; };
    var $ = function (s, r) { return (r || document).querySelector(s); };
    var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
    var el = function (tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
    var add = function (p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.appendChild(arguments[i]); return p; };
    var NS = 'http://www.w3.org/2000/svg';
    var svg = function (tag, attrs) { var n = document.createElementNS(NS, tag); for (var k in attrs) n.setAttribute(k, attrs[k]); return n; };

    // Summaries come from the call system. Shorthand turns into everyday words; the word-for-word transcript is never touched.
    var WORDS = [[/\bSMS\b/g, 'text'], [/\bCRM\b/g, 'customer list'], [/\bIVR\b/g, 'phone menu'], [/\bETA\b/g, 'arrival time'], [/\bPOC\b/g, 'contact'], [/\bPAX\b/gi, 'passengers'], [/\bP\/U\b/gi, 'pickup'], [/\bD\/O\b/gi, 'drop-off'], [/\bAPIs?\b/g, 'software link'], [/\bCTA\b/g, 'next step'], [/\bFAQs?\b/g, 'questions'], [/\bN\/A\b/gi, ''],
      [/\s*\((?:LLM|TTS|STT|ASR|DTMF|SIP|JSON|UTC|PII|KB|RAG|GHL|SDR|BDC|ICP|MQL|SQL|KPI|SLA)\)/g, ''], [/\b(?:LLM|TTS|STT|ASR|DTMF|SIP|JSON|PII|RAG|GHL|webhook|payload)\b/gi, ''], [/\b([a-z]+(?:_[a-z0-9]+)+)\b/g, function (m) { return m.replace(/_/g, ' '); }]];
    var plain = function (v) { v = String(v == null ? '' : v); WORDS.forEach(function (w) { v = v.replace(w[0], w[1]); }); return v.replace(/\s+([,.;:])/g, '$1').replace(/[ \t]{2,}/g, ' ').trim(); };
    var bad = function (v) { return !v || /^(unknown|none|null|undefined|info only|n\/?a|-+)$/i.test(v) || /unknown|shared on your discovery call|not given|not shared/i.test(v); };

    // ---------- read what the page already has ----------
    var oldAud = $('audio');
    var src = oldAud ? (oldAud.getAttribute('src') || oldAud.currentSrc || '') : '';
    var turns = [];
    $$('#tr p.tl').forEach(function (p) {
      var who = txt($('.who', p)); var words = $$('.w', p).map(function (w) { return w.textContent; }).join('').replace(/\s+/g, ' ').trim();
      if (words) turns.push([/you|caller/i.test(who) ? 'c' : 'a', words]);
    });
    if (!turns.length) $$('details#transcript p').forEach(function (p) {
      var b = $('b', p); if (!b) return; var who = txt(b);
      var t = String(p.textContent || '').slice(String(b.textContent || '').length).replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
      if (t) turns.push([/caller|you/i.test(who) ? 'c' : 'a', t]);
    });
    if (!turns.length && Array.isArray(D.transcript)) D.transcript.forEach(function (l) { if (l && l[1]) turns.push([l[0] === 'a' ? 'a' : 'c', String(l[1])]); });
    var KEYS = ['Airport', 'From', 'To', 'Date', 'Time', 'Passengers', 'Bags', 'Vehicle', 'Miles', 'Trip total', 'Flight'];
    var R = {};
    $$('td').forEach(function (td) { var k = txt(td); if (KEYS.indexOf(k) >= 0 && td.nextElementSibling && !R[k]) R[k] = txt(td.nextElementSibling); });
    var sum = [];
    $$('dl.mp-sum dt').forEach(function (dt) { if (dt.nextElementSibling) sum.push([txt(dt), txt(dt.nextElementSibling)]); });
    var ideas = $$('.idea b').map(txt).filter(Boolean).slice(0, 3);
    var booked = txt($('.when .day')) ? (txt($('.when .day')) + ' ' + txt($('.when .tm'))).trim() : '';
    var from = D.from || R.Airport || R.From || ''; var to = D.to || R.To || ''; var miles = D.miles || R.Miles || '';
    var given = function (v) { v = plain(v); return bad(v) ? '' : v; };
    from = given(from); to = given(to); miles = given(miles);
    sum = sum.map(function (r) { return [plain(r[0]), plain(r[1])]; }).filter(function (r) { return !bad(r[1]); });
    ideas = ideas.map(plain);

    // ---------- takeaways: only what the page really shows ----------
    var take = [];
    if (TRIP && (from || to)) {
      take.push('Route captured: ' + [from, to].filter(Boolean).join(' to ') + (miles ? ', ' + miles + ' miles' : '') + '.');
      var who = [given(R.Vehicle), given(R.Passengers) ? R.Passengers + ' passengers' : ''].filter(Boolean).join(', ');
      if (who) take.push('Vehicle and party: ' + who + '.');
      var when = [given(R.Date), given(R.Time)].filter(Boolean).join(' at ');
      if (when) take.push('Pickup: ' + when + '.');
      if (take.length < 3 && given(R['Trip total'])) take.push('Quoted on the call: ' + R['Trip total'] + '.');
    } else if (sum.length) {
      sum.slice(0, 3).forEach(function (r) { take.push(r[0] + ': ' + r[1]); });
    } else {
      if (booked) take.push('Booked on the call: ' + booked + '.');
      ideas.forEach(function (t) { if (take.length < 3) take.push(t); });
    }
    // v13: real fields only. Empty, "Unknown" and "Shared on your Discovery Call" lines never show.
    take = take.map(plain).filter(function (t) { return !bad(t); }).slice(0, 3);

    // ---------- build ----------
    var root = el('div'); root.id = 'p12'; root.setAttribute('data-brand', brand);

    // Band 1
    var b1 = el('section', 'band b1'); var w1 = el('div', 'w');
    var bar = el('header', 'bar');
    var bl = el('a', 'brand'); bl.href = B.home; add(bl, el('i', 'mark'), document.createTextNode(B.name)); bl.firstChild.setAttribute('aria-hidden', 'true');
    var tl = el('a', 'tel', 'Call ' + B.phone); tl.href = 'tel:' + B.tel; tl.setAttribute('data-event', 'tel_tap_bar');
    add(bar, bl, tl);
    var intro = el('div');
    var H1 = INTENT === 'booked' ? (TRIP ? 'Your Trip Summary & Call Recording' : 'Your Discovery Call & Call Recording') : (INTENT === 'quote' ? 'Your Rate-Sheet Quote & Call Recording' : (INTENT === 'plan' ? 'Your AI Plan & Call Recording' : 'Your Call Recording & Transcript'));
    add(intro, el('h1', '', H1),
      el('p', 'lede', TRIP && (from || to) ? 'Hear the call, see the trip it captured, and read every word.' : (take.length ? 'Hear the call, see what it captured, and read every word.' : 'Hear the call and read every word.')));
    var card = el('div', 'card player');
    var aud = null;
    if (src) {
      aud = document.createElement('audio'); aud.preload = 'metadata'; aud.src = src;
      var row = el('div', 'prow');
      var play = el('button', 'play'); play.type = 'button'; play.setAttribute('aria-label', 'Play your call'); play.setAttribute('data-event', 'play_call_recording');
      var ico = svg('svg', { viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' }); var path = svg('path', { d: 'M8 5.2v13.6a1 1 0 0 0 1.5.86l10.6-6.8a1 1 0 0 0 0-1.72L9.5 4.34A1 1 0 0 0 8 5.2z' });
      ico.appendChild(path); play.appendChild(ico);
      var meta = el('div', 'pmeta'); var ptime = el('span', 'ptime', '0:00 / --:--');
      add(meta, el('b', '', 'Play your call'), ptime); add(row, play, meta);
      var seek = el('input', 'seek'); seek.type = 'range'; seek.min = '0'; seek.max = '1000'; seek.value = '0'; seek.step = '1'; seek.setAttribute('aria-label', 'Call position');
      add(card, row, seek);
      var fmt = function (s) { if (!isFinite(s) || s < 0) return '--:--'; s = Math.round(s); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); };
      var dur = function () { return isFinite(aud.duration) && aud.duration > 0 ? aud.duration : NaN; };
      var paint = function () { ptime.textContent = fmt(aud.currentTime || 0) + ' / ' + fmt(dur()); if (!seek._drag && isFinite(dur())) seek.value = String(Math.round((aud.currentTime / dur()) * 1000)); };
      var icon = function () { var on = !aud.paused && !aud.ended; path.setAttribute('d', on ? 'M7 5h4v14H7zM13 5h4v14h-4z' : 'M8 5.2v13.6a1 1 0 0 0 1.5.86l10.6-6.8a1 1 0 0 0 0-1.72L9.5 4.34A1 1 0 0 0 8 5.2z'); play.setAttribute('aria-label', on ? 'Pause your call' : 'Play your call'); };
      ['loadedmetadata', 'durationchange', 'timeupdate', 'ended'].forEach(function (ev) { aud.addEventListener(ev, paint); });
      ['play', 'pause', 'ended'].forEach(function (ev) { aud.addEventListener(ev, icon); });
      aud.addEventListener('error', function () { ptime.textContent = 'Recording is still getting ready. Try again in a minute.'; });
      play.addEventListener('click', function () { if (aud.paused) { var pr = aud.play(); if (pr && pr.catch) pr.catch(function () {}); } else aud.pause(); });
      seek.addEventListener('input', function () { seek._drag = true; if (isFinite(dur())) ptime.textContent = fmt((seek.value / 1000) * dur()) + ' / ' + fmt(dur()); });
      seek.addEventListener('change', function () { seek._drag = false; if (isFinite(dur())) aud.currentTime = (seek.value / 1000) * dur(); });
      card.appendChild(aud);
    } else {
      card.appendChild(el('p', 'pnote', 'Your recording is getting ready. Check back in a minute.'));
    }
    if (take.length) { card.appendChild(el('p', 'hl-h', INTENT === 'quote' ? 'Your Quote' : (INTENT === 'booked' ? 'Outcome' : 'Call Highlights'))); var ul = el('ul', 'take'); take.forEach(function (t) { ul.appendChild(el('li', '', t)); }); card.appendChild(ul); }
    if (turns.length) {
      var acc = el('div', 'acc'); var ab = el('button', 'acc-btn'); ab.type = 'button'; ab.setAttribute('aria-expanded', 'false'); ab.setAttribute('aria-controls', 'p12-tx'); ab.setAttribute('data-event', 'open_transcript');
      add(ab, document.createTextNode('Tap to Unfold Full Transcript'), el('span', '', '+')); ab.lastChild.setAttribute('aria-hidden', 'true');
      var tx = el('div', 'tx'); tx.id = 'p12-tx'; tx.hidden = true; var filled = false;
      ab.addEventListener('click', function () {
        if (!filled) { filled = true; turns.forEach(function (t) { var p = el('p', t[0] === 'a' ? 'a' : 'c'); add(p, el('b', '', t[0] === 'a' ? B.agent : 'Caller'), document.createTextNode(t[1])); tx.appendChild(p); }); }
        tx.hidden = !tx.hidden; ab.setAttribute('aria-expanded', String(!tx.hidden));
      });
      add(acc, ab, tx); card.appendChild(acc);
    }
    // v14 (Dec 20 2026) · Live Call Map & Quick-Trip Card: the route from this call, or one tap to check an address. The map loads only on a tap.
    var mc = el('div', 'card mcard');
    try {
      var gm = function () { var s = el('span', '', 'Google Maps'); s.setAttribute('translate', 'no'); return s; };
      var u = function (v) { return encodeURIComponent(String(v).slice(0, 160)); };
      var tap = function (tag, cls, ev, parts) { var a = el(tag, cls); if (tag === 'a') { a.target = '_blank'; a.rel = 'noopener'; } else a.type = 'button'; a.setAttribute('data-event', ev); parts.forEach(function (p) { a.appendChild(typeof p === 'string' ? document.createTextNode(p) : p); }); return a; };
      var shown = el('div', 'mc-map'); shown.hidden = true;
      var frame = function (q, name) { shown.textContent = ''; var f = document.createElement('iframe'); f.src = 'https://maps.google.com/maps?output=embed&' + q; f.title = name; f.loading = 'lazy'; f.referrerPolicy = 'no-referrer'; f.allow = 'fullscreen'; shown.appendChild(f); shown.hidden = false; };
      var dirs = function (a, z) { return 'https://www.google.com/maps/dir/?api=1&origin=' + u(a) + '&destination=' + u(z); };
      add(mc, el('h2', 'mc-h', 'Live Call Map & Quick Trips'));
      if (from && to) {
        add(mc, el('p', 'mc-r', from + ' \u2192 ' + to), miles ? el('p', 'mc-n', miles + (/mi/i.test(miles) ? '' : ' miles')) : null);
        var sm = tap('button', 'mc-go', 'textpage_show_map', ['Show the Route on ', gm()]);
        sm.addEventListener('click', function () { frame('saddr=' + u(from) + '&daddr=' + u(to), 'Route map'); sm.hidden = true; });
        var dr = tap('a', 'mc-2', 'textpage_open_directions', ['Get Directions']); dr.href = dirs(from, to);
        add(mc, sm, shown, dr);
      } else {
        var mf = el('form', 'mc-f'); mf.noValidate = true;
        var ml = el('label', '', 'Your business address, city or ZIP'); var mi = el('input'); mi.type = 'text'; mi.maxLength = 120; mi.autocomplete = 'street-address'; ml.appendChild(mi);
        var mb = tap('button', 'mc-go', 'textpage_check_address', ['Check My Address on ', gm()]); mb.type = 'submit';
        var mm = el('p', 'mc-n'); mm.setAttribute('aria-live', 'polite');
        var hub = el('div', 'mc-hubs'); hub.hidden = true;
        mf.addEventListener('submit', function (ev) {
          ev.preventDefault(); var a = mi.value.trim(); if (a.length < 3) { mm.textContent = 'Type an address, city or ZIP.'; mi.focus(); return; }
          mm.textContent = ''; frame('q=' + u(a), 'Map of the address you typed'); hub.textContent = '';
          hub.appendChild(el('p', 'mc-n', 'Tap a hub for live miles and drive time:'));
          (TRIP ? ['Milwaukee Mitchell Airport', 'O\u2019Hare Airport', 'Sky Harbor Airport'] : ['West Bend, WI', 'Waukesha, WI', 'Milwaukee, WI', 'Fond du Lac, WI']).forEach(function (h) { var x = tap('a', 'mc-2', 'textpage_hub', [h.replace(', WI', '')]); x.href = dirs(a, h); hub.appendChild(x); });
          hub.hidden = false;
        });
        add(mf, ml, mb, mm); add(mc, mf, shown, hub);
      }
      // checks the agent ran while the call was live; nothing shows when there were none
      if (code && !/^PREVIEW/.test(code)) setTimeout(function () {
        fetch('https://aivoiceagency.ai/live-checks?c=' + u(code)).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
          var L = ((j && j.checks) || []).slice(0, 6); if (!L.length) return;
          var ul2 = el('ul', 'take mc-l');
          L.forEach(function (c) {
            var t = [c.to || c.hub ? [c.from, c.to || c.hub].filter(Boolean).join(' \u2192 ') : c.from];
            if (c.miles) t.push(c.miles + ' miles'); if (c.minutes) t.push(c.minutes + ' min' + (c.traffic ? ' in live traffic' : '')); if (c.weather) t.push(c.weather);
            ul2.appendChild(el('li', '', t.filter(Boolean).join(' \u00b7 ')));
          });
          add(mc, el('p', 'hl-h', 'Live Google Checks Run During This Call'), ul2);
        }).catch(function () {});
      }, 1200);
    } catch (e) { mc.hidden = true; }
    // v13 · studio explainer slot: hidden until /assets/video/explainer.json names a real .mp4 for this brand
    var xv = el('div', 'xv'); xv.hidden = true;
    try {
      fetch('https://aivoiceagency.ai/assets/video/explainer.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (m) {
        var v = m && m[brand]; var mp4 = v && String(v.mp4 || ''); if (!/^https:\/\/[^\s"<>]+\.mp4(\?[^\s"<>]*)?$/i.test(mp4)) return;
        // Dec 19 2026: phones get the 9:16 cut, wider screens the 16:9 cut (mp4Wide); captions ride a <track> (CORS * on /assets/video/)
        var ok = function (u) { return /^https:\/\/[^\s"<>]+$/i.test(String(u || '')); };
        var wide = !(window.matchMedia && matchMedia('(max-width:767px)').matches) && /^https:\/\/[^\s"<>]+\.mp4(\?[^\s"<>]*)?$/i.test(String(v.mp4Wide || ''));
        var vid = document.createElement('video'); vid.setAttribute('playsinline', ''); vid.setAttribute('controls', ''); vid.preload = 'metadata';
        vid.setAttribute('aria-label', String(v.title || 'How It Gets Set Up for You'));
        vid.crossOrigin = 'anonymous'; vid.className = wide ? 'wide' : 'tall';
        var pos = wide ? v.posterWide : v.poster; if (ok(pos)) vid.poster = pos;
        vid.src = wide ? v.mp4Wide : mp4; vid.setAttribute('data-event', 'play_explainer_textpage');
        var vtt = wide ? v.vttWide : v.vtt;
        if (ok(vtt)) { var tk = document.createElement('track'); tk.kind = 'captions'; tk.srclang = 'en'; tk.label = 'English'; tk.src = vtt; var burned = v.captions === 'in-picture'; tk.default = !burned; vid.appendChild(tk);
          var on = function () { if (burned) return; try { if (vid.textTracks && vid.textTracks[0] && vid.textTracks[0].mode !== 'showing') vid.textTracks[0].mode = 'showing'; } catch (e) {} };
          on(); vid.addEventListener('loadedmetadata', on); }
        add(xv, el('p', 'hl-h', String(v.title || 'How It Gets Set Up for You')), vid);
        if (v.note) xv.appendChild(el('p', 'xv-note', String(v.note)));
        xv.hidden = false;
      }, function () {});
    } catch (e) {}
    var col = el('div', 'col'); add(col, card);
    var g1 = el('div', 'g1'); add(g1, intro, col);
    add(w1, bar, g1); b1.appendChild(w1);

    // Band 2 · the map card, loaded on a tap; a trip call also shows what it captured
    var b2 = el('section', 'band b2'); var w2 = el('div', 'w');
    var g2 = el('div', 'g2'); g2.appendChild(mc);
    var tFacts = TRIP ? [['Rate quoted', given(R['Trip total'])], ['Vehicle', given(R.Vehicle)], ['Passengers', given(R.Passengers)], ['Bags', given(R.Bags)], ['Date', given(R.Date)], ['Time', given(R.Time)], ['Flight', given(R.Flight)]].filter(function (x) { return x[1]; }) : [];
    if (tFacts.length) {
      var tc = el('div', 'trip'); tc.appendChild(el('h2', 'mc-h', 'Your Trip Details'));
      var dl = el('dl', 'facts'); tFacts.forEach(function (x) { var d = el('div'); add(d, el('dt', '', x[0]), el('dd', '', x[1])); dl.appendChild(d); }); tc.appendChild(dl);
      if (given(R['Trip total'])) tc.appendChild(el('p', 'fine', 'Quoted from our demo fleet rate sheet. Set up for your company, it quotes strictly from your approved rate sheet.'));
      g2.appendChild(tc); g2.className = 'g2 two';
    }
    w2.appendChild(g2); b2.appendChild(w2);

    // Band 3 · what happened, in three plain cards
    var b3 = el('section', 'band b3'); var w3 = el('div', 'w');
    var row3 = function (re) { for (var i = 0; i < sum.length; i++) if (re.test(sum[i][0])) return sum[i][1]; return ''; };
    var need = row3(/need|asked|reason|about|request|^trip|route/i) || (from || to ? 'A ride' + (from ? ' from ' + from : '') + (to ? ' to ' + to : '') + '.' : '') || (turns.length ? 'Every word you said is saved in the transcript above.' : 'Your call is saved on this page.');
    var did = row3(/\bdid\b|action|outcome|result|quote|total|booked/i) || (booked ? 'Booked your time: ' + booked + '.' : '') || (TRIP && given(R['Trip total']) ? 'Quoted your trip at ' + given(R['Trip total']) + '.' : '') || 'Answered your call and put the recording on this page.';
    var next = booked || INTENT === 'booked' ? (TRIP ? 'Your trip details go to the team. Call us if anything changes.' : 'We call you at the time you picked. Have your questions ready.') : 'Pick a time for your 20-minute Discovery Call. We map your setup with you.';
    var dot = function (v) { return /[.!?]$/.test(v) ? v : v + '.'; };
    var cards = el('ol', 'cards');
    [['What You Asked For', need], ['What ' + B.agent + ' Did', did], ['What Happens Next', next]].forEach(function (c) { var li = el('li', 'box'); add(li, el('h3', '', c[0]), el('p', '', dot(plain(c[1])))); cards.appendChild(li); });
    add(w3, el('h2', '', 'Your Call in 3 Quick Points'), cards, xv);
    var fold = function (label, ev, body) { var d = el('details', 'uf'); var h = el('summary', '', label); h.setAttribute('data-event', ev); add(d, h, body); return d; };
    var how = el('div', 'uf-b');
    add(how, el('h3', '', B.head)); var hl = el('ul', 'how');
    B.cards.forEach(function (c) { var li = el('li'); add(li, el('b', '', c[0]), el('span', '', c[1])); hl.appendChild(li); }); how.appendChild(hl);
    add(how, el('h3', '', 'How Fast You Go Live')); var steps = el('ol', 'how');
    ['Keep your existing phone number.', 'Dialed in and tested on 90 days of your call recordings.', 'Month to month.'].forEach(function (t) { steps.appendChild(el('li', '', t)); }); how.appendChild(steps);
    var lead = el('div', 'uf-b lead'); lead.appendChild(el('p', '', 'Want your setup checklist before our call? Tell us where to send it.'));
    var form = el('form'); form.noValidate = true;
    var mk = function (label, name, type, ac) { var l = el('label', '', label); var i = el('input'); i.name = name; i.type = type; i.autocomplete = ac; i.maxLength = 120; if (type === 'email') i.inputMode = 'email'; l.appendChild(i); return l; };
    var lc = mk('Company Name', 'company', 'text', 'organization'); var le = mk('Best Email', 'email', 'email', 'email');
    var go = el('button', 'go', 'Send My Checklist'); go.type = 'submit'; go.setAttribute('data-event', 'checklist_submit_textpage');
    var msg = el('p', 'msg'); msg.setAttribute('aria-live', 'polite');
    add(form, lc, le, go, msg); lead.appendChild(form); lead.appendChild(el('p', 'opt', 'Optional. It only goes to our setup team.'));
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var co = lc.lastChild.value.replace(/\s+/g, ' ').trim(); var em = le.lastChild.value.trim();
      if (!co) { msg.className = 'msg bad'; msg.textContent = 'Add your company name.'; lc.lastChild.focus(); return; }
      if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,24}$/i.test(em)) { msg.className = 'msg bad'; msg.textContent = 'Add an email like name@company.com.'; le.lastChild.focus(); return; }
      go.disabled = true; msg.className = 'msg'; msg.textContent = 'Sending...';
      var done = function (ok) { go.disabled = false; msg.className = ok ? 'msg ok' : 'msg bad'; msg.textContent = ok ? 'Got it. Your setup checklist is on its way to your inbox.' : 'That did not go through. Please try again.'; if (ok) form.reset(); };
      try {
        fetch(API + '/api/portal-lead', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ step: 'checklist', brand: brand, code: code, company: co, email: em }) })
          .then(function (r) { return r.json().catch(function () { return { ok: r.ok }; }); }).then(function (j) { done(!!(j && j.ok)); }, function () {
            // The page can run in a sandbox where a cross-site answer cannot be read. Send it as a plain post instead.
            fetch((API || 'https://' + host) + '/api/portal-lead', { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ step: 'checklist', brand: brand, code: code, company: co, email: em }) })
              .then(function () { done(true); }, function () { done(false); });
          });
      } catch (e) { done(false); }
    });
    add(w3, fold('See What It Does for Your Business', 'unfold_textpage_how', how), fold('Get Your Setup Checklist', 'unfold_textpage_checklist', lead)); b3.appendChild(w3);

    // Band 4 · the price and one button
    var b4 = el('section', 'band b4'); var w4 = el('div', 'w');
    var cta = el('a', 'cta', 'Book Your 20-Minute Discovery Call'); cta.href = bookUrl; cta.setAttribute('data-event', 'book_click_textpage');
    add(w4, el('h2', 'big', '$497/month + talk time'), el('p', 'terms', '100% Done-For-You · Month to month · Keep your existing phone number · One-time setup scoped on your call'), cta);
    var foot = el('footer', 'foot'); var nav = el('nav'); nav.setAttribute('aria-label', 'Our three brands');
    [['aivoiceagency.ai', 'https://aivoiceagency.ai/'], ['aichauffeur.ai', 'https://aichauffeur.ai/'], ['ai100x.ai', 'https://ai100x.ai/']].forEach(function (x) { var a = el('a', '', x[0]); a.href = x[1]; nav.appendChild(a); });
    var fw = el('div', 'w'); add(fw, el('b', '', 'One team, three brands'), nav, el('p', '', 'Google Maps\u2122 is a trademark of Google LLC.')); foot.appendChild(fw);
    b4.appendChild(w4);

    add(root, b1, b2, b3, b4, foot);

    // ---------- swap: stop the first draft's audio, take it off the page, show the bands ----------
    $$('audio,video').forEach(function (m) { try { m.pause(); m.removeAttribute('controls'); } catch (e) {} });
    Array.prototype.slice.call(document.body.children).forEach(function (n) { if (!/^(SCRIPT|STYLE|LINK)$/.test(n.tagName)) n.parentNode.removeChild(n); });
    document.body.removeAttribute('style'); document.body.className = 'p12-on';
    document.body.insertBefore(root, document.body.firstChild);
    if (aud) paint();
  } catch (err) {
    document.body.classList.add('p12-off');
  }
  // words law (Dec 18 2026): any older rate-sheet line still in the page reads the approved words
  try {
    var NEW_RS = 'Quoted from our demo fleet rate sheet. Set up for your company, it quotes strictly from your approved rate sheet.';
    var tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null), tn, fix = [];
    while ((tn = tw.nextNode())) { if (/\bsample (rate sheet|call)\b|sample rate sheet/i.test(tn.nodeValue) && !/^(SCRIPT|STYLE)$/.test(tn.parentNode.nodeName)) fix.push(tn); }
    fix.forEach(function (n) {
      n.nodeValue = /rate sheet/i.test(n.nodeValue)
        ? n.nodeValue.replace(/This quote used a sample rate sheet\.?\s*(Set up for your company, it quotes your rates\.?)?/i, NEW_RS).replace(/\bsample rate sheet\b/ig, 'demo fleet rate sheet')
        : n.nodeValue.replace(/\bsample call\b/ig, 'recorded call');
    });
  } catch (e) {}
})();
