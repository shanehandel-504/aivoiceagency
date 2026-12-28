/* future-console.js · "Ask AI", the one place to type on the site (clean white box, Dec 27 2026). It builds itself inside
   <section data-future-band>. One file for aivoiceagency.ai, ai100x.ai and aichauffeur.ai (three copies, kept identical).
   The box: your answers on top, the place to type, then Ask. Under it: four questions at a time (16 a brand) with
   "Next 4 Questions" and "Pause", and one line that offers the same box.
   Answers: a tapped question and every sure match come from brain.json through future-match.js, in the page, at once.
   A typed question with no sure match, or a typed follow-up in an open chat, goes to /api/ask. No answer there: the page's own line shows.
   A band marked data-private never sends a typed question (pages whose own words say nothing typed leaves the page). It books nothing.
   Voice is not in this box: an answer that is not sure shows the Chirp "Push to talk" button (push-talk-2027.js), and an answer that
   names the Discovery Call shows a real button to our own /book page.
   The questions never turn over under a pointer or while the keyboard is in the box. Nothing takes the cursor on load, so no keyboard
   opens by itself. A clip's "ask" line (audio-session-2027.js, ava-session:ask) is put in the box for the visitor to send.
   A question going out and its answer coming back are told to the page (askband:sent, askband:answered). */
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
  var WAIT_MS = 260, KEEP = 3, MAXQ = 600;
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
  band.classList.add('future-band'); band.setAttribute('data-brand', brand); band.setAttribute('data-look', 'ask-ai'); band.setAttribute('aria-labelledby', 'fb-h');
  var wrap = el('div', 'fb-wrap');
  wrap.appendChild(el('h2', 'fb-h', CFG.h, { id: 'fb-h' }));
  wrap.appendChild(el('p', 'fb-sub', CFG.sub));
  var box = el('div', 'fc');
  var live = el('div', 'fc-log', null, { role: 'log', 'aria-live': 'polite', 'aria-label': 'Your answers', tabindex: '0', hidden: '' });
  var form = el('form', 'fc-form', null, { novalidate: '', action: '#ask-band' });
  var input = el('textarea', 'fc-in', null, { name: 'q', rows: '2', maxlength: String(MAXQ), autocomplete: 'off', autocapitalize: 'sentences', enterkeyhint: 'send',
    'aria-label': 'Type your question', placeholder: CFG.hint });
  var tools = el('div', 'fc-row');
  var note = el('p', 'fc-note', '', { role: 'status' });
  var guide = el('div', 'fc-guide', null, { 'data-ask-guide': '' });   /* a page may seat one small play pill here: how this page works */
  var go = el('button', 'fc-ask', 'Ask', { type: 'submit', 'data-event': 'ask_submit_future' });
  go.appendChild(icon('i-up', ['M12 19V5', 'M5.5 11.5 12 5l6.5 6.5']));
  tools.appendChild(guide); tools.appendChild(go);
  form.appendChild(input); form.appendChild(note); form.appendChild(tools);
  var grid = el('div', 'fc-cards', null, { role: 'group', 'aria-label': 'Questions to pick' });
  var btns = [0, 1, 2, 3].map(function () {
    var b = el('button', 'fc-q', null, { type: 'button', 'data-event': 'ask_card_future' });
    b.appendChild(el('span')); b.appendChild(el('i', '', '\u2192', { 'aria-hidden': 'true' })); grid.appendChild(b); return b;
  });
  var ctl = el('div', 'fc-ctl'), nextBtn = el('button', 'fc-btn', 'Next 4 Questions', { type: 'button' }), pauseBtn = el('button', 'fc-btn', 'Pause', { type: 'button', hidden: '' });
  ctl.appendChild(nextBtn); ctl.appendChild(pauseBtn);
  box.appendChild(live); box.appendChild(form); box.appendChild(el('p', 'fc-or', 'Or pick a question:')); box.appendChild(grid); box.appendChild(ctl);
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
      ready = fetch(src, { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error('brain'); return r.json(); })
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
    CFG.sets.forEach(function (set) { set.forEach(function (c) { had[c.id] = 1; out.push(c); }); });   /* the sixteen cards first, then short questions from the answer set */
    if (M) M.pairs.forEach(function (p) {
      if (!p.id || had[p.id] || p.b !== brand || /\$|dealership|dashboard|demo/i.test(p.q) || p.q.length > 54 || /\$250/.test(p.a)) return;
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
    return Promise.race([limit, fetch(ORIGIN + '/api/ask', { method: 'POST', cache: 'no-store', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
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
  /* Under an answer: a real button to our own /book page when the answer names the Discovery Call, and the Chirp "Push to talk"
     button when the answer is not a sure one. Where the page has no Push to talk, the brand's own line: Push to call. */
  function talkDoor() {
    if (window.pushTalk && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      var b = el('button', 'pt-door fc-talk', null, { type: 'button', 'data-pt-go': '', 'data-brand': brand, 'data-event': 'push_talk_ask_answer' }), w = el('span', '', 'Push to talk');
      w.appendChild(el('small', '', 'AI phone agent \u00b7 Calls are recorded')); b.appendChild(w); b.appendChild(el('span', '', null, { 'data-pt-chirp': '', 'aria-hidden': 'true' }));
      return b;
    }
    return el('a', 'fc-go', 'Push to call', { href: CFG.tel, 'data-event': 'tel_tap_ask_answer' });
  }
  function doors(t, a, sure) {
    var row = el('div', 'fc-acts'), talk = sure ? null : talkDoor();
    if (talk) row.appendChild(talk);
    if (/discovery call/i.test(a)) row.appendChild(el('a', 'fc-go', CFG.btn, { href: CFG.book, 'data-event': 'book_click_ask_answer' }));
    if (!row.firstChild) return;
    t.appendChild(row);
    if (talk && talk.hasAttribute('data-pt-go')) try { window.pushTalk.door(talk); } catch (e) {}
    live.scrollTop = Math.max(0, t.offsetTop - 2);                  /* the buttons came after the words: keep both in view */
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
        var said = reply || r.a || m.fallback(brand), sure = !!reply || (!!r.a && r.kind !== 'fallback');
        close(t, q, said, reply ? '' : r.id, j, sure);
        doors(t, said, sure && (!!reply || r.kind !== 'card'));
        var card = !reply && r.price && d.querySelector('[data-price-card],#start-price,#price,#pricing');   /* point at the one price card, only on a page that has it */
        if (card && card.id) t.appendChild(el('a', 'fc-price', 'See the price card', { href: '#' + card.id, 'data-event': 'price_card_link' }));
        paint(deal());
      });
    }).catch(function () {
      if (mine !== turn) return;
      var said = 'Our team can walk through how that works for your exact business on a 20-Minute Discovery Call.';
      close(t, q, said, '', null, false, true); doors(t, said, false);
    });
  }
  btns.forEach(function (b) { b.addEventListener('click', function () { if (busy) return; var id = b.getAttribute('data-id'); asked[id] = 1; ask(b.firstChild.textContent, id); }); });
  function sync() { go.setAttribute('aria-disabled', busy ? 'true' : 'false'); }
  function grow() { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 168) + 'px'; }
  input.addEventListener('input', function () { sync(); grow(); if (note.textContent) note.textContent = ''; });
  input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
  form.addEventListener('submit', function (e) { e.preventDefault(); send(); });
  function send() {
    if (busy) return;
    var v = input.value.trim();
    if (!v) { note.textContent = 'Type your question first. Then push Ask.'; input.focus({ preventScroll: true }); return; }
    note.textContent = '';
    try { d.dispatchEvent(new CustomEvent('askband:ask')); } catch (e) {}   /* one count for one question: Enter and the button both come through here */
    input.value = ''; input.style.height = ''; if (touch) input.blur();   /* on a phone the keyboard gives the answer its room back */
    ask(v, null);
  }
  paint(START); sync();

  /* ---------- the four questions turn over: a light on one every 2.5 s, a new four every 6.5 s. Pause holds them. ----------
     Only while the row is on screen and nobody has asked, typed or touched the box. They never change under a pointer that rests
     on the box, or while the keyboard is in it. "Reduce motion" keeps them still. */
  var setNo = 0, hold = calm, spot = 0, ticks = 0, inView = false, turnT = 0, over = false;
  function inBox() { var f = d.activeElement; return over || !!(f && f !== d.body && box.contains(f) && f !== pauseBtn); }
  function rest() { if (turnT) { clearTimeout(turnT); turnT = 0; grid.classList.remove('is-turn'); } ticks = 0; }
  box.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') { over = true; rest(); } });
  box.addEventListener('pointerleave', function () { over = false; ticks = 0; });
  function light(i) { spot = i; btns.forEach(function (b, k) { b.classList.toggle('is-spot', k === i); }); }
  function turn4() {
    var list = turns.length ? deal() : CFG.sets[setNo = (setNo + 1) % CFG.sets.length];
    grid.classList.add('is-turn');
    clearTimeout(turnT); turnT = setTimeout(function () { turnT = 0; paint(list); light(hold ? -1 : 0); grid.classList.remove('is-turn'); }, calm ? 0 : 200);   /* a tap on Next: the visitor asked for it */
  }
  /* a press stops the turn that is already on its way too, so a question never changes under a finger */
  function stopTurning() { if (turnT) { clearTimeout(turnT); turnT = 0; grid.classList.remove('is-turn'); } if (hold) return; hold = true; light(-1); pauseBtn.textContent = 'Play'; }
  nextBtn.addEventListener('click', function () { ticks = 0; if (!busy) (M ? Promise.resolve() : load()).then(turn4, turn4); });
  pauseBtn.addEventListener('click', function () { if (hold) { hold = false; ticks = 0; light(0); pauseBtn.textContent = 'Pause'; } else stopTurning(); });
  if (!calm && 'IntersectionObserver' in window) {
    pauseBtn.hidden = false; light(0);
    new IntersectionObserver(function (es) { inView = es[es.length - 1].isIntersecting; }, { threshold: 0.25 }).observe(box);
    setInterval(function () {
      if (hold || !inView || d.hidden || busy || turns.length) return;
      if (inBox()) { ticks = 0; return; }
      ticks++;
      if (ticks >= 26) { ticks = 0; turn4(); } else if (ticks % 10 === 0) light((spot + 1) % 4);
    }, 250);
  }
  ['pointerdown', 'focusin'].forEach(function (n) { grid.addEventListener(n, stopTurning); form.addEventListener(n, stopTurning); });

  /* ---------- a clip's question: it is put in the box for the visitor to send. Nothing is sent and no keyboard opens. ---------- */
  window.addEventListener('ava-session:ask', function (e) {
    var det = e && e.detail, q = det && String(det.q || '').replace(/\s+/g, ' ').trim().slice(0, MAXQ);
    if (!q || busy) return;
    det.taken = true; stopTurning();
    if (!input.value.trim()) { input.value = q; grow(); sync(); }   /* words already typed are kept */
    note.textContent = 'Push Ask to send it.';
    try { box.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }); } catch (x) {}
  });

  /* ---------- the slim Ask bar: the three homepages only ---------- */
  if (/^\/(index\.html|preview-clean\/(index\.html)?)?$/.test(location.pathname)) (function () {
    var bar = el('div', 'fbar', null, { 'data-brand': brand }), b = el('button', 'fbar-b', null, { type: 'button', 'data-event': 'ask_bar_open', 'aria-label': 'Ask AI. Opens the Ask AI box.' });
    var q = el('span', 'fbar-q'), a = el('span', 'fbar-a', 'Ask'); a.appendChild(icon('i-up', ['M12 19V5', 'M5.5 11.5 12 5l6.5 6.5']));
    b.appendChild(q); b.appendChild(a); bar.appendChild(b); d.body.appendChild(bar);
    var all = CFG.sets[1].concat(CFG.sets[0], CFG.sets[2], CFG.sets[3] || []).filter(function (c) { return !/box/.test(c.id) && c.q.length <= 44; }), at = 0, top = d.querySelector('[data-tt]');
    q.textContent = all[0].q;
    function look() {
      var r = box.getBoundingClientRect(), vh = window.innerHeight, t = top && top.getBoundingClientRect(), f = d.activeElement;
      var talk = (window.__pwc && window.__pwc.state !== 'idle') || !!(window.pushTalk && window.pushTalk.isOpen());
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

})();
