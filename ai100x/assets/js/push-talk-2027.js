/* push-talk-2027.js · Dec 27 2026 · "Push to talk" on every page of aivoiceagency.ai, ai100x.ai and aichauffeur.ai.
   Three identical copies: assets/js/, ai100x/assets/js/ and the aichauffeur repo assets/js/. Change all three together.
   On a homepage it loads after ava-home-2027.js. Every other page loads this one file: it brings its own styles, Chirp and
   the talk button code when the page has gone quiet. tools/push_talk_mount.py puts the one tag on each page.
   What it does:
   1. One tap opens a small voice sheet and starts a talk. The microphone is asked first (tap-talk-2027.js). Only after
      Allow does the page ask for a call. No mic, no call request, nothing spent.
   2. The sheet is voice only: Chirp, one state word (Connecting, Listening, Thinking, Talking, Ended), a timer, Mute and End,
      and the line "AI phone agent". Only the live voice says that calls are recorded (Shane, Dec 28 2026). The buttons that open it say "Push to talk" and nothing else. No box to type in, no form, no transfer button.
   3. Close, End, Escape or leaving the page ends the talk: a waiting request is dropped and every microphone track is stopped.
   4. Mic off, or too many calls right now: one calm card with "Push to call" and a link to Ask Chirp.
   5. One small Chirp button at the bottom right, inside the strip at the bottom of the screen (72px plus the safe area).
      Chirp peeks once, opens into "Push to talk" for four seconds in each new part of the page, then is a small circle again.
      It reads the page only after the page has stopped moving, never on every frame. It sits on no word, link, button,
      picture or box (no clear spot in the strip: it stays away), and it steps away while the page moves, for the
      keyboard, when a drawer opens, and while another talk button is on screen. Chirp is calm here: no hop, no burst, no ring.
      "Reduce motion" and the footer's Pause motion hold it still.
   6. In the sheet Chirp listens with the visitor's own mic level, thinks in the wait, and talks with the agent's voice level.
      One 1.5 second flip for a real booking only: see cheer().
   7. Short explainers: an empty seat [data-xp] opens a play button only when an approved recording is on the list.
   window.pushTalk = { open(opt), close(), isOpen(), phase(), brand(), door(el), point(why, near), seats(el), cheer(x), fab(), settle(), spot() }
   This file opens no microphone and asks for no call by itself. tap-talk-2027.js owns both. A recording plays only on a tap. */
