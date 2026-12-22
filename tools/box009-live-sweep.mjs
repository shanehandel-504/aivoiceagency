// box009-live-sweep.mjs · BOX-009 workblock 6 page sweep. Runs on the Left PC (C:\AI-HQ\left-runner).
// Loads the live roots, /look/, the six /preview-clean/ pages, /pricing, /book, /watch and /lsa and checks each one:
// HTTP 200, 0 console or page errors from our own pages, 0 sideways scroll, 0 <video>, 0 "$250" in front of a visitor
// (the one client-gated answer on /pricing is the only allowed place). It only looks. It taps nothing.
// Every POST to /api/ is answered inside the browser, so nothing rings, texts, emails or stores a visit.
// node box009-live-sweep.mjs <outDir>     env VIEWS=wk390,wk360,ch1440   ONLY=<label part>   SHOTS=0
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); const { chromium, webkit } = require('playwright');

const outDir = process.argv[2] || 'out/box009'; fs.mkdirSync(outDir, { recursive: true });
const A = process.env.BASE_A || 'https://aivoiceagency.ai', C = process.env.BASE_C || 'https://aichauffeur.ai', X = process.env.BASE_X || 'https://ai100x.ai';   // BASE_* point a local dry run at local copies
const PAGES = [
  { label: 'ava-root', url: A + '/' }, { label: 'aic-root', url: C + '/' }, { label: 'x-root', url: X + '/' },
  { label: 'look', url: A + '/look/', look: true },
  { label: 'ava-home', url: A + '/preview-clean/' }, { label: 'aic-home', url: C + '/preview-clean/' }, { label: 'x-home', url: X + '/preview-clean/' },
  { label: 'ava-call', url: A + '/preview-clean/your-call/' }, { label: 'aic-trip', url: C + '/preview-clean/trip/' }, { label: 'x-plan', url: X + '/preview-clean/your-plan/' },
  { label: 'ava-pricing', url: A + '/pricing', pricing: true }, { label: 'aic-pricing', url: C + '/pricing/', pricing: true },
  { label: 'ava-book', url: A + '/book' }, { label: 'aic-book', url: C + '/book/' }, { label: 'x-book', url: X + '/book' },
  { label: 'ava-watch', url: A + '/watch' }, { label: 'ava-lsa', url: A + '/lsa' }];
const VIEWS = { wk390: [webkit, 390, 844], wk360: [webkit, 360, 800], ch1440: [chromium, 1440, 900], ch390: [chromium, 390, 844] };
const want = (process.env.VIEWS || 'wk390,wk360,ch1440').split(',');
const only = process.env.ONLY || ''; const shots = process.env.SHOTS !== '0';
const OURS = { test: u => /^https:\/\/(www\.)?(aivoiceagency\.ai|aichauffeur\.ai|ai100x\.ai)\//.test(u) || [A, C, X].some(o => String(u).indexOf(o + '/') === 0) };
const lines = []; const fails = []; const notes = []; const report = [];
let V = '';
const ok = (name, cond, extra) => { const l = (cond ? 'PASS ' : 'FAIL ') + V + ' ' + name + (extra ? '  ' + extra : ''); lines.push(l); console.log(l); if (!cond) fails.push(V + ' ' + name + (extra ? '  ' + extra : '')); };
const note = t => { const l = 'NOTE ' + V + ' ' + t; lines.push(l); notes.push(l); console.log(l); };

const LOOK = () => {
  const sec = document.querySelector('#box-clean'); if (!sec) return null;
  const a = [...sec.querySelectorAll('a.go')].map(x => ({ href: x.href, h: Math.round(x.getBoundingClientRect().height) }));
  return { n: a.length, minH: a.length ? Math.min(...a.map(x => x.h)) : 0, hrefs: a.map(x => x.href),
    first: sec.getBoundingClientRect().top < document.querySelector('#box-1').getBoundingClientRect().top,
    air: !!document.querySelector('#airpods-guide'), inbox: !!document.querySelector('#btn-voice-inbox') };
};
const READ = () => {
  const hits = []; const inScript = [];
  const tw = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
  while (tw.nextNode()) { const n = tw.currentNode; if (n.nodeValue.indexOf('$250') < 0) continue; const el = n.parentElement; if (!el) continue;
    const tag = el.tagName; const row = { tag, t: n.nodeValue.replace(/\s+/g, ' ').trim().slice(0, 90) };
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'TEMPLATE') { row.type = el.getAttribute('type') || ''; inScript.push(row); continue; }
    let gated = false; for (let e = el; e && e !== document.body; e = e.parentElement) { if (/Active Voice Client/i.test(e.textContent || '') && (e.textContent || '').length < 1400) { gated = true; break; } }
    row.gated = gated; hits.push(row); }
  const meta = [...document.querySelectorAll('meta[content]')].filter(m => (m.getAttribute('content') || '').indexOf('$250') >= 0).length + ((document.title || '').indexOf('$250') >= 0 ? 1 : 0);
  return { sx: document.documentElement.scrollWidth - window.innerWidth, video: document.querySelectorAll('video').length, hits, inScript, meta,
    title: (document.title || '').slice(0, 90), robots: (document.querySelector('meta[name=robots]') || { content: '' }).content, h1: (document.querySelector('h1') || { textContent: '' }).textContent.replace(/\s+/g, ' ').trim().slice(0, 70) };
};

