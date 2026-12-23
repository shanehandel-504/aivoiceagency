/* future-console.js · "The Future of AI" chat console on aivoiceagency.ai/preview-ask-box/ (Dec 22 2026).
   Every answer comes from brain.json through future-match.js, in the page. It sends nothing, calls nothing and books nothing.
   Idle: a border spotlight steps across the 4 cards every 2.5 s and the set changes every 6.5 s (3 sets, 12 questions).
   It holds still on hover, touch, keyboard focus, typed text, the Pause button and "reduce motion". */
(function () {
  'use strict';
  var d = document, band = d.querySelector('[data-future-band]');
  if (!band || !window.fetch || !window.futureMatch) return;
  var brand = band.getAttribute('data-brand') || 'ava', src = band.getAttribute('data-brain');
  var form = band.querySelector('.fc-form'), input = band.querySelector('.fc-in'), live = band.querySelector('.fc-live');
  var grid = band.querySelector('.fc-cards'), how = band.querySelector('.fc-how');
  var nextBtn = band.querySelector('[data-fc-next]'), pauseBtn = band.querySelector('[data-fc-pause]');
  var btns = [].slice.call(grid.querySelectorAll('.fc-q'));
  if (!form || !input || !live || btns.length !== 4) return;
  var calm = !!(window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches);
  var SPOT_MS = 2500, SET_MS = 6500, PILL_MS = 260, FADE_MS = calm ? 0 : 280;
  var NEXT_LINE = 'Tap another question to keep exploring \u2014 or type your own:';

  /* the 3 starter sets, read from the page so the words live in one place (the HTML shows set 1; sets 2 and 3 ride in data) */
  var SETS = JSON.parse(band.getAttribute('data-sets') || '[]');
  if (SETS.length !== 3) return;
  var showing = SETS[0].slice(), setAt = 0, spot = 0, asked = {}, shown = {}, last = null, mode = 'idle', dealAt = 0;

  var ready = null, M = null;
  function load() {
    if (!ready) {
      ready = fetch(src, { credentials: 'omit' }).then(function (r) { if (!r.ok) throw new Error('brain'); return r.json(); })
        .then(function (D) { M = window.futureMatch.build(D); return M; });
      ready.catch(function () { ready = null; });
    }
    return ready;
  }
  function el(tag, cls, text) { var n = d.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

  function paint(list) {
    btns.forEach(function (b, i) {
      var c = list[i];
      b.hidden = !c;
      if (!c) return;
      b.setAttribute('data-id', c.id);
      b.firstElementChild.textContent = c.q;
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
  var box = band.querySelector('.fc');
  box.addEventListener('mouseenter', function () { hover = true; });
  box.addEventListener('mouseleave', function () { hover = false; });
  band.addEventListener('touchstart', function () { touchUntil = Date.now() + 12000; }, { passive: true });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { inView = es[0].isIntersecting; if (inView) load(); }, { rootMargin: '200px 0px' }).observe(band);
  } else { inView = true; load(); }
  setInterval(tick, 250);

  /* ---------- follow-up cards: 4 fresh, related, not yet asked ---------- */
  function pool() {
    var seen = {}, out = [];
    SETS.forEach(function (s) { s.forEach(function (c) { if (!seen[c.id]) { seen[c.id] = 1; out.push(c); } }); });
    if (M) M.pairs.forEach(function (p) {
      if (!p.id || seen[p.id]) return;
      var extra = /^fut-/.test(p.id) || (p.b === 'ava' && p.core && !p.tool && p.q.length <= 72);
      if (extra) { seen[p.id] = 1; out.push({ id: p.id, q: p.q, tags: p.tags || [] }); }
    });
    return out;
  }
  function tagsOf(id) { var hit = null; if (M) M.pairs.some(function (p) { if (p.id === id) { hit = p.tags || []; return true; } return false; }); return hit || []; }
  function deal(step) {
    var all = pool().filter(function (c) { return !asked[c.id]; });
    if (all.length < 4) { asked = {}; if (last) asked[last] = 1; all = pool().filter(function (c) { return !asked[c.id]; }); }
    var want = last ? tagsOf(last) : [];
    /* fresh first: a card already dealt in this visit goes to the back of the line */
    all.forEach(function (c, i) { var t = c.tags || tagsOf(c.id), s = 0; t.forEach(function (x) { if (want.indexOf(x) > -1) s++; }); c._s = s - (shown[c.id] ? 100 : 0); c._i = i; });
    all.sort(function (a, b) { return (b._s - a._s) || (a._i - b._i); });
    dealAt = 0;
    var out = [];
    for (var i = 0; i < Math.min(4, all.length); i++) out.push(all[(dealAt + i) % all.length]);
    out.forEach(function (c) { shown[c.id] = 1; });
    return out;
  }

  /* ---------- asking ---------- */
  var turn = 0;
  function telHref() { var a = d.querySelector('a[href^="tel:"]'); return a ? a.getAttribute('href') : ''; }
  function render(q, a) {
    live.textContent = '';
    var card = el('div', 'fc-ans');
    card.appendChild(el('p', 'fc-aq', q));
    card.appendChild(el('p', 'fc-aa', a));
    var cta = el('p', 'fc-cta');
    cta.appendChild(el('span', '', 'Want this built for your business?'));
    var book = el('a', '', 'Book Your 20-Minute Discovery Call \u2192'); book.href = '/book'; book.setAttribute('data-event', 'book_click_future'); cta.appendChild(book);
    var tel = telHref();
    if (tel) { var call = el('a', 'fc-tel', 'Call Live'); call.href = tel; call.setAttribute('data-event', 'tel_tap_future'); cta.appendChild(call); }
    card.appendChild(cta);
    live.appendChild(card);
    live.appendChild(el('p', 'fc-next', NEXT_LINE));
  }
  function ask(text, id) {
    var q = String(text || '').replace(/\s+/g, ' ').trim().slice(0, window.futureMatch.MAX);
    if (!q) return;
    var mine = ++turn;
    if (mode === 'idle') showing.forEach(function (c) { shown[c.id] = 1; });
    if (mode === 'idle') { /* hold the console where it sits, so the answer opens downward and nothing above it moves */
      var wrap = band.querySelector('.fb-wrap'), top = wrap.getBoundingClientRect().top - band.getBoundingClientRect().top;
      band.style.justifyContent = 'flex-start'; band.style.paddingTop = Math.max(0, Math.round(top - 2)) + 'px';
    }
    mode = 'answer'; spot = 0;
    if (pauseBtn) pauseBtn.hidden = true;
    live.textContent = '';
    live.appendChild(el('p', 'fc-pill', 'Checking AVA company brain...'));
    var wait = new Promise(function (r) { setTimeout(r, PILL_MS); });
    Promise.all([load(), wait]).then(function (v) {
      if (mine !== turn) return;
      var m = v[0], r = (id && m.byId(id, brand)) || m.answer(q, brand);
      if (r.id) { asked[r.id] = 1; last = r.id; }
      render(q, r.a || m.fallback(brand));
      if (how) how.textContent = 'Tap a question \u2014 or type your own';
      swap(deal(false));
    }).catch(function () {
      if (mine !== turn) return;
      render(q, 'Our team can walk through how that works for your exact business on a 20-Minute Discovery Call.');
    });
  }
  btns.forEach(function (b) {
    b.addEventListener('click', function () { var id = b.getAttribute('data-id'); asked[id] = 1; ask(b.firstElementChild.textContent, id); });
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = input.value.replace(/\s+/g, ' ').trim();
    if (!v) { var b = btns[spot] && !btns[spot].hidden ? btns[spot] : btns[0]; b.click(); return; }
    input.value = '';
    ask(v, null);
  });
  if (nextBtn) nextBtn.addEventListener('click', function () {
    if (mode === 'idle') { tSet = 0; tSpot = 0; setAt = (setAt + 1) % 3; swap(SETS[setAt]); }
    else swap(deal(true));
  });
  if (pauseBtn) pauseBtn.addEventListener('click', function () {
    userPause = !userPause;
    pauseBtn.textContent = userPause ? 'Play' : 'Pause';
    pauseBtn.setAttribute('aria-pressed', userPause ? 'true' : 'false');
  });
  mark();
})();
