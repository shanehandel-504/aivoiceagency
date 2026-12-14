/* studio.js · theme pill + synced call studio. DOM APIs only. */
(function () {
  'use strict';
  var root = document.documentElement;
  var KEY = 'ava_theme_mode';
  var desk = window.matchMedia('(min-width:1024px)');

  /* ---------- theme pill ---------- */
  var pill = document.getElementById('theme-mode-toggle');
  function mode() {
    var t = root.getAttribute('data-theme');
    if (t === 'daylight' || t === 'obsidian') return t;
    return desk.matches ? 'obsidian' : 'daylight';
  }
  function paintPill() {
    if (!pill) return;
    var m = mode();
    pill.setAttribute('aria-pressed', m === 'obsidian' ? 'true' : 'false');
    pill.setAttribute('aria-label', m === 'obsidian' ? 'Obsidian theme on. Switch to Daylight' : 'Daylight theme on. Switch to Obsidian');
    var ls = pill.querySelectorAll('.tm-l');
    for (var i = 0; i < ls.length; i++) ls[i].classList.toggle('on', ls[i].getAttribute('data-mode') === m);
  }
  if (pill) pill.addEventListener('click', function () {
    var next = mode() === 'obsidian' ? 'daylight' : 'obsidian';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem(KEY, next); } catch (_) {}
    paintPill();
  });
  if (desk.addEventListener) desk.addEventListener('change', function () { paintPill(); bars(); });
  paintPill();

  /* ---------- studio ---------- */
  var dataEl = document.getElementById('calls-data');
  if (!dataEl) return;
  var calls; try { calls = JSON.parse(dataEl.textContent); } catch (_) { return; }
  var aud = document.getElementById('aud'), play = document.getElementById('play');
  var wave = document.getElementById('wave'), cuesEl = document.getElementById('cues');
  var pillsEl = document.getElementById('pills');
  var tNow = document.getElementById('t-now'), tAll = document.getElementById('t-all');
  var deckV = document.getElementById('deck-v'), deckT = document.getElementById('deck-t');
  var chips = document.querySelectorAll('.trk');
  var cur = 0, lastCue = -1, barEls = [];

  /* iPhone plays AAC (.m4a) best; anything without AAC falls back to MP3. Plain <audio>, no AudioContext. */
  var AAC = !!(aud.canPlayType && aud.canPlayType('audio/mp4; codecs="mp4a.40.2"'));
  function srcOf(c) { return (AAC && c.src_m4a) ? c.src_m4a : c.src; }
  function mmss(s) { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function dur() { return (isFinite(aud.duration) && aud.duration > 0) ? aud.duration : calls[cur].duration; }

  function bars() {
    var n = desk.matches ? 64 : 36, p = calls[cur].peaks || [], out = [];
    for (var i = 0; i < n; i++) {
      var a = Math.floor(i * p.length / n), b = Math.max(a + 1, Math.floor((i + 1) * p.length / n)), m = 0;
      for (var j = a; j < b; j++) m = Math.max(m, p[j] || 0);
      out.push(Math.max(0.1, m));
    }
    while (wave.firstChild) wave.removeChild(wave.firstChild);
    barEls = out.map(function (h) { var el = document.createElement('i'); el.style.setProperty('--h', h.toFixed(3)); wave.appendChild(el); return el; });
    paintBars();
  }
  function paintBars() {
    var f = aud.currentTime / dur(), on = Math.floor(f * barEls.length);
    for (var i = 0; i < barEls.length; i++) barEls[i].classList.toggle('on', i < on);
    wave.setAttribute('aria-valuenow', String(Math.round(aud.currentTime)));
    wave.setAttribute('aria-valuetext', mmss(aud.currentTime) + ' of ' + mmss(dur()));
  }
  function buildCues() {
    var c = calls[cur];
    while (cuesEl.firstChild) cuesEl.removeChild(cuesEl.firstChild);
    c.cues.forEach(function (q) {
      var li = document.createElement('li'); li.className = 'cue'; li.setAttribute('data-who', q.who);
      var b = document.createElement('b'); b.textContent = q.who === 'a' ? 'AI phone agent' : c.caller;
      li.appendChild(b); li.appendChild(document.createTextNode(' ' + q.text)); cuesEl.appendChild(li);
    });
    while (pillsEl.firstChild) pillsEl.removeChild(pillsEl.firstChild);
    c.pills.forEach(function (t) { var li = document.createElement('li'); li.textContent = t; pillsEl.appendChild(li); });
    lastCue = -1;
  }
  function syncCue() {
    var t = aud.currentTime, cs = calls[cur].cues, k = -1;
    for (var i = 0; i < cs.length; i++) if (t >= cs[i].start - 0.05) k = i;
    if (k === lastCue) return;
    lastCue = k;
    var lis = cuesEl.children;
    for (var j = 0; j < lis.length; j++) lis[j].classList.toggle('on', j === k);
    if (k >= 0 && !desk.matches) cuesEl.scrollTop = lis[k].offsetTop - cuesEl.offsetTop;
  }
  function tick() { tNow.textContent = mmss(aud.currentTime); paintBars(); syncCue(); }

  function load(i, autoplay) {
    cur = i; var c = calls[i];
    for (var k = 0; k < chips.length; k++) chips[k].setAttribute('aria-pressed', k === i ? 'true' : 'false');
    deckV.textContent = c.vertical + ' · ' + mmss(c.duration);
    deckT.textContent = c.biz;
    tAll.textContent = mmss(c.duration);
    wave.setAttribute('aria-valuemax', String(Math.round(c.duration)));
    if (aud.getAttribute('src') !== srcOf(c)) { aud.setAttribute('src', srcOf(c)); aud.load(); }
    else { try { aud.currentTime = 0; } catch (_) {} }
    buildCues(); bars(); tick();
    if (autoplay) aud.play().catch(function () {});
  }
  for (var k = 0; k < chips.length; k++) (function (i) {
    chips[i].addEventListener('click', function () { load(i, true); });
  })(k);

  play.addEventListener('click', function () { if (aud.paused) aud.play().catch(function () {}); else aud.pause(); });
  aud.addEventListener('play', function () { play.classList.add('on'); play.setAttribute('aria-label', 'Pause call'); });
  aud.addEventListener('pause', function () { play.classList.remove('on'); play.setAttribute('aria-label', 'Play call'); });
  aud.addEventListener('timeupdate', tick);
  aud.addEventListener('seeked', tick);
  aud.addEventListener('loadedmetadata', function () { tAll.textContent = mmss(dur()); });
  aud.addEventListener('ended', function () { play.classList.remove('on'); });

  function seekAt(x) {
    var r = wave.getBoundingClientRect(), f = Math.min(1, Math.max(0, (x - r.left) / r.width));
    aud.currentTime = f * dur(); tick();
  }
  var drag = false;
  wave.addEventListener('pointerdown', function (e) { drag = true; try { wave.setPointerCapture(e.pointerId); } catch (_) {} seekAt(e.clientX); });
  wave.addEventListener('pointermove', function (e) { if (drag) seekAt(e.clientX); });
  wave.addEventListener('pointerup', function () { drag = false; });
  wave.addEventListener('pointercancel', function () { drag = false; });
  wave.addEventListener('keydown', function (e) {
    var step = e.shiftKey ? 10 : 5;
    if (e.key === 'ArrowRight') { aud.currentTime = Math.min(dur(), aud.currentTime + step); e.preventDefault(); }
    else if (e.key === 'ArrowLeft') { aud.currentTime = Math.max(0, aud.currentTime - step); e.preventDefault(); }
    else if (e.key === 'Home') { aud.currentTime = 0; e.preventDefault(); }
    else if (e.key === ' ' || e.key === 'Enter') { play.click(); e.preventDefault(); }
    tick();
  });

  if (aud.getAttribute('src') !== srcOf(calls[0])) aud.setAttribute('src', srcOf(calls[0]));
  buildCues(); bars(); tick();
})();
