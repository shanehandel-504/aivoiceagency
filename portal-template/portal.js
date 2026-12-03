/* portal-template/portal.js · AVA client portal engine, template v2 (Dec 2 2026, LOADER-TANYA-v4). One file for every client portal.
   The page sets window.PORTAL (see PORTAL-TEMPLATE-HOWTO.md) and loads this file; this file draws everything.
   Two modes in one template:
   - P.mode 'pick' (prospect): goal, short plan, numbered menu with "I want this" taps, what happens next, notes, Send.
   - P.mode 'work' (client, default): the to-do list. One answer box per line with Record built in; Add files only where a
     line asks for a file; access lines get one "I sent the invite" tap. Answered = done. One line open at a time on a phone.
   Shared: picks, typing and ticks save on the phone (localStorage, P.storage). Files and voice notes upload to Drive the
   moment they are picked or stopped (POST /api/portal {action:'open'} → Drive upload URL → PUT). Send files everything as one
   Google Doc and emails Shane. Partial Send is fine. Scroll light: side rail with section dots on desktop, top line + pill on
   a phone. In-page PDF viewer with Back + Download. ?zz=1 marks a Send as ZZ TEST. */
(function () {
  'use strict';
  var P = window.PORTAL; if (!P) return;
  var root = document.getElementById('portal'); if (!root) return;
  var ZZ = /[?&]zz=1(&|$)/.test(location.search);
  var mm = ZZ && /[?&]mode=(pick|work)(&|$)/.exec(location.search); // test only: ?zz=1&mode=work previews the other mode
  var MODE = (mm ? mm[1] : P.mode) === 'pick' ? 'pick' : 'work';
  if (mm) P.storage += '-zz-' + MODE;
  var items = P.items || [], menu = P.menu || [];
  var st = {}; try { st = JSON.parse(localStorage.getItem(P.storage)) || {}; } catch (e) { st = {}; }
  st.sent = st.sent || {}; st.cnt = st.cnt || {}; st.fresh = st.fresh || 0; st.pick = st.pick || {};
  function save() { try { localStorage.setItem(P.storage, JSON.stringify(st)); } catch (e) {} }
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'text') e.textContent = attrs[k]; else if (k === 'html') e.innerHTML = attrs[k];
      else if (attrs[k] !== null && attrs[k] !== undefined && attrs[k] !== false) e.setAttribute(k, attrs[k] === true ? '' : attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  // thin line icons (1.5px stroke), no emoji
  var IC = {
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    stop: '<rect x="7" y="7" width="10" height="10" rx="2"/>',
    clip: '<path d="M20 11.5l-7.8 7.8a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    phone: '<path d="M5 4h3.5l1.8 4.5-2.3 1.4a11 11 0 0 0 6.1 6.1l1.4-2.3L20 15.5V19a1.5 1.5 0 0 1-1.6 1.5A16 16 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4z"/>',
    cal: '<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    out: '<path d="M8 16L16 8M9 8h7v7"/>',
    play: '<circle cx="12" cy="12" r="8.5"/><path d="M10.5 9l4.5 3-4.5 3z"/>',
    chev: '<path d="M6 9l6 6 6-6"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8"/>',
    wave: '<path d="M3 12h2M7 8v8M11 5v14M15 8v8M19 10v4M21 12h0"/>',
    send: '<path d="M4 12l16-8-6 16-2.5-6.5z"/><path d="M11.5 13.5L20 4"/>',
    back: '<path d="M15 6l-6 6 6 6"/>',
    file: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/>'
  };
  function icon(n, cls) { var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ic' + (cls ? ' ' + cls : '')); s.setAttribute('aria-hidden', 'true'); s.innerHTML = IC[n]; return s; }
  function two(n) { return ('0' + n).slice(-2); }
  function clock(s) { return Math.floor(s / 60) + ':' + two(Math.floor(s % 60)); }
  function size(b) { return b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
  function kindOf(f) { var t = f.type || ''; return t.indexOf('image/') === 0 ? 'photo' : t.indexOf('video/') === 0 ? 'video' : t.indexOf('audio/') === 0 ? 'audio' : t === 'application/pdf' ? 'pdf' : 'file'; }
  function extOf(f) { var m = /\.([a-z0-9]{1,6})$/i.exec(f.name || ''); if (m) return m[1].toLowerCase(); var t = f.type || ''; return t.indexOf('mp4') > -1 ? 'm4a' : t.indexOf('webm') > -1 ? 'webm' : t.indexOf('jpeg') > -1 ? 'jpg' : t.indexOf('png') > -1 ? 'png' : 'bin'; }
  function clean(s) { return String(s || 'file').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').slice(0, 110); }
  var phoneMQ = window.matchMedia ? window.matchMedia('(max-width: 767px)') : { matches: false };
  var reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false;
  function settle(c) { if (reduce) return; c.classList.remove('settle'); void c.offsetWidth; c.classList.add('settle'); }

  // ---------- upload engine: one at a time, retry on failure ----------
  var chain = Promise.resolve(), inflight = 0, failed = 0;
  function api(body) {
    body.client = P.key;
    return fetch('/api/portal', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok || !j.ok) throw new Error('api'); return j; }); });
  }
  function put(url, file, bar, stEl) {
    return new Promise(function (res, rej) {
      var x = new XMLHttpRequest(); x.open('PUT', url);
      x.upload.onprogress = function (e) { if (e.lengthComputable) { var p = Math.round(e.loaded / e.total * 100); bar.style.width = p + '%'; stEl.textContent = p + '%'; } };
      x.onload = function () { (x.status >= 200 && x.status < 300) ? res() : rej(); };
      x.onerror = rej; x.send(file);
    });
  }
  function sentRow(nm) { return el('li', null, [el('div', { 'class': 'row' }, [el('span', { 'class': 'nm', text: nm }), el('span', { 'class': 'st ok', text: 'Sent' })])]); }
  function sendFile(file, name, list, line) {
    var stEl = el('span', { 'class': 'st', text: 'Waiting' }), bar = el('b'), barW = el('div', { 'class': 'pv-bar' }, [bar]);
    var li = el('li', null, [el('div', { 'class': 'row' }, [el('span', { 'class': 'nm', text: name + ' · ' + size(file.size) }), stEl]), barW]);
    list.appendChild(li); inflight++; busy();
    function go() {
      stEl.className = 'st'; stEl.textContent = 'Starting';
      return api({ action: 'open', name: name, mime: (file.type || 'application/octet-stream').split(';')[0], size: file.size })
        .then(function (j) { return put(j.uploadUrl, file, bar, stEl); })
        .then(function () {
          bar.style.width = '100%'; barW.className = 'pv-bar ok'; stEl.className = 'st ok'; stEl.textContent = 'Sent';
          var k = String(line); (st.sent[k] = st.sent[k] || []).push(name); st.fresh++; save(); refresh(); return true;
        }, function () {
          stEl.className = 'st bad'; stEl.textContent = 'Did not send'; failed++;
          var r = el('button', { type: 'button', 'class': 'pv-btn retry', text: 'Retry' });
          r.onclick = function () { r.remove(); failed--; inflight++; busy(); chain = chain.then(go).then(done, done); };
          stEl.appendChild(r); return false;
        });
    }
    function done(v) { inflight--; busy(); return v; }
    var p = chain.then(go).then(done, done); chain = p; return p;
  }
  function nameFor(n, f, kind) {
    var it = items[n - 1], slug = it ? it.slug : (P.free && P.free.slug) || 'notes', k = n + ':' + kind;
    st.cnt[k] = (st.cnt[k] || 0) + 1; save();
    return two(n) + '-' + slug + '-' + kind + '-' + st.cnt[k] + '.' + extOf(f);
  }

  // ---------- voice notes ----------
  var active = null;
  function pickType() {
    if (!window.MediaRecorder) return null;
    var c = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/aac'];
    for (var i = 0; i < c.length; i++) { try { if (!MediaRecorder.isTypeSupported || MediaRecorder.isTypeSupported(c[i])) return c[i]; } catch (e) {} }
    return '';
  }
  function micBtn() {
    return el('button', { type: 'button', 'class': 'pv-btn pv-mic', 'aria-pressed': 'false', 'aria-label': 'Record your answer', 'data-event': 'voice_record_portal' }, [icon('mic', 'm-on'), icon('stop', 'm-off'), el('span', { 'class': 'lab', text: 'Record' })]);
  }
  function recorder(n, recBtn, box, line, list) {
    var lab = recBtn.querySelector('.lab'), icOn = recBtn.querySelector('.m-on'), icOff = recBtn.querySelector('.m-off');
    var clk = el('span', { 'class': 'pv-clock', 'aria-live': 'off' }), audio = el('audio', { controls: true, preload: 'metadata', hidden: true });
    box.appendChild(clk); box.appendChild(audio);
    var cur = null, pending = false;
    function labs(rec) { lab.textContent = rec ? 'Stop' : 'Record'; recBtn.setAttribute('aria-label', rec ? 'Stop recording' : 'Record your answer'); icOn.style.display = rec ? 'none' : ''; icOff.style.display = rec ? '' : 'none'; }
    function idle() { recBtn.setAttribute('aria-pressed', 'false'); labs(false); clk.textContent = ''; box.hidden = audio.hidden; }
    function start() {
      var type = pickType();
      if (type === null || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { line.className = 'pv-line bad'; line.textContent = 'This browser cannot record here. Please type your answer.'; return; }
      if (active && active !== cur) active.stop();
      line.className = 'pv-line'; line.textContent = 'Asking for your microphone...';
      pending = true;
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
        pending = false;
        var parts = [], m, t0 = Date.now(), timer, ended = false, me = {};
        try { m = type ? new MediaRecorder(stream, { mimeType: type }) : new MediaRecorder(stream); } catch (e) { m = new MediaRecorder(stream); }
        function onHide() { if (document.visibilityState === 'hidden') me.stop(); }
        function finish() {
          if (ended) return; ended = true; clearInterval(timer);
          stream.getTracks().forEach(function (x) { try { x.stop(); } catch (e) {} });
          document.removeEventListener('visibilitychange', onHide); window.removeEventListener('pagehide', me.stop);
          if (active === me) active = null; cur = null; idle();
          var mt = (m.mimeType || type || 'audio/mp4').split(';')[0], blob = new Blob(parts, { type: mt });
          if (!blob.size) { line.className = 'pv-line bad'; line.textContent = 'Nothing was recorded. Try again.'; me.resolve(); return; }
          var secs = clock((Date.now() - t0) / 1000), f; try { f = new File([blob], 'voice', { type: mt }); } catch (e) { f = blob; }
          var name = nameFor(n, { name: '', type: mt }, 'voice');
          audio.src = URL.createObjectURL(blob); audio.hidden = false; box.hidden = false;
          line.className = 'pv-line'; line.textContent = 'Saving your voice note (' + secs + ')...';
          sendFile(f, name, list, n).then(function (ok) {
            line.className = ok ? 'pv-line' : 'pv-line bad';
            line.textContent = ok ? 'Voice note saved (' + secs + '). Record again to add another.' : 'Voice note not saved yet. Tap Retry below.';
            me.resolve();
          });
        }
        me.done = new Promise(function (r) { me.resolve = r; });
        me.stop = function () { try { if (m.state !== 'inactive') m.stop(); else finish(); } catch (e) { finish(); } };
        m.ondataavailable = function (e) { if (e.data && e.data.size) parts.push(e.data); };
        m.onstop = finish; m.onerror = function () { me.stop(); };
        try { m.start(1000); } catch (e) { stream.getTracks().forEach(function (x) { x.stop(); }); line.className = 'pv-line bad'; line.textContent = 'This browser cannot record here. Please type your answer.'; return; }
        active = cur = me;
        document.addEventListener('visibilitychange', onHide); window.addEventListener('pagehide', me.stop);
        recBtn.setAttribute('aria-pressed', 'true'); labs(true); box.hidden = false; audio.hidden = true; line.textContent = '';
        clk.textContent = 'Recording 0:00';
        timer = setInterval(function () { var s = (Date.now() - t0) / 1000; clk.textContent = 'Recording ' + clock(s); if (s >= 900) me.stop(); }, 250);
      }).catch(function () { pending = false; idle(); line.className = 'pv-line bad'; line.textContent = 'The microphone is blocked. Allow it in your browser settings, or type your answer.'; });
    }
    recBtn.addEventListener('click', function () { if (cur) cur.stop(); else if (!pending) start(); });
    idle(); box.hidden = true;
  }
  // answer box with Record built in (+ optional Add files)
  function answerBox(n, key, opts) {
    var line = el('p', { 'class': 'pv-line', role: 'status' }), list = el('ul', { 'class': 'pv-files' });
    var ta = el('textarea', { id: 'pv-' + key, 'data-key': key, placeholder: opts.placeholder || 'Type here, or tap Record and talk', 'aria-labelledby': opts.labelledby || null });
    ta.value = st[key] || ''; ta.addEventListener('input', function () { st[key] = ta.value; save(); refresh(); });
    var rec = micBtn(), recBox = el('div', { 'class': 'pv-rec' });
    var kids = [el('div', { 'class': 'pv-field' }, [ta, rec])];
    if (opts.files) {
      var fileIn = el('input', { type: 'file', multiple: true, hidden: true, accept: 'image/*,video/*,audio/*,application/pdf,.doc,.docx,.xls,.xlsx,.txt,.csv,.heic' });
      var addBtn = el('button', { type: 'button', 'class': 'pv-btn', 'data-event': 'file_add_portal' }, [icon('clip'), el('span', { text: opts.fileLabel || 'Add files' })]);
      addBtn.onclick = function () { fileIn.click(); };
      fileIn.onchange = function () { Array.prototype.forEach.call(fileIn.files, function (f) { sendFile(f, nameFor(n, f, kindOf(f)), list, n); }); fileIn.value = ''; };
      kids.push(el('div', { 'class': 'pv-ctl' }, [addBtn]), fileIn);
    }
    kids.push(recBox, line, list);
    recorder(n, rec, recBox, line, list);
    (st.sent[String(n)] || []).forEach(function (nm) { list.appendChild(sentRow(nm)); });
    return { node: el('div', null, kids), ta: ta };
  }

  // ---------- sections ----------
  var rails = [];
  function sec(label, kids, gap) { var s = el('section', { 'class': 'pv-s' + (gap ? ' pv-gap' : ''), 'data-rail': label }, kids); rails.push(s); return s; }
  function head() {
    var who = P.client ? 'Prepared for ' + P.client : (P.eyebrow || 'Your private page');
    var lock = el('div', { 'class': 'pv-lock' }, [el('span', { text: who }), el('span', { 'class': 'sep', 'aria-hidden': 'true', text: '·' }),
      el('a', { href: '/', target: '_blank', rel: 'noopener' }, [el('i', { 'aria-hidden': 'true' }), 'AI Voice Agency'])]);
    var kids = [lock, el('h1', { id: 'pv-h1', text: P.title }), P.lede ? el('p', { 'class': 'pv-lede', text: P.lede }) : null];
    if (P.goal) kids.push(el('div', { 'class': 'pv-card pv-goal' }, [icon('target'), el('div', null, [el('span', { 'class': 'pv-label', text: P.goalLabel || 'Your goal' }), el('p', { text: P.goal })])]));
    if (MODE === 'work' && items.length) {
      countB = el('b'); countS = el('span'); countI = el('i');
      kids.push(el('div', { 'class': 'pv-card pv-count', role: 'status', 'aria-live': 'polite' }, [el('div', { 'class': 'pv-count-row' }, [countB, countS]), el('div', { 'class': 'pv-meter', 'aria-hidden': 'true' }, [countI])]));
    }
    if (P.pdf) {
      var open = el('button', { type: 'button', 'class': 'pv-btn pri', 'data-event': 'pdf_open_portal' }, [icon('file'), 'Open']);
      var dl = el('a', { 'class': 'pv-btn', href: P.pdf.file, download: P.pdf.download || '', target: '_blank', rel: 'noopener', 'data-event': 'pdf_download_portal', text: 'Download' });
      open.onclick = function () { view(true); };
      kids.push(el('div', { 'class': 'pv-card pv-pdf' }, [
        el('img', { src: P.pdf.pages[0], alt: 'First page of ' + P.pdf.title, width: '96', height: '124', loading: 'lazy', decoding: 'async' }),
        el('div', null, [el('strong', { text: P.pdf.title }), el('div', { 'class': 'pv-acts' }, [open, dl])])]));
    }
    var s = el('header', { 'class': 'pv-top', 'data-rail': P.railTop || 'Welcome', 'aria-labelledby': 'pv-h1' }, kids); rails.push(s); return s;
  }
  function planSec() {
    if (!P.plan || !P.plan.steps || !P.plan.steps.length) return null;
    var ol = el('ol', { 'class': 'pv-list' });
    P.plan.steps.forEach(function (s, i) {
      ol.appendChild(el('li', { 'class': 'pv-card pv-step' }, [el('span', { 'class': 'pv-n', 'aria-hidden': 'true', text: String(i + 1) }),
        el('div', null, [el('h3', { text: s.t }), s.d ? el('p', { text: s.d }) : null])]));
    });
    return sec(P.plan.rail || 'Game plan', [el('p', { 'class': 'pv-label', text: P.plan.eyebrow || 'The plan' }), el('h2', { id: 'pv-plan-h', text: P.plan.title || 'Your game plan' }),
      P.plan.hint ? el('p', { 'class': 'pv-hint', text: P.plan.hint }) : null, ol, P.plan.foot ? el('p', { 'class': 'pv-plan-foot', text: P.plan.foot }) : null], true);
  }
  var picks = [];
  function menuSec() {
    var ol = el('ol', { 'class': 'pv-list' });
    menu.forEach(function (m) {
      var id = String(m.id), on = !!st.pick[id];
      var lab = el('span', { text: on ? (P.pickedLabel || 'Picked') : (P.pickLabel || 'I want this') });
      var b = el('button', { type: 'button', 'class': 'pv-btn pv-pick-btn', 'aria-pressed': on ? 'true' : 'false', 'aria-describedby': 'pv-m' + id, 'data-event': 'portal_pick' }, [icon('plus', 'off'), icon('check', 'on'), lab]);
      var c = el('li', { 'class': 'pv-card pv-pick', 'data-picked': on ? '1' : null }, [el('span', { 'class': 'pv-n', 'aria-hidden': 'true', text: id }),
        el('div', null, [el('h3', { id: 'pv-m' + id, text: m.t }), m.d ? el('p', { 'class': 'pv-item-d', text: m.d }) : null]), el('div', { 'class': 'pv-pick-act' }, [b])]);
      b.onclick = function () {
        var v = !st.pick[id]; if (v) st.pick[id] = true; else delete st.pick[id]; save();
        b.setAttribute('aria-pressed', v ? 'true' : 'false'); lab.textContent = v ? (P.pickedLabel || 'Picked') : (P.pickLabel || 'I want this');
        if (v) c.setAttribute('data-picked', '1'); else c.removeAttribute('data-picked'); settle(c); refresh();
      };
      picks.push(m); ol.appendChild(c);
    });
    return sec(P.menuRail || 'Menu', [el('p', { 'class': 'pv-label', text: P.menuEyebrow || menu.length + ' options' }), el('h2', { text: P.menuTitle || 'Pick where you want to start' }),
      P.menuHint ? el('p', { 'class': 'pv-hint', text: P.menuHint }) : null, ol], true);
  }
  var todos = [];
  function todoCard(n, it) {
    var kind = it.kind || 'ask', chipT = el('span', { text: 'To do' });
    var chip = el('span', { 'class': 'pv-chip' }, [icon('check'), chipT]);
    var hb = el('button', { type: 'button', 'class': 'pv-todo-head', 'aria-expanded': 'false', 'aria-controls': 'pv-b' + n }, [
      el('span', { 'class': 'pv-n', 'aria-hidden': 'true', text: String(n) }), el('span', { 'class': 'tx' }, [el('span', { 'class': 't3', id: 'pv-t' + n, text: it.t }), chip]), icon('chev', 'chev')]);
    var body = el('div', { 'class': 'pv-todo-body', id: 'pv-b' + n }), ta = null, inv = null;
    if (it.d) body.appendChild(el('p', { 'class': 'pv-item-d', text: it.d }));
    if (kind === 'access') {
      var on = !!st['i' + n], lab = el('span', { text: on ? (it.doneLabel || 'Invite sent') : (it.tap || 'I sent the invite') });
      inv = el('button', { type: 'button', 'class': 'pv-btn', 'aria-pressed': on ? 'true' : 'false', 'data-event': 'portal_invite' }, [icon('check'), lab]);
      inv.onclick = function () { var v = !st['i' + n]; st['i' + n] = v; save(); inv.setAttribute('aria-pressed', v ? 'true' : 'false'); lab.textContent = v ? (it.doneLabel || 'Invite sent') : (it.tap || 'I sent the invite'); refresh(); };
      body.appendChild(el('div', { 'class': 'pv-invite' }, [inv]));
    } else {
      var ab = answerBox(n, 'a' + n, { files: kind === 'file' || !!it.file, fileLabel: it.fileLabel, labelledby: 'pv-t' + n, placeholder: it.placeholder });
      ta = ab.ta; body.appendChild(ab.node);
    }
    var c = el('li', { 'class': 'pv-card pv-todo', 'data-n': String(n) }, [hb, body]);
    hb.onclick = function () { if (!phoneMQ.matches) return; openTodo(c.classList.contains('open') ? null : c); };
    var t = { n: n, el: c, hb: hb, ta: ta, inv: inv, chipT: chipT, state: null }; todos.push(t); return c;
  }
  function openTodo(c) {
    todos.forEach(function (t) { var o = t.el === c; t.el.classList.toggle('open', o); t.hb.setAttribute('aria-expanded', o || !phoneMQ.matches ? 'true' : 'false'); });
    if (c && phoneMQ.matches) setTimeout(function () { var r = c.getBoundingClientRect(); if (r.top < 0 || r.top > innerHeight * .5) window.scrollTo({ top: scrollY + r.top - 56, behavior: reduce ? 'auto' : 'smooth' }); }, 30);
  }
  function isDone(t) { return t.inv ? !!st['i' + t.n] : !!((t.ta && t.ta.value.trim()) || (st.sent[String(t.n)] || []).length); }
  function todoSec() {
    var ol = el('ol', { 'class': 'pv-list' });
    items.forEach(function (it, i) { ol.appendChild(todoCard(i + 1, it)); });
    return sec(P.listRail || 'To do', [el('p', { 'class': 'pv-label', text: items.length + ' things' }), el('h2', { text: P.listTitle || 'Your to-do list' }),
      P.listHint ? el('p', { 'class': 'pv-hint', text: P.listHint }) : null, ol], true);
  }
  function nextSec() {
    if (!P.next || !P.next.steps || !P.next.steps.length) return null;
    var ol = el('ol', { 'class': 'pv-next' }); P.next.steps.forEach(function (s) { ol.appendChild(el('li', { text: s })); });
    return sec(P.next.rail || 'Next', [el('h2', { text: P.next.title || 'What happens next' }), ol], true);
  }
  var freeTa = null;
  function freeSec() {
    if (!P.free) return null;
    var n = items.length + 1, ab = answerBox(n, 'free', { files: MODE === 'pick' ? false : false, labelledby: 'pv-free-h' });
    freeTa = ab.ta;
    return sec(P.free.rail || 'Notes', [el('div', { 'class': 'pv-card pv-free' }, [el('h2', { id: 'pv-free-h', text: P.free.label }), P.free.hint ? el('p', { 'class': 'pv-hint', text: P.free.hint }) : null, ab.node])], true);
  }
  function filesSec() {
    var show = P.files === undefined ? MODE === 'work' : !!P.files; if (!show) return null;
    var moreList = el('ul', { 'class': 'pv-files' }), moreIn = el('input', { id: 'pv-more', type: 'file', multiple: true, hidden: true });
    var drop = el('label', { 'class': 'pv-drop', 'for': 'pv-more' }, [el('strong', { text: 'Drop files here' }), el('span', { 'class': 'pv-btn' }, [icon('plus'), el('span', { text: 'Choose files' })])]);
    function more(fs) { Array.prototype.forEach.call(fs, function (f) { sendFile(f, clean(f.name), moreList, 0); }); }
    moreIn.onchange = function () { more(moreIn.files); moreIn.value = ''; };
    ['dragenter', 'dragover'].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
    ['dragleave', 'drop'].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.remove('over'); }); });
    drop.addEventListener('drop', function (e) { if (e.dataTransfer && e.dataTransfer.files) more(e.dataTransfer.files); });
    (st.sent['0'] || []).forEach(function (nm) { moreList.appendChild(sentRow(nm)); });
    return sec('Files', [el('h2', { text: P.filesTitle || 'Your files' }), P.filesHint ? el('p', { 'class': 'pv-hint', text: P.filesHint }) : null, drop, moreIn, moreList], true);
  }
  var LINKS = [
    { t: 'Book a time with Shane', d: 'Pick a time that works for you.', href: 'https://aivoiceagency.ai/book/' },
    { t: 'Visit AI Voice Agency', d: 'See how our AI answers and books. Call it right from the site.', href: 'https://aivoiceagency.ai' },
    { t: 'Visit AI Chauffeur', d: 'Hear our AI answer for a car service, live.', href: 'https://aichauffeur.ai' }
  ];
  function linksSec() {
    var ls = P.links === false ? [] : (P.links || LINKS); if (!ls.length) return null;
    var grid = el('div', { 'class': 'pv-links' });
    ls.forEach(function (l) {
      var tel = /^tel:/.test(l.href), book = /\/book\/?$/.test(l.href);
      grid.appendChild(el('a', { 'class': 'pv-card pv-link', href: l.href, target: tel ? null : '_blank', rel: tel ? null : 'noopener', 'data-event': 'portal_link' }, [
        el('span', { 'class': 'badge' }, [icon(tel ? 'phone' : book ? 'cal' : /aivoiceagency/.test(l.href) ? 'wave' : 'play')]),
        el('div', null, [el('strong', { text: l.t }), l.d ? el('span', { text: l.d }) : null]), icon(tel ? 'phone' : 'out', 'go')]));
    });
    return sec('Talk to us', [el('h2', { text: P.linksTitle || 'Talk to us' }), grid], true);
  }

  // ---------- counter + send state ----------
  var countB, countS, countI;
  function pickedList() { return menu.filter(function (m) { return st.pick[String(m.id)]; }); }
  function refresh() {
    var msg;
    if (MODE === 'work') {
      var doneN = 0;
      todos.forEach(function (t) {
        var s = isDone(t) ? 'done' : 'todo'; if (s === 'done') doneN++;
        if (t.state && t.state !== s) settle(t.el);
        t.state = s; t.el.setAttribute('data-state', s); t.chipT.textContent = s === 'done' ? 'Done' : 'To do';
      });
      var total = todos.length;
      if (countB) { countB.textContent = doneN + ' of ' + total + ' done'; countS.textContent = doneN === total && total ? 'All set. Thank you.' : 'Send any time, even part way'; countI.style.width = (total ? doneN / total * 100 : 0) + '%'; }
      msg = [el('b', { text: doneN + ' of ' + total + ' done' }), st.fresh ? ' · ' + st.fresh + ' new file' + (st.fresh === 1 ? '' : 's') + ' saved' : ' · Send when you are ready'];
    } else {
      var k = pickedList().length;
      msg = k ? [el('b', { text: k + ' picked' }), ' · Send when you are ready'] : ['Tap ', el('b', { text: P.pickLabel || 'I want this' }), ' on any you want'];
    }
    if (!sending) { sendMsg.textContent = ''; msg.forEach(function (m) { sendMsg.appendChild(typeof m === 'string' ? document.createTextNode(m) : m); }); sendMsg.className = 'pv-send-msg'; }
  }

  // ---------- PDF viewer ----------
  var viewer, lastFocus;
  function buildViewer() {
    var close = el('button', { type: 'button', 'class': 'pv-btn', 'data-event': 'pdf_close_portal', 'aria-label': 'Close the PDF and go back to your page' }, [icon('back'), 'Back']);
    var dl = el('a', { 'class': 'pv-btn', href: P.pdf.file, download: P.pdf.download || '', target: '_blank', rel: 'noopener', text: 'Download' });
    var body = el('div', { 'class': 'pv-view-body' });
    P.pdf.pages.forEach(function (src, i) { body.appendChild(el('img', { src: src, alt: P.pdf.title + ', page ' + (i + 1), loading: i ? 'lazy' : 'eager', decoding: 'async', width: '1400', height: '1812' })); });
    viewer = el('div', { 'class': 'pv-view', role: 'dialog', 'aria-modal': 'true', 'aria-label': P.pdf.title, hidden: true }, [
      el('div', { 'class': 'pv-view-top' }, [close, el('span', { text: P.pdf.title }), dl]), body]);
    close.onclick = function () { history.state && history.state.pv ? history.back() : view(false, true); };
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !viewer.hidden) close.onclick(); });
    document.body.appendChild(viewer);
    window.addEventListener('popstate', function () { if (!viewer.hidden) view(false, true); });
  }
  function view(on, fromHistory) {
    if (!viewer) buildViewer();
    if (on) { lastFocus = document.activeElement; viewer.hidden = false; document.body.classList.add('pv-locked'); try { history.pushState({ pv: 1 }, '', '#pdf'); } catch (e) {} viewer.querySelector('button').focus(); }
    else { viewer.hidden = true; document.body.classList.remove('pv-locked'); if (!fromHistory && history.state && history.state.pv) history.back(); if (lastFocus) lastFocus.focus(); }
  }

  // ---------- send ----------
  var sending = false, sendMsg = el('p', { 'class': 'pv-send-msg', role: 'status', 'aria-live': 'polite' });
  var sendLabel = P.sendLabel || 'Send it to us';
  var sendBtn = el('button', { type: 'button', 'class': 'pv-btn pri', 'data-event': 'portal_send' }, [icon('send'), el('span', { text: sendLabel })]);
  function busy() { if (sendBtn) sendBtn.lastChild.textContent = inflight ? 'Saving files...' : sendLabel; }
  function extra(n) { var s = st.sent[String(n)] || []; return s.length ? '\nFiles and voice notes: ' + s.join(', ') : ''; }
  function answers() {
    var out = [];
    if (MODE === 'pick') {
      var pk = pickedList();
      out.push('PICKS (' + pk.length + '):\n' + (pk.length ? pk.map(function (m) { return m.id + '. ' + m.t; }).join('\n') : 'none yet'));
      out.push('Full menu:\n' + menu.map(function (m) { return '[' + (st.pick[String(m.id)] ? 'x' : ' ') + '] ' + m.id + '. ' + m.t; }).join('\n'));
    } else {
      items.forEach(function (it, i) {
        var n = i + 1, a = it.kind === 'access' ? (st['i' + n] ? 'Invite sent' : 'Not yet') : (st['a' + n] || '').trim();
        out.push(n + '. ' + it.t + '\n' + (a || '(no answer yet)') + extra(n));
      });
    }
    if (P.free) out.push(P.free.label + ':\n' + ((st.free || '').trim() || '(blank)') + extra(items.length + 1));
    var more = st.sent['0'] || []; if (more.length) out.push('More files: ' + more.join(', '));
    return out.join('\n\n');
  }
  sendBtn.onclick = function () {
    sending = true; sendBtn.disabled = true; sendMsg.className = 'pv-send-msg'; sendMsg.textContent = 'Sending...';
    var stop = active ? (active.stop(), active.done) : Promise.resolve();
    var n = 0;
    stop.then(function () { return chain; })
      .then(function () { if (failed) throw new Error('failed'); n = st.fresh; })
      .then(function () { return api({ action: 'submit', files: n, text: answers(), test: ZZ }); })
      .then(function () { st.fresh = Math.max(0, st.fresh - n); save(); sendMsg.className = 'pv-send-msg ok'; sendMsg.textContent = P.doneLine || 'Got it. Shane has it now.'; },
        function () { sendMsg.className = 'pv-send-msg bad'; sendMsg.textContent = failed ? 'A file did not send. Tap Retry next to it, then tap Send again.' : 'That did not go through. Check your signal and tap Send again.'; })
      .then(function () { sending = false; sendBtn.disabled = false; busy(); });
  };
  window.addEventListener('beforeunload', function (e) { if (active || inflight) { e.preventDefault(); e.returnValue = ''; } });

  // ---------- scroll light ----------
  function scrollLight() {
    var N = rails.length; if (N < 2) return;
    var rail = el('div', { 'class': 'pv-rail', 'aria-hidden': 'true' }), fil = el('div', { 'class': 'fil' }), tip = el('div', { 'class': 'tip' });
    rail.appendChild(el('div', { 'class': 'trk' })); rail.appendChild(fil); rail.appendChild(tip);
    var dots = rails.map(function (s, i) {
      var d = el('div', { 'class': 'pv-dot', style: 'top:' + (i / (N - 1) * 100) + '%' }, [el('i'), el('span', { 'class': 'tt', text: s.getAttribute('data-rail') })]);
      d.onclick = function () { window.scrollTo({ top: Math.max(0, s.getBoundingClientRect().top + scrollY - 24), behavior: reduce ? 'auto' : 'smooth' }); };
      rail.appendChild(d); return d;
    });
    var topI = el('i'), top = el('div', { 'class': 'pv-topline', 'aria-hidden': 'true' }, [topI]);
    var pillN = el('b'), pillT = el('span'), pill = el('div', { 'class': 'pv-pill', 'aria-hidden': 'true' }, [pillN, document.createTextNode(' / ' + N + ' · '), pillT]);
    document.body.appendChild(rail); document.body.appendChild(top); document.body.appendChild(pill);
    var cur = 0, curTop = 0, raf = 0, lastA = -1;
    function target() {
      var y = scrollY, max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      var marks = rails.map(function (s) { return Math.max(0, s.getBoundingClientRect().top + y - innerHeight * .4); });
      var a = 0; for (var i = 0; i < N; i++) if (y >= marks[i] - 1) a = i;
      var pos;
      if (y >= max - 2) { a = N - 1; pos = 1; }
      else if (a >= N - 1) pos = 1;
      else { var span = Math.max(1, Math.min(marks[a + 1], max) - marks[a]); pos = (a + Math.min(1, (y - marks[a]) / span)) / (N - 1); }
      return { a: a, pos: pos, page: Math.min(1, y / max) };
    }
    function paint(t) {
      fil.style.height = (cur * 100) + '%'; tip.style.top = (cur * 100) + '%';
      topI.style.transform = 'scaleX(' + curTop.toFixed(4) + ')';
      if (t.a !== lastA) {
        dots.forEach(function (d, i) { d.className = 'pv-dot' + (i === t.a ? ' on' : i < t.a ? ' passed' : ''); });
        pillN.textContent = String(t.a + 1); pillT.textContent = rails[t.a].getAttribute('data-rail'); lastA = t.a;
      }
      pill.classList.toggle('show', scrollY > 140);
    }
    function tick() {
      raf = 0; var t = target();
      if (reduce) { cur = t.pos; curTop = t.page; paint(t); return; }
      cur += (t.pos - cur) * .16; curTop += (t.page - curTop) * .16;
      if (Math.abs(t.pos - cur) < .0005) cur = t.pos; if (Math.abs(t.page - curTop) < .0005) curTop = t.page;
      paint(t);
      if (cur !== t.pos || curTop !== t.page) raf = requestAnimationFrame(tick);
    }
    function kick() { if (!raf) raf = requestAnimationFrame(tick); }
    window.addEventListener('scroll', kick, { passive: true }); window.addEventListener('resize', kick);
    kick();
  }

  // ---------- draw ----------
  root.className = 'pv';
  root.appendChild(head());
  [planSec(), MODE === 'pick' ? menuSec() : todoSec(), MODE === 'pick' ? nextSec() : null, freeSec(), filesSec(), linksSec()].forEach(function (s) { if (s) root.appendChild(s); });
  if (P.foot) root.appendChild(el('p', { 'class': 'pv-foot', text: P.foot })); // v2.1: no phone line by default (the AVA card calls from the site)
  document.body.appendChild(el('div', { 'class': 'pv-send' }, [el('div', { 'class': 'pv-send-in' }, [sendMsg, sendBtn])]));
  if (MODE === 'work') {
    var first = null; todos.forEach(function (t) { if (!first && !isDone(t)) first = t.el; });
    todos.forEach(function (t) { t.state = isDone(t) ? 'done' : 'todo'; });
    openTodo(phoneMQ.matches ? (first || (todos[0] && todos[0].el)) : null);
    if (phoneMQ.addEventListener) phoneMQ.addEventListener('change', function () { openTodo(phoneMQ.matches ? (todos[0] && todos[0].el) : null); });
  }
  refresh();
  scrollLight();
  if (location.hash === '#pdf' && P.pdf) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} }
})();
