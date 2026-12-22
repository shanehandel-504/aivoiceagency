import { workflow, node, trigger, sticky, ifElse, expr } from '@n8n/workflow-sdk';

const crm = { httpHeaderAuth: { id: 'wOmBNtlzVgn2fVAc', name: 'GHL Header Auth' } };
const claimUrl = "{{ String($vars.HQ_FEED_URL || '').replace(/^http:/, 'https:').split('?')[0] + '?op=responder-claim' }}";
const deskUrl = "{{ String($vars.HQ_FEED_URL || '').replace(/^http:/, 'https:').split('?')[0] + '?op=responder-desk' }}";
const sentUrl = "{{ String($vars.HQ_FEED_URL || '').replace(/^http:/, 'https:').split('?')[0] + '?op=responder-sent' }}";
const feedHeaders = { parameters: [{ name: 'Authorization', value: expr("{{ 'Bearer ' + $vars.HQ_FEED_SECRET }}") }] };
const contactHeaders = { parameters: [{ name: 'Version', value: '2021-07-28' }, { name: 'Accept', value: 'application/json' }] };
const talkHeaders = { parameters: [{ name: 'Version', value: '2021-04-15' }, { name: 'Accept', value: 'application/json' }] };
const web = { timeout: 8000, response: { response: { fullResponse: true, neverError: true } } };
const webSlow = { timeout: 25000, response: { response: { fullResponse: true, neverError: true } } };
// The report may safely run twice. It raises an error on a bad answer, because the engine only tries again after an error. No other web step here ever runs twice.
const webTry = { timeout: 25000, response: { response: { fullResponse: true, neverError: false } } };
const isTrue = { type: 'boolean', operation: 'true', singleValue: true };
const look = { caseSensitive: true, leftValue: '', typeValidation: 'loose', version: 2 };

const tapped = trigger({
  type: 'n8n-nodes-base.webhook',
  version: 2.3,
  config: { name: 'Owner tapped Approve', position: [0, 200], parameters: { httpMethod: 'POST', path: 'hq-approve-send-v1', authentication: 'none', responseMode: 'onReceived', options: {} } },
  output: [{ headers: {}, params: {}, query: {}, body: { id: '0123456789abcdef01', aid: '0123456789abcdef01234567' } }]
});

const check = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Check the tap',
    position: [220, 200],
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: `// Two opaque ids and nothing else. Anything that does not look like them stops here. The ids alone send nothing: the claim decides.
const b = ($input.first().json || {}).body || {}, id = String(b.id || ''), aid = String(b.aid || '');
if (!/^[a-f0-9]{18}$/.test(id) || !/^[a-f0-9]{24}$/.test(aid)) return [];
return [{ json: { id, aid } }];`
    }
  },
  output: [{ id: '0123456789abcdef01', aid: '0123456789abcdef01234567' }]
});

const claim = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Claim the card once',
    position: [440, 200],
    executeOnce: true,
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    retryOnFail: false,
    parameters: {
      method: 'POST', url: expr(claimUrl), authentication: 'none', sendHeaders: true, headerParameters: feedHeaders, sendBody: true, contentType: 'json', specifyBody: 'json',
      jsonBody: expr("{{ JSON.stringify({ id: $('Check the tap').first().json.id, aid: $('Check the tap').first().json.aid }) }}"), options: webSlow
    }
  },
  output: [{ statusCode: 200, body: { ok: true, card: { id: '0123456789abcdef01', test: true, channel: 'SMS', brand: 'ava', contactId: '', reply: 'A staged reply', closesAt: 0, threadId: '' } } }]
});

const claimedOk = ifElse({
  version: 2.4,
  config: { name: 'Claimed?', position: [660, 200], parameters: { conditions: { options: look, conditions: [{ id: 'claimed', leftValue: expr("{{ $json.statusCode === 200 && ($json.body || {}).ok === true && (($json.body || {}).card || {}).id === $('Check the tap').first().json.id }}"), operator: isTrue, rightValue: '' }], combinator: 'and' } } },
  output: [{ statusCode: 200, body: { ok: true, card: { test: true } } }]
});

