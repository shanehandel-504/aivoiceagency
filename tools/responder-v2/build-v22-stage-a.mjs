// tools/responder-v2/build-v22-stage-a.mjs · builds WF-AVA-LIVE-LLM-RESPONDER-v2.2-STAGE-A.json from the v2.1 Stage-A export
// (Dec 20 2026). Local file only: it never calls n8n.
// Run: node tools/responder-v2/build-v22-stage-a.mjs <v2.1-export.json> <out-v2.2.json>
// What changes from v2.1:
//  1 · Guard: 4-second burst keyed by contact + channel, bot-loop shield (>3 inbound in 120 s), outbound echoes dropped.
//  2 · Wait 3 s -> 4 s; Settle uses the same 4-second window and key.
//  3 · Two new reads after the contact read (both continue on fail): find the contact's conversation, then its last 15 messages.
//  4 · Core = core-v22.js + Stage-A tail (STAGE_MODE true, STAGE_LOCK true): top-5 cards, shaping, wider lock, VIP escalation.
//  5 · STOP / UNSUBSCRIBE / CANCEL / END / QUIT sets DND on the contact (a CRM flag, never a message), then the flow carries on.
//  6 · /hq/ feed POST signs with Authorization: Bearer <HQ_FEED_SECRET> (n8n Variable) and also sends x-ava-hq-secret.
//  7 · New webhook path ava-live-responder-v22-stage-a, saved inactive with no id, so an import makes a NEW workflow beside v2.1.
// BOX-008 (Dec 21 2026):
//  8 · Every web-request node asks for the full response where n8n reads it: options.response.response.fullResponse (two levels,
//      not three). With three, n8n hands back the bare body, so the contact, its tags, the last messages and the brain read as empty.
//  9 · The door accepts X-HQ-Responder-Secret or x-ava-responder-secret (same secret). The router's channel, brand, form_text and
//      ctx_id are read. An unknown channel stays UNKNOWN: drafted for a person, never given a text send type.
// 10 · The core reads both answer shapes (full response or bare body), honors ai_paused_until and drops old pause clocks.
// nodeCode() is exported so tools/responder-v2/patch-v22-live.mjs can lay the same node text over a live export.
import { readFileSync, writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const coreMod = require('./core-v22.js');

// The one right shape for "give me status + headers + body, and do not throw on a 4xx": n8n reads options.response.response.*
export const RESP = () => ({ response: { fullResponse: true, neverError: true } });
// Lays that shape on every web-request node that asked for a full response at any depth. Returns how many nodes it changed.
export function fixResponse(nodes) {
  let changed = 0;
  for (const n of nodes) {
    if (n.type !== 'n8n-nodes-base.httpRequest' || !n.parameters || !n.parameters.options || !n.parameters.options.response) continue;
    let leaf = n.parameters.options.response, depth = 0;
    while (leaf && typeof leaf === 'object' && leaf.response && typeof leaf.response === 'object') { leaf = leaf.response; depth++; }
    if (depth !== 1) { n.parameters.options.response = { response: leaf }; changed++; }
  }
  return changed;
}
export function checkResponse(nodes) {
  for (const n of nodes) {
    if (n.type !== 'n8n-nodes-base.httpRequest') continue;
    const r = ((n.parameters || {}).options || {}).response;
    if (!r) continue;
    if (!r.response || typeof r.response !== 'object' || r.response.response !== undefined) throw new Error('response options nested wrong on "' + n.name + '"');
  }
}
const N = {
  hook: 'Inbound (6 channels)', guard: 'Guard + normalize + 3-sec buffer', wait: 'Wait 3 seconds (burst)', settle: 'Settle burst (newest only)',
  contact: 'Read contact (tags + history)', call: 'Read call transcript (?call_id=)', core: 'Responder v2 core (decide + lock)',
  feedQ: 'Push to /hq/ feed?', feed: '/hq/ feed (staged reply)', noteQ: 'Write a note?', note: 'Note: staged reply / escalation', tag: 'Tag needs-shane-now + ai_paused_24h'
};
const FIND = 'Find conversation (contact)', MSGS = 'Read last 15 messages', BRAIN = 'Load site brain (210 pairs)';
const GUARD22 = 'Guard + normalize + 4-sec buffer + loop shield';
export const NAMES = { guard: GUARD22, core: N.core, feed: N.feed };
// The text of the two Code nodes and the /hq/ feed headers. One source for the build below and for the live patch tool.
export function nodeCode() {
  const fn = (f) => f.toString();
  const guard = GUARD_SRC(fn);
  const core = readFileSync(new URL('./core-v22.js', import.meta.url), 'utf8').replace(/^'use strict';\s*$/m, '').replace(/^module\.exports = [\s\S]*?;\s*$/m, '');
  return { guard, core: core.trim() + '\n\n' + TAIL_SRC().trim() + '\n',
    feedHeaders: { parameters: [{ name: 'Authorization', value: '={{ "Bearer " + $vars.HQ_FEED_SECRET }}' }, { name: 'X-HQ-Responder-Secret', value: '={{ $vars.HQ_FEED_SECRET }}' }] } };
}
const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) main();

