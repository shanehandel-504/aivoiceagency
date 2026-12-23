import { workflow, node, trigger, sticky, ifElse, expr } from '@n8n/workflow-sdk';

const crm = { httpHeaderAuth: { id: 'wOmBNtlzVgn2fVAc', name: 'GHL Header Auth' } };
const deskUrl = "{{ String($vars.HQ_FEED_URL || '').replace(/^http:/, 'https:').split('?')[0] + '?op=responder-desk' }}";
const deskHeaders = { parameters: [{ name: 'Authorization', value: expr("{{ 'Bearer ' + $vars.HQ_FEED_SECRET }}") }] };
const contactHeaders = { parameters: [{ name: 'Version', value: '2021-07-28' }, { name: 'Accept', value: 'application/json' }] };
const talkHeaders = { parameters: [{ name: 'Version', value: '2021-04-15' }, { name: 'Accept', value: 'application/json' }] };
const web = { timeout: 8000, response: { response: { fullResponse: true, neverError: true } } };
const webSlow = { timeout: 25000, response: { response: { fullResponse: true, neverError: true } } };
// Two web steps may safely run twice. They raise an error on a bad answer, because the engine only tries again after an error. The other web steps never raise one.
const webTry = { timeout: 8000, response: { response: { fullResponse: true, neverError: false } } };
const isTrue = { type: 'boolean', operation: 'true', singleValue: true };
const look = { caseSensitive: true, leftValue: '', typeValidation: 'loose', version: 2 };
const stateTable = { __rl: true, mode: 'list', value: 'VeraZhrl3HdJ9P8n', cachedResultName: 'omni_responder_state_v1' };
const stopTable = { __rl: true, mode: 'list', value: 'aq4fr6bHUadh69Oe', cachedResultName: 'omni_drip_stop_v1' };
const stateColumns = [
  { id: 'contact_key', displayName: 'contact_key', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
  { id: 'kind', displayName: 'kind', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
  { id: 'channel', displayName: 'channel', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
  { id: 'text', displayName: 'text', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
  { id: 'at_ms', displayName: 'at_ms', required: false, defaultMatch: false, display: true, type: 'number', canBeUsedToMatch: true },
  { id: 'until_ms', displayName: 'until_ms', required: false, defaultMatch: false, display: true, type: 'number', canBeUsedToMatch: true },
  { id: 'run', displayName: 'run', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
  { id: 'test', displayName: 'test', required: false, defaultMatch: false, display: true, type: 'boolean', canBeUsedToMatch: true }
];

const inbound = trigger({
  type: 'n8n-nodes-base.webhook',
  version: 2.3,
  config: { name: 'Inbound message', position: [0, 300], parameters: { httpMethod: 'POST', path: 'ava-live-responder-v22-live-llm', authentication: 'none', responseMode: 'responseNode', options: {} } },
  output: [{ headers: {}, params: {}, query: {}, body: { channel: 'sms', brand: 'ava', contact_id: 'contactTest01', e164_phone: '+14145550123', message_text: 'ZZ-TEST What does it cost?', direction: 'inbound' } }]
});

const guard = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Guard',
    position: [220, 300],
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: `// 1. The secret, compared in constant time. 2. Who wrote. 3. The keys that stop our follow-ups. The brain itself runs on our server.
const q = $input.first().json, h = q.headers || {};
const secret = String($vars.RESPONDER_SHARED_SECRET || ''), got = String(h['x-hq-responder-secret'] || h['x-ava-responder-secret'] || '');
let diff = secret.length >= 24 && got.length === secret.length ? 0 : 1;
for (let i = 0; i < secret.length; i++) diff |= secret.charCodeAt(i) ^ (got.charCodeAt(i) || 0);
if (diff) return [{ json: { ok: false } }];
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
let raw = q.body;
if (typeof raw === 'string') { try { raw = JSON.parse(raw); } catch (e) { raw = { message: raw }; } }
if (!isObj(raw)) raw = {};
const outer = raw; if (isObj(raw.body)) raw = raw.body;
// Old field names, the router's names and customData. A filled customData field wins.
const b = Object.assign({}, raw), extra = isObj(raw.customData) ? raw.customData : {};
for (const k of Object.keys(extra)) if (extra[k] !== '' && extra[k] != null) b[k] = extra[k];
const c = isObj(b.contact) ? b.contact : {}, m = isObj(b.message) ? b.message : {};
const texts = (list) => list.filter((x) => typeof x === 'string' || typeof x === 'number').map((x) => String(x).trim()).filter(Boolean);
const ten = (s) => { const d = s.replace(/[^0-9]/g, ''); return (s[0] === '+' && d.length >= 10) || d.length === 10 || (d.length === 11 && d[0] === '1') ? d.slice(-10) : ''; };
const phone = texts([b.e164_phone, b.phone, b.from, b.phone_number, c.phone]).filter((s) => !s.includes('@')).map(ten).find(Boolean) || '';
const email = (texts([b.email, b.from, c.email]).find((s) => /^[^@ ]+@[^@ ]+[.][^@ ]+$/.test(s)) || '').toLowerCase();
const contact = texts([b.contact_id, b.contactId, c.id]).find((s) => /^[A-Za-z0-9_-]{6,40}$/.test(s)) || '';
const ours = String($vars.OUR_NUMBERS || '').split(/[ ,;|]+/).map((s) => s.replace(/[^0-9]/g, '').slice(-10)).filter((s) => s.length === 10);
const owner = String($vars.OWNER_ALERT_CONTACT_ID || '');
const out = /^out/i.test(String(b.direction || m.direction || ''));
const human = !out && !(phone && ours.includes(phone)) && !(owner && contact === owner);
// A plain STOP is acted on right here, before any call to our server, so it works even when that is down. A small list only: the whole message, or its
// first or last line. Every other way to say it is read by the server next. A test is anything that does not plainly say it is not one.
const said = texts([b.message_text, b.messageText, m.body, m.text, b.message, b.body, b.text, b.comment, b.comment_text, b.form_text, b.formText])[0] || '';
// The server reads test, is_test and isTest in the same places.
const plainNo = (v) => v == null || v === false || v === 0 || ['', 'false', '0', 'no', 'n', 'off', 'null', 'undefined', 'nan'].includes(String(v).trim().toLowerCase());
const test = [outer, raw].some((x) => [x, isObj(x.customData) ? x.customData : {}].some((y) => ['test', 'is_test', 'isTest'].some((k) => !plainNo(y[k])))) || /^ *zz-test/i.test(said);
const lines = []; let older = false;
for (const x of said.slice(0, 20000).replace(/<[/]?(br|p|div|tr|li)[^>]*>/gi, String.fromCharCode(10)).replace(/<[^>]*>/g, ' ').split(new RegExp('[' + String.fromCharCode(10, 13) + ']'))) {
  let t = x.toLowerCase().split(String.fromCharCode(8217)).join("'").trim();
  older = older || t[0] === '>' || (/^on .*[0-9].* wrote:$/).test(t) || (/^(from|sent): /).test(t) || (/^-{3,}/).test(t); if (older) continue;   // the mail under theirs is ours
  if (t.startsWith('zz-test')) { t = t.slice(7).trim(); if (t[0] === '[') t = t.slice(t.indexOf(']') + 1); }
  // "Message: STOP" is a form line. "What happens when a customer replies: STOP?" is a question, and the server reads it whole.
  const at = t.lastIndexOf(': '); if (at > -1 && t.slice(-1) !== '?' && !/(customer|caller|client|lead|rider|patient|guest|people|person|someone|somebody|anyone|they|words?|commands?)/.test(t.slice(0, at))) t = t.slice(at + 2);
  t = t.replace(/[.,!?;:"*_~()#|-]+/g, ' ').replace(/ +/g, ' ').trim(); if (t) lines.push(t);
}
const word = /^((ok|okay|please|pls|just) ){0,2}(stop|stop all|stopall|stop (texting|messaging|emailing|calling|contacting)( me| us)?|unsubscribe( me| us)?|opt out|optout|opt me out)( (please|pls|now|thanks|thank you)){0,2}$/;
const ends = lines.length ? [lines[0]].concat(lines.length <= 6 ? [lines[lines.length - 1]] : []) : [];
const stop = human && !lines.some((x) => /^(start|unstop)$/.test(x)) && (ends.some((x) => word.test(x)) || (lines.length === 1 && /^(cancel|end|quit|revoke)$/.test(lines[0])));
// At most 200 drafts an hour. Our own echoes and a STOP do not count. Over that the follow-ups still stop, and the caller hears "busy". A STOP never does.
const S = $getWorkflowStaticData('global'), now = Date.now();
S.hour = (Array.isArray(S.hour) ? S.hour : []).filter((t) => now - t < 3600000);
const capped = human && !stop && S.hour.length >= 200; if (human && !stop && !capped) S.hour.push(now);
const stopKey = phone ? 'p:' + phone : email ? 'e:' + email : contact ? 'c:' + contact : '', site = String(b.brand || '').toLowerCase();
const stopRow = stop && stopKey ? { contact_key: stopKey, phone10: phone, email, channel: /mail/i.test(String(b.channel || '')) || (!phone && email) ? 'email' : 'sms', reason: 'STOP', brand: /chauffeur|limo|^aic$/.test(site) ? 'aic' : /100x/.test(site) ? 'ai100x' : 'ava', at: new Date(now).toISOString(), test } : null;
// Very long fields are cut, so one huge email cannot be too big for the server.
const slim = (v, n) => typeof v === 'string' ? v.slice(0, 6000) : Array.isArray(v) ? (n > 5 ? [] : v.slice(0, 40).map((x) => slim(x, n + 1))) : isObj(v) ? (n > 5 ? {} : Object.fromEntries(Object.keys(v).slice(0, 120).map((k) => [k, slim(v[k], n + 1)]))) : v;
// A blank key is the word none, never an empty cell: an empty cell would match every blank row.
return [{ json: { ok: true, capped, human, test, stop, stop_row: stopRow, phone10: human && phone ? phone : 'none', email: human && email ? email : 'none', contact_id: human && contact ? contact : 'none', at_ms: now, raw: slim(test ? Object.assign({}, raw, { test: true }) : raw, 0) } }];`
    }
  },
  output: [{ ok: true, capped: false, human: true, test: true, stop: false, stop_row: null, phone10: '4145550123', email: 'none', contact_id: 'contactTest01', at_ms: 1766300000000, raw: { channel: 'sms', message_text: 'ZZ-TEST What does it cost?' } }]
});

const secretOk = ifElse({
  version: 2.4,
  config: { name: 'Secret OK?', position: [440, 300], parameters: { conditions: { options: look, conditions: [{ id: 'secret-ok', leftValue: expr('{{ $json.ok === true }}'), operator: isTrue, rightValue: '' }], combinator: 'and' } } },
  output: [{ ok: true }]
});

const refuse = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: { name: 'Refuse (401)', position: [660, 520], parameters: { respondWith: 'json', responseBody: '{ "ok": false, "error": "unauthorized" }', options: { responseCode: 401 } } },
  output: [{ ok: false }]
});

