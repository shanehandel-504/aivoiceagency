// /api/create-web-call · the "Talk Live in Browser" button on deal rooms and /demo pages.
// Plain Node, no packages. Dec 14 2026.
//
// Takes { slug, brand } from the page, plus two optional source words (engine, landing: Dec 26 2026) that are checked
// against a strict pattern here. Nothing else from the browser is trusted or passed on.
// Hands { slug, brand, vh } to the automation named by PROSPECT_WEBCALL_URL (Vercel env). The automation looks the
// prospect up in its own private table, starts one browser call on the demo agent and returns a short-lived
// access token. vh is a one-way hash of the visitor's IP, used only by the automation's own counts.
// No keys live here or in the page. No names, numbers or notes come back to the browser: only the token,
// the call id, the connection details the browser client needs and a small check of the call's setup ({ is_known_prospect, call_channel, var_count, empty_or_bad }).
// Dec 28 2026 (Shane: "nobody gets blocked. Everybody gets a call."): the old counts of 4 starts an hour, and 2 for the Ask band, are
// gone. They counted retries and misses too, on all three sites together, so a real visitor was turned away. What is left here is one
// guard against a script: more than 5 token requests inside 10 seconds from one address wait a few seconds. Nobody is on a list, and
// nobody skips it. The same tab asking twice at once (a double tap, or a retry on top of a slow answer) gets the one answer that is
// already on its way: one token, one count. The day's cap lives in the automation, and a talk counts there only once it connected.
// Dec 27 2026 (Push to talk on every page): each request also carries channel "web_push_to_talk" (set here), entry_page
// (the page the button was pushed on), sid (a per-tab token the page makes) and test_mode. test_mode is true for an
// automated browser and for every call from a preview build, so a check never books, saves a lead or alerts the owner.
// A preview build takes calls from its own address only, so a look at a held build can be heard before it is live.
'use strict';

const crypto = require('crypto');

const ORIGINS = ['https://aivoiceagency.ai', 'https://www.aivoiceagency.ai', 'https://aichauffeur.ai', 'https://www.aichauffeur.ai',
  'https://ai100x.ai', 'https://www.ai100x.ai'];
const BURST_MAX = 5, BURST_MS = 10000;
const bursts = new Map();    // address -> the times of its token requests in the last 10 seconds
const waiting = new Map();   // one tab's request that is on its way -> its answer

// 0 = go on. More than 0 = how many milliseconds until this address may ask again. A refused request is not counted.
function burst(ip, now) {
  const t = (bursts.get(ip) || []).filter((x) => now - x < BURST_MS);
  const wait = t.length >= BURST_MAX ? BURST_MS - (now - t[0]) : 0;
  if (!wait) t.push(now);
  bursts.set(ip, t);
  if (bursts.size > 5000) for (const [k, v] of bursts) if (now - v[v.length - 1] >= BURST_MS) bursts.delete(k);
  return wait;
}

async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  const chunks = []; let len = 0;
  for await (const c of req) { len += c.length; if (len > 2000) throw new Error('too big'); chunks.push(c); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

// Where the visitor came from: an AI engine or Google, and the first page they opened. Two short words, pattern-checked,
// so the automation can put them on the call record. Anything else is dropped.
function source(body) {
  const out = {};
  const e = String((body && body.engine) || '').toLowerCase();
  const l = String((body && body.landing) || '');
  if (/^[a-z][a-z0-9_]{1,39}$/.test(e)) out.engine = e;
  if (/^\/[A-Za-z0-9/_.-]{0,99}$/.test(l)) out.landing = l;
  return out;
}

// Push to talk fields. entry_page: the path the button sits on (from the page, else from the Referer). sid: 24 small letters or digits.
function talkFields(body, req) {
  const out = { channel: 'web_push_to_talk' };
  let page = String((body && body.entry_page) || '');
  if (!page) { try { page = new URL(String(req.headers.referer || '')).pathname; } catch (e) { page = ''; } }
  if (/^\/[A-Za-z0-9/_.-]{0,99}$/.test(page)) out.entry_page = page;
  const sid = String((body && body.sid) || '');
  if (/^[a-z0-9]{24}$/.test(sid)) out.sid = sid;
  return out;
}
// A preview build of this site: its own address is the only extra origin it answers, and every call from it is a test.
function previewOrigin(origin) {
  if (process.env.VERCEL_ENV !== 'preview' || !origin) return false;
  return [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL].some((h) => !!h && origin === 'https://' + h);
}

function send(res, code, obj) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(obj));
}

