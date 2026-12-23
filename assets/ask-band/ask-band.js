/* ask-band.js · builds the white Ask band inside <section data-ask-band> right above the footer. Dec 22 2026.
 * One file for aivoiceagency.ai, ai100x.ai and aichauffeur.ai (three copies, kept identical).
 * Answers come from our own answer service. Typed or spoken questions both work. No keys and no outside scripts.
 * Phones: Call Live + Book. Desktops: Talk Live in Browser (two sites) + Book. Limits: 12 questions a visit,
 * 2 browser calls an hour, 180 seconds a call. */
(function () {
  'use strict';
  var host = document.querySelector('[data-ask-band]');
  if (!host || host.__ab) return; host.__ab = 1;
  var hn = location.hostname;
  var brand = host.getAttribute('data-brand') || (/aichauffeur/.test(hn) ? 'aic' : /ai100x/.test(hn) ? 'ai100x' : 'ava');
  var HOME = 'https://aivoiceagency.ai';
  var same = /(^|\.)aivoiceagency\.ai$/.test(hn) || !!host.getAttribute('data-local');
  var ORIGIN = same ? '' : HOME;
  var API = host.getAttribute('data-api') || ORIGIN + '/api/ask';
  var FALL = 'Our team can map that with you. Book your Discovery Call and we will walk through it.';
  var CFG = {
    ava: { tel: 'tel:+14142408930', num: '414-240-8930', book: '/book', talk: true,
      chips: ['How does $497/month + talk time work?', 'Can I keep my phone number?', 'How does Live Transfer work?'] },
    ai100x: { tel: 'tel:+14142408930', num: '414-240-8930', book: '/book/', talk: true,
      chips: ['How does $497/month + talk time work?', 'How does the 5-second callback work?', 'How do multi-location phone rooms work?'] },
    aic: { tel: 'tel:+14147750019', num: '(414) 775-0019', book: '/book/', talk: false,
      chips: ['How does $497/month + talk time work?', 'Can I keep my phone number?', 'Does it work with my reservation and dispatch software?'] }
  }[brand];
  var MAX_ASKS = 12, MAX_CHARS = 1200, CALLS_PER_HOUR = 2, CALL_MS = 180000;
  var cid = '', busy = false;

  function el(tag, cls, text, attrs) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    if (attrs) for (var k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }
  function store(kind) { try { return window[kind]; } catch (e) { return null; } }
  function count(k) { var s = store('sessionStorage'); try { return Number(s && s.getItem(k)) || 0; } catch (e) { return 0; } }
  function bump(k) { var s = store('sessionStorage'); try { if (s) s.setItem(k, String(count(k) + 1)); } catch (e) {} }

  // ---------- build ----------
  host.classList.add('askband'); host.setAttribute('data-brand', brand); host.setAttribute('aria-labelledby', 'ab-h');
  var wrap = el('div', 'ab-wrap');
  wrap.appendChild(el('h2', 'ab-h', 'Ask Anything.', { id: 'ab-h' }));
  var card = el('div', 'ab-card');
  var form = el('form', 'ab-row', null, { novalidate: '' });
  form.appendChild(el('label', 'ab-sr', 'Ask anything', { 'for': 'ab-q' }));
  var input = el('input', 'ab-in', null, { id: 'ab-q', name: 'q', type: 'text', enterkeyhint: 'send', autocomplete: 'off', autocapitalize: 'sentences', maxlength: String(MAX_CHARS), placeholder: 'Ask anything...' });
  var mic = el('button', 'ab-btn ab-mic', null, { type: 'button', 'aria-label': 'Speak your question', 'aria-pressed': 'false', 'data-event': 'ask_mic_band', hidden: '' });
  var NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
  ['M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z', 'M5 11a7 7 0 0 0 14 0', 'M12 18v3'].forEach(function (d) { var p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); svg.appendChild(p); });
  mic.appendChild(svg);
  var go = el('button', 'ab-btn ab-go', 'Ask', { type: 'submit', 'data-event': 'ask_submit_band' });
  form.appendChild(input); form.appendChild(mic); form.appendChild(go);
  var ans = el('div', 'ab-ans', null, { 'aria-live': 'polite', hidden: '' });
  card.appendChild(form); card.appendChild(ans);
  wrap.appendChild(card);
  var chips = el('div', 'ab-chips', null, { role: 'group', 'aria-label': 'Starter questions' });
  CFG.chips.forEach(function (q) { chips.appendChild(el('button', 'ab-btn ab-chip', q, { type: 'button', 'aria-pressed': 'false', 'data-event': 'ask_chip_band' })); });
  wrap.appendChild(chips);

  var acts = el('div', 'ab-acts');
  var talkOn = CFG.talk && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  var call = el('a', 'ab-btn ab-m', 'Call Live', { href: CFG.tel, 'data-event': 'tel_tap_band' });
  var callD = el('a', 'ab-btn ab-d', 'Call Live ' + CFG.num, { href: CFG.tel, 'data-event': 'tel_tap_band_desktop' });
  var book = el('a', 'ab-btn ab-pri ab-book', 'Book Your 20-Minute Discovery Call', { href: CFG.book, 'data-event': 'book_click_band' });
  var talkWrap = null, talk = null, status = null;
  acts.appendChild(call);
  if (talkOn) {
    talkWrap = el('div', 'ab-talkwrap', null, { 'data-pwc-wrap': '' });
    talk = el('button', 'ab-btn ab-d ab-pri', 'Talk Live in Browser', { type: 'button', 'data-pwc': '', 'data-slug': 'ask-band', 'data-brand': brand, 'data-label': 'Talk Live in Browser', 'data-tel': CFG.tel, 'data-tel-label': CFG.num, 'data-event': 'talk_live_band', 'aria-pressed': 'false' });
    status = el('p', 'ab-status', '', { 'data-pwc-status': '', 'aria-live': 'polite' });
    talkWrap.appendChild(talk);
    acts.appendChild(talkWrap);
    callD.hidden = true;
    acts.classList.add('ab-has-talk');
  }
  acts.appendChild(callD); acts.appendChild(book);
  if (talkWrap) talkWrap.appendChild(status);
  wrap.appendChild(acts);
  host.textContent = ''; host.appendChild(wrap);

  // ---------- answers ----------
  function show(q, reply, data) {
    ans.textContent = '';
    ans.appendChild(el('p', 'ab-aq', q));
    ans.appendChild(el('p', 'ab-aa', reply));
    var src = data && data.mode === 'grounded' && Array.isArray(data.sources) ? data.sources.filter(function (s) { return s && /^https:\/\//.test(s.url); }).slice(0, 4) : [];
    if (src.length || (data && data.mode === 'grounded' && data.suggest)) {
      var d = el('details', 'ab-src'); d.appendChild(el('summary', null, 'Web sources'));
      src.forEach(function (s) { d.appendChild(el('a', null, String(s.title || 'Source').slice(0, 90), { href: s.url, target: '_blank', rel: 'noopener nofollow' })); });
      if (data.suggest) { var f = el('iframe', null, null, { sandbox: 'allow-popups allow-popups-to-escape-sandbox', title: 'Related searches', loading: 'lazy' }); f.srcdoc = String(data.suggest); d.appendChild(f); }
      ans.appendChild(d);
    }
    ans.hidden = false;
  }
  function ask(q) {
    q = String(q || '').replace(/\s+/g, ' ').trim().slice(0, MAX_CHARS);
    if (!q || busy) return;
    if (count('ab_asks') >= MAX_ASKS) { show(q, FALL); return; }
    busy = true; bump('ab_asks'); go.setAttribute('aria-busy', 'true'); go.disabled = true;
    show(q, '…');
    var ctl = typeof AbortController === 'function' ? new AbortController() : null;
    var t = setTimeout(function () { if (ctl) ctl.abort(); }, 12000);
    fetch(API, { method: 'POST', cache: 'no-store', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: q, brand: brand, src: 'band', cid: cid }), signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (j) { if (j && j.cid) cid = String(j.cid); show(q, (j && j.reply) || FALL, j); })
      .catch(function () { show(q, FALL); })
      .then(function () { clearTimeout(t); busy = false; go.removeAttribute('aria-busy'); go.disabled = false; });
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    Array.prototype.forEach.call(chips.children, function (c) { c.setAttribute('aria-pressed', 'false'); });
    if (busy) return;                       /* an answer is still loading: what the visitor is typing stays in the box */
    var q = input.value; input.value = ''; ask(q);
  });
  chips.addEventListener('click', function (e) {
    var c = e.target.closest ? e.target.closest('.ab-chip') : null; if (!c) return;
    Array.prototype.forEach.call(chips.children, function (x) { x.setAttribute('aria-pressed', x === c ? 'true' : 'false'); });
    if (busy) return;
    input.value = ''; ask(c.textContent);
  });

  // ---------- talk or type: mic dictation ----------
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition, rec = null, hearing = false;
  if (SR) {
    mic.hidden = false;
    mic.addEventListener('click', function () {
      if (hearing && rec) { try { rec.stop(); } catch (e) {} return; }
      try {
        rec = new SR(); rec.lang = document.documentElement.lang || 'en-US'; rec.interimResults = true; rec.maxAlternatives = 1;
        rec.onresult = function (ev) { var t = ''; for (var i = 0; i < ev.results.length; i++) t += ev.results[i][0].transcript; input.value = t.slice(0, MAX_CHARS); };
        rec.onerror = function (ev) { if (ev && (ev.error === 'not-allowed' || ev.error === 'service-not-allowed')) mic.hidden = true; };
        rec.onend = function () { hearing = false; mic.setAttribute('aria-pressed', 'false'); input.focus(); };
        rec.start(); hearing = true; mic.setAttribute('aria-pressed', 'true');
      } catch (e) { mic.hidden = true; hearing = false; }
    });
  }

  // ---------- desktop: Talk Live in Browser ----------
  if (talk) {
    var loaded = false, cutT = 0;
    var recent = function () {
      var s = store('localStorage'), now = Date.now(), a = [];
      try { a = JSON.parse((s && s.getItem('ab_calls')) || '[]'); } catch (e) { a = []; }
      return (Array.isArray(a) ? a : []).filter(function (x) { return now - x < 3600000; });
    };
    var plain = function (msg) { talk.hidden = true; callD.hidden = false; acts.classList.remove('ab-has-talk'); status.textContent = msg || ''; };
    // our own count runs before the call client sees the click
    talk.addEventListener('click', function (e) {
      if (talk.getAttribute('aria-pressed') === 'true' || talk.getAttribute('aria-busy') === 'true') return;
      if (recent().length >= CALLS_PER_HOUR) { e.stopImmediatePropagation(); e.preventDefault(); plain('Call us live, or book a time below.'); }
    }, true);
    talk.addEventListener('pwc', function (e) {
      var type = e.detail && e.detail.type;
      if (type === 'live') {
        var s = store('localStorage'), a = recent(); a.push(Date.now());
        try { if (s) s.setItem('ab_calls', JSON.stringify(a)); } catch (x) {}
        clearTimeout(cutT);
        cutT = setTimeout(function () { if (talk.getAttribute('aria-pressed') === 'true') { talk.click(); status.textContent = 'Call ended at the 3-minute mark. Book a time below to keep going.'; } }, CALL_MS);
      } else if (type === 'ended') { clearTimeout(cutT); }
      else if (type === 'micoff' || type === 'fail') { clearTimeout(cutT); plain('Call us live, or book a time below.'); }
    });
    var load = function () {
      if (loaded) return; loaded = true;
      fetch(ORIGIN + '/api/create-web-call', { cache: 'no-store', credentials: 'omit' })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          if (!j || !j.live) { plain(''); return; }
          var s = document.createElement('script');
          s.src = ORIGIN + '/assets/js/prospect-webcall.js?v=ab1'; s.defer = true;
          s.setAttribute('data-api', ORIGIN + '/api/create-web-call');
          s.setAttribute('data-sdk', ORIGIN + '/assets/js/vendor/voice-web-3.0.2.js');
          s.onerror = function () { plain(''); };
          document.head.appendChild(s);
        }).catch(function () { plain(''); });
    };
    var wide = window.matchMedia ? window.matchMedia('(min-width:1024px)') : null;
    /* Load the call client when the band is near and the window is wide. A window that starts narrow and is widened
       later is watched too, and a click on the button loads it on the spot, so the button is never left without its handler. */
    var near = !('IntersectionObserver' in window);
    var maybe = function () { if (!loaded && near && wide && wide.matches) load(); };
    if (!near) {
      var io = new IntersectionObserver(function (en) { if (en.some(function (x) { return x.isIntersecting; })) { io.disconnect(); near = true; maybe(); } }, { rootMargin: '300px' });
      io.observe(host);
    }
    if (wide) { if (wide.addEventListener) wide.addEventListener('change', maybe); else if (wide.addListener) wide.addListener(maybe); }
    talk.addEventListener('click', function () {
      if (loaded) return;
      near = true; load();
      status.textContent = 'Getting the call ready. Tap Talk Live once more.';
    });
    maybe();
  }
})();
