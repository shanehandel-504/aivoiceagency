// node tools/round2-google-cards-check.mjs --ava <base> --x <base> --aic <base>      (Dec 27 2026 · Round 2, items 2a, 2b, 2c)
// A real-browser check of the Google tool cards, with stand-in answers for every lookup. No Google call, no send, $0.
//   --ava  a local copy of aivoiceagency.ai   (the repo root)
//   --x    a local copy of ai100x.ai          (the repo's ai100x/ folder)
//   --aic  a local copy of aichauffeur.ai     (the aichauffeur repo root)
// Every request to /api/maps-twist, /api/maps-quote and /api/google-pro-suite is answered here, in the browser, by the
// stand-ins below. Anything else that tries to leave the three local sites is blocked and counted.
// It proves, on the pages people open:
//   roof card      example · miss · matched · matched with no panel layout · check the building, and no stale roof
//   address check  example pills, a miss, and a live answer with the map credit and no hand-drawn route
//   calculator     10 + 30 + 20 minutes shows 30 passenger minutes and 60 total, the owner's extra minutes added once,
//                  no "Source:" chip on an example or on the quote box, no flyover request for an example
//   speed audit    "Homepage lab test", "Sitewide phone visits", "Your listing checklist"; an example carries no typed
//                  website and no provider credit; lab without field and field without lab both read "Not enough data"
//   places card    "Your example", no price in the Ask box
// Then 390x844 and 1440x900: 0 console errors and 0 sideways scroll on each changed page.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const arg = (k) => { const i = process.argv.indexOf('--' + k); return i > 0 ? String(process.argv[i + 1]).replace(/\/$/, '') : ''; };
const AVA = arg('ava'), X = arg('x'), AIC = arg('aic');
if (!AVA || !X || !AIC) { console.log('usage: node tools/round2-google-cards-check.mjs --ava <base> --x <base> --aic <base>'); process.exit(2); }
const LOCAL = [AVA, X, AIC].map((u) => new URL(u).host);

let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else fail++; console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok ? '' : '\n        got: ' + JSON.stringify(got).slice(0, 600))); };
const SOURCE = 'Includes solar data from Google';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'Content-Type', 'access-control-allow-methods': 'GET, POST, OPTIONS' };

const browser = await chromium.launch();
// One page with every lookup answered by `answers`, a function (kind, body, url) -> object | { __status } .
async function open(url, answers, view) {
  const ctx = await browser.newContext({ viewport: view || { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage(); const seen = { errors: [], asked: [], blocked: 0 };
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) seen.errors.push(m.text().slice(0, 160)); });
  page.on('pageerror', (e) => seen.errors.push('pageerror ' + String(e).slice(0, 160)));
  await page.route('**/*', async (route) => {
    const req = route.request(), u = new URL(req.url());
    const kind = /\/api\/maps-twist/.test(u.pathname) ? 'twist' : /\/api\/maps-quote/.test(u.pathname) ? 'quote' : /\/api\/google-pro-suite/.test(u.pathname) ? 'suite' : '';
    if (kind) {
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
      let body = {}; try { body = JSON.parse(req.postData() || '{}'); } catch (e) { /* GET */ }
      seen.asked.push({ kind, body, q: u.search });
      const a = (answers || (() => ({ __status: 500 })))(kind, body, u);
      if (a && a.__status) return route.fulfill({ status: a.__status, headers: CORS, contentType: 'application/json', body: '{}' });
      return route.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify(a) });
    }
    if (LOCAL.includes(u.host)) return route.continue();
    seen.blocked++; return route.abort();
  });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(400);
  return { page, seen, close: () => ctx.close() };
}
const text = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ').trim() : null; }, sel);
const settle = (page) => page.waitForTimeout(350);

