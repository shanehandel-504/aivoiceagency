#!/usr/bin/env node
// tools/pre_outreach_scrape_and_sync.mjs · PRE-OUTREACH ENRICHMENT v1 (Dec 14 2026)
//
// One run per target list. For every prospect it:
//   1. Collects EVERY public phone number it can find, each with where it came from:
//        site      the prospect's own pages (home, contact, about, footer, tel: links) + any extra_urls
//        places    Google Places (New) text search, when GOOGLE_MAPS_SERVER_KEY is set
//        fmcsa     the FMCSA SAFER carrier snapshot, when the input carries a usdot number
//        jobs      job-posting pages listed in input.job_urls
//        crm_notes direct or mobile numbers already on file (email signatures, CRM notes), from input.notes_numbers
//        crm       the phone on the CRM contact itself (re-fetched by id, never trusted from text)
//      Every number is normalized to E.164 (+1XXXXXXXXXX) and de-duplicated into phone_numbers_all[].
//   2. Builds the profile the phone agent reads on Ring 1 and in the browser call:
//        prospect_slug, business_name, contact_first_name, brand_context, city_primary, location_count,
//        software_stack, pain_hook, outreach_email_summary, greeting_override, phone_numbers_all[]
//   3. With --ghl: re-fetches each CRM contact by id, refuses any record tagged owner-alert / zz-internal /
//      owner-alerts, makes sure the tags stage1-warm-whale + do-not-drip are on it, and adds ONE profile note.
//      With --ghl-create a prospect with no contact_id gets a new contact carrying those two tags.
//      It never sends a message, never enrolls a workflow, never uses the tag "transportation".
//   4. Writes three files next to --out (default ./prospect-context-out):
//        profiles.json         full profiles (PRIVATE: holds names and direct numbers)
//        edge-config-patch.json items for the Vercel Edge Config store "prospect-context"
//                               (p_<slug> per profile + phone_index {e164: slug})
//        n8n-rows.json          rows for the n8n data table prospect_context_v1 (slug, brand, vars_json, active)
//      With --push and VERCEL_TOKEN + PROSPECT_EDGE_CONFIG_ID set, the patch is sent to Edge Config directly.
//
// The input file is PRIVATE and never lives in this repo (this repo is public). Keep it on the Dell:
//   C:\Users\offic\OneDrive\Desktop\PASTE\prospect-context-2026-12-14\prospects.json
// Shape: [{ slug, business_name, domain, brand: "ava"|"aic", city, state, contact_id?, contact_first_name?,
//           location_count?, software_stack?, pain_hook?, outreach_email_summary?, greeting_override?,
//           usdot?, extra_urls?: [], job_urls?: [], notes_numbers?: [{ number, label }] }]
//
// Run (Dell, Windows PowerShell):
//   doppler run --project ava-prod --config prd -- node tools/pre_outreach_scrape_and_sync.mjs --in <file> --out <dir> [--ghl] [--ghl-create] [--push]
// Plain Node 18+, no packages.

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const IN = opt('--in');
const OUT = opt('--out', './prospect-context-out');
if (!IN) { console.error('usage: --in prospects.json [--out dir] [--ghl] [--ghl-create] [--push]'); process.exit(2); }

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36';
const OWNER_TAGS = ['owner-alert', 'owner-alerts', 'zz-internal'];
const BANNED_TAGS = ['transportation'];
const GHL = 'https://services.leadconnectorhq.com';

// ── numbers ────────────────────────────────────────────────────────────────
export function toE164(raw) {
  let d = String(raw == null ? '' : raw).replace(/\D/g, '');
  if (d.length === 11 && d[0] === '1') d = d.slice(1);
  if (d.length !== 10 || !/^[2-9]\d{2}[2-9]\d{6}$/.test(d)) return null;
  if (/^(\d)\1{9}$/.test(d) || d.slice(3, 6) === '555') return null;
  return '+1' + d;
}
export function findNumbers(html) {
  const out = new Set();
  const text = String(html || '');
  for (const m of text.matchAll(/href=["']tel:([^"']+)["']/gi)) { const e = toE164(m[1]); if (e) out.add(e); }
  const plain = text.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ');
  for (const m of plain.matchAll(/(?:\+?1[\s.-]?)?\(?([2-9]\d{2})\)?[\s.-]?([2-9]\d{2})[\s.-]?(\d{4})(?!\d)/g)) {
    if (/fax/i.test(plain.slice(Math.max(0, m.index - 25), m.index))) continue; // a fax line never answers a call
    const e = toE164(m[1] + m[2] + m[3]); if (e) out.add(e);
  }
  return [...out];
}

