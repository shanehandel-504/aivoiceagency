/* dash-2028.js · Dec 28 2026 · the moving dashboard card on the three homepages and on aichauffeur.ai/dashboard/.
   Three identical copies: assets/js/, ai100x/assets/js/ and the aichauffeur repo assets/js/. Change all three together, then run
   node tools/dash_2028_mount.mjs --aic ../aichauffeur --write : it writes the card into the pages from the words below.
   What it is: one made-up day at one made-up company. It is labeled as an example at the top of the card. No live data, no call,
   nothing sent, nothing saved.
   The math: every number on the card is counted fresh from the list of events so far (count() below). Money goes up only for a
   booked job that has a price, and each booking counts once: the same booking sent twice adds nothing. A message, a transfer, a
   question or a visit with no price adds no money. A canceled booking takes its own first price off again, one time. A booking that
   moves to a new time changes nothing. A new price in the drawer never changes work that is already booked.
   The motion: one timer. It runs only while the card is on screen, the tab is open and the visitor has not pressed Pause. The day
   plays once and stops; Replay starts it again. With "reduce motion" on, the whole day is shown still and only Replay moves it.
   A tap on an event puts a question in the Ask Chirp box. The visitor can change it, and the visitor sends it. */
(function (root) {
  'use strict';
  var STEP = 3200, START = 3;
  /* k: job (booked), asked, message, transfer, cancel, move · usd: the price of a booked job, 0 when it has none · calls: calls
     answered in it · of: the booking a cancel or a move is about */
  var DAYS = {
    ava: {
      title: 'While you were on the job', booked: 'Jobs booked',
      say: 'Your System Dashboard is included \u2014 your control center to see every call, play recordings, read transcripts, and track your live talk-time meter and monthly usage.',
      more: 'Need one screen to run your whole operation? We build custom dashboards around your business \u2014 update daily prices and specials, manage voice lines and schedules, track booked-job value, connect your software, or give your front office, shop, dispatch team, and drivers their own live department or big-screen views.',
      day: [
        { id: 'a1', at: '7:42 AM', k: 'job', usd: 189, calls: 1, t: 'No heat, two kids at home. Booked for 9:00 AM.', q: 'Can you book a no-heat call for me?' },
        { id: 'a2', at: '8:20 AM', k: 'asked', usd: 0, calls: 1, t: 'Asked for a price. Got a clear answer.', q: 'Can you answer price questions for me?' },
        { id: 'a3', at: '10:15 AM', k: 'asked', usd: 0, calls: 3, t: 'Three calls at once. All answered.', q: 'Can you answer many calls at the same time?' },
        { id: 'a4', at: '10:17 AM', k: 'job', usd: 1450, calls: 0, t: 'One was a water heater. Booked for today.', q: 'Can you book a water heater job for me?' },
        { id: 'a5', at: '1:30 PM', k: 'job', usd: 0, calls: 0, t: 'New solar lead. Called back. Visit booked.', q: 'Can you call back my solar leads?' },
        { id: 'a6', at: '4:05 PM', k: 'transfer', usd: 0, calls: 1, t: 'Burst pipe. Live Transfer to your team.', q: 'Can you send an urgent call to my team?' },
        { id: 'a7', at: '9:20 PM', k: 'message', usd: 0, calls: 1, t: 'Office closed. Message taken and sent.', q: 'Can you answer when my office is closed?' }
      ]
    },
    aic: {
      title: 'While your wheels were turning', booked: 'Trips booked',
      say: 'Your System Dashboard is included \u2014 your control center to see every call, play recordings, read transcripts, and track your live talk-time meter and monthly usage.',
      more: 'Need one screen to run your whole operation? We build custom dashboards around your business \u2014 update daily prices and specials, manage voice lines and schedules, track booked-job value, connect your reservation, fleet, and dispatch software, or give your front office, shop, dispatch team, and drivers their own live department or big-screen views.',
      day: [
        { id: 'c1', at: '5:05 AM', k: 'job', usd: 165, calls: 1, t: 'Airport ride in an SUV. Booked.', q: 'Can you book an airport ride for me?' },
        { id: 'c2', at: '7:30 AM', k: 'asked', usd: 0, calls: 1, t: 'Asked for an hourly rate. Quoted from your rates.', q: 'Can you quote my hourly rates?' },
        { id: 'c3', at: '9:15 AM', k: 'asked', usd: 0, calls: 2, t: 'Two riders called at once. Both answered.', q: 'Can you answer many calls at the same time?' },
        { id: 'c4', at: '11:40 AM', k: 'message', usd: 0, calls: 1, t: 'Freight pickup, two stops. Sent to dispatch.', q: 'Can you take freight and delivery calls?' },
        { id: 'c5', at: '3:10 PM', k: 'job', usd: 1375, calls: 1, t: 'Wedding shuttle, five hours. Booked.', q: 'Can you book a wedding shuttle for me?' },
        { id: 'c6', at: '6:25 PM', k: 'message', usd: 0, calls: 1, t: 'Rider left a bag. Message taken and sent.', q: 'Can you take a message from a rider?' },
        { id: 'c7', at: '11:55 PM', k: 'transfer', usd: 0, calls: 1, t: 'Tow call. Live Transfer to your on-call team.', q: 'Can you cover nights and weekends for me?' }
      ]
    },
    ai100x: {
      title: 'While all your locations were busy', booked: 'Visits booked',
      say: 'Your System Dashboard is included \u2014 your control center to see every call, play recordings, read transcripts, and track your live talk-time meter and monthly usage.',
      more: 'Need one screen to run your whole operation? We build custom dashboards around your business \u2014 update daily prices and specials, manage voice lines and schedules, track booked-job value, connect your software, or give your front office, shop, dispatch team, and drivers their own live department or big-screen views.',
      day: [
        { id: 'x1', at: '8:30 AM', k: 'asked', usd: 0, calls: 12, t: 'Twelve calls, six locations. All answered.', q: 'Can you answer every location at once?' },
        { id: 'x2', at: '9:10 AM', k: 'job', usd: 149, calls: 1, t: 'Tune-up at the west office. Booked.', q: 'Can you book visits for each location?' },
        { id: 'x3', at: '10:05 AM', k: 'asked', usd: 0, calls: 1, t: 'Asked for a price. Got a clear answer.', q: 'Can you answer price questions for me?' },
        { id: 'x4', at: '12:40 PM', k: 'job', usd: 320, calls: 1, t: 'North office full. Next closest one booked.', q: 'Can you share openings between my branches?' },
        { id: 'x5', at: '2:15 PM', k: 'job', usd: 0, calls: 0, t: 'New ad lead. Called back. Visit booked.', q: 'Can you call back my ad leads?' },
        { id: 'x6', at: '4:30 PM', k: 'transfer', usd: 0, calls: 1, t: 'Upset customer. Live Transfer to a manager.', q: 'Can you send an upset customer to a manager?' },
        { id: 'x7', at: '6:45 PM', k: 'message', usd: 0, calls: 4, msgs: 4, t: 'Four messages. Each manager got theirs.', q: 'Can you send messages to the right manager?' }
      ]
    }
  };
  /* the change-prices drawer. The rate is an example amount for one kind of work, never our own price */
  var SHOP = {
    ava: { rate: 'Tune-up price', usd: 129, low: 79, high: 199, by: 10, off: 'Weekend special: $20 off a tune-up', open: 'This week' },
    aic: { rate: 'SUV price an hour', usd: 115, low: 75, high: 175, by: 5, off: 'Weekend special: one free charter hour', open: 'Saturday cars' },
    ai100x: { rate: 'Tune-up price, every location', usd: 149, low: 99, high: 219, by: 10, off: 'Weekend special: $20 off a tune-up', open: 'North office' }
  };
  /* one spoken sentence, made from the three settings */
  function line(brand, s) {
    var usd = '$' + s.usd;
    if (brand === 'aic') return 'An SUV is ' + usd + ' an hour' + (s.off ? ', with one free extra hour on weekend charters' : '') + (s.open ? ', and we have cars open Saturday.' : ', and Saturday is sold out, so I can take your name for the next open car.');
    if (brand === 'ai100x') return 'A tune-up is ' + usd + ' at every location' + (s.off ? ', with $20 off this weekend' : '') + (s.open ? ', and our north office has open spots.' : ', and our north office is full, so I can book you at the next closest one.');
    return 'A tune-up is ' + usd + (s.off ? ', with $20 off this weekend' : '') + (s.open ? ', and we have open spots this week.' : ', and this week is full, so I can take your name for the next opening.');
  }
  /* the only place the numbers are made: from the first n events, each booking counted once */
  function count(day, n) {
    var o = { money: 0, calls: 0, booked: 0, messages: 0 }, seen = {}, live = {}, i, e;
    for (i = 0; i < n && i < day.length; i++) {
      e = day[i]; if (seen[e.id]) continue; seen[e.id] = 1;
      o.calls += e.calls || 0;
      if (e.k === 'job') { live[e.id] = e.usd > 0 ? e.usd : 0; o.booked += 1; o.money += live[e.id]; }
      if (e.k === 'cancel' && live[e.of] !== undefined) { o.booked -= 1; o.money -= live[e.of]; delete live[e.of]; }
      if (e.k === 'message') o.messages += e.msgs || 1;
    }
    return o;
  }
  function usd(n) { return '$' + String(n).replace(/\B(?=(\d{3})+$)/g, ','); }
  function tag(e) { return e.k === 'job' ? (e.usd > 0 ? '+' + usd(e.usd) : 'Booked') : e.k === 'message' ? 'Message' : e.k === 'transfer' ? 'Live Transfer' : e.k === 'cancel' ? 'Canceled' : e.k === 'move' ? 'Moved' : 'Answered'; }
  /* where the event sits on the line from 5 AM to midnight, in percent */
  function spot(e) { var m = /^(\d+):(\d+) ([AP])M$/.exec(e.at), h = (+m[1] % 12) + (m[3] === 'P' ? 12 : 0) + m[2] / 60; return Math.round((h - 5) / 19 * 1000) / 10; }
  var API = { DAYS: DAYS, SHOP: SHOP, STEP: STEP, START: START, line: line, count: count, usd: usd, tag: tag, spot: spot };
  if (typeof module === 'object' && module.exports) { module.exports = API; return; }

  var w = root, d = w.document, mq = w.matchMedia('(prefers-reduced-motion: reduce)');
  function still() { return mq.matches || d.documentElement.classList.contains('lw-still') || d.documentElement.hasAttribute('data-reduce-motion'); }
  function mount(box) {
    if (box.__ds) return; box.__ds = 1;
    var brand = box.getAttribute('data-brand'), D = DAYS[brand], S = SHOP[brand]; if (!D) return;
    var day = D.day, n = day.length, timer = 0, play = !still(), on = false, held = false, shown = [];
    var $ = function (s) { return box.querySelector(s); }, card = $('.ds-card'), btn = $('.ds-play');
    var out = { money: $('[data-ds=money]'), calls: $('[data-ds=calls]'), booked: $('[data-ds=booked]'), messages: $('[data-ds=messages]') };
    var rows = Array.prototype.slice.call(box.querySelectorAll('.ds-ev')), dots = box.querySelectorAll('.ds-day i');

    function slide(el, from, ms) { if (el && el.animate && !still()) el.animate([from, { opacity: 1, transform: 'none' }], { duration: ms, easing: 'cubic-bezier(.2,.7,.3,1)' }); }
    function paint(fresh) {
      var c = count(day, n), i, e, r, was = out.money.textContent;
      out.money.textContent = usd(c.money); out.calls.textContent = c.calls; out.booked.textContent = c.booked; out.messages.textContent = c.messages;
      for (i = 0; i < dots.length; i++) dots[i].classList.toggle('is-in', i < n);
      for (i = 0; i < rows.length; i++) {
        e = day[n - 1 - i]; r = rows[i]; r.hidden = !e; if (!e) continue;
        r.querySelector('.ds-at').textContent = e.at; r.querySelector('.ds-tag').textContent = tag(e); r.querySelector('.ds-t').textContent = e.t;
        r.setAttribute('data-q', e.q);
      }
      if (!fresh) return;
      if (out.money.textContent !== was) slide(out.money, { opacity: .2, transform: 'translateY(8px)' }, 420);
      slide(rows[0], { opacity: 0, transform: 'translateY(-14px)' }, 360);
      for (i = 1; i < rows.length; i++) slide(rows[i], { opacity: 1, transform: 'translateY(-' + (rows[i].__h || 0) + 'px)' }, 360);
    }
    function face() { btn.textContent = play ? 'Pause' : 'Replay'; }
    /* one timer. It is never set while one is waiting, so the day can not run faster */
    function run() {
      if (timer || !play || !on || held || d.hidden) return;
      timer = setTimeout(function () { timer = 0; if (n < day.length) { n += 1; paint(true); } if (n < day.length) run(); else { play = false; face(); } }, STEP);
    }
    function stop() { clearTimeout(timer); timer = 0; }
    if (play) { n = START; paint(); }
    face(); btn.hidden = false;
    btn.addEventListener('click', function () {
      stop();
      if (play) { play = false; face(); return; }
      n = START; play = true; paint(); face(); run();
    });
    if (w.ResizeObserver) new w.ResizeObserver(function () { rows.forEach(function (r) { r.__h = r.offsetHeight; }); }).observe(card);   /* the row height, read when the card changes size, never while it moves */
    if (w.IntersectionObserver) new w.IntersectionObserver(function (es) { on = es[es.length - 1].isIntersecting; if (on) run(); else stop(); }, { threshold: .35 }).observe(card); else on = true;
    d.addEventListener('visibilitychange', function () { if (d.hidden) stop(); else run(); });
    /* "reduce motion" on the device, or Pause motion in the footer, also when a saved pause comes back after this card is made: the
       day stops and shows whole. Only a change to still does this, so Replay works for a visitor who asks for it. */
    var was = still();
    function rest() { var s = still(); if (s === was) return; was = s; if (s) { stop(); play = false; n = day.length; paint(); face(); } }
    (mq.addEventListener ? mq.addEventListener.bind(mq, 'change') : mq.addListener.bind(mq))(rest);
    if (w.MutationObserver) new w.MutationObserver(rest).observe(d.documentElement, { attributes: true, attributeFilter: ['class', 'data-reduce-motion'] });
    /* a row under the pointer or the keyboard stays where it is */
    var list = $('.ds-list');
    function hold(v) { held = v; if (v) stop(); else run(); }
    list.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') hold(true); }); list.addEventListener('pointerleave', function () { hold(false); });
    list.addEventListener('focusin', function () { hold(true); }); list.addEventListener('focusout', function () { hold(false); });
    list.addEventListener('pointerdown', function (e) { var r = e.target.closest && e.target.closest('.ds-ev'); shown = r ? [r, r.getAttribute('data-q')] : []; });
    list.addEventListener('click', function (e) {
      var r = e.target.closest && e.target.closest('.ds-ev'), q; if (!r) return;
      q = shown[0] === r ? shown[1] : r.getAttribute('data-q'); shown = [];
      if (w.avaSession && w.avaSession.ask && w.avaSession.ask(q, 'dashboard')) return;
      var ask = d.getElementById('ask-band'); if (ask) ask.scrollIntoView({ block: 'start', behavior: still() ? 'auto' : 'smooth' });
    });

    /* ---------- change my prices & specials ---------- */
    var dr = $('.ds-dr'); if (!dr) return;
    var set = { usd: S.usd, off: false, open: true }, rate = dr.querySelector('[data-ds=rate]'), says = dr.querySelector('[data-ds=says]'), offB = dr.querySelector('[data-ds-off]'), openB = dr.querySelectorAll('[data-ds-open]'), by = dr.querySelectorAll('[data-ds-by]');
    function show() {
      rate.textContent = '$' + set.usd; says.textContent = '\u201C' + line(brand, set) + '\u201D';
      offB.setAttribute('aria-pressed', String(set.off)); offB.querySelector('b').textContent = set.off ? 'On' : 'Off';
      openB.forEach(function (b) { b.setAttribute('aria-pressed', String((b.getAttribute('data-ds-open') === '1') === set.open)); });
      by.forEach(function (b) { b.disabled = b.getAttribute('data-ds-by') === '1' ? set.usd >= S.high : set.usd <= S.low; });
    }
    dr.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-ds-by')) set.usd = Math.min(S.high, Math.max(S.low, set.usd + S.by * b.getAttribute('data-ds-by')));
      else if (b === offB) set.off = !set.off;
      else if (b.hasAttribute('data-ds-open')) set.open = b.getAttribute('data-ds-open') === '1';
      else if (b.hasAttribute('data-ds-reset')) set = { usd: S.usd, off: false, open: true };
      else return;
      show();
    });
    dr.addEventListener('toggle', function () { if (dr.open) setTimeout(function () { if (w.pushTalk && w.pushTalk.point) w.pushTalk.point('prices', dr); }, 700); });
    show();
  }
  function boot() { Array.prototype.forEach.call(d.querySelectorAll('[data-dash]'), mount); }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', boot); else boot();
})(typeof window === 'undefined' ? this : window);
