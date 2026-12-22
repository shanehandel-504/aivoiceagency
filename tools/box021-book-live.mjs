// box021-book-live.mjs · BOX-021 booking page check. Runs on the Left PC (C:\AI-HQ\left-runner) against the live sites.
// Opens the three booking views and the AI Chauffeur thank-you page, waits for the calendar, opens one weekday and counts the times.
// It never fills the form and never books: every POST that looks like a booking is stopped inside the browser.
// node box021-book-live.mjs <outDir>     env VIEWS=wk390,wk360,ch1440   BASE_A / BASE_C / BASE_X point a dry run at local copies
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); const { chromium, webkit } = require('playwright');
const out = process.argv[2] || 'out/box021-book'; fs.mkdirSync(out, { recursive: true });
const A = process.env.BASE_A || 'https://aivoiceagency.ai', C = process.env.BASE_C || 'https://aichauffeur.ai', X = process.env.BASE_X || 'https://ai100x.ai';
const SITES = ['aivoiceagency.ai', 'aichauffeur.ai', 'ai100x.ai'];
const PAGES = [
  { label: 'ava', tel: '(414) 240-8930', url: A + '/book', hue: '#C41C1CFF', frame: 'rgb(196, 28, 28)', own: 'aivoiceagency.ai', foot: ['AI Voice Agency', 'Kewaskum, Wisconsin', '(414) 240-8930', 'Privacy', 'Terms', 'SMS Policy'] },
  { label: 'ai100x', tel: '(414) 240-8930', url: X + '/book/', hue: '#0052FFFF', frame: 'rgb(0, 82, 255)', own: 'ai100x.ai', foot: ['© 2026 AI100X', 'Kewaskum, Wisconsin', '(414) 240-8930', 'Privacy', 'Terms', 'SMS Policy'] },
  { label: 'aic', tel: '(414) 775-0019', url: C + '/book/', hue: '#0A0D12FF', frame: 'rgb(201, 147, 59)', own: 'aichauffeur.ai', foot: ['AI Chauffeur', 'Privacy', 'Terms'] },
  { label: 'aic-thanks', url: C + '/book/thanks/', own: 'aichauffeur.ai', foot: ['AI Chauffeur'] }];
