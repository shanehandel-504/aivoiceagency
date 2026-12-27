// /api/google-pro-suite · four small Google lookups for aivoiceagency.ai, ai100x.ai and aichauffeur.ai.
// Plain Node, no packages. It only looks things up: it never sends, calls or books anything.
//
//   { action: 'weather', metro: 'milwaukee' }  or  { action: 'weather', lat, lng }
//       -> temperature, rain / snow / wind flags, active hail / freeze / heat alerts, one plain sentence (say)
//          Weather API currentConditions:lookup + publicAlerts:lookup. 20-minute cache per metro (or per
//          lat/lng rounded to 0.1 degree), so a cached hit answers in a few milliseconds.
//          Backup: when that weather call is off, errors, is refused (403 / not enabled) or no key exists, the
//          answer comes from the US National Weather Service (api.weather.gov, no key, $0): points -> stations ->
//          latest observation + hourly forecast + active alerts, about 2.5 s per call, never throws. Same shape,
//          plus `source` ('google' | 'nws' | 'preset'), an `hourly` list and up to 3 `alertList` items on nws.
//          Points outside the US (NWS 404) fall back to the preset as before.
//   { action: 'routes', garage, pickup, drop }  (addresses)  or  { action: 'routes', preset: 'phoenix' }
//       -> garage -> pickup -> drop -> garage miles and minutes per leg, deadhead miles, rush buffer, tolls
//          Routes API computeRoutes, TRAFFIC_AWARE_OPTIMAL, extraComputations ["TOLLS"] (one call, 3 legs)
//          TOLL RULE (Dec 22 2026): tollsUsd is Google's estimate for a passenger car. It is not a fleet or commercial
//          rate. Every routes answer says so (tollsBasis, tollsInFare: false, tollsNote). A page may show it on its own
//          labeled line. No page and no caller of this file may add it into a fare or a quote.
//   { action: 'aerial', address }
//       -> a ready-made aerial video of the place, if one exists. Aerial View lookupVideo ONLY.
//          This file never calls renderVideo (that starts a paid render job).
//   { action: 'speed', url: 'https://owner-site.com' }
//       -> phone speed of an owner's site: PageSpeed Insights v5 (lab) + Chrome UX Report (field). 6-hour cache.
//
//   Box #2 pill names (aliases; the four names above keep working):
//     aerial_drone_view -> aerial · tolls_and_deadhead -> routes · weather_surge -> weather · shop_speed_leak -> speed
//   The answer's `action` is always the canonical name; `pill` echoes the alias when one was used.
//
// GET with no action returns status only ({ live, caps, browserMaps }). GET ?action=weather&metro=madison works too.
// browserMaps is true only when GOOGLE_MAPS_BROWSER_KEY is set, and only then the status also carries that key
// as `browserKey` (a referrer-restricted browser key is public by design; it is what the Maps JS API needs to
// draw <gmp-map-3d>). GOOGLE_MAPS_SERVER_KEY and GEMINI_API_KEY are never sent to a browser.
//
// CORS: a browser Origin on ALLOW (for example https://aichauffeur.ai) gets Access-Control-Allow-Origin for that
// exact origin, Vary: Origin, and an OPTIONS preflight answer (GET, POST, OPTIONS · Content-Type, X-Agent-Token).
//
// $0 by default. With no GOOGLE_MAPS_SERVER_KEY it never calls Google and answers at once from a preset,
// marked example: true with a 'Typical example' note. A preset is never a claim about a real place or site.
// With the key, live calls are capped per Pacific day (CAPS, in Google requests) and 20 per IP per 10 min.
// SHARED COUNT (Dec 22 2026): every Google request is set aside in ONE shared count first (api/_maps/counter.js, the
// same count api/maps-quote.js and api/maps-twist.js use). The room for a day is the stricter of the daily cap and
// floor(max(0, free a month - used this month - reserve) / days left in the month). No shared store, a store that does
// not answer, or no room left all mean the same thing: the labeled example (or the $0 weather backup) answers and
// Google is not called. Hard daily quotas in Google Cloud Console stay the real stop.
// The key is only read from env; it is never logged, echoed or sent anywhere but Google.
//
// Every answer carries `attribution`. The page that shows it must print it in the same box
// (assets/js/google-attribution-kit.js), and print `caption` under any aerial video.
//
// PHONE AGENT USE (documented only; nothing here is wired to any phone agent):
//   A phone agent's custom tool can call, mid-call, server to server:
//     POST https://aivoiceagency.ai/api/google-pro-suite
//     Content-Type: application/json
//     X-Agent-Token: <the value of GOOGLE_SUITE_AGENT_TOKEN, if that env var is ever set>
//     { "action": "weather", "metro": "milwaukee" }      or      { "action": "weather", "lat": 43.04, "lng": -87.91 }
//   and read back the `say` field. Callers with no Origin header get cached, $0 weather-service backup or preset
//   answers; paid live lookups need an allowed site Origin or the agent token. A browser Origin that is not on
//   ALLOW gets 403.
'use strict';
const crypto = require('crypto');

