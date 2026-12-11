/* AI100X preview · plan page v1 (read only). Reads the plan from the link (#p=...) or this
   browser's storage. Each piece: what it does, its route, where the work lands, and two ways to
   go further: ask the AI (same /api/ask relay) or talk to a person (/book). */
(function () {
  'use strict';
  var P = window.AI100X_PLAN;
  var m = /[#&]p=([\w-]+)/.exec(location.hash);
  var code = m ? m[1] : (function () { try { return localStorage.getItem(P.KEY); } catch (e) { return null; } })();
  var plan = code && P.decode(code);
  if (!plan || (!plan.pieces.length && !plan.cards.length)) { document.getElementById('p-empty').hidden = false; document.querySelector('.p-head').hidden = true; Array.prototype.forEach.call(document.querySelectorAll('.band'), function (b) { b.hidden = true; }); return; }
  try { localStorage.setItem(P.KEY, code); } catch (e) {}

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  if (plan.name) document.getElementById('h1').textContent = plan.name + ', here is your game plan.';
  if (plan.made) document.getElementById('p-made').textContent = 'Your private plan page · made ' + plan.made;
  if (plan.title) document.querySelector('.p-head .sub').textContent = plan.title + '. Ask the AI about any part, or talk to a person.';
  var items = plan.cards.length ? plan.cards.map(function (c, i) { return { key: 'c' + i, d: { name: c[0], what: c[1] } }; }) : plan.pieces.map(function (k) { return { key: k, d: P.PIECES[k] }; });

  var list = document.getElementById('p-list');
  items.forEach(function (it, i) {
    var k = it.key, d = it.d;
    var card = el('article', 'piece'); card.id = 'piece-' + k;
    var head = el('div', 'fhead');
    var h = el('h2', null, d.name); h.style.fontSize = '26px';
    head.appendChild(h); head.appendChild(el('span', 'status', 'Not started'));
    card.appendChild(head);
    card.appendChild(el('p', null, d.what));
    if (d.route) { var ol = el('ol', 'route'); d.route.forEach(function (r) { ol.appendChild(el('li', null, r)); }); card.appendChild(ol); }
    if (d.lands) card.appendChild(el('p', 'lands', d.lands));

    var ctl = el('div', 'piece-ctl');
    var askBtn = el('button', 'btn btn-cyan', 'Ask the AI about this'); askBtn.type = 'button'; askBtn.setAttribute('data-event', 'portal_ask_' + k); askBtn.setAttribute('aria-expanded', 'false');
    var person = el('a', 'btn btn-line', 'Talk to a person'); person.href = 'https://aivoiceagency.ai/book'; person.setAttribute('data-event', 'portal_person_' + k);
    ctl.appendChild(askBtn); ctl.appendChild(person); card.appendChild(ctl);

    var box = el('div', 'ask'); box.hidden = true;
    var thread = el('div', 'thread'); thread.setAttribute('aria-live', 'polite');
    var form = el('form', 'ask-form'); form.autocomplete = 'off';
    var lab = el('label', 'sr', 'Your question about ' + d.name); lab.htmlFor = 'pq-' + k;
    var ta = el('textarea', 'ask-input'); ta.id = 'pq-' + k; ta.rows = 2; ta.maxLength = 1200; ta.placeholder = 'Ask about ' + d.name.toLowerCase() + '...';
    var bar = el('div', 'ask-bar'); var send = el('button', 'btn btn-cyan ask-send', 'Ask'); send.type = 'submit'; bar.appendChild(send);
    form.appendChild(lab); form.appendChild(ta); form.appendChild(bar);
    box.appendChild(form); box.appendChild(thread); card.appendChild(box);
    askBtn.addEventListener('click', function () { box.hidden = false; askBtn.setAttribute('aria-expanded', 'true'); ta.focus(); });

    var convo = [], busy = false;
    function paint(wait) {
      thread.textContent = '';
      convo.forEach(function (c) {
        var mm = el('div', 'msg ' + (c.role === 'user' ? 'msg-you' : 'msg-ai'));
        mm.appendChild(el('span', 'msg-k', c.role === 'user' ? 'You' : 'AI100X'));
        mm.appendChild(el('span', 'msg-body', c.content));
        if (c.note) mm.appendChild(el('span', 'msg-note', c.note));
        thread.appendChild(mm);
      });
      if (wait) thread.appendChild(el('div', 'msg msg-ai msg-wait', 'Thinking about your plan...'));
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = ta.value.trim(); if (!q || busy) return;
      busy = true; ta.value = '';
      var sent = convo.length ? q : 'About the ' + d.name + ' piece of my plan: ' + q;
      convo.push({ role: 'user', content: q, wire: sent }); paint(true);
      var msgs = convo.map(function (c) { return { role: c.role, content: c.wire || c.content }; });
      fetch('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: msgs }) })
        .then(function (r) { return r.json().catch(function () { return {}; }); })
        .then(function (j) { convo.push({ role: 'assistant', content: j.reply || 'The AI is resting. Tap Talk to a person.', note: j.mode === 'stub' ? 'Preview answer. The AI is not connected yet.' : '' }); })
        .catch(function () { convo.push({ role: 'assistant', content: 'The AI is resting. Tap Talk to a person.', note: 'Preview: no connection to the relay.' }); })
        .then(function () { busy = false; paint(false); });
    });
    ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
    list.appendChild(card);
  });

  document.getElementById('p-pdf').addEventListener('click', function () { window.print(); });

  if (plan.questions.length) {
    var qs = document.getElementById('p-qs');
    plan.questions.forEach(function (q) { qs.appendChild(el('li', null, q)); });
    document.getElementById('p-qs-band').hidden = false;
  }
})();