const isTest = ifElse({
  version: 2.4,
  config: { name: 'Test card?', position: [880, 200], parameters: { conditions: { options: look, conditions: [{ id: 'is-test', leftValue: expr('{{ $json.body.card.test !== false }}'), operator: isTrue, rightValue: '' }], combinator: 'and' } } },
  output: [{ statusCode: 200, body: { ok: true, card: { test: true } } }]
});

const standIn = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Stand-in (goes nowhere)',
    position: [1100, 40],
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: `// A test card ends here. No network, no contact, no message.
return [{ json: { ok: true, standin: true, reason: '', message_id: '' } }];`
    }
  },
  output: [{ ok: true, standin: true, reason: '', message_id: '' }]
});

const readContact = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Read contact',
    position: [1100, 340],
    executeOnce: true,
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    credentials: crm,
    parameters: {
      method: 'GET', url: expr("https://services.leadconnectorhq.com/contacts/{{ encodeURIComponent($('Claim the card once').first().json.body.card.contactId || 'none') }}"),
      authentication: 'genericCredentialType', genericAuthType: 'httpHeaderAuth', sendHeaders: true, headerParameters: contactHeaders, options: web
    }
  },
  output: [{ statusCode: 200, body: { contact: { id: 'contactTest01', phone: '+14145550123', email: '', dnd: false } } }]
});

const stopRows = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Stop rows',
    position: [1320, 340],
    executeOnce: true,
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    parameters: {
      resource: 'row', operation: 'get', dataTableId: { __rl: true, mode: 'list', value: 'aq4fr6bHUadh69Oe', cachedResultName: 'omni_drip_stop_v1' }, matchType: 'anyCondition',
      filters: { conditions: [
        { keyName: 'phone10', condition: 'eq', keyValue: expr("{{ String((($json.body || {}).contact || {}).phone || '').replace(/[^0-9]/g, '').slice(-10) || 'none' }}") },
        { keyName: 'email', condition: 'eq', keyValue: expr("{{ String((($json.body || {}).contact || {}).email || '').trim().toLowerCase() || 'none' }}") },
        { keyName: 'contact_key', condition: 'eq', keyValue: expr("{{ 'c:' + ($('Claim the card once').first().json.body.card.contactId || 'none') }}") }
      ] },
      returnAll: false, limit: 20, orderBy: true, orderByColumn: 'createdAt', orderByDirection: 'DESC'
    }
  },
  output: [{}]
});

const presend = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Presend check (server)',
    position: [1540, 340],
    executeOnce: true,
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    parameters: {
      method: 'POST', url: expr(deskUrl), authentication: 'none', sendHeaders: true, headerParameters: feedHeaders, sendBody: true, contentType: 'json', specifyBody: 'json',
      jsonBody: expr("{{ JSON.stringify({ stage: 'presend', id: $('Check the tap').first().json.id, aid: $('Check the tap').first().json.aid, contact: $('Read contact').first().json.statusCode === 200 ? $('Read contact').first().json.body : null, stops: $('Stop rows').all().map((i) => i.error || i.json.error || (Object.keys(i.json).length && !('contact_key' in i.json)) ? { error: 'read-failed' } : i.json), vars: { ours: $vars.OUR_NUMBERS || '', owner: $vars.OWNER_ALERT_CONTACT_ID || '', from_ava: $vars.OWNER_SMS_FROM || '', from_aic: $vars.AIC_SMS_FROM || '' } }) }}"),
      options: webSlow
    }
  },
  output: [{ statusCode: 200, body: { ok: true, payload: { type: 'SMS', contactId: 'contactTest01', message: 'A staged reply', fromNumber: '+14145550100' }, reason: null } }]
});

const passed = ifElse({
  version: 2.4,
  config: { name: 'Passed?', position: [1760, 340], parameters: { conditions: { options: look, conditions: [{ id: 'passed', leftValue: expr("{{ $json.statusCode === 200 && ($json.body || {}).ok === true && !!($json.body || {}).payload && $json.body.payload.contactId === $('Claim the card once').first().json.body.card.contactId }}"), operator: isTrue, rightValue: '' }], combinator: 'and' } } },
  output: [{ statusCode: 200, body: { ok: true, payload: { type: 'SMS' } } }]
});