const haltDrips = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Halt drips',
    position: [660, 240],
    executeOnce: true,
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    parameters: {
      resource: 'row',
      operation: 'update',
      dataTableId: { __rl: true, mode: 'list', value: 'lqHL7HZNrfFI6moP', cachedResultName: 'omni_drip_state_v1' },
      matchType: 'anyCondition',
      filters: { conditions: [
        { keyName: 'phone10', condition: 'eq', keyValue: expr("{{ $('Guard').first().json.phone10 || 'none' }}") },
        { keyName: 'email', condition: 'eq', keyValue: expr("{{ $('Guard').first().json.email || 'none' }}") },
        { keyName: 'contact_id', condition: 'eq', keyValue: expr("{{ $('Guard').first().json.contact_id || 'none' }}") }
      ] },
      columns: {
        mappingMode: 'defineBelow',
        value: { human_replied: true, human_replied_at_ms: expr("{{ $('Guard').first().json.at_ms }}") },
        matchingColumns: [],
        schema: [
          { id: 'human_replied', displayName: 'human_replied', required: false, defaultMatch: false, display: true, type: 'boolean', canBeUsedToMatch: true },
          { id: 'human_replied_at_ms', displayName: 'human_replied_at_ms', required: false, defaultMatch: false, display: true, type: 'number', canBeUsedToMatch: true }
        ]
      },
      options: {}
    }
  },
  output: [{ id: 1, human_replied: true, human_replied_at_ms: 1766300000000 }]
});

// A table step that fails and may go on hands over the item it was given and is never tried again by the engine. So the wires look at the result and try again.
const dripsHalted = ifElse({
  version: 2.4,
  config: { name: 'Follow-ups stopped, or three tries?', position: [880, 240], parameters: { conditions: { options: look, conditions: [{ id: 'drips-halted', leftValue: expr("{{ $runIndex >= 2 || $('Halt drips').all().every((i) => !i.error && (Object.keys(i.json).length === 0 || i.json.id != null)) }}"), operator: isTrue, rightValue: '' }], combinator: 'and' } } },
  output: [{ id: 1, human_replied: true }]
});

const waitDrips = node({
  type: 'n8n-nodes-base.wait',
  version: 1.3,
  config: { name: 'Wait 1 second', position: [880, 440], executeOnce: true, parameters: { resume: 'timeInterval', amount: 1, unit: 'seconds' } },
  output: [{ ok: true }]
});

const plainStop = ifElse({
  version: 2.4,
  config: { name: 'A plain STOP?', position: [1100, 240], parameters: { conditions: { options: look, conditions: [{ id: 'plain-stop', leftValue: expr("{{ !!$('Guard').first().json.stop_row }}"), operator: isTrue, rightValue: '' }], combinator: 'and' } } },
  output: [{ id: 1 }]
});

