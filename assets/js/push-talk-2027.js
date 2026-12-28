/* push-talk-2027.js · Dec 27 2026 · "Push to talk" on every page of aivoiceagency.ai, ai100x.ai and aichauffeur.ai.
   Three identical copies: assets/js/, ai100x/assets/js/ and the aichauffeur repo assets/js/. Change all three together.
   On a homepage it loads after ava-home-2027.js. Every other page loads this one file: it brings its own styles, Chirp and
   the talk button code when the page has gone quiet. tools/push_talk_mount.py puts the one tag on each page.
   What it does:
   1. One tap opens a small voice sheet and starts a talk. The microphone is asked first (tap-talk-2027.js). Only after
      Allow does the page ask for a call. No mic, no call request, nothing spent.
   2. The sheet is voice only: Chirp, one state word (Connecting, Listening, Thinking, Talking, Ended), a timer, Mute and End,
      and the line "AI phone agent · Calls are recorded". The buttons that open it say "Push to talk" and nothing else. No box to type in, no form, no transfer button.
   3. Close, End, Escape or leaving the page ends the talk: a waiting request is dropped and every microphone track is stopped.
   4. Mic off, or too many calls right now: one calm card with "Push to call" and a link to Ask AI.
   5. One small Chirp button at the bottom right. It starts as a small circle, then opens to say "Push to talk".
      It reads the page only after the page has stopped moving, never on every frame. It sits on no word, link, button,
      picture or box (it tries three higher spots, then stays away), and it steps away while the page moves, for the
      keyboard, and while another talk button is on screen. Chirp is calm here: no hop, no burst, no ring.
      "Reduce motion" and the footer's Pause motion hold it still.
   window.pushTalk = { open(opt), close(), isOpen(), phase(), brand(), door(el), fab(), settle(), spot() }
   This file makes no sound, opens no microphone and asks for no call by itself. tap-talk-2027.js owns all three. */
