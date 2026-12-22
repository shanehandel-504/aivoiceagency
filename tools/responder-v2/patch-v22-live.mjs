// tools/responder-v2/patch-v22-live.mjs · BOX-008 (Dec 21 2026). Local file only: it never calls n8n and never sends anything.
// Lays the current node text of build-v22-stage-a.mjs over an EXPORT of the v2.2 Stage-A responder that already exists, so its
// ids, credentials, positions, settings and error workflow stay exactly as they are. Only four things change:
//   1 · the Guard code node   2 · the core code node   3 · the /hq/ feed headers
//   4 · options.response on every web-request node (two levels, where n8n reads the full response)
// Run: node tools/responder-v2/patch-v22-live.mjs <v2.2-export.json> <out.json>   (exit 1 if a check fails)
// The out file holds { name, nodes, connections, settings }: the body for one workflow update. Stage-A stays on: the tool stops
// if the new core does not carry STAGE_MODE true and STAGE_LOCK true, or if any other node would change.
// Applied once, Dec 21 2026 (BOX-008): workflow a5xLmTcG7KQ4aysA went from version a6bdb44c-bd5b-4a0e-bbae-956bce8546b4 to
// d636e6e1-e491-4724-8f81-ae09473bca27. Good to know: on our n8n, saving an ACTIVE workflow through the REST API publishes it at
// once (versionId and activeVersionId move together). There is no draft step, so check the out file fully before the save.
import { readFileSync, writeFileSync } from 'fs';
import crypto from 'crypto';
import { nodeCode, fixResponse, checkResponse, NAMES } from './build-v22-stage-a.mjs';

const [src, dst] = process.argv.slice(2);
if (!src || !dst) { console.error('usage: node patch-v22-live.mjs <v2.2-export.json> <out.json>'); process.exit(2); }
const raw = JSON.parse(readFileSync(src, 'utf8'));
const live = raw.workflow || raw.data || raw;
const sha = (v) => crypto.createHash('sha256').update(typeof v === 'string' ? v : JSON.stringify(v)).digest('hex').slice(0, 12);
const die = (m) => { console.error('STOP · ' + m); process.exit(1); };
if (!/v2\.2-STAGE-A/.test(String(live.name || ''))) die('this is not the v2.2 Stage-A responder: ' + live.name);
const nodes = JSON.parse(JSON.stringify(live.nodes));
const by = (n) => nodes.find((x) => x.name === n);
for (const n of Object.values(NAMES)) if (!by(n)) die('missing node: ' + n);
const built = nodeCode();
if (!/const STAGE_MODE = true;/.test(built.core) || !/const STAGE_LOCK = true;/.test(built.core)) die('stage lock missing in the new core');
by(NAMES.guard).parameters.jsCode = built.guard;
by(NAMES.core).parameters.jsCode = built.core;
by(NAMES.feed).parameters.headerParameters = built.feedHeaders;
const fixed = fixResponse(nodes);
checkResponse(nodes);
for (const n of nodes) if (n.parameters && n.parameters.jsCode) new Function('$', '$input', '$vars', '$getWorkflowStaticData', n.parameters.jsCode);

// Nothing else may move: every node outside the four planned edits must be byte-for-byte what the export had.
const strip = (n) => { const c = JSON.parse(JSON.stringify(n)); if (c.parameters && c.parameters.options) delete c.parameters.options.response; return c; };
const touched = [];
for (const o of live.nodes) {
  const n = by(o.name), planned = [NAMES.guard, NAMES.core, NAMES.feed].includes(o.name);
  if (JSON.stringify(o) === JSON.stringify(n)) continue;
  touched.push(o.name);
  if (!planned && JSON.stringify(strip(o)) !== JSON.stringify(strip(n))) die('an unplanned change on "' + o.name + '"');
}
if (nodes.length !== live.nodes.length) die('node count changed');
const allowed = ['saveExecutionProgress', 'saveManualExecutions', 'saveDataErrorExecution', 'saveDataSuccessExecution', 'executionTimeout', 'errorWorkflow', 'timezone', 'executionOrder', 'callerPolicy', 'callerIds', 'timeSavedPerExecution', 'availableInMCP'];
const settings = {}; for (const k of allowed) if (live.settings && live.settings[k] !== undefined) settings[k] = live.settings[k];
if (live.settings && live.settings.errorWorkflow && settings.errorWorkflow !== live.settings.errorWorkflow) die('error workflow would be lost');
writeFileSync(dst, JSON.stringify({ name: live.name, nodes, connections: live.connections, settings }, null, 2));
console.log('OK ' + dst + ' · nodes ' + nodes.length + ' · changed ' + touched.length + ' (' + touched.join(' | ') + ') · response shape fixed on ' + fixed +
  ' · guard ' + sha(built.guard) + ' · core ' + sha(built.core) + ' · STAGE_MODE true · STAGE_LOCK true · errorWorkflow ' + (settings.errorWorkflow ? 'kept' : 'none'));
