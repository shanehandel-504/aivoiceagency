/* clean-2027.js · BOX-008 (Dec 21 2026) · behavior for the three homepages and the /preview-clean/ pages.
   Three identical copies: assets/js/, ai100x/assets/js/ and the aichauffeur repo assets/js/. Change all three together.
   The three homepages load this file since the Dec 21 2026 root swap. A change here is a live change: bump ?v= on every page that loads it.
   1. "+" pills open one drawer per band.
   2. Scenario chips swap the words in the hero capsule and remember the tap.
   3. Recorded call players: one plays at a time, real time and real length. A play is counted only when the sound is really moving.
   4. Callback: ONE button turns into the number box and two consent boxes, then into real call status.
      One request per tap. No countdown. "Still waiting? Tap to Call Live" shows at 5.0 s unless ringing is verified.
   5. The thin border sheen runs only while its box is on screen.
   6. Post-call closer pages (/your-call/, /trip/, /your-plan/) are filled from the call data the page carries.
      The call-page flow runs the same CORE words on the server, so the first paint already shows them.
   7. The closer film. Six slots in aivoiceagency.ai/assets/video/explainer.json: <ava|aic|ai100x>_<booked|unbooked>.
      A film mounts only when "approved" is true at the top of that file AND on its own slot. Until then the page makes
      0 video elements. ?video=preview shows the slot on a closer page before it is approved. It never plays by itself.
   8. Named clicks on aichauffeur.ai: every [data-event] tap is counted once under its own name.
   Every word from call data is set with textContent. No HTML is built from call data. */
