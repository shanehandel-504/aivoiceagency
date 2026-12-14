#!/usr/bin/env node
/* Tiny test for assets/js/ava-analytics-2027.js. No jsdom: minimal window/document stubs run the file in a vm.
   Proves: referral classification for each engine, utm append on /book links, no-op under NOTRACK.
   Usage: node tools/ava-analytics-2027-test.js   (exit 1 on any failure) */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'ava-analytics-2027.js'), 'utf8');
let fails = 0;
function ok(c, m) { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; }

function link(href) {
  const a = { tagName: 'A', attrs: { href }, getAttribute(k) { return this.attrs[k]; }, setAttribute(k, v) { this.attrs[k] = String(v); },
    closest(sel) { return /a\[href|a\b/.test(sel) ? this : null; } };
  return a;
}
function run(o) {
  const store = Object.assign({}, o.local), sess = Object.assign({}, o.session);
  const mk = (m) => ({ getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; } });
  const listeners = {}, links = (o.links || []).map(link), heads = [];
  const href = o.url || 'https://aivoiceagency.ai/';
  const u = new URL(href);
  const document = {
    readyState: 'complete', referrer: o.referrer || '', currentScript: null, head: { appendChild: (s) => heads.push(s) },
    createElement: (t) => ({ tagName: t.toUpperCase() }),
    querySelector: () => null, querySelectorAll: (s) => (/a\[href/.test(s) ? links : []),
    addEventListener: (t, f) => { (listeners[t] = listeners[t] || []).push(f); },
  };
  const window = {
    location: { href, hostname: u.hostname, search: u.search, origin: u.origin },
    navigator: { webdriver: !!o.webdriver }, addEventListener: (t, f) => { (listeners['w:' + t] = listeners['w:' + t] || []).push(f); },
  };
  if (o.test) window.__AVA_ANALYTICS_TEST__ = o.test;
  const ctx = { window, document, localStorage: mk(store), sessionStorage: mk(sess), URL, URLSearchParams, Date, console };
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx);
  return { window, links, sess, heads, listeners, events: (window.dataLayer || []).filter((x) => x[0] === 'event') };
}

/* 1 · classification, referrer and utm_source, every engine */
const CASES = [
  ['https://chatgpt.com/', 'chatgpt'], ['https://chat.openai.com/c/1', 'chatgpt'], ['https://claude.ai/chat/x', 'claude'],
  ['https://gemini.google.com/app', 'gemini'], ['https://www.perplexity.ai/search?q=a', 'perplexity'], ['https://grok.com/', 'grok'],
  ['https://x.ai/', 'grok'], ['https://copilot.microsoft.com/', 'copilot'], ['https://chat.deepseek.com/', 'deepseek'],
  ['https://deepseek.com/', 'deepseek'], ['https://www.google.com/', ''], ['https://notchatgpt.com/', ''],
];
for (const [ref, want] of CASES) {
  const r = run({ referrer: ref, test: { bot: false } });
  ok(r.window.AVA_ANALYTICS.engine() === want, `referrer ${ref} -> "${want}" (got "${r.window.AVA_ANALYTICS.engine()}")`);
}
for (const [src, want] of [['chatgpt.com', 'chatgpt'], ['claude.ai', 'claude'], ['perplexity', 'perplexity'], ['copilot.microsoft.com', 'copilot'], ['newsletter', '']]) {
  const r = run({ url: 'https://ai100x.ai/?utm_source=' + encodeURIComponent(src), test: { bot: false } });
  ok(r.window.AVA_ANALYTICS.engine() === want, `utm_source=${src} -> "${want}"`);
}
{
  const r = run({ referrer: 'https://claude.ai/', test: { bot: false } });
  ok(r.sess.ava_ai_ref === 'claude', 'engine kept in sessionStorage');
  ok(r.events.some((e) => e[1] === 'ai_referral' && e[2].engine === 'claude' && e[2].send_to === 'G-ZJZD091SMC'), 'ai_referral event sent to G-ZJZD091SMC');
  const r2 = run({ url: 'https://aichauffeur.ai/book/', session: { ava_ai_ref: 'claude' }, test: { bot: false } });
  ok(r2.window.AVA_ANALYTICS.engine() === 'claude', 'engine restored from session on a later page');
}