const stopWork = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Stop work',
    position: [1760, -420],
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: `// One opt-out, one try. Three places can find one: the Guard (plain words, before any call to our server), the server's first read (any words, before
// the 4-second wait) and the brief (now with the phone and email the CRM knows). The first time stamp is kept, so a second try fills the same row.
const read = (n) => { try { return ($(n).first() || {}).json || {}; } catch (e) { return {}; } };
const g = read('Guard'), a = read('Read the message').body || {}, c = read('Brief').body || {}, last = read('Did it hold?'), msg = a.msg || {};
const phase = c.stop_row ? 'brief' : a.stop_row ? 'read' : 'guard', r = c.stop_row || a.stop_row || g.stop_row || {}, t = (v) => (v == null || v === 'none' ? '' : String(v));
const id = t(msg.contactId) || t(g.contact_id), test = g.test === true || r.test !== false;
return [{ json: {
  phase, tries: last.phase === phase ? Number(last.tries) + 1 : 1, contact_id: id,
  // Do Not Disturb is for a real contact in the CRM. A test only leaves its row, marked test.
  mute: !!id && !test && last.dnd !== true, was: { row: last.row === true, dnd: last.dnd === true },
  row: { contact_key: t(r.contact_key), phone10: t(r.phone10), email: t(r.email), channel: t(r.channel) || 'sms', reason: t(r.reason) || 'STOP', brand: t(r.brand) || 'ava', at: t(last.at) || t(r.at) || new Date().toISOString(), test }
} }];`
    }
  },
  output: [{ phase: 'guard', tries: 1, contact_id: 'contactTest01', mute: true, was: { row: false, dnd: false }, row: { contact_key: 'p:4145550123', phone10: '4145550123', email: '', channel: 'sms', reason: 'STOP', brand: 'ava', at: '2026-12-22T18:00:00.000Z', test: false } }]
});

const saveStop = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Save the stop',
    position: [1980, -420],
    executeOnce: true,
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
  output: [{ id: 1, contact_key: 'p:4145550123' }]
});

const ifMute = ifElse({
  version: 2.4,
  config: { name: 'Mute this contact?', position: [2200, -420], parameters: { conditions: { options: look, conditions: [{ id: 'mute', leftValue: expr("{{ $('Stop work').first().json.mute === true }}"), operator: isTrue, rightValue: '' }], combinator: 'and' } } },
  output: [{ id: 1, contact_key: 'p:4145550123' }]
});

const setDnd = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Turn on Do Not Disturb',
    position: [2420, -520],
    executeOnce: true,
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    credentials: crm,
    parameters: {
      method: 'PUT', url: expr("https://services.leadconnectorhq.com/contacts/{{ encodeURIComponent($('Stop work').first().json.contact_id || 'none') }}"),
      authentication: 'genericCredentialType', genericAuthType: 'httpHeaderAuth', sendHeaders: true, headerParameters: contactHeaders, sendBody: true, contentType: 'json', specifyBody: 'json',
      jsonBody: '{ "dnd": true }', options: web
    }
  },
  output: [{ statusCode: 200, body: { succeded: true, contact: { id: 'contactTest01', dnd: true } } }]
});

const didHold = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Did it hold?',
    position: [2640, -420],
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: `// Only proof counts. A saved row comes back with its own id. The CRM says 2xx. An error, an empty answer or our own item passed along means "no".
const one = (n) => { try { return $(n).first() || {}; } catch (e) { return {}; } };
const w = one('Stop work').json || {}, s = one('Save the stop'), saved = !s.error && !!s.json && s.json.id != null && s.json.contact_key === w.row.contact_key;
const d = w.mute ? one('Turn on Do Not Disturb') : {}, a = d.json || {}, muted = !d.error && a.statusCode >= 200 && a.statusCode < 300 && !(a.body && a.body.contact && a.body.contact.dnd === false);
const dnd = w.was.dnd || (w.mute && muted);
return [{ json: { phase: w.phase, tries: w.tries, row: w.was.row || saved, dnd, done: saved && (!w.mute || dnd), contact_key: saved ? w.row.contact_key : '', phone10: saved ? w.row.phone10 : '', email: saved ? w.row.email : '', at: w.row.at } }];`
    }
  },
  output: [{ phase: 'guard', tries: 1, row: true, dnd: true, done: true, contact_key: 'p:4145550123', phone10: '4145550123', email: '', at: '2026-12-22T18:00:00.000Z' }]
});

const stopHeld = ifElse({
  version: 2.4,
  config: { name: 'Held, or three tries?', position: [2860, -420], parameters: { conditions: { options: look, conditions: [{ id: 'stop-held', leftValue: expr('{{ $json.done === true || $json.tries >= 3 }}'), operator: isTrue, rightValue: '' }], combinator: 'and' } } },
  output: [{ phase: 'guard', tries: 1, done: true }]
});

const waitStop = node({
  type: 'n8n-nodes-base.wait',
  version: 1.3,
  config: { name: 'Wait 2 seconds', position: [2860, -220], executeOnce: true, parameters: { resume: 'timeInterval', amount: 2, unit: 'seconds' } },
  output: [{ phase: 'guard', tries: 1, done: false }]
});

const backToServer = ifElse({
  version: 2.4,
  config: { name: 'Found by the Guard?', position: [3080, -420], parameters: { conditions: { options: look, conditions: [{ id: 'from-guard', leftValue: expr("{{ $json.phase === 'guard' }}"), operator: isTrue, rightValue: '' }], combinator: 'and' } } },
  output: [{ phase: 'guard', done: true }]
});

const backToWait = ifElse({
  version: 2.4,
  config: { name: 'Found by the first read?', position: [3300, -420], parameters: { conditions: { options: look, conditions: [{ id: 'from-read', leftValue: expr("{{ $json.phase === 'read' }}"), operator: isTrue, rightValue: '' }], combinator: 'and' } } },
  output: [{ phase: 'read', done: true }]
});

const readMessage = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Read the message',
    position: [1320, 240],
    executeOnce: true,
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    parameters: {
      method: 'POST', url: expr(deskUrl), authentication: 'none', sendHeaders: true, headerParameters: deskHeaders, sendBody: true, contentType: 'json', specifyBody: 'json',
      jsonBody: expr("{{ JSON.stringify({ stage: 'read', raw: $('Guard').first().json.raw, capped: $('Guard').first().json.capped, stop: $('Guard').first().json.stop, stop_done: $('Did it hold?').isExecuted ? $('Did it hold?').first().json : null, vars: { ours: $vars.OUR_NUMBERS || '', owner: $vars.OWNER_ALERT_CONTACT_ID || '' } }) }}"),
      options: web
    }
  },
  output: [{ statusCode: 200, body: { ok: true, status: 200, body: { ok: true }, go: true, human: true, msg: { channel: 'SMS', brand: 'ava', contactId: 'contactTest01', phone10: '4145550123', email: '', text: 'What does it cost?', contactKey: 'c:contactTest01', callId: '', test: true }, skipped: null, stop: false, stop_row: null } }]
});

const answerCaller = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: 'Answer the caller',
    position: [1540, 240],
    parameters: {
      respondWith: 'json',
      responseBody: expr("{{ JSON.stringify($json.body && $json.body.ok === true && $json.body.body ? $json.body.body : { ok: false, error: 'brain_offline' }) }}"),
      options: { responseCode: expr('{{ $json.body && $json.body.ok === true ? Number($json.body.status) || 200 : 503 }}') }
    }
  },
  output: [{ statusCode: 200, body: { ok: true, go: true } }]
});

