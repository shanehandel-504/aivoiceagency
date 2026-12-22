// Dec 22 2026 (BOX-018, BOX-023): the website callback flow gets three small edits, and the ring-status flow goes on.
//   1. Guard: keeps the two-box consent receipt the website sent, cleaned.   2. Note: writes that receipt on the CRM contact.
//   3. Shape answer: hands the ring's reference back, on the secret lane only, so the page can read the ring's real state.
// Nothing here rings a phone. The proof runs the real node code on made-up requests with stand-ins.
//   node callback-receipt-dec22.mjs prove <ring copy.json> <status copy.json>
//   node callback-receipt-dec22.mjs ring <ring copy.json> [--go]       puts the three edits into the live ring flow, one version
//   node callback-receipt-dec22.mjs status <status copy.json> [--go]   new name and note, then turns the read-only status flow on
// ring and status read the key from the vault (N8N_API_KEY) and never print it. Without --go they only read.
import fs from 'node:fs';
const go = process.argv.includes('--go'), [mode, fileA, fileB] = process.argv.slice(2).filter((x) => x !== '--go');
const stop = (m) => { console.log('STOP: ' + m); process.exit(1); }, load = (f) => JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, ''));
if (!['prove', 'ring', 'status'].includes(mode) || !fileA) stop('say prove, ring or status, then the saved copy');
const G = 'Guard: secret, consent, E.164, limits', N = 'Note (page + question)', S = 'Shape answer';
const node = (w, name) => w.nodes.find((x) => x.name === name) || stop('no node ' + name);
const one = (src, a, b) => { const i = src.indexOf(a); if (i < 0 || src.indexOf(a, i + 1) >= 0) stop('not found exactly once: ' + a.slice(0, 70)); return src.slice(0, i) + b + src.slice(i + a.length); };

const RECEIPT = `// Dec 22 2026: the consent receipt the website stamped (exact words of both boxes). Cleaned again here; the number is this flow's own checked one.
const cr = (b.consent_receipt && typeof b.consent_receipt === 'object' && !Array.isArray(b.consent_receipt)) ? b.consent_receipt : null;
const consent_receipt = cr ? { id: clip(cr.id, 40), version: clip(cr.version, 24), at: clip(cr.at, 30), at_page: clip(cr.at_page, 30), brand, seller: clip(cr.seller, 60), callback_number: clip(cr.callback_number, 20), phone,
  consent_call: cr.consent_call === true, consent_call_text: clip(cr.consent_call_text, 260), consent_followup: cr.consent_followup === true, consent_followup_text: clip(cr.consent_followup_text, 260), page: clip(cr.page, 160) } : null;
`;
const NOTE = ` + (() => { const c = j.consent_receipt; if (!c) return ''; const yes = (v) => v ? 'TICKED' : 'NOT TICKED'; return '\\n\\nCONSENT RECEIPT ' + (c.id || '-') + ' (' + (c.version || '-') + ')\\nServer time: ' + (c.at || '-') + '\\nPage time: ' + (c.at_page || '-') + '\\nSeller: ' + (c.seller || '-') + '\\nCalls from: ' + (c.callback_number || '-') + '\\nCalls to: ' + c.phone + '\\nPage: ' + (c.page || '-') + '\\nBox 1, this one call: ' + yes(c.consent_call) + '\\n"' + (c.consent_call_text || '-') + '"\\nBox 2, follow-up texts or emails: ' + yes(c.consent_followup) + '\\n"' + (c.consent_followup_text || '-') + '"'; })()`;
const edit = (w) => {
  const g = node(w, G), n = node(w, N), s = node(w, S);
  g.parameters.jsCode = one(one(g.parameters.jsCode, "return [{ json: { next: true, lane: same ? 'secret' : 'public'", RECEIPT + "return [{ json: { next: true, lane: same ? 'secret' : 'public'"), "  idem: 'cmn-' + phone.slice(-10)", "  consent_receipt,\n  idem: 'cmn-' + phone.slice(-10)");
  n.parameters.jsonBody = one(n.parameters.jsonBody, "'\\nAt: ' + new Date().toISOString();", "'\\nAt: ' + new Date().toISOString()" + NOTE + ';');
  s.parameters.jsCode = one(s.parameters.jsCode, "body: { ok: true, mode: 'queued' } }", "body: Object.assign({ ok: true, mode: 'queued' }, $('" + G + "').first().json.lane === 'secret' ? { ref: String(r.body.call_id) } : {}) }");
  return w;
};

