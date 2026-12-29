// wave-a-gate.mjs · Dec 23 2026 · browser check for the Tap to Call heroes, /book, Ask box, Ask Box demo page and overview PDFs.
// Runs on the Left PC (C:\AI-HQ\left-runner). It never places a call: every POST is stopped inside the browser and the microphone is refused.
// The WebKit test build never fires "load" on a page with an audio player, and then freezes (the pages live before Dec 23 do the
// same). Phone sizes therefore open each page with the sound files left out. The computer size plays the page exactly as served.
//   node wave-a-gate.mjs <outDir>      env VIEW=wk390|wk360|ch1440   BASE_A / BASE_C / BASE_X point a dry run at local copies
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); const { chromium, webkit } = require('playwright');
const out = process.argv[2] || 'out/wave-a'; fs.mkdirSync(out, { recursive: true });
const A = process.env.BASE_A || 'https://aivoiceagency.ai', C = process.env.BASE_C || 'https://aichauffeur.ai', X = process.env.BASE_X || 'https://ai100x.ai';
const LOCAL = !!process.env.BASE_A, V = process.env.VIEW || 'wk390';
const [eng, w, h] = { wk390: [webkit, 390, 844], wk360: [webkit, 360, 800], ch1440: [chromium, 1440, 900] }[V];
const H1 = { ava: /Your Best Front-Desk Rep\.\s*Trained on Everything\s*About Your Business\./, aic: /A 24\/7 Reservations Rep\s*Trained on Your Exact\s*Fleet, Rates, and Rules\./ };
const P = [['ava-home', A + '/', 'hero', 'ava'], ['ai100x-home', X + '/', 'hero', 'ava'], ['aic-home', C + '/', 'hero', 'aic'], ['ava-live', A + '/live', 'hero'], ['ava-book', A + '/book', 'book'], ['ai100x-book', X + '/book/', 'book'],
  ['aic-book', C + '/book/', 'book'], ['shane', A + '/shane', ''], ['tanya', A + '/tanya', ''], ['ask-bubble', A + '/preview-ask-bubble/', 'bubble', 'ava'],
  ['ava-clean', A + '/preview-clean/', 'hero'], ['ai100x-clean', X + '/preview-clean/', 'hero'], ['aic-clean', C + '/preview-clean/', 'hero']];