const sendOnce = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Send the approved reply',
    position: [1980, 260],
    executeOnce: true,
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    retryOnFail: false,
    credentials: crm,
    parameters: {
      method: 'POST', url: 'https://services.leadconnectorhq.com/conversations/messages',
      authentication: 'genericCredentialType', genericAuthType: 'httpHeaderAuth', sendHeaders: true, headerParameters: talkHeaders, sendBody: true, contentType: 'json', specifyBody: 'json',
      jsonBody: expr('{{ JSON.stringify($json.body.payload) }}'), options: webSlow
    }
  },
  output: [{ statusCode: 201, body: { conversationId: 'conversationTest01', messageId: 'messageTest01' } }]
});

const afterSend = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'What happened?',
    position: [2200, 260],
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: `// 2xx with the CRM's own message id: it went. A clear refusal (4xx): it did not. Anything else (no answer, 408, 5xx, no id, or the step before this
// one's answer passed along because the send step broke) is unknown, so nothing is reported and the card turns to "Not sure it went. Check the thread
// first." It is never sent again by itself.
const j = ($input.first() || {}).json || {}, code = Number(j.statusCode) || 0, b = j.body && typeof j.body === 'object' ? j.body : {};
const id = String(b.messageId || b.emailMessageId || (Array.isArray(b.messageIds) && b.messageIds[0]) || '').slice(0, 80);
if (b.payload !== undefined) return [];
if (code >= 200 && code < 300 && id) return [{ json: { ok: true, standin: false, reason: '', message_id: id } }];
if (code >= 400 && code < 500 && code !== 408) return [{ json: { ok: false, standin: false, reason: 'crm-said-no-' + code, message_id: '' } }];
return [];`
    }
  },
  output: [{ ok: true, standin: false, reason: '', message_id: 'messageTest01' }]
});

const notSent = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Not sent',
    position: [1980, 460],
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: `// The last look said no, or the server did not answer. Nothing was sent. The reason is one short word the board can show.
const j = ($input.first() || {}).json || {}, b = j.body && typeof j.body === 'object' ? j.body : {};
return [{ json: { ok: false, standin: false, reason: /^[a-z0-9-]{2,40}$/.test(String(b.reason || '')) ? b.reason : 'check-offline', message_id: '' } }];`
    }
  },
  output: [{ ok: false, standin: false, reason: 'opted-out', message_id: '' }]
});

const report = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Report to the board',
    position: [2440, 200],
    executeOnce: true,
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    retryOnFail: true,
    maxTries: 3,
    waitBetweenTries: 3000,
    parameters: {
      method: 'POST', url: expr(sentUrl), authentication: 'none', sendHeaders: true, headerParameters: feedHeaders, sendBody: true, contentType: 'json', specifyBody: 'json',
      jsonBody: expr("{{ JSON.stringify({ id: $('Check the tap').first().json.id, aid: $('Check the tap').first().json.aid, ok: $json.ok === true, standin: $json.standin === true, reason: $json.reason || '', message_id: $json.message_id || '' }) }}"),
      options: webTry
    }
  },
  output: [{ statusCode: 200, body: { ok: true, state: 'sent' } }]
});

const about = sticky('## Approve & Send\nOne owner tap on the /hq/ board sends one reply, once.\n\nThe tap carries two opaque ids. The server hands the card over one time only, looks at the contact, the stop list, the reply window and the words again, and builds the message. Only then does the one send step run.\n\nA test card always goes to the stand-in and reaches nobody.\n\nRollback: switch this workflow off. The board then shows "Not sent" and nothing leaves.', [tapped, check], { color: 4, position: [-40, -140], width: 520, height: 300 });

export default workflow('hq-approve-send-v1', 'WF-HQ-APPROVE-SEND-v1', {
  settings: { executionOrder: 'v1', errorWorkflow: 'SlnAeMrVRORsF0w7', timezone: 'America/Chicago' }
})
  .add(tapped)
  .to(check)
  .to(claim)
  .to(claimedOk.onTrue(isTest))
  .add(isTest.onTrue(standIn).onFalse(readContact))
  .add(standIn)
  .to(report)
  .add(readContact)
  .to(stopRows)
  .to(presend)
  .to(passed.onTrue(sendOnce).onFalse(notSent))
  .add(sendOnce)
  .to(afterSend)
  .to(report)
  .add(notSent)
  .to(report)
  .add(about)
  .group('Last look before anything leaves', [readContact, stopRows, presend], { description: 'Reads the contact and the stop list, then the server says yes or no and builds the exact message.' });
