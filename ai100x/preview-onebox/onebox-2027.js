/* onebox-2027.js · ai100x.ai/preview-onebox/ (noindex preview). Vanilla JS, no libraries.
   1) update_call_flow_map(spec): the 12-tile self-drawing call-flow map drawer (cap 24 tiles).
   2) A plain keyword planner that turns chips and typed words into a map, the same way every time.
   3) Talk or type: browser dictation fills the box. A pause never sends. Only Build / Ask sends.
   Answers come from the existing answer service (brand ai100x, src band). No new server files. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var map = $('cf-map'); if (!map || map.__ob) return; map.__ob = 1;
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Pillar 4 · the call-flow map drawer ---------- */
  var TILES = { caller: 'Caller', ava: 'AVA Answers', question: 'Answers Questions', book: 'Books the Job',
    calendar: 'Your Calendar', software: 'Your Software', text: 'Text Recap', live_transfer: 'Live Transfer',
    department: 'Right Department', location: 'Location', voicemail: 'Takes a Message', team: 'Your Team' };
  var NS = 'http://www.w3.org/2000/svg', MAX = 24, seen = {}, last = null, sig = '';
  function lines(spec, draw) {
    var old = map.querySelector('svg'); if (old) map.removeChild(old);
    var svg = document.createElementNS(NS, 'svg'), box = map.getBoundingClientRect();
    svg.setAttribute('aria-hidden', 'true');
    (spec.edges || []).forEach(function (e, i) {
      var a = map.querySelector('[data-id="' + e[0] + '"]'), b = map.querySelector('[data-id="' + e[1] + '"]');
      if (!a || !b) return;
      var ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
      var x1 = ra.left + ra.width / 2 - box.left, y1 = ra.bottom - box.top, x2 = rb.left + rb.width / 2 - box.left, y2 = rb.top - box.top, ym = (y1 + y2) / 2;
      var p = document.createElementNS(NS, 'path');
      p.setAttribute('d', 'M' + x1 + ' ' + y1 + 'C' + x1 + ' ' + ym + ' ' + x2 + ' ' + ym + ' ' + x2 + ' ' + y2);
      svg.appendChild(p);
      if (draw && !calm) {
        var len = Math.ceil(p.getTotalLength ? p.getTotalLength() : 60);
        p.style.strokeDasharray = len; p.style.strokeDashoffset = len; p.style.transitionDelay = (120 + i * 45) + 'ms';
        requestAnimationFrame(function () { requestAnimationFrame(function () { p.style.strokeDashoffset = 0; }); });
      }
    });
    map.insertBefore(svg, map.firstChild);
  }
  function update_call_flow_map(spec) {
    var nodes = ((spec && spec.nodes) || []).filter(function (n) { return n && TILES[n.type]; }).slice(0, MAX);
    var s = JSON.stringify([nodes, spec && spec.edges]); if (s === sig) return nodes.length; sig = s;
    var ids = {}, rows = {}, now = {};
    nodes.forEach(function (n) { ids[n.id] = 1; (rows[n.row] = rows[n.row] || []).push(n); });
    last = { nodes: nodes, edges: ((spec && spec.edges) || []).filter(function (e) { return ids[e[0]] && ids[e[1]]; }) };
    map.textContent = '';
    Object.keys(rows).sort(function (a, b) { return a - b; }).forEach(function (r, ri) {
      var row = document.createElement('div'); row.className = 'cf-row';
      rows[r].forEach(function (n) {
        var t = document.createElement('div'); t.className = 'cf-tile'; t.setAttribute('role', 'listitem');
        t.setAttribute('data-id', n.id); t.setAttribute('data-type', n.type);
        t.textContent = String(n.label || TILES[n.type]).slice(0, 40); now[n.id] = 1;
        if (seen[n.id] || calm) t.classList.add('on'); else setTimeout(function () { t.classList.add('on'); }, 40 + ri * 80);
        row.appendChild(t);
      });
      map.appendChild(row);
    });
    seen = now; lines(last, true);
    return nodes.length;
  }
  window.update_call_flow_map = update_call_flow_map;
  var rz; window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { if (last) lines(last, false); }, 120); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (last) lines(last, false); });

  /* ---------- the planner: words in, the same map out every time ---------- */
  var WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  var TOOLS = [[/service\s?titan/, 'ServiceTitan'], [/jobber/, 'Jobber'], [/house\s?call\s?pro/, 'Housecall Pro'], [/hubspot/, 'HubSpot'], [/salesforce/, 'Salesforce'], [/google calendar/, 'Google Calendar']];
  function read(text) {
    var t = String(text || '').toLowerCase(), st = { loc: 0 };
    var m = t.match(/(\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:[a-z-]+\s+)?(?:locations?|stores?|shops?|branch(?:es)?|offices?|clinics?|sites?)\b/);
    if (m) st.loc = Math.min(999, WORDS[m[1]] || parseInt(m[1], 10) || 0);
    else if (/multi-?\s?location|locations|branches|franchise|every (?:store|shop|location)/.test(t)) st.loc = 3;
    st.after = /after[- ]?hours|night|weekend|overflow|missed|busy|closed|back ?up/.test(t);
    st.ad = /\bads?\b|ad[- ]lead|\bforms?\b|call ?back|facebook|new leads?/.test(t);
    st.urgent = /urgent|emergenc|transfer|upset|manager|no heat|leak|flood|right away/.test(t);
    st.dept = /departments?|billing|parts|dispatch|sales team|service team/.test(t);
    st.vm = /voice ?mail|message/.test(t);
    st.price = /\$|price|cost|497|talk time|how much|meter/.test(t);
    TOOLS.forEach(function (x) { if (!st.sw && x[0].test(t)) st.sw = x[1]; });
    return st;
  }
  function plan(st) {
    var N = [], E = [], prev;
    function add(row, id, type, label) { N.push({ id: id, type: type, row: row, label: label }); return id; }
    add(1, 'caller', 'caller', st.ad ? 'New Ad Lead Asks for a Call' : st.after ? 'After-Hours Caller' : 'Caller');
    add(2, 'ava', 'ava', st.ad ? 'AVA Calls Back in 5 Seconds' : st.price ? 'AVA · One Shared Brain' : 'AVA Answers'); E.push(['caller', 'ava']);
    prev = ['ava'];
    if (st.loc > 1) {
      prev = [];
      for (var i = 1; i <= Math.min(st.loc, 3); i++) {
        var more = st.loc > 3 && i === 3;
        prev.push(add(3, 'loc' + (more ? 'more' : i), 'location', more ? '+ ' + (st.loc - 2) + ' More' : 'Location ' + i)); E.push(['ava', prev[prev.length - 1]]);
      }
    }
    add(4, 'question', 'question', 'Answers Questions'); prev.forEach(function (p) { E.push([p, 'question']); });
    add(5, 'book', 'book', st.ad ? 'Books the Visit' : 'Books the Job'); E.push(['question', 'book']);
    if (st.urgent) { add(5, 'lt', 'live_transfer', 'Live Transfer'); E.push(['question', 'lt']); }
    if (st.vm) { add(5, 'vm', 'voicemail', 'Takes a Message'); E.push(['question', 'vm']); }
    add(6, 'calendar', 'calendar', 'Your Calendar'); E.push(['book', 'calendar']);
    add(6, 'software', 'software', st.sw || 'Your Software'); E.push(['book', 'software']);
    var dept = st.dept || st.price;
    if (dept) { add(6, 'dept', 'department', st.price && !st.dept ? 'Specialist Agents' : 'Right Department'); E.push([st.urgent ? 'lt' : 'question', 'dept']); }
    add(7, 'text', 'text', st.price ? 'Report Every Month' : 'Text Recap to You'); E.push(['calendar', 'text'], ['software', 'text']);
    if (st.urgent || st.vm || st.dept) {
      add(7, 'team', 'team', 'Your Team');
      if (st.urgent && !st.dept) E.push(['lt', 'team']);
      if (st.vm) E.push(['vm', 'team']);
      if (st.dept) E.push(['dept', 'team']);
    }
    return { nodes: N, edges: E };
  }
  var OFFER = '$497/month + talk time · 100% Done-For-You · Month to month · Keep your existing phone number · One-time setup scoped on your call';
  function words(st) {
    var L = [];
    L.push(st.ad ? 'A new ad lead checks the box and asks for a call.' : st.after ? 'A caller rings after hours or while your team is busy.' : 'A caller rings your number.');
    L.push(st.ad ? 'AVA calls back in about 5 seconds.' : 'AVA answers in your company name.');
    if (st.loc > 1) L.push('The call goes to the right one of your ' + st.loc + ' locations. Each keeps its own number.');
    L.push('AVA answers questions with your hours, your service area and your prices.');
    L.push('AVA books the next open time on your calendar' + (st.sw ? ' and sends it to ' + st.sw + '.' : '.'));
    if (st.urgent) L.push('Urgent callers get a Live Transfer With a 10-Second Heads-Up to your team.');
    if (st.vm) L.push('AVA takes a message for your team.');
    if (st.price) L.push('One shared talk time meter runs every agent, like an electric meter.');
    L.push('You get a text recap right after the call.');
    return 'My AI100X call-flow plan\n' + L.map(function (x, i) { return (i + 1) + '. ' + x; }).join('\n') + '\n\n' + OFFER +
      '\nBook Your 20-Minute Discovery Call: https://ai100x.ai/book/';
  }

  /* ---------- the console ---------- */
  var form = $('ob-form'), box = $('ob-q'), go = $('ob-go'), mic = $('ob-mic'), hint = $('ob-hint'), chips = $('ob-chips');
  var you = $('ob-you'), ava = $('ob-ava'), tag = $('ob-tag'), say = $('cf-say'), copy = $('ob-copy');
  var chipPlan = '', state = read('');
  function redraw() {
    var txt = (chipPlan + ' ' + box.value).trim();
    state = read(txt);
    var n = update_call_flow_map(plan(state));
    tag.textContent = txt ? 'Your call' : 'Typical example';
    say.textContent = 'Map updated. ' + n + ' steps.';
  }
  box.addEventListener('input', redraw);
  box.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });

  var HOME = 'https://aivoiceagency.ai', hn = location.hostname;
  var API = (/(^|\.)aivoiceagency\.ai$/.test(hn) ? '' : HOME) + '/api/ask';
  var FALL = 'Our team can map that with you. Book your Discovery Call and we will walk through it.';
  var busy = false, cid = '', MAX_ASKS = 12;
  function count() { try { return parseInt(sessionStorage.getItem('ob_asks') || '0', 10) || 0; } catch (e) { return 0; } }
  function bump() { try { sessionStorage.setItem('ob_asks', String(count() + 1)); } catch (e) {} }
  function show(q, a) { you.hidden = false; you.textContent = q; ava.textContent = a; }
  function ask(q) {
    q = String(q || '').replace(/\s+/g, ' ').trim().slice(0, 400);
    if (!q || busy) return;
    if (count() >= MAX_ASKS) { show(q, FALL); return; }
    busy = true; bump(); go.setAttribute('aria-busy', 'true'); show(q, '…');
    var ctl = typeof AbortController === 'function' ? new AbortController() : null;
    var t = setTimeout(function () { if (ctl) ctl.abort(); }, 12000);
    fetch(API, { method: 'POST', cache: 'no-store', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: q, brand: 'ai100x', src: 'band', cid: cid }), signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (j) { if (j && j.cid) cid = String(j.cid); show(q, (j && j.reply) || FALL); })
      .catch(function () { show(q, FALL); })
      .then(function () { clearTimeout(t); busy = false; go.removeAttribute('aria-busy'); });
  }
  function send() {
    stopMic();
    var q = box.value.trim(); if (!q) { box.focus(); return; }
    redraw(); ask(q);
    if (window.matchMedia && matchMedia('(max-width: 1023px)').matches) $('map').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  }
  form.addEventListener('submit', function (e) { e.preventDefault(); send(); });
  chips.addEventListener('click', function (e) {
    var c = e.target.closest ? e.target.closest('.ob-chip') : null; if (!c) return;
    var on = c.getAttribute('aria-pressed') === 'true';
    Array.prototype.forEach.call(chips.children, function (x) { x.setAttribute('aria-pressed', x === c && !on ? 'true' : 'false'); });
    chipPlan = on ? '' : c.getAttribute('data-plan') || '';
    redraw();
    if (!on) ask(c.getAttribute('data-ask') || c.textContent);
  });

  /* ---------- copy the plan ---------- */
  copy.addEventListener('click', function () {
    var txt = words(state), done = function () { copy.textContent = 'Copied'; setTimeout(function () { copy.textContent = 'Copy My Call-Flow Plan'; }, 1800); };
    var old = function () {
      var ta = document.createElement('textarea'); ta.value = txt; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.top = '-999px';
      document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) {} document.body.removeChild(ta); done();
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, old); else old();
  });
  window.__obPlanText = function () { return words(state); };

  /* ---------- talk: browser dictation. A pause never sends. ---------- */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition, rec = null, hearing = false, base = '';
  function stopMic() { if (rec && hearing) { try { rec.stop(); } catch (e) {} } }
  if (SR) {
    mic.hidden = false;
    mic.addEventListener('click', function () {
      if (hearing) { stopMic(); return; }
      try {
        rec = new SR(); rec.lang = 'en-US'; rec.interimResults = true; rec.continuous = true;
        base = box.value ? box.value.replace(/\s+$/, '') + ' ' : '';
        rec.onresult = function (ev) {
          var fin = '', mid = '';
          for (var i = 0; i < ev.results.length; i++) { if (ev.results[i].isFinal) fin += ev.results[i][0].transcript; else mid += ev.results[i][0].transcript; }
          box.value = (base + fin + mid).replace(/\s+/g, ' ').slice(0, 400); redraw();
        };
        rec.onend = rec.onerror = function () { hearing = false; mic.setAttribute('aria-pressed', 'false'); hint.textContent = box.value ? 'Tap Build / Ask when you are ready.' : 'Talk or type.'; };
        rec.start(); hearing = true; mic.setAttribute('aria-pressed', 'true'); hint.textContent = 'Listening. Tap Build / Ask to send.';
      } catch (e) { hearing = false; mic.setAttribute('aria-pressed', 'false'); }
    });
  }

  /* the console fills what the top bar leaves, so screen one is one screen */
  var top = document.querySelector('.ob-top');
  function fit() { if (top) document.documentElement.style.setProperty('--top', top.offsetHeight + 'px'); }
  fit(); window.addEventListener('resize', fit); window.addEventListener('load', fit);
  if (top && window.ResizeObserver) new ResizeObserver(fit).observe(top);

  redraw();
})();