const ALLOW = ['aivoiceagency.ai', 'www.aivoiceagency.ai', 'ai100x.ai', 'www.ai100x.ai', 'aichauffeur.ai', 'www.aichauffeur.ai'];
// Daily caps in Google requests (Worker 11 numbers; speed held to 250, inside the 30-250 house range).
const CAPS = { weather: 250, routes: 30, aerial: 150, speed: 250 };
const UNITS = { weather: 2, routes: 1, aerial: 1, speed: 1 }; // weather = current conditions + alerts · speed = one check, one request to each of two free Google services that are not on the Maps bill
const TTL = { weather: 20 * 60000, aerial: 30 * 60000, speed: 6 * 3600000 };
const IP_MAX = 20, IP_WINDOW = 600000;
const hits = new Map();
const cache = new Map();

const METROS = {
  milwaukee: { label: 'Milwaukee, WI', lat: 43.04, lng: -87.91, cold: true },
  madison: { label: 'Madison, WI', lat: 43.07, lng: -89.4, cold: true },
  'green-bay': { label: 'Green Bay, WI', lat: 44.51, lng: -88.01, cold: true },
  chicago: { label: 'Chicago, IL', lat: 41.88, lng: -87.63, cold: true },
  phoenix: { label: 'Phoenix-Scottsdale, AZ', lat: 33.45, lng: -112.07, cold: false },
  addison: { label: 'Addison-Dallas, TX', lat: 32.96, lng: -96.83, cold: false },
  'san-diego': { label: 'San Diego, CA', lat: 32.72, lng: -117.16, cold: false },
  denver: { label: 'Denver, CO', lat: 39.74, lng: -104.99, cold: true }
};
const ROUTE_PRESETS = {
  phoenix: { garage: 'Scottsdale fleet garage', pickup: 'Phoenix airport, Terminal 4', drop: 'North Scottsdale resort',
    legs: [{ miles: 17.4, minutes: 24 }, { miles: 31.2, minutes: 38 }, { miles: 11.8, minutes: 17 }], rushMinutes: 9, tollsUsd: 0 },
  chicago: { garage: 'Elk Grove Village fleet garage', pickup: "O'Hare airport, Terminal 1", drop: 'Downtown Chicago hotel',
    legs: [{ miles: 6.2, minutes: 13 }, { miles: 17.9, minutes: 41 }, { miles: 22.6, minutes: 37 }], rushMinutes: 19, tollsUsd: 4.1 },
  milwaukee: { garage: 'Milwaukee fleet garage', pickup: 'Milwaukee airport', drop: 'Lake Geneva resort',
    legs: [{ miles: 8.3, minutes: 14 }, { miles: 51.7, minutes: 58 }, { miles: 47.9, minutes: 55 }], rushMinutes: 7, tollsUsd: 0 }
};
// Box #2 pill names -> the four canonical actions.
const ALIASES = { aerial_drone_view: 'aerial', tolls_and_deadhead: 'routes', weather_surge: 'weather', shop_speed_leak: 'speed' };
const EXAMPLE_NOTE = 'Example only · No live lookup';

