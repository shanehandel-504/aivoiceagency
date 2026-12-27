#!/usr/bin/env node
// tools/buyer-radar-feeds.mjs · Dec 23 2026 · the feed half of the 7 AM buyer radar. $0, read only, no sign-in, no key.
// It reads public feeds, keeps only posts it can prove are fresh and still open, and prints them. It sends, posts and writes nothing
// (only --out writes one file, and never inside this public repo).
//   node tools/buyer-radar-feeds.mjs [--log FILE ...] [--hold FILE] [--hours 72] [--out FILE] [--json]
//   node tools/buyer-radar-feeds.mjs --self-test
// A lead is listed only when all four are true: a direct link · a post date inside the window · the source itself says it is open now ·
// it is not a repeat, not on the closed list and not a held line of business.
//   open for a forum post = its own topic record says closed:false and archived:false
//   open for a job        = the company's public job board still lists it at the moment of the read
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FORUMS = [
  { key: 'n8n', host: 'community.n8n.io', feed: 'https://community.n8n.io/c/jobs.rss', jobs: true },
  { key: 'make', host: 'community.make.com', feed: 'https://community.make.com/latest.rss', jobs: false }
];
// Public job boards of trade and fleet companies with many trucks. Each answered on Dec 23 2026 unless it says so.
const BOARDS = [
  { kind: 'lever', slug: 'sila', name: 'Sila Services', trade: 'HVAC, plumbing, electrical' },
  { kind: 'lever', slug: 'happyhiller', name: 'Hiller', trade: 'HVAC, plumbing, electrical' },
  { kind: 'greenhouse', slug: 'bonsbyhvacplumbing', name: 'Michael Bonsby', trade: 'HVAC, plumbing, electrical' },
  { kind: 'greenhouse', slug: 'mandm', name: 'M and M', trade: 'HVAC, plumbing, electrical' },
  { kind: 'greenhouse', slug: 'asi', name: 'ASI Hastings', trade: 'HVAC, plumbing' },
  { kind: 'greenhouse', slug: 'agero', name: 'Agero', trade: 'Roadside and towing' },
  // Limousine and solar sources, added Dec 27 2026. Each answered from the cloud that day.
  { kind: 'greenhouse', slug: 'blacklane', name: 'Blacklane', trade: 'Limousine and chauffeured cars' },
  { kind: 'greenhouse', slug: 'wheely', name: 'Wheely', trade: 'Limousine and chauffeured cars' },
  { kind: 'greenhouse', slug: 'palmetto', name: 'Palmetto', trade: 'Solar' },
  { kind: 'greenhouse', slug: 'sunnova', name: 'Sunnova', trade: 'Solar' },
  { kind: 'greenhouse', slug: 'nexamp', name: 'Nexamp', trade: 'Solar' },
  { kind: 'lever', slug: 'goodleap', name: 'GoodLeap', trade: 'Solar and home upgrades' },
  // The three iCIMS addresses are right (checked Dec 27 2026: each company's own careers page links to its board). The board host is
  // outside the cloud network, so a cloud run names them as not read. They read from a home network. Never guessed at, never counted as zero.
  { kind: 'icims', slug: 'careers-ars', name: 'ARS / Rescue Rooter', trade: 'HVAC, plumbing' },
  { kind: 'icims', slug: 'careers-morrisjenkins', name: 'Morris-Jenkins', trade: 'HVAC, plumbing' },
  { kind: 'icims', slug: 'careers-allproplumbers', name: 'All Pro Plumbing, Heating & Air', trade: 'HVAC, plumbing' }
];
// Never again: a closed thread, the buyer already in hand, and that buyer's twin post on the other forum.
const DONE = ['community.n8n.io/t/334379', 'community.make.com/t/121916', 'community.n8n.io/t/336171'];
const VOICE = /\b(voice|phone|call(s|er|ers|ing)?|dialer|inbound|outbound|agency)\b/i;
const HIRING = /\b(hiring|looking for|need(ed)?|seeking|wanted|help wanted|budget|paid|contract(or)?|freelance[r]?)\b/i;
// Only someone offering their own work is a seller. "I am a business owner" and "send your portfolio" are buyers (Dec 24 2026).
const TRADE = "(?:ai |voice |automation |n8n |make |retell |vapi |senior |certified |freelance |full[- ]?stack |software |web |no[- ]?code )*(?:developer|dev|engineer|freelancer|consultant|builder|specialist|expert|architect|programmer|integrator|automator|agency)";
const SELLING = new RegExp("(?<!looking )\\bfor hire\\b|\\b(?:i(?:['\u2019]m| am)|we(?:['\u2019]re| are))(?: \\w+)? (?:available|open) (?:for|to)\\b|\\bavailable for (?:hire|work|projects?|freelance|new)\\b|\\b(?:i(?:['\u2019]m| am)|we(?:['\u2019]re| are)) (?:an? )?" + TRADE + "\\b(?! owner)|\\b(?:i|we) (?:can |will |also |mostly )?(?:build|offer|provide|specialize in|deliver)(?: \\w+){0,3} (?:ai|agents?|bots?|voice|automations?|workflows?|n8n|make|integrations?|chatbots?)\\b|\\b(?:my|our) (?:portfolio|services|rates?|past work)\\b|\\bhire (?:me|us)\\b|\\bopen to work\\b|\\b(?:my )?application for\\b|\\b(?:apply|applying) for (?:this|the|your) (?:job|role|position|post)\\b", "i");
const DESK = /\b(dispatch(er|ing)?|csr|customer (service|care|experience)|call (cent(er|re)|taker)|contact cent(er|re)|appointment sett(er|ing)|booking (agent|specialist)|phone (agent|sales)|reservations? (sales )?(agent|specialist|coordinator|representative)|reservationist|receptionist|front desk)\b/i;
// A title with one of these words is not a phone seat, whatever else it says (Dec 27 2026: designer and manager titles were passing).
const NOT_DESK = /\b(talent community|technician|manager|director|vice president|intern|designer|engineer|analyst|architect|researcher)\b/i;
const HELD = /\b(car|auto|automobile|truck|motorcycle|powersports?|harley)[\s-]*(dealer(ship)?s?|sales)\b/i;

