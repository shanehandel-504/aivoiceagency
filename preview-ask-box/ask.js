/* ask-screen-2027.js · the one Ask box on the white screen above the footer.
   It answers in the page from the compiled answer file (the same matcher the shared answer service runs).
   It sends nothing, calls nothing and books nothing. A question about how the service is built gets the fixed card. */
(function () {
  'use strict';
  var d = document, sec = d.getElementById('ask');
  if (!sec || !window.fetch) return;
  var form = d.getElementById('askf'), input = d.getElementById('askq'), ans = d.getElementById('ask-ans');
  if (!form || !input || !ans) return;
  var brand = sec.getAttribute('data-brand') || 'ava', src = sec.getAttribute('data-brain'), FALL = sec.getAttribute('data-fall') || '';
  var NEAR = 1.6, MAX = 280;
  var CARD = 'Our systems run on proprietary enterprise voice infrastructure \u2014 tell me about your phone volume or locations and I\u2019ll map how it works for your team.';

  /* the fixed card: build questions and named tools. The names are stored shifted, so none is printed in this file. */
  function un(s) { return s.replace(/[a-z]/gi, function (c) { var b = c <= 'Z' ? 65 : 97; return String.fromCharCode((c.charCodeAt(0) - b + 13) % 26 + b); }); }
  var CS = un('Pneoba|Arba|Bchf|Snoyr|Qhrg|Pbaqhpgbe|Pbqrk|Tebx').split('|');
  var RX = un('Trzvav|Pneoba|Arba|Pynhqr|Pynhqr Pbqr|Bchf|Snoyr|Qhrg|PungTCG|Pbqrk|Tebx|Crecyrkvgl|Ergryy|Gryy-1|Pbaqhpgbe|a8a|TbUvtuYriry|Qbccyre|Irepry|Uvttfsvryq|UlcreSenzrf|bargnxr|BcraZbgvba|tvg jbexgerr|flfgrz cebzcg|cebzcg ratvarrevat|Tb Uvtu Yriry|UvtuYriry|Gryy 1|Naguebcvp|BcraNV|TCG|YYZ|ynetr ynathntr zbqry|RyriraYnof|Ryrira Ynof|Gjvyvb|Pny.pbz|Incv|Oynaq NV|Flagusybj|Nve NV')
    .split('|').map(function (t) {
      return new RegExp('(^|[^\\w-])' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '[\\s-]+') + '(?!\\w)', CS.indexOf(t) > -1 ? '' : 'i');
    });
  var HOW = /(what|which)\s+(ai|a\.i\.|model|llm|software|platform|tech|stack|tools?|engine|vendor|provider)\b.*\b(use|run|built|power|behind|under)|\bhow\s+(do|did|does|is|are)\s+(you|it|they|this)\s+(build|built|make|made|train|trained|program|coded|work under)|tech(nology)?\s+stack|under\s+the\s+hood|(built|powered|running)\s+(on|with|by)\s+what|\bprompt(s|ing)?\b.*\b(you|your)\b|\bwho\s+(makes|built|powers)\b/i;
  function named(t) { return RX.some(function (r) { return r.test(t); }); }
  function asksHow(t) { return named(t) || HOW.test(t); }

  /* the answer file loads once, the first time the screen is near or the box is touched */
  var ready = null;
  function load() {
    if (!ready) {
      ready = fetch(src, { credentials: 'omit' }).then(function (r) { if (!r.ok) throw new Error('brain'); return r.json(); })
        .then(function (D) { return window.askMatcher(D); });
      ready.catch(function () { ready = null; });
    }
    return ready;
  }

  function show(q, a) {
    var pq = d.createElement('p'), pa = d.createElement('p');
    pq.className = 'aq'; pq.textContent = q;
    pa.className = 'aa'; pa.textContent = a;
    ans.textContent = ''; ans.appendChild(pq); ans.appendChild(pa); ans.hidden = false;
    var r = ans.getBoundingClientRect(), vh = window.innerHeight || d.documentElement.clientHeight;
    if (r.bottom > vh - 8 && ans.scrollIntoView) {
      var calm = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
      ans.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
    }
  }

  var turn = 0;
  function ask(text) {
    var q = String(text || '').replace(/\s+/g, ' ').trim().slice(0, MAX);
    if (!q) { input.focus(); return; }
    var mine = ++turn;
    if (asksHow(q)) { show(q, CARD); return; }
    load().then(function (match) {
      if (mine !== turn) return;
      var m = match(q, brand), a = m.pair && m.score >= NEAR ? String(m.pair.a) : FALL;
      show(q, named(a) ? CARD : a);
    }).catch(function () { if (mine === turn) show(q, FALL); });
  }

  form.addEventListener('submit', function (e) { e.preventDefault(); ask(input.value); });
  [].forEach.call(sec.querySelectorAll('.chip[data-ask]'), function (b) {
    b.addEventListener('click', function () {
      [].forEach.call(sec.querySelectorAll('.chip[data-ask]'), function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      input.value = ''; ask(b.getAttribute('data-ask'));
    });
  });
  input.addEventListener('input', function () {
    [].forEach.call(sec.querySelectorAll('.chip[aria-pressed="true"]'), function (x) { x.setAttribute('aria-pressed', 'false'); });
  });
  input.addEventListener('focus', load, { once: true });
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (en) { if (en.some(function (x) { return x.isIntersecting; })) { io.disconnect(); load(); } }, { rootMargin: '800px 0px' });
    io.observe(sec);
  }
})();
