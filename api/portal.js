// /api/portal: relay for the private portal page at /tanya-boruch/.
// Plain Node, no packages. Forwards to the n8n "AVA portal intake" webhook, whose URL
// lives only in the Vercel env var PORTAL_INTAKE_URL (never in the repo).
// Files never pass through here: "open" returns a Google Drive resumable upload URL and
// the browser sends the bytes straight to Drive. "submit" carries the typed answers.

const hits = new Map(); // per-instance soft rate limit: 120 calls per IP per 10 minutes

function allowed(ip) {
  const now = Date.now();
  const rec = hits.get(ip) || { n: 0, t: now };
  if (now - rec.t > 600000) { rec.n = 0; rec.t = now; }
  rec.n += 1;
  hits.set(ip, rec);
  return rec.n <= 120;
}

async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  let len = 0;
  for await (const c of req) { len += c.length; if (len > 200000) throw new Error('too big'); chunks.push(c); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (req.method !== 'POST') { res.statusCode = 405; return res.end('{"ok":false}'); }
  const target = process.env.PORTAL_INTAKE_URL;
  if (!target) { res.statusCode = 503; return res.end('{"ok":false,"why":"not set"}'); }
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
  if (!allowed(ip)) { res.statusCode = 429; return res.end('{"ok":false}'); }

  let b;
  try { b = await readJson(req); } catch (e) { res.statusCode = 400; return res.end('{"ok":false}'); }
  const action = b && b.action;
  const client = String((b && b.client) || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 60);
  let out;
  if (action === 'open') {
    const size = Number(b.size);
    if (!b.name || !(size > 0) || size > 5 * 1024 ** 3) { res.statusCode = 400; return res.end('{"ok":false}'); }
    out = { action, name: String(b.name).slice(0, 120), mime: String(b.mime || '').slice(0, 100), size, client, origin: String(req.headers.origin || '') };
  } else if (action === 'submit') {
    out = { action, files: Math.max(0, Math.min(500, Number(b.files) || 0)), text: String(b.text || '').slice(0, 60000), test: b.test === true, client };
  } else { res.statusCode = 400; return res.end('{"ok":false}'); }

  try {
    const r = await fetch(target, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(out) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) { res.statusCode = 502; return res.end('{"ok":false}'); }
    res.setHeader('content-type', 'application/json');
    return res.end(JSON.stringify(action === 'open' ? { ok: true, uploadUrl: j.uploadUrl } : { ok: true }));
  } catch (e) {
    res.statusCode = 502; return res.end('{"ok":false}');
  }
};
