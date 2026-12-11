/* AI100X preview · /next/next.js · the sample-call stage only.
   The ask box, plan, save and bottom chat live in blueprint.js. */
(function () {
  'use strict';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* Same page serves at aivoiceagency.ai/ai100x/next/ and ai100x.ai/next/. Recorded calls live on aivoiceagency.ai. */
  var AUDIO = location.pathname.indexOf('/ai100x/') === 0 ? '/audio/samples/v3/' : 'https://aivoiceagency.ai/audio/samples/v3/';
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  if (!document.querySelector('.stage')) return;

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
    bizEl.textContent = calls[cur].biz + ' · call recording';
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

})();
