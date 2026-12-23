/* future-console.js · "The Future of AI" Ask console (Dec 22 2026). It builds itself inside <section data-future-band>,
   right above the footer. One file for aivoiceagency.ai, ai100x.ai and aichauffeur.ai (three copies, kept identical).
   The cards and every sure match answer from brain.json through future-match.js, in the page, at once.
   A typed question with no sure match, or a typed follow-up in an open chat, goes to /api/ask. No answer there: the page's own line shows.
   A band marked data-private never sends a typed question (pages whose own words say nothing typed leaves the page). It books nothing.
   Idle: a border spotlight steps across the 4 cards every 2.5 s and the set changes every 6.5 s (3 sets, 12 questions).
   It holds still on hover, touch, keyboard focus, typed text, the Pause button and "reduce motion".
   Actions kept from the white Ask band: speak your question (mic in the input row), Talk Live in Browser (wide
   screens, two sites), Call Live (phones) and Book Your 20-Minute Discovery Call. 2 browser calls an hour, 180 s a call. */
(function () {
  'use strict';
  var d = document, band = d.querySelector('[data-future-band]');
  if (!band || band.__fc || !window.fetch || !window.futureMatch || !window.futureData) return; band.__fc = 1;
  var hn = location.hostname;
  var brand = band.getAttribute('data-brand') || (/aichauffeur/.test(hn) ? 'aic' : /ai100x/.test(hn) ? 'ai100x' : 'ava');
  var CFG = window.futureData[brand];
  if (!CFG || !CFG.sets || CFG.sets.length !== 3) return;
  var same = /(^|\.)aivoiceagency\.ai$/.test(hn) || !!band.getAttribute('data-local');
  var ORIGIN = same ? '' : 'https://aivoiceagency.ai';
  var src = band.getAttribute('data-brain') || '/assets/ask-band/brain.json?v=' + (window.futureData.v || '1');
  var calm = !!(window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches);
  var SPOT_MS = 2500, SET_MS = 6500, PILL_MS = 260, FADE_MS = calm ? 0 : 280, CALLS_PER_HOUR = 2, CALL_MS = 180000;
  var NEXT_LINE = 'Tap another question to keep exploring \u2014 or type your own:';
  var SETS = CFG.sets;

  function el(tag, cls, text, attrs) {
    var n = d.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    if (attrs) for (var k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }
  function store(kind) { try { return window[kind]; } catch (e) { return null; } }

  /* ---------- build ---------- */
  band.classList.add('future-band'); band.setAttribute('data-brand', brand); band.setAttribute('aria-labelledby', 'fb-h');
  var wrap = el('div', 'fb-wrap');
  wrap.appendChild(el('p', 'fb-eye', CFG.eye));
  wrap.appendChild(el('h2', 'fb-h', CFG.h, { id: 'fb-h' }));
  wrap.appendChild(el('p', 'fb-sub', CFG.sub));
  var box = el('div', 'fc');
  var top = el('div', 'fc-top'), name = el('p', 'fc-name');
  name.appendChild(el('span', 'fc-dot', null, { 'aria-hidden': 'true' })); name.appendChild(d.createTextNode(CFG.name + ' Company Brain'));
  var how = el('p', 'fc-how', 'Tap a question to ask \u2014 or enter your own');
  top.appendChild(name); top.appendChild(how);
  var form = el('form', 'fc-form', null, { novalidate: '', action: '#ask-band' });
  var input = el('input', 'fc-in', null, { type: 'text', name: 'q', maxlength: String(window.futureMatch.MAX), autocomplete: 'off', autocapitalize: 'sentences', enterkeyhint: 'send',
    'aria-label': 'Ask ' + CFG.name + ' a question', placeholder: 'Ask anything \u2014 or tap a question below...' });
  var mic = el('button', 'fc-mic', null, { type: 'button', 'aria-label': 'Speak your question', 'aria-pressed': 'false', 'data-event': 'ask_mic_future', hidden: '' });
  var NS = 'http://www.w3.org/2000/svg', svg = d.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
  ['M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z', 'M5 11a7 7 0 0 0 14 0', 'M12 18v3'].forEach(function (p) { var n = d.createElementNS(NS, 'path'); n.setAttribute('d', p); svg.appendChild(n); });
  mic.appendChild(svg);
  var go = el('button', 'fc-ask', 'Ask', { type: 'submit', 'data-event': 'ask_submit_future' });
  form.appendChild(input); form.appendChild(mic); form.appendChild(go);
  var live = el('div', 'fc-live', null, { 'aria-live': 'polite' });
  var grid = el('div', 'fc-cards', null, { role: 'group', 'aria-label': 'Starter questions' });
  var btns = [0, 1, 2, 3].map(function () {
    var b = el('button', 'fc-q', null, { type: 'button', 'data-event': 'ask_card_future' });
    b.appendChild(el('span')); b.appendChild(el('span', 'fc-arr', '\u2192', { 'aria-hidden': 'true' }));
    grid.appendChild(b); return b;
  });
  var ctl = el('div', 'fc-ctl');
  var nextBtn = el('button', 'fc-btn', 'Next 4 Questions \u21bb', { type: 'button' });
  var pauseBtn = el('button', 'fc-btn fc-pause', 'Pause', { type: 'button', 'aria-pressed': 'false' });
  ctl.appendChild(nextBtn); ctl.appendChild(pauseBtn);
  box.appendChild(top); box.appendChild(form); box.appendChild(live); box.appendChild(grid); box.appendChild(ctl);
  wrap.appendChild(box);

  /* the actions kept from the white Ask band sit right under the console */
  var acts = el('div', 'fb-acts');
  var talkOn = !!CFG.talk && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  var call = el('a', 'fb-btn fb-m', 'Call Live', { href: CFG.tel, 'data-event': 'tel_tap_future' });
  var callD = el('a', 'fb-btn fb-d', 'Call Live ' + CFG.num, { href: CFG.tel, 'data-event': 'tel_tap_future_desktop' });
  var book = el('a', 'fb-btn fb-pri fb-book', 'Book Your 20-Minute Discovery Call', { href: CFG.book, 'data-event': 'book_click_future' });
  var talkWrap = null, talk = null, status = null;
  acts.appendChild(call);
  if (talkOn) {
    talkWrap = el('div', 'fb-talkwrap', null, { 'data-pwc-wrap': '' });
    talk = el('button', 'fb-btn fb-d fb-pri', 'Talk Live in Browser', { type: 'button', 'data-pwc': '', 'data-slug': 'ask-band', 'data-brand': brand, 'data-label': 'Talk Live in Browser',
      'data-tel': CFG.tel, 'data-tel-label': CFG.num, 'data-event': 'talk_live_future', 'aria-pressed': 'false' });
    status = el('p', 'fb-status', '', { 'data-pwc-status': '', 'aria-live': 'polite' });
    talkWrap.appendChild(talk); acts.appendChild(talkWrap);
    callD.hidden = true; acts.classList.add('fb-has-talk');
  }
  acts.appendChild(callD); acts.appendChild(book);
  if (talkWrap) talkWrap.appendChild(status);
  wrap.appendChild(acts);
  /* look: brand color by default. White when the section carries data-skin="white", or on a preview page opened with ?skin=white */
  var preview = /^\/preview-/.test(location.pathname), skinQ = /[?&]skin=(white|brand)(&|$)/.exec(location.search);
  if (preview && skinQ) { if (skinQ[1] === 'white') band.setAttribute('data-skin', 'white'); else band.removeAttribute('data-skin'); }
  if (preview) {
    var white = band.getAttribute('data-skin') === 'white';
    wrap.appendChild(el('a', 'fb-skin', white ? 'Preview only \u00b7 Switch to brand color' : 'Preview only \u00b7 Switch to white', { href: location.pathname + '?skin=' + (white ? 'brand' : 'white') + '#ask-band' }));
  }
  band.textContent = ''; band.appendChild(wrap);

  /* ---------- the answer set ---------- */
  var showing = SETS[0].slice(), setAt = 0, spot = 0, asked = {}, shown = {}, last = null, mode = 'idle', typedAt = 0;
  var ready = null, M = null;
  function load() {
    if (!ready) {
      ready = fetch(src, { credentials: 'omit' }).then(function (r) { if (!r.ok) throw new Error('brain'); return r.json(); })
        .then(function (D) { M = window.futureMatch.build(D); return M; });
      ready.catch(function () { ready = null; });
    }
    return ready;
  }
  function paint(list) {
    btns.forEach(function (b, i) {
      var c = list[i];
      b.hidden = !c;
      if (!c) return;
      b.setAttribute('data-id', c.id);
      b.firstChild.textContent = c.q;
    });
    showing = list;
    if (spot >= list.length) spot = 0;
    mark();
  }
  function mark() { btns.forEach(function (b, i) { b.classList.toggle('is-spot', i === spot && !b.hidden); }); }
  function swap(list) {
    if (!FADE_MS) { paint(list); return; }
    grid.classList.add('is-out');
    setTimeout(function () { paint(list); grid.classList.remove('is-out'); }, FADE_MS);
  }

  /* ---------- idle spotlight and set cycling ---------- */
  var hover = false, touchUntil = 0, userPause = false, inView = false, tSpot = 0, tSet = 0, lastTick = 0;
  function held() { return mode !== 'idle' || calm || userPause || hover || !inView || d.hidden || input.value !== '' || band.contains(d.activeElement) || Date.now() < touchUntil; }
  function tick() {
    var now = Date.now(), dt = Math.min(now - (lastTick || now), 1000); lastTick = now;
    if (held()) return;
    tSpot += dt; tSet += dt;
    if (tSet >= SET_MS) { tSet = 0; tSpot = 0; setAt = (setAt + 1) % 3; swap(SETS[setAt]); return; }
    if (tSpot >= SPOT_MS) { tSpot = 0; spot = (spot + 1) % 4; mark(); }
  }
  box.addEventListener('mouseenter', function () { hover = true; });
  box.addEventListener('mouseleave', function () { hover = false; });
  band.addEventListener('touchstart', function () { touchUntil = Date.now() + 12000; }, { passive: true });
  var near = !('IntersectionObserver' in window), onNear = [];
  if (!near) {
    new IntersectionObserver(function (es) {
      inView = es[0].isIntersecting;
      if (inView) { load(); if (!near) { near = true; onNear.forEach(function (f) { f(); }); } }
    }, { rootMargin: '200px 0px' }).observe(band);
  } else { inView = true; load(); }
  setInterval(tick, 250);

  /* ---------- follow-up cards: 4 fresh, related, not yet asked ---------- */
  function pool() {
    var seen = {}, out = [];
    SETS.forEach(function (s) { s.forEach(function (c) { if (!seen[c.id]) { seen[c.id] = 1; out.push(c); } }); });
    if (M) M.pairs.forEach(function (p) {
      if (!p.id || seen[p.id] || p.b !== brand) return;
      if (/\$250/.test(p.a)) return;   /* the client-only consultation is never dealt as a card */
      var extra = /^fut-/.test(p.id) || (p.core && !p.tool && p.q.length <= 72);
      if (extra) { seen[p.id] = 1; out.push({ id: p.id, q: p.q, tags: p.tags || [] }); }
    });
    return out;
  }
  function tagsOf(id) { var hit = null; if (M) M.pairs.some(function (p) { if (p.id === id) { hit = p.tags || []; return true; } return false; }); return hit || []; }
  /* Nobody waits forever: when only 1 to 3 cards are left in a round, those go first and the next round fills the rest. */
  function deal() {
    var want = last ? tagsOf(last) : [], out = [], took = {}, on = {}, from = 0;
    showing.forEach(function (c) { on[c.id] = 1; });
    function rank(list) {
      return list.map(function (c, i) {
        var s = 0; (c.tags || tagsOf(c.id)).forEach(function (x) { if (want.indexOf(x) > -1) s++; });
        return { c: c, s: s - (on[c.id] ? 100 : 0), i: i };
      }).sort(function (a, b) { return (b.s - a.s) || (a.i - b.i); }).map(function (x) { return x.c; });
    }
    function take(list) { rank(list).forEach(function (c) { if (out.length < 4 && !took[c.id]) { took[c.id] = 1; out.push(c); } }); }
    var left = pool().filter(function (c) { return !asked[c.id]; });
    take(left.filter(function (c) { return !shown[c.id]; }));       /* not seen yet this round */
    if (out.length < 4) {
      if (left.length < 4) { take(left); asked = {}; if (last) asked[last] = 1; left = pool().filter(function (c) { return !asked[c.id]; }); }
      shown = {}; from = out.length;                                                   /* a new round; the ones that closed the old round still get their turn in it */
      take(left);
    }
    out.slice(from).forEach(function (c) { shown[c.id] = 1; });
    return out;
  }

  /* ---------- asking ---------- */
  var turn = 0, cid = '', PRIVATE = band.hasAttribute('data-private');
  /* only an answer the page does not hold itself is taken from the server; anything else, or no reply in 12 s, is '' */
  function askServer(q) {
    var ctl = typeof AbortController === 'function' ? new AbortController() : null;
    var t = setTimeout(function () { if (ctl) ctl.abort(); }, 12000);
    return fetch(ORIGIN + '/api/ask', { method: 'POST', cache: 'no-store', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: q, brand: brand, src: 'band', cid: cid }), signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        clearTimeout(t);
        if (j && j.cid) cid = String(j.cid);
        return j && j.ok && (j.mode === 'chat' || j.mode === 'grounded') && typeof j.reply === 'string' ? j.reply : '';
      }).catch(function () { clearTimeout(t); return ''; });
  }
  function render(q, a) {
    live.textContent = '';
    var card = el('div', 'fc-ans');
    card.appendChild(el('p', 'fc-aq', q));
    card.appendChild(el('p', 'fc-aa', a));
    var cta = el('p', 'fc-cta');
    cta.appendChild(el('span', '', 'Want this built for your business?'));
    cta.appendChild(el('a', '', 'Book Your 20-Minute Discovery Call \u2192', { href: CFG.book, 'data-event': 'book_click_future_answer' }));
    cta.appendChild(el('a', 'fc-tel', 'Call Live', { href: CFG.tel, 'data-event': 'tel_tap_future_answer' }));
    card.appendChild(cta);
    live.appendChild(card);
    live.appendChild(el('p', 'fc-next', NEXT_LINE));
  }
  function ask(text, id) {
    var q = String(text || '').replace(/\s+/g, ' ').trim().slice(0, window.futureMatch.MAX);
    if (!q) return;
    var mine = ++turn;
    if (mode === 'idle') {
      showing.forEach(function (c) { shown[c.id] = 1; });
      /* hold the console where it sits, so the answer opens downward and nothing above it moves */
      var topAt = wrap.getBoundingClientRect().top - band.getBoundingClientRect().top;
      band.style.justifyContent = 'flex-start'; band.style.paddingTop = Math.max(0, Math.round(topAt - 2)) + 'px';
    }
    mode = 'answer'; spot = 0;
    pauseBtn.hidden = true;
    live.textContent = '';
    live.appendChild(el('p', 'fc-pill', 'Checking ' + CFG.name + ' company brain...'));
    var wait = new Promise(function (r) { setTimeout(r, PILL_MS); });
    Promise.all([load(), wait]).then(function (v) {
      if (mine !== turn) return;
      var m = v[0], r = (id && m.byId(id, brand)) || m.answer(q, brand);
      var out = !id && !PRIVATE && r.kind !== 'card' && (cid || r.kind === 'fallback');
      return (out ? askServer(q) : Promise.resolve('')).then(function (reply) {
        if (mine !== turn) return;
        if (!reply && r.id) { asked[r.id] = 1; last = r.id; }
        render(q, reply || r.a || m.fallback(brand));
        how.textContent = 'Tap a question \u2014 or type your own';
        swap(deal());
      });
    }).catch(function () {
      if (mine !== turn) return;
      render(q, 'Our team can walk through how that works for your exact business on a 20-Minute Discovery Call.');
    });
  }
  btns.forEach(function (b) {
    b.addEventListener('click', function () { var id = b.getAttribute('data-id'); asked[id] = 1; ask(b.firstChild.textContent, id); });
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = input.value.replace(/\s+/g, ' ').trim();
    if (!v && Date.now() - typedAt < 1500) return;   /* a double tap on Ask keeps the typed question */
    if (!v) { var b = btns[spot] && !btns[spot].hidden ? btns[spot] : btns[0]; b.click(); return; }
    input.value = ''; typedAt = Date.now();
    ask(v, null);
  });
  nextBtn.addEventListener('click', function () {
    if (mode === 'idle') { tSet = 0; tSpot = 0; setAt = (setAt + 1) % 3; swap(SETS[setAt]); }
    else swap(deal());
  });
  pauseBtn.addEventListener('click', function () {
    userPause = !userPause;
    pauseBtn.textContent = userPause ? 'Play' : 'Pause';
    pauseBtn.setAttribute('aria-pressed', userPause ? 'true' : 'false');
  });
  paint(SETS[0]);

  /* ---------- talk or type: mic dictation ---------- */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition, rec = null, hearing = false;
  if (SR) {
    mic.hidden = false;
    mic.addEventListener('click', function () {
      if (hearing && rec) { try { rec.stop(); } catch (e) {} return; }
      try {
        rec = new SR(); rec.lang = d.documentElement.lang || 'en-US'; rec.interimResults = true; rec.maxAlternatives = 1;
        rec.onresult = function (ev) { var t = ''; for (var i = 0; i < ev.results.length; i++) t += ev.results[i][0].transcript; input.value = t.slice(0, window.futureMatch.MAX); };
        rec.onerror = function (ev) { if (ev && (ev.error === 'not-allowed' || ev.error === 'service-not-allowed')) mic.hidden = true; };
        rec.onend = function () { hearing = false; mic.setAttribute('aria-pressed', 'false'); input.focus(); };
        rec.start(); hearing = true; mic.setAttribute('aria-pressed', 'true');
      } catch (e) { mic.hidden = true; hearing = false; }
    });
  }

  /* ---------- wide screens: Talk Live in Browser ---------- */
  if (talk) {
    var loaded = false, cutT = 0;
    var recent = function () {
      var s = store('localStorage'), now = Date.now(), a = [];
      try { a = JSON.parse((s && s.getItem('ab_calls')) || '[]'); } catch (e) { a = []; }
      return (Array.isArray(a) ? a : []).filter(function (x) { return now - x < 3600000; });
    };
    var plain = function (msg) { talk.hidden = true; callD.hidden = false; acts.classList.remove('fb-has-talk'); status.textContent = msg || ''; };
    /* our own count runs before the call client sees the click */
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
    var loadCall = function () {
      if (loaded) return; loaded = true;
      if (window.__pwc && talk.__pwc) return;   // the homepage hero already brought the call client in and it owns this button too
      fetch(ORIGIN + '/api/create-web-call', { cache: 'no-store', credentials: 'omit' })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          if (!j || !j.live) { plain(''); return; }
          var s = d.createElement('script');
          s.src = ORIGIN + '/assets/js/prospect-webcall.js?v=ab1'; s.defer = true;
          s.setAttribute('data-api', ORIGIN + '/api/create-web-call');
          s.setAttribute('data-sdk', ORIGIN + '/assets/js/vendor/voice-web-3.0.2.js');
          s.onerror = function () { plain(''); };
          d.head.appendChild(s);
        }).catch(function () { plain(''); });
    };
    /* Load the call client when the console is near and the window is wide. A window that starts narrow and is widened
       later is watched too, and a click loads it on the spot, so the button is never left without its handler. */
    var wide = window.matchMedia ? window.matchMedia('(min-width:1024px)') : null;
    var maybe = function () { if (!loaded && near && wide && wide.matches) loadCall(); };
    onNear.push(maybe);
    if (wide) { if (wide.addEventListener) wide.addEventListener('change', maybe); else if (wide.addListener) wide.addListener(maybe); }
    talk.addEventListener('click', function () {
      if (loaded) return;
      near = true; loadCall();
      status.textContent = 'Getting the call ready. Tap Talk Live once more.';
    });
    maybe();
  }
})();
