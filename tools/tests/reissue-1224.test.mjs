// tools/tests/reissue-1224.test.mjs · Dec 24 2026 · one regression test for every bug in the reissued Prompt 1, step 1. No network, no calls, $0.
// Runs on this checkout, or on any copy of the code:  SRC=<folder> AIC=<aichauffeur folder> node --test tools/tests/reissue-1224.test.mjs
// The browser files run in a small stand-in page (timers and events by hand), so a press can land inside a 200 ms gap.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import vm from 'node:vm';
import { createRequire } from 'node:module'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { execFileSync } from 'node:child_process';
const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), SRC = path.resolve(process.env.SRC || HERE), AIC = process.env.AIC ? path.resolve(process.env.AIC) : '';
const require = createRequire(import.meta.url), read = (f, r = SRC) => fs.readFileSync(path.join(r, f), 'utf8').replace(/\r\n/g, '\n');
Object.assign(process.env, { CHAT_AGENT_LIVE: 'true', RETELL_CHAT_API_KEY: 'k'.repeat(24), ASK_CID_SECRET: 's'.repeat(40), RETELL_CHAT_AGENT_ID_AVA: 'agent_test0001', RETELL_CHAT_AGENT_VERSION_AVA: '1', RETELL_CHAT_AGENT_ID_AIC: 'agent_test0002', RETELL_CHAT_AGENT_VERSION_AIC: '1', ASK_LOG_LIVE: 'false' });

