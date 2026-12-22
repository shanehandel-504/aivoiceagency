// Put one Code node into a live n8n workflow, or put a saved copy back. Uses the REST route; the key comes from the vault (N8N_API_KEY) and is never printed.
//   node n8n-code-node.mjs set <workflow id> "<node name>" <code file> "<runs after this node>" <backup folder> [--go]
//        [--body "<respond node>=<text file>"]   also puts new text in one respond node, in the same single publish
//   node n8n-code-node.mjs undo <workflow id> <backup file> [--go]
// Without --go it only reads and says what it would change. A PUT on an active workflow goes live at once.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const go = process.argv.includes('--go'), bi = process.argv.indexOf('--body'), also = bi > 0 ? process.argv[bi + 1] : '', a = process.argv.slice(2).filter((x, i, L) => x !== '--go' && x !== '--body' && L[i - 1] !== '--body'), key = process.env.N8N_API_KEY;
if (!key) { console.log('STOP: no key in this shell'); process.exit(1); }
const [mode, id] = a, url = 'https://circulant.app.n8n.cloud/api/v1/workflows/' + id, H = { 'X-N8N-API-KEY': key, accept: 'application/json', 'content-type': 'application/json' };
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16), stop = (m) => { console.log('STOP: ' + m); process.exit(1); };
const get = async () => { const r = await fetch(url, { headers: H }); if (!r.ok) stop('GET ' + r.status); return r.json(); };
const live = (w) => w.activeVersionId || (w.activeVersion && w.activeVersion.versionId) || '', say = (t, w) => console.log(`${t}: ${w.name} | active ${w.active} | versionId ${w.versionId} | live ${live(w)} | ${w.nodes.length} nodes`);
const put = async (w) => { const r = await fetch(url, { method: 'PUT', headers: H, body: JSON.stringify({ name: w.name, nodes: w.nodes, connections: w.connections, settings: w.settings || {} }) }); if (!r.ok) stop('PUT ' + r.status + ' ' + (await r.text()).slice(0, 400)); };
const same = (x, y) => JSON.stringify(x) === JSON.stringify(y), bare = (n) => ({ name: n.name, type: n.type, typeVersion: n.typeVersion, parameters: n.parameters, credentials: n.credentials, disabled: n.disabled, onError: n.onError, webhookId: n.webhookId });
const before = await get(); say('before', before);
if (mode === 'undo') {
  const old = JSON.parse(fs.readFileSync(a[2], 'utf8')); if (old.id !== before.id) stop('that copy belongs to another workflow'); console.log('puts back version ' + old.versionId + ', ' + old.nodes.length + ' nodes');
  if (go) { await put(old); const n = await get(); say('after', n); console.log(old.nodes.every((o) => same(bare(o), bare(n.nodes.find((x) => x.name === o.name) || {}))) && n.nodes.length === old.nodes.length ? 'OK: every node matches the saved copy' : 'CHECK: a node differs'); }
  process.exit(0);
}
if (mode !== 'set') stop('say set or undo');
const [, , name, file, after, dir] = a, code = fs.readFileSync(file, 'utf8');
if (before.active && live(before) && live(before) !== before.versionId) stop('the workflow has an unpublished draft; a PUT would publish it');
fs.mkdirSync(dir, { recursive: true }); const copy = path.join(dir, `${id}-${before.name.replace(/[^A-Za-z0-9._-]+/g, '_').slice(0, 60)}-${before.versionId.slice(0, 8)}.json`);
if (!fs.existsSync(copy)) fs.writeFileSync(copy, JSON.stringify(before, null, 2)); console.log('saved copy: ' + copy);
const w = JSON.parse(JSON.stringify(before)); let n = w.nodes.find((x) => x.name === name);
if (n) { console.log('replaces the code of "' + name + '", was ' + sha(n.parameters.jsCode)); n.parameters.jsCode = code; } else {
  const from = w.nodes.find((x) => x.name === after), out = w.connections[after] && w.connections[after].main && w.connections[after].main[0]; if (!from || !out || out.length !== 1) stop('"' + after + '" does not lead to exactly one node');
  n = { parameters: { mode: 'runOnceForAllItems', jsCode: code }, id: crypto.randomUUID(), name, type: 'n8n-nodes-base.code', typeVersion: 2, position: [from.position[0] + 110, from.position[1] + 170] };
  w.nodes.push(n); w.connections[name] = { main: [out] }; w.connections[after].main[0] = [{ node: name, type: 'main', index: 0 }]; console.log(`adds "${name}" between "${after}" and "${out[0].node}"`);
}
let bodyNode = ''; if (also) { const k = also.indexOf('='), f = also.slice(k + 1); bodyNode = also.slice(0, k); const r = w.nodes.find((x) => x.name === bodyNode && x.type === 'n8n-nodes-base.respondToWebhook'); if (!r) stop('no respond node named ' + bodyNode); r.parameters.responseBody = fs.readFileSync(f, 'utf8'); console.log('new text in "' + bodyNode + '", ' + r.parameters.responseBody.length + ' characters, sha ' + sha(r.parameters.responseBody)); }
console.log('code ' + code.length + ' characters, sha ' + sha(code)); if (!go) { console.log('DRY: nothing sent. Add --go to publish.'); process.exit(0); }
await put(w); const now = await get(); say('after', now);
const okBody = !bodyNode || now.nodes.find((x) => x.name === bodyNode).parameters.responseBody === w.nodes.find((x) => x.name === bodyNode).parameters.responseBody;
const okOld = before.nodes.filter((x) => x.name !== name && x.name !== bodyNode).every((o) => same(bare(o), bare(now.nodes.find((x) => x.name === o.name) || {}))), mine = now.nodes.find((x) => x.name === name);
console.log(okOld && okBody && mine && sha(mine.parameters.jsCode) === sha(code) && now.active === before.active && live(now) === now.versionId ? 'OK: only that node changed, and it is live' : 'CHECK: something differs'); console.log('settings kept: ' + same(before.settings, now.settings) + ' | undo: node n8n-code-node.mjs undo ' + id + ' "' + copy + '" --go');