/* 2 · utm append on /book links, existing params kept, other links untouched */
{
  const r = run({ referrer: 'https://chatgpt.com/', test: { bot: false }, links: [
    '/book?brand=ava', 'https://aivoiceagency.ai/book?brand=ai100x', 'https://aichauffeur.ai/book/',
    '/book?utm_source=newsletter&utm_term=whale-2-4', '/booked', '/book/thanks/', 'https://example.com/book', '/pricing'] });
  const h = r.links.map((a) => a.attrs.href);
  ok(h[0] === '/book?brand=ava&utm_source=chatgpt&utm_medium=ai_referral&ai_referral_engine=chatgpt', 'relative /book?brand=ava tagged, stays relative: ' + h[0]);
  ok(h[1] === 'https://aivoiceagency.ai/book?brand=ai100x&utm_source=chatgpt&utm_medium=ai_referral&ai_referral_engine=chatgpt', 'cross-host /book?brand=ai100x tagged');
  ok(h[2] === 'https://aichauffeur.ai/book/?utm_source=chatgpt&utm_medium=ai_referral&ai_referral_engine=chatgpt', 'aichauffeur.ai /book/ tagged');
  ok(h[3] === '/book?utm_source=newsletter&utm_term=whale-2-4&ai_referral_engine=chatgpt', 'existing utm_source/campaign kept (only ai_referral_engine added)');
  ok(h[4] === '/booked' && h[5] === '/book/thanks/' && h[6] === 'https://example.com/book' && h[7] === '/pricing', 'non-booking links untouched');
  /* whale click + tel click + ava:track */
  const click = (a) => r.listeners.click.forEach((f) => f({ target: a }));
  click(r.links[3]);
  ok(r.window.dataLayer.some((e) => e[0] === 'event' && e[1] === 'book_whale_tier_click' && e[2].tier === 'whale-2-4'), 'book_whale_tier_click on a whale /book link');
  click(link('tel:+14142408930'));
  ok(r.window.dataLayer.some((e) => e[0] === 'event' && e[1] === 'call_live_tap'), 'call_live_tap on tel:');
  r.listeners['w:ava:track'][0]({ detail: { event: 'google_map_3d_twist', mode: 'tilt', obj: { x: 1 } } });
  const t = r.window.dataLayer.find((e) => e[1] === 'google_map_3d_twist');
  ok(t && t[2].mode === 'tilt' && !('obj' in t[2]) && t[2].ai_referral_engine === 'chatgpt', 'ava:track forwarded with flat fields + engine');
}
{
  const r = run({ test: { bot: false }, links: ['/book?brand=ava'] });
  ok(r.links[0].attrs.href === '/book?brand=ava', 'no engine -> /book link unchanged');
}

/* 3 · no-op under NOTRACK */
for (const [name, o] of [
  ['localhost host', { url: 'http://localhost:8000/', referrer: 'https://chatgpt.com/' }],
  ['webdriver', { referrer: 'https://chatgpt.com/', webdriver: true }],
  ['ava_internal', { referrer: 'https://chatgpt.com/', local: { ava_internal: '1' } }],
  ['aic_internal', { url: 'https://aichauffeur.ai/', referrer: 'https://chatgpt.com/', local: { aic_internal: '1' } }],
  ['?notrack=1', { url: 'https://aivoiceagency.ai/?notrack=1', referrer: 'https://chatgpt.com/' }],
]) {
  const r = run(Object.assign({ links: ['/book?brand=ava'] }, o));
  ok(!r.window.AVA_ANALYTICS && !r.window.dataLayer && !r.window.gtag && r.links[0].attrs.href === '/book?brand=ava' && !r.heads.length && !r.sess.ava_ai_ref,
    'NOTRACK (' + name + '): no gtag, no dataLayer, no script, no link change, no storage');
}

/* 4 · spine already configured GA4 -> no second config / page_view */
{
  const r = run({ referrer: 'https://chatgpt.com/', test: { bot: false, noload: true } });
  ok(r.window.dataLayer.filter((e) => e[0] === 'config').length === 1 && !r.heads.length, 'own config once, noload hook skips gtag.js');
}

console.log(fails ? `\n${fails} FAILED` : '\nALL PASS');
process.exit(fails ? 1 : 0);
