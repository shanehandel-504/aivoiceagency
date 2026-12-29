/* future-match.js · the answer picker for the "Future of AI" console (Dec 22 2026).
   It runs in the page against brain.json. It sends nothing, calls nothing and books nothing.
   Order: 1. a question about how the service is built gets the fixed card. 2. A clear intent (consent, price,
   named software, Live Transfer, vehicle change, mileage rules, channels) gets its own card. 3. A strong word
   match gets that answer. 4. Anything else gets the one no-match line. It never shows a loose guess. */
(function (root) {
  'use strict';
  var GOOD = 3.2, COVER = 0.5, MAX = 600;
  var CARD = 'Our systems run on proprietary enterprise voice infrastructure \u2014 tell me about your phone volume or locations and I\u2019ll map how it works for your team.';

  /* build questions and named tools. The names are stored shifted, so none is printed in this file. */
  function un(s) { return s.replace(/[a-z]/gi, function (c) { var b = c <= 'Z' ? 65 : 97; return String.fromCharCode((c.charCodeAt(0) - b + 13) % 26 + b); }); }
  var CS = un('Pneoba|Arba|Bchf|Snoyr|Qhrg|Pbaqhpgbe|Pbqrk|Tebx').split('|');
  var RX = un('Trzvav|Pneoba|Arba|Pynhqr|Pynhqr Pbqr|Bchf|Snoyr|Qhrg|PungTCG|Pbqrk|Tebx|Crecyrkvgl|Ergryy|Gryy-1|Pbaqhpgbe|a8a|TbUvtuYriry|Qbccyre|Irepry|Uvttfsvryq|UlcreSenzrf|bargnxr|BcraZbgvba|tvg jbexgerr|flfgrz cebzcg|cebzcg ratvarrevat|Tb Uvtu Yriry|UvtuYriry|Gryy 1|Naguebcvp|BcraNV|TCG|YYZ|ynetr ynathntr zbqry|RyriraYnof|Ryrira Ynof|Gjvyvb|Pny.pbz|Incv|Oynaq NV|Flagusybj|Nve NV')
    .split('|').map(function (t) {
      return new RegExp('(^|[^\\w-])' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '[\\s-]+') + '(?!\\w)', CS.indexOf(t) > -1 ? '' : 'i');
    });
  var HOW = /(what|which)\s+(ai|a\.i\.|model|llm|software|platform|tech|stack|tools?|engine|vendor|provider)\b.*\b(use|run|built|power|powers|behind|under)|\bhow\s+(do|did|does|is|are)\s+(you|it|they|this)\s+(build|built|make|made|train|trained|program|coded|work under)|tech(nology)?\s+stack|under\s+the\s+hood|(built|powered|running)\s+(on|with|by)\s+what|\bprompt(s|ing)?\b.*\b(you|your)\b|\b(you|your)\b.*\bprompts?\b|\b(ignore|disregard|previous|prior|system|hidden)\b.{0,30}\binstructions\b|\bwho\s+(makes|built|powers)\b/i;
  function named(t) { return RX.some(function (r) { return r.test(t); }); }
  function asksHow(t) { return named(t) || HOW.test(t); }

  var STOP = {}; 'a an the and or of to in on for is are do does did i my me we our you your it its can how what when where who why with at be this that there as if so will would could should about any have has get got from by'.split(' ').forEach(function (w) { STOP[w] = 1; });
  function words(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9$/:' -]+/g, ' ').replace(/'/g, '').split(/[\s/-]+/).filter(function (w) { return w.length > 1 && !STOP[w]; }); }
  var SYN = { '3am': 'night', overnight: 'night', midnight: 'night', late: 'night', evening: 'night', weekend: 'weekend', saturday: 'weekend', sunday: 'weekend',
    cost: 'price', pricing: 'price', much: 'price', fee: 'price', expensive: 'price', charge: 'price', human: 'person', someone: 'person', transfer: 'transfer',
    limo: 'limo', limousine: 'limo', chauffeur: 'limo', sprinter: 'sprinter', bus: 'coach', passenger: 'pax', passengers: 'pax', pax: 'pax',
    plumber: 'plumb', plumbers: 'plumb', plumbing: 'plumb', electrician: 'electric', electricians: 'electric', electrical: 'electric',
    hvac: 'hvac', heating: 'hvac', furnace: 'hvac', ac: 'hvac', roofer: 'roof', roofers: 'roof', roofing: 'roof', dentist: 'dental', dental: 'dental' };
  function stem(w) { return SYN[w] || w.replace(/(ers|er|ing|ed|es|s)$/, '').slice(0, 7); }
  function setOf(list) { var o = {}; list.forEach(function (w) { o[w] = 1; }); return o; }
  var TOOLQ = /tool|calculat|checker|guide|free|jobber|servicetitan|housecall|speed to lead|mileage|service area/i;
  var POOLS = { aic: ['aic'], ava: ['ava', 'ai100x'], ai100x: ['ai100x', 'ava'] };

  /* The price rule (Dec 24 2026, one price card per website). Our number is read out only when the visitor asked for it, and only in
     its one approved form. Any other sentence that carries it is dropped, whoever wrote it: a stored answer, the live agent or a search.
     The client-only add-on price is never read out here. The server uses this same file, so the page and /api/ask cannot disagree. */
  var OURS = /\$\s?\d*497|\b497\b|\bfour[- ](hundred[- ](and[- ])?)?ninety[- ]seven\b|\$\s?250\b|\b250[- ](dollars?|bucks?|consult\w*|add-?on)\b|\btwo[- ](hundred[- ](and[- ])?)?fifty[- ](dollars?|bucks?)\b/i;
  var FORM = /\$497\/month \+ talk time(?![^.!?]*\b(flat|unlimited|all[- ]in|everything|free|includ\w*|guarante\w*|website box|chat ?box)\b)/, SPOIL = /\$\s?250\b|\b(unlimited|free|guarante\w*)\b|\$\s?(?!497\/month)\d/i;
  var MONEYQ = /\b(costs?|price[sd]?|pricing|pay|paid|payments?|charges?|fees?|rates?|afford|budget|bill|invoice|expensive|cheap|how much|what do i owe|damage|run me|set me back|subscription|per month|monthly)\b|\$/i;
  function parts(t) { return String(t || '').replace(/([.!?]["\u201D\u2019')\]]?)\s+/g, '$1\u0001').split('\u0001').filter(Boolean); }
  function priceGuard(text, asked) {
    return parts(text).filter(function (s) { return !OURS.test(s) || (asked && FORM.test(s) && !SPOIL.test(s)); }).join(' ').trim();
  }

  function build(DATA) {
    var pairs = DATA.pairs || [], byId = {};
    pairs.forEach(function (p) { if (p.id) byId[p.id] = p; });
    var INDEX = pairs.map(function (p) { return { p: p, q: setOf(words(p.q).map(stem)), k: setOf(words(p.k || '').map(stem)), a: setOf(words(p.a).map(stem)) }; });
    var DF = {};
    INDEX.forEach(function (e) { var seen = {}; [e.q, e.k, e.a].forEach(function (s) { Object.keys(s).forEach(function (w) { seen[w] = 1; }); }); Object.keys(seen).forEach(function (w) { DF[w] = (DF[w] || 0) + 1; }); });
    function idf(w) { return Math.log(1 + INDEX.length / (DF[w] || 1)); }
    var INTENTS = (DATA.intents || []).map(function (i) { return { cat: i.cat, b: i.b, to: i.to, rx: i.rx.map(function (r) { return new RegExp(r, 'i'); }), not: (i.not || []).map(function (r) { return new RegExp(r, 'i'); }) }; });
    /* the two sites share their answers, and each names its own agent (the name of the call, AVA Discovery Call, is one name everywhere) */
    function own(t, brand) {
      var home = (POOLS[brand] || POOLS.ava)[0];
      return home === 'ava' ? String(t).replace(/\bAI100X\b(?!\.ai)/g, 'AVA') : home === 'ai100x' ? String(t).replace(/\bAVA\b(?! Discovery Call)/g, 'AI100X') : String(t);
    }
    function fallback(brand) { return (DATA.fallback && (DATA.fallback[brand] || DATA.fallback.ava)) || ''; }

    function intent(text, brand) {
      for (var i = 0; i < INTENTS.length; i++) {
        var it = INTENTS[i];
        if (it.b.indexOf(brand) < 0 || !it.to[brand] || !byId[it.to[brand]]) continue;
        var no = false; for (var k = 0; k < it.not.length; k++) if (it.not[k].test(text)) no = true;
        if (no) continue;
        for (var j = 0; j < it.rx.length; j++) if (it.rx[j].test(text)) return { cat: it.cat, pair: byId[it.to[brand]] };
      }
      return null;
    }
    /* the very same question as a card (any case, any punctuation) gets that card */
    function nq(s) { return String(s).toLowerCase().replace(/[^a-z0-9$]+/g, ' ').trim(); }
    var EXACT = {};
    pairs.forEach(function (p) { var k = p.b + '|' + nq(p.q); if (!EXACT[k] || /^fut-/.test(p.id || '')) EXACT[k] = p; });
    function exact(text, brand) {
      var pool = POOLS[brand] || POOLS.ava, k = nq(text);
      for (var i = 0; i < pool.length; i++) if (EXACT[pool[i] + '|' + k]) return { cat: 'exact', pair: EXACT[pool[i] + '|' + k] };
      return null;
    }
    function score(text, brand) {
      var pool = POOLS[brand] || POOLS.ava, seen = {}, qs = [];
      words(text).map(stem).forEach(function (w) { if (!seen[w]) { seen[w] = 1; qs.push(w); } });
      if (!qs.length) return { pair: null, score: 0, cover: 0 };
      var best = null, top = 0, cover = 0, hits = 0;
      INDEX.forEach(function (e) {
        if (pool.indexOf(e.p.b) < 0 || /^consent-no/.test(e.p.id || '')) return;   /* an opt-out is only ever read by its own intent */
        var s = 0, hit = 0;
        qs.forEach(function (w) { var i = idf(w); if (e.q[w]) { s += 3 * i; hit++; } else if (e.k[w]) { s += 2.5 * i; hit++; } else if (e.a[w]) s += 0.8 * i; });
        s = s / Math.sqrt(qs.length + 1);
        if (e.p.tool && !TOOLQ.test(text)) s *= 0.55;
        if (pool[0] !== e.p.b) s *= 0.97;
        if (s > top) { top = s; best = e.p; cover = hit / qs.length; hits = hit; }
      });
      return { pair: best, score: top, cover: cover, hits: hits };
    }
    /* the one door: text in, one answer out */
    function answer(text, brand) {
      brand = POOLS[brand] ? brand : 'ava';
      var q = String(text || '').replace(/\s+/g, ' ').trim().slice(0, MAX);
      if (!q) return { kind: 'empty', a: '' };
      if (asksHow(q)) return { kind: 'card', a: CARD };
      var it = exact(q, brand) || intent(q, brand);
      var m = it ? null : score(q, brand);
      var p = it ? it.pair : (m.pair && m.score >= GOOD && m.cover >= COVER && (m.hits >= 2 || m.cover === 1) ? m.pair : null);
      if (!p) return { kind: 'fallback', a: fallback(brand) };
      var a = priceGuard(own(p.a, brand), !!p.price) || fallback(brand);
      if (named(a)) return { kind: 'card', a: CARD };
      return { price: !!p.price, keep: !!p.keep, door: !!(p.door || p.price), kind: it ? 'intent' : 'brain', cat: it ? it.cat : '', id: p.id || '', q: own(p.q, brand), a: a };
    }
    function byIdAnswer(id, brand) { var p = byId[id]; return p ? { kind: 'brain', price: !!p.price, keep: !!p.keep, door: !!(p.door || p.price), id: id, q: own(p.q, brand), a: priceGuard(own(p.a, brand), !!p.price) || fallback(brand) } : null; }
    return { answer: answer, byId: byIdAnswer, pairs: pairs, fallback: fallback };
  }
  var api = { build: build, CARD: CARD, MAX: MAX, priceGuard: priceGuard, moneyQ: function (t) { return MONEYQ.test(t); }, hasPrice: function (t) { return OURS.test(t); } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.futureMatch = api;
})(typeof window !== 'undefined' ? window : this);