async function get(url, ms = 9000) {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'text/html,*/*' }, redirect: 'follow', signal: ac.signal });
    return r.ok ? await r.text() : '';
  } catch { return ''; } finally { clearTimeout(t); }
}

async function places(p) {
  const key = process.env.GOOGLE_MAPS_SERVER_KEY;
  if (!key) return [];
  try {
    const r = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'X-Goog-Api-Key': key,
        'X-Goog-FieldMask': 'places.displayName,places.nationalPhoneNumber,places.formattedAddress' },
      body: JSON.stringify({ textQuery: [p.business_name, p.city, p.state].filter(Boolean).join(' '), maxResultCount: 3 })
    });
    const j = await r.json();
    return (j.places || []).map((x) => ({ e164: toE164(x.nationalPhoneNumber), label: 'Google Places: ' + ((x.displayName && x.displayName.text) || '') + ' · ' + (x.formattedAddress || '') }))
      .filter((x) => x.e164);
  } catch { return []; }
}

async function fmcsa(usdot) {
  if (!usdot) return [];
  const html = await get('https://safer.fmcsa.dot.gov/query.asp?searchtype=ANY&query_type=queryCarrierSnapshot&query_param=USDOT&query_string=' + encodeURIComponent(usdot));
  const m = html.match(/Phone:[\s\S]{0,200}?(\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4})/i);
  const e = m && toE164(m[1]);
  return e ? [{ e164: e, label: 'FMCSA USDOT ' + usdot }] : [];
}

// ── CRM (GoHighLevel) ──────────────────────────────────────────────────────
function ghlHeaders() {
  return { Authorization: 'Bearer ' + process.env.GHL_PIT, Version: '2021-07-28', 'content-type': 'application/json', accept: 'application/json' };
}
async function ghlGet(id) {
  const r = await fetch(GHL + '/contacts/' + encodeURIComponent(id), { headers: ghlHeaders() });
  if (!r.ok) throw new Error('GHL get ' + id + ' -> ' + r.status);
  return (await r.json()).contact;
}
function assertNotOwner(c) {
  const tags = (c.tags || []).map((t) => String(t).toLowerCase());
  if (tags.some((t) => OWNER_TAGS.includes(t))) throw new Error('REFUSED: contact ' + c.id + ' is an owner/internal record');
}
async function ghlSync(p, prof) {
  if (!process.env.GHL_PIT || !process.env.GHL_LOCATION_ID) return { ghl: 'skipped (no GHL env)' };
  let c = null;
  if (p.contact_id) { c = await ghlGet(p.contact_id); assertNotOwner(c); }
  else if (flag('--ghl-create')) {
    const main = prof.phone_numbers_all[0] && prof.phone_numbers_all[0].e164;
    if (main) {
      const dq = await fetch(GHL + '/contacts/search/duplicate?locationId=' + process.env.GHL_LOCATION_ID + '&number=' + encodeURIComponent(main), { headers: ghlHeaders() });
      const dj = dq.ok ? await dq.json() : {};
      if (dj.contact && dj.contact.id) { c = await ghlGet(dj.contact.id); assertNotOwner(c); }
    }
    if (!c) {
      const r = await fetch(GHL + '/contacts/', { method: 'POST', headers: ghlHeaders(), body: JSON.stringify({
        locationId: process.env.GHL_LOCATION_ID, companyName: p.business_name,
        firstName: p.contact_first_name || undefined, phone: main || undefined,
        tags: ['stage1-warm-whale', 'do-not-drip'], source: 'pre-outreach-enrichment' }) });
      if (!r.ok) throw new Error('GHL create ' + p.slug + ' -> ' + r.status + ' ' + (await r.text()).slice(0, 200));
      c = (await r.json()).contact;
    }
  } else return { ghl: 'skipped (no contact_id)' };
  const crmPhone = toE164(c.phone);
  const want = ['stage1-warm-whale', 'do-not-drip'].filter((t) => !(c.tags || []).includes(t));
  if (want.some((t) => BANNED_TAGS.includes(t))) throw new Error('banned tag');
  if (want.length) {
    const r = await fetch(GHL + '/contacts/' + c.id + '/tags', { method: 'POST', headers: ghlHeaders(), body: JSON.stringify({ tags: want }) });
    if (!r.ok) throw new Error('GHL tags ' + c.id + ' -> ' + r.status);
  }
  const note = ['PRE-OUTREACH PROFILE v1 (' + new Date().toISOString().slice(0, 10) + ', no messages sent)',
    'slug: ' + prof.prospect_slug + ' · brand: ' + prof.brand_context,
    'numbers: ' + prof.phone_numbers_all.map((x) => x.e164 + ' (' + x.source + ')').join(', '),
    'software: ' + prof.software_stack, 'hook: ' + prof.pain_hook, 'outreach sent: ' + prof.outreach_email_summary].join('\n');
  const nr = await fetch(GHL + '/contacts/' + c.id + '/notes', { method: 'POST', headers: ghlHeaders(), body: JSON.stringify({ body: note }) });
  if (!nr.ok) throw new Error('GHL note ' + c.id + ' -> ' + nr.status);
  return { ghl: 'ok', contact_id: c.id, crm_phone: crmPhone, tags_added: want };
}

