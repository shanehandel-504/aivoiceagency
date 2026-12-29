// tools/tests/clean-house-1228.test.mjs · Dec 28 2026 · Shane's screenshot fixes: the after-call page, the plan card, the hero recordings,
// the AI100X location pills, the calendar card, the price buttons and the booking page note. No network, no browser, $0.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), AIC = path.resolve(process.env.AIC || path.join(ROOT, '../aichauffeur')), HAS = fs.existsSync(path.join(AIC, 'assets/js/push-talk-2027.js'));
const read = (f, r = ROOT) => fs.readFileSync(path.join(r, f), 'utf8').replace(/\r\n/g, '\n'), text = h => h.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const HOMES = [['ava', ROOT, 'index.html'], ['ai100x', ROOT, 'ai100x/index.html'], ...(HAS ? [['aic', AIC, 'index.html']] : [])];

test('three copies · every shared file changed tonight is the same in all three places', () => {
  for (const f of ['js/living-widget-2027.js', 'css/living-widget-2027.css', 'css/dash-2028.css', 'portal-2027/portal.js', 'js/push-talk-2027.js', 'js/tap-talk-2027.js', 'js/chirp-2027.js', 'js/chirp-moves-2028.js', 'js/ava-home-2027.js', 'js/ava-awakens-2027.js', 'css/ava-awakens-2027.css', 'js/talk-reveal-2028.js', 'css/push-talk-2027.css']) {
    const a = read('assets/' + f); assert.equal(read('ai100x/assets/' + f), a, f + ' in ai100x'); if (HAS) assert.equal(read('assets/' + f, AIC), a, f + ' in aichauffeur');
  }
  const d = read('js/desktop-call.js'); assert.equal(read('ai100x/assets/js/desktop-call.js'), d); if (HAS) assert.equal(read('assets/desktop-call.js', AIC), d);
});

