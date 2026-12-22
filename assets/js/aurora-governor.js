/* aurora-governor.js · BOX-001 (Dec 21 2026). No packages.
   Three copies, kept identical: assets/, ai100x/assets/, aichauffeur assets/.
   1. Adds the ring to every .au card after window load (the glow-ready gate).
   2. Lights ONE card per screen: the .au nearest the middle that is 60% in view.
      A card doing real work always wins.
   3. auState(el, 'work' | 'idle' | 'done') eases the light to 1.6x and back.
   4. Wires real work: audio play/pause/ended, the map card's data-ge-state,
      and the "au:work" / "au:idle" / "au:done" events any widget can fire.
   5. Opens and closes the + pill drawers (.tm-pills), one per band. */
(function () {
  'use strict';
  var d = document, cards = [], seen = new Map(), lit = null, ramps = new WeakMap();
  var FAST = 1.6, STEPS = 8, RAMP_MS = 1200;

  function anims(el) {
    var ring = el.querySelector(':scope > .au-ring');
    return ring && ring.getAnimations ? ring.getAnimations({ subtree: true }) : [];
  }
  function rate(el, to) {
    clearInterval(ramps.get(el));
    var list = anims(el); if (!list.length) return;
    var from = list[0].playbackRate || 1, n = 0;
    ramps.set(el, setInterval(function () {
      n++; var r = from + (to - from) * (n / STEPS);
      anims(el).forEach(function (a) { try { a.updatePlaybackRate(r); } catch (e) {} });
      if (n >= STEPS) clearInterval(ramps.get(el));
    }, RAMP_MS / STEPS));
  }
  function auState(el, state) {
    if (!el || !el.classList || !el.classList.contains('au')) return;
    if (state === 'done') { el.dataset.auState = 'idle'; rate(el, 1); pick(); return; }
    el.dataset.auState = state === 'work' ? 'work' : 'idle';
    pick();
    rate(el, state === 'work' ? FAST : 1);
  }
  window.auState = auState;

  function score(el) {
    var r = el.getBoundingClientRect(), vh = window.innerHeight || 1;
    var vis = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
    var need = Math.min(r.height, vh) * 0.6;
    if (r.height === 0 || vis < need) return -1;
    return 1e6 - Math.abs((r.top + r.height / 2) - vh / 2);
  }
  function pick() {
    var best = null, bestScore = -1;
    cards.forEach(function (el) {
      if (!seen.get(el)) return;
      var s = score(el); if (s < 0) return;
      if (el.dataset.auState === 'work') s += 2e6;
      if (s > bestScore) { bestScore = s; best = el; }
    });
    if (best === lit) return;
    cards.forEach(function (el) { el.dataset.au = el === best ? 'on' : 'off'; });
    lit = best;
    if (best && best.dataset.auState === 'work') {
      requestAnimationFrame(function () { rate(best, FAST); });
    }
  }

  function addRing(el) {
    if (el.querySelector(':scope > .au-ring')) return;
    var s = d.createElement('span');
    s.className = 'au-ring'; s.setAttribute('aria-hidden', 'true');
    s.innerHTML = '<b><i></i></b>';
    el.insertBefore(s, el.firstChild);
  }
  function cardOf(node) { return node && node.closest ? node.closest('.au') : null; }

  function start() {
    cards = Array.prototype.slice.call(d.querySelectorAll('.au'));
    if (!cards.length) return;
    cards.forEach(addRing);
    d.body.classList.add('glow-ready');
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { seen.set(e.target, e.isIntersecting); });
        pick();
      }, { threshold: [0, 0.2, 0.4, 0.6, 0.8, 1] });
      cards.forEach(function (el) { io.observe(el); });
    } else { cards.forEach(function (el) { seen.set(el, true); }); pick(); }

    // real audio: media events do not bubble, so listen in the capture phase
    ['play', 'pause', 'ended'].forEach(function (ev) {
      d.addEventListener(ev, function (e) {
        if (!e.target || e.target.tagName !== 'AUDIO') return;
        var el = cardOf(e.target) || d.querySelector('.au[data-au-audio]');
        auState(el, ev === 'play' ? 'work' : (ev === 'ended' ? 'done' : 'idle'));
      }, true);
    });
    // any widget can say so itself
    ['work', 'idle', 'done'].forEach(function (st) {
      d.addEventListener('au:' + st, function (e) { auState(cardOf(e.target), st); });
    });
    // the map card already reports its state in data-ge-state
    if ('MutationObserver' in window) {
      var mo = new MutationObserver(function (ms) {
        ms.forEach(function (m) {
          var el = cardOf(m.target) || m.target.querySelector && m.target.querySelector('.au');
          var st = m.target.getAttribute('data-ge-state');
          if (!el) return;
          auState(el, st === 'gather' || st === 'lookup' ? 'work' : (st === 'booked' ? 'done' : 'idle'));
        });
      });
      d.querySelectorAll('[data-ge-state]').forEach(function (n) {
        mo.observe(n, { attributes: true, attributeFilter: ['data-ge-state'] });
      });
    }
    // rest when the tab is hidden
    d.addEventListener('visibilitychange', function () {
      cards.forEach(function (el) {
        anims(el).forEach(function (a) { try { d.hidden ? a.pause() : a.play(); } catch (e) {} });
      });
    });
  }

  // + pill drawers: real buttons, drawers in the page from the start, one open per band
  d.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.tm-pills button[aria-controls]') : null;
    if (!b) return;
    var open = b.getAttribute('aria-expanded') === 'true';
    var scope = b.closest('.band') || b.closest('section') || d;
    scope.querySelectorAll('.tm-pills button[aria-controls]').forEach(function (o) {
      var dr = d.getElementById(o.getAttribute('aria-controls'));
      var on = o === b && !open;
      o.setAttribute('aria-expanded', on ? 'true' : 'false');
      if (dr) dr.hidden = !on;
    });
  });
  // a link straight to a drawer (#id) opens it
  function openHash() {
    var id = location.hash.slice(1); if (!id) return;
    var t = d.getElementById(id); if (!t) return;
    var dr = t.classList.contains('tm-drawer') ? t : t.closest('.tm-drawer');
    if (!dr || !dr.hidden) return;
    var b = d.querySelector('.tm-pills button[aria-controls="' + dr.id + '"]');
    if (b) b.click();
  }
  window.addEventListener('hashchange', openHash);
  // print shows every drawer
  window.addEventListener('beforeprint', function () {
    d.querySelectorAll('.tm-drawer[hidden]').forEach(function (n) { n.hidden = false; n.dataset.tmp = '1'; });
  });
  window.addEventListener('afterprint', function () {
    d.querySelectorAll('.tm-drawer[data-tmp]').forEach(function (n) { n.hidden = true; delete n.dataset.tmp; });
  });

  if (d.readyState === 'complete') { start(); openHash(); }
  else window.addEventListener('load', function () { start(); openHash(); });
})();