// ── profile ────────────────────────────────────────────────────────────────
const s = (v) => (v == null ? '' : String(v)).trim();
function addNum(list, e164, source, label) {
  if (!e164) return;
  const hit = list.find((x) => x.e164 === e164);
  if (hit) { if (!hit.sources.includes(source)) hit.sources.push(source); hit.indexed = indexable(hit); return; }
  list.push({ e164, source, sources: [source], label: s(label) });
  list[list.length - 1].indexed = indexable(list[list.length - 1]);
}

async function enrich(p) {
  const nums = [];
  for (const n of p.known_numbers || []) addNum(nums, toE164(n.number || n), 'brief', n.label || 'number in the brief');
  const base = p.domain ? 'https://' + p.domain.replace(/^https?:\/\//, '').replace(/\/$/, '') : '';
  const pages = base ? [base + '/', base + '/contact', base + '/contact-us', base + '/about', base + '/about-us', base + '/locations'] : [];
  // The home page and footer are the business's own lines. Inner pages (contact, about, locations) often list
  // other businesses too (an emergency clinic, a partner), so their numbers are kept as candidates and are NOT
  // put in the phone index until a person promotes them (move them to known_numbers or notes_numbers).
  for (const u of [...pages, ...(p.extra_urls || [])]) {
    const home = u === base + '/';
    for (const e of findNumbers(await get(u))) addNum(nums, e, home ? 'site' : 'site_inner', u);
  }
  for (const u of p.job_urls || []) for (const e of findNumbers(await get(u))) addNum(nums, e, 'jobs_candidate', u);
  for (const x of await places(p)) addNum(nums, x.e164, 'places', x.label);
  for (const x of await fmcsa(p.usdot)) addNum(nums, x.e164, 'fmcsa', x.label);
  for (const n of p.notes_numbers || []) addNum(nums, toE164(n.number), 'crm_notes', n.label || 'on file');
  const prof = {
    prospect_slug: s(p.slug), business_name: s(p.business_name), contact_first_name: s(p.contact_first_name),
    brand_context: p.brand === 'aic' ? 'aic' : 'ava', city_primary: [s(p.city), s(p.state)].filter(Boolean).join(', '),
    location_count: s(p.location_count || '1'), software_stack: s(p.software_stack), pain_hook: s(p.pain_hook),
    outreach_email_summary: s(p.outreach_email_summary),
    greeting_override: s(p.greeting_override) || ('Hello ' + s(p.business_name) + ' — how are you doing today?'),
    phone_numbers_all: nums
  };
  if (flag('--ghl')) {
    const g = await ghlSync(p, prof);
    if (g.crm_phone) addNum(prof.phone_numbers_all, g.crm_phone, 'crm', 'CRM contact phone');
    prof._ghl = g;
  }
  return prof;
}

// A number goes in the Ring-1 index only when at least one trusted source holds it.
const TRUSTED = ['brief', 'site', 'places', 'fmcsa', 'crm', 'crm_notes'];
export function indexable(n) { return (n.sources || [n.source]).some((x) => TRUSTED.includes(x)); }

// Dynamic variables are strings only, never null or "undefined".
export function toVars(prof) {
  const v = {
    is_known_prospect: 'true', prospect_slug: prof.prospect_slug, business_name: prof.business_name,
    contact_first_name: prof.contact_first_name, brand_context: prof.brand_context, city_primary: prof.city_primary,
    location_count: prof.location_count, software_stack: prof.software_stack, pain_hook: prof.pain_hook,
    outreach_email_summary: prof.outreach_email_summary, greeting_override: prof.greeting_override
  };
  for (const k of Object.keys(v)) { const x = v[k]; v[k] = (x == null || x === 'null' || x === 'undefined') ? '' : String(x); }
  return v;
}

async function main() {
  const list = JSON.parse(await readFile(IN, 'utf8'));
  await mkdir(OUT, { recursive: true });
  const profiles = [];
  for (const p of list) {
    const t0 = Date.now();
    const prof = await enrich(p);
    profiles.push(prof);
    console.log(prof.prospect_slug + ': ' + prof.phone_numbers_all.length + ' numbers [' + prof.phone_numbers_all.map((x) => x.sources.join('+')).join(', ') + '] ' + (prof._ghl ? prof._ghl.ghl : '') + ' · ' + (Date.now() - t0) + 'ms');
  }
  const items = [];
  const index = {};
  for (const prof of profiles) {
    const { _ghl, ...clean } = prof;
    items.push({ operation: 'upsert', key: 'p_' + prof.prospect_slug.replace(/[^\w-]/g, ''), value: { ...clean, vars: toVars(prof) } });
    for (const n of prof.phone_numbers_all) if (indexable(n)) index[n.e164] = prof.prospect_slug;
  }
  items.push({ operation: 'upsert', key: 'phone_index', value: index });
  const rows = profiles.map((p) => ({ slug: p.prospect_slug, brand: p.brand_context, vars_json: JSON.stringify(toVars(p)), active: true }));
  await writeFile(path.join(OUT, 'profiles.json'), JSON.stringify(profiles, null, 2));
  await writeFile(path.join(OUT, 'edge-config-patch.json'), JSON.stringify({ items }, null, 2));
  await writeFile(path.join(OUT, 'n8n-rows.json'), JSON.stringify(rows, null, 2));
  console.log('wrote ' + OUT + ' · ' + profiles.length + ' profiles · ' + Object.keys(index).length + ' indexed numbers');
  if (flag('--push') && process.env.VERCEL_TOKEN && process.env.PROSPECT_EDGE_CONFIG_ID) {
    const team = process.env.VERCEL_TEAM_ID ? '?teamId=' + process.env.VERCEL_TEAM_ID : '';
    const r = await fetch('https://api.vercel.com/v1/edge-config/' + process.env.PROSPECT_EDGE_CONFIG_ID + '/items' + team, {
      method: 'PATCH', headers: { Authorization: 'Bearer ' + process.env.VERCEL_TOKEN, 'content-type': 'application/json' }, body: JSON.stringify({ items }) });
    console.log('edge config push: ' + r.status);
  }
}

if (import.meta.url === 'file://' + process.argv[1] || process.argv[1].endsWith('pre_outreach_scrape_and_sync.mjs')) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