function main() {
const [src, dst] = process.argv.slice(2);
if (!src || !dst) { console.error('usage: node build-v22-stage-a.mjs <v2.1-export.json> <out.json>'); process.exit(2); }
const raw = JSON.parse(readFileSync(src, 'utf8'));
const wf = JSON.parse(JSON.stringify(raw.workflow || raw.data || raw));
const built = nodeCode();

for (const n of Object.values(N)) if (!wf.nodes.find((x) => x.name === n)) { console.error('missing node: ' + n); process.exit(2); }
const node = (n) => wf.nodes.find((x) => x.name === n);
const rename = (from, to) => {
  node(from).name = to;
  if (wf.connections[from]) { wf.connections[to] = wf.connections[from]; delete wf.connections[from]; }
  for (const k of Object.keys(wf.connections)) for (const outs of wf.connections[k].main || []) for (const c of outs || []) if (c.node === from) c.node = to;
  for (const x of wf.nodes) if (x.parameters) {
    const s = JSON.stringify(x.parameters).split("$('" + from + "')").join("$('" + to + "')");
    x.parameters = JSON.parse(s);
  }
};

// 1 · guard (functions copied from core-v22.js so the two never drift): GUARD_SRC below
node(N.guard).parameters.jsCode = built.guard;
rename(N.guard, GUARD22);

// 2 · wait + settle
node(N.wait).parameters.amount = 4;
rename(N.wait, 'Wait 4 seconds (burst)');
node(N.settle).parameters.jsCode = node(N.settle).parameters.jsCode.replace('const BURST_MS = 3000;', 'const BURST_MS = 4000;')
  .replace('return [{ json: Object.assign({}, j, { answer: !!text,', 'return [{ json: Object.assign({}, j, { loop: !!j.loop, answer: !!text || !!j.loop,');

// 3 · conversation + last 15 messages (after the contact read, before the transcript read)
const [px, py] = node(N.contact).position;
const ghl = node(N.contact).credentials;
const http = (id, name, position, url) => ({ id, name, type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, position, onError: 'continueRegularOutput',
  credentials: ghl, parameters: { method: 'GET', url, authentication: 'genericCredentialType', genericAuthType: 'httpHeaderAuth', sendHeaders: true,
    headerParameters: { parameters: [{ name: 'Version', value: '2021-04-15' }, { name: 'Accept', value: 'application/json' }] },
    options: { timeout: 6000, response: RESP() } } });
wf.nodes.push(http('b22a0001-0000-4000-8000-000000000001', FIND, [px + 112, py + 180],
  "={{ 'https://services.leadconnectorhq.com/conversations/search?locationId=' + encodeURIComponent((($('" + N.contact + "').first().json.body || {}).contact || {}).locationId || 'none') + '&contactId=' + encodeURIComponent($('" + N.settle + "').first().json.msg.contactId || 'none') + '&limit=1' }}"));
wf.nodes.push(http('b22a0002-0000-4000-8000-000000000002', MSGS, [px + 336, py + 180],
  "={{ 'https://services.leadconnectorhq.com/conversations/' + encodeURIComponent(((($('" + FIND + "').first().json.body || {}).conversations || [])[0] || {}).id || 'none') + '/messages?limit=15' }}"));
wf.connections[N.contact] = { main: [[{ node: FIND, type: 'main', index: 0 }]] };
wf.connections[FIND] = { main: [[{ node: MSGS, type: 'main', index: 0 }]] };
wf.connections[MSGS] = { main: [[{ node: N.call, type: 'main', index: 0 }]] };

// 4 · core (core-v22.js + the Stage-A tail): TAIL_SRC below
node(N.core).parameters.jsCode = built.core;

// 5 · DND on opt-out (core -> Opt-out? -> Set DND -> feed gate ; false -> feed gate)
const [cx, cy] = node(N.core).position;
const ifNode = (id, name, position, expr) => ({ id, name, type: 'n8n-nodes-base.if', typeVersion: 2.2, position,
  parameters: { conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
    conditions: [{ leftValue: expr, rightValue: '', operator: { type: 'boolean', operation: 'true', singleValue: true } }], combinator: 'and' } } });
