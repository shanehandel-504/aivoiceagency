// tools/gmail-drafter/live/drafter.sdk.js · the source of WF-AVA-GMAIL-INBOX-DRAFTER-v2.2-LIVE (Dec 21 2026).
// This is workflow builder code for the automation, not a script to run. Tested offline by tools/tests/mail-desk.test.mjs.
// It only listens, asks our server, runs the model and saves Gmail DRAFTS. All rules live in api/_hq/mail-desk.js.
// It stays OFF while WF-AVA-GMAIL-INBOX-DRAFTER-v1 is on: both would draft the same mail.
import { workflow, node, trigger, sticky, newCredential, ifElse, expr } from '@n8n/workflow-sdk';

const gather = `
// One small request for the whole poll. Only the header lines the screen needs leave this step.
const S = $getWorkflowStaticData('global');
S.drafted = S.drafted || {};
const now = Date.now();
for (const k of Object.keys(S.drafted)) if (!(now - Number(S.drafted[k]) < 86400000)) delete S.drafted[k];
const prof = ($('Which inbox? (profile)').first().json || {}).body || {};
const KEEP = ['from', 'date', 'auto-submitted', 'precedence', 'list-unsubscribe', 'list-id', 'return-path', 'x-autoreply', 'x-autorespond', 'x-failed-recipients'];
const cut = (v) => typeof v === 'string' ? v.slice(0, 300) : Array.isArray(v) ? v.slice(0, 2).map(cut) : v;
const some = (h) => {
  if (typeof h === 'string') return h.slice(0, 6000);
  if (Array.isArray(h)) return h.filter((x) => KEEP.includes(String((x && (x.name || x.key)) || '').toLowerCase()));
  const o = {}; for (const k of Object.keys(h || {})) if (KEEP.includes(k.toLowerCase())) o[k] = cut(h[k]);
  return o;
};
const drafted = {}, all = $('Gmail Trigger (Primary, every 5 min)').all().slice(0, 40);
const room = Math.floor(40000 / Math.max(10, all.length));   // letters for each mail, so the whole request stays small
const items = all.map((it, i) => {
  const m = it.json || {}, f = m.from && m.from.value && m.from.value[0];
  if (m.threadId && S.drafted[m.threadId]) drafted[m.threadId] = S.drafted[m.threadId];
  return { i, id: m.id, threadId: m.threadId, from: f ? { value: [{ name: String(f.name || '').slice(0, 120), address: String(f.address || '').slice(0, 200) }] } : cut(m.from && m.from.text ? m.from.text : m.from || m.From || ''),
    subject: String(m.subject || m.Subject || '').slice(0, 300), date: m.internalDate || m.date || null, headers: some(m.headers || (m.payload && m.payload.headers) || {}),
    text: String(m.text || m.textPlain || m.snippet || '').slice(0, room) };
});
return [{ json: { stage: 'mail', profile: String(prof.emailAddress || ''), items, drafted }, pairedItem: { item: 0 } }];
`;

const split = `
// One item per real person. If the mail desk did not answer, or this is not our inbox, stop loudly so the Error Sentry hears it.
const r = $input.first().json || {}, b = r.body || {};
if (r.statusCode !== 200 || b.ok !== true || !Array.isArray(b.items)) {
  throw new Error('Mail desk did not answer. No mail was drafted in this run. Reason: ' + String(b.reason || b.error || r.statusCode || 'offline').replace(/[^a-z0-9 -]/gi, '').slice(0, 40));
}
return b.items.filter((x) => x && !x.skip && x.ctx && x.ctx.threadId === x.threadId)
  .map((x) => ({ json: { i: x.i, threadId: x.threadId, kind: x.kind, ask: x.ask === true, system: x.system, user: x.user, ctx: x.ctx }, pairedItem: { item: 0 } }));
`;

