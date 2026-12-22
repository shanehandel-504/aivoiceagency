// tools/tests/lib/mail-engine.mjs · Dec 22 2026 · reads tools/gmail-drafter/live/drafter.sdk.js and runs its wires offline.
// No network and no Gmail: the caller hands in a world with call(node, value, calls). Used by the tests and by the ZZ-TEST drill.
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';

export function loadMail(file) {
  const src = readFileSync(file, 'utf8').replace(/^import .*$/m, '').replace('export default workflow(', 'return workflow(');
  const nodes = [], edges = [], head = (x) => x.head || x, tail = (x) => x.tail || x, link = (a, o, b) => { if (!edges.some((e) => e[0] === a.name && e[1] === o && e[2] === b.name)) edges.push([a.name, o, b.name]); };
  const mk = (type) => (d) => { const n = { name: d.config.name, type: type || d.type, version: d.version, config: d.config, p: d.config.parameters, output: d.output }; nodes.push(n);
    n.to = (x) => { link(n, 0, head(x)); return { head: n, tail: tail(x) }; }; n.onTrue = (x) => { link(n, 0, head(x)); return n; }; n.onFalse = (x) => { link(n, 1, head(x)); return n; }; return n; };
  const wf = (id, name, o) => { const w = { id, name, settings: o.settings, nodes, edges, cur: null, add(x) { w.cur = x; return w; }, to(x) { link(tail(w.cur), 0, head(x)); w.cur = x; return w; } }; return w; };
  return new Function('workflow', 'node', 'trigger', 'sticky', 'newCredential', 'ifElse', 'expr', src)(wf, mk(), mk(), (t) => ({ name: 'note', note: t }), (name, id) => ({ name, id }), mk('n8n-nodes-base.if'), (s) => '=' + s);
}

// A stand-in for the automation engine, close to the real one: it runs the graph depth first (top branch first), keeps every item's link to the
// item it came from, runs a step again only when its first answer holds an error, and gives a failed table step's own input back with .error on it.
export function mailRun(w, world) {
  const by = Object.fromEntries(w.nodes.map((n) => [n.name, n])), runs = {}, calls = { model: [], gmail: [], cards: [], rows: [], hits: {}, order: [], alarm: '' }; world.calls = calls;
  const val = (s, $json) => { if (typeof s !== 'string' || s[0] !== '=') return s; const run = (e) => new Function('$json', '$vars', 'return (' + e + ')')($json, { HQ_FEED_URL: 'https://hq.example.test/api/hq?op=responder-ingest', HQ_FEED_SECRET: 'x' }); const whole = s.match(/^=\{\{([\s\S]*)\}\}$/); if (whole && whole[1].indexOf('{{') < 0) return run(whole[1]); return s.slice(1).replace(/\{\{([\s\S]*?)\}\}/g, (m, e) => run(e)); };
  const trace = (it, name) => { let x = it; while (x) { if (x.node === name) return x; x = x.src; } throw new Error('no link back to ' + name); };
  const got = (nm, o, r) => { const l = runs[nm]; if (!l) throw new Error('Node "' + nm + '" has not been executed'); const one = l[r == null ? l.length - 1 : r]; if (!one) throw new Error('Run ' + r + ' of node "' + nm + '" not found'); return o == null ? one.flat() : one[o] || []; };
  function exec(name, input) {
    const n = by[name]; let outs; calls.hits[name] = (calls.hits[name] || 0) + 1; calls.order.push(name); assert.ok(calls.order.length < 300, 'the run goes in circles');
    if (n.type.endsWith('gmailTrigger')) outs = [world.mails.map((json) => ({ json }))];
    else if (n.type.endsWith('.code')) {
      const $ = (nm) => ({ all: (o, r) => got(nm, o, r), first: (o, r) => got(nm, o, r)[0], itemMatching: (i) => trace(input[i], nm), isExecuted: !!runs[nm] });
      const r = new Function('$', '$input', '$getWorkflowStaticData', n.p.jsCode)($, { all: () => input, first: () => input[0] }, () => world.store); outs = [r.map((x) => ({ json: x.json, src: x.pairedItem ? input[x.pairedItem.item] : null }))];
    } else if (n.type.endsWith('.if')) { const c = n.p.conditions.conditions[0].leftValue, t = [], f = []; for (const it of input) (val(c, it.json) === true ? t : f).push({ json: it.json, src: it }); outs = [t, f]; }
    else if (n.type.endsWith('.wait')) outs = [(n.config.executeOnce ? input.slice(0, 1) : input).map((it) => ({ json: it.json, src: it }))];
    else if (n.type.endsWith('.dataTable')) outs = [input.map((it) => {
      const row = Object.fromEntries(Object.entries(n.p.columns.value).map(([k, v]) => [k, val(v, it.json)])); for (const c of n.p.filters.conditions) assert.ok(String(val(c.keyValue, it.json)).trim(), 'a blank key would match every row');
      calls.saves = (calls.saves || 0) + 1; if (world.table && world.table(row, calls.saves) === false) return { json: it.json, error: new Error('table down'), src: it };
      const old = calls.rows.find((r) => n.p.filters.conditions.every((c) => r[c.keyName] === val(c.keyValue, it.json))); if (old) return { json: Object.assign(old, row), src: it };
      const nu = Object.assign({ id: calls.rows.length + 1 }, row); calls.rows.push(nu); return { json: nu, src: it }; })];
    else {
      const inp = n.config.executeOnce ? input.slice(0, 1) : input, max = n.config.retryOnFail ? n.config.maxTries : 1; let r;
      for (let k = 0; k < max; k++) {
        if (k) calls.hits[name]++;
        r = inp.map((it) => { let json = world.call(n, (s) => val(s, it.json), calls); if (n.type.endsWith('httpRequest') && n.p.options.response.response.neverError !== true && !(json.statusCode >= 200 && json.statusCode < 300)) json = { error: { message: 'Request failed with status code ' + json.statusCode } }; return { json, src: it }; });
        if (!r[0] || r[0].json.error == null) break;
      }
      if (n.type.includes('openAi') && world.shuffle) r = r.reverse();                    // answers may come back in any order; the link is what counts
      outs = [r];
    }
    outs = outs.map((l) => l.map((x) => Object.assign(x, { node: name }))); (runs[name] = runs[name] || []).push(outs);
    const next = w.edges.filter((e) => e[0] === name && (outs[e[1]] || []).length).map((e) => ({ to: e[2], items: outs[e[1]], at: by[e[2]].config.position })); next.sort((a, b) => a.at[1] - b.at[1] || a.at[0] - b.at[0]);
    for (const x of next) exec(x.to, x.items);
  }
  try { exec(w.nodes[0].name, []); } catch (e) { if (!/^Needs a person: /.test(e.message)) throw e; calls.alarm = e.message; }
  return calls;
}
