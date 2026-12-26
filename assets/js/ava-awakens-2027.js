/* ava-awakens-2027.js · Dec 25 2026 · AVA Awakens: the Pulse-Pebble as the star of the chat button.
   Staged for the hidden /preview-ava-awakens/ page only. No live page loads this file until Shane types GO.
   Pairs with assets/css/ava-awakens-2027.css.

   var k = AvaAwakens.dock(el, { brand: 'ava' });     builds AVA on top of the Let's Chat pill, the typing bar and the chat
   k.open()  k.close()  k.send('a question')  k.nudge()  k.setBrand('aic')  k.char()  k.state()  k.log

   var c = AvaAwakens.character(span);                 the character alone
   c.look(x, y)  c.lookAt(el)  c.blink()               eyes: x and y run from -1 to 1
   c.press()  c.nod()  c.toss('✨')  c.love()  c.answer()  c.worry()  c.nudge({ bubble: fn })
   c.state('idle' | 'draft' | 'working' | 'listening' | 'speaking', read)     read() gives sound levels from 0 to 1
   c.mood('calm' | '')                                 calm: no emoji, no bounce, soft eyes

   Every move follows a real event on the page: a key press, a question that was sent, an answer that came back, a failed try.
   A step pill is shown only while that step is really happening. Answers come from /api/ask, the same service as every Ask box.
   Nothing here opens the mic, plays a sound, asks for a call or sends a message to anyone. One reaction at a time. */
