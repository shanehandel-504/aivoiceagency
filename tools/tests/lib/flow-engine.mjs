// tools/tests/lib/flow-engine.mjs · Dec 22 2026 · reads the automation files in tools/responder-v2/live and runs their wires offline.
// It is a small copy of the automation engine: no network, no sends, every table is a list in memory. Used by the tests and by the ZZ-TEST drill.
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const J = JSON.stringify;

export function load(file) {   // a tiny copy of the builder: nodes and wires, nothing else. file: a URL or a path
  const src = readFileSync(file, 'utf8'), nodes = [], wires = [];
  const mk = (kind) => (d) => { const n = { type: d.type || (kind === 'ifElse' ? 'n8n-nodes-base.if' : kind), version: d.version, name: d.config.name, config: d.config, p: d.config.parameters || {}, output: d.output }; nodes.push(n); const H = { n, tail: { n, i: 0 } }; H.to = (x) => chain(H, x); H.onTrue = (x) => { wire({ n, i: 0 }, x); return H; }; H.onFalse = (x) => { wire({ n, i: 1 }, x); return H; }; return H; };
  const wire = (from, x) => wires.push([from.n.name, from.i, x.n.name]), chain = (a, b) => { wire(a.tail, b); const C = { n: a.n, tail: b.tail }; C.to = (x) => chain(C, x); return C; };
  const W = { groups: [] }; let cur = null; W.add = (x) => { cur = x.tail || null; return W; }; W.to = (x) => { wire(cur, x); cur = x.tail; return W; }; W.group = (name, members) => { W.groups.push([name, members.map((m) => m.n.name)]); return W; };
  const make = new Function('workflow', 'node', 'trigger', 'sticky', 'ifElse', 'expr', src.replace(/^import .*$/m, '').replace('export default ', 'return ')); make((id, name, o) => Object.assign(W, { name, settings: o.settings }), mk('node'), mk('trigger'), () => ({}), mk('ifElse'), (s) => '=' + s);
  const at = (n) => nodes.find((x) => x.name === n).config.position;   // the engine runs the branches of one step from top to bottom
  return { src, nodes, wires, name: W.name, settings: W.settings, groups: W.groups, node: (n) => nodes.find((x) => x.name === n), next: (n, i = 0) => wires.filter((w) => w[0] === n && w[1] === i).map((w) => w[2]).sort((a, b) => { const [ax, ay] = at(a), [bx, by] = at(b); return ay - by || ax - bx; }), before: (n) => wires.filter((w) => w[2] === n) };
}