// ---- small helpers
const own = (o, k) => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined); // a typed name only ever finds our own rows
function hostOf(v) { try { return new URL(v).hostname; } catch (e) { return ''; } }
function ipOk(ip) {
  const now = Date.now(); const rec = hits.get(ip) || { n: 0, t: now };
  if (now - rec.t > IP_WINDOW) { rec.n = 0; rec.t = now; }
  rec.n += 1; hits.set(ip, rec); if (hits.size > 5000) hits.clear();
  return rec.n <= IP_MAX;
}
const clean = (s, n) => String(s == null ? '' : s).replace(/[<>{}\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n || 90);
const num = v => { const n = Number(v); return Number.isFinite(n) ? n : NaN; };
const miles = m => Math.round(((Number(m) || 0) / 1609.344) * 10) / 10;
const mins = d => Math.max(0, Math.round(parseInt(String(d || '0s'), 10) / 60));
function cacheGet(k) { const e = cache.get(k); if (!e) return null; if (Date.now() - e.t > e.ttl) { cache.delete(k); return null; } return e; }
function cachePut(k, v, ttl) { if (cache.size > 2000) cache.clear(); cache.set(k, { t: Date.now(), ttl, v }); }
function sameSecret(a, b) {
  if (!a || !b) return false;
  const x = crypto.createHash('sha256').update(String(a)).digest(); const y = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
}

async function getJson(url, opts, ms) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms || 6000);
  try { const r = await fetch(url, Object.assign({ signal: ctl.signal }, opts || {})); return { status: r.status, json: r.ok ? await r.json() : null }; }
  catch (e) { return { status: 0, json: null }; } finally { clearTimeout(t); }
}

// The ONE shared count (api/_maps/counter.js). take('weather') answers true only when every Google request the lookup
// needs is set aside in the shared store. Anything else answers false and the caller uses its example or $0 backup.
const meter = require('./_maps/counter').create('p', CAPS);
const take = sku => meter.take({ [sku]: UNITS[sku] });
// What every routes answer says about its toll number, so no page or caller folds it into a fare.
const TOLL_FACTS = { tollsBasis: 'passenger-car estimate', tollsInFare: false,
  tollsNote: 'Car-rate toll estimate. Shown on its own line. Your fare comes from your own rate.' };

// ---- weather
function weatherSay(r) {
  const parts = [(r.example ? 'Typical example: it is ' : 'It is ') + r.temperatureF + ' degrees and ' + r.conditionText.toLowerCase() + ' in ' + r.label + ' right now.'];
  const a = []; if (r.alerts.hail) a.push('hail'); if (r.alerts.freeze) a.push('freeze'); if (r.alerts.heat) a.push('heat');
  if (a.length) parts.push('A ' + a.join(' and ') + ' alert is active.');
  else if (r.wind) parts.push('It is windy.');
  return parts.join(' ');
}
function presetWeather(metroKey, label) {
  const m = own(METROS, metroKey) || METROS.milwaukee; const cold = m.cold;
  const r = { ok: true, action: 'weather', mode: 'preset', live: false, example: true, source: 'preset', note: EXAMPLE_NOTE, attribution: 'Google Maps',
    label: label || m.label, temperatureF: cold ? 24 : 71, feelsLikeF: cold ? 15 : 71,
    conditionType: cold ? 'LIGHT_SNOW' : 'CLEAR', conditionText: cold ? 'Light snow' : 'Clear',
    rain: false, snow: cold, wind: false, windGustMph: cold ? 21 : 6,
    alerts: { hail: false, freeze: cold, heat: false }, alertTitles: cold ? ['Hard freeze warning'] : [] };
  r.say = weatherSay(r); return r;
}
async function liveWeather(lat, lng, label, key) {
  const loc = 'location.latitude=' + lat + '&location.longitude=' + lng + '&key=' + encodeURIComponent(key);
  const [cur, al] = await Promise.all([
    getJson('https://weather.googleapis.com/v1/currentConditions:lookup?unitsSystem=IMPERIAL&' + loc, null, 4000),
    getJson('https://weather.googleapis.com/v1/publicAlerts:lookup?' + loc, null, 4000)
  ]);
  const w = cur.json; if (!w || !w.temperature) return null;
  const type = String((w.weatherCondition && w.weatherCondition.type) || 'CLEAR');
  const gust = num(w.wind && w.wind.gust && w.wind.gust.value); const speed = num(w.wind && w.wind.speed && w.wind.speed.value);
  const alerts = ((al.json && (al.json.weatherAlerts || al.json.alerts)) || []).slice(0, 10);
  const titles = alerts.map(x => clean((x.alertTitle && x.alertTitle.text) || x.eventType || '', 80)).filter(Boolean);
  const blob = alerts.map(x => ((x.eventType || '') + ' ' + ((x.alertTitle && x.alertTitle.text) || ''))).join(' ').toUpperCase();
  const r = { ok: true, action: 'weather', mode: 'live', live: true, example: false, source: 'google', attribution: 'Google Maps', label,
    temperatureF: Math.round(num(w.temperature.degrees)), feelsLikeF: Math.round(num((w.feelsLikeTemperature || w.temperature).degrees)),
    conditionType: type, conditionText: clean((w.weatherCondition && w.weatherCondition.description && w.weatherCondition.description.text) || type.replace(/_/g, ' '), 40),
    rain: /RAIN|SHOWER|DRIZZLE|THUNDER/.test(type), snow: /SNOW|FLURR|SLEET|ICE|BLIZZARD|HAIL/.test(type),
    wind: /WIND/.test(type) || (gust || speed || 0) >= 30, windGustMph: Math.round(gust || speed || 0),
    alerts: { hail: /HAIL|SEVERE THUNDER/.test(blob), freeze: /FREEZE|FROST|WIND CHILL|WINTER|ICE STORM|BLIZZARD/.test(blob), heat: /HEAT/.test(blob) },
    alertTitles: titles };
  r.say = weatherSay(r); return r;
}

