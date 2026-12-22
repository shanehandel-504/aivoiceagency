// Dec 22 2026 (BOX-021 Part 4): the after-call caller text is three short lines, matched to the outcome.
//   line 1 what is ready, line 2 "Reply STOP to opt out.", line 3 the page link alone.
// Also hands seven optional fields of the phone record to the saved page. Reads two saved workflow copies, writes the
// changed node codes, and proves them on made-up calls. It never talks to n8n and never sends a thing.
//   node tools/sms-pages/caller-text-dec22.mjs <AVA2-POSTCALL copy.json> <WF-POSTCALL AIC copy.json> <out folder>
import fs from 'node:fs'; import path from 'node:path';
const [, , avaFile, aicFile, out] = process.argv; if (!out) { console.log('needs: <ava copy> <aic copy> <out folder>'); process.exit(1); }
const code = (file, name) => { const n = JSON.parse(fs.readFileSync(file, 'utf8')).nodes.find((x) => x.name === name); if (!n) throw new Error('no node ' + name); return n.parameters.jsCode; };
const cut = (src, from, to, put) => {   // swaps one stretch, found by its first and last words; both must be there exactly once
  const a = src.indexOf(from); if (a < 0 || src.indexOf(from, a + 1) >= 0) throw new Error('start words not found once: ' + from.slice(0, 60));
  const b = src.indexOf(to, a); if (b < 0) throw new Error('end words not found: ' + to.slice(0, 60));
  return src.slice(0, a) + put + src.slice(b + to.length);
};
const FIELDS = "['caller_business_name', 'caller_industry', 'caller_city', 'unit_or_location_count', 'google_check_summary', 'recommended_3_moves', 'booked_time_ct']";
const copyLine = (src, dst, booked) => `for (const k of ${FIELDS}) { const v = (${src} || {})[k]; if (v == null || (k === 'booked_time_ct' && !${booked})) continue; if (Array.isArray(v) ? v.length : String(v).trim()) ${dst}[k] = Array.isArray(v) ? v.slice(0, 3) : String(v).trim().slice(0, 900); }`;

// AVA and AI100X: the last block of "Text Words"
const oldWords = code(avaFile, 'Text Words');
const newWords = cut(oldWords, '// Dec 19 2026 (24-hour overhaul): one crisp multi-line caller text', "__j.text_v = 'dec19';\n}\n", `// Dec 22 2026 (BOX-021): three short lines by outcome. What is ready, the STOP line, then the page link alone. Booked only on the booked line.
if (__ok && (__j.line === 'ava' || __j.line === 'ava-booked') && __j.should_send !== false) {
  const __x = __j.brand === 'ai100x', __when22 = __j.line === 'ava-booked' && !__x ? String((__j.v1_log || {}).when || '').trim() : '';
  const __u22 = __x ? __link.replace('https://aivoiceagency.ai/your-call/', 'https://ai100x.ai/your-plan/') : __link;
  const __has22 = String(__cp.recording_url || '') ? 'call recording and ' : 'call ';
  const __t22 = __x ? 'AI100X: Thanks for calling. Your AI plan and ' + (String(__cp.recording_url || '') ? 'call recording' : 'call summary') + ' are ready.'
    : 'AI Voice Agency: ' + (__when22 ? "You're set for " + __when22 + '.' : 'Thanks for calling.') + ' Your ' + __has22 + 'summary ' + (String(__cp.recording_url || '') ? 'are' : 'is') + ' ready.';
  __j.message = [__t22, 'Reply STOP to opt out.', __u22].join('\\n');
  __j.ideas_used = false; __j.text_v = 'dec22';
}
`);
const oldPage = code(avaFile, 'Call Page');
const mark = "catch (__e8) { delete ticket.summary; delete ticket.booking_status; }\n";
const newPage = cut(oldPage, mark, mark, mark + '// Dec 22 2026 (BOX-018): optional fields of the phone record, handed on only when they hold something\ntry { ' + copyLine('(call.call_analysis || {}).custom_analysis_data', 'ticket', 'booked') + ' } catch (__e9) {}\n');