async function handler(req, res) {
  const origin = req.headers.origin;
  const preview = previewOrigin(origin);
  const okOrigin = origin && (ORIGINS.includes(origin) || preview);
  if (okOrigin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Max-Age', '600');
  }
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  const url = process.env.PROSPECT_WEBCALL_URL || '';
  if (req.method === 'GET') return send(res, 200, { ok: true, live: /^https:\/\//.test(url) });
  if (req.method !== 'POST') return send(res, 405, { ok: false });
  if (!okOrigin) return send(res, 403, { ok: false, error: 'origin' });

  let body;
  try { body = await readJson(req); } catch (e) { return send(res, 400, { ok: false, error: 'body' }); }
  let slug = String((body && body.slug) || '').toLowerCase().trim();
  if (slug === 'ask-band') slug = 'guest';   // the white Ask band: the automation sees its normal guest slug
  if (!/^[a-z0-9][a-z0-9-]{1,59}$/.test(slug)) return send(res, 400, { ok: false, error: 'bad_slug' });
  // The brand is read from where the request really came from (Origin, then Referer). A body that names AI Chauffeur
  // from another site counts as AI Chauffeur too, so a forged cross-brand POST cannot step around the hold.
  const from = String(origin || '') + ' ' + String(req.headers.referer || '');
  const hostBrand = /\/\/(www\.)?aichauffeur\.ai(\/|\s|$)/.test(from) ? 'aic' : /\/\/(www\.)?ai100x\.ai(\/|\s|$)/.test(from) ? 'ai100x' : 'ava';
  // On a preview build the address names no brand, so the page's own brand word is used. It is a test call either way.
  const asked = body && /^(ava|aic|ai100x)$/.test(String(body.brand || '')) ? String(body.brand) : '';
  const brand = preview && asked ? asked : hostBrand === 'aic' || asked === 'aic' ? 'aic' : hostBrand;
  const test = preview || (body && body.test_mode === true);

  // AI Chauffeur walk-up calls. The homepage button ("guest") is live since Dec 23 2026 (Shane). AIC_WEBCALL_LIVE = "false"
  // turns it off again with no deploy of code, and turns off the Ask box microphone on that site with it (Shane, Dec 23 2026,
  // 10:24 PM CT: "tap the microphone to talk live"). Held here on the server, before the visitor count and before anything is passed on.
  // Named private deal room slugs keep working as they did.
  const aicSwitch = process.env.AIC_WEBCALL_LIVE;
  if (brand === 'aic' && slug === 'guest' && aicSwitch === 'false') return send(res, 403, { ok: false, error: 'held', held: true });

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (!/^https:\/\//.test(url)) return send(res, 503, { ok: false, error: 'off' });
  const talk = talkFields(body, req);
  const tab = talk.sid ? [ip, talk.sid, slug, brand, test ? 't' : ''].join('|') : '';
  let job = tab ? waiting.get(tab) : null;
  if (!job) {
    const wait = burst(ip, Date.now());
    if (wait) { res.setHeader('Retry-After', String(Math.ceil(wait / 1000))); return send(res, 429, { ok: false, error: 'limit', reason: 'burst' }); }
    job = token(url, ip, Object.assign({ slug, brand }, source(body), talk, test ? { test_mode: true } : {}));
    if (tab) { waiting.set(tab, job); job.then(() => { waiting.delete(tab); }); }
  }
  const out = await job;
  return send(res, out.code, out.body);
}

// One request to the automation. It always answers { code, body } and never throws.
async function token(url, ip, ask) {
  const vh = crypto.createHash('sha256').update('pwc|' + ip).digest('hex').slice(0, 16);
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const t = ctl ? setTimeout(() => ctl.abort(), 12000) : null;
  try {
    const f = module.exports._fetch || fetch;
    const r = await f(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ vh }, ask)), signal: ctl ? ctl.signal : undefined });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j && j.access_token) {
      const c = j.vars_check || {};
      const ice = Array.isArray(j.ice_servers) ? j.ice_servers.slice(0, 8) : undefined;
      return { code: 200, body: { ok: true, access_token: String(j.access_token), call_id: String(j.call_id || ''),
        transport: j.transport ? String(j.transport) : undefined, ice_servers: ice, url: j.url ? String(j.url) : undefined,
        vars_check: { is_known_prospect: String(c.is_known_prospect || ''), call_channel: String(c.call_channel || ''),
          var_count: Number(c.var_count) || 0, empty_or_bad: Number(c.empty_or_bad) || 0 } } };
    }
    // The cap answer: one word for the page ("limit"), plus which cap it was when the automation says so.
    if (r.status === 429) {
      const why = /^(daily_cap|visitor_cap|token_burst)$/.test(String((j && j.reason) || '')) ? String(j.reason) : /^(daily_cap|hourly_cap)$/.test(String((j && j.error) || '')) ? String(j.error) : '';
      return { code: 429, body: why ? { ok: false, error: 'limit', reason: why } : { ok: false, error: 'limit' } };
    }
    return { code: 502, body: { ok: false, error: 'upstream' } };
  } catch (e) {
    return { code: 504, body: { ok: false, error: 'timeout' } };
  } finally { if (t) clearTimeout(t); }
}

module.exports = handler;
module.exports._fetch = null; // tests swap in a mock; never a real call in a test
