/* chirp-moves-2028.js · Dec 28 2026 (Shane, Prompt 4 and Round 2) · Chirp's two short visits lower on the page.
   Three identical copies: assets/js/, ai100x/assets/js/ and the aichauffeur repo assets/js/. Change all three together.
   push-talk-2027.js loads it, and only on a page that carries the dashboard card or the Ask Chirp box.
   1. The dashboard card, once a page view: ears first from behind the card's top edge, then the eyes, a look left and right, and
      "You found me. Now what?" Then Chirp stands up and points one time at "Change my prices & specials". On a phone that button is
      further down, so the point waits until the button is on screen and there is clear room on its top edge.
   2. The Ask Chirp box, once a page view: on tiptoe along the clear part of the box's top edge, one hop and a soft squash, then a point
      at "Push to talk" and "Think you can stump me?" (or "I can do more than bounce.", when the first was said already in this visit).
   The rules both keep:
   - One Chirp moves at a time. The small corner button steps away for the visit (pushTalk.hold).
   - Only when the page has been still for half a second, with no talk, no sound, no typing and no other Chirp move going on.
   - Never on words. The free part of an edge is measured one time, just before the visit. No room, no visit.
   - A line is said once in a visit (AVAPuff.say). Its bubble stands beside Chirp, clear of its ears and hands, and only where it covers
     no word and no button. No clear spot: Chirp makes the move without a line.
   - A tap, a key, a scroll, an open drawer or a turn of the phone ends it at once, and it does not come back on that page view.
   - "Reduce motion" and Pause motion: no visit at all.
   - Only transform and opacity move, by the browser's own animations. This file has no frame loop: chirp-2027.js owns the one there is. */