// ---- weather backup: US National Weather Service (api.weather.gov). No key, $0, never throws.
const NWS = 'https://api.weather.gov';
const NWS_HEADERS = { 'User-Agent': 'AIVoiceAgency/2027', Accept: 'application/geo+json' };
const NWS_MS = 2500;
const NWS_POINT_TTL = 24 * 3600000, NWS_MISS_TTL = 6 * 3600000; // grid + station change rarely; a non-US point stays non-US
const nwsGet = url => getJson(url, { headers: NWS_HEADERS }, NWS_MS);
const toF = q => { const v = num(q && q.value); if (q == null || q.value == null || !Number.isFinite(v)) return NaN; return /degF/i.test(q.unitCode || '') ? v : v * 9 / 5 + 32; };
const toMph = q => { const v = num(q && q.value); if (q == null || q.value == null || !Number.isFinite(v)) return NaN; const u = String(q.unitCode || ''); return /m_s-1/.test(u) ? v * 2.23694 : /km_h-1/.test(u) ? v / 1.609344 : v; };
async function nwsPoint(lat, lng) {
  const pk = 'np:' + lat + ',' + lng; const hit = cacheGet(pk);
  if (hit) return hit.v;
  const p = await nwsGet(NWS + '/points/' + lat + ',' + lng);
  if (p.status === 404) { cachePut(pk, { miss: true }, NWS_MISS_TTL); return { miss: true }; }
  const pr = p.json && p.json.properties; if (!pr || !pr.forecastHourly) return null;
  const rl = (pr.relativeLocation && pr.relativeLocation.properties) || {};
  const st = pr.observationStations ? await nwsGet(pr.observationStations) : { json: null };
  const f = st.json && st.json.features && st.json.features[0];
  const point = { hourlyUrl: pr.forecastHourly, station: (f && (f.id || (f.properties && f.properties['@id']))) || '',
    grid: { id: pr.gridId || '', x: pr.gridX, y: pr.gridY }, city: clean(rl.city, 40), state: clean(rl.state, 4) };
  cachePut(pk, point, NWS_POINT_TTL); return point;
}
async function nwsWeather(latIn, lngIn, label) {
  try {
    const lat = Math.round(latIn * 1e4) / 1e4, lng = Math.round(lngIn * 1e4) / 1e4;
    const alertsP = nwsGet(NWS + '/alerts/active?point=' + lat + ',' + lng);
    const pt = await nwsPoint(lat, lng);
    if (!pt || pt.miss) return null; // outside the US or the service is down: caller keeps the old behavior
    const [obs, hr, al] = await Promise.all([pt.station ? nwsGet(pt.station + '/observations/latest') : { json: null }, nwsGet(pt.hourlyUrl), alertsP]);
    const o = (obs.json && obs.json.properties) || {};
    const periods = ((hr.json && hr.json.properties && hr.json.properties.periods) || []).slice(0, 4);
    const hourly = periods.map(p => ({ time: clean(p.startTime, 30),
      temperatureF: Math.round(/C/i.test(p.temperatureUnit || 'F') ? num(p.temperature) * 9 / 5 + 32 : num(p.temperature)),
      shortForecast: clean(p.shortForecast, 60),
      precipChance: p.probabilityOfPrecipitation && p.probabilityOfPrecipitation.value != null ? Math.round(num(p.probabilityOfPrecipitation.value)) : null }))
      .filter(h => Number.isFinite(h.temperatureF));
    let tF = toF(o.temperature);
    if (!Number.isFinite(tF) && hourly[0]) tF = hourly[0].temperatureF;
    if (!Number.isFinite(tF)) return null;
    const feels = [toF(o.windChill), toF(o.heatIndex)].find(Number.isFinite);
    const text = clean(o.textDescription, 40) || (hourly[0] && clean(hourly[0].shortForecast, 40)) || 'Clear';
    const type = text.toUpperCase().replace(/[^A-Z]+/g, '_').replace(/^_|_$/g, '') || 'CLEAR';
    const gust = toMph(o.windGust), speed = toMph(o.windSpeed);
    const feats = ((al.json && al.json.features) || []).map(x => x.properties || {}).filter(x => x.event);
    const alertList = feats.slice(0, 3).map(x => ({ event: clean(x.event, 60), severity: clean(x.severity, 20), headline: clean(x.headline, 160) }));
    const blob = feats.map(x => x.event + ' ' + (x.headline || '')).join(' ').toUpperCase();
    const place = label || (pt.city ? pt.city + (pt.state ? ', ' + pt.state : '') : lat.toFixed(1) + ', ' + lng.toFixed(1));
    const r = { ok: true, action: 'weather', mode: 'live', live: true, example: false, source: 'nws', attribution: 'National Weather Service', label: place,
      temperatureF: Math.round(tF), feelsLikeF: Math.round(Number.isFinite(feels) ? feels : tF),
      conditionType: type, conditionText: text,
      rain: /RAIN|SHOWER|DRIZZLE|THUNDER/.test(type), snow: /SNOW|FLURR|SLEET|ICE|BLIZZARD|HAIL/.test(type),
      wind: /WIND|BREEZ/.test(type) || (gust || speed || 0) >= 30, windGustMph: Math.round(gust || speed || 0),
      alerts: { hail: /HAIL|SEVERE THUNDER/.test(blob), freeze: /FREEZE|FROST|WIND CHILL|WINTER|ICE STORM|BLIZZARD/.test(blob), heat: /HEAT/.test(blob) },
      alertTitles: alertList.map(x => x.event), alertList, hourly, grid: pt.grid };
    r.say = weatherSay(r); return r;
  } catch (e) { return null; }
}

