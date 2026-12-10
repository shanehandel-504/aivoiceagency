/* AI100X preview · callflow.js · "Watch one call": the drawn call flow.
   Every step sits on the page from the start, dimmed. Steps light up in order, a line fills down
   the rail, and the thinking step ticks through its checks. Plays once when it scrolls into view.
   Every example is made up. Nothing here calls, texts, books or saves anything. DRAFT words. */
(function () {
  'use strict';
  var root = document.getElementById('cf'); if (!root) return;
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var P = {
    phone: '<path d="M5 4h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    wave: '<path d="M3 12h2M7 8v8M11 5v14M15 8v8M19 11v2"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    text: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>',
    form: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h4"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    person: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    team: '<circle cx="8" cy="9" r="3"/><circle cx="16.5" cy="9.5" r="2.5"/><path d="M3 19a5 5 0 0 1 10 0M13.5 19a4 4 0 0 1 7.5-1.5"/>',
    ear: '<path d="M7 9a5 5 0 0 1 10 0c0 3-3 4-3 7a3 3 0 0 1-6 0"/><path d="M10 9a2 2 0 0 1 4 0"/>',
    think: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
    done: '<path d="m5 12.5 4.5 4.5L19 7.5"/>'
  };
  var icon = function (k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + P[k] + '</svg>'; };
  var ai = function (t) { return '<p class="say ai"><b>AI</b>' + esc(t) + '</p>'; };
  var who = function (n, t) { return '<p class="say me"><b>' + esc(n) + '</b>' + esc(t) + '</p>'; };
  var card = function (k, big, small) { return '<div class="ex-card"><span class="ex-card-k">' + esc(k) + '</span><b>' + esc(big) + '</b>' + (small ? '<span>' + esc(small) + '</span>' : '') + '</div>'; };
  var sms = function (t) { return '<p class="ex-sms">' + esc(t) + '</p>'; };
  var think = function (rows) { return '<ul class="cf-think">' + rows.map(function (r) { return '<li><span class="tk"></span><span><b>' + esc(r[0]) + '</b> ' + esc(r[1]) + '</span></li>'; }).join('') + '</ul>'; };

  /* step: [icon, label, caption, body, mode shown on the disc, word shown under the disc] */
  var FLOWS = {
    call: { name: 'Incoming call', steps: [
      ['phone', 'Rings', 'Your phone rings. It picks up.', ai('Thanks for calling. How can I help?'), 'ring', 'Answering'],
      ['ear', 'Listens', 'The caller says what they need.', who('Caller', 'I need a quote this week.'), 'hear', 'Listening'],
      ['think', 'Thinks', 'It checks your rules before it talks.', think([['What they need:', 'a quote'], ['Your rule:', 'quotes get a visit'], ['Open times:', 'Tuesday 10, Wednesday 3']]), 'think', 'Thinking'],
      ['wave', 'Talks', 'It offers the open times.', ai('I have Tuesday at 10 or Wednesday at 3. Which works?') + who('Caller', 'Tuesday at 10.'), 'talk', 'Talking'],
      ['cal', 'Books', 'The time goes on your calendar.', card('Calendar', 'Tuesday, 10 AM', 'Quote · notes saved'), 'think', 'Booking'],
      ['text', 'Tells you', 'You get a text with the details.', sms('New booking. Quote, Tuesday at 10 AM.'), 'done', 'Booked']
    ] },
    lead: { name: 'New lead', steps: [
      ['form', 'Lead comes in', 'A new lead fills out your form.', card('Web form', 'Sam', 'Wants a quote') + '<p class="ex-yes">' + icon('check') + 'Yes, you can call me.</p>', 'ring', 'New lead'],
      ['think', 'Thinks', 'It checks the rules before it dials.', think([['Permission:', 'on file'], ['Do-not-call lists:', 'clear'], ['Local time:', 'inside calling hours']]), 'think', 'Checking'],
      ['wave', 'Calls', 'It calls Sam.', ai('Hi Sam, you asked about a quote. Thursday at 2 is open. Want it?') + who('Sam', 'Yes, Thursday works.'), 'talk', 'Talking'],
      ['cal', 'Books', 'The time goes on your calendar.', card('Calendar', 'Thursday, 2 PM', 'Quote · Sam'), 'think', 'Booking'],
      ['text', 'Tells them', 'Sam gets a text.', sms('Your time is Thursday at 2.'), 'done', 'Booked']
    ] },
    pass: { name: 'Pass to your team', steps: [
      ['ear', 'Listens', 'Dana wants a quote this week.', who('Dana', 'I need a quote, this week if you can.'), 'hear', 'Listening'],
      ['think', 'Thinks', 'It checks your rules.', think([['Ready to talk:', 'yes'], ['Your rule:', 'ready callers go to a person'], ['Who is free:', 'your closer']]), 'think', 'Thinking'],
      ['wave', 'Talks', 'It offers a person.', ai('Want me to get someone from the team?') + who('Dana', 'Yes, please.'), 'talk', 'Talking'],
      ['team', 'Calls your team', 'Your closer hears a quick private note first.', '<div class="ex-whisper"><span class="ex-card-k">Private note · only your closer hears it</span>Dana. Wants a quote. Wants it this week.</div>', 'ring', 'Calling your team'],
      ['person', 'Hands off', 'Dana joins the call. Your closer gets the notes by text.', sms('Dana · wants a quote · this week.'), 'done', 'Handed off']
    ] }
  };
  var FIT = { lead: 'Call my new leads', call: 'Answer my calls', pass: 'Pass calls to my team' };

  var rail = $('#cf-rail'), disc = $('#cf-disc-ic'), state = $('#cf-state'), meta = $('#cf-meta'), dots = $('#cf-dots'), playBtn = $('[data-cf-play]');
  var cur = 'call', timers = [], played = false, clock = 0, t0 = 0;
  var later = function (fn, ms) { timers.push(setTimeout(fn, ms)); };
  function stop() { timers.forEach(clearTimeout); timers = []; clearInterval(clock); }

  function build() {
    var F = FLOWS[cur];
    $$('.ext').forEach(function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-ex') === cur)); });
    rail.innerHTML = F.steps.map(function (s) {
      return '<li class="cf-step"><span class="cf-ic">' + icon(s[0]) + '</span><div><p class="cf-k">' + esc(s[1]) + '</p><p class="cf-cap">' + esc(s[2]) + '</p><div class="cf-body">' + s[3] + '</div></div></li>';
    }).join('');
    dots.innerHTML = F.steps.map(function () { return '<i></i>'; }).join('');
    rest();
  }
  function rest() {
    root.setAttribute('data-mode', 'idle');
    disc.innerHTML = icon('phone'); state.textContent = FLOWS[cur].name; meta.textContent = 'Example call';
    if (playBtn) playBtn.textContent = played ? 'Replay' : 'Play the call';
  }
  function light(i, fin) {
    var F = FLOWS[cur], steps = $$('.cf-step'), s = F.steps[i], el = steps[i];
    steps.forEach(function (x, k) { x.classList.toggle('now', k === i && !fin); if (k < i) x.classList.add('past'); });
    el.classList.add('on');
    if (!fin) { var r = el.getBoundingClientRect(), rr = root.getBoundingClientRect(); if (rr.top < innerHeight && rr.bottom > 0 && r.bottom > innerHeight - 24) window.scrollBy({ top: r.bottom - innerHeight + 96, behavior: 'smooth' }); }
    $$('#cf-dots i').forEach(function (d, k) { d.classList.toggle('on', k <= i); });
    root.setAttribute('data-mode', s[4]);
    disc.innerHTML = icon(s[4] === 'done' ? 'done' : s[0]);
    state.textContent = s[5];
    var rows = Array.prototype.slice.call(el.querySelectorAll('.cf-think li'));
    rows.forEach(function (r, k) {
      if (fin) { r.classList.add('ok'); return; }
      later(function () { r.classList.add('go'); }, k * 520);
      later(function () { r.classList.remove('go'); r.classList.add('ok'); }, k * 520 + 460);
    });
    return rows.length ? rows.length * 520 + 700 : 1700;
  }
  function showAll() {
    stop(); build();
    FLOWS[cur].steps.forEach(function (_, i) { light(i, true); });
    $$('.cf-step').forEach(function (x) { x.classList.add('past'); });
    meta.textContent = 'Example call';
  }
  function play() {
    stop(); build(); played = true;
    if (playBtn) playBtn.textContent = 'Replay';
    if (RM) { showAll(); return; }
    t0 = Date.now();
    clock = setInterval(function () { var s = Math.floor((Date.now() - t0) / 1000); meta.textContent = 'Example call · 0:' + (s < 10 ? '0' : '') + s; }, 250);
    var i = 0, n = FLOWS[cur].steps.length;
    (function next() {
      var hold = light(i, false);
      i++;
      if (i < n) later(next, hold);
      else later(function () { clearInterval(clock); $$('.cf-step').forEach(function (x) { x.classList.remove('now'); }); }, 600);
    })();
  }
  function pick(k, go) { cur = FLOWS[k] ? k : 'call'; if (go) play(); else { stop(); build(); } }

  build();
  if (RM) showAll();
  else if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting && !played) { play(); io.disconnect(); } }, { threshold: 0.9 });
    io.observe(document.querySelector('.cf-orb'));
  }
  window.AI100X_FLOW = { pick: pick, play: play, fit: function () { return FIT[cur]; } };
  document.addEventListener('click', function (e) {
    var t = e.target.closest('.ext'); if (t) { pick(t.getAttribute('data-ex'), true); return; }
    if (e.target.closest('[data-cf-play]')) { play(); return; }
  });
})();
