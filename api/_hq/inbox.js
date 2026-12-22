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
//
// BOX-008 (Dec 21 2026) · one card shape for every sender. The router may send its own field names: channel, brand, form_text,
// ctx_id and the header X-HQ-Responder-Secret. A channel this file does not know is kept as UNKNOWN and shown that way. It is
// never guessed to be a text. A 24-hour AI pause rides on the card as its end time (ai_paused_until) and stops showing when it ends.
'use strict';

const crypto = require('crypto');
const API = 'https://vercel.com/api/blob/';
const FILE = 'hq/responder-feed.json';
const MAX = 50;
const CHANNELS = ['SMS', 'WHATSAPP', 'IG_DM', 'FB_DM', 'GBP', 'FORM', 'EMAIL'];
const BRANDS = ['ava', 'aic', 'ai100x'];
const DAY = 24 * 3600 * 1000;
// The same table as tools/responder-v2/core-v22.js (channelOf, brandOf). tools/tests/blitz-1220.test.mjs checks the two agree.
const CH_ALIAS = [[/whats ?app|^wa$/, 'WHATSAPP'], [/^ig$|^ig[ _-]?dm$|instagram/, 'IG_DM'], [/^fb$|^fb[ _-]?dm$|facebook|messenger/, 'FB_DM'],
  [/^gbp$|^gmb$|_gmb$|^google$|google[ _-]?(my[ _-]?)?business|business[ _-]?profile/, 'GBP'], [/(^|[^a-z])forms?($|[^a-z])|webform/, 'FORM'],
  [/(^|[^a-z])e-?mail|^gmail$|^mail$/, 'EMAIL'], [/^sms$|^mms$|^text$|^texts$|text[ _-]?message|_sms$/, 'SMS']];
function channelOf(v) {
  const c = String(v == null ? '' : v).trim().toLowerCase();
  if (!c) return 'UNKNOWN';
  for (const [re, name] of CH_ALIAS) if (re.test(c)) return name;
  return 'UNKNOWN';
}
function brandOf(v) {
  const c = String(v == null ? '' : v).toLowerCase();
  return /chauffeur|limo|\baic\b/.test(c) ? 'aic' : /100x/.test(c) ? 'ai100x' : 'ava';
}
// A pause end time from the sender: ms, seconds or an ISO date. It can never run past 24 hours after the card's own time.
function pauseEnd(v, at) {
  if (v == null || v === '' || v === false) return 0;
  let n = typeof v === 'number' ? v : /^\d+(\.\d+)?$/.test(String(v).trim()) ? Number(v) : Date.parse(String(v));
  if (!isFinite(n) || n <= 0) return 0;
  if (n < 1e11) n *= 1000;
  return Math.min(Math.round(n), at + DAY);
}
const hits = new Map();    // ingest rate limit per instance