const words = `
// The model answer goes back to ITS OWN mail through the item link, never by place in the list. A lost link stops the run.
return $input.all().map((it, i) => {
  const src = $('Split mails (one item each)').itemMatching(i).json, r = it.json || {};
  const text = (Array.isArray(r.output) ? r.output : []).filter((o) => o && o.type === 'message')
    .map((o) => (Array.isArray(o.content) ? o.content : []).filter((c) => c && c.type === 'output_text').map((c) => String(c.text || '')).join('')).join('').trim();
  const state = src.ask !== true ? 'off' : (it.error || r.error || r.status === 'incomplete' || !text ? 'error' : 'ok');
  return { json: { i: src.i, threadId: src.threadId, kind: src.kind, ctx: src.ctx, modelText: state === 'ok' ? text.slice(0, 4000) : '', modelState: state }, pairedItem: { item: i } };
});
`;

const confirm = `
// Runs after Gmail answers. Only a draft Gmail really created (a draft id and a message id) marks its thread for 24 hours and
// makes a card. A failed one leaves no mark, so the next mail on that thread gets its draft.
const S = $getWorkflowStaticData('global'); S.drafted = S.drafted || {};
const out = [];
$input.all().forEach((it, i) => {
  const r = it.json || {};
  if (it.error || r.error || !r.id || !(r.message && r.message.id)) return;
  const f = ($('Finish the draft (server)').itemMatching(i).json || {}).body || {};
  if (!f.draft || !f.card) return;
  if (f.draft.threadId) S.drafted[f.draft.threadId] = Date.now();
  out.push({ json: { draftId: r.id, threadId: f.draft.threadId, card: Object.assign({}, f.card, { at: new Date().toISOString() }) }, pairedItem: { item: i } });
});
return out;
`;

const inboxTrigger = trigger({
  type: 'n8n-nodes-base.gmailTrigger',
  version: 1.4,
  config: {
    name: 'Gmail Trigger (Primary, every 5 min)',
    position: [0, 0],
    credentials: { gmailOAuth2: newCredential('Gmail OAuth2 API', '75yoiG46HfIX5VkQ') },
    parameters: {
      pollTimes: { item: [{ mode: 'everyX', value: 5, unit: 'minutes' }] },
      authentication: 'oAuth2',
      event: 'messageReceived',
      simple: false,
      maxResults: 10,
      filters: { labelIds: ['INBOX'], q: 'category:primary -from:me newer_than:1d', readStatus: 'both' },
      options: {}
    }
  },
  output: [{ id: 'm1', threadId: 't1', from: { value: [{ name: 'Pat Example', address: 'pat@example.com' }] }, subject: 'Pricing', text: 'How much is it?', headers: { 'auto-submitted': 'Auto-Submitted: no' } }]
});

const profile = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.2,
  config: {
    name: 'Which inbox? (profile)',
    position: [220, 0],
    executeOnce: true,
    onError: 'continueRegularOutput',
    retryOnFail: true,
    maxTries: 2,
    waitBetweenTries: 2000,
    credentials: { gmailOAuth2: newCredential('Gmail OAuth2 API', '75yoiG46HfIX5VkQ') },
    parameters: {
      method: 'GET',
      url: 'https://gmail.googleapis.com/gmail/v1/users/me/profile',
      authentication: 'predefinedCredentialType',
      nodeCredentialType: 'gmailOAuth2',
      options: { timeout: 8000, response: { response: { fullResponse: true, neverError: true } } }
    }
  },
  output: [{ statusCode: 200, body: { emailAddress: 'inbox@example.com' } }]
});

const gatherMail = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: { name: 'Gather the mail (small body)', position: [440, 0], parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: gather } },
  output: [{ stage: 'mail', profile: 'inbox@example.com', items: [{ i: 0, id: 'm1', threadId: 't1' }], drafted: {} }]
});

const screenMail = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.2,
  config: {
    name: 'Screen the mail (server)',
    position: [660, 0],
    onError: 'continueRegularOutput',
    retryOnFail: true,
    maxTries: 3,
    waitBetweenTries: 3000,
    parameters: {
      method: 'POST',
      url: expr('{{ $vars.HQ_FEED_URL.split("?")[0] }}?op=responder-desk'),
      sendHeaders: true,
      headerParameters: { parameters: [{ name: 'Authorization', value: expr('Bearer {{ $vars.HQ_FEED_SECRET }}') }] },
      sendBody: true,
      contentType: 'json',
      specifyBody: 'json',
      jsonBody: expr('{{ JSON.stringify($json) }}'),
      options: { timeout: 10000, response: { response: { fullResponse: true, neverError: true } } }
    }
  },
  output: [{ statusCode: 200, body: { ok: true, items: [{ i: 0, threadId: 't1', skip: null, kind: 'SALES_OR_DEMO_INQUIRY', ask: true, system: 's', user: 'u', ctx: { threadId: 't1' } }] } }]
});

