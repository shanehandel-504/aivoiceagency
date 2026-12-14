/* ava-analytics-2027.js · GA4 add-on for aivoiceagency.ai, ai100x.ai, aichauffeur.ai (same file in both repos).
   Loaded async by js/tracking.js (AVA, ai100x) and assets/aic-track.js (AIC). Never throws. Silent off-site,
   under webdriver, ava_internal/aic_internal=1 or ?notrack=1. GA4 id: window.GA4_MEASUREMENT_ID > data-ga4 >
   the spine's id. Adds the 3-site linker, an AI-referral engine (session) on events and on /book links,
   and the 2027 key events. Test hook only: window.__AVA_ANALYTICS_TEST__ = {host, bot, noload}. */
(function (w, d) {
  'use strict';
  try {
    if (w.__avaA27) return; w.__avaA27 = 1;
    var T = w.__AVA_ANALYTICS_TEST__ || {}, L = w.location;
    var SITES = ['aivoiceagency.ai', 'ai100x.ai', 'aichauffeur.ai'];
    var host = String(T.host || L.hostname).replace(/^www\./, '');
    var q; try { q = new URLSearchParams(L.search); } catch (e) { q = { get: function () { return null; } }; }
    var off = SITES.indexOf(host) < 0 || ('bot' in T ? T.bot : w.navigator.webdriver === true);
    try {
      if (q.get('notrack') === '1') { localStorage.setItem('ava_internal', '1'); off = true; }
      if (localStorage.getItem('ava_internal') === '1' || localStorage.getItem('aic_internal') === '1') off = true;
    } catch (e) { /* no storage */ }
    if (off) return;

    /* ---- AI referral engine ---- */
    var ENG = [['chatgpt', /(^|\.)(chatgpt\.com|chat\.openai\.com)$/], ['claude', /(^|\.)claude\.ai$/],
      ['gemini', /(^|\.)gemini\.google\.com$/], ['perplexity', /(^|\.)perplexity\.ai$/], ['grok', /(^|\.)(grok\.com|x\.ai)$/],
      ['copilot', /(^|\.)copilot\.microsoft\.com$/], ['deepseek', /(^|\.)deepseek\.com$/]];
    function classify(v) {
      v = String(v || '').toLowerCase().trim(); if (!v) return '';
      var h = v; try { if (/^[a-z]+:\/\//.test(v)) h = new URL(v).hostname; } catch (e) {}
      h = h.split(/[/?#:]/)[0];
      for (var i = 0; i < ENG.length; i++) if (v === ENG[i][0] || ENG[i][1].test(h)) return ENG[i][0];
      return '';
    }
    var KEY = 'ava_ai_ref', eng = '', fresh = 0;
    try { eng = sessionStorage.getItem(KEY) || ''; } catch (e) {}
    var now = classify(q.get('ai_referral_engine')) || classify(q.get('utm_source')) || classify(d.referrer);
    if (now && now !== eng) { eng = now; fresh = 1; try { sessionStorage.setItem(KEY, eng); } catch (e) {} }

    /* ---- GA4 ---- */
    var me = d.currentScript;
    var ID = String(w.GA4_MEASUREMENT_ID || (me && me.getAttribute('data-ga4')) || 'G-ZJZD091SMC');
    if (!/^G-[A-Z0-9]{4,}$/i.test(ID)) ID = '';
    var gt = function () {};
    if (ID) {
      w.dataLayer = w.dataLayer || [];
      var had = !!w.gtag, done = false;
      gt = w.gtag = w.gtag || function () { w.dataLayer.push(arguments); };
      for (var i = 0; i < w.dataLayer.length; i++) { var x = w.dataLayer[i]; if (x && x[0] === 'config' && x[1] === ID) done = true; }
      gt('set', 'linker', { domains: SITES, accept_incoming: true });
      if (eng) gt('set', 'user_properties', { ai_referral_engine: eng });
      if (!done) {
        if (!had) {
          if (!T.noload && !d.querySelector('script[src*="googletagmanager.com/gtag/js"]')) {
            var s = d.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID; d.head.appendChild(s);
          }
          gt('js', new Date());
        }
        gt('config', ID, { allow_google_signals: false, allow_ad_personalization_signals: false });
      }
    }
    var last = {};
    function ev(n, p) {
      try {
        if (!ID) return;
        var k = n + '|' + (p && (p.tier || p.box || p.video_id) || ''), t = +new Date();
        if (last[k] && t - last[k] < 800) return; last[k] = t;
        p = p || {}; p.send_to = ID; if (eng) p.ai_referral_engine = eng;
        gt('event', n, p);
      } catch (e) {}
    }
    w.AVA_ANALYTICS = { event: ev, engine: function () { return eng; }, classify: classify };
    if (fresh) ev('ai_referral', { engine: eng });

    /* ---- /book links carry the engine ---- */
    var BOOK = /^\/book(\/|\/index\.html)?$/;
    function bookUrl(a) {
      try {
        var u = new URL(a.getAttribute('href'), L.href), h = u.hostname.replace(/^www\./, '');
        return (u.hostname === L.hostname || SITES.indexOf(h) > -1) && BOOK.test(u.pathname) ? u : null;
      } catch (e) { return null; }
    }
    function tag(a) {
      var u = eng && bookUrl(a); if (!u) return;
      var sp = u.searchParams, c = 0, own = sp.has('utm_source');
      [['utm_source', eng], ['utm_medium', own ? '' : 'ai_referral'], ['ai_referral_engine', eng]].forEach(function (p) {
        if (p[1] && !sp.has(p[0])) { sp.set(p[0], p[1]); c = 1; }
      });
      if (c) a.setAttribute('href', u.origin === L.origin && a.getAttribute('href').charAt(0) === '/' ? u.pathname + u.search + u.hash : u.href);
    }
    function tagAll() { try { [].forEach.call(d.querySelectorAll('a[href*="/book"]'), tag); } catch (e) {} }
    if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', tagAll); else tagAll();
    w.addEventListener('load', tagAll);

    /* ---- key events ---- */
    function up(t, sel) { return t && t.closest ? t.closest(sel) : null; }
    d.addEventListener('click', function (e) {
      try {
        var a = up(e.target, 'a[href]'); if (!a) return;
        var h = a.getAttribute('href') || '';
        if (/^tel:/i.test(h)) return ev('call_live_tap', { phone_number: h.slice(4) });
        tag(a);
        var u = bookUrl(a) || (/widget\/booking/.test(h) ? new URL(h, L.href) : null);
        var term = u && u.searchParams.get('utm_term') || '';
        if (/^whale/i.test(term)) ev('book_whale_tier_click', { tier: term });
      } catch (err) {}
    }, true);
    d.addEventListener('submit', function (e) {
      var f = e.target; if (!f || !f.closest) return;
      if (f.id === 'askf' || up(f, '#eb,#ebx')) ev('ask_box_submit', { box: 'ask' });
      else if (up(f, '[data-fib]')) ev('ask_box_submit', { box: 'free_info' });
      else if (up(f, '[data-twist="shop"],[data-shop-customizer]')) ev('shop_customizer_select', { method: 'typed' });
    }, true);
    d.addEventListener('keydown', function (e) {
      var t = e.target;
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && t && t.id === 'askq') ev('ask_box_submit', { box: 'ask' });
    }, true);
    d.addEventListener('change', function (e) {
      var t = e.target;
      if (t && t.tagName === 'SELECT' && up(t, '[data-twist="shop"],[data-shop-customizer],[data-config]')) {
        ev('shop_customizer_select', { method: 'select', choice: String(t.value || '').slice(0, 60) });
      }
    }, true);
    var heard = [];
    d.addEventListener('volumechange', function (e) {
      var v = e.target;
      if (!v || v.tagName !== 'VIDEO' || v.muted || !(v.volume > 0) || heard.indexOf(v) > -1) return;
      heard.push(v);
      ev('orb_film_unmute', { video_id: String(v.currentSrc || v.src || '').split('/').pop().split(/[?#]/)[0].slice(0, 80) });
    }, true);
    w.addEventListener('ava:track', function (e) {
      var o = (e && e.detail) || {}, n = String(o.event || ''), p = {};
      if (!/^[a-z][a-z0-9_]{1,39}$/.test(n)) return;
      for (var k in o) if (k !== 'event' && /^[a-z][a-z0-9_]{0,39}$/.test(k) && /^(string|number|boolean)$/.test(typeof o[k])) p[k] = typeof o[k] === 'string' ? o[k].slice(0, 100) : o[k];
      ev(n, p);
    });
  } catch (e) { /* analytics never breaks the page */ }
})(window, document);
