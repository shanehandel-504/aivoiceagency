#!/usr/bin/env node
// verify-all-forms-3sites.mjs · Dec 14 2026 · one automated pass over every form, phone box, consent box,
// starter pill, pain checkbox and Ask box on aivoiceagency.ai, ai100x.ai and aichauffeur.ai.
// Shane tests zero forms by hand: this does it.
//
// SAFE BY DESIGN: it serves the three checkouts locally and intercepts EVERY network call that leaves the
// page (/api/ask, /api/callback, n8n webhooks, maps, analytics). Nothing real is called, texted or booked.
// The Call Me Now server handler (api/callback.js) is also run in-process with a mock hand-off (dry run).
//
// Run from the aivoiceagency repo root:
//   node tools/verify-all-forms-3sites.mjs [path-to-aichauffeur]      (default ../aichauffeur)
// Exit code 0 = 100% green. Report: reports/2026-12-14-forms-3sites.json
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AIC = path.resolve(process.argv[2] || path.join(ROOT, '..', 'aichauffeur'));
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = await import('playwright')); }

const results = [];
const ok = (site, name, pass, info = '') => { results.push({ site, name, pass: !!pass, info: String(info).slice(0, 300) }); };

// ---------- 1. server handler dry run (no network) ----------
{
  const cb = require(path.join(ROOT, 'api', 'callback.js'));
  for (const v of ['4808009511', '14808009511', '+1 480 800 9511', '(480) 800-9511', '1-480-800-9511', '+1 (480) 800-9511'])
    ok('api', 'clean ' + JSON.stringify(v), cb.clean(v) && cb.clean(v).e164 === '+14808009511');
  for (const v of ['480800951', '0808009511', '148080095111', '', 'abc'])
    ok('api', 'reject ' + JSON.stringify(v), cb.clean(v) === null);
  const run = async (body, env) => {
    const prev = process.env.CALLBACK_WEBHOOK_URL;
    if (env) process.env.CALLBACK_WEBHOOK_URL = env; else delete process.env.CALLBACK_WEBHOOK_URL;
    let sent = null; cb._fetch = async (u, o) => { sent = { u, body: JSON.parse(o.body) }; return { ok: true }; };
    const res = { h: {}, statusCode: 0, setHeader(k, v) { this.h[k] = v; }, end(b) { this.body = b; } };
    await cb({ method: 'POST', headers: { origin: 'https://aichauffeur.ai', 'x-forwarded-for': 'test-' + Math.random() }, body }, res);
    if (prev) process.env.CALLBACK_WEBHOOK_URL = prev; else delete process.env.CALLBACK_WEBHOOK_URL;
    cb._fetch = null;
    return { code: res.statusCode, j: JSON.parse(res.body), sent, cors: res.h['Access-Control-Allow-Origin'] };
  };
  let r = await run({ phone: '14808009511', consent: true, brand: 'aic' }, null);
  ok('api', 'no webhook -> ring mode with AIC line', r.code === 200 && r.j.mode === 'ring' && r.j.tel === '+14147750019' && r.j.phone === '(480) 800-9511', JSON.stringify(r.j));
  ok('api', 'CORS header for aichauffeur.ai', r.cors === 'https://aichauffeur.ai');
  r = await run({ phone: '14808009511', consent: true, brand: 'ava' }, 'https://example.invalid/mock');
  ok('api', 'webhook set -> queued, E.164 handed off (mock)', r.j.mode === 'queued' && r.sent && r.sent.body.phone === '+14808009511' && r.j.tel === '+14142408930', JSON.stringify(r.j));
  r = await run({ phone: '14808009511', consent: false, brand: 'ava' }, null);
  ok('api', 'no consent -> 400 with plain message', r.code === 400 && /Tick the box/.test(r.j.msg));
  r = await run({ phone: '555', consent: true, brand: 'ai100x' }, null);
  ok('api', 'bad number -> 400 with plain message', r.code === 400 && /10-digit/.test(r.j.msg));
}