const un = s => String(s || '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
// A lead line holds public business words only: an email or phone number someone typed in a post is taken out.
export const clean = s => un(s).replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]').replace(/(?:\+?\d[\s().-]*){10,}/g, '[phone]').replace(/[\u2013\u2014]/g, '-').slice(0, 160);
const squash = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
export function linkKey(u) {
  try { const x = new URL(u), p = x.pathname.replace(/\/+$/, ''); const t = /^community\./.test(x.hostname) && p.match(/\/t\/(?:[^/]*\/)?(\d+)/); return x.hostname.replace(/^www\./, '') + (t ? '/t/' + t[1] : p.toLowerCase()); } catch { return ''; }
}
export function parseFeed(xml) {
  return [...String(xml).matchAll(/<item>([\s\S]*?)<\/item>/g)].map(m => { const g = t => un((m[1].match(new RegExp('<' + t + '[^>]*>([\\s\\S]*?)</' + t + '>')) || [])[1]);
    return { title: g('title'), body: g('description'), url: g('link'), at: Date.parse(g('pubDate')) }; });
}
export const buyerPost = (p, jobsRoom) => (jobsRoom || VOICE.test(p.title) || VOICE.test(p.body)) && VOICE.test(p.title + ' ' + p.body) && HIRING.test(p.title + ' ' + p.body) && !SELLING.test(p.title) && !SELLING.test(p.body.slice(0, 300));
export const deskJob = t => DESK.test(t) && !NOT_DESK.test(t);
export const fresh = (at, now, hours) => Number.isFinite(at) && at <= now + 36e5 && now - at <= hours * 36e5;

