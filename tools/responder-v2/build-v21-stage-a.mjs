// tools/responder-v2/build-v21-stage-a.mjs · builds WF-AVA-LIVE-LLM-RESPONDER-v2.1-STAGE-A.json from a backup export of the
// live v2 workflow (Dec 17 2026). Local file only: it never calls n8n, never imports, never publishes.
// Run: node tools/responder-v2/build-v21-stage-a.mjs <v2-export.json> <out-v2.1.json>
// What changes:
//  1 · "Responder v2 core (decide + lock)" gets the v2.1 core (tools/responder-v2/core.js) + a Stage-A tail (STAGE_MODE true, hard lock).
//  2 · "Owner alert (owner record)" only runs behind a new gate "Owner alert live? (Stage-A lock off only)" — held in Stage-A.
//  3 · New "Push to /hq/ feed?" gate + "/hq/ feed (staged reply)" POST, used only when the n8n Variable HQ_FEED_URL is set.
//  4 · Saved inactive, renamed, with no id or version, so an import makes a NEW draft beside v2 (v2 stays as it is).
import { readFileSync, writeFileSync } from 'fs';

const [src, dst] = process.argv.slice(2);
if (!src || !dst) { console.error('usage: node build-v21-stage-a.mjs <v2-export.json> <out.json>'); process.exit(2); }
const raw = JSON.parse(readFileSync(src, 'utf8'));
const wf = JSON.parse(JSON.stringify(raw.workflow || raw.data || raw));
if (!Array.isArray(wf.nodes) || !wf.connections) { console.error('not a workflow export'); process.exit(2); }

const CORE = 'Responder v2 core (decide + lock)';
const OWNER = 'Owner alert (owner record)';
const TAG = 'Tag needs-shane-now + ai_paused_24h';
const NOTE_Q = 'Write a note?';
const need = [CORE, OWNER, TAG, NOTE_Q];
for (const n of need) if (!wf.nodes.find((x) => x.name === n)) { console.error('missing node: ' + n); process.exit(2); }

// 1 · core text = core.js without the CommonJS lines, then the Stage-A tail
let core = readFileSync(new URL('./core.js', import.meta.url), 'utf8')
  .replace(/^'use strict';\s*$/m, '')
  .replace(/^module\.exports = .*$/m, '');
const tail = `
// ---- n8n: decide. Stage-A (v2.1): STAGE_MODE true and STAGE_LOCK true in the core above, so 0 outbound messages. ----
// The planned reply goes to the contact note "[STAGED AI REPLY]" and, when HQ_FEED_URL is set, to the /hq/ feed.
const STAGE_MODE = true;
const j = $('Settle burst (newest only)').first().json; const msg = j.msg;
const c = ($('Read contact (tags + history)').first().json.body || {}).contact || {};
const call = $('Read call transcript (?call_id=)').first().json;
const cb = call && call.statusCode === 200 && call.body ? call.body : {};
const tr = String(cb.transcript || '');
const qa = ((cb.call_analysis || {}).custom_analysis_data || {}).quoted_amount;
const quotes = qa != null && /^\\$?\\s*[\\d,]+(\\.\\d+)?$/.test(String(qa)) ? [Number(String(qa).replace(/[$,\\s]/g, ''))] : [];
const brain = ($('Load site brain (210 pairs)').first().json.body || {}).pairs || [];
const S = $getWorkflowStaticData('global'); S.paused = S.paused || {};
let ours = [], owner = ''; try { ours = String($vars.OUR_NUMBERS || '').split(/[\\s,;|]+/); owner = String($vars.OWNER_ALERT_CONTACT_ID || ''); } catch (e) {}
const tags = Array.isArray(c.tags) ? c.tags : [];
const plan = finish(decide(msg, { brain, ourNumbers: ours, ownerContactId: owner, tags, pausedUntil: S.paused[msg.contactId] || 0,
  history: [], transcript: tr, quotes, stageMode: STAGE_MODE, now: Date.now() }), Date.now());
if (plan.pause_until && msg.contactId) S.paused[msg.contactId] = plan.pause_until;
const TYPE = { SMS: 'SMS', WHATSAPP: 'WhatsApp', IG_DM: 'IG', FB_DM: 'FB', GBP: 'GMB', EMAIL: 'Email', FORM: 'SMS' }[msg.channel] || 'SMS';
const out = { type: TYPE, contactId: msg.contactId, message: plan.reply || '' };
if (TYPE === 'Email') { out.html = (plan.reply || '').split('\\n').join('<br>'); out.subject = 'Re: your question'; }
let from = '', hqUrl = ''; try { from = String($vars.OWNER_SMS_FROM || ''); hqUrl = String($vars.HQ_FEED_URL || ''); } catch (e) {}
const ownerMsg = plan.owner_sms ? { type: 'SMS', contactId: owner, fromNumber: from, message: plan.owner_sms } : null;
return [{ json: { plan, contactId: msg.contactId, escalate: plan.route === 'escalate' && !!msg.contactId, hasNote: !!(plan.note && msg.contactId),
  send: plan.send === true && !STAGE_LOCK && !!msg.contactId, ownerSend: plan.owner_send === true && !STAGE_LOCK && !!owner, out, ownerMsg,
  hqFeed: plan.hq_feed, hqUrl: /^https:\\/\\//.test(hqUrl) && plan.hq_feed ? hqUrl : '' } }];
`;
const coreNode = wf.nodes.find((x) => x.name === CORE);
coreNode.parameters.jsCode = core.trim() + '\n\n' + tail.trim() + '\n';