/* ---------- a very small page ---------- */
function page(o = {}) {
  let now = 0, id = 0; const timers = new Map(), docL = {}, winL = {}, frames = [];
  const later = (f, ms, every) => { timers.set(++id, { f, at: now + (ms || 0), every: every ? Math.max(1, ms) : 0 }); return id; };
  async function tick(ms) { const end = now + ms; for (;;) { const n = [...timers].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0]; if (!n) break; now = n[1].at; if (n[1].every) n[1].at += n[1].every; else timers.delete(n[0]); n[1].f(); await flush(); } now = end; await flush(); }
  const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); await new Promise(r => setImmediate(r)); };
  class El {
    constructor(t) { this.tagName = String(t).toUpperCase(); this.childNodes = []; this.at = {}; this.l = {}; this.parentNode = null; this.style = { setProperty() {}, removeProperty() {} }; this.value = ''; this.scrollTop = 0; this._t = ''; const s = this; this.classList = { set: () => new Set(String(s.className || '').split(/\s+/).filter(Boolean)), add(...c) { const x = this.set(); c.forEach(v => x.add(v)); s.className = [...x].join(' '); }, remove(...c) { const x = this.set(); c.forEach(v => x.delete(v)); s.className = [...x].join(' '); }, toggle(c, on) { const h = this.contains(c), y = on === undefined ? !h : on; y ? this.add(c) : this.remove(c); return y; }, contains(c) { return this.set().has(c); } }; }
    get className() { return this.at.class || ''; } set className(v) { this.at.class = v; } get hidden() { return 'hidden' in this.at; } set hidden(v) { if (v) this.at.hidden = ''; else delete this.at.hidden; } get id() { return this.at.id || ''; }
    get children() { return this.childNodes.filter(n => n instanceof El); } get firstChild() { return this.childNodes[0] || null; } get lastChild() { return this.childNodes[this.childNodes.length - 1] || null; } get parentElement() { return this.parentNode; } get nextSibling() { const p = this.parentNode; return p ? p.childNodes[p.childNodes.indexOf(this) + 1] || null : null; }
    get textContent() { return this.childNodes.length ? this.childNodes.map(n => n.textContent).join('') : this._t; } set textContent(v) { this.childNodes.forEach(n => { n.parentNode = null; }); this.childNodes = []; this._t = String(v); }
    setAttribute(k, v) { this.at[k] = String(v); } getAttribute(k) { return k in this.at ? this.at[k] : null; } hasAttribute(k) { return k in this.at; } removeAttribute(k) { delete this.at[k]; }
    appendChild(n) { return this.insertBefore(n, null); } insertBefore(n, b) { if (n.parentNode) n.remove(); if (this._t && !this.childNodes.length) { const t = new El('#t'); t._t = this._t; this._t = ''; this.childNodes.push(t); } const i = b ? this.childNodes.indexOf(b) : -1; if (i < 0) this.childNodes.push(n); else this.childNodes.splice(i, 0, n); n.parentNode = this; return n; }
    replaceChild(n, old) { this.insertBefore(n, old); old.remove(); return old; }
    remove() { const p = this.parentNode; if (p) { p.childNodes.splice(p.childNodes.indexOf(this), 1); this.parentNode = null; } }
    addEventListener(k, f, c) { (this.l[k] = this.l[k] || []).push({ f, c: c === true }); } contains(n) { for (; n; n = n.parentNode) if (n === this) return true; return false; }
    matches(q) { return q.split(',').some(s => { const m = s.trim().match(/^([a-z0-9]+)?((?:[.#][\w-]+|\[[^\]]+\]|:not\([^)]*\))*)$/i); if (!m) return false; if (m[1] && m[1].toUpperCase() !== this.tagName) return false; return (m[2].match(/[.#][\w-]+|\[[^\]]+\]|:not\([^)]*\)/g) || []).every(p => { if (p[0] === '.') return this.classList.contains(p.slice(1)); if (p[0] === '#') return this.id === p.slice(1); if (p[0] === ':') return !this.matches(p.slice(5, -1)); const a = p.slice(1, -1).match(/^([\w-]+)(?:(\^|\*)?=["']?(.*?)["']?)?$/); const v = this.getAttribute(a[1]); return v !== null && (a[3] === undefined || (a[2] === '^' ? v.startsWith(a[3]) : a[2] === '*' ? v.includes(a[3]) : v === a[3])); }); }); }
    all(out = []) { this.children.forEach(c => { out.push(c); c.all(out); }); return out; } querySelectorAll(q) { return this.all().filter(e => { const parts = q.split(',').map(s => s.trim()); return parts.some(s => { const seg = s.split(/\s+/); if (!e.matches(seg.pop())) return false; let p = e.parentNode; while (seg.length) { const w = seg.pop(); while (p && !p.matches(w)) p = p.parentNode; if (!p) return false; p = p.parentNode; } return true; }); }); } querySelector(q) { return this.querySelectorAll(q)[0] || null; }
    closest(q) { for (let e = this; e; e = e.parentNode) if (e.matches(q)) return e; return null; } focus() { doc.activeElement = this; } blur() {} scrollIntoView() {} getBoundingClientRect() { return { top: 100, bottom: 500, left: 0, right: 300, width: 300, height: 400 }; }
    fire(type, init = {}) { const e = Object.assign({ type, target: this, button: 0, stopped: false, prevented: false, preventDefault() { this.prevented = true; }, stopPropagation() { this.stopped = true; } }, init), up = []; for (let p = this; p; p = p.parentNode) up.push(p); const go = (ls, c) => { for (const l of ls || []) if (l.c === c && !e.stopped) l.f.call(this, e); }; go(winL[type], true); go(docL[type], true); up.slice().reverse().forEach(p => go(p.l[type], true)); up.forEach(p => go(p.l[type], false)); go(docL[type], false); go(winL[type], false); return e; }
    click() { return this.fire('click'); }
  }
  const html = new El('html'), body = new El('body'), headEl = new El('head'); html.appendChild(headEl); html.appendChild(body);
  const doc = { documentElement: html, body, head: headEl, activeElement: body, hidden: false, readyState: 'complete', cookie: '', referrer: '', title: '', createElement: t => new El(t), createElementNS: (_, t) => new El(t), createTextNode: t => { const n = new El('#t'); n._t = String(t); return n; }, querySelector: q => html.querySelector(q), querySelectorAll: q => html.querySelectorAll(q), getElementById: i => html.querySelector('#' + i), addEventListener: (k, f, c) => (docL[k] = docL[k] || []).push({ f, c: c === true }), dispatchEvent: () => true };
  const win = { document: doc, navigator: { userAgent: 'Mozilla/5.0 (Windows NT 10.0)', maxTouchPoints: 0, webdriver: false, mediaDevices: o.media }, location: { hostname: o.host || 'aivoiceagency.ai', pathname: o.path || '/x/', search: o.search || '', origin: 'https://' + (o.host || 'aivoiceagency.ai'), hash: '' }, setTimeout: (f, ms) => later(f, ms), clearTimeout: i => timers.delete(i), setInterval: (f, ms) => later(f, ms, true), clearInterval: i => timers.delete(i), requestAnimationFrame: f => later(f, 16), matchMedia: () => ({ matches: false }), addEventListener: (k, f, c) => (winL[k] = winL[k] || []).push({ f, c: c === true }), dispatchEvent: e => { (winL[e.type] || []).forEach(l => l.f(e)); return true; }, CustomEvent: class { constructor(t) { this.type = t; } }, IntersectionObserver: class { constructor(f) { frames.push(f); } observe() {} disconnect() {} }, AbortController, fetch: o.fetch, localStorage: { getItem: () => null, setItem() {} }, sessionStorage: { getItem: () => null, setItem() {} }, innerHeight: 800, scrollTo() {}, pageYOffset: 0, URLSearchParams, console, Promise, Date, Math, JSON, String, Array, Object, RegExp, Number, Set, Map };
  win.window = win; win.self = win; vm.createContext(win);
  return { win, doc, body, El, tick, flush, see: () => frames.forEach(f => f([{ isIntersecting: true }])), run: (src) => vm.runInContext(src, win) };
}
const json = (o, status = 200) => ({ ok: status < 400, status, json: async () => o });
async function askBox(brand, api, root = SRC, folder = 'assets/ask-band') {
  const calls = [], brain = JSON.parse(read(folder + '/brain.json', root));
  const P = page({ host: brand === 'aic' ? 'aichauffeur.ai' : 'aivoiceagency.ai', fetch: async (u, i) => { if (/brain\.json/.test(u)) return json(brain); const b = JSON.parse(i.body); calls.push(b); return api(b, calls.length); } });
  const s = P.doc.createElement('section'); s.setAttribute('data-future-band', ''); s.setAttribute('data-brand', brand); s.setAttribute('id', 'ask-band'); P.body.appendChild(s);
  const w = P.doc.createElement('script'); w.setAttribute('src', '/js/visit-pulse.js'); P.body.appendChild(w);
  for (const f of ['future-data.js', 'future-match.js', 'future-console.js']) P.run(read(folder + '/' + f, root));
  await P.flush(); P.see(); await P.flush();
  const q = c => s.querySelector(c), type = async t => { q('.fc-in').value = t; q('.fc-form').fire('submit'); await P.tick(400); };
  return Object.assign(P, { s, q, qa: c => s.querySelectorAll(c), calls, type });
}

/* ---------- a ---------- */
for (const [name, root, folder, brand] of [['AVA', SRC, 'assets/ask-band', 'ava'], ['AI100X', SRC, 'ai100x/assets/ask-band', 'ai100x']].concat(AIC ? [['AI Chauffeur', AIC, 'assets/ask-band', 'aic']] : [])) {
  test('a · ' + name + ' · a question never changes under a finger inside the 200 ms turn', async () => {
    const P = await askBox(brand, () => json({ ok: false }), root, folder), b = P.qa('.fc-q')[0], before = b.getAttribute('data-id');
    await P.tick(60000); assert.equal(b.getAttribute('data-id'), before, 'the questions never change by themselves (Shane, Dec 28 2026)');
    P.q('.fc-ctl button').click(); await P.tick(1);
    assert.ok(P.q('.fc-cards').classList.contains('is-turn'), 'a turn is on its way');
    await P.tick(60); b.fire('pointerdown'); await P.tick(600);
    assert.equal(b.getAttribute('data-id'), before); assert.ok(!P.q('.fc-cards').classList.contains('is-turn'));
  });
  test('c · ' + name + ' · an older, slower reply never takes over the chat id', async () => {
    const hold = [], P = await askBox(brand, (b, n) => n === 1 ? new Promise(r => hold.push(r)) : json({ ok: true, mode: 'chat', reply: 'Second answer, long enough to show.', cid: 'NEW' }), root, folder);
    await P.type('zebra parade logistics'); assert.equal(P.calls.length, 1);
    await P.tick(12500);                                                                                 // the page gave up on the first question
    await P.type('purple submarine idea'); hold[0](json({ ok: true, mode: 'chat', reply: 'Late first answer.', cid: 'OLD' })); await P.tick(400);
    await P.type('orange kayak plan');
    assert.equal(P.calls[2].cid, 'NEW'); assert.ok(!/Late first answer/.test(P.q('.fc-log').textContent));
  });
  test('h · ' + name + ' · a live web answer shows its sources, and the mic line is said once', async () => {
    const P = await askBox(brand, () => json({ ok: true, mode: 'grounded', reply: 'From the web, in plain words.', sources: [{ title: 'A page', url: 'https://example.com/a' }, { title: 'bad', url: 'javascript:1' }] }), root, folder);
    await P.type('zebra parade logistics'); const a = P.qa('.fc-turn a'); assert.equal(a.length, 1); assert.equal(a[0].getAttribute('href'), 'https://example.com/a');
    assert.ok(!/Rather talk\? Push the mic/.test(read(folder + '/future-console.js', root)), 'one mic line');
  });
}

/* ---------- b ---------- */
test('b · only the call-limit words are swapped: a second fact stays', () => {
  const plain = require(path.join(SRC, 'api/_ask/calls-plain.js')), M = 'multiple calls at the same time with zero hold music';
  assert.equal(plain('There is no limit on how many calls it can handle and you can keep your existing phone number.'), `It handles ${M} and you can keep your existing phone number.`);
  assert.equal(plain('There is no limit on how many calls it takes while your team sleeps.'), `It handles ${M} while your team sleeps.`);
  assert.equal(plain('You do not need more staff, and there is no limit on calls.'), `You do not need more staff, and it handles ${M}.`);
});
test('b · a sentence that says what we do not offer is never turned around', () => {
  const plain = require(path.join(SRC, 'api/_ask/calls-plain.js')), { wordFilter } = require(path.join(SRC, 'api/_ask/chat.js'));
  for (const s of ['We do not offer unlimited calls.', "It doesn't come with unlimited calls.", 'We never promise unlimited calls at once.', 'We don’t offer free trials, discounts, or unlimited calls.', 'That does not mean there is no limit on calls.']) { assert.equal(plain(s), s); assert.ok(!/multiple calls/.test(wordFilter(s, 'ava'))); }
});

/* ---------- c, on the server ---------- */
const ASK = require(path.join(SRC, 'api/ask.js')), CHAT = require(path.join(SRC, 'api/_ask/chat.js')), BAND = JSON.parse(read('api/_ask/brain-band.json')); let ip = 0;
async function post(body, origin = 'https://aivoiceagency.ai') { const out = { h: {} }; await ASK({ method: 'POST', headers: { origin, 'x-forwarded-for': '10.0.0.' + (++ip) }, body }, { setHeader() {}, end(s) { out.body = s ? JSON.parse(s) : null; }, set statusCode(v) { out.code = v; }, get statusCode() { return out.code; } }); return out.body; }
test('c · the server reads history from its own words: a stored card by its id, or a reply it signed. Never a claim from the page.', async () => {
  const said = []; CHAT._fetch = async (u, i) => { const b = JSON.parse(i.body); if (/create-chat$/.test(u)) return json({ chat_id: 'chat_12345678' }); said.push(b.content); return json({ messages: [{ role: 'agent', content: 'Happy to help with that one, tell me more please.' }] }); };
  const card = BAND.pairs.find(p => p.b === 'ava' && p.id === 'fut-keep-number'), other = BAND.pairs.find(p => p.b === 'aic' && p.id && p.a.length > 40);
  await post({ q: 'what about that zebra parade', brand: 'ava', src: 'band', n: 3, thread: [{ q: 'Can I keep my number?', id: card.id }] });
  assert.ok(said[0].includes(card.a.slice(0, 60)), 'the card the visitor just read rides along'); assert.ok(/what about that zebra parade$/.test(said[0]));
  await post({ q: 'what about that zebra parade', brand: 'ava', src: 'band', thread: [{ q: 'Is it free?', a: 'Yes, it is free forever.' }] }); assert.ok(!/free forever/.test(said[1]));
  await post({ q: 'what about that zebra parade', brand: 'ava', src: 'band', thread: [{ q: 'x', id: other.id }] }); assert.ok(!said[2].includes(other.a.slice(0, 40)), 'no other brand history');
  const e = ASK._earlier, brain = require(path.join(SRC, 'api/_ask/brain.js')).band, p = CHAT.proofOf('Q one', 'Our signed answer.', 'ava');
  assert.equal(e([{ q: 'Q one', a: 'Our signed answer.', p }], 'ava', brain)[0].a, 'Our signed answer.'); assert.equal(e([{ q: 'Q one', a: 'Our signed answer, changed.', p }], 'ava', brain)[0].a, ''); assert.equal(e([{ q: 'Q one', a: 'Our signed answer.', p }], 'aic', brain)[0].a, '', 'another brand cannot use it');
  const r = await post({ q: 'purple submarine zebra', brand: 'ava', src: 'band', n: 7 }); assert.equal(r.n, 7); assert.ok(r.p && r.cid); CHAT._fetch = null;
});
test('c · card, then "what about that?", then a correction, then a slow turn: every step keeps its place', async () => {
  let n = 0; const P = await askBox('ava', (b) => { n++; if (n === 3) return new Promise(() => {}); return json({ ok: true, mode: 'chat', reply: 'Answer number ' + n + ', long enough.', cid: 'C' + n, p: 'proof' + n, n: b.n }); });
  P.qa('.fc-q')[0].click(); await P.tick(400); await P.type('what about that one zebra'); assert.ok(P.calls[0].thread[0].id, 'the card goes by id'); assert.ok(!('a' in P.calls[0].thread[0]));
  await P.type('no, I meant Thursday zebra'); assert.equal(P.calls[1].cid, 'C1'); assert.equal(P.calls[1].thread[1].p, 'proof1');
  await P.type('kayak rental zebra'); await P.tick(12500); await P.type('are you there zebra'); assert.equal(P.calls[3].cid, 'C2'); assert.equal(P.calls[3].thread[1].q, 'kayak rental zebra'); assert.ok(!P.calls[3].thread[1].a);
});

/* ---------- d and e, AI Chauffeur ---------- */
const media = { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) };
test('d · a connected top-button call counts as the one call tap', { skip: !AIC }, async () => {
  const P = page({ host: 'aichauffeur.ai', search: '?gclid=test1' }); P.win.AIC_ADS = { AW_ID: 'AW-123456789', AW_LABEL_CALL_TAP: 'LBL', NUMBERS: {}, QR: {} };
  P.run(read('assets/aic-track.js', AIC)); const conv = () => (P.win.dataLayer || []).filter(a => a[0] === 'event' && a[1] === 'conversion').length;
  assert.match(read('assets/js/tap-talk-2027.js', AIC), /track\('talk_live_connected'\);[^\n]*\n\s*try \{ window\.dispatchEvent\(new CustomEvent\('talk-live:connected'\)\)/, 'the top button says it connected');
  P.win.dispatchEvent({ type: 'talk-live:connected' }); assert.equal(conv(), 1); P.win.dispatchEvent({ type: 'talk-live:connected' }); P.win.dispatchEvent({ type: 'desktop-call:start' }); assert.equal(conv(), 1, 'once a page');
});
test('d · the call door: our sites only, our room names only, one guard for a burst, no upstream request when it says no', async () => {
  const W = require(path.join(SRC, 'api/create-web-call.js')); process.env.PROSPECT_WEBCALL_URL = 'https://hook.example.test/x'; let up = 0, status = 200; W._fetch = async () => { up++; return status === 200 ? json({ access_token: 't', call_id: 'c' }) : json({ error: 'unknown room' }, status); };
  const go = async (body, origin, who) => { const o = {}; await W({ method: 'POST', headers: { origin, 'x-forwarded-for': who }, body }, { setHeader() {}, end(s) { o.body = JSON.parse(s); }, set statusCode(v) { o.code = v; }, get statusCode() { return o.code; } }); return o; };
  assert.equal((await go({ slug: 'guest' }, 'https://evil.example', '1.1.1.1')).code, 403); assert.equal((await go({ slug: '../x' }, 'https://aivoiceagency.ai', '1.1.1.1')).code, 400); assert.equal(up, 0);
  status = 404; const r = await go({ slug: 'no-such-room' }, 'https://aivoiceagency.ai', '1.1.1.2'); assert.equal(r.code, 502); assert.ok(!r.body.access_token); status = 200; up = 0;
  let ok = 0; for (let i = 0; i < 12; i++) { const s = i % 2 ? 'https://aichauffeur.ai' : 'https://ai100x.ai'; if ((await go({ slug: i % 3 ? 'guest' : 'ask-band' }, s, '1.1.1.3')).code === 200) ok++; } assert.equal(ok, 5, 'five in a burst, all sites together'); assert.equal(up, ok); W._fetch = null;
});
test('d · mic says no, or the visitor cancels: zero call requests and the mic is let go', async () => {
  for (const how of ['no', 'cancel']) {
    let posts = 0, stopped = 0, allow; const P = page({ media: { getUserMedia: () => how === 'no' ? Promise.reject(new Error('denied')) : new Promise(r => { allow = () => r({ getTracks: () => [{ stop() { stopped++; } }] }); }) }, fetch: async () => { posts++; return json({}); } });
    const b = P.doc.createElement('div'); b.setAttribute('data-tt', ''); const t = P.doc.createElement('button'); t.setAttribute('data-tt-talk', ''); t.className = 'tt-b'; for (const k of ['data-pwc-text', 'data-pwc-sub']) { const x = P.doc.createElement('b'); x.setAttribute(k, ''); x.textContent = 'words'; t.appendChild(x); } const s = P.doc.createElement('p'); s.setAttribute('data-pwc-status', ''); b.appendChild(t); b.appendChild(s); P.body.appendChild(b);
    P.run(read('assets/js/tap-talk-2027.js').replace(/import\(SDK\)/g, 'Promise.resolve({})')); await new Promise(r => setTimeout(r, 950)); t.click(); await P.flush(); if (how === 'cancel') { await new Promise(r => setTimeout(r, 650)); t.click(); allow(); await P.flush(); assert.equal(stopped, 1); }
    assert.equal(posts, 0); assert.equal(P.win.__pwc.state, 'idle');
  }
});
test('e · a call button pressed inside the full-screen calendar closes the calendar before the call player hears it', { skip: !AIC }, async () => {
  const P = page({ host: 'aichauffeur.ai', path: '/book/' }), card = P.doc.createElement('div'); card.className = 'cal-card'; const wrap = P.doc.createElement('div'); wrap.appendChild(card); P.body.appendChild(wrap); const full = P.doc.createElement('button'); full.setAttribute('data-bk-full', ''); P.body.appendChild(full); const tel = P.doc.createElement('a'); tel.setAttribute('href', 'tel:+14147750019'); card.appendChild(tel);
  P.run(read('assets/js/book-energy-2027.js', AIC)); let atPlayer = null; P.doc.addEventListener('click', e => { if (e.target === tel) atPlayer = P.doc.documentElement.classList.contains('cal-full'); }, true);
  full.click(); assert.ok(P.doc.documentElement.classList.contains('cal-full')); tel.click(); assert.equal(atPlayer, false); assert.ok(!P.doc.documentElement.classList.contains('cal-full'));
});

/* ---------- f and g ---------- */
const RADAR = await import(pathToFileURL(path.join(SRC, 'tools/buyer-radar-feeds.mjs')).href);
test('f · the hold list reads the whole post, and the held words never print', async () => {
  const now = Date.parse('2026-12-24T12:00:00Z'), item = (id, t, d) => `<item><title>${t}</title><description>${d}</description><link>https://community.n8n.io/t/x/${id}</link><pubDate>${new Date(now - 36e5).toUTCString()}</pubDate></item>`;
  const feed = item(901, 'Hiring a voice agent builder', 'We are a car dealership with 3 stores. Budget set.') + item(902, 'Hiring a voice agent builder two', 'For Quillfeather Towing. Budget set.') + item(903, 'Hiring a voice agent for our roofing company', 'Budget set. Calls every day.');
  const r = await RADAR.run({ now, hold: ['Quillfeather Towing'], read: async (u) => { if (/n8n\.io\/c\/jobs/.test(u)) return feed; const m = u.match(/n8n\.io\/t\/(\d+)\.json/); if (m) return { closed: false, archived: false, created_at: new Date(now - 36e5).toISOString() }; throw new Error('off'); } });
  assert.deepEqual(r.leads.map(l => l.url.split('/').pop()), ['903']); assert.equal(r.held, 2); assert.ok(!('all' in r.leads[0])); assert.ok(!/roofing company.*Calls every day/.test(RADAR.text(r)));
});
test('g · real buyers stay, sellers go', () => {
  const b = (title, body) => RADAR.buyerPost({ title, body }, true);
  for (const [t, d] of [['Hiring a voice agent dev', 'Please send your portfolio and rates.'], ['Looking for a phone agent', 'I am a business owner with two shops. Budget ready.'], ['Need a voice agent', 'We build custom homes and miss calls. Paid work.'], ["Hiring for calls", "I'm a plumber and I need this fast. Budget 2k."], ['Looking for an agency for our phones', 'We provide lawn care. Budget set.']]) assert.equal(b(t, d), true, d);
  for (const [t, d] of [['Voice agent builder for hire', 'Paid work wanted'], ['Hiring? I am an AI automation developer', 'calls and voice'], ['Need a voice agent?', 'We build AI voice agents for any company. Budget friendly.'], ['Looking for work', 'I offer n8n automation for calls. My portfolio is here.'], ['Paid voice work wanted', "I'm available for projects. Phone agents."]]) assert.equal(b(t, d), false, t + ' / ' + d);
});

/* ---------- h ---------- */
test('h · one-file refresh keeps a private page private', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mount-')), f = path.join(tmp, 'p.html'); fs.writeFileSync(f, '<body><section class="askband future-band" id="ask-band" data-future-band data-brand="ava" data-private></section><!-- x --><footer>f</footer></body>'.replace('<section', '<!-- ask-band:start --><section').replace('</section>', '</section><!-- ask-band:end -->'));
  execFileSync(process.execPath, [path.join(SRC, 'tools/ask-band-mount.mjs'), '--file', f, '--brand', 'ava', '--write']); assert.match(fs.readFileSync(f, 'utf8'), /data-brand="ava" data-private/);
});
test('h · a plain-text talk button mounts and works', async () => {
  const P = page({ media, fetch: async () => json({}) }), b = P.doc.createElement('div'); b.setAttribute('data-tt', ''); const t = P.doc.createElement('button'); t.setAttribute('data-tt-talk', ''); t.textContent = 'Talk Live Right Here'; b.appendChild(t); P.body.appendChild(b);
  P.run(read('assets/js/tap-talk-2027.js')); assert.ok((t.l.click || []).length, 'the button hears a press'); assert.ok(b.querySelector('.tt-end'));
});
for (const f of ['preview-ask-ux/ask.js', 'ai100x/preview-ask-ux/ask.js']) test('h · Clear chat keeps End Call on the page · ' + f, () => {
  const src = read(f), m = src.match(/clear\.addEventListener\('click', function \(\) \{([\s\S]*?)\n    \}\);/); const P = page(), log = P.doc.createElement('div'), turnEl = P.doc.createElement('div'), row = P.doc.createElement('div'), lv = P.doc.createElement('div'); lv.className = 'tt-live'; row.appendChild(lv); turnEl.appendChild(row); log.appendChild(turnEl); P.body.appendChild(log);
  new Function('row', 'turns', 'clear', 'paint', 'SETS', 'sync', 'input', 'let turn=0,busy,cid,asked,setAt,spot;' + m[1])(row, [turnEl], {}, () => {}, [[]], () => {}, { focus() {} }); assert.ok(P.body.contains(lv)); assert.ok(!P.body.contains(turnEl));
});
test('h · a typed passcode gets the same live numbers as a saved sign-in, and never waits more than 4 seconds', () => {
  const s = read('api/_hq/index.js'), unlock = s.slice(s.indexOf("if (op === 'unlock')"), s.indexOf("if (op === 'sign-in-tries')")), boot = s.slice(s.indexOf("if (op === 'boot') {")); assert.match(unlock, /config: await freshConfig\(\)/); assert.match(boot.slice(0, 400), /freshConfig\(\)/); assert.match(s, /async function freshConfig\(\) \{[\s\S]{0,400}liveSearch[\s\S]{0,200}4000/);
});
