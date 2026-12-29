/* desktop-call.js · every phone-number link on aivoiceagency.ai, ai100x.ai and aichauffeur.ai, on a computer (v2, Dec 28 2026)
   Three identical copies: js/ (aivoiceagency.ai), ai100x/assets/js/ and the aichauffeur repo assets/. Change all three together.
   tools/desktop_call_mount.py puts the one tag on each page.

   On a phone this file does nothing: a tap on a number is a real phone call, so the caller's number comes with it.
   On a computer or a tablet a phone link has nothing to dial with. So the click starts the live browser talk instead, in that same
   button (Shane, Dec 28 2026: "They should all be like that", about the button on /book). The buttons keep their own words and looks:
   1. Click. The button reads "Connecting…" and one short line opens under it. The browser asks for the mic.
   2. Live. The button turns red and reads "End call" with a timer. One more click ends the talk.
   3. It ends, or it did not start: the button is back the way it was. After a miss the line shows the number to dial from a phone.
   The line floats, and the button keeps its size, so nothing on the page moves.

   The talk itself belongs to tap-talk-2027.js, the same talk as every "Push to talk" button: the microphone first, one talk at a
   time, the same visitor limits, and each brand's own agent. This file only presses that button, in a set of buttons that is never
   put in the page. It loads the talk code when a page does not have it yet. No keys and no private numbers live here.
   v1 (Oct 28 2026) had its own talk code and its own door. A page without this file has dead phone links on a computer. */
