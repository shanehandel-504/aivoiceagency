/* Living Call Pulse (Dec 15 2026). While a recorded call plays, the card's 1px rim glows with the
   speech (precomputed loudness keyframes, 20 per second, eased to 60fps) and four timestamped steps
   light up the second the agent does each one. Reads audio.currentTime only: no Web Audio, so iPhone
   Safari playback is never touched. The player itself (bands-2027.js) is not changed. */
(function () {
  var box = document.querySelector('[data-cpulse]');
  if (!box) return;
  var list = box.querySelector('.cp-list'), cta = box.querySelector('.cp-cta');
  var D = null, loading = false, cur = null, card = null, raf = 0, sm = 0, shown = '', wrapped = false;
  var rm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DIG = '0123456789abcdefghijklmnopqrstuvwxyz';
  function fmt(s) { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function slugOf(a) { var m = (a.currentSrc || a.src || '').match(/\/([a-z0-9-]+)\.(m4a|mp3)/i); return m ? m[1] : ''; }
  function load(cb) {
    if (D) return cb();
    if (loading) return; loading = true;
    fetch(box.getAttribute('data-src'), { credentials: 'omit' }).then(function (r) { return r.json(); })
      .then(function (j) { D = j; cb(); }).catch(function () { loading = false; });
  }
  function draw(slug) {
    var c = D && D[slug]; if (!c || shown === slug) return; shown = slug;
    var html = '';
    c.ms.forEach(function (m) {
      html += '<li data-t="' + m[0] + '"><span class="cp-ck" aria-hidden="true"></span><span class="cp-t">' +
        fmt(m[0]) + '</span><span class="cp-sep" aria-hidden="true">·</span><span class="cp-l">' + m[1] + '</span></li>';
    });
    list.innerHTML = html;
  }
  function steps(t) {
    var lis = list.children, all = lis.length > 0;
    for (var i = 0; i < lis.length; i++) {
      var on = t >= parseFloat(lis[i].getAttribute('data-t'));
      if (on !== lis[i].classList.contains('on')) lis[i].classList.toggle('on', on);
      if (!on) all = false;
    }
    if (all && !wrapped && cta) { wrapped = true; cta.classList.add('cp-go'); setTimeout(function () { cta.classList.remove('cp-go'); }, 4200); }
  }
  function off() {
    cancelAnimationFrame(raf); raf = 0;
    if (card) { card.classList.remove('cp-live'); card.style.setProperty('--cp-amp', '0'); }
    box.classList.remove('cp-on');
  }
  function tick() {
    raf = 0;
    if (!cur || cur.paused || cur.ended) { off(); return; }
    var c = D && D[shown], t = cur.currentTime;
    if (c) {
      var f = t * c.fps, i = Math.floor(f), a0 = DIG.indexOf(c.amp.charAt(i)), a1 = DIG.indexOf(c.amp.charAt(i + 1));
      if (a0 < 0) a0 = 0; if (a1 < 0) a1 = a0;
      var v = (a0 + (a1 - a0) * (f - i)) / 35;
      sm += (v - sm) * (v > sm ? 0.55 : 0.18);
      if (card) card.style.setProperty('--cp-amp', rm ? '0.45' : sm.toFixed(3));
      steps(t);
    }
    raf = requestAnimationFrame(tick);
  }
  document.addEventListener('play', function (e) {
    var a = e.target; if (!a || a.tagName !== 'AUDIO') return;
    var li = a.parentNode; if (!li || !li.querySelector || !li.querySelector('.call')) return;
    if (card && card !== li) card.classList.remove('cp-live');
    if (cur !== a) wrapped = false;
    cur = a; card = li; card.classList.add('cp-live'); box.classList.add('cp-on');
    load(function () { draw(slugOf(a)); if (!raf) raf = requestAnimationFrame(tick); });
    if (D && !raf) raf = requestAnimationFrame(tick);
  }, true);
  ['pause', 'ended'].forEach(function (ev) {
    document.addEventListener(ev, function (e) { if (e.target === cur) { if (ev === 'ended') steps(1e9); off(); } }, true);
  });
})();
