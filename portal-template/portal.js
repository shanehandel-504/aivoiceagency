/* portal-template/portal.js · AVA client portal engine (Dec 2 2026, FIX-2). One file for every client portal.
   The page sets window.PORTAL (see PORTAL-TEMPLATE-HOWTO.md) and loads this file; this file draws everything.
   - Ticks and typed answers save on the phone (localStorage, PORTAL.storage).
   - Every line has Record (voice note) and Add files. Files and voice notes upload to Drive the moment they are picked
     or stopped (POST /api/portal {action:'open'} returns a Drive upload URL; the browser PUTs the bytes there), so
     nothing is lost before Send. Send files the typed answers as one Google Doc and emails Shane.
   - The PDF opens in an in-page viewer (page images, Close + Download); the phone's Back button closes it too.
   - ?zz=1 marks a Send as ZZ TEST. */
(function () {
  'use strict';
  var P = window.PORTAL; if (!P) return;
  var root = document.getElementById('portal'); if (!root) return;
  var ZZ = /[?&]zz=1(&|$)/.test(location.search);
  var st = {}; try { st = JSON.parse(localStorage.getItem(P.storage)) || {}; } catch (e) { st = {}; }
  st.sent = st.sent || {}; st.cnt = st.cnt || {}; st.fresh = st.fresh || 0;
  function save() { try { localStorage.setItem(P.storage, JSON.stringify(st)); } catch (e) {} }
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'text') e.textContent = attrs[k]; else if (k === 'html') e.innerHTML = attrs[k];
      else if (attrs[k] !== null && attrs[k] !== undefined && attrs[k] !== false) e.setAttribute(k, attrs[k] === true ? '' : attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }
  function two(n) { return ('0' + n).slice(-2); }
  function clock(s) { return Math.floor(s / 60) + ':' + two(Math.floor(s % 60)); }
  function size(b) { return b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
  function kindOf(f) { var t = f.type || ''; return t.indexOf('image/') === 0 ? 'photo' : t.indexOf('video/') === 0 ? 'video' : t.indexOf('audio/') === 0 ? 'audio' : t === 'application/pdf' ? 'pdf' : 'file'; }
  function extOf(f) { var m = /\.([a-z0-9]{1,6})$/i.exec(f.name || ''); if (m) return m[1].toLowerCase(); var t = f.type || ''; return t.indexOf('mp4') > -1 ? 'm4a' : t.indexOf('webm') > -1 ? 'webm' : t.indexOf('jpeg') > -1 ? 'jpg' : t.indexOf('png') > -1 ? 'png' : 'bin'; }
  function clean(s) { return String(s || 'file').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').slice(0, 110); }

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
  // sendFile(file, name, listEl, line) → uploads now; resolves true when in Drive.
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
    var it = P.items[n - 1], slug = it ? it.slug : P.free.slug, k = n + ':' + kind;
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
  function recorder(n, recBtn, box, line, list) {
    var lab = recBtn.querySelector('.lab'), labs = function (t, a) { lab.textContent = t; recBtn.setAttribute('aria-label', a); }, clk = el('span', { 'class': 'pv-clock', 'aria-live': 'off' }), audio = el('audio', { controls: true, preload: 'metadata', hidden: true });
    box.appendChild(clk); box.appendChild(audio);
    var cur = null, pending = false;
    function idle() { recBtn.setAttribute('aria-pressed', 'false'); labs('Record', 'Record your answer'); clk.textContent = ''; box.hidden = audio.hidden; }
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
        recBtn.setAttribute('aria-pressed', 'true'); labs('Stop', 'Stop recording'); box.hidden = false; audio.hidden = true; line.textContent = '';
        clk.textContent = 'Recording 0:00';
        timer = setInterval(function () { var s = (Date.now() - t0) / 1000; clk.textContent = 'Recording ' + clock(s); if (s >= 900) me.stop(); }, 250);
      }).catch(function () { pending = false; idle(); line.className = 'pv-line bad'; line.textContent = 'The microphone is blocked. Allow it in your browser settings, or type your answer.'; });
    }
    recBtn.addEventListener('click', function () { if (cur) cur.stop(); else if (!pending) start(); });
    idle(); box.hidden = true;
  }

  // ---------- page ----------
  var total = P.items.length, cards = [];
  var ringFg, ringTx, progB, progS;
  function head() {
    var C = 2 * Math.PI * 32;
    var svg = '<svg class="pv-ring" viewBox="0 0 76 76" aria-hidden="true"><circle class="bg" cx="38" cy="38" r="32"/><circle class="fg" cx="38" cy="38" r="32" stroke-dasharray="' + C.toFixed(2) + '" stroke-dashoffset="' + C.toFixed(2) + '"/><text x="38" y="39">0</text></svg>';
    var ring = el('div', { html: svg }); ring = ring.firstChild;
    ringFg = ring.querySelector('.fg'); ringTx = ring.querySelector('text'); ringFg._c = C;
    progB = el('b'); progS = el('span');
    var pdf = null;
    if (P.pdf) {
      var open = el('button', { type: 'button', 'class': 'pv-btn pri', 'data-event': 'pdf_open_portal', text: 'Open' });
      var dl = el('a', { 'class': 'pv-btn', href: P.pdf.file, download: P.pdf.download || '', target: '_blank', rel: 'noopener', 'data-event': 'pdf_download_portal', text: 'Download' });
      open.onclick = function () { view(true); };
      pdf = el('div', { 'class': 'pv-pdf' }, [
        el('img', { src: P.pdf.pages[0], alt: 'First page of ' + P.pdf.title, width: '104', height: '134', loading: 'lazy', decoding: 'async' }),
        el('div', null, [el('strong', { text: P.pdf.title }), el('div', { 'class': 'pv-acts' }, [open, dl])])]);
    }
    return el('header', null, [
      el('a', { 'class': 'pv-mark', href: '/', target: '_blank', rel: 'noopener' }, [el('i', { 'aria-hidden': 'true' }), document.createTextNode('AI Voice Agency')]),
      el('section', { 'class': 'pv-s', 'aria-labelledby': 'pv-h1' }, [
        el('p', { 'class': 'pv-eyebrow', text: P.eyebrow || 'Your private page' }),
        el('h1', { id: 'pv-h1', text: P.title }),
        el('p', { 'class': 'pv-lede', text: P.lede }),
        el('div', { 'class': 'pv-prog', role: 'status', 'aria-live': 'polite' }, [ring, el('div', null, [progB, progS])]),
        pdf])]);
  }
  function card(n, it, free) {
    var key = free ? 'free' : 'a' + n, line = el('p', { 'class': 'pv-line', role: 'status' }), list = el('ul', { 'class': 'pv-files' });
    var recBtn = el('button', { type: 'button', 'class': 'pv-btn', 'aria-pressed': 'false', 'data-event': 'voice_record_portal' }, [el('span', { 'class': 'dot', 'aria-hidden': 'true' }), el('span', { 'class': 'lab', text: 'Record' })]);
    var fileIn = el('input', { type: 'file', multiple: true, hidden: true, accept: 'image/*,video/*,audio/*,application/pdf,.doc,.docx,.xls,.xlsx,.txt,.csv,.heic' });
    var addBtn = el('button', { type: 'button', 'class': 'pv-btn', 'data-event': 'file_add_portal' }, [el('span', { 'class': 'plus', 'aria-hidden': 'true', text: '+' }), el('span', { text: 'Add files' })]);
    addBtn.onclick = function () { fileIn.click(); };
    fileIn.onchange = function () { Array.prototype.forEach.call(fileIn.files, function (f) { sendFile(f, nameFor(n, f, kindOf(f)), list, n); }); fileIn.value = ''; };
    var ta = el('textarea', { id: 'pv-' + key, 'data-key': key, placeholder: free ? 'Type here' : null });
    ta.value = st[key] || ''; ta.addEventListener('input', function () { st[key] = ta.value; save(); refresh(); });
    var recBox = el('div', { 'class': 'pv-rec' });
    var kids = [], stateEl = null, cb = null;
    if (free) {
      kids.push(el('h2', null, [el('label', { 'for': 'pv-free', text: P.free.label })]));
      kids.push(ta);
    } else {
      stateEl = el('span', { 'class': 'pv-state', text: 'To do' });
      cb = el('input', { type: 'checkbox', 'data-c': String(n) }); cb.checked = !!st['c' + n];
      cb.addEventListener('change', function () { st['c' + n] = cb.checked; save(); refresh(); });
      kids.push(el('div', { 'class': 'pv-head' }, [el('span', { 'class': 'pv-num', 'aria-hidden': 'true', text: two(n) }), el('h3', { 'class': 'pv-title', id: 'pv-t' + n, text: it.t }), stateEl]));
      kids.push(el('label', { 'class': 'pv-tick' }, [cb, el('span', { text: 'Mark this one done' })]));
      kids.push(el('label', { 'class': 'pv-ans', 'for': 'pv-' + key }, [el('span', { text: 'Your answer' })]));
      kids.push(ta);
    }
    kids.push(el('div', { 'class': 'pv-ctl' }, [recBtn, addBtn]), fileIn, recBox, line, list);
    var c = el(free ? 'div' : 'li', { 'class': 'pv-card', 'data-n': String(n), 'aria-labelledby': free ? null : 'pv-t' + n }, kids);
    recorder(n, recBtn, recBox, line, list);
    (st.sent[String(n)] || []).forEach(function (nm) {
      list.appendChild(el('li', null, [el('div', { 'class': 'row' }, [el('span', { 'class': 'nm', text: nm }), el('span', { 'class': 'st ok', text: 'Sent' })])]));
    });
    cards.push({ n: n, el: c, ta: ta, cb: cb, stateEl: stateEl });
    return c;
  }
  function refresh() {
    var doneN = 0;
    cards.forEach(function (c) {
      if (!c.cb) return;
      var sent = (st.sent[String(c.n)] || []).length, s = c.cb.checked ? 'done' : ((c.ta.value.trim() || sent) ? 'answered' : 'todo');
      if (c.cb.checked) doneN++;
      c.el.setAttribute('data-state', s); c.stateEl.textContent = s === 'done' ? 'Done' : s === 'answered' ? 'Answered' : 'To do';
    });
    ringFg.style.strokeDashoffset = String(ringFg._c * (1 - doneN / total)); ringTx.textContent = String(doneN);
    progB.textContent = doneN === total ? 'All ' + total + ' done. Thank you.' : doneN + ' of ' + total + ' done';
    progS.textContent = 'Tick each line as you finish it';
    if (!sending) sendMsg.textContent = '', sendMsg.appendChild(el('b', { text: doneN + ' of ' + total + ' done' })), sendMsg.appendChild(document.createTextNode(st.fresh ? ' · ' + st.fresh + ' new file' + (st.fresh === 1 ? '' : 's') + ' saved' : ' · Send when you are ready')), sendMsg.className = 'pv-send-msg';
  }

  // ---------- PDF viewer ----------
  var viewer, lastFocus;
  function buildViewer() {
    var close = el('button', { type: 'button', 'class': 'pv-btn', 'data-event': 'pdf_close_portal', text: '← Back', 'aria-label': 'Close the PDF and go back to your page' });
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
    if (on) { lastFocus = document.activeElement; viewer.hidden = false; document.body.classList.add('pv-lock'); try { history.pushState({ pv: 1 }, '', '#pdf'); } catch (e) {} viewer.querySelector('button').focus(); }
    else { viewer.hidden = true; document.body.classList.remove('pv-lock'); if (!fromHistory && history.state && history.state.pv) history.back(); if (lastFocus) lastFocus.focus(); }
  }

  // ---------- send ----------
  var sending = false, sendMsg = el('p', { 'class': 'pv-send-msg', role: 'status', 'aria-live': 'polite' });
  var sendBtn = el('button', { type: 'button', 'class': 'pv-btn pri', 'data-event': 'portal_send', text: 'Send it to us' });
  function busy() { if (sendBtn) sendBtn.textContent = inflight ? 'Saving files...' : 'Send it to us'; }
  function answers() {
    function extra(n) { var s = st.sent[String(n)] || []; return s.length ? '\nFiles and voice notes: ' + s.join(', ') : ''; }
    var out = [];
    P.items.forEach(function (it, i) { var n = i + 1; out.push(n + '. ' + it.t + '\n[' + (st['c' + n] ? 'x' : ' ') + '] ' + (st['a' + n] || '').trim() + extra(n)); });
    out.push(P.free.label + ':\n' + (st.free || '').trim() + extra(P.items.length + 1));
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
      .then(function () { st.fresh = Math.max(0, st.fresh - n); save(); sendMsg.className = 'pv-send-msg ok'; sendMsg.textContent = P.doneLine; },
        function () { sendMsg.className = 'pv-send-msg bad'; sendMsg.textContent = failed ? 'A file did not send. Tap Retry next to it, then tap Send again.' : 'That did not go through. Check your signal and tap Send again.'; })
      .then(function () { sending = false; sendBtn.disabled = false; busy(); });
  };
  window.addEventListener('beforeunload', function (e) { if (active || inflight) { e.preventDefault(); e.returnValue = ''; } });

  // ---------- optional: game plan rail (P.plan) and Talk to us block (P.links) ----------
  function planSec() {
    if (!P.plan || !P.plan.steps || !P.plan.steps.length) return null;
    var ol = el('ol', { 'class': 'pv-list pv-plan' });
    P.plan.steps.forEach(function (s, i) {
      ol.appendChild(el('li', { 'class': 'pv-card pv-step' }, [el('div', { 'class': 'pv-head' }, [
        el('span', { 'class': 'pv-num', 'aria-hidden': 'true', text: two(i + 1) }),
        el('div', null, [el('h3', { 'class': 'pv-title', text: s.t }), s.d ? el('p', { 'class': 'pv-step-d', text: s.d }) : null])])]));
    });
    return el('section', { 'class': 'pv-s', 'aria-labelledby': 'pv-plan-h' }, [
      el('p', { 'class': 'pv-eyebrow', text: P.plan.eyebrow || 'The plan' }),
      el('h2', { id: 'pv-plan-h', text: P.plan.title || 'Your game plan' }),
      P.plan.hint ? el('p', { 'class': 'pv-hint', text: P.plan.hint }) : null, ol,
      P.plan.foot ? el('p', { 'class': 'pv-plan-foot', text: P.plan.foot }) : null]);
  }
  var LINKS = [
    { t: 'Book a time with Shane', d: 'Pick a time that works for you.', href: 'https://aivoiceagency.ai/book/' },
    { t: 'Call AI Voice Agency', d: 'Talk to our AI any time, day or night.', href: 'tel:+14142408930' },
    { t: 'Try AI Chauffeur', d: 'Hear our AI answer for a car service.', href: 'https://aichauffeur.ai' }
  ];
  function linksSec() {
    var ls = P.links === false ? [] : (P.links || LINKS);
    if (!ls.length) return null;
    var grid = el('div', { 'class': 'pv-links' });
    ls.forEach(function (l) {
      var tel = /^tel:/.test(l.href);
      grid.appendChild(el('a', { 'class': 'pv-link', href: l.href, target: tel ? null : '_blank', rel: tel ? null : 'noopener', 'data-event': 'portal_link' }, [
        el('strong', { text: l.t }), l.d ? el('span', { text: l.d }) : null, el('i', { 'aria-hidden': 'true', text: tel ? '\u260E' : '\u2197' })]));
    });
    return el('section', { 'class': 'pv-s', 'aria-labelledby': 'pv-links-h' }, [
      el('h2', { id: 'pv-links-h', text: P.linksTitle || 'Talk to us' }), grid]);
  }

  // ---------- draw ----------
  var listEl = el('ol', { 'class': 'pv-list' });
  P.items.forEach(function (it, i) { listEl.appendChild(card(i + 1, it, false)); });
  var moreList = el('ul', { 'class': 'pv-files' }), moreIn = el('input', { id: 'pv-more', type: 'file', multiple: true, hidden: true });
  var drop = el('label', { 'class': 'pv-drop', 'for': 'pv-more' }, [el('strong', { text: 'Drop files here' }), el('span', { 'class': 'pv-hint', text: 'or' }), el('br'), el('span', { 'class': 'pv-btn' }, [el('span', { 'class': 'plus', 'aria-hidden': 'true', text: '+' }), el('span', { text: 'Choose files' })])]);
  function more(fs) { Array.prototype.forEach.call(fs, function (f) { sendFile(f, clean(f.name), moreList, 0); }); }
  moreIn.onchange = function () { more(moreIn.files); moreIn.value = ''; };
  ['dragenter', 'dragover'].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.remove('over'); }); });
  drop.addEventListener('drop', function (e) { if (e.dataTransfer && e.dataTransfer.files) more(e.dataTransfer.files); });
  (st.sent['0'] || []).forEach(function (nm) { moreList.appendChild(el('li', null, [el('div', { 'class': 'row' }, [el('span', { 'class': 'nm', text: nm }), el('span', { 'class': 'st ok', text: 'Sent' })])])); });

  root.className = 'pv';
  root.appendChild(head());
  var planEl = planSec(); if (planEl) root.appendChild(planEl);
  root.appendChild(el('section', { 'class': 'pv-s', 'aria-labelledby': 'pv-todo' }, [
    el('p', { 'class': 'pv-eyebrow', text: total + ' things' }), el('h2', { id: 'pv-todo', text: P.listTitle || 'Your to-do list' }),
    P.listHint ? el('p', { 'class': 'pv-hint', text: P.listHint }) : null, listEl]));
  var freeCard = card(P.items.length + 1, null, true);
  root.appendChild(el('section', { 'class': 'pv-s' }, [freeCard]));
  root.appendChild(el('section', { 'class': 'pv-s', 'aria-labelledby': 'pv-more-h' }, [
    el('h2', { id: 'pv-more-h', text: P.filesTitle || 'Your files' }),
    el('p', { 'class': 'pv-hint', text: P.filesHint }), drop, moreIn, moreList]));
  var linksEl = linksSec(); if (linksEl) root.appendChild(linksEl);
  root.appendChild(el('p', { 'class': 'pv-foot' }, [document.createTextNode('Questions? Call '), el('a', { href: 'tel:+1' + P.phone.replace(/\D/g, ''), text: P.phone }), document.createTextNode('.')]));
  document.body.appendChild(el('div', { 'class': 'pv-send' }, [el('div', { 'class': 'pv-send-in' }, [sendMsg, sendBtn])]));
  refresh();
  if (location.hash === '#pdf' && P.pdf) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} }
})();
