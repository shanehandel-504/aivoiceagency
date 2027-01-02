/* AVA HQ · voice notes that work with no signal · Jan 1 2027 · vanilla JS, no packages.
   ONE RULE: words that were said are never lost. Every 3 seconds of sound is saved on this phone first, in one all-or-nothing step
   (the piece and the count together). Only then may it go up. Going up deletes nothing: the pieces stay here for 7 more days after the
   finished file is checked in Google Drive.
   It works before the passcode. The card shows counts only, never what a note is about. Without a sign-in nothing leaves the phone.
   Going up: ten pieces at a time (30 seconds), oldest first. When the note is finished and every piece is held, the server makes ONE
   audio file in Drive and checks it. The card shows three counts: "Saved on phone", "Uploaded" (our private store holds the piece) and
   "Saved in Drive" (the piece is inside a file that was checked there). */
(function () {
  "use strict";
  var API = "/api/hq", DB = "ava_hq_recorder_v1", VKEY = "avahq.v", TKEY = "avahq.t";
  var PIECE = 3000, GROUP = 10, KEEP = 604800000, LOW_LEFT = 52428800, LOW_USED = 0.9, ROOM = 8388608, BITS = 48000, BACKOFF = [2000, 5000, 15000], TWICE = 700;
  var KINDS = ["audio/mp4;codecs=mp4a.40.2", "audio/mp4", "audio/webm;codecs=opus"];
  var PAUSED = "Paused, tap to keep going";
  var LOW = "Phone storage is nearly full — free space or sync saved notes before starting a long note";
  var FULL = "This phone is full. Keep this page open, free up some space, then tap to keep going.";
  var CAN = !!(window.MediaRecorder && window.indexedDB && navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.crypto && crypto.subtle);

  /* state: idle · starting · recording · paused · stopping */
  var state = "idle", cur = null, view = null, waitingN = 0, rec = null, stream = null, mark = 0, began = 0, clockT = 0, tapAt = -1e9;
  var stretch = 0, stopped = null;        /* the number of the newest stretch of sound, and the newest pause, also when the phone could not save it */
  var chain = Promise.resolve();          /* one save at a time, in order */
  var held = [];                          /* pieces this phone had no room for yet. Kept in memory and tried again */
  var space = null, tight = false, triedAt = 0, lowSeen = false, oops = "", back = false, mounts = [], chip = null, wake = null, freeRec = null;

  /* ---------- the phone's own store ---------- */
  var dbp = null;
  function open() {
    if (!dbp) {
      dbp = new Promise(function (ok, no) {
        var r = indexedDB.open(DB, 1);
        r.onupgradeneeded = function () {
          var d = r.result;
          if (!d.objectStoreNames.contains("notes")) d.createObjectStore("notes", { keyPath: "note_id" });
          if (!d.objectStoreNames.contains("chunks")) d.createObjectStore("chunks", { keyPath: ["note_id", "part_seq"] });
        };
        r.onsuccess = function () { var d = r.result; d.onclose = function () { dbp = null; }; d.onversionchange = function () { d.close(); dbp = null; }; ok(d); };
        r.onerror = function () { no(r.error || new Error("store")); };
      });
      dbp.catch(function () { dbp = null; });
    }
    return dbp;
  }
  /* One all-or-nothing step over both stores. A phone can drop the store while the app sleeps: then it is opened again and the same step is
     made once more. A phone that says it is full is not asked twice. */
  function tx(mode, work, second) {
    return open().then(function (d) {
      var t, out = {};
      function anew(e) {
        if (second || (e && e.name === "QuotaExceededError")) throw e;
        dbp = null; try { d.close(); } catch (x) {}
        return tx(mode, work, true);
      }
      try { t = d.transaction(["notes", "chunks"], mode, { durability: "strict" }); } catch (e) { return anew(e); }
      return new Promise(function (ok, no) {
        t.oncomplete = function () { ok(out.v); };
        t.onabort = function () { no(t.error || new Error("not saved")); };
        work(t.objectStore("notes"), t.objectStore("chunks"), out);
      }).catch(anew);
    });
  }
  var span = function (id, a, b) { return IDBKeyRange.bound([id, a], [id, b]); };
  function patch(id, fn) {                /* read, change and write one note in one step -> the new note */
    return tx("readwrite", function (N, C, out) { var g = N.get(id); g.onsuccess = function () { var n = g.result; if (!n) return; fn(n); N.put(n); out.v = n; }; });
  }
  function allNotes() { return tx("readonly", function (N, C, out) { var g = N.getAll(); g.onsuccess = function () { out.v = (g.result || []).sort(function (a, b) { return a.started_at_ms - b.started_at_ms; }); }; }); }
  function rows(id, a, b) { return tx("readonly", function (N, C, out) { var g = C.getAll(span(id, a, b)); g.onsuccess = function () { out.v = g.result || []; }; }); }
  /* The piece and the note's count, together or not at all. The first piece of a new stretch also writes down that stretch and the end of the
     pause before it. A phone that was full from the first second could not save the note's own line either: then its first piece brings it. */
  function commit(x) {
    return tx("readwrite", function (N, C, out) {
      var g = N.get(x.id);
      g.onsuccess = function () {
        var n = g.result || (cur && cur.note_id === x.id && !cur.local_parts_saved ? copy(cur) : null), row = x.row, gap; if (!n) return;
        if (row.part_seq && n.local_parts_saved >= row.part_seq) { out.v = n; return; }   /* the first try was saved and only its answer got lost: never twice */
        if (row.segment_idx > n.segments_count) {
          gap = n.gaps[n.gaps.length - 1];
          if (x.pause && (!gap || gap.resumed_at_ct)) n.gaps.push(gap = copy(x.pause));   /* the phone had no room to save this pause when it began */
          if (gap && !gap.resumed_at_ct) { gap.resumed_at_ct = ct(x.from); gap.resumed_at_ms = x.from; gap.audio_ms = n.duration_ms; }
          n.segments_count = row.segment_idx; n.segments.push({ idx: row.segment_idx, mime: x.kind, started_at_ms: x.from });
          if (!n.ended_at_ct) n.status = "recording";
        }
        row.part_seq = ++n.local_parts_saved; n.duration_ms += row.duration_ms; n.duration_sec = Math.round(n.duration_ms / 1000); n.bytes += row.byte_length;
        n.total_parts = n.local_parts_saved; if (n.status === "synced") n.status = "syncing";   /* a very late last piece: it goes up, and the same file is made again with it */
        C.add(row); N.put(n); out.v = n;
      };
    });
  }

  /* ---------- small helpers ---------- */
  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (x) { return ("0" + x.toString(16)).slice(-2); }).join(""); }
  function sha(buf) { return crypto.subtle.digest("SHA-256", buf).then(hex); }
  function ct(ms) { return new Date(ms).toLocaleString("en-US", { timeZone: "America/Chicago", year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit" }) + " CT"; }
  function mmss(ms) { var s = Math.floor((ms || 0) / 1000), m = Math.floor(s / 60); return (m < 10 ? "0" : "") + m + ":" + ("0" + s % 60).slice(-2); }
  function nf(n) { return Number(n || 0).toLocaleString("en-US"); }
  function copy(x) { return JSON.parse(JSON.stringify(x)); }
  function pauseAt(at, cause) { return { paused_at_ct: ct(at), resumed_at_ct: null, reason: "mic_interrupted", cause: cause, paused_at_ms: at, resumed_at_ms: null, audio_ms: 0 }; }
  function newId() { return "vn_" + Date.now() + "_" + hex(crypto.getRandomValues(new Uint8Array(6))); }
  function kind() { for (var i = 0; i < KINDS.length; i++) if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(KINDS[i])) return KINDS[i]; return ""; }
  function withLock(name, fn) {           /* two open copies of the app never do the same job at once */
    if (!navigator.locks || !navigator.locks.request) return fn();
    return navigator.locks.request(name, { ifAvailable: true }, function (l) { return l ? fn() : Promise.reject({ hold: true, taken: true }); });
  }
  function readSpace() {
    if (!navigator.storage || !navigator.storage.estimate) return Promise.resolve();
    return navigator.storage.estimate().then(function (e) { space = e || null; paint(); }, function () {});
  }
  /* An iPhone works that number out from its whole size, not from the room that is left. So the phone is also simply asked to hold eight more
     megabytes, about 20 minutes of sound. They are taken away again at once. */
  function tryRoom() {
    if (state !== "idle" || (!tight && Date.now() - triedAt < 600000)) return;
    triedAt = Date.now();
    tx("readwrite", function (N, C) { C.put({ note_id: "zz_room", part_seq: 1, audio_blob: new ArrayBuffer(ROOM) }); }).then(function () { tight = false; }, function () { tight = true; })
      .then(function () { return tx("readwrite", function (N, C) { C.delete(["zz_room", 1]); }); }).catch(function () {}).then(paint);
  }
  function low() { return tight || !!(space && space.quota && (space.quota - space.usage < LOW_LEFT || space.usage / space.quota >= LOW_USED)); }
  function wakeOn() {
    if (!navigator.wakeLock || document.hidden || wake) return;
    try { navigator.wakeLock.request("screen").then(function (w) { if (state !== "recording" && state !== "starting") { w.release(); return; } wake = w; w.addEventListener("release", function () { if (wake === w) wake = null; }); }, function () {}); } catch (e) {}
  }
  function wakeOff() { var w = wake; wake = null; if (w) try { w.release(); } catch (e) {} }
  function hush() { Array.prototype.forEach.call(document.querySelectorAll("audio,video"), function (m) { try { m.pause(); } catch (e) {} }); }

  /* ---------- recording ---------- */
  function tap() {
    var now = performance.now();
    if (!CAN || state === "starting" || state === "stopping" || now - tapAt < TWICE) return;   /* a shaky double tap counts once */
    tapAt = now;
    if (state === "recording") return finish();
    oops = "";
    if (state !== "paused" && low() && !lowSeen) { lowSeen = true; paint(); return; }   /* the warning comes first. A second tap records anyway */
    begin();
  }
  function begin() {
    var ask, was = state, got = null;
    state = "starting"; back = false; hush(); paint();
    /* straight from the tap: a phone opens the microphone only then */
    try { ask = navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch (e) { ask = Promise.reject(e); }
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
    ask.then(function (s) { got = s; return claimMic(0); }).then(function () {
      if (document.hidden) { stopTracks(got); letGo(); state = was; paint(); return; }   /* the app was left before the microphone was open */
      roll(got, was);
    }).catch(function (e) { stopTracks(got); rec = stream = null; state = was; letGo(); wakeOff(); oops = micWords(e); paint(); });
  }
  function micWords(e) {
    var n = (e && e.name) || "";
    if (n === "NotAllowedError" || n === "SecurityError") return "The microphone is blocked. Allow it for this site in your phone settings, then tap again.";
    if (n === "Taken") return "AVA HQ is already recording in another window.";
    if (n === "NotFoundError") return "No microphone was found. Plug one in, then tap again.";
    return "The microphone is busy. Close the other app that uses it, then tap again.";
  }
  function claimMic(n) {                   /* one window records at a time. A few short tries, in case this window is just letting go */
    if (freeRec || !navigator.locks || !navigator.locks.request) return Promise.resolve();
    return new Promise(function (ok, no) {
      navigator.locks.request("ava-hq-rec", { ifAvailable: true }, function (l) { if (!l) { no({ name: "Taken" }); return; } return new Promise(function (free) { freeRec = free; ok(); }); }).catch(no);
    }).catch(function (e) { if (n >= 6) throw e; return new Promise(function (r) { setTimeout(r, 250); }).then(function () { return claimMic(n + 1); }); });
  }
  function letGo() { if (freeRec) { freeRec(); freeRec = null; } }
  function stopTracks(s) { if (s) s.getTracks().forEach(function (t) { t.onmute = t.onended = null; t.stop(); }); }

  function roll(s, was) {
    var k = kind(), r = new MediaRecorder(s, k ? { mimeType: k, audioBitsPerSecond: BITS } : { audioBitsPerSecond: BITS });
    var resume = was === "paused" && cur, id = resume ? cur.note_id : newId(), here = resume ? Math.max(cur.segments_count, stretch) + 1 : 1, pause = resume ? stopped : null, at, last;
    k = k || r.mimeType || "";
    r.ondataavailable = function (e) {
      if (!e.data || !e.data.size) return;
      /* a phone can hand over the last words late, even minutes later when the app sleeps. Their time still ends where the microphone was let go */
      var clock = performance.now(), now = Math.min(clock, r.letGoAt || clock), ms = Math.max(1, Math.round(now - last)); last = now; if (rec === r) mark = now;
      keep({ id: id, kind: k, from: at, pause: pause }, here, e.data, ms, Math.round(Date.now() - (clock - now)));
    };
    r.onpause = function () { interrupted("recorder_paused"); };
    r.onerror = function () { interrupted("recorder_error"); };
    last = mark = began = performance.now();
    r.start(PIECE);                        /* if this fails, nothing was written down yet */
    at = Date.now(); rec = r; stream = s; stretch = here; stopped = null;
    if (!resume) {                         /* going on with a note writes nothing yet: its first piece brings the new stretch along */
      lowSeen = false;
      var n0 = { note_id: id, started_at_ct: ct(at), started_at_ms: at, ended_at_ct: null, mime_type: k, total_parts: 0, local_parts_saved: 0, parts_sent: 0, drive_parts_verified: 0, duration_sec: 0, duration_ms: 0, bytes: 0,
        segments_count: 1, segments: [{ idx: 1, mime: k, started_at_ms: at }], gaps: [], status: "recording", transcript_status: "pending", drive_verified_at_ms: null, purge_after_ms: null };
      cur = view = n0;
      save(function () { return tx("readwrite", function (N, C, out) { N.add(n0); out.v = n0; }); });
    }
    s.getTracks().forEach(function (t) { t.onmute = function () { interrupted("call_or_mute"); }; t.onended = function () { interrupted("mic_ended"); }; });
    state = "recording"; wakeOn(); clearInterval(clockT); clockT = setInterval(function () { nudge(); tick(); }, 500); paint();
  }
  /* Some browsers hold a piece back until the next one is due. Nothing that was said waits much longer than 3 seconds to be saved. */
  function nudge() { if (state === "recording" && rec && rec.state === "recording" && performance.now() - mark > PIECE + 200) try { rec.requestData(); } catch (e) {} }
  /* Every save waits for the one before it. A failed save never stops the next one. */
  function save(job) {
    chain = chain.then(job).then(function (n) { if (n && (!cur || cur.note_id === n.note_id)) { if (cur) cur = n; view = n; } paint(); return n; }).catch(function () { noRoom(); });
    return chain;
  }
  function keep(x, segment, blob, ms, at) {
    save(function () {
      return blob.arrayBuffer().then(function (buf) {
        blob = null;
        return sha(buf).then(function (sum) {
          /* audio_blob holds the plain bytes. Nothing of this piece stays in memory once it is saved */
          x.row = { note_id: x.id, part_seq: 0, segment_idx: segment, recorded_at_ms: at, duration_ms: ms, byte_length: buf.byteLength, sha256_hex: sum, audio_blob: buf, sync_state: "local_only" };
          held.push(x);
          return flush();
        });
      });
    }).then(function (n) { if (n && (n.ended_at_ct || n.local_parts_saved % GROUP === 0)) drain(); });
  }
  function flush() {                       /* the oldest unsaved piece first, so the order never changes */
    var x = held[0];
    if (!x) { if (oops === FULL) oops = ""; return Promise.resolve(null); }
    return commit(x).then(function (n) { held.shift(); return flush().then(function (m) { return m || n; }); });
  }
  function noRoom() {
    if (!held.length) return;
    oops = FULL;
    if (state === "recording") interrupted("phone_full"); else paint();
  }

  /* A call, a locked screen, another app or a closed page: save the last words, free the microphone, write down the time. */
  function interrupted(cause) {
    if (state !== "recording" || !cur) return;
    var id = cur.note_id, g = pauseAt(Date.now(), cause), no = stretch;
    state = "paused"; stopped = g; wakeOff(); clearInterval(clockT); paint();
    halt().then(function () {              /* the last words first, then the time */
      if (state === "paused") letGo();
      save(function () { return patch(id, function (n) {
        var was = n.gaps[n.gaps.length - 1];
        /* finished already, or the next stretch brought this pause along, or no sound since the last pause: then it is still that one */
        if (n.ended_at_ct || n.segments_count > no || (was && !was.resumed_at_ct)) return;
        g.audio_ms = n.duration_ms; n.gaps.push(g); n.status = "paused";
      }); });
    });
  }
  function halt() {                        /* hand over what is left, then let the microphone go at once */
    var r = rec, s = stream; rec = stream = null;
    return new Promise(function (ok) {
      if (!r || r.state === "inactive") { stopTracks(s); return ok(); }
      r.onpause = r.onerror = null; r.onstop = function () { ok(); }; r.letGoAt = performance.now();
      setTimeout(ok, cur && cur.local_parts_saved ? 1500 : 5000);   /* some phones never say "stopped" after a call took the microphone. A very short note has only this one piece, so it gets more time */
      try { r.requestData(); } catch (e) {}
      try { r.stop(); } catch (e) { ok(); }
      stopTracks(s);
    });
  }
  function finish() {
    if (!cur || state === "stopping" || state === "starting") return;
    var at = Date.now(), id = cur.note_id, live = state === "recording";
    state = "stopping"; clearInterval(clockT); paint();
    (live ? halt() : Promise.resolve()).then(function () {
      return save(function () {
        return flush().then(function () {
          return patch(id, function (n) {
            var g = n.gaps[n.gaps.length - 1];
            if (g && !g.resumed_at_ct) { at = g.paused_at_ms; n.gaps.pop(); }   /* it ended at that pause, so there is no gap in the middle */
            else if (!live && stopped) at = stopped.paused_at_ms;
            n.ended_at_ct = ct(at); n.total_parts = n.local_parts_saved; n.status = "syncing";
          });
        });
      });
    }).then(function (n) {
      wakeOff(); letGo(); back = false;
      if (held.length || (!n && cur && cur.local_parts_saved)) { state = "paused"; stopped = stopped || pauseAt(at, "phone_full"); oops = oops || FULL; paint(); return; }   /* not everything is saved yet: the note stays open */
      state = "idle"; cur = stopped = null;
      if (!n || !n.local_parts_saved) { view = null; oops = "That was too short to save. Tap to record again."; tx("readwrite", function (N) { N.delete(id); }).catch(function () {}); }
      paint(); readSpace(); drain();
    });
  }

  /* ---------- opening the app again ---------- */
  function sweep() {                       /* 7 days after the finished file was checked in Drive, and only then, the pieces leave this phone */
    return allNotes().then(function (list) {
      return list.filter(function (n) { return n.status === "synced" && n.total_parts > 0 && n.drive_parts_verified === n.total_parts && n.purge_after_ms && Date.now() > n.purge_after_ms; })
        .reduce(function (p, n) { return p.then(function () { return tx("readwrite", function (N, C) { C.delete(span(n.note_id, 0, 1e9)); N.delete(n.note_id); }); }); }, Promise.resolve());
    });
  }
  function recover() {                     /* a note that was cut off is still here, up to the last saved piece */
    return allNotes().then(function (list) {
      var open = list.filter(function (n) { return n.status === "recording" || n.status === "paused"; }), last = open[open.length - 1];
      return open.reduce(function (p, n) {
        return p.then(function () {
          if (!n.local_parts_saved) return tx("readwrite", function (N) { N.delete(n.note_id); });
          return rows(n.note_id, n.local_parts_saved, n.local_parts_saved).then(function (r) {
            var at = (r[0] && r[0].recorded_at_ms) || Date.now();
            return patch(n.note_id, function (x) {
              var g = x.gaps[x.gaps.length - 1];
              if (n !== last) { if (g && !g.resumed_at_ct) x.gaps.pop(); x.ended_at_ct = ct(at); x.total_parts = x.local_parts_saved; x.status = "syncing"; return; }   /* only the newest can be picked up again. Older ones are finished as they are */
              if (!g || g.resumed_at_ct) x.gaps.push({ paused_at_ct: ct(at), resumed_at_ct: null, reason: "page_closed", cause: "page_closed", paused_at_ms: at, resumed_at_ms: null, audio_ms: x.duration_ms });
              x.status = "paused";
            }).then(function (x) { if (n === last && state === "idle") { cur = view = x; state = "paused"; back = true; } });
          });
        });
      }, Promise.resolve());
    });
  }
  function newest() { return allNotes().then(function (list) { waitingN = list.filter(function (n) { return n.status === "syncing"; }).length; if (!cur && list.length) view = list[list.length - 1]; paint(); }); }

  /* ---------- going up ---------- */
  var sending = false, again = false, tries = 0, timer = 0, link = "", door = null;   /* link: "" · offline · locked · nodrive · weak · up · file */
  function tok(k) { try { return localStorage.getItem(k) || sessionStorage.getItem(k) || ""; } catch (e) { return ""; } }
  function call(op, o, ms) {
    var c = window.AbortController ? new AbortController() : null, t = c && setTimeout(function () { c.abort(); }, ms || 45000), head = o.headers || {}, a = tok(TKEY), v = tok(VKEY);
    if (a) head.Authorization = "Bearer " + a; if (v) head["X-HQ-Voice"] = v;
    return fetch(API + "?op=" + op, { method: o.method || "GET", headers: head, body: o.body, cache: "no-store", credentials: "same-origin", signal: c ? c.signal : undefined }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { clearTimeout(t); return { status: r.status, j: j || {} }; });
    }, function (e) { clearTimeout(t); throw e; });
  }
  function hold(why) { link = why; return Promise.reject({ hold: true }); }
  function ask() {                         /* may this phone send, and is Drive connected? Asked before any sound leaves the phone */
    if (door && Date.now() - door.at < 600000) return door.ok ? Promise.resolve() : hold(door.why);
    return call("voice_status", {}, 15000).then(function (x) {
      if (x.status !== 200) throw new Error("status");
      var why = x.j.ok ? (x.j.drive ? "" : "nodrive") : "locked";
      door = { at: Date.now(), ok: !why, why: why };
      return why ? hold(why) : undefined;
    });
  }
  function drain() {
    if (!CAN) return;
    if (sending) { again = true; return; }
    sending = true; again = false; clearTimeout(timer);
    withLock("ava-hq-send", sendAll).then(function () { tries = 0; link = ""; }, function (e) {
      if (e && e.hold) { if (link === "offline") timer = setTimeout(drain, 15000); return; }   /* a phone does not always say that its signal is back */
      link = navigator.onLine === false ? "offline" : "weak";
      timer = setTimeout(drain, BACKOFF[Math.min(tries++, BACKOFF.length - 1)]);
    }).then(function () { sending = false; return newest(); }).catch(function () {}).then(function () { if (again) drain(); });
  }
  function sendAll() {
    return allNotes().then(function (list) {
      list = list.filter(function (n) { return n.status !== "synced" && n.local_parts_saved; });
      waitingN = list.filter(function (n) { return n.status === "syncing"; }).length;
      if (!list.length) return;
      if (navigator.onLine === false) return hold("offline");
      return ask().then(function () { return list.reduce(function (p, n) { return p.then(function () { return sendNote(n.note_id); }); }, Promise.resolve()); });
    });
  }
  function show(n) { if (!cur || cur.note_id === n.note_id) { if (cur) cur = n; view = n; } paint(); }
  function sendNote(id) {
    return tx("readonly", function (N, C, out) { var g = N.get(id); g.onsuccess = function () { out.v = g.result; }; }).then(function (n) {
      if (!n) return;
      var end = !!n.ended_at_ct, upto = end ? n.local_parts_saved : Math.floor(n.local_parts_saved / GROUP) * GROUP;
      if (n.parts_sent >= upto) return end ? makeFile(n) : undefined;
      var b = Math.floor(n.parts_sent / GROUP), a = b * GROUP + 1, z = Math.min(upto, a + GROUP - 1);
      link = "up"; paint();
      return rows(id, a, z).then(function (list) {
        var head = new TextEncoder().encode(JSON.stringify({ v: 1, note_id: id, bundle: b, pieces: list.map(function (r) { return { seq: r.part_seq, seg: r.segment_idx, ms: r.duration_ms, bytes: r.byte_length, sha256: r.sha256_hex }; }) }));
        var size = new DataView(new ArrayBuffer(4)); size.setUint32(0, head.length);
        return call("voice_chunk", { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: new Blob([size.buffer, head].concat(list.map(function (r) { return r.audio_blob; }))) });
      }).then(function (x) {
        if (x.status === 401) { door = null; return hold("locked"); }
        if (x.status !== 200 || !x.j.ok || x.j.held !== z - a + 1) throw new Error("bundle");
        return tag(id, a, z, "in_flight", function (m) { m.parts_sent = Math.max(m.parts_sent, z); }).then(function (m) { tries = 0; show(m); return sendNote(id); });
      });
    });
  }
  function tag(id, a, z, word, fn) {       /* the pieces and the note change together */
    return tx("readwrite", function (N, C, out) {
      var cr = C.openCursor(span(id, a, z));
      cr.onsuccess = function () { var c = cr.result; if (c) { var r = c.value; if (r.sync_state !== word) { r.sync_state = word; c.update(r); } c.continue(); } };
      var g = N.get(id); g.onsuccess = function () { var n = g.result; if (!n) return; if (fn) { fn(n); N.put(n); } out.v = n; };
    });
  }
  function proof(n) {                      /* one fingerprint over every piece, in order. The server works out its own and they must match */
    return tx("readonly", function (N, C, out) {
      var lines = [], cr = C.openCursor(span(n.note_id, 1, n.local_parts_saved));
      cr.onsuccess = function () { var c = cr.result; if (!c) { out.v = lines; return; } var r = c.value; lines.push(r.part_seq + ":" + r.segment_idx + ":" + r.byte_length + ":" + r.sha256_hex); c.continue(); };
    }).then(function (lines) { return sha(new TextEncoder().encode(lines.join("\n"))); });
  }
  function makeFile(n) {
    link = "file"; show(n);
    return proof(n).then(function (sum) {
      return call("voice_finalize", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
        note_id: n.note_id, total_parts: n.total_parts, total_bytes: n.bytes, proof: sum, mime: n.mime_type, started_at_ms: n.started_at_ms, duration_ms: n.duration_ms,
        segments: n.segments.map(function (s) { return { idx: s.idx, mime: s.mime }; }), gaps: n.gaps.map(function (g) { return { paused_at_ms: g.paused_at_ms, resumed_at_ms: g.resumed_at_ms, audio_ms: g.audio_ms, reason: g.reason }; }) }) }, 290000);
    }).then(function (x) {
      if (x.status === 401) { door = null; return hold("locked"); }
      if (x.j.reason === "drive-off") { door = null; return hold("nodrive"); }
      if (x.j.reason === "missing") return patch(n.note_id, function (m) { m.parts_sent = Math.max(0, Number(x.j.from) || 0) * GROUP; }).then(function (m) { show(m); if (++tries > 3) throw new Error("missing"); return sendNote(n.note_id); });
      if (x.status !== 200 || !x.j.ok || x.j.verified !== n.total_parts) throw new Error("file");
      var steps = [], a; for (a = 1; a <= n.total_parts; a += 50) steps.push(a);
      return steps.reduce(function (p, s) { return p.then(function () { return tag(n.note_id, s, Math.min(n.total_parts, s + 49), "drive_ack"); }); }, Promise.resolve()).then(function () {
        return patch(n.note_id, function (m) {
          m.drive_parts_verified = x.j.verified; m.transcript_status = x.j.words === "complete" || x.j.words === "failed" ? x.j.words : "pending";
          if (m.total_parts !== x.j.verified) return;                            /* a late last piece: it goes up next, and the file is made again */
          m.status = "synced"; m.drive_verified_at_ms = Date.now(); m.purge_after_ms = Date.now() + KEEP;
        });
      }).then(function (m) { if (m && m.status === "synced" && waitingN) waitingN--; show(m); });
    });
  }
  /* The app hands over the phone's own send-only key at sign-in. It can add voice notes and nothing else: it opens no screen. */
  function auth(voice, remember) {
    if (voice) try { localStorage.removeItem(VKEY); sessionStorage.removeItem(VKEY); (remember ? localStorage : sessionStorage).setItem(VKEY, voice); } catch (e) {}
    door = null; tries = 0; drain();
  }

  /* ---------- the card ---------- */
  function el(tag, cls, kids) { var x = document.createElement(tag); if (cls) x.className = cls; (kids || []).forEach(function (k) { x.appendChild(k); }); return x; }
  function icon(cls, d, fill) {
    var s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("class", cls); s.setAttribute("aria-hidden", "true"); p.setAttribute("d", d);
    p.setAttribute("fill", fill ? "currentColor" : "none"); if (!fill) { p.setAttribute("stroke", "currentColor"); p.setAttribute("stroke-width", "2"); p.setAttribute("stroke-linecap", "round"); p.setAttribute("stroke-linejoin", "round"); }
    s.appendChild(p); return s;
  }
  function mount(host) {
    if (!host || host.querySelector(".rec")) return;
    var m = { host: host, card: el("div", "rec"), btn: el("button", "rec-btn", [icon("i-mic", "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3"), icon("i-stop", "M7 7h10v10H7z", true)]),
      say: el("span", "rec-say"), clock: el("span", "rec-clock"), phone: el("p", "rec-n rec-phone"), sent: el("p", "rec-n rec-sent"), drive: el("p", "rec-n rec-drive"), more: el("div", "rec-more"), msg: el("p", "rec-msg"), fin: el("button", "btn btn-sm rec-fin") };
    m.btn.type = m.fin.type = "button"; m.fin.textContent = "Finish note"; m.clock.setAttribute("aria-hidden", "true"); m.say.setAttribute("role", "status"); m.msg.setAttribute("role", "status");
    m.top = el("p", "rec-t", [m.say, m.clock]); m.more.appendChild(m.msg); m.more.appendChild(m.fin);
    m.card.appendChild(m.btn); m.card.appendChild(el("div", "rec-main", [m.top, m.phone, m.sent, m.drive])); m.card.appendChild(m.more);
    m.btn.addEventListener("click", tap); m.fin.addEventListener("click", finish);
    m.top.addEventListener("click", function () { if (state === "paused") tap(); });   /* the banner says tap, so it takes the tap too */
    host.appendChild(m.card); mounts.push(m); paint();
  }
  function put(x, t) { if (x.textContent !== t) x.textContent = t; }
  function words() {
    if (oops) return { t: oops, k: "bad" };
    if (state === "idle" && lowSeen && low()) return { t: LOW, k: "warn" };
    if (state === "paused" && back) return { t: "Your last note was cut off. Every saved piece is here.", k: "" };
    if (state !== "idle" || !view || !view.ended_at_ct) return { t: "", k: "" };
    if (view.status === "synced") return { t: waitingN ? "One note is in Google Drive. " + (waitingN > 1 ? waitingN + " more are" : "One more is") + " going up." : "Done. Your note is in Google Drive.", k: "ok" };
    var many = waitingN > 1, it = many ? "Your " + waitingN + " notes are" : "Your note is", go = many ? "they go up by themselves" : "it goes up by itself";
    if (link === "locked") return { t: it + " safe on this phone. Enter your passcode once and " + go + ".", k: "" };
    if (link === "nodrive") return { t: "Google Drive is not connected yet. " + it + " safe on this phone.", k: "warn" };
    if (link === "offline") return { t: "No signal. " + it + " safe on this phone. With signal, " + go + ".", k: "" };
    if (link === "weak") return { t: "Weak signal. " + it + " safe on this phone. Trying again by itself.", k: "" };
    if (link === "file") return { t: "All sent. Making one audio file in Drive…", k: "" };
    return { t: it + " going up.", k: "" };
  }
  function paint() {
    var n = cur || view || {}, w = words(), s = CAN ? state : "off", x = n.local_parts_saved || 0;
    var title = !CAN ? "Voice notes need a newer browser" : s === "starting" ? "Opening the microphone…" : s === "recording" ? "Recording, tap to stop" : s === "paused" ? PAUSED : s === "stopping" ? "Saving the last words…" : lowSeen && low() ? "Tap again to record anyway" : "Record a voice note";
    var label = s === "recording" ? "Stop and save the voice note" : s === "paused" ? "Keep going with the same voice note" : "Record a voice note";
    mounts = mounts.filter(function (m) { return m.host.isConnected; });
    mounts.forEach(function (m) {
      if (m.card.getAttribute("data-s") !== s) m.card.setAttribute("data-s", s);
      put(m.say, title); put(m.phone, "Saved on phone: " + nf(x) + " pieces (" + mmss(n.duration_ms) + ")");
      put(m.sent, "Uploaded: " + nf(n.parts_sent) + " of " + nf(x) + " pieces"); put(m.drive, "Saved in Drive: " + nf(n.drive_parts_verified) + " of " + nf(x) + " pieces");
      if (m.btn.getAttribute("aria-label") !== label) m.btn.setAttribute("aria-label", label);
      m.btn.disabled = !CAN || s === "starting" || s === "stopping";
      put(m.msg, w.t); m.msg.className = "rec-msg" + (w.k ? " " + w.k : ""); m.fin.hidden = s !== "paused"; m.more.hidden = !w.t && s !== "paused";
      if (s !== "recording") put(m.clock, "");
      var lock = m.host.closest(".lock"); if (lock) lock.classList.toggle("rec-tall", !m.more.hidden);
    });
    tick();
  }
  function tick() {
    var on = state === "recording", t = on ? mmss(performance.now() - began) : "";
    if (on) mounts.forEach(function (m) { put(m.clock, t); });
    /* on the other tabs, a small key in the top bar shows that a note is running and stops it */
    if (!chip && (on || state === "paused") && document.getElementById("lock-btn")) {
      chip = el("button", "rec-chip"); chip.type = "button"; chip.addEventListener("click", tap);
      var lb = document.getElementById("lock-btn"); lb.parentNode.insertBefore(chip, lb);
    }
    if (!chip) return;
    var seen = mounts.some(function (m) { return m.card.offsetParent !== null; }), need = (on || state === "paused") && !seen;
    chip.hidden = !need; if (!need) return;
    put(chip, on ? "Stop " + t : "Paused"); chip.setAttribute("data-s", state); chip.setAttribute("aria-label", on ? "Stop and save the voice note" : "Voice note paused. Tap to keep going");
  }

  /* ---------- wiring ---------- */
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { interrupted("hidden"); return; }
    if (state === "recording") wakeOn();
    if (door && !door.ok) door = null;
    if (held.length) save(flush);          /* a full phone may have room again */
    readSpace(); tryRoom(); drain(); paint();
  });
  window.addEventListener("pagehide", function () { interrupted("page_closed"); });
  window.addEventListener("online", function () { door = null; tries = 0; drain(); });
  window.addEventListener("offline", function () { if (link !== "locked") link = "offline"; paint(); });
  document.addEventListener("play", function (e) { if (state === "recording" || state === "starting") { try { e.target.pause(); } catch (x) {} } }, true);   /* HQ sound never plays into a note */
  /* The lock screen has to open with no signal, so the app is saved on the phone from the first visit, before any sign-in. */
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/hq/sw.js", { scope: "/hq/" }).catch(function () {});

  window.AvaRec = { mount: mount, auth: auth, paint: paint };
  mount(document.getElementById("rec-lock"));
  if (CAN) {
    readSpace();
    sweep().catch(function () {}).then(function () { return withLock("ava-hq-rec", recover).catch(function () {}); }).then(newest).catch(function () {}).then(function () { drain(); tryRoom(); });
  }
})();
