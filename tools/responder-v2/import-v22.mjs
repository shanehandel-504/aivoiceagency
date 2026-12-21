// tools/responder-v2/import-v22.mjs · Dec 20 2026. Exports fresh rollback copies of the live v2 + v2.1 responders, then creates
// WF-AVA-LIVE-LLM-RESPONDER-v2.2-STAGE-A as a NEW, INACTIVE workflow (POST, never PUT on an active one). Publishing is a separate
// MCP publish_workflow step after review. Prints ids only, never a key.
// Run: doppler run --project ava-prod --config prd -- node tools/responder-v2/import-v22.mjs <backup-dir> <v2.2.json>
import { readFileSync, writeFileSync } from 'fs';
const HOST = 'https://circulant.app.n8n.cloud';
const KEY = process.env.N8N_API_KEY;
if (!KEY) { console.error('N8N_API_KEY missing (run through doppler)'); process.exit(1); }
const [dir, file] = process.argv.slice(2);
const api = async (method, path, body) => {
  const r = await fetch(HOST + '/api/v1' + path, { method, headers: { 'X-N8N-API-KEY': KEY, 'Content-Type': 'application/json', accept: 'application/json' },
    body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch (e) { j = { raw: t.slice(0, 300) }; }
  if (!r.ok) throw new Error(method + ' ' + path + ' -> ' + r.status + ' ' + JSON.stringify(j).slice(0, 300));
  return j;
};
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
for (const [id, label] of [['q8neFqbonWwcMXE3', 'v2-LIVE'], ['fgcWmt68vy6XYCvV', 'v2.1-STAGE-A-LIVE']]) {
  const w = await api('GET', '/workflows/' + id);
  const f = dir + '/ROLLBACK-WF-AVA-LIVE-LLM-RESPONDER-' + label + '-' + (w.activeVersionId || 'none').slice(0, 8) + '-' + stamp + '.json';
  writeFileSync(f, JSON.stringify(w, null, 2));
  console.log('backup ' + label + ' active=' + w.active + ' activeVersionId=' + w.activeVersionId + ' -> ' + f.split(/[\\/]/).pop());
}
const wf = JSON.parse(readFileSync(file, 'utf8'));
const existing = (await api('GET', '/workflows?limit=100')).data.filter((w) => w.name === wf.name);
if (existing.length) { console.log('already exists: ' + existing.map((w) => w.id + ' active=' + w.active).join(', ') + ' (no second copy made)'); process.exit(0); }
const allowed = ['saveExecutionProgress', 'saveManualExecutions', 'saveDataErrorExecution', 'saveDataSuccessExecution', 'executionTimeout', 'errorWorkflow', 'timezone', 'executionOrder'];
const settings = {}; for (const k of allowed) if (wf.settings && wf.settings[k] !== undefined) settings[k] = wf.settings[k];
const made = await api('POST', '/workflows', { name: wf.name, nodes: wf.nodes, connections: wf.connections, settings });
console.log('created ' + made.id + ' active=' + made.active + ' versionId=' + made.versionId + ' nodes=' + made.nodes.length);