if (mode === 'prove') {
  if (!fileB) stop('prove needs both copies');
  const ring = load(fileA), was = load(fileA), st = load(fileB); edit(ring);
  let pass = 0, bad = 0; const ok = (t, v, d) => { if (v) pass++; else { bad++; console.log('FAIL ' + t + (d ? ' :: ' + d : '')); } };
  const SECRET = 'standin-secret-0123456789abcdef', OWN = '4145550000', mem = {};
  const vars = { CALLBACK_SHARED_SECRET: SECRET, OUR_NUMBERS: OWN, OWNER_ALERT_CONTACT_ID: 'owner-row' };
  const run = (w, name, input, ran) => new Function('$input', '$', '$vars', '$getWorkflowStaticData', node(w, name).parameters.jsCode)({ first: () => ({ json: input }) }, (k) => ({ first: () => ({ json: ran[k] }) }), vars, () => mem)[0].json;
  const expr = (w, name, ran) => { const m = /^=\{\{([\s\S]*)\}\}$/.exec(node(w, name).parameters.jsonBody); return JSON.parse(new Function('$', 'return (' + m[1] + ')')((k) => ({ first: () => ({ json: ran[k] }) }))); };
  let who = 0; const req = (o = {}) => ({ headers: o.open ? { 'x-ava-lane': 'site-api-v1', 'x-ava-site-origin': 'https://aichauffeur.ai' } : { 'x-ava-callback-secret': o.secret || SECRET },
    body: Object.assign({ phone: '+1414222' + (1000 + ++who), consent: true, brand: 'aic', call_channel: 'web_callback', page: '/', question: 'Do you quote airport rides?', visitor: 'v' + who, source_domain: 'aichauffeur.ai' }, o.body) });
  const T1 = 'Call me once. Yes, AI Chauffeur may place one automated AI phone agent demo call to this number now, from (414) 775-0019.', T2 = 'Optional. Also send me up to 2 follow-up texts or emails about my setup. Reply STOP to opt out.';
  const rec = (o) => ({ consent_receipt: Object.assign({ id: 'ab12cd34ef56ab78', version: 'dec22', at: '2026-12-22T07:30:00.000Z', at_page: '2026-12-22T07:29:59.120Z', brand: 'aic', seller: 'AI Chauffeur', callback_number: '+14147750019', phone: '+19995550000', consent_call: true, consent_call_text: T1, consent_followup: true, consent_followup_text: T2, page: '/book', visitor: 'hash', user_agent: 'made up' }, o) });
  // walks the flow the way its lines run; the CRM and the phone platform are stand-ins
  const walk = (w, r, o = {}) => { const ran = {}; const g = ran[G] = run(w, G, r, ran); if (!g.next) return { g, answer: g };
    ran['Read concurrency'] = { statusCode: 200, body: { current_concurrency: 0 } }; const c = ran['Capacity + agent'] = run(w, 'Capacity + agent', { statusCode: 200, body: { inbound_agents: [{ agent_id: 'agent_0123456789abcdef01', agent_version: 7 }] } }, ran);
    let note = null; if (c.write_crm) { ran['Owner-rail assert'] = run(w, 'Owner-rail assert', { body: { contact: { id: o.owner ? 'owner-row' : 'lead-1' } } }, ran); note = expr(w, N, ran).body; }
    const ringBody = run(w, 'Build ring', {}, ran).ring; const answer = run(w, S, o.fail ? { statusCode: 500, body: {} } : { statusCode: 201, body: { call_id: 'call_0a1b2c3d4e5f60718293a4b5c6d' } }, ran); return { g, c, note, ring: ringBody, answer, row: ran['Owner-rail assert'] }; };
  const noTime = (t) => String(t).replace(/At: \S+/, 'At: X'), J = JSON.stringify, pair = (o, w = {}) => { const r = req(o); Object.keys(mem).forEach((k) => delete mem[k]); const a = walk(was, r, w); Object.keys(mem).forEach((k) => delete mem[k]); return [a, walk(ring, r, w)]; };
  let [a, z] = pair({});
  ok('no receipt: same note', noTime(a.note) === noTime(z.note)); ok('no receipt: same ring', J(a.ring) === J(z.ring)); ok('no receipt: value is empty', z.g.consent_receipt === null);
  ok('secret lane: answer carries the reference', z.answer.status === 200 && z.answer.body.ok === true && z.answer.body.mode === 'queued' && z.answer.body.ref === 'call_0a1b2c3d4e5f60718293a4b5c6d'); ok('reference fits what the website accepts', /^[A-Za-z0-9_-]{8,80}$/.test(z.answer.body.ref));
  [a, z] = pair({ open: true, body: rec() }); ok('open lane: answer unchanged, no reference', J(a.answer) === J(z.answer) && !('ref' in z.answer.body)); ok('open lane: receipt still lands on the contact', /CONSENT RECEIPT ab12cd34ef56ab78/.test(z.note));
  [a, z] = pair({ body: rec() }); const L = z.note.split('\n'); console.log('--- the note, made-up data ---\n' + z.note + '\n---');
  ok('old note words come first, unchanged', noTime(z.note).startsWith(noTime(a.note))); ok('box 1 words, exact', L.includes('"' + T1 + '"')); ok('box 2 words, exact', L.includes('"' + T2 + '"')); ok('both ticks', z.note.includes('Box 1, this one call: TICKED') && z.note.includes('Box 2, follow-up texts or emails: TICKED'));
  ok('both clocks', z.note.includes('Server time: 2026-12-22T07:30:00.000Z') && z.note.includes('Page time: 2026-12-22T07:29:59.120Z')); ok('the number is the checked one, not the one in the receipt', z.note.includes('Calls to: ' + z.g.phone) && !z.note.includes('9995550000')); ok('ring is the same with a receipt', J(a.ring) === J(z.ring)); ok('note is short enough', z.note.length < 2000, String(z.note.length));
  [a, z] = pair({ body: rec({ consent_followup: false }) }); ok('box 2 left empty says NOT TICKED', z.note.includes('Box 2, follow-up texts or emails: NOT TICKED')); [a, z] = pair({ body: rec({ consent_followup: 'yes' }) }); ok('only a real true counts as ticked', z.note.includes('Box 2, follow-up texts or emails: NOT TICKED'));
  for (const [t, v] of [['a word', 'hello'], ['a list', [1, 2]], ['nothing', null], ['a number', 7]]) { [a, z] = pair({ body: { consent_receipt: v } }); ok('receipt that is ' + t + ': same as none', noTime(a.note) === noTime(z.note) && z.g.consent_receipt === null && J(a.ring) === J(z.ring)); }
  [a, z] = pair({ body: rec({ consent_call_text: '<script>{{x}}</script>\n\u0007' + 'w'.repeat(900), seller: { a: 1 }, id: null }) }); ok('odd words are cleaned and cut', !/[<>{}\u0007]/.test(z.note) && z.g.consent_receipt.consent_call_text.length <= 260);
  [a, z] = pair({ body: Object.assign({ phone: '+14145550000' }, rec()) }); if (z.g.next) { ok('our own number: no CRM write', z.note === null && z.c.write_crm === false); } else ok('our own number shape refused as before', J(a.answer) === J(z.answer));
  vars.OUR_NUMBERS = '4142223333'; [a, z] = pair({ body: Object.assign({ phone: '+14142223333' }, rec()) }); ok('our own number: no note, still rings', z.note === null && z.c.write_crm === false && z.answer.status === 200 && J(a.ring) === J(z.ring));
  [a, z] = pair({ body: rec() }, { owner: true }); ok('owner row: the note goes nowhere', z.row.contact_id === '' && z.row.owner_hit === true);
  [a, z] = pair({ body: rec() }, { fail: true }); ok('ring did not start: same answer, no reference', J(a.answer) === J(z.answer) && z.answer.status === 502);
  for (const [t, o, code] of [['wrong secret', { secret: 'x'.repeat(31) }, 401], ['no consent', { body: { consent: false } }, 400], ['emergency number', { body: { phone: '+19112223333' } }, 400]]) { [a, z] = pair(o); ok(t + ': refused as before', J(a.answer) === J(z.answer) && z.answer.status === code, J(z.answer)); }
  Object.keys(mem).forEach((k) => delete mem[k]); const same = req({ body: rec() }); const c3 = [1, 2, 3].map(() => walk(ring, same).answer.status); ok('third ring to one number is refused', c3.join() === '200,200,429', c3.join());
  // the read-only status flow, same stand-ins
  const SG = 'Guard: secret + ref', sm = {}, srun = (name, input, ran) => new Function('$input', '$', '$vars', '$getWorkflowStaticData', node(st, name).parameters.jsCode)({ first: () => ({ json: input }) }, (k) => ({ first: () => ({ json: ran[k] }) }), vars, () => sm)[0].json;
  const REF = 'call_0a1b2c3d4e5f60718293a4b5c6d', ask = (h, b) => srun(SG, { headers: h, body: b }, {}), K = { 'x-ava-callback-secret': SECRET };
  ok('status: no secret is 401', ask({}, { ref: REF }).status === 401); ok('status: wrong secret is 401', ask({ 'x-ava-callback-secret': 'y'.repeat(31) }, { ref: REF }).status === 401); ok('status: bad reference is 400', ask(K, { ref: 'call_../x' }).status === 400);
  const good = ask(K, { ref: REF }); ok('status: reads the reference the ring flow gave', good.next === true && good.ref === REF); const state = (r) => srun('Shape state', r, { [SG]: { ref: REF } }), body = (o) => ({ statusCode: 200, body: Object.assign({ call_id: REF, metadata: { source: 'call-me-now' }, call_status: 'registered', transcript: 'never shown', to_number: '+14142220000' }, o) });
  for (const s of ['registered', 'ongoing', 'ended', 'not_connected', 'error']) ok('status: ' + s, J(state(body({ call_status: s }))) === J({ status: 200, body: { ok: true, state: s } }));
  ok('status: a call that is not a website callback is never shown', state(body({ metadata: { source: 'other' } })).status === 404); ok('status: another call is never shown', state(body({ call_id: 'call_other' })).status === 404); ok('status: unknown state says unread', state(body({ call_status: 'odd' })).status === 502);
  let left = 0; for (let i = 0; i < 20; i++) if (ask(K, { ref: REF }).next) left++; ok('status: twelve reads a ring', left === 11, String(left));
  const names = ring.nodes.filter((x, i) => J(x) !== J(was.nodes[i])).map((x) => x.name); ok('only three nodes change', names.length === 3 && [G, N, S].every((x) => names.includes(x)), names.join()); console.log(`${pass}/${pass + bad} pass, nothing rang, nothing was sent`); process.exit(bad ? 1 : 0);
}

