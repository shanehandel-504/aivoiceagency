/* AI100X preview · flow.js · "See it work": three simple flows that light up step by step,
   the "works with" icon row, and the Chat with us / Talk to us live buttons.
   Everything here is a scripted example. Nothing calls, texts, books or saves anything. */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  /* Plain line icons, drawn here. No brand logos. */
  var P = {
    phone: '<path d="M5 4h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    wave: '<path d="M3 12h2M7 8v8M11 5v14M15 8v8M19 11v2"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    crm: '<circle cx="9" cy="9" r="3.2"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0M15 6h6M15 10h6M17 14h4"/>',
    text: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>',
    form: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h4"/>',
    transfer: '<path d="M4 9h13l-3-3M20 15H7l3 3"/>',
    note: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h7M9 16h5"/>',
    save: '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v5h7V3M8 21v-6h8v6"/>',
    ads: '<path d="M4 10v4l11 5V5L4 10z"/><path d="M15 9a3 3 0 0 1 0 6M7 14l1.5 5"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>',
    book: '<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 9h18M8 13h3M8 17h3M14 13h3"/>'
  };
  var icon = function (k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + P[k] + '</svg>'; };
  var wave = '<span class="wave on" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>';
  var line = function (who, t) { return '<p class="fl"><b>' + who + '</b>' + esc(t) + '</p>'; };

  /* Each step: icon, short title, one plain sentence, and what the screen shows. */
  var FLOWS = {
    call: [
      ['phone', 'A call comes in', 'A customer calls your business line.', '<div class="fs-k">' + icon('phone') + 'Incoming call</div><div class="fs-big">(555) 010-0144</div><div class="fs-sub">Your business line</div>'],
      ['wave', 'The AI answers', 'In your company name. It asks what they need.', '<div class="fs-k">' + wave + 'Talking</div>' + line('Caller', 'Hi, I need someone out this week.') + line('AI', 'I can help with that. What is going on, and what is the address?')],
      ['cal', 'It books the calendar', 'The visit goes right on your calendar.', '<div class="fs-k">' + icon('cal') + 'Your calendar</div><div class="fs-card"><span class="dot g"></span><div><b>Tuesday, 9:00 AM</b><span>Estimate · Jordan P.</span></div></div>'],
      ['crm', 'It saves to your CRM', 'Name, number and notes, saved for your team.', '<div class="fs-k">' + icon('crm') + 'Your CRM</div><div class="fs-card"><div><b>Jordan P.</b><span>(555) 010-0144 · Wants an estimate this week</span></div></div><div class="fs-tags"><span>New lead</span><span>Booked</span></div>'],
      ['text', 'It texts the details', 'The customer gets the time. You get a summary.', '<div class="fs-k">' + icon('text') + 'Text sent</div><div class="fs-sms">You are booked for Tuesday at 9:00 AM. Reply here to change it.</div>']
    ],
    lead: [
      ['form', 'A form is filled out', 'Someone asks for a call on your website or ad.', '<div class="fs-k">' + icon('form') + 'Your website form</div><div class="fs-form"><span>Name<b>Sam R.</b></span><span>Phone<b>(555) 010-0178</b></span><span class="yes">' + icon('text') + 'Yes, call me about a quote</span></div>'],
      ['phone', 'The AI calls them back', 'Because they asked for a call.', '<div class="fs-k">' + icon('phone') + 'Calling Sam R.</div><div class="fs-ring"><i></i><i></i>' + icon('phone') + '</div>'],
      ['wave', 'It talks it through', 'It asks your qualifying questions.', '<div class="fs-k">' + wave + 'Talking</div>' + line('AI', 'Hi Sam, you asked for a call about a quote. Is now a good time?') + line('Lead', 'Yes, perfect timing.')],
      ['transfer', 'Live transfer to your team', 'Hot leads go straight to a person, with a quick note first.', '<div class="fs-k">' + icon('transfer') + 'Live transfer</div><div class="fs-card"><span class="dot g"></span><div><b>Sam R. · ready to talk</b><span>Wants a quote this week</span></div></div>'],
      ['crm', 'Logged in your CRM', 'Every call and every answer, saved.', '<div class="fs-k">' + icon('crm') + 'Your CRM</div><div class="fs-card"><div><b>Sam R.</b><span>Asked for a call · Talked · Sent to sales</span></div></div><div class="fs-tags"><span>Web lead</span><span>Hot</span></div>']
    ],
    notes: [
      ['note', 'Open your notes', 'Prices, hours, specials. Any business, plain words.', '<div class="fs-k">' + icon('note') + 'Your notes page</div><div class="fs-doc"><b>Holiday prices</b><span>Dec 24 to 26: <s>$95</s> <em>$120</em> an hour</span><span>Closed Dec 25 after 2 PM</span></div>'],
      ['save', 'Change it and save', 'No code, no tech person. Change it as often as you like.', '<div class="fs-k">' + icon('save') + 'Saved</div><div class="fs-card"><span class="dot g"></span><div><b>Holiday prices updated</b><span>Just now</span></div></div>'],
      ['wave', 'The AI uses the new prices', 'On the next call, it quotes what you saved.', '<div class="fs-k">' + wave + 'Talking</div>' + line('Caller', 'What do you charge on the 24th?') + line('AI', 'Holiday pricing is $120 an hour. Want me to book a time?')]
    ]
  };

  var steps = $('#flow-steps'), screen = $('#flow-screen'), timer = null, cur = 'call';
  function show(key) {
    cur = key; clearTimeout(timer);
    $$('.ft').forEach(function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-flow') === key)); });
    var F = FLOWS[key];
    steps.innerHTML = F.map(function (s, i) { return '<li class="fstep" data-i="' + i + '"><span class="fic">' + icon(s[0]) + '</span><span><b>' + esc(s[1]) + '</b><span>' + esc(s[2]) + '</span></span></li>'; }).join('');
    var i = 0;
    (function next() {
      var li = steps.children[i]; if (!li) return;
      $$('.fstep.now').forEach(function (x) { x.classList.remove('now'); x.classList.add('done'); });
      li.classList.add('now');
      screen.classList.remove('in'); void screen.offsetWidth;
      screen.innerHTML = F[i][3]; screen.classList.add('in');
      i++;
      if (i < F.length) timer = setTimeout(next, RM ? 1800 : 2200);
      else timer = setTimeout(function () { li.classList.remove('now'); li.classList.add('done'); }, 1800);
    })();
  }
  if (steps && screen) {
    document.addEventListener('click', function (e) {
      var t = e.target.closest('.ft'); if (t) show(t.getAttribute('data-flow'));
      var st = e.target.closest('.fstep');
      if (st) { clearTimeout(timer); var i = +st.getAttribute('data-i'); $$('.fstep').forEach(function (x, j) { x.classList.toggle('done', j < i); x.classList.toggle('now', j === i); }); screen.innerHTML = FLOWS[cur][i][3]; }
    });
    var started = false;
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { if (es[0].isIntersecting && !started) { started = true; show('call'); } }, { threshold: .3 }).observe(steps);
    else show('call');
  }

  /* Works with what you already use: generic icons, no brand logos. */
  var W = [['phone', 'Phones'], ['form', 'Web forms'], ['ads', 'Ads'], ['text', 'Texts'], ['cal', 'Calendar'], ['book', 'Booking software'], ['mail', 'Email'], ['crm', 'CRM'], ['note', 'Your notes']];
  var wl = $('#works-list');
  if (wl) wl.innerHTML = W.map(function (w) { return '<li>' + icon(w[0]) + esc(w[1]) + '</li>'; }).join('');

  /* Talk to us live: Retell's website widget, voice mode, on a COPY of the v5 agent (never the 8930 agent).
     Both values stay empty until that copy and a public key locked to our domains exist. The public key is
     made to sit in a web page; the secret Retell key never does. */
  var RETELL = { publicKey: '', agentId: '' };
  var retellLoaded = false;
  function loadRetell() {
    if (retellLoaded) return; retellLoaded = true;
    var sc = document.createElement('script');
    sc.id = 'retell-widget'; sc.src = 'https://dashboard.retellai.com/retell-widget-v2.js'; sc.type = 'module';
    sc.setAttribute('data-voice-public-key', RETELL.publicKey);
    sc.setAttribute('data-voice-agent-id', RETELL.agentId);
    sc.setAttribute('data-title', 'Talk to us live');
    sc.setAttribute('data-fab-text', 'Talk to us live');
    document.body.appendChild(sc);
  }

  /* Chat with us: opens the bottom chat. */
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-chat]')) {
      document.body.classList.add('dock-open');
      var i = $('#ask-dock'); if (i) setTimeout(function () { i.focus(); }, 60);
      return;
    }
    /* Talk to us live: switched off in this preview. Wiring is Retell's website widget on a copy agent, with Shane's yes. */
    var tk = e.target.closest('[data-talk]');
    if (tk && RETELL.publicKey && RETELL.agentId) { loadRetell(); tk.classList.add('on'); return; }
    if (tk) {
      tk.classList.add('on'); tk.querySelector('.talk-l').textContent = 'Live talk is coming soon';
      var n = $('.talk-note'); if (n) n.hidden = false;
    }
  });
})();