async function get(url, as = 'text') {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 15000);
  try { const r = await fetch(url, { signal: c.signal, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; feed reader)' } }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r[as](); }
  catch (e) { throw new Error(e.name === 'AbortError' ? 'no answer in 15 s' : (e.cause && e.cause.code) || e.message); } finally { clearTimeout(t); }
}
async function forum(s, now, hours, read) {
  const posts = parseFeed(await read(s.feed)), seen = posts.length, out = [];
  for (const p of posts.filter(p => fresh(p.at, now, hours) && buyerPost(p, s.jobs))) {
    const id = (linkKey(p.url).match(/\/t\/(\d+)$/) || [])[1]; if (!id) continue;
    let t; try { t = await read('https://' + s.host + '/t/' + id + '.json', 'json'); } catch { continue; }
    if (t.closed !== false || t.archived !== false) continue;
    // The topic's own start date wins: a feed date can move when a post is edited.
    const at = Date.parse(t.created_at); if (!fresh(at, now, hours)) continue;
    // the hold list reads the whole post, title and body, before the body is dropped from the lead line
    out.push({ who: s.host + ' poster', what: clean(p.title), where: 'not stated', url: p.url, at, open: 'topic open', kind: 'agency or build post', all: p.title + ' ' + p.body });
  }
  return { seen, out };
}
async function board(b, now, hours, read) {
  let jobs = [];
  if (b.kind === 'greenhouse') jobs = (await read(`https://boards-api.greenhouse.io/v1/boards/${b.slug}/jobs`, 'json')).jobs.map(j => ({ t: j.title, l: j.location && j.location.name, u: j.absolute_url, at: Date.parse(j.first_published) }));
  if (b.kind === 'lever') jobs = (await read(`https://api.lever.co/v0/postings/${b.slug}?mode=json`, 'json')).map(j => ({ t: j.text, l: j.categories && j.categories.location, u: j.hostedUrl, at: j.createdAt }));
  if (b.kind === 'icims') {
    const list = await read(`https://${b.slug}.icims.com/jobs/search?ss=1&searchKeyword=dispatcher&in_iframe=1`);
    const urls = [...new Set([...list.matchAll(/https:\/\/[a-z0-9-]+\.icims\.com\/jobs\/\d+\/[^"?<\s]*\/job/g)].map(m => m[0]))].slice(0, 12);
    for (const u of urls) { try { const h = await read(u + '?in_iframe=1'), d = JSON.parse((h.match(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/) || [])[1]);
      if (d.validThrough && Date.parse(d.validThrough) < now) continue; const a = [].concat(d.jobLocation || [])[0]; jobs.push({ t: d.title, l: a && a.address && [a.address.addressLocality, a.address.addressRegion].filter(Boolean).join(', '), u, at: Date.parse(d.datePosted) }); } catch { /* one page that does not read is skipped */ } }
  }
  const out = jobs.filter(j => j.u && deskJob(j.t) && fresh(j.at, now, hours)).map(j => ({ who: b.name, what: 'Hiring: ' + clean(j.t), where: clean(j.l) || 'not stated', url: j.u, at: j.at, open: 'on the live job board', kind: b.trade }));
  return { seen: jobs.length, out };
}
export async function run({ now = Date.now(), hours = 72, logs = [], hold = [], read = get } = {}) {
  const past = new Set(DONE); for (const l of logs) for (const m of String(l).matchAll(/https?:\/\/[^\s)|>\]]+/g)) past.add(linkKey(m[0]));
  const names = hold.map(squash).filter(n => n.length > 3), report = [], all = [];
  await Promise.all([...FORUMS.map(s => [s.key, () => forum(s, now, hours, read)]), ...BOARDS.map(b => [b.name, () => board(b, now, hours, read)])].map(async ([k, f]) => {
    try { const r = await f(); report.push({ source: k, ok: true, seen: r.seen, fresh: r.out.length }); all.push(...r.out); } catch (e) { report.push({ source: k, ok: false, why: String(e.message).slice(0, 60) }); } }));
  let dup = 0, held = 0; const got = new Set(), perCo = new Map(), leads = [];
  for (const x of all.sort((a, b) => b.at - a.at)) {
    const k = linkKey(x.url), blob = x.who + ' ' + (x.all || x.what) + ' ' + x.kind;
    if (!k || past.has(k) || got.has(k)) { dup++; continue; }
    if (HELD.test(blob) || names.some(n => squash(blob).includes(n))) { held++; continue; }
    got.add(k); const co = /poster$/.test(x.who) ? k : squash(x.who);
    if (perCo.has(co)) { perCo.get(co).more++; dup++; continue; }   // one line a company: the newest opening, with a count of the rest
    const row = { ...x, more: 0 }; delete row.all;   // only the title is ever printed
    perCo.set(co, row); leads.push(row);
  }
  return { hours, leads, dup, held, report: report.sort((a, b) => a.source.localeCompare(b.source)) };
}
const day = t => new Date(t).toLocaleString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
export function text(r) {
  const L = r.leads.map((x, i) => `${i + 1}. ${x.who} · ${x.kind} · ${x.where} · ${x.what}${x.more ? ` (and ${x.more} more like it)` : ''} · ${x.url} · posted ${day(x.at)} CT · ${x.open}`);
  const bad = r.report.filter(s => !s.ok);
  return [`FEEDS · ${r.leads.length} fresh and open in the last ${r.hours} hours`, ...(L.length ? L : ['No new buyer in the feeds this time.']), `Left out: ${r.dup} repeats, ${r.held} held lines of business.`,
    `Read: ${r.report.filter(s => s.ok).map(s => s.source + ' ' + s.seen).join(' · ')}.`, bad.length ? `Did not answer: ${bad.map(s => s.source + ' (' + s.why + ')').join(' · ')}.` : 'Every source answered.',
    `Sources: ${r.report.length - bad.length} of ${r.report.length} read${bad.length ? `, ${bad.length} NOT READ (a source that was not read is unknown, never zero)` : ''}.`, 'Sends: 0 · Posts: 0 · Spend: $0'].join('\n');
}

async function selfTest() {
  const now = Date.parse('2026-12-23T12:00:00Z'), H = 36e5; let bad = 0; const ok = (n, c, g) => { if (!c) { bad++; console.log('FAIL ' + n, g === undefined ? '' : JSON.stringify(g)); } };
  const item = (h, id, t, d, ago) => `<item><title><![CDATA[${t}]]></title><description><![CDATA[<p>${d}</p>]]></description><link>https://${h}/t/some-title/${id}</link><pubDate>${new Date(now - ago * H).toUTCString()}</pubDate></item>`;
  const N = 'community.n8n.io', M = 'community.make.com', topics = { 1: [false, 10], 2: [true, 10], 3: [false, 200], 334379: [true, 5], 121916: [false, 5], 9: [false, 3], 10: [false, 3], 12: [false, 4], 13: [false, 4] };
  const feeds = {
    'https://community.n8n.io/c/jobs.rss': item(N, 1, '[HIRING] Voice agent builder for our agency', 'Budget set. Mail me@x.com or 414-555-0100', 10) + item(N, 2, 'Hiring voice agent help', 'paid', 10) + item(N, 3, 'Hiring phone agent dev', 'paid', 10) + item(N, 334379, 'Hiring voice partner', 'paid', 5)
      + item(N, 9, 'I am an automation expert, hire me for voice', 'I build phone agents', 3) + item(N, 10, 'Hiring a Google Sheets helper', 'paid work on sheets', 3) + item(N, 13, 'Hiring voice help for a used car dealership', 'paid phone work', 4),
    'https://community.make.com/latest.rss': item(M, 121916, 'Hiring voice AI developer', 'paid', 5) + item(M, 12, 'Need help: missed calls to CRM for our agency', 'Looking for a paid build', 4) + item(M, 11, 'How do I parse JSON', 'question', 2)
  };
  const read = async (u, as) => { const t = u.match(/\/t\/(\d+)\.json$/); if (t) { const x = topics[t[1]]; if (!x) throw new Error('HTTP 404'); return { closed: x[0], archived: false, created_at: new Date(now - x[1] * H).toISOString() }; }
    if (feeds[u]) return feeds[u]; if (/lever\.co.*sila/.test(u)) return [['Dispatcher', 5], ['CSR', 20], ['Dispatcher', 400], ['HVAC Technician', 1]].map(([text, a], i) => ({ text, categories: { location: 'Erie, PA' }, hostedUrl: 'https://jobs.lever.co/sila/' + i, createdAt: now - a * H }));
    if (/lever/.test(u)) return [{ text: 'Call Center Representative', categories: {}, hostedUrl: 'https://jobs.lever.co/happyhiller/77', createdAt: now - 2 * H }]; if (/greenhouse/.test(u)) return { jobs: [] }; throw new Error('ENOTFOUND'); };
  const r = await run({ now, read, logs: ['old · https://jobs.lever.co/happyhiller/77 · x'], hold: [] }), urls = r.leads.map(x => linkKey(x.url));
  ok('keeps the open, fresh hiring post', urls.includes(N + '/t/1')); ok('drops a closed topic', !urls.includes(N + '/t/2')); ok('drops an old topic with a new feed date', !urls.includes(N + '/t/3'));
  ok('never the closed 334379', !urls.some(u => /334379/.test(u))); ok('never the known 121916', !urls.some(u => /121916/.test(u))); ok('drops a seller', !urls.includes(N + '/t/9')); ok('drops a post with no phone or agency word', !urls.includes(N + '/t/10'));
  ok('Make: keeps the call post, drops the question', urls.includes(M + '/t/12') && !urls.includes(M + '/t/11')); ok('held line of business is out and counted', !urls.includes(N + '/t/13') && r.held === 1, r.held);
  const s = r.leads.filter(x => x.who === 'Sila Services'); ok('one line a company with a count', s.length === 1 && s[0].more === 1, s); ok('a link already in the log is a repeat', !urls.some(u => /happyhiller/.test(u)));
  const t = text(r); ok('no email or phone in the text', !/me@x|555-0100/.test(t) && !/@/.test(t)); ok('a source that does not answer is named', /Did not answer: .*ENOTFOUND/.test(t)); ok('every lead has a link and a date', r.leads.every(x => /^https:/.test(x.url) && x.at > 0 && x.open));
  const h = await run({ now, read, hold: ['Sila Services'] }); ok('private hold names are out', !h.leads.some(x => /Sila/.test(x.who)) && h.held >= 1);
  // Dec 27 2026: phone-seat titles that were being missed, and two that were wrongly passing.
  const yes = ['Reservation Agent', 'Reservations Agent', 'Reservation Sales Agent', 'Front Desk Receptionist', 'After-Hours Receptionist', 'Call Centre Representative', 'Dispatcher', 'CSR II', 'Appointment Setter'];
  const no = ['Customer Experience Designer', 'Customer Service Manager', 'HVAC Technician', 'Director of Customer Care', 'Solar Design Engineer', 'Reservations Systems Analyst'];
  ok('phone-seat titles pass', yes.every(deskJob), yes.filter(t => !deskJob(t))); ok('designer, manager and engineer titles do not pass', !no.some(deskJob), no.filter(deskJob));
  ok('limousine and solar sources are read', ['Blacklane', 'Wheely', 'Palmetto', 'Sunnova', 'Nexamp', 'GoodLeap'].every(n => r.report.some(s => s.source === n && s.ok)), r.report.filter(s => !s.ok).map(s => s.source));
  ok('a source that was not read is counted as not read', /Sources: \d+ of \d+ read, 3 NOT READ/.test(t), t.split('\n').slice(-2));
  console.log(bad ? bad + ' failed' : 'SELF-TEST PASS · 19 of 19'); process.exitCode = bad ? 1 : 0;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), all = k => a.flatMap((x, i) => (x === k ? [a[i + 1]] : [])), one = k => all(k)[0];
  if (a.includes('--self-test')) await selfTest();
  else {
    const out = one('--out'); if (out && path.resolve(out).toLowerCase().startsWith(ROOT.toLowerCase() + path.sep) && fs.existsSync(path.join(ROOT, '.git'))) { console.error('STOP: --out is inside this public repo.'); process.exit(1); }
    const lines = f => fs.readFileSync(f, 'utf8').split(/\r?\n/).map(x => x.trim()).filter(x => x && !x.startsWith('#'));
    const r = await run({ hours: Math.min(168, Math.max(1, Number(one('--hours')) || 72)), logs: all('--log').filter(f => fs.existsSync(f)).map(f => fs.readFileSync(f, 'utf8')), hold: all('--hold').flatMap(lines) });
    const t = a.includes('--json') ? JSON.stringify(r, null, 1) : text(r); if (out) fs.writeFileSync(out, t + '\n'); console.log(t);
  }
}
