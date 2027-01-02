// api/_hq/visits.js · AVA HQ "LIVE VISITOR & ROOM OPENS" (Shane, Dec 17 2026 master brief, part 2). Plain Node, no packages.
// Served only through /api/hq (api/_hq/index.js), so the project keeps its 12 functions. Never sends, calls, posts or charges.
//
// What it records, for the high-intent pages only (/for/<slug>, /your-call, /trip, /your-plan, /pricing, /book):
//   { id, at (enter ms), last (last beat ms), s (seconds on page), path, room (deal-room slug), site, ref (referrer host),
//     utm {source, medium, campaign}, dev (phone | tablet | desktop), city, region }
// It never stores an IP address, a full user agent, a query string, a name, a phone number or an email. Caller-page codes
// (/your-call/<code>, /trip/<code>, /your-plan/<code>) are masked to "•••". A visit id is a random per-tab id the page makes.
//
// Store: the same PRIVATE Vercel Blob store as the closer notes (BLOB_READ_WRITE_TOKEN), one JSON file per Central-time day at
// pulse/visits/<YYYY-MM-DD>.json. Writes are batched so the store stays well inside its free monthly operations:
//   - a deal-room open or exit (/for/<slug>) is written within ~10 s, everything else in batches every ~2 minutes,
//   - and each instance writes at most MAX_PUTS times a day. Anything not yet written still shows in the owner feed from memory.
// Without the token it runs in memory only (the feed then shows what this instance has seen).
//
// Dec 26 2026 (Wave 1): button counts, so a tap count has something to stand against. A page says once per page view
// that a Call, Talk, Chat or Book button came on screen ('seen'), and once per tap on a Talk, Chat or Book button ('tap'; a Call tap
// is the 'tel' beat it always was). These are kept as plain day totals per site, with the AI-search share split out:
//   cta: { '<site>': { call: [seen, taps, seenFromAI, tapsFromAI], talk: [...], chat: [...], book: [...] } }
// No row is made for them and nothing about the visitor is kept.
//
// Dec 27 2026: two servers writing the day file at the same moment. Each used to read the file, add its own counts and write it
// back, so the later write wiped the earlier one's counts. Now a write names the copy it was made from (the file's version mark),
// the store refuses it if another server saved in between, and the loser reads again and writes once more. Button counts go up
// in numbered batches, one number line per server, kept in the file under `seq`: a batch that landed while its answer was lost on
// the way back is seen as landed on the next read and is not added a second time. api/_hq/inbox.js and api/_maps/counter.js use
// the same version-mark write.
'use strict';

const API = 'https://vercel.com/api/blob/';
const HOT = ['for', 'your-call', 'trip', 'your-plan', 'pricing', 'book'];
const SITES = { 'aivoiceagency.ai': 'AVA', 'ai100x.ai': 'AI100X', 'aichauffeur.ai': 'AI Chauffeur' };
const SITE_KEYS = { 'AVA': 1, 'AI100X': 1, 'AI Chauffeur': 1 };
const MAX_PUTS = 40;               // per instance per day (keeps the store inside its free monthly writes)
const KEEP_DAYS = 2;               // the owner feed shows today and yesterday
const MAX_PER_DAY = 3000;          // visits kept per day file

const days = new Map();            // day -> { loaded, items: Map(id -> rec), dirty, lastPut, firstDirty, urgent }
let puts = { day: '', n: 0 };
let INST = '', batchN = 0;         // this server's name in the day file's `seq` line, and the number of its last batch of button counts
function newInst() { INST = Math.random().toString(36).slice(2, 10) + Date.now().toString(36); batchN = 0; }
newInst();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const hits = new Map();            // ip -> [t] (rate limit only, never stored)
const CTA = ['call', 'talk', 'chat', 'book'];
function ctaAdd(into, from) {
  Object.keys(from || {}).forEach(site => {
    if (!Object.prototype.hasOwnProperty.call(SITE_KEYS, site)) return;
    const a = into[site] || (into[site] = {});
    CTA.forEach(k => { const v = from[site] && from[site][k]; if (!Array.isArray(v)) return; const t = a[k] || (a[k] = [0, 0, 0, 0]); for (let i = 0; i < 4; i++) t[i] += Math.max(0, Math.round(Number(v[i]) || 0)); });
  });
  return into;
}
function ctaBump(x, site, kind, col, ai) {
  const a = x.ctaNew[site] || (x.ctaNew[site] = {}), t = a[kind] || (a[kind] = [0, 0, 0, 0]);
  t[col]++; if (ai) t[col + 2]++;
}

