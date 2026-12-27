/* future-console.js · "Ask Us Anything.", the live Ask box above the footer (white two-row box, Dec 23 2026). It builds itself inside
   <section data-future-band>. One file for aivoiceagency.ai, ai100x.ai and aichauffeur.ai (three copies, kept identical).
   Row 1: the place to type. Row 2: the microphone on the left, Ask on the right. The chat scrolls inside the same white box.
   Around it: the three steps, four questions that turn over (12 a brand), and one line that offers the same box.
   Answers: a tapped question and every sure match come from brain.json through future-match.js, in the page, at once.
   A typed question with no sure match, or a typed follow-up in an open chat, goes to /api/ask. No answer there: the page's own line shows.
   A band marked data-private never sends a typed question (pages whose own words say nothing typed leaves the page), so the words
   "live AI agent" are left off there. It books nothing.
   The three homepages also get a slim Ask bar at the bottom of the screen. One tap opens the big box.
   The microphone: the browser asks for permission first. Only after Allow does the page ask for a call. No mic, no call request,
   nothing spent. Nothing takes the cursor on load, so no keyboard opens by itself. 12 minutes a call (Shane, Dec 25 2026); the server holds the hourly count.
   Dec 25 2026 (v11.1): the microphone asks audio-session-2027.js for the floor inside the tap, so a recording stops on the spot and
   two talks never run at once. A question going out and its answer coming back are told to the page (askband:sent, askband:answered). */