// helpers
const pos = (name) => (wf.nodes.find((x) => x.name === name) || {}).position || [0, 0];
const ifNode = (id, name, position, expr) => ({ id, name, type: 'n8n-nodes-base.if', typeVersion: 2.2, position,
  parameters: { conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
    conditions: [{ leftValue: expr, rightValue: '', operator: { type: 'boolean', operation: 'true', singleValue: true } }], combinator: 'and' } } });

// 2 · owner alert gate (Tag -> gate -> Owner alert ; gate false -> whatever Owner alert led to)
const OWNER_Q = 'Owner alert live? (Stage-A lock off only)';
const afterOwner = (wf.connections[OWNER] || { main: [[]] }).main[0] || [];
const [ox, oy] = pos(OWNER);
wf.nodes.push(ifNode('b21a0001-0000-4000-8000-000000000001', OWNER_Q, [ox, oy - 160],
  `={{ $('${CORE}').first().json.ownerSend }}`));
wf.connections[TAG] = { main: [[{ node: OWNER_Q, type: 'main', index: 0 }]] };
wf.connections[OWNER_Q] = { main: [[{ node: OWNER, type: 'main', index: 0 }], afterOwner.map((x) => Object.assign({}, x))] };

// 3 · /hq/ feed (core -> feed gate -> feed POST -> Write a note? ; gate false -> Write a note?)
const FEED_Q = 'Push to /hq/ feed?';
const FEED = '/hq/ feed (staged reply)';
const [cx, cy] = pos(CORE);
wf.nodes.push(ifNode('b21a0002-0000-4000-8000-000000000002', FEED_Q, [cx + 112, cy + 200], '={{ !!$json.hqUrl }}'));
wf.nodes.push({ id: 'b21a0003-0000-4000-8000-000000000003', name: FEED, type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2,
  position: [cx + 336, cy + 200], onError: 'continueRegularOutput',
  parameters: { method: 'POST', url: '={{ $json.hqUrl }}', sendHeaders: true,
    headerParameters: { parameters: [{ name: 'x-ava-hq-secret', value: '={{ $vars.HQ_FEED_SECRET }}' }] },
    sendBody: true, specifyBody: 'json', jsonBody: '={{ JSON.stringify($json.hqFeed) }}',
    options: { timeout: 6000, response: { response: { response: { fullResponse: true, neverError: true } } } } } });
wf.connections[CORE] = { main: [[{ node: FEED_Q, type: 'main', index: 0 }]] };
wf.connections[FEED_Q] = { main: [[{ node: FEED, type: 'main', index: 0 }], [{ node: NOTE_Q, type: 'main', index: 0 }]] };
wf.connections[FEED] = { main: [[{ node: NOTE_Q, type: 'main', index: 0 }]] };
// "Write a note?" reads hasNote from its input; after the feed nodes it must read the core node instead.
const nq = wf.nodes.find((x) => x.name === NOTE_Q);
nq.parameters.conditions.conditions[0].leftValue = `={{ $('${CORE}').first().json.hasNote }}`;
const noteNode = wf.nodes.find((x) => x.name === 'Note: staged reply / escalation');
if (noteNode && noteNode.parameters && typeof noteNode.parameters.url === 'string') {
  noteNode.parameters.url = `={{ 'https://services.leadconnectorhq.com/contacts/' + $('${CORE}').first().json.contactId + '/notes' }}`;
}

// 4 · a new inactive draft, never the live one
const outWf = {
  name: 'WF-AVA-LIVE-LLM-RESPONDER-v2.1-STAGE-A',
  nodes: wf.nodes, connections: wf.connections,
  settings: Object.assign({ executionOrder: 'v1' }, wf.settings || {}),
  active: false,
  meta: { version: '2.1.0-stage-a-2026-12-17', stage_mode: true, stage_lock: true, based_on: (raw.workflow || raw).versionId || (raw.workflow || raw).activeVersionId || 'unknown' }
};
// the inbound path must not collide with the live v2 webhook
const hook = outWf.nodes.find((x) => x.type === 'n8n-nodes-base.webhook');
if (hook) { hook.parameters.path = 'ava-live-responder-v21-stage-a'; delete hook.webhookId; }
for (const n of outWf.nodes) if (n.type === 'n8n-nodes-base.wait') delete n.webhookId;

// self-checks: STAGE_MODE true, lock on, every jsCode parses
const js = coreNode.parameters.jsCode;
if (!/const STAGE_MODE = true;/.test(js) || !/const STAGE_LOCK = true;/.test(js)) { console.error('stage lock missing'); process.exit(1); }
for (const n of outWf.nodes) if (n.parameters && n.parameters.jsCode) new Function('$', '$input', '$vars', '$getWorkflowStaticData', n.parameters.jsCode);
writeFileSync(dst, JSON.stringify(outWf, null, 2));
console.log('OK ' + dst + ' · nodes ' + outWf.nodes.length + ' · active false · STAGE_MODE true · STAGE_LOCK true · webhook ' + (hook ? hook.parameters.path : 'none'));
