// tools/gmail-drafter/live/drafter.sdk.js · the source of WF-AVA-GMAIL-INBOX-DRAFTER-v2.2-LIVE (Dec 21 2026).
// This is workflow builder code for the automation, not a script to run. Tested offline by tools/tests/mail-desk.test.mjs.
// It only listens, asks our server, runs the model, saves Gmail DRAFTS and puts an opt-out on the shared stop list. All rules live in api/_hq/mail-desk.js.
// The model name is not in this file: MODEL_ID_HERE and MODEL_NAME_HERE stand for the one that is set in the workflow itself.
// ON since Dec 22 2026, and WF-AVA-GMAIL-INBOX-DRAFTER-v1 is off. Never run both: they would draft the same mail.
// The trigger looks every 15 minutes (house rule: no timer faster than that). Its name still says 5, because the gather step reads it by that name.
// The Primary tab is category:personal in this search. Tested on our inbox Dec 22 2026: category:primary found 0 mails in 7 days, category:personal found 4.
import { workflow, node, trigger, sticky, newCredential, ifElse, expr } from '@n8n/workflow-sdk';

// A step is only tried again when it reports an error, so an answer like 500 has to count as one here.
const webTry = { timeout: 10000, response: { response: { fullResponse: true, neverError: false } } };
const eachTry = { timeout: 8000, batching: { batch: { batchSize: 1, batchInterval: 300 } }, response: { response: { fullResponse: true, neverError: false } } };
const stopTable = { __rl: true, mode: 'list', value: 'aq4fr6bHUadh69Oe', cachedResultName: 'omni_drip_stop_v1' };

const gather = `
// One small request for the whole poll. Only the header lines the screen needs leave this step.
const S = $getWorkflowStaticData('global');
S.drafted = S.drafted || {};
const now = Date.now();
for (const k of Object.keys(S.drafted)) if (!(now - Number(S.drafted[k]) < 86400000)) delete S.drafted[k];
// Which inbox is this? The sender of the last sent mails says it: the most common address wins. No answer = no name, and the server stops the run.
const count = {};
for (const it of $('Which inbox? (profile)').all()) { const a = it.error ? null : String((it.json || {}).From || '').toLowerCase().match(/[^\\s<>"]+@[^\\s<>"]+/g); if (a) count[a[a.length - 1]] = (count[a[a.length - 1]] || 0) + 1; }
const box = Object.keys(count).sort((a, b) => count[b] - count[a])[0] || '';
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
return [{ json: { stage: 'mail', profile: box, items, drafted }, pairedItem: { item: 0 } }];
`;

const split = `
// One item per real person. An opt-out brings its row for the stop list and its card along. If the mail desk did not answer, or this is not our inbox, stop loudly so the Error Sentry hears it.
const r = $input.first().json || {}, b = r.body || {};
if (r.statusCode !== 200 || b.ok !== true || !Array.isArray(b.items)) {
  throw new Error('Mail desk did not answer. No mail was drafted in this run. Reason: ' + String(b.reason || b.error || r.statusCode || 'offline').replace(/[^a-z0-9 -]/gi, '').slice(0, 40));
}
return b.items.filter((x) => x && !x.skip && x.ctx && x.ctx.threadId === x.threadId)
  .map((x) => ({ json: { i: x.i, threadId: x.threadId, kind: x.kind, ask: x.ask === true, system: x.system, user: x.user, ctx: x.ctx, stop_row: x.stop_row || null, card: x.card || null }, pairedItem: { item: 0 } }));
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

const stops = `
// One try for every opt-out that is not on the stop list yet. The first time they come from the mail desk, after that from the wait step. The row
// keeps its key and its time, so a second try fills the same row. When it is not clear if it is a test, it is one.
return $input.all().map((it, i) => {
  const j = it.json || {}, r = j.row || j.stop_row || {}, t = (v) => (v == null ? '' : String(v));
  return { json: { tries: Number(j.tries || 0) + 1, card: j.card, row: { contact_key: t(r.contact_key) || 'e:' + t(r.email), phone10: t(r.phone10), email: t(r.email), channel: (t(r.channel) || 'email').toLowerCase(), reason: t(r.reason) || 'STOP',
    brand: t(r.brand) || 'ava', at: t(r.at) || new Date().toISOString(), test: r.test !== false } }, pairedItem: { item: i } };
});
`;

const saved = `
// Only proof counts. A saved row comes back with its own id. An error, an empty answer or our own item passed along means "no".
const back = $input.all().filter((i) => !i.error && i.json && i.json.id != null).map((i) => i.json.contact_key);
return $('Opt-outs to save').all().map((it, i) => {
  const j = it.json, ok = back.includes(j.row.contact_key), done = ok || j.tries >= 3, card = Object.assign({}, j.card);
  if (done) card.owner_alert = String(card.owner_alert || '') + (ok ? ' They are on the stop list now.' : ' The stop list did not save it. Please add this address by hand.');
  return { json: { tries: j.tries, saved: ok, done, row: j.row, card }, pairedItem: { item: i } };
});
`;

const alarmWords = `
// The last step, on purpose: every opt-out, draft and card of this run is already done. Nothing here fails quietly. When a step that matters did not
// work, this run ends in an error, and the error workflow tells a person. The words never hold anything a customer wrote.
const all = (n) => { const out = []; for (let r = 0; r < 20; r++) { try { out.push(...$(n).all(0, r)); } catch (e) { break; } } return out; };
const ok = (i) => !i.error && !!i.json && i.json.statusCode >= 200 && i.json.statusCode < 300, bad = [];
if (all('Did it save?').some((i) => i.json.done && !i.json.saved)) bad.push('an opt-out was not saved on the stop list');
if (all('Finish the draft (server)').some((i) => !ok(i))) bad.push('a mail got no draft');
if (all('Create Gmail draft (never sends)').some((i) => i.error || !i.json || i.json.error || !i.json.id)) bad.push('a Gmail draft was not saved');
if (all('/hq/ card').some((i) => !ok(i))) bad.push('a card did not reach the board');
if (bad.length) throw new Error('Needs a person: ' + bad.join(', ') + '. Open this run and the inbox to see which mail.');
return [];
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
      pollTimes: { item: [{ mode: 'everyX', value: 15, unit: 'minutes' }] },
      authentication: 'oAuth2',
      event: 'messageReceived',
      simple: false,
      maxResults: 10,
      filters: { labelIds: ['INBOX'], q: '{category:personal label:ai-chauffeur} -from:me newer_than:1d', readStatus: 'both' },
      options: {}
    }
  },
  output: [{ id: 'm1', threadId: 't1', from: { value: [{ name: 'Pat Example', address: 'pat@example.com' }] }, subject: 'Pricing', text: 'How much is it?', headers: { 'auto-submitted': 'Auto-Submitted: no' } }]
});

