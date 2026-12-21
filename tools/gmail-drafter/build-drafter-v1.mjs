// tools/gmail-drafter/build-drafter-v1.mjs · builds WF-AVA-GMAIL-INBOX-DRAFTER-v1.json (Dec 20 2026). Local file only.
// Run: node tools/gmail-drafter/build-drafter-v1.mjs <out.json>
// Flow: Gmail Trigger (Primary inbox, polls every 5 minutes; an empty poll starts no run) -> which inbox? (must be
// shane@aivoiceagency.ai, else stop) -> site brain -> screen + classify + draft (same 0/0 lock as responder v2.2) ->
// Gmail CREATE DRAFT in the same thread (never send) -> Gmail confirms it -> thread marked for 24 h + "Gmail Draft Ready" card to /hq/
// when HQ_FEED_URL is set.
import { readFileSync, writeFileSync } from 'fs';
const out = process.argv[2];
if (!out) { console.error('usage: node build-drafter-v1.mjs <out.json>'); process.exit(2); }
const strip = (s) => s.replace(/^'use strict';\s*$/m, '').replace(/^module\.exports = [\s\S]*?;\s*$/m, '').trim();
const core = strip(readFileSync(new URL('../responder-v2/core-v22.js', import.meta.url), 'utf8'));
const drafter = strip(readFileSync(new URL('./drafter.js', import.meta.url), 'utf8'));
const GMAIL = { gmailOAuth2: { id: '75yoiG46HfIX5VkQ', name: 'Gmail OAuth2 API' } };
const INBOX = 'shane@aivoiceagency.ai';

const tail = `
// ---- n8n: WF-AVA-GMAIL-INBOX-DRAFTER-v1 · drafts only, 0 sends ----
const INBOX = '${INBOX}';
const prof = ($('Which inbox? (profile)').first().json || {}).body || {};
if (String(prof.emailAddress || '').toLowerCase() !== INBOX) return [];   // wrong or unknown inbox: draft nothing
const brain = ($('Load site brain (210 pairs)').first().json.body || {}).pairs || [];
const S = $getWorkflowStaticData('global');
const SIGN_D = { ava: 'Shane · Founder · AI Voice Agency', ai100x: 'Shane · Founder · AI100X', aic: 'Shane · Founder · AI Chauffeur' };
let hqUrl = ''; try { hqUrl = String($vars.HQ_FEED_URL || ''); } catch (e) {}
const outItems = []; const inRun = {};   // one draft per thread per run; the 24-hour marker is written only after Gmail confirms
for (const it of $('Gmail Trigger (Primary, every 5 min)').all()) {
  const s = screen(it.json, S, Date.now());
  if (!s.keep || (s.threadId && inRun[s.threadId])) continue;
  const kind = classify(s), brand = brandOf(s);
  const book = brand === 'aic' ? 'https://aichauffeur.ai/book/' : 'https://aivoiceagency.ai/book';
  let body;
  if (kind === 'SALES_OR_DEMO_INQUIRY') {
    const { best, score } = matchBrain(s.subject + ' ' + s.text, brand, brain);
    const ans = best && score >= 3 ? sentencesOf(best.a).slice(0, 2).join(' ') : 'Thanks for reaching out. We build AI phone agents that answer every call and book the job, 100% Done-For-You.';
    const price = !/\\$497/.test(ans) && /\\b(price|pricing|cost|how much)\\b/i.test(s.subject + ' ' + s.text) ? ' The plan is $497/month + talk time, month to month, and you keep your existing phone number.' : '';
    body = 'Thanks for your note. ' + ans + price + ' Pick a time for a Discovery Call here: ' + book + ' or call ' + LINE[brand] + ' to hear what your phone can sound like.';
  } else if (kind === 'WARM_PROSPECT_OR_PARTNER') {
    body = 'Thanks for following up. I read your note and want to give it a proper answer. Pick a time that works for you here: ' + book + ' and we will go through it together.';
  } else {
    body = 'Thanks for your note. I read it and will reply personally soon.';
  }
  const L = lock(body, { book, brand });
  const text = (s.name ? 'Hi ' + s.name + ',' : 'Hi,') + '\\n\\n' + L.text + '\\n\\n' + SIGN_D[brand];
  if (s.threadId) inRun[s.threadId] = 1;
  const subject = /^re:/i.test(s.subject) ? s.subject : 'Re: ' + (s.subject || 'your note');
  outItems.push({ json: { to: s.from, subject, threadId: s.threadId, messageId: s.messageId, kind, brand, draft: text,
    hqUrl: /^https:\\/\\//.test(hqUrl) ? hqUrl : '',
    card: { feed: 'responder', kind: 'gmail-draft', stage: 'A', version: 'gmail-1', tag: 'Gmail Draft Ready', sent: false, at: new Date().toISOString(),
      brand, channel: 'EMAIL', route: kind, why: s.why, inbound: clip(s.subject + ' · ' + s.text, 400), reply: text, needs_shane: kind !== 'OTHER_HUMAN_NOTE',
      thread_url: s.threadId ? 'https://mail.google.com/mail/u/' + INBOX + '/#all/' + s.threadId : null, guardrail: { passed: L.trips.length === 0, trips: L.trips } } } });
}
return outItems;
`;

