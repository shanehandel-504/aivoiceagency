/* future-console.js · the Ask box that sits above the footer (two-row box, Dec 23 2026). It builds itself inside
   <section data-future-band>. One file for aivoiceagency.ai, ai100x.ai and aichauffeur.ai (three copies, kept identical).
   Row 1: a full-width box to type in. Row 2: a microphone to talk live, then the round Send button.
   Above it: up to three turns of the chat, in a list that scrolls. Under it: four questions to tap.
   Answers: a tapped question and every sure match come from brain.json through future-match.js, in the page, at once.
   A typed question with no sure match, or a typed follow-up in an open chat, goes to /api/ask. No answer there: the page's own line shows.
   A band marked data-private never sends a typed question (pages whose own words say nothing typed leaves the page). It books nothing.
   The microphone: the browser asks for permission first. Only after Allow does the page ask for a call. No mic, no call request,
   nothing spent. Nothing takes the cursor on load, so no keyboard opens by itself. 3 minutes a call; the server holds the hourly count. */
(function () {
  'use strict';
  // The visit counter (AI-search visits, call taps, Ask box use; never the question). It loads once: a page that has it already is left alone.
  try { if (!window.__avaVisitPulse && !document.querySelector('script[src*="visit-pulse.js"]')) { var vp = document.createElement('script'); vp.async = true; vp.src = 'https://aivoiceagency.ai/js/visit-pulse.js?v=20261223a'; document.head.appendChild(vp); } } catch (e) {}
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
  var WAIT_MS = 260, KEEP = 3, MAXQ = 600, CALL_MS = 180000;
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
  wrap.appendChild(el('p', 'fb-eye', CFG.eye));
  wrap.appendChild(el('h2', 'fb-h', CFG.h, { id: 'fb-h' }));
  wrap.appendChild(el('p', 'fb-sub', CFG.sub));
  var box = el('div', 'fc');
  var live = el('div', 'fc-log', null, { role: 'log', 'aria-live': 'polite', 'aria-label': 'Your chat', tabindex: '0', hidden: '' });
  var form = el('form', 'fc-form', null, { novalidate: '', action: '#ask-band' });
  var input = el('textarea', 'fc-in', null, { name: 'q', rows: '2', maxlength: String(MAXQ), autocomplete: 'off', autocapitalize: 'sentences', enterkeyhint: 'send',
    'aria-label': 'Ask ' + CFG.name + ' a question', placeholder: 'Ask anything, or brainstorm ideas for your business...' });
  var tools = el('div', 'fc-row');
  var note = el('p', 'fc-note', '', { role: 'status' });
  var mic = el('button', 'fc-mic', null, { type: 'button', 'aria-label': 'Talk live using your microphone', 'aria-pressed': 'false', 'data-event': 'talk_live_future', hidden: '' });
  mic.appendChild(icon('i-mic', ['M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z', 'M5 11a7 7 0 0 0 14 0', 'M12 18v3']));
  mic.appendChild(icon('i-end', ['M7 7h10v10H7z']));
  var go = el('button', 'fc-ask', null, { type: 'submit', 'aria-label': 'Send', 'data-event': 'ask_submit_future', disabled: '' });
  go.appendChild(icon('i-up', ['M12 19V5', 'M5.5 11.5 12 5l6.5 6.5']));
  tools.appendChild(note); tools.appendChild(mic); tools.appendChild(go);
  form.appendChild(input); form.appendChild(tools);
  var grid = el('div', 'fc-cards', null, { role: 'group', 'aria-label': 'Questions to tap' });
  var btns = [0, 1, 2, 3].map(function () {
    var b = el('button', 'fc-q', null, { type: 'button', 'data-event': 'ask_card_future' });
    b.appendChild(el('span')); grid.appendChild(b); return b;
  });
  box.appendChild(live); box.appendChild(form); box.appendChild(grid);
  wrap.appendChild(box);

  var acts = el('div', 'fb-acts');
  acts.appendChild(el('a', 'fb-btn fb-m', 'Call Live', { href: CFG.tel, 'data-event': 'tel_tap_future' }));
  acts.appendChild(el('a', 'fb-btn fb-d', 'Call Live ' + CFG.num, { href: CFG.tel, 'data-event': 'tel_tap_future_desktop' }));
  acts.appendChild(el('a', 'fb-btn fb-pri fb-book', 'Book Your 20-Minute Discovery Call', { href: CFG.book, 'data-event': 'book_click_future' }));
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
      if (!p.id || had[p.id] || p.b !== brand || /\$|dealership/i.test(p.q) || /\$250/.test(p.a)) return;
      if (/^fut-/.test(p.id) || (p.core && !p.tool && p.q.length <= 72)) { had[p.id] = 1; out.push({ id: p.id, q: p.q, tags: p.tags || [] }); }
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
  function askServer(q) {
    var ctl = typeof AbortController === 'function' ? new AbortController() : null;
    var t = setTimeout(function () { if (ctl) ctl.abort(); }, 12000);
    return fetch(ORIGIN + '/api/ask', { method: 'POST', cache: 'no-store', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: q, brand: brand, src: 'band', cid: cid, thread: past.slice(-2) }), signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        clearTimeout(t);
        if (j && j.cid) cid = String(j.cid);
        return j && j.ok && (j.mode === 'chat' || j.mode === 'grounded') && typeof j.reply === 'string' ? j.reply : '';
      }).catch(function () { clearTimeout(t); return ''; });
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
  function close(t, q, a) {
    var p = t.lastChild; p.classList.remove('is-wait'); p.textContent = a;
    past.push({ q: q.slice(0, 300), a: a.slice(0, 600) }); if (past.length > 2) past.shift();
    busy = false; sync(); settle(t);
  }
  function ask(text, id) {
    var q = String(text || '').replace(/\s+/g, ' ').trim().slice(0, MAXQ);
    if (!q || busy) return;
    busy = true; sync();
    var mine = ++turn, t = open(q);
    Promise.all([load(), new Promise(function (r) { setTimeout(r, WAIT_MS); })]).then(function (v) {
      var m = v[0], r = (id && m.byId(id, brand)) || m.answer(q, brand);
      var out = !id && !PRIVATE && r.kind !== 'card' && (cid || r.kind === 'fallback');
      return (out ? askServer(q) : Promise.resolve('')).then(function (reply) {
        if (mine !== turn) return;
        if (!reply && r.id) { asked[r.id] = 1; last = r.id; }
        close(t, q, reply || r.a || m.fallback(brand));
        paint(deal());
      });
    }).catch(function () { if (mine === turn) close(t, q, 'Our team can walk through how that works for your exact business on a 20-Minute Discovery Call.'); });
  }
  btns.forEach(function (b) { b.addEventListener('click', function () { if (busy) return; var id = b.getAttribute('data-id'); asked[id] = 1; ask(b.firstChild.textContent, id); }); });
  function sync() { go.disabled = busy || !input.value.trim(); }
  function grow() { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 168) + 'px'; }
  input.addEventListener('input', function () { sync(); grow(); });
  input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
  form.addEventListener('submit', function (e) { e.preventDefault(); send(); });
  function send() {
    var v = input.value.trim(); if (!v || busy) return;
    input.value = ''; input.style.height = ''; if (touch) input.blur();   /* on a phone the keyboard gives the answer its room back */
    ask(v, null);
  }
  paint(START); sync();

  /* ---------- talk live ---------- */
  if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) return;
  mic.hidden = false;
  var API = ORIGIN + '/api/create-web-call', SDK = ORIGIN + '/assets/js/vendor/voice-web-3.0.2.js';
  var SILENT = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==';
  var V = window.__askMic = { state: 'idle', posts: 0, log: [] };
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
    show('live'); say('Live \u00b7 Speak now'); route();
    var n = 0; clearInterval(routeT); routeT = setInterval(function () { route(); if (++n >= 16) clearInterval(routeT); }, 400);
    hearT = setTimeout(function () {
      if (V.state !== 'live' || (route() && OUT && !OUT.paused)) return;
      say(''); var b = el('button', 'fc-un', 'No sound? Tap here', { type: 'button', 'data-event': 'webcall_unmute' });
      b.addEventListener('click', function () { if (AC) quiet(AC.resume()); if (client && client.startAudioPlayback) quiet(client.startAudioPlayback()); if (OUT) quiet(OUT.play()); route(); say('Live \u00b7 Speak now'); });
      note.appendChild(b);
    }, 5000);
    cut = setTimeout(function () { hangUp('That was 3 minutes.'); }, CALL_MS);
  }
  async function start() {
    var mine = ++run, got;
    pressAt = Date.now(); show('connecting'); say('Tap Allow to talk');
    quiet(lib());                                                   /* a file from our own site: no call, no cost */
    /* 1. the microphone, and nothing else, until the visitor taps Allow */
    try { got = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
    catch (e) { if (mine === run) hangUp('Mic is off. Call ', true); return; }
    if (mine !== run) { got.getTracks().forEach(function (t) { t.stop(); }); return; }
    probe = got; say('Connecting you now');
    /* 2. only now ask for a call */
    try {
      net = typeof AbortController === 'function' ? new AbortController() : null; V.posts++;
      var r = await within(fetch(API, { method: 'POST', cache: 'no-store', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: 'ask-band', brand: brand }), signal: net ? net.signal : undefined }), 15000);
      var j = await r.json().catch(function () { return {}; });
      if (mine !== run) return;
      net = null; if (!r.ok || !j.access_token) throw new Error('start');
      var mod = await within(lib(), 15000); if (mine !== run) return;
      letGo();                                                      /* the call opens the mic itself */
      var Client = mod[Object.keys(mod).filter(function (n) { return /WebClient$/.test(n); })[0]], c = client = new Client();
      c.on('call_started', function () { if (mine === run) onAir(); });
      c.on('call_ready', function () { if (mine === run) route(); });
      c.on('agent_start_talking', function () { if (mine === run) route(); });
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
    unlock(); start();
  });
  /* one call at a time: a tap on any other call button on the page ends this one first */
  d.addEventListener('click', function (e) { var b = e.target && e.target.closest && e.target.closest('[data-pwc],[data-tt-talk]'); if (b && V.state !== 'idle') hangUp(''); }, true);
  window.addEventListener('pagehide', function () { if (V.state !== 'idle') hangUp(''); });
})();
