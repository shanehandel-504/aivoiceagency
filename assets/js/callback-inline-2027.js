/* callback-inline-2027.js · Dec 20 2026 · the one-step "Call My Phone in 5 Seconds" bar for the three sites. Plain JS, no packages.
   A tap on any callback button opens the phone bar right under that button. The page never jumps to another form.
   Hooks: [data-cb] · legacy [data-cb-jump] · a[href="#callback"]. A bar already in the page: <form data-cbi>.
   Posts to /api/callback. mode "queued" = the call is on its way. mode "ring" = the visitor taps to call us. */
(function () {
  'use strict';
  if (window.__cbi) return; window.__cbi = 1;
  var d = document, H = d.documentElement, me = d.currentScript;
  var host = location.hostname, path = location.pathname;
  var brand = (me && me.getAttribute('data-brand')) || H.getAttribute('data-brand') || (d.body && d.body.getAttribute('data-brand')) ||
    (/aichauffeur/.test(host) ? 'aic' : /ai100x/.test(host) || /^\/ai100x\//.test(path) ? 'ai100x' : 'ava');
  if (brand === 'chauffeur') brand = 'aic';
  var AIC = brand === 'aic', LINE = AIC ? '(414) 775-0019' : '(414) 240-8930', TEL = AIC ? '+14147750019' : '+14142408930';
  var OK = { ava: 'Yes, call and text me at this number about my request. Message and data rates may apply.',
    aic: 'Yes, call and text me at this number about AI Chauffeur. Message and data rates may apply.',
    ai100x: 'Yes, call or text this number now for my one live demo call from your automated phone system.' };
  var local = /(^|\.)aivoiceagency\.ai$/.test(host), API = (local ? '' : 'https://aivoiceagency.ai') + '/api/callback';
  var GO = 'Call My Phone in 5 Seconds', n = 0;

  if (!d.querySelector('link[href*="callback-inline-2027.css"],link[href*="home-bands-2027.css"]')) {
    var l = d.createElement('link'); l.rel = 'stylesheet';
    l.href = me && me.src ? me.src.replace('/js/', '/css/').replace(/\.js/, '.css') : '/assets/css/callback-inline-2027.css';
    d.head.appendChild(l);
  }
  function track(name) { try { if (window.gtag) window.gtag('event', name, { brand: brand, page: path }); if (window.va) window.va('event', { name: name }); } catch (e) {} }

  function build(where) {
    n += 1; var id = 'cbi' + n, f = d.createElement('form');
    f.className = 'cbi'; f.noValidate = true; f.setAttribute('data-cbi', where || 'inline'); f.setAttribute('aria-label', 'Get a call in 5 seconds');
    f.innerHTML = '<label class="cbi-l" for="' + id + '-t">Enter Your Cell Number</label>' +
      '<div class="cbi-r"><input id="' + id + '-t" name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="414-555-0123">' +
      '<button type="submit" class="cbi-go">' + GO + ' <span aria-hidden="true">→</span></button></div>' +
      '<label class="cbi-ok" for="' + id + '-c"><input id="' + id + '-c" name="consent" type="checkbox"><span></span></label>' +
      '<input class="cbi-hp" type="text" name="company_site" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<p class="cbi-s" role="status" aria-live="polite"></p>';
    f.querySelector('.cbi-ok span').textContent = OK[brand] || OK.ava;
    f.querySelector('.cbi-go').setAttribute('data-event', 'callback_submit_' + (where || 'inline'));
    return f;
  }

  function wire(f) {
    if (f._cbi) return; f._cbi = 1;
    var tel = f.querySelector('input[type=tel]'), ok = f.querySelector('input[type=checkbox]'), go = f.querySelector('button[type=submit]');
    var hp = f.querySelector('.cbi-hp'), s = f.querySelector('.cbi-s'), t0 = 0, busy = false, tick = 0;
    function first() { if (!t0) t0 = Date.now(); }
    f.addEventListener('focusin', first); f.addEventListener('pointerdown', first);
    function say(t, bad) { s.textContent = t; s.classList.toggle('bad', !!bad); }
    function free() { busy = false; go.disabled = false; go.removeAttribute('aria-busy'); }
    function ring() {
      if (f.querySelector('.cbi-tap')) return;
      var a = d.createElement('a'); a.className = 'cbi-tap'; a.href = 'tel:' + TEL; a.setAttribute('data-event', 'tel_tap_callback');
      if (AIC) a.setAttribute('data-talk', '');
      a.textContent = 'Tap to Call ' + LINE + ' Now'; f.appendChild(a);
    }
    function miss(t) { free(); say(t || 'Tap below. Our live line picks up on ring 1.'); ring(); }
    f.addEventListener('submit', function (e) {
      e.preventDefault(); if (busy) return; first();
      var x = String(tel.value || '').replace(/\D/g, ''); if (x.length === 11 && x.charAt(0) === '1') x = x.slice(1);
      if (x.length !== 10) { say('Add your 10-digit cell number.', true); tel.focus({ preventScroll: true }); return; }
      if (!ok.checked) { say('Check the box so we can call you.', true); ok.focus({ preventScroll: true }); return; }
      busy = true; go.disabled = true; go.setAttribute('aria-busy', 'true'); say('Starting your call…');
      var c = window.AbortController ? new AbortController() : null, stop = 0;
      setTimeout(function () {
        stop = setTimeout(function () { if (c) c.abort(); }, 9000);
        fetch(API, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, signal: c ? c.signal : undefined,
          body: JSON.stringify({ phone: x, consent: true, brand: brand, page: path, hp: hp ? hp.value : '', ms: Date.now() - t0 })
        }).then(function (r) { return r.json().catch(function () { return null; }); }).then(function (j) {
          clearTimeout(stop);
          if (!j || !j.ok || j.mode !== 'queued') { miss(j && j.msg ? String(j.msg).slice(0, 200) : ''); return; }
          var left = Number(j.ring_in) > 0 ? Number(j.ring_in) : 5, from = j.from || LINE; track('callback_ring_queued'); clearInterval(tick);
          var step = function () {
            if (left > 0) { say('Ringing your phone from ' + from + ' in ' + left + '…'); left -= 1; return; }
            clearInterval(tick); free(); say('Your phone is ringing now from ' + from + '. Pick up and ask anything.'); ring();
          };
          step(); tick = setInterval(step, 1000);
        }).catch(function () { clearTimeout(stop); miss(); });
      }, Math.max(0, 1300 - (Date.now() - t0)));
    });
  }

  function start() { [].forEach.call(d.querySelectorAll('form[data-cbi]'), wire); }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start); else start();

  /* a tap on any callback button opens its own bar, in place */
  d.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-cb],[data-cb-jump],a[href="#callback"],a[href="#cb"]') : null;
    if (!b || b.closest('form[data-cbi]')) return;
    e.preventDefault(); e.stopPropagation();
    var box = b._box;
    if (!box || !box.isConnected) {
      box = d.createElement('div'); box.className = 'cbi-box'; box.id = 'cbi-box' + (n + 1);
      var f = build(((b.getAttribute('data-event') || '').split('_').pop() || 'inline')); box.appendChild(f); wire(f);
      /* right under the button. A link inside a sentence or another form opens the bar after it, never inside it. */
      var text = b.closest('form') || b.closest('p,h2,h3,h4,label,summary'), at = text || b;
      at.parentNode.insertBefore(box, at.nextSibling);
      b._box = box; b.setAttribute('aria-controls', box.id);
    }
    var open = !box.classList.contains('on');
    box.classList.toggle('on', open); b.setAttribute('aria-expanded', String(open));
    if (!open) return;
    var inp = box.querySelector('input[type=tel]');
    requestAnimationFrame(function () {
      try { inp.focus({ preventScroll: true }); } catch (x) { inp.focus(); }
      /* show the whole bar if its bottom edge is off the screen; moves by that much and no more */
      var r = box.getBoundingClientRect(), over = r.bottom + 12 - window.innerHeight;
      if (over > 0) window.scrollBy({ top: Math.min(over, Math.max(0, r.top - 72)), behavior: 'auto' });
    });
    track('callback_open_inline');
  }, true);
})();
