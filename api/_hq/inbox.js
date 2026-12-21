// api/_hq/inbox.js · AVA HQ "Inbox / Drafts" feed (Shane, Dec 20 2026). Plain Node, no packages. Served only through /api/hq
// (api/_hq/index.js), so the project keeps its 12 functions. It stores cards. It never sends a text, an email or a DM.
//
//   POST /api/hq?op=responder-ingest   Authorization: Bearer <feed secret>   one card from the automation -> { ok, id }
//   GET  /api/hq?op=responder-feed     Authorization: Bearer <owner token>   -> { ok, items, counts, mode, stored }
//   POST /api/hq?op=responder-review   Authorization: Bearer <owner token>   { id, action: reviewed | unreviewed | clear-test }
//
// Feed secret: the automation holds HQ_FEED_SECRET. Hosting holds only its fingerprint, HQ_FEED_SECRET_SHA256 (or the secret itself
// in HQ_FEED_SECRET), so the key never has to be typed or shown.
// Compared with timingSafeEqual. Store: the PRIVATE Blob store of the closer notes, one ring buffer of the last 50 cards.
'use strict';

const crypto = require('crypto');
const API = 'https://vercel.com/api/blob/';
const FILE = 'hq/responder-feed.json';
const MAX = 50;
const CHANNELS = ['SMS', 'WHATSAPP', 'IG_DM', 'FB_DM', 'GBP', 'FORM', 'EMAIL'];
const BRANDS = ['ava', 'aic', 'ai100x'];
let mem = null;            // last known list, used when the store cannot be read
const hits = new Map();    // ingest rate limit per instance

function token() { const t = String(process.env.BLOB_READ_WRITE_TOKEN || '').trim(); return /^vercel_blob_rw_[A-Za-z0-9]+_/.test(t) ? t : ''; }
function storeId(t) { return t.split('_')[3] || ''; }
function ctl(ms) { const c = new AbortController(); const t = setTimeout(() => c.abort(), ms); return { signal: c.signal, done: () => clearTimeout(t) }; }
async function load(f) {
  const t = token(); if (!t) return { list: mem || [], stored: false };
  const c = ctl(5000);
  try {
    const r = await f('https://' + storeId(t) + '.private.blob.vercel-storage.com/' + FILE + '?cache=0', { headers: { authorization: 'Bearer ' + t }, signal: c.signal });
    if (r.status === 404) return { list: mem || [], stored: true };
    if (!r.ok) return { list: mem || [], stored: false };
    const j = await r.json(); mem = Array.isArray(j.items) ? j.items : []; return { list: mem.slice(), stored: true };
  } catch (e) { return { list: mem || [], stored: false }; } finally { c.done(); }
}
async function save(f, list) {
  mem = list.slice(0, MAX);
  const t = token(); if (!t) return false;
  const c = ctl(6000);
  try {
    const r = await f(API + '?' + new URLSearchParams({ pathname: FILE }).toString(), {
      method: 'PUT', body: JSON.stringify({ v: 1, items: mem }), signal: c.signal,
      headers: { authorization: 'Bearer ' + t, 'x-api-version': '13', 'x-vercel-blob-store-id': storeId(t), 'x-vercel-blob-access': 'private',
        'x-content-type': 'application/json', 'x-add-random-suffix': '0', 'x-allow-overwrite': '1', 'x-cache-control-max-age': '60' }
    });
    return r.ok;
  } catch (e) { return false; } finally { c.done(); }
}

// The same private store for one more small list (api/_hq/checks.js). Each list keeps its own file and its own memory.
function _store(file, max) {
  let last = null;
  return {
    async load(f) {
      const t = token(); if (!t) return { list: last || [], stored: false };
      const c = ctl(5000);
      try {
        const r = await f('https://' + storeId(t) + '.private.blob.vercel-storage.com/' + file + '?cache=0', { headers: { authorization: 'Bearer ' + t }, signal: c.signal });
        if (r.status === 404) return { list: last || [], stored: true };
        if (!r.ok) return { list: last || [], stored: false };
        const j = await r.json(); last = Array.isArray(j.items) ? j.items : []; return { list: last.slice(), stored: true };
      } catch (e) { return { list: last || [], stored: false }; } finally { c.done(); }
    },
    async save(f, list) {
      last = list.slice(0, max);
      const t = token(); if (!t) return false;
      const c = ctl(6000);
      try {
        const r = await f(API + '?' + new URLSearchParams({ pathname: file }).toString(), {
          method: 'PUT', body: JSON.stringify({ v: 1, items: last }), signal: c.signal,
          headers: { authorization: 'Bearer ' + t, 'x-api-version': '13', 'x-vercel-blob-store-id': storeId(t), 'x-vercel-blob-access': 'private',
            'x-content-type': 'application/json', 'x-add-random-suffix': '0', 'x-allow-overwrite': '1', 'x-cache-control-max-age': '60' }
        });
        return r.ok;
      } catch (e) { return false; } finally { c.done(); }
    }
  };
}