const OPT_Q = 'Opt-out? (STOP -> DND)', DND = 'Set DND on contact (opt-out)';
wf.nodes.push(ifNode('b22a0003-0000-4000-8000-000000000003', OPT_Q, [cx + 112, cy - 200], '={{ $json.dnd }}'));
wf.nodes.push({ id: 'b22a0004-0000-4000-8000-000000000004', name: DND, type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, position: [cx + 336, cy - 200],
  onError: 'continueRegularOutput', credentials: ghl,
  parameters: { method: 'PUT', url: `={{ 'https://services.leadconnectorhq.com/contacts/' + $('${N.core}').first().json.contactId }}`,
    authentication: 'genericCredentialType', genericAuthType: 'httpHeaderAuth', sendHeaders: true,
    headerParameters: { parameters: [{ name: 'Version', value: '2021-07-28' }, { name: 'Accept', value: 'application/json' }] },
    sendBody: true, specifyBody: 'json', jsonBody: '={{ JSON.stringify({ dnd: true }) }}',
    options: { timeout: 6000, response: RESP() } } });
wf.connections[N.core] = { main: [[{ node: OPT_Q, type: 'main', index: 0 }]] };
wf.connections[OPT_Q] = { main: [[{ node: DND, type: 'main', index: 0 }], [{ node: N.feedQ, type: 'main', index: 0 }]] };
wf.connections[DND] = { main: [[{ node: N.feedQ, type: 'main', index: 0 }]] };
node(N.feedQ).parameters.conditions.conditions[0].leftValue = `={{ !!$('${N.core}').first().json.hqUrl }}`;

// 6 · /hq/ feed signs with a bearer header
const feed = node(N.feed);
feed.parameters.url = `={{ $('${N.core}').first().json.hqUrl }}`;
feed.parameters.jsonBody = `={{ JSON.stringify($('${N.core}').first().json.hqFeed) }}`;
feed.parameters.headerParameters = built.feedHeaders;

// 8 · the full-response shape on every web-request node, new and carried over from v2.1
const fixed = fixResponse(wf.nodes);

// 7 · a new inactive workflow
const hook = node(N.hook); hook.parameters.path = 'ava-live-responder-v22-stage-a'; delete hook.webhookId;
for (const n of wf.nodes) if (n.type === 'n8n-nodes-base.wait') delete n.webhookId;
const outWf = { name: 'WF-AVA-LIVE-LLM-RESPONDER-v2.2-STAGE-A', nodes: wf.nodes, connections: wf.connections,
  settings: Object.assign({ executionOrder: 'v1' }, wf.settings || {}), active: false,
  meta: { version: '2.2.1-stage-a-2026-12-21', stage_mode: true, stage_lock: true, based_on: 'WF-AVA-LIVE-LLM-RESPONDER-v2.1-STAGE-A fgcWmt68vy6XYCvV' } };