function token() { const t = String(process.env.BLOB_READ_WRITE_TOKEN || '').trim(); return /^vercel_blob_rw_[A-Za-z0-9]+_/.test(t) ? t : ''; }
function storeId(t) { return t.split('_')[3] || ''; }
function ctl(ms) { const c = new AbortController(); const t = setTimeout(() => c.abort(), ms); return { signal: c.signal, done: () => clearTimeout(t) }; }
// One small list per file in the private store. A read that fails is never treated as an empty list: change() reads first, refuses to
// write when the read failed, runs one change at a time in this instance, and asks the store to refuse the write if another instance
// saved in between (ETag), then reads again and re-applies the change.
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function _store(file, max) {
  let last = null, chain = Promise.resolve();
  async function load(f) {   // state: ok | absent | failed | none (no store connected)
    const t = token(); if (!t) return { list: (last || []).slice(), stored: false, state: 'none', etag: '' };
    const c = ctl(5000);
    try {
      const r = await f('https://' + storeId(t) + '.private.blob.vercel-storage.com/' + file + '?cache=0', { headers: { authorization: 'Bearer ' + t }, signal: c.signal });
      if (r.status === 404) return { list: (last || []).slice(), stored: true, state: 'absent', etag: '' };
      if (!r.ok) return { list: (last || []).slice(), stored: false, state: 'failed', etag: '' };
      const j = await r.json(); if (!j || !Array.isArray(j.items)) return { list: (last || []).slice(), stored: false, state: 'failed', etag: '' };
      last = j.items; return { list: last.slice(), stored: true, state: 'ok', etag: String((r.headers && r.headers.get && r.headers.get('etag')) || '') };
    } catch (e) { return { list: (last || []).slice(), stored: false, state: 'failed', etag: '' }; } finally { c.done(); }
  }
  async function put(f, list, etag, create) {   // true | false | 'conflict'. create: the file was absent, so this write may only make it, never replace it
    const t = token(); if (!t) { last = list; return false; }
    const c = ctl(6000);
    try {
      const headers = { authorization: 'Bearer ' + t, 'x-api-version': '13', 'x-vercel-blob-store-id': storeId(t), 'x-vercel-blob-access': 'private',
        'x-content-type': 'application/json', 'x-add-random-suffix': '0', 'x-allow-overwrite': create ? '0' : '1', 'x-cache-control-max-age': '60' };
      if (etag) headers['x-if-match'] = etag;
      const r = await f(API + '?' + new URLSearchParams({ pathname: file }).toString(), { method: 'PUT', body: JSON.stringify({ v: 1, items: list }), signal: c.signal, headers });
      if (r.ok) { last = list; return true; }
      return r.status === 412 || r.status === 409 ? 'conflict' : false;
    } catch (e) { return false; } finally { c.done(); }
  }
  async function run(f, fn) {
    let made = 0;   // tries at making the file when it was absent
    for (let n = 0; n < 5; n++) {
      const cur = await load(f);
      if (cur.state === 'failed') { if (n >= 2) return { ok: false, reason: 'store-unreadable', stored: false }; await wait(150 * (n + 1)); continue; }
      const next = fn(cur.list);
      if (!next) return { ok: true, stored: cur.stored, changed: false };
      const first = cur.state === 'absent';
      let w = await put(f, next.slice(0, max), cur.etag, first);
      // First card ever: two instances can both see "no file yet". The store refuses the second create, so read again and merge.
      if (first && w !== true && ++made < 2) w = 'conflict';
      if (w !== 'conflict') return { ok: w || cur.state === 'none', reason: w || cur.state === 'none' ? undefined : 'store-unwritable', stored: w, changed: true };
      await wait(60 + Math.floor(Math.random() * 120));
    }
    return { ok: false, reason: 'store-busy', stored: false };
  }
  return { load, change(f, fn) { const p = chain.then(() => run(f, fn)); chain = p.catch(() => {}); return p; }, _reset() { last = null; chain = Promise.resolve(); } };
}
const inbox = _store(FILE, MAX);