(function (w, d) {
  'use strict';
  if (w.AvaAwakens) return;
  var still = w.matchMedia ? w.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var raf = w.requestAnimationFrame ? w.requestAnimationFrame.bind(w) : function (f) { return setTimeout(function () { f(Date.now()); }, 33); };
  var caf = w.cancelAnimationFrame ? w.cancelAnimationFrame.bind(w) : clearTimeout;
  var n = 0, all = [];
  var BODY = 'M52 13C76 10 104 26 108 56c3 26-16 49-48 50C30 107 10 90 11 62 12 34 30 15 52 13z';
  var ONCE = ['is-blink', 'is-happy', 'is-smile', 'is-worry', 'is-bright', 'is-breath', 'is-rock', 'is-nod', 'is-press', 'is-throw', 'is-bounce', 'is-grow', 'is-lean'];
  var GAZE = { working: [-.5, -.85], listening: [0, .1], speaking: [0, 0], idle: [0, 0], draft: [0, 0] };

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function stop(at, v, more) { return '<stop offset="' + at + '" style="stop-color:var(' + v + ')' + (more || '') + '"/>'; }
  function art(id) {
    return '<defs><radialGradient id="' + id + 'a" cx=".34" cy=".24" r=".92"><stop offset="0" stop-color="#5E677C"/><stop offset=".5" stop-color="#222632"/><stop offset="1" stop-color="#07080B"/></radialGradient>' +
      '<radialGradient id="' + id + 'b" cx=".5" cy=".5" r=".5">' + stop(0, '--aa-hi') + stop(.42, '--aa-c') + stop(1, '--aa-c', ';stop-opacity:0') + '</radialGradient>' +
      '<clipPath id="' + id + 'c"><path d="' + BODY + '"/></clipPath></defs>' +
      '<g class="aa-tilt">' +
      '<path d="' + BODY + '" fill="url(#' + id + 'a)"/>' +
      '<g clip-path="url(#' + id + 'c)"><ellipse class="aa-ember" cx="62" cy="116" rx="54" ry="40" fill="url(#' + id + 'b)"/>' +
      '<path d="M14 58C16 34 34 17 56 15 44 24 34 38 31 56 29 66 22 68 14 58z" fill="#fff" fill-opacity=".07"/></g>' +
      '<path class="aa-rim" d="' + BODY + '" fill="none" stroke-width="3"/>' +
      '<g class="aa-spec"><path d="M26 44c5-12 14-19 27-21" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="4" stroke-linecap="round"/><circle cx="23.5" cy="54" r="2.3" fill="#fff" fill-opacity=".45"/></g>' +
      '<g class="aa-face">' +
      '<g class="aa-eye aa-l"><ellipse class="aa-open" cx="45" cy="57" rx="7" ry="10"/><path class="aa-arc" d="M37.5 61Q45 49 52.5 61"/></g>' +
      '<g class="aa-eye aa-r"><ellipse class="aa-open" cx="75" cy="55" rx="7" ry="10"/><path class="aa-arc" d="M67.5 59Q75 47 82.5 59"/></g>' +
      '<ellipse class="aa-mouth" cx="60" cy="77" rx="5.2" ry="3.4"/>' +
      '<path class="aa-smile" d="M52 74Q60 82.5 68 74"/>' +
      '</g></g>';
  }

  /* a stand-in talking rhythm, for the owner preview buttons and for "reduce motion" */
  function sim(t) { var s = t / 1000; return clamp((.34 + .66 * clamp(Math.sin(s * 5.1) * .6 + Math.sin(s * 1.7 + 1) * .5 + .45, 0, 1)) * (.45 + .55 * Math.abs(Math.sin(s * 7.3))), 0, 1); }
  /* sound levels from a real stream: the mic, or the sound of a call. Used only after the visitor starts a talk. */
  function fromStream(stream) {
    var AC = w.AudioContext || w.webkitAudioContext; if (!AC || !stream) return null;
    var ctx, an, node, buf;
    try { ctx = new AC(); an = ctx.createAnalyser(); an.fftSize = 256; an.smoothingTimeConstant = .6; node = ctx.createMediaStreamSource(stream); node.connect(an); buf = new Uint8Array(an.frequencyBinCount); if (ctx.state === 'suspended') ctx.resume(); } catch (e) { return null; }
    function read() { var s = 0, i; an.getByteFrequencyData(buf); for (i = 2; i < 40; i++) s += buf[i]; return Math.min(1, s / 38 / 140); }
    read.stop = function () { try { node.disconnect(); ctx.close(); } catch (e) {} };
    return read;
  }
  /* one light tap you can feel: a short buzz on Android, the switch click on iPhone */
  var sw = null;
  function tick() {
    try { if (navigator.vibrate) navigator.vibrate(8); } catch (e) {}
    try {
      if (!sw) {
        sw = d.createElement('label'); sw.setAttribute('aria-hidden', 'true');
        sw.style.cssText = 'position:fixed;left:-99px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none';
        var i = d.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); i.tabIndex = -1; sw.appendChild(i); d.body.appendChild(sw);
      }
      sw.click();
    } catch (e) {}
  }

  /* ================= the character ================= */
  function character(host) {
    var id = 'aa' + (++n) + '-', timers = [], poseT = 0, loop = 0, read = null, lv = 0, half = false, busy = false, queued = null, state = 'idle', trackT = 0, me;
    host.classList.add('aa'); host.setAttribute('aria-hidden', 'true'); host.setAttribute('data-state', 'idle');
    host.innerHTML = '<span class="aa-rig"><svg viewBox="0 0 120 120" focusable="false" aria-hidden="true">' + art(id) + '</svg></span><span class="aa-fx"></span>';
    var fx = host.lastChild;
    function later(f, ms) { var t = setTimeout(function () { var i = timers.indexOf(t); if (i > -1) timers.splice(i, 1); f(); }, ms); timers.push(t); return t; }
    function once(cls, ms) { host.classList.remove(cls); void host.offsetWidth; host.classList.add(cls); later(function () { host.classList.remove(cls); }, ms); }
    function spawn(html, ms) { var s = d.createElement('span'); s.innerHTML = html; var k = s.firstChild; fx.appendChild(k); later(function () { if (k.parentNode) k.parentNode.removeChild(k); }, ms); return k; }
    function look(x, y) {
      x = clamp(x || 0, -1, 1); y = clamp(y || 0, -1, 1);
      host.style.setProperty('--fx', x.toFixed(3)); host.style.setProperty('--fy', y.toFixed(3));
      host.style.setProperty('--sl', (1 - Math.max(0, -x) * .24).toFixed(3)); host.style.setProperty('--sr', (1 - Math.max(0, x) * .24).toFixed(3));
    }
    function rest() { var g = GAZE[state] || GAZE.idle; look(g[0], g[1]); }
    function cancel() {
      timers.forEach(clearTimeout); timers = []; queued = null; busy = false;
      ONCE.forEach(function (c) { host.classList.remove(c); }); fx.innerHTML = '';
    }
    /* one reaction at a time: a new one ends the one before it */
    function begin(ms) { cancel(); busy = true; later(function () { busy = false; rest(); var q = queued; queued = null; if (q) q(); }, ms); }
    function blink() { if (!still.matches) once('is-blink', 150); }
    function idlePose() {
      var r = Math.random();
      if (r < .36) blink();
      else if (r < .44) { blink(); later(blink, 310); }
      else if (r < .7) { look((Math.random() < .5 ? -1 : 1) * (.45 + Math.random() * .5), (Math.random() - .5) * .9); later(function () { if (!busy && !trackT) rest(); }, 900 + Math.random() * 900); }
      else if (r < .82) { look(.05, .95); later(function () { if (!busy && !trackT) { rest(); blink(); } }, 1000); }
      else if (r < .93) once('is-breath', 2600);
      else once('is-rock', 1000);
    }
    function wait() {
      clearTimeout(poseT);
      poseT = setTimeout(function () {
        if (host.isConnected === false) return;
        if (!still.matches && !d.hidden && !busy && !trackT && !me.off && host.offsetParent !== null) {
          if (state === 'idle') idlePose(); else if (state === 'working' || state === 'listening' || state === 'draft') blink();
        }
        wait();
      }, 2300 + Math.random() * 3100);
    }
    function frame(t) {
      loop = raf(frame); half = !half; if (half) return;
      var v = read ? read(t) : sim(t); if (v && v.length) v = (v[0] + v[1] + v[2] + v[3] + v[4]) / 5;
      lv += (clamp(v || 0, 0, 1) - lv) * .5; host.style.setProperty('--lv', lv.toFixed(3));
    }
    me = {
      el: host, off: false,
      busy: function () { return busy; },
      look: function (x, y) { look(x, y); return me; },
      lookAt: function (target) {
        if (!target || !target.getBoundingClientRect) return me;
        var a = host.getBoundingClientRect(), b = target.getBoundingClientRect(), x = b.left + b.width / 2 - (a.left + a.width / 2), y = b.top + b.height / 2 - (a.top + a.height / 2), m = Math.sqrt(x * x + y * y) || 1;
        look(x / m, y / m); return me;
      },
      blink: function () { blink(); return me; },
      rest: function () { rest(); return me; },
      cancel: function () { cancel(); rest(); return me; },
      then: function (f) { if (busy) queued = f; else f(); return me; },
      /* the 380ms press: down, one ring of light, spring out */
      press: function () { tick(); if (still.matches) return me; begin(400); once('is-press', 380); spawn('<i class="aa-ring"></i>', 400); return me; },
      nod: function () { if (still.matches) return me; begin(600); once('is-nod', 560); return me; },
      lean: function (deg, ms) { if (still.matches) return me; host.style.setProperty('--lean', (deg || 5) + 'deg'); once('is-lean', ms || 800); return me; },
      bounce: function () { if (still.matches) return me; begin(950); once('is-bounce', 900); once('is-happy', 800); return me; },
      /* throw one emoji up and watch it go */
      toss: function (emoji, side) {
        if (still.matches) return me;
        side = side < 0 ? -1 : 1; begin(1350); once('is-throw', 600);
        var k = spawn('<span class="aa-toss"><span></span></span>', 1270); k.firstChild.textContent = emoji || '\u2728'; k.style.setProperty('--tx', (.72 * side).toFixed(2));
        later(function () { look(.25 * side, -1); }, 110); later(function () { look(.7 * side, -.9); }, 420);
        later(function () { look(.95 * side, -.3); }, 780); later(function () { look(0, 0); blink(); }, 1180);
        return me;
      },
      /* a compliment: one small heart, a grin and a happy hop */
      love: function () {
        if (still.matches) return me;
        begin(1500); once('is-bounce', 900); once('is-happy', 1300); once('is-smile', 1300);
        var k = spawn('<span class="aa-toss"><span></span></span>', 1270); k.firstChild.textContent = '\u2764\uFE0F'; k.style.setProperty('--tx', '.6');
        return me;
      },
      /* the answer is on the page: turn to it, brighten, settle */
      answer: function (plain) {
        if (still.matches) return me;
        begin(950); look(0, .95);
        if (!plain) { once('is-bright', 800); once('is-smile', 760); }
        later(blink, 520);
        return me;
      },
      /* something failed: a soft worried tilt, never a celebration */
      worry: function () { if (still.matches) return me; begin(1900); once('is-worry', 1800); look(0, .5); return me; },
      /* the wake-up: look up, lean to the message, puff three dots, the message appears, glance back, spring up, eyes to the pill */
      nudge: function (step) {
        step = step || {};
        if (still.matches) { if (step.bubble) step.bubble(); return me; }
        begin(3500); look(.1, -.9);
        later(function () { host.style.setProperty('--lean', '6deg'); host.classList.add('is-lean'); look(.8, -.55); }, 380);
        later(function () { spawn('<span><i class="aa-puff"></i><i class="aa-puff"></i><i class="aa-puff"></i></span>', 900); }, 620);
        later(function () { if (step.bubble) step.bubble(); }, 1250);
        later(function () { host.classList.remove('is-lean'); look(0, 0); blink(); }, 1560);
        later(function () { once('is-grow', 1250); }, 1900);
        later(function () { look(.05, .95); }, 2550);
        later(function () { look(0, 0); blink(); }, 3320);
        return me;
      },
      mood: function (m) { if (m) host.setAttribute('data-mood', m); else host.removeAttribute('data-mood'); return me; },
      state: function (s, source) {
        s = GAZE[s] ? s : 'idle'; state = s; host.setAttribute('data-state', s);
        caf(loop); loop = 0; read = source || null;
        if (s === 'listening' || s === 'speaking') { if (still.matches) host.style.setProperty('--lv', '.5'); else loop = raf(frame); }
        else { lv = 0; host.style.removeProperty('--lv'); }
        if (!busy) rest();
        return me;
      },
      /* eyes follow the finger or the cursor while it moves close by */
      track: function (x, y) {
        if (still.matches || busy || me.off || (state !== 'idle' && state !== 'draft') || host.offsetParent === null) return;
        var a = host.getBoundingClientRect(), dx = x - (a.left + a.width / 2), dy = y - (a.top + a.height / 2);
        if (dx * dx + dy * dy > 360000) return;
        look(dx / 240, dy / 200); clearTimeout(trackT);
        trackT = setTimeout(function () { trackT = 0; if (!busy) rest(); }, 1500);
      },
      destroy: function () { cancel(); clearTimeout(poseT); clearTimeout(trackT); caf(loop); var i = all.indexOf(me); if (i > -1) all.splice(i, 1); host.innerHTML = ''; }
    };
    all.push(me); wait();
    return me;
  }
  var px = 0, py = 0, moving = false;
  function move(e) { px = e.clientX; py = e.clientY; if (moving) return; moving = true; raf(function () { moving = false; all.forEach(function (c) { c.track(px, py); }); }); }
  d.addEventListener('pointermove', move, { passive: true });
  d.addEventListener('pointerdown', move, { passive: true });

  /* ================= the dock and the chat ================= */
  var WHO = {
    ava: { who: 'AVA', hi: "Hi, I'm AVA. Ask me anything about AI phone agents for your business." },
    aic: { who: 'AI Chauffeur', hi: "Hi, I'm AI Chauffeur. Ask me anything about answering your fleet's calls." },
    ai100x: { who: 'AI100X', hi: "Hi, I'm the AI100X guide. Ask me anything about AI phone rooms for every location." }
  };
  var T = {
    chat: "Let's Chat", line: 'Talk or type. Your choice.', hint: 'Type a question', send: 'Send your question', close: 'Close chat', voice: 'Talk instead',
    lines: ["Got a question? Let's chat.", 'Curious how this works?', 'Tell me about your business.', 'Want to hear what your phone could sound like?'],
    noteX: 'Close this note', got: 'Got your question', find: 'Finding your answer', retry: 'Try again',
    fail: 'That did not go through. Tap Try again, or call us anytime.', voiceSoon: 'Voice turns on here after your GO. Type for now.'
  };
  /* the tone of what the visitor typed. calm wins: no emoji, no hop, no jokes for a worried or upset visitor. */
  var CALM = /\b(urgent|emergency|asap|angry|upset|frustrat\w*|furious|mad at|terrible|awful|horrible|worst|scam|rip.?off|refund|cancel\w*|complain\w*|lawyer|lawsuit|broken|not working|doesn'?t work|never works|hate|useless|stupid|waste of|died|death|funeral|hospital|accident|hurt|injur\w*|scared|worried|can'?t afford|bankrupt\w*|going under|laid off)\b/i;
  var WARM = /\b(thanks?|thank you|thx|love (it|this|that|you)|awesome|amazing|great job|nice work|so cool|you'?re (so )?(cute|great|awesome|the best|funny|sweet|adorable)|good job|well done|impressive|perfect|wow)\b/i;
  function toneOf(q) {
    if (CALM.test(q) || /!{3,}/.test(q) || (q.length > 14 && q === q.toUpperCase() && /[A-Z]{6}/.test(q))) return 'calm';
    return WARM.test(q) ? 'warm' : '';
  }
  function make(tag, cls, text, attrs) {
    var e = d.createElement(tag), k; if (cls) e.className = cls; if (text != null) e.textContent = text;
    if (attrs) for (k in attrs) e.setAttribute(k, attrs[k]);
    for (k = 4; k < arguments.length; k++) if (arguments[k]) e.appendChild(arguments[k]);
    return e;
  }
  var ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5.5 11.500 12 5l6.500 6.500"/></svg>';
  var MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21"/></svg>';
  var CHECK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.500l3.200 3.200L13 4.800"/></svg>';
  var OURS = /https:\/\/(?:www\.)?(?:aivoiceagency\.ai|ai100x\.ai|aichauffeur\.ai)(?:\/[^\s<>"')]*)?/g;
  function tab(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } }

  function dock(el, opt) {
    opt = opt || {};
    if (el.__aa) return el.__aa;
    var host = el.closest ? el.closest('[data-brand]') : null;
    var brand = opt.brand || el.getAttribute('data-brand') || (host && host.getAttribute('data-brand')) || 'ava'; if (!WHO[brand]) brand = 'ava';
    var API = opt.api || '/api/ask', uid = 'aaq' + (++n);
    var state = 'idle', open = false, mood = '', asks = 0, typedAt = 0, pending = null, talked = false;
    var nudgeMs = opt.nudgeAfter == null ? 45000 : opt.nudgeAfter, quiet = 0, nudged = !opt.nudgeAgain && tab('aa-nudged') === '1', clock = 0, lineAt = 0, me;
    var log = [];

    /* ---- the dock ---- */
    var smallEl = make('span'), go = make('button', 'aa-go', null, { type: 'button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'data-event': 'chat_open_dock' }, smallEl, make('span', 'aa-pill', T.chat));
    var bubGo = make('button', 'aa-bub-go', '', { type: 'button', 'data-event': 'chat_open_note' }), bubX = make('button', 'aa-bub-x', '\u00d7', { type: 'button', 'aria-label': T.noteX });
    var bub = make('div', 'aa-bub', null, { hidden: '' }, bubGo, bubX);
    var barIn = make('input', null, null, { id: uid, type: 'text', inputmode: 'text', autocomplete: 'off', enterkeyhint: 'send', maxlength: '280', placeholder: T.hint });
    var barSend = make('button', 'aa-send', null, { type: 'submit', 'aria-label': T.send, 'data-event': 'chat_send_bar' }); barSend.innerHTML = ARROW;
    var bar = make('form', 'aa-bar', null, { novalidate: '' }, make('label', 'aa-sr', T.hint, { 'for': uid }), barIn, barSend);
    el.classList.add('aa-dock'); el.setAttribute('data-brand', brand); el.setAttribute('data-state', 'idle');
    el.appendChild(make('div', 'aa-stage', null, null, go, bub)); el.appendChild(make('p', 'aa-line', T.line)); el.appendChild(bar);
    var small = character(smallEl);

    /* ---- the chat ---- */
    var bigEl = make('span'), who = make('p', 'aa-who'), x = make('button', 'aa-x', '\u00d7', { type: 'button', 'aria-label': T.close });
    var list = make('div', 'aa-log', null, { role: 'log', 'aria-live': 'polite' }), steps = make('div', 'aa-steps', null, { 'aria-hidden': 'true' }), sr = make('p', 'aa-sr', null, { role: 'status' });
    var askIn = make('input', null, null, { id: uid + 'c', type: 'text', inputmode: 'text', autocomplete: 'off', enterkeyhint: 'send', maxlength: '280', placeholder: T.hint });
    var askSend = make('button', 'aa-send', null, { type: 'submit', 'aria-label': T.send, 'data-event': 'chat_send_panel' }); askSend.innerHTML = ARROW;
    var ask = make('form', 'aa-ask', null, { novalidate: '' }, make('label', 'aa-sr', T.hint, { 'for': uid + 'c' }), askIn, askSend);
    var voice = make('button', 'aa-voice', null, { type: 'button', 'data-event': 'chat_voice_tap' }); voice.innerHTML = MIC + '<span></span>'; voice.lastChild.textContent = T.voice;
    var note = make('p', 'aa-note', null, { role: 'status' });
    var chat = make('section', 'aa-chat', null, { role: 'dialog', 'aria-modal': 'false', tabindex: '-1', hidden: '', 'data-brand': brand },
      make('header', 'aa-head', null, null, bigEl, who, x), list, steps, ask, make('div', 'aa-foot', null, null, voice, note), sr);
    var veil = make('div', 'aa-veil', null, { hidden: '', 'data-brand': brand });
    d.body.appendChild(veil); d.body.appendChild(chat);
    var big = character(bigEl); big.off = true;

    function words() {
      var W = WHO[brand];
      who.textContent = ''; who.appendChild(make('b', null, W.who)); who.appendChild(d.createTextNode(' \u00b7 ' + T.line));
      chat.setAttribute('aria-label', 'Chat with ' + W.who); go.setAttribute('aria-label', T.chat + ' with ' + W.who + '. ' + T.line);
      if (!talked) { list.textContent = ''; msg(W.hi, false, true); }
    }
    function set(s) { state = s; el.setAttribute('data-state', s); chat.setAttribute('data-state', s); log.push(s); if (log.length > 60) log.shift(); }
    function cur() { return open ? big : small; }
    function say(t) { sr.textContent = t; }
    function msg(text, mine, quietly) {
      var m = make('div', 'aa-m' + (mine ? ' is-me' : '') + (quietly ? '' : ' is-new'));
      String(text).split(/\n+/).forEach(function (line) {
        if (!line.trim()) return;
        var p = make('p'), at = 0, hit; OURS.lastIndex = 0;
        while (!mine && (hit = OURS.exec(line))) {
          var url = hit[0].replace(/[.,;:!?]+$/, '');
          p.appendChild(d.createTextNode(line.slice(at, hit.index))); p.appendChild(make('a', null, url.replace(/^https:\/\/(www\.)?/, ''), { href: url })); at = hit.index + url.length; OURS.lastIndex = at;
        }
        p.appendChild(d.createTextNode(line.slice(at))); m.appendChild(p);
      });
      list.appendChild(m); list.scrollTop = list.scrollHeight;
      return m;
    }
    function step(text, done) {
      var s = make('span', 'aa-step ' + (done ? 'is-done' : 'is-on'), null, null, make('i'), d.createTextNode(text));
      if (done) s.firstChild.innerHTML = CHECK;
      steps.appendChild(s); return s;
    }

    /* ---- typing: AVA glances at the box and leans in. Nothing is sent until the visitor sends it. ---- */
    function typing(input, c) {
      var has = !!input.value.trim(), now = Date.now();
      quiet = 0;
      if (state !== 'idle' && state !== 'draft' && state !== 'result' && state !== 'error') return;
      if (!has) { if (state === 'draft') { set('idle'); c.state('idle'); } return; }
      if (state !== 'draft') { set('draft'); c.state('draft'); }
      if (c.busy()) return;
      c.lookAt(input);
      if (now - typedAt > 4000) { typedAt = now; c.lean(input === barIn ? 4 : -3, 900); c.blink(); }
    }
    barIn.addEventListener('input', function () { typing(barIn, small); });
    askIn.addEventListener('input', function () { typing(askIn, big); });
    barIn.addEventListener('focus', function () { quiet = 0; if (!small.busy() && state === 'idle') { small.lookAt(barIn); setTimeout(function () { if (!small.busy() && state === 'idle') small.rest(); }, 1200); } });

    /* ---- one question: sent, then worked on, then answered or failed. Each step is a real one. ---- */
    function send(q, again) {
      q = String(q || '').trim().slice(0, 280);
      if (!q || state === 'submitted' || state === 'working') return false;
      if (!open) show(true);
      var tone = toneOf(q), t;
      if (tone === 'calm') mood = 'calm'; else if (tone === 'warm') mood = '';
      big.mood(mood); talked = true;
      if (!again) msg(q, true);
      steps.textContent = ''; set('submitted');
      var ctl = w.AbortController ? new AbortController() : null, done = false, slow = 0, out = 0, req;
      function end() { done = true; clearTimeout(slow); clearTimeout(out); steps.textContent = ''; if (pending === req) pending = null; }
      /* drop(): this question is over for good. Its late answer or late failure can no longer touch a newer one. */
      req = { drop: function () { if (done) return; end(); if (ctl) { try { ctl.abort(); } catch (e) {} } } };
      pending = req;
      function fail() {
        if (done) return; end(); if (!open) { set('idle'); return; }
        var m = msg(T.fail), b = make('button', 'aa-retry', T.retry, { type: 'button', 'data-event': 'chat_retry' });
        b.addEventListener('click', function () { if (m.parentNode) m.parentNode.removeChild(m); send(q, true); });
        m.appendChild(b); list.scrollTop = list.scrollHeight;
        set('error'); big.state('idle'); big.worry(); say(T.fail);
      }
      try {
        t = w.fetch(API, { method: 'POST', credentials: 'omit', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, signal: ctl ? ctl.signal : undefined,
          body: JSON.stringify({ q: q, brand: brand, page: location.pathname }) });
      } catch (e) { t = null; }
      if (!t) { fail(); return true; }
      /* the question is on its way: one small sign that AVA took it */
      step(T.got, true); say(T.got); asks++;
      if (mood === 'calm') big.nod(); else if (tone === 'warm') big.love(); else big.toss(asks % 2 ? '\ud83d\udc4d' : '\u2728');
      slow = setTimeout(function () { if (done) return; step(T.find); say(T.find); set('working'); big.state('working'); }, 350);
      out = setTimeout(function () { if (ctl) ctl.abort(); fail(); }, 9000);
      t.then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (j) {
        if (done) return;
        if (!j || !j.ok || !j.reply) { fail(); return; }
        end(); if (!open) { set('idle'); return; }
        msg(j.reply); set('result'); big.state('idle');
        big.then(function () { if (state === 'result' || state === 'idle' || state === 'draft') big.answer(mood === 'calm'); });
        setTimeout(function () { if (state === 'result') set('idle'); }, 1000);
      });
      return true;
    }
    bar.addEventListener('submit', function (e) {
      e.preventDefault(); var q = barIn.value.trim();
      if (!q) { barIn.focus(); return; }
      barIn.value = ''; small.cancel(); send(q);
    });
    ask.addEventListener('submit', function (e) {
      e.preventDefault(); var q = askIn.value.trim();
      if (!q) { askIn.focus(); return; }
      if (send(q)) askIn.value = '';
    });

    /* ---- open and close: either AVA or the pill opens the one chat ---- */
    function fit() {
      var vv = w.visualViewport;
      if (!open || !vv || w.innerWidth >= 768) { chat.style.height = ''; chat.style.bottom = ''; chat.classList.toggle('is-tight', open && w.innerHeight < 540); return; }
      var under = Math.max(0, w.innerHeight - vv.height - vv.offsetTop);
      if (under > 120) { chat.style.height = Math.round(vv.height) + 'px'; chat.style.bottom = Math.round(under) + 'px'; chat.classList.add('is-tight'); }
      else { chat.style.height = ''; chat.style.bottom = ''; chat.classList.toggle('is-tight', w.innerHeight < 540); }
      list.scrollTop = list.scrollHeight;
    }
    function show(typed) {
      if (open) return; open = true; hideNote(); nudged = true;
      chat.hidden = false; veil.hidden = false; go.setAttribute('aria-expanded', 'true');
      chat.classList.remove('is-in'); void chat.offsetWidth; chat.classList.add('is-in');
      go.classList.add('is-out'); small.off = true; small.cancel(); big.off = false; big.state('idle').mood(mood);
      if (!still.matches && !typed) { big.bounce(); }
      fit(); list.scrollTop = list.scrollHeight;
      /* a mouse or keyboard visitor lands in the box. A phone keeps its keyboard down until the visitor taps the box. */
      var fine = w.matchMedia && w.matchMedia('(hover:hover) and (pointer:fine)').matches;
      try { (fine ? askIn : chat).focus({ preventScroll: true }); } catch (e) {}
    }
    function hide() {
      if (!open) return; open = false;
      if (pending) pending.drop();
      steps.textContent = ''; chat.hidden = true; veil.hidden = true; chat.classList.remove('is-in'); chat.style.height = ''; chat.style.bottom = '';
      go.setAttribute('aria-expanded', 'false'); go.classList.remove('is-out');
      big.cancel(); big.state('idle'); big.off = true; small.off = false; small.state('idle');
      set('closed'); set('idle');
      try { go.focus({ preventScroll: true }); } catch (e) {}
      if (!still.matches) small.nod();
    }
    go.addEventListener('click', function () {
      if (open) return;
      small.press(); setTimeout(function () { show(false); }, still.matches ? 0 : 170);
    });
    x.addEventListener('click', hide); veil.addEventListener('click', hide);
    chat.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); hide(); } });
    voice.addEventListener('click', function () { note.textContent = opt.voiceNote || T.voiceSoon; if (opt.onVoice) opt.onVoice(me); });
    if (w.visualViewport) { w.visualViewport.addEventListener('resize', fit); w.visualViewport.addEventListener('scroll', fit); }
    w.addEventListener('resize', fit);

    /* ---- one note a tab, after 45 still seconds. It never opens the mic and it makes no sound. ---- */
    var noteT = 0;
    function hideNote() { clearTimeout(noteT); bub.hidden = true; }
    function nudge(i) {
      if (open) return;
      nudged = true; tab('aa-nudged', '1'); clearInterval(clock);
      var lines = opt.lines || T.lines, at = i == null ? (opt.line == null ? lineAt : opt.line) : i; lineAt = (at + 1) % lines.length;
      bub.hidden = true; bubGo.textContent = lines[at % lines.length];
      small.nudge({ bubble: function () {
        bub.hidden = false; bub.style.animation = 'none'; void bub.offsetWidth; bub.style.animation = '';
        /* the note tucks itself away after 20 seconds, unless the visitor is on it */
        clearTimeout(noteT); noteT = setTimeout(function tuck() { if (bub.matches(':hover') || bub.contains(d.activeElement)) noteT = setTimeout(tuck, 5000); else hideNote(); }, opt.noteFor || 20000);
      } });
    }
    bubGo.addEventListener('click', function () { small.press(); setTimeout(function () { show(false); }, still.matches ? 0 : 170); });
    bubX.addEventListener('click', function () { hideNote(); small.blink(); });
    if (!nudged && nudgeMs > 0) clock = setInterval(function () {
      if (nudged) { clearInterval(clock); return; }
      var r = el.getBoundingClientRect(), seen = r.bottom > 0 && r.top < w.innerHeight;
      if (d.hidden || !seen || open || state !== 'idle' || barIn.value || d.activeElement === barIn) { if (state !== 'idle' || barIn.value) quiet = 0; return; }
      quiet += 1000; if (quiet >= nudgeMs) nudge();
    }, 1000);

    words();
    me = el.__aa = {
      el: el, chat: chat, log: log,
      open: function () { show(false); return me; }, close: function () { hide(); return me; },
      send: send, nudge: nudge, char: cur, small: small, big: big,
      state: function () { return state; }, isOpen: function () { return open; },
      mood: function (m) { mood = m || ''; big.mood(mood); return me; },
      setBrand: function (b) {
        if (!WHO[b]) return me;
        if (b !== brand) {
          /* a new brand starts a clean chat: no answer from one brand shows under another */
          if (pending) pending.drop();
          talked = false; asks = 0; mood = ''; big.cancel(); big.mood(''); big.state('idle');
          if (state !== 'idle' && state !== 'draft') set('idle');
        }
        brand = b;
        [el, chat, veil].forEach(function (k) { k.setAttribute('data-brand', b); }); words(); return me;
      }
    };
    return me;
  }

  w.AvaAwakens = { dock: dock, character: character, fromStream: fromStream, tick: tick, toneOf: toneOf, words: T };
})(window, document);
