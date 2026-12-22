// api/_hq/scope.js · AVA HQ Closer: Scope of Work v3 (one page) + Day-1 cashier status (BOX-018 part 2, Dec 22 2026).
// Served only through /api/hq?op=closer-scope behind the owner passcode, so the function count stays the same.
// This is the ONE source of the Scope of Work v3 words: the /hq/ form, the Drive .md and the launchpad card all read it.
// Never sends, charges or posts. Holds no key, no client, no price per minute and no phone number.
'use strict';

const closer = require('./closer.js');

// k key · l label on the form · w blank width on paper (em) · kind (text by default)
const FIELDS = [
  { k: 'brand', l: 'Brand', kind: 'select', opts: ['AI Voice Agency', 'AI Chauffeur', 'AI100X'], w: 9 },
  { k: 'legal', l: 'Our legal business name', w: 15 },
  { k: 'client', l: 'Client business name', w: 21 },
  { k: 'signer', l: 'Signer name and title', w: 21 },
  { k: 'email', l: 'Email', kind: 'email', w: 17 },
  { k: 'cell', l: 'Cell for account texts', kind: 'tel', w: 11 },
  { k: 'address', l: 'Business address', w: 24, wide: 1 },
  { k: 'lines', l: 'Phone numbers we answer', w: 20 },
  { k: 'calls', l: 'Calls it handles', ph: 'new trips, quotes, changes, hours', w: 33 },
  { k: 'booking', l: 'Books into', ph: 'their calendar or reservation and dispatch software', w: 25 },
  { k: 'tnum', l: 'Live Transfer number', kind: 'tel', w: 9 },
  { k: 'tback', l: 'Backup number', kind: 'tel', w: 9 },
  { k: 'lv1', l: 'Level 1 · Instant Live Transfer', kind: 'check' },
  { k: 'lv2', l: 'Level 2 · Live Transfer With a 10-Second Heads-Up', kind: 'check' },
  { k: 'lv3', l: 'Level 3 · Smart AI Live Transfer', kind: 'check' },
  { k: 'setup', l: 'One-Time Setup, in dollars', kind: 'money', w: 6 },
  { k: 'rate', l: 'Talk time, in cents per minute', kind: 'cents', w: 3 },
  { k: 'alert', l: 'Monthly alert amount, in dollars', kind: 'money', w: 5 },
  { k: 'extra', l: 'Anything else you agreed to', w: 40, wide: 1 }
];

const SOW = {
  title: 'Scope of Work v3',
  sub: '100% Done-For-You AI phone agent · $497/month + talk time · Month to month · Keep your existing phone number',
  fields: FIELDS,
  head: [
    [['We are', '{{legal}} · doing business as {{brand}}']],
    [['Client (you)', '{{client}}'], ['Signer', '{{signer}}']],
    [['Address', '{{address}}']],
    [['Email', '{{email}}'], ['Cell for account texts', '{{cell}}']]
  ],
  sections: [
    { t: 'What we build and run', p: [
      'A 24/7 AI phone agent on your existing phone number: {{lines}}',
      'Calls it handles: {{calls}}',
      'It books into: {{booking}}',
      'Live Transfer to: {{tnum}} · Backup: {{tback}}',
      '{{lv1}} Level 1 · Instant Live Transfer   {{lv2}} Level 2 · Live Transfer With a 10-Second Heads-Up   {{lv3}} Level 3 · Smart AI Live Transfer',
      'Basic Dashboard: included free with $497/month + talk time. Your agent goes live after it passes its test calls and you say yes. One to two written tune-ups a month are included. Bigger changes are priced in writing first.'
    ] },
    { t: 'Your price', p: [
      '**Due on Day 1, by card:** One-Time Setup ${{setup}} + Month 1 $497 = **${{due}}**. Nothing else is charged on Day 1.',
      '**After that:** $497 each month in advance, plus talk time at **{{rate}}¢/min**. Talk time is post-paid: you use it, then you pay for it. The meter counts every connected minute from go-live.'
    ] },
    { t: 'Your saved card', initials: true, p: [
      'You allow us to save your card and charge it: (a) $497 each month in advance, and (b) talk time at {{rate}}¢/min, each time unbilled talk time reaches $100 and at the end of each billing cycle. The meter is read every 6 hours. We send a receipt for every charge.'
    ] },
    { t: 'How talk time is counted', p: [
      'Talk time is the length of each connected call. All your agents share one meter. Calls near the end of a month may appear on the next bill. Our own test calls are left off your bill.'
    ] },
    { t: 'Your monthly alert', p: [
      'Your alert amount is ${{alert}} a month. We text you at 80% and 100%. Your phones keep answering unless you tell us to stop.'
    ] },
    { t: 'If a card fails', initials: true, p: [
      'We text and email you the same day. If it is unpaid after 24 hours, your agent takes messages only until the card is updated. Full service comes back when the payment clears. Your phone number is always yours.'
    ] },
    { t: 'Texts, recording and calling rules', p: [
      'You agree to account texts at the cell above, like alerts and card notices. Message and data rates may apply. Reply STOP to end them. Calls are recorded. Callers are told at the start of the call. You add any notice your state or trade requires.',
      'You promise (warrant) that you have permission for every person you ask us to call or text, and that your business follows the TCPA, call-recording and telemarketing laws.'
    ] },
    { t: 'What stays with your team', p: [
      'Your AI phone agent gives zero medical advice and zero legal advice. Your licensed staff handles both. Your team runs the jobs, drivers, vehicles and live trip changes. We send those calls to you by Live Transfer.'
    ] },
    { t: 'Stopping', p: [
      'Month to month. Stop with 30 days\' written notice. You can flip talk time to $0 right away. During the 30-day wind-down we settle final talk time on the card on file and send your full export: calls, recordings and leads. A partial month is not prorated. Your phone number stays yours.'
    ] },
    { t: 'The basics', p: [
      'Setup pays for work that starts right away. Fees are non-refundable unless we agree otherwise in writing. This page, signed changes and our Terms of Service are the whole deal. Wisconsin law applies.',
      'Active clients only, from Day 30: you may ask for the $250 Pro AI Setup Consultation to add more AI to your office. It is separate and not part of today\'s price.',
      'Also agreed: {{extra}}'
    ] }
  ],
  signs: [
    ['Client signature', 'Name and title', 'Date'],
    ['Shane · Founder · {{brand}}', 'Date']
  ]
};

// Owner-only facts (the cashier status rows and the per-minute floor bands) live in one private key, "closer_cashier", in the
// same lookup store as the warm deals. This repo is public, so they are never written here. Store down: the words still load.
async function payload(f) {
  const v = (await closer.seedItem(f, 'closer_cashier')) || {};
  const status = v.status && Array.isArray(v.status.rows) ? v.status : null;
  const floors = v.floors && v.floors.trade && v.floors.fleet ? v.floors : null;
  return { ok: true, sow: SOW, status, floors };
}

module.exports = { payload, SOW };