// ---- auth ---------------------------------------------------------------------------------------------------
function prints() {   // the SHA-256 fingerprints that open the feed
  const own = String(process.env.HQ_FEED_SECRET || '').trim(), fp = String(process.env.HQ_FEED_SECRET_SHA256 || '').trim().toLowerCase();
  return [own.length >= 24 ? crypto.createHash('sha256').update(own).digest() : null, /^[0-9a-f]{64}$/.test(fp) ? Buffer.from(fp, 'hex') : null].filter(Boolean);
}
function ingestOk(req) {
  const h = req.headers || {};
  // Three ways to carry the same feed secret: Authorization: Bearer, X-HQ-Responder-Secret (the router's name) or x-ava-hq-secret.
  const raw = String(h.authorization || '').replace(/^Bearer\s+/i, '') || String(h['x-hq-responder-secret'] || h['x-ava-hq-secret'] || '');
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
  const now = Date.now();
  const t0 = typeof b.at === 'number' ? b.at : /^\d{12,14}$/.test(String(b.at || '')) ? Number(b.at) : Date.parse(b.at || '');
  const at = isNaN(t0) ? now : Math.min(t0, now + 60000);
  const kind = b.kind === 'gmail-draft' ? 'gmail-draft' : 'staged-reply';
  const guard = b.guardrail && typeof b.guardrail === 'object' ? b.guardrail : {};
  // The router's own names are read here too: form_text is what the visitor typed, ctx_id ties the card to its page or call.
  const formText = text(b.form_text, 800);
  const said = typeof b.message === 'string' ? b.message : (b.message && b.message.body) || '';
  const inbound = text(b.inbound, 800) || formText || text(said || b.text, 800);
  const chRaw = b.channel != null && b.channel !== '' ? b.channel : (b.messageType || b.type || '');
  // A known name is kept. A missing name on a typed form is a site form. Anything else is UNKNOWN, never a text.
  const channel = CHANNELS.includes(b.channel) ? b.channel : (!chRaw && kind === 'gmail-draft' ? 'EMAIL' : !chRaw && formText ? 'FORM' : channelOf(chRaw));
  const contactId = text(b.contactId || b.contact_id, 40).replace(/[^A-Za-z0-9_-]/g, '');
  const route = text(b.route, 40);
  // The pause end comes from the sender (ai_paused_until). An escalated card from a sender that does not send one yet
  // is paused for 24 hours from its own time, the same clock the responder keeps for that contact.
  const sentPause = b.ai_paused_until !== undefined ? b.ai_paused_until : b.pause_until;
  const pausedUntil = sentPause !== undefined ? pauseEnd(sentPause, at) : (kind === 'staged-reply' && route === 'escalate' && contactId ? at + DAY : 0);
  return {
    id: crypto.randomBytes(9).toString('hex'),
    at,
    kind, tag: text(b.tag, 40), version: text(b.version, 12), sent: false,
    channel, brand: BRANDS.includes(b.brand) ? b.brand : brandOf(b.brand || b.locationName || b.site),
    route, why: text(b.why, 80), inbound, reply: text(b.reply, 1600),
    owner: text(b.owner_alert, 400), needs: b.needs_shane === true || (channel === 'UNKNOWN' && kind !== 'gmail-draft'),
    guard: guard.passed !== false, trips: (Array.isArray(guard.trips) ? guard.trips : []).slice(0, 8).map((x) => text(x, 30)),
    url: link(b.thread_url), contactId, ctx: text(b.ctx_id || b.ctxId, 64).replace(/[^A-Za-z0-9_.:-]/g, ''), pausedUntil,
    test: b.test === true || /^ZZ-TEST\b/.test(inbound), reviewed: false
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
    if (body.action === 'read-test') { const cur = await inbox.load(f); return { code: 200, body: { ok: true, stored: cur.stored, items: cur.list.filter((x) => x.test) } }; }
    let cleared = 0;
    const w = await inbox.change(f, (list) => { const keep = list.filter((x) => !x.test); cleared = list.length - keep.length; return cleared ? keep : null; });
    return w.ok ? { code: 200, body: { ok: true, stored: w.stored, cleared } } : { code: 503, body: { ok: false, reason: w.reason } };
  }
  const item = clean(body);
  if (!item.reply && !item.owner && !item.inbound) return { code: 400, body: { ok: false, reason: 'empty' } };
  const w = await inbox.change(f, (list) => [item].concat(list.filter((x) => x.id !== item.id)));
  return w.ok ? { code: 200, body: { ok: true, id: item.id, stored: w.stored } } : { code: 503, body: { ok: false, reason: w.reason } };
}
async function feed(f) {
  const cur = await inbox.load(f), now = Date.now();
  // A 24-hour AI pause shows only while it is running. After its end time the card reads as a normal card again.
  const items = cur.list.map((x) => { const u = Math.min(Number(x.pausedUntil) || 0, (Number(x.at) || 0) + DAY); return Object.assign({}, x, { pausedUntil: u > now ? u : 0 }); })
    .sort((a, b) => b.at - a.at);
  const open = items.filter((x) => !x.reviewed);
  return { ok: true, stored: cur.stored, mode: 'STAGE-A DRAFT MODE · 0 AUTO-SENDS', items,
    counts: { needs: open.filter((x) => x.needs && x.kind !== 'gmail-draft').length, staged: open.filter((x) => x.kind === 'staged-reply' && !x.needs).length,
      gmail: open.filter((x) => x.kind === 'gmail-draft').length, paused: open.filter((x) => x.pausedUntil > 0).length,
      unknown: open.filter((x) => x.channel === 'UNKNOWN').length } };
}
async function review(f, body) {
  const id = String((body && body.id) || ''), action = String((body && body.action) || 'reviewed');
  let hit = false;
  const w = await inbox.change(f, (list) => {
    hit = false;
    if (action === 'clear-test') { const keep = list.filter((x) => !x.test); hit = keep.length !== list.length; return hit ? keep : null; }
    const next = list.map((x) => { if (x.id === id) { hit = true; return Object.assign({}, x, { reviewed: action !== 'unreviewed' }); } return x; });
    return hit ? next : null;
  });
  if (!w.ok) return { ok: false, reason: w.reason };
  return hit ? { ok: true, stored: w.stored } : { ok: false, reason: 'not-found' };
}

module.exports = { ingest, feed, review, clean, ingestOk, channelOf, brandOf, pauseEnd, _store, MAX, _reset: () => { inbox._reset(); hits.clear(); } };
