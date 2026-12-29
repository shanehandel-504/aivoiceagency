/* future-console.js · "Have any questions? Ask Chirp.", the one place to type on the site (Dec 28 2026). It builds itself inside
   <section data-future-band>. One file for aivoiceagency.ai, ai100x.ai and aichauffeur.ai (three copies, kept identical).
   The box: your answers on top, one rounded place to type with "+ Examples", a dictation button and Ask, then Push to talk and
   How it works. Under that: four questions at a time (16 a brand) with "Next 4 questions" beside them.
   "+ Examples" opens five things an owner wants. A tap on one opens four short steps and puts that question in the box, ready to
   change or send. It never sends one, and it never writes over the visitor's own words. Each one ends with Push to talk, Call and Book.
   The dictation button turns spoken words into typed words the visitor can change. It never sends them. It uses the browser's own
   speech to text. The button is always there (Shane, Dec 28 2026): where the browser has none, or on a band marked data-private,
   a tap puts the cursor in the box so the phone's own keyboard, with its own mic, comes up, and one small line says so for three
   seconds. It never touches the live talk: it stops when a talk starts, and it does not start while one runs.
   Answers: a tapped question and every sure match come from brain.json through future-match.js, in the page, at once.
   A typed question with no sure match, or a typed follow-up in an open chat, goes to /api/ask. No answer there: the page's own line shows.
   A band marked data-private never sends a typed question (pages whose own words say nothing typed leaves the page). It books nothing.
   Voice is the "Push to talk" button (push-talk-2027.js). It sits under the box, and under an answer that is not sure or that is
   marked with a door. An answer that names the Discovery Call, or has a door, shows a real button to our own /book page.
   The four questions change only when the visitor asks for it. Nothing takes the cursor on load, so no keyboard opens by itself.
   A clip's "ask" line and a dashboard event (audio-session-2027.js, ava-session:ask) are put in the box for the visitor to send.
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

  /* our own "Push to talk" button: the tap is caught by push-talk-2027.js, which also seats its Chirp. A page without that file
     (or a browser with no microphone) shows the brand's own line instead: Push to call. */
  function talkButton(ev) {
    var b = el('button', 'pt-door fc-talk', null, { type: 'button', 'data-pt-go': '', 'data-brand': brand, 'data-event': ev });
    b.appendChild(el('span', '', 'Push to talk')); b.appendChild(el('span', '', null, { 'data-pt-chirp': '', 'aria-hidden': 'true' }));
    return b;
  }
  function callLink(ev, say) { return el('a', 'fc-go', say || 'Push to call', { href: CFG.tel, 'data-event': ev }); }
  function canTalk() { return !!(window.pushTalk && navigator.mediaDevices && navigator.mediaDevices.getUserMedia); }
  function seat(at) {
    Array.prototype.forEach.call(at.querySelectorAll('[data-pt-go]'), function (b) {
      if (!canTalk()) { if (d.readyState === 'complete') b.parentNode.replaceChild(callLink('tel_tap_ask_box'), b); return; }
      if (b.offsetParent !== null) try { window.pushTalk.door(b); } catch (e) {}
    });
    if (window.pushTalk && window.pushTalk.seats) window.pushTalk.seats(at);
  }

  /* ---------- build ---------- */
  band.classList.add('future-band'); band.setAttribute('data-brand', brand); band.setAttribute('data-look', 'ask-chirp'); band.setAttribute('aria-labelledby', 'fb-h');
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
  var plus = el('button', 'fc-plus', null, { type: 'button', 'aria-expanded': 'false', 'aria-controls': 'fc-ex', 'data-event': 'ask_examples_open' });
  plus.appendChild(icon('i-plus', ['M12 5v14', 'M5 12h14'])); plus.appendChild(el('span', '', 'Examples'));
  var mic = el('button', 'fc-dict', null, { type: 'button', 'aria-pressed': 'false', 'aria-label': 'Say your question. Your words show up in the box.', 'data-event': 'ask_dictate' });
  mic.appendChild(icon('i-mic', ['M12 3.5a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0v-5a3 3 0 0 0-3-3Z', 'M5.5 11.5a6.5 6.5 0 0 0 13 0', 'M12 18v3']));
  var go = el('button', 'fc-ask', 'Ask', { type: 'submit', 'data-event': 'ask_submit_future' });
  go.appendChild(icon('i-up', ['M12 19V5', 'M5.5 11.5 12 5l6.5 6.5']));
  tools.appendChild(plus); tools.appendChild(mic); tools.appendChild(go);
  form.appendChild(input); form.appendChild(note); form.appendChild(tools);
  /* the examples: five closed rows, one open at a time */
  var filled = '';
  function fill(q) {   /* only an empty box, or the last example's question that nobody changed */
    if (!q || busy || (input.value.trim() && input.value !== filled)) return;
    input.value = filled = q; grow(); sync(); note.textContent = 'Change it if you like. Then push Ask.';
  }
  /* one "Push to talk" at a time: while an example is open its own button is the one, and the one under the box steps back */
  function one(on) { box.classList.toggle('has-ex', !!on); if (!on) seat(doorRow); }
  var exs = el('div', 'fc-ex', null, { id: 'fc-ex', role: 'group', 'aria-label': 'Examples', hidden: '' });
  (CFG.ex || []).forEach(function (x, i) {
    var item = el('div', 'fc-xi'), b = el('button', 'fc-xb', null, { type: 'button', 'aria-expanded': 'false', 'aria-controls': 'fc-xs' + i, 'data-event': 'ask_example_' + (i + 1) });
    b.appendChild(el('span', '', x[0])); b.appendChild(icon('i-down', ['m6 9 6 6 6-6']));
    var st = el('div', 'fc-xs', null, { id: 'fc-xs' + i, hidden: '' }), ol = el('ol');
    x.slice(1, 5).forEach(function (t) { ol.appendChild(el('li', '', t)); });
    st.appendChild(ol); st.appendChild(el('p', '', 'Want this built into your system?'));
    item.appendChild(b); item.appendChild(st); exs.appendChild(item);
    b.addEventListener('click', function () {
      var on = st.hidden;
      Array.prototype.forEach.call(exs.children, function (n) { n.lastChild.hidden = true; n.firstChild.setAttribute('aria-expanded', 'false'); n.classList.remove('is-on'); });
      one(on); if (!on) return;
      if (!st.querySelector('.fc-acts')) {   /* made on the first look, so no hidden Chirp is drawn */
        var row = el('div', 'fc-acts'); if (canTalk()) row.appendChild(talkButton('push_talk_example'));
        row.appendChild(callLink('tel_tap_example', 'Call')); row.appendChild(el('a', 'fc-go', CFG.btn, { href: CFG.book, 'data-event': 'book_click_example' })); st.appendChild(row);
      }
      st.hidden = false; b.setAttribute('aria-expanded', 'true'); item.classList.add('is-on'); seat(st); fill(x[5]);
      var r = b.getBoundingClientRect(); if (r.top < 60) try { item.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); } catch (e) {}
      if (window.pushTalk && window.pushTalk.point) setTimeout(function () { if (!st.hidden) window.pushTalk.point('examples', st); }, 700);
    });
  });
  if (!exs.firstChild) plus.hidden = true;
  plus.addEventListener('click', function () {
    var on = exs.hidden; exs.hidden = !on; plus.setAttribute('aria-expanded', on ? 'true' : 'false'); plus.classList.toggle('is-on', on);
    one(on && !!exs.querySelector('.fc-xi.is-on'));
  });
  /* right under the box: the voice button, and one small play pill that tells how this page works */
  var doorRow = el('div', 'fc-door'), guide = el('div', 'fc-guide', null, { 'data-ask-guide': '', 'data-xp': 'M-S04' });
  doorRow.appendChild(talkButton('push_talk_ask_box')); doorRow.appendChild(guide);
  var grid = el('div', 'fc-cards', null, { role: 'group', 'aria-label': 'Questions to pick' });
  var btns = [0, 1, 2, 3].map(function () {
    var b = el('button', 'fc-q', null, { type: 'button', 'data-event': 'ask_card_future' });
    b.appendChild(el('span')); b.appendChild(el('i', '', '\u2192', { 'aria-hidden': 'true' })); grid.appendChild(b); return b;
  });
  var ctl = el('div', 'fc-ctl'), nextBtn = el('button', 'fc-btn', 'Next 4 questions', { type: 'button', 'data-event': 'ask_next_four' });
  ctl.appendChild(el('p', 'fc-or', 'Or pick a question:')); ctl.appendChild(nextBtn);
  box.appendChild(live); box.appendChild(form); box.appendChild(exs); box.appendChild(doorRow); box.appendChild(ctl); box.appendChild(grid);
  wrap.appendChild(box);

  var acts = el('div', 'fb-acts'), offer = CFG.offer.split('? ');
  var line = el('p', 'fb-offer'); line.appendChild(el('b', '', offer[0] + '?')); line.appendChild(d.createTextNode(' ' + offer[1])); acts.appendChild(line);
  acts.appendChild(el('a', 'fb-btn fb-book', CFG.btn, { href: CFG.book, 'data-event': 'book_click_future' }));
  wrap.appendChild(acts);
  /* look: brand color by default. White when the section carries data-skin="white", or on a preview page opened with ?skin=white */
  var skinQ = /^\/preview-/.test(location.pathname) && /[?&]skin=(white|brand)(&|$)/.exec(location.search);
  if (skinQ) { if (skinQ[1] === 'white') band.setAttribute('data-skin', 'white'); else band.removeAttribute('data-skin'); }
  band.textContent = ''; band.appendChild(wrap); seat(band);
  if (d.readyState !== 'complete') window.addEventListener('load', function () { setTimeout(function () { seat(band); }, 0); });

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
    var num = /\bphone number\b/i, one = out.some(function (c) { return num.test(c.q); });   /* one question about the phone number is enough */
    if (M) M.pairs.forEach(function (p) {
      if (!p.id || had[p.id] || p.b !== brand || /\$|dealership|dashboard|demo/i.test(p.q) || p.q.length > 54 || /\$250/.test(p.a) || (one && num.test(p.q))) return;
      if (/^fut-/.test(p.id) || (p.core && !p.tool)) { if (num.test(p.q)) one = true; had[p.id] = 1; out.push({ id: p.id, q: p.q, tags: p.tags || [] }); }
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
  /* Under an answer: the Chirp "Push to talk" button when the answer is not a sure one or is marked with a door, and a real button to
     our own /book page when the answer names the Discovery Call or has a door. */
  function doors(t, a, sure, door) {
    var row = el('div', 'fc-acts'), talk = sure && !door ? null : canTalk() ? talkButton('push_talk_ask_answer') : callLink('tel_tap_ask_answer');
    if (talk) row.appendChild(talk);
    if (door || /discovery call/i.test(a)) row.appendChild(el('a', 'fc-go', CFG.btn, { href: CFG.book, 'data-event': 'book_click_ask_answer' }));
    if (!row.firstChild) return;
    t.appendChild(row);
    if (talk && talk.hasAttribute('data-pt-go')) try { window.pushTalk.door(talk); } catch (e) {}
    live.scrollTop = Math.max(0, t.offsetTop - 2);                  /* the buttons came after the words: keep both in view */
  }
  /* the one price card: on this page when it has one, on our homepage when it does not */
  function priceLink() {
    var c = d.querySelector('#start,[data-ava-price-card]') || d.querySelector('[data-price-card][id],#start-price,#price,#pricing');
    if (c && !c.id) c.id = 'price-card';   /* a price card with no name of its own gets one, so the link has a place to go */
    return el('a', 'fc-price', 'See the price card', { href: c ? '#' + c.id : '/#start', 'data-event': 'price_card_link' });
  }
  var micOff = function () {};   /* set below when this browser can take dictation: lets go of the microphone at once */
  function ask(text, id) {
    micOff();   /* every way of asking comes through here: Enter, the Ask button and the question cards */
    var q = String(text || '').replace(/\s+/g, ' ').trim().slice(0, MAXQ);
    if (!q || busy) return;
    busy = true; sync();
    var mine = ++turn, t = open(q);
    try { d.dispatchEvent(new CustomEvent('askband:sent', { detail: { n: turns.length } })); } catch (e) {}
    Promise.all([load(), new Promise(function (r) { setTimeout(r, WAIT_MS); })]).then(function (v) {
      var m = v[0], r = (id && m.byId(id, brand)) || m.answer(q, brand);
      var out = !id && !PRIVATE && r.kind !== 'card' && !r.price && !r.keep && (cid || r.kind === 'fallback');   /* a price question, and an answer marked keep (who the founder is, which fleets), always comes from the page's own card */
      return (out ? askServer(q, mine) : Promise.resolve(null)).then(function (j) {
        if (mine !== turn) return;
        var reply = j ? j.reply : '';
        if (!reply && r.id) { asked[r.id] = 1; last = r.id; }
        var said = reply || r.a || m.fallback(brand), sure = !!reply || (!!r.a && r.kind !== 'fallback');
        close(t, q, said, reply ? '' : r.id, j, sure);
        if (!reply && r.price) t.appendChild(priceLink());
        doors(t, said, sure && (!!reply || r.kind !== 'card'), !reply && r.door);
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
    micOff();
    if (busy) return;
    var v = input.value.trim();
    if (!v) { note.textContent = 'Type your question first. Then push Ask.'; input.focus({ preventScroll: true }); return; }
    note.textContent = '';
    try { d.dispatchEvent(new CustomEvent('askband:ask')); } catch (e) {}   /* one count for one question: Enter and the button both come through here */
    input.value = ''; input.style.height = ''; if (touch) input.blur();   /* on a phone the keyboard gives the answer its room back */
    ask(v, null);
  }
  paint(START); sync();

  /* ---------- "Next 4 questions": the visitor asks, four new ones come. They never change by themselves. ---------- */
  var setNo = 0, turnT = 0;
  function turn4() {
    var list = turns.length ? deal() : CFG.sets[setNo = (setNo + 1) % CFG.sets.length];
    grid.classList.add('is-turn');
    clearTimeout(turnT); turnT = setTimeout(function () { turnT = 0; paint(list); grid.classList.remove('is-turn'); }, calm ? 0 : 200);
  }
  // a finger that lands on a card while the four are changing keeps the question it landed on
  grid.addEventListener('pointerdown', function () { if (turnT) { clearTimeout(turnT); turnT = 0; grid.classList.remove('is-turn'); } }, true);
  nextBtn.addEventListener('click', function () { if (!busy) (M ? Promise.resolve() : load()).then(turn4, turn4); });

  /* ---------- dictation: spoken words become typed words. Nothing is sent, and the live talk is never touched.
     Each time the microphone starts, the box starts empty: new words never land behind old ones (Shane, Dec 28 2026). When no word was
     heard, what was in the box before comes back. ---------- */
  (function () {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    var KEYS = 'Tap the mic on your keyboard to dictate, then tap Ask', tip = null, tipT = 0;
    /* no speech to text here: the cursor goes in the box (inside the tap, so a phone brings its keyboard up) and the small line shows for 3 seconds */
    function keys() {
      if (!tip) { tip = el('p', 'fc-tip', '', { role: 'status', hidden: '' }); form.appendChild(tip); }
      clearTimeout(tipT); note.textContent = ''; try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); }
      tip.hidden = false; tip.textContent = KEYS; tipT = setTimeout(function () { tip.hidden = true; tip.textContent = ''; }, 3000);
    }
    if (!SR || PRIVATE || !window.isSecureContext) { mic.removeAttribute('aria-pressed'); mic.setAttribute('aria-label', 'Say your question with your keyboard mic'); mic.addEventListener('click', keys); return; }
    var rec = null, had = '', heard = false, none = false;
    function talking() { var S = window.avaSession; return !!(S && S.busy && S.busy()) || !!(window.__pwc && window.__pwc.state !== 'idle') || !!(window.pushTalk && window.pushTalk.isOpen()); }
    function off(line) {
      var r = rec; rec = null; mic.setAttribute('aria-pressed', 'false'); form.classList.remove('is-hearing');
      if (r) { r.onresult = r.onerror = r.onend = null; try { r.abort(); } catch (e) {} }
      if (r && !heard && had && !input.value) { input.value = had; grow(); sync(); }
      had = '';
      if (line != null) note.textContent = line;
    }
    function on() {
      if (busy || talking()) { note.textContent = 'You are on a talk now. End it first.'; return; }
      if (window.avaSession && window.avaSession.pauseClips) window.avaSession.pauseClips();
      var r; try { r = new SR(); } catch (e) { none = true; keys(); return; }
      r.lang = d.documentElement.lang || 'en-US'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
      r.onresult = function (e) {
        var t = ''; for (var i = 0; i < e.results.length; i++) t += e.results[i][0].transcript;
        t = t.replace(/\s+/g, ' ').replace(/^ /, ''); if (t) heard = true; input.value = t.slice(0, MAXQ); grow(); sync();
      };
      r.onerror = function (e) {
        var why = e && e.error;
        if (why === 'aborted') { off(''); return; }
        if (why === 'service-not-allowed' || why === 'language-not-supported' || (touch && why !== 'no-speech')) { off(''); none = why !== 'network'; keys(); return; }
        off(why === 'no-speech' ? 'We heard no words. Tap the mic and try again.' : 'The mic did not start. Please type your question.');
      };
      r.onend = function () { if (rec === r) off(input.value.trim() ? 'Check your words. Then push Ask.' : 'We heard no words. Tap the mic and try again.'); };
      rec = r; had = input.value; heard = false; input.value = filled = ''; grow(); sync();
      try { r.start(); } catch (e) { off('The mic did not start. Please type your question.'); return; }
      mic.setAttribute('aria-pressed', 'true'); form.classList.add('is-hearing'); note.textContent = 'Listening. Say your question.';
    }
    mic.addEventListener('click', function () { if (none) keys(); else if (rec) { try { rec.stop(); } catch (e) { off(''); } } else on(); });
    /* the talk button always wins: dictation lets go of the microphone first */
    d.addEventListener('click', function (e) { if (rec && e.target && e.target.closest && e.target.closest('[data-pt-go],[data-aa-go],[data-tt-talk]')) off(''); }, true);
    window.addEventListener('ava-session:mode', function (e) { if (rec && e.detail && e.detail.mode !== 'idle') off(''); });
    window.addEventListener('pagehide', function () { if (rec) off(''); });
    micOff = function () { had = ''; if (rec) off(null); };   /* asking never brings old words back */
    d.addEventListener('visibilitychange', function () { if (d.hidden && rec) off(''); });
  })();

  /* ---------- a clip's question: it is put in the box for the visitor to send. Nothing is sent and no keyboard opens. ---------- */
  window.addEventListener('ava-session:ask', function (e) {
    var det = e && e.detail, q = det && String(det.q || '').replace(/\s+/g, ' ').trim().slice(0, MAXQ);
    if (!q || busy) return;
    det.taken = true;
    if (!input.value.trim()) { input.value = q; grow(); sync(); }   /* words already typed are kept */
    note.textContent = 'Push Ask to send it.';
    try { box.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }); } catch (x) {}
  });

  /* ---------- the slim Ask bar: the three homepages only ---------- */
  if (/^\/(index\.html|preview-clean\/(index\.html)?)?$/.test(location.pathname)) (function () {
    var bar = el('div', 'fbar', null, { 'data-brand': brand }), b = el('button', 'fbar-b', null, { type: 'button', 'data-event': 'ask_bar_open', 'aria-label': 'Ask Chirp. Opens the box where you type a question.' });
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