const goOn = ifElse({
  version: 2.4,
  config: { name: 'Goes on?', position: [1760, 240], parameters: { conditions: { options: look, conditions: [{ id: 'goes-on', leftValue: expr("{{ ($('Read the message').first().json.body || {}).go === true }}"), operator: isTrue, rightValue: '' }], combinator: 'and' } } },
  output: [{ statusCode: 200, body: { ok: true, go: true } }]
});

const readStop = ifElse({
  version: 2.4,
  config: { name: 'An opt-out to save now?', position: [1980, 140], parameters: { conditions: { options: look, conditions: [{ id: 'read-stop', leftValue: expr("{{ !!($('Read the message').first().json.body || {}).stop_row }}"), operator: isTrue, rightValue: '' }], combinator: 'and' } } },
  output: [{ statusCode: 200, body: { ok: true, go: true, stop_row: null } }]
});

const readDown = ifElse({
  version: 2.4,
  config: { name: 'Is our server down?', position: [1980, 440], parameters: { conditions: { options: look, conditions: [{ id: 'read-down', leftValue: expr("{{ $('Guard').first().json.human === true && ($('Read the message').first().json.body || {}).ok !== true }}"), operator: isTrue, rightValue: '' }], combinator: 'and' } } },
  output: [{ statusCode: 503, body: 'down' }]
});

const keepMessage = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Keep this message',
    position: [2200, 140],
    executeOnce: true,
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    parameters: {
      resource: 'row',
      operation: 'insert',
      dataTableId: stateTable,
      columns: {
        mappingMode: 'defineBelow',
        value: {
          contact_key: expr("{{ ($('Read the message').first().json.body.msg.contactKey || 'none') === 'none' ? 'anon:' + $execution.id : $('Read the message').first().json.body.msg.contactKey }}"),
          kind: 'in',
          channel: expr("{{ $('Read the message').first().json.body.msg.channel || 'UNKNOWN' }}"),
          text: expr("{{ $('Read the message').first().json.body.msg.text || '' }}"),
          at_ms: expr("{{ $('Guard').first().json.at_ms }}"),
          until_ms: 0,
          run: expr('{{ String($execution.id) }}'),
          test: expr("{{ $('Read the message').first().json.body.msg.test === true }}")
        },
        matchingColumns: [],
        schema: stateColumns
      },
      options: {}
    }
  },
  output: [{ id: 1, contact_key: 'c:contactTest01', kind: 'in' }]
});

const waitBurst = node({
  type: 'n8n-nodes-base.wait',
  version: 1.3,
  config: { name: 'Wait 4 seconds', position: [2420, 140], executeOnce: true, parameters: { resume: 'timeInterval', amount: 4, unit: 'seconds' } },
  output: [{ id: 1 }]
});

const recentRows = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Recent messages (table)',
    position: [2640, 140],
    executeOnce: true,
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    parameters: {
      resource: 'row', operation: 'get', dataTableId: stateTable, matchType: 'allConditions',
      filters: { conditions: [{ keyName: 'contact_key', condition: 'eq', keyValue: expr("{{ ($('Read the message').first().json.body.msg.contactKey || 'none') === 'none' ? 'anon:' + $execution.id : $('Read the message').first().json.body.msg.contactKey }}") }] },
      returnAll: false, limit: 50, orderBy: true, orderByColumn: 'at_ms', orderByDirection: 'DESC'
    }
  },
  output: [{ contact_key: 'c:contactTest01', kind: 'in', channel: 'SMS', text: 'What does it cost?', at_ms: 1766300000000, until_ms: 0, run: '101', test: true }]
});

// The newest pause rows on their own: a busy talk can have more than 50 newer rows, and a pause that ended must still be known to have ended.
const lastPause = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Last pause (table)',
    position: [2750, 320],
    executeOnce: true,
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    parameters: {
      resource: 'row', operation: 'get', dataTableId: stateTable, matchType: 'allConditions',
      filters: { conditions: [
        { keyName: 'contact_key', condition: 'eq', keyValue: expr("{{ ($('Read the message').first().json.body.msg.contactKey || 'none') === 'none' ? 'anon:' + $execution.id : $('Read the message').first().json.body.msg.contactKey }}") },
        { keyName: 'kind', condition: 'eq', keyValue: 'pause' }
      ] },
      returnAll: false, limit: 10, orderBy: true, orderByColumn: 'at_ms', orderByDirection: 'DESC'
    }
  },
  output: [{}]
});

const settle = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Settle the burst',
    position: [2860, 140],
    executeOnce: true,
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    parameters: {
      method: 'POST', url: expr(deskUrl), authentication: 'none', sendHeaders: true, headerParameters: deskHeaders, sendBody: true, contentType: 'json', specifyBody: 'json',
      jsonBody: expr("{{ JSON.stringify({ stage: 'settle', msg: $('Read the message').first().json.body.msg, rows: $('Recent messages (table)').all().concat($('Last pause (table)').all()).map((i) => ({ contact_key: i.json.contact_key, kind: i.json.kind, channel: i.json.channel, text: i.json.text, at_ms: i.json.at_ms, until_ms: i.json.until_ms, run: i.json.run, test: i.json.test })).filter((r) => r.contact_key), run: String($execution.id), now: Date.now() }) }}"),
      options: web
    }
  },
  output: [{ statusCode: 200, body: { ok: true, answer: true, msg: { channel: 'SMS', contactId: 'contactTest01', text: 'What does it cost?', test: true }, parts: 1, loop: false, pausedUntil: 0 } }]
});

const newest = ifElse({
  version: 2.4,
  config: { name: 'Newest message?', position: [3080, 140], parameters: { conditions: { options: look, conditions: [{ id: 'newest', leftValue: expr('{{ $json.body && $json.body.ok === true ? $json.body.answer === true : true }}'), operator: isTrue, rightValue: '' }], combinator: 'and' } } },
  output: [{ statusCode: 200, body: { ok: true, answer: true } }]
});

const hasContact = ifElse({
  version: 2.4,
  config: { name: 'Known contact?', position: [3300, 140], parameters: { conditions: { options: look, conditions: [{ id: 'known-contact', leftValue: expr("{{ !!$('Read the message').first().json.body.msg.contactId }}"), operator: isTrue, rightValue: '' }], combinator: 'and' } } },
  output: [{ statusCode: 200, body: { ok: true, answer: true } }]
});

const readContact = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Read contact',
    position: [3520, 40],
    executeOnce: true,
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    credentials: crm,
    parameters: {
      method: 'GET', url: expr("https://services.leadconnectorhq.com/contacts/{{ encodeURIComponent($('Read the message').first().json.body.msg.contactId || 'none') }}"),
      authentication: 'genericCredentialType', genericAuthType: 'httpHeaderAuth', sendHeaders: true, headerParameters: contactHeaders, options: web
    }
  },
  output: [{ statusCode: 200, body: { contact: { id: 'contactTest01', firstName: 'Zz', phone: '+14145550123', tags: [] } } }]
});

