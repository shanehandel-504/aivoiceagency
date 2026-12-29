/* Post-call page · v16 Dec 21 2026 (BOX-001: one tonal page per brand, the recording first, 3 quick points, every word in one pill,
   the map on a tap, a 3-move setup game plan, one booking button) · v15 Dec 20 2026 (solid bands) · v14 (map card) · v13 (Screen 1).
   One file for /your-call/ (AVA), /trip/ (AI Chauffeur), /your-plan/ (AI100X). Three copies, kept identical:
   assets/portal-2027/, ai100x/assets/portal-2027/ and the aichauffeur repo's assets/portal-2027/.
   Reads what the page already carries (recording, transcript, trip details, <script id="mp-data">) and builds <div id="p12">.
   Order: header · call recording · Your Call in 3 Quick Points · Read Every Word (Full Transcript) · explainer slot (hidden until
   explainer.json says approved) · the map, loaded on a tap · Your 3-Move Setup Game Plan · Book Your Discovery Call.
   One soft light per screen (aurora-2027.css + aurora-governor.js): the recording while it plays, the map after it ends.
   All nodes are built with createElement / textContent. No HTML string splicing of page content. */
(function () {
  'use strict';

  // ---------- the words: no page access in here, so a plain Node check can test every rule ----------
  var CORE = (function () {
    var BR = {
      ava: { name: 'AI Voice Agency', home: 'https://aivoiceagency.ai/', phone: '414-240-8930', tel: '+14142408930', book: 'https://aivoiceagency.ai/book?brand=ava', agent: 'AVA',
        m1: ['Keep Your Existing Phone Number', 'Your number stays yours. Your AI phone agent answers on Ring 1.'],
        m2: ['Connect Your Calendar', 'It books open times on the calendar you use today.'],
        lt: [2, 'Hot callers reach your team with a 10-second heads-up.'] },
      aic: { name: 'AI Chauffeur', home: 'https://aichauffeur.ai/', phone: '414-775-0019', tel: '+14147750019', book: 'https://aichauffeur.ai/book/?brand=aic', agent: 'AI Chauffeur',
        m1: ['Keep Your Existing Phone Number', 'Your number stays yours. Every ride call gets an answer, day or night.'],
        m2: ['Connect Your Reservation and Dispatch Software', 'Each trip arrives formatted and ready for your dispatcher.'],
        lt: [2, 'Multi-stop changes and custom charters reach your team with a heads-up first.'] },
      ai100x: { name: 'AI100X', home: 'https://ai100x.ai/', phone: '414-240-8930', tel: '+14142408930', book: 'https://ai100x.ai/book/?brand=ai100x', agent: 'AVA',
        m1: ['Keep Every Location\u2019s Phone Number', 'Callers say what they need and reach the right location.'],
        m2: ['Connect Your Lead Forms and Calendars', 'Every consented lead gets a call back in 5 seconds.'],
        lt: [1, 'Ready buyers go straight to your closers. No hold.'] }
    };
    var LT = { 1: 'Level 1 \u00b7 Instant Live Transfer', 2: 'Level 2 \u00b7 Live Transfer With a 10-Second Heads-Up', 3: 'Level 3 \u00b7 Smart AI Live Transfer' };
    // Customer-owned tools only. A name shows on the page only when the caller said it. AI Chauffeur names limo software only.
    var TOOLS = [['Google Calendar', /\bgoogle\s+calendar\b/i, 'ava ai100x aic'], ['ServiceTitan', /\bservice\s?titan\b/i, 'ava ai100x'], ['Jobber', /\bjobber\b/i, 'ava ai100x'],
      ['Housecall Pro', /\bhouse\s?call\s+pro\b/i, 'ava ai100x'], ['HubSpot', /\bhub\s?spot\b/i, 'ava ai100x'], ['Limo Anywhere', /\blimo\s+anywhere\b/i, 'aic'],
      ['Book Rides Online', /\bbook\s+rides\s+online\b/i, 'aic'], ['FASTTRAK', /\bfast\s?trak\b/i, 'aic'], ['LimoExpress', /\blimo\s?express\b/i, 'aic'],
      ['Moovs', /\bmoovs\b/i, 'aic'], ['GNet', /\bg-?net\b/i, 'aic'], ['Livery Coach', /\blivery\s+coach\b/i, 'aic']];
    var URGENT = /\b(emergency|urgent|right away|asap|flood(?:ed|ing)?|leak(?:ing|s)?|burst|no (?:heat|power|hot water|air)|lost power|smoke|sparks?|gas smell|stranded|locked out|overheat(?:ed|ing)?|won'?t (?:start|reset)|accident)\b/i;
    var XFER = /\b(live transfer|transferr?(?:ing|ed)? you|connect(?:ing)? you|put(?:ting)? you through|on the line now)\b/i;
    var MP4 = /^https:\/\/[^\s"<>]+\.mp4(\?[^\s"<>]*)?$/i;

    // Summaries come from the call system. Shorthand turns into everyday words; the word-for-word transcript is never touched.
    var WORDS = [[/\bSMS\b/g, 'text'], [/\bCRM\b/g, 'customer list'], [/\bIVR\b/g, 'phone menu'], [/\bETA\b/g, 'arrival time'], [/\bPOC\b/g, 'contact'], [/\bPAX\b/gi, 'passengers'], [/\bP\/U\b/gi, 'pickup'], [/\bD\/O\b/gi, 'drop-off'], [/\bAPIs?\b/g, 'software link'], [/\bCTA\b/g, 'next step'], [/\bFAQs?\b/g, 'questions'], [/\bN\/A\b/gi, ''],
      [/\s*\((?:LLM|TTS|STT|ASR|DTMF|SIP|JSON|UTC|PII|KB|RAG|GHL|SDR|BDC|ICP|MQL|SQL|KPI|SLA)\)/g, ''], [/\b(?:LLM|TTS|STT|ASR|DTMF|SIP|JSON|PII|RAG|GHL|webhook|payload)\b/gi, ''], [/\b([a-z]+(?:_[a-z0-9]+)+)\b/g, function (m) { return m.replace(/_/g, ' '); }]];
    var plain = function (v) { v = String(v == null ? '' : v); WORDS.forEach(function (w) { v = v.replace(w[0], w[1]); }); return v.replace(/\s+([,.;:])/g, '$1').replace(/[ \t]{2,}/g, ' ').trim(); };
    // A row with nothing real in it never shows: empty, "Unknown", and the unfinished filler lines.
    var bad = function (v) { return !v || /^(unknown|none|null|undefined|info only|n\/?a|-+|\.+)$/i.test(v) || /unknown|shared on your discovery call|your onboarding portal|your quote pages|not given|not shared|coming soon|to be (?:decided|determined|confirmed)|\btbd\b|placeholder/i.test(v); };
    var dot = function (v) { return /[.!?]$/.test(v) ? v : v + '.'; };

    // The page heading follows the real outcome. It never says a trip or a time is set unless the call record says so.
    var title = function (trip, intent, hasRec) {
      var t = intent === 'booked' ? (trip ? 'Your Trip Summary' : 'Your Discovery Call') : (intent === 'quote' ? 'Your Rate-Sheet Quote' : (intent === 'plan' ? 'Your AI Plan' : ''));
      if (!t) return hasRec ? 'Your Call Recording & Transcript' : 'Your Call Summary';
      return hasRec ? t + ' & Call Recording' : t;
    };

    // Dec 28 2026: "What You Asked For" shows what the caller wanted, or it is not on the page. Small talk ("It should all be like that.",
    // "Yeah, okay", "just testing", "That was a good call") never stands in for it. A line is small talk only when every word in it is one:
    // a sink, a street, a trip or a price keeps the line, whatever the trade.
    // "No, I need ..." loses its "No,". "No heat in the house" and "Right side door" keep every word: a word that can carry meaning only goes when a pause follows it.
    var HELLO = /^(?:(?:yeah|yes|yep|yup|nope|nah|ok|okay|um+|uh+|hm+|oh|ah|hi|hello|hey|alright|all right|please|thanks|thank you|sorry|you know|i mean|no (?:thanks|thank you|problem|worries))\b(?!-\w)[\s,.!?;:\u2026-]*|(?:no|so|well|like|right|sure|great|perfect|cool)(?:\s*[,.!?;:\u2026]+(?!\s*\d)\s*|\s+[-\u2013\u2014]+\s+|\s*$)|so\s+(?=(?:i|we|my|our|the|they|it)\b))+/i;
    var CHAT = {}; ('a an the and or but if so then than as at in on to of for from with by up out off over about around i im ive id ill me my mine we our ours us you your yours youre he she they them their it its this that thats these those there theres here ' +
      'is are was were be been being am do does did doing done dont didnt doesnt can cant could couldnt will wont would wouldnt should shouldnt shall may might must have has had having get got gets getting go goes going gone gonna wanna gotta let lets make makes made ' +
      'who whos what whats when where why which how all any some every each both more most much many lot lots little bit few other another one ones two three thing things stuff way ways something anything nothing everything someone anyone everyone nobody ' +
      'no nope nah not never yes yeah yep yup ok okay um umm uh huh hm hmm mm mhm oh ah wow hi hello hey bye goodbye please thanks thank sorry welcome alright right sure fine good great nice cool perfect awesome amazing wonderful excellent better best bad worse crazy funny weird interesting impressive love loved like liked hate ' +
      'just really very pretty too also even still again already now later today well maybe perhaps actually basically literally honestly probably kind kinda sort sorta ' +
      'want wants wanted need needs needed think thinking thought know knows knew known guess mean means meant say says said saying see saw seen look looks looking hear heard hearing listen listening sound sounds sounded talk talks talking talked speak speaking tell told ask asked asking wonder wondering curious sense mind point idea ' +
      'try tries tried trying test tests testing tested check checking checked browse browsing play playing show showing work working back wait hold hang stop start real robot ai bot joke true correct exactly totally absolutely definitely course whatever same far else').split(' ').forEach(function (w) { CHAT[w] = 1; });
    // "call", "person", "human" and a time of day carry a request ("Call back tomorrow", "A real person, please"). They are small talk only inside these phrases.
    var FILL = '(?:(?:a|an|the|real|really|actual|actually|like|just|not|even|live|or|robot|machine|ai|bot) )*(?:person|human|people|humans|machine|robot|bot|ai)\\b';
    var TALK = new RegExp('\\b(?:good|great|nice|lovely|wonderful|your|the|this|one|some|long) (?:morning|afternoon|evening|night|day)\\b|\\b(?:see you|talk (?:to you )?|call you )\\s*(?:later|soon|tomorrow|tonight)\\b|' +
      '\\b(?:good|great|nice|cool|fun|bad|weird|funny|test|practice|demo|first|whole|this|that|the|your) (?:phone )?calls?\\b(?! ?back)|\\bjust (?:calling|called) to (?:see|try|test|check|hear|say)\\b|' +
      '\\b(?:are you|you are|youre|is (?:this|that|it)|this is|its|not|(?:am i|im|i am|i was) (?:\\w+ )?(?:talking|speaking) (?:to|with)|(?:sounds?|sounded|feels?|felt|just|almost|exactly) (?:\\w+ )?like) ' + FILL, 'gi');
    var need = function (v) {
      v = plain(v).replace(HELLO, '').trim(); if (bad(v)) return '';
      var words = v.toLowerCase().replace(/['\u2019]/g, '').replace(TALK, ' ').split(/[\s,.!?;:\u2026"()\/\u2013\u2014-]+/).filter(Boolean);
      var asks = /\bhow\b.{2,40}\bworks?\b|\b(?:call|text) (?:me|us)\b|(?:^|\b(?:to|can i|could i|may i|let me|please) )(?:talk|speak) (?:to|with) (?!(?:you|this|that|it|an? (?:robot|machine|bot|ai))\b)|\bstop\b.{0,20}\b(?:calls?|texts?)\b|\b(?:not|stopped|quit|(?:is|does|wo|ca)n['\u2019]?t) (?:work|working|start|starting|stop)\b|^(?:today|right now|now)[.!]?$|(?:^|\b(?:i|we)(?: really| just| also)? )(?:need|want)s? (?!to (?:see|try|test|check|know|ask|say|hear)\b|(?:any|no)thing\b)/i.test(v);
      if (!asks && words.every(function (w) { return CHAT[w]; })) return '';
      return v.charAt(0).toUpperCase() + v.slice(1);
    };

    // Your Call in 3 Quick Points: what the caller asked for, what the agent did, what happens next.
    // c = { trip, intent, agent, sum: [[label, value]], from, to, total, booked, hasRec, hasTx }
    var points = function (c) {
      var sum = c.sum || [];
      var row = function (re) { for (var i = 0; i < sum.length; i++) if (re.test(sum[i][0])) return sum[i][1]; return ''; };
      var asked = ''; sum.forEach(function (r) { if (!asked && /need|asked|reason|about|request|^trip|route|^plan|goal/i.test(r[0])) asked = need(r[1]); });
      asked = asked || (c.from || c.to ? 'A ride' + (c.from ? ' from ' + c.from : '') + (c.to ? ' to ' + c.to : '') : '');   // nothing real was said: the row is left out
      var total = c.total || row(/quote|total|\brate\b/i);
      var did = row(/\bdid\b|action|outcome|result|on this call/i);
      if (!did) {
        if (c.intent === 'booked') did = c.trip ? (total ? 'Booked your ride and quoted ' + total : 'Booked your ride and saved your trip details') : (c.booked ? 'Booked your Discovery Call for ' + c.booked : 'Booked your Discovery Call');
        else if (c.intent === 'quote') did = total ? 'Quoted your trip at ' + total : 'Took down your trip details for a quote';
        else did = c.hasRec ? 'Answered your call and put the recording on this page' : 'Answered your call and saved the notes on this page';
      }
      var next = c.intent === 'booked' ? (c.trip ? 'Your trip details go to the team. Call us if anything changes.' : 'We call you at the time you picked. Have your questions ready.')
        : (c.intent === 'quote' ? 'No trip was booked on this call. Pick a time for your Discovery Call to see it on your number.' : 'Your Discovery Call is not booked yet. Pick a time and we map your setup with you.');
      return [['What You Asked For', asked], ['What ' + (c.agent || 'AVA') + ' Did', did], ['What Happens Next', next]]
        .filter(function (x) { return x[1]; }).map(function (x) { return [x[0], dot(plain(x[1]))]; }).filter(function (x) { return !bad(x[1]); });
    };

    // Trip details from the summary rows (dl.mp-sum). The table's own value wins; a row fills in what the table leaves out,
    // so the pickup time, the flight and the vehicle stay on the page. Labels match whole: "Pickup" is a place, never a time.
    var ROWS = [['Date', /^(?:pick-?\s?up |trip )?date$/i], ['Time', /^(?:pick-?\s?up )?time$/i], ['When', /^when$/i], ['Flight', /^flight$/i], ['Vehicle', /^vehicle$/i], ['Passengers', /^passengers?$/i], ['Bags', /^bags?$/i]];
    var details = function (sum, R) {
      var out = {}; Object.keys(R || {}).forEach(function (k) { out[k] = R[k]; });
      (sum || []).forEach(function (r) {
        var label = String(r[0]).replace(/\s*:$/, ''), v = plain(r[1]);
        ROWS.forEach(function (x) { if (x[1].test(label) && !bad(v) && bad(plain(out[x[0]]))) out[x[0]] = v; });
      });
      return out;
    };

    // Your 3-Move Setup Game Plan: keep the number, connect what the caller named, the Live Transfer level that fits.
    // A detail the call did not give falls back to the approved general line. A move with nothing real in it is left out.
    var plan = function (brand, turns) {
      var B = BR[brand] || BR.ava; turns = turns || [];
      var said = turns.filter(function (t) { return t[0] === 'c'; }).map(function (t) { return t[1]; }).join(' \n ');
      var all = turns.map(function (t) { return t[1]; }).join(' \n ');
      var tool = ''; TOOLS.forEach(function (t) { if (!tool && (' ' + t[2] + ' ').indexOf(' ' + brand + ' ') >= 0 && t[1].test(said)) tool = t[0]; });
      var m2 = tool ? ['Connect ' + tool, 'You named ' + tool + ' on your call. We connect it during your setup.'] : B.m2;
      var m3;
      if (URGENT.test(said)) m3 = [LT[3], 'Urgent calls like yours reach your team with a heads-up made for that call.'];
      else if (XFER.test(all) || turns.some(function (t) { return t[0] === 'o'; })) m3 = [LT[2], 'A Live Transfer came up on your call. Your team hears who is calling and why first.'];
      else m3 = [LT[B.lt[0]], B.lt[1]];
      return [B.m1, m2, m3].filter(function (m) { return m && !bad(m[0]) && !bad(m[1]); });
    };

    // The explainer film mounts only when the file says approved, the brand's slot says approved, and the slot names a real .mp4.
    var film = function (m, brand) {
      var v = m && m[brand];
      if (!m || m.approved !== true || !v || v.approved !== true) return null;
      return MP4.test(String(v.mp4 || '')) ? v : null;
    };

    return { BR: BR, LT: LT, MP4: MP4, plain: plain, bad: bad, dot: dot, need: need, title: title, points: points, details: details, plan: plan, film: film, V: '1221b' };
  })();
  if (typeof module !== 'undefined' && module && module.exports) module.exports = CORE;
  if (typeof document === 'undefined' || !document.body || document.getElementById('p12')) return;

  var ME = document.currentScript && document.currentScript.src ? document.currentScript.src : '';
  try {
    var D = {}; try { D = JSON.parse((document.getElementById('mp-data') || {}).textContent || '{}'); } catch (e) { D = {}; }
    var brand = ['ava', 'aic', 'ai100x'].indexOf(D.brand) >= 0 ? D.brand : (document.body.getAttribute('data-brand') || 'ava');
    if (['ava', 'aic', 'ai100x'].indexOf(brand) < 0) brand = 'ava';
    var TRIP = brand === 'aic';
    var host = location.hostname;
    var API = host.indexOf('aivoiceagency.ai') >= 0 || host === 'localhost' || host === '127.0.0.1' ? '' : 'https://aivoiceagency.ai';
    var B = CORE.BR[brand], plain = CORE.plain, bad = CORE.bad;
    var code = String(D.code || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 40);
    var bookUrl = B.book + '&call_id=' + encodeURIComponent(code) + '&utm_source=sms&utm_medium=post_call&utm_campaign=box001';
    var txt = function (n) { return n ? String(n.textContent || '').replace(/\s+/g, ' ').trim() : ''; };
    var $ = function (s, r) { return (r || document).querySelector(s); };
    var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
    var el = function (tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
    var add = function (p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.appendChild(arguments[i]); return p; };
    var NS = 'http://www.w3.org/2000/svg';
    var svg = function (tag, attrs) { var n = document.createElementNS(NS, tag); for (var k in attrs) n.setAttribute(k, attrs[k]); return n; };
    var gm = function () { var s = el('span', '', 'Google Maps'); s.setAttribute('translate', 'no'); return s; };
    // the one soft light: a thin holder on a card. aurora-governor.js adds the ring and lights one holder per screen.
    var halo = function () { var h = el('span', 'halo au'); h.setAttribute('aria-hidden', 'true'); return h; };
    var au = function (n, s) { try { if (n && window.auState) window.auState(n, s); } catch (e) {} };

    // ---------- read what the page already has ----------
    var oldAud = $('audio');
    var src = oldAud ? (oldAud.getAttribute('src') || oldAud.currentSrc || '') : '';
    var turns = [];
    var side = function (who, raw) { return raw === 'a' || raw === 'c' || raw === 'o' ? raw : (/owner|team|dispatch|manager|staff/i.test(who) ? 'o' : (/you|caller/i.test(who) ? 'c' : 'a')); };
    $$('#tr p.tl').forEach(function (p) {
      var who = txt($('.who', p)); var words = $$('.w', p).map(function (w) { return w.textContent; }).join('').replace(/\s+/g, ' ').trim();
      if (words) turns.push([side(who), words]);
    });
    if (!turns.length) $$('details#transcript p').forEach(function (p) {
      var b = $('b', p); if (!b) return; var who = txt(b);
      var t = String(p.textContent || '').slice(String(b.textContent || '').length).replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
      if (t) turns.push([side(who), t]);
    });
    if (!turns.length && Array.isArray(D.transcript)) D.transcript.forEach(function (l) { if (l && l[1]) turns.push([side('', l[0] === 'a' || l[0] === 'o' ? l[0] : 'c'), String(l[1])]); });
    var KEYS = ['Airport', 'From', 'To', 'Date', 'Time', 'Passengers', 'Bags', 'Vehicle', 'Miles', 'Trip total', 'Flight'];
    var R = {};
    $$('td').forEach(function (td) { var k = txt(td); if (KEYS.indexOf(k) >= 0 && td.nextElementSibling && !R[k]) R[k] = txt(td.nextElementSibling); });
    var sum = [];
    $$('dl.mp-sum dt').forEach(function (dt) { if (dt.nextElementSibling) sum.push([txt(dt), txt(dt.nextElementSibling)]); });
    var booked = txt($('.when .day')) ? txt($('.when .day')) + (txt($('.when .tm')) ? ' at ' + txt($('.when .tm')) : '') : '';
    var given = function (v) { v = plain(v); return bad(v) ? '' : v; };
    var from = given(D.from || R.Airport || R.From || ''), to = given(D.to || R.To || ''), miles = given(D.miles || R.Miles || '');
    sum = sum.map(function (r) { return [plain(r[0]), plain(r[1])]; }).filter(function (r) { return !bad(r[1]); });
    R = CORE.details(sum, R);
    // The call record names the outcome (intent). An older page without one is read from what it shows.
    var INTENT = ['call', 'quote', 'booked', 'plan'].indexOf(D.intent) >= 0 ? D.intent
      : (brand === 'ai100x' ? 'plan' : (booked ? 'booked' : (TRIP && given(R['Trip total']) ? 'quote' : 'call')));
    var pts = CORE.points({ trip: TRIP, intent: INTENT, agent: B.agent, sum: sum, from: from, to: to, total: given(R['Trip total']), booked: given(booked), hasRec: !!src, hasTx: turns.length > 0 });
    var moves = CORE.plan(brand, turns);
    var H1 = CORE.title(TRIP, INTENT, !!src);

    // ---------- build ----------
    var root = el('div'); root.id = 'p12'; root.setAttribute('data-brand', brand); root.setAttribute('data-intent', INTENT);

    // header: brand name and the Call Live chip. It is a phone link and says so with the number.
    var bar = el('header', 'bar'); var bw = el('div', 'w');
    var bl = el('a', 'brand', B.name); bl.href = B.home;
    var tl = el('a', 'tel', 'Call Live ' + B.phone); tl.href = 'tel:' + B.tel; tl.setAttribute('data-event', 'tel_tap_bar'); tl.setAttribute('aria-label', 'Call Live by phone at ' + B.phone);
    add(bw, bl, tl); bar.appendChild(bw);

    // Screen 1 · the recording, then the 3 quick points, then every word in one pill
    var s1 = el('section', 's s1'); var w1 = el('div', 'w'); var g1 = el('div', 'g1');
    var aud = null, paint = null, pHalo = null;
    var mHalo = halo(); mHalo.hidden = !!src; // the map is the page's light after the recording ends, or from the start when there is none
    if (src) {
      var card = el('div', 'card player'); pHalo = halo(); pHalo.setAttribute('data-au-audio', ''); card.appendChild(pHalo);
      aud = document.createElement('audio'); aud.preload = 'metadata'; aud.src = src;
      var row = el('div', 'prow');
      var play = el('button', 'play'); play.type = 'button'; play.setAttribute('aria-label', 'Play your call'); play.setAttribute('data-event', 'play_call_recording');
      var ico = svg('svg', { viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' }); var path = svg('path', { d: 'M8 5.2v13.6a1 1 0 0 0 1.5.86l10.6-6.8a1 1 0 0 0 0-1.72L9.5 4.34A1 1 0 0 0 8 5.2z' });
      ico.appendChild(path); play.appendChild(ico);
      var meta = el('div', 'pmeta'); var ptime = el('span', 'ptime', '0:00 / --:--');
      add(meta, el('h1', '', H1), ptime); add(row, play, meta);
      var seek = el('input', 'seek'); seek.type = 'range'; seek.min = '0'; seek.max = '1000'; seek.value = '0'; seek.step = '1'; seek.setAttribute('aria-label', 'Call position');
      add(card, row, seek);
      var fmt = function (s) { if (!isFinite(s) || s < 0) return '--:--'; s = Math.round(s); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); };
      var dur = function () { return isFinite(aud.duration) && aud.duration > 0 ? aud.duration : NaN; };
      paint = function () { ptime.textContent = fmt(aud.currentTime || 0) + ' / ' + fmt(dur()); if (!seek._drag && isFinite(dur())) seek.value = String(Math.round((aud.currentTime / dur()) * 1000)); };
      var icon = function () { var on = !aud.paused && !aud.ended; path.setAttribute('d', on ? 'M7 5h4v14H7zM13 5h4v14h-4z' : 'M8 5.2v13.6a1 1 0 0 0 1.5.86l10.6-6.8a1 1 0 0 0 0-1.72L9.5 4.34A1 1 0 0 0 8 5.2z'); play.setAttribute('aria-label', on ? 'Pause your call' : 'Play your call'); };
      ['loadedmetadata', 'durationchange', 'timeupdate', 'ended'].forEach(function (ev) { aud.addEventListener(ev, paint); });
      ['play', 'pause', 'ended'].forEach(function (ev) { aud.addEventListener(ev, icon); });
      aud.addEventListener('error', function () { ptime.textContent = 'Recording is still getting ready. Try again in a minute.'; });
      // the light: on the recording while it plays, then it moves to the map
      aud.addEventListener('ended', function () { pHalo.hidden = true; mHalo.hidden = false; });
      play.addEventListener('click', function () { if (aud.paused) { pHalo.hidden = false; var pr = aud.play(); if (pr && pr.catch) pr.catch(function () {}); } else aud.pause(); });
      seek.addEventListener('input', function () { seek._drag = true; if (isFinite(dur())) ptime.textContent = fmt((seek.value / 1000) * dur()) + ' / ' + fmt(dur()); });
      seek.addEventListener('change', function () { seek._drag = false; if (isFinite(dur())) aud.currentTime = (seek.value / 1000) * dur(); });
      card.appendChild(aud); g1.appendChild(card);
    } else {
      g1.appendChild(el('h1', 'solo', H1)); // no recording on this call: no player, the 3 points lead
    }
    if (pts.length) {
      var pc = el('div', 'card pts'); pc.appendChild(el('h2', '', 'Your Call in ' + pts.length + ' Quick Point' + (pts.length === 1 ? '' : 's')));
      var ol = el('ol'); pts.forEach(function (c) { var li = el('li'); add(li, el('h3', '', c[0]), el('p', '', c[1])); ol.appendChild(li); });
      pc.appendChild(ol); g1.appendChild(pc);
    }
    var pill = function (label, id, ev) { var b = el('button', 'pill', label); b.type = 'button'; b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', id); b.setAttribute('data-event', ev); return b; };
    var toggle = function (b, body) { b.addEventListener('click', function () { body.hidden = !body.hidden; b.setAttribute('aria-expanded', String(!body.hidden)); }); };
    if (turns.length) {
      var acc = el('div', 'acc'); var ab = pill('Read Every Word (Full Transcript)', 'p12-tx', 'open_transcript');
      var tx = el('div', 'tx'); tx.id = 'p12-tx'; tx.hidden = true; tx.setAttribute('tabindex', '0'); tx.setAttribute('role', 'region'); tx.setAttribute('aria-label', 'Full transcript');
      // every word is in the page from the start (closed), so print and screen readers get all of it
      turns.forEach(function (t) { var p = el('p', t[0]); add(p, el('b', '', t[0] === 'a' ? B.agent : (t[0] === 'o' ? 'Team' : 'Caller')), document.createTextNode(t[1])); tx.appendChild(p); });
      toggle(ab, tx);
      add(acc, ab, tx); g1.appendChild(acc);
    }
    // explainer slot: in the code, off the page. It mounts only when explainer.json says approved at the top, approved on this
    // brand's slot, and the slot names a real .mp4. Until then: no player, no poster, no empty space.
    var xv = el('div', 'xv'); xv.hidden = true;
    try {
      fetch('https://aivoiceagency.ai/assets/video/explainer.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (m) {
        var v = CORE.film(m, brand); if (!v) return;
        var ok = function (u) { return /^https:\/\/[^\s"<>]+$/i.test(String(u || '')); };
        var wide = !(window.matchMedia && matchMedia('(max-width:767px)').matches) && CORE.MP4.test(String(v.mp4Wide || ''));
        var vid = document.createElement('video'); vid.setAttribute('playsinline', ''); vid.setAttribute('controls', ''); vid.preload = 'metadata';
        vid.setAttribute('aria-label', String(v.title || 'How It Gets Set Up for You'));
        vid.crossOrigin = 'anonymous'; vid.className = wide ? 'wide' : 'tall';
        var pos = wide ? v.posterWide : v.poster; if (ok(pos)) vid.poster = pos;
        vid.src = wide ? v.mp4Wide : v.mp4; vid.setAttribute('data-event', 'play_explainer_textpage');
        var vtt = wide ? v.vttWide : v.vtt;
        if (ok(vtt)) { var tk = document.createElement('track'); tk.kind = 'captions'; tk.srclang = 'en'; tk.label = 'English'; tk.src = vtt; var burned = v.captions === 'in-picture'; tk.default = !burned; vid.appendChild(tk);
          var on = function () { if (burned) return; try { if (vid.textTracks && vid.textTracks[0] && vid.textTracks[0].mode !== 'showing') vid.textTracks[0].mode = 'showing'; } catch (e) {} };
          on(); vid.addEventListener('loadedmetadata', on); }
        add(xv, el('h2', '', String(v.title || 'How It Gets Set Up for You')), vid);
        if (v.note) xv.appendChild(el('p', 'xv-note', String(v.note)));
        xv.hidden = false;
      }, function () {});
    } catch (e) {}
    g1.appendChild(xv);
    w1.appendChild(g1); s1.appendChild(w1);

    // The map · loads only on a tap. Nothing is asked of Google when the page opens.
    var s2 = el('section', 's s2'); var w2 = el('div', 'w'); var g2 = el('div', 'g2');
    var mc = el('div', 'card mcard'); mc.appendChild(mHalo);
    try {
      var u = function (v) { return encodeURIComponent(String(v).slice(0, 160)); };
      var tap = function (tag, cls, ev, parts) { var a = el(tag, cls); if (tag === 'a') { a.target = '_blank'; a.rel = 'noopener'; } else a.type = 'button'; a.setAttribute('data-event', ev); parts.forEach(function (p) { a.appendChild(typeof p === 'string' ? document.createTextNode(p) : p); }); return a; };
      var shown = el('div', 'mc-map'); shown.hidden = true;
      var ex = el('div', 'mc-ex'); ex.hidden = true;
      // offline, or the live map did not come up: an own-drawn sketch, labeled, with one tap to try again
      var example = function (line, again) {
        ex.textContent = ''; shown.textContent = ''; shown.hidden = true;
        var pic = svg('svg', { viewBox: '0 0 320 96', role: 'img', 'aria-label': 'Route sketch' });
        add(pic, svg('path', { d: 'M28 70 C 96 6, 214 96, 292 26', fill: 'none', stroke: 'currentColor', 'stroke-width': '3', 'stroke-linecap': 'round', 'stroke-dasharray': '2 9' }),
          svg('circle', { cx: '28', cy: '70', r: '7', fill: 'currentColor' }), svg('circle', { cx: '292', cy: '26', r: '7', fill: 'none', stroke: 'currentColor', 'stroke-width': '3' }));
        var rt = tap('button', 'mc-2', 'textpage_map_retry', ['Try the Live Map Again']); rt.addEventListener('click', again);
        add(ex, el('p', 'mc-tag', 'Typical example'), pic, el('p', 'mc-n', line), rt); ex.hidden = false; au(mHalo, 'done');
      };
      var frame = function (q, name, line) {
        var again = function () { frame(q, name, line); };
        mHalo.hidden = false; ex.hidden = true;
        if (navigator.onLine === false) { example(line, again); return; }
        shown.textContent = ''; var f = document.createElement('iframe'); var up = false;
        f.addEventListener('load', function () { up = true; au(mHalo, 'done'); });
        f.src = 'https://maps.google.com/maps?output=embed&' + q; f.title = name; f.loading = 'lazy'; f.referrerPolicy = 'no-referrer'; f.allow = 'fullscreen';
        shown.appendChild(f); shown.hidden = false; au(mHalo, 'work');
        setTimeout(function () { if (!up && f.parentNode === shown) example(line, again); }, 9000);
      };
      var dirs = function (a, z) { return 'https://www.google.com/maps/dir/?api=1&origin=' + u(a) + '&destination=' + u(z); };
      add(mc, el('h2', '', 'Live Call Map'));
      if (from && to) {
        var ml0 = miles ? miles + (/mi/i.test(miles) ? '' : ' miles') : '';
        add(mc, el('p', 'mc-r', from + ' \u2192 ' + to), ml0 ? el('p', 'mc-n', ml0) : null);
        var sm = tap('button', 'mc-go', 'textpage_show_map', ['Show the Route on ', gm()]);
        sm.addEventListener('click', function () { frame('saddr=' + u(from) + '&daddr=' + u(to), 'Route map', from + ' to ' + to + (ml0 ? ' \u00b7 ' + ml0 : '') + '. The live map did not load.'); sm.hidden = true; });
        var dr = tap('a', 'mc-2', 'textpage_open_directions', ['Get Directions']); dr.href = dirs(from, to);
        add(mc, sm, shown, ex, dr);
      } else {
        var mf = el('form', 'mc-f'); mf.noValidate = true;
        var ml = el('label', '', 'Your business address, city or ZIP'); var mi = el('input'); mi.type = 'text'; mi.maxLength = 120; mi.autocomplete = 'street-address'; ml.appendChild(mi);
        var mb = tap('button', 'mc-go', 'textpage_check_address', ['Check My Address on ', gm()]); mb.type = 'submit';
        var mm = el('p', 'mc-n'); mm.setAttribute('aria-live', 'polite');
        var hub = el('div', 'mc-hubs'); hub.hidden = true;
        mf.addEventListener('submit', function (ev) {
          ev.preventDefault(); var a = mi.value.trim(); if (a.length < 3) { mm.textContent = 'Type an address, city or ZIP.'; mi.focus(); return; }
          mm.textContent = ''; frame('q=' + u(a), 'Map of the address you typed', 'A shop about 15 miles and 21 minutes from a caller. The live map did not load.'); hub.textContent = '';
          hub.appendChild(el('p', 'mc-n', 'Tap a hub for live miles and drive time:'));
          (TRIP ? ['Milwaukee Mitchell Airport', 'O\u2019Hare Airport', 'Sky Harbor Airport'] : ['West Bend, WI', 'Waukesha, WI', 'Milwaukee, WI', 'Fond du Lac, WI']).forEach(function (h) { var x = tap('a', 'mc-2', 'textpage_hub', [h.replace(', WI', '')]); x.href = dirs(a, h); hub.appendChild(x); });
          hub.hidden = false;
        });
        add(mf, ml, mb, mm); add(mc, mf, shown, ex, hub);
      }
      var att = el('p', 'mc-att'); add(att, document.createTextNode('Map and directions by '), gm(), document.createTextNode('.')); mc.appendChild(att);
      // checks the agent ran while the call was live; nothing shows when there were none
      if (code && !/^PREVIEW/.test(code)) setTimeout(function () {
        fetch('https://aivoiceagency.ai/live-checks?c=' + u(code)).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
          var L = ((j && j.checks) || []).slice(0, 6); if (!L.length) return;
          var ul2 = el('ul', 'mc-l');
          L.forEach(function (c) {
            var t = [c.to || c.hub ? [c.from, c.to || c.hub].filter(Boolean).join(' \u2192 ') : c.from];
            if (c.miles) t.push(c.miles + ' miles'); if (c.minutes) t.push(c.minutes + ' min' + (c.traffic ? ' in live traffic' : '')); if (c.weather) t.push(c.weather);
            var line = plain(t.filter(Boolean).join(' \u00b7 ')); if (!bad(line)) ul2.appendChild(el('li', '', line));
          });
          if (ul2.firstChild) { mc.insertBefore(ul2, att); mc.insertBefore(el('h3', 'mc-h3', 'Live Google Checks Run During This Call'), ul2); }
        }).catch(function () {});
      }, 1200);
    } catch (e) { mc.hidden = true; }
    g2.appendChild(mc);
    var tFacts = TRIP ? [['Rate quoted', given(R['Trip total'])], ['Vehicle', given(R.Vehicle)], ['Passengers', given(R.Passengers)], ['Bags', given(R.Bags)], ['When', given(R.When)], ['Date', given(R.Date)], ['Time', given(R.Time)], ['Flight', given(R.Flight)]].filter(function (x) { return x[1]; }) : [];
    if (tFacts.length) {
      var tc = el('div', 'card trip'); tc.appendChild(el('h2', '', 'Your Trip Details'));
      var dl = el('dl', 'facts'); tFacts.forEach(function (x) { var d = el('div'); add(d, el('dt', '', x[0]), el('dd', '', x[1])); dl.appendChild(d); }); tc.appendChild(dl);
      if (given(R['Trip total'])) tc.appendChild(el('p', 'fine', 'Quoted from our demo fleet rate sheet. Set up for your company, it quotes strictly from your approved rate sheet.'));
      g2.appendChild(tc); g2.className = 'g2 two';
    }
    w2.appendChild(g2); s2.appendChild(w2);

    // Your 3-Move Setup Game Plan · real rows only
    var s3 = el('section', 's s3'); var w3 = el('div', 'w');
    if (moves.length) {
      w3.appendChild(el('h2', '', 'Your ' + (moves.length === 3 ? '3-Move ' : '') + 'Setup Game Plan'));
      var mo = el('ol', 'moves'); moves.forEach(function (m, i) { var li = el('li', 'move'); add(li, el('span', 'k', 'Move ' + (i + 1)), el('h3', '', m[0]), el('p', '', m[1])); mo.appendChild(li); });
      w3.appendChild(mo);
    }
    // the setup checklist, by email, when the visitor asks for it
    var lead = el('div', 'lead'); lead.id = 'p12-cl'; lead.hidden = true;
    lead.appendChild(el('p', '', 'Want your setup checklist before our call? Tell us where to send it.'));
    var form = el('form'); form.noValidate = true;
    var mk = function (label, name, type, ac) { var l = el('label', '', label); var i = el('input'); i.name = name; i.type = type; i.autocomplete = ac; i.maxLength = 120; if (type === 'email') i.inputMode = 'email'; l.appendChild(i); return l; };
    var lc = mk('Company Name', 'company', 'text', 'organization'); var le = mk('Best Email', 'email', 'email', 'email');
    var go = el('button', 'go', 'Send My Checklist'); go.type = 'submit'; go.setAttribute('data-event', 'checklist_submit_textpage');
    var msg = el('p', 'msg'); msg.setAttribute('aria-live', 'polite');
    add(form, lc, le, go, msg); lead.appendChild(form); lead.appendChild(el('p', 'opt', 'Optional. It only goes to our setup team.'));
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var co = lc.lastChild.value.replace(/\s+/g, ' ').trim(); var em = le.lastChild.value.trim();
      if (!co) { msg.className = 'msg bad'; msg.textContent = 'Add your company name.'; lc.lastChild.focus(); return; }
      if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,24}$/i.test(em)) { msg.className = 'msg bad'; msg.textContent = 'Add an email like name@company.com.'; le.lastChild.focus(); return; }
      go.disabled = true; msg.className = 'msg'; msg.textContent = 'Sending...';
      var done = function (ok) { go.disabled = false; msg.className = ok ? 'msg ok' : 'msg bad'; msg.textContent = ok ? 'Got it. Your setup checklist is on its way to your inbox.' : 'That did not go through. Please try again.'; if (ok) form.reset(); };
      try {
        fetch(API + '/api/portal-lead', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ step: 'checklist', brand: brand, code: code, company: co, email: em }) })
          .then(function (r) { return r.json().catch(function () { return { ok: r.ok }; }); }).then(function (j) { done(!!(j && j.ok)); }, function () {
            // The page can run in a sandbox where a cross-site answer cannot be read. Send it as a plain post instead.
            fetch((API || 'https://' + host) + '/api/portal-lead', { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ step: 'checklist', brand: brand, code: code, company: co, email: em }) })
              .then(function () { done(true); }, function () { done(false); });
          });
      } catch (e) { done(false); }
    });
    var cb = pill('Get Your Setup Checklist', 'p12-cl', 'unfold_textpage_checklist'); toggle(cb, lead);
    var acc2 = el('div', 'acc'); add(acc2, cb, lead); w3.appendChild(acc2); s3.appendChild(w3);

    // one button, then the offer line
    var s4 = el('section', 's s4'); var w4 = el('div', 'w'); var close = el('div', 'card close');
    var cta = el('a', 'cta', 'Book Your Discovery Call'); cta.href = bookUrl; cta.setAttribute('data-event', 'book_click_textpage');
    var terms = el('p', 'terms'); add(terms, el('b', '', '$497/month + talk time'), document.createTextNode(' \u00b7 100% Done-For-You \u00b7 Month to month \u00b7 Keep your existing phone number \u00b7 One-time setup scoped on your call \u00b7 System Dashboard included \u00b7 Custom company & department dashboards available'));
    add(close, cta, terms);
    w4.appendChild(close); s4.appendChild(w4);

    var foot = el('footer', 'foot'); var nav = el('nav'); nav.setAttribute('aria-label', 'Our three brands');
    [['aivoiceagency.ai', 'https://aivoiceagency.ai/'], ['aichauffeur.ai', 'https://aichauffeur.ai/'], ['ai100x.ai', 'https://ai100x.ai/']].forEach(function (x) { var a = el('a', '', x[0]); a.href = x[1]; nav.appendChild(a); });
    var tm = el('p'); add(tm, gm(), document.createTextNode('\u2122 is a trademark of Google LLC.'));
    var fw = el('div', 'w'); add(fw, el('b', '', 'One team, three brands'), nav, tm); foot.appendChild(fw);

    var main = el('main'); add(main, s1, s2, s3, s4);
    add(root, bar, main, foot);

    // ---------- swap: stop the first draft's audio, take it off the page, show the new page ----------
    $$('audio,video').forEach(function (m) { try { m.pause(); m.removeAttribute('controls'); } catch (e) {} });
    Array.prototype.slice.call(document.body.children).forEach(function (n) { if (!/^(SCRIPT|STYLE|LINK)$/.test(n.tagName)) n.parentNode.removeChild(n); });
    var glow = document.body.classList.contains('glow-ready');
    document.body.removeAttribute('style'); document.body.className = glow ? 'p12-on glow-ready' : 'p12-on'; document.body.setAttribute('data-brand', brand);
    document.body.insertBefore(root, document.body.firstChild);
    if (aud) paint();

    // the soft-light kit: loaded after the page is up, from the same place this file came from, and only once
    var KIT = ME.indexOf('/portal-2027/') > 0 ? ME.slice(0, ME.indexOf('/portal-2027/')) : B.home + 'assets';
    var kit = function () {
      try {
        if (!$('link[href*="aurora-2027.css"]')) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = KIT + '/css/aurora-2027.css?v=' + CORE.V; document.head.appendChild(l); }
        if (!window.auState && !$('script[src*="aurora-governor.js"]')) { var s = document.createElement('script'); s.src = KIT + '/js/aurora-governor.js?v=' + CORE.V; s.async = true; document.head.appendChild(s); }
      } catch (e) {}
    };
    if (document.readyState === 'complete') kit(); else window.addEventListener('load', kit);
  } catch (err) {
    document.body.classList.add('p12-off');
  }
  // words law (Dec 18 2026): any older rate-sheet line still in the page reads the approved words
  try {
    var NEW_RS = 'Quoted from our demo fleet rate sheet. Set up for your company, it quotes strictly from your approved rate sheet.';
    var tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null), tn, fix = [];
    while ((tn = tw.nextNode())) { if (/\bsample (rate sheet|call)\b|sample rate sheet/i.test(tn.nodeValue) && !/^(SCRIPT|STYLE)$/.test(tn.parentNode.nodeName)) fix.push(tn); }
    fix.forEach(function (n) {
      n.nodeValue = /rate sheet/i.test(n.nodeValue)
        ? n.nodeValue.replace(/This quote used a sample rate sheet\.?\s*(Set up for your company, it quotes your rates\.?)?/i, NEW_RS).replace(/\bsample rate sheet\b/ig, 'demo fleet rate sheet')
        : n.nodeValue.replace(/\bsample call\b/ig, 'recorded call');
    });
  } catch (e) {}
})();
