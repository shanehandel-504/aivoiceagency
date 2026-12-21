// tools/test-gmail-drafter-v1.mjs · runs the real Code node of WF-AVA-GMAIL-INBOX-DRAFTER-v1 offline with fake inbox items.
// Run: node tools/test-gmail-drafter-v1.mjs <built-workflow.json>   (exit 1 on any failure). No network, no draft created.
import { readFileSync } from 'fs';
const wf = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const code = wf.nodes.find((n) => n.type === 'n8n-nodes-base.code').parameters.jsCode;
const brain = JSON.parse(readFileSync(new URL('../assets/data/site-brain-2027.json', import.meta.url), 'utf8'));
const LAST = Buffer.from('SGFuZGVs', 'base64').toString();
function runNode(items, inbox, store) {
  const $ = (name) => ({
    first: () => ({ json: /profile/.test(name) ? { body: { emailAddress: inbox } } : { body: brain } }),
    all: () => items.map((json) => ({ json }))
  });
  return new Function('$', '$input', '$vars', '$getWorkflowStaticData', code)($, {}, { HQ_FEED_URL: 'https://example.test/hq' }, () => store);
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
  msg('8', 'max@limoco-example.com', 'Max', 'Limo quotes at night', 'Can your AI quote limo trips after hours from our rate sheet?')
];
const store = {};
const r1 = runNode(items, 'shane@aivoiceagency.ai', store);
const r2 = runNode(items, 'shane@aivoiceagency.ai', store);                 // same threads again inside 24h
const r3 = runNode(items, 'someone.else@gmail.com', {});                   // wrong inbox
const by = (id) => r1.find((x) => x.json.messageId === id);
const drafts = r1.map((x) => x.json.draft);
const checks = [
  ['keeps only the 4 real people', r1.length === 4 && ['1', '4', '5', '8'].every((i) => by(i))],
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