const splitMail = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: { name: 'Split mails (one item each)', position: [880, 0], parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: split } },
  output: [{ i: 0, threadId: 't1', kind: 'SALES_OR_DEMO_INQUIRY', ask: true, system: 's', user: 'u', ctx: { threadId: 't1' } }]
});

const askModel = ifElse({
  version: 2.2,
  config: {
    name: 'Ask the model?',
    position: [1100, 0],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'strict' },
        conditions: [{ leftValue: expr('{{ $json.ask === true }}'), rightValue: '', operator: { type: 'boolean', operation: 'true', singleValue: true } }],
        combinator: 'and'
      }
    }
  },
  output: [{ i: 0, threadId: 't1', kind: 'SALES_OR_DEMO_INQUIRY', ask: true, system: 's', user: 'u', ctx: { threadId: 't1' } }]
});

const writeDraft = node({
  type: '@n8n/n8n-nodes-langchain.openAi',
  version: 2.3,
  config: {
    name: 'Write the draft (model)',
    position: [1320, -120],
    onError: 'continueRegularOutput',
    credentials: { openAiApi: newCredential('n8n free OpenAI API credits', 'hhU1zAAHi9a8sxk4') },
    parameters: {
      resource: 'text',
      operation: 'response',
      modelId: { __rl: true, mode: 'list', value: 'gpt-5.6-luna', cachedResultName: 'GPT-5.6-LUNA' },
      responses: {
        values: [
          { type: 'text', role: 'system', content: expr('{{ $json.system }}') },
          { type: 'text', role: 'user', content: expr('{{ $json.user }}') }
        ]
      },
      simplify: false,
      options: { maxTokens: 900, store: false, reasoning: { reasoningOptions: { effort: 'low', summary: 'none' } } }
    }
  },
  output: [{ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: 'Thanks.' }] }] }]
});

const readWords = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: { name: 'Read the words (stay paired)', position: [1540, 0], parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: words } },
  output: [{ i: 0, threadId: 't1', kind: 'SALES_OR_DEMO_INQUIRY', ctx: { threadId: 't1' }, modelText: 'Thanks.', modelState: 'ok' }]
});

const finishDraft = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.2,
  config: {
    name: 'Finish the draft (server)',
    position: [1760, 0],
    onError: 'continueRegularOutput',
    retryOnFail: true,
    maxTries: 3,
    waitBetweenTries: 3000,
    parameters: {
      method: 'POST',
      url: expr('{{ $vars.HQ_FEED_URL.split("?")[0] }}?op=responder-desk'),
      sendHeaders: true,
      headerParameters: { parameters: [{ name: 'Authorization', value: expr('Bearer {{ $vars.HQ_FEED_SECRET }}') }] },
      sendBody: true,
      contentType: 'json',
      specifyBody: 'json',
      jsonBody: expr('{{ JSON.stringify({ stage: "mail-final", item: { i: $json.i, threadId: $json.threadId, kind: $json.kind }, ctx: $json.ctx, modelText: $json.modelText, modelState: $json.modelState }) }}'),
      options: { timeout: 10000, response: { response: { fullResponse: true, neverError: true } } }
    }
  },
  output: [{ statusCode: 200, body: { ok: true, draft: { threadId: 't1', to: 'pat@example.com', subject: 'Re: Pricing', text: 'Hi Pat,' }, card: { kind: 'gmail-draft' }, trips: [] } }]
});

