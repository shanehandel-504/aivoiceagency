// /api/portal-lead · the 2-step "Unlock Live Trick" form on the after-call Mini Client Portal
// (aivoiceagency.ai/your-call/, aichauffeur.ai/trip/, ai100x.ai/your-plan/). Plain Node, no packages. Dec 14 2026.
//
// Step 1: { step: 1, brand, code, first, phone, email, sms }         -> metro guess for the live weather card
//         (sms true = the caller ticked the optional text/callback consent box; false = email results only)
// Blueprint: { step: 'blueprint', brand, code, email?, website? } (at least one) -> sent on the step-2 rail
// Checklist: { step: 'checklist', brand, code, company, email }  -> "Send My Checklist" on the text-message pages (Dec 16 2026).
//         The automation saves the contact, emails the 1-page setup checklist to that address and emails the owner.
// Step 2: { step: 2, brand, code, website, address, opsize }         -> [WHALE] flag + booking link
//         opsize one | mid | big (1 Location, 2-4 Locations, 5+ Locations / Fleet / Phone Room). big = [WHALE].
//         The older { fleet } count is still read: 10 or more is also [WHALE].
//
// Saving: when the Vercel env var PORTAL_LEAD_URL (https) is set, the cleaned record is passed to it (the automation
// that writes the CRM contact, keyed on the call code, so the phone number never travels through the page).
// When PORTAL_LEAD_SECRET is set too, it rides along in the X-AVA-Portal-Secret header; the automation refuses
// any record without the matching secret.
// With neither set, the record rides the automation's public site lane (see DEFAULT_LEAD_URL below). This file never texts or calls.
// The only email is the setup checklist a visitor asks for with their own address (step 'checklist'), sent by the automation.
'use strict';

const ORIGINS = ['https://aivoiceagency.ai', 'https://www.aivoiceagency.ai', 'https://ai100x.ai', 'https://www.ai100x.ai',
  'https://aichauffeur.ai', 'https://www.aichauffeur.ai'];
const AREA = { milwaukee: ['414', '262'], madison: ['608'], 'green-bay': ['920'], chicago: ['312', '773', '847', '630', '708', '872'],
  phoenix: ['480', '602', '623', '520'], addison: ['214', '469', '972', '817'], 'san-diego': ['619', '858', '760'], denver: ['303', '720'] };
const WORDS = { milwaukee: /milwaukee|waukesha|brookfield|wauwatosa|kenosha|racine/i, madison: /madison|middleton|sun prairie/i,
  'green-bay': /green bay|appleton|oshkosh|de pere/i, chicago: /chicago|naperville|schaumburg|evanston|elk grove/i,
  phoenix: /phoenix|scottsdale|tempe|mesa|chandler/i, addison: /dallas|addison|plano|fort worth|irving/i,
  'san-diego': /san diego|la jolla|chula vista|carlsbad/i, denver: /denver|aurora|boulder|lakewood/i };
const hits = new Map();
// Dec 15 2026 wave 2: with no PORTAL_LEAD_URL in the project, records go to the live automation's public site lane
// (X-AVA-Lane + one of our 3 site Origins, no secret; the automation caps it at 2 per email / mobile per 24 h and 20 a day).
const DEFAULT_LEAD_URL = 'https://circulant.app.n8n.cloud/webhook/ava-portal-lead-ingest-v1';
// Dec 16 2026: the text-message pages run sandboxed, so the browser sends Origin "null" (or none). Those posts ride the
// public lane under the brand's own site, so "Send My Checklist" and the Maps showcase reach the automation.
const HOME = { ava: 'https://aivoiceagency.ai', aic: 'https://aichauffeur.ai', ai100x: 'https://ai100x.ai' };

function allowed(ip) {
  const now = Date.now(); const rec = hits.get(ip) || { n: 0, t: now };
  if (now - rec.t > 600000) { rec.n = 0; rec.t = now; }
  rec.n += 1; hits.set(ip, rec); if (hits.size > 5000) hits.clear();
  return rec.n <= 12;
}
async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  const chunks = []; let len = 0;
  for await (const c of req) { len += c.length; if (len > 6000) throw new Error('too big'); chunks.push(c); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}
