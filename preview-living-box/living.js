/* living.js · the living Ask box, preview only (Dec 24 2026). Built on the approved white two-row box: assets/ask-band/future-console.js.
   One file for the three sites (three copies, kept identical). The live box files are not touched.
   New here:
   1. One conversation a page. Every slim Ask box ([data-ask-slim]) and the bottom bar open the same white box with that spot's question
      ready in it. They never send it. A question the visitor already typed is never written over. An empty Ask sends nothing.
   2. A late answer can never land in a newer chat: the reply and its chat id are both dropped unless they belong to the current question.
   3. The ring light and its words follow what is really happening. A stored answer goes straight to "Here you go". No fake waiting.
   4. The whole answer arrives and is checked first. Then it shows sentence by sentence, all of it already in the page.
   5. The moving line: 52 a page, shuffled, one or two sell in every ten. It stops on the first tap, focus or key. Pause and Next are always there.
   6. When a line names a button, a ring goes around that one button. It never presses it and never moves the cursor.
   7. Three ways to keep something: My Phone Plan, Hear Your Greeting, Send Me This. Copy works. Sending is not built and is never shown as done.
   Price: no line, chip or answer brings it up. Someone who asks gets one short answer and a link to the site's one price card. */
(function () {
  'use strict';
  var d = document, band = d.querySelector('[data-living-band]');
  if (!band || band.__lv || !window.fetch || !window.futureMatch || !window.futureData || !window.livingLines) return; band.__lv = 1;
  var brand = band.getAttribute('data-brand') || 'ava', page = band.getAttribute('data-page') || 'home', CFG = window.futureData[brand];
  if (!CFG || !CFG.sets || !CFG.sets.length) return;
  var ORIGIN = /(^|\.)aivoiceagency\.ai$/.test(location.hostname) || band.hasAttribute('data-local') ? '' : 'https://aivoiceagency.ai';
  var BRAIN = band.getAttribute('data-brain'), CARD = band.getAttribute('data-price') || '/#start';
  var mq = window.matchMedia ? matchMedia('(prefers-reduced-motion:reduce)') : { matches: false };
  function calm() { return !!mq.matches; }
  var touch = !!(window.matchMedia && matchMedia('(pointer:coarse)').matches);
  var KEEP = 3, MAXQ = 600, CALL_MS = 720000, SLOW_MS = 4000, STUCK_MS = 12000;
  var NAME = { ava: 'AVA', aic: 'AI Chauffeur', ai100x: 'AI100X' }[brand];
  /* the last look at a reply from the live agent: a sentence that brings up a price nobody asked about does not show */
  var PRICEY = /\$\s?497|\$\s?250|custom build|scoped on (your|a)\b[^.]{0,20}\bcall|one-time setup|free basic dashboard/i;

  function el(tag, cls, text, attrs) {
    var n = d.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    if (attrs) for (var k in attrs) n.setAttribute(k, attrs[k]);
    for (var i = 4; i < arguments.length; i++) if (arguments[i]) n.appendChild(arguments[i]);
    return n;
  }
  var NS = 'http://www.w3.org/2000/svg';
  function icon(cls, paths) {
    var s = d.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', cls);
    paths.forEach(function (p) { var n = d.createElementNS(NS, 'path'); n.setAttribute('d', p); s.appendChild(n); });
    return s;
  }
  var UP = ['M12 19V5', 'M5.5 11.5 12 5l6.5 6.5'], MIC = ['M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z', 'M5 11a7 7 0 0 0 14 0', 'M12 18v3'];
  function btn(cls, text, ev, attrs) { var b = el('button', cls, text, { type: 'button' }); if (ev) b.setAttribute('data-event', ev); for (var k in attrs || {}) b.setAttribute(k, attrs[k]); return b; }

  /* ---------- build ---------- */
  band.classList.add('future-band', 'living'); band.setAttribute('aria-labelledby', 'fb-h');
  var wrap = el('div', 'fb-wrap');
  wrap.appendChild(el('h2', 'fb-h', CFG.h, { id: 'fb-h' }));
  wrap.appendChild(el('p', 'fb-sub', CFG.sub));
  var steps = el('ol', 'fb-steps'); CFG.steps.forEach(function (x) { steps.appendChild(el('li', '', x)); }); wrap.appendChild(steps);
  var box = el('div', 'fc', null, { 'data-state': 'idle' });
  /* the ring light, its words, and the moving line with its two controls */
  var ring = el('span', 'lv-ring', null, { 'aria-hidden': 'true' }), label = el('span', 'lv-label', 'Live AI Agent');
  var nextBtn = btn('lv-mini', 'Next', 'ask_line_next', { 'aria-label': 'Next tip' }), pauseBtn = btn('lv-mini', 'Pause', 'ask_line_pause', { 'aria-label': 'Pause the tips' });
  box.appendChild(el('div', 'lv-top', null, {}, el('p', 'lv-name', null, {}, ring, label), el('div', 'lv-ctl', null, {}, pauseBtn, nextBtn)));
  var tip = el('p', 'lv-line'); box.appendChild(tip);
  var log = el('div', 'fc-log', null, { role: 'group', 'aria-label': 'Your chat', tabindex: '0', hidden: '' });
  var form = el('form', 'fc-form', null, { novalidate: '', action: '#ask-band' });
  var ta = el('div', 'fc-ta');
  var input = el('textarea', 'fc-in', null, { name: 'q', rows: '2', maxlength: String(MAXQ), autocomplete: 'off', autocapitalize: 'sentences', enterkeyhint: 'send', 'aria-label': CFG.hint.replace(/\.+$/, ''), placeholder: CFG.hint });
  ta.appendChild(input);
  var note = el('p', 'fc-note');
  var mic = btn('fc-mic', null, 'talk_live_future', { 'aria-label': 'Talk live using your microphone', 'aria-pressed': 'false', hidden: '' });
  mic.appendChild(icon('i-mic', MIC)); mic.appendChild(icon('i-end', ['M7 7h10v10H7z']));
  var go = el('button', 'fc-ask', 'Ask', { type: 'submit', 'data-event': 'ask_submit_future' }); go.appendChild(icon('i-up', UP));
  form.appendChild(log); form.appendChild(ta); form.appendChild(note); form.appendChild(el('div', 'fc-row', null, {}, mic, go)); box.appendChild(form);
  /* the one line a screen reader hears: the wait once, then the whole answer once */
  var heardLine = el('p', 'lv-sr', '', { role: 'status', 'aria-live': 'polite' }); box.appendChild(heardLine);
  var keep = el('div', 'lv-keep', null, { hidden: '' }); box.appendChild(keep);
  box.appendChild(el('p', 'fc-or', 'Or push one of these:'));
  var grid = el('div', 'fc-cards', null, { role: 'group', 'aria-label': 'Questions to push' });
  var btns = [0, 1, 2, 3].map(function () { var b = btn('fc-q', null, 'ask_card_future'); b.appendChild(el('span')); b.appendChild(el('i', '', '\u2192', { 'aria-hidden': 'true' })); grid.appendChild(b); return b; });
  box.appendChild(grid);
  var more = btn('fc-btn', 'Next 4 Questions', 'ask_next4'), planBtn = btn('fc-btn lv-give', 'Make My Phone Plan', 'plan_open', { 'aria-expanded': 'false', 'aria-controls': 'lv-gift' }), greetBtn = btn('fc-btn lv-give', 'Hear Your Greeting', 'greet_open', { 'aria-expanded': 'false', 'aria-controls': 'lv-gift' });
  box.appendChild(el('div', 'fc-ctl', null, {}, more, planBtn));   /* Dec 25 2026: the greeting gift is off the page (0 shop roleplay) */
  var gift = el('section', 'lv-gift', null, { id: 'lv-gift', hidden: '', 'aria-label': 'Something to keep' }); box.appendChild(gift);
  /* the same three doors as the top of the page, close enough to point at */
  var callA = el('a', 'lv-act', null, { href: CFG.tel, 'data-event': 'tel_tap_future' }); callA.appendChild(el('span', '', 'Call ' + CFG.num));
  var ptt = btn('lv-act', null, 'talk_live_future_btn', { 'aria-pressed': 'false', hidden: '' }), TALK_WORD = band.getAttribute('data-talk-word') || 'Push to Talk Right Here', pttWord = el('span', '', TALK_WORD); ptt.appendChild(pttWord);
  var bookA = el('a', 'lv-act lv-book', null, { href: CFG.book, 'data-event': 'book_click_future' }); bookA.appendChild(el('span', '', CFG.btn));
  box.appendChild(el('div', 'lv-acts', null, {}, callA, ptt, bookA));
  wrap.appendChild(box);
  var offer = CFG.offer.split('? '), line = el('p', 'fb-offer', null, {}, el('b', '', offer[0] + '?')); line.appendChild(d.createTextNode(' ' + offer[1]));
  wrap.appendChild(el('div', 'fb-acts', null, {}, line));
  band.textContent = ''; band.appendChild(wrap);

  /* ---------- the ring light and its words. One place sets both, from what is really happening. ---------- */
  var WORD = { idle: 'Live AI Agent', read: 'Reading your question', think: 'Thinking it through', slow: 'Still on it. Hang tight.', done: 'Here you go', stuck: 'That one got stuck. Ask me again, or push Call.', listen: 'I\u2019m listening', rest: 'Live AI Agent' };
  var LOG = [];                                                       /* the order of states, for the checks */
  function state(s) {
    LOG.push({ s: s, t: Math.round(performance.now()) }); if (LOG.length > 60) LOG.shift();
    box.setAttribute('data-state', s); label.textContent = WORD[s] || WORD.idle;
  }

  /* ---------- the answer set ---------- */
  var ready = null, M = null;
  function load() {
    if (!ready) {
      ready = fetch(BRAIN, { credentials: 'omit' }).then(function (r) { if (!r.ok) throw new Error('brain'); return r.json(); }).then(function (D) { M = window.futureMatch.build(D); return M; });
      ready.catch(function () { ready = null; });
    }
    return ready;
  }

  /* ---------- the four questions. They change only when someone pushes Next 4 Questions or gets an answer. ---------- */
  var START = CFG.sets[0], showing = [], asked = {}, shown = {}, last = null, setNo = 0;
  function paint(list) {
    btns.forEach(function (b, i) { var c = list[i]; b.hidden = !c; if (c) { b.setAttribute('data-id', c.id); b.firstChild.textContent = c.q; } });
    showing = list; list.forEach(function (c) { shown[c.id] = 1; });
  }
  function pool() {
    var had = {}, out = [];
    START.forEach(function (c) { had[c.id] = 1; out.push(c); });
    if (M) M.pairs.forEach(function (p) {
      if (!p.id || had[p.id] || p.b !== brand || p.price || /\$|dealership|dashboard|demo|cost|price/i.test(p.q) || p.q.length > 64) return;
      if (/^fut-/.test(p.id) || (p.core && !p.tool)) { had[p.id] = 1; out.push({ id: p.id, q: p.q, tags: p.tags || [] }); }
    });
    return out;
  }
  function deal() {
    var want = [], all = pool(), on = {};
    showing.forEach(function (c) { on[c.id] = 1; });
    if (last && M) M.pairs.some(function (p) { if (p.id === last) { want = p.tags || []; return true; } return false; });
    var left = all.filter(function (c) { return !asked[c.id]; });
    if (left.length < 4) { asked = {}; if (last) asked[last] = 1; shown = {}; left = all.filter(function (c) { return !asked[c.id]; }); }
    return left.map(function (c, i) {
      var s = shown[c.id] ? -10 : 0; (c.tags || []).forEach(function (x) { if (want.indexOf(x) > -1) s++; });
      return { c: c, s: s - (on[c.id] ? 100 : 0), i: i };
    }).sort(function (a, b) { return (b.s - a.s) || (a.i - b.i); }).slice(0, 4).map(function (x) { return x.c; });
  }

  /* ---------- one conversation ---------- */
  var turn = 0, cid = '', busy = false, turns = [], past = [], chat = [], answered = 0, preset = '';
  var wire = { sent: 0, late: 0 };
  function askServer(q, mine) {
    var stop = typeof AbortController === 'function' ? new AbortController() : null, gone = false;
    wire.sent++;
    return new Promise(function (done) {
      var t = setTimeout(function () { gone = true; if (stop) stop.abort(); done({ stuck: true }); }, STUCK_MS);
      fetch(ORIGIN + '/api/ask', { method: 'POST', cache: 'no-store', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: q, brand: brand, src: 'band', cid: cid, n: mine, thread: past.slice(-2) }), signal: stop ? stop.signal : undefined })
        .then(function (r) { return r.json().then(function (j) { return { status: r.status, j: j || {} }; }); })
        .then(function (r) {
          clearTimeout(t);
          if (gone || mine !== turn || (r.j.n != null && r.j.n !== mine)) { wire.late++; return done({ late: true }); }      /* an old reply changes nothing: not the text, not the chat id */
          if (r.status === 429) return done({ limit: true });
          if (r.j.cid) cid = String(r.j.cid);
          done({ reply: r.j.ok && (r.j.mode === 'chat' || r.j.mode === 'grounded') && typeof r.j.reply === 'string' ? r.j.reply : '', j: r.j });
        }).catch(function () { clearTimeout(t); if (!gone) done({ stuck: true }); });
    });
  }
  /* whole sentences, never a letter at a time. "2 AM. The" splits; "aivoiceagency.ai" and "$4.50" do not. */
  function sentences(t) { return String(t).replace(/([.!?]["\u201D\u2019)]?)\s+(?=[A-Z0-9\u201C"\u2018'])/g, '$1\u0001').split('\u0001').filter(Boolean); }
  function noPrice(reply) { return sentences(reply).filter(function (s) { return !PRICEY.test(s); }).join(' ').trim(); }
  function settle(t) {
    log.scrollTop = Math.max(0, t.offsetTop - 2);                     /* the newest question sits at the top. It never jumps to the end. */
    var r = box.getBoundingClientRect(), vh = window.innerHeight || 0;
    if (r.top > vh * 0.75 || r.bottom < 120) try { box.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' }); } catch (e) {}
  }
  function open(q) {
    log.hidden = false;
    var t = el('div', 'fc-turn', null, {}, el('p', 'fc-aq', q), el('p', 'fc-aa is-wait', '', { 'aria-hidden': 'true' }));
    t.lastChild.appendChild(el('i')); t.lastChild.appendChild(el('i')); t.lastChild.appendChild(el('i'));
    log.appendChild(t); turns.push(t); while (turns.length > KEEP) turns.shift().remove();
    settle(t); try { band.dispatchEvent(new CustomEvent('askband:sent', { bubbles: true, detail: { q: q } })); } catch (e) {}
    return t;
  }
  function sources(j) {                                                /* a live web answer shows where it came from */
    var list = j && j.mode === 'grounded' && Array.isArray(j.sources) ? j.sources.filter(function (s) { return s && /^https:\/\//.test(s.url); }).slice(0, 4) : [];
    if (!list.length && !(j && j.mode === 'grounded' && j.suggest)) return null;
    var x = el('details', 'fc-src', null, {}, el('summary', '', 'Web sources'));
    list.forEach(function (s) { x.appendChild(el('a', '', String(s.title || 'Source').slice(0, 90), { href: s.url, target: '_blank', rel: 'noopener nofollow' })); });
    if (j.suggest) { var f = el('iframe', '', null, { sandbox: 'allow-popups allow-popups-to-escape-sandbox', title: 'Related searches', loading: 'lazy' }); f.srcdoc = String(j.suggest); x.appendChild(f); }
    return x;
  }
  function close(t, q, a, how, id, j) {
    var p = t.lastChild; p.className = 'fc-aa'; p.removeAttribute('aria-hidden'); p.textContent = '';
    sentences(a).forEach(function (s, i) { var x = el('span', 'lv-s', s); x.style.setProperty('--i', Math.min(i, 6)); if (i) p.appendChild(d.createTextNode(' ')); p.appendChild(x); });
    var src = sources(j); if (src) t.appendChild(src);
    if (how === 'price') t.appendChild(el('a', 'lv-card', 'See the price card', { href: CARD, 'data-event': 'price_card_link' }));
    if (how === 'limit') { var c = btn('lv-card', 'Copy This Chat', 'chat_copy_limit'); c.addEventListener('click', function () { copy(chatText(), c); }); t.appendChild(c); }
    busy = false; sync(); state(how === 'stuck' ? 'stuck' : 'done');
    if (micState() === 'live') setTimeout(function () { if (micState() === 'live' && !busy) state('listen'); }, 2400);
    heardLine.textContent = (how === 'stuck' ? '' : 'Here you go. ') + a;
    settle(t);
    try { band.dispatchEvent(new CustomEvent('askband:answered', { bubbles: true, detail: { q: q, how: how || '', n: answered + 1 } })); } catch (e) {}
    if (how === 'stuck') { if (!input.value) { input.value = q; preset = q; grow(); } return; }        /* the question stays ready to ask again */
    if (how === 'limit') return;
    /* back to the server go the visitor's own words, plus a stored answer's id or the server's own signed reply. Never a claim of ours it cannot check. */
    past.push(j && j.p ? { q: q.slice(0, 300), a: j.reply.slice(0, 600), p: j.p } : { q: q.slice(0, 300), id: id || '' }); if (past.length > 2) past.shift();
    chat.push({ q: q, a: a }); if (chat.length > 20) chat.shift();
    answered++; if (answered >= 2) offerKeep();
  }
  function ask(text, id) {
    var q = String(text || '').replace(/\s+/g, ' ').trim().slice(0, MAXQ);
    if (!q || busy) return;
    stopLines(); busy = true; sync(); closeKeep();
    var mine = ++turn, t = open(q), timers = [], began = performance.now();
    function off() { timers.forEach(clearTimeout); }
    function after(ms, f) { timers.push(setTimeout(function () { if (mine === turn && busy) f(); }, ms)); }
    if (!M) state('read');                                            /* the answers are still loading */
    load().then(function (m) {
      if (mine !== turn) return;
      var r = (id && m.byId(id, brand)) || m.answer(q, brand), pair = r.id ? m.pairs.filter(function (p) { return p.id === r.id && p.b === brand; })[0] || m.pairs.filter(function (p) { return p.id === r.id; })[0] : null;
      var price = !!(pair && pair.price), out = !id && !price && r.kind !== 'card' && (cid || r.kind === 'fallback');
      function finish(a, how, j) {
        off(); if (mine !== turn) return;
        if (r.id && how !== 'stuck') { asked[r.id] = 1; last = r.id; }
        close(t, q, a, how, j ? '' : r.id, j); paint(deal());
      }
      if (!out) return finish(r.a || m.fallback(brand), price ? 'price' : '');           /* a stored answer: straight to "Here you go" */
      /* the live agent. The question leaves now; the words keep pace with it and hold nothing up. */
      state('read'); heardLine.textContent = 'Reading your question';
      after(700, function () { state('think'); });
      after(Math.max(1000, SLOW_MS - (performance.now() - began)), function () { state('slow'); });
      return askServer(q, mine).then(function (x) {
        if (x.late || mine !== turn) return;
        if (x.stuck) return finish(WORD.stuck, 'stuck');
        if (x.limit) return finish('We\u2019ve covered a lot! Copy this chat, push Call, or push Book.', 'limit');
        var a = noPrice(x.reply || '');
        finish(a || r.a || m.fallback(brand), '', a ? x.j : null);
      });
    }).catch(function () { off(); if (mine === turn) close(t, q, WORD.stuck, 'stuck'); });
  }
  btns.forEach(function (b) { b.addEventListener('click', function () { if (busy) return; var id = b.getAttribute('data-id'); asked[id] = 1; ask(b.firstChild.textContent, id); }); });
  more.addEventListener('click', function () { if (busy) return; load().then(function () { paint(turns.length ? deal() : CFG.sets[setNo = (setNo + 1) % CFG.sets.length]); }, function () { paint(CFG.sets[setNo = (setNo + 1) % CFG.sets.length]); }); });
  function sync() { go.setAttribute('aria-disabled', busy ? 'true' : 'false'); }
  function grow() { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 168) + 'px'; }
  input.addEventListener('input', function () { sync(); grow(); stopLines(); if (micState() === 'idle') { note.textContent = ''; if (!busy && box.getAttribute('data-state') !== 'idle') state('idle'); } });
  input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
  form.addEventListener('submit', function (e) { e.preventDefault(); send(); });
  function micState() { return (window.__askMic && window.__askMic.state) || 'idle'; }
  function send() {
    if (busy) return;
    var v = input.value.trim();
    if (!v) { say(pick('ask')); input.focus({ preventScroll: true }); return; }          /* nothing typed: nothing sent */
    if (micState() === 'idle') note.textContent = '';
    input.value = ''; preset = ''; input.style.height = ''; if (touch) input.blur();
    ask(v, null);
  }
  /* a slim box or the bar: open the one white box with that spot's question ready. It is not sent. */
  function openWith(q) {
    stopLines();
    var own = input.value.trim() && input.value !== preset;
    if (own) say('Your question is still here. Push Ask when you\u2019re ready.');
    else if (q) { input.value = q; preset = q; grow(); say('Your question is ready. Change it, or push Ask.'); point('ask'); }
    input.focus({ preventScroll: true });                             /* inside the tap, so a phone opens its keyboard */
    band.scrollIntoView({ block: 'start', behavior: 'auto' });
    form.scrollIntoView({ block: 'center', behavior: 'auto' });
  }
  Array.prototype.forEach.call(d.querySelectorAll('[data-ask-slim]'), function (a) {
    a.addEventListener('click', function (e) { e.preventDefault(); openWith(a.getAttribute('data-q') || ''); });
  });

  /* ---------- the moving line ---------- */
  var BANK = window.livingLines.bank(brand, page), KEY = 'lv-seen-' + brand + '-' + page, DAYS3 = 2592e5;
  function mix(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function seenIds() { try { var s = JSON.parse(localStorage.getItem(KEY) || 'null'); return s && Date.now() - s.t < DAYS3 ? s.ids : []; } catch (e) { return []; } }
  function mark(id) { try { var ids = seenIds().filter(function (x) { return x !== id; }); ids.push(id); localStorage.setItem(KEY, JSON.stringify({ t: Date.now(), ids: ids.slice(-60) })); } catch (e) {} }   /* line numbers only: nothing about the person */
  /* tens: one or two of every ten sell, never two in a row and never first */
  function deck() {
    var old = seenIds(), fresh = function (x) { return old.indexOf(x.id) < 0; };
    var help = mix(BANK.filter(function (x) { return !x.sell; })), sell = mix(BANK.filter(function (x) { return x.sell; }));
    help = help.filter(fresh).concat(help.filter(function (x) { return !fresh(x); })); sell = sell.filter(fresh).concat(sell.filter(function (x) { return !fresh(x); }));
    var own = help.findIndex(function (x) { return x.own && fresh(x); }); if (own > 0) help.unshift(help.splice(own, 1)[0]);       /* open with a line about this page */
    var out = [], two = Math.random() < 0.5;
    while (help.length) { var ten = help.splice(0, two ? 8 : 9), n = two ? 2 : 1; two = !two;
      if (ten.length >= 5) { var a = 2 + Math.floor(Math.random() * 2); if (sell.length) ten.splice(a, 0, sell.shift()); if (n === 2 && sell.length) ten.splice(Math.min(ten.length, a + 4), 0, sell.shift()); }
      out = out.concat(ten); }
    return out;
  }
  var DECK = deck(), at = -1, hold = false, inView = false, lineT = 0;
  var KEYWORDS = /(Push to Talk|Push Call|Push Book|Push Ask|Push a question|Push the mic|push the mic|Book a Discovery Call|Live Transfer|10-second heads-up|first ring|live|Ask me|Ask how)/;
  function target(t) { return /Push to Talk/.test(t) ? 'ptt' : /Push Call/.test(t) ? 'call' : /Push Book|Book a Discovery Call/.test(t) ? 'book' : /[Pp]ush the mic/.test(t) ? 'mic' : /Push Ask/.test(t) ? 'ask' : /Push a question/.test(t) ? 'card' : ''; }
  function spot(k) { return { ptt: ptt, call: callA, book: bookA, mic: mic, ask: go, card: btns[0] }[k] || null; }
  function point(k) {
    Array.prototype.forEach.call(box.querySelectorAll('.lv-point'), function (n) { n.classList.remove('lv-point'); });
    var n = k && spot(k); if (n && !n.hidden) n.classList.add('lv-point');
  }
  function showLine(x) {
    tip.textContent = ''; var n = 0;
    x.t.split(KEYWORDS).forEach(function (part) {
      if (!part) return; var keyed = KEYWORDS.test(part) && part.replace(KEYWORDS, '') === '';
      part.split(/(\s+)/).forEach(function (w) { if (!w) return; if (/^\s+$/.test(w)) { tip.appendChild(d.createTextNode(' ')); return; } var s = el(keyed ? 'b' : 'span', 'lv-w', w); s.style.setProperty('--i', n++); tip.appendChild(s); });
    });
    tip.setAttribute('data-id', x.id); mark(x.id); point(target(x.t));
    return 3800 + n * 330;                                            /* long enough to read: about 6 to 8 seconds */
  }
  function nextLine() { at++; if (at >= DECK.length) { DECK = deck(); at = 0; } return showLine(DECK[at]); }
  function roll() { clearTimeout(lineT); if (hold || !inView || d.hidden || busy) return; var ms = nextLine(); lineT = setTimeout(roll, ms); }
  function stopLines() { if (hold) return; hold = true; clearTimeout(lineT); point(''); pauseBtn.textContent = 'Play'; pauseBtn.setAttribute('aria-label', 'Play the tips'); }
  function playLines() { hold = false; pauseBtn.textContent = 'Pause'; pauseBtn.setAttribute('aria-label', 'Pause the tips'); roll(); }
  pauseBtn.addEventListener('click', function () { if (hold) playLines(); else stopLines(); });
  nextBtn.addEventListener('click', function () { stopLines(); nextLine(); });
  showLine(DECK[at = 0]); point('');
  ['pointerdown', 'focusin'].forEach(function (n) { box.addEventListener(n, function (e) { if (!e.target.closest || !e.target.closest('.lv-ctl')) stopLines(); }); });
  d.addEventListener('visibilitychange', function () { if (d.hidden) clearTimeout(lineT); else if (!hold) { clearTimeout(lineT); lineT = setTimeout(roll, 2500); } });
  if ('IntersectionObserver' in window) {
    var first = true;
    new IntersectionObserver(function (es) { var was = inView; inView = es[es.length - 1].isIntersecting; if (inView && !was && !hold) { point(target(DECK[at].t)); clearTimeout(lineT); lineT = setTimeout(roll, first ? 6500 : 4000); first = false; } if (!inView) { clearTimeout(lineT); } }, { threshold: 0.2 }).observe(box);
    var seen = new IntersectionObserver(function (es) { if (es[es.length - 1].isIntersecting) { seen.disconnect(); load().catch(function () {}); } }, { rootMargin: '300px 0px' }); seen.observe(band);
  } else { hold = true; load().catch(function () {}); }

  /* ---------- what it says when someone pushes a button ---------- */
  var SAY = {
    call: ['You picked the phone call. Tap Call, and I\u2019ll pick up.', 'Good pick. Your phone opens with our number. Tap Call.'],
    ptt: ['You picked talk right here. Say yes to your mic, then just talk.', 'That\u2019s me, live on this page. Allow your mic and go.'],
    book: ['You picked a call with our team. Now pick a day and a time.', 'Good pick. It takes 20 minutes, and our team calls you.'],
    mic: ['That\u2019s the mic. Say yes to it, and I\u2019ll listen.'],
    ask: ['The box is empty. Type your question right here.', 'Type your question first. Then push Ask.']
  }, sayN = {};
  function pick(k) { var n = sayN[k] = (sayN[k] || 0) + 1; return SAY[k][(n - 1) % SAY[k].length]; }
  function say(m, withTel) {
    note.textContent = m || ''; if (m) heardLine.textContent = m;
    if (withTel) note.appendChild(el('a', '', CFG.num, { href: CFG.tel, 'data-event': 'tel_tap_mic_line' }));
  }
  callA.addEventListener('click', function () { say(pick('call')); });
  bookA.addEventListener('click', function () { say(pick('book')); });
  /* the three buttons at the top of the page get the same friendly line, right under them */
  var tt = d.querySelector('[data-tt]');
  if (tt) {
    var under = el('p', 'lv-under', '', { role: 'status' }); tt.appendChild(under);
    [['[data-tt-call]', 'call'], ['[data-tt-talk]', 'ptt'], ['.tt-book', 'book']].forEach(function (x) {
      var b = tt.querySelector(x[0]); if (b) b.addEventListener('click', function () { var on = x[1] === 'ptt' && window.__pwc && window.__pwc.state !== 'idle' && window.__pwc.state !== 'connecting'; under.textContent = on ? '' : pick(x[1]); });
    });
    setInterval(function () { if (window.__pwc && window.__pwc.state === 'live' && under.textContent) under.textContent = ''; }, 500);
  }

  /* ---------- copy: works today, on the visitor's own device. Nothing is sent. ---------- */
  function copy(text, b) {
    var was = b.getAttribute('data-was') || b.textContent; b.setAttribute('data-was', was);
    function ok() { b.textContent = 'Copied'; heardLine.textContent = 'Copied.'; setTimeout(function () { b.textContent = was; }, 2200); }
    function old() {
      var t = el('textarea', '', null, { readonly: '' }); t.value = text; t.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0'; d.body.appendChild(t); t.select();
      var did = false; try { did = d.execCommand('copy'); } catch (e) {} t.remove(); b.focus({ preventScroll: true });
      if (did) ok(); else { b.textContent = 'Press and hold to copy'; setTimeout(function () { b.textContent = was; }, 2600); }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, old); else old();
  }
  function foot() { return '\n\n' + CFG.name + ' \u00b7 ' + CFG.num; }
  function chatText() { return chat.map(function (x) { return 'You: ' + x.q + '\n' + NAME + ': ' + x.a; }).join('\n\n') + foot(); }
  var LATER = 'Text and email turn on later. Copy works right now.';
  /* Text it · Email it · Copy it. The first two are the look only: they say so, take nothing and send nothing. */
  function sendRow(getText, copyWord, copyEvent) {
    var say2 = el('p', 'lv-small', '', { role: 'status' }), c = btn('lv-chip is-on', copyWord, copyEvent), t = btn('lv-chip', 'Text it', 'send_text_preview'), m = btn('lv-chip', 'Email it', 'send_email_preview');
    c.addEventListener('click', function () { copy(getText(), c); });
    [t, m].forEach(function (b) { b.addEventListener('click', function () { say2.textContent = LATER; }); });
    return el('div', 'lv-send', null, {}, el('div', 'lv-row', null, {}, t, m, c), say2);
  }

  /* ---------- Send Me This: after the second answer, once a visit ---------- */
  function keptBefore() { try { return sessionStorage.getItem('lv-keep') === '1'; } catch (e) { return false; } }
  function offerKeep() {
    if (keptBefore() || !keep.hidden || !gift.hidden) return;
    keep.textContent = '';
    var no = btn('lv-no', 'Not now. Keep looking around.', 'keep_not_now'); no.addEventListener('click', function () { closeKeep(); more.focus({ preventScroll: true }); });
    keep.appendChild(el('p', 'lv-h', 'Want to keep this? I\u2019ll send it to you.'));
    keep.appendChild(sendRow(chatText, 'Copy it', 'chat_copy')); keep.appendChild(el('p', 'lv-small', 'One message with this chat. That\u2019s all.')); keep.appendChild(no);
    keep.hidden = false; try { sessionStorage.setItem('lv-keep', '1'); } catch (e) {}
  }
  function closeKeep() { keep.hidden = true; }

  /* ---------- the two gifts: a plan and a greeting ---------- */
  function shut(back) { gift.hidden = true; gift.textContent = ''; [planBtn, greetBtn].forEach(function (b) { b.setAttribute('aria-expanded', 'false'); }); if (back) back.focus({ preventScroll: true }); }
  function openGift(b, draw) {
    var was = b.getAttribute('aria-expanded') === 'true'; shut(); if (was) return;
    stopLines(); closeKeep(); b.setAttribute('aria-expanded', 'true'); gift.hidden = false; draw();
    var h = gift.querySelector('.lv-h'); if (h) h.focus({ preventScroll: true });
    gift.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
  }
  function notNow(b) { var n = btn('lv-no', 'Not now. Keep looking around.', 'gift_not_now'); n.addEventListener('click', function () { shut(b); }); return n; }
  function title(t) { return el('h3', 'lv-h', t, { tabindex: '-1' }); }

  var DO = {
    ava: [['Home services', 'the problem, the address and how soon'], ['Clinic or vet', 'who it is for, what is going on and how soon'], ['Solar', 'the address, who owns the home and what they want'], ['Something else', 'their name, their number and what they need']],
    aic: [['Limo or black car', 'the pickup, the drop-off, the time, the riders and the bags'], ['Charter bus', 'the group size, the stops, the date and the times'], ['Towing', 'where the vehicle is, what it is and where it goes'], ['Something else', 'the pickup, the drop-off and the time']],
    ai100x: [['Home services', 'the problem, the town and how soon'], ['Clinics', 'who it is for, the closest office and how soon'], ['Solar', 'the town, who owns the home and what they want'], ['Something else', 'the town, the closest store and what they need']]
  }[brand];
  var WHEN = [['Nights and weekends', 'Nights and weekends'], ['When we\u2019re busy', 'When every line is busy'], brand === 'aic' ? ['Airport rush', 'During the airport rush'] : ['New leads', 'When a new lead calls']];
  var FIRST = brand === 'aic' ? [['Book the trip', 'It quotes your rate sheet, books the trip and texts your team the trip sheet.'], ['Reach my team', 'It runs a Live Transfer to your dispatcher and says who is calling and why.'], ['Take a message', 'It takes the message and texts it to your team right after the call.']]
    : [['Book a visit', 'It books an open time on your calendar and texts your team the details.'], ['Reach my team', 'It runs a Live Transfer to your team and says who is calling and why.'], ['Take a message', 'It takes the message and texts it to your team right after the call.']];
  function plan() {
    var got = [], Q = [['What do you do?', DO], ['When do calls pile up?', WHEN], ['What should happen first?', FIRST]];
    function step(n) {
      gift.textContent = '';
      if (n < 3) {
        var row = el('div', 'lv-row', null, { role: 'group', 'aria-label': Q[n][0] });
        Q[n][1].forEach(function (o) { var b = btn('lv-chip', o[0], 'plan_step_' + (n + 1)); b.addEventListener('click', function () { got[n] = o; step(n + 1); gift.querySelector('.lv-h').focus({ preventScroll: true }); }); row.appendChild(b); });
        gift.appendChild(title(Q[n][0])); gift.appendChild(row); gift.appendChild(el('p', 'lv-small', 'Tap ' + (n + 1) + ' of 3'));
      } else {
        var three = [got[1][1] + ', ' + NAME + ' picks up in your company\u2019s name.', 'It asks for ' + got[0][1] + '.', got[2][1]];
        var ol = el('ol', 'lv-plan'); three.forEach(function (t) { ol.appendChild(el('li', '', t)); });
        gift.appendChild(title('Your first phone plan')); gift.appendChild(ol);
        gift.appendChild(el('p', 'lv-ask', 'Where should I send your plan?'));
        gift.appendChild(sendRow(function () { return 'My first phone plan (' + got[0][0] + ')\n1. ' + three.join('\n').replace(/\n/, '\n2. ').replace(/\n(?!2)/, '\n3. ') + foot(); }, 'Copy My Plan', 'plan_copy'));
        gift.appendChild(el('p', 'lv-small', 'One message with your plan. That\u2019s all.'));
      }
      gift.appendChild(notNow(planBtn));
    }
    step(0);
  }
  function greeting() {
    var f = el('form', 'lv-greet', null, { novalidate: '' }), i = el('input', 'lv-in', null, { id: 'lv-co', type: 'text', maxlength: '40', autocomplete: 'organization', enterkeyhint: 'done' }), b = el('button', 'lv-chip is-on', 'Show My Greeting', { type: 'submit', 'data-event': 'greet_show' });
    var out = el('div', 'lv-out', null, { 'aria-live': 'off' });
    f.appendChild(el('label', 'lv-small', 'Your company name', { 'for': 'lv-co' })); f.appendChild(el('div', 'lv-row', null, {}, i, b));
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var n = i.value.replace(/[^\w\s&'\u2019.,-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
      out.textContent = '';
      if (!n) { out.appendChild(el('p', 'lv-small', 'Type your company name first.')); i.focus(); return; }
      if (touch) i.blur();
      var g = { ava: ['This is AVA, our AI phone agent.', 'What can I help with?'], aic: ['I\u2019m the AI phone agent here.', 'Where can we pick you up?'], ai100x: ['I\u2019m the AI phone agent for all our locations.', 'What town are you in?'] }[brand];
      var three = ['Thanks for calling ' + n + '.'].concat(g), bq = el('blockquote', 'lv-say'); three.forEach(function (t) { bq.appendChild(el('span', '', t)); });
      var talk = btn('lv-chip', 'Push to Talk Right Here', 'greet_talk'), call = el('a', 'lv-chip', 'Call ' + CFG.num, { href: CFG.tel, 'data-event': 'greet_call' }), cp = btn('lv-chip', 'Copy My Greeting', 'greet_copy');
      talk.hidden = ptt.hidden; talk.addEventListener('click', function () { ptt.click(); }); cp.addEventListener('click', function () { copy(three.join(' ') + foot(), cp); });
      out.appendChild(bq); out.appendChild(el('p', 'lv-ask', 'Want to talk to me for real?'));
      out.appendChild(el('p', 'lv-small', 'You\u2019ll hear our own greeting on this line. We put your name on it when we build your phones.'));
      out.appendChild(el('div', 'lv-row', null, {}, talk, call, cp)); heardLine.textContent = three.join(' ');
    });
    gift.appendChild(title('Type your company name. I\u2019ll show you how I\u2019d answer your phone.')); gift.appendChild(f); gift.appendChild(out); gift.appendChild(notNow(greetBtn));
  }
  planBtn.addEventListener('click', function () { openGift(planBtn, plan); });
  greetBtn.addEventListener('click', function () { openGift(greetBtn, greeting); });

  paint(START); sync();

  /* ---------- the slim Ask bar at the bottom of a homepage. It talks about the part of the page on screen. ---------- */
  if (page === 'home') (function () {
    var bar = el('div', 'fbar', null, { 'data-brand': brand }), b = btn('fbar-b', null, 'ask_bar_open'), q = el('span', 'fbar-q'), a = el('span', 'fbar-a', 'Ask'); a.appendChild(icon('i-up', UP));
    b.appendChild(q); b.appendChild(a); bar.appendChild(b); d.body.appendChild(bar);
    var top = d.querySelector('[data-tt]'), parts = Array.prototype.slice.call(d.querySelectorAll('[data-bar]')), now = null;
    function set(line, ask) { if (now === ask) return; now = ask; q.textContent = line; b.setAttribute('aria-label', line + ' Opens the Ask box.'); }
    set('Ask me about anything on this page.', CFG.sets[1][0].q);
    function look() {
      var vh = window.innerHeight, r = box.getBoundingClientRect(), t = top && top.getBoundingClientRect(), f = d.activeElement;
      var talk = (window.__pwc && window.__pwc.state !== 'idle') || micState() !== 'idle', keys = f && /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName);
      parts.some(function (p) { var x = p.getBoundingClientRect(); if (x.top < vh * 0.6 && x.bottom > vh * 0.4) { set(p.getAttribute('data-bar'), p.getAttribute('data-bar-q')); return true; } return false; });
      var up = !(t && t.bottom > 8) && r.top > vh - 40 && !talk && !keys && !d.querySelector('dialog[open]');
      bar.classList.toggle('is-up', up); b.tabIndex = up ? 0 : -1; bar.setAttribute('aria-hidden', up ? 'false' : 'true');
    }
    var due = 0; function soon() { if (!due) due = requestAnimationFrame(function () { due = 0; look(); }); }
    window.addEventListener('scroll', soon, { passive: true }); window.addEventListener('resize', soon); setInterval(look, 400); look();
    b.addEventListener('click', function () { openWith(now); look(); });
  })();

  window.__living = { log: LOG, net: wire, bank: BANK, deck: deck, state: function () { return box.getAttribute('data-state'); }, cid: function () { return cid; }, held: function () { return hold; }, sentences: sentences, noPrice: noPrice };

  /* ---------- talk live ---------- */
  if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) return;
  mic.hidden = false; ptt.hidden = false;
  var API = ORIGIN + '/api/create-web-call', SDK = ORIGIN + '/assets/js/vendor/voice-web-3.0.2.js';
  var SILENT = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==';
  var V = window.__askMic = { state: 'idle', posts: 0, log: [] };
  /* Dec 25 2026: one owner for sound and the mic on a page (audio-session-2027.js). This box asks it for the floor inside the tap. */
  var S = window.avaSession || null, ME = { who: 'ask-box' };
  var sdk = null, client = null, probe = null, net = null, run = 0, pressAt = 0, endAt = 0, cut = 0, routeT = 0, hearT = 0, AC = null, OUT = null;
  function quiet(p) { try { if (p && p.catch) p.catch(function () {}); } catch (e) {} }
  function within(p, ms) { return Promise.race([p, new Promise(function (_, no) { setTimeout(function () { no(new Error('timeout')); }, ms); })]); }
  function lib() { if (!sdk) { sdk = import(SDK); sdk.catch(function () { sdk = null; }); } return sdk; }
  function show(s) {
    V.state = s; V.log.push(s); box.setAttribute('data-voice', s);
    if (S && s !== 'connecting') S.set(ME, s);                       /* "connecting" is told after the mic says yes */
    if (s === 'live') state('listen'); else if (s === 'idle' && box.getAttribute('data-state') === 'listen') state('idle');
    pttWord.textContent = s === 'live' ? 'End Call' : s === 'connecting' ? 'Tap to cancel' : TALK_WORD; ptt.setAttribute('aria-pressed', s === 'live' ? 'true' : 'false');
    mic.setAttribute('aria-pressed', s === 'live' ? 'true' : 'false');
    mic.setAttribute('aria-label', s === 'live' ? 'End the live call' : s === 'connecting' ? 'Cancel' : 'Talk live using your microphone');
    if (s === 'connecting') mic.setAttribute('aria-busy', 'true'); else mic.removeAttribute('aria-busy');
  }
  /* runs inside the tap, before anything waits: iPhone only allows sound that starts there */
  function outEl() {
    if (OUT) return OUT;
    OUT = el('audio', '', null, { playsinline: '', 'data-pwc-out': '' }); OUT.autoplay = true;
    OUT.style.cssText = 'position:absolute;width:1px;height:1px;opacity:0;pointer-events:none'; band.appendChild(OUT); return OUT;
  }
  function unlock() {
    try { var C = window.AudioContext || window.webkitAudioContext; if (C) { AC = AC || new C(); quiet(AC.resume()); } } catch (e) {}
    try { Array.prototype.forEach.call(d.querySelectorAll('audio,video'), function (m) { if (m !== OUT && !m.paused) m.pause(); }); } catch (e) {}
    try { var o = outEl(); o.muted = false; o.srcObject = null; o.src = SILENT; quiet(o.play()); } catch (e) {}
  }
  function heard() {
    var tr = client && client.transport, ms = null;
    try {
      if (tr && tr.room && tr.room.remoteParticipants) tr.room.remoteParticipants.forEach(function (p) {
        var pubs = p.audioTrackPublications || p.audioTracks; if (!pubs) return;
        pubs.forEach(function (pub) {
          var t = pub && pub.track; if (!t || !t.mediaStreamTrack) return;
          ms = ms || new MediaStream(); ms.addTrack(t.mediaStreamTrack);
          (t.attachedElements || []).forEach(function (x) { if (x !== OUT) x.muted = true; });
        });
      });
      else if (tr && tr.audioEl && tr.audioEl.srcObject) { ms = tr.audioEl.srcObject; tr.audioEl.muted = true; }
    } catch (e) {}
    return ms;
  }
  function ids(s) { return s.getAudioTracks().map(function (t) { return t.id; }).sort().join(); }
  function route() {
    var ms = heard(); if (!ms || !ms.getAudioTracks().length) return false;
    var o = outEl();
    if (!o.srcObject || ids(o.srcObject) !== ids(ms)) { o.removeAttribute('src'); o.srcObject = ms; }
    o.muted = false; o.volume = 1; if (o.paused) quiet(o.play());
    return true;
  }
  function letGo() { if (probe) { probe.getTracks().forEach(function (t) { t.stop(); }); probe = null; } }
  function hangUp(msg, withTel) {
    run++; clearTimeout(cut); clearInterval(routeT); clearTimeout(hearT); letGo();
    if (net) { try { net.abort(); } catch (e) {} net = null; }
    var c = client; client = null; if (c) try { c.removeAllListeners(); c.stopCall(); } catch (e) {}
    if (OUT) try { OUT.pause(); OUT.srcObject = null; OUT.removeAttribute('src'); } catch (e) {}
    endAt = Date.now(); show('idle'); say(msg, withTel);
  }
  function onAir() {
    if (V.state === 'live') return;
    show('live'); say('Live \u00b7 Listening'); route();
    var n = 0; clearInterval(routeT); routeT = setInterval(function () { route(); if (++n >= 16) clearInterval(routeT); }, 400);
    hearT = setTimeout(function () {
      if (V.state !== 'live' || (route() && OUT && !OUT.paused)) return;
      say(''); var b = el('button', 'fc-un', 'No sound? Tap here', { type: 'button', 'data-event': 'webcall_unmute' });
      b.addEventListener('click', function () { if (AC) quiet(AC.resume()); if (client && client.startAudioPlayback) quiet(client.startAudioPlayback()); if (OUT) quiet(OUT.play()); route(); say('Live \u00b7 Listening'); });
      note.appendChild(b);
    }, 5000);
    cut = setTimeout(function () { hangUp('That was 12 minutes. Continue by typing.'); }, CALL_MS);
  }
  async function start(door) {
    var mine = ++run, got;
    pressAt = Date.now(); show('connecting'); say('Allow your mic');
    quiet(lib());                                                   /* a file from our own site: no call, no cost */
    /* 1. the microphone, and nothing else, until the visitor taps Allow */
    try { got = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
    catch (e) { if (mine === run) hangUp('Mic is off. Call ', true); return; }
    if (mine !== run) { got.getTracks().forEach(function (t) { t.stop(); }); return; }
    probe = got; if (S) S.set(ME, 'connecting'); say('Connecting\u2026');
    /* 2. only now ask for a call */
    try {
      net = typeof AbortController === 'function' ? new AbortController() : null; V.posts++;
      var r = await within(fetch(API, { method: 'POST', cache: 'no-store', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: 'ask-band', brand: brand }), signal: net ? net.signal : undefined }), 15000);
      var j = await r.json().catch(function () { return {}; });
      if (mine !== run) return;
      net = null; if (!r.ok || !j.access_token) throw new Error('start');
      if (S) S.call(ME, j.call_id);
      var mod = await within(lib(), 15000); if (mine !== run) return;
      letGo();                                                      /* the call opens the mic itself */
      var Client = mod[Object.keys(mod).filter(function (n) { return /WebClient$/.test(n); })[0]], c = client = new Client();
      c.on('call_started', function () { if (mine === run) onAir(); });
      c.on('call_ready', function () { if (mine === run) route(); });
      c.on('agent_start_talking', function () { if (mine === run) { route(); if (S) S.voice(ME, true); } });
      c.on('agent_stop_talking', function () { if (mine === run && S) S.voice(ME, false); });
      c.on('call_ended', function () { if (mine === run) hangUp('Call ended.'); });
      c.on('error', function () { if (mine === run) hangUp('Busy now. Call ', true); });
      await c.startCall({ callId: j.call_id, accessToken: j.access_token, transport: j.transport, iceServers: j.ice_servers, url: j.url, emitRawAudioSamples: false });
      if (mine !== run) { try { c.stopCall(); } catch (e) {} return; }
      onAir();
    } catch (e) { if (mine === run) hangUp('Busy now. Call ', true); }
  }
  function press(door) {
    stopLines();
    var now = Date.now(), top = window.__pwc && window.__pwc.state;
    if (V.state === 'live') { hangUp('Call ended.'); return; }
    if (V.state === 'connecting') { if (now - pressAt > 600) hangUp('Canceled. Mic is off.'); return; }   /* a double tap does nothing */
    if (now - endAt < 900) return;
    if (top === 'live' || top === 'connecting') { say('You are on a call up top.'); return; }
    if (S && !S.claim(ME)) { say('You are on a call up top.'); return; }   /* one talk a page; the claim pauses any recording */
    unlock(); start(door);
  }
  mic.addEventListener('click', function () { press('mic'); });
  ptt.addEventListener('click', function () { press('ptt'); });
  /* one call at a time: a tap on any other call button on the page ends this one first */
  d.addEventListener('click', function (e) { var b = e.target && e.target.closest && e.target.closest('[data-pwc],[data-tt-talk]'); if (b && V.state !== 'idle') hangUp(''); }, true);
  window.addEventListener('pagehide', function () { if (V.state !== 'idle') hangUp(''); });
})();