// AI Chauffeur: "Compose"
const oldCompose = code(aicFile, 'Compose');
let newCompose = cut(oldCompose, '  // Dec 19 2026 (Shane\'s 24-hour overhaul): one crisp multi-line caller text by intent.', "third19, '', W.t_stop, url].join('\\n');\n", `  // Dec 22 2026 (BOX-021): three short lines by outcome. What is ready, the STOP line, then the page link alone. Booked only from this call's bookings row.
  const BK = !!st.booked, REC = !!st.recording_url;
  const when22 = (() => { try { const d = new Date(st.booked_slot); if (!st.booked_slot || isNaN(d)) return ''; const p = {}; new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).formatToParts(d).forEach((x) => { p[x.type] = x.value; }); return p.weekday + ', ' + p.month + ' ' + p.day + ' at ' + p.hour + ':' + p.minute + ' ' + p.dayPeriod + ' Central'; } catch (e) { return ''; } })();
  const sms19 = ['AI Chauffeur: ' + (BK ? (when22 ? "You're booked for " + when22 + '.' : "You're booked.") : 'Thanks for calling.')
    + (T && !BK ? ' Your rate-sheet quote and call ' + (REC ? 'recording' : 'summary') + ' are ready.' : (REC ? ' Your call recording and summary are ready.' : ' Your call summary is ready.')), W.t_stop, url].join('\\n');
`);
const m8 = "__t8.booking_status = st.booked ? 'booked' : '';";
newCompose = cut(newCompose, m8, m8, m8 + ' ' + copyLine('(__c8.call_analysis || {}).custom_analysis_data', '__t8', 'st.booked'));

fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'text-words.js'), newWords); fs.writeFileSync(path.join(out, 'call-page.js'), newPage); fs.writeFileSync(path.join(out, 'compose.js'), newCompose);

// ---- proof on made-up calls ----
let pass = 0; const bad = []; const ok = (n, v, d) => { if (v) pass++; else { bad.push(n); console.log('FAIL ' + n + (d ? ' :: ' + d : '')); } };
const Run = Object.getPrototypeOf(async () => {}).constructor;
const DateTime = { fromMillis: () => ({ toFormat: () => 'Tue, Dec 22' }) };
const run = (src, steps) => new Run('$', '$vars', 'DateTime', src)((n) => { const v = steps[n]; return { isExecuted: v !== undefined, first: () => ({ json: v || {} }), all: () => (v === undefined ? [] : [{ json: v }]) }; }, {}, DateTime);
const start = Date.UTC(2026, 11, 22, 16, 0);
const avaCall = (o) => ({ call_id: 'call_madeup1', direction: 'inbound', duration_ms: 90000, start_timestamp: start, end_timestamp: start + 90000, recording_url: 'https://rec.example/one.wav', call_analysis: { call_summary: 'The caller asked about prices.', custom_analysis_data: {} },
  collected_dynamic_variables: o.booked ? { book_status: 'BOOKED', g2_reply: 'yes', sms_consent: 'true', appointment_time: 'Wednesday December twenty-third at two thirty PM Central' } : {}, metadata: o.x ? { source: 'call-me-now', brand: 'ai100x' } : {} });
const avaSteps = (o) => { const c = Object.assign(avaCall(o), o.call || {}); const link = 'https://aivoiceagency.ai/your-call/' + (o.slug || 'ZZZZ222222'), code = link.split('/').pop();
  return { Plan: { call_for_words: c, normalize: { agent_id: 'agent_x', call_id: c.call_id }, quarantine: { industry: o.industry || '' } }, 'Contact Ref': { contact_id: o.nocontact ? '' : 'zz-test' },
    'Call Page': { link, code, call_id: c.call_id, company: o.company || '', recording_url: o.norec ? '' : 'https://rec.example/one.wav' }, 'Save Page': o.nosave ? { error: 'x' } : { code, call_id: c.call_id },
    Ideas: o.ideas ? { ideas_ok: true, trouble_spot: 'missed calls' } : {}, 'Get Call': { body: c } }; };
const NEVER = /\b(?:crm|desks?|confirm\w*|guarantee\w*|samples?|api|receptionist|hand-?off|whisper|simple|unlimited|she|her|handel)\b|[—–•]|\$|\d{3}[-. ]\d{3}[-. ]\d{4}/i;
const rows = [];
const shape = (name, t, head, link) => { const L = String(t).split('\n'); rows.push([name, t]);
  ok(name + ': three lines', L.length === 3, JSON.stringify(t)); ok(name + ': first line', L[0] === head, L[0]); ok(name + ': STOP line above the link', L[1] === 'Reply STOP to opt out.', L[1]); ok(name + ': link alone at the end', L[2] === link, L[2]);
  ok(name + ': clean words', !NEVER.test(L[0]), L[0]); ok(name + ': plain characters only', /^[\x20-\x7E\n]+$/.test(t)); ok(name + ': two text parts or less', t.length <= 306, String(t.length)); };
