// talk-reveal-1228.test.mjs · the page follows a real talk (Dec 28 2026, Prompt 7). The words and the source rules; the browser
// proof is tools/talk-reveal-check.mjs. Nothing here places a call.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8'), bare = s => s.replace(/\/\*[\s\S]*?\*\//g, '');
const R = createRequire(import.meta.url)(path.join(ROOT, 'assets/js/talk-reveal-2028.js')), src = read('assets/js/talk-reveal-2028.js'), code = bare(src), push = bare(read('assets/js/push-talk-2027.js')), tap = bare(read('assets/js/tap-talk-2027.js'));

test('the copies in this repo are the same file', () => { for (const f of ['talk-reveal-2028', 'push-talk-2027', 'tap-talk-2027']) assert.equal(read(`ai100x/assets/js/${f}.js`), read(`assets/js/${f}.js`), f); });
test('which words lead to which part of the page', () => {
  for (const [role, text, want] of [
    ['user', 'How much does it cost?', 'price'], ['user', "What's your pricing like?", 'price'], ['user', 'Is it month to month?', 'price'], ['user', 'How does talk time work?', 'price'], ['agent', 'It is one monthly fee plus talk time.', 'price'],
    ['user', 'Can I change my prices on the weekend?', 'prices'], ['user', 'I run weekend specials a lot', 'prices'], ['agent', 'You can update your prices any day from a custom dashboard.', 'prices'], ['user', 'What if we are sold out?', 'prices'],
    ['user', 'What would the dashboard look like?', 'dash'], ['user', 'Can I see all my calls?', 'dash'],
    ['user', 'Does this work with Jobber?', 'software'], ['user', 'Does it book on my calendar?', 'software'], ['agent', 'It checks your calendar and books the job.', 'software'], ['agent', 'It quotes rides from your rate sheet.', 'software'], ['user', 'Do you do Limo Anywhere?', 'software'],
    ['agent', 'Let me check the calendar for Tuesday at 2 pm.', ''], ['user', 'Tuesday on the calendar works', ''], ['agent', 'You are set for tomorrow at 3 PM.', ''], ['user', 'We are a plumbing shop in Milwaukee', ''], ['user', 'I miss calls every month', ''], ['user', 'My prices are high', ''], ['agent', 'It can quote your prices to callers.', ''], ['agent', 'What kind of business do you run?', ''], ['user', '', '']
  ]) assert.equal(R.topic(text, role), want, role + ': ' + text);
});
test('the last turn is read from a list or from plain lines, and nothing else breaks it', () => {
  assert.deepEqual(R.last({ transcript: [{ role: 'agent', content: 'Hi.' }, { role: 'user', content: 'Hello' }] }), { role: 'user', text: 'Hello' }); assert.deepEqual(R.last({ transcript: 'Agent: Hi.\nUser: Hello' }), { role: 'user', text: 'Hello' });
  assert.deepEqual(R.last({ transcript: [{ role: 'user', content: 'Hello' }, { role: 'tool_call_result', content: '{"price":1}' }] }), { role: 'user', text: 'Hello' });
  for (const x of [null, undefined, {}, { transcript: null }, { transcript: 7 }, { transcript: [] }, { transcript: [null, {}] }]) { assert.equal(R.last(x), null); assert.equal(R.spoke(x), false); }
  assert.equal(R.spoke({ transcript: [{ role: 'agent', content: 'Hi' }] }), false); assert.equal(R.spoke({ transcript: [{ role: 'user', content: 'Hi' }] }), true);
});
test('the words stay in the page: no request, no storage, no console, no frame loop', () => {
  assert.doesNotMatch(code, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|localStorage|sessionStorage|document\.cookie|console\.|postMessage|dispatchEvent|requestAnimationFrame|innerHTML|new Image/);
  assert.match(code, /'talk_reveal_' \+ name/); assert.doesNotMatch(code, /gtag\([^)]*text/); assert.doesNotMatch(tap.match(/c\.on\('update'[^\n]*/)[0], /dispatchEvent|track\(|log\(|fetch/);
});
test('it loads only once a talk is live and motion is on, and only transform and opacity move', () => {
  assert.match(push, /addEventListener\('talk-live:connected', function \(\) \{\s*if \(calmPage\(\)\) return;\s*need\('\/assets\/js\/talk-reveal-2028\.js/); assert.doesNotMatch(code, /infinite|box-shadow|blur\(/); assert.match(code, /transition:opacity [^;]*,transform /); assert.match(code, /prefers-reduced-motion:reduce/);
  for (const pre of ['', 'ai100x/']) assert.doesNotMatch(read(pre + 'index.html'), /talk-reveal-2028\.js/);
});
test('a booking shows only for the server\'s own yes, with its event id, in this very talk', () => {
  const c = push.slice(push.indexOf('function cheer(x)'), push.indexOf('cheered[id] = 1')); for (const rule of ['x.booking_confirmed !== true', 'call !== S.callId', "P.state !== 'live'", 'cheered[id]', '!isOpen']) assert.ok(c.includes(rule), rule);
  assert.doesNotMatch(code, /cheer|booking_confirmed|event_id/);   /* the spoken words never reach the cheer */
});