const draftReady = ifElse({
  version: 2.2,
  config: {
    name: 'Is there a draft to save?',
    position: [1980, 0],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'strict' },
        conditions: [{ leftValue: expr('{{ $json.statusCode === 200 && !!((($json.body || {}).draft || {}).to) }}'), rightValue: '', operator: { type: 'boolean', operation: 'true', singleValue: true } }],
        combinator: 'and'
      }
    }
  },
  output: [{ statusCode: 200, body: { ok: true, draft: { threadId: 't1', to: 'pat@example.com', subject: 'Re: Pricing', text: 'Hi Pat,' }, card: { kind: 'gmail-draft' }, trips: [] } }]
});

const createDraft = node({
  type: 'n8n-nodes-base.gmail',
  version: 2.1,
  config: {
    name: 'Create Gmail draft (never sends)',
    position: [2200, -120],
    onError: 'continueRegularOutput',
    retryOnFail: true,
    maxTries: 2,
    waitBetweenTries: 5000,
    credentials: { gmailOAuth2: newCredential('Gmail OAuth2 API', '75yoiG46HfIX5VkQ') },
    parameters: {
      authentication: 'oAuth2',
      resource: 'draft',
      operation: 'create',
      subject: expr('{{ $json.body.draft.subject }}'),
      emailType: 'text',
      message: expr('{{ $json.body.draft.text }}'),
      options: { threadId: expr('{{ $json.body.draft.threadId }}'), sendTo: expr('{{ $json.body.draft.to }}') }
    }
  },
  output: [{ id: 'r1', message: { id: 'm2', threadId: 't1' } }]
});

const draftConfirmed = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: { name: 'Draft confirmed? (mark thread)', position: [2420, -120], parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: confirm } },
  output: [{ draftId: 'r1', threadId: 't1', card: { kind: 'gmail-draft' } }]
});

const cardOnly = ifElse({
  version: 2.2,
  config: {
    name: 'A card without a draft?',
    position: [2200, 120],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'strict' },
        conditions: [{ leftValue: expr('{{ $json.statusCode === 200 && !!(($json.body || {}).card) }}'), rightValue: '', operator: { type: 'boolean', operation: 'true', singleValue: true } }],
        combinator: 'and'
      }
    }
  },
  output: [{ statusCode: 200, body: { ok: true, draft: null, card: { kind: 'staged-reply' }, trips: [] } }]
});

const hqCard = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.2,
  config: {
    name: '/hq/ card',
    position: [2640, 0],
    onError: 'continueRegularOutput',
    retryOnFail: true,
    maxTries: 2,
    waitBetweenTries: 3000,
    parameters: {
      method: 'POST',
      url: expr('{{ $vars.HQ_FEED_URL.split("?")[0] }}?op=responder-ingest'),
      sendHeaders: true,
      headerParameters: { parameters: [{ name: 'Authorization', value: expr('Bearer {{ $vars.HQ_FEED_SECRET }}') }] },
      sendBody: true,
      contentType: 'json',
      specifyBody: 'json',
      jsonBody: expr('{{ JSON.stringify($json.card || ($json.body || {}).card) }}'),
      options: { timeout: 8000, response: { response: { fullResponse: true, neverError: true } } }
    }
  },
  output: [{ statusCode: 200, body: { ok: true, id: 'c1' } }]
});

const note = sticky('## Gmail Drafter v2.2 · drafts only\nKeep this OFF while WF-AVA-GMAIL-INBOX-DRAFTER-v1 is on. Both would draft the same mail.\nRules and words: api/_hq/mail-desk.js on our server. The only Gmail write here is "create draft".', [], { color: 3, position: [0, -320], width: 620, height: 180 });

export default workflow('wf-ava-gmail-inbox-drafter-v22-live', 'WF-AVA-GMAIL-INBOX-DRAFTER-v2.2-LIVE', {
  settings: { executionOrder: 'v1', errorWorkflow: 'SlnAeMrVRORsF0w7', timezone: 'America/Chicago' }
})
  .add(inboxTrigger)
  .to(profile)
  .to(gatherMail)
  .to(screenMail)
  .to(splitMail)
  .to(askModel.onTrue(writeDraft.to(readWords)).onFalse(readWords))
  .add(readWords)
  .to(finishDraft)
  .to(draftReady.onTrue(createDraft.to(draftConfirmed.to(hqCard))).onFalse(cardOnly.onTrue(hqCard)))
  .add(note);
