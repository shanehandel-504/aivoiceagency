// api/_hq/checks.js · "Live Google Checks Run During Calls" on AVA HQ Pulse (Dec 20 2026). Plain Node, no packages.
// Served only through /api/hq (api/_hq/index.js), so the project keeps its 12 functions. It stores and shows rows. It sends nothing.
//   POST /api/hq?op=check-ingest   Authorization: Bearer <feed secret>   one finished live check -> { ok, stored }
//   GET  /api/hq?op=live-checks    Authorization: Bearer <owner token>   -> { ok, items, stored }
// Same feed secret and same private store as the Inbox. Newest 60 rows. No caller name or number is kept.
'use strict';

const { ingestOk, _store } = require('./inbox.js');
const store = _store('hq/live-checks.json', 60);
const t = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);
const num = v => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Math.round(Number(v)));

function clean(b) {
  b = b && typeof b === 'object' ? b : {};
  return { at: Date.now(), call: t(b.call_id, 80).slice(-6), brand: ['ava', 'aic', 'ai100x'].includes(b.brand) ? b.brand : 'ava', test: b.test === true || b.test === 'true',
    from: t(b.from, 120), to: t(b.to, 120), miles: num(b.miles), minutes: num(b.minutes), traffic: b.traffic === true,
    weather: t(b.weather, 240), hub: t(b.hub, 80), source: t(b.source, 40) };
}
async function ingest(f, req, body) {
  if (!ingestOk(req)) return { code: 401, body: { ok: false, reason: 'unauthorized' } };
  const row = clean(body);
  if (!row.from) return { code: 400, body: { ok: false, reason: 'empty' } };
  const w = await store.change(f, list => [row].concat(list.filter(x => !(x.call === row.call && x.from === row.from && x.to === row.to))));
  return w.ok ? { code: 200, body: { ok: true, stored: w.stored } } : { code: 503, body: { ok: false, reason: w.reason } };
}
async function feed(f) { const c = await store.load(f); return { ok: true, stored: c.stored, items: c.list.slice(0, 30) }; }
module.exports = { ingest, feed, clean };
