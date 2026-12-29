// api/_hq/usage.js · the Usage tab on AVA HQ (Dec 28 2026). Plain Node, no packages. How much of the week each AI account has used.
// Served only through /api/hq (api/_hq/index.js), so the project keeps its 12 functions. It stores and shows readings. It sends nothing.
//   GET  /api/hq?op=usage          Authorization: Bearer <owner token>   -> { ok, title, stored, accounts, recent, limits, now }
//   POST /api/hq?op=usage          Authorization: Bearer <owner token>   one reading typed in on the page -> the same answer
//   POST /api/hq?op=usage-ingest   Authorization: Bearer <feed secret>   one reading from a work room or a reader script, or { action:'read' }
// A reading: { account: 'a1'|'a2', week: 0-100, model?: 0-100, resets?: ISO time, read?: ISO time, src?: 'room'|'auto' }
// Every number is one somebody or something read. Nothing here is worked out or guessed, and each one carries the time it was read.
// No reading, account email or key is ever in this file or the repo: readings live in the same private store as the Inbox.
'use strict';

const { ingestOk, _store } = require('./inbox.js');
const store = _store('hq/ai-usage.json', 400);
const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR, WEEK = 7 * DAY;
const ACCOUNTS = [
  { id: 'a1', name: 'Account 1', where: 'Right PC', day: 'Tuesday' },
  { id: 'a2', name: 'Account 2', where: 'Left PC', day: 'Thursday' }
];
const LIMITS = { ready: 80, switch: 95, oldAfter: 2 * HOUR };   // get the handoff ready · move to the other account · a number this old says so
const TITLE = 'Claude weekly usage', MODEL = 'Fable';
const WHERE = 'Open the Claude app on that account, then Settings, then Usage. Type the "All models" number under Weekly limits.';

const pct = v => { if (typeof v === 'string') v = v.trim() === '' ? NaN : Number(v); return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100 ? Math.round(v) : null; };
const blank = v => v === undefined || v === null || v === '';
// A time must say which zone it is in. "2026-12-31T10:00" would be read as the server's zone, six hours off for the owner.
const when = v => { const s = String(v); return /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:\d\d)$/.test(s) ? Date.parse(s) : NaN; };

// One reading in one clean shape, or the reason it was refused.
function clean(b, src, now) {
  b = b && typeof b === 'object' ? b : {};
  if (!ACCOUNTS.some(a => a.id === b.account)) return { why: 'account' };
  const week = pct(b.week); if (week === null) return { why: 'week' };
  const model = blank(b.model) ? null : pct(b.model); if (!blank(b.model) && model === null) return { why: 'model' };
  const read = blank(b.read) ? now : when(b.read);
  if (!(read <= now + 5 * MIN && read > now - WEEK)) return { why: 'read' };
  let resets = null;
  if (!blank(b.resets)) { resets = when(b.resets); if (!(resets > read && resets <= read + WEEK + HOUR)) return { why: 'resets' }; }
  return { row: { account: b.account, week, model, resets, read: Math.min(read, now), at: now, src } };
}
async function save(f, body, src) {
  const now = Date.now(), c = clean(body, src, now);
  if (!c.row) return { code: 400, body: { ok: false, reason: c.why } };
  // The same reading sent twice is kept once.
  const w = await store.change(f, list => (list.some(x => x.account === c.row.account && x.read === c.row.read && x.week === c.row.week && x.model === c.row.model && x.resets === c.row.resets && x.src === src) ? null : [c.row].concat(list)));
  if (!w.ok) return { code: 503, body: { ok: false, reason: w.reason } };
  return { code: 200, body: await feed(f) };
}
// The next reset after a time, from the newest reset anybody typed or read for that account. It is a weekly clock, so it rolls by 7 days.
function nextReset(rows, now) {
  const r = rows.find(x => x.resets); if (!r) return null;
  return r.resets > now ? r.resets : r.resets + Math.ceil((now - r.resets + 1) / WEEK) * WEEK;
}
function state(row, next, now) {
  if (!row) return 'none';
  if (row.resets ? row.resets <= now : next ? row.read < next - WEEK : now - row.read >= WEEK) return 'reset';   // the week it was read in is over
  return row.week >= LIMITS.switch ? 'switch' : row.week >= LIMITS.ready ? 'ready' : 'ok';
}
async function feed(f) {
  const c = await store.load(f), now = Date.now();
  const rows = c.list.slice().sort((a, b) => b.read - a.read || b.at - a.at);
  const accounts = ACCOUNTS.map(a => {
    const mine = rows.filter(x => x.account === a.id), r = mine[0] || null, next = nextReset(mine, now), st = state(r, next, now);
    return Object.assign({}, a, { state: st, week: r ? r.week : null, model: r ? r.model : null, read: r ? r.read : null, src: r ? r.src : null, resets: next, old: !!r && st !== 'reset' && now - r.read > LIMITS.oldAfter });
  });
  return { ok: true, title: TITLE, modelName: MODEL, where: WHERE, stored: c.stored, readable: c.state !== 'failed', now, limits: LIMITS, accounts,
    recent: rows.slice(0, 12).map(x => ({ account: x.account, week: x.week, model: x.model, read: x.read, src: x.src })) };
}
async function ingest(f, req, body) {
  if (!ingestOk(req)) return { code: 401, body: { ok: false, reason: 'unauthorized' } };
  if (body && body.action === 'read') return { code: 200, body: await feed(f) };
  return save(f, body, body && body.src === 'auto' ? 'auto' : 'room');
}
module.exports = { feed, save, ingest, clean, nextReset, state, _reset: () => store._reset() };