const findConversation = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Find conversation',
    position: [3740, 40],
    executeOnce: true,
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    credentials: crm,
    parameters: {
      method: 'GET', url: expr("https://services.leadconnectorhq.com/conversations/search?locationId=sdShCZCaxce8DHKbYcIl&limit=1&contactId={{ encodeURIComponent($('Read the message').first().json.body.msg.contactId || 'none') }}"),
      authentication: 'genericCredentialType', genericAuthType: 'httpHeaderAuth', sendHeaders: true, headerParameters: talkHeaders, options: web
    }
  },
  output: [{ statusCode: 200, body: { conversations: [{ id: 'conversationTest01' }] } }]
});

const lastMessages = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Read last 15 messages',
    position: [3960, 40],
    executeOnce: true,
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    credentials: crm,
    parameters: {
      method: 'GET', url: expr("https://services.leadconnectorhq.com/conversations/{{ encodeURIComponent(((($json.body || {}).conversations || [])[0] || {}).id || 'none') }}/messages?limit=15"),
      authentication: 'genericCredentialType', genericAuthType: 'httpHeaderAuth', sendHeaders: true, headerParameters: talkHeaders, options: web
    }
  },
  output: [{ statusCode: 200, body: { messages: { messages: [{ direction: 'inbound', body: 'Hello', dateAdded: '2026-12-21T18:00:00.000Z' }] } } }]
});

const lookupKeys = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Lookup keys',
    position: [4180, 140],
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: `// The settled message, and the keys for the table reads. A key we do not have is the word none, never blank.
const read = (n) => { try { return ($(n).first() || {}).json || {}; } catch (e) { return {}; } };
const s = read('Settle the burst').body || {}, first = (read('Read the message').body || {}).msg || {};
const settled = s.ok === true ? { parts: s.parts, loop: s.loop, pausedUntil: s.pausedUntil } : {};
const msg = s.ok === true && s.msg ? s.msg : first;
const c = read('Read contact'), contact = c.statusCode === 200 && c.body && c.body.contact ? c.body.contact : {};
const f = read('Find conversation'), talk = f.statusCode === 200 && f.body && Array.isArray(f.body.conversations) && f.body.conversations[0] ? String(f.body.conversations[0].id || '') : '';
const ten = (v) => { const d = String(v || '').replace(/[^0-9]/g, ''); return d.length >= 10 ? d.slice(-10) : ''; };
return [{ json: {
  msg, settled,
  contact_id: msg.contactId || 'none',
  phone10: msg.phone10 || ten(contact.phone) || 'none',
  email: String(msg.email || contact.email || '').trim().toLowerCase() || 'none',
  call_id: msg.callId || '',
  thread_url: /^[A-Za-z0-9_-]{6,60}$/.test(talk) ? 'https://app.gohighlevel.com/v2/location/sdShCZCaxce8DHKbYcIl/conversations/conversations/' + talk : ''
} }];`
    }
  },
  output: [{ msg: { channel: 'SMS', text: 'What does it cost?', test: true }, settled: { parts: 1, loop: false, pausedUntil: 0 }, contact_id: 'contactTest01', phone10: '4145550123', email: 'none', call_id: '', thread_url: '' }]
});

// Right after the keys, so a read that fails hands over something we can tell apart from "no rows".
const stopRows = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Stop rows',
    position: [4400, 140],
    executeOnce: true,
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    parameters: {
      resource: 'row', operation: 'get', dataTableId: stopTable, matchType: 'anyCondition',
      filters: { conditions: [
        { keyName: 'phone10', condition: 'eq', keyValue: expr("{{ $('Lookup keys').first().json.phone10 || 'none' }}") },
        { keyName: 'email', condition: 'eq', keyValue: expr("{{ $('Lookup keys').first().json.email || 'none' }}") },
        { keyName: 'contact_key', condition: 'eq', keyValue: expr("{{ 'c:' + ($('Lookup keys').first().json.contact_id || 'none') }}") }
      ] },
      returnAll: false, limit: 20, orderBy: true, orderByColumn: 'createdAt', orderByDirection: 'DESC'
    }
  },
  output: [{}]
});

const callsByPhone = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Calls by phone',
    position: [4620, 140],
    executeOnce: true,
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    parameters: {
      resource: 'row', operation: 'get', dataTableId: { __rl: true, mode: 'list', value: '3ccB7m5Y3uqEtikc', cachedResultName: 'ava2_calls' }, matchType: 'anyCondition',
      filters: { conditions: [
        { keyName: 'cell', condition: 'like', keyValue: expr("{{ '%' + ($('Lookup keys').first().json.phone10 || 'none') }}") },
        { keyName: 'caller_number', condition: 'like', keyValue: expr("{{ '%' + ($('Lookup keys').first().json.phone10 || 'none') }}") },
        { keyName: 'from_number', condition: 'like', keyValue: expr("{{ '%' + ($('Lookup keys').first().json.phone10 || 'none') }}") }
      ] },
      returnAll: false, limit: 3, orderBy: true, orderByColumn: 'createdAt', orderByDirection: 'DESC'
    }
  },
  output: [{ call_id: 'call_test0001', booked: 'true', booked_words: 'Tuesday at two' }]
});

const callPage = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Call page',
    position: [4840, 140],
    executeOnce: true,
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    parameters: {
      resource: 'row', operation: 'get', dataTableId: { __rl: true, mode: 'list', value: 'IlNrLRy99JKRPkQd', cachedResultName: 'ava_call_pages' }, matchType: 'allConditions',
      filters: { conditions: [{ keyName: 'call_id', condition: 'eq', keyValue: expr("{{ $('Lookup keys').first().json.call_id || $('Calls by phone').first().json.call_id || 'none' }}") }] },
      returnAll: false, limit: 1, orderBy: true, orderByColumn: 'createdAt', orderByDirection: 'DESC'
    }
  },
  output: [{ call_id: 'call_test0001', ticket_json: '{"summary":{"asked":"Price","happened":"Booked a call"}}' }]
});

const tripSheet = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Trip sheet',
    position: [5060, 140],
    executeOnce: true,
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    parameters: {
      resource: 'row', operation: 'get', dataTableId: { __rl: true, mode: 'list', value: 'x9ANXgd6qTcriXQn', cachedResultName: 'trip_sheets' }, matchType: 'allConditions',
      filters: { conditions: [{ keyName: 'call_id', condition: 'eq', keyValue: expr("{{ $('Lookup keys').first().json.call_id || $('Calls by phone').first().json.call_id || 'none' }}") }] },
      returnAll: false, limit: 1, orderBy: true, orderByColumn: 'createdAt', orderByDirection: 'DESC'
    }
  },
  output: [{}]
});

const clientRow = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Client row',
    position: [5280, 140],
    executeOnce: true,
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    parameters: {
      resource: 'row', operation: 'get', dataTableId: { __rl: true, mode: 'list', value: 'JG3ttmYMiThblAcD', cachedResultName: 'billing_clients_v1' }, matchType: 'allConditions',
      filters: { conditions: [{ keyName: 'ghl_contact_id', condition: 'eq', keyValue: expr("{{ $('Lookup keys').first().json.contact_id || 'none' }}") }] },
      returnAll: false, limit: 5, orderBy: true, orderByColumn: 'createdAt', orderByDirection: 'DESC'
    }
  },
  output: [{}]
});