// ---------------------------------------------------------------- 2a · roof card
console.log('— 2a · roof card (aivoiceagency.ai/tools/solar-roofing-5-second-lead-callback/)');
{
  const PRESET = { ok: true, mode: 'preset', example: true, live: false, state: 'example', note: 'Example only · No live lookup', label: 'Ranch home · Wisconsin', roofSqFt: 2840, roofingSquares: '28.4', pitchLabel: '6/12', sunshineHours: 1520, maxPanels: 38 };
  const LIVE = { ok: true, mode: 'live', example: false, live: true, label: '2100 N Example Ave, Milwaukee, WI 53202, USA', lat: 43.05, lng: -87.9 };
  let next = 'preset';
  const answers = (kind, body) => {
    if (kind !== 'twist') return { ok: true };
    if (body.preset) return PRESET;
    if (next === 'down') return { __status: 500 };
    if (next === 'fallback') return Object.assign({}, PRESET, { fallback: true });
    if (next === 'matched') return Object.assign({}, LIVE, { state: 'matched', source: SOURCE, roofSqFt: 2691, roofingSquares: '26.9', pitchLabel: '6/12', sunshineHours: 1500, maxPanels: 30, imageryDate: 'June 2024' });
    if (next === 'nopanels') return Object.assign({}, LIVE, { state: 'matched_no_panels', source: SOURCE, roofSqFt: 2691, roofingSquares: '26.9', pitchLabel: 'Flat', sunshineHours: 1500 });
    if (next === 'unsure') return Object.assign({}, LIVE, { state: 'check_building' });
    return { __status: 500 };
  };
  const { page, seen, close } = await open(AVA + '/tools/solar-roofing-5-second-lead-callback/', answers);
  const card = '[data-twist="solar"]';
  const out = () => text(page, card + ' [aria-live]');
  const type = async (state) => { next = state; await page.fill(card + ' .tw-in', '2100 N Example Ave, Milwaukee'); await page.click(card + ' .tw-go[type=submit]'); await settle(page); return out(); };

  await page.click(card + ' .tw-chip'); await settle(page);
  let t = await out();
  check('state 1 · preset shows "Example only · No live lookup" and the example numbers', /Example only · No live lookup/i.test(t) && /2,840 sq ft/.test(t) && /Up to 38 panels/.test(t), t);
  check('state 1 · preset prints no Google source line and no map credit', !/Google/.test(t) && !/solar data/.test(t), t);
  { const all = (await text(page, card)).replace(/Live Transfer With a 10-Second Heads-Up/g, '');
    check('roof card · no timed callback promise (the only time named is the Live Transfer level)', !/second|minute|right away|instant/i.test(all), all); }

  t = await type('matched');
  check('state 2 · matched building shows the estimates', /Roof found/i.test(t) && /2,691 sq ft/.test(t) && /Up to 30 panels/.test(t) && /Our math: 26\.9 roofing squares/.test(t), t);
  check('state 2 · matched building prints "Source: Includes solar data from Google" and the map credit', t.includes('Source: ' + SOURCE) && /Imagery from June 2024/.test(t) && /Map data: Google Maps/.test(t), t);
  check('state 2 · the map credit is one untranslated name', await page.evaluate((c) => { const s = document.querySelector(c + ' [aria-live] span[translate="no"]'); return !!s && s.textContent === 'Google Maps'; }, card), null);

  t = await type('down');
  check('error · "We couldn\'t check that" with Try again and View an example', /We couldn't check that/.test(t) && /Try again/.test(t) && /View an example/.test(t), t);
  check('error · the last roof is cleared: no numbers, no Google line', !/sq ft|panels|Google/.test(t), t);

  t = await type('fallback');
  check('failed lookup · a fallback example from the server is NOT shown as the typed home', /We couldn't check that/.test(t) && !/sq ft|Google/.test(t), t);
  await page.click(card + ' [aria-live] button:has-text("View an example")'); await settle(page); t = await out();
  check('failed lookup · the example shows only after the tap, labeled', /Example only · No live lookup/i.test(t) && /2,840 sq ft/.test(t) && !/Google/.test(t), t);

  t = await type('nopanels');
  check('state 3 · matched building with "No panel layout available", flat roof, source line kept', /No panel layout available/.test(t) && /Flat/.test(t) && !/Up to/.test(t) && t.includes('Source: ' + SOURCE), t);

  t = await type('unsure');
  check('state 4 · uncertain nearby building reads "Check the building"', /Check the building/.test(t) && /View an example/.test(t), t);
  check('state 4 · no roof numbers and no Google credit for a neighbor\'s roof', !/sq ft|panels|hrs|Google|Source/.test(t), t);
  check('roof card · 0 console errors', seen.errors.length === 0, seen.errors);
  await close();
}

// ---------------------------------------------------------------- 2a · places card
console.log('— 2a · places card (the unmounted "answer as your shop" bar, read on its kept legacy page)');
{
  let live = false;
  const answers = (kind, body) => kind === 'twist' && body.action === 'places'
    ? (live ? { ok: true, mode: 'live', example: false, live: true, shopName: 'Example Roofing 1', address: '2100 N Example Ave, Milwaukee, WI 53202, USA', category: 'Roofing contractor' }
      : { ok: true, mode: 'preset', example: true, live: false, shopName: 'Northside Heating Milwaukee', address: '', note: 'Example only · No live lookup' })
    : { ok: true };
  const { page, seen, close } = await open(AVA + '/legacy/index-before-simple-2026-12-15.html', answers);
  const bar = '[data-twist="shop"]';
  const has = await page.$(bar + ' .tw-in');
  if (has) {
    await page.fill(bar + ' .tw-in', 'northside heating milwaukee'); await page.click(bar + ' .tw-go'); await settle(page);
    let t = await text(page, bar + ' .tw-card');
    check('places · the card says "Your example", never "Live preview"', /^Your example · Northside Heating Milwaukee/i.test(t) && !/Live preview/i.test(t), t);
    check('places · an example carries "Example only · No live lookup" and no map credit', /Example only · No live lookup/.test(t) && !/Google/.test(t), t);
    const ph = await page.evaluate(() => { const q = document.querySelector('#askq, #ask-in'); return q ? q.getAttribute('placeholder') : ''; });
    check('places · the Ask box prompt carries no price', !/\$|497/.test(ph) && /Northside Heating Milwaukee/.test(ph), ph);
    live = true; await page.fill(bar + ' .tw-in', 'example roofing'); await page.click(bar + ' .tw-go'); await settle(page); t = await text(page, bar + ' .tw-card');
    check('places · a live match shows its address with the map credit beside it', /Your example · Example Roofing 1/i.test(t) && /2100 N Example Ave/.test(t) && /Google Maps/.test(t), t);
  } else check('places · bar found on the legacy page', false, 'no bar');
  check('places · 0 console errors', seen.errors.length === 0, seen.errors);
  await close();
}

// ---------------------------------------------------------------- 2a · address check
console.log('— 2a · address check (aivoiceagency.ai/tools/service-area-checker/ and the trip copy on aichauffeur.ai)');
{
  const cfg = { live: false };
  let reply = null;
  const answers = (kind, body, u) => {
    if (kind !== 'quote') return { ok: true };
    if (u.searchParams.get('config')) return Object.assign({ ok: true, rate: { base: 60, perMile: 4, min: 95, vehicle: 'Sedan' } }, cfg);
    return reply;
  };
  const { page, seen, close } = await open(AVA + '/tools/service-area-checker/', answers);
  const W = '#livecheck';
  const state = () => page.evaluate((w) => { const r = document.querySelector(w); return { pill: r.querySelector('[data-lq-stat]').innerText.trim(), rows: r.querySelector('[data-lq-res]').innerText.replace(/\s+/g, ' ').trim(), src: r.querySelector('[data-lq-src]').innerText.replace(/\s+/g, ' ').trim(),
    routes: r.querySelectorAll('[data-lq-layer] .lq-route, [data-lq-layer] .lq-under').length, gmap: !!r.querySelector('.lq-gmap') }; }, W);
  const type = async (v) => { await page.fill(W + ' #lq-addr', v); await page.click(W + ' .lq-go'); await settle(page); return state(); };

  let s = await state();
  check('preset inside · "Example shop · Inside the example area · No visit booked"', s.pill === 'Example shop · Inside the example area · No visit booked', s);
  check('preset · source line "Example only · No live lookup", no "Verified", no map credit', s.src === 'Example only · No live lookup' && !/Verified|Google|Booked/.test(s.rows + s.src + s.pill.replace('No visit booked', '')), s);
  await page.click(W + ' .lq-pre button[data-id="racine"]'); await settle(page); s = await state();
  check('preset outside · "Example shop · Outside the example area · No visit booked"', s.pill === 'Example shop · Outside the example area · No visit booked' && /Outside the example area/.test(s.rows), s);

  s = await type('500 W Example St, Kenosha, WI');
  check('typed, lookups off · "We couldn\'t check that" with Try again and View an example, last result cleared', s.pill === "We couldn't check that" && /Try again/.test(s.src) && /View an example/.test(s.src) && s.rows === '' && s.routes === 0, s);
  await page.click(W + ' [data-lq-src] button:has-text("View an example")'); await settle(page); s = await state();
  check('typed, lookups off · the example shows only after the tap', /^Example shop · /.test(s.pill) && s.src === 'Example only · No live lookup', s);

  cfg.live = true; await page.reload({ waitUntil: 'load' }); await settle(page);
  reply = { ok: true, mode: 'zone', live: true, example: false, shop: 'Milwaukee, WI', addr: '500 W Example St, Kenosha, WI', formatted: '500 W Example St, Kenosha, WI 53140, USA', verified: true, miles: 18.4, minutes: 27, inside: true, polyline: '_p~iF~ps|U_ulLnnqC_mqNvxq`@' };
  s = await type('500 W Example St, Kenosha, WI');
  check('live · real miles with the map credit right beside them', /18\.4 mi/.test(s.rows) && /Live lookup: real miles and drive time\. Map data: Google Maps\./.test(s.src), s);
  check('live · the pill books nothing: "Inside the service area · No visit booked"', s.pill === 'Inside the service area · No visit booked', s);
  check('live · 0 hand-drawn route lines over the live answer (the route line came with it and is not drawn)', s.routes === 0 && s.gmap === false, s);
  reply = { ok: false, reason: 'lookup', live: false, example: true };
  s = await type('501 W Example St, Kenosha, WI');
  check('live then a failed lookup · the old answer is cleared and it reads "We couldn\'t check that"', s.pill === "We couldn't check that" && s.rows === '' && !/Google|18\.4/.test(s.src + s.rows), s);
  check('address check · 0 console errors', seen.errors.length === 0, seen.errors);
  await close();

  const t = await open(AIC + '/preview-motion/', answers);
  const pill = await t.page.evaluate(() => { const r = document.querySelector('#livecheck'); return r ? r.querySelector('[data-lq-stat]').innerText.trim() + ' | ' + r.querySelector('[data-lq-src]').innerText.trim() : ''; });
  check('trip copy (aichauffeur.ai) · "Example trip · $… quote · No ride booked", no "Booked" claim', /^Example trip · \$\d+ quote · No ride booked \| Example only · No live lookup$/.test(pill), pill);
  check('trip copy · 0 console errors', t.seen.errors.length === 0, t.seen.errors);
  await t.close();
}

// ---------------------------------------------------------------- 2b · toll and deadhead calculator
console.log('— 2b · toll and deadhead calculator (aichauffeur.ai/tools/limo-toll-and-deadhead-quote-calculator/)');
{
  const leg = (mi, min) => ({ miles: mi, minutes: min });
  // what the server sends for an example today: marked example, and still carrying a credit string the page must not print
  const PRESET = { ok: true, action: 'routes', mode: 'preset', live: false, example: true, attribution: 'Google Maps', garage: 'Elk Grove Village fleet garage', pickup: "O'Hare airport, Terminal 1", drop: 'Downtown Chicago hotel',
    legs: { outboundDeadhead: leg(6.2, 13), loadedTrip: leg(17.9, 41), returnDeadhead: leg(22.6, 37) }, rushBufferMinutes: 19, tollsUsd: 4.1, tollsKnown: true };
  // the synthetic run: 10 + 30 + 20 minutes in traffic. Without traffic the run is 50, so the delay is 10, already inside the legs.
  const LIVE = { ok: true, action: 'routes', mode: 'live', live: true, example: false, attribution: 'Google Maps', garage: '1 Garage Way, Example', pickup: 'Example Airport', drop: 'Example Hotel',
    legs: { outboundDeadhead: leg(5, 10), loadedTrip: leg(20, 30), returnDeadhead: leg(12, 20) }, totalMinutes: 60, rushBufferMinutes: 10, trafficIncluded: true, tollsUsd: 0, tollsKnown: false };
  let next = 'live';
  const answers = (kind, body) => {
    if (kind !== 'suite') return { ok: true };
    if (body.action === 'aerial') return { ok: true, action: 'aerial', mode: 'live', live: true, example: false, place: body.address, found: false, video: null };
    if (body.action !== 'routes') return { __status: 500 };
    if (body.preset) return PRESET;
    return next === 'live' ? LIVE : next === 'fallback' ? Object.assign({}, PRESET, { fallback: true }) : { __status: 500 };
  };
  const { page, seen, close } = await open(AIC + '/tools/limo-toll-and-deadhead-quote-calculator/', answers);
  const row = (label) => page.evaluate((l) => { const d = [...document.querySelectorAll('#tool dl.w-dl > div')].find((x) => x.querySelector('dt').innerText.trim() === l); return d ? d.querySelector('dd').innerText.trim() : null; }, label);
  const chips = () => page.evaluate(() => ({ route: document.querySelectorAll('#w-legs .gak-chip').length, quote: document.querySelectorAll('#w-quote .gak-chip').length, video: document.querySelectorAll('video').length,
    legs: document.querySelector('#w-legs').innerText.replace(/\s+/g, ' ').trim(), quoteText: document.querySelector('#w-quote').innerText.replace(/\s+/g, ' ').trim() }));
  const go = async (state) => { next = state; await page.fill('#r-garage', '1 Garage Way, Example'); await page.fill('#r-pickup', 'Example Airport'); await page.fill('#r-drop', 'Example Hotel'); await page.click('#w-route button[type=submit]'); await settle(page); };

  let c = await chips();
  check('example route · labeled "Example only · No live lookup"', /^Example only · No live lookup/i.test(c.legs), c.legs.slice(0, 80));
  check('example route · 0 "Source:" chips on the route box and on the quote box (the server still sends a credit string)', c.route === 0 && c.quote === 0 && !/Source:|Google/.test(c.legs + c.quoteText), c);
  check('example route · 0 flyover requests and 0 video tags', seen.asked.filter((a) => a.body.action === 'aerial').length === 0 && c.video === 0, seen.asked.map((a) => a.body.action));
  check('example route · the rush-hour number is not added on: 41 passenger minutes, 91 total', await row('Passenger drive time') === '41 min' && await row('Garage-to-garage drive time') === '91 min', [await row('Passenger drive time'), await row('Garage-to-garage drive time')]);

  await page.fill('#q-rate', '120'); await go('live'); c = await chips();
  check('synthetic 10 + 30 + 20 · passenger drive time shows 30 min', await row('Passenger drive time') === '30 min', await row('Passenger drive time'));
  check('synthetic 10 + 30 + 20 · garage-to-garage drive time shows 60 min', await row('Garage-to-garage drive time') === '60 min', await row('Garage-to-garage drive time'));
  check('synthetic · the 10-minute delay is shown as already inside, not added', await row('Rush-hour delay, already inside these times') === '10 min', await row('Rush-hour delay, already inside these times'));
  check('synthetic · hourly quote at $120: trip time $60.00, garage to garage $120.00', await row('Bill trip time only') === '$60.00' && await row('Bill garage to garage') === '$120.00', [await row('Bill trip time only'), await row('Bill garage to garage')]);
  check('synthetic · a toll the map did not send reads "Unknown", never $0.00', await row('Tolls, car-rate estimate') === 'Unknown', await row('Tolls, car-rate estimate'));
  check('live route · "Source: Google Maps" on the route box only, never on the quote box', c.route === 1 && c.quote === 0 && /Source: ?Google Maps/.test(c.legs) && !/Google/.test(c.quoteText), c);

  await page.fill('#q-buf', '15'); await settle(page); c = await chips();
  check('owner buffer · 15 extra minutes leave the drive times at 30 and 60', await row('Passenger drive time') === '30 min' && await row('Garage-to-garage drive time') === '60 min', null);
  check('owner buffer · added one time to each hourly quote: $90.00 and $150.00, and the note says so', await row('Bill trip time only') === '$90.00' && await row('Bill garage to garage') === '$150.00' && /plus your own 15 extra minutes, added one time/.test(c.quoteText), c.quoteText);
  await page.fill('#q-buf', '0');

  await go('fallback'); c = await chips();
  check('typed route, lookup failed · "We couldn\'t check that" with Try again and View an example', /We couldn't check that/.test(c.legs) && /Try again/.test(c.legs) && /View an example/.test(c.legs), c.legs);
  check('typed route, lookup failed · the old route, quote and credit are cleared', !/min|Google|Source/.test(c.legs) && await row('Bill trip time only') === '—' && c.route === 0, c);
  await page.click('#w-legs button[data-act="example"]'); await settle(page); c = await chips();
  check('typed route, lookup failed · the example shows only after the tap, labeled, no chip', /^Example only · No live lookup/i.test(c.legs) && c.route === 0, c.legs.slice(0, 60));
  check('calculator · 0 console errors', seen.errors.length === 0, seen.errors);
  await close();
}

// ---------------------------------------------------------------- 2c · speed audit
console.log('— 2c · speed audit (ai100x.ai/tools/shop-speed-and-missed-call-leak-audit/)');
{
  // what the server sent for an example before today: made-up numbers beside the typed website and a provider credit
  const OLD_EXAMPLE = (site) => ({ ok: true, action: 'speed', mode: 'preset', live: false, example: true, attribution: 'Google PageSpeed Insights', site: site || 'https://example-shop.com',
    performanceScore: 54, seoScore: 83, labLcpMs: 5200, fieldLcpMs: 3900, fieldInpMs: 240, fieldCls: 0.08 });
  const LIVE = { ok: true, action: 'speed', mode: 'live', live: true, example: false, site: 'https://myshop-example.com', checkedAt: '2026-12-27T21:41:00.000Z' };
  let next = 'example';
  const answers = (kind, body) => {
    if (kind !== 'suite' || body.action !== 'speed') return { ok: true };
    if (!body.url) return OLD_EXAMPLE('');
    if (next === 'example') return OLD_EXAMPLE('https://myshop-example.com');
    if (next === 'lab') return Object.assign({}, LIVE, { attribution: 'Google PageSpeed Insights', performanceScore: 61, seoScore: 92, labLcpMs: 3100, fieldLcpMs: null, fieldInpMs: null, fieldCls: null });
    if (next === 'field') return Object.assign({}, LIVE, { attribution: 'Chrome UX Report', cached: true, performanceScore: null, seoScore: null, labLcpMs: null, fieldLcpMs: 2300, fieldInpMs: 180, fieldCls: 0.04 });
    return { __status: 500 };
  };
  const { page, seen, close } = await open(X + '/tools/shop-speed-and-missed-call-leak-audit/', answers);
  const read = () => page.evaluate(() => { const t = (s) => { const e = document.querySelector(s); return e && !e.hidden ? e.innerText.replace(/\s+/g, ' ').trim() : ''; };
    return { heads: [...document.querySelectorAll('#tool .w-out .w-card')].filter((c) => !c.hidden).map((c) => (c.querySelector('.w-k') || {}).innerText || '').map((x) => x.replace(/\s+/g, ' ').trim()),
      lab: t('#w-speed'), field: t('#w-field'), list: t('#w-list'), labChip: (document.querySelector('#w-speed .gak-chip') || {}).innerText || '', fieldChip: (document.querySelector('#w-field .gak-chip') || {}).innerText || '',
      legend: (document.querySelector('#w-gmap legend') || {}).innerText || '' }; });
  const type = async (state) => { next = state; await page.fill('#w-site-in', 'myshop-example.com'); await page.click('#w-site button[type=submit]'); await settle(page); return read(); };

  let r = await read();
  check('three separate headings · "Homepage lab test", "Sitewide phone visits", "Your listing checklist"', /^Homepage lab test/i.test(r.heads[0]) && /^Sitewide phone visits/i.test(r.heads[1]) && /^Your listing checklist$/i.test(r.heads[2]), r.heads);
  check('listing checklist · manual answers, named as the owner\'s own, with no score claimed from Google', /from your own answers/.test(r.list) && /^Your listing checklist/i.test(r.legend) && !/Google/.test(r.list), [r.list, r.legend]);
  check('example · both speed boxes read "Example only · No live lookup"', /^Example only · No live lookup/i.test(r.lab) && /^Example only · No live lookup/i.test(r.field), [r.lab.slice(0, 60), r.field.slice(0, 60)]);
  check('example · 0 provider credits and no website name in either box', r.labChip === '' && r.fieldChip === '' && !/Google|Chrome|Source:|example-shop|\.com/.test(r.lab + r.field), [r.lab, r.field]);
  check('example · lab number in the lab box (5.2 seconds), visitor number in the visits box (3.9 seconds)', /5\.2 seconds/.test(r.lab) && !/3\.9/.test(r.lab) && /3\.9 seconds/.test(r.field) && !/5\.2/.test(r.field), [r.lab, r.field]);

  r = await type('example');
  check('typed website, lookup failed · "We couldn\'t check that" with Try again and View an example', /We couldn't check that/.test(r.lab) && /Try again/.test(r.lab) && /View an example/.test(r.lab), r.lab);
  check('typed website, lookup failed · made-up numbers never sit beside the typed website, and no credit', !/myshop|seconds|of 100|Google|Chrome/.test(r.lab + r.field) && r.labChip === '' && r.fieldChip === '', r);

  r = await type('lab');
  check('live, lab only · lab box shows 3.1 seconds, the website, the check time and "Source: Google PageSpeed Insights"', /Homepage lab test · myshop-example\.com/i.test(r.lab) && /3\.1 seconds/.test(r.lab) && /Checked /.test(r.lab) && /Google PageSpeed Insights/.test(r.labChip), r);
  check('live, lab only · visits box reads "Not enough data" with no credit', /Not enough data/.test(r.field) && r.fieldChip === '', r.field);

  r = await type('field');
  check('live, visits only · visits box shows 2.3 seconds and "Source: Chrome UX Report"', /Sitewide phone visits · myshop-example\.com/i.test(r.field) && /2\.3 seconds/.test(r.field) && /180 milliseconds/.test(r.field) && /Chrome UX Report/.test(r.fieldChip), r);
  check('live, visits only · lab box reads "Not enough data" with no credit, and a saved answer says when it was checked', /Not enough data/.test(r.lab) && r.labChip === '' && /Saved result, checked /.test(r.lab), r.lab);
  check('speed audit · 0 console errors', seen.errors.length === 0, seen.errors);
  await close();
}

// ---------------------------------------------------------------- storm page (shares the calculator script)
console.log('— shared script on aivoiceagency.ai/tools/storm-weather-call-surge-readiness/');
{
  let live = false;
  const answers = (kind, body) => kind === 'suite' && body.action === 'weather'
    ? { ok: true, action: 'weather', mode: live ? 'live' : 'preset', live, example: !live, attribution: live ? 'National Weather Service' : 'Google Maps', label: 'Milwaukee, WI', temperatureF: 24, feelsLikeF: 15, conditionText: 'Light snow', rain: false, snow: true, windGustMph: 21, alerts: {}, alertTitles: [] }
    : { ok: true };
  const { page, seen, close } = await open(AVA + '/tools/storm-weather-call-surge-readiness/', answers);
  const wx = () => page.evaluate(() => ({ t: document.querySelector('#w-wx').innerText.replace(/\s+/g, ' ').trim(), chips: document.querySelectorAll('#w-wx .gak-chip').length }));
  let w = await wx();
  check('weather example · labeled, with 0 provider credits (the server still sends a credit string)', /^Example only · No live lookup/i.test(w.t) && w.chips === 0 && !/Source:|Google/.test(w.t), w);
  live = true; await page.click('#w-city [data-preset="madison"]'); await settle(page); w = await wx();
  check('weather live · the real source is credited in the box', w.chips === 1 && /Source: ?National Weather Service/.test(w.t) && !/Example only/.test(w.t), w);
  check('storm page · 0 console errors', seen.errors.length === 0, seen.errors);
  await close();
}

// ---------------------------------------------------------------- render sweep
console.log('— render sweep · 390x844 and 1440x900 · 0 console errors · 0 sideways scroll');
{
  const PAGES = [[AVA, '/tools/solar-roofing-5-second-lead-callback/'], [AVA, '/tools/service-area-checker/'], [AVA, '/tools/storm-weather-call-surge-readiness/'], [AVA, '/tools/missed-call-csr-calculator/'],
    [AVA, '/tools/jobber-missed-calls/'], [X, '/tools/shop-speed-and-missed-call-leak-audit/'], [AIC, '/tools/limo-toll-and-deadhead-quote-calculator/'], [AIC, '/preview-motion/']];
  const down = () => ({ __status: 500 });
  for (const [w, h, name] of [[390, 844, 'ch390'], [1440, 900, 'ch1440']]) {
    for (const [base, path] of PAGES) {
      const { page, seen, close } = await open(base + path, down, { width: w, height: h });
      const m = await page.evaluate(() => { const d = document.documentElement; return { over: d.scrollWidth - d.clientWidth, fn: document.body.innerText.includes('function ') }; });
      check(name + ' ' + new URL(base).port + path + ' · over=' + m.over + ' errors=' + seen.errors.length, m.over <= 0 && seen.errors.length === 0 && !m.fn, { m, e: seen.errors });
      await close();
    }
  }
}

await browser.close();
console.log('\nRESULT  ' + pass + ' passed · ' + fail + ' failed · 0 Google calls · $0');
process.exit(fail ? 1 : 0);