// ---------- 2. static servers ----------
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.ico': 'image/x-icon', '.txt': 'text/plain', '.xml': 'application/xml' };
function serve(dir) {
  return new Promise(res => {
    const s = http.createServer((req, rsp) => {
      let p = decodeURIComponent(req.url.split('?')[0]);
      const cands = [path.join(dir, p), path.join(dir, p, 'index.html'), path.join(dir, p + '.html')];
      const f = cands.find(c => c.startsWith(dir) && fs.existsSync(c) && fs.statSync(c).isFile());
      if (!f) { rsp.statusCode = 404; return rsp.end('nf'); }
      rsp.setHeader('Content-Type', TYPES[path.extname(f)] || 'application/octet-stream');
      fs.createReadStream(f).pipe(rsp);
    }).listen(0, '127.0.0.1', () => res({ s, base: 'http://127.0.0.1:' + s.address().port }));
  });
}
const SITES = {
  ava: await serve(ROOT),
  ai100x: await serve(path.join(ROOT, 'ai100x')),
  aic: await serve(AIC)
};
const pagesOf = (dir, extra) => {
  const out = new Set(['/', '/book/', '/pricing/']);
  for (const sub of ['tools', 'for', 'proposal']) {
    const d = path.join(dir, sub);
    if (!fs.existsSync(d)) continue;
    for (const n of fs.readdirSync(d)) if (fs.existsSync(path.join(d, n, 'index.html'))) out.add('/' + sub + '/' + n + '/');
  }
  (extra || []).forEach(x => out.add(x));
  return [...out].filter(p => fs.existsSync(path.join(dir, p, 'index.html')) || p === '/');
};
const LIST = { ava: pagesOf(ROOT), ai100x: pagesOf(path.join(ROOT, 'ai100x'), ['/next/']), aic: pagesOf(AIC) };

// ---------- 3. browser ----------
const browser = await chromium.launch();
const calls = [];
async function newPage(site, vw) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vw < 800 ? 844 : 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|favicon|404/.test(m.text())) errs.push(m.text()); });
  await page.route('**/*', route => {
    const u = route.request().url();
    if (u.startsWith(SITES[site].base)) {
      if (/\/api\//.test(u)) return mockApi(route, u, site);
      return route.continue();
    }
    if (/\/api\/(ask|callback)/.test(u)) return mockApi(route, u, site);
    return route.fulfill({ status: 204, body: '' }); // every outside host is blocked: no real calls, no analytics hits
  });
  return { ctx, page, errs };
}
function mockApi(route, u, site) {
  const req = route.request();
  let body = {}; try { body = JSON.parse(req.postData() || '{}'); } catch (e) {}
  if (/\/api\/callback/.test(u)) {
    calls.push({ site, body });
    const tel = site === 'aic' ? '+14147750019' : '+14142408930';
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, mode: 'ring', phone: '(480) 800-9511', tel, msg: 'Thanks. The fastest way to hear it: tap below and it picks up on the first ring.' }) });
  }
  if (/\/api\/ask/.test(u)) {
    const BRAIN = require(path.join(ROOT, 'api', '_ask', 'brain.js'));
    const m = BRAIN.match(String(body.q || ''), body.brand || site);
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(m.pair ? { ok: true, mode: 'brain', reply: m.pair.a, id: m.pair.id } : { ok: true, mode: 'fallback', reply: 'Call us.' }) });
  }
  return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
}

async function layout(page) {
  return page.evaluate(() => {
    const sw = document.documentElement.scrollWidth, cw = document.documentElement.clientWidth;
    const clipped = [...document.querySelectorAll('.eb-pills .chip, .ebx-pills button')].filter(b => b.scrollWidth > b.clientWidth + 1 || b.getBoundingClientRect().right > cw + 0.5).map(b => b.textContent.trim());
    return { over: sw - cw, clipped };
  });
}

