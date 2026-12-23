// log.js · private question log for the Ask box. Dec 22 2026 (hardened 11:31 PM brief). Plain Node, no packages.
// OFF unless ASK_LOG_LIVE=true and the private Blob store token (BLOB_READ_WRITE_TOKEN) is set. Off means: nothing is
// kept in memory and nothing is written.
// What is kept, by LOG_MODE:
//   "intent_only" (the default, and what any other value means): { at, brand, mode, id } where id is the matched card
//       id or intent name. The visitor's words are never stored.
//   "scrubbed_text": the same, plus q with every email and every run of digits removed first. Needs Shane's word and a
//       /privacy line before it is ever set.
// Never kept in any mode: an IP address, a user agent, a name, a phone number, an email or the answer text.
// Store: one JSON file per Central-time day at hq/chats/<YYYY-MM-DD>.json in the same private store /hq/ reads.
// Writes are batched (10 questions or 60 seconds), capped at MAX_PUTS a day per instance, and run ONE AT A TIME: every
// read-then-write waits for the one before it, so two requests that land together can never both read the old file
// and overwrite each other's rows.
'use strict';
const API = 'https://vercel.com/api/blob/';
const MAX_PUTS = 60, MAX_PER_DAY = 2000, BATCH = 10, WAIT = 60000;
// after a failed read the store is left alone for 30 s, then 60 s, 2 minutes, up to 10 minutes; one good read clears it
const BACK_MIN = 30000, BACK_MAX = 600000;
let fails = 0, holdUntil = 0;
let buf = [], lastPut = 0, puts = { day: '', n: 0 };
let chain = Promise.resolve();   // the in-flight write line: one flush at a time per instance

const live = () => process.env.ASK_LOG_LIVE === 'true' && !!token();
const mode = () => (process.env.LOG_MODE === 'scrubbed_text' ? 'scrubbed_text' : 'intent_only');
function token() { const t = String(process.env.BLOB_READ_WRITE_TOKEN || '').trim(); return /^vercel_blob_rw_[A-Za-z0-9]+_/.test(t) ? t : ''; }
const storeId = t => t.split('_')[3] || '';
const ctDay = ms => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
// emails first, then anything that looks like a phone, card or account number, then any leftover digit run of 3 or more
function scrub(q) {
  return String(q || '').replace(/[A-Za-z0-9._%+-]+\s*(@|\(at\)|\sat\s)\s*[A-Za-z0-9.-]+\.[A-Za-z]{2,}/gi, '[email]')
    .replace(/\+?\d[\d\s().-]{5,}\d/g, '[number]').replace(/\d{3,}/g, '[number]').replace(/\s+/g, ' ').trim().slice(0, 600);
}
const slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9_-]+/g, '').slice(0, 60);
async function get(f, path) {
  const t = token(); const c = new AbortController(); const k = setTimeout(() => c.abort(), 4000);
  try {
    const r = await f('https://' + storeId(t) + '.private.blob.vercel-storage.com/' + path + '?cache=0', { headers: { authorization: 'Bearer ' + t }, signal: c.signal });
    if (r.status === 404) return [];
    if (!r.ok) return null;
    const j = await r.json(); return Array.isArray(j) ? j : (Array.isArray(j && j.items) ? j.items : []);
  } catch (e) { return null; } finally { clearTimeout(k); }
}
async function put(f, path, obj) {
  const t = token(); const c = new AbortController(); const k = setTimeout(() => c.abort(), 6000);
  try {
    const r = await f(API + '?' + new URLSearchParams({ pathname: path }).toString(), { method: 'PUT', body: JSON.stringify(obj), signal: c.signal,
      headers: { authorization: 'Bearer ' + t, 'x-api-version': '13', 'x-vercel-blob-store-id': storeId(t), 'x-vercel-blob-access': 'private',
        'x-content-type': 'application/json', 'x-add-random-suffix': '0', 'x-allow-overwrite': '1', 'x-cache-control-max-age': '60' } });
    return r.ok;
  } catch (e) { return false; } finally { clearTimeout(k); }
}
// One read-then-write. Only ever runs from the chain below, so it never overlaps itself.
async function flush(force) {
  const now = Date.now(); const day = ctDay(now);
  if (puts.day !== day) puts = { day, n: 0 };
  const mine = buf.filter(x => ctDay(x.at) === day);
  if (!mine.length || puts.n >= MAX_PUTS) return;
  if (!force && mine.length < BATCH && now - lastPut < WAIT) return;
  if (now < holdUntil) return;                                          // backing off: the batch stays queued
  const f = module.exports._fetch || fetch; const path = 'hq/chats/' + day + '.json';
  const old = await get(f, path); if (old === null) {                                                    // store busy: back off, the batch stays queued
    holdUntil = Date.now() + Math.min(BACK_MAX, BACK_MIN * Math.pow(2, fails)); fails += 1; return;
  }
  fails = 0; holdUntil = 0;
  buf = buf.filter(x => mine.indexOf(x) < 0);                           // rows that arrived during the read stay queued
  lastPut = now; puts.n += 1;
  if (!(await put(f, path, old.concat(mine).slice(-MAX_PER_DAY)))) buf = mine.concat(buf);
}
// Called once per answered question. id is the matched card id or intent name ('' when none).
function add(q, brand, how, id) {
  if (!live()) return Promise.resolve(false);
  const row = { at: Date.now(), brand: slug(brand), mode: slug(how), id: slug(id) };
  if (mode() === 'scrubbed_text') row.q = scrub(q);
  buf.push(row);
  if (buf.length > 500) buf = buf.slice(-500);
  chain = chain.then(() => flush(false)).catch(() => {});
  return chain.then(() => true);
}
module.exports = { add, scrub, live, mode };
module.exports._fetch = null;
module.exports._flush = () => (chain = chain.then(() => flush(true)).catch(() => {})); // tests only
