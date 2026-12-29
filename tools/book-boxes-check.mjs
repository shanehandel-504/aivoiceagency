#!/usr/bin/env node
// book-boxes-check.mjs · Dec 28 2026 · the boxes above the calendar on /book, all three sites.
// Proves the look (three kinds of control, one kind of pick), the taps, the keyboard and that every answer still rides into the
// calendar's address. It opens a day and a time but never fills the form, and every booking POST is stopped in the browser. $0.
//   node tools/book-boxes-check.mjs <outDir>
//   env BASE_A / BASE_C / BASE_X point it at local copies (site root, aichauffeur root, ai100x folder). VIEWS=390,360,320,768,1440
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || 'out/book-boxes'; fs.mkdirSync(out, { recursive: true });
const S = { ava: [(process.env.BASE_A || 'https://aivoiceagency.ai') + '/book', 'rgb(196, 28, 28)', '#C41C1CFF', 'ava'],
  aic: [(process.env.BASE_C || 'https://aichauffeur.ai') + '/book/', 'rgb(201, 147, 59)', '#7D5818FF', 'aic'],
  ai100x: [(process.env.BASE_X || 'https://ai100x.ai') + '/book/', 'rgb(0, 82, 255)', '#0052FFFF', 'ai100x'] };
const views = (process.env.VIEWS || '390,360,320,768,1440').split(',').map(Number);
const lines = []; let fail = 0;
const ok = (n, c, x = '') => { if (!c) fail++; lines.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' ? '  ' + x : '')); };
async function run(b, site, w) {
  const [url, hue, cal, brand] = S[site], n = `${site} ${w} `, touch = w < 1000;
  const c = await b.newContext({ viewport: { width: w, height: w < 700 ? 844 : 900 }, hasTouch: touch, isMobile: w < 700, timezoneId: 'America/Chicago', deviceScaleFactor: 1 });
  const p = await c.newPage(), errs = [];
  p.on('pageerror', e => errs.push(String(e).slice(0, 160)));
  await p.route('**/*', r => { const q = r.request(), u = q.url();
    if (/tracking\.js|visit-pulse|googletagmanager|facebook\.|_vercel\/insights/.test(u)) return r.abort();
    return q.method() === 'POST' && /appointment|submit|contacts|\/api\//i.test(u) ? r.abort() : r.continue(); });
  try {
    await p.goto(url + '?notrack=1', { waitUntil: 'load', timeout: 45000 });
    const src = () => p.evaluate(() => new URL(document.querySelector('iframe[id$=_booking]').src).searchParams.toString()).then(s => new URLSearchParams(s));
    await p.waitForFunction(() => document.querySelector('iframe[id$=_booking]').src, null, { timeout: 15000 });
    const q0 = await src(); ok(n + 'calendar wears the brand color', q0.get('primaryColor') === cal && q0.get('brand') === brand, q0.get('primaryColor'));
    const L = await p.evaluate(() => { const r = s => [...document.querySelectorAll(s)].map(e => { const b = e.getBoundingClientRect(), g = getComputedStyle(e); return { w: b.width, h: b.height, rad: g.borderRadius, bg: g.backgroundColor, cut: e.scrollWidth > e.clientWidth + 1, out: b.left < 0 || b.right > innerWidth + .5 }; });
      return { key: r('.scale-opt span'), tag: r('.found-opt'), box: r('#book-site'), exp: r('[data-bk-full]'), over: document.documentElement.scrollWidth - innerWidth, words: [...document.querySelectorAll('.scale-opt span')].map(e => e.textContent).join('|') }; });
    ok(n + '0 sideways scroll', L.over <= 0, L.over); ok(n + 'words unchanged', L.words === '1 Location|2–4 Locations|5+ Locations / Fleet', L.words);
    const all = [...L.key, ...L.tag, ...L.box, ...L.exp]; ok(n + '11 controls, 48px or taller, none cut off', all.length === 11 && all.every(e => e.h >= 48 && !e.cut && !e.out), Math.min(...all.map(e => e.h)));
    const num = await p.evaluate(() => [...document.querySelectorAll('.scale-opt span')].map(s => { const b = s.querySelector('b'), r = document.createRange(); r.selectNodeContents(b); const k = r.getClientRects(), c = s.getBoundingClientRect(), g = getComputedStyle(s);
      return k.length === 1 && k[0].right <= c.right - parseFloat(g.paddingRight) - parseFloat(getComputedStyle(s, '::after').width) - 1; }));
    ok(n + 'each count sits on one line, clear of its ring', num.length === 3 && num.every(Boolean), num.join(' '));
    ok(n + 'three shapes', L.key[0].rad !== L.tag[0].rad && L.key[0].bg !== L.tag[0].bg && L.key[0].h > L.box[0].h, `${L.key[0].rad} ${L.tag[0].rad}`);
    await p.locator('.pre-cal').screenshot({ path: path.join(out, `${site}-${w}-rest.png`) });
    // answers ride into the calendar's address
    const tap = s => touch ? p.tap(s) : p.click(s);
    await tap('.scale-opt:nth-child(2)'); let q = await src(); ok(n + 'size rides along', q.get('utm_term') === 'whale-2-4', q.get('utm_term')); ok(n + 'several-locations line shows', await p.isVisible('[data-multi]'));
    await tap('.scale-opt:nth-child(1)'); q = await src(); ok(n + 'a new size replaces it', q.get('utm_term') === 'scale-1' && !(await p.isVisible('[data-multi]')), q.get('utm_term'));
    await tap('[data-found=maps]'); q = await src(); ok(n + 'how you found us rides along', q.get('ai_referral_engine') === 'self_reported:maps', q.get('ai_referral_engine'));
    await tap('#book-site'); await p.keyboard.type('smithplumbing.com'); await p.keyboard.press('Enter'); q = await src(); ok(n + 'website rides along', q.get('website') === 'https://smithplumbing.com', q.get('website'));
    ok(n + 'other calendar settings untouched', [...q0].every(([k, v]) => q.get(k) === v));
    if (!touch) await p.mouse.move(2, 2); await p.waitForTimeout(350);
    const pk = await p.evaluate(() => { const g = e => getComputedStyle(e).backgroundColor; return { on: g(document.querySelector('.scale-opt input:checked + span')), tag: g(document.querySelector('.found-opt[aria-pressed=true]')), n: document.querySelectorAll('.found-opt[aria-pressed=true]').length, off: [...document.querySelectorAll('.scale-opt input:not(:checked) + span,.found-opt[aria-pressed=false]')].map(g), saved: document.querySelector('[data-pre-saved]').classList.contains('is-on') }; });
    ok(n + 'a pick wears the brand color, nothing else does', pk.on === hue && pk.tag === hue && pk.n === 1 && !pk.off.includes(hue), pk.on); ok(n + 'saved line shows', pk.saved);
    await p.locator('.pre-cal').screenshot({ path: path.join(out, `${site}-${w}-picked.png`) });
    // the calendar itself: a day, a time, the form opens; nothing is sent
    await p.locator('.cal-frame').scrollIntoViewIfNeeded(); ok(n + 'calendar in after the picks', await p.waitForFunction(() => document.querySelector('[data-cal-shell]').getAttribute('data-cal-state') === 'ready', null, { timeout: 30000 }).then(() => true, () => false));
    if (w === 390 || w === 1440) {
      await p.waitForTimeout(2500); const fr = p.frames().find(f => /widget\/booking/.test(f.url())); const days = fr.locator('.vdpCell.selectable'); await days.nth(Math.min(1, await days.count() - 1)).click({ timeout: 8000 });
      const t = fr.locator('.widgets-time-slot').first(); await t.waitFor({ timeout: 10000 }); const line = await t.locator('span').first().evaluate(e => getComputedStyle(e).borderTopColor);
      const m = cal.slice(1, 7).match(/../g).map(x => parseInt(x, 16)).join(', '); ok(n + 'open times wear the brand color', line === `rgb(${m})`, line);
      await p.locator('.cal-frame').screenshot({ path: path.join(out, `${site}-${w}-calendar.png`) });
      await t.click(); await p.waitForTimeout(1200); const nx = fr.locator('button:visible', { hasText: /select|next|continue/i }).first(); if (await nx.count()) await nx.click().catch(() => {});
      ok(n + 'a tapped time opens the form', await fr.locator('input[name="email"],input[type=email]').first().waitFor({ timeout: 12000 }).then(() => true, () => false));
      await p.locator('.cal-frame').screenshot({ path: path.join(out, `${site}-${w}-form.png`) });
    }
    // full screen and back
    await p.locator('[data-bk-full]').scrollIntoViewIfNeeded(); await p.locator('.bk-fullrow').screenshot({ path: path.join(out, `${site}-${w}-expand.png`) });
    await p.locator('[data-bk-full]').click(); const f1 = await p.evaluate(() => document.documentElement.classList.contains('cal-full')); await p.screenshot({ path: path.join(out, `${site}-${w}-fullscreen.png`) }); await p.keyboard.press('Escape'); const f2 = await p.evaluate(() => document.documentElement.classList.contains('cal-full')); ok(n + 'full screen opens and closes', f1 && !f2);
    // a return visit keeps the size and the website
    await p.reload({ waitUntil: 'load' }); const kept = await p.evaluate(() => [document.querySelector('.scale-opt input:checked')?.value, document.querySelector('#book-site').value, getComputedStyle(document.querySelector('.scale-opt input:checked + span')).backgroundColor].join(' ')); ok(n + 'a return visit shows the same pick', kept === `one smithplumbing.com ${hue}`, kept);
    if (!touch) { await p.focus('.scale-opt input:checked'); await p.keyboard.press('ArrowRight'); const k = await p.evaluate(() => { const i = document.activeElement, g = getComputedStyle(i.nextElementSibling); return i.value + ' ' + g.outlineStyle + ' ' + g.outlineWidth; }); ok(n + 'arrow keys move the pick, ring shows', k === 'mid solid 3px', k);
      await p.keyboard.press('Tab'); ok(n + 'then the website', await p.evaluate(() => document.activeElement.id) === 'book-site'); await p.keyboard.press('Tab'); await p.keyboard.press('Space'); ok(n + 'then the tags, Space picks', await p.evaluate(() => document.activeElement.dataset.found + document.activeElement.getAttribute('aria-pressed')) === 'googletrue');
      await p.locator('.pre-cal').screenshot({ path: path.join(out, `${site}-${w}-keyboard.png`) });
      // Safari drops :focus-visible when an arrow key moves the pick, Chromium keeps it. So switch every :focus-visible rule off and look again.
      await p.evaluate(() => { const off = l => { for (const r of l) { if (r.selectorText && r.selectorText.includes(':focus-visible')) r.selectorText = r.selectorText.replaceAll(':focus-visible', ':not(*)'); if (r.cssRules) off(r.cssRules); } };
        for (const s of document.styleSheets) { let l = null; try { l = s.cssRules; } catch (e) {} if (l) off(l); } });
      const ring = () => p.evaluate(() => { const i = document.querySelector('.scale-opt input:checked'), g = getComputedStyle(i.nextElementSibling); return i.value + ' ' + g.outlineStyle + ' ' + g.outlineWidth; });
      await p.focus('.scale-opt input:checked'); await p.keyboard.press('ArrowRight'); const s1 = await ring(); ok(n + 'the ring still shows the way Safari sees it', s1 === 'big solid 3px', s1);
      await p.click('.scale-opt:nth-child(1)'); const s2 = await ring(); ok(n + 'a mouse click shows no ring', /^one none/.test(s2), s2); }
    ok(n + '0 page errors', !errs.length, errs[0] || '');
  } catch (e) { ok(n + 'ran to the end', false, String(e).slice(0, 220)); }
  await c.close();
}
const b = await chromium.launch(), jobs = Object.keys(S).flatMap(s => views.map(w => [s, w])); 
await Promise.all([0, 1, 2, 3, 4].map(async () => { for (let j; (j = jobs.shift());) await run(b, ...j); })); await b.close();
lines.sort(); lines.filter(l => l.startsWith('FAIL')).forEach(l => console.log(l));
const tail = `== BOOK BOXES: ${lines.length - fail} of ${lines.length} checks pass, ${fail} fail ==`; console.log(tail);
fs.writeFileSync(path.join(out, 'book-boxes.txt'), lines.join('\n') + '\n' + tail + '\n'); process.exit(fail ? 1 : 0);