// 3a. every page in the list, at 360 / 390 / 1440: loads, no sideways scroll, no console errors, every form labelled
for (const site of Object.keys(SITES)) {
  for (const p of LIST[site]) {
    for (const vw of [360, 390, 1440]) {
      const { ctx, page, errs } = await newPage(site, vw);
      const r = await page.goto(SITES[site].base + p, { waitUntil: 'load', timeout: 30000 }).catch(e => null);
      await page.waitForTimeout(400);
      const L = await layout(page);
      const forms = await page.evaluate(() => [...document.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]), textarea, select')]
        .filter(el => el.offsetParent !== null)
        .filter(el => !(el.labels && el.labels.length) && !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby')).map(el => el.id || el.name || el.tagName));
      ok(site, `${p} @${vw} loads`, r && r.status() === 200, r && r.status());
      ok(site, `${p} @${vw} no sideways scroll`, L.over <= 0, L.over + 'px');
      ok(site, `${p} @${vw} no console errors`, !errs.length, errs.join(' | '));
      ok(site, `${p} @${vw} every visible field has a label`, !forms.length, forms.join(','));
      if (p === '/') ok(site, `${p} @${vw} starter pills not clipped`, !L.clipped.length, L.clipped.join(','));
      await ctx.close();
    }
  }
}

// 3b. the three Ask boxes: pills, pains, 1-tap Ask, Call Me Now with every phone format
const FORMATS = ['4808009511', '14808009511', '+1 480 800 9511', '(480) 800-9511'];
async function homeFlows(site) {
  const { ctx, page, errs } = await newPage(site, 390);
  await page.goto(SITES[site].base + '/', { waitUntil: 'load' });
  const isAic = site === 'aic';
  const pillSel = isAic ? '.ebx-pills button' : '.eb-pills [data-ask]';
  const ansSel = isAic ? '.ebx-ans' : '#eb-ans';
  const n = await page.locator(pillSel).count();
  const seen = new Set();
  for (let i = 0; i < n; i++) {
    const b = page.locator(pillSel).nth(i), label = (await b.textContent()).trim();
    await b.click(); await page.waitForTimeout(1200);
    const text = (await page.locator(ansSel).first().innerText()).trim();
    const first = text.slice(0, 160);
    ok(site, `pill "${label}" answers with no company name typed`, text.length > 80 && !/type your (company|business) name|what(’s|'s| is) your (company|business) name/i.test(text), first);
    ok(site, `pill "${label}" gives its own answer`, !seen.has(first), first); seen.add(first);
  }
  // pain checkboxes
  const pains = page.locator(isAic ? '.ebx-pain label' : 'label.pain');
  const pc = await pains.count();
  for (let i = 0; i < pc; i++) {
    await pains.nth(i).click(); await page.waitForTimeout(900);
  }
  const cards = await page.locator(isAic ? '.ebx-ans h2, .ebx-ans li, .ebx-ans p' : '#eb-ans .acard').count();
  ok(site, `ticking ${pc} pain boxes adds answers`, pc > 0 && cards > 0, cards + ' answer blocks');
  // 1-tap Ask on an empty box
  const input = page.locator(isAic ? '#ask-in' : '#askq');
  await input.fill('');
  await page.locator(isAic ? '.ebx-send' : '.eb-ask').click(); await page.waitForTimeout(1500);
  ok(site, 'Ask with an empty box runs the shown question', (await input.inputValue()).length > 5);
  // the three brain fixes, typed
  if (site !== 'ai100x') {
    const qs = isAic
      ? [['I run a 15-car limo company. How do after-hours quotes work?', /rate sheet/i], ['Does it work with Book Rides Online?', /Book Rides Online/], ['What is the $250 Pro AI Setup Consultation and how do I book it?', /book/i]]
      : [['What is the $250 Pro AI Setup Consultation and how do I start it?', /aivoiceagency\.ai\/book/], ['Can it check the weather when callers ring in?', /weather/i]];
    for (const [q, re] of qs) {
      await input.fill(q); await page.locator(isAic ? '.ebx-send' : '.eb-ask').click(); await page.waitForTimeout(4000);
      const t = await page.locator(ansSel).first().innerText();
      ok(site, `typed: ${q}`, re.test(t), t.slice(0, 160));
    }
  }
  // Call Me Now: every format, consent first, live state, tel button with the right line
  const open = page.locator(isAic ? '[data-cb-open]' : '[data-callback]');
  if (await page.locator(isAic ? '.ebx-cb' : '#eb-cb').first().isHidden()) await open.click();
  const tel = page.locator(isAic ? '#cb-tel' : '#eb-tel'), consent = page.locator(isAic ? '#cb-ok' : '#eb-consent');
  const go = page.locator(isAic ? '[data-cb-go]' : '#eb-cb-go'), note = page.locator(isAic ? '.ebx-cbmsg' : '#eb-cb-note');
  const ring = page.locator(isAic ? '.ebx-ringcall' : '.eb-ring');
  await tel.fill('4808009511');
  if (!isAic) { await go.click({ force: true }); ok(site, 'Call Me Now without consent says tick the box', /Tick the box/.test(await note.innerText())); }
  await page.locator(isAic ? 'label.ebx-consent' : 'label.consent').click();
  for (const f of FORMATS) {
    calls.length = 0;
    await tel.fill(f); await page.waitForTimeout(100);
    await go.click({ force: true }); await page.waitForTimeout(800);
    const msg = await note.innerText(), sent = calls[0] && calls[0].body;
    ok(site, `Call Me Now fires for ${f}`, sent && /^\d{10}$/.test(sent.phone) && sent.phone === '4808009511' && sent.consent === true, JSON.stringify(sent));
    ok(site, `Call Me Now shows a clear result for ${f}`, msg.length > 20 && await ring.isVisible(), msg);
    const href = await ring.getAttribute('href');
    ok(site, `ring button dials the ${isAic ? 'AI Chauffeur' : 'AVA'} line`, href === (isAic ? 'tel:+14147750019' : 'tel:+14142408930'), href);
  }
  await tel.fill('480800951'); await page.waitForTimeout(100);
  const disabled = isAic ? await go.isDisabled() : (await go.getAttribute('aria-disabled')) === 'true';
  ok(site, 'Call Me Now stays off for a 9-digit number', disabled);
  ok(site, 'home flows: no console errors', !errs.length, errs.join(' | '));
  // video pill below the frame (AVA and AI100X homes)
  if (!isAic) {
    for (const vw of [360, 390, 1440]) {
      await page.setViewportSize({ width: vw, height: 900 });
      const v = await page.evaluate(() => {
        const fig = document.querySelector('[data-xv] figure'), b = document.querySelector('[data-xv-live]');
        if (!fig || !b) return null;
        const a = fig.getBoundingClientRect(), c = b.getBoundingClientRect();
        return { below: c.top >= a.bottom - 0.5, h: c.height };
      });
      ok(site, `@${vw} video sound pill sits below the video (0% overlay)`, v && v.below && v.h >= 44, JSON.stringify(v));
    }
  }
  await ctx.close();
}
for (const s of ['ava', 'ai100x', 'aic']) await homeFlows(s);

await browser.close();
Object.values(SITES).forEach(x => x.s.close());
const fails = results.filter(r => !r.pass);
fs.mkdirSync(path.join(ROOT, 'reports'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'reports', '2026-12-14-forms-3sites.json'), JSON.stringify({ total: results.length, failed: fails.length, results }, null, 1));
console.log(`checks: ${results.length} · passed: ${results.length - fails.length} · failed: ${fails.length}`);
fails.slice(0, 80).forEach(f => console.log('FAIL', f.site, '|', f.name, '|', f.info));
process.exit(fails.length ? 1 : 0);