(function (w, d) {
  'use strict';
  if (w.pushTalk) return;
  var root = d.documentElement, host = location.hostname, me = d.currentScript;
  var V = { css: 'pt3', talk: 'tt10', chirp: 'aa9' };   /* cache tokens of the three files this one loads */
  var NAME = { ava: 'AVA', aic: 'AI Chauffeur', ai100x: 'AI100X' };
  var TEL = { ava: '+14142408930', ai100x: '+14142408930', aic: '+14147750019' };
  var BOOK = { ava: '/book?brand=ava', ai100x: '/book/', aic: '/book/' };
  var W = {
    go: 'Push to talk', note: 'AI phone agent \u00b7 Calls are recorded', conn: 'Connecting', allow: 'Tap Allow to use your mic.',
    listen: 'Listening', think: 'Thinking', talk: 'Talking', muted: 'Mic muted', ended: 'Ended',
    mute: 'Mute', unmute: 'Unmute', end: 'End', close: 'Close', call: 'Push to call', ask: 'Ask AI', again: 'Talk again',
    mic: 'Your mic is off in this browser.', limit: 'Lots of calls right now.', line: 'That did not connect.', way: 'Push to call, or type in Ask AI.'
  };
  function pickBrand() {
    var b = (me && me.getAttribute('data-brand')) || '';
    if (!b) b = /(^|\.)aichauffeur\.ai$/.test(host) ? 'aic' : /(^|\.)ai100x\.ai$/.test(host) ? 'ai100x' : '';
    if (!b) b = root.getAttribute('data-brand') || (d.body && d.body.getAttribute('data-brand')) || '';
    if (!b) { var band = d.querySelector('[data-future-band][data-brand]'); if (band) b = band.getAttribute('data-brand'); }
    return /^(ava|aic|ai100x)$/.test(b) ? b : 'ava';
  }
  var brand = pickBrand();
  var mq = w.matchMedia ? w.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  function calmPage() { return mq.matches || root.classList.contains('lw-still') || root.hasAttribute('data-reduce-motion'); }
  function el(tag, cls, text, attrs) {
    var n = d.createElement(tag), i;
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    if (attrs) for (i in attrs) n.setAttribute(i, attrs[i]);
    for (i = 4; i < arguments.length; i++) if (arguments[i]) n.appendChild(arguments[i]);
    return n;
  }
  function pretty(n) { var x = n.replace(/\D/g, '').slice(-10); return '(' + x.slice(0, 3) + ') ' + x.slice(3, 6) + '-' + x.slice(6); }
  function track(n) { try { if (w.gtag) w.gtag('event', n, { page: location.pathname }); if (w.va) w.va('event', { name: n }); } catch (e) {} }
  var base = '';
  try { base = me && me.src ? new URL(me.src).origin : ''; } catch (e) {}
  function need(src, test, done) {
    if (test()) { done(true); return; }
    var hit = d.querySelector('script[data-pt-src="' + src + '"]');
    if (!hit) { hit = el('script', null, null, { 'data-pt-src': src }); hit.async = false; hit.src = base + src; d.head.appendChild(hit); }
    hit.addEventListener('load', function () { done(test()); }); hit.addEventListener('error', function () { done(false); });
  }
  function needTalk(done) { need('/assets/js/tap-talk-2027.js?v=' + V.talk, function () { return !!(w.callKit && w.__pwc); }, done); }
  function needChirp(done) { need('/assets/js/chirp-2027.js?v=' + V.chirp, function () { return !!w.AVAPuff; }, done); }
  /* the styles: the small button is made only once they are in, so nothing ever shows unstyled */
  var cssL = d.querySelector('link[href*="push-talk-2027.css"]'), cssOk = false, cssQ = [];
  if (!cssL) { cssL = el('link', null, null, { rel: 'stylesheet', href: base + '/assets/css/push-talk-2027.css?v=' + V.css }); d.head.appendChild(cssL); }
  function cssDone() { if (cssOk) return; cssOk = true; cssQ.splice(0).forEach(function (f) { f(); }); }
  if (cssL.sheet) cssDone(); else cssL.addEventListener('load', cssDone);
  function whenCss(f) { if (cssOk) f(); else cssQ.push(f); }

  /* ================= the voice sheet ================= */
  var sheet = null, seat, stW, hint, time, muteB, endB, xB, live, acts, sndB, snd, res, why, callA, askA, againB, doneB, kitBox, talkB = null;
  var puff = null, isOpen = false, ph = 'idle', tick = 0, t0 = 0, seen = false, idleN = 0, heard = 0, quietAt = 0, from = null, closeT = 0, want = false;
  function askHref() { return d.querySelector('#ask-band,[data-future-band]') ? '#ask-band' : '/#ask-band'; }
  function build() {
    if (sheet) return;
    seat = el('span', 'pt-chirp', null, { 'aria-hidden': 'true' });
    stW = el('span', null, W.conn); hint = el('small', 'pt-hint');
    time = el('span', 'pt-time', '0:00', { 'aria-label': 'Talk time' });
    muteB = el('button', 'pt-b pt-mute', W.mute, { type: 'button', 'aria-pressed': 'false', 'data-event': 'push_talk_mute' });
    endB = el('button', 'pt-b pt-end', W.end, { type: 'button', 'data-event': 'push_talk_end' });
    xB = el('button', 'pt-x', '\u00d7', { type: 'button', 'aria-label': W.close });
    live = el('div', 'pt-live', null, null, el('p', 'pt-state', null, { role: 'status' }, el('i', null, null, { 'aria-hidden': 'true' }), stW), time);
    acts = el('div', 'pt-acts', null, null, muteB, endB);
    sndB = el('button', 'pt-b pt-snd', 'No sound? Tap here', { type: 'button' });
    snd = el('div', 'pt-ways', null, { hidden: '', role: 'alert' }, sndB);
    why = el('p', 'pt-why');
    callA = el('a', 'pt-b pt-call', null, { href: 'tel:' + TEL[brand], 'data-event': 'push_talk_call' }, el('b', null, W.call), el('small', null, pretty(TEL[brand])));
    askA = el('a', 'pt-b pt-ask', W.ask, { href: askHref(), 'data-event': 'push_talk_ask' });
    res = el('div', 'pt-res', null, { hidden: '' }, why, el('div', 'pt-ways', null, null, callA, askA));
    againB = el('button', 'pt-b pt-again', W.again, { type: 'button', hidden: '', 'data-event': 'push_talk_again' });
    doneB = el('button', 'pt-b pt-done', W.close, { type: 'button', hidden: '' });
    kitBox = el('div', 'pt-kit', null, { hidden: '', 'aria-hidden': 'true' });
    sheet = el('section', 'pt-sheet', null, { role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'pt-h', tabindex: '-1', hidden: '', 'data-brand': brand, 'data-ph': 'idle', 'data-nosnippet': '' },
      el('header', 'pt-top', null, null, seat, el('div', 'pt-id', null, null, el('b', null, NAME[brand], { id: 'pt-h' }), el('small', null, W.note)), xB),
      live, hint, snd, acts, res, el('div', 'pt-after', null, null, againB, doneB), kitBox);
    d.body.appendChild(sheet);
    xB.addEventListener('click', function () { close(); });
    doneB.addEventListener('click', function () { close(); });
    endB.addEventListener('click', function () { var P = w.__pwc; if (P && P.state !== 'idle') { P.end(''); poll(); } else close(); });
    muteB.addEventListener('click', function () {
      var P = w.__pwc, on = muteB.getAttribute('aria-pressed') !== 'true';
      if (!P || !P.mute || !P.mute(on)) on = !!(P && P.muted);
      paintMute(on);
    });
    sndB.addEventListener('click', function () { var b = woke(); if (b) b.click(); snd.hidden = !woke(); });   /* inside the visitor's own tap, which is what lets a phone play sound */
    againB.addEventListener('click', function () { start(); });
    askA.addEventListener('click', function () { close(); });
    sheet.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
      if (e.key !== 'Tab') return;
      var f = Array.prototype.filter.call(sheet.querySelectorAll('button,a[href]'), function (n) { return !n.hidden && n.offsetParent !== null && !kitBox.contains(n); });
      if (!f.length) return;
      var a = d.activeElement, i = f.indexOf(a);
      if (e.shiftKey && (i <= 0)) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    });
    if (w.visualViewport) { w.visualViewport.addEventListener('resize', fit); w.visualViewport.addEventListener('scroll', fit); }
    w.addEventListener('resize', fit);
  }
  function paintMute(on) { muteB.setAttribute('aria-pressed', on ? 'true' : 'false'); muteB.textContent = on ? W.unmute : W.mute; }
  function fmt(ms) { var s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  /* the keyboard is up: the sheet rides above it, in its small form */
  function fit() {
    if (!sheet) return;
    var vv = w.visualViewport, under = vv ? Math.max(0, w.innerHeight - vv.height - vv.offsetTop) : 0;
    sheet.style.bottom = isOpen && under > 120 ? Math.round(under) + 'px' : '';
    sheet.classList.toggle('is-tight', isOpen && (under > 120 || w.innerHeight < 480));
  }
  var MOOD = { conn: 'perk', listen: 'ear', think: 'think', talk: 'talk', muted: 'idle', ended: 'idle', fail: 'idle', idle: 'idle' };
  function phase(p, sub) {
    var was = ph; ph = p; sheet.setAttribute('data-ph', p);
    stW.textContent = p === 'conn' ? W.conn : p === 'listen' ? W.listen : p === 'think' ? W.think : p === 'talk' ? W.talk : p === 'muted' ? W.muted : p === 'ended' ? W.ended : '';
    hint.textContent = sub || '';
    var onCall = p === 'conn' || p === 'listen' || p === 'think' || p === 'talk' || p === 'muted';
    if (!onCall || p === 'conn') snd.hidden = true;
    live.hidden = p === 'fail'; acts.hidden = !onCall; muteB.hidden = p === 'conn';
    res.hidden = p !== 'fail'; againB.hidden = !(p === 'ended' || p === 'fail'); doneB.hidden = p !== 'ended';
    if (puff && was !== p) { puff.voice(0); if (calmPage()) puff.mood('idle'); else puff.mood(MOOD[p] || 'idle'); }
    if (was !== p) fit();
  }
  /* the phone held the sound back: the talk code makes its No sound button in the hidden kit, so the sheet shows one that presses it */
  function woke() { return kitBox.querySelector('[data-event="webcall_unmute"]'); }
  function mountKit() {
    if (talkB) return true;
    if (!w.callKit || !w.callKit.make) return false;
    var box = w.callKit.make({ tel: 'tel:' + TEL[brand], brand: brand, book: BOOK[brand], cls: 'pt-tt' });
    kitBox.appendChild(box); w.callKit.mount(box);
    talkB = box.querySelector('[data-tt-talk]'); talkB.setAttribute('data-event', 'push_talk_start'); talkB.setAttribute('tabindex', '-1');
    return true;
  }
  /* the tap: the talk button code starts the talk (mic first). This file only shows what is real. */
  function start(follow) {
    clearTimeout(closeT); clearInterval(tick); tick = 0;
    t0 = 0; seen = false; idleN = 0; heard = 0; time.textContent = '0:00'; paintMute(false); phase('conn');
    function go(ok) {
      if (!isOpen || !want) return;
      want = false;
      if (!ok || !mountKit()) { fail('line'); return; }
      var P = w.__pwc;
      if (!follow && P.state === 'idle') talkB.click();
      tick = setInterval(poll, 120); poll();
    }
    want = true;
    if (w.callKit && w.__pwc) go(true); else needTalk(go);
  }
  function poll() {
    var P = w.__pwc, st = P ? P.state : 'idle', now = Date.now(), sub;
    if (!isOpen) { clearInterval(tick); tick = 0; return; }
    if (st === 'idle') {
      if (P && P.fail) { fail(P.fail); return; }
      if (seen || ++idleN > 12) ended();
      return;
    }
    seen = true;
    if (st === 'connecting') { sub = talkB && talkB.querySelector('[data-pwc-sub]'); phase('conn', sub && /allow/i.test(sub.textContent) ? W.allow : ''); return; }
    if (!t0) { t0 = now; track('push_talk_live'); }
    time.textContent = fmt(now - t0);
    if (snd.hidden !== !woke()) { snd.hidden = !woke(); fit(); }
    if (P.talking) { heard = 0; if (ph !== 'talk') phase('talk'); if (puff && !calmPage()) puff.voice(P.lv ? P.lv.out : 0); return; }
    if (P.muted) { heard = 0; if (ph !== 'muted') { phase('muted'); paintMute(true); } return; }
    if (muteB.getAttribute('aria-pressed') === 'true') paintMute(false);
    if ((P.lv && P.lv.now != null ? P.lv.now : 0) > .06) { heard = 1; quietAt = now; if (ph !== 'listen') phase('listen'); }
    else if (heard && now - quietAt > 650) { if (ph !== 'think') phase('think'); }
    else if (ph !== 'listen') phase('listen');
  }
  function ended() {
    clearInterval(tick); tick = 0; phase('ended'); track('push_talk_ended');
    clearTimeout(closeT); closeT = setTimeout(function () { if (isOpen && ph === 'ended' && !sheet.contains(d.activeElement)) close(); }, 8000);
    try { if (sheet.contains(d.activeElement) || d.activeElement === d.body) againB.focus({ preventScroll: true }); } catch (e) {}
  }
  function fail(kind) {
    clearInterval(tick); tick = 0;
    var k = kind === 'mic' || kind === 'limit' ? kind : 'line';
    why.textContent = ''; why.appendChild(el('b', null, W[k])); why.appendChild(d.createTextNode(' ' + W.way));
    askA.setAttribute('href', askHref());
    phase('fail'); track('push_talk_' + k);
    try { callA.focus({ preventScroll: true }); } catch (e) {}
  }
  function open(o) {
    o = o || {};
    build();
    if (isOpen) { if (ph === 'ended' || ph === 'fail') start(); try { sheet.focus({ preventScroll: true }); } catch (e) {} return api; }
    from = o.from || d.activeElement; isOpen = true;
    if (w.avaSession && w.avaSession.stopAll) { try { w.avaSession.stopAll(); } catch (e) {} }   /* any recording on the page stops inside the tap */
    sheet.hidden = false; root.classList.add('pt-open'); sheet.classList.remove('is-in'); void sheet.offsetWidth; sheet.classList.add('is-in');
    hideFab(true);
    if (!puff && w.AVAPuff) { try { puff = w.AVAPuff.slot(seat, { brand: brand, rank: 3, fit: true, calm: true }); } catch (e) { puff = null; } }
    else if (!puff) needChirp(function (ok) { if (ok && !puff && sheet) { try { puff = w.AVAPuff.slot(seat, { brand: brand, rank: 3, fit: true, calm: true }); puff.off(!isOpen); } catch (e) { puff = null; } } });
    if (puff) { puff.off(false); puff.star(); }
    start(!!o.follow);
    try { sheet.focus({ preventScroll: true }); } catch (e) {}
    fit(); track('push_talk_open');
    return api;
  }
  function close() {
    if (!isOpen) return api;
    var P = w.__pwc;
    want = false; clearInterval(tick); tick = 0; clearTimeout(closeT);
    if (P && P.state !== 'idle' && P.end) P.end('');   /* drops a waiting request, ends the call, stops every mic track */
    isOpen = false; sheet.hidden = true; sheet.classList.remove('is-in', 'is-tight'); sheet.style.bottom = ''; root.classList.remove('pt-open');
    if (puff) { puff.voice(0); puff.mood('idle'); puff.off(true); }
    ph = 'idle'; sheet.setAttribute('data-ph', 'idle');
    try { if (from && from.focus && d.contains(from)) from.focus({ preventScroll: true }); } catch (e) {}
    soon();
    return api;
  }
  w.addEventListener('pagehide', function () { if (isOpen) close(); });
  /* a talk started by one of the page's own talk buttons shows in the same sheet. This file places no second call. */
  d.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-tt-talk]') : null;
    if (!b || (kitBox && kitBox.contains(b)) || b.closest('.aa-chat')) return;
    setTimeout(function () { var P = w.__pwc; if (P && P.state !== 'idle' && !isOpen) open({ from: b, follow: true }); }, 0);
  }, true);

  /* ================= the small button at the bottom right ================= */
  var fab = null, fabB, fabW, fabC, fabSlot = null, fabIn = false, fabDot = true, fabUp = 0, fullW = 0, settleT = 0, popT = 0, awayN = 0, doorN = 0, ioA = null, ioD = null;
  var STOPS = [0, 60, 120, 180];
  var HARD = 'a[href],button,input,textarea,select,summary,label,audio,video,iframe,img,canvas,svg,[role=button],[role=slider],[contenteditable]';
  function ours(n) { return (fab && fab.contains(n)) || (sheet && sheet.contains(n)); }
  /* the words of this element's own text, inside the patch */
  function ink(n, L, T, R, B) {
    var c = n.firstChild, rg = null, rs, i;
    for (; c; c = c.nextSibling) {
      if (c.nodeType !== 3 || !/\S/.test(c.nodeValue)) continue;
      rg = rg || d.createRange(); rg.selectNodeContents(c); rs = rg.getClientRects();
      for (i = 0; i < rs.length; i++) if (rs[i].width > 1 && rs[i].right > L && rs[i].left < R && rs[i].bottom > T && rs[i].top < B) return true;
    }
    return false;
  }
  /* is a word, a link, a button, a picture or a box under this patch of the screen? One look every 8 pixels. */
  function blocked(L, T, W2, H) {
    var done = [], nx = Math.max(2, Math.ceil(W2 / 8)), ny = Math.max(2, Math.ceil(H / 8)), i, j, k, at, n;
    for (i = 0; i <= nx; i++) for (j = 0; j <= ny; j++) {
      at = d.elementsFromPoint(L + .5 + (W2 - 1) * i / nx, T + .5 + (H - 1) * j / ny);
      for (k = 0; k < at.length; k++) {
        n = at[k]; if (!n.closest || ours(n) || done.indexOf(n) > -1) continue; done.push(n);
        if (n === root || n === d.body) continue;
        if (n.closest(HARD)) return true;
        if (ink(n, L, T, L + W2, T + H)) return true;
      }
    }
    return false;
  }
  function kbUp() {
    var vv = w.visualViewport, ae = d.activeElement;
    return (!!vv && w.innerHeight - vv.height - vv.offsetTop > 120) || (w.innerWidth < 760 && !!ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName));
  }
  function hideFab(now) {
    clearTimeout(popT);
    if (!fab) return;
    if (fabIn) { fabIn = false; fab.classList.remove('is-in'); fabB.tabIndex = -1; fab.setAttribute('aria-hidden', 'true'); }
    if (!fabDot) { fabDot = true; fab.classList.add('is-dot'); }
    if (fabSlot) fabSlot.off(true);
    if (now) clearTimeout(settleT);
  }
  function showFab(full) {
    if (!fabIn) { fabIn = true; fab.classList.add('is-in'); fabB.tabIndex = 0; fab.setAttribute('aria-hidden', 'false'); if (fabSlot) fabSlot.off(false); }
    clearTimeout(popT);
    if (full && fabDot) popT = setTimeout(function () { if (fabIn) { fabDot = false; fab.classList.remove('is-dot'); } }, calmPage() ? 0 : 420);   /* it starts small, then opens */
    else if (!full && !fabDot) { fabDot = true; fab.classList.add('is-dot'); }
  }
  /* the page has stopped: find a clear spot, lowest first. One look, then it is kept until the page moves again. */
  function clearAt(r) { return !!r.width && !blocked(r.right - 52, r.top - 4, 56, 56); }
  function wideAt(r) { return !blocked(r.right - fullW - 4, r.top - 4, fullW + 8, 56); }
  function settle() {
    settleT = 0;
    if (!fab || !d.elementsFromPoint) return;
    if (isOpen || awayN > 0 || doorN > 0 || kbUp() || d.hidden || d.querySelector('dialog[open]')) { hideFab(); return; }
    var i, r, tw = fabW.firstChild.offsetWidth;
    if (tw && 66 + tw !== fullW) { fullW = 66 + tw; fab.style.setProperty('--pt-full', fullW + 'px'); }
    if (fabIn) {   /* still showing: is its own spot still clear? */
      r = fabB.getBoundingClientRect();
      if (clearAt(r)) showFab(wideAt(r)); else { hideFab(); soon(); }
      return;
    }
    for (i = 0; i < STOPS.length; i++) {
      if (fabUp !== STOPS[i]) { fabUp = STOPS[i]; fab.style.setProperty('--pt-up', fabUp + 'px'); }
      r = fabB.getBoundingClientRect();
      if (clearAt(r)) { showFab(wideAt(r)); return; }
    }
  }
  /* something moved: the button steps away, and comes back a moment after the last move */
  function moved() { if (fabIn) hideFab(); soon(); }
  function soon() { clearTimeout(settleT); settleT = setTimeout(settle, 300); }
  function watch() {
    if (!w.IntersectionObserver) return;
    var seenA = [], seenD = [];
    function io(list, set) {
      return new IntersectionObserver(function (es) {
        es.forEach(function (e) { var i = list.indexOf(e.target); if (e.isIntersecting && i < 0) list.push(e.target); if (!e.isIntersecting && i > -1) list.splice(i, 1); });
        set(list.length); moved();
      }, { threshold: 0 });
    }
    ioA = io(seenA, function (n) { awayN = n; }); ioD = io(seenD, function (n) { doorN = n; });
    Array.prototype.forEach.call(d.querySelectorAll('[data-pt-away]'), function (x) { ioA.observe(x); });   /* a part of a page can ask the small button to keep away */
    /* the page's own talk buttons: while one is on screen it is the door, and the small button waits */
    Array.prototype.forEach.call(d.querySelectorAll('[data-aa-go],[data-tt-talk],[data-pt-go]'), function (x) { if (!ours(x) && !x.closest('.aa-chat,.aa-tuckbox')) ioD.observe(x); });
  }
  function makeFab() {
    if (fab || root.getAttribute('data-pt') === 'off') return;
    fabW = el('span', 'pt-w', null, null, el('span', null, W.go));
    fabC = el('span', 'pt-c', null, { 'aria-hidden': 'true' });
    fabB = el('button', 'pt-go', null, { type: 'button', 'data-pt-fab': '', 'data-event': 'push_talk_fab', 'aria-label': W.go, tabindex: '-1' }, fabW, fabC);
    fab = el('div', 'pt-fab is-dot', null, { 'data-brand': brand, 'data-nosnippet': '', 'aria-hidden': 'true' }, fabB);
    d.body.appendChild(fab);
    fabB.addEventListener('click', function () { open({ from: fabB }); });
    ['pointerenter', 'touchstart', 'focus'].forEach(function (n) { fabB.addEventListener(n, function () { needTalk(function () {}); }, { once: true, passive: true }); });
    needChirp(function (ok) {
      if (!ok) { fabC.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/></svg>'; fabC.classList.add('is-plain'); return; }
      try { fabSlot = w.AVAPuff.slot(fabC, { brand: brand, rank: 1, fit: true, calm: true }); fabSlot.off(!fabIn); } catch (e) { fabSlot = null; }
    });
    watch();
    w.addEventListener('scroll', moved, { passive: true });
    w.addEventListener('resize', moved);
    if (w.visualViewport) w.visualViewport.addEventListener('resize', moved);
    ['toggle', 'focusin', 'focusout'].forEach(function (ev) { d.addEventListener(ev, function (e) { if (!ours(e.target)) moved(); }, true); });   /* a drawer opened, or the keyboard came or went */
    d.addEventListener('visibilitychange', moved);
    if (w.ResizeObserver) new ResizeObserver(function () { soon(); }).observe(d.body);   /* the page grew or shrank under it */
    soon();
  }
  /* A page can carry its own Push to talk button: <button type="button" class="pt-door" data-pt-go> with a [data-pt-chirp] seat
     inside it. One tap opens the same voice sheet. A button added later works too (the Ask AI box adds one under an answer):
     the tap is caught on the page, and pushTalk.door(button) seats its Chirp and tells the small button to wait while it shows. */
  var doorSlots = [];
  function door(b) {
    if (!b || ours(b)) return;
    var c = b.querySelector('[data-pt-chirp]');
    if (c && !c.__pt) { c.__pt = 1; needChirp(function (ok) { if (!ok) return; try { doorSlots.push(w.AVAPuff.slot(c, { brand: brand, rank: 2, fit: true, calm: true })); } catch (e) {} }); }
    if (ioD) ioD.observe(b);
  }
  d.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('[data-pt-go]');
    if (!b || ours(b)) return;
    e.preventDefault(); open({ from: b });
  });
  /* Pause motion or "reduce motion" was switched: every Chirp goes back to rest */
  function rest() { if (!calmPage()) return; if (puff) { puff.voice(0); puff.mood('idle'); } if (fabSlot) fabSlot.mood('idle'); doorSlots.forEach(function (x) { x.mood('idle'); }); }
  if (w.MutationObserver) new MutationObserver(rest).observe(root, { attributes: true, attributeFilter: ['class', 'data-reduce-motion'] });
  if (mq.addEventListener) mq.addEventListener('change', rest);
  var api = w.pushTalk = {
    open: open, close: close, isOpen: function () { return isOpen; }, phase: function () { return ph; }, brand: function () { return brand; },
    door: door, fab: function () { return fab; }, settle: function () { clearTimeout(settleT); settle(); return fabIn ? (fabDot ? 'dot' : 'pill') : 'away'; },
    spot: function () { return { on: fabIn, dot: fabDot, up: fabUp, away: awayN, door: doorN }; }
  };
  /* the page comes first: the small button is made once the page has loaded and gone quiet */
  function boot() {
    var idle = w.requestIdleCallback || function (f) { return setTimeout(f, 600); };
    idle(function () { whenCss(function () { makeFab(); Array.prototype.forEach.call(d.querySelectorAll('[data-pt-go]'), door); }); needTalk(function () {}); }, { timeout: 2500 });
  }
  if (d.readyState === 'complete') boot(); else w.addEventListener('load', boot);
})(window, document);
