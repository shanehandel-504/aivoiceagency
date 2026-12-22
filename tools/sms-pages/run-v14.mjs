// node tools/sms-pages/run-v14.mjs <folder with the built v14 files> <folder that has node_modules/luxon> [outDir for the pages]
// Offline check of Page Clean v14 with made-up calls only. Nothing here reads a stored call or touches a live workflow.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const [dir, lib, out] = process.argv.slice(2); const { DateTime } = createRequire(path.resolve(lib) + '/x.js')('luxon');
const code = { ava: fs.readFileSync(path.join(dir, 'page-clean-v14.ava.js'), 'utf8'), aic: fs.readFileSync(path.join(dir, 'page-clean-v14.aic.js'), 'utf8') };
const OLD = '<!DOCTYPE html><html><head><title>old</title></head><body>old page Live Call Map</body></html>';
const run = (site, row, query = {}, id = 'TESTCODE12') => {
  const db = { 'Call Webhook': { query, params: { code: id } }, 'Trip Webhook': { query, params: { id } }, 'Lookup Call': row, 'Lookup Trip': row };
  const $ = (n) => { if (!(n in db) || (site === 'aic') !== /Trip/.test(n)) throw new Error('no node ' + n); return { first: () => ({ json: db[n] }) }; };
  return new Function('$input', '$', 'DateTime', code[site])({ first: () => ({ json: { page: OLD } }) }, $, DateTime)[0].json.page;
};
const J = JSON.stringify, T0 = Date.UTC(2026, 10, 15, 20, 0, 0), rec = 'https://example.cloudfront.net/abc/recording.wav';
const tr = (...a) => J(a.map(([role, content]) => ({ role, content })));
const base = { call_start_ms: T0, call_end_ms: T0 + 72893, recording_url: rec };
const long = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen';
export const CASES = {
  'ava-call': ['ava', { ...base, code: 'TESTCODE12', ticket_json: J({ kind: 'ava-call', booked: false, booked_when: '', company: '' }), transcript_json: tr(['agent', 'AI Voice Agency, recorded line. What can I answer?'], ['user', 'Can it book jobs into Jobber while I am on a roof?'], ['agent', 'Yes. Call us back at (414) 240-8930 any time.'], ['user', 'My cell is 414-555-0148 and dan@example.com, or 555-0199.']) }],
  'ava-booked': ['ava', { ...base, code: 'TESTCODE12', booked_at: '2026-12-22T13:00:00-06:00', ticket_json: J({ booked: true, booked_when: 'Tue, Dec 22 · 1:00 PM Central', company: 'Z. Test Dental' }), transcript_json: tr(['agent', 'What can I answer?'], ['user', 'We have ten clinics. How would callers get to the right one?']) }],
  'ava-one-turn': ['ava', { ...base, call_end_ms: T0 + 13801, ticket_json: J({ booked: false }), transcript_json: tr(['agent', 'Where do you want to start?']) }],
  'ava-no-recording': ['ava', { ...base, recording_url: '', ticket_json: J({}), transcript_json: tr(['user', 'I need a price for my two shops please.']) }],
  'ava-no-transcript': ['ava', { ...base, ticket_json: J({}), transcript_json: '[]' }],
  'ava-empty-row': ['ava', {}],
  'ava-broken-json': ['ava', { ...base, ticket_json: '{oops', transcript_json: 'not json' }],
  'ava-full-fields': ['ava', { ...base, booked_at: '', ticket_json: J({ caller_name: 'Dana Test', summary: { asked: long, happened: long, next: long }, caller_business_name: 'Test Plumbing and Heating Co', caller_city: 'West Bend', unit_or_location_count: '3', google_check_summary: 'Open now. 4.8 stars.', recommended_3_moves: ['Keep the number: It rings first.', 'Connect Jobber: Jobs land there.', 'Add Live Transfer: Urgent calls first.'] }), transcript_json: tr(['user', 'hello there from the test bench today']) }],
  'ava-vendor-words': ['ava', { ...base, ticket_json: J({ summary: { asked: 'Asked if we use Retell.', happened: 'Quoted 12 cents per minute.', next: 'Pick a time.' }, google_check_summary: 'n8n lookup ok' }), transcript_json: '[]' }],
  'ava-hostile': ['ava', { ...base, ticket_json: J({ company: '</script><script>alert(1)</script>', summary: { asked: '<img src=x onerror=alert(1)> $& $1 <!--%HEAD%-->', happened: '"quotes" & more' } }), transcript_json: tr(['user', '</script><b>bold</b> $` $\' <!--%TX%--> words here for five'], ['agent', 'function (x) {}']) }],
  'x-plan': ['ava', { ...base, ticket_json: J({ booked: false }), transcript_json: tr(['agent', 'AI100X.'], ['user', 'One phone room for six branches in two states.']) }, { brand: 'ai100x' }],
  'x-booked': ['ava', { ...base, booked_at: '2026-12-22T13:00:00-06:00', ticket_json: J({ booked: true, booked_when: 'Tue, Dec 22 · 1:00 PM Central' }), transcript_json: tr(['user', 'One phone room for six branches in two states.']) }, { brand: 'ai100x' }],
  'aic-call': ['aic', { ...base, tz: 'America/Chicago', ticket_json: J({ sample: false, kind: 'call', trip: { airport: '', dest: '', date: '', time: '', flight: '', pax: '0', bags: 'not given', vehicle: '' }, quote: null }), transcript_json: tr(['user', 'I run a limousine company, so what can this do for me?']) }],
  'aic-quote': ['aic', { ...base, tz: 'America/Chicago', html: 'x with gratuity and fuel included', ticket_json: J({ sample: true, kind: 'trip', trip: { airport: "Chicago O'Hare Airport", dest: 'The Drake Hotel in Chicago', date: 'tomorrow', time: 'four PM', flight: '', pax: '4', bags: '8', vehicle: 'Mercedes-Benz executive Sprinter' }, quote: { status: 'OK', place: 'Chicago', total: 749, miles: 19, vehicle: 'Mercedes-Benz executive Sprinter' } }), transcript_json: tr(['user', 'I need a ride to the airport tomorrow at four PM.'], ['user', 'Four one four. Five five five. Zero one four two.'], ['agent', 'Got it, four one four - five five five - zero one four two. And four passengers, eight bags at four thirty.'], ['user', 'or 4145550142 or 414 555 01 42']) }],
  'aic-trip-booked': ['aic', { ...base, tz: 'America/Chicago', ticket_json: J({ booked: true, kind: 'trip', trip: { airport: 'MKE', dest: 'Kohler', date: 'December 3', time: '6 AM', flight: 'UA 1242', pax: '2', bags: '2', vehicle: 'Sedan' }, quote: { status: 'OK', total: 1115, miles: 58 } }), transcript_json: tr(['user', 'A sedan to Kohler on December third please.']) }],
  'aic-discovery-booked': ['aic', { ...base, tz: 'America/Chicago', ticket_json: J({ booked: true, kind: 'call', trip: { airport: '' }, quote: null }), transcript_json: tr(['user', 'I would like to set up a call with the team on Monday.']) }],
  'aic-first-layout': ['aic', { ...base, tz: 'America/Chicago', html: '<table><tr><td class="a">Trip</td><td>Airport run</td></tr><tr><td>Pickup</td><td>123 Test &amp; Main</td></tr><tr><td>Drop-off</td><td>MKE Airport</td></tr><tr><td>Contact</td><td>Dana Test 414-555-0148</td></tr><tr><td>Email</td><td>dana@example.com</td></tr><tr><td>Passengers</td><td>3</td></tr></table>', ticket_json: J({ route: 'x', has_trip: true, appointment_booked: false, caller_name: 'Dana Test' }), transcript_json: tr(['agent', 'Reservations.']) }]
};
const inline = (p) => { let n = 0; for (const part of p.split('<script').slice(1)) { const h = part.slice(0, part.indexOf('>')), b = part.slice(part.indexOf('>') + 1, part.indexOf('</script>')); if (/json/.test(h)) { JSON.parse(b); n++; } else if (!/\ssrc=/.test(h) && b.trim()) { new Function(b); n++; } } return n; };
let bad = 0, all = 0; const ok = (name, what, v) => { all++; if (!v) { bad++; console.log('FAIL', name, '·', what); } };
const text = (p) => p.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]*>/g, ' ');
if (process.argv[1] && path.basename(process.argv[1]) === 'run-v14.mjs') {
  const P = {}; for (const [n, a] of Object.entries(CASES)) {
    const p = P[n] = run(a[0], a[1], a[2] || {}), host = a[0] === 'aic' ? 'aichauffeur.ai' : a[2] ? 'ai100x.ai' : 'aivoiceagency.ai', D = JSON.parse(p.split('id="mp-data">')[1].split('</script>')[0]);
    if (out) { fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, n + '.html'), p); }
    ok(n, 'a clean page came out', p.includes('body class="cl pc"') && p.endsWith('</html>') || p.trimEnd().endsWith('</html>') && !p.includes('old page'));
    ok(n, 'scripts read', inline(p) === 1); ok(n, 'no marker left', !p.includes('<!--%') || n === 'ava-hostile' && !/<!--%[A-Z]+%-->/.test(p));
    for (const w of ['Live Call Map', 'Enter your business name', 'Show the Route on Google Maps', 'Check My Address on Google Maps', '<video', 'VideoObject', '$250', 'portal.js', 'visit-pulse', 'preview-clean', 'I run…', 'I run...', 'SERVING ALL', '"preview":true']) ok(n, 'zero: ' + w, !p.includes(w));
    const links = [...p.matchAll(/href="([^"]+)"/g)].map((m) => m[1]), other = links.filter((u) => /^https?:/.test(u) && !u.startsWith('https://' + host)); ok(n, 'links stay on ' + host + ' ' + other[0], other.length === 0);
    ok(n, 'no bare paths', !links.some((u) => u.startsWith('/'))); ok(n, 'noindex', p.includes('name="robots" content="noindex, nofollow"'));
    ok(n, 'the 90 Days line', p.includes('Dialed In &amp; Tested on 90 Days of Your Call Recordings')); ok(n, 'three moves', (p.match(/data-pc="move"/g) || []).length === 3);
    ok(n, 'player only with a recording', p.includes('<audio') === !!a[1].recording_url); ok(n, 'transcript pill only with a transcript', p.includes('>Tap to Unfold Full Transcript</button>') === D.transcript.length > 0);
    const who = a[0] === 'aic' ? 'AI Chauffeur' : 'AVA', at = (x) => p.indexOf(x);
    ok(n, 'three-point words', ['What You Asked For', 'What ' + who + ' Did', 'What Happens Next'].every((x) => p.includes('<b>' + x + '</b>')) && !/<b>(What You Asked|What Happened|Next Step)<\/b>|Read Full Transcript|Every word you said/.test(p));
    ok(n, 'player, then transcript button, then the three points', (!a[1].recording_url || at('<audio') < at('<div class="tm">')) && (!D.transcript.length || at('data-pc="txpill"') < at('<div class="tm">') && (!a[1].recording_url || at('<audio') < at('data-pc="txpill"'))));
    ok(n, 'privacy, terms and SMS policy', [/>Privacy</, />Terms</, />SMS Policy</].every((x) => x.test(p)));
    ok(n, 'phones hidden', !/555.?0148|555.?0142|0199(?!<)/.test(text(p).replace(/•••[-) •]*\d{4}/g, ''))); ok(n, 'emails hidden', !/dan@|dana@/.test(p)); ok(n, 'one brand line shown', p.includes(a[0] === 'aic' ? '(414) 775-0019' : '(414) 240-8930'));
  }
  const h1 = (n) => /<h1[^>]*>([^<]*)</.exec(P[n])[1], b = (n, k) => (new RegExp('data-pc="' + k + '">([^<]*)<').exec(P[n]) || [])[1];
  const eq = (n, w, got, want) => { all++; if (got !== want) { bad++; console.log('FAIL', n, w, '| got:', got, '| want:', want); } };
  eq('ava-call', 'h1', h1('ava-call'), 'Your Call Is Ready.'); eq('ava-booked', 'h1', h1('ava-booked'), 'Your Discovery Call Is Booked.'); eq('ava-booked', 'did', b('ava-booked', 'did'), 'Booked your call for Tue, Dec 22, 1:00 PM CT.');
  ok('ava-booked', 'button says booked', (P['ava-booked'].match(/Discovery Call Booked · View or Change Time/g) || []).length === 2 && !P['ava-booked'].includes('Book Your 20-Minute')); ok('ava-booked', 'business name shown', P['ava-booked'].includes('data-pc="lead">Z. Test Dental<'));
  ok('ava-booked', 'share card', P['ava-booked'].includes('/assets/og/ava-booked-card-20261219.png')); ok('ava-call', 'time on first paint', P['ava-call'].includes('0:00 / 1:13') && P['ava-call'].includes('data-len="72.9"') && P['ava-call'].includes('type="audio/wav"'));
  ok('ava-call', 'our own line stays readable', P['ava-call'].includes('Call us back at (414) 240-8930')); ok('ava-call', 'masks', P['ava-call'].includes('(•••) •••-0148 and da•••@example.com, or •••-0199')); ok('ava-call', 'named tool', P['ava-call'].includes('Connect Jobber'));
  eq('ava-full-fields', 'h1', h1('ava-full-fields'), 'Your Call Is Ready, Dana.'); ok('ava-full-fields', 'moves from the call', P['ava-full-fields'].includes('<h3>Add Live Transfer</h3>'));
  ok('ava-vendor-words', 'tool names and cents stay out', !/retell|n8n|cents/i.test(P['ava-vendor-words'])); ok('ava-hostile', 'nothing runs', !/<img|<script>alert|<b>bold/.test(P['ava-hostile']) && P['ava-hostile'].includes('&lt;img src=x'));
  eq('x-plan', 'h1', h1('x-plan'), 'Your AI Plan Is Ready.'); eq('x-booked', 'h1', h1('x-booked'), 'Your Discovery Call Is Booked.'); eq('x-booked', 'did', b('x-booked', 'did'), 'Booked your call for Tue, Dec 22, 1:00 PM CT.');
  eq('aic-quote', 'h1', h1('aic-quote'), 'Your Rate-Sheet Quote Is Ready.'); eq('aic-quote', 'asked', b('aic-quote', 'asked'), 'A ride from Chicago O\'Hare Airport to The Drake Hotel.'); eq('aic-quote', 'did', b('aic-quote', 'did'), 'Quoted your trip at $749.');
  ok('aic-quote', 'rows', ['<dt>Airport</dt><dd>Chicago O\'Hare Airport</dd>', '<dt>Drop-off</dt><dd>The Drake Hotel in Chicago</dd>', '<dt>Date</dt><dd>Mon, Nov 16</dd>', '<dt>Time</dt><dd>4:00 PM</dd>', '<dt>Quote</dt><dd>$749 with gratuity and fuel included</dd>', 'demo rate card'].every((x) => P['aic-quote'].includes(x)));
  ok('aic-quote', 'spoken numbers hidden, trip words kept', (P['aic-quote'].match(/\(number hidden\)/g) || []).length >= 4 && P['aic-quote'].includes('And four passengers, eight bags at four thirty.') && !/Zero one four two/i.test(P['aic-quote'])); ok('aic-quote', 'dark first paint', P['aic-quote'].includes('html{background:#0A0D12}'));
  eq('aic-trip-booked', 'h1', h1('aic-trip-booked'), 'Your Trip Summary Is Ready.'); ok('aic-trip-booked', 'the booking button still offers a call', P['aic-trip-booked'].includes('Book Your 20-Minute Discovery Call') && P['aic-trip-booked'].includes('$1,115'));
  eq('aic-discovery-booked', 'h1', h1('aic-discovery-booked'), 'Your Discovery Call Is Booked.'); eq('aic-call', 'h1', h1('aic-call'), 'Your Call Is Ready.'); ok('aic-call', 'no empty trip pill', !P['aic-call'].includes('See Trip Details'));
  ok('aic-first-layout', 'pickup and drop-off, never the contact row', P['aic-first-layout'].includes('<dd>123 Test &amp; Main</dd>') && !/Contact|0148/.test(P['aic-first-layout']));
  ok('email', 'the email view is untouched', run('ava', CASES['ava-call'][1], { view: 'email' }) === OLD && run('aic', CASES['aic-call'][1], { view: 'email' }) === OLD);
  console.log(bad ? `v14 OFFLINE: ${bad} FAILED of ${all}` : `v14 OFFLINE: ALL PASS (${all} checks, ${Object.keys(CASES).length} calls)`); process.exit(bad ? 1 : 0);
}
