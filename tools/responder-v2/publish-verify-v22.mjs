// tools/responder-v2/publish-verify-v22.mjs · Dec 20 2026. Activates the new v2.2 Stage-A workflow (it is not the live v2/v2.1,
// so no live path changes), reads back the PUBLISHED version, checks the n8n Variable KEYS it needs (names only, never values),
// then verifies the webhook: an unsigned POST must 401, and one signed synthetic POST (no contact id, so no CRM write, no note,
// and STAGE_LOCK means no message) must 200. Test runs capped at 2. Prints ids and statuses only.
// Run: doppler run --project ava-prod --config prd -- node tools/responder-v2/publish-verify-v22.mjs <workflowId> [--no-activate]
const HOST = 'https://circulant.app.n8n.cloud';
const KEY = process.env.N8N_API_KEY;
if (!KEY) { console.error('N8N_API_KEY missing'); process.exit(1); }
const id = process.argv[2];
const api = async (method, path, body) => {
  const r = await fetch(HOST + '/api/v1' + path, { method, headers: { 'X-N8N-API-KEY': KEY, 'Content-Type': 'application/json', accept: 'application/json' },
    body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch (e) { j = { raw: t.slice(0, 200) }; }
  return { status: r.status, j };
};
const vars = await api('GET', '/variables?limit=200');
const all = (vars.j.data || []);
const has = (k) => { const v = all.find((x) => x.key === k); return v ? (String(v.value || '').length ? 'set' : 'EMPTY') : 'MISSING'; };
for (const k of ['RESPONDER_SHARED_SECRET', 'OUR_NUMBERS', 'OWNER_ALERT_CONTACT_ID', 'OWNER_SMS_FROM', 'HQ_FEED_URL', 'HQ_FEED_SECRET']) console.log('var ' + k + ': ' + has(k));
if (!process.argv.includes('--no-activate')) {
  const a = await api('POST', '/workflows/' + id + '/activate');
  console.log('activate -> ' + a.status + ' active=' + a.j.active);
}
const w = (await api('GET', '/workflows/' + id)).j;
const core = ((w.activeVersion || {}).nodes || []).find((n) => n.name === 'Responder v2 core (decide + lock)');
const js = core ? core.parameters.jsCode : '';
console.log('active=' + w.active + ' versionId=' + w.versionId + ' activeVersionId=' + w.activeVersionId + ' published-core: STAGE_LOCK=' + /const STAGE_LOCK = true;/.test(js) + ' STAGE_MODE=' + /const STAGE_MODE = true;/.test(js) + " VERSION=" + (/const VERSION = '([\d.]+)'/.exec(js) || [])[1]);
const url = HOST + '/webhook/ava-live-responder-v22-stage-a';
const u = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ channel: 'SMS', message: 'unsigned test' }) });
console.log('unsigned POST -> ' + u.status + ' (want 401)');
const sec = (all.find((x) => x.key === 'RESPONDER_SHARED_SECRET') || {}).value || '';
if (sec) {
  const s = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-ava-responder-secret': sec },
    body: JSON.stringify({ channel: 'SMS', brand: 'ava', message: 'TEST v2.2 webhook check: how much is it per month?', at: Date.now() }) });
  console.log('signed synthetic POST -> ' + s.status + ' ' + (await s.text()).slice(0, 80));
}