const pack = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Pack for the desk',
    position: [5500, 140],
    executeOnce: true,
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: `// Only the fields the desk needs. A page's html, the recording and the transcript never leave this workflow.
const all = (n) => { try { return $(n).all().map((i) => i.json || {}); } catch (e) { return []; } };
const one = (n) => all(n)[0] || {};
const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o[k] !== undefined && o[k] !== null).map((k) => [k, o[k]]));
// A read that failed hands over the item it was given, with an error beside it. It is passed on as failed, so nobody mistakes it for "no rows".
const rows = (n, own, keys) => { let a = []; try { a = $(n).all(); } catch (e) { return [{ error: 'read-failed' }]; }
  return a.map((i) => { const r = i.json || {}; return i.error || r.error || (Object.keys(r).length && !(own in r)) ? { error: 'read-failed' } : pick(r, keys); }).filter((r) => Object.keys(r).length); };
const ticket = (r) => { let t = null; try { t = JSON.parse(r.ticket_json); } catch (e) { t = null; } delete r.ticket_json;
  if (t && typeof t === 'object') r.ticket_json = { summary: t.summary, booking_status: t.booking_status, booked: t.booked, quote: t.quote && { total: t.quote.total } }; return r; };
// The CRM box that holds the end of a 24-hour pause. The n8n Variable wins; the id is the box made on Dec 23 2026. Not a secret.
const PAUSE_FIELD = $vars.AI_PAUSED_UNTIL_FIELD_ID || 'DgwGPSLm7gWZ2lRcq6gq';
const k = one('Lookup keys'), rc = one('Read contact'), raw = rc.statusCode === 200 && rc.body && rc.body.contact ? rc.body.contact : null;
const contact = raw ? pick(raw, ['id', 'name', 'contactName', 'firstName', 'lastName', 'phone', 'email', 'source', 'dnd', 'dndSettings']) : null;
if (contact) { contact.tags = (Array.isArray(raw.tags) ? raw.tags : []).slice(0, 40); contact.customFields = (Array.isArray(raw.customFields) ? raw.customFields : []).filter((x) => x && x.id === PAUSE_FIELD); }
const lm = one('Read last 15 messages'); let list = lm.statusCode === 200 && lm.body ? lm.body.messages : [];
if (list && !Array.isArray(list)) list = list.messages;
const messages = (Array.isArray(list) ? list : []).slice(0, 15).map((m) => ({ direction: m.direction, dateAdded: m.dateAdded, body: String(m.body || '').slice(0, 500) }));
return [{ json: {
  stage: 'brief', msg: k.msg, settled: k.settled, contact, messages, stop_done: one('Did it hold?'),
  calls: rows('Calls by phone', 'call_id', ['call_id', 'booked', 'booked_words', 'booked_slot', 'booked_at', 'updated_at']),
  pages: rows('Call page', 'call_id', ['call_id', 'ticket_json', 'call_start_ms', 'call_end_ms', 'created_at']).map(ticket),
  trips: rows('Trip sheet', 'call_id', ['call_id', 'ticket_json', 'caller_phone', 'call_start_ms', 'call_end_ms', 'created_at']).map(ticket),
  stops: rows('Stop rows', 'contact_key', ['contact_key', 'phone10', 'email', 'channel', 'reason', 'at', 'test']).map((r) => r.error ? r : Object.assign({ contact_key: '', phone10: '', email: '' }, r)),
  client: rows('Client row', 'ghl_contact_id', ['ghl_contact_id', 'status', 'test']),
  vars: { ours: $vars.OUR_NUMBERS || '', owner: $vars.OWNER_ALERT_CONTACT_ID || '', pausedField: PAUSE_FIELD }
} }];`
    }
  },
  output: [{ stage: 'brief', msg: { channel: 'SMS', text: 'What does it cost?', test: true }, settled: { parts: 1 }, contact: { id: 'contactTest01' }, messages: [], stop_done: {}, calls: [], pages: [], trips: [], stops: [], client: [] }]
});

const brief = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Brief',
    position: [5720, 140],
    executeOnce: true,
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    parameters: {
      method: 'POST', url: expr(deskUrl), authentication: 'none', sendHeaders: true, headerParameters: deskHeaders, sendBody: true, contentType: 'json', specifyBody: 'json',
      jsonBody: expr("{{ JSON.stringify($('Pack for the desk').first().json) }}"),
      options: webSlow
    }
  },
  output: [{ statusCode: 200, body: { ok: true, ask: true, system: 'Rules', user: 'Facts', ctx: { tags: [] }, stop: false, stop_row: null } }]
});

const briefOk = ifElse({
  version: 2.4,
  config: { name: 'Desk answered?', position: [5940, 140], parameters: { conditions: { options: look, conditions: [{ id: 'desk-ok', leftValue: expr('{{ ($json.body || {}).ok === true }}'), operator: isTrue, rightValue: '' }], combinator: 'and' } } },
  output: [{ statusCode: 200, body: { ok: true, ask: true } }]
});

const briefStop = ifElse({
  version: 2.4,
  config: { name: 'More to save for this opt-out?', position: [6160, 40], parameters: { conditions: { options: look, conditions: [{ id: 'brief-stop', leftValue: expr("{{ !!($('Brief').first().json.body || {}).stop_row }}"), operator: isTrue, rightValue: '' }], combinator: 'and' } } },
  output: [{ statusCode: 200, body: { ok: true, ask: true, stop_row: null } }]
});

const askModel = ifElse({
  version: 2.4,
  config: { name: 'Ask the model?', position: [6380, 40], parameters: { conditions: { options: look, conditions: [{ id: 'ask-model', leftValue: expr('{{ ($json.body || {}).ask === true }}'), operator: isTrue, rightValue: '' }], combinator: 'and' } } },
  output: [{ statusCode: 200, body: { ok: true, ask: true, system: 'Rules', user: 'Facts' } }]
});

const model = node({
  type: '@n8n/n8n-nodes-langchain.openAi',
  version: 2.3,
  config: {
    name: 'Write one draft',
    position: [6600, -60],
    executeOnce: true,
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    credentials: { openAiApi: { id: 'hhU1zAAHi9a8sxk4', name: 'n8n free OpenAI API credits' } },
    parameters: {
      resource: 'text',
      operation: 'response',
      modelId: { __rl: true, mode: 'list', value: 'MODEL_ID_HERE', cachedResultName: 'MODEL_NAME_HERE' },
      responses: { values: [
        { type: 'text', role: 'system', content: expr("{{ $('Brief').first().json.body.system }}") },
        { type: 'text', role: 'user', content: expr("{{ $('Brief').first().json.body.user }}") }
      ] },
      simplify: false,
      builtInTools: {},
      options: { maxTokens: 500, store: false, reasoning: { reasoningOptions: { effort: 'low', summary: 'none' } } }
    }
  },
  output: [{ status: 'completed', output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'A short draft' }] }] }]
});