(function (w, d) {
  'use strict';
  if (w.chirpMoves) return;
  var root = d.documentElement, P = w.pushTalk, on = null, watchers = [], still = 0, done = {};
  if (!P || !P.hold || !w.AVAPuff || !root.animate || !w.IntersectionObserver) { w.chirpMoves = { off: true }; return; }
  var STOP = ['pointerdown', 'touchstart', 'keydown', 'wheel'], EASE = 'cubic-bezier(.3,.7,.3,1)';

  /* words inside a closed drawer: a browser still gives them a place, but nobody sees them */
  function tucked(e) {
    for (var q = e.closest('details:not([open])'), s; q; q = q.parentElement && q.parentElement.closest('details:not([open])')) { s = q.querySelector('summary'); if (!s || !s.contains(e)) return true; }
    return false;
  }
  /* the clear part of an element's top edge: from the end of the nearest words above it to its own right corner. `tall` = how many times its own
     size Chirp reaches over the edge at the top of its bounce: 1.4 on tiptoe (measured), so words up to that height count as in the way */
  function track(edge, size, zone, tall) {
    var e = edge.getBoundingClientRect(), top = e.top - size * (tall || 1.2), from = e.left + 14, to = e.right - 18, walk, n, rg = d.createRange(), rs, i;
    walk = d.createTreeWalker(zone, 4, null);
    while ((n = walk.nextNode())) {
      if (!/\S/.test(n.nodeValue) || edge.contains(n) || !n.parentElement || n.parentElement.closest('.cm') || tucked(n.parentElement)) continue;
      rg.selectNodeContents(n); rs = rg.getClientRects();
      for (i = 0; i < rs.length; i++) if (rs[i].width > 1 && rs[i].bottom > top && rs[i].top < e.top) from = Math.max(from, rs[i].right + 12);
    }
    return { from: from, to: to, y: e.top, room: to - from };
  }
  function shown(el, low) { var r = el.getBoundingClientRect(); return !!r.width && r.top > 70 && r.top < w.innerHeight * (low || .8); }
  /* one visitor on an edge: it stands at x (its left side), and nothing of it shows below the edge */
  function guest(host, x, y, size, brand) {
    if (w.getComputedStyle(host).position === 'static') host.style.position = 'relative';
    var h = host.getBoundingClientRect(), box = d.createElement('span'), run = d.createElement('span'), seat = d.createElement('span');
    box.className = 'cm'; run.className = 'cm-run'; seat.className = 'cm-seat'; box.setAttribute('aria-hidden', 'true');
    box.style.cssText = 'left:' + (x - h.left - host.clientLeft).toFixed(1) + 'px;top:' + (y - h.top - host.clientTop - size).toFixed(1) + 'px;width:' + size + 'px;height:' + size + 'px';
    run.appendChild(seat); box.appendChild(run); host.appendChild(box);
    return { box: box, run: run, seat: seat, size: size, slot: w.AVAPuff.slot(seat, { brand: brand, rank: 2, fit: true, calm: true }) };
  }
  function fin() { end(); clearTimeout(still); still = setTimeout(look, 2600); }   /* it left by itself: a rest, then the next edge, when one is still on screen */
  function begin(g, name) {
    var me = { g: g, name: name, t: [], a: [] };
    on = me; P.hold(true); g.slot.star();
    STOP.forEach(function (n) { w.addEventListener(n, end, { capture: true, passive: true }); });
    w.addEventListener('scroll', end, { passive: true }); w.addEventListener('resize', end); d.addEventListener('toggle', end, true);
    return me;
  }
  function end() {
    var me = on; if (!me) return; on = null;
    STOP.forEach(function (n) { w.removeEventListener(n, end, true); });
    w.removeEventListener('scroll', end); w.removeEventListener('resize', end); d.removeEventListener('toggle', end, true);
    me.t.forEach(clearTimeout); w.AVAPuff.hush();
    var f = me.g.box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: 'forwards' });
    f.onfinish = f.oncancel = function () { me.a.forEach(function (x) { x.cancel(); }); me.g.slot.destroy(); if (me.g.box.parentNode) me.g.box.parentNode.removeChild(me.g.box); P.hold(false); };
  }
  /* the steps of a visit: [at ms, what to do] */
  function play(me, list) { list.forEach(function (x) { me.t.push(setTimeout(function () { if (on === me) x[1](); }, x[0])); }); }
  function move(me, el, from, to, ms, ease) { var a = el.animate([{ transform: from }, { transform: to }], { duration: ms, easing: ease || EASE, fill: 'forwards' }); me.a.push(a); return a; }
  function up(v) { return 'translate3d(0,' + v + '%,0)'; }
  /* the way from Chirp's middle to the button, kept above the edge it stands on */
  function aim(g, el) {
    var a = g.seat.getBoundingClientRect(), b = el.getBoundingClientRect(), x = b.left + b.width / 2 - (a.left + a.width / 2), y = b.top + b.height / 2 - (a.top + a.height / 2), k = Math.max(Math.abs(x), Math.abs(y)) || 1;
    x = x / k; y = -y / k; if (Math.abs(x) < .7) x = x < 0 ? -.7 : .7;
    g.slot.point(x, Math.max(-.5, Math.min(.6, y))).mood('handPoint', 1800);
  }

  /* the line, on the left of where Chirp stands (dx: how far it has walked), its point toward Chirp's cheek */
  function say(me, list, dx, ms) {
    var g = me.g, reach = Math.round(g.size * .42) + 6;   /* the pointing hand reaches 42 percent of a seat past it */
    w.AVAPuff.say(g.box, w.AVAPuff.fresh(list), function (e) { e.setAttribute('data-tail', 'right'); e.style.left = (dx - reach - e.offsetWidth).toFixed(1) + 'px'; e.style.bottom = '7px'; }, ms, P.clear);
  }

  /* 1 · the dashboard card */
  function dash() {
    var sec = d.getElementById('dashboards'), card = sec && sec.querySelector('.ds-card'), door = sec && sec.querySelector('.ds-dr>summary'); if (!card || !door) return;
    var brand = sec.getAttribute('data-brand') || P.brand();
    function size() { return w.innerWidth < 760 ? 40 : 54; }
    add(card, 'dash-peek', function () {
      var s = size(), t = track(card, s, sec.parentNode), near = shown(door, .92), g, me; if (t.room < s * 1.4) return false;
      g = guest(card.parentNode, t.to - s, t.y, s, brand); me = begin(g, 'dash-peek');
      var list = [
        [0, function () { g.slot.mood('earPeek', 900); move(me, g.seat, up(130), up(84), 380); }],                /* ears first */
        [860, function () { g.slot.mood('barPeek', 3700); move(me, g.seat, up(84), up(46), 320); }],              /* then the eyes, a look each way */
        [1250, function () { say(me, ['You found me. Now what?'], 0, 3000); }],
        [4500, function () { move(me, g.seat, up(46), up(130), 260, 'ease-in'); }]                                /* and down */
      ];
      if (near && !done['dash-point']) {
        done['dash-point'] = 1;
        list.push([4850, function () { move(me, g.seat, up(130), up(0), 360); aim(g, door); }], [6750, function () { g.slot.mood('idleBubble'); move(me, g.seat, up(0), up(130), 300, 'ease-in'); }], [7080, fin]);
      } else list.push([4800, fin]);
      play(me, list); return true;
    });
    add(door, 'dash-point', function () {
      if (door.parentNode.open) { done['dash-point'] = 1; return false; }
      var s = size() - (w.innerWidth < 760 ? 4 : 0), t = track(door, s, sec), g, me; if (t.room < s * 1.4) return false;
      g = guest(door.parentNode.parentNode, t.to - s, t.y, s, brand); me = begin(g, 'dash-point');
      play(me, [
        [0, function () { g.slot.mood('earPeek', 500); move(me, g.seat, up(130), up(84), 320); }],
        [480, function () { move(me, g.seat, up(84), up(0), 340); aim(g, door); }],
        [2400, function () { g.slot.mood('idleBubble'); move(me, g.seat, up(0), up(130), 300, 'ease-in'); }], [2740, fin]
      ]);
      return true;
    });
  }

  /* 2 · the Ask Chirp box */
  function ask() {
    var band = d.getElementById('ask-band'), box = band && band.querySelector('.fc'), door = box && box.querySelector('[data-pt-go]'); if (!box || !door) return false;
    add(box, 'ask-walk', function () {
      var s = 0, t, g, me, far, ms; if (![52, 48, 44, 41, 38, 35].some(function (n) { t = track(box, s = n, band, 1.42); return t.room >= n * (w.innerWidth < 760 ? 6 : 4); })) return false;   /* the biggest Chirp that walks clear of the headline */
      far = Math.min(t.room - s, 300); ms = Math.round(far / 66 * 1000);                                        /* 66px a second: a tiptoe */
      g = guest(box.parentNode, t.to - s - far, t.y, s, band.getAttribute('data-brand') || P.brand()); me = begin(g, 'ask-walk');
      play(me, [
        [0, function () { g.slot.mood('earPeek', 700).look(.8, .1); move(me, g.seat, up(130), up(0), 420); }],
        [560, function () { g.slot.face(1).mood('trot', ms + 60); move(me, g.run, 'translate3d(0,0,0)', 'translate3d(' + far.toFixed(1) + 'px,0,0)', ms, 'cubic-bezier(.35,.1,.65,.9)'); }],
        [680 + ms, function () { g.slot.look(null).hop().happy(900); }],                                         /* the hop and the soft squash */
        [1750 + ms, function () { aim(g, door); say(me, ['Think you can stump me?', 'I can do more than bounce.'], far, 3000); }],
        [3600 + ms, function () { aim(g, door); }],
        [5300 + ms, function () { g.slot.mood('idleBubble'); move(me, g.seat, up(0), up(130), 300, 'ease-in'); }], [5640 + ms, fin]
      ]);
      return true;
    });
    return true;
  }

  /* when: the edge is on screen and the page has been still for half a second */
  var io = new IntersectionObserver(function (es) { es.forEach(function (e) { watchers.forEach(function (x) { if (x.el === e.target) x.vis = e.isIntersecting; }); }); soon(); }, { threshold: 0 });
  function add(el, name, go) { watchers.push({ el: el, name: name, go: go, vis: false }); io.observe(el); }
  function soon() { clearTimeout(still); still = setTimeout(look, 520); }
  function look() {
    if (on || !watchers.some(function (x) { return x.vis && !done[x.name]; })) return;
    if (!P.quiet() || (w.__aaHome && w.__aaHome.small && w.__aaHome.small.busy && w.__aaHome.small.busy())) { if (!d.hidden) { clearTimeout(still); still = setTimeout(look, 1500); } return; }
    for (var i = 0; i < watchers.length; i++) {
      var x = watchers[i]; if (!x.vis || done[x.name] || !shown(x.el)) continue;
      if (x.go()) { done[x.name] = 1; return; }
    }
  }
  w.addEventListener('scroll', soon, { passive: true }); w.addEventListener('resize', soon);
  d.addEventListener('visibilitychange', function () { if (d.hidden) end(); else soon(); });
  /* the talk panel opened, or motion was paused: Chirp leaves */
  if (w.MutationObserver) new MutationObserver(function () { if (on && (P.isOpen() || !P.quiet(true))) end(); }).observe(root, { attributes: true, attributeFilter: ['class', 'data-reduce-motion'] });
  dash();
  (function wait(n) { if (!ask() && n) setTimeout(function () { wait(n - 1); }, 600); })(12);   /* the Ask box builds itself a moment after the page */
  w.chirpMoves = { end: end, on: function () { return on ? on.name : ''; }, done: function () { return Object.keys(done); }, look: look };
})(window, document);
