/* talk-reveal-2028.js · Dec 28 2026 (Shane, Prompt 7) · the page follows a real talk.
   Three identical copies: assets/js/, ai100x/assets/js/ and the aichauffeur repo assets/js/. Change all three together.
   push-talk-2027.js loads it when a talk is really live: in the voice sheet, or in a page's own talk button.
   What it does: the visitor pushes to talk and asks about something this page shows. The page moves to that part, one ring
   comes on around it for a few seconds, and Chirp points at it from the voice sheet.
     price     the one price card                      "How much is it?"
     dash      the moving dashboard card               "What would I see on my screen?"
     prices    the same card, "Change my prices" open, with its weekend special switched on once  "Can I run a weekend special?"
     software  the software and calendar part, open    "Does it work with my calendar?"
   Where the words come from: the live talk's own line to this browser (tap-talk-2027.js hands them over). They are read here,
   in the visitor's browser, and dropped. Nothing is saved, shown, counted by its words or sent anywhere. No extra request.
   The rules:
   - Only while a talk is live. Never at the hello: the visitor has to have said something first.
   - Never with "reduce motion" or Pause motion on.
   - Never inside four seconds of the visitor's own scroll, wheel, swipe or arrow key. The page is theirs. A cue missed that way is dropped, not saved up.
   - One part for one turn of the talk, nine seconds or more apart, and the same part not again inside 45 seconds.
   - Words never show a booking. That needs a real receipt: see cheer() in push-talk-2027.js.
   - Only transform and opacity move, by the browser itself. No frame loop here: chirp-2027.js owns the one there is. */
