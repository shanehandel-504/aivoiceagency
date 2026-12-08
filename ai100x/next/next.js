/* AI100X preview · /ai100x/next/next.js
   Three parts, plain JavaScript, no libraries:
   1. ASK: one conversation shared by the hero box and the bubble. Questions go to /api/ask,
      which holds the AI key server-side. With no key, the relay answers in preview (stub) mode.
   2. STAGE: the recorded sample calls play as bubbles, then flash to the calendar and the text.
   3. MODULES: folder tabs.
   VOICE ("Talk instead") is OFF. It shows only when VOICE.tokenUrl is set (see the block below). */
(function () {
  'use strict';
  /* Same page serves at aivoiceagency.ai/ai100x/next/ and ai100x.ai/next/. Recorded calls live on aivoiceagency.ai. */
  var AUDIO = location.pathname.indexOf('/ai100x/') === 0 ? '/audio/samples/v3/' : 'https://aivoiceagency.ai/audio/samples/v3/';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── 1 · ASK ──────────────────────────────────────────────────────────── */
  var convo = [];            // [{role, content}]
  var busy = false;
  var boxes = Array.prototype.slice.call(document.querySelectorAll('[data-ask]'));

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function bubble(role, text, note) {
    var m = el('div', 'msg ' + (role === 'user' ? 'msg-you' : 'msg-ai'));
    m.appendChild(el('span', 'msg-k', role === 'user' ? 'You' : 'AI100X'));
    var body = el('span', 'msg-body', text);
    m.appendChild(body);
    if (note) m.appendChild(el('span', 'msg-note', note));
    return m;
  }
  function paintAll(pending) {
    boxes.forEach(function (box) {
      var t = box.querySelector('.thread');
      t.textContent = '';
      convo.forEach(function (c) { t.appendChild(bubble(c.role, c.content, c.note)); });
      if (pending) { var w = bubble('assistant', 'Thinking about your business...'); w.classList.add('msg-wait'); t.appendChild(w); }
      if (box.classList.contains('ask-drawer')) box.scrollTop = box.scrollHeight;
    });
  }
  function typeOut(text, note, done) {
    var turn = { role: 'assistant', content: reduce ? text : '', note: '' };
    convo.push(turn);
    if (reduce) { turn.note = note; paintAll(false); return done(); }
    var words = text.split(/(\s+)/), i = 0;
    (function step() {
      turn.content += words.slice(i, i + 3).join('');
      i += 3;
      paintAll(false);
      if (i < words.length) setTimeout(step, 28);
      else { turn.note = note; paintAll(false); done(); }
    })();
  }
  function ask(q) {
    q = (q || '').trim();
    if (!q || busy) return;
    busy = true;
    convo.push({ role: 'user', content: q.slice(0, 1200) });
    paintAll(true);
    var payload = convo.map(function (c) { return { role: c.role, content: c.content }; });
    fetch('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: payload }) })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (j) {
        var note = j.mode === 'stub' ? 'Preview answer. The AI is not connected yet.' : '';
        typeOut(j.reply || 'The ask box is resting. Call AVA at 414-240-8930 to hear it live.', note, function () { busy = false; showSave(); });
      })
      .catch(function () {
        typeOut('The ask box is resting. Call AVA at 414-240-8930 to hear it live.', 'Preview: no connection to the relay.', function () { busy = false; });
      });
  }
  boxes.forEach(function (box) {
    var form = box.querySelector('.ask-form');
    var input = box.querySelector('.ask-input');
    form.addEventListener('submit', function (e) { e.preventDefault(); var q = input.value; input.value = ''; ask(q); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit')); }
    });
  });
  /* ── SAVE MY GAME PLAN ─────────────────────────────────────────────────
     After the first answer, each box offers "Save my game plan". /api/plan checks the form; in
     preview it stores nothing. The plan page link carries only first name, pieces and questions. */
  var tpl = document.getElementById('save-tpl');
  var saves = boxes.map(function (box) {
    var key = box.getAttribute('data-ask');
    var holder = document.createElement('div');
    holder.innerHTML = tpl.innerHTML.replace(/\{box\}/g, key);
    var node = holder.firstElementChild;
    box.querySelector('.thread').insertAdjacentElement('afterend', node);
    return node;
  });
  function showSave() { saves.forEach(function (n) { n.hidden = false; }); }
  function questions() { return convo.filter(function (c) { return c.role === 'user'; }).map(function (c) { return c.content; }); }
  saves.forEach(function (node) {
    var form = node.querySelector('.save-form');
    var open = node.querySelector('.save-open');
    var done = node.querySelector('.save-done');
    open.addEventListener('click', function () { open.hidden = true; form.hidden = false; form.querySelector('input[name=name]').focus(); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var P = window.AI100X_PLAN, qs = questions(), pieces = P.pick(qs);
      var f = form.elements, btn = form.querySelector('[type=submit]');
      Array.prototype.forEach.call(form.querySelectorAll('[data-err]'), function (x) { x.textContent = ''; });
      btn.disabled = true;
      fetch('/api/plan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
        name: f.name.value, email: f.email.value, phone: f.phone.value, consent: f.consent.checked,
        consentText: form.querySelector('.consent-text').textContent, website: f.website.value, pieces: pieces, questions: qs
      }) })
        .then(function (r) { return r.json().catch(function () { return {}; }); })
        .then(function (j) {
          btn.disabled = false;
          if (!j.ok) {
            var errs = j.errors || { contact: j.error || 'Could not save right now. Call AVA at 414-240-8930.' };
            Object.keys(errs).forEach(function (k) { var x = form.querySelector('[data-err="' + k + '"]'); if (x) x.textContent = errs[k]; });
            return;
          }
          var plan = { v: 1, name: f.name.value.trim().split(/\s+/)[0] || '', pieces: pieces, questions: qs.slice(0, 8), made: new Date().toISOString().slice(0, 10) };
          var code = P.encode(plan);
          try { localStorage.setItem(P.KEY, code); } catch (err) {}
          var url = 'portal/#p=' + code;
          saves.forEach(function (n) {
            n.querySelector('.save-form').hidden = true; n.querySelector('.save-open').hidden = true;
            var d = n.querySelector('.save-done'); d.hidden = false; d.textContent = '';
            d.appendChild(el('p', null, 'Your game plan is saved. It has ' + pieces.length + ' pieces, each with its own page section.'));
            var a = el('a', 'btn btn-cyan', 'Open my plan page'); a.href = url; a.setAttribute('data-event', 'plan_open_portal'); d.appendChild(a);
            if (j.mode !== 'live') d.appendChild(el('span', 'msg-note', 'Preview: nothing was sent or stored. Your details stay in this browser.'));
          });
        })
        .catch(function () { btn.disabled = false; form.querySelector('[data-err="contact"]').textContent = 'Could not save right now. Call AVA at 414-240-8930.'; });
    });
  });

  Array.prototype.forEach.call(document.querySelectorAll('.chip'), function (c) {
    c.addEventListener('click', function () { ask(c.getAttribute('data-q')); });
  });

  /* The bubble opens the same conversation in a drawer. */
  var launch = document.querySelector('.launch');
  var drawer = document.getElementById('drawer');
  function openDrawer(open) {
    drawer.hidden = !open;
    launch.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) { paintAll(busy); drawer.querySelector('.ask-input').focus(); } else launch.focus();
  }
  launch.addEventListener('click', function () { openDrawer(true); });
  /* The bubble steps aside while the big box is on screen: one way in at a time. */
  /* On a phone it also steps aside while the stage buttons are on screen, so it never covers them. */
  if ('IntersectionObserver' in window) {
    var seen = new Set();
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); });
      launch.classList.toggle('is-off', seen.size > 0);
    }, { threshold: 0.2 });
    io.observe(document.querySelector('[data-ask="hero"]'));
    var ctl = document.querySelector('.stage-ctl');
    if (ctl && window.matchMedia('(max-width:767px)').matches) io.observe(ctl);
  }
  drawer.querySelector('.drawer-x').addEventListener('click', function () { openDrawer(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !drawer.hidden) openDrawer(false); });

  /* ── VOICE · OFF until switched on ───────────────────────────────────────
     How it runs when switched on: the page asks a token URL for a one-time Retell web call
     (the key stays server-side, as in js/desktop-call.js, which already does this for the
     live line through n8n), then joins it with Retell's own browser client. The box turns
     into a waveform that moves while AVA talks.
     To switch on: set tokenUrl to a relay that returns {access_token, call_id} for a COPY
     agent (never the live 8930 agent), after Shane's yes on cost. Untested until then. */
  var VOICE = {
    tokenUrl: null,
    sdk: 'https://cdn.jsdelivr.net/npm/retell-client-js-sdk@3.0.2/+esm',
    capMs: 300000
  };
  if (VOICE.tokenUrl) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-voice]'), function (b) {
      b.hidden = false;
      b.addEventListener('click', function () { startVoice(b.closest('[data-ask]')); });
    });
  }
  function startVoice(box) {
    var wave = box.querySelector('.wave'), bars = wave.querySelector('.wave-bars');
    var form = box.querySelector('.ask-form');
    if (!bars.children.length) for (var i = 0; i < 24; i++) bars.appendChild(document.createElement('i'));
    form.hidden = true; wave.hidden = false;
    var client = null, talking = false, raf = 0, cut = 0;
    function draw() {
      Array.prototype.forEach.call(bars.children, function (b) {
        b.style.transform = 'scaleY(' + (talking ? 0.6 + Math.random() * 4 : 1) + ')';
      });
      raf = setTimeout(draw, 120);
    }
    function end() {
      clearTimeout(raf); clearTimeout(cut);
      if (client) { try { client.stopCall(); } catch (e) {} }
      wave.hidden = true; form.hidden = false;
    }
    wave.querySelector('.wave-end').onclick = end;
    draw();
    Promise.all([
      fetch(VOICE.tokenUrl, { method: 'POST', credentials: 'omit' }).then(function (r) { return r.json(); }),
      import(VOICE.sdk)
    ]).then(function (res) {
      var j = res[0], mod = res[1];
      if (!j.access_token) throw new Error('token');
      client = new mod.RetellWebClient();
      client.on('agent_start_talking', function () { talking = true; });
      client.on('agent_stop_talking', function () { talking = false; });
      client.on('call_ended', end);
      client.on('error', end);
      cut = setTimeout(end, VOICE.capMs);
      return client.startCall({ accessToken: j.access_token });
    }).catch(function () {
      end();
      typeOut('Live voice is not available right now. Call AVA at 414-240-8930.', '', function () {});
    });
  }

  /* ── 2 · STAGE ────────────────────────────────────────────────────────── */
  var stageEl = document.querySelector('.stage');
  var tabs = stageEl.querySelector('.stage-tabs');
  var bubblesEl = stageEl.querySelector('.bubbles');
  var flash = stageEl.querySelector('.flash');
  var bizEl = stageEl.querySelector('.stage-biz');
  var playBtn = stageEl.querySelector('[data-play]');
  var pauseBtn = stageEl.querySelector('[data-pause]');
  var calls = [], cur = 0, line = 0, timer = 0, paused = false, visible = false, audio = null;

  function clearTimers() { clearTimeout(timer); timer = 0; }
  function stopAudio() { if (audio) { audio.pause(); audio = null; playBtn.textContent = 'Hear the recorded call'; } }
  function select(i) {
    clearTimers(); stopAudio();
    cur = (i + calls.length) % calls.length; line = 0;
    Array.prototype.forEach.call(tabs.children, function (t, k) { t.setAttribute('aria-selected', k === cur ? 'true' : 'false'); t.tabIndex = k === cur ? 0 : -1; });
    bubblesEl.textContent = '';
    flash.classList.remove('in'); flash.hidden = true;
    bizEl.textContent = calls[cur].biz + ' · sample call';
    if (reduce) { showStatic(); return; }
    schedule();
  }
  function addLine(k) {
    var c = calls[cur], l = c.lines[k];
    var b = el('div', 'bub ' + (l[0] === 'c' ? 'bub-c' : 'bub-a'));
    b.appendChild(el('span', 'bub-k', l[0] === 'a' ? 'AVA' : l[0] === 'o' ? 'Owner' : 'Caller'));
    b.appendChild(document.createTextNode(l[1]));
    bubblesEl.appendChild(b);
    while (bubblesEl.children.length > 4) bubblesEl.removeChild(bubblesEl.firstChild);
    requestAnimationFrame(function () { b.classList.add('in'); });
  }
  function showFlash() {
    var c = calls[cur];
    flash.querySelector('.cal-label').textContent = c.booked.label;
    flash.querySelector('.cal-big').textContent = c.booked.big;
    flash.querySelector('.cal-small').textContent = c.booked.small;
    flash.querySelector('.sms-body').textContent = c.texts.length ? c.texts[0][1] : 'Confirmation sent';
    flash.hidden = false;
    requestAnimationFrame(function () { flash.classList.add('in'); });
  }
  function showStatic() {
    var c = calls[cur];
    for (var k = Math.max(0, c.lines.length - 4); k < c.lines.length; k++) addLine(k);
    Array.prototype.forEach.call(bubblesEl.children, function (b) { b.classList.add('in'); });
  }
  function schedule() {
    if (paused || !visible || audio) return;
    var c = calls[cur];
    if (line < c.lines.length) {
      addLine(line++);
      timer = setTimeout(schedule, 1700);
    } else if (flash.hidden) {
      showFlash();
      timer = setTimeout(schedule, 3800);
    } else {
      select(cur + 1);
    }
  }
  function playRecorded() {
    if (audio) { stopAudio(); return; }
    clearTimers();
    var c = calls[cur];
    bubblesEl.textContent = ''; flash.classList.remove('in'); flash.hidden = true; line = 0;
    audio = new Audio(AUDIO + c.id + '.mp3');
    playBtn.textContent = 'Stop the recording';
    audio.addEventListener('timeupdate', function () {
      while (line < c.lines.length && audio && audio.currentTime >= c.t[line][0]) addLine(line++);
    });
    audio.addEventListener('ended', function () { audio = null; playBtn.textContent = 'Hear the recorded call'; showFlash(); timer = setTimeout(function () { select(cur + 1); }, 4000); });
    audio.play().catch(stopAudio);
  }
  playBtn.addEventListener('click', playRecorded);
  pauseBtn.addEventListener('click', function () {
    paused = !paused;
    pauseBtn.textContent = paused ? 'Resume' : 'Pause';
    if (paused) { clearTimers(); if (audio) audio.pause(); }
    else if (audio) audio.play(); else schedule();
  });
  tabs.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    select(cur + (e.key === 'ArrowRight' ? 1 : -1)); tabs.children[cur].focus();
  });

  fetch('stage.json').then(function (r) { return r.json(); }).then(function (d) {
    calls = d;
    calls.forEach(function (c, k) {
      var t = el('button', 'stab', c.tab);
      t.type = 'button'; t.setAttribute('role', 'tab');
      t.setAttribute('data-event', 'stage_tab');
      t.addEventListener('click', function () { select(k); });
      tabs.appendChild(t);
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        if (visible && !timer && !reduce) schedule(); else if (!visible) clearTimers();
      }, { threshold: 0.3 }).observe(stageEl);
    } else visible = true;
    select(0);
  });

  /* ── 3 · MODULE FOLDERS ───────────────────────────────────────────────── */
  var ftabs = Array.prototype.slice.call(document.querySelectorAll('.ftab'));
  function openTab(t) {
    ftabs.forEach(function (x) {
      var on = x === t;
      x.setAttribute('aria-selected', on ? 'true' : 'false');
      x.tabIndex = on ? 0 : -1;
      document.getElementById(x.getAttribute('aria-controls')).hidden = !on;
    });
  }
  ftabs.forEach(function (t, k) {
    t.addEventListener('click', function () { openTab(t); });
    t.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      var n = ftabs[(k + (e.key === 'ArrowRight' ? 1 : -1) + ftabs.length) % ftabs.length];
      openTab(n); n.focus();
    });
  });
})();
