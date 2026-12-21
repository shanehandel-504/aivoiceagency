/* aivoiceagency.ai homepage tools: the Ask box and the missed-call calculator. Header, players and drawers are in home-bands-2027.js, the phone bar is in callback-inline-2027.js. */
(function () {
  'use strict';
  var d = document;
  var LINE = '(414) 240-8930';
  function $(s, r) { return (r || d).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); }
  function mmss(s) { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function money(n) { return '$' + Math.round(n).toLocaleString('en-US'); }
  function post(url, body) {
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }); });
  }

  /* ---------- 1. Ask box: empty Search runs the example question ---------- */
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

  /* ---------- 2. Two-slider calculator ---------- */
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