(function () {
  'use strict';

  // ---------- the words: no page access in here, so a plain Node check can test every rule ----------
  var CORE = (function () {
    var BR = {
      ava: { name: 'AI Voice Agency', line: '(414) 240-8930', tel: '+14142408930', book: 'https://aivoiceagency.ai/book?brand=ava', agent: 'AVA',
        m1: ['Keep Your Existing Phone Number', 'It answers your number on Ring 1.'],
        m2: ['Connect Your Calendar', 'It books the open times you set.'],
        lt: [2, 'Your team hears who is calling first.'],
        chips: {
          book: [2, 'Connect Your Calendar', 'It books the next open time.'],
          transfer: [3, 2, 'Your team hears who is calling first.'],
          message: [2, 'Get Every Message by Text', 'Each message is texted to you.']
        } },
      aic: { name: 'AI Chauffeur', line: '(414) 775-0019', tel: '+14147750019', book: 'https://aichauffeur.ai/book/?brand=aic', agent: 'AI Chauffeur',
        m1: ['Keep Your Existing Phone Number', 'Every ride call gets an answer.'],
        m2: ['Connect Your Reservation and Dispatch Software', 'Trips arrive ready for your dispatcher.'],
        lt: [2, 'Custom charters reach your team first.'],
        chips: {
          sedan: [2, 'Load Your Rate Sheet', 'It quotes airport sedans from your rates.'],
          sprinter: [2, 'Load Your Rate Sheet', 'It quotes Sprinter groups from your rates.'],
          vip: [3, 2, 'Your 2 AM VIPs reach your team.']
        } },
      ai100x: { name: 'AI100X', line: '(414) 240-8930', tel: '+14142408930', book: 'https://ai100x.ai/book?brand=ai100x', agent: 'AVA',
        m1: ['Keep Every Location\u2019s Phone Number', 'Every caller reaches the right location.'],
        m2: ['Connect Your Lead Forms and Calendars', 'Consented leads get called in 5 seconds.'],
        lt: [1, 'Ready buyers go straight to your closers.'],
        chips: {
          clinic: [1, 'Keep Every Location\u2019s Phone Number', 'Each office is answered by name.'],
          home: [3, 2, 'Urgent callers reach the on-call crew first.'],
          ads: [2, 'Connect Your Lead Forms and Calendars', 'Consented leads get called in 5 seconds.']
        } }
    };
    var LT = { 1: 'Level 1 \u00b7 Instant Live Transfer', 2: 'Level 2 \u00b7 Live Transfer With a 10-Second Heads-Up', 3: 'Level 3 \u00b7 Smart AI Live Transfer' };
    // Customer-owned tools only. A name shows on the page only when the caller said it. AI Chauffeur names limo software only.
    var TOOLS = [['Google Calendar', /\bgoogle\s+calendar\b/i, 'ava ai100x aic'], ['ServiceTitan', /\bservice\s?titan\b/i, 'ava ai100x'], ['Jobber', /\bjobber\b/i, 'ava ai100x'],
      ['Housecall Pro', /\bhouse\s?call\s+pro\b/i, 'ava ai100x'], ['HubSpot', /\bhub\s?spot\b/i, 'ava ai100x'], ['Limo Anywhere', /\blimo\s+anywhere\b/i, 'aic'],
      ['Book Rides Online', /\bbook\s+rides\s+online\b/i, 'aic'], ['FASTTRAK', /\bfast\s?trak\b/i, 'aic'], ['LimoExpress', /\blimo\s?express\b/i, 'aic'],
      ['Moovs', /\bmoovs\b/i, 'aic'], ['GNet', /\bg-?net\b/i, 'aic'], ['Livery Coach', /\blivery\s+coach\b/i, 'aic']];
    var URGENT = /\b(emergency|urgent|right away|asap|flood(?:ed|ing)?|leak(?:ing|s)?|burst|no (?:heat|power|hot water|air)|lost power|smoke|sparks?|gas smell|stranded|locked out|overheat(?:ed|ing)?|won'?t (?:start|reset)|accident)\b/i;
    var XFER = /\b(live transfer|transferr?(?:ing|ed)? you|connect(?:ing)? you|put(?:ting)? you through|on the line now)\b/i;

    // Summaries come from the call system. Shorthand turns into everyday words; the word-for-word transcript is never touched.
    var WORDS = [[/\bSMS\b/g, 'text'], [/\bCRM\b/g, 'customer list'], [/\bIVR\b/g, 'phone menu'], [/\bETA\b/g, 'arrival time'], [/\bPOC\b/g, 'contact'], [/\bPAX\b/gi, 'passengers'], [/\bP\/U\b/gi, 'pickup'], [/\bD\/O\b/gi, 'drop-off'], [/\bAPIs?\b/g, 'software link'], [/\bCTA\b/g, 'next step'], [/\bFAQs?\b/g, 'questions'], [/\bN\/A\b/gi, ''],
      [/\b(?:warm|live|cold)\s+(?:transfer|hand-?\s?off)(s?)\b/gi, 'Live Transfer$1'], [/\bhand-?off(s?)\b/gi, 'Live Transfer$1'], [/\bAI receptionist\b/gi, 'AI phone agent'],
      [/\s*\((?:LLM|TTS|STT|ASR|DTMF|SIP|JSON|UTC|PII|KB|RAG|GHL|SDR|BDC|ICP|MQL|SQL|KPI|SLA)\)/g, ''], [/\b(?:LLM|TTS|STT|ASR|DTMF|SIP|JSON|PII|RAG|GHL|webhook|payload)\b/gi, ''], [/\b([a-z]+(?:_[a-z0-9]+)+)\b/g, function (m) { return m.replace(/_/g, ' '); }]];
    var plain = function (v) { v = String(v == null ? '' : v); WORDS.forEach(function (w) { v = v.replace(w[0], w[1]); }); return v.replace(/\s+([,.;:])/g, '$1').replace(/[ \t]{2,}/g, ' ').trim(); };
    // A line with nothing real in it never shows: empty, "Unknown", and unfinished filler lines.
    var bad = function (v) { return !v || /^(unknown|none|null|undefined|info only|n\/?a|-+|\.+)$/i.test(v) || /unknown|shared on your discovery call|your onboarding portal|your quote pages|not given|not shared|coming soon|to be (?:decided|determined|confirmed)|\btbd\b|placeholder/i.test(v); };
    var dot = function (v) { return /[.!?\u2026]$/.test(v) ? v : v + '.'; };
    // Bubbles stay short: whole sentences that fit in n words, or the first n words.
    var clip = function (v, n) {
      v = String(v || '').replace(/\s+/g, ' ').trim(); var w = v ? v.split(' ') : [];
      if (w.length <= n) return v;
      var out = '', parts = v.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [v];
      for (var i = 0; i < parts.length; i++) { var t = (out + ' ' + parts[i].trim()).trim(); if (t.split(' ').length > n) break; out = t; }
      return out || w.slice(0, n).join(' ').replace(/[,;:\u2014-]+$/, '') + '\u2026';
    };

    // The page heading follows the real outcome. It never says a trip or a time is set unless the call record says so.
    // c = { brand, trip, intent, first, dcBooked }
    var title = function (c) {
      if (c.dcBooked) return 'Your Discovery Call Is Booked.';
      if (c.intent === 'booked') return c.trip ? 'Your Trip Summary Is Ready.' : 'Your Discovery Call Is Booked.';
      if (c.intent === 'quote') return 'Your Rate-Sheet Quote Is Ready.';
      if (c.intent === 'plan') return 'Your AI Plan Is Ready.';
      var f = String(c.first || '').replace(/[^A-Za-z\u00C0-\u024F' -]/g, '').trim().slice(0, 24);
      return f ? 'Your Call Is Ready, ' + f + '.' : 'Your Call Is Ready.';
    };

    // Three points: What You Asked For, What AVA (or AI Chauffeur) Did, What Happens Next. Real call summary first. A point with nothing real is left out.
    // c = { brand, trip, intent, agent, summary: {asked, happened, next} | string, sum: [[label, value]], turns, from, to, total, booked, hasRec, dcBooked, lead }
    // lead = the quiet business line under the heading. Its words come out of the bubbles, so the band stays under 60 words.
    var points = function (c) {
      var S = c.summary && typeof c.summary === 'object' ? c.summary : {}, text = typeof c.summary === 'string' ? c.summary : '';
      var sum = c.sum || [], turns = c.turns || [];
      var row = function (re) { for (var i = 0; i < sum.length; i++) if (re.test(sum[i][0])) return sum[i][1]; return ''; };
      var said = ''; for (var i = 0; i < turns.length && !said; i++) if (turns[i][0] === 'c' && String(turns[i][1]).split(/\s+/).length >= 5) said = turns[i][1];
      var asked = S.asked || row(/need|asked|reason|about|request|^trip|route|^plan|goal/i)
        || (c.from || c.to ? 'A ride' + (c.from ? ' from ' + c.from : '') + (c.to ? ' to ' + c.to : '') : '') || said;
      var total = c.total || row(/quote|total|\brate\b/i);
      var did = S.happened || row(/\bdid\b|action|outcome|result|happened|on this call/i) || text;
      if (!did) {
        if (c.intent === 'booked') did = c.trip ? (total ? 'Booked your ride and quoted ' + total : 'Booked your ride and saved your trip details') : (c.booked ? 'Booked your call for ' + c.booked : 'Booked your Discovery Call');
        else if (c.intent === 'quote') did = total ? 'Quoted your trip at ' + total : 'Took down your trip details for a quote';
        else if (turns.some(function (t) { return t[0] === 'o'; })) did = 'Put you through to the team with a Live Transfer';
        else did = c.hasRec ? 'Answered your call and put the recording on this page' : 'Answered your call and saved the notes on this page';
      }
      var next = (c.dcBooked ? 'Your call is booked. Tap below to change it.' : S.next)
        || (c.intent === 'booked' ? (c.trip ? 'Trip details go to the team. Call with changes.' : 'We call you at the time you picked.')
        : c.intent === 'quote' ? 'Your quote is saved. Book your Discovery Call.'
        : 'Book your Discovery Call. We map your setup.');
      var cut = c.lead ? Math.ceil(c.lead.split(/\s+/).filter(function (w) { return /[A-Za-z0-9]/.test(w); }).length / 3) : 0;
      var pill = sum.length > 1 ? 1 : 0;   // the See Trip Details pill takes three words
      var cap = { asked: 11 - cut - pill, did: 11 - cut - pill, next: 10 - cut - pill };   // every band stays under 60 words
      if (c.booked && did === 'Booked your call for ' + c.booked && did.split(' ').length > cap.did) did = 'Booked for ' + c.booked;
      return [['asked', asked], ['did', did], ['next', next]].map(function (x) { var v = clip(plain(x[1]), cap[x[0]]); return [x[0], v ? dot(v) : '']; }).filter(function (x) { return !bad(x[1]); });
    };

    // Seven extra facts a call may carry: caller_business_name, caller_industry, caller_city, unit_or_location_count,
    // google_check_summary, recommended_3_moves, booked_time_ct. Any can be empty. An empty one shows nothing.
    var facts = function (brand, D) {
      D = D || {};
      var s = function (v, n) { v = clip(plain(typeof v === 'string' || typeof v === 'number' ? v : ''), n); return bad(v) ? '' : v; };
      var count = s(D.unit_or_location_count, 3);
      if (/^\d+$/.test(count)) count = brand === 'ava' || +count < 1 ? '' : count + (brand === 'aic' ? ' vehicle' : ' location') + (+count === 1 ? '' : 's');
      var parts = [s(D.caller_business_name, 5) || s(D.caller_industry, 3), s(D.caller_city, 3), count].filter(Boolean), lead = [], n = 0;
      parts.forEach(function (x) { var w = x.split(' ').length; if (n + w <= 8) { lead.push(x); n += w; } });
      var raw = D.recommended_3_moves, list = Object.prototype.toString.call(raw) === '[object Array]' ? raw : String(raw == null ? '' : raw).split(/\r?\n|;|\||(?:^|\s)\d[.)]\s+/);
      var moves = list.map(function (m) {
        var t, p; if (m && typeof m === 'object') { t = m.title; p = m.detail || m.text; }
        else { var v = String(m == null ? '' : m).replace(/^[\s\u2022*-]*(?:\d[.)]\s+)?/, ''), k = v.search(/:\s|\s[\u2014\u2013-]\s/); t = k > 0 ? v.slice(0, k) : v; p = k > 0 ? v.slice(k).replace(/^[:\s\u2014\u2013-]+/, '') : ''; }
        t = s(t, 6).replace(/[.,;:]+$/, ''); p = s(p, 7); return [t, p ? dot(p) : ''];
      }).filter(function (m) { return m[0].length > 3; });
      return { lead: lead.join(' \u00b7 '), google: s(D.google_check_summary, 45), moves: moves.length >= 3 ? moves.slice(0, 3) : null, when: s(D.booked_time_ct, 9) };
    };

    // Your 3-Move Setup Game Plan: keep the number, connect what the caller named, the Live Transfer level that fits.
    // The scenario the visitor tapped on the homepage shapes one move. A move with nothing real in it is left out.
    var plan = function (brand, turns, chip) {
      var B = BR[brand] || BR.ava; turns = turns || [];
      var said = turns.filter(function (t) { return t[0] === 'c'; }).map(function (t) { return t[1]; }).join(' \n ');
      var all = turns.map(function (t) { return t[1]; }).join(' \n ');
      var tool = ''; TOOLS.forEach(function (t) { if (!tool && (' ' + t[2] + ' ').indexOf(' ' + brand + ' ') >= 0 && t[1].test(said)) tool = t[0]; });
      var m1 = B.m1, m2 = tool ? ['Connect ' + tool, 'You named it. We connect it.'] : B.m2, m3;
      if (URGENT.test(said)) m3 = [LT[3], 'Urgent calls reach your team first.'];
      else if (XFER.test(all) || turns.some(function (t) { return t[0] === 'o'; })) m3 = [LT[2], 'Your team hears who is calling first.'];
      else m3 = [LT[B.lt[0]], B.lt[1]];
      var k = B.chips && Object.prototype.hasOwnProperty.call(B.chips, chip) ? B.chips[chip] : null;
      if (k) {
        if (k[0] === 1) m1 = [k[1], k[2]];
        else if (k[0] === 2 && !tool) m2 = [k[1], k[2]];
        else if (k[0] === 3) m3 = [LT[k[1]], k[2]];
      }
      return [m1, m2, m3].filter(function (m) { return m && !bad(m[0]) && !bad(m[1]); });
    };
    var mmss = function (s) { s = Math.max(0, Math.floor(Number(s) || 0)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); };
    // Only our own three sites are ever linked from call data.
    var ownUrl = function (u) { return /^https:\/\/(?:[a-z0-9-]+\.)?(?:aivoiceagency\.ai|aichauffeur\.ai|ai100x\.ai)(?:[/?#]|$)/i.test(String(u || '')) ? String(u) : ''; };

    // The closer film slot. Off unless the file says approved twice, or the page was opened with ?video=preview.
    var MP4 = /\.mp4(?:[?#]|$)/i;
    var media = function (u) { u = String(u || '').trim(); if (/^\/[^\/]/.test(u)) u = 'https://aivoiceagency.ai' + u; return /[\s"'<>]/.test(u) ? '' : ownUrl(u); };
    // A slot marked "both": true serves booked and unbooked callers of that brand, as long as the wanted slot has no film of its own.
    var film = function (m, key, preview, wide) {
      var has = function (k) { var x = m && typeof m === 'object' && Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; return x && typeof x === 'object' ? x : null; };
      var s = has(key), k2 = /_booked$/.test(key) ? key.replace(/_booked$/, '_unbooked') : key.replace(/_unbooked$/, '_booked'), t = has(k2);
      if (t && t.both === true && !(s && MP4.test(media(s.mp4)))) { s = t; key = k2; } if (!s) return null;
      var live = m.approved === true && s.approved === true; if (!live && !preview) return null;
      var w = !!wide && MP4.test(media(s.mp4Wide)), mp4 = media(w ? s.mp4Wide : s.mp4); if (!MP4.test(mp4)) mp4 = '';
      if (!mp4 && !preview) return null;
      return { key: key, live: live, wide: w, mp4: mp4, poster: media(w ? s.posterWide : s.poster), vtt: (w && media(s.vttWide)) || media(s.vtt),
        title: plain(s.title) || 'Your Next Step', note: plain(s.note) || '', burned: s.captions === 'in-picture' };
    };

    return { BR: BR, LT: LT, plain: plain, bad: bad, dot: dot, clip: clip, title: title, points: points, facts: facts, plan: plan, film: film, mmss: mmss, ownUrl: ownUrl, V: 'box024a' };
  })();
  if (typeof module !== 'undefined' && module && module.exports) module.exports = CORE;
  if (typeof document === 'undefined' || !document.body || window.__cl27) return;
  window.__cl27 = 1;

  var d = document, H = d.documentElement, host = location.hostname, path = location.pathname;
  var brand = H.getAttribute('data-brand') || d.body.getAttribute('data-brand') || (/aichauffeur/.test(host) ? 'aic' : /ai100x/.test(host) ? 'ai100x' : 'ava');
  if (!CORE.BR[brand]) brand = 'ava';
  var B = CORE.BR[brand], LINE = B.line, TEL = B.tel;
  var own = /(^|\.)aivoiceagency\.ai$/.test(host) || host === 'localhost' || host === '127.0.0.1';
  var API = (own ? '' : 'https://aivoiceagency.ai') + '/api/callback', FILMS = (own ? '' : 'https://aivoiceagency.ai') + '/assets/video/explainer.json';
  var calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var Q = {}; try { new URLSearchParams(location.search).forEach(function (v, k) { Q[k] = v; }); } catch (e) {}
  function track(name) { try { if (window.gtag) window.gtag('event', name, { brand: brand, page: path }); if (window.va) window.va('event', { name: name }); } catch (e) {} }
  function each(list, fn) { Array.prototype.forEach.call(list || [], fn); }
  function el(tag, cls, text) { var n = d.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} return null; }
  var CHIP = /^[a-z0-9][a-z0-9-]{0,39}$/;

  // ---------- 0. remember the visit's utm words and the scenario the visitor tapped ----------
  var utm = {};
  ['source', 'medium', 'campaign'].forEach(function (k) { var v = String(Q['utm_' + k] || '').replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 60); if (v) utm[k] = v; });
  try { if (Object.keys(utm).length) sessionStorage.setItem('cl27utm', JSON.stringify(utm)); else utm = JSON.parse(sessionStorage.getItem('cl27utm') || '{}') || {}; } catch (e) {}
  var tapped = '';

  // ---------- 1. "+" pills: one open drawer per band ----------
  function closePill(b) {
    b.setAttribute('aria-expanded', 'false');
    var x = d.getElementById(b.getAttribute('aria-controls')); if (!x) return;
    x.hidden = true; each(x.querySelectorAll('audio'), function (a) { try { a.pause(); } catch (e) {} });
  }
  d.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('.tm-pills button[aria-controls]:not(.pt-rb)') : null; if (!b) return;   // "Read the words" inside a drawer opens its own text
    var dr = d.getElementById(b.getAttribute('aria-controls')); if (!dr) return;
    var open = b.getAttribute('aria-expanded') === 'true', band = b.closest('.cb') || d;
    each(band.querySelectorAll('.tm-pills button[aria-expanded="true"]:not(.pt-rb)'), function (o) { if (o !== b) closePill(o); });
    if (open) { closePill(b); return; }
    b.setAttribute('aria-expanded', 'true'); dr.hidden = false; track('drawer_open_' + dr.id);
    var r = dr.getBoundingClientRect();
    if (r.top < 0 || r.top > window.innerHeight * 0.7) { try { b.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); } catch (x) {} }
  });

  // The homepages use native details for the same pills (BOX-024B). They open with no script at all; this keeps one open
  // per band on older browsers, stops a recording when its drawer closes, and counts the open.
  var tapPill = null;   // scroll only after a real tap, never when the browser opens a drawer itself (find in page, a #link)
  d.addEventListener('click', function (e) { var s = e.target && e.target.closest ? e.target.closest('.tm-pills>details>summary') : null; if (s) tapPill = s.parentNode; }, true);
  d.addEventListener('toggle', function (e) {
    var x = e.target; if (!x || !x.matches) return;
    if (x.matches('.cf-envs>details')) {   // the location envelopes: one open at a time, also where a browser does not know the name attribute
      if (x.open) { each(x.parentNode.children, function (o) { if (o !== x && o.open) o.open = false; }); track('env_open_' + (x.getAttribute('data-env') || '')); }
      else each(x.querySelectorAll('audio'), function (a) { try { a.pause(); } catch (err) {} });
      return;
    }
    if (!x.matches('.tm-pills>details')) return;
    if (!x.open) { each(x.querySelectorAll('audio'), function (a) { try { a.pause(); } catch (err) {} }); return; }
    var band = x.closest('.cb') || d, dr = x.querySelector('.tm-drawer');
    each(band.querySelectorAll('.tm-pills>details[open]'), function (o) { if (o !== x) o.open = false; });
    if (dr && dr.id) track('drawer_open_' + dr.id);
    if (tapPill !== x) return; tapPill = null;
    var r = (dr || x).getBoundingClientRect();
    if (r.top < 0 || r.top > window.innerHeight * 0.7) { try { x.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); } catch (err) {} }
  }, true);

  // ---------- 2. scenario chips: swap the words in the capsule, remember the tap ----------
  function applyChip(c) {
    var box = c.closest('[data-chips]'); if (!box) return;
    each(box.querySelectorAll('.chip'), function (o) { o.setAttribute('aria-pressed', o === c ? 'true' : 'false'); });
    var set = {}; try { set = JSON.parse(c.getAttribute('data-set') || '{}') || {}; } catch (e) { set = {}; }
    var scope = c.closest('.cb') || d;
    Object.keys(set).forEach(function (k) {
      var v = set[k];
      each(scope.querySelectorAll('[data-k="' + k.replace(/[^a-z0-9_-]/gi, '') + '"]'), function (t) {
        if (Object.prototype.toString.call(v) === '[object Array]') { var s = t.querySelector('[data-t]') || t; s.textContent = String(v[0]); t.setAttribute('data-v', String(v[1]).replace(/[^a-z]/g, '')); }
        else t.textContent = String(v);
      });
    });
    // the chip's own recorded call: the player on the same screen loads it and stops, ready for the tap (BOX-027)
    var rec = null; try { rec = JSON.parse(c.getAttribute('data-rec') || 'null'); } catch (e) { rec = null; }
    var cp = rec && scope.querySelector('.cp[data-call]'); if (cp && cp._load) cp._load(rec);
  }
  d.addEventListener('click', function (e) {
    var c = e.target && e.target.closest ? e.target.closest('[data-chips] .chip') : null; if (!c) return;
    applyChip(c);
    var id = String(c.getAttribute('data-chip') || '').toLowerCase();
    if (CHIP.test(id)) { tapped = id; track('chip_' + id); }
  });
  each(d.querySelectorAll('[data-chips] .chip[aria-pressed="true"]'), function (c) { var id = String(c.getAttribute('data-chip') || '').toLowerCase(); if (CHIP.test(id)) tapped = id; });

  // ---------- 2b. Read the words: one drawer for the page, showing the words of the sound that is on (Dec 27 2026) ----------
  // Every sound's words sit in the drawer from the first byte. While one sound is on, the drawer shows that one alone.
  var RW = d.querySelector('[data-rw-box]');
  function rw(id) {
    if (!RW) return; var hit = false;
    each(RW.querySelectorAll('[data-rw-for]'), function (x) { var on = !!id && x.getAttribute('data-rw-for') === id; x.classList.toggle('is-on', on); if (on) hit = true; });
    RW.classList.toggle('has-on', hit);
  }
  d.addEventListener('play', function (e) { var cp = e.target && e.target.closest ? e.target.closest('[data-rw]') : null; if (cp) rw(cp.getAttribute('data-rw')); }, true);

  // ---------- 3. recorded call players ----------
  // One sound at a time: any recording or film that starts pauses the rest. A live browser call plays a stream, so it is never touched.
  d.addEventListener('play', function (e) { var me = e.target; if (me && me.srcObject) return; each(d.querySelectorAll('audio,video'), function (o) { if (o !== me && !o.srcObject && !o.paused) { try { o.pause(); } catch (x) {} } }); }, true);
  function player(box) {
    var a = box.querySelector('audio'), btn = box.querySelector('.cp-b'), time = box.querySelector('.cp-time'), bar = box.querySelector('.cp-bar'), fill = bar ? bar.querySelector('i') : null;
    if (!a || !btn || box._cp) return; box._cp = 1;
    var known = Number(box.getAttribute('data-len')) || 0, name = btn.getAttribute('aria-label') || 'Play the call', swap = false;
    function len() { return !swap && isFinite(a.duration) && a.duration > 0 ? a.duration : known; }
    function paint() {
      var L = len(), t = a.currentTime || 0;
      if (time) time.textContent = CORE.mmss(t) + (L ? ' / ' + CORE.mmss(Math.round(L)) : '');
      if (fill) fill.style.width = (L ? Math.min(100, t / L * 100) : 0) + '%';
      if (bar) { bar.setAttribute('aria-valuemax', String(Math.round(L))); bar.setAttribute('aria-valuenow', String(Math.round(t))); bar.setAttribute('aria-valuetext', CORE.mmss(t) + (L ? ' of ' + CORE.mmss(Math.round(L)) : '')); }
    }
    function state(on) { box.classList.toggle('on', on); btn.setAttribute('aria-label', (on ? 'Pause' : 'Play') + name.replace(/^(Play|Pause)/, '')); }
    // A tap is a request, not a play. The count goes out only when the sound is really moving (audio-session-2027.js).
    // A try that fails shows "Try Play again" and "Read transcript" right under the player. A live talk holds the floor.
    var S = window.avaSession, row = null;
    function clearRow() { if (row) { row.remove(); row = null; } }
    function words() {
      var id = box.getAttribute('data-tx'), x = id ? d.getElementById(id) : null, want = name.replace(/^(Play|Pause) the /, '').replace(/ call$/i, '').toLowerCase();
      if (!x) each(d.querySelectorAll('.tm-drawer'), function (dr) { var h = dr.querySelector('h3'); if (!x && h && dr.querySelector('.tx') && want.indexOf(h.textContent.replace(/&/g, 'and').trim().toLowerCase().split(' ')[0]) === 0) x = dr; });
      if (!x) { var near = box.closest('.tm-drawer'); if (near && near.querySelector('.tx')) x = near; }
      return x;
    }
    function tell(line, retry) {
      clearRow(); row = el('p', 'cp-fail'); row.setAttribute('role', 'status'); row.appendChild(el('span', '', line));
      if (retry) {
        var again = el('button', 'cp-retry', 'Try Play again'); again.type = 'button'; again.setAttribute('data-event', 'audio_play_retry');
        again.addEventListener('click', go); row.appendChild(again);
        var tx = words();
        if (tx) {
          var read = el('button', 'cp-read', 'Read transcript'); read.type = 'button'; read.setAttribute('data-event', 'audio_read_transcript');
          read.addEventListener('click', function () {
            var det = tx.closest('details'); if (det) det.open = true;
            try { tx.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); } catch (e) {}
          });
          row.appendChild(read);
        }
      }
      box.parentNode.insertBefore(row, box.nextSibling);
    }
    function go() {
      clearRow();
      var ev = box.getAttribute('data-event') || '';
      if (!S) {   // the page did not load the session file: same honest count, kept small
        track('audio_play_requested');
        var p = a.play(), ok = function () { if (!a.__counted) { a.__counted = 1; track('audio_playing'); if (ev) track(ev); } };
        if (p && p.then) p.then(ok, function () { state(false); track('audio_play_failed'); tell('That did not play.', true); }); else ok();
        return;
      }
      S.play(a, { name: ev,
        onFailed: function () { state(false); tell('That did not play.', true); },
        onBusy: function (line) { tell(line + '.', false); } });
    }
    // ---- the silent note and the one question (Dec 27 2026, Round 2 combined build) ----
    // A clip may carry one short "Example" note and one question (tools/v4-audio-slots.json: note, ask). A clip with neither shows
    // nothing here. The note shows once the sound is really playing, and stays. When the clip plays to its end, "You could ask"
    // shows under it. A tap stops every recording and puts the question in the Ask AI box as words the visitor can change.
    // Nothing is sent and no microphone is asked for. The room for both lines is kept, so nothing moves when they show.
    var xq = null, xn = null, xa = null, note = '', ask = '', skipEnd = false;
    function tidy(t) { return String(t || '').replace(/\s+/g, ' ').trim().slice(0, 160); }
    function xset(n, q) {
      note = tidy(n); ask = tidy(q);
      if (!note && !ask) { if (xq) xq.hidden = true; return; }
      if (!xq) {
        xq = el('div', 'xq'); xq.setAttribute('data-nosnippet', ''); xn = el('p', 'xq-n'); xn.setAttribute('role', 'status');
        xa = el('button', 'xq-a'); xa.type = 'button'; xa.setAttribute('data-event', 'ask_suggest');
        xa.addEventListener('click', function () {
          var took = S && S.ask ? S.ask(ask, box.getAttribute('data-rw') || '') : false;
          if (!took) { var open = d.querySelector('[data-aa-go]'); if (open) { try { open.focus(); } catch (e) {} } }
        });
        xq.appendChild(xn); xq.appendChild(xa); box.parentNode.insertBefore(xq, box.nextSibling);
      }
      xq.hidden = false; xn.hidden = true; xa.hidden = true; xn.textContent = ''; xa.textContent = '';
    }
    function xshow(atEnd) {
      if (!xq || xq.hidden) return;
      if (note && xn.hidden) { xn.textContent = note; xn.hidden = false; }
      if (atEnd && ask && xa.hidden) {
        xa.appendChild(el('span', 'xq-l', 'You could ask \u00b7 ')); xa.appendChild(d.createTextNode(ask)); xa.hidden = false;
        // one small look from Chirp, once for each topic in a visit. The chat script holds it back when motion is paused.
        var id = box.getAttribute('data-rw') || name, seen = '';
        try { seen = sessionStorage.getItem('xq-seen') || ''; } catch (e) {}
        if ((',' + seen + ',').indexOf(',' + id + ',') < 0) {
          try { sessionStorage.setItem('xq-seen', seen ? seen + ',' + id : id); } catch (e) {}
          try { window.dispatchEvent(new CustomEvent('ava-session:glance', { detail: { from: id } })); } catch (e) {}
        }
      }
    }
    xset(box.getAttribute('data-note'), box.getAttribute('data-ask'));
    a.addEventListener('playing', function () { xshow(false); });
    btn.addEventListener('click', function () { if (a.paused) go(); else a.pause(); });
    window.addEventListener('ava-session:mode', function (e) { if (e.detail && e.detail.mode === 'idle' && row && !row.querySelector('button')) clearRow(); });
    a.addEventListener('play', function () { state(true); });
    a.addEventListener('pause', function () { state(false); });
    // a clip that played to its end shows its question. One that was dragged to the end does not.
    a.addEventListener('ended', function () { state(false); if (!skipEnd) xshow(true); skipEnd = false; try { a.currentTime = 0; } catch (e) {} paint(); });
    ['timeupdate', 'loadedmetadata', 'durationchange', 'seeked'].forEach(function (ev) { a.addEventListener(ev, paint); });
    function seek(x) { var L = len(), r = bar.getBoundingClientRect(); if (!L || !r.width) return; var to = Math.max(0, Math.min(L - 0.2, (x - r.left) / r.width * L)); skipEnd = to >= L - 1.5; try { a.currentTime = to; } catch (e) {} paint(); }
    if (bar) {
      bar.addEventListener('pointerdown', function (e) { seek(e.clientX); });
      bar.addEventListener('keydown', function (e) {
        var step = e.key === 'ArrowRight' ? 5 : e.key === 'ArrowLeft' ? -5 : 0; if (!step) return;
        e.preventDefault(); var to = Math.max(0, Math.min(len() - 0.2, (a.currentTime || 0) + step)); skipEnd = to >= len() - 1.5; try { a.currentTime = to; } catch (x) {} paint();
      });
    }
    // Swap in another of our own recordings: sound, length, title and labels move together, so the words and the call always match.
    box._load = function (rec) {
      var src = String(rec && rec.src || ''), L = Number(rec && rec.len) || 0, t = String(rec && rec.t || '').slice(0, 60), ev = String(rec && rec.e || '');
      var slot = /^[a-z0-9-]{1,60}$/.test(String(rec && rec.slot || '')) ? String(rec.slot) : '', tok = /^[a-z0-9]{1,8}$/.test(String(rec && rec.v || '')) ? String(rec.v) : 'v5';
      var list = a.querySelectorAll('source'); if (!list.length) return;
      // Dec 27 2026 (Round 2): a slot that waits for its studio sound. Stop what is playing, rewind, and put the player away.
      // The card keeps its words. tools/v4_audio_mount.py fills the slot when the sound lands.
      if (slot && !src) {
        try { a.pause(); a.currentTime = 0; } catch (e) {}
        box.hidden = true; box.setAttribute('data-rw', slot); clearRow(); state(false); if (fill) fill.style.width = '0%'; rw(''); xset('', '');
        return;
      }
      if (!/^\/(?:audio\/calls|assets\/audio\/masters)\/[a-z0-9-]+$/.test(src) || !L || !t) return;
      if (String(list[0].getAttribute('src')).replace(/\.(m4a|mp3).*$/, '') === src) { box.hidden = false; return; }   // already in the player: a second tap never restarts it
      try { a.pause(); a.currentTime = 0; } catch (e) {}   // the sound before stops, and the bar starts from zero
      each(list, function (s) { s.setAttribute('src', src + (s.type === 'audio/mpeg' ? '.mp3' : '.m4a') + '?v=' + tok); });
      if (slot) { box.setAttribute('data-rw', slot); box.hidden = false; rw(slot); }
      box.setAttribute('data-len', String(L)); if (/^[a-z0-9_]{1,40}$/.test(ev)) box.setAttribute('data-event', ev);
      known = L; swap = true; a.__counted = 0; a.__try = null; clearRow(); skipEnd = false; xset(rec.n, rec.q);
      var h = box.querySelector('[data-call-t]'); if (h) h.textContent = t;
      var kind = slot ? ' clip' : ' call';
      t = t.replace(/ call$/i, ''); name = 'Play the ' + t + kind; if (bar) bar.setAttribute('aria-label', 'Position in the ' + t + kind);
      a.load(); state(false); if (fill) fill.style.width = '0%'; paint();
    };
    a.addEventListener('loadedmetadata', function () { swap = false; paint(); });
    // The closer page asks for the recording's length up front so "0:00 / 4:24" shows before the first tap.
    if (a.getAttribute('preload') === 'metadata' && a.readyState < 1) { try { a.load(); } catch (e) {} }
    paint();
  }
  function startPlayers() { each(d.querySelectorAll('.cp[data-call]'), player); }

  // ---------- 4. callback: one button, then the form, then real status ----------
  var dialed = {};   // one request per number per page view
  function tapLive(label) { var a = el('a', 'btn wide', label || 'Tap to Call Live ' + LINE); a.href = 'tel:' + TEL; a.setAttribute('data-event', 'tel_tap_callback'); if (brand === 'aic') a.setAttribute('data-talk', ''); return a; }
  function callback(box) {
    if (box._cb) return; box._cb = 1;
    var trigger = box.querySelector('[data-cb]'); if (!trigger) return;
    var where = (trigger.getAttribute('data-event') || 'callback_open_hero').split('_').pop(), t0 = 0;
    trigger.addEventListener('click', function () {
      t0 = Date.now(); track('callback_open_' + where);
      var f = el('form', 'cbf'); f.noValidate = true; f.setAttribute('aria-label', 'Get one demo call on your cell');
      var id = 'cb' + Math.random().toString(36).slice(2, 7);
      var lab = el('label', 'l', 'Your cell number'); lab.htmlFor = id;
      var tel = el('input'); tel.type = 'tel'; tel.id = id; tel.name = 'phone'; tel.setAttribute('inputmode', 'tel'); tel.setAttribute('autocomplete', 'tel'); tel.maxLength = 20; tel.placeholder = '414-555-0123';
      var hp = el('input', 'cbx-hp'); hp.type = 'text'; hp.name = 'company_site'; hp.tabIndex = -1; hp.setAttribute('autocomplete', 'off'); hp.setAttribute('aria-hidden', 'true');
      function check(name, strong, words) {
        var l = el('label', 'ck'), i = el('input'), s = el('span'); i.type = 'checkbox'; i.name = name;
        s.appendChild(el('b', '', strong)); s.appendChild(d.createTextNode(' ' + words)); l.appendChild(i); l.appendChild(s); return { l: l, i: i };
      }
      // Box 1 names who calls and from which number. Box 2 is optional and says how to stop. The exact words travel as the consent receipt.
      var T1 = 'Yes, ' + B.name + ' may place one automated AI phone agent demo call to this number now, from ' + LINE + '.';
      var T2 = 'Also send me up to 2 follow-up texts or emails about my setup. Reply STOP to opt out.';
      var c1 = check('consent_call', 'Call me once.', T1);
      var c2 = check('consent_followup', 'Optional.', T2);
      var err = el('p', 'cb-err'); err.setAttribute('role', 'alert'); err.hidden = true;
      var go = el('button', 'btn go wide', 'Call My Phone Now'); go.type = 'submit'; go.setAttribute('data-event', 'callback_submit_' + where);
      var fine = el('p', 'fine', 'Recorded line. Follow-ups are your choice and never a condition of buying. Message and data rates may apply. ');
      var pv = el('a', '', 'Privacy'); pv.href = (brand === 'ai100x' ? 'https://aivoiceagency.ai' : '') + '/privacy'; fine.appendChild(pv);
      [lab, tel, hp, c1.l, c2.l, err, go, fine].forEach(function (n) { f.appendChild(n); });
      box.replaceChild(f, trigger);          // the first button is gone: one button on screen, never two
      try { tel.focus({ preventScroll: true }); } catch (e) {}
      function say(t, at) { err.textContent = t; err.hidden = !t; if (t && at) { try { at.focus({ preventScroll: true }); } catch (e) {} } }
      var busy = false;
      f.addEventListener('submit', function (e) {
        e.preventDefault(); if (busy) return;
        var x = String(tel.value || '').replace(/\D/g, ''); if (x.length === 11 && x.charAt(0) === '1') x = x.slice(1);
        if (x.length !== 10) return say('Add your 10-digit cell number.', tel);
        if (!c1.i.checked) return say('Check the first box so we can call you.', c1.i);
        if (dialed[x]) return say('Your call to that number is already on its way.');
        busy = true; dialed[x] = 1; if (brand === 'aic') track(go.getAttribute('data-event')); say(''); go.disabled = true; go.setAttribute('aria-busy', 'true');
        var pretty = '(' + x.slice(0, 3) + ') ' + x.slice(3, 6) + '-' + x.slice(6);
        var card = status(box, f, pretty);
        var body = { phone: x, consent: true, consent_followup: !!c2.i.checked, brand: brand, page: path, hp: hp.value, ms: 0,
          ctx: { brand: brand, selected_chip: tapped, utm: utm },
          consent_receipt: { v: 'box008-1222', at: new Date().toISOString(), seller: B.name, callback_number: LINE, call_text: 'Call me once. ' + T1,
            followup: !!c2.i.checked, followup_text: 'Optional. ' + T2, page: location.protocol + '//' + location.host + path } };
        var ctl = window.AbortController ? new AbortController() : null, stop = 0;
        setTimeout(function () {
          body.ms = Date.now() - t0;
          stop = setTimeout(function () { if (ctl) ctl.abort(); }, 9000);
          fetch(API, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, signal: ctl ? ctl.signal : undefined, body: JSON.stringify(body) })
            .then(function (r) { return r.json().catch(function () { return null; }); })
            .then(function (j) {
              clearTimeout(stop);
              if (!j || !j.ok || j.mode !== 'queued') { card.live(j && j.msg ? String(j.msg).slice(0, 200) : ''); return; }
              track('callback_ring_queued');
              if (j.ctx) store('cl27ctx', { t: String(j.ctx).slice(0, 1200), x: Date.now() + 1800000 });
              card.dialing(j.from || LINE, String(j.status || ''), Number(j.poll_ms) || 1000);
            })
            .catch(function () { clearTimeout(stop); card.live(''); });
        }, Math.max(0, 1300 - (Date.now() - t0)));
      });
    });
  }
  // The status card. Steps move only on facts: our request, the hand-off answer, then what the phone network reports.
  function status(box, form, pretty) {
    var card = el('div', 'cbs'); card.setAttribute('role', 'status'); card.setAttribute('aria-live', 'polite');
    var ol = el('ol', 'cbs-steps'), names = ['Call Requested', 'Dialing', 'Ringing', 'Connected'], lis = names.map(function (n) { var li = el('li', '', n); ol.appendChild(li); return li; });
    var line = el('p', 'cbs-line', 'Call requested for ' + pretty + '.'), sub = el('p', 'cbs-sub', 'One request sent. Keep your phone close.');
    card.appendChild(ol); card.appendChild(line); card.appendChild(sub);
    box.replaceChild(card, form);
    var at = 0, waitBtn = null, timer = 0, wait = 0, done = false, polling = true;
    function step(n) { lis.forEach(function (li, i) { li.className = i < n ? 'done' : i === n ? 'now' : ''; }); at = n; }
    function waiting() { if (waitBtn || done) return; waitBtn = tapLive('Still waiting? Tap to Call Live'); card.appendChild(waitBtn); track('callback_still_waiting'); }
    function finish() { done = true; polling = false; clearTimeout(timer); clearTimeout(wait); }
    function stopPoll() { polling = false; clearTimeout(timer); }   // the status checks stop; the live-line offer below still shows on time
    step(0);
    // 5.0 s from the visitor's own tap. It does not wait for our request to come back. Verified ringing cancels it.
    wait = setTimeout(function () { if (at < 2) waiting(); }, 5000);
    return {
      // no call was placed by us: the visitor calls the live line instead. Never a second request.
      live: function (msg) {
        finish(); ol.hidden = true; line.textContent = msg || 'Tap below. Our live line picks up on ring 1.'; sub.hidden = true;
        if (waitBtn) { waitBtn.textContent = 'Tap to Call Live ' + LINE; } else { waitBtn = tapLive(); card.appendChild(waitBtn); }
      },
      dialing: function (from, token, every) {
        step(1); line.textContent = 'Dialing ' + pretty + ' now.'; sub.textContent = 'Your phone shows ' + from + '.';
        var t1 = Date.now(), n = 0;
        if (!token) return;
        every = Math.max(1000, Math.min(5000, every));
        (function poll() {
          if (done || !polling || n >= 75 || Date.now() - t1 > 170000) return;
          n += 1;
          fetch(API + '?status=' + encodeURIComponent(token), { credentials: 'omit' }).then(function (r) { return r.status === 410 || r.status === 429 ? { stop: 1 } : r.json().catch(function () { return null; }); }).then(function (j) {
            if (done || !polling) return;
            if (j && j.stop) { stopPoll(); return; }
            if (j && j.ok && j.verified) {
              if (j.state === 'ringing' && at < 2) { step(2); line.textContent = 'Your phone is ringing.'; sub.textContent = 'Pick up. It is ' + from + '.'; if (waitBtn) { waitBtn.remove(); waitBtn = null; } clearTimeout(wait); }
              else if (j.state === 'connected') { step(4); line.textContent = 'Connected. Say hello and ask anything.'; sub.hidden = true; if (waitBtn) { waitBtn.remove(); waitBtn = null; } finish(); track('callback_connected'); return; }
              else if (j.state === 'ended') { step(4); line.textContent = 'Your call ended.'; sub.hidden = true; if (waitBtn) { waitBtn.remove(); waitBtn = null; } finish(); return; }
              else if (j.state === 'unreached') { clearTimeout(timer); clearTimeout(wait); line.textContent = 'Reach us live right now.'; sub.textContent = 'Tap below. Our live line picks up on ring 1.'; if (waitBtn) waitBtn.textContent = 'Tap to Call Live ' + LINE; else { waitBtn = tapLive(); card.appendChild(waitBtn); } done = true; return; }
            }
            timer = setTimeout(poll, every);
          }).catch(function () { if (!done && polling) timer = setTimeout(poll, every * 2); });
        })();
      }
    };
  }

  // ---------- 5. the border sheen runs only while its box is on screen ----------
  function sheen() {
    var list = d.querySelectorAll('.sheen'); if (!list.length) return;
    if (calm || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (es) { es.forEach(function (en) { en.target.classList.toggle('lit', en.isIntersecting && en.intersectionRatio >= 0.35); }); }, { threshold: [0, 0.35, 0.7] });
    each(list, function (n) { io.observe(n); });
  }

  // ---------- 6. post-call closer pages ----------
  function closer() {
    var D = {}; try { D = JSON.parse((d.getElementById('mp-data') || {}).textContent || '{}') || {}; } catch (e) { D = {}; }
    var $ = function (k) { return d.querySelector('[data-pc="' + k + '"]'); };
    var turns = Object.prototype.toString.call(D.transcript) === '[object Array]' ? D.transcript.filter(function (t) { return t && t.length >= 2 && typeof t[1] === 'string'; }) : [];
    var sum = []; each(d.querySelectorAll('dl.mp-sum dt'), function (dt) { var dd = dt.nextElementSibling; if (dd && dd.tagName === 'DD') sum.push([dt.textContent.trim(), dd.textContent.trim()]); });
    var audio = d.querySelector('.cp[data-call] audio'), trip = brand === 'aic';
    var demo = D.preview === true;   // stand-in data: the preview links may flip its states
    var dcBooked = String(D.booking_status || '').toLowerCase() === 'booked' || (demo && Q.booked === '1');
    var F = CORE.facts(brand, D);
    var c = { brand: brand, trip: trip && !!(D.from || D.to), intent: String(D.intent || ''), first: D.first, agent: D.agent || B.agent, summary: D.summary, sum: sum, turns: turns,
      from: CORE.plain(D.from), to: CORE.plain(D.to), total: CORE.plain(D.total), booked: CORE.plain(D.booked) || F.when, hasRec: !!audio, dcBooked: dcBooked, lead: F.lead };

    var h1 = $('h1'), lead = $('lead'); if (h1) h1.textContent = CORE.title(c);
    if (F.lead && h1) { if (!lead) { lead = el('p', 'pc-lead'); lead.setAttribute('data-pc', 'lead'); h1.parentNode.insertBefore(lead, h1.nextSibling); } lead.textContent = F.lead; }
    var con = d.getElementById('d-connect');
    if (F.google && con && !$('google')) {
      var gh = el('h3', '', 'What We Found on '), gs = el('span', '', 'Google Maps'), gp = el('p', '', CORE.dot(F.google)); gs.setAttribute('translate', 'no'); gh.appendChild(gs); gp.setAttribute('data-pc', 'google');
      con.insertBefore(gp, con.firstChild); con.insertBefore(gh, gp);
    }
    var pts = {}; CORE.points(c).forEach(function (p) { pts[p[0]] = p[1]; });
    ['asked', 'did', 'next'].forEach(function (k) { var n = $(k); if (!n) return; var bub = n.closest('.tm-b') || n; if (pts[k]) { n.textContent = pts[k]; bub.hidden = false; } else bub.hidden = true; });

    // every word, in one closed pill
    var tx = $('tx'), pill = $('txpill');
    if (tx && turns.length) {
      while (tx.firstChild) tx.removeChild(tx.firstChild);
      turns.forEach(function (t) { var p = el('p'); p.appendChild(el('b', '', t[0] === 'c' ? 'You' : t[0] === 'o' ? 'Team' : c.agent)); p.appendChild(d.createTextNode(String(t[1]))); tx.appendChild(p); });
    } else if (pill && tx && !tx.children.length) pill.hidden = true;

    // the recording's real length, before the first tap
    var cp = d.querySelector('.cp[data-call]'), secs = Number(D.duration_s) || (Number(D.duration_ms) || 0) / 1000;
    if (cp && secs > 0) cp.setAttribute('data-len', String(secs));

    // the plan follows the call and the scenario the visitor tapped
    function drawPlan(chip) {
      var moves = F.moves || CORE.plan(brand, turns, chip);
      each(d.querySelectorAll('[data-pc="move"]'), function (card, i) {
        var m = moves[i]; if (!m) { card.hidden = true; return; }
        card.hidden = false; var h = card.querySelector('h3'), p = card.querySelector('p'); if (h) h.textContent = m[0]; if (p) { p.textContent = m[1]; p.hidden = !m[1]; }
      });
    }
    var chip = String(D.chip || '').toLowerCase(); if (!CHIP.test(chip)) chip = '';
    var qchip = String(Q.chip || '').toLowerCase(); if (!chip && CHIP.test(qchip)) chip = qchip;
    drawPlan(chip);
    var saved = store('cl27ctx'), tok = String(Q.ctx || (saved && saved.x > Date.now() ? saved.t : '') || '');
    if (!chip && /^v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(tok)) {
      fetch(API + '?ctx=' + encodeURIComponent(tok), { credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        var k = j && j.ok && j.ctx && j.ctx.brand === brand ? String(j.ctx.selected_chip || '') : '';
        if (CHIP.test(k)) drawPlan(k);
      }).catch(function () {});
    }

    // booking buttons: one link, and it flips when the Discovery Call is already booked
    var code = String(D.code || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 40);
    var bookUrl = B.book + (code ? '&call_id=' + encodeURIComponent(code) + '&utm_source=sms&utm_medium=post_call' : '&utm_source=site&utm_medium=open_call_page') + '&utm_campaign=box008';
    var seen = CORE.ownUrl(D.booking_url) || bookUrl;
    each(d.querySelectorAll('[data-pc="book"]'), function (a) {
      if (dcBooked) { a.textContent = 'Discovery Call Booked \u00b7 View or Change Time'; a.href = seen; a.classList.add('booked'); a.classList.remove('sheen', 'lit'); a.setAttribute('data-event', 'booked_view_change'); }
      else a.href = bookUrl;
    });

    // the frosted booking bar rides along while the visitor scrolls, and steps aside when the big button is on screen
    var bar = d.querySelector('[data-sb]'), big = d.querySelector('.closer [data-pc="book"]');
    if (bar) {
      var inView = false, show = function () { bar.classList.toggle('up', !inView && (window.pageYOffset || H.scrollTop || 0) > 140); };
      if (big && 'IntersectionObserver' in window) new IntersectionObserver(function (es) { es.forEach(function (en) { inView = en.isIntersecting; }); show(); }, { threshold: 0.2 }).observe(big);
      window.addEventListener('scroll', show, { passive: true }); show();
    }
    film(dcBooked);
  }

  // ---------- 7. the closer film ----------
  // The holder is built here and nowhere else, so a page whose slot is off carries no video, no poster and no empty space.
  function film(booked) {
    var top = d.getElementById('top'), pv = Q.video === 'preview'; if (!top || !window.fetch) return;
    fetch(FILMS, { cache: 'no-store', credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (m) {
      var f = CORE.film(m, brand + '_' + (booked ? 'booked' : 'unbooked'), pv, !!(window.matchMedia && window.matchMedia('(min-width:768px)').matches));
      if (!f || d.getElementById('film')) return;
      var sec = el('section', 'band cb film-b ' + (brand === 'aic' ? 't-espresso line' : brand === 'ai100x' ? 't-mist' : 't-stone')), w = el('div', 'wrap'), fig = el('figure', 'film' + (f.wide ? ' wide' : ''));
      sec.id = 'film'; sec.setAttribute('data-film', f.key); sec.setAttribute('data-film-live', f.live ? '1' : '0');
      if (!f.live) w.appendChild(el('p', 'film-k', 'Preview \u00b7 not public'));
      w.appendChild(el('h2', '', f.title));
      if (f.mp4) {
        var v = el('video'); v.controls = true; v.preload = 'none'; v.crossOrigin = 'anonymous'; v.setAttribute('playsinline', ''); v.setAttribute('aria-label', f.title); v.setAttribute('data-event', 'play_closer_film');
        if (f.poster) v.poster = f.poster;
        if (f.vtt) {
          var k = el('track'); k.kind = 'captions'; k.srclang = 'en'; k.label = 'English'; k.src = f.vtt; k.default = !f.burned; v.appendChild(k);
          if (!f.burned) v.addEventListener('loadedmetadata', function () { try { if (v.textTracks[0]) v.textTracks[0].mode = 'showing'; } catch (e) {} });
        }
        v.src = f.mp4;
        v.addEventListener('play', function () { if (!v._t) { v._t = 1; track('play_closer_film'); } });
        fig.appendChild(v);
      } else { var s = el('div', 'film-slot'); s.appendChild(el('b', '', 'Film slot ready')); s.appendChild(el('span', '', f.key)); fig.appendChild(s); }
      fig.appendChild(el('figcaption', '', f.note)); w.appendChild(fig); sec.appendChild(w);
      top.parentNode.insertBefore(sec, top.nextSibling);
    }).catch(function () {});
  }

  // ---------- 8. named clicks (aichauffeur.ai) ----------
  // Players, the film and the callback box send their own names, so they are skipped here: one tap, one count.
  // The other two sites count their clicks in /js/tracking.js.
  if (brand === 'aic') d.addEventListener('click', function (e) {
    var n = e.target && e.target.closest ? e.target.closest('[data-event]') : null;
    if (n && !n.matches('[data-call],[data-cb],video,[type="submit"]')) track(n.getAttribute('data-event'));
  });

  function start() {
    if (d.body.classList.contains('pc')) { try { closer(); } catch (e) {} }
    startPlayers();
    each(d.querySelectorAll('[data-cbx]'), callback);
    sheen();
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start); else start();
})();
