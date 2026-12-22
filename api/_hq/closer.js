// api/_hq/closer.js · AVA HQ "Prospect Avatar Brain & Closer" (Shane, Dec 17 2026 7 PM brief, v1.2). Plain Node, no packages.
// Served only through /api/hq (api/_hq/index.js), so the project keeps its function count. Never sends, calls, posts or charges.
//
// Store: a PRIVATE Vercel Blob store ("ava-closer-notes"), token in the hosting env as BLOB_READ_WRITE_TOKEN. One JSON file per
// prospect at closer/<slug>.json: { slug, notes, lines, setup, unlock, checkout, updated }. The raw notes never leave the server:
//   owner (passcode token):  list · get · save · deals (the warm deals, read from the private lookup store)
//   public room:             room  -> { unlock, setup?, checkout?, brain:true|false, call? }   (no notes, no lines)
//                            ask   -> one or two cleaned lines that answer the question, or { hit:false }
// "lines" are the notes cleaned into short plain sentences: no phone numbers, emails, links, vendor names, founder last name,
// hours labels, banned words or off-sheet prices. Only lines ever reach a prospect, and only the ones that answer their question.
// Call follow-on (?c=<code>): the room reads the caller's own post-call page (/your-call/<code> or the AI Chauffeur trip page)
// server-side and returns first name + what they needed + what AVA did, with every long number masked.
'use strict';

const BLACKBOX = require('../_ask/blackbox.js');

const API = 'https://vercel.com/api/blob/';
const SEED = ['roger', 'kewaskum-vet', 'sunburst', 'landjet', 'pinnacle', 'max-limousine'];
const cache = new Map(); // slug -> { t, v } (public reads, 30 s)

function token() { const t = String(process.env.BLOB_READ_WRITE_TOKEN || '').trim(); return /^vercel_blob_rw_[A-Za-z0-9]+_/.test(t) ? t : ''; }
function storeId(t) { return t.split('_')[3] || ''; }
function cleanSlug(raw) { const s = String(raw == null ? '' : raw).toLowerCase().trim(); return /^[a-z0-9][a-z0-9-]{1,59}$/.test(s) ? s : null; }
function ctl(ms) { const c = new AbortController(); const t = setTimeout(() => c.abort(), ms); return { signal: c.signal, done: () => clearTimeout(t) }; }

async function blobGet(f, path) {
  const t = token(); if (!t) return undefined;
  const c = ctl(4000);
  try {
    const r = await f('https://' + storeId(t) + '.private.blob.vercel-storage.com/' + path + '?cache=0', { headers: { authorization: 'Bearer ' + t }, signal: c.signal });
    if (r.status === 404) return null;
    if (!r.ok) return undefined;
    return await r.json();
  } catch (e) { return undefined; } finally { c.done(); }
}
async function blobPut(f, path, obj) {
  const t = token(); if (!t) return false;
  const c = ctl(6000);
  try {
    const r = await f(API + '?' + new URLSearchParams({ pathname: path }).toString(), {
      method: 'PUT', body: JSON.stringify(obj), signal: c.signal,
      headers: { authorization: 'Bearer ' + t, 'x-api-version': '13', 'x-vercel-blob-store-id': storeId(t), 'x-vercel-blob-access': 'private',
        'x-content-type': 'application/json', 'x-add-random-suffix': '0', 'x-allow-overwrite': '1', 'x-cache-control-max-age': '60' }
    });
    return r.ok;
  } catch (e) { return false; } finally { c.done(); }
}

