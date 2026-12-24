// tools/visit-pulse-test.mjs · Dec 23 2026 · the visit counter: AI referrals, phone taps and Ask box use. No network, no store, $0.
import { createRequire } from 'node:module'; import fs from 'node:fs'; import vm from 'node:vm';
const V = createRequire(import.meta.url)('../api/_hq/visits.js'), SRC = fs.readFileSync(new URL('../js/visit-pulse.js', import.meta.url), 'utf8');
delete process.env.BLOB_READ_WRITE_TOKEN;
let n = 0, bad = 0; const say = (ok, m, x) => { n++; if (!ok) { bad++; console.log('FAIL ' + m, x === undefined ? '' : JSON.stringify(x)); } };
// the page script in a tiny fake page
function page({ path = '/', search = '', ref = '' }) {
  const sent = [], on = {};
  const ctx = { console, URL, URLSearchParams, Date, Math, JSON, String, setTimeout: () => 0, clearTimeout() {}, Blob: class { constructor(p) { this.t = p.join(''); } },
    navigator: { webdriver: false, sendBeacon: (u, b) => { sent.push(JSON.parse(b.t)); return true; } }, localStorage: { getItem: () => null, setItem() {} },
    location: { hostname: 'aivoiceagency.ai', pathname: path, search }, addEventListener() {},
    fetch: (u, o) => { sent.push(JSON.parse(o.body)); return Promise.resolve({ json: () => ({}) }); },
    document: { referrer: ref, visibilityState: 'visible', addEventListener: (e, f) => { (on[e] = on[e] || []).push(f); }, getElementsByTagName: () => [], createElement: () => ({}) } };
  ctx.window = ctx; vm.runInNewContext(SRC, ctx);
  const hit = sel => ({ closest: s => s.split(',').some(x => x.trim() === sel) ? {} : null, matches: s => s === sel });
  return { sent, click: sel => on.click.forEach(f => f({ target: hit(sel) })), submit: sel => on.submit.forEach(f => f({ target: hit(sel) })) };
}
const UA = { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) Mobile Safari', origin: 'https://aivoiceagency.ai' };
const WANT = { chatgpt: 'ChatGPT', perplexity: 'Perplexity', gemini: 'Gemini', claude: 'Claude', copilot: 'Copilot' };
const HOST = { 'chatgpt.com': 'ChatGPT', 'openai.com': 'ChatGPT', 'perplexity.ai': 'Perplexity', 'gemini.google.com': 'Gemini', 'claude.ai': 'Claude', 'copilot.microsoft.com': 'Copilot' };
let ip = 0;
for (const [src, name] of [...Object.entries(WANT), ...Object.entries(HOST)]) {
  V._reset(); const isHost = src.includes('.');
  for (const how of isHost ? ['ref', 'utm'] : ['utm']) {
    const p = page({ path: '/watch', ref: how === 'ref' ? 'https://' + src + '/' : '', search: how === 'utm' ? '?utm_source=' + src : '' });
    say(p.sent.length === 1 && p.sent[0].e === 'enter', how + ' ' + src + ' sends one arrival', p.sent);
    p.click('a[href^="tel:"]'); p.click('#ask-band .fc-q'); p.click('#ask-band .fc-mic'); p.submit('#ask-band .fc-form');
    for (const b of p.sent) await V.record(fetch, { headers: UA }, b, 'ip' + (++ip));
    const f = await V.feed(fetch); const t = f.today;
    say(t.ai[name] >= 1 && t.tel >= 1 && t.aiTel >= 1 && t.ask >= 3, how + ' ' + src + ' lands as ' + name, t);
  }
}
V._reset(); const q = page({ path: '/' }); say(q.sent.length === 0, 'a plain visit on an ordinary page sends nothing', q.sent);
q.click('#ask-band .fc-q'); q.submit('#ask-band .fc-form'); say(q.sent.map(b => b.e).join() === 'ask,ask', 'Ask box use is counted', q.sent);
say(q.sent.every(b => Object.keys(b).sort().join() === 'e,h,id,p,r,s,u'), 'only the known fields go out, never the question', q.sent);
q.click('.something-else'); q.submit('.other-form'); say(q.sent.length === 2, 'other clicks and forms are left alone');
say((await V.record(fetch, { headers: { 'user-agent': 'Googlebot/2.1' } }, q.sent[0], 'b')).skip === 'bot', 'robots are skipped');
console.log((n - bad) + '/' + n + (bad ? ' FAIL' : ' PASS')); process.exit(bad ? 1 : 0);
