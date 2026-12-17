/* preview-simple · 2027 simple-top / tabbed-bottom page. Vanilla JS, no libraries. */
(function () {
  'use strict';
  var d = document;
  var T0 = Date.now();
  var LINE = '(414) 240-8930';
  function $(s, r) { return (r || d).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); }
  function mmss(s) { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function money(n) { return '$' + Math.round(n).toLocaleString('en-US'); }
  function post(url, body) {
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }); });
  }

  /* ---------- 0. Header: hides on scroll down, comes back on scroll up ---------- */
  var hd = $('#hd');
  if (hd) {
    var lastY = Math.max(0, window.pageYOffset || 0), queued = false;
    var paintHd = function () {
      queued = false;
      var y = Math.max(0, window.pageYOffset || 0), dy = y - lastY;
      if (y <= 16) { hd.classList.remove('is-hid', 'is-line'); lastY = y; return; }
      if (Math.abs(dy) < 8) return;
      if (dy > 0 && y > 64) { hd.classList.add('is-hid'); hd.classList.remove('is-line'); }
      else if (dy < 0) { hd.classList.remove('is-hid'); hd.classList.add('is-line'); }
      lastY = y;
    };
    window.addEventListener('scroll', function () { if (!queued) { queued = true; requestAnimationFrame(paintHd); } }, { passive: true });
    hd.addEventListener('focusin', function () { hd.classList.remove('is-hid'); });
  }

  /* ---------- 1. Callback bar: phone + consent, 5-second ring ---------- */
  var cb = $('#callback');
  if (cb) {
    var cbName = $('#cb-name'), cbTel = $('#cb-tel'), cbOk = $('#cb-ok'), cbGo = $('#cb-go');
    var cbNote = $('#cb-note'), cbRing = $('#cb-ring'), cbHp = $('.hpot', cb), cbBusy = false, cbTimer = 0;
    var say = function (t, bad) { cbNote.textContent = t; cbNote.classList.toggle('bad', !!bad); };
    var fallback = function (t) {
      say(t || 'Tap below and our live line picks up on ring 1.');
      cbRing.hidden = false; cbBusy = false; cbGo.disabled = false;
    };
    cb.addEventListener('submit', function (e) {
      e.preventDefault();
      if (cbBusy) return;
      var digits = (cbTel.value || '').replace(/\D/g, '');
      if (digits.length === 11 && digits.charAt(0) === '1') digits = digits.slice(1);
      if (cbName && !(cbName.value || '').trim()) { say('Add your first name.', true); cbName.focus(); return; }
      if (digits.length !== 10) { say('Add a 10-digit mobile number.', true); cbTel.focus(); return; }
      if (!cbOk.checked) { say('Check the box so we can call and text you.', true); cbOk.focus(); return; }
      cbBusy = true; cbGo.disabled = true; cbRing.hidden = true;
      say('Starting your call…');
      post('/api/callback', {
        phone: digits, consent: true, brand: 'ava', page: location.pathname,
        hp: cbHp ? cbHp.value : '', ms: Date.now() - T0, first_name: cbName ? cbName.value.trim().slice(0, 40) : ''
      }).then(function (j) {
        if (!j || !j.ok) { fallback(); return; }
        var n = Number(j.ring_in) > 0 ? Number(j.ring_in) : 5;
        var from = j.from || LINE;
        clearInterval(cbTimer);
        var tick = function () {
          if (n > 0) { say('Ringing your phone from ' + from + ' in ' + n + '…'); n--; return; }
          clearInterval(cbTimer);
          say('Your phone should be ringing now from ' + from + '. Pick up and ask anything.');
          cbRing.hidden = false; cbBusy = false; cbGo.disabled = false;
        };
        tick(); cbTimer = setInterval(tick, 1000);
      }).catch(function () { fallback(); });
    });
  }
  d.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-cb-jump]');
    if (!a || !cb) return;
    e.preventDefault();
    var dd = $('#cbd'); if (dd) dd.open = true;
    cb.scrollIntoView({ behavior: 'smooth', block: 'center' });
    var f = $('#cb-name') || $('#cb-tel');
    if (f) setTimeout(function () { try { f.focus({ preventScroll: true }); } catch (x) { f.focus(); } }, 350);
  });

  /* ---------- 2. Recorded calls: plain audio, one at a time ---------- */
  var cards = $$('[data-call]');
  cards.forEach(function (card) {
    var au = $('audio', card), btn = $('.pb', card), bar = $('.bar', card), fill = $('.bar b', card);
    var tm = $('.tm', card), steps = $$('.pulse li', card);
    if (!au || !btn) return;
    var total = Number(bar.getAttribute('aria-valuemax')) || 0;
    var dur = function () { return isFinite(au.duration) && au.duration > 0 ? au.duration : total; };
    var paint = function () {
      var t = au.currentTime || 0, D = dur();
      fill.style.transform = 'scaleX(' + (D ? Math.min(1, t / D) : 0) + ')';
      tm.textContent = mmss(t) + ' / ' + mmss(D);
      bar.setAttribute('aria-valuenow', String(Math.floor(t)));
      bar.setAttribute('aria-valuetext', mmss(t) + ' of ' + mmss(D));
      steps.forEach(function (li) { li.classList.toggle('on', t >= Number(li.getAttribute('data-t'))); });
    };
    var seek = function (t) { try { au.currentTime = Math.max(0, Math.min(dur() - 0.25, t)); } catch (x) {} paint(); };
    btn.addEventListener('click', function () {
      if (au.paused) {
        cards.forEach(function (c) { var o = $('audio', c); if (o && o !== au && !o.paused) o.pause(); });
        var p = au.play();
        if (p && p.catch) p.catch(function () {});
      } else { au.pause(); }
    });
    au.addEventListener('play', function () { card.classList.add('playing'); btn.setAttribute('aria-pressed', 'true'); });
    au.addEventListener('pause', function () { card.classList.remove('playing'); btn.setAttribute('aria-pressed', 'false'); });
    au.addEventListener('ended', function () { card.classList.remove('playing'); btn.setAttribute('aria-pressed', 'false'); });
    au.addEventListener('timeupdate', paint);
    au.addEventListener('loadedmetadata', paint);
    bar.addEventListener('click', function (e) {
      var r = bar.getBoundingClientRect();
      if (r.width) seek(((e.clientX - r.left) / r.width) * dur());
    });
    bar.addEventListener('keydown', function (e) {
      var k = e.key, t = au.currentTime || 0;
      if (k === 'ArrowRight' || k === 'ArrowUp') seek(t + 5);
      else if (k === 'ArrowLeft' || k === 'ArrowDown') seek(t - 5);
      else if (k === 'Home') seek(0);
      else if (k === 'End') seek(dur());
      else return;
      e.preventDefault();
    });
  });

  /* ---------- 3. Ask box: empty Search runs the example question ---------- */
  var askf = $('#askf'), askq = $('#askq'), askgo = $('#askgo'), ans = $('#ans'), tpl = $('#ans-t');
  var askBusy = false;
  var FALL = 'Call our live line at ' + LINE + ' and ask it out loud, or book a Discovery Call and we will walk through it with you.';
  function card(q, a) {
    var node = tpl.content.firstElementChild.cloneNode(true);
    $('.q', node).textContent = q;
    $('.a', node).textContent = a;
    ans.textContent = '';
    ans.appendChild(node);
    return node;
  }
  function ask(q) {
    q = (q || '').trim().slice(0, 280);
    if (!q || askBusy || !ans || !tpl) return;
    askBusy = true; askgo.disabled = true;
    card(q, 'Looking that up…').classList.add('wait');
    post('/api/ask', { q: q, brand: 'ava' }).then(function (j) {
      var r = j && j.ok && typeof j.reply === 'string' ? j.reply.trim() : '';
      card(q, r || FALL);
    }).catch(function () { card(q, FALL); }).then(function () { askBusy = false; askgo.disabled = false; });
  }
  if (askf) {
    askf.addEventListener('submit', function (e) {
      e.preventDefault();
      ask(askq.value.trim() || askq.getAttribute('placeholder'));
    });
    askq.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(askq.value.trim() || askq.getAttribute('placeholder')); }
    });
    $$('.pill[data-ask]').forEach(function (p) {
      p.addEventListener('click', function () { var q = p.getAttribute('data-ask'); askq.value = q; ask(q); });
    });
  }

  /* ---------- 4. Tabs: every panel is in the page, a class shows one ---------- */
  var tabs = $$('.tab[role="tab"]');
  function pick(tab, focus) {
    tabs.forEach(function (t) {
      var on = t === tab, p = d.getElementById(t.getAttribute('aria-controls'));
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      if (p) p.classList.toggle('is-on', on);
    });
    if (focus) tab.focus();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { pick(t); });
    t.addEventListener('keydown', function (e) {
      var n = -1;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % tabs.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (i - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') n = 0;
      else if (e.key === 'End') n = tabs.length - 1;
      if (n < 0) return;
      e.preventDefault(); pick(tabs[n], true);
    });
  });

  /* ---------- 5. Service-area check: presets, typed address, drawn map ---------- */
  var Z = {
    brookfield: { addr: 'Brookfield, WI', miles: 15, minutes: 21, x: 255, y: 122 },
    waukesha: { addr: 'Waukesha, WI', miles: 19, minutes: 25, x: 247, y: 134 },
    racine: { addr: 'Racine, WI', miles: 29, minutes: 35, x: 299, y: 193 },
    madison: { addr: 'Madison, WI', miles: 79, minutes: 80, x: 98, y: 128 }
  };
  var RADIUS = 25;
  var zbig = $('#zbig'), zsay = $('#zsay'), zex = $('#zex'), zline = $('#zline'), zcase = $('#zcase'), zpin = $('#zpin');
  function mapShow(on) { [zpin, zline, zcase].forEach(function (n) { if (!n) return; if (on) n.removeAttribute('display'); else n.setAttribute('display', 'none'); }); }
  var chips = $$('.chip[data-z]');
  function showZone(o, live) {
    if (!zbig) return;
    var inside = typeof o.inside === 'boolean' ? o.inside : o.miles <= (o.radius || RADIUS);
    zbig.textContent = o.addr + ' · ' + Math.round(o.miles) + ' miles · ' + Math.round(o.minutes) + ' minute drive';
    zsay.textContent = inside
      ? 'Inside the service area. Ready to set the appointment.'
      : 'Past the 25-mile line. Starts a Live Transfer so your team can quote the trip.';
    zex.hidden = !!live;
    if (o.x && zpin) {
      var d = 'M292 122H' + o.x + 'V' + o.y;
      zpin.setAttribute('transform', 'translate(' + o.x + ' ' + o.y + ')');
      zline.setAttribute('d', d); if (zcase) zcase.setAttribute('d', d);
      mapShow(true);
    } else { mapShow(false); }
  }
  function press(key) { chips.forEach(function (c) { c.setAttribute('aria-pressed', c.getAttribute('data-z') === key ? 'true' : 'false'); }); }
  chips.forEach(function (c) {
    c.addEventListener('click', function () { var k = c.getAttribute('data-z'); press(k); showZone(Z[k], false); });
  });
  var zf = $('#zf'), zaddr = $('#zaddr');
  if (zf) zf.addEventListener('submit', function (e) {
    e.preventDefault();
    var a = (zaddr.value || '').trim().slice(0, 120);
    if (!a) { zaddr.focus(); return; }
    var low = a.toLowerCase(), hit = '';
    Object.keys(Z).forEach(function (k) { if (low.indexOf(k) >= 0) hit = k; });
    fetch('/api/maps-quote?mode=zone&addr=' + encodeURIComponent(a)).then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.ok && isFinite(j.miles) && isFinite(j.minutes)) {
        press(''); showZone({ addr: j.addr || a, miles: j.miles, minutes: j.minutes, inside: j.inside, radius: j.radius }, !!j.live);
      } else { throw 0; }
    }).catch(function () {
      if (hit) { press(hit); showZone(Z[hit], false); return; }
      press('');
      zbig.textContent = a;
      zsay.textContent = 'Call ' + LINE + ' and say this address. You will hear it checked on the call.';
      zex.hidden = true;
      mapShow(false);
    });
  });

  /* Weather chip: live reading when the service answers, the printed example stays otherwise */
  var wxt = $('#wxt'), wxex = $('#wxex');
  if (wxt) {
    fetch('/api/google-pro-suite?action=weather&metro=milwaukee').then(function (r) { return r.json(); }).then(function (j) {
      if (!j || j.example || !j.live || !isFinite(j.temperatureF) || !j.conditionText) return;
      wxt.textContent = 'Milwaukee right now: ' + Math.round(j.temperatureF) + '°F and ' + String(j.conditionText).toLowerCase() + '. Weather alerts tell the phone when to expect a rush.';
      wxex.hidden = true;
    }).catch(function () {});
  }

  /* ---------- 6. Two-slider calculator ---------- */
  var sC = $('#s-calls'), sJ = $('#s-job');
  function calc() {
    var c = Number(sC.value), j = Number(sJ.value), yr = c * 52, jobs = Math.round(yr / 4);
    $('#o-calls').textContent = c;
    $('#o-job').textContent = money(j);
    $('#o-yr').textContent = yr.toLocaleString('en-US');
    $('#o-jobs').textContent = jobs.toLocaleString('en-US');
    $('#o-rev').textContent = money(jobs * j);
  }
  if (sC && sJ) { sC.addEventListener('input', calc); sJ.addEventListener('input', calc); calc(); }
})();

/* Dec 17 2026: on widescreen (>=1024px) the 5-second callback form stays open inside the hero dock card */
(function(){var c=document.getElementById('cbd');if(!c||!window.matchMedia)return;var m=window.matchMedia('(min-width:1024px)');function s(){if(m.matches)c.open=true}s();if(m.addEventListener)m.addEventListener('change',s);c.addEventListener('toggle',function(){if(m.matches&&!c.open)c.open=true})})();