// ---- notes -> plain lines -----------------------------------------------------------------------------------
const BANNED = /\b(guarantee[ds]?|unlimited|locked in|free (minutes|trial)|wallet|deposit|per[- ]minute|cents?\b|whisper|warm transfer|live handoff|handoff|ai receptionist|sounds human|speed[- ]to[- ]lead|appointment cent(er|re)s?|api)\b/i;
const HOURS = /\b1\s*(:00)?\s*(pm|p\.m\.)?\s*[-–—to]+\s*7\s*(:00)?\s*(pm|p\.m\.)|\b1\s*[-–]\s*7\s*pm\b/i;
const MONEY = /\$\s?\d[\d,]*(\.\d+)?/g;
const FILLER = /\b(um+|uh+|you know|kinda|sorta|basically|literally|i mean)\b,?\s*/gi;
function lineOk(s) {
  if (s.length < 12 || s.split(' ').length < 3 || s.indexOf('\u00a7') >= 0) return false;
  if (BLACKBOX.named(s) || BANNED.test(s) || HOURS.test(s) || /handel/i.test(s)) return false;
  const money = s.match(MONEY) || [];
  if (money.some(m => !/^\$\s?(497|250)$/.test(m.replace(/,/g, '')))) return false; // only the two printed prices
  return true;
}
function shorten(s) {
  const w = s.split(' ');
  if (w.length <= 22) return s;
  const cut = w.slice(0, 22).join(' ');
  const c = cut.lastIndexOf(',');
  return (c > 40 ? cut.slice(0, c) : cut).replace(/[,;:\s]+$/, '') + '.';
}
function linesOf(notes) {
  const t = String(notes || '').replace(/\r/g, '')
    .replace(/https?:\/\/\S+|www\.\S+/gi, ' \u00a7 ')
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, ' \u00a7 ')
    .replace(/(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g, ' \u00a7 ')
    .replace(/\b\d{1,2}:\d{2}(:\d{2})?\b/g, ' ');
  const out = [];
  t.split(/\n+/).forEach(par => {
    const p = par.replace(/^\s*([-*•>#]+|\d+[.)])\s*/, '').replace(/^\s*(shane|me|them|him|her|prospect|owner|q|a)\s*:\s*/i, '');
    (p.match(/[^.!?]+[.!?]*/g) || []).forEach(raw => {
      let s = raw.replace(FILLER, '').replace(/\bgonna\b/gi, 'going to').replace(/\bwanna\b/gi, 'want to').replace(/\s+/g, ' ').trim();
      s = s.replace(/^(and|but|so|ok|okay|also|plus)\b[,\s]*/i, '').trim();
      if (!s) return;
      s = s.charAt(0).toUpperCase() + s.slice(1);
      if (!/[.!?]$/.test(s)) s += '.';
      s = shorten(BLACKBOX.guard(s));
      if (lineOk(s) && out.indexOf(s) < 0) out.push(s);
    });
  });
  return out.slice(0, 60);
}

// ---- matching a question to lines ---------------------------------------------------------------------------
const STOP = new Set('a an the and or of to in on for is are do does did i my me we our you your it its can how what when where who why with at be this that there as if so will would could should about any have has get got from by they them their was were he she his her us'.split(' '));
const words = s => String(s || '').toLowerCase().replace(/[^a-z0-9$ ]+/g, ' ').split(/\s+/).filter(w => w.length > 2 && !STOP.has(w)).map(w => w.replace(/(ing|ed|es|s)$/, '').slice(0, 7));
function best(q, lines, n) {
  const qs = [...new Set(words(q))];
  if (!qs.length) return [];
  return lines.map(l => { const ls = new Set(words(l)); const hit = qs.filter(w => ls.has(w)).length; return { l, s: hit / Math.sqrt(qs.length) }; })
    .filter(x => x.s >= 0.7).sort((a, b) => b.s - a.s).slice(0, n || 2).map(x => x.l);
}

// ---- call follow-on --------------------------------------------------------------------------------------------
const mask = s => String(s || '').replace(/\d[\d\s().-]{5,}\d/g, m => (m.replace(/\D/g, '').length >= 7 ? '•••' : m));
const plain = h => String(h || '').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, '\'').replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
function between(t, a, stops) {
  const i = t.indexOf(a); if (i < 0) return '';
  const rest = t.slice(i + a.length);
  let end = rest.length; stops.forEach(s => { const j = rest.indexOf(s); if (j >= 0 && j < end) end = j; });
  return rest.slice(0, end).trim().slice(0, 240);
}
async function callContext(f, code, brand) {
  if (!/^[A-Za-z0-9][A-Za-z0-9-]{3,40}$/.test(String(code || ''))) return null;
  const key = 'c:' + brand + ':' + code;
  const hit = cache.get(key); if (hit && Date.now() - hit.t < 600000) return hit.v;
  const url = brand === 'aic' ? 'https://aichauffeur.ai/trip/' + encodeURIComponent(code) : 'https://aivoiceagency.ai/your-call/' + encodeURIComponent(code);
  const c = ctl(5000); let v = null;
  try {
    const r = await f(url, { headers: { 'User-Agent': 'ava-room/1.2' }, signal: c.signal });
    if (r.ok) {
      const html = await r.text();
      const h1 = (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || '';
      const first = (plain(h1).match(/ready,\s*([A-Za-z][A-Za-z'-]{0,20})/) || [])[1] || '';
      const t = plain(html);
      const STOPS = ['What AVA did', 'What happens next', 'What AI Chauffeur did', 'The recording', 'Every word', 'View Transcript', 'Trip details'];
      const needed = BLACKBOX.guard(mask(between(t, 'What they needed', STOPS)));
      const did = BLACKBOX.guard(mask(between(t, 'What AVA did', STOPS) || between(t, 'What AI Chauffeur did', STOPS)));
      if (first || needed || did) v = { first, needed, did };
    }
  } catch (e) { v = null; } finally { c.done(); }
  cache.set(key, { t: Date.now(), v }); if (cache.size > 300) cache.clear();
  return v;
}

// ---- record helpers -----------------------------------------------------------------------------------------------
function money(n) { const x = Math.round(Number(n) || 0); return x > 0 ? '$' + x.toLocaleString('en-US') : ''; }
function httpsOk(u) { try { const x = new URL(String(u || '')); return x.protocol === 'https:' ? x.href.slice(0, 500) : ''; } catch (e) { return ''; } }
// Seed notes (Shane, Dec 17 2026 7:25 PM go-to-print order): one private key "closer_seed" ({ <slug>: notes }) in the
// existing prospect lookup store (PROSPECT_EDGE_CONFIG, never in this repo). Used only until the owner saves notes in /hq/.
async function seedItem(f, key) {
  try {
    const u = new URL(String(process.env.PROSPECT_EDGE_CONFIG || ''));
    const tk = u.searchParams.get('token'); const id = u.pathname.replace(/^\/+|\/+$/g, '');
    if (!tk || !/^ecfg_[a-z0-9]+$/i.test(id)) return null;
    const c = ctl(2500);
    try { const r = await f(u.origin + '/' + id + '/item/' + key + '?token=' + encodeURIComponent(tk), { signal: c.signal }); return r.ok ? await r.json() : null; }
    finally { c.done(); }
  } catch (e) { return null; }
}
async function seedNotes(f, slug) {
  const hit = cache.get('seed');
  let all = hit && Date.now() - hit.t < 60000 ? hit.v : undefined;
  if (all === undefined) {
    all = await seedItem(f, 'closer_seed');
    cache.set('seed', { t: Date.now(), v: all });
  }
  const n = all && typeof all === 'object' ? all[slug] : '';
  return typeof n === 'string' ? n : '';
}
async function rec(f, slug, fresh) {
  const hit = cache.get('r:' + slug);
  if (!fresh && hit && Date.now() - hit.t < 30000) return hit.v;
  let v = await blobGet(f, 'closer/' + slug + '.json');
  if (!v) {
    const n = await seedNotes(f, slug);
    if (n) v = { slug, notes: n, lines: linesOf(n), setup: 0, unlock: false, checkout: '', seeded: true, updated: '' };
  }
  if (v !== undefined) { cache.set('r:' + slug, { t: Date.now(), v }); if (cache.size > 300) cache.clear(); }
  return v;
}

// owner ops ------------------------------------------------------------------------------------------------------
async function list(f) {
  const idx = (await blobGet(f, 'closer/_index.json')) || {};
  const slugs = [...new Set(SEED.concat(Object.keys(idx.items || {})))];
  return { ok: true, ready: !!token(), seed: SEED, items: slugs.map(s => Object.assign({ slug: s }, (idx.items || {})[s] || {})) };
}
async function get(f, slug) {
  const s = cleanSlug(slug); if (!s) return { ok: false, why: 'slug' };
  const r = await rec(f, s, true);
  if (r === undefined) return { ok: false, why: 'store' };
  return { ok: true, ready: !!token(), record: r || { slug: s, notes: '', lines: [], setup: 0, unlock: false, checkout: '' } };
}
// Warm deals for the Closer tab (Shane, Dec 21 2026 11:20 PM order): names, addresses, subjects and plain bodies live in one
// private key "closer_deals" in the same lookup store, never in this repo. Read only, owner token only, never cached here,
// so an edit in the store shows on the next open.
async function deals(f) {
  const v = await seedItem(f, 'closer_deals');
  if (!v || !Array.isArray(v.deals) || !v.deals.length) return { ok: false, why: 'store', msg: 'The deals did not load. Try again.' };
  return { ok: true, title: String(v.title || ''), deals: v.deals, hold: Array.isArray(v.hold) ? v.hold : [] };
}
async function save(f, body) {
  if (!token()) return { ok: false, why: 'store', msg: 'The notes store is not connected yet.' };
  const s = cleanSlug(body && body.slug); if (!s) return { ok: false, why: 'slug', msg: 'Use letters, numbers and dashes for the room name.' };
  const notes = String((body && body.notes) || '').slice(0, 20000);
  const setup = Math.max(0, Math.min(1000000, Math.round(Number(body && body.setup) || 0)));
  const r = { slug: s, notes, lines: linesOf(notes), setup, unlock: !!(body && body.unlock) && setup > 0, checkout: httpsOk(body && body.checkout), updated: new Date().toISOString() };
  if (!(await blobPut(f, 'closer/' + s + '.json', r))) return { ok: false, why: 'store', msg: 'Could not save. Try again.' };
  const idx = (await blobGet(f, 'closer/_index.json')) || { items: {} };
  idx.items = idx.items || {};
  idx.items[s] = { lines: r.lines.length, unlock: r.unlock, updated: r.updated };
  await blobPut(f, 'closer/_index.json', idx);
  cache.set('r:' + s, { t: Date.now(), v: r });
  return { ok: true, record: r };
}

// public ops -----------------------------------------------------------------------------------------------------
async function room(f, q) {
  const s = cleanSlug(q.get('slug') || q.get('p'));
  const r = s ? await rec(f, s) : null;
  const out = { ok: true, brain: !!(r && r.lines && r.lines.length), unlock: !!(r && r.unlock && r.setup > 0) };
  if (out.unlock) { out.setup = money(r.setup); out.checkout = r.checkout || ''; }
  const c = q.get('c');
  if (c) out.call = await callContext(f, c, q.get('b') === 'aic' ? 'aic' : 'ava');
  return out;
}
async function ask(f, body) {
  const s = cleanSlug(body && body.slug);
  const qx = String((body && body.q) || '').replace(/\s+/g, ' ').trim().slice(0, 280);
  if (!qx) return { ok: false };
  if (BLACKBOX.asksHow(qx)) return { ok: true, hit: true, mode: 'card', reply: BLACKBOX.REFUSAL };
  const pool = [];
  const r = s ? await rec(f, s) : null;
  if (r && r.lines) pool.push.apply(pool, r.lines);
  if (body && body.c) {
    const cc = await callContext(f, body.c, body.b === 'aic' ? 'aic' : 'ava');
    if (cc) [cc.needed && ('On your call you asked about: ' + cc.needed), cc.did && ('On that call: ' + cc.did)].forEach(x => { if (x) pool.push(x.replace(/([^.!?])$/, '$1.')); });
  }
  const got = best(qx, pool, 2);
  if (!got.length) return { ok: true, hit: false };
  const fromNotes = r && r.lines && got.some(g => r.lines.indexOf(g) >= 0);
  return { ok: true, hit: true, mode: 'notes', reply: (fromNotes ? (r.seeded ? 'For your business: ' : 'From your talk with Shane: ') : '') + BLACKBOX.guard(got.join(' ')) };
}

module.exports = { list, get, save, deals, room, ask, linesOf, best, callContext, _cache: cache, SEED, seedItem, blobGet, blobPut };
