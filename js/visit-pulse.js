/* ============================================================================
 * AVA VISIT PULSE · Dec 17 2026 · feeds "LIVE VISITOR & ROOM OPENS" on /hq/
 * ----------------------------------------------------------------------------
 * Full mode on the high-intent pages: /for/<slug>, /your-call, /trip,
 * /your-plan, /pricing, /book. Lite mode (Dec 20 2026) on every other page:
 * one beacon for a visit from an AI answer engine, one per tap-to-call. It sends three tiny beacons to /api/hq:
 *   enter (page open) · beat (still here, visible time) · exit (page hidden).
 * It sends the page path, the referrer's host, utm_source / medium / campaign
 * and the seconds the page was visible, plus a 'tel' beacon when a tap-to-call link is clicked and an 'ask' beacon
 * when the Ask box is used (never the question). Nothing else: no IP, no cookies,
 * no names, no form fields. A random id per page view ties the three together.
 * Our own devices and test robots are skipped (same off-switches as
 * /js/tracking.js: ?notrack=1, localStorage ava_internal, webdriver, non-prod).
 * Button counts (Dec 26 2026): one 'seen' beacon per page view when a Call,
 * Talk, Chat or Book button first comes on screen, and one 'tap' beacon per
 * tap on a Talk, Chat or Book button. The server keeps day totals only, so
 * a tap count has a "seen by" number to stand against on /hq/.
 * Optional session replay: when the hosting env has CLARITY_PROJECT_ID, the
 * server hands the id back on enter and this file loads that one tag. $0.
 * Any page on the 3 sites can carry it with one line:
 *   <script src="https://aivoiceagency.ai/js/visit-pulse.js" async></script>
 * ========================================================================== */