const VIEWS = { wk390: [webkit, 390, 844], wk360: [webkit, 360, 800], ch1440: [chromium, 1440, 900], ch390: [chromium, 390, 844] };
const lines = []; let fail = 0;
const ok = (n, c, x) => { const l = (c ? 'PASS ' : 'FAIL ') + n + (x ? '  ' + x : ''); if (!c) fail++; lines.push(l); console.log(l); };
for (const v of (process.env.VIEWS || 'wk390,wk360,ch1440').split(',')) {
  const [eng, w, h] = VIEWS[v]; const b = await eng.launch();
  for (const pg of PAGES) {
    const n = v + ' ' + pg.label + ' '; const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 800, timezoneId: 'America/Chicago' }); const p = await c.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(String(e).slice(0, 140)));
    p.on('console', m => { const s = (m.location() || {}).url || ''; if (m.type() === 'error' && (!s || SITES.some(d => s.includes(d)) || s.startsWith(A) || s.startsWith(C))) errs.push(m.text().slice(0, 140)); });
    await p.route('**/*', r => { const q = r.request(); return q.method() === 'POST' && /appointment|booking|submit|\/api\//i.test(q.url()) ? r.abort() : r.continue(); });
    try {
      const r = await p.goto(pg.url + (pg.url.includes('?') ? '&' : '?') + 'notrack=1', { waitUntil: 'load', timeout: 45000 }); ok(n + 'HTTP 200', r.status() === 200, String(r.status()));
      ok(n + 'stays on its own address', new URL(p.url()).host === new URL(pg.url).host && new URL(p.url()).pathname === new URL(pg.url).pathname, p.url());
      const d = await p.evaluate(([own, sites]) => { const f = [...document.querySelectorAll('footer')].pop(); const vis = document.body.innerText;
        const hosts = [...document.querySelectorAll('a[href]')].map(a => a.hostname.replace(/^www\./, '')); const other = [...new Set(hosts.filter(x => sites.includes(x) && x !== own && x !== location.hostname))];
        return { foot: f ? f.innerText.replace(/\s+/g, ' ').trim() : '', other, det: f ? f.querySelectorAll('details').length : 0, promo: /three done-for-you|running more than one location|regional service hubs|verticals/i.test(vis), hours: /1:00\s*PM\s*(–|-|to)\s*7|1\s*(–|-)\s*7\s*PM/i.test(vis), video: document.querySelectorAll('video').length, sx: document.documentElement.scrollWidth - innerWidth, txt: vis }; }, [pg.own, SITES]);
      ok(n + '0 links to our other sites', d.other.length === 0, d.other.join(','));
      ok(n + 'short footer, 0 accordions', d.det === 0 && pg.foot.every(t => d.foot.toLowerCase().includes(t.toLowerCase())) && d.foot.length < 140, d.foot);
      ok(n + '0 promo cards', !d.promo); if (pg.label === 'ai100x') ok(n + 'only the AI100X name on the page', !/AI Voice Agency|AI Chauffeur/i.test(d.txt)); if (pg.tel) ok(n + 'button says Call Live with this site\u2019s number', d.txt.replace(/\s+/g, ' ').includes('Call Live \u2014 ' + pg.tel) && !/call the demo/i.test(d.txt)); ok(n + '0 hours text on our page', !d.hours); ok(n + '0 <video>', d.video === 0); ok(n + '0 sideways scroll', d.sx <= 0, d.sx + 'px');
      if (pg.hue) {
        ok(n + 'top bar words', /20-Minute Discovery Call · Pick Any Open Time Below — We Call You/i.test(d.txt.replace(/\s+/g, ' ')));
        const st = await p.evaluate(() => { const s = document.querySelector('.cal-card'); const g = getComputedStyle(s); return g.borderTopWidth + ' ' + g.borderTopColor; }); ok(n + '2px brand frame', st === '2px ' + pg.frame, st);
        await p.locator('.cal-frame').scrollIntoViewIfNeeded();
        const ready = await p.waitForFunction(() => document.querySelector('[data-cal-shell]').getAttribute('data-cal-state') === 'ready', null, { timeout: 30000 }).then(() => true, () => false); ok(n + 'calendar in, cover off', ready);
        await p.waitForTimeout(3500); const src = await p.evaluate(() => document.querySelector('iframe[id$=_booking]').src); ok(n + 'brand color', new URL(src).searchParams.get('primaryColor') === pg.hue, new URL(src).searchParams.get('primaryColor'));
        const gap = async () => { const fr = p.frames().find(f => /widget\/booking/.test(f.url())); const box = await p.evaluate(() => document.querySelector('iframe[id$=_booking]').getBoundingClientRect().height); return Math.round(box - (fr ? await fr.evaluate(() => document.body.scrollHeight) : 0)); };
        const g1 = await gap(); ok(n + 'no blank space under the calendar', Math.abs(g1) <= 8, g1 + 'px');
        const fr = p.frames().find(f => /widget\/booking/.test(f.url())); let slots = 0; if (fr) { const cell = fr.locator('td.vdpCell.selectable, .vdpCell.selectable'); const cnt = await cell.count(); if (cnt) await cell.nth(Math.min(1, cnt - 1)).click({ timeout: 8000 }).catch(() => {}); await p.waitForTimeout(3500);
          slots = await fr.evaluate(() => [...document.querySelectorAll('*')].filter(e => !e.children.length && /^\s*\d{1,2}:\d{2}\s*(AM|PM)\s*$/i.test(e.textContent)).length); }
        ok(n + 'open times show', slots >= 10, slots + ' times'); const g2 = await gap(); ok(n + 'no blank space under the open times', Math.abs(g2) <= 8, g2 + 'px');
        await p.locator('.cal-frame').screenshot({ path: path.join(out, `${pg.label}-${v}-calendar.png`) }).catch(() => {});
      }
      await p.evaluate(() => scrollTo(0, 0)); await p.screenshot({ path: path.join(out, `${pg.label}-${v}-fold.png`) });
      ok(n + '0 console or page errors (our pages)', errs.length === 0, errs.slice(0, 2).join(' | '));
    } catch (e) { ok(n + 'ran to the end', false, String(e).slice(0, 180)); }
    await c.close();
  }
  await b.close();
}
const tail = `== BOX-021 BOOK LIVE: ${lines.length - fail} of ${lines.length} checks pass, ${fail} fail ==`; console.log(tail); lines.push(tail);
fs.writeFileSync(path.join(out, 'book-live.txt'), lines.join('\n') + '\n'); process.exit(fail ? 1 : 0);