function token() { const t = String(process.env.BLOB_READ_WRITE_TOKEN || '').trim(); return /^vercel_blob_rw_[A-Za-z0-9]+_/.test(t) ? t : ''; }
function storeId(t) { return t.split('_')[3] || ''; }
function ctl(ms) { const c = new AbortController(); const t = setTimeout(() => c.abort(), ms); return { signal: c.signal, done: () => clearTimeout(t) }; }
// -> { doc, etag } · null when there is no file yet · undefined when the store did not give a usable answer
async function blobRead(f, path) {
  const t = token(); if (!t) return undefined;
  const c = ctl(4000);
  try {
    const r = await f('https://' + storeId(t) + '.private.blob.vercel-storage.com/' + path + '?cache=0', { headers: { authorization: 'Bearer ' + t }, signal: c.signal });
    if (r.status === 404) return null;
    if (!r.ok) return undefined;
    // A read hands the version mark back in its weak form (W/"…"); a write is checked against the strong one, so the W/ comes off.
    const etag = String((r.headers && typeof r.headers.get === 'function' && r.headers.get('etag')) || '').trim().replace(/^W\//i, '');
    return { doc: await r.json(), etag };
  } catch (e) { return undefined; } finally { c.done(); }
}
async function blobGet(f, path) { const r = await blobRead(f, path); return r ? r.doc : r; }
// cond.etag = write only if the file still carries this mark · cond.create = write only if there is no file yet
// -> true · 'conflict' when the store refused the condition (another server wrote first) · false on anything else
async function blobPut(f, path, obj, cond) {
  const t = token(); if (!t) return false;
  const c = ctl(6000);
  try {
    const headers = { authorization: 'Bearer ' + t, 'x-api-version': '13', 'x-vercel-blob-store-id': storeId(t), 'x-vercel-blob-access': 'private',
      'x-content-type': 'application/json', 'x-add-random-suffix': '0', 'x-allow-overwrite': cond && cond.create ? '0' : '1', 'x-cache-control-max-age': '60' };
    if (cond && cond.etag) headers['x-if-match'] = cond.etag;
    const r = await f(API + '?' + new URLSearchParams({ pathname: path }).toString(), { method: 'PUT', body: JSON.stringify(obj), signal: c.signal, headers });
    if (r.ok) return true;
    return r.status === 412 || r.status === 409 ? 'conflict' : false;
  } catch (e) { return false; } finally { c.done(); }
}

// ---- helpers ----------------------------------------------------------------------------------------------
function ctDay(ms) { return new Date(ms).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }); }
function clip(v, n) { return String(v == null ? '' : v).replace(/[^\w .,'&/-]/g, '').trim().slice(0, n || 40); }
function word(v) { return String(v == null ? '' : v).toLowerCase().replace(/[^a-z0-9_.+-]/g, '').slice(0, 40); }
function hostOf(raw) {
  try { const u = new URL(String(raw || '')); if (!/^https?:$/.test(u.protocol)) return ''; return u.hostname.replace(/^www\./, '').toLowerCase().slice(0, 60); }
  catch (e) { return ''; }
}
// Path -> { path, room, hot }. Only the hot pages pass. Caller codes are masked.
function pathInfo(raw) {
  let p = String(raw || '').split(/[?#]/)[0].toLowerCase();
  if (!/^\/[a-z0-9/_.-]{0,120}$/.test(p)) return null;
  p = p.replace(/\/index\.html$/, '/').replace(/\.html$/, '').replace(/\/+$/, '') || '/';
  const seg = p.split('/').filter(Boolean);
  if (!seg.length || HOT.indexOf(seg[0]) < 0) return null;
  if (seg[0] === 'for') {
    const slug = seg[1] && /^[a-z0-9][a-z0-9-]{1,59}$/.test(seg[1]) ? seg[1] : '';
    return { path: '/for/' + (slug || ''), room: slug, hot: 'room' };
  }
  if (seg[0] === 'pricing' || seg[0] === 'book') return { path: '/' + seg[0], room: '', hot: seg[0] };
  return { path: '/' + seg[0] + (seg.length > 1 ? '/•••' : ''), room: '', hot: 'caller' };
}
// Dec 20 2026 (Wave 5): any other public page counts only an AI-search arrival, a tap-to-call or Ask box use.
// Path kept to its first two parts; nothing else about the page is stored.
function litePath(raw) {
  let p = String(raw || '').split(/[?#]/)[0].toLowerCase();
  if (!/^\/[a-z0-9/_.-]{0,120}$/.test(p)) return null;
  p = p.replace(/\/index\.html$/, '/').replace(/\.html$/, '').replace(/\/+$/, '') || '/';
  const seg = p.split('/').filter(Boolean).slice(0, 2);
  return { path: '/' + seg.join('/'), room: '', hot: 'page' };
}
function device(ua) {
  const u = String(ua || '');
  if (/iPad|Tablet|Silk|(Android(?!.*Mobile))/i.test(u)) return 'tablet';
  if (/Mobi|iPhone|Android/i.test(u)) return 'phone';
  return 'desktop';
}
// Dec 20 2026: AI answer engines that send visitors. Bucketed by referrer host or utm_source.
const AI_REF = [['ChatGPT', /(^|\.)(chatgpt\.com|chat\.openai\.com|openai\.com)$/], ['Perplexity', /(^|\.)perplexity\.ai$/],
  ['Gemini', /^gemini\.google\.com$/], ['Claude', /(^|\.)claude\.ai$/], ['Copilot', /^copilot\.microsoft\.com$/]];
// utm_source also arrives as the bare name ("chatgpt"), for example on our own links into /book.
const AI_NAME = { chatgpt: 'ChatGPT', openai: 'ChatGPT', perplexity: 'Perplexity', gemini: 'Gemini', claude: 'Claude', copilot: 'Copilot' };
function aiOf(ref, src) {
  const h = String(ref || '').toLowerCase(), s = String(src || '').trim().toLowerCase();
  if (Object.prototype.hasOwnProperty.call(AI_NAME, s)) return AI_NAME[s];
  for (const [name, re] of AI_REF) { if (re.test(h) || re.test(s)) return name; }
  return '';
}
function isBot(ua) { return !ua || /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|embedly|whatsapp|curl|wget|python|node-fetch|axios/i.test(String(ua)); }
function header(req, k) { const v = req.headers && req.headers[k]; return Array.isArray(v) ? v[0] : String(v || ''); }
function deURI(s) { try { return decodeURIComponent(s); } catch (e) { return s; } }

// ---- day files -------------------------------------------------------------------------------------------
async function dayOf(f, d, fresh) {
  let x = days.get(d);
  if (!x) { x = { loaded: false, items: new Map(), dirty: false, lastPut: 0, firstDirty: 0, urgent: false, cta: {}, ctaNew: {}, batches: [] }; days.set(d, x); }
  const stale = d === ctDay(Date.now()) ? 60000 : 600000;
  if (!x.loaded || (fresh && Date.now() - (x.readAt || 0) > stale)) {
    x.readAt = Date.now();
    const got = await blobGet(f, 'pulse/visits/' + d + '.json');
    if (got !== undefined) {
      x.loaded = true;
      ((got && got.items) || []).forEach(r => { const mine = x.items.get(r.id); x.items.set(r.id, mine ? merge(r, mine) : r); });
      x.cta = ctaAdd({}, got && got.cta);          // the stored totals; this instance's own unsaved counts stay in ctaNew
      x.batches = unlanded(got, x.batches);        // a batch the file already shows was saved after all; only the answer went missing
    }
  }
  // Keep only the days the feed shows.
  const keep = new Set([ctDay(Date.now()), ctDay(Date.now() - 86400000)]);
  for (const k of days.keys()) if (!keep.has(k) && k !== d) days.delete(k);
  return x;
}
function merge(a, b) {
  const r = Object.assign({}, a, b);
  r.at = Math.min(a.at || b.at, b.at || a.at);
  r.last = Math.max(a.last || 0, b.last || 0);
  r.s = Math.max(a.s || 0, b.s || 0);
  r.left = (b.last || 0) >= (a.last || 0) ? !!b.left : !!a.left;
  return r;
}
async function flush(f, d, force) {
  const x = days.get(d); if (!x || !x.dirty || !token()) return false;
  const now = Date.now();
  const due = force || (x.urgent && now - x.lastPut > 10000 && puts.n < MAX_PUTS - 10) || now - x.firstDirty > 120000 && now - x.lastPut > 120000;
  if (!due) return false;
  const today = ctDay(now);
  if (puts.day !== today) puts = { day: today, n: 0 };
  if (puts.n >= MAX_PUTS || x.writing) return false;   // one write at a time per day: two at once could drop each other's button counts
  x.writing = true;
  try { return await write(f, d, x, now); } finally { x.writing = false; }
}
// This server's batches of button counts that the file does not show yet. They always land oldest first, so one number says it all.
function unlanded(doc, batches) { const at = Number(doc && doc.seq && doc.seq[INST]) || 0; return (batches || []).filter(b => b.n > at); }
async function write(f, d, x, now) {
  const path = 'pulse/visits/' + d + '.json';
  // Read, merge, write, and let the store refuse the write if another server saved in between. Then read again and go once more.
  for (let n = 0; n < 5; n++) {
    const cur = await blobRead(f, path);
    if (cur === undefined) return false;
    const fresh = cur && cur.doc;
    ((fresh && fresh.items) || []).forEach(r => { const mine = x.items.get(r.id); x.items.set(r.id, mine ? merge(r, mine) : r); });
    x.loaded = true;
    const items = Array.from(x.items.values()).sort((a, b) => b.at - a.at).slice(0, MAX_PER_DAY);
    // Button counts: the stored totals plus this server's waiting batches. A batch keeps its number until the file shows it, so a
    // write that landed without an answer is not added again. What was counted since the last try becomes the next batch.
    x.batches = unlanded(fresh, x.batches);
    if (Object.keys(x.ctaNew).length) { x.batches.push({ n: ++batchN, add: x.ctaNew }); x.ctaNew = {}; }
    const stored = ctaAdd({}, fresh && fresh.cta), seq = Object.assign({}, fresh && fresh.seq);
    const cta = x.batches.reduce((t, b) => ctaAdd(t, b.add), ctaAdd({}, stored));
    if (x.batches.length) seq[INST] = x.batches[x.batches.length - 1].n;
    puts.n++;
    const w = await blobPut(f, path, { day: d, updated: new Date(now).toISOString(), items, cta, seq }, cur ? { etag: cur.etag } : { create: true });
    if (w === true) {
      x.cta = cta; x.batches = []; x.dirty = false; x.urgent = false; x.lastPut = now;
      if (Object.keys(x.ctaNew).length) { x.dirty = true; x.firstDirty = now; }
      return true;
    }
    x.cta = stored;
    if (w !== 'conflict' || puts.n >= MAX_PUTS) return false;
    await wait(20 + Math.floor(Math.random() * 60 * (n + 1)));   // a burst of writers spreads out, so every one lands
  }
  return false;
}

// ---- public: POST /api/hq?op=visit (text/plain JSON from navigator.sendBeacon or fetch keepalive) ----------
// body: { e: 'enter'|'beat'|'exit'|'tel'|'ask'|'seen'|'tap', id, p: path, r: referrer, u: { s, m, c }, s: seconds, h: host, c: 'call'|'talk'|'chat'|'book' }
async function record(f, req, body, ip) {
  const ua = header(req, 'user-agent');
  if (isBot(ua)) return { ok: true, skip: 'bot' };
  const now = Date.now();
  const mine = (hits.get(ip) || []).filter(t => now - t < 600000);
  if (mine.length >= 120) return { ok: false, skip: 'slow' };
  mine.push(now); hits.set(ip, mine); if (hits.size > 5000) hits.clear();

  const b = body || {};
  const id = String(b.id || '');
  if (!/^[a-z0-9]{8,32}$/i.test(id)) return { ok: false, skip: 'id' };
  const u0 = b.u || {};
  if (b.e === 'seen' || b.e === 'tap') {
    // A button came on screen, or a Talk or Book button was tapped: a day total only, no row.
    const kind = String(b.c || '');
    if (CTA.indexOf(kind) < 0 || (b.e === 'tap' && kind === 'call') || !litePath(b.p)) return { ok: false, skip: 'cta' };
    const st = SITES[hostOf('https://' + String(b.h || '').toLowerCase())] || SITES[hostOf(header(req, 'origin'))] || 'AVA';
    const day = ctDay(now), y = await dayOf(f, day);
    ctaBump(y, st, kind, b.e === 'tap' ? 1 : 0, !!aiOf(hostOf(b.r), u0.s));
    if (!y.dirty) { y.dirty = true; y.firstDirty = now; }
    await flush(f, day, false);
    return { ok: true };
  }
  const e = b.e === 'beat' || b.e === 'exit' || b.e === 'tel' || b.e === 'ask' ? b.e : 'enter';
  const info = pathInfo(b.p) || (e === 'tel' || e === 'ask' || aiOf(hostOf(b.r), u0.s) ? litePath(b.p) : null);
  if (!info) return { ok: false, skip: 'path' };
  const site = SITES[hostOf('https://' + String(b.h || '').toLowerCase())] || SITES[hostOf(header(req, 'origin'))] || 'AVA';
  const secs = Math.max(0, Math.min(6 * 3600, Math.round(Number(b.s) || 0)));

  const d = ctDay(now);
  const x = await dayOf(f, d);
  let r = x.items.get(id);
  if (!r) {
    // A beat or exit whose enter is on another instance or yesterday's file still makes a row.
    const ref = hostOf(b.r);
    const u = b.u || {};
    r = { id, at: now - secs * 1000, last: now, s: secs, path: info.path, room: info.room, hot: info.hot, site,
      ref: ref && ref !== hostOf('https://' + String(b.h || '')) ? ref : '',
      utm: { source: word(u.s), medium: word(u.m), campaign: word(u.c) },
      dev: device(ua),
      city: clip(deURI(header(req, 'x-vercel-ip-city')), 40), region: clip(header(req, 'x-vercel-ip-country-region'), 8), country: clip(header(req, 'x-vercel-ip-country'), 4) };
    const ai = aiOf(r.ref, r.utm.source);
    if (ai) r.ai = ai;
    if (!r.utm.source && !r.utm.medium && !r.utm.campaign) delete r.utm;
    x.items.set(id, r);
    if (info.hot === 'room') x.urgent = true;
  }
  r.last = now; r.s = Math.max(r.s || 0, secs);
  if (e === 'tel') { r.tel = Math.min(50, (r.tel || 0) + 1); x.urgent = true; ctaBump(x, site, 'call', 1, !!aiOf(hostOf(b.r), u0.s) || !!r.ai); }
  else if (e === 'ask') r.ask = Math.min(50, (r.ask || 0) + 1);   // Ask box use: a count only, never the question
  else if (e === 'exit') { r.left = true; if (info.hot === 'room') x.urgent = true; } else if (e === 'beat') r.left = false;
  if (!x.dirty) { x.dirty = true; x.firstDirty = now; }
  await flush(f, d, false);
  return { ok: true, clarity: clarityId() };
}

function clarityId() { const v = String(process.env.CLARITY_PROJECT_ID || '').trim(); return /^[a-z0-9]{6,16}$/i.test(v) ? v : ''; }

// ---- owner: GET /api/hq?op=visits (passcode token) -------------------------------------------------------
async function feed(f) {
  const now = Date.now();
  const list = [];
  for (const d of [ctDay(now), ctDay(now - 86400000)]) {
    const x = await dayOf(f, d, true);
    if (x.dirty) await flush(f, d, false);
    x.items.forEach(r => list.push(r));
  }
  list.sort((a, b) => b.at - a.at);
  const items = list.slice(0, 200).map(r => Object.assign({}, r, { live: !r.left && now - r.last < 45000 }));
  const today = ctDay(now);
  const t = list.filter(r => ctDay(r.at) === today);
  const tx = days.get(today), cta = tx ? ctaAdd((tx.batches || []).reduce((t, b) => ctaAdd(t, b.add), ctaAdd({}, tx.cta)), tx.ctaNew) : {};
  return {
    ok: true, at: new Date(now).toISOString(), stored: !!token(), clarity: !!clarityId(), items,
    today: { visits: t.length, rooms: t.filter(r => r.hot === 'room').length, live: items.filter(r => r.live).length,
      pricing: t.filter(r => r.hot === 'pricing').length, book: t.filter(r => r.hot === 'book').length,
      tel: t.reduce((n, r) => n + (r.tel || 0), 0),
      ask: t.reduce((n, r) => n + (r.ask || 0), 0),
      aiTel: t.reduce((n, r) => n + (r.ai ? (r.tel || 0) : 0), 0),
      ai: t.reduce((o, r) => { if (r.ai) o[r.ai] = (o[r.ai] || 0) + 1; return o; }, {}),
      cta, read: !!(tx && tx.loaded) }   // read: false = today's saved counts could not be read, so a 0 here is not a count
  };
}

module.exports = { record, feed, pathInfo, litePath, device, isBot, aiOf, _days: days, _reset: () => { days.clear(); hits.clear(); puts = { day: '', n: 0 }; newInst(); } };
