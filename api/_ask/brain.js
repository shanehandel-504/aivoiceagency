// brain.js · the compiled Ask Box brain shared by aivoiceagency.ai, ai100x.ai and aichauffeur.ai.
// It reads assets/data/site-brain-2027.json (200 pairs, built by tools/compile-site-brain-200.mjs) and
// falls back to assets/ask-brain.json (built by scripts/build-ask-brain.js) if that file is missing.
// Brand rule: aichauffeur.ai only ever answers from AI Chauffeur pairs; aivoiceagency.ai and ai100x.ai
// answer from the AVA and AI100X pairs. One brand never fills the other's gap.
'use strict';
let LIVE;
try { LIVE = require('../../assets/data/site-brain-2027.json'); if (!LIVE.pairs || !LIVE.pairs.length) throw new Error('empty'); }
catch (e) { LIVE = require('../../assets/ask-brain.json'); }
// The repaired set for the white Ask band (Dec 22 2026). Band requests read it; every other Ask box keeps the live set
// until REPAIRS_LIVE is set in api/ask.js on Shane's GO.
let BAND; try { BAND = require('./brain-band.json'); if (!BAND.pairs || !BAND.pairs.length) throw new Error('empty'); } catch (e) { BAND = LIVE; }

const STOP = new Set('a an the and or of to in on for is are do does did i my me we our you your it its can how what when where who why with at be this that there as if so will would could should about any have has get got from by'.split(' '));
const words = s => String(s || '').toLowerCase().replace(/[^a-z0-9$/:' -]+/g, ' ').replace(/'/g, '').split(/[\s/-]+/).filter(w => w.length > 1 && !STOP.has(w));
const SYN = { '3am': 'night', overnight: 'night', midnight: 'night', late: 'night', evening: 'night', weekend: 'weekend', saturday: 'weekend', sunday: 'weekend',
  cost: 'price', pricing: 'price', much: 'price', fee: 'price', expensive: 'price', charge: 'price', human: 'person', someone: 'person', transfer: 'transfer',
  limo: 'limo', limousine: 'limo', chauffeur: 'limo', sprinter: 'sprinter', bus: 'coach', passenger: 'pax', passengers: 'pax', pax: 'pax',
  plumber: 'plumb', plumbers: 'plumb', plumbing: 'plumb', electrician: 'electric', electricians: 'electric', electrical: 'electric',
  hvac: 'hvac', heating: 'hvac', furnace: 'hvac', ac: 'hvac', roofer: 'roof', roofers: 'roof', roofing: 'roof', dentist: 'dental', dental: 'dental' };
const stem = w => SYN[w] || w.replace(/(ers|er|ing|ed|es|s)$/, '').slice(0, 7);

const TOOLQ = /tool|calculat|checker|guide|free|jobber|servicetitan|housecall|speed to lead|mileage|service area/i;
const POOLS = { aic: ['aic'], ava: ['ava', 'ai100x'], ai100x: ['ai100x', 'ava'] };
// Each site speaks as its own agent: a shared pair may answer on the other site, but never prints the other brand's name
const own = (t, brand) => {
  const home = (POOLS[brand] || POOLS.ava)[0];
  return home === 'ava' ? String(t).replace(/\bAI100X\b(?!\.ai)/g, 'AVA') : home === 'ai100x' ? String(t).replace(/\bAVA\b(?! Discovery Call)/g, 'AI100X') : t;
};

function build(DATA) {
const INDEX = DATA.pairs.map(p => ({
  p,
  q: new Set(words(p.q).map(stem)),
  k: new Set(words(p.k || '').map(stem)),
  a: new Set(words(p.a).map(stem))
}));
// rarer words count more (simple idf over the whole brain)
const DF = {};
INDEX.forEach(e => new Set([...e.q, ...e.k, ...e.a]).forEach(w => { DF[w] = (DF[w] || 0) + 1; }));
const idf = w => Math.log(1 + INDEX.length / (DF[w] || 1));

// Intents (Dec 22 2026): explicit question types checked before any scoring. Only the repaired set carries them.
const BYID = {}; DATA.pairs.forEach(p => { if (p.id) BYID[p.id] = p; });
const INTENTS = (DATA.intents || []).map(i => ({ cat: i.cat, b: i.b, to: i.to, rx: i.rx.map(r => new RegExp(r, 'i')), not: (i.not || []).map(r => new RegExp(r, 'i')) }));
function intent(text, brand) {
  for (const it of INTENTS) {
    if (!it.b.includes(brand) || !BYID[it.to[brand]]) continue;
    if (it.not.some(r => r.test(text))) continue;
    if (it.rx.some(r => r.test(text))) return { cat: it.cat, pair: BYID[it.to[brand]] };
  }
  return null;
}

// the very same question as a card (any case, any punctuation) gets that card
const nq = s => String(s).toLowerCase().replace(/[^a-z0-9$]+/g, ' ').trim();
const EXACT = {};
DATA.pairs.forEach(p => { const k = p.b + '|' + nq(p.q); if (!EXACT[k] || /^fut-/.test(p.id || '')) EXACT[k] = p; });
function exact(text, pool) {
  const k = nq(text);
  for (const b of pool) if (EXACT[b + '|' + k]) return { cat: 'exact', pair: EXACT[b + '|' + k] };
  return null;
}

function match(text, brand) {
  const pool = POOLS[brand] || POOLS.ava;
  const it = exact(String(text || ''), pool) || intent(String(text || ''), POOLS[brand] ? brand : 'ava');
  if (it) return { pair: Object.assign({}, it.pair, { q: own(it.pair.q, brand), a: own(it.pair.a, brand) }), score: 99, cover: 1, intent: it.cat };
  const qs = [...new Set(words(text).map(stem))];
  if (!qs.length) return { pair: null, score: 0, cover: 0 };
  let best = null, top = 0, cover = 0, hits = 0;
  for (const e of INDEX) {
    if (!pool.includes(e.p.b) || /^consent-no/.test(e.p.id || '')) continue;   // an opt-out is only ever read by its own intent, never by loose word score
    let s = 0, hit = 0;
    for (const w of qs) {
      const i = idf(w);
      if (e.q.has(w)) { s += 3 * i; hit++; } else if (e.k.has(w)) { s += 2.5 * i; hit++; } else if (e.a.has(w)) s += 0.8 * i;
    }
    s = s / Math.sqrt(qs.length + 1);
    if (e.p.tool && !TOOLQ.test(text)) s *= 0.55; // a free-tool card only when they ask about tools
    if (pool[0] !== e.p.b) s *= 0.97; // the page's own brand first on a tie
    if (s > top) { top = s; best = e.p; cover = hit / qs.length; hits = hit; }
  }
  return { pair: best && Object.assign({}, best, { q: own(best.q, brand), a: own(best.a, brand) }), score: top, cover, hits };
}

// a few brand facts to brief a grounded answer (never more than the brain says)
function facts(brand) {
  const pool = POOLS[brand] || POOLS.ava;
  return DATA.pairs.filter(p => pool.includes(p.b) && p.core).slice(0, 8).map(p => '- ' + own(p.q + ' ' + p.a, brand)).join('\n');
}
  // a stored answer by its id, only for the page's own brands: this is how an earlier card is read back from here, never from the browser
  const byId = (id, brand) => { const p = BYID[String(id || '')]; return p && (POOLS[brand] || POOLS.ava).includes(p.b) ? { id: p.id, q: own(p.q, brand), a: own(p.a, brand) } : null; };
  const fallback = brand => (DATA.fallback && (DATA.fallback[brand] || DATA.fallback.ava)) || '';
  return { match, facts, fallback, byId, size: DATA.pairs.length, version: DATA.v };
}

const live = build(LIVE);
const band = build(BAND);
module.exports = { match: live.match, facts: live.facts, size: live.size, version: live.version, live, band };