// A small runner for the wires above, true to the engine where it matters (read in its source, Dec 22 2026):
// · a table step that fails and may go on hands over the item it was GIVEN, with "error" beside the data, and is never tried again;
// · a step that breaks before it even runs (a bad login, a bad expression) and may go on hands over what it was given, with no mark at all;
// · a web step is tried again only when it reports json.error, so never with "never error" on and a plain 500;
// · a step that must stop the run is tried again, then the run fails and the error workflow (our alarm) hears of it.
export async function run(w, item, env) {
  const done = new Map(), times = new Map(), res = { reply: null, ran: [], web: [], alarm: null }, exec = String(env.run || 1), STOPPED = {}; let turn = 0; env.hits = env.hits || {};
  const $ = (n) => { assert.ok(w.node(n), 'no step called ' + n); const need = () => { if (!done.has(n)) throw new Error('Node "' + n + '" has not run'); return done.get(n); }; return { first: () => need()[0], all: () => need(), get item() { return need()[0]; }, isExecuted: done.has(n) }; };
  const val = (v, item) => { if (typeof v !== 'string' || v[0] !== '=') return v; const s = v.slice(1), ev = (c) => new Function('$', '$json', '$vars', '$execution', '$now', '$runIndex', 'return (' + c + ')')($, item.json, env.vars, { id: exec }, { toISO: () => new Date().toISOString() }, turn);
    const whole = /^\{\{((?:(?!\}\}).)*)\}\}$/s.exec(s); return whole ? ev(whole[1]) : s.replace(/\{\{((?:(?!\}\}).)*)\}\}/gs, (m, c) => String(ev(c))); };
  const deep = (v, item) => (Array.isArray(v) ? v.map((x) => deep(x, item)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x, item)])) : val(v, item));
  const like = (cell, pat) => new RegExp('^' + pat.split('%').map((x) => x.replace(/[^\w]/g, '\\$&')).join('.*') + '$').test(String(cell == null ? '' : cell));
  const hit = (r, p) => p.filters.conditions[p.matchType === 'anyCondition' ? 'some' : 'every']((c) => { if (c.keyValue === '' || c.keyValue === undefined) throw new Error('blank filter'); return c.condition === 'like' ? like(r[c.keyName], c.keyValue) : c.condition === 'lt' ? r[c.keyName] < Number(c.keyValue) : String(r[c.keyName] == null ? '' : r[c.keyName]) === String(c.keyValue); });
  const withId = (T, r) => Object.assign({ id: T.indexOf(r) + 1 }, r), once = (n, items) => (n.config.executeOnce ? items.slice(0, 1) : items);
  async function step(n, items) {   // one step with the engine's own tries around it
    const tries = n.config.retryOnFail ? n.config.maxTries || 3 : 1, stops = !n.config.onError; let out;
    for (let i = 1; i <= tries; i++) { env.hits[n.name] = (env.hits[n.name] || 0) + 1;
      try { out = env.down && n.type.endsWith('dataTable') && env.down(n.name, env.hits[n.name]) ? once(n, items).map((x) => ({ json: x.json, error: { message: 'down' } })) : await act(n, items); } catch (e) { if (n.name !== 'Raise the alarm') throw e; res.alarm = String(e.message); throw STOPPED; }
      if (stops && n.type.endsWith('dataTable') && out.some((x) => x.error)) { if (i < tries) continue; res.alarm = n.name + ' failed'; throw STOPPED; }
      if (!(out[0] && out[0].json && out[0].json.error !== undefined)) break; }
    return out;
  }
  async function act(n, items) {
    const t = n.type.split('.').pop(); if (env.crash && env.crash(n.name)) { assert.equal(n.config.onError, 'continueRegularOutput', n.name); return items; }
    if (t === 'code') { const all = await new Function('$input', '$', '$vars', '$execution', '$getWorkflowStaticData', 'return (async () => {' + n.p.jsCode + '})()')({ first: () => items[0], all: () => items }, $, env.vars, { id: exec }, () => env.data); return JSON.parse(J(all)); }
    if (t === 'wait') { if (env.wait) await env.wait(n, items); return items; } const out = [];
    for (const it of once(n, items)) {
      const p = deep(n.p, it);
      if (t === 'respondToWebhook') { res.reply = { status: p.options.responseCode, body: JSON.parse(p.responseBody) }; out.push(it); }
      else if (t === 'openAi') { env.asked = (env.asked || []).concat([p.responses.values]); out.push({ json: env.model }); }
      else if (t === 'dataTable') { const T = env.tables[p.dataTableId.value]; assert.ok(T, 'table ' + p.dataTableId.value);
        const rows = p.operation === 'insert' ? [] : T.filter((r) => hit(r, p)), add = p.operation === 'insert' || (p.operation === 'upsert' && !rows.length);
        if (add) { const r = Object.assign({ createdAt: T.length }, p.columns.value); T.push(r); rows.push(r); } else if (p.operation === 'update' || p.operation === 'upsert') rows.forEach((r) => Object.assign(r, p.columns.value)); else if (p.orderBy) rows.sort((a, b) => (b[p.orderByColumn] || 0) - (a[p.orderByColumn] || 0));
        const made = rows.slice(0, p.limit || 50).map((r) => ({ json: withId(T, r) })); if (p.operation === 'deleteRows') rows.forEach((r) => T.splice(T.indexOf(r), 1)); out.push(...made); }
      else { const h = Object.fromEntries((p.headerParameters || { parameters: [] }).parameters.map((x) => [x.name.toLowerCase(), x.value])), q = { name: n.name, method: p.method, url: p.url, headers: h, body: p.sendBody ? JSON.parse(p.jsonBody) : null }; res.web.push(q); try { const a = JSON.parse(J(await env.web(q))); out.push(p.options.response.response.neverError === false && !(a.statusCode >= 200 && a.statusCode < 300) ? { json: { error: { message: 'http ' + a.statusCode } } } : { json: a }); } catch (e) { if (e instanceof assert.AssertionError) throw e; out.push({ json: { error: 'network' } }); } }
    }
    return out;
  }
  async function visit(n, items) {
    let out = [items], T = n.type.split('.').pop(); res.ran.push(n.name); assert.ok(res.ran.length < 200, 'the run never ends'); turn = times.get(n.name) || 0; times.set(n.name, turn + 1);
    if (T === 'if') { const yes = [], no = []; for (const it of items) (val(n.p.conditions.conditions[0].leftValue, it) === true ? yes : no).push(it); out = [yes, no]; } else if (T !== 'webhook') { let o = await step(n, items); if (!o.length && n.config.alwaysOutputData) o = [{ json: {} }]; out = [o]; }
    done.set(n.name, out.flat()); for (let i = 0; i < out.length; i++) if (out[i].length) for (const nx of w.next(n.name, i)) await visit(w.node(nx), out[i]);
  }
  try { await visit(w.nodes[0], [{ json: item }]); } catch (e) { if (e !== STOPPED) throw e; } return res;
}

// The private card store as our server sees it: one file, one version mark (ETag), a write that carries an old mark is refused.
// slow: a small random delay on every call, so writers that start together really do cross. S.crossed counts the refused writes.
export function board(slow = 0) {
  const S = { files: {}, tags: {}, pings: [], crossed: 0, writes: 0 }, nap = () => new Promise((r) => setTimeout(r, Math.random() * slow));
  S.f = async (url, q = {}) => {
    url = String(url); if (/\/hq-approve-send-v1$/.test(url)) { S.pings.push(JSON.parse(q.body)); if (S.onPing) S.onPing(JSON.parse(q.body)); return { ok: true, status: 200, json: async () => ({ ok: true }) }; }
    assert.match(url, /blob/, 'the server called something that is not the card store: ' + url.replace(/\?.*/, '')); const file = /responder-meter/.test(url) ? 'meter' : /responder-(?:feed|inbox)|inbox/.test(url) ? 'cards' : 'other'; if (slow) await nap();
    if (q.method === 'PUT') { const m = q.headers['x-if-match'], old = S.tags[file]; if ((m && m !== String(old)) || (old && q.headers['x-allow-overwrite'] === '0')) { S.crossed++; return { ok: false, status: 412 }; } S.files[file] = JSON.parse(q.body).items; S.tags[file] = (old || 0) + 1; S.writes++; return { ok: true, status: 200 }; }
    if (!S.tags[file]) return { ok: false, status: 404 };
    const items = JSON.parse(J(S.files[file])), tag = String(S.tags[file]); return { ok: true, status: 200, headers: { get: (h) => (String(h).toLowerCase() === 'etag' ? tag : null) }, json: async () => ({ items }) };
  };
  return S;
}