const profile = node({
  type: 'n8n-nodes-base.gmail',
  version: 2.2,
  config: {
    name: 'Which inbox? (profile)',
    position: [220, 0],
    executeOnce: true,
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    retryOnFail: true,
    maxTries: 3,
    waitBetweenTries: 2000,
    credentials: { gmailOAuth2: newCredential('Gmail OAuth2 API', '75yoiG46HfIX5VkQ') },
    // Dec 23 2026: the saved Gmail sign-in refuses plain web requests, so the inbox name comes from the last sent mails.
    parameters: { authentication: 'oAuth2', resource: 'message', operation: 'getAll', returnAll: false, limit: 10, simple: true, filters: { q: 'in:sent', readStatus: 'both' } }
  },
  output: [{ id: 's1', From: 'Shane <inbox@example.com>' }]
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
      options: webTry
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

const isStop = ifElse({
  version: 2.2,
  config: {
    name: 'Does this mail ask us to stop?',
    position: [1100, 0],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'strict' },
        conditions: [{ leftValue: expr('{{ !!($json.stop_row && $json.stop_row.email) }}'), rightValue: '', operator: { type: 'boolean', operation: 'true', singleValue: true } }],
        combinator: 'and'
      }
    }
  },
  output: [{ i: 0, threadId: 't1', kind: 'STOP_REQUEST', ask: false, ctx: { threadId: 't1' }, stop_row: { contact_key: 'e:pat@example.com', email: 'pat@example.com' }, card: { route: 'stop' } }]
});

const stopWork = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: { name: 'Opt-outs to save', position: [1320, -420], parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: stops } },
  output: [{ tries: 1, card: { route: 'stop' }, row: { contact_key: 'e:pat@example.com', phone10: '', email: 'pat@example.com', channel: 'email', reason: 'STOP', brand: 'ava', at: '2026-12-22T18:00:00.000Z', test: false } }]
});

const saveStop = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Save the stop',
    position: [1540, -420],
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    parameters: {
      resource: 'row',
      operation: 'upsert',
      dataTableId: stopTable,
      matchType: 'allConditions',
      filters: { conditions: [
        { keyName: 'contact_key', condition: 'eq', keyValue: expr("{{ $json.row.contact_key || 'none' }}") },
        { keyName: 'at', condition: 'eq', keyValue: expr("{{ $json.row.at || 'none' }}") }
      ] },
      columns: {
        mappingMode: 'defineBelow',
        value: {
          contact_key: expr('{{ $json.row.contact_key }}'),
          phone10: expr('{{ $json.row.phone10 }}'),
          email: expr('{{ $json.row.email }}'),
          channel: expr('{{ $json.row.channel }}'),
          reason: expr('{{ $json.row.reason }}'),
          brand: expr('{{ $json.row.brand }}'),
          at: expr('{{ $json.row.at }}'),
          test: expr('{{ $json.row.test === true }}')
        },
        matchingColumns: [],
        schema: [
          { id: 'contact_key', displayName: 'contact_key', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: 'phone10', displayName: 'phone10', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: 'email', displayName: 'email', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: 'channel', displayName: 'channel', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: 'reason', displayName: 'reason', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: 'brand', displayName: 'brand', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: 'at', displayName: 'at', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: 'test', displayName: 'test', required: false, defaultMatch: false, display: true, type: 'boolean', canBeUsedToMatch: true }
        ]
      },
      options: {}
    }
  },
  output: [{ id: 1, contact_key: 'e:pat@example.com' }]
});