// Runs after Gmail answers. Only a draft Gmail really created marks its thread and makes a "Gmail Draft Ready" card.
// A failed one leaves no marker, so the next message or poll on that thread gets its draft.
const confirm = `
const S = $getWorkflowStaticData('global'); S.drafted = S.drafted || {};
const asked = $('Screen + classify + draft (0/0 lock)').all();
const outItems = [];
$input.all().forEach((it, i) => {
  const r = it.json || {}, p = Array.isArray(it.pairedItem) ? it.pairedItem[0] : it.pairedItem;
  const src = asked[p && typeof p === 'object' && Number.isInteger(p.item) ? p.item : (Number.isInteger(p) ? p : i)];
  if (!src || it.error || r.error || !r.id || !(r.message && r.message.id)) return;
  const j = src.json;
  if (j.threadId) S.drafted[j.threadId] = Date.now();
  outItems.push({ json: { draftId: r.id, threadId: j.threadId, hqUrl: j.hqUrl, card: Object.assign({}, j.card, { at: new Date().toISOString() }) }, pairedItem: { item: i } });
});
return outItems;
`;

const ifNode = (id, name, position, expr) => ({ id, name, type: 'n8n-nodes-base.if', typeVersion: 2.2, position,
  parameters: { conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
    conditions: [{ leftValue: expr, rightValue: '', operator: { type: 'boolean', operation: 'true', singleValue: true } }], combinator: 'and' } } });
