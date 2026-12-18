/* Talk Live in Browser · one button, one short browser call with the AI phone agent. Dec 14 2026.
 * Markup:  <div data-pwc-wrap> <button data-pwc data-slug="x" data-brand="ava|aic|ai100x" data-label="..."> ... </button>
 *          <p data-pwc-status aria-live="polite"></p> </div>
 * The slug comes from data-slug, else ?p=<slug>, else the page path (/<slug>).
 * Microphone: asks once with echo cancellation, noise suppression and auto gain on, then hands the browser's own
 * audio track to the call. No audio graph is built on the page (keeps iPhone Safari happy).
 * Events: the button fires a bubbling 'pwc' CustomEvent, detail.type = connecting | live | talk | quiet | update | ended | micoff | fail (Dec 17 2026).
 * No names, numbers or keys live in this file or come back from the server.
 */
(function () {
  'use strict';
  var me = document.currentScript;
  var API = (me && me.getAttribute('data-api')) || '/api/create-web-call';
  var SDK = 'https://cdn.jsdelivr.net/npm/retell-client-js-sdk@3.0.2/+esm';
  var CAP_MS = 5 * 60 * 1000;
  var MIC = { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } };
  var T = window.__pwc = { state: 'idle', events: [], errors: [], last: null, mic: null };
  var sdk = null, client = null, act = null, run = 0, tick = 0, cut = 0, t0 = 0;

  function log(e) { T.events.push({ e: e, t: Date.now() }); if (T.events.length > 60) T.events.shift(); }
  function emit(b, type, data) { try { b.dispatchEvent(new CustomEvent('pwc', { bubbles: true, detail: { type: type, data: data || null } })); } catch (e) {} }
  function err(e) { T.errors.push(String(e && e.message || e)); if (T.errors.length > 20) T.errors.shift(); }
  function loadSdk() { return sdk || (sdk = import(SDK).catch(function (e) { sdk = null; throw e; })); }
  function within(p, ms) { return Promise.race([p, new Promise(function (_, no) { setTimeout(function () { no(new Error('timeout')); }, ms); })]); }

  function slugOf(b) {
    var s = b.getAttribute('data-slug');
    if (!s) { try { s = new URLSearchParams(location.search).get('p'); } catch (e) { s = ''; } }
    if (!s) { s = (location.pathname.split('/').filter(Boolean)[0] || ''); }
    s = String(s || '').toLowerCase();
    return /^[a-z0-9][a-z0-9-]{1,59}$/.test(s) ? s : 'guest';
  }
  function brandOf(b) { var v = b.getAttribute('data-brand'); return v === 'aic' ? 'aic' : (v === 'ai100x' ? 'ai100x' : 'ava'); }
  function statusOf(b) { var w = b.closest('[data-pwc-wrap]'); return w ? w.querySelector('[data-pwc-status]') : null; }
  function say(b, msg) { var s = statusOf(b); if (s) s.textContent = msg; }
  function label(b, txt) { var l = b.querySelector('[data-pwc-text]') || b; l.textContent = txt; }
  function idleLabel(b) { return b.getAttribute('data-label') || 'Talk Live in Browser'; }
  function mmss(ms) { var s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }

  function reset(b, msg) {
    run++;
    clearInterval(tick); clearTimeout(cut); tick = cut = 0;
    var c = client; client = null;
    if (c) { try { c.removeAllListeners(); c.stopCall(); } catch (e) {} }
    if (b) { b.removeAttribute('aria-busy'); b.setAttribute('aria-pressed', 'false'); b.classList.remove('is-live'); label(b, idleLabel(b)); if (msg != null) say(b, msg); }
    act = null; T.state = 'idle';
    if (b) emit(b, 'ended', msg);
  }
  function live(b) {
    if (T.state === 'live') return;
    T.state = 'live'; log('live'); emit(b, 'live');
    b.removeAttribute('aria-busy'); b.setAttribute('aria-pressed', 'true'); b.classList.add('is-live');
    t0 = Date.now();
    label(b, 'End Call · 0:00');
    say(b, 'You are live. Talk like you would on the phone.');
    tick = setInterval(function () { label(b, 'End Call · ' + mmss(Date.now() - t0)); }, 1000);
    cut = setTimeout(function () { reset(b, 'Call ended at the 5-minute mark. Tap to talk again.'); }, CAP_MS);
  }

  async function start(b) {
    var mine = ++run;
    act = b; T.state = 'connecting'; log('press');
    b.setAttribute('aria-busy', 'true');
    label(b, 'Connecting…');
    say(b, 'Allow your microphone when your browser asks.');
    emit(b, 'connecting');
    var lib = loadSdk(); lib.catch(function () {});
    try {
      var probe = await navigator.mediaDevices.getUserMedia(MIC);
      var tr = probe.getAudioTracks()[0];
      T.mic = tr && tr.getSettings ? (function (s) { return { echoCancellation: s.echoCancellation, noiseSuppression: s.noiseSuppression, autoGainControl: s.autoGainControl }; })(tr.getSettings()) : null;
      probe.getTracks().forEach(function (t) { t.stop(); });
    } catch (e) { err(e); if (mine === run) { reset(b, 'Your microphone is off for this site. Turn it on, or tap the phone number to call instead.'); emit(b, 'micoff'); } return; }
    try {
      var r = await within(fetch(API, { method: 'POST', cache: 'no-store', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: slugOf(b), brand: brandOf(b) }) }), 15000);
      var j = await r.json().catch(function () { return {}; });
      T.last = { status: r.status, ok: !!j.ok, call_id: j.call_id || '', vars_check: j.vars_check || null };
      if (mine !== run) return;
      if (!r.ok || !j.access_token) throw new Error(r.status === 429 ? 'limit' : 'start ' + r.status);
      var mod = await within(lib, 15000);
      if (mine !== run) return;
      client = new mod.RetellWebClient();
      client.on('call_started', function () { log('call_started'); if (mine === run) live(b); });
      client.on('call_ended', function () { log('call_ended'); if (mine === run) reset(b, 'Call ended. Tap to talk again.'); });
      client.on('agent_start_talking', function () { log('agent_talking'); emit(b, 'talk'); });
      client.on('agent_stop_talking', function () { emit(b, 'quiet'); });
      client.on('update', function (u) { var t = u && u.transcript; if (t && t.length) { var x = t[t.length - 1]; emit(b, 'update', { role: x.role, content: String(x.content || '').slice(-400) }); } });
      client.on('error', function (e) { err(e); if (mine !== run) return; reset(b, 'The line dropped. Tap to try again, or tap the phone number.'); });
      await client.startCall({ callId: j.call_id, accessToken: j.access_token, transport: j.transport, iceServers: j.ice_servers, url: j.url, emitRawAudioSamples: false });
      if (mine === run) live(b);
    } catch (e) {
      err(e);
      if (mine === run) { reset(b, String(e && e.message) === 'limit' ? 'Lots of calls right now. Tap the phone number to talk.' : 'Could not connect. Tap to try again, or tap the phone number.'); emit(b, 'fail'); }
    }
  }

  function bind(b) {
    if (b.__pwc) return; b.__pwc = 1;
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) { b.hidden = true; return; }
    label(b, idleLabel(b));
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', function () {
      if (T.state === 'idle') { start(b); return; }
      if (act === b) reset(b, 'Call ended. Tap to talk again.');
    });
  }
  function boot() { Array.prototype.forEach.call(document.querySelectorAll('[data-pwc]'), bind); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.addEventListener('pagehide', function () { if (act) reset(act); });
})();