// self-checks
const js = node(N.core).parameters.jsCode;
if (!/const STAGE_MODE = true;/.test(js) || !/const STAGE_LOCK = true;/.test(js)) { console.error('stage lock missing'); process.exit(1); }
for (const n of outWf.nodes) if (n.parameters && n.parameters.jsCode) new Function('$', '$input', '$vars', '$getWorkflowStaticData', n.parameters.jsCode);
checkResponse(outWf.nodes);
for (const n of [FIND, MSGS, DND]) if (node(n).parameters.options.response.response.fullResponse !== true) throw new Error('full response not asked on ' + n);
const names = new Set(outWf.nodes.map((x) => x.name));
for (const [k, v] of Object.entries(outWf.connections)) { if (!names.has(k)) throw new Error('dangling ' + k); for (const o of v.main) for (const c of o || []) if (!names.has(c.node)) throw new Error('dangling ' + c.node); }
writeFileSync(dst, JSON.stringify(outWf, null, 2));
console.log('OK ' + dst + ' · nodes ' + outWf.nodes.length + ' · active false · STAGE_MODE true · STAGE_LOCK true · webhook ' + hook.parameters.path +
  ' · response shape fixed on ' + fixed + ' carried-over node(s)');
}

// ---- node text -------------------------------------------------------------------------------------------------------------
function GUARD_SRC(fn) {
  return `const BURST_MS = ${coreMod.BURST_MS}; const LOOP_MS = ${coreMod.LOOP_MS}; const LOOP_MAX = ${coreMod.LOOP_MAX};
function clip(v, n) { return String(v == null ? '' : v).replace(/[\\u0000-\\u001f]/g, ' ').replace(/\\s+/g, ' ').trim().slice(0, n); }
${fn(coreMod.channelOf)}
${fn(coreMod.brandOf)}
${fn(coreMod.normalize)}
${fn(coreMod.burst)}
${fn(coreMod.loopCheck)}
// ---- n8n: guard + 4-second buffer + loop shield (WF-AVA-LIVE-LLM-RESPONDER-v2.2-STAGE-A) ----
const req = $input.first().json; const h = req.headers || {};
let secret = ''; try { secret = String($vars.RESPONDER_SHARED_SECRET || ''); } catch (e) { secret = ''; }
// BOX-008: the router may sign with X-HQ-Responder-Secret; the older x-ava-responder-secret still opens the door. Same secret, same check.
const got = String(h['x-hq-responder-secret'] || h['x-ava-responder-secret'] || '');
let same = secret.length >= 24 && got.length === secret.length;
for (let i = 0; same && i < secret.length; i++) if (secret.charCodeAt(i) !== got.charCodeAt(i)) same = false;
if (!same) return [{ json: { next: false, status: 401, body: { ok: false, error: 'unauthorized' } } }];
const msg = normalize(req);
if (!msg.text) return [{ json: { next: false, status: 200, body: { ok: true, skipped: 'empty' } } }];
if (msg.outbound) return [{ json: { next: false, status: 200, body: { ok: true, skipped: 'outbound-echo' } } }];
const S = $getWorkflowStaticData('global');
S.hour = (Array.isArray(S.hour) ? S.hour : []).filter((t) => Date.now() - t < 3600000);
if (S.hour.length >= 200) return [{ json: { next: false, status: 429, body: { ok: false, error: 'busy' } } }];
S.hour.push(Date.now());
const loop = loopCheck(S, (msg.contactId || msg.from || 'anon') + '|' + msg.channel, Date.now());
const b = burst(S, msg, Date.now());
return [{ json: { next: true, status: 200, body: { ok: true }, msg, key: b.key, loop } }];
`;
}
function TAIL_SRC() {
  return `
// ---- n8n: decide. Stage-A (v2.2): STAGE_MODE true and STAGE_LOCK true in the core above, so 0 outbound messages. ----
const STAGE_MODE = true;
// BOX-008: one reader for both answer shapes. A web-request node hands back { statusCode, body } (full response) or the bare body.
const bodyOf = (name) => {
  let j = {}; try { j = $(name).first().json || {}; } catch (e) { j = {}; }
  if (typeof j.statusCode === 'number' && 'body' in j) return j.statusCode >= 200 && j.statusCode < 300 && j.body && typeof j.body === 'object' ? j.body : {};
  return j && typeof j === 'object' && !j.error ? j : {};
};
const j = $('${N.settle}').first().json; const msg = j.msg;
const c = bodyOf('${N.contact}').contact || {};
const conv = (bodyOf('${FIND}').conversations || [])[0] || {};
const mb = bodyOf('${MSGS}').messages || {};
const list = Array.isArray(mb) ? mb : (Array.isArray(mb.messages) ? mb.messages : []);
const history = list.filter((m) => m && m.body).slice(0, 15).reverse().map((m) => clip(m.body, 200));
const cb = bodyOf('${N.call}');
const tr = String(cb.transcript || '');
const qa = ((cb.call_analysis || {}).custom_analysis_data || {}).quoted_amount;
const quotes = qa != null && /^\\$?\\s*[\\d,]+(\\.\\d+)?$/.test(String(qa)) ? [Number(String(qa).replace(/[$,\\s]/g, ''))] : [];
const brain = bodyOf('${BRAIN}').pairs || [];
const NOW = Date.now();
const S = $getWorkflowStaticData('global'); S.paused = S.paused || {};
// BOX-008: old pause clocks are dropped after 90 days so the list stays small (a clock that ended is kept that long so a
// left-over ai_paused_24h tag does not start a new pause).
for (const k of Object.keys(S.paused)) if (!(Number(S.paused[k]) > NOW - 90 * 24 * 3600 * 1000)) delete S.paused[k];
let ours = [], owner = '', pauseField = ''; try { ours = String($vars.OUR_NUMBERS || '').split(/[\\s,;|]+/); owner = String($vars.OWNER_ALERT_CONTACT_ID || ''); } catch (e) {}
try { pauseField = String($vars.AI_PAUSED_UNTIL_FIELD_ID || ''); } catch (e) { pauseField = ''; }
const tags = Array.isArray(c.tags) ? c.tags : [];
// ai_paused_until: the stored clock, or the contact's own field when its id is set in AI_PAUSED_UNTIL_FIELD_ID. The later one counts.
const field = pauseField && Array.isArray(c.customFields) ? (c.customFields.find((x) => x && x.id === pauseField) || {}).value : 0;
const pausedUntil = Math.max(pauseEnd(S.paused[msg.contactId], NOW), pauseEnd(field, NOW));
const threadUrl = c.locationId && conv.id ? 'https://app.gohighlevel.com/v2/location/' + c.locationId + '/conversations/conversations/' + conv.id : null;
const plan = finish(decide(msg, { brain, ourNumbers: ours, ownerContactId: owner, tags, pausedUntil,
  history, transcript: tr, quotes, stageMode: STAGE_MODE, now: NOW, loop: !!j.loop }), NOW, { threadUrl });
if (plan.pause_until && msg.contactId) S.paused[msg.contactId] = plan.pause_until;
// BOX-008: a site form is answered by text, as before. A channel this flow does not know (UNKNOWN) gets no send type. No type, no send.
const TYPE = { SMS: 'SMS', WHATSAPP: 'WhatsApp', IG_DM: 'IG', FB_DM: 'FB', GBP: 'GMB', EMAIL: 'Email', FORM: 'SMS' }[msg.channel] || null;
const out = { type: TYPE, contactId: msg.contactId, message: plan.reply || '' };
if (TYPE === 'Email') { out.html = (plan.reply || '').split('\\n').join('<br>'); out.subject = 'Re: your question'; }
let from = '', hqUrl = ''; try { from = String($vars.OWNER_SMS_FROM || ''); hqUrl = String($vars.HQ_FEED_URL || ''); } catch (e) {}
const ownerMsg = plan.owner_sms ? { type: 'SMS', contactId: owner, fromNumber: from, message: plan.owner_sms } : null;
return [{ json: { plan, contactId: msg.contactId, escalate: plan.route === 'escalate' && !!msg.contactId, hasNote: !!(plan.note && msg.contactId),
  dnd: plan.dnd === true && !!msg.contactId,
  send: plan.send === true && !STAGE_LOCK && !!msg.contactId && !!TYPE, ownerSend: plan.owner_send === true && !STAGE_LOCK && !!owner, out, ownerMsg,
  hqFeed: plan.hq_feed, hqUrl: /^https:\\/\\//.test(hqUrl) && plan.hq_feed ? hqUrl : '' } }];
`;
}