const lines = []; let fail = 0; const ok = (n, c, x) => { if (!c) fail++; lines.push((c ? 'PASS ' : 'FAIL ') + V + ' ' + n + (x ? '  ' + x : '')); };
const b = await eng.launch();
async function one([n, url, kind, ask]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 800, timezoneId: 'America/Chicago' }); const p = await c.newPage(); const errs = []; let calls = 0;
  p.on('pageerror', e => errs.push(String(e).slice(0, 140)));
  p.on('console', m => { const s = (m.location() || {}).url || ''; if (m.type() === 'error' && !/\[Report Only\]|ERR_FAILED|access control|blocked by|Failed to load resource.*(webcall|net::)/i.test(m.text()) && (!s || [A, C, X, 'https://aivoiceagency.ai'].some(d => s.startsWith(d)))) errs.push(m.text().slice(0, 140) + ' ' + s.slice(0, 90)); });
  await p.route('**/*', r => { const q = r.request(); if (/create-web-call/.test(q.url()) && q.method() === 'POST') calls++; return q.method() === 'POST' ? r.abort() : r.continue(); });
  if (w < 800) await p.route(u => [A, C, X].some(o => u.href.startsWith(o + '/')) && !/\.\w{2,5}$/.test(u.pathname), async r => { if (r.request().resourceType() !== 'document') return r.fallback(); const x = await r.fetch(); return r.fulfill({ response: x, body: (await x.text()).replace(/<source\b[^>]*>/g, '').replace(/(<(?:audio|video)\b[^>]*?)\ssrc="[^"]*"/g, '$1') }); });
  try {
    const r = await p.goto(url + (url.includes('?') ? '&' : '?') + 'notrack=1', { waitUntil: w < 800 ? 'domcontentloaded' : 'load', timeout: 45000 }); ok(n + ' HTTP 200', r.status() === 200, String(r.status()));
    await p.waitForTimeout(2500); await p.screenshot({ path: path.join(out, `${n}-${V}.png`) });
    const d = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, out: [...document.querySelectorAll('a[href]')].filter(a => /leadconnector|msgsndr|gohighlevel|widget\/booking/i.test(a.href)).length, five: /in 5 seconds/i.test((document.querySelector('.hero') || document.body).innerText), txt: document.body.innerText }));
    ok(n + ' 0 sideways scroll', d.over <= 0, d.over + 'px'); ok(n + ' 0 outside calendar links', d.out === 0); ok(n + ' 0 "meet with the founder"', !/meet with the founder/i.test(d.txt));
    if (kind === 'hero') {
      ok(n + ' no "in 5 seconds" in the hero', !d.five); ok(n + ' no phone box in the hero', await p.locator('.hero input[type=tel], #top input[type=tel], .hero input[type=checkbox]').count() === 0);
      const t = p.locator('[data-tt]').first(); const txt = (await t.innerText()).replace(/\s+/g, ' ');
      ok(n + ' three actions and the proof line', /Tap to Call Our Live Line/.test(txt) && /Talk Live Right Here/.test(txt) && /Book Your Discovery Call/.test(txt) && /Picksuponthefirstring·Askarealquestionortesthowitbooks/.test(txt.replace(/\s/g, '')));
      if (w < 800) ok(n + ' phone tap is a real call link', /^tel:\+1414\d{7}$/.test(await t.locator('[data-tt-call]').first().getAttribute('href') || ''));
      else { await t.getByRole('button', { name: 'Tap to Call Our Live Line' }).click(); await p.waitForTimeout(400); const q = p.locator('dialog.tt-card[open]'), own = await p.locator('script[src*="/desktop-call.js"]').count() > 0;   /* Dec 28 2026: a page with desktop-call.js talks right in the button, the older previews still open the card */
        ok(n + (own ? ' computer click starts the talk in the button' : ' computer click opens the number and QR card'), own ? await p.locator('.dc-note').count() > 0 : await q.count() === 1 && await q.locator('svg').count() > 0); await p.screenshot({ path: path.join(out, `${n}-card-${V}.png`) }); await p.keyboard.press('Escape'); await p.waitForTimeout(200); ok(n + ' Esc closes it', await q.count() === 0); }
      await t.locator('[data-tt-talk]').click(); const up = await p.waitForSelector('dialog.tt-card[open]', { timeout: 20000 }).then(() => true, () => false); ok(n + ' mic refused: Talk Live falls back to the call card', up, calls + ' call request(s) stopped');
      if (up) await p.keyboard.press('Escape');
    }
    if (kind === 'book') {
      const st = await p.waitForFunction(() => document.querySelector('[data-cal-shell]').getAttribute('data-cal-state') === 'ready', null, { timeout: 30000 }).then(() => true, () => false); ok(n + ' calendar loads', st);
      const go = p.locator('[data-bk-full]').first(); await go.scrollIntoViewIfNeeded(); const u = p.url(); await go.click(); await p.waitForTimeout(700);
      const bx = await p.evaluate(() => { const s = document.querySelector('.cal-card').getBoundingClientRect(), f = document.querySelector('iframe[id$=_booking]').getBoundingClientRect(); return [document.documentElement.classList.contains('cal-full'), Math.round(s.width), Math.round(s.height), innerWidth, innerHeight, Math.round(f.width)]; });
      ok(n + ' full screen fills the screen on our own page', bx[0] && Math.abs(bx[1] - bx[3]) <= 1 && Math.abs(bx[2] - bx[4]) <= 1 && p.url() === u, bx.join(' ')); await p.screenshot({ path: path.join(out, `${n}-full-${V}.png`) });
      await p.locator('.cal-x').click(); await p.waitForTimeout(200); ok(n + ' Close returns to the page', !(await p.evaluate(() => document.documentElement.classList.contains('cal-full'))));
    }
    if (kind === 'bubble') {
      const up = () => p.evaluate(() => document.querySelector('[data-dock]').classList.contains('up')); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(300); ok(n + ' first screen has no floating button', !(await up()));
      for (let i = 0; i < 3; i++) await p.locator('[data-next]').click(); await p.evaluate(() => { document.querySelector('#walk').scrollIntoView(); scrollBy(0, 30); }); await p.waitForTimeout(500);
      ok(n + ' Ask pill shows mid-page', await up()); ok(n + ' ticket and Live Transfer show', /Live Dispatch Ticket[\s\S]*Live Transfer With a 10-Second Heads-Up/.test(await p.locator('#walk').innerText())); await p.screenshot({ path: path.join(out, `${n}-walk-${V}.png`) });
      await p.locator('[data-dock]').click(); await p.waitForTimeout(1500); ok(n + ' pill opens the Ask box and tucks away', !(await up()) && await p.evaluate(() => document.activeElement.classList.contains('fc-in')));
      ok(n + ' noindex', /noindex/.test(await p.locator('meta[name=robots]').getAttribute('content')) && (LOCAL || /noindex, nofollow, noarchive/.test(r.headers()['x-robots-tag'] || '')));
    }
    if (ask) {
      await p.locator('#ask-band').scrollIntoViewIfNeeded(); await p.waitForSelector('#ask-band .fc-in', { timeout: 15000 }); ok(n + ' Ask box headline', H1[ask].test((await p.locator('#ask-band .fb-h').innerText())));
      const say = async q => { await p.fill('#ask-band .fc-in', q); await p.click('#ask-band .fc-ask'); await p.waitForTimeout(3500); return (await p.locator('#ask-band .fc-live').innerText()).replace(/\s+/g, ' '); };
      ok(n + ' "real person" answer', /You're chatting with our automated assistant trained on our business/.test(await say('Am I talking to a real person?'))); await p.locator('#ask-band').screenshot({ path: path.join(out, `${n}-ask-${V}.png`) });
      if (ask === 'aic') ok(n + ' software answer', /captured cleanly and formatted for the reservation and dispatch software/.test(await say('Does it connect to my reservation software?')));
    }
    ok(n + ' 0 console or page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
  } catch (e) { ok(n + ' ran to the end', false, String(e).slice(0, 220)); }
  await c.close();
}
const q = P.slice(); await Promise.all([0, 1, 2].map(async () => { while (q.length) await one(q.shift()); })); await b.close();
for (const [n, u] of [['ava pdf', A + '/ava-one-page-overview.pdf'], ['ai100x pdf', X + '/ai100x-one-page-overview.pdf'], ['aic pdf', C + '/ai-chauffeur-one-page-overview.pdf']]) {
  const r = await fetch(u); const t = Buffer.from(await r.arrayBuffer()).toString('latin1'); ok(n, r.status === 200 && t.startsWith('%PDF') && (t.match(/\/Type\s*\/Page\b(?!s)/g) || []).length === 1 && (LOCAL || (/application\/pdf/.test(r.headers.get('content-type')) && /noindex/.test(r.headers.get('x-robots-tag') || ''))), r.status + ' ' + r.headers.get('content-type') + ' ' + r.headers.get('x-robots-tag'));
}
const tail = `== WAVE A ${V}: ${lines.length - fail} of ${lines.length} checks pass, ${fail} fail ==`; lines.push(tail); fs.writeFileSync(path.join(out, `gate-${V}.txt`), lines.join('\n') + '\n'); console.log(lines.filter(l => !l.startsWith('PASS')).join('\n')); process.exit(fail ? 1 : 0);