(function (w, d) {
  'use strict';
  if (w.deskCall) return;
  /* Who can dial: a phone, also one that asks for the desktop site. The same test sits in tap-talk-2027.js. */
  function isPhone() {
    var ua = navigator.userAgent || '', hint = navigator.userAgentData, sc = window.screen, small = !!sc && Math.min(sc.width, sc.height) < 600;
    if (/iPad/.test(ua)) return false;
    if (/iPhone|iPod/.test(ua) || (hint && hint.mobile)) return true;
    if (/Android/.test(ua)) return /Mobile/.test(ua) || small;
    return /Mobi/.test(ua) || (navigator.maxTouchPoints > 1 && small);
  }
  if (isPhone() || !d.addEventListener || !w.Promise) return;

  var V = { sound: 'ao2', talk: 'tt13' };   /* cache tokens of the two files this one can load: the same as in push-talk-2027.js */
  var me = d.currentScript, src = (me && me.src) || '', base = '';
  try { base = new URL(src).origin; } catch (e) {}
  var AVA = '4142408930', AIC = '4147750019', NAME = { ava: 'AVA', aic: 'AI Chauffeur', ai100x: 'AI100X' };
  var brand = (function () {
    var h = location.hostname, p = d.querySelector('script[data-brand][src*="push-talk-2027.js"]'), b = (me && me.getAttribute('data-brand')) || '';
    if (!b) b = /(^|\.)aichauffeur\.ai$/.test(h) ? 'aic' : /(^|\.)ai100x\.ai$/.test(h) ? 'ai100x' : /(^|\.)aivoiceagency\.ai$/.test(h) ? 'ava' : p ? p.getAttribute('data-brand') : /\/assets\/desktop-call/.test(src) ? 'aic' : '';
    return NAME[b] ? b : 'ava';
  })();
  var MIC = { mic: 'Your mic is off in this browser. Turn it on, or call from your phone.', line: 'That didn\'t connect. Tap to try again, or call us now.' };   /* a count that said no reads the same as a line that did not connect: never "lots of calls" */
  var BOOK = { ava: '/book?brand=ava', ai100x: '/book/', aic: '/book/' };
  var act = null, saved = null, kit = null, kits = {}, live = false, t0 = 0, tick = 0, pressAt = 0, endAt = 0, flashU = 0, runN = 0;

  /* ---------- numbers ---------- */
  function digits(a) { return (a.getAttribute('href') || '').replace(/[^0-9]/g, '').slice(-10); }
  function aicLine(n) {   /* the AI Chauffeur line, and any ad line aic-track.js put on these buttons */
    if (n === AIC) return true;
    var L = (w.AIC_ADS && w.AIC_ADS.NUMBERS) || {};
    for (var k in L) if (String(L[k]).replace(/[^0-9]/g, '').slice(-10) === n) return true;
    return false;
  }
  function ours(n) { return n === AVA || aicLine(n); }
  function brandOf(n) { return aicLine(n) ? 'aic' : brand === 'aic' ? 'ava' : brand; }
  function pretty(n) { return '(' + n.slice(0, 3) + ') ' + n.slice(3, 6) + '-' + n.slice(6); }
  /* a Call link of ours. The "Push to talk" links have their own door. */
  function callLink(t) { var a = t && t.closest ? t.closest('a[href^="tel:"]') : null; return a && ours(digits(a)) && !a.closest('[data-aa-go]') ? a : null; }
  function backup(a) { return !!a.closest('.pt-sheet,.tt-ban,.tt-card'); }   /* the number shown after a talk could not start */

  /* ---------- the talk code, loaded once, shared with push-talk-2027.js ---------- */
  function need(path, test, done) {
    if (test()) { done(true); return; }
    var hit = d.querySelector('script[data-pt-src="' + path + '"]');
    if (!hit) { hit = d.createElement('script'); hit.setAttribute('data-pt-src', path); hit.async = false; hit.src = base + path; d.head.appendChild(hit); }
    hit.addEventListener('load', function () { done(test()); }); hit.addEventListener('error', function () { hit.remove(); done(false); });
  }
  function needTalk(done) {
    need('/assets/js/audio-session-2027.js?v=' + V.sound, function () { return !!w.avaSession; }, function () {
      need('/assets/js/tap-talk-2027.js?v=' + V.talk, function () { return !!(w.callKit && w.__pwc); }, done);
    });
  }
  function kitFor(b) {
    if (!kits[b]) {
      var box = w.callKit.make({ tel: 'tel:+1' + (b === 'aic' ? AIC : AVA), brand: b, book: '/book', cls: 'dc-kit' });
      w.callKit.mount(box);
      kits[b] = { box: box, talk: box.querySelector('[data-tt-talk]'), sub: box.querySelector('[data-pwc-sub]') };
    }
    return kits[b];
  }

  /* ---------- the line under the button: one element for the life of the page, so a screen reader hears each change ---------- */
  var style = d.createElement('style'), RED = '#BE1A1A', PANEL = brand === 'aic' ? '#161410' : '#12121A';
  style.textContent =
    '.dc-note{position:absolute;z-index:1100;box-sizing:border-box;width:max-content;max-width:min(440px,calc(100vw - 32px));margin:0;padding:12px 16px;' +
    'background:' + PANEL + ';color:#EEF0F4;border:1px solid #3A3A46;border-radius:14px;font-family:inherit;font-size:16px;font-weight:400;line-height:1.5;letter-spacing:0;' +
    'text-align:left;text-transform:none;text-wrap:pretty;white-space:normal}' +
    '.dc-note[hidden]{display:none}' +
    '.dc-note b{display:block;margin-top:4px;font-weight:600;font-variant-numeric:tabular-nums}' +
    '.dc-note button{display:block;box-sizing:border-box;min-height:48px;margin:10px 0 2px;padding:10px 18px;border:0;border-radius:999px;background:#EEF0F4;color:#12121A;font:600 16px/1.3 inherit;font-family:inherit;cursor:pointer}' +
    '.dc-note a.dc-book{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;min-width:112px;min-height:48px;margin:10px 0 2px;padding:10px 18px;border:2px solid #EEF0F4;border-radius:999px;color:#EEF0F4;font-weight:600;text-decoration:none}' +
    '.dc-note button.dc-end{background:' + RED + ';color:#FFF}' +
    '.dc-note button:focus-visible,.dc-note a.dc-book:focus-visible{outline:3px solid #EEF0F4;outline-offset:3px}' +
    'a[data-dc]{cursor:pointer;justify-content:center!important}' +
    'a[data-dc]{transition:none!important;animation:none!important}' +
    'a[data-dc-line]{text-align:center}a[data-dc=live][data-dc-line]{box-shadow:0 0 0 5px ' + RED + '!important}' +
    'a[data-dc=live]::before,a[data-dc=live]::after{content:none!important}' +
    '.bk-b4[data-dc-room]{padding-bottom:var(--dc-room)!important}' +   /* the last band of a booking page grows while the line is up, so it never touches the footer line */
    '.dc-live{white-space:nowrap}.dc-time{margin-left:.5em;font-variant-numeric:tabular-nums}';
  d.head.appendChild(style);
  var note = d.createElement('div'), noteFor = null, noteKind = '', noteKey = '';
  note.className = 'dc-note'; note.hidden = true; note.setAttribute('role', 'status'); note.setAttribute('data-nosnippet', '');
  d.body.appendChild(note);
  if (w.ResizeObserver) new ResizeObserver(function () { place(); }).observe(d.body);   /* the calendar above grew or shrank: the line moves with its button */
  /* kind: talk (stays through the talk) · miss (stays until a click somewhere else) · more: number, book (this site's own booking page), buttons [{t, cls, f}] */
  function tell(a, kind, text, more) {
    more = more || {}; var btns = more.btns || [];
    var key = kind + text + (more.num || '') + (more.book || '') + btns.map(function (x) { return x.t; }).join(), host = a.closest('dialog[open]') || d.body, s, b;
    noteFor = a; noteKind = kind;
    if (note.parentNode !== host) host.appendChild(note);
    if (key !== noteKey || note.hidden) {
      noteKey = key; note.textContent = ''; note.hidden = false;
      s = d.createElement('span'); s.textContent = text; note.appendChild(s);
      if (more.num) { b = d.createElement('b'); b.textContent = more.num; note.appendChild(b); }
      if (more.book) { b = d.createElement('a'); b.className = 'dc-book'; b.textContent = 'Book'; b.href = more.book; b.setAttribute('data-event', 'book_tap_desk_miss'); note.appendChild(b); }
      btns.forEach(function (x) { b = d.createElement('button'); b.type = 'button'; b.textContent = x.t; if (x.cls) b.className = x.cls; b.addEventListener('click', x.f); note.appendChild(b); });
    }
    place();
  }
  function hide() { roomy(null, 0); note.hidden = true; note.textContent = ''; noteFor = null; noteKind = noteKey = shownKey = ''; }
  function pinned(el) {
    for (; el && el !== d.body; el = el.parentElement) { var p = getComputedStyle(el).position; if (p === 'fixed' || p === 'sticky') return true; }
    return false;
  }
  /* Dec 28 2026 (Shane: the line sat on the footer divider of /book): the call band at the foot of a booking page makes room for it */
  var band = null;
  function roomy(b, h) {
    if (band && band !== b) { band.removeAttribute('data-dc-room'); band.style.removeProperty('--dc-room'); }
    band = b; if (!b) return;
    b.style.setProperty('--dc-room', Math.max(48, Math.ceil(h) + 38) + 'px'); b.setAttribute('data-dc-room', '');
  }
  function place() {
    if (note.hidden || !noteFor) return;
    var r = noteFor.getBoundingClientRect(), vw = d.documentElement.clientWidth, vh = w.innerHeight, away = act ? !seen(noteFor) : !r.width, fix = away || pinned(noteFor);
    note.style.position = fix ? 'fixed' : 'absolute';
    var nw = note.offsetWidth, nh = note.offsetHeight, foot = fix ? null : noteFor.closest('.bk-b4'); roomy(foot, nh);
    var x = away ? 16 : Math.min(Math.max(16, r.left), Math.max(16, vw - 16 - nw)), y = away ? vh - 16 - nh : r.bottom + 10;
    if (!away && !foot && y + nh > vh - 8 && r.top - 10 - nh > 8) y = r.top - 10 - nh;   /* no room below the button: the line sits above it */
    if (!fix) { y += w.pageYOffset; x += w.pageXOffset; }
    note.style.left = Math.round(x) + 'px'; note.style.top = Math.round(y) + 'px';
    if (foot && noteKey !== shownKey) { shownKey = noteKey; var low = r.bottom + 10 + nh + 20 - vh; if (low > 0) w.scrollBy(0, Math.min(low, Math.max(0, r.top - 90))); }   /* one small nudge for each new line, never on a resize */
  }
  var shownKey = '';

  /* ---------- the button ---------- */
  function wear(a) {
    var r = a.getBoundingClientRect(), cs = getComputedStyle(a), f = d.createElement('span'), p = function (k) { return parseFloat(cs[k]) || 0; };
    saved = { a: a, kids: Array.prototype.slice.call(a.childNodes), label: a.getAttribute('aria-label'), css: a.getAttribute('style') };
    var line = cs.display === 'inline', sideW = p('paddingLeft') + p('paddingRight') + p('borderLeftWidth') + p('borderRightWidth');
    if (line) { a.setAttribute('data-dc-line', ''); a.style.display = 'inline-block'; }
    a.style.boxSizing = 'border-box'; a.style.width = a.style.minWidth = a.style.maxWidth = r.width + 'px';
    /* a button that its row stretches keeps its own natural height as the floor, and the row stretches it as before */
    if (!line) { var self = a.style.alignSelf; a.style.alignSelf = 'start'; var tall = a.getBoundingClientRect().height; a.style.alignSelf = self; a.style.minHeight = tall + 'px'; }
    if (parseFloat(cs.borderTopLeftRadius) === 0 && parseFloat(cs.borderTopWidth) === 0 && /^(transparent|rgba\(0, 0, 0, 0\))$/.test(cs.backgroundColor)) a.style.borderRadius = '8px';   /* a plain number link has no button shape of its own */
    f.className = 'dc-live'; saved.words = d.createElement('span'); saved.time = d.createElement('span'); saved.time.className = 'dc-time';
    f.appendChild(saved.words); f.appendChild(saved.time);
    a.textContent = ''; a.appendChild(f);
    /* the words fit the button as it is: the widest ones are measured once, and a small button gets slightly smaller letters */
    saved.words.textContent = 'End call'; saved.time.textContent = '00:00';
    var room = r.width - sideW, need = f.getBoundingClientRect().width, size = parseFloat(getComputedStyle(f).fontSize) || 16;
    if (need > room && room > 0) f.style.fontSize = Math.max(11, Math.floor(size * room / need * 10) / 10) + 'px';
    saved.words.textContent = ''; face();
  }
  function face() {
    if (!saved) return;
    var a = saved.a, s = Math.floor((Date.now() - t0) / 1000), time = live ? Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2) : '', words = live ? 'End call' : 'Connecting\u2026';
    if (saved.words.textContent !== words) { saved.words.textContent = words; a.setAttribute('aria-label', live ? 'End call' : 'Connecting. Click to cancel.'); a.setAttribute('data-dc', live ? 'live' : 'wait'); if (live) { a.removeAttribute('aria-busy'); paint(a); } else a.setAttribute('aria-busy', 'true'); }
    if (saved.time.textContent !== time) saved.time.textContent = time;
    saved.time.hidden = !live;
  }
  /* red with white letters, set on the button itself so no style of the page can win over it */
  function paint(a) {
    [['background', RED], ['border-color', RED], ['color', '#FFF'], ['-webkit-text-fill-color', '#FFF'], ['text-decoration', 'none'], ['opacity', '1']].forEach(function (x) { a.style.setProperty(x[0], x[1], 'important'); });
    saved.words.parentNode.style.setProperty('color', '#FFF', 'important');
  }
  function unwear() {
    if (act) act.removeAttribute('aria-busy');
    if (!saved) return;
    var s = saved, a = s.a; saved = null;
    a.textContent = ''; s.kids.forEach(function (n) { a.appendChild(n); });
    if (s.label == null) a.removeAttribute('aria-label'); else a.setAttribute('aria-label', s.label);
    if (s.css == null) a.removeAttribute('style'); else a.setAttribute('style', s.css);
    a.removeAttribute('data-dc'); a.removeAttribute('data-dc-line');
  }
  /* Can the visitor see it? A closed menu keeps its size and place on some pages and only turns invisible, see-through or cut off, so
     the size alone is not enough. */
  function seen(a) {
    var r = a.getBoundingClientRect(), L = Math.max(r.left, 0), T = Math.max(r.top, 0), R = Math.min(r.right, w.innerWidth), B = Math.min(r.bottom, w.innerHeight), el = a, cs = getComputedStyle(a), b;
    if (R - L < 1 || B - T < 1 || cs.visibility !== 'visible' || (a.checkVisibility && !a.checkVisibility())) return false;
    for (;;) {
      if (cs.opacity === '0') return false;
      if (el !== a && (cs.overflowX !== 'visible' || cs.overflowY !== 'visible')) {
        b = el.getBoundingClientRect(); L = Math.max(L, b.left); T = Math.max(T, b.top); R = Math.min(R, b.right); B = Math.min(B, b.bottom);
        if (R - L < 1 || B - T < 1) return false;
      }
      if (cs.position === 'fixed' || !el.parentElement || el.parentElement === d.body) return true;
      el = el.parentElement; cs = getComputedStyle(el);
    }
  }
  /* The pressed button left the screen (a menu closed over it, or the page moved): the End call face goes to a Call button the visitor
     can still see. None in sight: the line itself waits at the bottom of the screen with an End call button. */
  function follow() {
    if (seen(act)) return true;
    var all = d.querySelectorAll('a[href^="tel:"]'), i, a;
    for (i = 0; i < all.length; i++) { a = all[i]; if (a !== act && callLink(a) && !backup(a) && seen(a)) { unwear(); act = a; wear(a); return true; } }
    return false;
  }

  /* ---------- one talk ---------- */
  function press(a) {
    var mine = ++runN, b = brandOf(digits(a));
    act = a; live = false; pressAt = Date.now();
    a.setAttribute('aria-busy', 'true');                    /* aic-track.js waits for the real connection before it counts an ad call */
    setTimeout(function () { if (mine === runN && act === a && !saved) wear(a); }, 0);   /* after the click has gone round: the site's counters still read the button as it was */
    tell(a, 'talk', 'Click Allow to use your mic.');
    function go(ok) {
      if (mine !== runN || !act) return;
      if (!ok) { miss('line'); return; }
      var P = w.__pwc; kit = kitFor(b);
      if (P.state !== 'idle') { stop(); return; }
      P.fail = ''; kit.talk.click();                       /* the talk code asks for the mic, then for the talk */
      if (P.state === 'idle') { if (P.fail) miss(P.fail); else stop(); return; }
      clearInterval(tick); tick = setInterval(look, 200); look();
    }
    if (w.callKit && w.__pwc) go(true); else needTalk(go);
  }
  /* reads the talk that is on, a few times a second, and shows only what is real */
  function look() {
    var P = w.__pwc, st = P.state, here, wake, stopBtn;
    if (st === 'idle' || (P.owner && P.owner() !== kit.box)) { if (st === 'idle' && P.fail) miss(P.fail); else stop(); return; }
    if (st === 'live' && !live) { live = true; t0 = Date.now(); }
    here = follow(); face(); stopBtn = here ? [] : [{ t: 'End call', cls: 'dc-end', f: end }];   /* no End call button in sight: the line carries one */
    if (Date.now() < flashU) { place(); return; }
    wake = live && kit.box.querySelector('[data-event="webcall_unmute"]');
    if (wake) tell(act, 'talk', 'Your browser is holding the sound back.', { btns: [{ t: 'No sound? Click here', f: function () { var u = kit && kit.box.querySelector('[data-event="webcall_unmute"]'); if (u) u.click(); } }].concat(stopBtn) });
    else if (live && here && Date.now() - t0 > 6000) { if (!note.hidden) hide(); }              /* the button says it all: the line stops covering the page */
    else if (live) tell(act, 'talk', 'Talking to ' + NAME[brandOf(digits(act))] + ' in your browser. Ask anything.', { btns: stopBtn });
    else tell(act, 'talk', kit.sub && /allow/i.test(kit.sub.textContent) ? 'Click Allow to use your mic.' : 'Connecting you to ' + NAME[brandOf(digits(act))] + ' in your browser.');
  }
  function end() { var P = w.__pwc; if (P && P.end && kit && P.state !== 'idle' && P.owner && P.owner() === kit.box) P.end(''); stop(); }
  function stop() { runN++; clearInterval(tick); tick = 0; unwear(); act = null; kit = null; live = false; flashU = 0; endAt = Date.now(); hide(); }
  function miss(why) { var a = act, n = digits(a); stop(); tell(a, 'miss', MIC[why] || MIC.line, { num: pretty(n), book: BOOK[brand] }); }

  /* ---------- the click ----------
     On the window, before anything else hears it. The first click travels on: the site's counters count it as the call tap it is.
     A click that ends a talk stops here, so it is never counted as a second call. */
  w.addEventListener('click', function (e) {
    if (e.button) return;
    var a = callLink(e.target), P = w.__pwc, now = Date.now();
    if (noteKind === 'miss' && !note.contains(e.target)) hide();
    if (!a) return;
    e.preventDefault();
    if (a === act) { e.stopImmediatePropagation(); if (now - pressAt > 600) end(); return; }           /* the second half of a double click does nothing */
    if (now - endAt < 900) { e.stopImmediatePropagation(); return; }
    if (backup(a)) { tell(a, 'miss', 'Call from your phone.', { num: pretty(digits(a)) }); return; }
    if (act || (P && P.state !== 'idle')) { e.stopImmediatePropagation(); flashU = now + 3000; tell(a, act ? 'talk' : 'miss', 'You are already on a call on this page.'); return; }
    press(a);
  }, true);
  /* the talk code comes when the pointer or the keyboard reaches a Call button, so the click itself does not wait for it */
  function warm(e) {
    if (!callLink(e.target)) return;
    ['pointerover', 'focusin'].forEach(function (n) { d.removeEventListener(n, warm, true); });
    needTalk(function (ok) { if (ok) kitFor(brandOf(digits(callLink(e.target) || { getAttribute: function () { return AVA; } }))).talk.dispatchEvent(new Event('pointerenter')); });
  }
  ['pointerover', 'focusin'].forEach(function (n) { d.addEventListener(n, warm, true); });
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && noteKind === 'miss') hide(); });
  w.addEventListener('resize', place);

  /* a page that still has the old code-to-scan window: the browser talk replaces it */
  var qr = d.getElementById('call-qr'); if (qr) qr.showModal = function () {};
  Array.prototype.forEach.call(d.querySelectorAll('a[data-event="qr_open_hero"]'), function (x) { x.setAttribute('data-event', 'tel_tap_hero'); });
  w.deskCall = { state: function () { return !act ? 'idle' : live ? 'live' : 'wait'; }, button: function () { return act; }, end: end };
})(window, document);
