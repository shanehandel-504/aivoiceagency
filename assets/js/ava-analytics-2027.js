/* ava-analytics-2027.js · GA4 add-on for aivoiceagency.ai, ai100x.ai, aichauffeur.ai (same file in both repos).
   Loaded async by js/tracking.js (AVA, ai100x) and assets/aic-track.js (AIC). Never throws. Silent off-site,
   under webdriver, ava_internal/aic_internal=1 or ?notrack=1. GA4 id: window.GA4_MEASUREMENT_ID > data-ga4 >
   the spine's id. Adds the 3-site linker, an AI-referral engine (session) on events and on /book links,
   and the 2027 key events. Test hook only: window.__AVA_ANALYTICS_TEST__ = {host, bot, noload}.
   v2 (Dec 14 2026): the engine and the landing path persist 30 days (localStorage), gtag.js loads on browser
   idle, an optional bridge id (window.GA4_BRIDGE_ID or <html data-ga4-bridge-id>) gets a piggyback config on
   the same gtag.js, the /book calendar frame carries the engine + landing path, a 1-tap "How did you find us?"
   row sits on /book, and a phone tap sends one anonymous beacon (engine, landing path, last 4 digits of the
   line tapped, no personal data) to /api/_analytics/call-intent so a call in the next 180 seconds can be
   credited to the AI engine that sent the visitor. */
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
      ['copilot', /(^|\.)(copilot\.microsoft\.com|copilot\.com|edgeservices\.bing\.com)$/], ['deepseek', /(^|\.)deepseek\.com$/],
      ['meta_ai', /(^|\.)meta\.ai$/], ['mistral', /(^|\.)mistral\.ai$/], ['you', /(^|\.)you\.com$/], ['poe', /(^|\.)poe\.com$/]];
    function classify(v) {
      v = String(v || '').toLowerCase().trim(); if (!v) return '';
      var h = v; try { if (/^[a-z]+:\/\//.test(v)) h = new URL(v).hostname; } catch (e) {}
      h = h.split(/[/?#:]/)[0];
      for (var i = 0; i < ENG.length; i++) if (v === ENG[i][0] || ENG[i][1].test(h)) return ENG[i][0];
      if (v === 'google' || v === 'google_search_geo_page') return v;   /* a tagged link names plain Google (Dec 26 2026) */
      return '';
    }
    var KEY = 'ava_ai_ref', LKEY = 'ava_ai_ref_v2', TTL = 30 * 864e5, eng = '', land = '', tier = '', fresh = 0;
    var path = String(L.pathname || '/').slice(0, 100);
    try { eng = sessionStorage.getItem(KEY) || ''; } catch (e) {}
    try {
      var st = JSON.parse(localStorage.getItem(LKEY) || 'null');
      if (st && +new Date() - st.t < TTL) { eng = eng || st.e || ''; land = st.p || ''; tier = st.w || ''; }
    } catch (e) {}
    var gref = /(^|\.)google\.[a-z.]+$/.test((function () { try { return new URL(d.referrer).hostname; } catch (e) { return ''; } })());
    var now = classify(q.get('ai_referral_engine')) || classify(q.get('utm_source')) || classify(d.referrer) ||
      (gref ? (/^\/(research|tools)\//.test(path) ? 'google_search_geo_page' : 'google') : '');
    /* plain Google never replaces an AI engine that is already remembered for this visitor */
    if (now && now !== eng && !(now === 'google' && eng)) { eng = now; land = path; fresh = 1; }
    if (/^(scale-1|whale-2-4|whale-5plus)$/.test(q.get('utm_term') || '')) tier = q.get('utm_term');
    function save() {
      try { sessionStorage.setItem(KEY, eng); } catch (e) {}
      try { if (eng) localStorage.setItem(LKEY, JSON.stringify({ e: eng, p: land || path, w: tier, t: +new Date() })); } catch (e) {}
    }
    if (eng) save();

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
            var loadTag = function () {
              if (d.querySelector('script[src*="googletagmanager.com/gtag/js"]')) return;
              var s = d.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID; d.head.appendChild(s);
            };
            if (w.requestIdleCallback) w.requestIdleCallback(loadTag, { timeout: 1800 }); else w.addEventListener('load', loadTag);
          }
          gt('js', new Date());
        }
        gt('config', ID, { allow_google_signals: false, allow_ad_personalization_signals: false,
          brand_host: host === 'aichauffeur.ai' ? 'aic' : host === 'ai100x.ai' ? 'ai100x' : 'ava' });
      }
      var BR = String(w.GA4_BRIDGE_ID || d.documentElement.getAttribute('data-ga4-bridge-id') || '');
      if (/^G-[A-Z0-9]{4,}$/i.test(BR) && BR !== ID) gt('config', BR, { allow_google_signals: false, allow_ad_personalization_signals: false });
    }
    var last = {};
    function ev(n, p) {
      try {
        if (!ID) return;
        var k = n + '|' + (p && (p.tier || p.box || p.video_id) || ''), t = +new Date();
        if (last[k] && t - last[k] < 800) return; last[k] = t;
        p = p || {}; p.send_to = ID; if (eng) { p.ai_referral_engine = eng; p.ai_landing_path = land || path; }
        if (tier && !p.whale_tier) p.whale_tier = tier;
        gt('event', n, p);
      } catch (e) {}
    }
    w.AVA_ANALYTICS = { event: ev, engine: function () { return eng; }, landing: function () { return land; }, classify: classify };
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
      [['utm_source', eng], ['utm_medium', own ? '' : (eng === 'google' ? 'search' : 'ai_referral')], ['ai_referral_engine', eng], ['ai_landing_path', land]].forEach(function (p) {
        if (p[1] && !sp.has(p[0])) { sp.set(p[0], p[1]); c = 1; }
      });
      if (c) a.setAttribute('href', u.origin === L.origin && a.getAttribute('href').charAt(0) === '/' ? u.pathname + u.search + u.hash : u.href);
    }
    function tagAll() { try { [].forEach.call(d.querySelectorAll('a[href*="/book"]'), tag); } catch (e) {} }
    if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', tagAll); else tagAll();
    w.addEventListener('load', tagAll);

    /* ---- 180-second phone bridge: one anonymous beacon per tap ---- */
    function beacon(h) {
      try {
        if (T.noload) return;
        var u = host === 'aivoiceagency.ai' ? '/api/_analytics/call-intent' : 'https://aivoiceagency.ai/api/_analytics/call-intent';
        var body = JSON.stringify({ v: 2, host: host, line: String(h).replace(/\D/g, '').slice(-4), engine: eng || 'none',
          landing: land || path, page: path, whale_tier: tier || '', t: +new Date() });
        var b = new Blob([body], { type: 'text/plain' });
        if (!(w.navigator.sendBeacon && w.navigator.sendBeacon(u, b))) fetch(u, { method: 'POST', body: body, keepalive: true, mode: 'no-cors', credentials: 'omit' });
      } catch (e) {}
    }

    /* ---- /book: the calendar frame carries the engine; 1-tap "How did you find us?" ---- */
    if (BOOK.test(path)) {
      var frameTag = function () {
        try {
          if (!eng) return;
          [].forEach.call(d.querySelectorAll('iframe[src*="widget/booking"]'), function (f) {
            var u = new URL(f.getAttribute('src'), L.href), sp = u.searchParams;
            if (sp.has('ai_referral_engine')) return;
            sp.set('ai_referral_engine', eng); if (land) sp.set('ai_landing_path', land);
            if (!sp.has('utm_term') && tier) sp.set('utm_term', tier);
            f.setAttribute('src', u.href);
          });
        } catch (e) {}
      };
      var pills = function () {
        try {
          var at = d.querySelector('.bk-after'); if (!at || d.querySelector('[data-found-us]')) return;
          var box = d.createElement('div'); box.setAttribute('data-found-us', '');
          box.style.cssText = 'margin:20px 0;display:flex;flex-wrap:wrap;gap:8px;align-items:center';
          var h = d.createElement('p'); h.id = 'found-us-h'; h.textContent = 'How did you find us? (optional, one tap)';
          h.style.cssText = 'flex-basis:100%;margin:0 0 4px;font-size:15px;font-weight:600';
          box.setAttribute('role', 'group'); box.setAttribute('aria-labelledby', 'found-us-h'); box.appendChild(h);
          [['ai_chat', 'An AI chat app'], ['google', 'Google search'], ['maps', 'Google Maps or reviews'],
            ['friend', 'A friend or partner'], ['social', 'Social media'], ['other', 'Something else']].forEach(function (o) {
            var b = d.createElement('button'); b.type = 'button'; b.textContent = o[1]; b.setAttribute('aria-pressed', 'false');
            b.style.cssText = 'min-height:44px;padding:8px 14px;font:inherit;font-size:15px;border:1.5px solid currentColor;border-radius:0;background:transparent;color:inherit;cursor:pointer';
            b.addEventListener('click', function () {
              [].forEach.call(box.querySelectorAll('button'), function (x) { x.setAttribute('aria-pressed', String(x === b)); x.style.fontWeight = x === b ? '700' : '400'; });
              ev('source_pill_select', { self_source: o[0], attribution_bridge: 'self_reported_pill' });
              if (!eng || /^self_reported:/.test(eng)) { eng = 'self_reported:' + o[0]; land = land || path; save(); }
            });
            box.appendChild(b);
          });
          at.insertBefore(box, at.firstChild);
        } catch (e) {}
      };
      if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', function () { frameTag(); pills(); }); else { frameTag(); pills(); }
    }

    /* ---- key events ---- */
    function up(t, sel) { return t && t.closest ? t.closest(sel) : null; }
    d.addEventListener('click', function (e) {
      try {
        var a = up(e.target, 'a[href]'); if (!a) return;
        var h = a.getAttribute('href') || '';
        if (/^tel:/i.test(h)) { beacon(h); return ev('call_live_tap', { target_line: h.replace(/\D/g, '').slice(-4), attribution_bridge: 'tap_window_180s' }); }
        tag(a);
        var u = bookUrl(a) || (/widget\/booking/.test(h) ? new URL(h, L.href) : null);
        var term = u && u.searchParams.get('utm_term') || '';
        if (/^(whale|scale)/i.test(term)) { tier = term; save(); ev('book_whale_tier_click', { tier: term, whale_tier: term }); }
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
    /* v3 (Dec 14 2026): click & exit drop-off radar for the CEO Live Pulse board.
       scroll_depth at 25/50/75/90 % (once each), and one page_exit when the tab hides or closes, carrying the
       deepest scroll, seconds on page and the last element tapped (its data-event, else a short label). No personal data. */
    (function () {
      var marks = [25, 50, 75, 90], hit = {}, deep = 0, t0 = +new Date(), lastEl = '', sent = false;
      function label(el) {
        for (var i = 0; el && i < 4; i++, el = el.parentElement) {
          if (el.getAttribute && el.getAttribute('data-event')) return el.getAttribute('data-event').slice(0, 60);
          if (/^(A|BUTTON|SUMMARY|INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) return (el.tagName.toLowerCase() + ':' + String(el.id || el.textContent || el.name || '').replace(/\s+/g, ' ').trim()).slice(0, 60);
        }
        return '';
      }
      function onScroll() {
        var h = Math.max(1, d.documentElement.scrollHeight - w.innerHeight), pct = Math.min(100, Math.round((w.scrollY || 0) / h * 100));
        if (pct > deep) deep = pct;
        for (var i = 0; i < marks.length; i++) if (pct >= marks[i] && !hit[marks[i]]) { hit[marks[i]] = 1; ev('scroll_depth', { percent_scrolled: marks[i], page_path: path }); }
      }
      w.addEventListener('scroll', onScroll, { passive: true });
      d.addEventListener('click', function (e) { var l = label(e.target); if (l) lastEl = l; }, true);
      function exit() {
        if (sent) return; sent = true;
        ev('page_exit', { page_path: path, max_scroll: deep, seconds_on_page: Math.round((+new Date() - t0) / 1000), last_click: lastEl || 'none', transport_type: 'beacon' });
      }
      d.addEventListener('visibilitychange', function () { if (d.visibilityState === 'hidden') exit(); });
      w.addEventListener('pagehide', exit);
    })();
    w.addEventListener('ava:track', function (e) {
      var o = (e && e.detail) || {}, n = String(o.event || ''), p = {};
      if (!/^[a-z][a-z0-9_]{1,39}$/.test(n)) return;
      for (var k in o) if (k !== 'event' && /^[a-z][a-z0-9_]{0,39}$/.test(k) && /^(string|number|boolean)$/.test(typeof o[k])) p[k] = typeof o[k] === 'string' ? o[k].slice(0, 100) : o[k];
      ev(n, p);
    });
  } catch (e) { /* analytics never breaks the page */ }
})(window, document);