// n8n reads options.response.response.fullResponse, and `resp` is dropped in as options.response.
const resp = { response: { fullResponse: true, neverError: true } };
const nodes = [
  { id: 'g1a00001-0000-4000-8000-000000000001', name: 'Gmail Trigger (Primary, every 5 min)', type: 'n8n-nodes-base.gmailTrigger', typeVersion: 1.2, position: [0, 0],
    credentials: GMAIL, parameters: { pollTimes: { item: [{ mode: 'everyX', value: 5, unit: 'minutes' }] }, simple: false,
      filters: { labelIds: ['INBOX'], q: 'category:primary -from:me newer_than:1d' }, options: {} } },
  { id: 'g1a00002-0000-4000-8000-000000000002', name: 'Which inbox? (profile)', type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, position: [224, 0],
    executeOnce: true, onError: 'continueRegularOutput', credentials: GMAIL,
    parameters: { method: 'GET', url: 'https://gmail.googleapis.com/gmail/v1/users/me/profile', authentication: 'predefinedCredentialType', nodeCredentialType: 'gmailOAuth2',
      options: { timeout: 6000, response: resp } } },
  { id: 'g1a00003-0000-4000-8000-000000000003', name: 'Load site brain (210 pairs)', type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, position: [448, 0],
    executeOnce: true, onError: 'continueRegularOutput',
    parameters: { method: 'GET', url: 'https://aivoiceagency.ai/assets/data/site-brain-2027.json', options: { timeout: 6000, response: resp } } },
  { id: 'g1a00004-0000-4000-8000-000000000004', name: 'Screen + classify + draft (0/0 lock)', type: 'n8n-nodes-base.code', typeVersion: 2, position: [672, 0],
    parameters: { mode: 'runOnceForAllItems', jsCode: core + '\n\n' + drafter + '\n\n' + tail.trim() + '\n' } },
  { id: 'g1a00005-0000-4000-8000-000000000005', name: 'Create threaded Gmail draft (never sends)', type: 'n8n-nodes-base.gmail', typeVersion: 2.1, position: [896, 0],
    credentials: GMAIL, onError: 'continueRegularOutput', retryOnFail: true, maxTries: 2, waitBetweenTries: 5000,
    parameters: { resource: 'draft', operation: 'create', subject: '={{ $json.subject }}', emailType: 'text', message: '={{ $json.draft }}',
      options: { threadId: '={{ $json.threadId }}', sendTo: '={{ $json.to }}' } } },
  { id: 'g1a00008-0000-4000-8000-000000000008', name: 'Draft confirmed? (mark thread)', type: 'n8n-nodes-base.code', typeVersion: 2, position: [1120, 0],
    parameters: { mode: 'runOnceForAllItems', jsCode: confirm.trim() + '\n' } },
  ifNode('g1a00006-0000-4000-8000-000000000006', 'Push card to /hq/?', [1344, 0], '={{ !!$json.hqUrl }}'),
  { id: 'g1a00007-0000-4000-8000-000000000007', name: '/hq/ card (Gmail Draft Ready)', type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, position: [1568, -80],
    onError: 'continueRegularOutput',
    parameters: { method: 'POST', url: '={{ $json.hqUrl }}', sendHeaders: true,
      headerParameters: { parameters: [{ name: 'Authorization', value: '={{ "Bearer " + $vars.HQ_FEED_SECRET }}' }] },
      sendBody: true, specifyBody: 'json', jsonBody: '={{ JSON.stringify($json.card) }}',
      options: { timeout: 6000, response: resp } } }
];
const C = (to) => ({ main: [[{ node: to, type: 'main', index: 0 }]] });
const connections = {
  'Gmail Trigger (Primary, every 5 min)': C('Which inbox? (profile)'),
  'Which inbox? (profile)': C('Load site brain (210 pairs)'),
  'Load site brain (210 pairs)': C('Screen + classify + draft (0/0 lock)'),
  'Screen + classify + draft (0/0 lock)': C('Create threaded Gmail draft (never sends)'),
  'Create threaded Gmail draft (never sends)': C('Draft confirmed? (mark thread)'),
  'Draft confirmed? (mark thread)': C('Push card to /hq/?'),
  'Push card to /hq/?': { main: [[{ node: '/hq/ card (Gmail Draft Ready)', type: 'main', index: 0 }], []] }
};
const wf = { name: 'WF-AVA-GMAIL-INBOX-DRAFTER-v1', nodes, connections, settings: { executionOrder: 'v1', saveManualExecutions: true }, active: false,
  meta: { version: '1.1.0-2026-12-20', drafts_only: true } };
// self-checks: no send operation anywhere, code parses
for (const n of nodes) {
  if (n.type === 'n8n-nodes-base.gmail' && !(n.parameters.resource === 'draft' && n.parameters.operation === 'create')) throw new Error('gmail node is not draft/create');
  if (n.type.endsWith('httpRequest') && n.parameters.options.response.response.fullResponse !== true) throw new Error('full response option is nested wrong on ' + n.name);
  if (n.parameters.jsCode) new Function('$', '$input', '$vars', '$getWorkflowStaticData', n.parameters.jsCode);
}
writeFileSync(out, JSON.stringify(wf, null, 2));
console.log('OK ' + out + ' · nodes ' + nodes.length + ' · gmail op draft/create only · inbox guard ' + INBOX);