const didSave = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: { name: 'Did it save?', position: [1760, -420], parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: saved } },
  output: [{ tries: 1, saved: true, done: true, row: { contact_key: 'e:pat@example.com' }, card: { route: 'stop' } }]
});

const stopDone = ifElse({
  version: 2.2,
  config: {
    name: 'Saved, or three tries?',
    position: [1980, -420],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'strict' },
        conditions: [{ leftValue: expr('{{ $json.done === true }}'), rightValue: '', operator: { type: 'boolean', operation: 'true', singleValue: true } }],
        combinator: 'and'
      }
    }
  },
  output: [{ tries: 1, saved: true, done: true, card: { route: 'stop' } }]
});

const waitStop = node({
  type: 'n8n-nodes-base.wait',
  version: 1.3,
  config: { name: 'Wait 2 seconds', position: [1980, -620], parameters: { resume: 'timeInterval', amount: 2, unit: 'seconds' } },
  output: [{ tries: 1, saved: false, done: false }]
});

const askModel = ifElse({
  version: 2.2,
  config: {
    name: 'Ask the model?',
    position: [1320, 0],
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
    position: [1540, -120],
    onError: 'continueRegularOutput',
    credentials: { openAiApi: newCredential('n8n free OpenAI API credits', 'hhU1zAAHi9a8sxk4') },
    parameters: {
      resource: 'text',
      operation: 'response',
      modelId: { __rl: true, mode: 'list', value: 'MODEL_ID_HERE', cachedResultName: 'MODEL_NAME_HERE' },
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
  config: { name: 'Read the words (stay paired)', position: [1760, 0], parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: words } },
  output: [{ i: 0, threadId: 't1', kind: 'SALES_OR_DEMO_INQUIRY', ctx: { threadId: 't1' }, modelText: 'Thanks.', modelState: 'ok' }]
});

const finishDraft = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.2,
  config: {
    name: 'Finish the draft (server)',
    position: [1980, 0],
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
      options: webTry
    }
  },
  output: [{ statusCode: 200, body: { ok: true, draft: { threadId: 't1', to: 'pat@example.com', subject: 'Re: Pricing', text: 'Hi Pat,' }, card: { kind: 'gmail-draft' }, trips: [] } }]
});

const draftReady = ifElse({
  version: 2.2,
  config: {
    name: 'Is there a draft to save?',
    position: [2200, 0],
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
    position: [2420, -120],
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
  config: { name: 'Draft confirmed? (mark thread)', position: [2640, -120], parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: confirm } },
  output: [{ draftId: 'r1', threadId: 't1', card: { kind: 'gmail-draft' } }]
});

const cardOnly = ifElse({
  version: 2.2,
  config: {
    name: 'A card without a draft?',
    position: [2420, 120],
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
    position: [2860, 0],
    onError: 'continueRegularOutput',
    retryOnFail: true,
    maxTries: 3,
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
      options: eachTry
    }
  },
  output: [{ statusCode: 200, body: { ok: true, id: 'c1' } }]
});

const alarm = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: { name: 'Raise the alarm', position: [1100, 360], parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: alarmWords } },
  output: [{}]
});

const note = sticky('## Gmail Drafter v2.2 · drafts only\nKeep this OFF while WF-AVA-GMAIL-INBOX-DRAFTER-v1 is on. Both would draft the same mail.\nRules and words: api/_hq/mail-desk.js on our server. The only Gmail write here is "create draft".\nA mail that asks us to stop goes on the shared stop list first, with up to three real tries. When something that matters fails, the run ends in an error, so the error workflow tells a person.', [], { color: 3, position: [0, -320], width: 620, height: 260 });

export default workflow('wf-ava-gmail-inbox-drafter-v22-live', 'WF-AVA-GMAIL-INBOX-DRAFTER-v2.2-LIVE', {
  settings: { executionOrder: 'v1', errorWorkflow: 'SlnAeMrVRORsF0w7', timezone: 'America/Chicago' }
})
  .add(inboxTrigger)
  .to(profile)
  .to(gatherMail)
  .to(screenMail)
  .to(splitMail)
  .to(isStop.onTrue(stopWork).onFalse(askModel))
  .add(stopWork)
  .to(saveStop)
  .to(didSave)
  .to(stopDone.onTrue(hqCard).onFalse(waitStop))
  .add(waitStop)
  .to(stopWork)
  .add(splitMail)
  .to(alarm)
  .add(askModel.onTrue(writeDraft.to(readWords)).onFalse(readWords))
  .add(readWords)
  .to(finishDraft)
  .to(draftReady.onTrue(createDraft.to(draftConfirmed.to(hqCard))).onFalse(cardOnly.onTrue(hqCard)))
  .add(note);