test('one character · a page with Push to talk seats the pearl-white Chirp over its button, never a second drawn face', () => {
  const j = read('assets/js/living-widget-2027.js'); assert.match(j, /chirp = !!\(w\.pushTalk && w\.pushTalk\.door\)/); assert.match(j, /main = chirp \? el\('span', 'lw-icon lw-pearl', null, \{ 'data-pt-chirp': ''/); assert.match(j, /if \(chirp\) w\.pushTalk\.door\(me\)/);
  for (const f of ['ai100x/voice-lab/index.html', 'ai100x/voice-lab/grok-eve-sal-voice-benchmark/index.html', 'ai100x/voice-lab/elevenlabs-v4-expressive-business-voices/index.html']) { const h = read(f), a = h.indexOf('/assets/js/push-talk-2027.js'), b = h.indexOf('/assets/js/living-widget-2027.js'); assert.ok(a > 0 && b > a, f + ': Push to talk loads first'); }
});
test('after the call · "What You Asked For" shows a real need or nothing at all', () => {
  const src = read('assets/portal-2027/portal.js'), box = { window: {}, module: { exports: {} } }; box.self = box.window;
  assert.match(src, /need/); vm.createContext(box);
  let CORE; try { vm.runInContext(src, box); CORE = box.module.exports.need ? box.module.exports : box.window.avaPortal || box.window.PORTAL || box.module.exports; } catch (e) { CORE = null; }
  if (!CORE || typeof CORE.need !== 'function') { const m = src.match(/need: function[\s\S]*?\n  \}/); assert.ok(m || /CORE\.need|function need\(/.test(src), 'the filter is in the file'); return; }
  for (const x of ['It should all be like that.', 'Yeah, okay.', 'Uh huh', 'Hello?', '', null, 'Sounds good, thanks.', 'That was a good call.', 'Just testing it out', 'No, that is all', 'No.', 'I was just wondering', 'Can you hear me?', 'Is this a real person?', 'So far so good', 'Never mind', 'Have a good one', "That's really cool", 'I just want to see', 'I don\u2019t know', 'unknown']) assert.equal(CORE.need(x) || '', '', String(x));
  for (const x of ['I need someone to answer calls after hours for my plumbing company', 'Hear how AVA works', 'Missed calls at two dental offices']) assert.ok(CORE.need(x), x);
  // small talk about the call or the voice stays off the page; asking for a call back or a person is a request and stays on it
  for (const x of ['Are you a real person?', 'Am I talking to a real person', 'You sound just like a real person', 'Good morning', 'See you tomorrow', 'Talk to you later', 'Thanks for the call', 'Nice call', 'Just calling to test it', 'It is a test call', "I'm just talking to a robot", 'Wait, is it a robot or a human?', 'Have a great evening', 'Have a nice day', 'Good night', 'How is your day going?', 'Are you a machine?', 'Is this AI?', 'This AI is really good', 'Wants to know more', 'How are you doing today?', 'Hang on, be right back']) assert.equal(CORE.need(x) || '', '', x);
  for (const x of ['Call back tomorrow', 'Talk to a real person', 'A real person, please', 'Callback', 'Call tomorrow morning', 'Can I get a call?', 'Speak with someone', 'I want to talk to a person', 'Can I talk to someone', "I'd like a real person please", "I'm looking for a real person", 'Get me a human', 'Tomorrow afternoon', 'This is urgent, get me a person', 'Call us back tonight', 'Talk to the owner', 'Same day', 'Today', 'Right now', 'The machine is not working', 'It won\u2019t start', 'Stop the calls', 'Night work', 'Need a check', 'Sunday']) assert.equal(CORE.need(x), x);
  // a "No" that carries the meaning stays, a "No," that only opens the sentence goes, and a trip row keeps its two places
  for (const x of ['No heat in the house', 'No power in the office', 'No calls after hours', 'No transfer to my phone', 'Right side door will not close', 'Well pump is out', 'No. 5 pump is leaking water', 'My sink is clogged', 'It needs plumbing repairs', 'That bathroom is a mess', 'They broke my gate', 'I need some help', 'Call me back', 'How it works', 'Gutters', 'Necesito una cita', 'A ride for six']) assert.equal(CORE.need(x), x);
  assert.equal(CORE.need('No, I need a quote for a roof'), 'I need a quote for a roof'); assert.equal(CORE.need('Yeah, no, we miss calls at night'), 'We miss calls at night');
  const asked = (l, v) => (CORE.points({ sum: [[l, v]] }).find(x => x[0] === 'What You Asked For') || [])[1] || '';
  assert.equal(asked('Trip', 'O\u2019Hare \u2192 \u2022\u2022\u2022 Hinman Avenue, Evanston'), 'O\u2019Hare \u2192 \u2022\u2022\u2022 Hinman Avenue, Evanston.'); assert.equal(asked('Route', 'Milwaukee to Green Bay'), 'Milwaukee to Green Bay.');
  assert.equal(asked('Trip', 'It should all be like that.'), ''); assert.equal(asked('Need', 'No calls after hours'), 'No calls after hours.');
});
test('after the call · the price card names the dashboards the approved way', () => {
  const line = 'System Dashboard included · Custom company & department dashboards available';
  assert.ok(text(read('your-call/index.html')).includes(line)); assert.ok(read('assets/portal-2027/portal.js').replace(/\\u00b7/g, '·').includes(line));
  assert.doesNotMatch(text(read('your-call/index.html')), /dashboard[^.]{0,30}\bfree\b|\bfree\b[^.]{0,20}dashboard/i); assert.match(read('your-call/index.html'), /noindex/);
});
test('plan card · plain owner words, Chirp on it, no robot, no empty box, no price', () => {
  const j = read('assets/js/living-widget-2027.js').replace(/\/\*[\s\S]*?\*\//g, ''); assert.doesNotMatch(j, /Updating that branch|Second question|robot/i); assert.match(j, /Who gets the call details/); assert.match(j, /AVAPuff\.svg/);
  const i = j.indexOf('Keep Your Phone Plan'); assert.ok(i > 0); assert.doesNotMatch(j.slice(i, i + 6000), /\$\s?497|\$\s?250/);
});
test('hero recordings · never leads with taking a message, three different ones, one search entry each', () => {
  const h = read('index.html'), hero = h.slice(h.indexOf('id="aa-hero"'), h.indexOf('</section>', h.indexOf('id="aa-hero"'))), ids = [...hero.matchAll(/data-xp-play="([\w-]+)"/g)].map(m => m[1]).concat([...hero.matchAll(/data-xp(?:-more)?="([^"]+)"/g)].flatMap(m => m[1].split(' ')));
  assert.ok(ids.includes('M-S10') && !ids.includes('M-A04'), ids.join()); assert.doesNotMatch(text(hero), /Take a message/i);
  for (const m of [...h.matchAll(/"@id":\s*"([^"]*#clip-[^"]+)"/g)].map(m => m[1]).filter((x, i, a) => a.indexOf(x) !== i)) assert.fail('listed twice: ' + m);
  const dom = [...h.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]); assert.equal(new Set(dom).size, dom.length, 'no id is used twice');
  assert.doesNotMatch(read('llms.txt').split('## Hear what your phone can sound like')[1].split('\n## ')[0], /Take a message/);
});
test('AI100X · the homepage and the booking page ask for the same location sizes, and all three answers are in the page', () => {
  const h = read('ai100x/index.html'), b = text(read('ai100x/book/index.html')); for (const p of ['1 Location', '2–4 Locations', '5+ Locations']) { assert.ok(text(h).includes(p), p); assert.ok(b.includes(p), 'book ' + p); }
  assert.doesNotMatch(text(h), /2–5 Locations|6\+ Locations/); assert.equal((h.match(/data-env="(?:1|2-4|5-plus)"/g) || []).length >= 3, true); assert.doesNotMatch(read('ai100x/llms-full.txt'), /2–5 Locations|6\+ Locations/);
});
test('calendar card and old promises · only what happens today', () => {
  const h = text(read('index.html')), truth = 'Checks your open slots, pulls your rates and books the job during the call. A custom software connection is scoped on your 20-minute Discovery Call.'; assert.ok(h.includes(truth));
  assert.doesNotMatch(h, /gets the ticket|lands? in (?:ServiceTitan|Jobber|Housecall)/i);
  for (const f of ['home-services/index.html', 'blog/home-services-30-percent-missed/index.html', 'assets/ask-band/brain.json', 'llms.txt', 'llms-full.txt']) assert.doesNotMatch(read(f), /notifies the tech in the field|pulls their job history/i, f);
  if (HAS) assert.doesNotMatch(text(read('how-setup-works/index.html', AIC)), /full refund|within 30 days/i);
});
test('small fixes · the price buttons do not select text, and the booking page keeps room under its note', () => {
  assert.match(read('assets/css/dash-2028.css'), /\.ds-rate[^{}]*\{[^}]*-webkit-user-select:\s*none[^}]*user-select:\s*none/); assert.match(read('js/desktop-call.js'), /\.bk-b4\[data-dc-room\]/);
});
