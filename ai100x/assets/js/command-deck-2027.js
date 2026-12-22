/* command-deck-2027.js · BOX-001 (Dec 21 2026) · ai100x.ai Screen 1: the Command Deck. Plain JS, no packages.
   1. Business lookup: starts at 2 letters, waits 250 ms, stops at 6 suggestion requests a visit. A pick sends
      the place id with the same session for ONE details call. Nothing typed is stored, logged or put in a link.
   2. The routing trace: three branches, one cobalt line to the closest OPEN one. Drawn in the page, 0 network
      calls. Tap a branch to open or close it and the line moves. It draws once and holds. Nothing loops.
   3. "Check Live Drive Times" and the roof check spend a lookup only when tapped. Offline, over a daily cap or
      on any error the page keeps a labeled "Typical example".
   4. The callback: the looked-up kind of business and city (never the business name) ride along in the one
      field the callback already takes. The phone bar itself is callback-inline-2027.js, unchanged.
   The page paints its example in the HTML, so the deck reads right before this file runs.
   Clicks are counted by the site's one tracking file through each button's data-event. */
(function () {
  'use strict';
  var d = document;

  /* a browser Talk Live call lights the card it sits in (aurora-governor.js listens for au:work / au:idle) */
  d.addEventListener('pwc', function (e) {
    var t = e.detail && e.detail.type, card = e.target && e.target.closest ? e.target.closest('.au') : null;
    var n = t === 'connecting' || t === 'live' ? 'work' : (t === 'ended' || t === 'fail' || t === 'micoff' ? 'idle' : '');
    if (card && n) { try { card.dispatchEvent(new CustomEvent('au:' + n, { bubbles: true })); } catch (x) {} }
  });

  var deck = d.getElementById('deck'); if (!deck) return;
  var by = function (id) { return d.getElementById(id); };
  var q = by('cd-q'), list = by('cd-list'), tag = by('cd-tag'), nameEl = by('cd-name'), kindEl = by('cd-kind'), note = by('cd-note');
  var more = by('cd-more'), liveBtn = by('cd-live'), roofBtn = by('cd-roof'), trace = by('cd-trace'), brBox = by('cd-br'), out = by('cd-out');
  if (!q || !list || !tag || !nameEl || !kindEl || !note || !more || !liveBtn || !roofBtn || !trace || !brBox || !out) return;
  var svg = trace.querySelector('svg');
  var HOST = /(^|\.)aivoiceagency\.ai$/.test(location.hostname) ? '' : 'https://aivoiceagency.ai';
  /* the four example shops the live drive-time check knows (the server's "sewi" group) */
  var HUBS = [['West Bend', 43.4253, -88.1834], ['Waukesha', 43.0117, -88.2315], ['Milwaukee', 43.0389, -87.9065], ['Fond du Lac', 43.7730, -88.4470]];
  var NEAR = 150, MAX_ASKS = 6, WAIT = 250, CARRY = true; /* CARRY: send the kind of business and city with the callback */
  var EX_NAME = nameEl.textContent, EX_TAG = tag.textContent, RESTING = 'The live lookup is resting. This is a typical example.', FINDING = 'Finding it on the map…';
  var EX_ROWS = [{ name: 'Waukesha', open: false }, { name: 'Milwaukee', open: true }, { name: 'Madison', open: true }];
  var rows = EX_ROWS.map(function (r) { return { name: r.name, open: r.open }; });
  var cur = null, ctx = null, busy = 0, asks = 0, seq = 0, gen = 0, timer = 0, items = [], active = -1, sess = token();

  function token() {
    try { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (e) {}
    var s = ''; while (s.length < 32) s += Math.random().toString(36).slice(2); return s.slice(0, 32);
  }
  function fire(n) { try { deck.dispatchEvent(new CustomEvent('au:' + n, { bubbles: true })); } catch (e) {} }
  function work() { busy += 1; if (busy === 1) fire('work'); }
  function rest() { busy = Math.max(0, busy - 1); if (!busy) fire('done'); }
  function post(b) {
    var c = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (c) c.abort(); }, 9000);
    return fetch(HOST + '/api/maps-twist', { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b), signal: c ? c.signal : undefined })
      .then(function (r) { clearTimeout(t); return r.json(); }, function (e) { clearTimeout(t); throw e; });
  }
  function far(a, b) { var r = Math.PI / 180, x = Math.sin((b[0] - a[0]) * r / 2), y = Math.sin((b[1] - a[1]) * r / 2); return 7917.6 * Math.asin(Math.sqrt(x * x + Math.cos(a[0] * r) * Math.cos(b[0] * r) * y * y)); }
  function gmaps() { var s = d.createElement('span'); s.setAttribute('translate', 'no'); s.textContent = 'Google Maps'; return s; }
  /* note line. gm = end it with the Google Maps name, kept in one piece and never translated */
  function say(text, gm) {
    note.textContent = text || '';
    if (text && gm) { note.appendChild(gmaps()); note.appendChild(d.createTextNode('.')); }
  }
  function num(v) { return Number(v).toLocaleString('en-US'); }

  /* ---------- 2. the routing trace ---------- */
  function chosen() { for (var i = 0; i < rows.length; i++) if (rows[i].open) return i; return -1; }
  function draw(animate) {
    if (!svg) return;
    var box = trace.getBoundingClientRect(), W = Math.max(120, Math.round(box.width) || 318), H = svg.getBoundingClientRect().height || 30;
    var cx = W / 2, top = 6, btns = brBox.querySelectorAll('.br'), go = chosen(), p = svg.querySelectorAll('path'), dot = svg.querySelector('circle');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    function line(i) {
      var r = btns[i] ? btns[i].getBoundingClientRect() : null;
      var x = r && r.width ? r.left - box.left + r.width / 2 : W * (i + 0.5) / 3;
      return 'M' + cx + ' ' + top + 'C' + cx + ' ' + (H * 0.7).toFixed(1) + ' ' + x.toFixed(1) + ' ' + (H * 0.4).toFixed(1) + ' ' + x.toFixed(1) + ' ' + H;
    }
    for (var i = 0; i < 3; i++) if (p[i]) p[i].setAttribute('d', line(i));
    if (dot) { dot.setAttribute('cx', cx); dot.setAttribute('cy', top); }
    var g = p[3]; if (!g) return;
    if (go < 0) { g.style.display = 'none'; return; }
    g.style.display = ''; g.setAttribute('d', line(go));
    if (!animate || !g.getTotalLength) { g.style.strokeDasharray = ''; g.style.strokeDashoffset = ''; return; }
    var L = g.getTotalLength();
    g.style.transition = 'none'; g.style.strokeDasharray = L; g.style.strokeDashoffset = L;
    g.getBoundingClientRect(); /* one layout read so the draw starts from the caller dot */
    g.style.transition = ''; g.style.strokeDashoffset = 0;
  }
  function paint(animate) {
    var go = chosen();
    brBox.textContent = '';
    rows.forEach(function (r, i) {
      var b = d.createElement('button'), n = d.createElement('b'), s = d.createElement('span');
      var extra = !r.open ? '' : (r.min != null ? ' · ' + r.min + ' min' : (r.mi != null ? ' · ' + r.mi + ' mi' : ''));
      b.type = 'button'; b.className = 'br' + (i === go ? ' go' : ''); b.setAttribute('data-i', i); b.setAttribute('data-event', 'toggle_branch_deck');
      b.setAttribute('aria-pressed', r.open ? 'true' : 'false'); b.title = r.name;
      n.textContent = r.name; s.textContent = (r.open ? 'Open' : 'Closed') + extra;
      b.appendChild(n); b.appendChild(s); brBox.appendChild(b);
    });
    out.textContent = go < 0 ? 'All closed. Books the next opening.' : 'Rings ' + rows[go].name;
    draw(animate);
  }
  brBox.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.br') : null; if (!b) return;
    var i = Number(b.getAttribute('data-i')); if (!rows[i]) return;
    rows[i].open = !rows[i].open; paint(true);
    var again = brBox.querySelector('.br[data-i="' + i + '"]'); if (again) again.focus({ preventScroll: true });
  });
  if ('ResizeObserver' in window) new ResizeObserver(function () { draw(false); }).observe(trace);
  else window.addEventListener('resize', function () { draw(false); });

  /* ---------- 1. the business lookup ---------- */
  function opts() { return list.querySelectorAll('[role=option]'); }
  function closeList() { list.hidden = true; list.textContent = ''; items = []; active = -1; q.setAttribute('aria-expanded', 'false'); q.removeAttribute('aria-activedescendant'); }
  function mark(i) {
    var o = opts(); active = i;
    [].forEach.call(o, function (li, k) { li.setAttribute('aria-selected', k === i ? 'true' : 'false'); });
    if (i >= 0 && o[i]) { q.setAttribute('aria-activedescendant', o[i].id); o[i].scrollIntoView({ block: 'nearest' }); }
    else q.removeAttribute('aria-activedescendant');
  }
  function openList(s) {
    items = s.slice(0, 5); list.textContent = '';
    items.forEach(function (it, i) {
      var li = d.createElement('li'); li.id = 'cd-o' + i; li.setAttribute('role', 'option'); li.setAttribute('aria-selected', 'false');
      li.setAttribute('data-i', i); li.setAttribute('data-event', 'pick_business_deck');
      li.appendChild(d.createTextNode(String(it.text || '')));
      if (it.secondary) { var sm = d.createElement('small'); sm.textContent = String(it.secondary); li.appendChild(sm); }
      list.appendChild(li);
    });
    var src = d.createElement('li'); src.className = 'cd-by'; src.setAttribute('role', 'presentation');
    src.appendChild(d.createTextNode('Source: ')); src.appendChild(gmaps()); list.appendChild(src);
    list.hidden = false; active = -1; q.setAttribute('aria-expanded', 'true');
  }
  /* a new choice: answers still on the way for the last business are dropped, and both buttons are free again */
  function turn() { gen += 1; hold(false); }
  function hold(on) { liveBtn.disabled = on; roofBtn.disabled = on; }
  /* what the branches on the card are right now: live drive times keep their Google Maps name beside them */
  function label() {
    if (!cur) say('');
    else if (rows.some(function (r) { return r.min != null; })) say('Live drive times from ', true);
    else say(rows.some(function (r) { return r.mi != null; }) ? 'Example branches near you. Miles are a rough guess. Tap one to open or close it.' : 'Example branches. Tap one to open or close it.');
  }
  function example(why) {
    turn(); cur = null; ctx = null; tag.textContent = EX_TAG; nameEl.textContent = EX_NAME; kindEl.textContent = ''; kindEl.hidden = true;
    more.hidden = true; liveBtn.hidden = true; roofBtn.hidden = true;
    rows = EX_ROWS.map(function (r) { return { name: r.name, open: r.open }; }); paint(false);
    say(why || '');
  }
  function suggest(text) {
    if (asks >= MAX_ASKS) { closeList(); say('That is the limit for one visit. Tap a branch to try the routing.'); return; }
    asks += 1; var my = ++seq; work();
    post({ action: 'places', mode: 'suggest', input: text, session: sess }).then(function (j) {
      if (my !== seq) return;
      var s = j && j.ok && j.live && !j.example && Array.isArray(j.suggestions) ? j.suggestions.filter(function (x) { return x && x.placeId && x.text; }) : [];
      if (!s.length) { closeList(); if (!cur) say(j && j.example ? RESTING : 'No match yet. Keep typing, or try the example below.'); return; }
      if (!cur) say('');
      openList(s);
    }).catch(function () { if (my === seq) { closeList(); if (!cur) say(RESTING); } }).then(rest);
  }
  function clean(v, n) { return String(v == null ? '' : v).replace(/[^A-Za-z0-9 ,.&'\/-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n); }
  function setBiz(b) {
    turn(); cur = b; tag.textContent = 'Your business'; nameEl.textContent = b.name;
    var place = [b.city, b.state].filter(Boolean).join(', '), meta = [b.kind, place].filter(Boolean).join(' · ');
    kindEl.textContent = meta; kindEl.hidden = !meta;
    var kind = clean(b.kind, 60), city = clean(place, 60);
    ctx = kind || city ? { kind: kind, city: city } : null;
    var near = false;
    if (b.at) {
      var order = HUBS.map(function (h) { return { name: h[0], d: far(b.at, [h[1], h[2]]) * 1.22 }; }).sort(function (x, y) { return x.d - y.d; });
      near = order[0].d <= NEAR;
      if (near) rows = order.slice(0, 3).map(function (o, i) { return { name: o.name, mi: o.d < 10 ? o.d.toFixed(1) : String(Math.round(o.d)), open: i !== 0 }; });
    }
    if (!near) rows = [{ name: b.city || 'Main', open: false }, { name: 'Location 2', open: true }, { name: 'Location 3', open: true }];
    liveBtn.hidden = !near; roofBtn.hidden = !(b.roof || /roof|solar/i.test(b.kind || '')) || !b.at; more.hidden = liveBtn.hidden && roofBtn.hidden;
    paint(true); label();
  }
  function pick(it) {
    closeList(); q.value = it.text; turn(); var my = ++seq, mine = gen; work(); say(FINDING);
    hold(true); /* no paid tap for the last business while the new one loads */
    post({ action: 'places', mode: 'pick', placeId: it.placeId, session: sess }).then(function (j) {
      if (my !== seq) return;
      if (!j || !j.ok || !j.live || j.example) { example(RESTING); return; }
      var lat = Number(j.lat), lng = Number(j.lng);
      setBiz({ name: String(it.text), kind: String(it.category || ''), roof: !!it.roofCheck, city: String(j.city || ''), state: String(j.state || ''), at: isFinite(lat) && isFinite(lng) ? [lat, lng] : null });
    }).catch(function () { if (my === seq) example(RESTING); })
      .then(function () {
        rest(); sess = token(); /* a pick ends the typing session */
        if (mine !== gen) return;
        hold(false); if (note.textContent === FINDING) label(); /* typing moved on before this pick answered: the card keeps its business */
      });
  }
  q.addEventListener('input', function () {
    clearTimeout(timer);
    /* the lookup takes plain words: letters, numbers and normal punctuation */
    var t = q.value.replace(/[\u0000-\u001f<>{}\[\]\\|^`~]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (t.length < 2 || !/[0-9A-Za-z\u00C0-\uFFFF]/.test(t)) { seq++; closeList(); return; }
    timer = setTimeout(function () { suggest(t); }, WAIT);
  });
  q.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closeList(); return; }
    if (list.hidden || !items.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); mark((active + 1) % items.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); mark((active - 1 + items.length) % items.length); }
    else if (e.key === 'Enter') { e.preventDefault(); pick(items[active < 0 ? 0 : active]); }
  });
  /* keep the keyboard focus in the box while a suggestion is tapped */
  list.addEventListener('pointerdown', function (e) { e.preventDefault(); });
  list.addEventListener('mousedown', function (e) { e.preventDefault(); });
  list.addEventListener('click', function (e) {
    var li = e.target.closest ? e.target.closest('li[data-i]') : null; if (!li) return;
    var it = items[Number(li.getAttribute('data-i'))]; if (it) pick(it);
  });
  q.addEventListener('blur', function () { setTimeout(function () { if (d.activeElement !== q) closeList(); }, 150); });

  /* ---------- 3. the two taps that spend a lookup ---------- */
  liveBtn.addEventListener('click', function () {
    if (!cur || !cur.at || liveBtn.disabled) return;
    var off = 'Typical example. Live drive times are resting right now.', mine = gen;
    liveBtn.disabled = true; work(); say('Checking live drive times…');
    post({ action: 'matrix', group: 'sewi', lat: cur.at[0], lng: cur.at[1] }).then(function (j) {
      if (mine !== gen) return;
      var all = j && j.ok && j.live && !j.example && Array.isArray(j.all) ? j.all.filter(function (r) { return r && r.name && isFinite(Number(r.minutes)); }) : [];
      if (!all.length) { say(off); return; }
      var was = {}; rows.forEach(function (r) { was[r.name] = r.open; });
      rows = all.map(function (r) { return { name: String(r.name), mi: String(r.miles), min: Math.round(Number(r.minutes)), open: was[r.name] !== false }; })
        .sort(function (a, b) { return a.min - b.min; }).slice(0, 3);
      paint(true); label();
    }).catch(function () { if (mine === gen) say(off); }).then(function () { rest(); if (mine === gen) liveBtn.disabled = false; });
  });
  roofBtn.addEventListener('click', function () {
    if (!cur || !cur.at || roofBtn.disabled) return;
    function line(sq, sun) { return num(sq) + ' sq ft of roof · about ' + num(sun) + ' hours of sun a year.'; }
    var off = 'Typical example: ' + line(1450, 3800), mine = gen;
    roofBtn.disabled = true; work(); say('Checking the roof…');
    post({ action: 'solar', lat: cur.at[0], lng: cur.at[1] }).then(function (j) {
      if (mine !== gen) return;
      var ok = j && j.ok && Number(j.roofSqFt) > 0 && Number(j.sunshineHours) > 0;
      if (ok && j.live && !j.example) say(line(j.roofSqFt, j.sunshineHours) + ' Roof data from ', true);
      else if (ok) say('Typical example: ' + line(j.roofSqFt, j.sunshineHours));
      else say(off);
    }).catch(function () { if (mine === gen) say(off); }).then(function () { rest(); if (mine === gen) roofBtn.disabled = false; });
  });

  /* ---------- 4. the callback carries the kind of business and the city, never the name ---------- */
  if (CARRY && window.fetch && !window.__cdCallback) {
    window.__cdCallback = 1;
    var plain = window.fetch;
    window.fetch = function (u, o) {
      try {
        if (ctx && o && String(o.method || '').toUpperCase() === 'POST' && typeof o.body === 'string' && /\/api\/callback(\?|$)/.test(String(u))) {
          var b = JSON.parse(o.body);
          if (b && typeof b === 'object' && !b.question) {
            b.question = ('Business kind: ' + (ctx.kind || 'not given') + '. City: ' + (ctx.city || 'not given') + '.').slice(0, 300);
            o = Object.assign({}, o, { body: JSON.stringify(b) });
          }
        }
      } catch (e) {}
      return plain.call(window, u, o);
    };
  }

  /* draw the cobalt line once, after the page has loaded, then hold it */
  function first() { paint(true); }
  if (d.readyState === 'complete') first(); else window.addEventListener('load', first);
})();