// ---- routes (garage -> pickup -> drop -> garage, one call)
function routeShape(legs, extra) {
  const [out, loaded, back] = legs;
  const deadhead = Math.round((out.miles + back.miles) * 10) / 10;
  return Object.assign({
    legs: { outboundDeadhead: out, loadedTrip: loaded, returnDeadhead: back },
    totalMiles: Math.round((out.miles + loaded.miles + back.miles) * 10) / 10,
    totalMinutes: out.minutes + loaded.minutes + back.minutes,
    deadheadMiles: deadhead, deadheadHeavy: deadhead > loaded.miles * 1.15
  }, extra);
}
// fallback = a typed route (or website, below) was asked for and could not be looked up. The calculators show
// "We couldn't check that" for it and put an example on screen only after a tap.
function presetRoutes(key, fallback) {
  const p = own(ROUTE_PRESETS, key) || ROUTE_PRESETS.phoenix;
  return routeShape(p.legs, Object.assign({ ok: true, action: 'routes', mode: 'preset', live: false, example: true, note: EXAMPLE_NOTE, attribution: 'Google Maps',
    garage: p.garage, pickup: p.pickup, drop: p.drop, rushBufferMinutes: p.rushMinutes, tollsUsd: p.tollsUsd, tollsKnown: true }, TOLL_FACTS, fallback ? { fallback: true } : null));
}
async function liveRoutes(garage, pickup, drop, key) {
  const r = await getJson('https://routes.googleapis.com/directions/v2:computeRoutes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key,
      'X-Goog-FieldMask': 'routes.duration,routes.staticDuration,routes.legs.distanceMeters,routes.legs.duration,routes.travelAdvisory.tollInfo' },
    body: JSON.stringify({ origin: { address: garage }, destination: { address: garage }, intermediates: [{ address: pickup }, { address: drop }],
      travelMode: 'DRIVE', routingPreference: 'TRAFFIC_AWARE_OPTIMAL', extraComputations: ['TOLLS'],
      routeModifiers: { vehicleInfo: { emissionType: 'GASOLINE' } }, units: 'IMPERIAL' })
  }, 6000);
  const route = r.json && r.json.routes && r.json.routes[0];
  if (!route || !route.legs || route.legs.length !== 3) return null;
  // TRAFFIC_AWARE_OPTIMAL: each leg's duration is already timed in traffic. rushBufferMinutes below is how much of the
  // whole run is delay (duration minus staticDuration). It is a fact to show, already inside the legs: never add it again.
  const legs = route.legs.map(l => ({ miles: miles(l.distanceMeters), minutes: mins(l.duration) }));
  const toll = route.travelAdvisory && route.travelAdvisory.tollInfo;
  const price = toll && toll.estimatedPrice && toll.estimatedPrice[0];
  const tollsUsd = price ? Math.round((Number(price.units || 0) + Number(price.nanos || 0) / 1e9) * 100) / 100 : 0;
  return routeShape(legs, Object.assign({ ok: true, action: 'routes', mode: 'live', live: true, example: false, attribution: 'Google Maps', garage, pickup, drop,
    rushBufferMinutes: Math.max(0, mins(route.duration) - mins(route.staticDuration || route.duration)), trafficIncluded: true, tollsUsd, tollsKnown: !!price }, TOLL_FACTS));
}

