/* brand-orb.js v2 · 3D conic-sheen brand orb in the hero LIVE 24/7 badge (canvas 2D, no libraries). AVA vermilion wave, AIC forged gold compass, AI100X cobalt switchboard. Speeds up while call audio plays; static under reduced motion. */
(function () {
  var B = { ava: { c: '#E63926', m: ['#F4F5F7', '#A9AEB8', '#4B505A'], k: 'wave' },
            aic: { c: '#C9933B', m: ['#5A5650', '#22201C', '#0A0A0B'], k: 'compass' },
            ai100x: { c: '#0052FF', m: ['#FFFFFF', '#C7CCD6', '#5D6472'], k: 'hubs' } };
  var brand = document.documentElement.getAttribute('data-brand') || 'ava';
  var S = B[brand] || B.ava;
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function tagViolet() {
    [].forEach.call(document.querySelectorAll('.nine > div, .nine > li'), function (d) {
      if (/brain|remembers|repeat caller|crm|memory/i.test(d.textContent)) d.classList.add('sg-vi');
    });
    [].forEach.call(document.querySelectorAll('.ml-chip'), function (c) {
      if (/brain/i.test(c.textContent)) c.classList.add('sg-vic');
    });
  }

  function playing() {
    if (document.querySelector('.call[aria-pressed="true"], [data-src][aria-pressed="true"]')) return true;
    var m = document.querySelectorAll('audio, video'), i;
    for (i = 0; i < m.length; i++) if (!m[i].paused && !m[i].muted && m[i].closest && m[i].closest('#hear, .calls, .split')) return true;
    return false;
  }

  function orb(host, px, bk) {
    var Sx = B[bk] || S, bx = B[bk] ? bk : brand;
    px = px || 28; var badge = host.closest ? host.closest('.tb') : null;
    var cv = document.createElement('canvas');
    cv.className = 'sg-orb'; cv.setAttribute('aria-hidden', 'true');
    host.appendChild(cv);
    var r = Math.min(window.devicePixelRatio || 1, 3), W = px * r;
    cv.width = W; cv.height = W;
    var g = cv.getContext('2d'); if (!g) return;
    var cx = W / 2, R = W / 2 - r * 1.5, a = 0, amp = 0, live = true, last = 0;

    function draw(t) {
      var on = playing();
      amp += ((on ? 1 : 0) - amp) * 0.12;
      if (badge) badge.classList.toggle('tb-on', amp > 0.5);
      a += (0.004 + amp * 0.035);
      var breathe = still ? 0 : Math.sin(t / 900) * 0.03 + amp * Math.abs(Math.sin(t / 110)) * 0.06;
      var rr = R * (0.94 + breathe);
      g.clearRect(0, 0, W, W);
      // brushed metal body
      var body = g.createRadialGradient(cx - rr * 0.35, cx - rr * 0.4, rr * 0.1, cx, cx, rr);
      body.addColorStop(0, Sx.m[0]); body.addColorStop(0.55, Sx.m[1]); body.addColorStop(1, Sx.m[2]);
      g.beginPath(); g.arc(cx, cx, rr, 0, 6.2832); g.fillStyle = body; g.fill();
      // conic brand sheen
      g.save(); g.beginPath(); g.arc(cx, cx, rr, 0, 6.2832); g.clip();
      if (g.createConicGradient) {
        var cg = g.createConicGradient(a, cx, cx);
        cg.addColorStop(0, Sx.c); cg.addColorStop(0.18, 'rgba(255,255,255,0.75)'); cg.addColorStop(0.32, 'rgba(0,0,0,0)');
        cg.addColorStop(0.55, Sx.c); cg.addColorStop(0.72, 'rgba(0,0,0,0)'); cg.addColorStop(0.86, 'rgba(255,255,255,0.35)'); cg.addColorStop(1, Sx.c);
        g.globalAlpha = 0.62 + amp * 0.3; g.fillStyle = cg; g.fillRect(0, 0, W, W);
      } else {
        g.globalAlpha = 0.5; g.fillStyle = Sx.c; g.fillRect(0, cx + Math.sin(a) * rr * 0.4, W, rr * 0.5);
      }
      g.globalAlpha = 1;
      // emblem
      g.strokeStyle = bx === 'aic' ? '#F2D9A6' : '#FFFFFF'; g.fillStyle = g.strokeStyle; g.lineWidth = 1.2 * r; g.lineCap = 'round';
      if (Sx.k === 'wave') {
        g.beginPath();
        for (var i = 0; i <= 20; i++) {
          var x = cx - rr * 0.6 + (rr * 1.2) * i / 20, e = Math.sin(i / 20 * 3.1416);
          var y = cx + Math.sin(i * 0.9 + a * 6) * rr * (0.12 + amp * 0.22) * e;
          i ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.stroke();
      } else if (Sx.k === 'compass') {
        for (var k = 0; k < 8; k++) {
          var q = k * 0.7854 + a * 0.5, l = k % 2 ? 0.62 : 0.5;
          g.beginPath(); g.moveTo(cx + Math.cos(q) * rr * 0.78, cx + Math.sin(q) * rr * 0.78);
          g.lineTo(cx + Math.cos(q) * rr * l, cx + Math.sin(q) * rr * l); g.stroke();
        }
        g.beginPath(); g.moveTo(cx, cx - rr * 0.42); g.lineTo(cx + rr * 0.12, cx); g.lineTo(cx, cx + rr * 0.42); g.lineTo(cx - rr * 0.12, cx); g.closePath();
        g.fillStyle = Sx.c; g.fill();
      } else {
        var hubs = [[-0.42, -0.3], [0.42, -0.3], [-0.42, 0.34], [0.42, 0.34]];
        hubs.forEach(function (h, n) {
          g.globalAlpha = 0.55 + 0.45 * Math.abs(Math.sin(a * 3 + n));
          g.beginPath(); g.moveTo(cx, cx); g.lineTo(cx + h[0] * rr, cx + h[1] * rr); g.stroke();
          g.beginPath(); g.arc(cx + h[0] * rr, cx + h[1] * rr, 1.8 * r, 0, 6.2832); g.fill();
        });
        g.globalAlpha = 1; g.beginPath(); g.arc(cx, cx, 2.4 * r, 0, 6.2832); g.fill();
      }
      g.restore();
      // rim light
      g.beginPath(); g.arc(cx, cx, rr - 0.5 * r, 0, 6.2832);
      g.strokeStyle = 'rgba(255,255,255,' + (0.35 + amp * 0.4) + ')'; g.lineWidth = 1 * r; g.stroke();
      if (amp > 0.05) { g.beginPath(); g.arc(cx, cx, rr + 0.2 * r, 0, 6.2832); g.strokeStyle = Sx.c; g.globalAlpha = amp; g.lineWidth = 1.4 * r; g.stroke(); g.globalAlpha = 1; }
    }

    function loop(t) {
      if (!live) return;
      if (t - last > 32) { draw(t); last = t; }
      requestAnimationFrame(loop);
    }
    draw(0);
    if (still) return;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) {
        var v = en[0].isIntersecting;
        if (v && !live) { live = true; requestAnimationFrame(loop); } else if (!v) live = false;
      }).observe(cv);
    }
    requestAnimationFrame(loop);
  }

  function wires() {
    [].forEach.call(document.querySelectorAll('.cfd.has-loop'), function (c) {
      var w = c.querySelector('.cfd-w.w2'), acts = c.querySelectorAll('.cfd-act'); if (!w || !acts.length) return;
      var W = w.getBoundingClientRect(); if (!W.width) return;
      var H = W.height, cx = W.width / 2, ps = w.querySelectorAll('path');
      if (!w._mo && 'MutationObserver' in window) { w._mo = new MutationObserver(function () { if (w.getAttribute('viewBox') !== w._vb) wires(); }); w._mo.observe(w, { attributes: true, attributeFilter: ['viewBox'] }); }
      w._vb = '0 0 ' + W.width + ' ' + H; if (w.getAttribute('viewBox') === w._vb && w._done) return; w._done = 1;
      w.setAttribute('viewBox', w._vb); w.setAttribute('preserveAspectRatio', 'none');
      [].forEach.call(acts, function (b, i) {
        if (!ps[i]) return; var r = b.getBoundingClientRect(), x = r.left + r.width / 2 - W.left;
        ps[i].setAttribute('d', 'M' + cx + ' 0C' + cx + ' ' + H * 0.62 + ' ' + x + ' ' + H * 0.38 + ' ' + x + ' ' + H);
      });
    });
  }

  function init() {
    wires(); window.addEventListener('resize', wires); window.addEventListener('load', function () { setTimeout(wires, 0); });
    tagViolet();
    var slot = document.querySelector('.tb-orb');
    if (slot) { if (!slot.querySelector('.sg-orb')) orb(slot, 36); }
    else { var host = document.querySelector('.hero .eye, .hero .livepill, .hero-top .eye'); if (host && !host.querySelector('.sg-orb')) orb(host); }
    /* [data-orb] slots (Dec 13 /book/ header): size from the attribute, brand from data-orb-brand. */
    [].forEach.call(document.querySelectorAll('[data-orb]'), function (h) { if (!h.querySelector('.sg-orb')) orb(h, +h.getAttribute('data-orb') || 28, h.getAttribute('data-orb-brand')); });
    var tw = document.querySelector('.tw-slot');
    if (tw && 'MutationObserver' in window) {
      new MutationObserver(function () { tw.classList.toggle('sg-on', !!tw.querySelector('.tw-card')); }).observe(tw, { childList: true, subtree: true });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
