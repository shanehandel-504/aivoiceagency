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
  var NAME = AIC ? 'AI Chauffeur' : brand === 'ai100x' ? 'AI100X' : 'AI Voice Agency';
  /* Two boxes, never one (Dec 23 2026). Box 1 is the call and is needed for it. Box 2 is texts: its own box, empty at first, never needed. */
  var CALL = 'Yes, ' + NAME + ' may place one automated AI phone agent call to this number now, from ' + LINE + '.';
  var TEXT = 'Also send me up to 2 follow-up texts or emails about my setup. Reply STOP to opt out.';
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
      '<label class="cbi-ok" for="' + id + '-m"><input id="' + id + '-m" name="consent_followup" type="checkbox"><span></span></label>' +
      '<p class="cbi-f"></p>' +
      '<input class="cbi-hp" type="text" name="company_site" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<p class="cbi-s" role="status" aria-live="polite"></p>';
    f.querySelector('.cbi-go').setAttribute('data-event', 'callback_submit_' + (where || 'inline'));
    return f;
  }

  /* a bar already in the page gets the same two boxes and the same small print */
  function boxes(f) {
    var a = f.querySelector('.cbi-ok'); if (!a) return;
    if (!f.querySelector('input[name=consent_followup]')) {
      var b = a.cloneNode(true), i = b.querySelector('input'); i.id = (i.id || 'cbi') + '-m'; i.name = 'consent_followup'; i.checked = false; i.required = false; b.htmlFor = i.id;
      a.parentNode.insertBefore(b, a.nextSibling);
    }
    var s = f.querySelectorAll('.cbi-ok span'), p = f.querySelector('.cbi-f');
    s[0].textContent = CALL; s[1].textContent = 'Optional. ' + TEXT;
    if (!p) { p = d.createElement('p'); p.className = 'cbi-f'; s[1].parentNode.parentNode.insertBefore(p, s[1].parentNode.nextSibling); }
    p.textContent = 'Texts are your choice and never a condition of buying. Message frequency varies. Message and data rates may apply. ';
    [['SMS Policy', '/sms-policy/'], ['Privacy', '/privacy/']].forEach(function (x, k) {
      if (k) p.appendChild(d.createTextNode(' · '));
      var l = d.createElement('a'); l.href = x[1]; l.textContent = x[0]; p.appendChild(l);
    });
  }

  function wire(f) {
    if (f._cbi) return; f._cbi = 1; boxes(f);
    var tel = f.querySelector('input[type=tel]'), ok = f.querySelector('input[type=checkbox]'), more = f.querySelector('input[name=consent_followup]'), go = f.querySelector('button[type=submit]');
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
      if (!ok.checked) { say('Check the first box so we can call you.', true); ok.focus({ preventScroll: true }); return; }
      busy = true; go.disabled = true; go.setAttribute('aria-busy', 'true'); say('Starting your call…');
      var c = window.AbortController ? new AbortController() : null, stop = 0;
      setTimeout(function () {
        stop = setTimeout(function () { if (c) c.abort(); }, 9000);
        fetch(API, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, signal: c ? c.signal : undefined,
          body: JSON.stringify({ phone: x, consent: true, consent_followup: !!(more && more.checked), brand: brand, page: path, hp: hp ? hp.value : '', ms: Date.now() - t0,
            consent_receipt: { v: 'sms4-1223', at: new Date().toISOString(), call_text: CALL, followup_text: 'Optional. ' + TEXT, page: location.protocol + '//' + location.host + path } })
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