const A = 'https://aivoiceagency.ai/your-call/', X = 'https://ai100x.ai/your-plan/', S = ' Your call recording and summary are ready.';
const avaCases = [
  ['AVA call', {}, 'AI Voice Agency: Thanks for calling.' + S, A + 'ZZZZ222222'], ['AVA call with a company', { company: 'Z Test Dental', slug: 'z-test-dental-ZZ22ZZ' }, 'AI Voice Agency: Thanks for calling.' + S, A + 'z-test-dental-ZZ22ZZ'],
  ['AVA call with ideas', { ideas: true }, 'AI Voice Agency: Thanks for calling.' + S, A + 'ZZZZ222222'], ['AVA transportation caller', { industry: 'transportation' }, 'AI Voice Agency: Thanks for calling.' + S, A + 'ZZZZ222222'],
  ['AVA booked', { booked: true }, "AI Voice Agency: You're set for Wednesday, December 23 at 2:30 PM Central." + S, A + 'ZZZZ222222'], ['AVA booked with ideas', { booked: true, ideas: true }, "AI Voice Agency: You're set for Wednesday, December 23 at 2:30 PM Central." + S, A + 'ZZZZ222222'],
  ['AI100X plan', { x: true }, 'AI100X: Thanks for calling. Your AI plan and call recording are ready.', X + 'ZZZZ222222'], ['AI100X after a booking', { x: true, booked: true }, 'AI100X: Thanks for calling. Your AI plan and call recording are ready.', X + 'ZZZZ222222'],
  ['AVA call, no recording yet', { norec: true }, 'AI Voice Agency: Thanks for calling. Your call summary is ready.', A + 'ZZZZ222222']];
for (const [name, o, head, link] of avaCases) {
  const was = (await run(oldWords, avaSteps(o)))[0].json, now = (await run(newWords, avaSteps(o)))[0].json;
  shape(name, now.message, head, link); ok(name + ': the old text had more lines', was.message.split('\n').length > 3); ok(name + ': same send decision', now.should_send === was.should_send && now.should_send === true && now.skip_reason === was.skip_reason, JSON.stringify([was.should_send, now.should_send, now.skip_reason]));
  const drop = (j) => { const c = { ...j }; delete c.message; delete c.text_v; delete c.ideas_used; return JSON.stringify(c); }; ok(name + ': nothing else changed', drop(was) === drop(now));
}
for (const [name, o] of [['page not saved', { nosave: true }], ['no contact', { nocontact: true }], ['nine second call', { call: { duration_ms: 9000 } }], ['spam', { call: { call_analysis: { custom_analysis_data: { spam: true } } } }], ['voicemail', { call: { in_voicemail: true } }], ['outbound', { call: { direction: 'outbound' } }], ['desk transfer', { swap: true }]]) {
  const s1 = avaSteps(o); if (o.swap) s1.Plan.quarantine.handoff_swapped = true; const was = (await run(oldWords, s1))[0].json, now = (await run(newWords, s1))[0].json;
  ok('AVA ' + name + ': still not sent', now.should_send === false && JSON.stringify(now) === JSON.stringify(was), JSON.stringify([was.should_send, now.should_send, now.skip_reason]));
}
const aicSteps = (o) => { const call = { call_analysis: { call_summary: 'The caller asked for a ride to the airport. The agent gave a price.', custom_analysis_data: o.cad || {} } };
  return { Plan: Object.assign({ go: true, eligible: true, test_lane: true, call_id: 'call_madeup00000001', cell: '4145550142', priced: false, trip: {}, quote: null, turns: [{ role: 'user', content: 'Hi' }], recording_url: 'https://rec.example/two.wav', call_start_ms: start, call_end_ms: start + 60000, booked: false, booked_slot: '' }, o), 'PostCall v3 Webhook': { body: { call } } }; };
