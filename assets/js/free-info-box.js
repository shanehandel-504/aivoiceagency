/* free-info-box.js · the Free Business Info & Calculator Box. Plain vanilla JS, zero login, $0.
   Owners get free, plain-English operating answers and calculators that use only their own numbers.
   Zero pitch: every answer card ends with one quiet line, and nothing else sells.
   Calculators and the page's own answer cards run in the page (<script type="application/json" id="fib-data">);
   a question those cards do not cover goes to /api/ask, the shared brain for all three sites. Styles are injected once, using the page's
   own color tokens when it has them. */
(function () {
  'use strict';
  var root = document.querySelector('[data-fib]'), dataEl = document.getElementById('fib-data');
  if (!root || !dataEl) return;
  var D = JSON.parse(dataEl.textContent);
  var $ = function (s, p) { return (p || root).querySelector(s); };
  var $$ = function (s, p) { return [].slice.call((p || root).querySelectorAll(s)); };
  var form = $('form'), q = $('#fib-q'), out = $('.fib-out');
  var QUIET_HTML = 'Want this handled automatically on live calls? Built by #AIVoiceAgency · <a href="tel:+14142408930" data-event="tel_tap_fib">Hear a live call</a> or <a href="#fib-q" data-fib-again>keep searching free above</a>.';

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

  if (!document.getElementById('fib-css')) {
    var st = document.createElement('style'); st.id = 'fib-css';
    st.textContent = [
      '.fib{--f-ink:var(--ink,#090A0D);--f-body:var(--body,#344054);--f-rule:var(--rule,#DCDCD5);--f-acc:var(--acc,#E63926);--f-card:var(--card,var(--white,#FFFFFF));margin-top:40px}',
      '.fib .fib-eye{font-size:13px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:var(--f-body)}',
      '.fib h2{margin-top:12px}',
      '.fib .fib-lede{margin-top:14px;max-width:62ch;color:var(--f-body)}',
      '.fib form{display:grid;gap:10px;margin-top:24px;max-width:860px}',
      '.fib textarea,.fib input[type="search"]{display:block;width:100%;min-height:76px;resize:none;padding:12px 16px;border:2px solid var(--f-ink);border-radius:0;background:var(--f-card);color:var(--f-ink);font:inherit;font-size:17px;line-height:1.4;min-width:0}',
      '.fib .fib-act{display:flex;flex-wrap:wrap;gap:8px;align-items:center}',
      '.fib .fib-btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:10px 18px;border:1.5px solid var(--f-ink);border-radius:999px;background:transparent;color:var(--f-ink);font:inherit;font-size:16px;font-weight:600;text-decoration:none}',
      '.fib .fib-go{margin-left:auto;min-height:48px;padding:12px 28px;border:2px solid var(--f-acc);border-radius:999px;background:var(--f-acc);color:#FFFFFF;font:inherit;font-weight:700;cursor:pointer}',
      '.fib .fib-pills{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}',
      '.fib .fib-pill{min-height:48px;padding:10px 16px;border:1px solid var(--f-ink);border-radius:0;background:transparent;color:var(--f-ink);font:inherit;font-size:15px;font-weight:500;cursor:pointer;text-align:left}',
      '.fib .fib-pill[aria-pressed="true"]{background:var(--f-ink);color:#FFFFFF}',
      '.fib .fib-out{display:grid;gap:12px;margin-top:20px;max-width:860px}',
      '.fib .fib-card{border:1px solid var(--f-rule);border-left:4px solid var(--f-acc);background:var(--f-card);padding:24px}',
      '.fib .fib-card h3{font-size:20px;line-height:1.3;color:var(--f-ink)}',
      '.fib .fib-card p,.fib .fib-card li{margin-top:10px;color:var(--f-body);max-width:68ch}',
      '.fib .fib-card ol{margin:10px 0 0;padding-left:22px;list-style:decimal}',
      '.fib .fib-calc{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-top:16px}',
      '.fib .fib-calc label{display:grid;gap:6px;font-size:15px;font-weight:600;color:var(--f-ink)}',
      '.fib .fib-calc input{min-height:48px;padding:10px 12px;border:1px solid var(--f-ink);border-radius:0;background:#FFFFFF;color:var(--f-ink);font:inherit}',
      '.fib .fib-res{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin-top:16px}',
      '.fib .fib-res div{border-top:2px solid var(--f-ink);padding-top:10px}',
      '.fib .fib-res b{display:block;font-size:26px;line-height:1.15;color:var(--f-ink)}',
      '.fib .fib-res span{display:block;margin-top:4px;font-size:15px;color:var(--f-body)}',
      '.fib .fib-quiet{margin-top:18px;padding-top:12px;border-top:1px solid var(--f-rule);font-size:15px;color:var(--f-body)}',
      '.fib .fib-quiet a{color:var(--f-ink);font-weight:600;text-underline-offset:3px;display:inline-block;min-height:24px}',
      '.fib .fib-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}',
      '@media (max-width:767px){.fib .fib-btn{flex:1 1 0}.fib .fib-go{flex:1 0 100%;margin-left:0}.fib .fib-card{padding:18px}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function num(v) { var n = parseFloat(String(v).replace(/[^0-9.]/g, '')); return isFinite(n) && n > 0 ? n : 0; }
  function usd(x) { return '$' + Math.round(x).toLocaleString('en-US'); }
  function whole(x) { return Math.round(x).toLocaleString('en-US'); }

  /* ---- calculators: the owner's own numbers in, plain answers out. No outside stats. ---- */
  var F = {
    missed: function (v) { // calls a week, % missed, % of answered calls that book, average job
      var m = v.calls * 4.33 * Math.min(100, v.missed) / 100, jobs = m * Math.min(100, v.book) / 100;
      return [[whole(m), 'more calls answered a month'], [whole(jobs), 'jobs those calls could book'], [usd(jobs * v.job), 'a month in jobs, at your numbers']];
    },
    speed: function (v) { // leads a month, % reached now, % reached with a fast callback (your guess), % that buy, average job
      var now = v.leads * Math.min(100, v.now) / 100, fast = v.leads * Math.min(100, v.fast) / 100;
      var gain = Math.max(0, fast - now) * Math.min(100, v.close) / 100;
      return [[whole(now) + ' → ' + whole(fast), 'leads you talk to each month'], [whole(gain), 'extra sales a month, at your close rate'], [usd(gain * v.job), 'a month, using only your numbers']];
    },
    cover: function (v) { // people on the phones, hours each a week
      var h = Math.min(168, v.staff * v.hours);
      return [[whole(h) + ' of 168', 'hours a week someone can pick up'], [whole(168 - h), 'hours a week the phone rings to nobody'], [whole((168 - h) / 7), 'uncovered hours a day, on average']];
    },
    appt: function (v) { // leads a month, % that set an appointment, % of appointments that sign, average contract
      var a = v.leads * Math.min(100, v.set) / 100, s = a * Math.min(100, v.sign) / 100;
      return [[whole(a), 'appointments a month'], [whole(s), 'signed jobs a month'], [usd(v.leads ? s * v.job / v.leads : 0), 'what each new lead is worth to you']];
    }
  };

  function calcCard(c) {
    var C = D.calcs[c.calc], box = el('div', 'fib-calc'), res = el('div', 'fib-res'), ins = {};
    C.fields.forEach(function (f) {
      var l = el('label'), i = document.createElement('input');
      i.type = 'text'; i.inputMode = 'decimal'; i.value = f.v; i.id = 'fib-' + c.id + '-' + f.id; l.htmlFor = i.id;
      l.appendChild(document.createTextNode(f.l)); l.appendChild(i); box.appendChild(l); ins[f.id] = i;
    });
    function run() {
      var v = {}; Object.keys(ins).forEach(function (k) { v[k] = num(ins[k].value); });
      res.textContent = '';
      F[C.f](v).forEach(function (r) { var d = el('div'); d.appendChild(el('b', null, r[0])); d.appendChild(el('span', null, r[1])); res.appendChild(d); });
    }
    box.addEventListener('input', run); run();
    var wrap = el('div'); wrap.appendChild(box); wrap.appendChild(res);
    if (C.note) wrap.appendChild(el('p', null, C.note));
    return wrap;
  }

  function render(c, asked) {
    var d = el('article', 'fib-card'); d.setAttribute('data-id', c.id);
    d.appendChild(el('h3', null, asked || c.t));
    if (c.a) d.appendChild(el('p', null, c.a));
    if (c.steps) { var ol = el('ol'); c.steps.forEach(function (s) { ol.appendChild(el('li', null, s)); }); d.appendChild(ol); }
    if (c.calc && D.calcs[c.calc]) d.appendChild(calcCard(c));
    if (window.AskGrounding) window.AskGrounding.render(d, c); /* web source chips, only on live web answers */
    var qt = el('p', 'fib-quiet'); qt.innerHTML = QUIET_HTML; d.appendChild(qt);
    var old = out.querySelector('[data-id="' + c.id + '"]'); if (old) out.removeChild(old);
    out.insertBefore(d, out.firstChild);
    while (out.children.length > 3) out.removeChild(out.lastChild);
  }

  var lastScore = 0;
  function match(text) {
    var t = ' ' + text.toLowerCase().replace(/[^a-z0-9$ ]+/g, ' ') + ' ', best = null, score = 0;
    D.cards.forEach(function (c) {
      var s = 0; c.k.forEach(function (w) { if (t.indexOf(w) > -1) s += w.length > 5 ? 2 : 1; });
      if (s > score) { score = s; best = c; }
    });
    lastScore = score;
    return best;
  }

  /* A strong match on this page's own cards answers at once. Anything else asks /api/ask, the shared
     brain for all three sites; if that is slow or blocked, the closest card (or the fallback) answers. */
  function ask(text) {
    text = String(text || '').slice(0, 200).trim(); if (!text) return;
    if (blackbox(text)) { render({ id: 'bb', a: BB_CARD }, text); return; }
    var local = match(text);
    if ((local && lastScore >= 3) || !window.fetch) { render(local || { id: 'none', a: D.fallback }, text); return; }
    var done = false, ctl = window.AbortController ? new AbortController() : null;
    function fin(j) {
      if (done) return; done = true;
      if (j && j.ok && j.reply && j.mode !== 'fallback') render({ id: 'api', a: j.reply, sources: j.sources, suggest: j.suggest }, text);
      else render(local || { id: 'none', a: j && j.reply ? j.reply : D.fallback }, text);
    }
    setTimeout(function () { if (ctl) ctl.abort(); fin(null); }, 6000);
    fetch(root.getAttribute('data-ask-api') || '/api/ask', { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
      signal: ctl ? ctl.signal : undefined, body: JSON.stringify({ q: text, brand: /ai100x/.test(location.hostname) ? 'ai100x' : 'ava', page: location.pathname }) })
      .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(fin);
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
    h.textContent = 'Tap ' + ((form.querySelector('[type="submit"]') || {}).textContent || 'Ask').trim() + ' to run this question →';
    after.parentNode.insertBefore(h, after.nextSibling); el.__tapHint = h;
    el.addEventListener('input', function () { h.hidden = !!el.value.trim(); });
  }
  tapHint(q, form);
  form.addEventListener('submit', function (e) { e.preventDefault(); ask(oneTap(q)); });
  if (q.tagName === 'TEXTAREA') q.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(oneTap(q)); }
  });
  $$('.fib-pill').forEach(function (b) {
    b.addEventListener('click', function () {
      $$('.fib-pill').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      var id = b.getAttribute('data-card');
      for (var i = 0; i < D.cards.length; i++) if (D.cards[i].id === id) { render(D.cards[i]); return; }
    });
  });
  out.addEventListener('click', function (e) {
    var a = e.target.closest('[data-fib-again]'); if (!a) return;
    e.preventDefault(); q.focus(); q.scrollIntoView({ block: 'center' });
  });
  if (D.open) { for (var i = 0; i < D.cards.length; i++) if (D.cards[i].id === D.open) render(D.cards[i]); }
})();
