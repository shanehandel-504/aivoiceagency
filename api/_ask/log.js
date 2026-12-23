// log.js · private question log for the Ask box. Dec 22 2026. Plain Node, no packages, no automation runs.
// OFF unless ASK_LOG_LIVE=true and the private Blob store token (BLOB_READ_WRITE_TOKEN) is set.
// What is kept: { at, brand, mode, q } where q has every email and every run of digits removed first.
// Never kept: an IP address, a user agent, a name, a phone number, an email or the answer text.
// Store: one JSON file per Central-time day at hq/chats/<YYYY-MM-DD>.json in the same private store /hq/ reads.
// Writes are batched (10 questions or 60 seconds) and capped at MAX_PUTS a day per instance.
'use strict';
const API = 'https://vercel.com/api/blob/';
const MAX_PUTS = 60, MAX_PER_DAY = 2000, BATCH = 10, WAIT = 60000;
let buf = [], lastPut = 0, puts = { day: '', n: 0 };

const live = () => process.env.ASK_LOG_LIVE === 'true' && !!token();
function token() { const t = String(process.env.BLOB_READ_WRITE_TOKEN || '').trim(); return /^vercel_blob_rw_[A-Za-z0-9]+_/.test(t) ? t : ''; }
const storeId = t => t.split('_')[3] || '';
const ctDay = ms => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
// emails first, then anything that looks like a phone, card or account number, then any leftover digit run of 3 or more
function scrub(q) {
  return String(q || '').replace(/[A-Za-z0-9._%+-]+\s*(@|\(at\)|\sat\s)\s*[A-Za-z0-9.-]+\.[A-Za-z]{2,}/gi, '[email]')
    .replace(/\+?\d[\d\s().-]{5,}\d/g, '[number]').replace(/\d{3,}/g, '[number]').replace(/\s+/g, ' ').trim().slice(0, 600);
}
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
// Called once per answered question. Returns fast; a write happens only when a batch is due.
async function add(q, brand, mode) {
  if (!live()) return false;
  const now = Date.now(); const day = ctDay(now);
  buf.push({ at: now, brand, mode, q: scrub(q) });
  if (buf.length > 500) buf = buf.slice(-500);
  if (puts.day !== day) puts = { day, n: 0 };
  if ((buf.length < BATCH && now - lastPut < WAIT) || puts.n >= MAX_PUTS) return true;
  const f = module.exports._fetch || fetch; const path = 'hq/chats/' + day + '.json';
  const old = await get(f, path); if (old === null) return true;       // store busy: keep the batch for the next try
  const mine = buf.filter(x => ctDay(x.at) === day); buf = buf.filter(x => ctDay(x.at) !== day);
  lastPut = now; puts.n += 1;
  if (!(await put(f, path, old.concat(mine).slice(-MAX_PER_DAY)))) buf = mine.concat(buf);
  return true;
}
module.exports = { add, scrub, live };
module.exports._fetch = null;