(function () {
  'use strict';
  // The visit counter (AI-search visits, call taps, Ask box use; never the question). It loads once: a page that has it already is left alone.
  try { if (!window.__avaVisitPulse && !document.querySelector('script[src*="visit-pulse.js"]')) { var vp = document.createElement('script'); vp.async = true; vp.src = 'https://aivoiceagency.ai/js/visit-pulse.js?v=20261224a'; document.head.appendChild(vp); } } catch (e) {}
  var d = document, band = d.querySelector('[data-future-band]');
  if (!band || band.__fc || !window.fetch || !window.futureMatch || !window.futureData) return; band.__fc = 1;
  var hn = location.hostname;
  var brand = band.getAttribute('data-brand') || (/aichauffeur/.test(hn) ? 'aic' : /ai100x/.test(hn) ? 'ai100x' : 'ava');
  var CFG = window.futureData[brand];
  if (!CFG || !CFG.sets || !CFG.sets.length) return;
  var same = /(^|\.)aivoiceagency\.ai$/.test(hn) || !!band.getAttribute('data-local');
  var ORIGIN = same ? '' : 'https://aivoiceagency.ai';
  var src = band.getAttribute('data-brain') || '/assets/ask-band/brain.json?v=' + (window.futureData.v || '1');
  var calm = !!(window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches);
  var touch = !!(window.matchMedia && matchMedia('(pointer:coarse)').matches);
  var WAIT_MS = 260, KEEP = 3, MAXQ = 600, CALL_MS = 720000;
  var START = CFG.sets[0], PRIVATE = band.hasAttribute('data-private');

  function el(tag, cls, text, attrs) {
    var n = d.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    if (attrs) for (var k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }
  var NS = 'http://www.w3.org/2000/svg';
  function icon(cls, paths) {
    var s = d.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', cls);
    paths.forEach(function (p) { var n = d.createElementNS(NS, 'path'); n.setAttribute('d', p); s.appendChild(n); });
    return s;
  }

  /* ---------- build ---------- */
  band.classList.add('future-band'); band.setAttribute('data-brand', brand); band.setAttribute('aria-labelledby', 'fb-h');
  var wrap = el('div', 'fb-wrap');
  wrap.appendChild(el('h2', 'fb-h', CFG.h, { id: 'fb-h' }));
  wrap.appendChild(el('p', 'fb-sub', PRIVATE ? 'It knows our company and answers you right here.' : CFG.sub));
  var steps = el('ol', 'fb-steps');
  CFG.steps.forEach(function (x, i) { steps.appendChild(el('li', '', PRIVATE && i === 2 ? 'Read your answer.' : x)); });
  wrap.appendChild(steps);
  var box = el('div', 'fc');
  if (!PRIVATE) { var name = el('p', 'fc-name'); name.appendChild(el('i', '', null, { 'aria-hidden': 'true' })); name.appendChild(d.createTextNode('Live AI Agent')); box.appendChild(name); }
  var live = el('div', 'fc-log', null, { role: 'log', 'aria-live': 'polite', 'aria-label': 'Your chat', tabindex: '0', hidden: '' });
  var form = el('form', 'fc-form', null, { novalidate: '', action: '#ask-band' });
  var ta = el('div', 'fc-ta'), ghost = el('span', 'fc-ghost', null, { 'aria-hidden': 'true', hidden: '' });
  var input = el('textarea', 'fc-in', null, { name: 'q', rows: '2', maxlength: String(MAXQ), autocomplete: 'off', autocapitalize: 'sentences', enterkeyhint: 'send',
    'aria-label': CFG.hint.replace(/\.+$/, ''), placeholder: CFG.hint });
  ta.appendChild(ghost); ta.appendChild(input);
  var tools = el('div', 'fc-row');
  var note = el('p', 'fc-note', '', { role: 'status' });
  var mic = el('button', 'fc-mic', null, { type: 'button', 'aria-label': 'Talk live using your microphone', 'aria-pressed': 'false', 'data-event': 'talk_live_future', hidden: '' });
  mic.appendChild(icon('i-mic', ['M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z', 'M5 11a7 7 0 0 0 14 0', 'M12 18v3']));
  mic.appendChild(icon('i-end', ['M7 7h10v10H7z']));
  var go = el('button', 'fc-ask', 'Ask', { type: 'submit', 'data-event': 'ask_submit_future' });
  go.appendChild(icon('i-up', ['M12 19V5', 'M5.5 11.5 12 5l6.5 6.5']));
  tools.appendChild(mic); tools.appendChild(go);
  form.appendChild(live); form.appendChild(ta); form.appendChild(note); form.appendChild(tools);
  var micLine = el('p', 'fc-say', CFG.mic, { hidden: '' });
  var grid = el('div', 'fc-cards', null, { role: 'group', 'aria-label': 'Questions to push' });
  var btns = [0, 1, 2, 3].map(function () {
    var b = el('button', 'fc-q', null, { type: 'button', 'data-event': 'ask_card_future' });
    b.appendChild(el('span')); b.appendChild(el('i', '', '\u2192', { 'aria-hidden': 'true' })); grid.appendChild(b); return b;
  });
  var ctl = el('div', 'fc-ctl'), nextBtn = el('button', 'fc-btn', 'Next 4 Questions', { type: 'button' }), pauseBtn = el('button', 'fc-btn', 'Pause', { type: 'button', hidden: '' });
  ctl.appendChild(nextBtn); ctl.appendChild(pauseBtn);
  box.appendChild(form); box.appendChild(micLine); box.appendChild(el('p', 'fc-or', 'Or push one of these:')); box.appendChild(grid); box.appendChild(ctl);
  wrap.appendChild(box);

  var acts = el('div', 'fb-acts'), offer = CFG.offer.split('? ');
  var line = el('p', 'fb-offer'); line.appendChild(el('b', '', offer[0] + '?')); line.appendChild(d.createTextNode(' ' + offer[1])); acts.appendChild(line);
  acts.appendChild(el('a', 'fb-btn fb-book', CFG.btn, { href: CFG.book, 'data-event': 'book_click_future' }));
  wrap.appendChild(acts);
  /* look: brand color by default. White when the section carries data-skin="white", or on a preview page opened with ?skin=white */
  var skinQ = /^\/preview-/.test(location.pathname) && /[?&]skin=(white|brand)(&|$)/.exec(location.search);
  if (skinQ) { if (skinQ[1] === 'white') band.setAttribute('data-skin', 'white'); else band.removeAttribute('data-skin'); }
  band.textContent = ''; band.appendChild(wrap);

  /* ---------- the answer set ---------- */
  var ready = null, M = null;
  function load() {
    if (!ready) {
      ready = fetch(src, { credentials: 'omit' }).then(function (r) { if (!r.ok) throw new Error('brain'); return r.json(); })
        .then(function (D) { M = window.futureMatch.build(D); return M; });
      ready.catch(function () { ready = null; });
    }
    return ready;
  }
  if ('IntersectionObserver' in window) {
    var seen = new IntersectionObserver(function (es) { if (es[es.length - 1].isIntersecting) { seen.disconnect(); load().catch(function () {}); } }, { rootMargin: '200px 0px' });
    seen.observe(band);
  } else load().catch(function () {});

  /* ---------- the four questions: the starters first, then related ones not asked yet. Never a price in one. ---------- */
  var showing = [], asked = {}, shown = {}, last = null;
  function paint(list) {
    btns.forEach(function (b, i) { var c = list[i]; b.hidden = !c; if (c) { b.setAttribute('data-id', c.id); b.firstChild.textContent = c.q; } });
    showing = list; list.forEach(function (c) { shown[c.id] = 1; });
  }
  function pool() {
    var had = {}, out = [];
    START.forEach(function (c) { had[c.id] = 1; out.push(c); });
    if (M) M.pairs.forEach(function (p) {
      if (!p.id || had[p.id] || p.b !== brand || /\$|dealership|dashboard|demo/i.test(p.q) || p.q.length > 64 || /\$250/.test(p.a)) return;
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

  /* ---------- asking ---------- */
  var turn = 0, cid = '', busy = false, turns = [], past = [];
  /* only an answer the page does not hold itself is taken from the server; anything else, or no reply in 12 s, is '' */
  function askServer(q, mine) {
    var ctl = typeof AbortController === 'function' ? new AbortController() : null, late = false, t = 0;
    /* 12 s is the most a visitor waits, even when the browser cannot cancel the request: what comes in after that is dropped */
    var limit = new Promise(function (r) { t = setTimeout(function () { late = true; if (ctl) ctl.abort(); r(null); }, 12000); });
    return Promise.race([limit, fetch(ORIGIN + '/api/ask', { method: 'POST', cache: 'no-store', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: q, brand: brand, src: 'band', cid: cid, n: mine, thread: past.slice(-2) }), signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        clearTimeout(t);
        if (late || mine !== turn || (j && j.n != null && j.n !== mine)) return null;   /* an older question: its answer and its chat id are both dropped */
        if (j && j.cid) cid = String(j.cid);
        return j && j.ok && (j.mode === 'chat' || j.mode === 'grounded') && typeof j.reply === 'string' ? j : null;
      }).catch(function () { clearTimeout(t); return null; })]);
  }
  function settle(t) {
    live.scrollTop = Math.max(0, t.offsetTop - 2);                  /* the newest question sits at the top of the list */
    var r = box.getBoundingClientRect(), vh = window.innerHeight || 0;
    if (r.top < 0 || r.top > vh * 0.6) try { box.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); } catch (e) {}
  }
  function open(q) {
    live.hidden = false;
    var t = el('div', 'fc-turn'); t.appendChild(el('p', 'fc-aq', q)); t.appendChild(el('p', 'fc-aa is-wait', 'One moment...'));
    live.appendChild(t); turns.push(t); while (turns.length > KEEP) turns.shift().remove();
    settle(t); return t;
  }
  /* a live web answer shows where it came from */
  function sources(j) {
    var list = j && j.mode === 'grounded' && Array.isArray(j.sources) ? j.sources.filter(function (s) { return s && /^https:\/\//.test(s.url); }).slice(0, 4) : [];
    if (!list.length && !(j && j.mode === 'grounded' && j.suggest)) return null;
    var x = el('details', 'fc-src'); x.appendChild(el('summary', '', 'Web sources'));
    list.forEach(function (s) { x.appendChild(el('a', '', String(s.title || 'Source').slice(0, 90), { href: s.url, target: '_blank', rel: 'noopener nofollow' })); });
    if (j.suggest) { var f = el('iframe', '', null, { sandbox: 'allow-popups allow-popups-to-escape-sandbox', title: 'Related searches', loading: 'lazy' }); f.srcdoc = String(j.suggest); x.appendChild(f); }
    return x;
  }
  /* What goes back with the next question: the visitor's own words, plus the id of a stored answer or the server's own signed
     answer. The page never sends an answer the server cannot check. */
  /* ok says the answer was checked: a reply the server sent, or a stored answer that matched. The fallback line and a failed
     request are never ok, so nothing on the page cheers for them. This page has no plan to check, so hasVerifiedPlan is false. */
  function close(t, q, a, id, j, ok, failed) {
    var p = t.lastChild; p.classList.remove('is-wait'); p.textContent = a;
    var s = sources(j); if (s) t.appendChild(s);
    past.push(j && j.p ? { q: q.slice(0, 300), a: j.reply.slice(0, 600), p: j.p } : { q: q.slice(0, 300), id: id || '' }); if (past.length > 2) past.shift();
    busy = false; sync(); settle(t);
    try { d.dispatchEvent(new CustomEvent('askband:answered', { detail: { n: turns.length, stored: !(j && j.reply), hasVerifiedAnswer: ok === true, hasVerifiedPlan: false, error: failed === true } })); } catch (e) {}
  }
  function ask(text, id) {
    var q = String(text || '').replace(/\s+/g, ' ').trim().slice(0, MAXQ);
    if (!q || busy) return;
    busy = true; sync();
    var mine = ++turn, t = open(q);
    try { d.dispatchEvent(new CustomEvent('askband:sent', { detail: { n: turns.length } })); } catch (e) {}
    Promise.all([load(), new Promise(function (r) { setTimeout(r, WAIT_MS); })]).then(function (v) {
      var m = v[0], r = (id && m.byId(id, brand)) || m.answer(q, brand);
      var out = !id && !PRIVATE && r.kind !== 'card' && !r.price && (cid || r.kind === 'fallback');   /* a price question is always answered from the page's own card */
      return (out ? askServer(q, mine) : Promise.resolve(null)).then(function (j) {
        if (mine !== turn) return;
        var reply = j ? j.reply : '';
        if (!reply && r.id) { asked[r.id] = 1; last = r.id; }
        close(t, q, reply || r.a || m.fallback(brand), reply ? '' : r.id, j, !!reply || (!!r.a && r.kind !== 'fallback'));
        var card = !reply && r.price && d.querySelector('[data-price-card],#start-price,#price,#pricing');   /* point at the one price card, only on a page that has it */
        if (card && card.id) t.appendChild(el('a', 'fc-price', 'See the price card', { href: '#' + card.id, 'data-event': 'price_card_link' }));
        paint(deal());
      });
    }).catch(function () { if (mine === turn) close(t, q, 'Our team can walk through how that works for your exact business on a 20-Minute Discovery Call.', '', null, false, true); });
  }
  btns.forEach(function (b) { b.addEventListener('click', function () { if (busy) return; var id = b.getAttribute('data-id'); asked[id] = 1; ask(b.firstChild.textContent, id); }); });
  function sync() { go.setAttribute('aria-disabled', busy ? 'true' : 'false'); }
  function grow() { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 168) + 'px'; }
  input.addEventListener('input', function () { sync(); grow(); if (note.textContent && micState() === 'idle') note.textContent = ''; });
  input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
  form.addEventListener('submit', function (e) { e.preventDefault(); send(); });
  function micState() { return (window.__askMic && window.__askMic.state) || 'idle'; }
  function send() {
    if (busy) return;
    var v = input.value.trim();
    if (!v) { note.textContent = 'Type your question first. Then push Ask.'; input.focus({ preventScroll: true }); return; }
    if (micState() === 'idle') note.textContent = '';
    try { d.dispatchEvent(new CustomEvent('askband:ask')); } catch (e) {}   /* one count for one question: Enter and the button both come through here */
    input.value = ''; input.style.height = ''; if (touch) input.blur();   /* on a phone the keyboard gives the answer its room back */
    ask(v, null);
  }
  paint(START); sync();

  /* ---------- the four questions turn over: a light on one every 2.5 s, a new four every 6.5 s. Pause holds them. ----------
     Only while the row is on screen and nobody has asked, typed or touched the box. "Reduce motion" keeps them still. */
  var setNo = 0, hold = calm, spot = 0, ticks = 0, inView = false, turnT = 0;
  function light(i) { spot = i; btns.forEach(function (b, k) { b.classList.toggle('is-spot', k === i); }); }
  function turn4() {
    var list = turns.length ? deal() : CFG.sets[setNo = (setNo + 1) % CFG.sets.length];
    grid.classList.add('is-turn');
    clearTimeout(turnT); turnT = setTimeout(function () { turnT = 0; paint(list); light(hold ? -1 : 0); grid.classList.remove('is-turn'); }, calm ? 0 : 200);
  }
  /* a press stops the turn that is already on its way too, so a question never changes under a finger */
  function stopTurning() { if (turnT) { clearTimeout(turnT); turnT = 0; grid.classList.remove('is-turn'); } if (hold) return; hold = true; light(-1); pauseBtn.textContent = 'Play'; }
  nextBtn.addEventListener('click', function () { ticks = 0; if (!busy) (M ? Promise.resolve() : load()).then(turn4, turn4); });
  pauseBtn.addEventListener('click', function () { if (hold) { hold = false; ticks = 0; light(0); pauseBtn.textContent = 'Pause'; type(); } else stopTurning(); });
  if (!calm && 'IntersectionObserver' in window) {
    pauseBtn.hidden = false; light(0);
    new IntersectionObserver(function (es) { inView = es[es.length - 1].isIntersecting; if (inView) type(); }, { threshold: 0.25 }).observe(box);
    setInterval(function () {
      if (hold || !inView || d.hidden || busy || turns.length) return;
      ticks++;
      if (ticks >= 26) { ticks = 0; turn4(); } else if (ticks % 10 === 0) light((spot + 1) % 4);
    }, 250);
  }
  ['pointerdown', 'focusin'].forEach(function (n) { grid.addEventListener(n, stopTurning); form.addEventListener(n, stopTurning); });

  /* ---------- the words that type themselves in the empty box. The box's own hint comes first and stays last. ---------- */
  var LINES = PRIVATE ? [] : ["I'm a live AI agent. Ask me, and your answer shows up in this box.", 'Not sure what to ask? Push one of the questions below.'];   /* the mic has its own line under the box: it is said once */
  if (/^\/(preview-)?future-of-ai\//.test(location.pathname)) LINES.unshift('This box is what the page is about. Go ahead, type in it.');
  var typing = 0;
  function quietHint() { clearInterval(typing); typing = 0; ghost.hidden = true; ta.classList.remove('is-typing'); }
  function type() {
    if (typing || calm || hold || !LINES.length || turns.length || input.value || d.activeElement === input) return;
    var list = LINES.concat([CFG.hint]), k = 0, n = 0, wait = 60;                 /* the plain hint shows first */
    typing = setInterval(function () {
      if (hold || turns.length || input.value || d.activeElement === input) { quietHint(); return; }
      if (d.hidden || !inView) return;
      if (wait > 0) { wait--; return; }
      if (ghost.hidden) { ghost.hidden = false; ta.classList.add('is-typing'); }
      ghost.textContent = list[k].slice(0, ++n);
      if (n >= list[k].length) { if (++k >= list.length) { LINES = []; quietHint(); return; } n = 0; wait = 62; }
    }, 45);
  }
  input.addEventListener('focus', quietHint);

  /* ---------- the slim Ask bar: the three homepages only ---------- */
  if (/^\/(index\.html|preview-clean\/(index\.html)?)?$/.test(location.pathname)) (function () {
    var bar = el('div', 'fbar', null, { 'data-brand': brand }), b = el('button', 'fbar-b', null, { type: 'button', 'data-event': 'ask_bar_open', 'aria-label': 'Ask Us Anything. Opens the Ask box.' });
    var q = el('span', 'fbar-q'), a = el('span', 'fbar-a', 'Ask'); a.appendChild(icon('i-up', ['M12 19V5', 'M5.5 11.5 12 5l6.5 6.5']));
    b.appendChild(q); b.appendChild(a); bar.appendChild(b); d.body.appendChild(bar);
    var all = CFG.sets[1].concat(CFG.sets[0], CFG.sets[2]).filter(function (c) { return !/box/.test(c.id) && c.q.length <= 44; }), at = 0, top = d.querySelector('[data-tt]');
    q.textContent = all[0].q;
    function look() {
      var r = box.getBoundingClientRect(), vh = window.innerHeight, t = top && top.getBoundingClientRect(), f = d.activeElement;
      var talk = (window.__pwc && window.__pwc.state !== 'idle') || micState() !== 'idle';
      var keys = f && /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName);
      var up = !(t && t.bottom > 8) && r.top > vh - 40 && !talk && !keys && !d.querySelector('dialog[open]');
      bar.classList.toggle('is-up', up); b.tabIndex = up ? 0 : -1; bar.setAttribute('aria-hidden', up ? 'false' : 'true');
    }
    var due = 0; function soon() { if (!due) due = requestAnimationFrame(function () { due = 0; look(); }); }
    window.addEventListener('scroll', soon, { passive: true }); window.addEventListener('resize', soon); setInterval(look, 400); look();
    if (!calm) setInterval(function () {
      if (d.hidden || !bar.classList.contains('is-up')) return;
      q.classList.add('is-out'); setTimeout(function () { at = (at + 1) % all.length; q.textContent = all[at].q; q.classList.remove('is-out'); }, 200);
    }, 4500);
    b.addEventListener('click', function () {
      input.focus({ preventScroll: true });                          /* inside the tap, so a phone opens its keyboard */
      band.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); look();
      setTimeout(function () { box.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); }, 50);
    });
  })();

  /* ---------- talk live ---------- */
  if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) return;
  mic.hidden = false; micLine.hidden = false;
  var API = ORIGIN + '/api/create-web-call', SDK = ORIGIN + '/assets/js/vendor/voice-web-3.0.2.js';
  var SILENT = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==';
  var V = window.__askMic = { state: 'idle', posts: 0, log: [] };
  var S = window.avaSession || null, ME = { who: 'ask-box' };   /* the page's one sound and microphone owner, when it is loaded */
  var sdk = null, client = null, probe = null, net = null, run = 0, pressAt = 0, endAt = 0, cut = 0, routeT = 0, hearT = 0, AC = null, OUT = null;
  function quiet(p) { try { if (p && p.catch) p.catch(function () {}); } catch (e) {} }
  function within(p, ms) { return Promise.race([p, new Promise(function (_, no) { setTimeout(function () { no(new Error('timeout')); }, ms); })]); }
  function lib() { if (!sdk) { sdk = import(SDK); sdk.catch(function () { sdk = null; }); } return sdk; }
  function say(m, withTel) {
    note.textContent = m || '';
    if (withTel) note.appendChild(el('a', '', CFG.num, { href: CFG.tel, 'data-event': 'tel_tap_mic_line' }));
  }
  function show(state) {
    V.state = state; V.log.push(state); box.setAttribute('data-voice', state);
    if (S && state !== 'connecting') S.set(ME, state);
    mic.setAttribute('aria-pressed', state === 'live' ? 'true' : 'false');
    mic.setAttribute('aria-label', state === 'live' ? 'End the live call' : state === 'connecting' ? 'Cancel' : 'Talk live using your microphone');
    if (state === 'connecting') mic.setAttribute('aria-busy', 'true'); else mic.removeAttribute('aria-busy');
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
  async function start() {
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
  mic.addEventListener('click', function () {
    var now = Date.now(), top = window.__pwc && window.__pwc.state;
    if (V.state === 'live') { hangUp('Call ended.'); return; }
    if (V.state === 'connecting') { if (now - pressAt > 600) hangUp('Canceled. Mic is off.'); return; }   /* a double tap does nothing */
    if (now - endAt < 900) return;
    if (top === 'live' || top === 'connecting') { say('You are on a call up top.'); return; }
    if (S && !S.claim(ME)) { say('You are on a call up top.'); return; }
    unlock(); start();
  });
  /* one call at a time: a tap on any other call button on the page ends this one first */
  d.addEventListener('click', function (e) { var b = e.target && e.target.closest && e.target.closest('[data-pwc],[data-tt-talk]'); if (b && V.state !== 'idle') hangUp(''); }, true);
  window.addEventListener('pagehide', function () { if (V.state !== 'idle') hangUp(''); });
})();