const key = process.env.N8N_API_KEY; if (!key) stop('no key in this shell');
const copy = load(fileA), root = 'https://circulant.app.n8n.cloud/api/v1/workflows/' + copy.id, H = { 'X-N8N-API-KEY': key, accept: 'application/json', 'content-type': 'application/json' };
const call = async (method, u, b) => { const r = await fetch(u, { method, headers: H, body: b ? JSON.stringify(b) : undefined }); if (!r.ok) stop(method + ' ' + r.status + ' ' + (await r.text()).slice(0, 300)); return r.json(); };
const live = (w) => w.activeVersionId || (w.activeVersion && w.activeVersion.versionId) || '', say = (t, w) => console.log(`${t}: ${w.name} | active ${w.active} | versionId ${w.versionId} | live ${live(w) || 'none'} | ${w.nodes.length} nodes`);
const bare = (n) => JSON.stringify({ name: n.name, type: n.type, typeVersion: n.typeVersion, parameters: n.parameters, credentials: n.credentials, disabled: n.disabled, onError: n.onError, webhookId: n.webhookId }), diff = (a, b) => a.nodes.filter((o) => bare(o) !== bare(b.nodes.find((x) => x.name === o.name) || {})).map((o) => o.name);
const before = await call('GET', root); say('before', before); if (before.versionId !== copy.versionId || diff(copy, before).length || before.nodes.length !== copy.nodes.length) stop('the workflow is not the saved copy any more; save a new copy and look first');
const next = JSON.parse(JSON.stringify(before)), send = (w) => call('PUT', root, { name: w.name, nodes: w.nodes, connections: w.connections, settings: w.settings || {} });
let want;
if (mode === 'ring') { if (!before.active || live(before) !== before.versionId) stop('not live, or an unpublished draft is open'); edit(next); want = [G, N, S]; }
else { if (before.active) stop('already on'); next.name = 'WF-AVA-CALLBACK-STATUS-v1'; const s = next.nodes.find((x) => /stickyNote/.test(x.type)) || stop('no sticky note'); s.parameters.content = '## WF-AVA-CALLBACK-STATUS-v1\nON since Dec 22 2026 (Shane, BOX-018 and BOX-023). Read-only: it reads one website callback ring and answers its state. It never dials, sends or saves. It answers 401 without the shared secret (n8n Variable CALLBACK_SHARED_SECRET). Limits: 12 reads a ring in 10 minutes, 600 a day. Turn it off any time: the page then shows Dialing and the tap-to-call button.'; want = [s.name]; }
const will = diff(before, next); if (will.length !== want.length || !want.every((x) => will.includes(x))) stop('would change: ' + will.join()); console.log('changes only: ' + will.join(' | ')); if (!go) { console.log('DRY: nothing sent. Add --go.'); process.exit(0); }
await send(next); if (mode === 'status') await call('POST', root + '/activate'); const now = await call('GET', root); say('after', now); const did = diff(before, now);
console.log(now.active && live(now) === now.versionId && did.length === want.length && want.every((x) => did.includes(x)) && !diff(next, now).length && JSON.stringify(now.connections) === JSON.stringify(before.connections) ? 'OK: only those nodes changed, and it is live' : 'CHECK: something differs: ' + did.join()); console.log('settings kept: ' + (JSON.stringify(before.settings) === JSON.stringify(now.settings)));
