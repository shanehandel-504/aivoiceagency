/* continuity-drawer.js · "Have a Follow-Up Question From Your Call? Ask Here" on the after-call pages. Dec 22 2026.
 * One file for aivoiceagency.ai, ai100x.ai and aichauffeur.ai (three copies, kept identical). On the live after-call pages and their previews.
 * Load it in <head> WITHOUT defer: its first lines lift the signed ?c= token out of the address bar before anything
 * else can read the address. The token then lives in this script's memory only: never in localStorage,
 * sessionStorage or a cookie, never in a link, never in an event name. The server checks it; this page cannot make one.
 * Answers come from our own answer service. Typed or spoken questions both work; a spoken question only fills the
 * box, and nothing is sent until Send is tapped. */
(function () {
  'use strict';
  var w = window, d = document, token = '', demo = '';
  try {
    // The link may carry the token after "#" (never sent to any server, so it is in no access log) or after "?".
    // The hash is read as fields only when one of its parts is c=. A plain page anchor such as #plan is left exactly as it is.
    var qs = new URLSearchParams(location.search), raw = location.hash.replace(/^#/, ''), parts = raw ? raw.split('&') : [], hc = '';
    var keep = parts.filter(function (x) { if (!/^c=/.test(x)) return true; if (!hc) hc = x.slice(2); return false; });
    if (hc.indexOf('%') > -1) { try { hc = decodeURIComponent(hc); } catch (e) { hc = ''; } }
    var inHash = keep.length < parts.length, c = hc || qs.get('c') || '', dm = qs.get('demo_c') || '';
    if (c.length <= 600 && /^v1\.[A-Za-z0-9_-]{8,480}\.[A-Za-z0-9_-]{43}$/.test(c)) token = c;
    // The made-up demo caller shows on the noindex /preview-clean/ pages only. Any other path ignores ?demo_c=.
    if ((dm === '1' || dm === '2') && /^\/preview-clean\//.test(location.pathname)) demo = dm;
    if (qs.has('c') || inHash) {
      var search = location.search, hrest = keep.join('&');
      if (qs.has('c')) { qs.delete('c'); search = qs.toString(); search = search ? '?' + search : ''; }
      history.replaceState(history.state, '', location.pathname + search + (hrest ? '#' + hrest : ''));
    }
  } catch (e) {}

  function start() {
    var pill = d.querySelector('[data-cq-pill]'), box = d.getElementById('d-ask');
    if (!pill || !box || box.__cq) return; box.__cq = 1;
    var btn = pill.querySelector('button');
    var hn = location.hostname;
    var brand = box.getAttribute('data-brand') || (/aichauffeur/.test(hn) ? 'aic' : /ai100x/.test(hn) ? 'ai100x' : 'ava');
    var same = /(^|\.)aivoiceagency\.ai$/.test(hn) || !!box.getAttribute('data-local');
    var API = box.getAttribute('data-api') || (same ? '' : 'https://aivoiceagency.ai') + '/api/ask';
    var FALL = 'Our team can map that with you. Book your Discovery Call and we will walk through it.';
    var CHIPS = {
      open: ['How does $497/month + talk time work?', 'Can I keep my existing phone number?', 'What happens on the 20-minute Discovery Call?'],
      booked: ['What should I bring to my 20-minute Discovery Call?', 'How do you test on 90 days of call scenarios?', 'How does Live Transfer work?']
    };
    var MAX_ASKS = 12, MAX_CHARS = 1200, asks = 0, busy = false, cid = '';

    function el(tag, cls, text, attrs) {
      var n = d.createElement(tag);
      if (cls) n.className = cls;
      if (text != null) n.textContent = text;
      if (attrs) for (var k in attrs) n.setAttribute(k, attrs[k]);
      return n;
    }
    function post(body) {
      var ctl = typeof AbortController === 'function' ? new AbortController() : null;
      var t = setTimeout(function () { if (ctl) ctl.abort(); }, 12000);
      body.brand = brand;
      if (token) body.c = token; else if (demo) body.demo_c = Number(demo);
      return fetch(API, { method: 'POST', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined })
        .then(function (r) { return r.json().catch(function () { return {}; }); })
        .then(function (j) { clearTimeout(t); return j || {}; }, function () { clearTimeout(t); return {}; });
    }

    // ---------- build (all words are set as text, never as markup) ----------
    var hi = el('p', 'cq-hi', '', { 'aria-live': 'polite', hidden: '' });
    var form = el('form', 'cq-row', null, { novalidate: '' });
    form.appendChild(el('label', 'sr', 'Your follow-up question', { 'for': 'cq-q' }));
    var input = el('input', 'cq-in', null, { id: 'cq-q', name: 'q', type: 'text', enterkeyhint: 'send', autocomplete: 'off', autocapitalize: 'sentences', maxlength: String(MAX_CHARS), placeholder: 'Type or talk your question' });
    var mic = el('button', 'cq-mic', null, { type: 'button', 'aria-label': 'Speak your question', 'aria-pressed': 'false', 'data-event': 'continuity_mic', hidden: '' });
    var NS = 'http://www.w3.org/2000/svg', svg = d.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
    ['M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z', 'M5 11a7 7 0 0 0 14 0', 'M12 18v3'].forEach(function (p) { var x = d.createElementNS(NS, 'path'); x.setAttribute('d', p); svg.appendChild(x); });
    mic.appendChild(svg);
    var go = el('button', 'btn go cq-send', 'Send', { type: 'submit', 'data-event': 'continuity_send' });
    form.appendChild(input); form.appendChild(mic); form.appendChild(go);
    var chips = el('div', 'cq-chips', null, { role: 'group', 'aria-label': 'Follow-up questions' });
    var ans = el('div', 'cq-ans', null, { 'aria-live': 'polite', hidden: '' });
    function setChips(booked) {
      chips.textContent = '';
      CHIPS[booked ? 'booked' : 'open'].forEach(function (q) { chips.appendChild(el('button', 'cq-chip', q, { type: 'button', 'aria-pressed': 'false', 'data-event': 'continuity_chip' })); });
    }
    setChips(false);
    box.textContent = '';
    box.appendChild(hi); box.appendChild(form); box.appendChild(chips); box.appendChild(ans);
    pill.hidden = false;

    // ---------- answers ----------
    function show(q, reply) {
      ans.textContent = '';
      ans.appendChild(el('p', 'cq-aq', q));
      ans.appendChild(el('p', 'cq-aa', reply));
      ans.hidden = false;
    }
    function ask(q) {
      q = String(q || '').replace(/\s+/g, ' ').trim().slice(0, MAX_CHARS);
      if (!q || busy) return;
      if (asks >= MAX_ASKS) { show(q, FALL); return; }
      busy = true; asks += 1; go.setAttribute('aria-busy', 'true');
      show(q, '\u2026');
      post({ q: q, src: 'band', cid: cid }).then(function (j) {
        if (j.cid) cid = String(j.cid);
        show(q, j.reply || FALL);
        busy = false; go.removeAttribute('aria-busy');
      });
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy) return;                       // an answer is on its way: the typed words stay in the box
      Array.prototype.forEach.call(chips.children, function (x) { x.setAttribute('aria-pressed', 'false'); });
      var q = input.value; input.value = ''; ask(q);
    });
    chips.addEventListener('click', function (e) {
      var x = e.target && e.target.closest ? e.target.closest('.cq-chip') : null; if (!x || busy) return;
      Array.prototype.forEach.call(chips.children, function (o) { o.setAttribute('aria-pressed', o === x ? 'true' : 'false'); });
      input.value = ''; ask(x.textContent);
    });

    // ---------- talk or type: the mic only fills the box; Send is the only way a question leaves ----------
    var SR = w.SpeechRecognition || w.webkitSpeechRecognition, rec = null, hearing = false;
    if (SR) {
      mic.hidden = false;
      mic.addEventListener('click', function () {
        if (hearing && rec) { try { rec.stop(); } catch (e) {} return; }
        try {
          rec = new SR(); rec.lang = d.documentElement.lang || 'en-US'; rec.interimResults = true; rec.maxAlternatives = 1;
          rec.onresult = function (ev) { var t = ''; for (var i = 0; i < ev.results.length; i++) t += ev.results[i][0].transcript; input.value = t.slice(0, MAX_CHARS); };
          rec.onerror = function (ev) { if (ev && (ev.error === 'not-allowed' || ev.error === 'service-not-allowed')) mic.hidden = true; };
          rec.onend = function () { hearing = false; mic.setAttribute('aria-pressed', 'false'); go.focus(); };
          rec.start(); hearing = true; mic.setAttribute('aria-pressed', 'true');
        } catch (e) { mic.hidden = true; hearing = false; }
      });
    }

    // ---------- a signed link (or the preview's fixed demo caller): greet, pick the chips, open the drawer ----------
    if (token || demo) {
      post({ hello: true }).then(function (j) {
        if (!j.context_banner || !j.context) return;           // bad, expired or other-brand link: stay a plain closed drawer
        hi.textContent = String(j.context_banner); hi.hidden = false;
        setChips(j.context.booked === true);
        if (btn.getAttribute('aria-expanded') !== 'true') {
          var band = pill.closest ? pill.closest('.cb') : null, open = band ? band.querySelector('.tm-pills button[aria-expanded="true"]') : null;
          if (!open) { btn.setAttribute('aria-expanded', 'true'); box.hidden = false; }
        }
      });
    }
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start); else start();
})();