(function (w, d) {
  'use strict';
  if (w.pushTalk) return;
  var root = d.documentElement, host = location.hostname, me = d.currentScript;
  var V = { css: 'pt4', talk: 'tt10', chirp: 'aa10' };   /* cache tokens of the three files this one loads */
  var NAME = { ava: 'AVA', aic: 'AI Chauffeur', ai100x: 'AI100X' };
  var TEL = { ava: '+14142408930', ai100x: '+14142408930', aic: '+14147750019' };
  var BOOK = { ava: '/book?brand=ava', ai100x: '/book/', aic: '/book/' };
  var W = {
    go: 'Push to talk', note: 'AI phone agent', conn: 'Connecting', allow: 'Tap Allow to use your mic.',
    listen: 'Listening', think: 'Thinking', talk: 'Talking', muted: 'Mic muted', ended: 'Ended',
    mute: 'Mute', unmute: 'Unmute', end: 'End', close: 'Close', call: 'Push to call', ask: 'Ask Chirp', again: 'Talk again',
    mic: 'Your mic is off in this browser.', limit: 'Lots of calls right now.', line: 'That did not connect.', way: 'Push to call, or type in Ask Chirp.'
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
  var puff = null, isOpen = false, ph = 'idle', tick = 0, t0 = 0, cheerU = 0, cheered = {}, seen = false, idleN = 0, heard = 0, quietAt = 0, from = null, closeT = 0, want = false;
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
    if (puff && was !== p) { puff.voice(0); if (calmPage()) puff.mood('idle'); else if (Date.now() >= cheerU || !onCall) puff.mood(MOOD[p] || 'idle'); }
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
    var mic = P.lv && P.lv.now != null ? P.lv.now : 0;   /* how loud the visitor is right now: Chirp's ears and hands follow it */
    if (puff && !calmPage()) puff.voice(Math.min(1, mic * 1.8));
    if (mic > .06) { heard = 1; quietAt = now; if (ph !== 'listen') phase('listen'); }
    else if (heard && now - quietAt > 650) { if (ph !== 'think') phase('think'); }
    else if (ph !== 'listen') phase('listen');
  }
  /* The cheer. One flip, 1.5 seconds, and only for a real booking in this very talk: the message must carry the calendar's own
     event id and the id of the talk that is live now, and each event id counts once. Spoken words never set it off. */
  function cheer(x) {
    var P = w.__pwc, S = w.avaSession, id = String((x && x.event_id) || ''), call = String((x && x.call_id) || '');
    if (!isOpen || !t0 || !P || P.state !== 'live' || !S || !S.callId || call !== S.callId || !/^[A-Za-z0-9_-]{10,200}$/.test(id) || cheered[id]) return false;
    cheered[id] = 1;
    if (puff && !calmPage()) {
      cheerU = Date.now() + 1500; puff.star(); puff.mood('flip', 1500);
      setTimeout(function () { cheerU = 0; if (isOpen && puff && !calmPage()) puff.mood(MOOD[ph] || 'idle'); }, 1500);
    }
    return true;
  }
  w.addEventListener('ava-booking:verified', function (e) { cheer(e && e.detail); });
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
    xpAll.forEach(function (a) { if (!a.paused) a.pause(); });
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
  var fab = null, fabB, fabW, fabC, fabSlot = null, fabIn = false, fabDot = true, fabUp = 0, fullW = 0, settleT = 0, popT = 0, tuckT = 0, peeked = false, partAt = null, awayN = 0, doorN = 0, seenD = [], ioA = null, ioD = null;
  /* Dec 28 2026: the button never leaves the strip at the bottom of the screen (72px, plus the phone's own safe area). Inside
     that strip it may sit a few pixels higher or lower, to stay clear of a line of words. No clear spot in the strip: no button.
     On a page with its own fixed bar at the bottom, the strip is the 72px above that bar. */
  var STOPS = [0, 4, 8, 12, 16];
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
  /* A page with its own fixed bar at the bottom (Call, Book): the strip starts at the top of that bar, never on it. */
  function bar() {
    var at = d.elementsFromPoint(w.innerWidth / 2, w.innerHeight - 4), i, n, h;
    for (i = 0; i < at.length; i++) for (n = at[i]; n && n !== d.body && n !== root && !ours(n); n = n.parentElement) if (getComputedStyle(n).position === 'fixed') {
      h = Math.round(w.innerHeight - n.getBoundingClientRect().top); return h > 0 && h < 140 ? h : 0;
    }
    return 0;
  }
  function kbUp() {
    var vv = w.visualViewport, ae = d.activeElement;
    return (!!vv && w.innerHeight - vv.height - vv.offsetTop > 120) || (w.innerWidth < 760 && !!ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName));
  }
  function hideFab(now) {
    clearTimeout(popT); clearTimeout(tuckT);
    if (!fab) return;
    if (fabIn) { fabIn = false; fab.classList.remove('is-in'); fabB.tabIndex = -1; fab.setAttribute('aria-hidden', 'true'); }
    if (!fabDot) { fabDot = true; fab.classList.add('is-dot'); }
    if (fabSlot) fabSlot.off(true);
    if (now) clearTimeout(settleT);
  }
  /* Chirp peeks once a page. In each new part of the page the circle opens into "Push to talk" for four seconds, when the wide
     pill has clear room too, and then goes back to the circle. */
  function tuckIn() {
    clearTimeout(popT); clearTimeout(tuckT); if (!fab || fabDot) return;
    if (d.activeElement === fabB || (fabB.matches && fabB.matches(':hover'))) { tuckT = setTimeout(tuckIn, 1500); return; }   /* a visitor is on it: it waits */
    fabDot = true; fab.classList.add('is-dot');
  }
  function part() { var n = d.elementFromPoint(w.innerWidth / 2, w.innerHeight / 2); return (n && n.closest && n.closest('section,footer,main>*')) || d.body; }
  function showFab(full) {
    if (!fabIn) { fabIn = true; fab.classList.add('is-in'); fabB.tabIndex = 0; fab.setAttribute('aria-hidden', 'false'); if (fabSlot) fabSlot.off(false); }
    clearTimeout(popT);
    var wait = calmPage() ? 0 : 420, here;
    if (!peeked && fabSlot) { peeked = true; if (!calmPage()) { fabSlot.star().mood('peek', 1200); wait = 1300; } }
    if (!full) { if (!fabDot) tuckIn(); return; }
    here = part(); if (!fabDot || here === partAt) return;
    popT = setTimeout(function () { if (!fabIn) return; partAt = here; fabDot = false; fab.classList.remove('is-dot'); clearTimeout(tuckT); tuckT = setTimeout(tuckIn, 4000); }, wait);
  }
  /* the page has stopped: find a clear spot, lowest first. One look, then it is kept until the page moves again. */
  function clearAt(r) { return !!r.width && !blocked(r.right - 49, r.top - 1, 50, 50); }
  function wideAt(r) { return !blocked(r.right - fullW - 1, r.top - 1, fullW + 2, 50); }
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
    var low = bar();
    for (i = 0; i < STOPS.length; i++) {
      if (fabUp !== low + STOPS[i]) { fabUp = low + STOPS[i]; fab.style.setProperty('--pt-up', fabUp + 'px'); }
      r = fabB.getBoundingClientRect();
      if (clearAt(r)) { showFab(wideAt(r)); return; }
    }
  }
  /* something moved: the button steps away, and comes back a moment after the last move */
  function moved() { if (fabIn) hideFab(); soon(); }
  function soon() { clearTimeout(settleT); settleT = setTimeout(settle, 300); }
  function watch() {
    if (!w.IntersectionObserver) return;
    var seenA = [];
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
    d.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[aria-expanded]') && !ours(e.target)) moved(); }, true);
    d.addEventListener('visibilitychange', moved);
    if (w.ResizeObserver) new ResizeObserver(function () { soon(); }).observe(d.body);   /* the page grew or shrank under it */
    soon();
  }
  /* A page can carry its own Push to talk button: <button type="button" class="pt-door" data-pt-go> with a [data-pt-chirp] seat
     inside it. One tap opens the same voice sheet. A button added later works too (the Ask Chirp box adds one under an answer):
     the tap is caught on the page, and pushTalk.door(button) seats its Chirp and tells the small button to wait while it shows. */
  var doorSlots = [];
  function door(b) {
    if (!b || ours(b)) return;
    var c = b.querySelector('[data-pt-chirp]');
    if (c && !c.__pt) { c.__pt = 1; needChirp(function (ok) { if (!ok) return; try { b.__ptSlot = w.AVAPuff.slot(c, { brand: brand, rank: 2, fit: true, calm: true }); doorSlots.push(b.__ptSlot); } catch (e) {} }); }
    if (ioD) ioD.observe(b);
  }
  d.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('[data-pt-go]');
    if (!b || ours(b)) return;
    e.preventDefault(); open({ from: b });
  });
  /* Chirp points once at the words "Push to talk": when a short explainer has played to its end, or when a drawer with the
     next step in it opens. Once for each reason. It points from the button that is on screen; with none there, the small one does it. */
  var pointed = {};
  function point(why, near) {
    why = String(why || 'page'); if (pointed[why] || isOpen || calmPage()) return false;
    var list = near ? Array.prototype.filter.call(near.querySelectorAll('[data-pt-go]'), function (b) { return b.offsetParent !== null; }) : [], s;
    var b = list.concat(seenD).filter(function (x) { return x.__ptSlot && x.offsetParent !== null; })[0];
    s = b ? b.__ptSlot : fabIn ? fabSlot : null; if (!s) return false;
    pointed[why] = 1; s.star().point(-.9, .08).mood('handPoint', 1800);
    return true;
  }

  /* ================= short explainers, one play button for each =================
     A page keeps an empty, hidden seat: <span data-xp="M-S10" hidden></span>. data-xp-more="M-A09 M-A11" puts more in the same seat.
     The seat opens only when this list holds a real recording for that slot and brand. The list is written by
     tools/v4_audio_mount.py from tools/v4-audio-slots.json, "explainers", once Shane has approved a recording. Nothing here is
     edited by hand, and an empty slot shows nothing at all. */
  var XP = /*xp:start*/{}/*xp:end*/;
  var PLAY = '<svg class="pt-pl" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3.5v13l11-6.5z"/></svg><svg class="pt-pa" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3.5h3.6v13H5zM11.4 3.5H15v13h-3.6z"/></svg>';
  var xpAll = [];
  function clock(s) { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function xpPill(id, x) {
    var ic = el('span', 'pt-xi', null, { 'aria-hidden': 'true' }), tm = el('span', 'pt-xt', clock(x.l)), a = null; ic.innerHTML = PLAY;
    var b = el('button', 'pt-xp', null, { type: 'button', 'data-brand': brand, 'data-xp-play': id, 'data-event': 'play_' + id.toLowerCase().replace(/[^a-z0-9]+/g, '_'), 'aria-pressed': 'false' }, ic, el('span', 'pt-xw', x.t), tm);
    function off() { b.setAttribute('aria-pressed', 'false'); }
    function make() {
      a = el('audio', null, null, { preload: 'none', playsinline: '' });
      [['.m4a', 'audio/mp4'], ['.mp3', 'audio/mpeg']].forEach(function (f) { a.appendChild(el('source', null, null, { src: x.s + f[0] + '?v=m1', type: f[1] })); });
      b.parentNode.appendChild(a); xpAll.push(a);
      a.addEventListener('timeupdate', function () { tm.textContent = clock(x.l - a.currentTime); });
      a.addEventListener('playing', function () { b.setAttribute('aria-pressed', 'true'); }); a.addEventListener('pause', off);
      a.addEventListener('ended', function () { off(); tm.textContent = clock(x.l); try { a.currentTime = 0; } catch (e) {} point('sound', b.closest('section')); });
    }
    b.addEventListener('click', function () {
      if (isOpen) return; if (!a) make();
      if (!a.paused) { a.pause(); return; }
      var S = w.avaSession, p;
      if (S && S.play) { S.play(a, { name: b.getAttribute('data-event'), onFailed: off, onBusy: off }); return; }
      Array.prototype.forEach.call(d.querySelectorAll('audio'), function (o) { if (o !== a && !o.paused) o.pause(); });
      p = a.play(); if (p && p.catch) p.catch(off);
    });
    return b;
  }
  function seats(at) {
    Array.prototype.forEach.call((at || d).querySelectorAll('[data-xp]'), function (n) {
      if (n.hasAttribute('data-xp-on')) return;
      var ids = [n.getAttribute('data-xp')].concat((n.getAttribute('data-xp-more') || '').split(/\s+/)).filter(function (id) { return id && XP[id] && XP[id][brand]; });
      if (!ids.length) return;
      n.setAttribute('data-xp-on', ''); n.textContent = ''; ids.forEach(function (id) { n.appendChild(xpPill(id, XP[id][brand])); }); n.hidden = false;
    });
  }

  /* Pause motion or "reduce motion" was switched: every Chirp goes back to rest */
  function rest() { if (!calmPage()) return; if (puff) { puff.voice(0); puff.mood('idle'); } if (fabSlot) fabSlot.mood('idle'); doorSlots.forEach(function (x) { x.mood('idle'); }); }
  if (w.MutationObserver) new MutationObserver(rest).observe(root, { attributes: true, attributeFilter: ['class', 'data-reduce-motion'] });
  if (mq.addEventListener) mq.addEventListener('change', rest);
  var api = w.pushTalk = {
    open: open, close: close, isOpen: function () { return isOpen; }, phase: function () { return ph; }, brand: function () { return brand; },
    door: door, point: point, seats: seats, cheer: cheer, fab: function () { return fab; }, settle: function () { clearTimeout(settleT); settle(); return fabIn ? (fabDot ? 'dot' : 'pill') : 'away'; },
    spot: function () { return { on: fabIn, dot: fabDot, up: fabUp, away: awayN, door: doorN }; }
  };
  /* the page comes first: the small button is made once the page has loaded and gone quiet */
  function boot() {
    var idle = w.requestIdleCallback || function (f) { return setTimeout(f, 600); };
    idle(function () { whenCss(function () { makeFab(); Array.prototype.forEach.call(d.querySelectorAll('[data-pt-go]'), door); }); needTalk(function () {}); }, { timeout: 2500 });
  }
  whenCss(function () { if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', function () { seats(); }); else seats(); });
  if (d.readyState === 'complete') boot(); else w.addEventListener('load', boot);
})(window, document);
