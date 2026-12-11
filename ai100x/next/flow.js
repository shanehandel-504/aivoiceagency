/* AI100X preview · flow.js · the page's jump buttons, the note demo, the "works with" icon row and the Hear it live section.
   Every example is made up. Nothing here calls, texts, books or saves anything. */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var say = function (t) { if (window.AI100X_SAY) window.AI100X_SAY(t); };
  var toAsk = function () { var a = $('#ask'); if (a) a.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' }); };

  /* Plain line icons, drawn here. No brand logos. */
  var P = {
    phone: '<path d="M5 4h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    wave: '<path d="M3 12h2M7 8v8M11 5v14M15 8v8M19 11v2"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    crm: '<circle cx="9" cy="9" r="3.2"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0M15 6h6M15 10h6M17 14h4"/>',
    text: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>',
    form: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h4"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    person: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    team: '<circle cx="8" cy="9" r="3"/><circle cx="16.5" cy="9.5" r="2.5"/><path d="M3 19a5 5 0 0 1 10 0M13.5 19a4 4 0 0 1 7.5-1.5"/>',
    ear: '<path d="M7 9a5 5 0 0 1 10 0c0 3-3 4-3 7a3 3 0 0 1-6 0"/><path d="M10 9a2 2 0 0 1 4 0"/>',
    transfer: '<path d="M4 9h13l-3-3M20 15H7l3 3"/>',
    note: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h7M9 16h5"/>',
    ads: '<path d="M4 10v4l11 5V5L4 10z"/><path d="M15 9a3 3 0 0 1 0 6M7 14l1.5 5"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>',
    book: '<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 9h18M8 13h3M8 17h3M14 13h3"/>'
  };
  var icon = function (k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + P[k] + '</svg>'; };
  var ai = function (t) { return '<p class="say ai"><b>AI</b>' + esc(t) + '</p>'; };
  var who = function (n, t) { return '<p class="say me"><b>' + esc(n) + '</b>' + esc(t) + '</p>'; };
  var card = function (k, big, small) { return '<div class="ex-card"><span class="ex-card-k">' + esc(k) + '</span><b>' + esc(big) + '</b>' + (small ? '<span>' + esc(small) + '</span>' : '') + '</div>'; };
  var sms = function (t) { return '<p class="ex-sms">' + esc(t) + '</p>'; };

  /* The drawn call flow lives in callflow.js (window.AI100X_FLOW). These are the page's jump buttons. */
  var toFlow = function () { var x = $('#example'); if (x) x.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' }); };
  document.addEventListener('click', function (e) {
    var F = window.AI100X_FLOW;
    if (e.target.closest('[data-ex-fit]')) { toAsk(); if (F) say(F.fit()); return; }
    var go = e.target.closest('[data-ex-go]'); if (go) { toFlow(); if (F) F.pick(go.getAttribute('data-ex-go'), true); return; }
    if (e.target.closest('[data-show-how]')) { toFlow(); return; }
    var as = e.target.closest('[data-ask-say]'); if (as) { toAsk(); say(as.getAttribute('data-ask-say')); return; }
    if (e.target.closest('[data-goask]')) { toAsk(); var i = $('#ask-hero'); if (i) setTimeout(function () { i.focus({ preventScroll: true }); }, RM ? 0 : 500); return; }
  });

  /* Change it like a note: the sample answer uses what the visitor typed. No dollar amounts. */
  var nf = $('#note-form');
  if (nf) nf.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = $('#note-in').value.trim().replace(/\.$/, ''); if (!v) return;
    var m = v.match(/^(.+?)\s*hours?\s*:\s*(.+)$/i), line;
    if (m && /^(mon|tues|wednes|thurs|fri|satur|sun)day$/i.test(m[1].trim())) line = "We're open " + m[1].trim() + ' from ' + m[2].trim() + '.';
    else if (m) line = 'Our ' + m[1].trim().toLowerCase() + ' hours are ' + m[2].trim() + '.';
    else line = "Here's the latest: " + v + '.';
    $('#note-say').textContent = line;
    $('#note-saved').textContent = 'Saved. The next answer uses it.';
  });

  /* Works with your phones: generic icons, no brand logos. */
  var W = [['phone', 'Phones'], ['form', 'Web forms'], ['ads', 'Ads'], ['text', 'Texts'], ['cal', 'Calendar'], ['book', 'Booking software'], ['mail', 'Email'], ['crm', 'CRM'], ['note', 'Your notes']];
  var wl = $('#works-list');
  if (wl) wl.innerHTML = W.map(function (w) { return '<li>' + icon(w[0]) + esc(w[1]) + '</li>'; }).join('');

  /* Hear it live: Retell's website widget, voice mode, on a COPY of the v5 agent (never the 8930 agent:
     no phone number, after-call text off). Both values stay empty until that copy and a public key
     limited to our domains exist. The voice code loads only after the visitor taps Start call. */
  var RETELL = { publicKey: '', agentId: '' };
  var retellLoaded = false;
  function loadRetell() {
    if (retellLoaded) return; retellLoaded = true;
    var sc = document.createElement('script');
    sc.id = 'retell-widget'; sc.src = 'https://dashboard.retellai.com/retell-widget-v2.js'; sc.type = 'module';
    sc.setAttribute('data-voice-public-key', RETELL.publicKey);
    sc.setAttribute('data-voice-agent-id', RETELL.agentId);
    sc.setAttribute('data-title', 'Talk to it live');
    sc.setAttribute('data-fab-text', 'Talk to it live');
    document.body.appendChild(sc);
  }

  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-chat]')) {
      document.body.classList.add('dock-open');
      var i = $('#ask-dock'); if (i) setTimeout(function () { i.focus(); }, 60);
      return;
    }
    var tk = e.target.closest('[data-talk]');
    if (tk) { tk.classList.add('on'); $('#live-pre').hidden = false; return; }
    if (e.target.closest('[data-talk-start]')) {
      var st = $('#live-state');
      if (RETELL.publicKey && RETELL.agentId) { st.textContent = 'Connecting…'; loadRetell(); return; }
      st.textContent = 'Live talk is not switched on in this preview yet. Tap Type instead to chat.';
    }
  });
})();
