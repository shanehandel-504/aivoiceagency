/* ask.js · hidden preview of the bigger Ask box (Dec 23 2026). It builds itself inside <section data-ask="A|B" data-brand>.
   One file for the three sites, kept identical. The live Ask box is not touched by it.
   Version A: the white box on top, answers under it, slim questions last, and a slim bar pinned on phones that opens it.
   Version B: answers on top, slim questions in the middle, the white box at the bottom. No pinned bar.
   Answers come from the same places as the live box: the page's own question set first, then /api/ask for the rest.
   It books nothing and sends nothing on its own. An empty box can never be sent. The typing hints are only painted
   over the box: they are never put in it. The build cards are fixed examples and say so. */
(function () {
  'use strict';
  var d = document, W = window;
  if (!W.futureData || !W.futureMatch || !W.callKit || !W.fetch) return;
  var hn = location.hostname, calm = !!(W.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches);
  var ORIGIN = /(^|\.)aivoiceagency\.ai$/.test(hn) || hn === 'localhost' || hn === '127.0.0.1' ? '' : 'https://aivoiceagency.ai';
  var BRAIN = '/assets/ask-band/brain.json?v=' + (W.futureData.v || '1');
  var SPOT_MS = 2500, SET_MS = 6500, KEEP = 3, MAXQ = 600;
  var HINT = 'Type a question about your business, pricing, or custom order boxes...';
  var SUB = 'Trained on the same business prices, hours, and rules as our AI phone agents. Type a question or tap a prompt below.';
  var EYE = 'The Future of AI \u00b7 24/7 Website Revenue & Action Box';
  var HEAD = { ava: 'Ask Anything. See How This AI Box Runs Your Front Office.', aic: 'Ask Anything. See How This AI Box Quotes Rates & Captures Trips.' };
  HEAD.ai100x = HEAD.ava;
  var TYPED = {
    ava: ['Ask us anything...', 'How much does it cost?', 'Can I keep my phone number?', 'Can it book jobs for me?', 'What if a caller wants a person?'],
    aic: ['Ask us anything...', 'Can it quote my rates?', 'Can it book an airport run?', 'Can I keep my phone number?'],
    ai100x: ['Ask us anything...', 'Can it cover all my locations?', 'How fast does it call leads back?', 'Can I keep my phone number?']
  };
  /* the same questions, worded to fit one line on a phone. The full question is what gets asked and shown. */
  var SHORT = {
    'fut-offer': 'How does $497/mo + talk time work?', 'aic-offer': 'How does $497/mo + talk time work?',
    'fut-webchat': 'How do I get this box on my website?', 'fut-one-brain': 'One brain for phones and DMs?', 'fut-keep-number': 'Can I keep my phone number?',
    'fut-live-transfer': 'What if a caller needs a real person?', 'fut-calendar': 'How does AVA book my calendar?', 'fut-software': 'Does it link to ServiceTitan?',
    'fut-endgame': 'What comes next once it is trained?', 'fut-testing': 'How do you test it before launch?', 'fut-after': 'What do I get after every call?',
    'fut-multi': 'Can one brain run many locations?', 'fut-dash': 'What is in the free Basic Dashboard?',
    'fut-c-keep-number': 'Can I keep my phone number?', 'fut-c-quote': 'How does it quote and book a trip?', 'fut-c-one-brain': 'One brain for phones and chat?',
    'fut-c-live-transfer': 'What if a caller needs a dispatcher?', 'fut-c-software': 'Does it work with my software?', 'fut-c-after': 'What does my team get after a call?',
    'fut-c-endgame': 'What comes next once it is trained?', 'fut-c-testing': 'How do you test it before launch?', 'fut-c-webchat': 'How do I get this box on my website?',
    'fut-c-multi': 'Can one brain run several agents?', 'fut-c-dash': 'What is in the free Basic Dashboard?'
  };
  Object.keys(SHORT).forEach(function (k) { if (/^fut-(?!c-)/.test(k)) SHORT[k.replace('fut-', 'fut-x-')] = SHORT[k].replace('AVA book', 'it book'); });

  /* fixed example builds. Nothing here is looked up, sold or booked. */
  var SHOP = [
    { id: 'order', tab: 'Website Ordering', rx: /\bre-?orders?\b|\border(ing)? (box|form|page|online)|\b(website|online|web) order|\bkibble\b|\bvets?\b|\bveterinar|\brefills?\b/i,
      say: 'Yes. We can build a box like this that takes orders on your website. Here is one for a vet clinic.', h: 'Website Ordering \u00b7 Vet Reorder',
      rows: [['Customer types', '\u201cTwo bags of kibble on my account.\u201d'], ['The box checks', 'The account and the last order'], ['It reads back', 'Two bags. Pick up Friday.'], ['Your team gets', 'An order ready to fill']] },
    { id: 'solar', tab: 'Solar Ad Leads', rx: /\bsolar\b|\bad[- ]?leads?\b|\bpaid leads?\b|\b(facebook|google|web) leads?\b|\blead (recovery|follow)/i,
      say: 'Yes. We can build a path from a paid lead to a set appointment. Here is one for a solar sales team.', h: 'Solar Ad Lead \u00b7 Set Appointment',
      rows: [['Homeowner asks', 'For a solar and battery quote, and says yes to a call'], ['AVA asks', 'The address, the power bill and the best day'], ['It sets', 'Thursday, 4:00 PM, with your rep'], ['Your rep gets', 'Every answer before the visit']] },
    { id: 'area', tab: 'Service-Area Dispatch', rx: /\bdispatch|\bservice[- ]area|\bhow far\b|\bdrive time|\bmiles?\b/i,
      say: 'Yes. We can build a box that checks the address first, then sets the visit. Here is one for a plumbing shop.', h: 'Service-Area Dispatch \u00b7 Plumbing',
      rows: [['Customer types', '\u201cNo hot water. Can you come out?\u201d'], ['The box checks', 'The address is in your service area'], ['It sets', 'Tomorrow, 8:00 AM'], ['Your team gets', 'The address, the problem and the time']] }
  ];
  var FLEET = [
    { id: 'group', tab: 'Group Trip Quote', rx: /\bgroup\b|\bnine riders\b|\bsprinters?\b|\bgolf bags?\b|\bwebsite quot|\bquote box\b/i,
      say: 'Yes. We can build a box that quotes from your rate sheet on your website. Here is a group trip.', h: 'Website Trip Quote \u00b7 Group',
      rows: [['Rider types', '\u201cNine riders with golf bags. Milwaukee to O\u2019Hare.\u201d'], ['The box checks', 'Your rate sheet and the right vehicle'], ['It quotes', 'One Executive Sprinter, $745'], ['Your team gets', 'The trip, ready for the dispatcher to confirm']] },
    { id: 'ohare', tab: 'Airport Sedan', rx: /\bairport\b|\bo.?hare\b|\bflight\b|\bsedan\b/i,
      say: 'Yes. We can build a box that quotes an airport run and takes the trip details. Here is one.', h: 'Website Trip Quote \u00b7 Airport',
      rows: [['Rider types', '\u201cO\u2019Hare to downtown, just me.\u201d'], ['The box checks', 'Your rate sheet and the pickup time'], ['It quotes', 'One Executive Sedan, $132'], ['Your team gets', 'The trip, ready for the dispatcher to confirm']] }
  ];
  var BUILDS = { ava: SHOP, ai100x: SHOP.map(function (b) { var c = {}; for (var k in b) c[k] = b[k]; c.rows = b.rows.map(function (r) { return [r[0].replace('AVA', 'AI100X'), r[1]]; }); return c; }), aic: FLEET };

  function el(tag, cls, text, at) { var n = d.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; if (at) for (var k in at) n.setAttribute(k, at[k]); return n; }
  var ready = null;
  function load() {
    if (!ready) {
      ready = fetch(BRAIN, { credentials: 'omit' }).then(function (r) { if (!r.ok) throw new Error('set'); return r.json(); }).then(function (D) { return W.futureMatch.build(D); });
      ready.catch(function () { ready = null; });
    }
    return ready;
  }

  function mount(band) {
    if (band.__ask) return; band.__ask = 1;
    var brand = band.getAttribute('data-brand') || 'ava', V = band.getAttribute('data-ask') === 'B' ? 'B' : 'A', CFG = W.futureData[brand];
    if (!CFG) return;
    var builds = BUILDS[brand], id = 'ask' + V, SETS = CFG.sets;
    band.classList.add('ask2'); band.setAttribute('data-v', V); band.setAttribute('aria-labelledby', id + '-h');

    /* ---------- build ---------- */
    var wrap = el('div', 'a2-wrap');
    wrap.appendChild(el('p', 'a2-eye', EYE));
    wrap.appendChild(el('h2', 'a2-h', HEAD[brand], { id: id + '-h' }));
    wrap.appendChild(el('p', 'a2-sub', SUB));
    var box = el('div', 'a2-box'), top = el('div', 'a2-top'), name = el('p', 'a2-live');
    name.appendChild(el('span', 'a2-dot', null, { 'aria-hidden': 'true' })); name.appendChild(d.createTextNode('Live AI Chat'));
    var clear = el('button', 'a2-txt', 'Clear chat', { type: 'button', hidden: '' });
    top.appendChild(name); top.appendChild(clear);

    var form = el('form', 'a2-form', null, { novalidate: '', action: '#' + band.id });
    var fld = el('div', 'a2-fld');
    var input = el('textarea', 'a2-in', null, { name: 'q', rows: '2', maxlength: String(MAXQ), autocomplete: 'off', autocapitalize: 'sentences', enterkeyhint: 'send', 'aria-label': 'Ask ' + CFG.name + ' a question', placeholder: HINT });
    var ghost = el('div', 'a2-ghost', null, { 'aria-hidden': 'true', hidden: '' }), gt = el('span'); ghost.appendChild(gt); ghost.appendChild(el('i'));
    fld.appendChild(input); fld.appendChild(ghost);
    var mic = el('button', 'a2-mic', null, { type: 'button', 'aria-label': 'Speak your question', 'aria-pressed': 'false', hidden: '' }); mic.innerHTML = W.callKit.icons.mic;
    var go = el('button', 'a2-go', 'Send \u2191', { type: 'submit', disabled: '' });
    form.appendChild(mic); form.appendChild(fld); form.appendChild(go);

    var log = el('div', 'a2-log', null, { role: 'log', 'aria-live': 'polite', 'aria-label': 'Your chat' });
    var hello = V === 'B' ? el('p', 'a2-msg a2-them', 'Ask about your calls, your prices or a custom order box. The answer shows up right here.') : null;
    if (hello) log.appendChild(hello);

    var asks = el('div', 'a2-asks'), bar = el('div', 'a2-bar');
    bar.appendChild(el('p', 'a2-try', 'Try a question:'));
    var nextBtn = el('button', 'a2-txt', 'Next 4 \u21bb', { type: 'button' }), pauseBtn = el('button', 'a2-txt', 'Pause', { type: 'button', 'aria-pressed': 'false' });
    bar.appendChild(nextBtn); if (!calm) bar.appendChild(pauseBtn);
    var list = el('div', 'a2-list', null, { role: 'group', 'aria-label': 'Questions to tap' });
    var chips = [0, 1, 2, 3].map(function () {
      var b = el('button', 'a2-q', null, { type: 'button' });
      b.appendChild(el('span', 'a2-full')); b.appendChild(el('span', 'a2-short')); list.appendChild(b); return b;
    });
    var see = el('div', 'a2-see', null, { role: 'group', 'aria-label': 'Example custom builds' });
    see.appendChild(el('p', 'a2-try', 'See a custom build:'));
    builds.forEach(function (c) { var b = el('button', 'a2-pill', c.tab, { type: 'button', 'data-build': c.id }); b.addEventListener('click', function () { tapBuild(c); }); see.appendChild(b); });
    asks.appendChild(bar); asks.appendChild(list); asks.appendChild(see);

    box.appendChild(top);
    (V === 'A' ? [form, log, asks] : [log, asks, form]).forEach(function (n) { box.appendChild(n); });
    wrap.appendChild(box);
    var old = el('div', 'a2-old'); old.appendChild(el('p', 'a2-oldh', CFG.h)); old.appendChild(el('p', 'a2-olds', CFG.sub)); wrap.appendChild(old);
    band.textContent = ''; band.appendChild(wrap);

    /* one push-to-talk and Book row. It is made once and moves under the newest answer, so a live call is never cut. */
    var row = W.callKit.make({ tel: CFG.tel, brand: brand, book: CFG.book, cls: 'a2-row tt-short' });

    /* ---------- the four questions ---------- */
    var showing = [], setAt = 0, spot = 0, asked = {}, userPause = false, hover = false, inView = false, touchUntil = 0, tSpot = 0, tSet = 0, was = 0;
    function mark() { chips.forEach(function (b, i) { b.classList.toggle('is-spot', !calm && i === spot); }); }
    function paint(cards) {
      showing = cards;
      chips.forEach(function (b, i) {
        var c = cards[i]; b.hidden = !c; if (!c) return;
        b.setAttribute('data-id', c.id); b.setAttribute('aria-label', c.q);
        b.firstChild.textContent = c.q; b.lastChild.textContent = SHORT[c.id] || (/5-second callback/.test(c.q) ? 'How does the callback work?' : c.q);
      });
      mark();
    }
    function swap(cards) { if (calm) { paint(cards); return; } list.classList.add('is-out'); setTimeout(function () { paint(cards); list.classList.remove('is-out'); }, 220); }
    function fresh() {
      var all = SETS[0].concat(SETS[1], SETS[2]), on = {}; showing.forEach(function (c) { on[c.id] = 1; });
      var left = all.filter(function (c) { return !asked[c.id]; });
      if (left.length < 4) { asked = {}; left = all.slice(); }
      return left.filter(function (c) { return !on[c.id]; }).concat(left.filter(function (c) { return on[c.id]; })).slice(0, 4);
    }
    function next() { tSet = tSpot = spot = 0; if (turns.length) swap(fresh()); else { setAt = (setAt + 1) % SETS.length; swap(SETS[setAt]); } }
    function held() { return calm || userPause || hover || !inView || d.hidden || turns.length > 0 || input.value !== '' || band.contains(d.activeElement) || Date.now() < touchUntil; }
    setInterval(function () {
      var now = Date.now(), dt = Math.min(now - (was || now), 1000); was = now;
      if (held()) return;
      tSpot += dt; tSet += dt;
      if (tSet >= SET_MS) { next(); return; }
      if (tSpot >= SPOT_MS) { tSpot = 0; spot = (spot + 1) % 4; mark(); }
    }, 250);
    box.addEventListener('mouseenter', function () { hover = true; }); box.addEventListener('mouseleave', function () { hover = false; });
    band.addEventListener('touchstart', function () { touchUntil = Date.now() + 12000; }, { passive: true });
    nextBtn.addEventListener('click', next);
    pauseBtn.addEventListener('click', function () { userPause = !userPause; pauseBtn.textContent = userPause ? 'Play' : 'Pause'; pauseBtn.setAttribute('aria-pressed', userPause ? 'true' : 'false'); });
    chips.forEach(function (b) { b.addEventListener('click', function () { var q = b.getAttribute('data-id'); asked[q] = 1; ask(b.getAttribute('aria-label'), q); }); });

    /* ---------- the typing hints: painted over the empty box, gone at the first tap ---------- */
    var hintOff = calm, li = 0, ci = 0, hold = 9;
    function stopHint() { hintOff = true; ghost.hidden = true; input.classList.remove('is-ghost'); }
    if (!calm) {
      var words = TYPED[brand];
      setInterval(function () {
        if (hintOff || !inView || d.hidden) return;
        if (input.value !== '') { ghost.hidden = true; input.classList.remove('is-ghost'); return; }
        if (hold > 0) { hold--; return; }
        ghost.hidden = false; input.classList.add('is-ghost');
        var w = words[li];
        if (ci < w.length) { ci++; gt.textContent = w.slice(0, ci); if (ci === w.length) hold = 28; }
        else { ci = 0; li = (li + 1) % words.length; gt.textContent = ''; hold = 4; }
      }, 60);
      input.addEventListener('focus', stopHint); fld.addEventListener('pointerdown', stopHint);
    }

    /* ---------- asking ---------- */
    var turns = [], turn = 0, cid = '', busy = false;
    function askServer(q, mine) {
      var ctl = typeof AbortController === 'function' ? new AbortController() : null, t = setTimeout(function () { if (ctl) ctl.abort(); }, 12000);
      return fetch(ORIGIN + '/api/ask', { method: 'POST', cache: 'no-store', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: q, brand: brand, src: 'band', cid: cid }), signal: ctl ? ctl.signal : undefined })
        .then(function (r) { return r.json(); }).then(function (j) {
          clearTimeout(t); if (mine !== turn) return '';   /* cleared or asked again since: this reply and its chat id are both dropped */
          if (j && j.cid) cid = String(j.cid);
          return j && j.ok && (j.mode === 'chat' || j.mode === 'grounded') && typeof j.reply === 'string' ? j.reply : '';
        }).catch(function () { clearTimeout(t); return ''; });
    }
    function buildCard(c) {
      var n = el('div', 'a2-card'); n.appendChild(el('p', 'a2-tag', 'Illustrative demo')); n.appendChild(el('p', 'a2-ch', c.h));
      var dl = el('dl', 'a2-dl'); c.rows.forEach(function (r) { var x = el('div'); x.appendChild(el('dt', '', r[0])); x.appendChild(el('dd', '', r[1])); dl.appendChild(x); }); n.appendChild(dl);
      n.appendChild(el('p', 'a2-cf', 'Custom build \u00b7 scoped on your call'));
      n.appendChild(el('p', 'a2-cp', 'It sits on top of your AI phone agent, $497/month + talk time.'));
      return n;
    }
    function buildFor(q) { return builds.filter(function (c) { return c.rx.test(q); })[0] || null; }
    function open(q) {
      if (hello) { hello.remove(); hello = null; }
      var t = el('div', 'a2-turn'); t.appendChild(el('p', 'a2-msg a2-you', q));
      var a = el('p', 'a2-msg a2-them a2-wait', CFG.name + ' is answering...'); t.appendChild(a); log.appendChild(t);
      turns.push(t); while (turns.length > KEEP) turns.shift().remove();
      clear.hidden = false; see3();
      return { t: t, a: a };
      function see3() { try { t.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); } catch (e) {} }
    }
    function close(x, text, card) {
      x.a.textContent = text; x.a.classList.remove('a2-wait');
      if (card) x.t.appendChild(buildCard(card));
      if (turns[turns.length - 1] === x.t) { x.t.appendChild(row); W.callKit.mount(row); }
      busy = false; sync();
      try { x.t.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); } catch (e) {}
    }
    function ask(text, qid) {
      var q = String(text || '').replace(/\s+/g, ' ').trim().slice(0, MAXQ);
      if (!q || busy) return;
      busy = true; sync();
      var mine = ++turn, x = open(q), wait = new Promise(function (r) { setTimeout(r, 420); });
      Promise.all([load(), wait]).then(function (v) {
        if (mine !== turn) return;
        var m = v[0], r = (qid && m.byId(qid, brand)) || m.answer(q, brand), card = qid || r.kind === 'card' ? null : buildFor(q);
        if (r.id) asked[r.id] = 1;
        var out = !qid && r.kind !== 'card' && (cid || r.kind === 'fallback');
        return (out ? askServer(q, mine) : Promise.resolve('')).then(function (reply) {
          if (mine !== turn) return;
          close(x, reply || (r.kind === 'fallback' && card ? card.say : r.a) || m.fallback(brand), card);
          swap(fresh());
        });
      }).catch(function () { if (mine === turn) close(x, 'Our team can walk through that with you on a Discovery Call.', null); });
    }
    function tapBuild(c) { if (busy) return; turn++; var x = open('Show me: ' + c.tab); close(x, c.say, c); }
    clear.addEventListener('click', function () {
      turn++; busy = false; cid = ''; asked = {}; if (row.parentNode) { if (row.querySelector('.tt-live:not([hidden])') || row.querySelector('[aria-busy="true"]')) turns.length && turns[0].parentNode.insertBefore(row, turns[0]); else row.remove(); }   /* a live call moves out of the old answer first, so End Call never leaves the page */
      turns.forEach(function (t) { t.remove(); }); turns = []; clear.hidden = true; setAt = 0; spot = 0; paint(SETS[0]); sync(); input.focus({ preventScroll: true });
    });

    /* an empty box keeps Send off */
    function sync() { go.disabled = busy || !input.value.trim(); }
    input.addEventListener('input', sync);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!go.disabled) send(); } });
    function send() { var v = input.value.trim(); if (!v || busy) return; input.value = ''; ask(v, null); }
    form.addEventListener('submit', function (e) { e.preventDefault(); send(); });

    /* speak the question into the box */
    var SR = W.SpeechRecognition || W.webkitSpeechRecognition, rec = null, hearing = false;
    if (SR) {
      mic.hidden = false;
      mic.addEventListener('click', function () {
        stopHint();
        if (hearing && rec) { try { rec.stop(); } catch (e) {} return; }
        try {
          rec = new SR(); rec.lang = d.documentElement.lang || 'en-US'; rec.interimResults = true; rec.maxAlternatives = 1;
          rec.onresult = function (ev) { var t = ''; for (var i = 0; i < ev.results.length; i++) t += ev.results[i][0].transcript; input.value = t.slice(0, MAXQ); sync(); };
          rec.onerror = function (ev) { if (ev && /not-allowed/.test(ev.error)) mic.hidden = true; };
          rec.onend = function () { hearing = false; mic.setAttribute('aria-pressed', 'false'); input.focus(); };
          rec.start(); hearing = true; mic.setAttribute('aria-pressed', 'true');
        } catch (e) { mic.hidden = true; hearing = false; }
      });
    }

    paint(SETS[0]);
    if ('IntersectionObserver' in W) new IntersectionObserver(function (es) { inView = es[es.length - 1].isIntersecting; if (inView) quietly(); }, { rootMargin: '80px 0px' }).observe(band); else { inView = true; quietly(); }
    function quietly() { load().catch(function () {}); }

    /* ---------- version A on a phone: one slim bar that opens the big box ---------- */
    if (V === 'A' && band.hasAttribute('data-pin')) {
      var pin = el('button', 'a2-pin', null, { type: 'button', 'data-brand': brand }); pin.innerHTML = '<span>Ask Us Anything</span><b aria-hidden="true">\u2191</b>';
      d.body.appendChild(pin); d.body.classList.add('has-a2-pin');
      pin.addEventListener('click', function () { stopHint(); input.focus({ preventScroll: true }); band.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); });
      if ('IntersectionObserver' in W) new IntersectionObserver(function (es) { pin.classList.toggle('is-off', es[es.length - 1].isIntersecting); }).observe(band);
    }
  }
  W.askLab = { mount: mount };
  Array.prototype.forEach.call(d.querySelectorAll('[data-ask]'), mount);
})();