const modelWords = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Pick the words',
    position: [6820, -60],
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: `// Only finished text counts. An error, a cut-off answer or an empty one is "error", and the server falls back to the house lines.
const j = ($input.first() || {}).json || {}; let text = '';
for (const o of Array.isArray(j.output) ? j.output : []) if (o && o.type === 'message') for (const c of Array.isArray(o.content) ? o.content : []) if (c && c.type === 'output_text') text += typeof c.text === 'string' ? c.text : (c.text && c.text.value) || '';
const bad = !!j.error || (!!j.status && j.status !== 'completed') || !text.trim();
return [{ json: { modelText: bad ? '' : text.trim().slice(0, 4000), modelState: bad ? 'error' : 'ok' } }];`
    }
  },
  output: [{ modelText: 'A short draft', modelState: 'ok' }]
});

const decide = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Final (check, save the card)',
    position: [7040, 40],
    executeOnce: true,
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    parameters: {
      method: 'POST', url: expr(deskUrl), authentication: 'none', sendHeaders: true, headerParameters: deskHeaders, sendBody: true, contentType: 'json', specifyBody: 'json',
      jsonBody: expr("{{ JSON.stringify({ stage: 'final', msg: $('Pack for the desk').first().json.msg, ctx: $('Brief').first().json.body.ctx, stop_done: $('Did it hold?').isExecuted ? $('Did it hold?').first().json : null, modelText: $json.modelText || '', modelState: $json.modelState || 'off', thread_url: $('Lookup keys').first().json.thread_url }) }}"),
      options: webSlow
    }
  },
  output: [{ statusCode: 200, body: { ok: true, route: 'answer', needs_shane: false, hot: false, dnd: false, stop_row: null, pause_until: null, note: 'A note', tags: [], saved: true, card_id: '0123456789abcdef01' } }]
});

const outcome = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'What to save (or desk offline)',
    position: [7260, 140],
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: `// The server said what to save. If it did not answer, a person is told. No reply is ever made up here. The opt-out itself was handled before this step.
// A test never writes to the CRM. It may only leave its own rows, marked test, in our two tables.
const read = (n) => { try { return ($(n).first() || {}).json || {}; } catch (e) { return {}; } };
const g = read('Guard'), a = read('Read the message').body || {}, c = read('Brief').body || {}, d = read('Did it hold?'), b = read('Final (check, save the card)').body || {}, ok = b.ok === true && typeof b.saved === 'boolean';   // "saved" is only in that one answer
const msg = read('Lookup keys').msg || a.msg || {}, id = msg.contactId || (g.contact_id && g.contact_id !== 'none' ? g.contact_id : ''), test = g.test === true || (!!msg.contactKey && msg.test !== false), live = !!id && !test;
const asked = g.stop === true || a.stop === true || c.stop === true, held = d.row === true && (!live || d.dnd === true);
const key = msg.contactKey && msg.contactKey !== 'none' ? msg.contactKey : 'anon:' + $execution.id;
// The offline note says only what really happened.
const about = !asked ? 'Please open the thread and answer by hand. If the message asks us to stop, turn on Do Not Disturb.'
  : 'STOP received. ' + (d.row === true ? 'They are on our stop list. ' : 'It could not be saved on our stop list. Please add them by hand. ') + (d.dnd === true ? 'Do Not Disturb is on.' : 'Do Not Disturb could not be turned on. Please turn it on by hand now.');
const offline = '[STAGED AI REPLY] · not sent · DRAFT DESK OFFLINE. No draft and no card were made for the newest message. ' + about;
return [{ json: {
  contact_id: id, test, desk_ok: ok, contact_key: key, channel: msg.channel || 'UNKNOWN', run: String($execution.id), now: Date.now(),
  do_pause: ok && Number(b.pause_until) > Date.now(), pause_until: ok ? Number(b.pause_until) || 0 : 0,
  do_note: live && (!ok || !!b.note), note: ok ? b.note || '' : offline,
  do_tags: live && (ok ? Array.isArray(b.tags) && b.tags.length > 0 : !(asked && held)), tags: ok ? b.tags || [] : ['needs-shane-now']
} }];`
    }
  },
  output: [{ contact_id: 'contactTest01', test: true, desk_ok: true, contact_key: 'c:contactTest01', channel: 'SMS', run: '101', now: 1766300000000, do_pause: false, pause_until: 0, do_note: false, note: '', do_tags: false, tags: [] }]
});

const ifPause = ifElse({
  version: 2.4,
  config: { name: 'Pause the AI?', position: [7480, 200], parameters: { conditions: { options: look, conditions: [{ id: 'do-pause', leftValue: expr('{{ $json.do_pause === true }}'), operator: isTrue, rightValue: '' }], combinator: 'and' } } },
  output: [{ do_pause: true }]
});

const savePause = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Save the 24-hour pause',
    position: [7700, 200],
    retryOnFail: true,
    maxTries: 3,
    waitBetweenTries: 2000,
    parameters: {
      resource: 'row',
      operation: 'insert',
      dataTableId: stateTable,
      columns: {
        mappingMode: 'defineBelow',
        value: {
          contact_key: expr('{{ $json.contact_key }}'),
          kind: 'pause',
          channel: expr('{{ $json.channel }}'),
          text: '',
          at_ms: expr('{{ $json.now }}'),
          until_ms: expr('{{ $json.pause_until }}'),
          run: expr('{{ $json.run }}'),
          test: expr('{{ $json.test === true }}')
        },
        matchingColumns: [],
        schema: stateColumns
      },
      options: {}
    }
  },
  output: [{ id: 2, contact_key: 'c:contactTest01', kind: 'pause' }]
});

const ifNote = ifElse({
  version: 2.4,
  config: { name: 'Write a note?', position: [7480, -160], parameters: { conditions: { options: look, conditions: [{ id: 'do-note', leftValue: expr('{{ $json.do_note === true }}'), operator: isTrue, rightValue: '' }], combinator: 'and' } } },
  output: [{ do_note: true }]
});

const writeNote = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Contact note (staged draft)',
    position: [7700, -160],
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    credentials: crm,
    parameters: {
      method: 'POST', url: expr("https://services.leadconnectorhq.com/contacts/{{ encodeURIComponent($json.contact_id || 'none') }}/notes"),
      authentication: 'genericCredentialType', genericAuthType: 'httpHeaderAuth', sendHeaders: true, headerParameters: contactHeaders, sendBody: true, contentType: 'json', specifyBody: 'json',
      jsonBody: expr('{{ JSON.stringify({ body: $json.note }) }}'), options: web
    }
  },
  output: [{ statusCode: 201, body: { note: { id: 'noteTest01' } } }]
});

const ifTags = ifElse({
  version: 2.4,
  config: { name: 'Add tags?', position: [7480, 20], parameters: { conditions: { options: look, conditions: [{ id: 'do-tags', leftValue: expr('{{ $json.do_tags === true }}'), operator: isTrue, rightValue: '' }], combinator: 'and' } } },
  output: [{ do_tags: true }]
});

const addTags = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Contact tags',
    position: [7700, 20],
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    retryOnFail: true,
    maxTries: 3,
    waitBetweenTries: 2000,
    credentials: crm,
    parameters: {
      method: 'POST', url: expr("https://services.leadconnectorhq.com/contacts/{{ encodeURIComponent($json.contact_id || 'none') }}/tags"),
      authentication: 'genericCredentialType', genericAuthType: 'httpHeaderAuth', sendHeaders: true, headerParameters: contactHeaders, sendBody: true, contentType: 'json', specifyBody: 'json',
      jsonBody: expr('{{ JSON.stringify({ tags: $json.tags }) }}'), options: webTry
    }
  },
  output: [{ statusCode: 201, body: { tags: ['needs-shane-now'] } }]
});