const cut = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
function metroOf(text, area) {
  for (const k of Object.keys(WORDS)) if (WORDS[k].test(text || '')) return k;
  for (const k of Object.keys(AREA)) if (AREA[k].includes(area)) return k;
  return 'milwaukee';
}
function send(res, code, obj) { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(obj)); }

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const origin = String(req.headers.origin || '');
  if (ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin); res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  if (req.method !== 'POST') return send(res, 405, { ok: false, msg: 'Use POST.' });
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
  if (!allowed(ip)) return send(res, 429, { ok: false, msg: 'Too many tries. Give it a minute.' });

  let b; try { b = await readJson(req); } catch (e) { return send(res, 400, { ok: false, msg: 'That did not come through. Try again.' }); }
  const brand = ['ava', 'aic', 'ai100x'].includes(b.brand) ? b.brand : 'ava';
  const blueprint = b.step === 'blueprint';
  const showcase = b.step === 'showcase';
  const checklist = b.step === 'checklist';
  const step = showcase ? 'showcase' : checklist ? 'checklist' : (blueprint || Number(b.step) === 2 ? 2 : 1);
  const code = cut(b.code, 40).replace(/[^A-Za-z0-9-]/g, '');
  const area = String(b.area || '').replace(/\D/g, '').slice(0, 3);
  const rec = { brand, step, code, at: new Date().toISOString(), source: 'mini-portal' };

  if (showcase) {
    // Live Google Maps showcase on the text-message pages (Dec 15 2026): company + city + work email, mobile optional.
    // The automation upserts the contact with the tags sms-portal-hot-lead + do-not-drip.
    const company = cut(b.company, 80); const city = cut(b.city, 80); const email = cut(b.email, 120).toLowerCase();
    const phone = String(b.phone || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
    if (!company) return send(res, 400, { ok: false, field: 'company', msg: 'Add your company name.' });
    if (!city) return send(res, 400, { ok: false, field: 'city', msg: 'Add your city.' });
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,24}$/i.test(email)) return send(res, 400, { ok: false, field: 'email', msg: 'Add an email like name@company.com.' });
    if (phone && phone.length !== 10) return send(res, 400, { ok: false, field: 'phone', msg: 'Add a 10-digit mobile number, or leave it blank.' });
    Object.assign(rec, { source: 'sms-portal-maps-showcase', company, city, email, phone, tags: ['sms-portal-hot-lead', 'do-not-drip'] });
    rec.metro = metroOf(city, phone.slice(0, 3) || area);
  } else if (checklist) {
    // "Send My Checklist" on the text-message pages: company name + best email. The automation upserts the contact with
    // sms-portal-hot-lead + do-not-drip + the brand tag, emails the checklist to that address and emails the owner.
    const company = cut(b.company, 80); const email = cut(b.email, 120).toLowerCase();
    if (!company) return send(res, 400, { ok: false, field: 'company', msg: 'Add your company name.' });
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,24}$/i.test(email)) return send(res, 400, { ok: false, field: 'email', msg: 'Add an email like name@company.com.' });
    Object.assign(rec, { source: 'sms-portal-setup-checklist', company, email, tags: ['sms-portal-hot-lead', 'do-not-drip'] });
    rec.metro = metroOf('', area);
  } else if (step === 1) {
    const first = cut(b.first, 40); const email = cut(b.email, 120).toLowerCase();
    const phone = String(b.phone || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
    if (!first) return send(res, 400, { ok: false, field: 'first', msg: 'Add your first name.' });
    if (phone.length !== 10) return send(res, 400, { ok: false, field: 'phone', msg: 'Add a 10-digit mobile number.' });
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,24}$/i.test(email)) return send(res, 400, { ok: false, field: 'email', msg: 'Add an email like name@company.com.' });
    const sms = b.sms === true;
    Object.assign(rec, { first, phone, email, sms, smsConsentText: sms ? 'Yes, text me my results and call me back at this number. Message and data rates may apply. Reply STOP to opt out.' : '' });
    rec.metro = metroOf('', area || phone.slice(0, 3));
  } else if (blueprint) {
    // "Reveal Your Custom 3-Move Call Blueprint" drawer: optional work email and/or company website, at least one.
    // Sent on the step-2 rail so the CRM note (keyed on the call code) picks it up with no automation change.
    const email = cut(b.email, 120).toLowerCase(); const website = cut(b.website, 120);
    if (!email && !website) return send(res, 400, { ok: false, field: 'email', msg: 'Add your work email or your company website.' });
    if (email && !/^[^\s@]+@[^\s@]+\.[a-z]{2,24}$/i.test(email)) return send(res, 400, { ok: false, field: 'email', msg: 'Add an email like name@company.com.' });
    Object.assign(rec, { source: 'mini-portal-blueprint', website, email, address: email ? 'Blueprint unlock · work email ' + email : 'Blueprint unlock', opsize: '', fleet: 0 });
    rec.metro = metroOf('', area); rec.whale = false; rec.tag = '';
  } else {
    const website = cut(b.website, 120); const address = cut(b.address, 160);
    const fleet = Math.max(0, Math.min(5000, parseInt(String(b.fleet || '').replace(/\D/g, ''), 10) || 0));
    const opsize = ['one', 'mid', 'big'].includes(b.opsize) ? b.opsize : '';
    Object.assign(rec, { website, address, fleet, opsize });
    rec.metro = metroOf(address, area);
    rec.whale = opsize === 'big' || fleet >= 10;
    rec.tag = rec.whale ? '[WHALE]' : '';
  }

  let mode = 'staged';
  const envLead = String(process.env.PORTAL_LEAD_URL || '').trim();
  const target = /^https:\/\//.test(envLead) ? envLead : DEFAULT_LEAD_URL;
  if (target && /^https:\/\//.test(target)) {
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
      const r = await fetch(target, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, process.env.PORTAL_LEAD_SECRET ? { 'X-AVA-Portal-Secret': process.env.PORTAL_LEAD_SECRET } : { 'X-AVA-Lane': 'site-api-v1', 'X-AVA-Site-Origin': ORIGINS.includes(origin) ? origin : ((!origin || origin === 'null') ? HOME[brand] : '') }), body: JSON.stringify(rec), signal: ctl.signal });
      clearTimeout(t); if (r.ok) mode = 'saved';
    } catch (e) { mode = 'staged'; }
  }
  return send(res, 200, { ok: true, mode, step, metro: rec.metro, whale: !!rec.whale });
};
