// box009-live-sweep.mjs · BOX-009 workblock 6 page sweep. Runs on the Left PC (C:\AI-HQ\left-runner).
// Loads the live roots, /look/, the six /preview-clean/ pages, /pricing, /book, /watch and /lsa and checks each one:
// HTTP 200, 0 console or page errors from our own pages, 0 sideways scroll, 0 <video>, 0 "$250" in front of a visitor
// (the one client-gated answer on /pricing is the only allowed place). It only looks. It taps nothing.
// Dec 22 2026 (BOX-018, BOX-021, BOX-023): the full finish list. Live after-call pages, booking pages, terms, old previews,
// /hq/, the six private proposal rooms and the shared map counter joined, with the one-brand checks. FAST=1 skips the pictures and long waits.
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
  { label: 'ava-call', url: A + '/preview-clean/your-call/', closer: true }, { label: 'aic-trip', url: C + '/preview-clean/trip/', closer: true, dark: true }, { label: 'x-plan', url: X + '/preview-clean/your-plan/', closer: true },
  { label: 'ava-pricing', url: A + '/pricing', pricing: true }, { label: 'aic-pricing', url: C + '/pricing/', pricing: true },
  { label: 'ava-book', url: A + '/book', stay: true }, { label: 'aic-book', url: C + '/book/', stay: true }, { label: 'x-book', url: X + '/book', stay: true },
  { label: 'ava-watch', url: A + '/watch' }, { label: 'ava-lsa', url: A + '/lsa' },
  { label: 'live-call', url: A + '/your-call/UWKHN6MX6M', closer: true }, { label: 'live-call-name', url: A + '/your-call/z-test-dental-X6HC26', closer: true }, { label: 'live-plan', url: X + '/your-plan/UWKHN6MX6M', closer: true },
  { label: 'live-trip', url: C + '/trip/AIC3T-9246FEEF-0142', closer: true, dark: true }, { label: 'live-trip-quote', url: C + '/trip/AIC3T-865312F5-0142', closer: true, dark: true },
  { label: 'bare-call', url: A + '/your-call/', closer: true, open: true }, { label: 'bare-plan', url: X + '/your-plan/', closer: true, open: true }, { label: 'bare-trip', url: C + '/trip/', closer: true, dark: true, open: true },
  { label: 'ava-terms', url: A + '/terms' }, { label: 'ava-terms-slash', url: A + '/terms/' }, { label: 'aic-terms', url: C + '/terms/' },
  { label: 'ava-videos', url: A + '/videos' }, { label: 'ava-wisconsin', url: A + '/wisconsin/' }, { label: 'ava-ground', url: A + '/ground-transportation' },
  { label: 'aic-limoexpress', url: C + '/integrations/limoexpress/' }, { label: 'aic-charter', url: C + '/for/charter-bus-and-shuttle-fleets/' }, { label: 'aic-toll-tool', url: C + '/tools/limo-toll-and-deadhead-quote-calculator/' },
  { label: 'ava-simple', url: A + '/preview-simple/' }, { label: 'aic-simple', url: C + '/preview-simple/' }, { label: 'x-simple', url: X + '/preview-simple/' },
  { label: 'ava-unified', url: A + '/preview-unified/' }, { label: 'aic-unified', url: C + '/preview-unified/' }, { label: 'x-unified', url: X + '/preview-unified/' },
  { label: 'hq', url: A + '/hq/' }, { label: 'ava-booked', url: A + '/booked' },
  // the overnight brief (Dec 22, 2:34 AM CT): money, trade, city, answer, tool and research pages from every template
  ...['home-services', 'plumber-answering-service', 'hvac-answering-service', 'electrician-answering-service', 'overview', 'west-bend', 'milwaukee', 'west-bend-roofing', 'live', 'answers/', 'answers/can-an-electrician-answering-service-book-the-job/', 'tools/5-second-callback-calculator/', 'privacy', 'sms-policy.html'].map(r => ({ label: 'in-ava-' + r.replace(/\W+/g, '-'), url: A + '/' + r })),
  ...['limo-answering-service/', 'madison-limo-answering-service/', 'after-hours-limo-dispatch/', 'what-it-does/', 'integrations/limo-anywhere/'].map(r => ({ label: 'in-aic-' + r.replace(/\W+/g, '-'), url: C + '/' + r })),
  ...['google-lsa-missed-call-ranking-fix/', 'research/2027-5-second-ad-lead-callback-benchmark/'].map(r => ({ label: 'in-x-' + r.replace(/\W+/g, '-'), url: X + '/' + r })),
  ...['agency-partner', 'kewaskum-vet', 'sunburst', 'template'].map(r => ({ label: 'room-' + r, url: A + '/proposal/' + r + '/', room: true })), ...['landjet', 'pinnacle'].map(r => ({ label: 'room-' + r, url: C + '/proposal/' + r + '/', room: true }))];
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