const ourOldRows = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Our own old rows?',
    position: [7480, 380],
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: `// Housekeeping: this person's own message rows, once they are 48 hours old. Nobody else's, and never the stop list.
// A pause row stays: it is the proof that a pause is over. Without it the tag left in the CRM would start a new 24-hour pause.
const w = $('What to save (or desk offline)').first().json;
return /^[cpe]:./.test(w.contact_key || '') ? [{ json: { contact_key: w.contact_key, kind: 'in', before: w.now - 48 * 3600000 } }] : [];`
    }
  },
  output: [{ contact_key: 'c:contactTest01', kind: 'in', before: 1766127200000 }]
});

const clearOldRows = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Clear our own old rows',
    position: [7700, 380],
    onError: 'continueRegularOutput',
    parameters: {
      resource: 'row', operation: 'deleteRows', dataTableId: stateTable, matchType: 'allConditions',
      filters: { conditions: [
        { keyName: 'contact_key', condition: 'eq', keyValue: expr("{{ $json.contact_key || 'none' }}") },
        { keyName: 'kind', condition: 'eq', keyValue: expr("{{ $json.kind || 'none' }}") },
        { keyName: 'at_ms', condition: 'lt', keyValue: expr('{{ $json.before || 0 }}') }
      ] },
      options: {}
    }
  },
  output: [{ id: 3 }]
});

const alarm = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Raise the alarm',
    position: [7480, 560],
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: `// The last step, on purpose. Nothing here fails quietly: when a step that matters did not work, this run ends in an error, and the error workflow tells a
// person. The words never hold anything a customer wrote.
const all = (n) => { try { return $(n).all(); } catch (e) { return null; } };
const one = (n) => { const a = all(n); return a && a[0] ? a[0].json || {} : null; };
const done = (n) => { const a = one(n); return !!a && a.statusCode >= 200 && a.statusCode < 300; };
const w = one('What to save (or desk offline)'), d = one('Did it hold?'), bad = [];
if (!(all('Halt drips') || []).every((i) => !i.error && (Object.keys(i.json || {}).length === 0 || i.json.id != null))) bad.push('the follow-ups could not be stopped');
if (w && !w.desk_ok) bad.push('the draft desk is offline');
if (d && !d.done) bad.push('an opt-out was not fully saved');
if (w && w.do_note && !done('Contact note (staged draft)')) bad.push('the contact note was not saved');
if (w && w.do_tags && !done('Contact tags')) bad.push('the contact tags were not added');
if (bad.length) throw new Error('Needs a person: ' + bad.join(', ') + '. Open this run to see which contact.');
return [];`
    }
  },
  output: [{}]
});

const about = sticky('## Stage A · drafts only\nThis workflow never sends a message. It stops our follow-ups, handles an opt-out first, reads the CRM, asks our own server for the rules and saves a note, a card and tags.\n\nAn opt-out is saved on our stop list and Do Not Disturb is turned on before anything else, with up to three real tries. When something that matters fails, the run ends in an error, so the error workflow tells a person.\n\nThe rules and the words live in git: api/_hq/responder-core.js and api/_hq/responder-desk.js.\n\nRollback: switch this workflow off and leave WF-AVA-LIVE-LLM-RESPONDER-v2.2-STAGE-A (a5xLmTcG7KQ4aysA) on. Its address is different, so point the CRM webhook back at the old one.', [inbound, guard], { color: 4, position: [-40, -120], width: 560, height: 380 });

export default workflow('ava-live-responder-v22-live-llm', 'WF-AVA-LIVE-LLM-RESPONDER-v2.2-LIVE · STAGE-A', {
  settings: { executionOrder: 'v1', errorWorkflow: 'SlnAeMrVRORsF0w7', timezone: 'America/Chicago' }
})
  .add(inbound)
  .to(guard)
  .to(secretOk.onTrue(haltDrips).onFalse(refuse))
  .add(haltDrips)
  .to(dripsHalted.onTrue(plainStop).onFalse(waitDrips))
  .add(waitDrips)
  .to(haltDrips)
  .add(plainStop.onTrue(stopWork).onFalse(readMessage))
  .add(stopWork)
  .to(saveStop)
  .to(ifMute.onTrue(setDnd).onFalse(didHold))
  .add(setDnd)
  .to(didHold)
  .add(didHold)
  .to(stopHeld.onTrue(backToServer).onFalse(waitStop))
  .add(waitStop)
  .to(stopWork)
  .add(backToServer.onTrue(readMessage).onFalse(backToWait))
  .add(backToWait.onTrue(keepMessage).onFalse(decide))
  .add(readMessage)
  .to(answerCaller)
  .to(goOn.onTrue(readStop).onFalse(readDown))
  .add(readStop.onTrue(stopWork).onFalse(keepMessage))
  .add(readDown.onTrue(outcome).onFalse(alarm))
  .add(keepMessage)
  .to(waitBurst)
  .to(recentRows)
  .to(lastPause)
  .to(settle)
  .to(newest.onTrue(hasContact).onFalse(alarm))
  .add(hasContact.onTrue(readContact).onFalse(lookupKeys))
  .add(readContact)
  .to(findConversation)
  .to(lastMessages)
  .to(lookupKeys)
  .add(lookupKeys)
  .to(stopRows)
  .to(callsByPhone)
  .to(callPage)
  .to(tripSheet)
  .to(clientRow)
  .to(pack)
  .to(brief)
  .to(briefOk.onTrue(briefStop).onFalse(outcome))
  .add(briefStop.onTrue(stopWork).onFalse(askModel))
  .add(askModel.onTrue(model).onFalse(decide))
  .add(model)
  .to(modelWords)
  .to(decide)
  .add(decide)
  .to(outcome)
  .add(outcome)
  .to(ifNote.onTrue(writeNote))
  .add(outcome)
  .to(ifTags.onTrue(addTags))
  .add(outcome)
  .to(ifPause.onTrue(savePause))
  .add(outcome)
  .to(ourOldRows)
  .to(clearOldRows)
  .add(outcome)
  .to(alarm)
  .add(about)
  .group('Save the opt-out first', [stopWork, saveStop, ifMute, setDnd, didHold, stopHeld], { description: 'Saves the opt-out, turns on Do Not Disturb and checks that both really worked. Up to three tries.' })
  .group('One answer per burst', [keepMessage, waitBurst, recentRows, lastPause, settle], { description: 'Saves the message, waits 4 seconds, then lets only the newest one go on with all the parts.' })
  .group('Read the CRM', [readContact, findConversation, lastMessages], { description: 'Reads the contact and the last 15 messages. It changes nothing.' })
  .group('Read the last call and the stop list', [lookupKeys, stopRows, callsByPhone, callPage, tripSheet, clientRow, pack], { description: 'Finds the last call, the opt-outs and the client row, then packs only what the server needs.' })
  .group('One draft', [model, modelWords], { description: 'Writes one draft and keeps finished text only. The server checks every word next.' });