(function () {
  'use strict';
  if (window.__avaVisitPulse) return; window.__avaVisitPulse = 1;
  var PROD = /^(www\.)?(aivoiceagency\.ai|ai100x\.ai|aichauffeur\.ai)$/;
  var HOT = /^\/(for|your-call|trip|your-plan|pricing|book)(\/|$|\.html)/i;
  // Dec 20 2026 (Wave 5): on every other page it runs "lite": one beacon when the visit came from an
  // AI answer engine, and one on each tap-to-call. No beats, no exits, nothing else.
  var AI = /(^|\.)(chatgpt\.com|openai\.com|perplexity\.ai|gemini\.google\.com|claude\.ai|copilot\.microsoft\.com)$/i;
  // utm_source also arrives as the bare name (?utm_source=chatgpt). Same names as AI_NAME in api/_hq/visits.js.
  var AI_SRC = /^(chatgpt|openai|perplexity|gemini|claude|copilot)$/i;
  function aiOf(host, src) { src = String(src || '').trim(); return AI.test(host || '') || AI.test(src) || AI_SRC.test(src); }
  var lite = !HOT.test(location.pathname);
  try {
    if (!PROD.test(location.hostname) || navigator.webdriver === true) return;
    var q = new URLSearchParams(location.search);
    if (q.get('notrack') === '1') { try { localStorage.setItem('ava_internal', '1'); } catch (e) {} return; }
    try { if (localStorage.getItem('ava_internal') === '1') return; } catch (e) {}
  } catch (e) { return; }

  var URL_ = (/aivoiceagency\.ai$/.test(location.hostname) ? '' : 'https://aivoiceagency.ai') + '/api/hq?op=visit';
  var id = (Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/[^a-z0-9]/g, '').slice(0, 24);
  var shown = document.visibilityState === 'hidden' ? 0 : Date.now(), total = 0, beats = 0, timer = 0, gone = false;
  function secs() { return Math.round((total + (shown ? Date.now() - shown : 0)) / 1000); }
  function payload(e, c) {
    var b = { e: e, id: id, p: location.pathname, h: location.hostname, s: secs() };
    if (c) b.c = c;
    if (e === 'enter' || e === 'tel' || e === 'ask' || e === 'seen' || e === 'tap') {
      b.r = document.referrer || '';
      b.u = { s: q.get('utm_source') || '', m: q.get('utm_medium') || '', c: q.get('utm_campaign') || '' };
    }
    return JSON.stringify(b);
  }
  function beacon(e, c) {
    var body = payload(e, c);
    try { if (navigator.sendBeacon && navigator.sendBeacon(URL_, new Blob([body], { type: 'text/plain' }))) return; } catch (x) {}
    try { fetch(URL_, { method: 'POST', body: body, keepalive: true, credentials: 'omit', headers: { 'Content-Type': 'text/plain' } }).catch(function () {}); } catch (x) {}
  }
  function clarity(cid) {
    if (!/^[a-z0-9]{6,16}$/i.test(cid || '') || window.clarity) return;
    (function (c, l, a, r, i, t, y) {
      c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
      t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i;
      y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
    })(window, document, 'clarity', 'script', cid);
  }
  function enter() {
    try {
      fetch(URL_, { method: 'POST', body: payload('enter'), keepalive: true, credentials: 'omit', headers: { 'Content-Type': 'text/plain' } })
        .then(function (r) { return r.json(); }).then(function (j) { if (j && j.clarity) clarity(j.clarity); }).catch(function () {});
    } catch (x) { beacon('enter'); }
  }
  // Beats at 15 s and 45 s, then every minute while the page is open, up to 30 minutes.
  function plan() {
    clearTimeout(timer);
    if (beats > 31) return;
    timer = setTimeout(function () { if (document.visibilityState !== 'hidden') { beats++; beacon('beat'); } plan(); }, beats === 0 ? 15000 : beats === 1 ? 30000 : 60000);
  }
  function hide() {
    if (gone) return; gone = true;
    if (shown) { total += Date.now() - shown; shown = 0; }
    clearTimeout(timer); beacon('exit');
  }
  function back() {
    if (!gone) return; gone = false; shown = Date.now();
    beacon('beat'); plan();
  }
  // Dec 20 2026: count tap-to-call clicks (tel: links) on these pages. No number or name is sent.
  document.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest('a[href^="tel:"]') : null;
    if (a) beacon('tel');
    // Dec 23 2026: count Ask box use (a starter tap or the microphone). The question itself is never sent.
    else if (ev.target && ev.target.closest && ev.target.closest('#ask-band .fc-q, #ask-band .fc-mic')) beacon('ask');
  }, true);
  /* a typed question: the Ask box says so once, for Enter and for the button alike */
  document.addEventListener('askband:ask', function () {
    beacon('ask');
  }, true);
  /* Dec 26 2026: which buttons came on screen, and taps on the Talk, Chat and Book ones. One 'seen' per kind per page view. */
  var KIND = [['call', 'a[href^="tel:"]'], ['talk', '[data-tt-talk],[data-pwc]'], ['chat', '[data-aa-go]'], ['book', 'a[href^="/book"],a[href*=".ai/book"]']];
  var seen = {}, watched = [], io = null;
  function kindOf(el) { for (var i = 0; i < KIND.length; i++) { if (el.matches && el.matches(KIND[i][1])) return KIND[i][0]; } return ''; }
  function scan() {
    if (!io) return;
    KIND.forEach(function (k) {
      if (seen[k[0]]) return;
      Array.prototype.forEach.call(document.querySelectorAll(k[1]), function (el) { if (watched.indexOf(el) < 0) { watched.push(el); io.observe(el); } });
    });
  }
  try {
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(function (list) {
        list.forEach(function (en) {
          if (!en.isIntersecting || en.intersectionRatio < 0.5) return;
          var k = kindOf(en.target); io.unobserve(en.target);
          if (k && !seen[k]) { seen[k] = 1; beacon('seen', k); }
        });
      }, { threshold: 0.5 });
      var look = function () { scan(); setTimeout(scan, 2500); setTimeout(scan, 7000); };   /* the chat and talk buttons are added after the page loads */
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', look); else look();
    }
  } catch (x) { io = null; }
  document.addEventListener('click', function (ev) {
    var el = ev.target && ev.target.closest ? ev.target.closest(KIND[1][1] + ',' + KIND[2][1] + ',' + KIND[3][1]) : null;
    if (el) beacon('tap', kindOf(el));
  }, true);
  if (lite) {
    var refHost = ''; try { refHost = new URL(document.referrer).hostname; } catch (x) {}
    if (aiOf(refHost, q.get('utm_source'))) beacon('enter');
    return;
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') hide(); else back(); });
  window.addEventListener('pagehide', hide);
  window.addEventListener('pageshow', function (ev) { if (ev.persisted) back(); });
  enter(); plan();
})();