for (const v of want) {
  const [engine, w, h] = VIEWS[v] || []; if (!engine) { console.log('unknown view ' + v); continue; }
  V = v; const browser = await engine.launch();
  for (const pg of PAGES) {
    if (only && pg.label.indexOf(only) < 0) continue;
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const st = { own: [], other: [], posts: [], bad: [] };
    await ctx.route(u => /\/api\//.test(u.pathname) && OURS.test(u.href), route => {
      const rq = route.request(); if (rq.method() === 'GET' || rq.method() === 'HEAD') return route.continue();
      st.posts.push(rq.method() + ' ' + new URL(rq.url()).pathname); return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"stand_in":true}' });
    });
    const p = await ctx.newPage();
    p.on('console', m => { if (m.type() !== 'error') return; const src = (m.location() || {}).url || ''; const row = m.text().slice(0, 170) + (src ? '  @ ' + src.slice(0, 90) : '');
      (src && !OURS.test(src) ? st.other : st.own).push(row); });
    p.on('pageerror', e => st.own.push('PAGEERR ' + String(e).slice(0, 170)));
    p.on('response', r => { if (r.status() >= 400 && OURS.test(r.url())) st.bad.push(r.status() + ' ' + r.url().slice(0, 120)); });
    let status = 0; let d = null; let lk = null; let err = '';
    try {
      const u = pg.url + (pg.url.indexOf('?') < 0 ? '?notrack=1' : '&notrack=1');
      const r = await p.goto(u, { waitUntil: 'load', timeout: 45000 }); status = r ? r.status() : 0;
      await p.waitForTimeout(pg.label.indexOf('book') >= 0 ? 6000 : 2500);
      d = await p.evaluate(READ); if (pg.look) lk = await p.evaluate(LOOK);
      if (shots) { await p.screenshot({ path: path.join(outDir, `${pg.label}-${v}-fold.png`) });
        try { await p.screenshot({ path: path.join(outDir, `${pg.label}-${v}-full.png`), fullPage: true }); } catch (e) { note(pg.label + ' full-page capture skipped: ' + String(e).slice(0, 80)); } }
    } catch (e) { err = String(e).slice(0, 160); }
    const L = pg.label + ' ';
    ok(L + 'HTTP 200', status === 200, 'status ' + status + (err ? '  ' + err : ''));
    if (d) {
      ok(L + '0 console or page errors (our pages)', st.own.length === 0, st.own.slice(0, 3).join(' | '));
      ok(L + '0 failed requests on our domains', st.bad.length === 0, st.bad.slice(0, 3).join(' | '));
      ok(L + '0 sideways scroll', d.sx <= 0, 'extra ' + d.sx + 'px');
      ok(L + '0 <video> tags', d.video === 0, String(d.video));
      const open = d.hits.filter(x => !(pg.pricing && x.gated));
      ok(L + (pg.pricing ? '"$250" only in the one client-gated answer' : '0 "$250" in page text'), open.length === 0 && d.meta === 0, open.slice(0, 2).map(x => x.tag + ': ' + x.t).join(' | ') + (d.meta ? '  title/meta ' + d.meta : ''));
      if (pg.pricing) ok(L + 'client-gated "$250" answer present once', d.hits.filter(x => x.gated).length >= 1, 'gated text hits ' + d.hits.filter(x => x.gated).length);
      const sc = d.inScript.filter(x => !(pg.pricing && /ld\+json/.test(x.type)));
      if (sc.length) (pg.pricing ? note : (t => ok(L + '0 "$250" in page scripts', false, t)))(pg.label + ' script text holds "$250": ' + sc.slice(0, 2).map(x => (x.type || 'js') + ': ' + x.t).join(' | '));
      if (st.other.length) note(pg.label + ' third-party console lines ' + st.other.length + ': ' + st.other[0]);
      if (st.posts.length) note(pg.label + ' POSTs answered in the browser: ' + [...new Set(st.posts)].join(', '));
      if (lk || pg.look) { ok(L + 'nine one-tap buttons on top', !!lk && lk.n === 9 && lk.first, lk ? 'buttons ' + lk.n : 'block missing');
        if (lk) { ok(L + 'every button 48px or taller', lk.minH >= 48, 'shortest ' + lk.minH + 'px');
          const need = [A + '/preview-clean/', C + '/preview-clean/', X + '/preview-clean/', A + '/preview-clean/your-call/', C + '/preview-clean/trip/', X + '/preview-clean/your-plan/', A + '/', C + '/', X + '/'];
          ok(L + 'buttons point at the six previews and three live roots', need.every(n => lk.hrefs.includes(n)), '');
          ok(L + 'recording guide and Voice Inbox button kept', lk.air && lk.inbox, ''); } }
      report.push({ view: v, label: pg.label, url: pg.url, status, title: d.title, h1: d.h1, robots: d.robots, sideways: d.sx, video: d.video, ownErrors: st.own, otherErrors: st.other.length, bad: st.bad, dollar250: d.hits, dollar250Script: d.inScript.length, posts: st.posts });
    }
    await ctx.close();
  }
  await browser.close();
}
const total = lines.filter(l => /^(PASS|FAIL) /.test(l)).length;
const tail = `== BOX-009 LIVE SWEEP: ${total - fails.length} of ${total} checks pass, ${fails.length} fail, ${notes.length} notes ==`;
console.log(tail); lines.push(tail);
fs.writeFileSync(path.join(outDir, `sweep-${want.join('_')}${only ? '-' + only : ''}.txt`), lines.join('\n') + '\n');
fs.writeFileSync(path.join(outDir, `sweep-${want.join('_')}${only ? '-' + only : ''}.json`), JSON.stringify({ at: new Date().toISOString(), fails, notes, report }, null, 1));
process.exit(fails.length ? 1 : 0);
