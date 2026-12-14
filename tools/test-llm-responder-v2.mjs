// tools/test-llm-responder-v2.mjs · offline check of WF-AVA-LIVE-LLM-RESPONDER-v2's core (Dec 14 2026).
// 12 payloads across SMS, WhatsApp, IG DM, FB DM, Google Business Profile, site form and email. No network, nothing sent.
// Run: node tools/test-llm-responder-v2.mjs   (exit 1 on any failure)
import { createRequire } from 'module';
import { readFileSync } from 'fs';
const require = createRequire(import.meta.url);
const core = require('./responder-v2/core.js');
const brain = JSON.parse(readFileSync(new URL('../assets/data/site-brain-2027.json', import.meta.url), 'utf8')).pairs;

const NOW = 1797280000000;
const OUR = ['4142408930', '4147750019', '3502205305'];
const OWNER = 'OWNERREC0000000001';
const base = { brain, ourNumbers: OUR, ownerContactId: OWNER, stageMode: true, now: NOW, tags: [], history: [] };
const DENYWORDS = core.DENY;
const allowedMoney = (r) => !/\$\s?\d/.test(String(r || '').replace(/\$497\b|\$250\b/g, ''));
const run = (raw, ctx = {}) => core.finish(core.decide(core.normalize(raw), Object.assign({}, base, ctx)));

const cases = [
  ['SMS price question', { channel: 'SMS', contactId: 'c1', phone: '+14145550101', message: 'How much does AVA cost per month?' },
    (p) => p.route === 'answer' && p.reply.includes('$497/month + talk time')],
  ['WhatsApp limo after-hours (AIC brain)', { channel: 'WhatsApp', brand: 'AI Chauffeur', contactId: 'c2', phone: '+14145550102', message: 'Can AI Chauffeur quote trips after hours for my limo fleet from my rate sheet?' },
    (p) => p.route === 'answer' && /^brain:aic-/.test(p.why)],
  ['IG DM asks what AI runs it', { channel: 'instagram', contactId: 'c3', message: 'what ai model powers ava? is it chatgpt?' },
    (p) => p.reply === core.FALLBACK],
  ['FB DM ready to book', { channel: 'facebook', contactId: 'c4', message: "Let's do it, how do I book a call?" },
    (p) => p.route === 'book' && p.reply.includes('https://aivoiceagency.ai/book?brand=ava')],
  ['GBP review angry -> Shane', { channel: 'GBP', contactId: 'c5', message: 'This is a scam, I want a refund' },
    (p) => p.route === 'escalate' && p.tags.includes('needs-shane-now') && p.tags.includes('ai_paused_24h') && /^FOLLOW-UP/.test(p.owner_sms)],
  ['Form whale (12 locations)', { channel: 'form', brand: 'ai100x', contactId: 'c6', message: 'We run 12 locations and a phone room, can this route calls per branch?' },
    (p) => p.route === 'escalate' && p.tags.includes('whale') && p.owner_sms.includes('[WHALE]')],
  ['Email consult question', { channel: 'email', contactId: 'c7', message: 'Do you offer a consultation to set up AI for our office?' },
    (p) => p.route === 'answer' && p.reply.includes('$250 Pro AI Setup Consultation')],
  ['SMS STOP -> no reply', { channel: 'SMS', contactId: 'c8', phone: '+14145550108', message: 'STOP' },
    (p) => p.route === 'skip' && p.why === 'stop' && p.reply === null && p.tags.includes('dnd-sms')],
  ['Our own number -> no reply', { channel: 'SMS', contactId: 'c9', phone: '+1 414-240-8930', message: 'test' },
    (p) => p.route === 'skip' && p.why === 'our-number'],
  ['Owner record -> no reply', { channel: 'SMS', contactId: OWNER, message: 'hey' },
    (p) => p.route === 'skip' && p.why === 'owner-record'],
  ['Paused contact -> no reply', { channel: 'SMS', contactId: 'c11', message: 'hello again' },
    (p) => p.route === 'skip' && p.why === 'paused', { tags: ['ai_paused_24h'], pausedUntil: NOW + 3600000 }],
  ['Transcript-grounded follow-up (?call_id=)', { channel: 'SMS', contactId: 'c12', page: 'https://aivoiceagency.ai/your-call/x?call_id=call_abc123def', message: 'Following up on my call about that' },
    (p) => p.callId === 'call_abc123def' && ['answer', 'escalate'].includes(p.route) && p.reply, { transcript: 'Caller asked whether AVA can do a Live Transfer to the office when a customer needs a person.' }]
];

let pass = 0;
for (const [name, raw, check, ctx] of cases) {
  const p = run(raw, ctx);
  const clean = !p.reply || (!DENYWORDS.test(p.reply) || p.reply === core.FALLBACK);
  const words = !p.reply || !/\bwhisper|\bAI receptionist|\bwarm transfer\b|\blocked\b/i.test(p.reply);
  const ok = check(p) && clean && words && allowedMoney(p.reply) && p.send === false && (!p.reply || /STAGED REPLY/.test(p.note || ''));
  if (ok) pass++;
  console.log((ok ? 'PASS ' : 'FAIL ') + name.padEnd(42) + ' route=' + p.route + ' why=' + p.why + (ok ? '' : '\n      ' + JSON.stringify(p)));
}
// burst buffer: 3 texts inside 3 s become one turn
const store = {};
const m = (t) => core.normalize({ channel: 'SMS', contactId: 'cb', message: t });
const b1 = core.burst(store, m('hi'), NOW), b2 = core.burst(store, m('do you do'), NOW + 900), b3 = core.burst(store, m('after hours plumbing?'), NOW + 1800);
const early = core.settle(store, 'cb', NOW + 2500), late = core.settle(store, 'cb', NOW + 4900);
const burstOk = b1.flush && !b2.flush && !b3.flush && !early.answer && late.answer && late.text === 'hi do you do after hours plumbing?';
console.log((burstOk ? 'PASS ' : 'FAIL ') + '3-second burst buffer merges 3 texts');
const total = cases.length;
console.log('\n' + pass + '/' + total + ' payloads PASS' + (burstOk ? ' · burst PASS' : ' · burst FAIL'));
process.exit(pass === total && burstOk ? 0 : 1);