// One brand on a page (BOX-021), and the finished after-call page (BOX-018), read the way a visitor's browser shows it.
const STAY = () => { const own = location.hostname.replace(/^www\./, ''), sis = ['aivoiceagency.ai', 'aichauffeur.ai', 'ai100x.ai'];
  const links = [...document.querySelectorAll('a[href]')].filter(a => sis.includes(a.hostname.replace(/^www\./, '')) && a.hostname.replace(/^www\./, '') !== own).map(a => a.href);
  const f = [...document.querySelectorAll('footer')].pop(), foot = f ? [...f.querySelectorAll('a[href]')].filter(a => links.includes(a.href)).map(a => a.href) : [];
  return { links: [...new Set(links)], foot, irun: /I run\s*(…|\.\.\.)/.test(document.body.innerText), cards: document.querySelectorAll('footer .brands,.f360-brands').length }; };
const CLOSER = () => { const q = s => document.querySelector(s), t = document.body.innerText, see = e => { if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  const bands = [...document.querySelectorAll('section.band')], card = q('.kc'), pill = q('[data-pc="txpill"] button'), bar = q('.sb'), left = [...document.querySelectorAll('main h1,main h2,main p,main li,main .btn')].filter(see).map(e => e.getBoundingClientRect().left);
  const end = e => see(e) ? Math.round(e.getBoundingClientRect().bottom + scrollY) : 0;
  const words = e => (e.innerText.match(/\S+/g) || []).filter(x => /[A-Za-z0-9]/.test(x)).length;
  return { bands: bands.length, words: bands.map(words), bubbles: [...document.querySelectorAll('.tm-b')].filter(see).length, bubbles3: document.querySelectorAll('.tm-b').length, map: /Live Call Map|Show the Route on Google Maps|Check My Address on Google Maps|Enter your business name/i.test(document.documentElement.innerHTML), mapBox: document.querySelectorAll('iframe,gmp-map,.gm-style,canvas,input').length,
    time: (q('.cp-time') || { textContent: '' }).textContent.trim(), player: !!q('audio source'), moves: document.querySelectorAll('.kc').length, card: card ? getComputedStyle(card).borderTopWidth + ' ' + getComputedStyle(card).borderTopStyle : '', pill: pill ? pill.textContent.trim() + '|' + pill.getAttribute('aria-expanded') + '|' + see(q('#d-tx')) : 'none', bar: bar ? getComputedStyle(bar).position + '|' + bar.textContent.trim() : 'none',
    ground: getComputedStyle(document.body).backgroundColor + ' / ' + (bands[0] ? getComputedStyle(bands[0]).backgroundColor : ''), left: Math.min(...left), code: /function\s*\(|=>|undefined|\bNaN\b|\[object/.test(t), offer: t.indexOf('$497/month + talk time') >= 0, book: [...document.querySelectorAll('[data-pc="book"]')].map(a => a.href), js: [...document.scripts].map(x => x.src).filter(x => x && !/\/js\/visit-pulse\.js/.test(x)).join(' '),
    labels: [...document.querySelectorAll('.tm-b')].map(e => (e.querySelector('b,.k,small,strong') || { textContent: '' }).textContent.trim()), playEnd: end(q('.cp')), pillEnd: end(pill), barH: bar && see(bar) ? Math.round(bar.getBoundingClientRect().height) : 0, generic: /Every word you said/i.test(t), policy: [...document.querySelectorAll('footer nav.fl a')].map(a => a.textContent.trim()) }; };
const lum = c => { const m = /rgba?\((\d+), (\d+), (\d+)/.exec(c); return m ? (0.2126 * m[1] + 0.7152 * m[2] + 0.0722 * m[3]) : 255; };
const quick = process.env.FAST === '1';

for (const v of want) {
  const [engine, w, h] = VIEWS[v] || []; if (!engine) { console.log('unknown view ' + v); continue; }
  V = v; const browser = await engine.launch();
  if (!only || only === 'counter') { const cx = await browser.newContext(); for (const u of ['/api/google-pro-suite', '/api/maps-twist', '/api/maps-quote?config=1']) { let j = null; try { j = await (await cx.request.get(A + u, { timeout: 20000 })).json(); } catch (e) {} ok('shared map counter on: ' + u, !!j && j.sharedCounter === true, j ? String(j.counterState || '') : 'no answer'); } await cx.close(); }
  for (const pg of PAGES) {
    if (only && pg.label.indexOf(only) < 0) continue;
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const st = { own: [], other: [], posts: [], bad: [] };
    await ctx.route(u => /\/api\//.test(u.pathname) && OURS.test(u.href), route => {
      const rq = route.request(); if (rq.method() === 'GET' || rq.method() === 'HEAD') return route.continue();
      st.posts.push(rq.method() + ' ' + new URL(rq.url()).pathname); return route.fulfill({ status: 200, contentType: 'application/json', body: /google-pro-suite/.test(rq.url()) ? '{"ok":false,"stand_in":true}' : '{"ok":true,"stand_in":true}' });   // the maps tools then show their own typical example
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
      await p.waitForTimeout(pg.label.indexOf('book') >= 0 ? 6000 : quick ? 900 : 2500);
      d = await p.evaluate(READ); if (pg.closer || pg.stay || pg.room) d.stay = await p.evaluate(STAY); if (pg.closer) d.closer = await p.evaluate(CLOSER); if (pg.look) lk = await p.evaluate(LOOK);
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
      if (d.stay) { const y = d.stay; if (!pg.room) ok(L + '0 links to our other sites', y.links.length === 0, y.links.slice(0, 2).join(' ')); ok(L + 'footer names one brand, 0 links out to a sister site', y.foot.length === 0 && y.cards === 0, y.foot.slice(0, 2).join(' ')); ok(L + '0 "I run" row', !y.irun); }
      if (d.closer) { const k = d.closer;
        ok(L + 'three bands, each under 60 words', k.bands === 3 && k.words.every(n => n < 60), k.words.join(', ')); ok(L + '0 map or address boxes', !k.map && k.mapBox === 0, 'boxes ' + k.mapBox);
        ok(L + 'three message bubbles built, two or three showing', k.bubbles3 === 3 && k.bubbles >= 2, k.bubbles + ' showing'); ok(L + 'real recording length on screen', !k.player || (/^0:00 \/ \d+:\d\d$/.test(k.time) && !/\/ 0:00$/.test(k.time)), k.time || 'no player');
        ok(L + 'three moves in 2px boxes', k.moves === 3 && /^2px solid/.test(k.card), k.moves + ' ' + k.card); ok(L + 'transcript closed behind its pill', k.pill === 'none' || /^(Tap to Unfold Full Transcript|See Trip Details).*\|false\|false$/.test(k.pill), k.pill); ok(L + 'book bar pinned at the bottom', /^(fixed|sticky)\|/.test(k.bar) || w >= 1024, k.bar);
        ok(L + (pg.dark ? 'dark from the first band' : 'daylight first band'), pg.dark ? lum(k.ground.split(' / ')[1]) < 40 : lum(k.ground.split(' / ')[1]) > 200, k.ground); ok(L + 'text starts 16px in or more', k.left >= 16, String(Math.round(k.left))); ok(L + 'no code words on screen', !k.code); ok(L + 'offer line there', k.offer);
        ok(L + 'book buttons go to this site\'s /book', k.book.length >= 1 && k.book.every(u => new URL(u).hostname === new URL(pg.url).hostname && /^\/book/.test(new URL(u).pathname)), k.book[0] || ''); ok(L + 'one page script, newest token', /clean-2027\.js\?v=box024a$/.test(k.js) && k.js.indexOf(' ') < 0, k.js.slice(-60));
        ok(L + 'three points in the new words', k.labels.join(' | ') === (pg.open ? 'What the Caller Asked For' : 'What You Asked For') + ' | What ' + (pg.dark ? 'AI Chauffeur' : 'AVA') + ' Did | What Happens Next', k.labels.join(' | ')); ok(L + 'player and transcript button on Screen 1', !k.player || (k.playEnd > 0 && k.playEnd <= h && k.pillEnd > 0 && k.pillEnd <= h - k.barH), 'player ends ' + k.playEnd + ', button ends ' + k.pillEnd + ' of ' + h);
        ok(L + '0 generic summary lines', !k.generic); ok(L + 'Privacy, Terms, SMS Policy', k.policy.join(' | ') === 'Privacy | Terms | SMS Policy', k.policy.join(' | ')); }
      if (st.other.length) note(pg.label + ' third-party console lines ' + st.other.length + ': ' + st.other[0]);
      if (st.posts.length) note(pg.label + ' POSTs answered in the browser: ' + [...new Set(st.posts)].join(', '));
      if (lk || pg.look) { ok(L + 'one-tap buttons on top', !!lk && lk.n >= 9 && lk.first, lk ? 'buttons ' + lk.n : 'block missing');
        if (lk) { ok(L + 'every button 48px or taller', lk.minH >= 48, 'shortest ' + lk.minH + 'px');
          const need = [A + '/preview-clean/', C + '/preview-clean/', X + '/preview-clean/', A + '/preview-clean/your-call/', C + '/preview-clean/trip/', X + '/preview-clean/your-plan/', A + '/', C + '/', X + '/'];
          ok(L + 'buttons point at the six previews and three live roots', need.every(n => lk.hrefs.includes(n)), '');
          ok(L + 'recording guide and Voice Inbox button kept', lk.air && lk.inbox, ''); } }
      report.push({ view: v, label: pg.label, url: pg.url, status, title: d.title, h1: d.h1, robots: d.robots, sideways: d.sx, video: d.video, stay: d.stay, closer: d.closer, ownErrors: st.own, otherErrors: st.other.length, bad: st.bad, dollar250: d.hits, dollar250Script: d.inScript.length, posts: st.posts });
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
