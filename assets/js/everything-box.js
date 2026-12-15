/* everything-box.js · the Top Chat Box ("Everything Box"), plain vanilla JS.
   Typed questions go to /api/ask, the one shared answer service for aivoiceagency.ai, ai100x.ai and
   aichauffeur.ai (compiled brain of live site answers; live search answers only when the server has a key,
   inside a hard daily cap). Starter pills, pain boxes and follow-up chips use the approved answer cards
   printed in the page (<script type="application/json" id="eb-data">). If /api/ask is slow or blocked,
   the box answers from those cards instead, so it always answers.
   Voice: the "Talk" control loads the browser-call script only on first use (0 KB at page load).
   Call back: the button stays off until the visitor ticks the consent box. */
(function () {
  'use strict';
  var root = document.getElementById('eb');
  var dataEl = document.getElementById('eb-data');
  if (!root || !dataEl) return;
  var D = JSON.parse(dataEl.textContent);
  var rm = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
  var $ = function (s, p) { return (p || root).querySelector(s); };
  var $$ = function (s, p) { return [].slice.call((p || root).querySelectorAll(s)); };
  var form = $('#askf'), q = $('#askq'), ans = $('#eb-ans'), think = $('#eb-think');
  var thb = $('.think-b', think), thl = $('.think-t', think), ol = $('.think-l', think);
  var asks = 0, MAX_ASKS = 12, MAX_LEN = 280;
  var API = root.getAttribute('data-ask-api') || '/api/ask';
  if (!document.getElementById('eb-src-css')) {
    var st = document.createElement('style'); st.id = 'eb-src-css';
    st.textContent = '.acard .srcs{margin:8px 0 0;padding-left:18px;font-size:14px;line-height:1.5}.acard .srcs a{color:inherit;text-decoration:underline;text-underline-offset:3px}';
    document.head.appendChild(st);
  }
  var BRAND = root.getAttribute('data-brand') || (/ai100x/.test(location.hostname) ? 'ai100x' : 'ava');

  /* ---- rotating placeholder: stops on focus, static under reduced motion ---- */
  var pi = 0;
  if (!rm && D.placeholders && D.placeholders.length > 1) {
    setInterval(function () {
      if (document.activeElement === q || q.value) return;
      pi = (pi + 1) % D.placeholders.length; q.placeholder = D.placeholders[pi];
    }, 4000);
  }

  /* ---- sticky thumb bar steps aside while typing ---- */
  q.addEventListener('focus', function () { document.body.classList.add('typing'); });
  q.addEventListener('blur', function () { document.body.classList.remove('typing'); });

  /* ---- thinking steps: three owner-readable steps, about 650 ms, then folds ---- */
  var stop = null;
  function setOpen(on) {
    think.classList.toggle('open', on);
    thb.setAttribute('aria-expanded', on ? 'true' : 'false');
    if (think.classList.contains('done')) thl.textContent = on ? 'Hide thinking steps' : 'See thinking steps (' + D.steps.length + ')';
  }
  thb.addEventListener('click', function () { setOpen(!think.classList.contains('open')); });
  function run(cb) {
    if (stop) stop();
    think.hidden = false; think.classList.remove('done'); think.classList.add('busy');
    ol.innerHTML = ''; thl.textContent = 'Working on it'; setOpen(true);
    var i = 0, t = null, over = false;
    function add() { var li = document.createElement('li'); li.textContent = D.steps[i]; ol.appendChild(li); if (i > 0) ol.children[i - 1].className = 'ok'; i++; }
    function end() {
      if (over) return; over = true; clearTimeout(t);
      while (i < D.steps.length) add();
      [].forEach.call(ol.children, function (l) { l.className = 'ok'; });
      think.classList.remove('busy'); think.classList.add('done'); setOpen(false); stop = null; cb();
    }
    stop = end;
    if (rm) { end(); return; }
    (function tick() { if (i < D.steps.length) { add(); t = setTimeout(tick, 215); } else { t = setTimeout(end, 5); } })();
  }

  /* ---- BLACK-BOX LAW (Shane, Dec 12 2026): answer WHAT it does, never HOW we build it. Same list as
     tools/blackbox_guard.py, api/_ask/blackbox.js and CLAUDE.md. Customer-owned tools stay allowed. ---- */
  var BB_DENY = ['Gemini', 'Carbon', 'Neon', 'Claude', 'Claude Code', 'Opus', 'Fable', 'Duet', 'ChatGPT', 'Codex',
    'Grok', 'Perplexity', 'Retell', 'Tell-1', 'Conductor', 'n8n', 'GoHighLevel', 'Doppler', 'Vercel',
    'Higgsfield', 'HyperFrames', 'onetake', 'OpenMotion', 'git worktree', 'system prompt', 'prompt engineering'];
  var BB_CASE = { Carbon: 1, Neon: 1, Opus: 1, Fable: 1, Duet: 1, Conductor: 1, Codex: 1, Grok: 1 };
  var BB_RX = BB_DENY.concat(['Go High Level', 'HighLevel', 'Tell 1', 'Anthropic', 'OpenAI', 'GPT', 'LLM']).map(function (t) {
    return new RegExp('(^|[^\\w-])' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '[\\s-]+') + '(?!\\w)', BB_CASE[t] ? '' : 'i');
  });
  var BB_HOW = /(what|which)\s+(ai|model|llm|software|platform|tech|stack|tools?|engine|vendor|provider)\b.*\b(use|run|built|power|behind|under)|\bhow\s+(do|did|does|is|are)\s+(you|it|they|this)\s+(build|built|make|made|train|trained|program|coded)|tech(nology)?\s+stack|under\s+the\s+hood|\bwho\s+(makes|built|powers)\b/i;
  var BB_CARD = 'Our systems run on proprietary enterprise voice infrastructure \u2014 tell me about your phone volume or locations and I\u2019ll map how it works for your team.';
  function blackbox(text) { return BB_HOW.test(text) || BB_RX.some(function (r) { return r.test(text); }); }

  /* ---- card matcher: approved cards only ---- */
  function match(text) {
    var t = ' ' + text.toLowerCase().replace(/[^a-z0-9$ ]+/g, ' ') + ' ', best = null, score = 0;
    D.cards.forEach(function (c) {
      var s = 0;
      c.k.forEach(function (w) { if (t.indexOf(w) > -1) s += w.length > 5 ? 2 : 1; });
      if (s > score) { score = s; best = c; }
    });
    return best;
  }
  function byId(id) { for (var i = 0; i < D.cards.length; i++) if (D.cards[i].id === id) return D.cards[i]; return null; }
  function stream(el, text) {
    if (rm) { el.textContent = text; return; }
    var w = text.split(' '), i = 0; el.textContent = '';
    (function tick() { if (i < w.length) { el.textContent += (i ? ' ' : '') + w[i++]; setTimeout(tick, 18); } })();
  }
  function drop(id) { var e = ans.querySelector('[data-id="' + id + '"]'); if (e) e.remove(); }
  function render(id, title, card) {
    drop(id);
    var d = document.createElement('div'); d.className = 'acard'; d.setAttribute('data-id', id);
    var h = document.createElement('div'); h.className = 'q'; h.textContent = title;
    var p = document.createElement('p'); d.appendChild(h); d.appendChild(p);
    var text = card ? card.a : D.fallback; stream(p, text);
    var ups = card && card.f ? card.f : D.fallbackUps;
    if (ups && ups.length) {
      var m = document.createElement('div'); m.className = 'more';
      ups.forEach(function (cid) {
        var c = byId(cid); if (!c) return;
        var b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = c.t;
        b.addEventListener('click', function () { ask(c.t, c); });
        m.appendChild(b);
      });
      d.appendChild(m);
    }
    if (card && window.AskGrounding && window.AskGrounding.render(d, card)) { /* source chips: everything-box-grounding.js */ }
    else if (card && card.sources && card.sources.length) {
      var src = document.createElement('ul'); src.className = 'srcs';
      card.sources.forEach(function (x) {
        if (!/^https:\/\//.test(x.url)) return;
        var li = document.createElement('li'), a = document.createElement('a');
        a.href = x.url; a.target = '_blank'; a.rel = 'noopener nofollow'; a.textContent = x.title || 'Source';
        li.appendChild(a); src.appendChild(li);
      });
      d.appendChild(src);
    }
    if (card && card.suggest && !d.querySelector('.ask-grounding')) { /* Google Search Suggestions, shown as Google sends them, in a sandboxed frame */
      var fr = document.createElement('iframe'); fr.className = 'gsugg'; fr.title = 'Google Search suggestions';
      fr.setAttribute('sandbox', 'allow-popups allow-popups-to-escape-sandbox'); fr.setAttribute('loading', 'lazy');
      fr.style.cssText = 'display:block;width:100%;height:64px;border:0;margin-top:8px';
      fr.srcdoc = '<base target="_blank">' + card.suggest; d.appendChild(fr);
    }
    ans.insertBefore(d, ans.firstChild);
    while (ans.children.length > 4) ans.removeChild(ans.lastChild);
    if (card && typeof card.flow === 'number') document.dispatchEvent(new CustomEvent('t27:flow', { detail: card.flow }));
  }
  function ask(text, forced) {
    text = String(text || '').slice(0, MAX_LEN).trim(); if (!text) return;
    if (asks >= MAX_ASKS) { render('ask', text, { a: D.capped, f: [] }); return; }
    asks++;
    var card = forced || (blackbox(text) ? { a: BB_CARD, f: [] } : null);
    if (card || !window.fetch) { card = card || match(text); run(function () { render('ask', text, card); }); return; }
    /* the shared brain: ask /api/ask while the thinking steps run; fall back to the page's cards */
    var got = null, shown = false, stepsDone = false;
    function show() {
      if (shown || !stepsDone || got === null) return; shown = true;
      var j = got, c = null;
      if (j && j.ok && j.reply) c = (j.id && byId(j.id)) || { a: j.reply, f: D.fallbackUps, sources: j.sources, suggest: j.suggest };
      render('ask', text, c || match(text));
      think.classList.remove('busy');
    }
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); if (got === null) { got = false; show(); } }, 6000);
    fetch(API, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, signal: ctl ? ctl.signal : undefined,
      body: JSON.stringify({ q: text, brand: BRAND, page: location.pathname }) })
      .then(function (r) { return r.ok ? r.json() : false; })
      .catch(function () { return false; })
      .then(function (j) { clearTimeout(timer); if (got === null) { got = j; show(); } });
    run(function () { stepsDone = true; if (got === null) { think.classList.add('busy'); thl.textContent = 'Working on it'; } show(); });
  }
  /* ---- 1-TAP ASK (Dec 13 2026): Ask or Enter on an empty box runs the question shown in the box.
     The shown question is copied into the box first, so the visitor sees what was asked. ---- */
  function oneTap(el) {
    var v = String(el.value || '').trim();
    if (!v) { v = String(el.getAttribute('placeholder') || '').replace(/(…|\.\.\.)\s*$/, '').trim(); if (v) el.value = v; }
    if (el.__tapHint) el.__tapHint.hidden = !!String(el.value || '').trim();
    return v;
  }
  function tapHint(el, after) {
    if (!document.getElementById('tap-hint-css')) {
      var cs = document.createElement('style'); cs.id = 'tap-hint-css';
      cs.textContent = '.tap-hint{margin:8px 0 0;font-size:14px;line-height:1.4;font-weight:600;letter-spacing:.01em;opacity:.78}.tap-hint[hidden]{display:none}';
      document.head.appendChild(cs);
    }
    var h = document.createElement('p'); h.className = 'tap-hint'; h.setAttribute('aria-hidden', 'true');
    h.textContent = 'Tap Ask to run this question →';
    after.parentNode.insertBefore(h, after.nextSibling); el.__tapHint = h;
    el.addEventListener('input', function () { h.hidden = !!el.value.trim(); });
  }
  tapHint(q, form);
  form.addEventListener('submit', function (e) { e.preventDefault(); ask(oneTap(q)); });
  /* 2-row box: Enter sends, Shift+Enter makes a new line */
  if (q.tagName === 'TEXTAREA') q.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(oneTap(q)); }
  });

  /* ---- starter pills: one tap puts the question in and answers it ---- */
  $$('[data-ask]').forEach(function (b) {
    b.addEventListener('click', function () {
      $$('[data-ask]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      q.value = b.getAttribute('data-ask'); ask(q.value, byId(b.getAttribute('data-card')));
    });
  });

  /* ---- one-sentence configurator (AI100X): two pickers make the question ---- */
  var cfg = $('[data-config]');
  if (cfg) {
    var sel = $$('select', cfg);
    sel.forEach(function (x) {
      x.addEventListener('change', function () {
        var kind = sel[0].value.toLowerCase(), n = sel[1].value.toLowerCase();
        q.value = 'I run a ' + kind + ' across ' + n + '. How would this work?';
        ask(q.value, byId('agents'));
      });
    });
  }

  /* ---- owner pain checkboxes: each tick adds its own answer card ---- */
  $$('.pain input').forEach(function (c) {
    c.addEventListener('change', function () {
      var card = byId(c.value), id = 'pain-' + c.value, label = c.parentNode.textContent.trim();
      if (!c.checked) { drop(id); return; }
      run(function () { if (c.checked) render(id, label, card); });
    });
  });

  /* ---- Talk: browser call script loads on first use only; phones dial as always ---- */
  var talk = $('[data-talk]'), talkSrc = root.getAttribute('data-talk-src');
  var touch = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') || navigator.maxTouchPoints > 1;
  if (talk && talkSrc && !touch) {
    var loaded = false;
    talk.addEventListener('click', function (e) {
      if (loaded) return;
      e.preventDefault(); e.stopPropagation(); loaded = true;
      var s = document.createElement('script'); s.src = talkSrc;
      s.onload = function () { talk.click(); };
      s.onerror = function () { location.href = talk.href; };
      document.head.appendChild(s);
    }, true);
  }

  /* ---- Call Me Back: explicit consent first (Dec 14 2026 fix) ----
     Any US format works: 4808009511, 14808009511, +1 480 800 9511, (480) 800-9511.
     The tap always shows a live state at once, then posts to /api/callback. If the demo call is on its way the
     note says so; if not (or the network fails) a 1-tap button rings the live AI phone agent. Never silent. */
  function usDigits(v) { var d = String(v || '').replace(/\D/g, ''); if (d.length === 11 && d.charAt(0) === '1') d = d.slice(1); return d; }
  function usOk(d) { return /^[2-9]\d{2}[2-9]\d{6}$/.test(d); }
  var cbBtn = $('[data-callback]'), drawer = $('#eb-cb');
  if (cbBtn && drawer) {
    var box = $('#eb-consent', drawer), go = $('#eb-cb-go', drawer), tel = $('#eb-tel', drawer), note = $('#eb-cb-note', drawer);
    var CB_API = root.getAttribute('data-callback-api') || '/api/callback';
    var LINE = root.getAttribute('data-line') || '414-240-8930', LINE_TEL = '+1' + LINE.replace(/\D/g, '').slice(-10);
    var ring = document.createElement('a'); ring.className = 'btn pri eb-ring'; ring.hidden = true;
    if (!document.getElementById('eb-ring-css')) { var rcs = document.createElement('style'); rcs.id = 'eb-ring-css'; rcs.textContent = '.eb-ring{display:flex;align-items:center;justify-content:center;min-height:48px;margin-top:12px;text-align:center;white-space:normal}.eb-ring[hidden]{display:none!important}'; document.head.appendChild(rcs); }
    ring.setAttribute('data-event', 'tel_tap_callback'); ring.href = 'tel:' + LINE_TEL; ring.textContent = 'Tap to Ring Our AI Phone Agent · ' + LINE;
    note.parentNode.insertBefore(ring, note.nextSibling);
    /* anti-spam shield (Dec 15 2026): a hidden honeypot field people never see, plus the time the box was open */
    var hp = document.createElement('input'); hp.type = 'text'; hp.name = 'company_site'; hp.tabIndex = -1; hp.autocomplete = 'off';
    hp.setAttribute('aria-hidden', 'true'); hp.style.cssText = 'position:absolute;left:-9999px;width:1px;height:1px;opacity:0';
    drawer.appendChild(hp);
    var openedAt = 0, tick = null;
    cbBtn.addEventListener('click', function () {
      var on = drawer.hidden; drawer.hidden = !on; cbBtn.setAttribute('aria-expanded', on ? 'true' : 'false');
      if (on) { tel.focus(); if (!openedAt) openedAt = Date.now(); }
    });
    function ready() { var ok = box.checked && usOk(usDigits(tel.value)); go.setAttribute('aria-disabled', ok ? 'false' : 'true'); return ok; }
    box.addEventListener('change', ready); tel.addEventListener('input', ready);
    var busy = false;
    function done(msg, showRing, t) {
      busy = false; go.removeAttribute('aria-busy'); go.textContent = 'Call Me Now';
      note.textContent = msg; ring.hidden = !showRing;
      if (t) { ring.href = 'tel:' + t; }
    }
    go.addEventListener('click', function () {
      if (busy) return;
      var d = usDigits(tel.value);
      if (!box.checked) { note.textContent = 'Tick the box first. We only call when you ask.'; return; }
      if (!usOk(d)) { note.textContent = 'Type a 10-digit US phone number, like 414-555-0123.'; return; }
      busy = true; go.setAttribute('aria-busy', 'true'); go.textContent = 'Sending…'; ring.hidden = true;
      note.textContent = 'Sending your request for (' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6) + '…';
      if (!window.fetch) { done('Tap below and our AI phone agent picks up right now.', true); return; }
      var ctl = window.AbortController ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 8000);
      fetch(CB_API, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, signal: ctl ? ctl.signal : undefined,
        body: JSON.stringify({ phone: d, consent: true, brand: BRAND, page: location.pathname, hp: hp.value, ms: openedAt ? Date.now() - openedAt : 0 }) })
        .then(function (r) { return r.json().catch(function () { return null; }); })
        .then(function (j) {
          clearTimeout(timer);
          if (!j) { done('Tap below and our AI phone agent picks up right now.', true); return; }
          if (j.mode === 'queued') {
            /* live 5-second countdown while the demo call is placed; the tap-to-ring button waits as a backup */
            done('', false, j.tel); busy = true; go.setAttribute('aria-disabled', 'true');
            var n = j.ring_in || 5, from = j.from || LINE;
            if (tick) clearInterval(tick);
            note.textContent = 'Ringing your phone now from ' + from + ' · ' + n;
            tick = setInterval(function () {
              n -= 1;
              if (n > 0) { note.textContent = 'Ringing your phone now from ' + from + ' · ' + n; return; }
              clearInterval(tick); tick = null; busy = false; ready();
              note.textContent = 'Ringing your phone now from ' + from + '. Pick up to hear it work. No ring? Tap below.';
              ring.hidden = false;
            }, 1000);
            if (window.gtag) try { window.gtag('event', 'callback_ring_queued', { brand: BRAND }); } catch (e) {}
            return;
          }
          done(j.msg || 'Tap below and our AI phone agent picks up right now.', true, j.tel);
        })
        .catch(function () { clearTimeout(timer); done('Tap below and our AI phone agent picks up right now.', true); });
    });
    if (location.hash === '#callback') { cbBtn.click(); root.scrollIntoView({ block: 'start' }); }
  }

  /* ---- warm links: ?p= (public company fields only) and ?call_id= (signed, from the after-call page) ---- */
  var warm = document.getElementById('eb-warm');
  try {
    var qs = new URLSearchParams(location.search), p = qs.get('p'), cid = qs.get('call_id'), k = qs.get('k');
    /* ?q= from the after-call page (call_id rides along): the question is put in the box, never sent on its own. */
    var pre = qs.get('q'); if (pre && q && !q.value) q.value = String(pre).replace(/[<>]/g, '').slice(0, MAX_LEN);
    var api = root.getAttribute('data-context-api');
    if (warm && api && p && /^[a-z0-9-]{2,60}$/.test(p)) {
      fetch(api + '/prospect-context?p=' + encodeURIComponent(p)).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        if (!j || !j.business_name) return;
        warm.textContent = 'Prepared for ' + j.business_name + (j.city ? ' · ' + j.city : ''); warm.classList.add('on');
        var pill = j.industry_pill && root.querySelector('[data-card="' + j.industry_pill + '"]'); if (pill) pill.setAttribute('aria-pressed', 'true');
      }).catch(function () {});
    } else if (warm && api && cid && k && /^[A-Za-z0-9_-]{6,80}$/.test(cid)) {
      fetch(api + '/call-context?call_id=' + encodeURIComponent(cid) + '&k=' + encodeURIComponent(k)).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        if (!j || !j.ok) return;
        warm.textContent = 'Picking up right where your phone call left off'; warm.classList.add('on');
        (j.pains || []).forEach(function (v) { var c = root.querySelector('.pain input[value="' + v + '"]'); if (c && !c.checked) c.click(); });
      }).catch(function () {});
    }
  } catch (e) {}
})();
