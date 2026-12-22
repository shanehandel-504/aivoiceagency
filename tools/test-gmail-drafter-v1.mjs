// tools/test-gmail-drafter-v1.mjs · runs the real Code nodes of WF-AVA-GMAIL-INBOX-DRAFTER-v1 offline with fake inbox items.
// Run: node tools/test-gmail-drafter-v1.mjs <built-workflow.json>   (exit 1 on any failure). No network, no draft created.
// BOX-008 (Dec 21 2026): the harness now hands each node what n8n really hands it.
//   · A web-request node answers { statusCode, headers, body } ONLY when its own options ask for the full response at
//     options.response.response.fullResponse (where n8n reads it). Nested anywhere else, the node answers the bare body, and the
//     harness does the same. So a wrong nesting shows up here as zero drafts.
//   · "Draft confirmed? (mark thread)" runs after a made-up Gmail answer, so the 24-hour thread mark is tested where it is written.
//   · Mail headers arrive the way the Gmail Trigger sends them: the whole header line ("Auto-Submitted: no").
import { readFileSync } from 'fs';
const wf = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const SCREEN = wf.nodes.find((n) => n.type === 'n8n-nodes-base.code' && /^Screen/.test(n.name));
const CONFIRM = wf.nodes.find((n) => n.type === 'n8n-nodes-base.code' && /^Draft confirmed/.test(n.name));
const brain = JSON.parse(readFileSync(new URL('../assets/data/site-brain-2027.json', import.meta.url), 'utf8'));
const LAST = Buffer.from('SGFuZGVs', 'base64').toString();
// What n8n's web-request node gives the next node, read from the node's own saved options.
function answer(flow, name, body) {
  const n = flow.nodes.find((x) => x.name === name), o = ((n || {}).parameters || {}).options || {};
  const full = !!(o.response && o.response.response && o.response.response.fullResponse === true);
  return full ? { statusCode: 200, statusMessage: 'OK', headers: { 'content-type': 'application/json' }, body } : body;
}
function runNode(items, inbox, store, flow) {
  flow = flow || wf;
  const code = flow.nodes.find((n) => n.name === SCREEN.name).parameters.jsCode;
  const $ = (name) => ({
    first: () => ({ json: /profile/.test(name) ? answer(flow, name, { emailAddress: inbox, messagesTotal: 1 }) : answer(flow, name, brain) }),
    all: () => items.map((json) => ({ json }))
  });
  return new Function('$', '$input', '$vars', '$getWorkflowStaticData', code)($, {}, { HQ_FEED_URL: 'https://example.test/hq' }, () => store);
}
// The Gmail node's answers, one per asked draft: a real draft ({ id, message: { id } }) or an error item (continue-on-fail).
function confirm(asked, store, okFor) {
  const inp = asked.map((x, i) => okFor(x, i) ? { json: { id: 'r-' + i, message: { id: 'm-' + i, threadId: x.json.threadId } }, pairedItem: { item: i } }
    : { json: { error: 'Gmail said no (quota)' }, pairedItem: { item: i } });
  return new Function('$', '$input', '$vars', '$getWorkflowStaticData', CONFIRM.parameters.jsCode)(() => ({ all: () => asked }), { all: () => inp }, {}, () => store);
}
const msg = (id, from, name, subject, text, headers) => ({ id, threadId: 't' + id, from: { value: [{ address: from, name }], text: name + ' <' + from + '>' }, subject, text, headers: headers || {} });
const items = [
  msg('1', 'owner@bigplumbing-example.com', 'Dana Example', 'Pricing question', 'Hi, how much is your AI phone agent per month? We miss calls after hours.'),
  msg('2', 'noreply@vercel.com', 'Vercel', 'Deployment ready', 'Your deployment is ready.'),
  msg('3', 'news@somebrand.com', 'Brand', 'Weekly news', 'Deals', { 'list-unsubscribe': '<mailto:x>' }),
  msg('4', 'jo@agency-example.com', 'Jo Example', 'Partnership', 'We talked last week about a white label partnership for our clients.'),
  msg('5', 'pat@friend-example.com', 'Pat', 'Hello', 'Happy holidays, hope the family is well.'),
  msg('6', 'gm@dealer-example.com', 'GM', 'Our dealership', 'We run a car dealership and want the phone agent.'),
  msg('7', 'shane@aivoiceagency.ai', 'Shane', 'Note to self', 'test'),
  msg('8', 'max@limoco-example.com', 'Max', 'Limo quotes at night', 'Can your AI quote limo trips after hours from our rate sheet?'),
  // the Gmail Trigger's real shape: each header value is the whole line, name included
  msg('9', 'lee@hvac-example.com', 'Lee Example', 'After-hours calls', 'Can your phone agent book our after-hours heating calls?', { 'auto-submitted': 'Auto-Submitted: no', 'message-id': 'Message-ID: <9@hvac-example.com>' }),
  msg('10', 'kim@away-example.com', 'Kim Example', 'Out of office', 'I am out until Monday.', { 'auto-submitted': 'Auto-Submitted: auto-replied' }),
  msg('11', 'billing@tool-example.com', 'Tool Billing', 'Your receipt', 'Thanks for your payment.', { 'auto-submitted': 'Auto-Submitted: auto-generated' })
];
const store = {};
const r1 = runNode(items, 'shane@aivoiceagency.ai', store);
const before = Object.keys(store.drafted || {}).length;                     // screening alone marks nothing
const c1 = confirm(r1, store, () => true);                                  // Gmail made every draft
const r2 = runNode(items, 'shane@aivoiceagency.ai', store);                 // same threads again inside 24h
const r3 = runNode(items, 'someone.else@gmail.com', {});                   // wrong inbox
// a create that fails leaves the thread free for the next poll; one that works is marked
const s2 = {}; const a1 = runNode(items, 'shane@aivoiceagency.ai', s2);
const f1 = confirm(a1, s2, (x) => x.json.messageId === '1');                // only draft 1 is confirmed
const a2 = runNode(items, 'shane@aivoiceagency.ai', s2);
// the same flow with the response options nested one level too deep: n8n answers the bare body, so the inbox guard sees no inbox
const deep = JSON.parse(JSON.stringify(wf));
for (const n of deep.nodes) if (n.type === 'n8n-nodes-base.httpRequest') n.parameters.options.response = { response: n.parameters.options.response };
const r4 = runNode(items, 'shane@aivoiceagency.ai', {}, deep);
const http = wf.nodes.filter((n) => n.type === 'n8n-nodes-base.httpRequest');
const by = (id) => r1.find((x) => x.json.messageId === id);
const drafts = r1.map((x) => x.json.draft);
const checks = [
  ['keeps only the 5 real people', r1.length === 5 && ['1', '4', '5', '8', '9'].every((i) => by(i))],
  ['"Auto-Submitted: no" (whole header line) is a person', !!by('9')],
  ['"auto-replied" and "auto-generated" lines are skipped', !by('10') && !by('11')],
  ['every web request asks for the full response where n8n reads it', http.length === 3 && http.every((n) => n.parameters.options.response.response.fullResponse === true && n.parameters.options.response.response.response === undefined)],
  ['a nesting one level too deep is caught: zero drafts', r4.length === 0],
  ['screening alone marks no thread', before === 0],
  ['Gmail confirmed 5 drafts -> 5 threads marked, 5 cards', c1.length === 5 && Object.keys(store.drafted).length === 5 && c1.every((x) => x.json.draftId && x.json.card.tag === 'Gmail Draft Ready')],
  ['a failed create marks nothing and makes no card', f1.length === 1 && Object.keys(s2.drafted).length === 1 && f1[0].json.threadId === 't1'],
  ['failed threads are drafted again on the next poll', a2.length === 4 && !a2.find((x) => x.json.messageId === '1')],
  ['sales inquiry classified + price line', by('1') && by('1').json.kind === 'SALES_OR_DEMO_INQUIRY' && by('1').json.draft.includes('$497/month + talk time')],
  ['partner classified warm', by('4') && by('4').json.kind === 'WARM_PROSPECT_OR_PARTNER'],
  ['human note classified other', by('5') && by('5').json.kind === 'OTHER_HUMAN_NOTE'],
  ['limo brand uses AI Chauffeur sign-off + line', by('8') && by('8').json.brand === 'aic' && /Shane · Founder · AI Chauffeur$/.test(by('8').json.draft) && by('8').json.draft.includes('414-775-0019')],
  ['signed "Shane · Founder · AI Voice Agency"', by('1') && /Shane · Founder · AI Voice Agency$/.test(by('1').json.draft)],
  ['threaded: draft carries the thread id', r1.every((x) => x.json.threadId && /^Re: /.test(x.json.subject))],
  ['0 founder last name, 0 cents, 0 hours, 0 vendor names', drafts.every((d) => !new RegExp('\\b' + LAST + '\\b').test(d) && !/cents|¢|1:00|7:00|Retell|n8n|OpenAI/i.test(d))],
  ['only $497 money', drafts.every((d) => !/\$\s?\d/.test(d.replace(/\$497/g, '')))],
  ['no second draft in the same thread within 24h', r2.length === 0],
  ['wrong inbox -> zero drafts', r3.length === 0],
  ['card says Gmail Draft Ready, sent false', r1.every((x) => x.json.card.tag === 'Gmail Draft Ready' && x.json.card.sent === false)]
];
let pass = 0; for (const [n, ok] of checks) { if (ok) pass++; console.log((ok ? 'PASS ' : 'FAIL ') + n); }
if (pass < checks.length) r1.forEach((x) => console.log(JSON.stringify({ id: x.json.messageId, kind: x.json.kind, brand: x.json.brand, draft: x.json.draft })));
else console.log('--- draft 1\n' + by('1').json.draft);
console.log(pass + '/' + checks.length + ' PASS');
process.exit(pass === checks.length ? 0 : 1);