// ---- aerial (lookupVideo only)
function aerialCaption(place) { return 'Photorealistic aerial view of ' + place + ' provided by Google Maps.'; }
function presetAerial(place) {
  return { ok: true, action: 'aerial', mode: 'preset', live: false, example: true, note: EXAMPLE_NOTE, attribution: 'Google Maps',
    place, found: false, state: 'EXAMPLE', video: null, caption: aerialCaption(place) };
}
async function liveAerial(place, key) {
  const r = await getJson('https://aerialview.googleapis.com/v1/videos:lookupVideo?address=' + encodeURIComponent(place) + '&key=' + encodeURIComponent(key), null, 5000);
  if (r.status === 404) return { ok: true, action: 'aerial', mode: 'live', live: true, example: false, attribution: 'Google Maps', place, found: false, state: 'NOT_FOUND', video: null, caption: aerialCaption(place) };
  const d = r.json; if (!d) return null;
  const u = d.uris || {}; const hi = u.MP4_HIGH || u.MP4_MEDIUM || {}; const img = u.IMAGE || {};
  const ready = d.state === 'ACTIVE' && !!(hi.landscapeUri || hi.portraitUri);
  return { ok: true, action: 'aerial', mode: 'live', live: true, example: false, attribution: 'Google Maps', place, found: ready, state: d.state || 'UNKNOWN',
    video: ready ? { landscape: hi.landscapeUri || '', portrait: hi.portraitUri || hi.landscapeUri || '', posterLandscape: img.landscapeUri || '', posterPortrait: img.portraitUri || img.landscapeUri || '' } : null,
    caption: aerialCaption(place) };
}