// ---- auth ---------------------------------------------------------------------------------------------------
function prints() {   // the SHA-256 fingerprints that open the feed
  const own = String(process.env.HQ_FEED_SECRET || '').trim(), fp = String(process.env.HQ_FEED_SECRET_SHA256 || '').trim().toLowerCase();
  return [own.length >= 24 ? crypto.createHash('sha256').update(own).digest() : null, /^[0-9a-f]{64}$/.test(fp) ? Buffer.from(fp, 'hex') : null].filter(Boolean);
}
function ingestOk(req) {
  const h = req.headers || {};
  const raw = String(h.authorization || '').replace(/^Bearer\s+/i, '') || String(h['x-ava-hq-secret'] || '');
  if (raw.length < 24 || raw.length > 200) return false;
  const got = crypto.createHash('sha256').update(raw).digest();
  let ok = false;
  for (const p of prints()) if (crypto.timingSafeEqual(got, p)) ok = true;
  return ok;
}

// ---- shape --------------------------------------------------------------------------------------------------
function text(v, n) { return String(v == null ? '' : v).replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim().slice(0, n); }
function link(v) {
  try { const u = new URL(String(v || '')); return u.protocol === 'https:' && /(^|\.)(gohighlevel\.com|leadconnectorhq\.com|mail\.google\.com)$/.test(u.hostname) ? u.href.slice(0, 400) : ''; }
  catch (e) { return ''; }
}
function clean(b) {
  b = b && typeof b === 'object' ? b : {};
  const at = Date.parse(b.at || '');
  const kind = b.kind === 'gmail-draft' ? 'gmail-draft' : 'staged-reply';
  const guard = b.guardrail && typeof b.guardrail === 'object' ? b.guardrail : {};
  return {
    id: crypto.randomBytes(9).toString('hex'),
    at: isNaN(at) ? Date.now() : Math.min(at, Date.now() + 60000),
    kind, tag: text(b.tag, 40), version: text(b.version, 12), sent: false,
    channel: CHANNELS.includes(b.channel) ? b.channel : 'SMS', brand: BRANDS.includes(b.brand) ? b.brand : 'ava',
    route: text(b.route, 40), why: text(b.why, 80), inbound: text(b.inbound, 800), reply: text(b.reply, 1600),
    owner: text(b.owner_alert, 400), needs: b.needs_shane === true,
    guard: guard.passed !== false, trips: (Array.isArray(guard.trips) ? guard.trips : []).slice(0, 8).map((x) => text(x, 30)),
    url: link(b.thread_url), contactId: text(b.contactId, 40).replace(/[^A-Za-z0-9_-]/g, ''), test: b.test === true || /^ZZ-TEST\b/.test(String(b.inbound || '')), reviewed: false
  };
}

// ---- operations ---------------------------------------------------------------------------------------------
async function ingest(f, req, body, ip) {
  if (!prints().length) return { code: 503, body: { ok: false, reason: 'unset' } };
  if (!ingestOk(req)) return { code: 401, body: { ok: false, reason: 'unauthorized' } };
  const now = Date.now(), mine = (hits.get(ip) || []).filter((t) => now - t < 600000);
  if (mine.length >= 120) return { code: 429, body: { ok: false } };
  mine.push(now); hits.set(ip, mine);
  // The automation may read back and remove its own test cards (test: true) and nothing else. Real cards need the owner token.
  if (body && (body.action === 'read-test' || body.action === 'clear-test')) {
    const cur = await load(f), tests = cur.list.filter((x) => x.test);
    if (body.action === 'read-test') return { code: 200, body: { ok: true, stored: cur.stored, items: tests } };
    const stored = tests.length ? await save(f, cur.list.filter((x) => !x.test)) : cur.stored;
    return { code: 200, body: { ok: true, stored, cleared: tests.length } };
  }
  const item = clean(body);
  if (!item.reply && !item.owner && !item.inbound) return { code: 400, body: { ok: false, reason: 'empty' } };
  const cur = await load(f);
  const list = [item].concat(cur.list).slice(0, MAX);
  const stored = await save(f, list);
  return { code: 200, body: { ok: true, id: item.id, stored } };
}
async function feed(f) {
  const cur = await load(f);
  const items = cur.list.slice().sort((a, b) => b.at - a.at);
  const open = items.filter((x) => !x.reviewed);
  return { ok: true, stored: cur.stored, mode: 'STAGE-A DRAFT MODE · 0 AUTO-SENDS', items,
    counts: { needs: open.filter((x) => x.needs && x.kind !== 'gmail-draft').length, staged: open.filter((x) => x.kind === 'staged-reply' && !x.needs).length,
      gmail: open.filter((x) => x.kind === 'gmail-draft').length } };
}
async function review(f, body) {
  const id = String((body && body.id) || ''), action = String((body && body.action) || 'reviewed');
  const cur = await load(f); let list = cur.list, hit = false;
  if (action === 'clear-test') { const n = list.length; list = list.filter((x) => !x.test); hit = list.length !== n; }
  else list = list.map((x) => { if (x.id === id) { hit = true; return Object.assign({}, x, { reviewed: action !== 'unreviewed' }); } return x; });
  if (!hit) return { ok: false, reason: 'not-found' };
  const stored = await save(f, list);
  return { ok: true, stored };
}

module.exports = { ingest, feed, review, clean, ingestOk, _store, MAX, _reset: () => { mem = null; hits.clear(); } };
