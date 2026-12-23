/* tap-talk-2027.js · Dec 23 2026 · the three hero buttons: Tap to Call Our Live Line · Talk Live Right Here · Book Your Discovery Call.
   Three identical copies: assets/js/, ai100x/assets/js/ and the aichauffeur repo assets/js/. Change all three together.
   Load it BEFORE clean-2027.js and desktop-call.js.
   1. On a phone the first button is a plain tel: link. It dials.
   2. On a computer the same button opens a dial card on this page: the number in large type and a code to scan.
   3. Talk Live uses the one shared browser-call client (prospect-webcall.js) and /api/create-web-call on aivoiceagency.ai.
      It loads after the page is done. The voice part loads on the first touch of the button, never before.
   4. Mic off, no mic, a busy line or any failed start opens the same dial card, so no tap is a dead end.
   The codes come from tools/tap-talk-qr.py. Run it with --check after a number changes. */
(function () {
  'use strict';
  if (window.__tt27 || !document.querySelector) return;
  window.__tt27 = 1;
  var QR = {
    '+14142408930': 'M4 4.5h7m1 0h1m3 0h2m1 0h1m2 0h7m-25 1h1m5 0h1m2 0h1m3 0h3m2 0h1m5 0h1m-25 1h1m1 0h3m1 0h1m2 0h2m1 0h2m1 0h1m2 0h1m1 0h3m1 0h1m-25 1h1m1 0h3m1 0h1m3 0h2m2 0h2m2 0h1m1 0h3m1 0h1m-25 1h1m1 0h3m1 0h1m1 0h3m1 0h1m2 0h1m2 0h1m1 0h3m1 0h1m-25 1h1m5 0h1m1 0h1m1 0h3m2 0h1m2 0h1m5 0h1m-25 1h7m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h7m-16 1h1m1 0h2m1 0h2m-15 1h7m1 0h4m2 0h2m2 0h2m3 0h1m-25 1h1m3 0h2m7 0h2m2 0h1m4 0h1m-21 1h1m1 0h4m1 0h1m2 0h5m1 0h1m2 0h1m1 0h2m-24 1h1m2 0h1m2 0h1m5 0h1m5 0h1m1 0h1m1 0h2m-25 1h1m1 0h7m1 0h1m1 0h1m1 0h3m1 0h3m1 0h3m-25 1h1m2 0h1m1 0h1m2 0h2m1 0h2m4 0h1m3 0h2m-23 1h1m1 0h2m1 0h5m5 0h5m1 0h4m-25 1h1m3 0h1m2 0h1m2 0h6m2 0h1m2 0h1m2 0h1m-25 1h1m2 0h1m2 0h1m1 0h1m2 0h1m2 0h1m1 0h9m-17 1h3m1 0h3m1 0h1m3 0h4m-24 1h7m1 0h1m1 0h5m1 0h1m1 0h1m1 0h1m1 0h3m-25 1h1m5 0h1m1 0h1m1 0h1m1 0h1m2 0h2m3 0h2m2 0h1m-25 1h1m1 0h3m1 0h1m1 0h6m1 0h6m1 0h1m1 0h1m-25 1h1m1 0h3m1 0h1m1 0h1m3 0h4m2 0h4m1 0h2m-25 1h1m1 0h3m1 0h1m1 0h2m1 0h3m1 0h3m6 0h1m-25 1h1m5 0h1m1 0h3m3 0h1m1 0h1m1 0h1m2 0h1m2 0h1m-25 1h7m2 0h1m1 0h1m3 0h1m2 0h2m2 0h3',
    '+14147750019': 'M4 4.5h7m1 0h1m4 0h1m1 0h1m2 0h7m-25 1h1m5 0h1m2 0h7m2 0h1m5 0h1m-25 1h1m1 0h3m1 0h1m2 0h1m1 0h1m1 0h1m1 0h1m2 0h1m1 0h3m1 0h1m-25 1h1m1 0h3m1 0h1m2 0h2m1 0h1m1 0h2m2 0h1m1 0h3m1 0h1m-25 1h1m1 0h3m1 0h1m1 0h5m2 0h1m2 0h1m1 0h3m1 0h1m-25 1h1m5 0h1m1 0h1m1 0h1m1 0h1m2 0h2m1 0h1m5 0h1m-25 1h7m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h7m-16 1h3m2 0h2m-15 1h7m2 0h1m5 0h1m2 0h2m3 0h1m-25 1h4m6 0h5m2 0h1m4 0h1m-23 1h1m3 0h1m1 0h2m1 0h1m3 0h6m2 0h1m1 0h2m-25 1h1m2 0h3m2 0h1m2 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h2m-24 1h2m3 0h1m1 0h3m1 0h1m1 0h3m1 0h3m1 0h3m-25 1h1m1 0h3m3 0h1m1 0h1m6 0h1m3 0h2m-23 1h1m1 0h1m1 0h1m1 0h2m6 0h2m1 0h3m1 0h4m-25 1h1m2 0h1m1 0h1m1 0h4m1 0h1m1 0h2m1 0h1m3 0h1m2 0h1m-25 1h1m1 0h1m3 0h1m1 0h6m1 0h10m-17 1h1m5 0h1m1 0h1m3 0h4m-24 1h7m1 0h3m1 0h3m1 0h1m1 0h1m1 0h1m1 0h3m-25 1h1m5 0h1m1 0h5m1 0h3m3 0h2m2 0h1m-25 1h1m1 0h3m1 0h1m1 0h2m1 0h1m1 0h8m1 0h1m1 0h1m-25 1h1m1 0h3m1 0h1m1 0h2m1 0h5m2 0h4m1 0h2m-25 1h1m1 0h3m1 0h1m1 0h1m5 0h2m1 0h1m6 0h1m-25 1h1m5 0h1m1 0h2m1 0h2m3 0h3m2 0h1m2 0h1m-25 1h7m2 0h2m2 0h1m1 0h1m1 0h3m2 0h3'
  };
  var d = document, ua = navigator.userAgent || '', host = location.hostname;
  var canDial = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var hasMic = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  var ORIGIN = /(^|\.)aivoiceagency\.ai$/.test(host) || host === 'localhost' || host === '127.0.0.1' ? '' : 'https://aivoiceagency.ai';
  function el(t, c, x) { var n = d.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  function track(name) { try { if (window.gtag) window.gtag('event', name, { page: location.pathname }); if (window.va) window.va('event', { name: name }); } catch (e) {} }
  function pretty(n) { var x = n.replace(/\D/g, '').slice(-10); return '(' + x.slice(0, 3) + ') ' + x.slice(3, 6) + '-' + x.slice(6); }
  // A visitor who came from an ad may see a tracking line on aichauffeur.ai. Its code sits in that site's ads file.
  function codeFor(n) {
    if (QR[n]) return QR[n];
    var A = window.AIC_ADS || {}, N = A.NUMBERS || {}, Q = A.QR || {};
    for (var k in N) if (N[k] === n && Q[k]) return Q[k];
    return '';
  }

  function setup(box) {
    var link = box.querySelector('[data-tt-call]'), talk = box.querySelector('[data-tt-talk]'), card = null, back = null;
    if (!link) return;
    function num() { return (link.getAttribute('href') || '').replace('tel:', ''); }

    // ---------- the dial card ----------
    function open(note, from) {
      if (card) card.remove();
      var n = num(), q = codeFor(n), id = 'tt' + Math.random().toString(36).slice(2, 7);
      card = el('dialog', 'tt-card'); card.setAttribute('aria-labelledby', id);
      var h = el('p', 'tt-h', 'Call Our Live Line'); h.id = id; h.setAttribute('role', 'heading'); h.setAttribute('aria-level', '2');
      card.appendChild(h);
      if (note) card.appendChild(el('p', 'tt-note', note));
      if (canDial) {
        var a = el('a', 'tt-b tt-go', 'Tap to Call ' + pretty(n)); a.href = 'tel:' + n; a.setAttribute('data-event', 'tel_tap_dial_card'); card.appendChild(a);
      } else {
        card.appendChild(el('p', 'tt-num', pretty(n)));
        if (q) {
          var NS = 'http://www.w3.org/2000/svg', s = d.createElementNS(NS, 'svg'), p = d.createElementNS(NS, 'path');
          s.setAttribute('viewBox', '0 0 33 33'); s.setAttribute('class', 'tt-qr'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'Code that dials ' + pretty(n));
          s.setAttribute('shape-rendering', 'crispEdges'); p.setAttribute('d', q); p.setAttribute('stroke', '#0A0A0F'); p.setAttribute('fill', 'none'); s.appendChild(p); card.appendChild(s);
          card.appendChild(el('p', 'tt-how', 'Point your phone camera here. Tap the number to call.'));
        } else card.appendChild(el('p', 'tt-how', 'Dial it from your phone.'));
      }
      var x = el('button', 'tt-b', 'Close'); x.type = 'button'; card.appendChild(x);
      back = from || d.activeElement;
      var mine = card;
      function shut() { if (mine.open && mine.close) mine.close(); mine.remove(); if (card === mine) card = null; try { if (back && back.focus) back.focus({ preventScroll: true }); } catch (e) {} }
      x.addEventListener('click', shut);
      mine.addEventListener('cancel', function (e) { e.preventDefault(); shut(); });
      mine.addEventListener('click', function (e) { if (e.target === mine) shut(); });   // a click on the shade closes it
      box.appendChild(mine);
      if (mine.showModal) mine.showModal(); else mine.setAttribute('open', '');
    }

    if (!canDial) {
      var b = el('button', link.className, link.textContent); b.type = 'button';
      b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('data-event', 'dial_card_open');
      link.parentNode.insertBefore(b, link); link.hidden = true; link.removeAttribute('data-event');
      b.addEventListener('click', function () { open('', b); });
    }

    // ---------- Talk Live ----------
    if (!talk) return;
    if (!hasMic) {
      talk.removeAttribute('data-pwc');
      talk.addEventListener('click', function () { open('This browser has no mic. Call from your phone.', talk); });
      return;
    }
    var loading = false, want = false;
    function load() {
      if (loading) return; loading = true;
      if (window.__pwc && talk.__pwc) return;
      var s = d.createElement('script');
      s.src = ORIGIN + '/assets/js/prospect-webcall.js?v=tt1'; s.async = true;
      s.setAttribute('data-api', ORIGIN + '/api/create-web-call');
      s.setAttribute('data-sdk', ORIGIN + '/assets/js/vendor/voice-web-3.0.2.js');
      s.setAttribute('data-warm', 'touch');
      s.onload = function () { if (want) { want = false; if (talk.__pwc) talk.click(); else open('', talk); } };
      s.onerror = function () { loading = false; if (want) { want = false; open('', talk); } };
      d.head.appendChild(s);
    }
    talk.addEventListener('click', function () { if (!talk.__pwc) { want = true; load(); } });
    box.addEventListener('pwc', function (e) {
      if (e.target !== talk) return;
      var t = e.detail && e.detail.type;
      if (t === 'live') track('talk_live_connected');
      else if (t === 'micoff') open('Your mic is off here. Call from your phone.', talk);
      else if (t === 'fail') open('That did not connect. Call from your phone.', talk);
    });
    if (d.readyState === 'complete') setTimeout(load, 600); else window.addEventListener('load', function () { setTimeout(load, 600); });
  }
  Array.prototype.forEach.call(d.querySelectorAll('[data-tt]'), setup);
})();