// ---- speed (PageSpeed Insights v5 + Chrome UX Report)
function siteOrigin(v) {
  let u; try { u = new URL(/^https?:\/\//i.test(v) ? v : 'https://' + v); } catch (e) { return ''; }
  const h = u.hostname.toLowerCase();
  if (!/^https?:$/.test(u.protocol) || !h.includes('.') || /^[\d.]+$/.test(h) || h.includes(':') || /(^|\.)(localhost|local|internal)$/.test(h)) return '';
  return u.protocol + '//' + h;
}
function speedVerdict(lcpMs) { return lcpMs <= 2500 ? 'fast' : lcpMs <= 4000 ? 'needs work' : 'slow'; }
// An example never carries the website the visitor typed: made-up numbers must not sit beside a real name.
function presetSpeed(fallback) {
  const r = { ok: true, action: 'speed', mode: 'preset', live: false, example: true, note: EXAMPLE_NOTE, attribution: 'Google PageSpeed Insights',
    site: 'https://example-shop.com', performanceScore: 54, seoScore: 83, labLcpMs: 5200, fieldLcpMs: 3900, fieldInpMs: 240, fieldCls: 0.08 };
  if (fallback) r.fallback = true;
  r.verdict = speedVerdict(r.fieldLcpMs); return r;
}
async function liveSpeed(site, key) {
  const [psi, crux] = await Promise.all([
    getJson('https://www.googleapis.com/pagespeedonline/v5/runPagespeed?strategy=mobile&category=performance&category=seo&url=' + encodeURIComponent(site) + '&key=' + encodeURIComponent(key), null, 8000),
    getJson('https://chromeuxreport.googleapis.com/v1/records:queryRecord?key=' + encodeURIComponent(key), {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ origin: site, formFactor: 'PHONE' })
    }, 3000)
  ]);
  const lh = psi.json && psi.json.lighthouseResult; const m = crux.json && crux.json.record && crux.json.record.metrics;
  if (!lh && !m) return null;
  const p75 = k => (m && m[k] && m[k].percentiles ? num(m[k].percentiles.p75) : NaN);
  const score = k => (lh && lh.categories && lh.categories[k] && lh.categories[k].score != null ? Math.round(lh.categories[k].score * 100) : null);
  const labLcp = lh && lh.audits && lh.audits['largest-contentful-paint'] ? Math.round(num(lh.audits['largest-contentful-paint'].numericValue)) : null;
  const r = { ok: true, action: 'speed', mode: 'live', live: true, example: false, attribution: lh && m ? 'Google PageSpeed Insights and Chrome UX Report' : (lh ? 'Google PageSpeed Insights' : 'Chrome UX Report'),
    site, checkedAt: new Date().toISOString(),   // kept with a saved answer, so the page can say when the check ran
    performanceScore: score('performance'), seoScore: score('seo'), labLcpMs: labLcp,
    fieldLcpMs: Number.isFinite(p75('largest_contentful_paint')) ? p75('largest_contentful_paint') : null,
    fieldInpMs: Number.isFinite(p75('interaction_to_next_paint')) ? p75('interaction_to_next_paint') : null,
    fieldCls: Number.isFinite(p75('cumulative_layout_shift')) ? p75('cumulative_layout_shift') : null };
  r.verdict = speedVerdict(r.fieldLcpMs || r.labLcpMs || 0); return r;
}

// ---- request plumbing
async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  const chunks = []; let len = 0;
  for await (const c of req) { len += c.length; if (len > 4000) throw new Error('too big'); chunks.push(c); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}
function send(res, code, obj) { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(obj)); }