const C = 'https://aichauffeur.ai/trip/AIC3T-00000001-0142', trip = { airport: 'MKE', dest: 'Downtown', date: 'Dec 23', time: '9 AM', pax: '2', vehicle: 'sedan' }, quote = { status: 'OK', total: 145, miles: 12, vehicle_key: 'sedan' };
const aicCases = [
  ['AI Chauffeur call', {}, 'AI Chauffeur: Thanks for calling.' + S, 'call_sms'], ['AI Chauffeur quote', { priced: true, trip, quote }, 'AI Chauffeur: Thanks for calling. Your rate-sheet quote and call recording are ready.', 'quote_sms'],
  ['AI Chauffeur booked', { booked: true, booked_slot: '2026-12-23T14:30:00-06:00' }, "AI Chauffeur: You're booked for Wed, Dec 23 at 2:30 PM Central." + S, 'trip_sms'], ['AI Chauffeur booked with a quote', { booked: true, booked_slot: '2026-12-23T20:30:00Z', priced: true, trip, quote }, "AI Chauffeur: You're booked for Wed, Dec 23 at 2:30 PM Central." + S, 'trip_sms'],
  ['AI Chauffeur booked, no time on file', { booked: true }, "AI Chauffeur: You're booked." + S, 'trip_sms'], ['AI Chauffeur booked, odd time on file', { booked: true, booked_slot: 'soon' }, "AI Chauffeur: You're booked." + S, 'trip_sms'],
  ['AI Chauffeur call, no recording yet', { recording_url: '' }, 'AI Chauffeur: Thanks for calling. Your call summary is ready.', 'call_sms'], ['AI Chauffeur quote, no recording yet', { recording_url: '', priced: true, trip, quote }, 'AI Chauffeur: Thanks for calling. Your rate-sheet quote and call summary are ready.', 'quote_sms']];
for (const [name, o, head, kind] of aicCases) {
  const was = (await run(oldCompose, aicSteps(o)))[0].json, now = (await run(newCompose, aicSteps(o)))[0].json;
  shape(name, now.caller_msg.text, head, C); ok(name + ': same kind and same row', now.caller_msg.kind === kind && was.caller_msg.kind === kind && now.text_no_email === now.caller_msg.text);
  const drop = (j) => { const c = JSON.parse(JSON.stringify(j)); for (const m of c.msgs) if (m.to === 'caller') delete m.text; delete c.caller_msg.text; delete c.text_no_email; if (c.trip_row) delete c.trip_row.created_at; return JSON.stringify(c); }; ok(name + ': nothing else changed', drop(was) === drop(now));
}
{ const no = (await run(newCompose, aicSteps({ eligible: false })))[0].json; ok('AI Chauffeur not eligible: no text', no.caller_msg === null && no.text_no_email === ''); }
// the seven fields
const cad = { caller_business_name: 'Z Test Dental', caller_industry: 'Dental', caller_city: ' ', unit_or_location_count: 3, google_check_summary: null, recommended_3_moves: ['one', 'two', 'three', 'four'], booked_time_ct: 'Wed 2:30 PM', other: 'stays out' };
const want = (bk) => JSON.stringify(Object.assign({ caller_business_name: 'Z Test Dental', caller_industry: 'Dental', unit_or_location_count: '3', recommended_3_moves: ['one', 'two', 'three'] }, bk ? { booked_time_ct: 'Wed 2:30 PM' } : {}));
const line = newPage.split('\n').find((l) => l.startsWith('try { for (const k of ')); const viaPage = (c, b) => { const ticket = {}; new Function('call', 'ticket', 'booked', line)(c, ticket, b); return JSON.stringify(ticket); };
ok('AVA fields, not booked', viaPage({ call_analysis: { custom_analysis_data: cad } }, false) === want(false)); ok('AVA fields, booked', viaPage({ call_analysis: { custom_analysis_data: cad } }, true) === want(true)); ok('AVA with no fields adds nothing', viaPage({}, true) === '{}' && viaPage({ call_analysis: { custom_analysis_data: 'x' } }, true) === '{}');
ok('AVA page code reads clean', (() => { try { new Run('$', '$vars', 'DateTime', newPage); return true; } catch (e) { return false; } })()); ok('AVA page code only gained two lines', newPage.replace(/\/\/ Dec 22 2026 \(BOX-018\)[^\n]*\n[^\n]*\n/, '') === oldPage);
for (const bk of [false, true]) { const t = JSON.parse((await run(newCompose, aicSteps({ cad, booked: bk, booked_slot: bk ? '2026-12-23T14:30:00-06:00' : '' })))[0].json.trip_row.ticket_json); const got = {}; Object.keys(cad).forEach((k) => { if (k in t) got[k] = t[k]; }); ok('AI Chauffeur fields, booked ' + bk, JSON.stringify(got) === want(bk) && t.booking_status === (bk ? 'booked' : '') && !!t.summary, JSON.stringify(got)); }
for (const [n, t] of rows) console.log(`\n[${n}] ${t.length} characters\n${t}`);
console.log(`\n${pass}/${pass + bad.length} pass` + (bad.length ? '  FAILED: ' + bad.join(' | ') : '')); process.exit(bad.length ? 1 : 0);