(function (root) {
  'use strict';
  var HANDS = 4000, APART = 9000, AGAIN = 45000, STAY = 4600;

  /* ---------- the words: which part is this turn about? '' when none ---------- */
  /* each list is read left to right: the part that is named first in the turn wins */
  var NAMES = 'service ?titan|jobber|house ?call ?pro|hub ?spot|limo ?anywhere|moovs|fast ?tra[ck]k?|book rides online|google calendar|outlook calendar';
  var DAY = /\b(mon|tues|wednes|thurs|fri|satur|sun)day\b|\btomorrow\b|\bo'?clock\b|\bdiscovery call\b|\b\d{1,2}(:\d\d)? ?(a|p)\.?m\b/;
  var RX = {
    prices: [/\b(chang|updat|edit|adjust|rais|lower|switch|set)\w*\b[^.?!]{0,28}\b(prices?|pricing|rates?|specials?|discounts?)\b/, /\b(prices?|rates?|specials?|discounts?)\b[^.?!]{0,28}\b(chang|updat|edit|adjust)\w*/, /\b(weekend|daily|holiday|today'?s) (specials?|prices?|rates?|deals?)\b/, /\b(run|running|offer) (a |any )?specials?\b/, /\bsold out\b/],
    dash: [/\bdash ?boards?\b/, /\bcontrol center\b/, /\b(see|watch|track|look at|listen to|play back) (all |every |each )?(of )?(my |your |the |our )?calls?\b/, /\b(wall|big) screen\b/],
    software: [new RegExp('\\b(' + NAMES + ')\\b'), /\b(softwares?|integrat\w+|crm|rate ?sheets?|dispatch system|booking system|scheduling system)\b/, /\b(sync|syncs|connects?|hooks?|links?|plugs?) (up )?(in)?to (my|our|your|the)\b/],
    price: [/\bhow much\b/, /\b(pric(e|es|ing)|costs?|fees?|expensive|afford\w*)\b/, /\b(per|a) month\b|\bmonthly (fee|price|cost|bill|rate|charge|payment)s?\b|\bmonth to month\b/, /\btalk[- ]?time\b|\b(per|a|by the) minute\b/, /\b497\b|\bfour (hundred (and )?)?ninety[- ]?seven\b/]
  };
  var ORDER = ['prices', 'dash', 'software', 'price'];
  function topic(text, role) {
    var t = String(text || '').toLowerCase().replace(/[\u2018\u2019]/g, "'").slice(-600), best = '', at = 1e9, i, j, m;
    /* prices that are not ours: what a caller of theirs is quoted, "my prices" from the visitor, "your prices" from the agent */
    var own = t.replace(/\bquot\w*[^.?!]{0,24}\b(prices?|pricing|rates?|costs?)\b/g, function (x) { return x.replace(/./g, '~'); })
      .replace(role === 'agent' ? /\b(your|their) (own )?(prices?|pricing|rates?|costs?|fees?)\b/g : /\b(my|our|their) (own )?(prices?|pricing|rates?|costs?|fees?)\b/g, function (x) { return x.replace(/./g, '~'); });
    for (i = 0; i < ORDER.length; i++) for (j = 0; j < RX[ORDER[i]].length; j++) {
      m = RX[ORDER[i]][j].exec(ORDER[i] === 'price' ? own : t);
      if (m && m.index < at) { at = m.index; best = ORDER[i]; }
    }
    /* "calendar" by itself: about their software only when the turn is not about picking a day for the call */
    if (!DAY.test(t)) { m = (role === 'agent' ? /\byour (own )?calendars?\b/ : /\bcalendars?\b/).exec(t); if (m && m.index < at) best = 'software'; }
    return best;
  }
  /* the last turn in the talk so far, whatever shape the list comes in */
  function last(u) {
    var t = u && u.transcript, x, m;
    if (typeof t === 'string') { x = t.trim().split(/\n+/).pop() || ''; m = /^(agent|user)\s*:\s*([\s\S]*)$/i.exec(x); return m ? { role: m[1].toLowerCase(), text: m[2] } : null; }
    if (!Array.isArray(t)) return null;
    for (var i = t.length - 1; i >= 0; i--) if (t[i] && (t[i].role === 'agent' || t[i].role === 'user') && typeof t[i].content === 'string' && t[i].content.trim()) return { role: t[i].role, text: t[i].content };
    return null;
  }
  function spoke(u) { var t = u && u.transcript; return typeof t === 'string' ? /(^|\n)user\s*:\s*\S/i.test(t) : Array.isArray(t) && t.some(function (x) { return x && x.role === 'user' && /\S/.test(String(x.content || '')); }); }

  if (typeof module === 'object' && module.exports) { module.exports = { topic: topic, last: last, spoke: spoke }; return; }

  var w = root, d = w.document, html = d.documentElement;
  if (w.talkReveal) return;
  var mq = w.matchMedia ? w.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  function calm() { return mq.matches || html.classList.contains('lw-still') || html.hasAttribute('data-reduce-motion'); }
  function P() { return w.pushTalk; }
  function live() { return !!(w.__pwc && w.__pwc.state === 'live'); }

  /* ---------- the visitor's own hands ---------- */
  var hands = 0, ours = 0;   /* hands: when the visitor last moved the page, 0 = not yet. ours: until then the page moves because this file asked it to */
  function hand() { hands = Date.now(); ours = 0; }
  ['wheel', 'touchmove'].forEach(function (n) { w.addEventListener(n, hand, { capture: true, passive: true }); });
  w.addEventListener('keydown', function (e) { if (/^(Arrow|Page|Home|End| $|Tab$)/.test(e.key)) hand(); }, true);
  w.addEventListener('scroll', function () { if (Date.now() > ours) hands = Date.now(); }, { capture: true, passive: true });   /* a scroll bar, or the glide after a swipe */

  /* ---------- the parts of the page ---------- */
  function seen(e) { return !!e && e.getClientRects().length > 0; }
  function first(list) { for (var i = 0; i < list.length; i++) { var e = d.querySelector(list[i]); if (e) return e; } return null; }
  /* the part to ring for a topic. A closed drawer on the way is opened. */
  function part(name) {
    var e, q;
    if (name === 'price') { e = Array.prototype.filter.call(d.querySelectorAll('[data-ava-price-card]'), seen)[0]; return e || null; }
    if (name === 'dash') return first(['#dashboards .ds-card']);
    if (name === 'prices') { e = first(['#dashboards .ds-dr']); if (e) e.open = true; return e || first(['#dashboards .ds-card']); }
    e = first(['[data-tr=software]', '#d-connect', '#d-software']); if (!e) return null;
    for (q = e.closest('details'); q; q = q.parentElement && q.parentElement.closest('details')) q.open = true;
    return e;
  }
  /* the free part of the screen: under a bar that stays at the top, above the voice sheet when it runs across a phone */
  function room() {
    var top = 0, bottom = w.innerHeight, s = d.querySelector('.pt-sheet'), r = s && s.getBoundingClientRect(), at = d.elementsFromPoint(w.innerWidth / 2, 6), i, n, b;
    for (i = 0; i < at.length; i++) for (n = at[i]; n && n !== d.body && n !== html; n = n.parentElement) if (/fixed|sticky/.test(w.getComputedStyle(n).position)) { b = n.getBoundingClientRect(); if (b.top <= 2 && b.height < 140) top = Math.max(top, b.bottom); }
    if (r && r.width > w.innerWidth * .7) bottom = r.top;
    return { top: top + 12, bottom: bottom - 12 };
  }

  /* ---------- the ring ---------- */
  var INK = { ava: ['#D92D20', '#FF6A57'], aic: ['#7A5418', '#F5A623'], ai100x: ['#0052FF', '#7FA6FF'] }, ring = null, ringOf = null, pad = 8, ro = null, ringT = 0, styled = false;
  function style() {
    if (styled) return; styled = true;
    var s = d.createElement('style');
    s.textContent = '.tr-ring{position:absolute;z-index:40;display:block;box-sizing:border-box;margin:0;border:4px solid var(--tr,#D92D20);pointer-events:none;opacity:0;transform:translate3d(0,8px,0);transition:opacity .32s ease,transform .42s cubic-bezier(.2,.8,.3,1)}.tr-ring.is-in{opacity:1;transform:none}' +
      '@media (prefers-reduced-motion:reduce){.tr-ring{display:none!important}}html.lw-still .tr-ring{display:none!important}@media print{.tr-ring{display:none!important}}';
    d.head.appendChild(s);
  }
  /* is the ground this part stands on dark? The first solid color behind it. */
  function dark(e) {
    for (; e; e = e.parentElement) { var c = (w.getComputedStyle(e).backgroundColor.match(/[\d.]+/g) || []).map(Number); if (c.length > 2 && (c[3] === undefined || c[3] > .9)) return .299 * c[0] + .587 * c[1] + .114 * c[2] < 128; }
    return false;
  }
  /* The ring lies over the page, not inside the part, so it changes nothing there. It is measured again only when a size changes (a drawer opens). */
  function place() {
    if (!ring) return; var b = ringOf.getBoundingClientRect(), W = html.clientWidth, L = Math.max(4, b.left - pad), R = Math.min(W - 4, b.right + pad), o = d.body, z = w.getComputedStyle(o).position === 'static' ? { left: -w.scrollX, top: -w.scrollY } : o.getBoundingClientRect();
    ring.style.left = Math.round(L - z.left) + 'px'; ring.style.top = Math.round(b.top - pad - z.top) + 'px'; ring.style.width = Math.round(R - L) + 'px'; ring.style.height = Math.round(b.height + 2 * pad) + 'px';
  }
  function off() {
    clearTimeout(ringT); var g = ring; ring = ringOf = null; if (ro) ro.disconnect(); if (!g) return;
    g.classList.remove('is-in'); setTimeout(function () { if (g.parentNode) g.parentNode.removeChild(g); }, 360);
  }
  function on(e) {
    off(); style();
    var wide = e.getBoundingClientRect().width >= html.clientWidth - 8; ringOf = wide ? e.querySelector('.wrap') || e : e; pad = wide ? 20 : 8;   /* a part as wide as the screen: the ring goes around what is in it */
    ring = d.createElement('span'); ring.className = 'tr-ring'; ring.setAttribute('aria-hidden', 'true'); ring.setAttribute('data-nosnippet', '');
    ring.style.borderRadius = Math.max(14, (parseFloat(w.getComputedStyle(ringOf).borderTopLeftRadius) || 0) + 8) + 'px';
    ring.style.setProperty('--tr', (INK[P() ? P().brand() : 'ava'] || INK.ava)[dark(ringOf.parentElement) ? 1 : 0]);
    d.body.appendChild(ring); place(); void ring.offsetWidth; ring.classList.add('is-in');
    if (w.ResizeObserver) { ro = ro || new w.ResizeObserver(place); ro.observe(ringOf); ro.observe(d.body); }
    ringT = setTimeout(off, STAY);
  }

  /* the example drawer: its weekend special goes on by itself one time, so the visitor sees the words change. Never after the visitor used the drawer. */
  var played = false;
  d.addEventListener('click', function (x) { if (x.isTrusted && x.target.closest && x.target.closest('.ds-dr button')) played = true; }, true);
  function special(e) { var b = e.querySelector && e.querySelector('[data-ds-off]'); if (played || !b || !live() || !e.open || b.getAttribute('aria-pressed') === 'true') return; played = true; b.click(); }

  /* ---------- one cue ---------- */
  var said = false, turn = '', mark = '', used = false, was = 0, lastAt = {}, log = [], moveT = 0, onWay = null;
  /* a cue still on its way to its part: forget it, so an old talk can never ring anything in the next one */
  function drop() { clearTimeout(moveT); if (onWay) w.removeEventListener('scrollend', onWay); onWay = null; }
  function note(name, how) { log.push({ part: name, how: how, at: Date.now() }); if (log.length > 40) log.shift(); return how === 'shown'; }
  function count(name) { try { var n = 'talk_reveal_' + name; if (w.gtag) w.gtag('event', n, { page: location.pathname }); if (w.va) w.va('event', { name: n }); } catch (e) {} }
  function typing() { var a = d.activeElement; return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); }
  function show(name) {
    var now = Date.now(), e, r, f, h, y, gone;
    if (!live()) return note(name, 'no talk');
    if (calm()) return note(name, 'motion off');
    if (d.hidden || typing()) return note(name, 'busy');
    if (now - hands < HANDS) return note(name, 'their scroll');
    if (now - was < APART || now - (lastAt[name] || 0) < AGAIN) return note(name, 'too soon');
    ours = now + 700;                                   /* a drawer that opens can move the page by itself */
    e = part(name); if (!seen(e)) return note(name, 'not here');
    was = lastAt[name] = now; drop(); off();
    r = e.getBoundingClientRect(); f = room(); h = f.bottom - f.top;
    y = r.height <= h ? (r.top >= f.top && r.bottom <= f.bottom ? 0 : r.top - f.top - Math.max(0, (h - r.height) / 2)) : (r.top >= f.top - 4 && r.top <= f.top + h * .35 ? 0 : r.top - f.top);
    y = Math.max(-w.scrollY, Math.min(y, html.scrollHeight - w.innerHeight - w.scrollY));
    gone = function () {
      if (onWay !== gone) return; drop(); if (!live() || calm()) return; ours = Date.now() + 120; on(e); var mine = ring;
      setTimeout(function () { if (live() && ring === mine && P() && P().aim) P().aim(ring); }, 260);
      if (name === 'prices') setTimeout(function () { if (ring === mine) special(e); }, 900);
    };
    onWay = gone;
    if (Math.abs(y) < 6) gone();
    else { ours = now + 1800; w.addEventListener('scrollend', gone); moveT = setTimeout(gone, 1700); w.scrollTo({ top: w.scrollY + y, behavior: 'smooth' }); }
    count(name); return note(name, 'shown');
  }

  /* ---------- the live words come in here, one update at a time ---------- */
  function hear(u) {
    if (!live()) return;
    if (!said) { if (!spoke(u)) return; said = true; }
    var x = last(u), head, name; if (!x) return;
    /* a new turn: someone else speaks, or the same one starts over with other words */
    head = x.text.trim().toLowerCase().slice(0, 14);
    if (x.role !== turn || (mark && head.slice(0, mark.length) !== mark && mark.slice(0, head.length) !== head)) { turn = x.role; used = false; }
    mark = head;
    if (used) return;
    name = topic(x.text, x.role); if (!name) return;
    used = true; show(name);   /* shown or not, this turn had its one chance */
  }
  /* the talk is over: the ring goes, and the next talk starts fresh */
  function reset() { said = used = false; turn = mark = ''; drop(); off(); }
  mq.addEventListener && mq.addEventListener('change', function () { if (calm()) off(); });
  w.talkReveal = { hear: hear, reset: reset, topic: topic, log: function () { return log.slice(); } };
})(typeof window === 'undefined' ? this : window);