async function run(body, ctx) {
  const asked = String(body.action || '');
  const action = own(ALIASES, asked) || asked;
  const { key, canLive, ip } = ctx;
  const live = sku => key && canLive && ipOk(ip) && take(sku);

  if (action === 'weather') {
    const metroKey = clean(body.metro || body.preset, 20).toLowerCase();
    const metro = own(METROS, metroKey);
    const lat = metro ? metro.lat : num(body.lat), lng = metro ? metro.lng : num(body.lng);
    const hasPoint = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
    if (!hasPoint) return presetWeather(metroKey);
    const given = metro ? metro.label : clean(body.label, 60);
    const label = given || (lat.toFixed(1) + ', ' + lng.toFixed(1));
    const ck = 'w:' + (metro ? metroKey : lat.toFixed(1) + ',' + lng.toFixed(1));
    const hit = cacheGet(ck);
    if (hit) return Object.assign({}, hit.v, { cached: true, ageSeconds: Math.round((Date.now() - hit.t) / 1000) });
    if (!ipOk(ip)) return presetWeather(metro ? metroKey : (lat < 37 ? 'phoenix' : 'milwaukee'), label);
    // Primary: the keyed weather call (allowed site Origin or agent token, inside the daily cap).
    if (key && canLive && await take('weather')) {
      const r = await liveWeather(Math.round(lat * 100) / 100, Math.round(lng * 100) / 100, label, key);
      if (r) { cachePut(ck, r, TTL.weather); return Object.assign({ cached: false }, r); }
    }
    // Backup ($0, no key): off, refused (403 / not enabled), errored, over the cap, or no key at all.
    const b = await nwsWeather(lat, lng, given);
    if (b) { cachePut(ck, b, TTL.weather); return Object.assign({ cached: false }, b); }
    return presetWeather(metro ? metroKey : (lat < 37 ? 'phoenix' : 'milwaukee'), label);
  }
  if (action === 'routes') {
    const preset = clean(body.preset, 20).toLowerCase();
    const garage = clean(body.garage, 140), pickup = clean(body.pickup, 140), drop = clean(body.drop || body.dropoff, 140);
    if (!preset && garage && pickup && drop && await live('routes')) { const r = await liveRoutes(garage, pickup, drop, key); if (r) return r; }
    return presetRoutes(preset, !preset && !!(garage && pickup && drop));
  }
  if (action === 'aerial') {
    const place = clean(body.address || body.place, 140);
    if (!place) return presetAerial('a downtown hotel');
    const ck = 'a:' + place.toLowerCase(); const hit = cacheGet(ck);
    if (hit) return Object.assign({}, hit.v, { cached: true });
    if (await live('aerial')) { const r = await liveAerial(place, key); if (r) { cachePut(ck, r, TTL.aerial); return r; } }
    return presetAerial(place);
  }
  if (action === 'speed') {
    const site = siteOrigin(clean(body.url || body.site, 200));
    if (!site) return presetSpeed(false);
    const ck = 's:' + site; const hit = cacheGet(ck);
    if (hit) return Object.assign({}, hit.v, { cached: true });
    if (await live('speed')) { const r = await liveSpeed(site, key); if (r) { cachePut(ck, r, TTL.speed); return r; } }
    return presetSpeed(true);
  }
  return null;
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const originHdr = req.headers.origin || '';
  const originHost = hostOf(originHdr);
  if (originHdr && !ALLOW.includes(originHost)) return send(res, 403, { ok: false, error: 'origin not allowed' });
  const siteHost = originHost || (ALLOW.includes(hostOf(req.headers.referer || '')) ? hostOf(req.headers.referer) : '');
  if (originHost) {
    res.setHeader('Access-Control-Allow-Origin', 'https://' + originHost); res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Agent-Token');
  }
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  const key = process.env.GOOGLE_MAPS_SERVER_KEY || '';

  let body;
  if (req.method === 'GET') {
    const q = new URL(req.url || '/', 'http://x').searchParams; body = {};
    q.forEach((v, k) => { body[k] = v; });
    if (!body.action) {
      await meter.check();
      const browserKey = process.env.GOOGLE_MAPS_BROWSER_KEY || '';
      const status = { ok: true, live: !!key, caps: CAPS, actions: Object.keys(CAPS), aliases: ALIASES, weatherBackup: 'nws',
        sharedCounter: meter.shared(), counterState: meter.state(), browserMaps: !!browserKey };
      if (browserKey) status.browserKey = browserKey;
      return send(res, 200, status);
    }
  } else if (req.method === 'POST') {
    try { body = await readJson(req) || {}; } catch (e) { return send(res, 400, { ok: false }); }
  } else return send(res, 405, { ok: false });

  const agent = sameSecret(req.headers['x-agent-token'], process.env.GOOGLE_SUITE_AGENT_TOKEN);
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  const out = await run(body, { key, canLive: !!siteHost || agent, ip });
  if (!out) return send(res, 400, { ok: false, error: 'unknown action' });
  return send(res, 200, own(ALIASES, String(body.action)) ? Object.assign({}, out, { pill: body.action }) : out);
};
module.exports.CAPS = CAPS;
module.exports.ALIASES = ALIASES;
