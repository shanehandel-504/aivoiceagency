/* AVA HQ · private owner app (aivoiceagency.ai/hq/) · Dec 16 2026 · vanilla JS, no packages.
   This file holds no passcode, no secret and no prospect details. The passcode is checked on the server
   (/api/hq). Until it passes, the page shows the lock and nothing else is fetched or drawn.
   After unlock: private settings come from /api/hq, and the videos, call recordings and sales cards are
   read live from the command board, so both screens always match. Nothing here sends, posts or spends. */
(function () {
  "use strict";
  var API = "/api/hq", KEY = "avahq.t", CODE_MAX = 12;   /* the most digits the keypad holds. Any length up to that works; the Unlock key sends it */
  var CFG = null, current = "", done = {}, boardP = null, pulseTimer = 0, sound = false;
  var $ = function (id) { return document.getElementById(id); };

  function h(tag, attrs, kids) {
    var el = document.createElement(tag), k;
    if (attrs) for (k in attrs) {
      if (!Object.prototype.hasOwnProperty.call(attrs, k) || attrs[k] == null || attrs[k] === false) continue;
      if (k === "text") el.textContent = attrs[k];
      else if (k === "class") el.className = attrs[k];
      else if (k.slice(0, 2) === "on") el.addEventListener(k.slice(2), attrs[k]);
      else el.setAttribute(k, attrs[k] === true ? "" : attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c != null) el.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return el;
  }
  function svg(d, size) {
    var s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("width", size || 20); s.setAttribute("height", size || 20); s.setAttribute("aria-hidden", "true");
    var p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("d", d); p.setAttribute("fill", "none"); p.setAttribute("stroke", "currentColor"); p.setAttribute("stroke-width", "2");
    p.setAttribute("stroke-linecap", "round"); p.setAttribute("stroke-linejoin", "round");
    s.appendChild(p); return s;
  }
  var CHEV = "M9 6l6 6-6 6", PLAY = "M8 5l11 7-11 7z";
  function ext(a) { a.setAttribute("target", "_blank"); a.setAttribute("rel", "noopener"); return a; }
  function nfmt(n) { return n == null ? "—" : Number(n).toLocaleString("en-US"); }

  /* ---------- storage + api ---------- */
  function getTok() { try { return localStorage.getItem(KEY) || sessionStorage.getItem(KEY) || ""; } catch (e) { return ""; } }
  function setTok(t, keep) { try { sessionStorage.removeItem(KEY); localStorage.removeItem(KEY); (keep ? localStorage : sessionStorage).setItem(KEY, t); } catch (e) {} }
  function clearTok() { try { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); } catch (e) {} }
  function kept() { try { return !!localStorage.getItem(KEY); } catch (e) { return false; } }   /* signed in with "Remember this device" on */
  /* Voice notes live in hq-recorder.js. An older page saved on the phone may not have it, so every call checks first. */
  function voice(fn, a, b) { if (window.AvaRec) window.AvaRec[fn](a, b); }
  function api(op, body) {
    var o = { cache: "no-store", headers: {} }, t = getTok();
    if (t) o.headers.Authorization = "Bearer " + t;
    if (body) { o.method = "POST"; o.headers["Content-Type"] = "application/json"; o.body = JSON.stringify(body); }
    return fetch(API + "?op=" + op, o).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, j: j || {} }; });
    });
  }

  /* ---------- toast + copy ---------- */
  var toastT = 0;
  function toast(msg) { var t = $("toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove("on"); }, 1600); }
  function copyText(text, btn) {
    function ok() {
      toast("Copied");
      if (btn) { var was = btn.getAttribute("data-label") || btn.textContent; btn.setAttribute("data-label", was); btn.textContent = "Copied ✓"; btn.classList.add("done");
        setTimeout(function () { btn.textContent = was; btn.classList.remove("done"); }, 1500); }
    }
    function old() {
      var ta = h("textarea", { readonly: true, style: "position:fixed;left:-9999px;top:0;font-size:16px" }); ta.value = text; document.body.appendChild(ta);
      ta.select(); ta.setSelectionRange(0, text.length); var good = false; try { good = document.execCommand("copy"); } catch (e) {}
      document.body.removeChild(ta); if (good) ok(); else toast("Copy did not work. Press and hold the text.");
    }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(ok, old); else old();
  }
  function copyBtn(label, getText, cls) {
    var b = h("button", { type: "button", class: "btn " + (cls || ""), text: label });
    b.addEventListener("click", function () { copyText(typeof getText === "function" ? getText() : getText, b); });
    return b;
  }

  /* ---------- lock ---------- */
  var code = "", busy = false;
  function dots() {
    var d = $("dots");
    while (d.children.length > code.length) d.removeChild(d.lastChild);
    while (d.children.length < code.length) d.appendChild(h("i", { class: "on" }));
    d.setAttribute("aria-label", code.length + (code.length === 1 ? " digit entered" : " digits entered"));
    $("pad-go").disabled = !code.length;
  }
  function lockMsg(t) { $("lock-msg").textContent = t || ""; }
  function tryUnlock(pass) {
    if (busy || !pass) return;
    busy = true; lockMsg(""); $("lock-sub").textContent = "Checking…";
    api("unlock", { passcode: pass, remember: $("remember").checked, link: /^#in=/.test(location.hash) ? location.hash.slice(4) : undefined }).then(function (x) {
      busy = false; $("lock-sub").textContent = "Enter your passcode";
      if (x.status === 200 && x.j.ok && x.j.token) { setTok(x.j.token, $("remember").checked); code = ""; dots(); $("longcode").value = ""; voice("auth", x.j.voice, $("remember").checked); start(x.j.config); return; }
      code = ""; dots(); $("longcode").value = "";
      $("dots").classList.remove("shake"); void $("dots").offsetWidth; $("dots").classList.add("shake");
      lockMsg(x.j.msg || "That did not work. Try again.");
    }).catch(function () { busy = false; code = ""; dots(); $("lock-sub").textContent = "Enter your passcode"; lockMsg("No connection. Try again."); });
  }
  function press(k) {
    if (busy) return;
    if (k === "del") code = code.slice(0, -1);
    else if (code.length < CODE_MAX) code += k;
    lockMsg(""); dots();
  }
  function keypad(on) { ["pad", "pad-go", "dots"].forEach(function (x) { $(x).hidden = !on; }); $("longform").hidden = on; }
  function showLock() {
    $("app").hidden = true; $("lock").hidden = false; document.title = "AVA HQ";
  }
  function initLock() {
    /* A saved older page has no Unlock key. Make one, so the app still opens on a weak signal. */
    if (!$("pad-go")) $("pad").parentNode.insertBefore(h("button", { type: "button", class: "btn btn-pri pad-go", id: "pad-go", text: "Unlock" }), $("pad").nextSibling);
    dots();
    $("pad").addEventListener("click", function (e) { var b = e.target.closest("button[data-k]"); if (!b) return; press(b.getAttribute("data-k")); if (e.detail) b.blur(); });   /* after a mouse click, Enter means Unlock, not the same key again */
    $("pad-long").addEventListener("click", function () { keypad(false); $("longcode").focus(); });
    $("pad-go").addEventListener("click", function () { tryUnlock(code); });
    $("pad-back").addEventListener("click", function () { keypad(true); });
    $("longform").addEventListener("submit", function (e) { e.preventDefault(); tryUnlock($("longcode").value); });
    document.addEventListener("keydown", function (e) {
      if ($("lock").hidden || !$("longform").hidden || e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^[0-9]$/.test(e.key)) press(e.key); else if (e.key === "Backspace") press("del");
      else if (e.key === "Enter" && code && !(e.target.closest && e.target.closest("button,a,input:not(#remember)"))) tryUnlock(code);
    });
  }
  function lockNow() {
    clearTok(); stopPulse(); clearInterval(usageTimer); inboxOn = false; stopInbox(); pauseAll(); if (window.SOW) window.SOW.clear();
    ["pulse", "inbox", "videos", "calls", "builder", "closer", "usage"].forEach(function (n) { var v = $("v-" + n); v.textContent = ""; v.className = "view"; });
    CFG = null; usageJ = null; done = {}; boardP = null; current = ""; code = ""; dots(); lockMsg(""); signLink = guardLast = null; clearInterval(guardTimer); if ($("guard")) $("guard").hidden = true;
    keypad(true);
    showLock(); voice("paint");   /* a note that is being recorded goes on behind the lock */
  }

  /* ---------- shell ---------- */
  var NAMES = { pulse: "Pulse", inbox: "Inbox / Drafts", videos: "Videos", calls: "Calls", builder: "Builder", closer: "Closer", usage: "Usage" };
  var RENDER = {};
  function show(name) {
    if (!NAMES[name]) name = "pulse";
    if (current === name) return;
    current = name;
    Object.keys(NAMES).forEach(function (n) { $("v-" + n).hidden = n !== name; });
    Array.prototype.forEach.call($("tabbar").querySelectorAll("button"), function (b) {
      if (b.getAttribute("data-tab") === name) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    $("top-tab").textContent = NAMES[name]; document.title = "AVA HQ · " + NAMES[name];
    try { history.replaceState(null, "", "#" + name); } catch (e) {}
    pauseAll();
    if (name === "closer" && done.closer && RENDER.closerWake) RENDER.closerWake();   /* a fresh read of the deals on every open */
    if (!done[name]) { done[name] = true; RENDER[name]($("v-" + name)); }
    if (name === "pulse") { startPulse(); if (inboxOn) guard(); } else stopPulse();
    clearInterval(usageTimer);   /* the usage numbers show on Pulse and on their own tab: a fresh read on open, then once a minute */
    if (name === "pulse" || name === "usage") { loadUsage(); usageTimer = setInterval(function () { if (!document.hidden) loadUsage(); }, 60000); }
    if (name === "inbox" && inboxTimer) loadInbox();   /* a fresh read on open; the 30-second Inbox poll below runs on every tab */
    if (name === "videos" && RENDER.videosWake) RENDER.videosWake();
    voice("paint");
  }
  function start(config) {
    CFG = config || {};
    $("lock").hidden = true; $("app").hidden = false;
    show((location.hash || "").replace("#", "") || "pulse");
    inboxOn = true; startInbox(); guard(); clearInterval(guardTimer); guardTimer = setInterval(guard, 60000);
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/hq/sw.js", { scope: "/hq/" }).catch(function () {});
  }
  /* Wrong tries on the sign-in, shown only when there are many. While strangers are held off, a phone or computer you never used here
     waits too. A device that is already in can make a sign-in link for it. The link works for ten minutes and still needs the passcode. */
  var signLink = null, guardSaw = "", guardLast = null, guardTimer = 0;
  function guard() {   /* once a minute on every tab while the app is open. A read that fails leaves the banner as it was */
    if (!CFG || document.hidden) return;
    api("sign-in-tries").then(function (x) { if (CFG && x.status === 200 && x.j.ok) guardLast = x.j; guardPaint(); }, function () { guardPaint(); });
  }
  function guardPaint() {
    var g = $("guard"), j = guardLast; if (!g || !CFG) return;   /* a saved older page has no banner */
    if (!j || !(j.paused || j.day >= 10)) { g.hidden = true; return; }
    var link = signLink && signLink.until > Date.now() ? signLink.url : "", saw = link || (j.paused ? "paused" : "many");
    var words = link ? "Open this link on the new device in the next 10 minutes. Then type your passcode there."
      : (j.day ? j.day + " wrong passcode " + (j.day === 1 ? "try" : "tries") + " in the last day. " : "Many wrong passcode tries this week. ") + (j.paused ? "New devices are paused. This one still works." : "This device still works.");
    if (g.hidden || saw !== guardSaw) {   /* otherwise only the words change, so a button never moves under a finger */
      guardSaw = saw; g.textContent = ""; g.hidden = false; g.appendChild(h("p", {}));
      if (link && navigator.share) g.appendChild(h("button", { type: "button", class: "btn btn-pri", text: "Share link", onclick: function () { navigator.share({ title: "AVA HQ", url: link }).catch(function () {}); } }));
      if (link) g.appendChild(copyBtn("Copy link", link)); else if (j.paused) g.appendChild(h("button", { type: "button", class: "btn", text: "Let a new device in", onclick: makeSignLink }));
    }
    if (g.firstChild.textContent !== words) g.firstChild.textContent = words;
  }
  function makeSignLink() {
    var b = this; b.disabled = true;
    api("sign-in-tries", { link: true }).then(function (y) {
      b.disabled = false; if (!CFG) return;
      if (!y.j.ok) return toast(y.j.reason === "enough" ? "That is five links today. Try again tomorrow." : "That did not work. Try again.");
      signLink = { url: location.origin + "/hq/#in=" + y.j.link, until: Date.now() + 600000 }; guardPaint();
      setTimeout(function () { guardPaint(); guard(); }, 600500);   /* the link has run out: offer a new one */
    }).catch(function () { b.disabled = false; toast("No connection. Try again."); });
  }
  function pauseAll() {
    Array.prototype.forEach.call(document.querySelectorAll("#views video, #views audio"), function (m) { try { m.pause(); } catch (e) {} });
  }
  function board() {
    /* Dec 22 2026: the full board is private data. It comes from the passcode API, never from a public page. */
    if (!boardP) boardP = api("board").then(function (x) { if (x.status !== 200 || !x.j.ok || !x.j.html) throw new Error("board"); return x.j.html; })
      .then(function (t) { return new DOMParser().parseFromString(t, "text/html"); })
      .catch(function (e) { boardP = null; throw e; });
    return boardP;
  }
  function pathOf(u) { try { var x = new URL(u, location.origin + "/command-board/"); return x.origin === location.origin ? x.pathname + x.search : x.href; } catch (e) { return u; } }
  function txt(el) { return el ? el.textContent.replace(/\s+\n/g, "\n").trim() : ""; }
  function boardDown(v) { v.appendChild(h("div", { class: "card" }, [h("h3", { text: "Could not read the command board" }), h("p", { class: "sub", text: "Check your connection, then open this tab again." }),
    ext(h("a", { class: "btn", href: "/command-board/", text: "Open Command Board" }))])); }
  function linkRow(label, sub, url) {
    return ext(h("a", { class: "link", href: url }, [h("span", null, [h("b", { text: label }), sub ? h("small", { text: sub }) : null]), svg(CHEV)]));
  }
  function sec(title, kids, noteText) { return h("section", { class: "sec" }, [h("h2", { text: title }), noteText ? h("p", { class: "note", text: noteText }) : null].concat(kids || [])); }

  /* ---------- 1 · Pulse ---------- */
  var visitTimer = 0, seenRooms = null;
  function stopPulse() { clearInterval(pulseTimer); pulseTimer = 0; clearInterval(visitTimer); visitTimer = 0; }
  function startPulse() {
    stopPulse(); loadPulse(); loadVisits(); loadChecks();
    pulseTimer = setInterval(function () { if (!document.hidden) { loadPulse(); loadChecks(); } }, 60000);
    visitTimer = setInterval(function () { if (!document.hidden) loadVisits(); }, 20000);
  }
  /* ---------- Pulse · LIVE VISITOR & ROOM OPENS (first-party, /api/hq?op=visits) ---------- */
  var HOT_NAMES = { pricing: "Pricing page", book: "Booking page" };
  function titleCase(slug) { return String(slug || "").split("-").map(function (w) { return w ? w.charAt(0).toUpperCase() + w.slice(1) : ""; }).join(" "); }
  function whoOf(r) {
    if (r.hot === "room") return r.room ? titleCase(r.room) + " deal room" : "A deal room";
    if (r.hot === "caller") return /trip/.test(r.path) ? "A caller's trip page" : /your-plan/.test(r.path) ? "A caller's plan page" : "A caller's call page";
    return HOT_NAMES[r.hot] || r.path;
  }
  function dur(sec) { sec = Math.max(0, Math.round(sec || 0)); if (sec < 60) return sec + "s"; var m = Math.floor(sec / 60); return m + "m " + (sec % 60) + "s"; }
  function vclock(ms) {
    var d = new Date(ms), now = new Date(), t = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    return d.toDateString() === now.toDateString() ? t : "Yesterday " + t;
  }
  function fromOf(r) {
    var u = r.utm || {}, bits = [];
    if (u.source || u.medium || u.campaign) bits.push([u.source, u.medium, u.campaign].filter(Boolean).join(" · "));
    else bits.push(r.ref ? "From " + r.ref : "Direct or text link");
    if (r.ai) bits.unshift("AI search · " + r.ai + " · ");
    if (r.tel) bits.push(" · tapped to call" + (r.tel > 1 ? " x" + r.tel : ""));
    return bits.join("");
  }
  /* ---------- Pulse · Calls: live Google checks run while the caller was on the phone (Dec 20 2026) ---------- */
  function loadChecks() {
    if (!CFG || !$("pz-checks")) return;
    api("live-checks").then(function (x) {
      if (x.status === 401) return lockNow();
      var box = $("pz-checks"); if (!box || !x.j.ok) return;
      box.textContent = "";
      var items = x.j.items || [];
      if (!items.length) box.appendChild(h("p", { class: "skel", text: "No checks yet. Each route, address and weather check from a call shows here." }));
      items.slice(0, 12).forEach(function (r) {
        var trip = r.miles !== null ? r.miles + " mi" + (r.minutes !== null ? " · " + r.minutes + " min " + (r.traffic ? "with live traffic" : "typical drive") : "") + " · " + (r.source || "Google Maps") : "Route not found";
        box.appendChild(h("div", { class: "vrow" }, [
          h("div", { class: "rowhead" }, [h("h3", { text: r.from + (r.to ? " to " + r.to : ""), translate: "no" }), r.test ? pill("", "Test") : pill("ok", "On a call")]),
          h("p", { class: "sub", text: trip }),
          h("p", { class: "sub", text: [vclock(r.at), r.weather ? r.weather + " (National Weather Service)" : "", r.hub ? "Closest: " + r.hub : ""].filter(Boolean).join(" · ") })
        ]));
      });
    }).catch(function () {});
  }
  /* Today's counts (Jan 1 2027, CD 187 Fix A). Three rules. Taps stand as they were recorded, also when no page view was counted.
     No percent: one page view can bring several taps, and a tap can come in without a view, so that math went over 100.
     And a count that was never read says so. It is never a zero. */
  var TAP_NOTE = "Recorded only. Total not verified.";   /* the line under every tap count. Change it here and every card changes */
  var NO_COUNT = "No count available";
  var CTA = [["call", "Call button"], ["talk", "Talk Live button"], ["chat", "Let's Chat button"], ["book", "Book button"]], SITES3 = ["AVA", "AI100X", "AI Chauffeur"];
  function countCard(title, n, subs) {     /* n is null when there is no count */
    return h("div", { class: "card" }, [h("h3", { text: title }), h("div", { class: "num" + (n == null ? " nc" : ""), text: n == null ? NO_COUNT : nfmt(n) })].concat(subs.map(function (x) { return x ? h("p", { class: "sub", text: x }) : null; })));
  }
  function views(n) { return nfmt(n) + (n === 1 ? " page view" : " page views"); }
  function paintCounts(t, read, aiN, aiTxt) {
    var st = $("pz-vstats"), ar = $("pz-vai"), cr = $("pz-vcta"), none = [];
    function put(box, title, n, sub, tap) { var v = n || (read ? 0 : null); box.appendChild(countCard(title, v, [v == null ? "It tries again by itself." : sub, v != null && tap ? TAP_NOTE : ""])); }
    st.textContent = "";
    put(st, "Visits", t.visits, "today"); put(st, "Room opens", t.rooms, "deal rooms today"); put(st, "Pricing + book", (t.pricing || 0) + (t.book || 0), "today");
    // Dec 20 2026 (Wave 5): its own row, counted on every page of the 3 sites.
    ar.textContent = "";
    put(ar, "AI referrals", aiN, aiTxt || "ChatGPT, Perplexity, Gemini, Claude, Copilot"); put(ar, "Phone taps", t.tel, "tap-to-call today, all pages", 1);
    put(ar, "Phone taps from AI", t.aiTel, "taps by AI-search visitors", 1); put(ar, "Ask box", t.ask, "questions and mic taps today", 1);
    // Dec 26 2026 (Wave 1): each button's taps next to how many page views had it on screen, all 3 sites, today.
    cr.textContent = "";
    CTA.forEach(function (k) {
      var n = [0, 0, 0, 0], got = 0;
      SITES3.forEach(function (site) { var v = ((t.cta || {})[site] || {})[k[0]]; if (v) { got++; for (var i = 0; i < 4; i++) n[i] += v[i] || 0; } });
      if (!got) { cr.appendChild(countCard(k[1], null, [read ? "Nothing recorded for this button yet today." : "It tries again by itself."])); return; }
      cr.appendChild(countCard(k[1], n[1], [(n[1] === 1 ? "tap today" : "taps today") + " · " + (n[0] ? "on screen in " + views(n[0]) : "page views: " + NO_COUNT.toLowerCase()),
        n[2] || n[3] ? "From AI search: " + nfmt(n[3]) + (n[3] === 1 ? " tap" : " taps") + " · " + (n[2] ? views(n[2]) : "page views: " + NO_COUNT.toLowerCase()) : "From AI search: nothing recorded yet today", TAP_NOTE]));
    });
    SITES3.forEach(function (site) { if (!(t.cta || {})[site]) none.push(site); });
    var nt = $("pz-vcta-note"); nt.hidden = !none.length;
    nt.textContent = !none.length ? "" : !read ? "Today's saved counts could not be read. " + NO_COUNT + " until they are." : NO_COUNT + " yet today for " + none.join(", ").replace(/, ([^,]*)$/, " and $1") + ".";
  }
  function loadVisits() {
    if (!CFG || !$("pz-visits")) return;
    function unread() { var c = $("pz-vcta"); if (c && !c.children.length) paintCounts({}, false, 0, ""); }   /* numbers read a moment ago stay. Nothing read yet says so */
    api("visits").then(function (x) {
      if (x.status === 401) return lockNow();
      var box = $("pz-visits"); if (!box) return;
      if (!x.j.ok) return unread();
      var j = x.j, items = j.items || [], t = j.today || {};
      var lp = $("pz-vlive"); lp.className = "pill " + (t.live ? "ok" : ""); lp.textContent = ""; lp.appendChild(h("i")); lp.appendChild(document.createTextNode(t.live ? t.live + " on a page now" : "Nobody on now"));
      var aiN = 0, aiTxt = Object.keys(t.ai || {}).map(function (k) { aiN += t.ai[k]; return k + " " + t.ai[k]; }).join(" · ");
      paintCounts(t, t.read !== false, aiN, aiTxt);
      // A new deal-room open since the last read gets a toast (not on the first read).
      var rooms = items.filter(function (r) { return r.hot === "room"; }).map(function (r) { return r.id; });
      if (seenRooms) { var fresh = items.filter(function (r) { return r.hot === "room" && seenRooms.indexOf(r.id) < 0; })[0]; if (fresh) toast("Room open: " + whoOf(fresh)); }
      seenRooms = rooms;
      box.textContent = "";
      if (!items.length) box.appendChild(h("p", { class: "skel", text: "No visits yet today. Room opens show here within seconds." }));
      items.slice(0, 60).forEach(function (r) {
        var stay = r.live ? "On the page now · " + dur(r.s) : r.left ? "Left after " + dur(r.s) : "Stayed " + dur(r.s);
        box.appendChild(h("div", { class: "vrow" + (r.hot === "room" ? " room" : "") + (r.live ? " live" : "") }, [
          h("div", { class: "rowhead" }, [h("h3", { text: whoOf(r), translate: "no" }), r.live ? pill("ok", "LIVE") : r.hot === "room" ? pill("warn", "Deal room") : null]),
          h("p", { class: "sub", text: "Opened " + vclock(r.at) + " · " + stay + (r.left && !r.live ? " · left " + vclock(r.last) : "") }),
          h("p", { class: "sub", text: [fromOf(r), r.dev === "phone" ? "Phone" : r.dev === "tablet" ? "Tablet" : "Computer", [r.city, r.region].filter(Boolean).join(", "), r.site].filter(Boolean).join(" · ") })
        ]));
      });
      var notes = ["Updates every 20 seconds. Your own devices are skipped. No IP addresses or names are kept."];
      if (!j.stored) notes.push("Saved store not connected, so this shows recent visits only.");
      notes.push(j.clarity ? "Session replays are on." : "Session replays are off until a free replay ID is added in hosting.");
      $("pz-vnote").textContent = notes.join(" ");
    }).catch(function () { unread(); var b = $("pz-visits"); if (b && !b.querySelector(".vrow")) { b.textContent = ""; b.appendChild(h("p", { class: "skel", text: "No connection. It tries again in 20 seconds." })); } });
  }
  function pill(kind, text) { return h("span", { class: "pill " + (kind || "") }, [h("i"), text]); }
  var ALL_LINKS = [["Google Colors Studio", "New \u00b7 not public", [["See the Google colors", "All 3 homepages, side by side", "https://aivoiceagency.ai/preview-google-energy/"]]], ["1-Tap Phone Test Lines", "Call and hear it live", [["AVA \u00b7 414-240-8930", "AI Voice Agency line", "tel:+14142408930"], ["AI Chauffeur \u00b7 414-775-0019", "Limo and fleet line", "tel:+14147750019"]]], ["Pick AVA Face & Voice", "$0 casting board", [["Casting board", "8 faces \u00b7 6 voices \u00b7 4 demos", "https://aivoiceagency.ai/preview-casting/"]]], ["3 Public Sites + Booking", "What customers see", [["AI Voice Agency", "aivoiceagency.ai", "https://aivoiceagency.ai/"], ["AI Chauffeur", "aichauffeur.ai", "https://aichauffeur.ai/"], ["AI100X", "ai100x.ai", "https://ai100x.ai/"], ["Book a Discovery Call", "aivoiceagency.ai/book", "https://aivoiceagency.ai/book"], ["Command Board \u00b7 Live Builder", "aivoiceagency.ai/command-board/#live-builder", "https://aivoiceagency.ai/command-board/#live-builder"]]]];
  function allLinksCard() {
    var kids = [h("h2", { text: "All My Links" }), h("p", { class: "note", text: "Every live and preview link. One tap each. Also at aivoiceagency.ai/look." })];
    ALL_LINKS.forEach(function (g) {
      kids.push(h("h3", { class: "al-h", text: g[0] }));
      kids.push(h("div", { class: "grid cols3" }, g[2].map(function (x) { var a = linkRow(x[0], x[1], x[2]); if (/^tel:/.test(x[2])) { a.removeAttribute("target"); a.removeAttribute("rel"); } return a; })));
    });
    /* The named prospect rooms are never in this file: they come from the private store, with the same passcode (BOX-027). */
    var priv = h("div", null, [h("h3", { class: "al-h", text: "Private Prospect Rooms" }), h("p", { class: "note", text: "Opening your rooms…" })]);
    kids.push(priv);
    api("board&part=links").then(function (x) {
      if (x.status === 401) return lockNow();
      priv.textContent = "";
      var got = [["Private Prospect Rooms", x.j.rooms], ["Deal Rooms and 1-Page Plans", x.j.deals], ["Private Listen", x.j.more]].filter(function (g) { return x.j.ok && (g[1] || []).length; });
      if (!got.length) { priv.appendChild(h("p", { class: "note", text: x.j.msg || "The rooms did not load. Close and open this page to try again." })); return; }
      got.forEach(function (g) {
        priv.appendChild(h("h3", { class: "al-h", text: g[0] }));
        priv.appendChild(h("div", { class: "grid cols3" }, g[1].map(function (r) { return linkRow(r[0], r[1], r[2]); })));
      });
    }).catch(function () { priv.lastChild.textContent = "The rooms did not load. Close and open this page to try again."; });
    return h("section", { class: "sec al", id: "all-links" }, kids);
  }
  /* AirPods recorded calls + voice inbox guide (Dec 17 2026). The recorded line comes from the server config, never the repo. */
  var VOICE_INBOX_DOC = "https://docs.google.com/document/d/1gkd8OR5qfdS6JSJlwfOd4tPk8j45fr3CZaDQuaNd4-Y/edit";
  function airpodsCard() {
    var rec = (CFG.dialers || []).filter(function (d) { return d.key === "rec"; })[0];
    var steps = [
      ["Open LeadConnector", "Tap the LC lightning bolt app. Stay signed in to AI Voice Agency" + (rec ? " (" + rec.line + ")" : "") + ". Cloud recording is already ON."],
      ["Call out on AirPods", "In iPhone Contacts, press and hold the blue Call button, then tap LeadConnector. Or tap the Lightning Bolt, then Make a Call. Put the phone down. Closing the app or losing Wi-Fi cannot stop cloud recording."],
      ["Someone calls your cell?", "Tap Add Call. Dial your saved contact My Recorder" + (rec ? " (" + rec.line + ")" : "") + ". Tap Merge Calls."],
      ["Find recordings", "LeadConnector > Conversations. Transcripts also go to Drive 00-LIVE-BRAIN / 00-SHANE-VOICE-INBOX."]
    ];
    var d = h("details", { class: "air", id: "airpods-guide", open: true }, [
      h("summary", null, [h("span", null, [h("b", { text: "Record Calls on AirPods + Voice Inbox" }), h("small", { text: "4 steps \u00b7 hands-free on AirPods and CarPlay" })]), svg(CHEV)]),
      h("ol", { class: "air-steps" }, steps.map(function (x, i) { return h("li", null, [h("b", { class: "n", text: String(i + 1) }), h("div", null, [h("h3", { text: x[0] }), h("p", { class: "sub", text: x[1] })])]); })),
      ext(h("a", { class: "btn btn-pri air-go", id: "hq-voice-inbox", href: VOICE_INBOX_DOC, text: "\ud83c\udf99\ufe0f Open My Gemini Voice Inbox Doc" })),
      h("p", { class: "note", text: "Say \u201cCheck my voice inbox\u201d to Gemini. Newest note on top." })
    ]);
    return d;
  }
  /* AI search numbers: one card per source, one block per site. A figure shows only with the day it was read and its date range.
     A read that found no data says so in r.none. A row with no read says why in r.why. */
  function aiCard(src) {
    return h("div", { class: "card" }, [h("h3", { text: src.name, translate: "no" }), h("p", { class: "sub", text: "From " + src.source + ". " + (src.about ? src.about + " " : "") + "A saved snapshot." })].concat((src.rows || []).map(function (r) {
      var dated = r.read && r.range, ok = dated && !r.none && (r.figs || []).length && r.figs.every(function (f) { return typeof f[1] === "number" && isFinite(f[1]); });
      return h("div", { class: "airow" }, [
        h("div", { class: "rowhead" }, [h("b", { text: r.name, translate: "no" }), pill(ok ? "ok" : "", ok || (dated && r.none) ? "Read " + r.read : "Not read yet")]),
        ok ? h("div", { class: "figs" }, r.figs.map(function (f) { return h("div", null, [h("span", { text: f[0] }), h("strong", { text: nfmt(f[1]) })]); })) : null,
        h("p", { class: "sub", text: ok ? r.range + (r.note ? ". " + r.note : "") : dated && r.none ? r.range + ". " + r.none : r.why || "The numbers show here after the next read." }),
        ok && r.top ? h("p", { class: "sub", text: (r.topName || "Top pages") + ": " + r.top }) : null
      ]);
    })));
  }
  /* ---------- Usage · how much of the week each AI account has used (Dec 28 2026, /api/hq?op=usage) ----------
     Every number was typed in or read by a room. It always shows the time it was read, so an old one never looks live. */
  var usageJ = null, usageOpen = "", usageSkew = 0, usageTimer = 0, usageSaves = 0;
  var USTATE = { ok: ["ok", "Room left"], ready: ["warn", "Getting close"], "switch": ["bad", "Hand off now"], reset: ["", "New week, needs a number"], none: ["", "Not read yet"] };
  var USRC = { hand: "typed in here", room: "saved by a work room", auto: "read by itself" };
  function span(ms) {
    var m = Math.max(0, Math.floor(ms / 60000)), hr = Math.floor(m / 60), d = Math.floor(hr / 24), n = function (x, w) { return x + " " + w + (x === 1 ? "" : "s"); };
    return m < 1 ? "less than a minute" : m < 60 ? n(m, "minute") : hr < 24 ? n(hr, "hour") + (m % 60 && hr < 6 ? " " + n(m % 60, "minute") : "") : n(d, "day") + (hr % 24 ? " " + n(hr % 24, "hour") : "");
  }
  function uday(ms) { return new Date(ms).toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }); }
  function unow() { return Date.now() + usageSkew; }
  function usageLine(a) { return a.name + ": " + (a.week === null ? "not read yet" : a.state === "reset" ? "new week, needs a number" : a.week + "%, read " + span(unow() - a.read) + " ago"); }
  function usageAdvice(j) {
    if (!j.readable) return "The saved numbers did not load. What you see may be old. Trying again in a minute.";
    var over = j.accounts.filter(function (a) { return a.state === "switch"; }), other = j.accounts.filter(function (a) { return a.state !== "switch"; })[0], near = j.accounts.filter(function (a) { return a.state === "ready"; })[0];
    if (over.length > 1) return "Both accounts are at " + j.limits["switch"] + "% or more. The first one to reset is " + over.slice().sort(function (a, b) { return (a.resets || Infinity) - (b.resets || Infinity); })[0].name + ".";
    if (over.length) return over[0].name + " is at " + over[0].week + "%. Hand the work to " + other.name + " now.";
    if (near) return near.name + " is at " + near.week + "%. Get the handoff ready. Switch at " + j.limits["switch"] + "%.";
    return "Get the handoff ready at " + j.limits.ready + "%. Switch accounts at " + j.limits["switch"] + "%.";
  }
  function localInput(ms) { var d = new Date(ms), p = function (n) { return (n < 10 ? "0" : "") + n; }; return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "T" + p(d.getHours()) + ":" + p(d.getMinutes()); }
  function usageForm(a, j) {
    var f = function (id, label, attrs, hint) { return h("div", { class: "field" }, [h("label", { "for": id, text: label }), h("input", Object.assign({ id: id }, attrs)), hint ? h("p", { class: "sub", text: hint }) : null]); };
    var num = { type: "number", inputmode: "numeric", min: "0", max: "100", step: "1", autocomplete: "off" }, k = "us-" + a.id;
    var err = h("p", { class: "us-err", role: "alert", id: k + "-err" }), go = h("button", { type: "submit", class: "btn btn-pri", text: "Save the number" });
    var form = h("form", { class: "us-form", novalidate: "novalidate" }, [
      f(k + "-week", "Weekly percent used", num, j.where), f(k + "-model", j.modelName + " percent used (if shown)", num),
      f(k + "-resets", "Resets on (if shown)", Object.assign({ type: "datetime-local" }, a.resets ? { value: localInput(a.resets) } : {}), "It resets on " + a.day + "s. Use the day and time on the Usage screen."),
      err, h("div", { class: "us-btns" }, [go, h("button", { type: "button", class: "btn", text: "Cancel", onclick: function () { usageOpen = ""; drawUsage(); var b = $("us-open-" + a.id); if (b) b.focus(); } })])]);
    form.addEventListener("submit", function (e) {
      e.preventDefault(); if (go.disabled) return;
      var val = function (x) { return $(k + "-" + x).value.trim(); }, bad = function (x, t) { err.textContent = t; $(k + "-" + x).focus(); }, inRange = function (x) { return /^\d{1,3}(\.\d+)?$/.test(x) && +x <= 100; };
      err.textContent = "";
      if (!inRange(val("week"))) return bad("week", "Type the weekly percent, from 0 to 100.");
      if ((val("model") || $(k + "-model").validity.badInput) && !inRange(val("model"))) return bad("model", "Type a percent from 0 to 100, or leave it empty.");
      var body = { account: a.id, week: +val("week") }, r = val("resets"), t = r ? new Date(r).getTime() : 0;
      if (val("model")) body.model = +val("model");
      if (r || !$(k + "-resets").validity.valid) { if (!(t > unow() && t <= unow() + 7 * 864e5 + 36e5)) return bad("resets", "The reset has to be within the next 7 days."); body.resets = new Date(t).toISOString(); }
      go.disabled = true; go.textContent = "Saving…";
      api("usage", body).then(function (x) {
        if (x.status === 401) return lockNow();
        if (!CFG) return;
        if (!x.j.ok) { go.disabled = false; go.textContent = "Save the number"; err.textContent = x.status === 400 ? "That number was not accepted. Check each box." : "It did not save. Try again in a minute."; return; }
        usageSaves++; usageOpen = ""; gotUsage(x.j); toast(x.j.stored ? "Saved" : "Kept for now, but the private store is not connected"); var b = $("us-open-" + a.id); if (b) b.focus();
      }).catch(function () { go.disabled = false; go.textContent = "Save the number"; err.textContent = "No connection. Try again."; });
    });
    return form;
  }
  function usageCard(a, j) {
    var s = a.old && a.state !== "switch" ? ["warn", "Old number"] : USTATE[a.state] || USTATE.none, has = a.week !== null, live = has && a.state !== "reset", now = unow();
    return h("article", { class: "card us-card", id: "us-" + a.id }, [
      h("div", { class: "rowhead" }, [h("h3", { text: a.name + " · " + a.where }), pill(s[0], s[1])]),
      h("p", { class: "num" }, [live ? a.week + "%" : "—", h("small", { text: live ? " of the week used" : "" })]),
      live ? h("div", { class: "bar us-bar " + s[0], role: "img", "aria-label": a.week + " percent used. Switch at " + j.limits["switch"] + " percent." }, [h("i", { style: "width:" + a.week + "%" }), h("u", { style: "left:" + j.limits["switch"] + "%" })]) : null,
      live && a.model !== null ? h("p", { class: "sub", text: j.modelName + ": " + (a.model >= 100 ? "all used" : a.model + "% used") }) : null,
      h("p", { class: "sub", text: a.resets ? (live ? "Resets " : "Next reset should be ") + uday(a.resets) + ", in " + span(a.resets - now) : "Resets on " + a.day + "s" }),
      h("p", { class: "sub" + (a.old ? " us-old" : ""), text: !has ? "Nobody has saved a number for this account yet." : a.state === "reset" ? "The last number was " + a.week + "% on " + uday(a.read) + ". That week is over." : "Read " + uday(a.read) + ", " + span(now - a.read) + " ago, " + (USRC[a.src] || "saved") + "." + (a.old ? " It may be higher now." : "") }),
      usageOpen === a.id ? usageForm(a, j) : h("button", { type: "button", class: "btn", id: "us-open-" + a.id, text: "Enter a new number", "aria-label": "Enter a new number for " + a.name, onclick: function () { usageOpen = a.id; drawUsage(); $("us-" + a.id + "-week").focus(); } })
    ]);
  }
  function drawUsage() {
    var j = usageJ, box = $("us-body"); if (!j || !box) return;
    $("us-title").textContent = j.title; $("us-advice").textContent = usageAdvice(j); box.textContent = "";
    box.appendChild(h("div", { class: "grid cols" }, j.accounts.map(function (a) { return usageCard(a, j); })));
    var names = {}; j.accounts.forEach(function (a) { names[a.id] = a.name; });
    if (j.recent.length) box.appendChild(sec("Last readings", [h("div", { class: "vlist" }, j.recent.map(function (r) {
      return h("div", { class: "vrow us-row" }, [h("b", { text: names[r.account] + " · " + r.week + "%" + (r.model !== null ? " · " + j.modelName + " " + r.model + "%" : "") }), h("span", { class: "sub", text: uday(r.read) + ", " + (USRC[r.src] || "saved") })]);
    }))]));
  }
  function gotUsage(j) {
    usageJ = j; usageSkew = j.now - Date.now();
    var t = $("pz-usage-t"), sub = $("pz-usage-sub"), strip = $("pz-usage");
    if (t && sub) { t.textContent = j.title; sub.textContent = j.accounts.map(usageLine).join(" · "); strip.classList.toggle("us-hot", j.accounts.some(function (a) { return a.state === "switch"; })); }
    if (!usageOpen) drawUsage();   /* never redraw under an open form */
  }
  function loadUsage() {
    if (!CFG) return;
    var n = usageSaves;   /* a read that left before a save must not put the older number back */
    api("usage").then(function (x) { if (x.status === 401) return lockNow(); if (!CFG || n !== usageSaves) return; if (x.j.ok) return gotUsage(x.j); throw 0; }).catch(function () {
      var m = "The usage numbers did not load. Trying again in a minute.", s = $("pz-usage-sub"), a = $("us-advice"); if (s && !usageJ) s.textContent = m; if (a) a.textContent = m;
    });
  }
  RENDER.usage = function (v) {
    usageOpen = "";
    v.appendChild(h("div", { class: "wrap" }, [h("section", { class: "sec" }, [h("h2", { id: "us-title", text: "Weekly usage" }), h("p", { class: "us-advice", id: "us-advice", role: "status", text: "Reading the last numbers…" })]), h("div", { class: "us-body", id: "us-body" })]));
    drawUsage();
  };
  RENDER.pulse = function (v) {
    var q = (CFG.quick || []).map(function (x) { return linkRow(x.label, x.sub, x.url); });
    v.appendChild(h("div", { class: "wrap" }, [
      window.AvaRec ? h("section", { class: "sec", id: "pz-rec", "aria-label": "Voice note" }) : null,
      h("section", { class: "sec", "aria-label": "Inbox and drafts" }, [h("button", { type: "button", class: "ibstrip", id: "pz-inbox", onclick: function () { show("inbox"); } }, [
        h("span", null, ["Inbox / Drafts", h("small", { id: "pz-inbox-sub", text: "Checking for new messages…" })]), svg(CHEV)]),
        h("button", { type: "button", class: "ibstrip", id: "pz-usage", onclick: function () { show("usage"); } }, [h("span", null, [h("span", { id: "pz-usage-t", text: "Weekly usage" }), h("small", { id: "pz-usage-sub", text: "Reading the last numbers…" })]), svg(CHEV)])]),
      h("section", { class: "sec", id: "pz-visits-sec" }, [
        h("div", { class: "rowhead" }, [h("h2", { text: "Live visitor & room opens" }), h("span", { class: "pill", id: "pz-vlive" }, [h("i"), "Checking"])]),
        h("div", { class: "stats", id: "pz-vstats" }),
        h("h3", { class: "subhead", text: "AI Referrals & Phone Taps" }),
        h("div", { class: "stats", id: "pz-vai" }),
        h("h3", { class: "subhead", text: "Buttons Seen & Tapped" }),
        h("div", { class: "stats", id: "pz-vcta" }), h("p", { class: "note", id: "pz-vcta-note", hidden: true }),
        h("div", { class: "vlist", id: "pz-visits" }, [h("p", { class: "skel", text: "Reading who is on your pages…" })]),
        h("p", { class: "note", id: "pz-vnote", text: "" })
      ]),
      h("section", { class: "sec", id: "pz-checks-sec" }, [h("h2", { text: "Calls · Live Google checks" }),
        h("div", { class: "vlist", id: "pz-checks" }, [h("p", { class: "skel", text: "Reading the latest checks…" })])]),
      airpodsCard(),
      allLinksCard(),
      h("section", { class: "sec" }, [
        h("div", { class: "rowhead" }, [h("h2", { text: "Live sites" }), h("button", { type: "button", class: "btn btn-sm", id: "pz-refresh", text: "Refresh", onclick: function () { loadPulse(true); } })]),
        h("div", { class: "grid cols3", id: "pz-sites" }, [h("p", { class: "skel", text: "Checking the 3 sites…" })]),
        h("p", { class: "note", id: "pz-at", text: "" })
      ]),
      sec("Today", [h("div", { class: "stats", id: "pz-stats" }), h("p", { class: "note", id: "pz-stats-note", text: "" })]),
      (CFG.aiSearch || []).length ? sec("Google and AI search numbers", [h("div", { class: "grid cols", id: "pz-ai" }, CFG.aiSearch.map(aiCard))]) : null,
      sec("Systems", [h("div", { class: "grid cols", id: "pz-sys" })]),
      sec("Quick links", [h("div", { class: "grid cols3" }, q)])
    ]));
    voice("mount", $("pz-rec"));
  };
  function loadPulse(manual) {
    if (!CFG || !$("pz-sites")) return;
    var rb = $("pz-refresh"); if (manual && rb) rb.textContent = "Checking…";
    api("pulse").then(function (x) {
      if (rb) rb.textContent = "Refresh";
      if (x.status === 401) return lockNow();
      if (!$("pz-sites") || !x.j.ok) return;
      var p = x.j, s = $("pz-sites"); s.textContent = "";
      (p.sites || []).forEach(function (site) {
        var up = site.status >= 200 && site.status < 400, c = site.cert;
        s.appendChild(h("div", { class: "card" }, [
          h("div", { class: "rowhead" }, [h("h3", { text: site.name, translate: "no" }), pill(up ? "ok" : "bad", up ? "HTTP " + site.status : (site.status ? "HTTP " + site.status : "No answer"))]),
          h("p", { class: "sub", text: site.host + (up ? " · " + site.ms + " ms" : "") }),
          c ? pill(c.days < 14 ? "bad" : c.days < 30 ? "warn" : "ok", "Certificate · " + c.days + " days left") : pill("warn", "Certificate · not read"),
          c ? h("p", { class: "sub", text: "Renews on its own before " + c.until }) : null
        ]));
      });
      var d = new Date(p.at);
      $("pz-at").textContent = "Checked " + d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) + ". Refreshes every minute while this tab is open.";
      var c = p.counters || {}, st = $("pz-stats"); st.textContent = "";
      [["Live call taps", c.callsToday, "today, all 3 sites"], ["Callback requests", c.callbacksToday, nfmt(c.callbacks7) + " in 7 days"], ["[WHALE] leads", c.whalesToday, nfmt(c.whales7) + " in 7 days"]].forEach(function (r) {
        st.appendChild(h("div", { class: "card" }, [h("h3", { text: r[0] }), h("div", { class: "num", text: c.configured ? nfmt(r[1]) : "—" }), h("p", { class: "sub", text: c.configured ? r[2] : "today" })]));
      });
      var bk = p.bookings || {};   // counted from the calendar by appointment id, never from page events
      st.appendChild(h("div", { class: "card" }, [h("h3", { text: "Real bookings" }), h("div", { class: "num", text: bk.ok ? nfmt(bk.days7) : "—" }),
        h("p", { class: "sub", text: bk.ok ? "made in 7 days · " + nfmt(bk.upcoming) + " coming up · " + nfmt(bk.testsLeftOut) + " test bookings left out" : bk.configured ? "The calendar did not answer. Trying again in a minute." : "Fills in when the calendar read keys are set in hosting." })]));
      $("pz-stats-note").textContent = c.configured ? "Read live from site analytics." : "These fill when the analytics read keys are set in hosting.";
      var sys = $("pz-sys"); sys.textContent = "";
      var cb = p.callback || {};
      sys.appendChild(h("div", { class: "card" }, [
        h("div", { class: "rowhead" }, [h("h3", { text: "Call Me Back ring" }), pill(cb.live ? "ok" : "bad", cb.live ? "LIVE" : "OFF")]),
        h("p", { class: "sub", text: cb.live ? "Ready to ring a visitor in 5 seconds on all 3 sites." : "The ring endpoint did not answer (HTTP " + (cb.status || 0) + ")." }),
        h("p", { class: "sub", text: "Status read only. This check never rings a phone." })
      ]));
      var n = p.n8n || {};
      sys.appendChild(h("div", { class: "card" }, [
        h("div", { class: "rowhead" }, [h("h3", { text: "n8n run budget" }), pill(n.monthEst > n.budget ? "bad" : n.monthEst > n.budget * 0.85 ? "warn" : "ok", "On pace for " + nfmt(n.monthEst))]),
        h("div", { class: "num", text: nfmt(n.usedEst) }),
        h("p", { class: "sub", text: "of " + nfmt(n.budget) + " runs this month · day " + n.day + " of " + n.daysInMonth }),
        h("div", { class: "bar" }, [h("i", { style: "width:" + Math.max(2, Math.min(100, Math.round(n.usedEst / n.budget * 100))) + "%" })]),
        h("p", { class: "sub", text: "Estimate: about " + nfmt(n.perDay) + " runs a day, from the " + n.asOf + " audit." }),
        n.console ? ext(h("a", { class: "btn btn-sm", href: n.console, text: "Open n8n" })) : null
      ]));
    }).catch(function () { if (rb) rb.textContent = "Refresh"; var s = $("pz-sites"); if (s && !s.querySelector(".card")) { s.textContent = ""; s.appendChild(h("p", { class: "skel", text: "No connection. Tap Refresh." })); } });
  }

  /* ---------- 2 · Inbox / Drafts · v2.2 (Dec 21 2026, /api/hq?op=responder-feed) ----------
     Staged AI replies and Gmail drafts. A customer message leaves only after you tap Approve & Send and the 4-second undo runs
     out; the server then checks the card again before anything goes. Every word on a card was written by someone else, so it
     goes on the page as plain text only (h) and a link only through ibUrl + ext. */
  var inboxTimer = 0, inboxOn = false;
  var CH = { SMS: "SMS", WHATSAPP: "WhatsApp", IG_DM: "IG DM", FB_DM: "FB DM", IG_COMMENT: "IG comment", FB_COMMENT: "FB comment", TIKTOK_DM: "TikTok", GBP: "Google Profile", FORM: "Form", EMAIL: "Gmail", UNKNOWN: "Unknown channel" };
  /* One quiet shape per channel, next to its name, so no channel is told by color alone. */
  var CHD = { SMS: "M4 5h16v11H10l-4 4v-4H4z", WHATSAPP: "M12 3a9 9 0 0 0-7.7 13.6L3 21l4.6-1.2A9 9 0 1 0 12 3zM9 9c0 3.3 2.7 6 6 6", IG_DM: "M4 8a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z",
    FB_DM: "M12 3c-5 0-9 3.6-9 8.2 0 2.5 1.2 4.7 3 6.2V21l3-1.7c1 .2 2 .4 3 .4 5 0 9-3.7 9-8.5S17 3 12 3zM7.5 13l3-3 3 2.5 3-3", IG_COMMENT: "M4 5h16v11H10l-4 4v-4H4zM12 8a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z", FB_COMMENT: "M4 5h16v11H10l-4 4v-4H4zM8 9h8M8 12h5",
    TIKTOK_DM: "M14 4v11a4 4 0 1 1-4-4M14 4c.4 2.8 2.2 4.6 5 5", GBP: "M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11zM12 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4z", FORM: "M6 3h12v18H6zM9 8h6M9 12h6M9 16h3", EMAIL: "M3 6h18v12H3zM3 7l9 7 9-7", UNKNOWN: "M9 9a3 3 0 1 1 4 2.8c-.7.4-1 .9-1 1.7M12 17.5h.01" };
  var GR = { SMS: "sms", IG_DM: "ig", IG_COMMENT: "ig", FB_DM: "fb", FB_COMMENT: "fb", WHATSAPP: "whatsapp", TIKTOK_DM: "tiktok", FORM: "form", EMAIL: "gmail" };
  var IBP = [["all", "All"], ["sms", "SMS"], ["ig", "IG DM"], ["fb", "FB"], ["whatsapp", "WhatsApp"], ["tiktok", "TikTok"], ["form", "Form"], ["gmail", "Gmail"]];
  var BN = { ava: "AI Voice Agency", aic: "AI Chauffeur", ai100x: "AI100X" };
  var KN = { SALES_OR_DEMO_INQUIRY: "Sales or demo inquiry", WARM_PROSPECT_OR_PARTNER: "Warm prospect or partner", OTHER_HUMAN_NOTE: "Personal note" };
  var HOTL = "NEEDS SHANE — HOT MONEY", LOCKL = "STAGE LOCK ON · 0 AUTO-SENDS";
  var SRC = { "live-model": "Live AI draft", rule: "House rule", "stand-in": "Stand-in draft" };
  /* Why a reply did not go, or may only go by hand. The short codes come from the server and the sender. A code that is not here is never
     shown: the line falls back to plain words. Why a message came to you is said by the server (whyText), from the one table in the rules. */
  var NOSEND = { left: "You left this screen. Tap again to send it.", late: "The phone paused. Tap again to send it.", changed: "The card changed. Read it again first.", busy: "Too many taps. Wait a few minutes.", "signed-out": "Your sign-in ended. Tap Lock, then unlock.",
    "no-connection": "The connection dropped. Tap again to send it.", "no-pick-up": "The sender did not pick it up. Tap again to send it.", "sender-offline": "The sender is off. Nothing went out.", "send-failed": "The sender could not send it. Open the thread.", failed: "The sender could not send it. Open the thread.",
    "not-found": "This card is no longer in the list.", "store-busy": "The list was busy. Tap again to send it.", "store-unreadable": "The list did not open. Try again in a minute.", "store-unwritable": "The list did not save. Try again in a minute.",
    comment: "Comments go out by hand. Copy the reply, then open the thread.", "google-profile": "Google messages go out by hand. Copy the reply, then open the thread.", "unknown-channel": "The sender did not name the channel. Open the thread and answer by hand.",
    "no-contact": "There is no contact on this card. Copy the reply and send it by hand.", "no-reply": "There is no draft here. Answer by hand.", words: "Our word check stopped this reply. Fix the words and send it by hand.", "window-closed": "Window closed. Wait for them to write again.",
    paused: "The AI is paused for this person. Answer by hand.", held: "A person has to answer this one.", stop: "They asked us to stop. Do not write to them.", "opted-out": "They opted out before. Do not write to them.", dnd: "They turned messages off. Do not write to them.",
    "not-right": "You marked this one not right. Send your own words by hand.", "sent-by-hand": "You already sent this one by hand.", "test-not-stand-in": "A test card tried to go out. It was stopped.", "stand-in-only": "Only the test sender picked it up. Nothing went out.",
    slow: "Too many taps. Wait a few minutes.", "not-claimed": "The sender did not pick it up in time. Nothing went out.", "test-card": "This is a test card. Nothing went out.", "contact-missing": "The sender did not find this person. Open the thread and answer by hand.",
    "guard-not-set": "The sender is not set up yet. Nothing went out.", "owner-record": "This is your own contact. Nothing went out.", "our-number": "This is one of our own numbers. Nothing went out.", "not-sendable": "This one goes out by hand. Copy the reply, then open the thread.",
    "stop-check-failed": "The opt-out list did not open, so nothing went out. Open the thread.", empty: "There is no draft here. Answer by hand.", "no-email": "There is no email on file. Open the thread.", "no-phone": "There is no phone number on file. Open the thread.", "no-from-number": "The sender has no number to text from. Nothing went out.",
    "check-offline": "The safety check did not answer. Nothing went out.", "crm-said-no": "The message was refused. Open the thread and answer by hand.", reviewed: "You already reviewed this one." };
  var SEND_MS = 4000, TAP_MS = 700, NEVER = /^(stop|opted-out|dnd)$/;
  var ibItems = [], ibBy = {}, ibNode = {}, ibBox = {}, ibAct = {}, ibPin = {}, ibLast = {}, ibBusy = {}, ibPick = "all", ibTicker = 0, ibSeq = 0, ibSeen = 0, ibLooks = [], ibMeterWas = "";
  /* One Inbox poll for the whole app (BOX-008): every 30 seconds on every tab, Pulse included, so the badge and the Pulse line
     stay fresh. It stops while the page is hidden and starts again when you come back. startInbox always clears the old
     timer first, so there is never more than one. Hiding the page or locking the app also stops every running send countdown. */
  function stopInbox() {
    clearInterval(inboxTimer); inboxTimer = 0; ibLooks.forEach(clearTimeout); ibLooks = []; ibHoldAll();
    if (!inboxOn) { ibItems = []; ibBy = {}; ibNode = {}; ibBox = {}; ibAct = {}; ibPin = {}; ibLast = {}; ibBusy = {}; ibPick = "all"; ibMeterWas = ""; }
  }
  function startInbox() { stopInbox(); if (!inboxOn || document.hidden) return; loadInbox(); inboxTimer = setInterval(loadInbox, 30000); }
  document.addEventListener("visibilitychange", startInbox);
  document.addEventListener("visibilitychange", function () { if (!document.hidden && inboxOn) guard(); });
  window.addEventListener("pagehide", ibHoldAll);
  /* Leaving the Inbox tab stops a running countdown, and a card sent on this visit goes to Reviewed the next time you open it. */
  new MutationObserver(function () { if ($("v-inbox").hidden) { ibHoldAll(); ibPin = {}; } }).observe($("v-inbox"), { attributes: true, attributeFilter: ["hidden"] });
  function pauseClock(ms) { return new Date(ms).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" }); }
  function inboxCount(c) {
    var n = (c.needs || 0) + (c.staged || 0) + (c.gmail || 0), b = $("tab-inbox-n"), s = $("pz-inbox-sub");
    if (b) { b.hidden = !n; b.textContent = n > 99 ? "99+" : String(n); b.setAttribute("aria-label", n + " waiting"); }
    if (s) s.textContent = n ? (c.hot ? c.hot + " hot money · " : "") + (c.needs || 0) + " need you · " + (c.staged || 0) + " staged replies · " + (c.gmail || 0) + " Gmail drafts" : "All clear. New messages show here.";
  }

  /* ---- small words and clocks ---- */
  function ibUrl(u) { try { var x = new URL(String(u || "")); return x.protocol === "https:" ? x.href : ""; } catch (e) { return ""; } }
  function ibMs(v) { return typeof v === "number" ? v : Date.parse(v || "") || 0; }
  function ibDay(ms) { return new Date(ms).setHours(0, 0, 0, 0); }
  function ibWhen(ms) {
    var d = new Date(ms), t = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }), n = Math.round((ibDay(Date.now()) - ibDay(ms)) / 864e5);
    return n < 1 ? t : n === 1 ? "Yesterday " + t : d.toLocaleDateString([], { month: "short", day: "numeric" }) + ", " + t;
  }
  function ibNo(c, other) { c = String(c == null ? "" : c).trim().replace(/^crm-said-no-.*/, "crm-said-no"); return Object.prototype.hasOwnProperty.call(NOSEND, c) ? NOSEND[c] : other; }
  /* Words from the server. Anything that still looks like a code ("whale", "topic:setup", "some_code") counts as no words at all. */
  function ibSaid(t) { t = String(t == null ? "" : t).trim(); return / /.test(t) && !/_|[a-z]:[a-z]/i.test(t) ? t : ""; }
  function ibLow(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
  function ibShut(x) { var c = ibMs(x.closesAt); return c > 0 && c <= Date.now(); }
  function ibWindow(x) {
    var c = ibMs(x.closesAt); if (!c) return "";
    var m = Math.floor((c - Date.now()) / 60000);
    return ibShut(x) ? "Window closed. Wait for them to write again." : "Reply window closes in " + (m >= 2880 ? Math.floor(m / 1440) + " days" : m >= 60 ? Math.floor(m / 60) + "h " + (m % 60) + "m" : Math.max(1, m) + "m");
  }
  function ibSay(t) { var s = $("ib-say"); if (s) s.textContent = t; }

  /* ---- Approve & Send ----
     ibAct holds what this phone did with a card: count (the 4 seconds), post (asked the server), wait (server said yes), unsure, fail.
     One tap starts one countdown, one countdown makes one server call. The server's own word about a card always wins. */
  function ibCan(x) { return !!x && x.sendable === true && !x.reviewed && !!x.reply && x.kind !== "gmail-draft" && !ibShut(x) && !ibNever(x); }
  function ibState(x) {
    var a = ibAct[x.id], p = x.approval || {};
    if (p.state === "sent" || x.sent) return { s: "sent", at: ibMs(p.sentAt) || ibMs(p.at), test: x.test || p.standin };
    if (a && (a.s === "count" || a.s === "post")) return a;
    if (x.verdict === "clean" && (p.state === "unsure" || p.state === "failed")) return null;   /* you sent it yourself: that settles it */
    if (p.state === "unsure") return { s: "unsure" };
    if (!x.sendable && (p.state === "approved" || p.state === "claimed")) return a && a.s === "wait" ? a : { s: "wait" };
    if (p.state === "failed") return { s: "fail", why: p.reason || "failed" };
    return a || (x.lastReason && x.sendable ? { s: "fail", why: x.lastReason } : null);
  }
  /* A try that did not go out, on a card that may still be sent: you can tap again, or say you sent it yourself. */
  function ibLost(x) { return (ibState(x) || {}).s === "fail" && ibCan(x); }
  /* They said no: stop, opted out, or messages turned off. Such a card never gets a button that leads to writing them. */
  function ibNever(x) { var a = ibState(x) || {}; return x.route === "stop" || x.route === "suppressed" || NEVER.test(x.whyNot) || (a.s === "fail" && NEVER.test(a.why)); }
  function ibQuiet(x) { return !x.hot && !x.needs && !x.reply && (x.route === "stop" || x.route === "suppressed"); }
  function ibEnd(id, why) { ibAct[id] = { s: "fail", why: why, at: Date.now() }; ibDraw(id); }
  function ibHoldAll() { Object.keys(ibAct).forEach(function (id) { if (ibAct[id].s === "count") ibEnd(id, "left"); }); }
  function ibTap(id) {
    var now = Date.now(), quick = now - (ibLast[id] || 0) < TAP_MS, x = ibBy[id], a = x && ibState(x);
    ibLast[id] = now;
    if (!x || quick) return;                                   /* the second half of a double tap, on Send or on Undo, does nothing */
    if (a && a.s === "count") { delete ibAct[id]; ibDraw(id); ibRender(); toast("Stopped. Nothing was sent."); return; }
    if ((a && a.s !== "fail") || !ibCan(x)) return;
    ibAct[id] = { s: "count", at: now, reply: x.reply }; ibPin[id] = ibGroup(x); ibDraw(id); ibRender(); ibSay("Sending in 4 seconds. Press again to undo.");
    if (!ibTicker) ibTicker = setInterval(ibTick, 200);
  }
  function ibTick() {
    var now = Date.now(), live = 0;
    Object.keys(ibAct).forEach(function (id) {
      var a = ibAct[id]; if (a.s !== "count") return;
      var left = a.at + SEND_MS - now;
      if (left < -1500) ibEnd(id, "late");                     /* the phone slept through it: a late timer never sends */
      else if (left <= 0) ibFire(id);
      else { live++; ibDraw(id); }
    });
    if (!live) { clearInterval(ibTicker); ibTicker = 0; }
  }
  function ibFire(id) {
    if (document.hidden || $("v-inbox").hidden || !inboxOn || !ibBox[id] || !ibBox[id].el.isConnected) return ibEnd(id, "left");   /* no Undo on the screen, no send */
    if (!ibCan(ibBy[id])) return ibEnd(id, "changed");
    var mine = ibAct[id] = { s: "post", at: Date.now() }; ibDraw(id);
    function put(s, why) { if (ibAct[id] !== mine) return; mine = ibAct[id] = { s: s, why: why, at: Date.now() }; ibDraw(id); if (s !== "fail") ibLook(); else if (ibBy[id]) ibRender(); }
    var slow = setTimeout(function () { put("unsure"); }, 25000);
    api("responder-approve", { id: id }).then(function (r) {
      clearTimeout(slow);
      var j = r.j, why = String(j.reason || "");
      if (j.ok || /^(approved|sending|sent|unsure)$/.test(why)) put("wait", why === "unsure" && j.state === "approved" ? "hold" : "");   /* it is already on its way: the next read says how it ended */
      else if (r.status === 401) put("fail", "signed-out");
      else if (r.status === 429) put("fail", "busy");
      else if (why) put("fail", why);
      else put(r.status >= 500 ? "unsure" : "fail", "changed");
    }, function () { clearTimeout(slow); put("unsure"); });
  }
  /* After a yes, three quick reads so "Sent" shows without waiting for the 30-second poll. They stop as soon as nothing is on its way. */
  function ibLook() {
    ibLooks.forEach(clearTimeout);
    ibLooks = [2500, 7000, 16000].map(function (ms) { return setTimeout(function () {
      if (inboxOn && !document.hidden && Object.keys(ibAct).some(function (id) { return ibAct[id].s === "wait" || ibAct[id].s === "unsure"; })) loadInbox();
    }, ms); });
  }
  /* A new feed came in: keep each running countdown only when its card is still there, still the same words and still sendable. */
  function ibSettle() {
    var now = Date.now();
    Object.keys(ibAct).forEach(function (id) {
      var a = ibAct[id], x = ibBy[id], p = x && x.approval && x.approval.state;
      if (!x) { delete ibAct[id]; delete ibPin[id]; if (a.s === "count") toast("Stopped. That card is gone."); return; }
      if (a.s === "post") return;
      if (a.s === "fail" && NEVER.test(a.why) && x.sendable) { delete ibAct[id]; return; }   /* the server says this person may be written again */
      if (p) { if (a.s !== "wait" || (p !== "approved" && p !== "claimed")) delete ibAct[id]; return; }
      if (a.s === "count" && (!ibCan(x) || x.reply !== a.reply)) ibEnd(id, x.whyNot && x.reply === a.reply ? x.whyNot : "changed");
      else if (a.s === "wait" && now - a.at > 20000) { if (ibCan(x)) ibEnd(id, "no-pick-up"); else ibAct[id] = { s: "unsure", at: now }; }
      else if (a.s === "unsure" && now - a.at > 15000 && ibCan(x)) ibEnd(id, "no-connection");
    });
  }
  /* The send button and the line under it. Both stay the same two elements for the life of the card, so a countdown, a tap in
     progress and the keyboard focus all survive a redraw. The button keeps its place and height; words that come and go sit below. */
  function ibSendBox(id) {
    if (ibBox[id]) return ibBox[id];
    var t = h("span"), u = h("u"), bar = h("i"), btn = h("button", { type: "button", class: "btn btn-pri ibgo", "data-act": "go", onclick: function () { ibTap(id); } }, [t, u, bar]), line = h("p", { class: "ibline" });
    return (ibBox[id] = { el: h("div", { class: "ibsend" }, [btn, line]), btn: btn, t: t, u: u, bar: bar, line: line, was: "" });
  }
  function ibDraw(id) {
    var x = ibBy[id], b = ibBox[id]; if (!x || !b) return;
    var a = ibState(x), s = a ? a.s : "", busy = s === "post" || s === "wait", can = ibCan(x), show = s === "count" || busy || (can && s !== "sent" && s !== "unsure"), kind = "", t = "", line = "";
    if (s === "count") { var sec4, left = Math.max(0, a.at + SEND_MS - Date.now()); sec4 = Math.max(1, Math.ceil(left / 1000)); t = "Sending in " + sec4 + "… "; line = "Sending a " + (x.test ? "test" : "real") + " message in " + sec4 + ". Tap Undo to stop."; b.bar.style.transform = "scaleX(" + (left / SEND_MS).toFixed(3) + ")"; }
    else if (busy) { t = "Sending…"; if (a.why === "hold") { kind = "warn"; line = "It may still go out. Do not send it by hand yet."; } }
    else t = "Approve & Send" + (x.test ? " (test, goes nowhere)" : "");
    if (s === "sent") { kind = "ok"; line = "Sent" + (a.at ? " " + ibWhen(a.at) : "") + (a.test ? " (test, went nowhere)" : ""); }
    else if (s === "unsure") { kind = "warn"; line = "Not sure it went. Check the thread first."; }
    else if (s === "fail") { kind = "bad"; line = "Not sent: " + ibLow(ibNo(a.why || "changed", NOSEND.failed)); }
    else if (!show && !x.reviewed && x.kind !== "gmail-draft" && x.channel !== "UNKNOWN" && !ibShut(x)) line = ibNo(x.verdict === "clean" ? "sent-by-hand" : x.whyNot, NOSEND["not-sendable"]);
    var now = [show, s, t, line].join("|"); if (now === b.was) return;
    if (b.was && line && (s === "sent" || s === "unsure" || s === "fail")) ibSay(line);
    b.was = now; b.btn.hidden = !show; b.btn.className = "btn btn-pri ibgo" + (s === "count" ? " count" : busy ? " busy" : "");
    if (busy) b.btn.setAttribute("aria-disabled", "true"); else b.btn.removeAttribute("aria-disabled");
    if (b.t.textContent !== t) b.t.textContent = t;
    b.u.textContent = s === "count" ? "Undo" : "";
    b.line.className = "ibline " + kind; b.line.textContent = line; b.line.hidden = !line; b.el.hidden = !show && !line;
  }

  /* ---- one card ---- */
  function ibMark(x, action, say) {
    var a = ibState(x);
    if (a && (a.s === "post" || (a.s === "wait" && action !== "not-right"))) { toast("It is already on its way."); return; }
    if (ibBusy[x.id]) return;
    delete ibAct[x.id]; ibDraw(x.id); ibBusy[x.id] = 1;
    api("responder-review", { id: x.id, action: action }).then(function (r) { delete ibBusy[x.id]; if (r.j.ok) { delete ibPin[x.id]; toast(say); loadInbox(); } else toast("That did not save. Try again."); },
      function () { delete ibBusy[x.id]; toast("No connection. Try again."); });
  }
  function ibCard(x) {
    var gm = x.kind === "gmail-draft", ch = Object.prototype.hasOwnProperty.call(CH, x.channel) ? x.channel : "UNKNOWN", brand = BN[x.brand] || BN.ava, st = ibState(x) || {}, url = ibUrl(x.url), c = x.call, kids = [], chips = [];
    if (x.hot) kids.push(h("p", { class: "ibhot", text: HOTL }));
    kids.push(h("div", { class: "ibtop" }, [h("span", { class: "ibch" }, [svg(CHD[ch], 18), CH[ch]]), x.test ? h("span", { class: "ibtest", text: "TEST" }) : null, h("span", { class: "ibwhen", text: ibWhen(x.at) })]),
      h("h3", { text: x.name || brand, translate: "no" }),
      h("p", { class: "sub", text: (x.name ? brand + " · " : "") + (gm ? KN[x.route] || "Email" : ibSaid(x.whyText) || "Asked a question") + (x.verdict === "not-right" ? " · You marked it not right" : x.verdict && !x.sent ? " · You sent it" : "") }));
    /* The 24-hour AI pause shows only while it runs. After its end time the chip is gone on the next read. */
    if (x.pausedUntil > Date.now()) chips.push(pill("warn", "AI paused until " + pauseClock(x.pausedUntil)));
    if (x.chip) chips.push(h("span", { class: "ibchip", text: "Tapped on the site: " + String(x.chip).replace(/[-_:]+/g, " ") }));
    if (chips.length) kids.push(h("div", { class: "ibchips" }, chips));
    if (ch === "UNKNOWN") kids.push(h("p", { class: "sub", text: "The sender did not name the channel. " + (url ? "Open the thread and answer by hand." : "Answer by hand.") }));
    if (x.inbound) kids.push(h("p", { class: "lbl", text: "They wrote" + (x.parts > 1 ? " · " + x.parts + " messages" : "") }), h("p", { class: "ibtext", text: x.inbound }));
    if (c && (c.asked || c.happened || c.booking || c.booking_status)) kids.push(h("details", { class: "ibcall" }, [h("summary", { "data-act": "call", text: "From the last call" }),
      h("div", null, [["Asked", c.asked], ["What happened", c.happened], ["Booking", String(c.booking || c.booking_status || "").replace(/_/g, " ").replace(/^[a-z]/, function (l) { return l.toUpperCase(); })], ["When", ibMs(c.at) ? ibWhen(ibMs(c.at)) : ""]].map(function (r) { return r[1] ? h("p", { class: "kv" }, [h("b", { text: r[0] }), String(r[1])]) : null; }))]));
    if (x.reply) kids.push(h("p", { class: "lbl", text: gm ? "Draft in Gmail" : "Drafted reply" }), h("p", { class: "ibtext ibreply", text: x.reply }),
      h("p", { class: "sub", text: [SRC[x.source], x.guard ? "Guardrail 0/0 pass" : ibSaid(x.tripText) || "Guardrail fixed a word."].filter(Boolean).join(" · ") }));
    else if (x.owner && !/\nWhy: /.test(x.owner)) kids.push(h("p", { class: "ibtext ibreply", text: x.owner }));   /* the rules' own alert ends in "Why:" and codes, and this card already says it */
    if (x.closesAt && st.s !== "sent") kids.push(h("p", { class: "ibwin" }));
    /* One big button a card. Red means it can go out: Approve & Send, or the draft in Gmail. A card you answer by hand gets a big
       plain button instead (Copy Reply, or the thread), so red never means "copy". The rest stay quiet. */
    var never = ibNever(x), copy = x.reply && !never ? copyBtn("Copy Reply", x.reply) : null, open = url ? ext(h("a", { class: "btn", href: url, "data-act": "open", text: gm ? "Open Gmail Draft" : "Open Thread" })) : null, two = [], quiet = [], lead = null;
    if (copy) copy.setAttribute("data-act", "copy");
    if (!x.reviewed && !ibCan(x) && !never && st.s !== "sent") { lead = (gm || st.s === "unsure" || !copy) && open ? open : copy; if (lead) lead.classList.add(gm ? "btn-pri" : "iblead"); }
    if (gm && !x.reviewed) two.push(h("button", { type: "button", class: "btn", "data-act": "byhand", text: "Sent as drafted", onclick: function () { ibMark(x, "sent-by-hand", "Marked sent"); } }));
    [copy, open].forEach(function (b) { if (b && b !== lead && !(st.s === "sent" && b === copy)) two.push(b); });
    /* A reply you copy and send yourself (a comment, a card with no contact, a send that was refused) counts like any other clean one. */
    if (copy && !gm && !x.reviewed && (!ibCan(x) || ibLost(x)) && !/^(count|post|wait|sent)$/.test(st.s)) two.push(h("button", { type: "button", class: "btn", "data-act": "byhand", text: "Sent by hand", onclick: function () { ibMark(x, "sent-by-hand", "Marked sent"); } }));
    /* "Not right" stays on every reply card, a sent one too: it starts that channel's meter over and takes back a yes nobody picked up. */
    if (x.reply && x.verdict !== "not-right") quiet.push(h("button", { type: "button", class: "btn ibq", "data-act": "wrong", text: "Not right", onclick: function () { ibMark(x, "not-right", "Marked not right"); } }));
    if (st.s !== "sent") quiet.push(h("button", { type: "button", class: "btn ibq", "data-act": "review", text: x.reviewed ? "Mark not reviewed" : "Mark reviewed", onclick: function () { ibMark(x, x.reviewed ? "unreviewed" : "reviewed", x.reviewed ? "Back in the list" : "Reviewed"); } }));
    if (!gm) kids.push(ibSendBox(x.id).el);
    kids.push(lead ? h("div", { class: "ibrow" }, [lead]) : null, two.length ? h("div", { class: "ibrow" }, two) : null, quiet.length ? h("div", { class: "ibrow" }, quiet) : null);
    return h("article", { class: "ibcard" + (x.hot ? " hot" : "") + (x.needs && !gm ? " needs" : "") + (x.reviewed && !ibPin[x.id] ? " rev" : ""), "data-id": x.id, "aria-label": CH[ch] + ", " + (x.name || brand) }, kids);
  }

  /* ---- the list: a poll changes only what changed, so an open box, the focus, the scroll and a countdown stay as they are ---- */
  function ibGroup(x) { return x.hot ? "hot" : x.kind === "gmail-draft" ? "gmail" : x.needs ? "needs" : ibQuiet(x) ? "quiet" : "staged"; }
  function ibEl(x) {
    var st = ibState(x) || {}, sig = JSON.stringify([x, ibCan(x), x.pausedUntil > Date.now(), ibDay(Date.now()), st.s === "sent" || st.s === "unsure" ? st.s : "", ibLost(x), ibNever(x), ibPin[x.id] || ""]), old = ibNode[x.id];
    if (!old || old.sig !== sig) {
      var el = ibCard(x), was = old && old.el.querySelector("details");
      if (was && was.open && el.querySelector("details")) el.querySelector("details").open = true;
      old = ibNode[x.id] = { el: el, sig: sig };
    }
    var w = old.el.querySelector(".ibwin"), left = ibMs(x.closesAt) - Date.now();
    if (w) { var tx = ibWindow(x); if (w.textContent !== tx) w.textContent = tx; w.className = "ibwin" + (left <= 0 ? " shut" : left < 72e5 ? " soon" : ""); }
    ibDraw(x.id);
    return old.el;
  }
  function ibSync(box, want) {   /* put these children in this order and move only what is out of place */
    Array.prototype.slice.call(box.children).forEach(function (k) { if (want.indexOf(k) < 0) box.removeChild(k); });
    want.forEach(function (k, i) { if (box.children[i] !== k) box.insertBefore(k, box.children[i] || null); });
  }
  function ibRender(jump) {
    var box = $("ib-cols"), v = $("v-inbox"); if (!box) return;
    var n = { all: 0 }, cols = { hot: [], needs: [], staged: [], gmail: [], quiet: [] }, rev = [], hidHot = 0;
    var f = document.activeElement, fc = f && f.closest && f.closest(".ibcard"), top = v.getBoundingClientRect().top, seen = [];
    /* What must not move when new cards come in: first the card that is counting down (its Undo sits under your thumb), then the one
       with the focus, then the first one on screen. At the very top of the list only the first two hold, so new cards can show. */
    if (!jump) Array.prototype.forEach.call(box.querySelectorAll(".ibcard"), function (e) {
      var r = e.getBoundingClientRect(), id = e.getAttribute("data-id"), k = ibAct[id] && ibAct[id].s === "count" ? 0 : e === fc ? 1 : 2;
      if (r.bottom > top && r.top < top + v.clientHeight && (k < 2 || v.scrollTop > 0)) seen.push([id, r.top, k]);
    });
    seen.sort(function (a, b) { return a[2] - b[2]; });
    ibItems.forEach(function (x) {
      var g = GR[x.channel] || "other", on = ibPick === "all" || ibPick === g;
      if (!x.reviewed && !ibQuiet(x)) { n.all++; n[g] = (n[g] || 0) + 1; if (x.hot && !on) hidHot++; }
      if (on) (x.reviewed && !ibPin[x.id] ? rev : cols[ibPin[x.id] || ibGroup(x)]).push(ibEl(x));
    });
    IBP.forEach(function (p) { var b = $("ib-p-" + p[0]), k = n[p[0]] || 0; b.lastChild.textContent = String(k); b.className = "ibpill" + (k ? "" : " none"); b.setAttribute("aria-pressed", String(ibPick === p[0])); b.setAttribute("aria-label", p[1] + ", " + k + " waiting"); });
    var hint = $("ib-hint"); hint.hidden = !hidHot; hint.textContent = hidHot + " hot money on another channel. Show all";
    /* A filter that takes a counting card off the screen takes its Undo away too, so the send stops. */
    Object.keys(ibAct).forEach(function (id) { if (ibAct[id].s === "count" && ibBy[id] && ibPick !== "all" && ibPick !== (GR[ibBy[id].channel] || "other")) { ibEnd(id, "left"); toast("Stopped. Nothing was sent."); } });
    var secs = [], any = 0;
    [["hot", "Hot money"], ["needs", "Needs Shane", "No VIP messages waiting."], ["staged", "Staged replies", "No staged replies waiting."], ["gmail", "Gmail drafts", "No Gmail drafts waiting."], ["quiet", "Asked us to stop"]].forEach(function (g) {
      var k = "sec:" + g[0], c = ibNode[k], list = cols[g[0]];
      if (!c) { c = ibNode[k] = { n: h("span", { class: "pill" }), list: h("div", { class: "iblist" }), none: h("p", { class: "skel", text: g[2] || "" }) }; c.el = h("section", { class: "ibcol ibg-" + g[0], "aria-label": g[1] }, [h("div", { class: "rowhead" }, [h("h3", { text: g[1] }), c.n]), c.list]); }
      any += list.length; c.n.textContent = String(list.length); ibSync(c.list, list.length ? list : [c.none]);
      if (list.length || (g[2] && ibPick === "all")) secs.push(c.el);
    });
    if (!any && ibPick !== "all") { var no = ibNode["sec:no"] || (ibNode["sec:no"] = { el: h("p", { class: "skel" }) }); no.el.textContent = "Nothing waiting on " + IBP.filter(function (p) { return p[0] === ibPick; })[0][1] + "."; secs.push(no.el); }
    ibSync(box, secs);
    var rb = $("ib-rev"); rb.hidden = !rev.length; rb.firstChild.textContent = "Reviewed (" + rev.length + ")"; ibSync(rb.lastChild, rev);
    for (var i = 0; i < seen.length; i++) { var k = ibNode[seen[i][0]]; if (k && k.el.isConnected && !k.el.closest("#ib-rev")) { v.scrollTop += k.el.getBoundingClientRect().top - seen[i][1]; break; } }
    if (fc && document.activeElement !== f) { var to = ibNode[fc.getAttribute("data-id")], q = to && (f.isConnected ? f : to.el.querySelector('[data-act="' + f.getAttribute("data-act") + '"]')); if (q) q.focus({ preventScroll: true }); }
  }
  /* Stage-B Graduation Meter: ten clean approvals in a row on a channel. It only counts. The lock stays on until the owner's own yes. */
  function ibMeter(m) {
    var box = $("ib-meter"), was = JSON.stringify(m || 0); if (!box || was === ibMeterWas) return;
    ibMeterWas = was; box.hidden = !m; if (!m) return;
    var list = box.querySelector(".ibmeters"); list.textContent = "";
    IBP.slice(1).forEach(function (p) {
      var r = m[p[0]] || {}, n = Math.max(0, Math.min(10, Number(r.n) || 0)), t = p[1] + " " + n + "/10 clean approvals", ready = !!r.ready && n >= 10, ticks = [], i;
      for (i = 0; i < 10; i++) ticks.push(h("i", { class: i < n ? "on" : "" }));
      list.appendChild(h("div", { class: "ibm" + (ready ? " ready" : ""), role: "meter", "aria-label": p[1] + " clean approvals", "aria-valuemin": "0", "aria-valuemax": "10", "aria-valuenow": String(n), "aria-valuetext": t + (ready ? ". Ready for your Stage-B yes" : "") }, [h("p", { text: t }), h("span", { class: "ibticks" }, ticks), ready ? h("p", { class: "ibready", text: "Ready for your Stage-B yes" }) : null]));
    });
  }
  function loadInbox() {
    if (!CFG) return;
    var turn = ++ibSeq;
    api("responder-feed").then(function (x) {
      if (x.status === 401) return;
      if (!x.j.ok || !inboxOn || turn < ibSeen) return;        /* a slow older answer never paints over a newer one */
      ibSeen = turn;
      var j = x.j; ibItems = (j.items || []).filter(function (i) { return i && i.id; }); ibBy = {}; ibItems.forEach(function (i) { ibBy[i.id] = i; });
      Object.keys(ibNode).forEach(function (id) { if (!ibBy[id] && id.slice(0, 4) !== "sec:") { delete ibNode[id]; delete ibBox[id]; } });
      inboxCount(j.counts || {}); ibSettle();
      if (!$("ib-cols")) return;
      var mt = j.lock === false ? j.mode || "Stage lock is off" : LOCKL, md = $("ib-mode");
      if (md.lastChild.textContent !== mt) { md.lastChild.textContent = mt; md.className = "pill " + (j.lock === false ? "warn" : "ok"); }
      ibRender(); ibMeter(j.meter);
      $("ib-note").textContent = (j.stored ? "Last 50 cards. " : "Saved store not connected, so this shows recent cards only. ") + "Nothing goes out until you tap. Checked " + new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) + ".";
    }).catch(function () { var n = $("ib-note"); if (n) n.textContent = "No connection. It tries again in 30 seconds."; });
  }
  RENDER.inbox = function (v) {
    function pick(k) { ibPick = k; ibRender(true); }
    v.appendChild(h("div", { class: "wrap" }, [
      h("section", { class: "sec" }, [
        h("div", { class: "ibhead" }, [h("h2", { text: "Inbox / Drafts" }), h("span", { class: "pill ok", id: "ib-mode" }, [h("i"), h("span", { text: LOCKL })])]),
        h("p", { class: "ibwarn", id: "ib-warn", text: "Approve & Send sends a real message to a real person. Nothing sends by itself." }),
        h("p", { class: "note", text: "Read the draft first. After you tap, you get 4 seconds to undo." }),
        h("div", { class: "ibpills", role: "group", "aria-label": "Show one channel" }, IBP.map(function (p) { return h("button", { type: "button", class: "ibpill", id: "ib-p-" + p[0], "aria-pressed": String(p[0] === ibPick), onclick: function () { pick(p[0]); } }, [h("span", { text: p[1] }), " ", h("b", { text: "0" })]); })),
        h("button", { type: "button", class: "btn ibhint", id: "ib-hint", hidden: true, onclick: function () { pick("all"); $("ib-p-all").focus(); } }),
        h("div", { class: "ibcols", id: "ib-cols" }, [h("p", { class: "skel", text: "Reading your inbox…" })]),
        h("details", { class: "ibrev", id: "ib-rev", hidden: true }, [h("summary", { class: "btn" }), h("div", { class: "ibcols" })]),
        h("section", { class: "card ibmeter", id: "ib-meter", hidden: true, "aria-label": "Stage-B Graduation Meter" }, [h("h3", { text: "Stage-B Graduation Meter" }), h("p", { class: "sub", text: "Ten clean sends in a row make a channel ready. “Not right” starts it over. The lock stays on until you say yes." }), h("div", { class: "ibmeters" })]),
        h("p", { class: "note", id: "ib-note", text: "" }),
        h("p", { class: "ibsr", id: "ib-say", role: "status" })
      ])
    ]));
    if (ibItems.length) ibRender();   /* the poll already read the feed on another tab: no blank wait */
  };
  /* ---------- 3 · Videos ---------- */
  function rx(list, file) { for (var i = 0; i < (list || []).length; i++) { try { if (new RegExp(list[i], "i").test(file)) return true; } catch (e) {} } return false; }
  function captionFor(v) {
    if (v.cap) return v.cap;
    var c = CFG.captions || [];
    for (var i = 0; i < c.length; i++) { try { if (new RegExp(c[i][0], "i").test(v.file)) return c[i][1]; } catch (e) {} }
    return "";
  }
  function parseVideos(doc) {
    var out = [], seen = {};
    Array.prototype.forEach.call(doc.querySelectorAll("#p-videos video"), function (vid) {
      var src = vid.getAttribute("src") || (vid.querySelector("source") ? vid.querySelector("source").getAttribute("src") : "");
      if (!src) return;
      src = pathOf(src); if (seen[src]) return; seen[src] = 1;
      var box = vid.closest("figure") || vid.parentElement, file = src.split("?")[0].split("/").pop();
      var b = box.querySelector("figcaption b, b, strong, h3"), s = box.querySelector("figcaption span");
      var cap = "", btn = box.querySelector("[data-oq]"), up = box;
      for (var i = 0; !btn && i < 2 && up.parentElement; i++) { up = up.parentElement; if (up.querySelectorAll("video").length === 1) btn = up.querySelector("[data-oq]"); }
      if (btn) { var t = doc.getElementById(btn.getAttribute("data-oq")); if (t) cap = String(t.textContent || "").trim(); }
      if (!cap) { var c2 = box.querySelector("[data-caption]"); if (c2) cap = c2.getAttribute("data-caption") || txt(c2); }
      var st = box.hasAttribute("data-staged") || !!box.querySelector("[data-staged]") || /staged in ghl drafts/i.test(box.textContent || "");
      out.push({ src: src, file: file, title: b ? txt(b) : file, sub: s ? txt(s) : "", cap: cap, staged: st, draft: box.hasAttribute("data-draft") });
    });
    var rank = function (v) { return v.draft ? -1 : /^loop-/i.test(v.file) ? 0 : /2026-12-16/.test(v.file) ? 1 : 2; };
    return out.map(function (v, i) { v.i = i; return v; }).sort(function (a, b) { return rank(a) - rank(b) || a.i - b.i; });
  }
  RENDER.videos = function (v) {
    v.className = "view v-videos";
    var reel = h("div", { class: "reel", id: "reel", tabindex: "0", "aria-label": "Video reel. Swipe up for the next video." });
    var grid = h("div", { class: "vgrid", id: "vgrid", hidden: true });
    var bReel = h("button", { type: "button", "aria-pressed": "true", text: "Reel" }), bGrid = h("button", { type: "button", "aria-pressed": "false", text: "Grid" });
    function mode(m) { reel.hidden = m !== "reel"; grid.hidden = m !== "grid"; bReel.setAttribute("aria-pressed", String(m === "reel")); bGrid.setAttribute("aria-pressed", String(m === "grid")); if (m === "grid") pauseAll(); }
    bReel.addEventListener("click", function () { mode("reel"); }); bGrid.addEventListener("click", function () { mode("grid"); });
    v.appendChild(h("div", { class: "vtools" }, [h("div", { class: "seg", role: "group", "aria-label": "Video layout" }, [bReel, bGrid]),
      ext(h("a", { class: "btn btn-pri", href: CFG.plannerUrl || "#", text: "Open GHL Social Planner" }))]));
    v.appendChild(h("div", { class: "vbody" }, [reel, grid]));
    reel.appendChild(h("p", { class: "skel", style: "padding:20px", text: "Loading videos…" }));
    board().then(function (doc) {
      var list = parseVideos(doc), slides = [], cells = [], soundBtns = [], active = -1;
      reel.textContent = "";
      if (!list.length) { boardDown(reel); return; }
      function setSound(on) {
        sound = on;
        soundBtns.forEach(function (b) { b.textContent = on ? "Sound on" : "Sound off"; b.setAttribute("aria-pressed", String(on)); });
        slides.forEach(function (s) { s.vid.muted = !on; });
      }
      function arm(i) { var s = slides[i]; if (s && !s.vid.getAttribute("src")) { s.vid.setAttribute("src", s.item.src); } }
      function play(i) {
        var s = slides[i]; if (!s) return;
        arm(i); arm(i + 1);
        s.vid.muted = !sound;
        var p = s.vid.play();
        if (p && p.catch) p.catch(function () { s.vid.muted = true; var p2 = s.vid.play(); if (p2 && p2.catch) p2.catch(function () {}); });
      }
      function activate(i) {
        if (active === i) return;
        active = i;
        slides.forEach(function (s, k) { if (k !== i) { try { s.vid.pause(); } catch (e) {} } });
        cells.forEach(function (c, k) { if (k === i) c.setAttribute("aria-current", "true"); else c.removeAttribute("aria-current"); });
        if (current === "videos" && !document.hidden) play(i);
      }
      list.forEach(function (item, i) {
        var vid = h("video", { playsinline: true, "webkit-playsinline": true, loop: true, preload: "metadata", "aria-label": item.title });
        vid.muted = true;
        var art = h("article", { class: "slide" });
        var staged = !item.draft && (item.staged || rx(CFG.staged, item.file));
        var sb = h("button", { type: "button", class: "btn", "aria-pressed": "false", text: "Sound off" });
        sb.addEventListener("click", function () { setSound(!sound); if (sound && active === i) play(i); });
        soundBtns.push(sb);
        var tap = h("button", { type: "button", class: "slide-tap", "aria-label": "Play or pause: " + item.title });
        tap.addEventListener("click", function () { if (vid.paused) { active = i; play(i); } else vid.pause(); });
        vid.addEventListener("play", function () { art.classList.add("playing"); });
        vid.addEventListener("pause", function () { art.classList.remove("playing"); });
        art.appendChild(h("div", { class: "slide-stage" }, [vid, tap, h("div", { class: "playmark" }, [(function () { var s = svg(PLAY, 30); s.firstChild.setAttribute("fill", "currentColor"); return s; })()])]));
        art.appendChild(h("div", { class: "slide-meta" }, [
          h("div", { class: "slide-row" }, [h("h3", { text: item.title }), item.draft ? pill("warn", "Draft · not posted") : staged ? pill("ok", "Staged in GHL Drafts") : pill("", /^loop-/i.test(item.file) ? "New loop cut" : "Archive")]),
          h("p", { class: "sub", text: (item.sub ? item.sub + " · " : "") + (i + 1) + " of " + list.length }),
          h("div", { class: "slide-btns" }, [item.draft && !item.cap ? null : copyBtn("Copy Ad Caption", function () { return captionFor(item); }, "btn-pri"), sb])
        ]));
        reel.appendChild(art); slides.push({ el: art, vid: vid, item: item });
        var thumb = h("video", { muted: true, playsinline: true, preload: "none", tabindex: "-1", "aria-hidden": "true", "data-src": item.src + "#t=0.5" });
        thumb.muted = true;
        var cell = h("button", { type: "button", class: "vcell" }, [thumb, h("span", { text: item.title }), h("small", { text: item.draft ? "Draft · not posted" : staged ? "Staged in GHL Drafts" : (/^loop-/i.test(item.file) ? "New loop cut" : "Archive") })]);
        cell.addEventListener("click", function () { mode("reel"); art.scrollIntoView({ block: "start" }); activate(i); });
        grid.appendChild(cell); cells.push(cell);
      });
      arm(0);
      if ("IntersectionObserver" in window) {
        var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting && e.intersectionRatio >= 0.6) activate(slides.map(function (s) { return s.el; }).indexOf(e.target)); }); }, { root: reel, threshold: [0.6] });
        slides.forEach(function (s) { io.observe(s.el); });
        var io2 = new IntersectionObserver(function (es) { es.forEach(function (e) { if (!e.isIntersecting) return; var t = e.target.querySelector("video"); if (t && !t.getAttribute("src")) { t.setAttribute("preload", "metadata"); t.setAttribute("src", t.getAttribute("data-src")); } io2.unobserve(e.target); }); }, { root: grid, rootMargin: "300px" });
        cells.forEach(function (c) { io2.observe(c); });
      } else activate(0);
      RENDER.videosWake = function () { if (active >= 0 && !reel.hidden) play(active); };
      document.addEventListener("visibilitychange", function () { if (document.hidden) pauseAll(); });
    }).catch(function () { reel.textContent = ""; boardDown(reel); done.videos = false; });
  };

  /* ---------- 3 · Calls ---------- */
  RENDER.calls = function (v) {
    var dial = (CFG.dialers || []).map(function (d) {
      return h("div", { class: "card" }, [h("h3", { text: d.label, translate: "no" }), h("div", { class: "dial" }, [h("div", { class: "line", text: d.line }),
        h("a", { class: "btn btn-pri", href: "tel:" + d.tel, "aria-label": "Call " + d.line, text: "Call" })]), h("p", { class: "sub", text: d.note }), d.recorded ? pill("warn", "Recorded line · spoken notice") : null]);
    });
    var audBox = h("div", { class: "grid cols", id: "au-list" }, [h("p", { class: "skel", text: "Loading recordings…" })]);
    var prev = (CFG.previews || []).map(function (p) { return linkRow(p.label, p.sub, p.url); });
    if (CFG.earCheck) prev.push(linkRow(CFG.earCheck.label, CFG.earCheck.sub, CFG.earCheck.url));
    v.appendChild(h("div", { class: "wrap" }, [
      sec("Tap to call", [h("div", { class: "grid cols3" }, dial)]),
      sec("Recorded calls", [audBox], "The 8 reference calls and the calm vet ear check. One plays at a time."),
      sec("After-call pages · live preview", [h("div", { class: "grid cols3" }, prev)], "Our own test codes. No caller data.")
    ]));
    board().then(function (doc) {
      audBox.textContent = "";
      var figs = doc.querySelectorAll("#p-videos figure.aud"), n = 0;
      Array.prototype.forEach.call(figs, function (f) {
        var a = f.querySelector("audio"); if (!a) return;
        var srcs = Array.prototype.map.call(a.querySelectorAll("source"), function (s) { return [pathOf(s.getAttribute("src")), s.getAttribute("type") || ""]; });
        if (!srcs.length && a.getAttribute("src")) srcs = [[pathOf(a.getAttribute("src")), ""]];
        if (!srcs.length) return;
        var title = txt(f.querySelector("figcaption b")) || "Recorded call";
        audBox.appendChild(h("div", { class: "card aud" }, [h("h3", { text: title }), h("p", { class: "sub", text: txt(f.querySelector("figcaption span")) }), player(srcs, title, audBox)])); n++;
      });
      if (!n) boardDown(audBox);
      earCard();
    }).catch(function () { audBox.textContent = ""; boardDown(audBox); earCard(); });
    function earCard() {
      var e = CFG.earCheck; if (!e || !e.audio || !e.audio.length) return;
      audBox.appendChild(h("div", { class: "card aud" }, [h("h3", { text: e.title }), h("p", { class: "sub", text: e.sub }), player(e.audio, e.title, audBox)]));
    }
  };

  /* ---------- 4 · Builder ---------- */
  function loadScript(src) { return new Promise(function (ok, bad) { var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = bad; document.head.appendChild(s); }); }
  RENDER.builder = function (v) {
    var say = h("textarea", { id: "lb-say", rows: "2", maxlength: "200", placeholder: "Apex Roofing in Phoenix", enterkeyhint: "go" });
    var co = h("input", { id: "lb-co", type: "text", maxlength: "60", autocomplete: "off" }), city = h("input", { id: "lb-city", type: "text", maxlength: "40", autocomplete: "off" });
    var packs = h("div", { class: "chips", role: "group", "aria-label": "Industry" });
    var url = ext(h("a", { class: "url", id: "lb-link", href: "#" })), doms = h("p", { class: "doms", id: "lb-dom", role: "status", "aria-live": "polite" });
    var share = h("a", { class: "btn btn-pri", id: "lb-share", href: "#", text: "Share via iMessage" }), open = ext(h("a", { class: "btn", id: "lb-open", href: "#", text: "Open" }));
    var out = h("div", { class: "out", id: "lb-out", hidden: true }, [h("p", { class: "note", text: "Live link" }), url, h("div", { class: "btns" }, [share, copyBtn("Copy Link", function () { return url.textContent; }), open]), doms]);
    var go = h("button", { type: "button", class: "btn btn-pri", id: "lb-go", text: "Build My Link" }), mic = h("button", { type: "button", class: "btn", id: "lb-mic", hidden: true, text: "Talk" });
    var rooms = (CFG.rooms || []).map(function (r) {
      return h("div", { class: "card" }, [h("h3", { text: r.label }), h("p", { class: "sub", text: r.sub }), h("div", { class: "btns" }, [ext(h("a", { class: "btn btn-sm btn-pri", href: r.url, text: "Open" })), copyBtn("Copy Link", r.url, "btn-sm"),
        r.pdf ? ext(h("a", { class: "btn btn-sm", href: r.pdf, text: "1-page PDF" })) : null])]);
    });
    var pdfs = (CFG.pdfs || []).map(function (p) {
      return h("div", { class: "card" }, [h("h3", { text: p.label, translate: "no" }), h("p", { class: "sub", text: p.url.replace(/^https:\/\//, "") }), h("div", { class: "btns" }, [ext(h("a", { class: "btn btn-sm btn-pri", href: p.url, text: "Open PDF" })), copyBtn("Copy Link", p.url, "btn-sm")])]);
    });
    v.appendChild(h("div", { class: "wrap" }, [
      h("div", { class: "split" }, [
        sec("Live Call Site Builder", [h("div", { class: "card" }, [
          h("div", { class: "field" }, [h("label", { for: "lb-say", text: "Say or type one sentence" }), say]),
          h("div", { class: "btns" }, [go, mic]),
          packs,
          h("div", { class: "grid two" }, [h("div", { class: "field" }, [h("label", { for: "lb-co", text: "Company" }), co]), h("div", { class: "field" }, [h("label", { for: "lb-city", text: "City" }), city])]),
          out
        ])], "A private page link is ready right away. Nothing is sent. You share it yourself."),
        h("div", { class: "wrap" }, [
          sec("Deal rooms", [h("div", { class: "grid cols" }, rooms)]),
          sec("One-page brand overviews", [h("div", { class: "grid cols" }, pdfs)])
        ])
      ])
    ]));
    (window.SITE_PACKS ? Promise.resolve() : loadScript("/site/packs.js?v=1215b")).then(function () {
      var SP = window.SITE_PACKS; if (!SP) throw new Error("packs");
      var pack = SP.ORDER[0], found = [], chk = 0;
      function mark() { Array.prototype.forEach.call(packs.children, function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-pk") === pack)); }); }
      SP.ORDER.forEach(function (k) { var b = h("button", { type: "button", class: "chip", "data-pk": k, "aria-pressed": "false", text: SP.PACKS[k].label }); b.addEventListener("click", function () { pack = k; found = []; mark(); if (co.value || city.value) { show1(); check(); } }); packs.appendChild(b); });
      function link() { return location.origin + SP.buildUrl({ company: co.value.trim(), city: city.value.trim(), pack: pack, domains: found }); }
      function show1() { var u = link(); out.hidden = false; url.href = u; url.textContent = u; open.href = u; share.href = "sms:?&body=" + encodeURIComponent(u); }
      function check() {
        var n = ++chk; found = []; show1();
        var c = SP.candidates(co.value.trim(), city.value.trim(), pack);
        doms.textContent = "Checking " + c.length + " .com names…";
        fetch("/api/domain-check?names=" + encodeURIComponent(c.map(function (x) { return x[1]; }).join(","))).then(function (r) { return r.json(); }).then(function (j) {
          if (n !== chk) return;
          var st = {}; (j.results || []).forEach(function (r) { st[r.name] = r.status; });
          var free = c.filter(function (x) { return st[x[1]] === "open"; }).slice(0, 5);
          found = free.map(function (x) { return x[1]; }); show1();
          doms.textContent = free.length ? "Open .com names: " + found.join(", ") : "No open .com names in this batch. The page still shows name ideas.";
        }).catch(function () { if (n === chk) doms.textContent = "Name check is offline right now. The link still works."; });
      }
      function build() { var p = SP.parseSentence(say.value); if (p.company) co.value = p.company; if (p.city) city.value = p.city; pack = p.pack; mark(); show1(); check(); }
      mark();
      go.addEventListener("click", build);
      say.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); build(); } });
      [co, city].forEach(function (i) { i.addEventListener("change", function () { show1(); check(); }); });
      var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SR) { mic.hidden = false; mic.addEventListener("click", function () { try { var r = new SR(); r.lang = "en-US"; r.interimResults = false; r.onresult = function (e) { say.value = e.results[0][0].transcript; build(); }; r.onend = function () { mic.textContent = "Talk"; }; r.start(); mic.textContent = "Listening…"; } catch (x) {} }); }
    }).catch(function () { go.disabled = true; out.hidden = false; url.textContent = ""; doms.textContent = "The builder did not load. Open it on the Command Board."; });
  };

  /* One audio player with our own controls (no built-in browser control bar). */
  function clock(t) { t = Math.max(0, Math.floor(t || 0)); return Math.floor(t / 60) + ":" + ("0" + (t % 60)).slice(-2); }
  function player(srcs, title, group) {
    var au = h("audio", { preload: "none" }, srcs.map(function (s) { return h("source", { src: s[0], type: s[1] || null }); }));
    var btn = h("button", { type: "button", class: "btn btn-pri pl-btn", "aria-label": "Play " + title, text: "Play" });
    var bar = h("input", { type: "range", class: "pl-bar", min: "0", max: "1000", step: "1", value: "0", "aria-label": "Position in " + title });
    var tm = h("span", { class: "pl-time", text: "0:00" });
    function known() { return isFinite(au.duration) && au.duration > 0; }
    function paint() { if (known()) bar.value = String(Math.round(au.currentTime / au.duration * 1000)); tm.textContent = clock(au.currentTime) + (known() ? " / " + clock(au.duration) : ""); }
    btn.addEventListener("click", function () { if (au.paused) { var p = au.play(); if (p && p.catch) p.catch(function () { toast("Could not play that one"); }); } else au.pause(); });
    au.addEventListener("play", function () {
      btn.textContent = "Pause"; btn.setAttribute("aria-label", "Pause " + title);
      Array.prototype.forEach.call(group.querySelectorAll("audio"), function (o) { if (o !== au) o.pause(); });
    });
    au.addEventListener("pause", function () { btn.textContent = "Play"; btn.setAttribute("aria-label", "Play " + title); });
    au.addEventListener("ended", function () { au.currentTime = 0; paint(); });
    au.addEventListener("timeupdate", paint); au.addEventListener("loadedmetadata", paint);
    bar.addEventListener("input", function () { if (known()) { au.currentTime = Number(bar.value) / 1000 * au.duration; paint(); } });
    return h("div", { class: "player" }, [au, btn, bar, tm]);
  }

  /* ---------- 5 · Closer ---------- */
  function cardFrom(doc, art) {
    var kids = [];
    Array.prototype.forEach.call(art.querySelectorAll(".oq-badge"), function (b) { kids.push(pill("", txt(b))); });
    Array.prototype.forEach.call(art.querySelectorAll("p.oq-row"), function (r) {
      var b = r.querySelector("b"), sp = r.querySelector("span");
      if (b && sp) kids.push(h("p", { class: "kv" }, [h("b", { text: txt(b) }), txt(sp)])); else kids.push(h("p", { class: "sub", text: txt(r) }));
    });
    Array.prototype.forEach.call(art.querySelectorAll("pre"), function (p) { kids.push(h("pre", { class: "copy", tabindex: "0", text: p.textContent })); });
    var btns = [];
    Array.prototype.forEach.call(art.querySelectorAll("button[data-oq]"), function (b) { var t = doc.getElementById(b.getAttribute("data-oq")); if (t) btns.push(copyBtn(txt(b), t.textContent, btns.length ? "" : "btn-pri")); });
    if (btns.length) kids.push(h("div", { class: "btns" }, btns));
    Array.prototype.forEach.call(art.querySelectorAll(".oq-link a"), function (a) { kids.push(ext(h("a", { class: "btn btn-sm", href: a.getAttribute("href"), text: "Open " + txt(a) }))); });
    var badge = art.querySelector(".oq-badge"), row = art.querySelector("p.oq-row");
    return h("details", { class: "acc" }, [h("summary", null, [h("span", null, [txt(art.querySelector("h3")), h("small", { text: badge ? txt(badge) : (row && !row.querySelector("span") ? txt(row) : "") })])]), h("div", { class: "acc-body" }, kids)]);
  }
  /* ---------- Prospect Avatar Brain & Closer (v1.2) ----------
     The notes go to /api/hq?op=closer-save and stay on the server. The deal room only ever gets short cleaned lines
     that answer a prospect's question, plus the Day-1 strip when the toggle is on. Nothing here sends or charges. */
  function brainCard() {
    var sel = h("select", { id: "cb-slug", "aria-label": "Prospect room" }), custom = h("input", { id: "cb-custom", type: "text", placeholder: "or type a new room name, like smith-dental", autocomplete: "off", autocapitalize: "none" });
    var notes = h("textarea", { id: "cb-notes", rows: "8", placeholder: "Paste or dictate your call notes, texts and recap. Messy is fine." });
    var setup = h("input", { id: "cb-setup", type: "number", inputmode: "numeric", min: "0", step: "1", placeholder: "Scoped on the call, for example 1500" });
    var unlock = h("input", { id: "cb-unlock", type: "checkbox" });
    var link = h("input", { id: "cb-link", type: "url", inputmode: "url", placeholder: "https:// checkout link (optional; blank = booking page)" });
    var status = h("p", { class: "note", id: "cb-status", role: "status" });
    var lines = h("ul", { class: "cb-lines" }), open = h("a", { class: "btn", href: "#", text: "Open the room", target: "_blank", rel: "noopener" });
    function slug() { return (custom.value || sel.value || "").toLowerCase().trim().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, ""); }
    function paint(r) {
      notes.value = r.notes || ""; setup.value = r.setup ? String(r.setup) : ""; unlock.checked = !!r.unlock; link.value = r.checkout || "";
      lines.textContent = "";
      (r.lines || []).slice(0, 12).forEach(function (l) { lines.appendChild(h("li", { text: l })); });
      if (!(r.lines || []).length) lines.appendChild(h("li", { class: "muted", text: "No lines yet. Save notes to see what AVA can say." }));
      open.href = "/for/" + encodeURIComponent(slug()) + "/";
    }
    function load() {
      var s = slug(); if (!s) return;
      status.textContent = "Loading " + s + "…";
      api("closer-get&slug=" + encodeURIComponent(s)).then(function (x) {
        if (x.j.ok) { paint(x.j.record); status.textContent = x.j.ready ? (x.j.record.updated ? "Saved " + new Date(x.j.record.updated).toLocaleString() : "New room. Nothing saved yet.") : "The notes store is not connected yet."; }
        else status.textContent = "Could not load. Try again.";
      }).catch(function () { status.textContent = "No connection. Try again."; });
    }
    function save() {
      var s = slug(); if (!s) { status.textContent = "Pick or type a room name first."; return; }
      if (unlock.checked && !(Number(setup.value) > 0)) { status.textContent = "Add the scoped one-time setup before you unlock Day 1."; return; }
      status.textContent = "Saving…";
      api("closer-save", { slug: s, notes: notes.value, setup: Number(setup.value) || 0, unlock: unlock.checked, checkout: link.value.trim() }).then(function (x) {
        if (x.j.ok) { paint(x.j.record); status.textContent = "Saved. " + (x.j.record.lines || []).length + " lines ready. Day 1 " + (x.j.record.unlock ? "ON." : "OFF."); toast("Saved"); }
        else status.textContent = x.j.msg || "Could not save. Try again.";
      }).catch(function () { status.textContent = "No connection. Try again."; });
    }
    sel.addEventListener("change", function () { custom.value = ""; load(); });
    custom.addEventListener("change", load);
    api("closer-list").then(function (x) {
      (x.j.items || []).forEach(function (it) { sel.appendChild(h("option", { value: it.slug, text: it.slug + (it.unlock ? " · Day 1 ON" : "") })); });
      if (x.j.ok && !x.j.ready) status.textContent = "The notes store is not connected yet.";
      load();
    });
    return sec("Prospect Avatar Brain & Closer", [h("div", { class: "card cb" }, [
      h("div", { class: "field" }, [h("label", { for: "cb-slug", text: "Prospect room" }), sel, custom]),
      h("div", { class: "field" }, [h("label", { for: "cb-notes", text: "Your notes (stay private)" }), notes]),
      h("div", { class: "field" }, [h("label", { for: "cb-setup", text: "Scoped One-Time Setup ($)" }), setup]),
      h("label", { class: "cb-toggle", for: "cb-unlock" }, [unlock, h("span", { text: "Unlock Day-1 Checkout Link in Room" })]),
      h("div", { class: "field" }, [h("label", { for: "cb-link", text: "Checkout link" }), link]),
      h("div", { class: "btns" }, [h("button", { type: "button", class: "btn btn-pri", text: "Save to the room", onclick: save }), open]),
      status,
      h("h3", { text: "What AVA can say in the room" }), lines
    ])], "Notes stay on the server. The room only shows short plain lines that answer the prospect's question.");
  }
  /* ---------- Warm deals (Closer deals v1, Dec 21 2026) ----------
     Everything on the cards comes from the server after the passcode and lives only on this screen. Read again on every open and
     on every return to the app. Plain text only: copy, or a mailto: link. Nothing here sends. */
  function timeNow() { return new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); }
  function dealsCard() {
    var demo = false, paints = [], asked = 0, last = "", at = "", list = h("div", { class: "grid cols" }, [h("p", { class: "skel", text: "Loading…" })]);
    var held = h("button", { type: "button", "aria-pressed": "true", text: "Demo line held" }), inn = h("button", { type: "button", "aria-pressed": "false", text: "Demo line in" });
    var stamp = h("p", { class: "sub cd-at", role: "status" });
    var box = sec("Warm deals", [h("div", { class: "seg cd-seg", role: "group", "aria-label": "Demo line in the words" }, [held, inn]), stamp, list],
      "Copy, or open a fresh plain-text email with the words in it. Read the From line, then you tap Send. Nothing here sends.");
    function set(on) { demo = on; held.setAttribute("aria-pressed", String(!on)); inn.setAttribute("aria-pressed", String(on)); paints.forEach(function (p) { p(); }); }
    held.addEventListener("click", function () { set(false); }); inn.addEventListener("click", function () { set(true); });
    function pick(v) { return String((demo ? v["in"] : v.held) || v.held || ""); }
    function tos(d) { return [].concat(d.to || []); }
    function enc(t) { return encodeURIComponent(String(t).replace(/\r?\n/g, "\r\n")); }
    function mailto(d, v) { return "mailto:" + tos(d).map(function (a) { return encodeURIComponent(a).replace(/%40/g, "@"); }).join(",") + "?subject=" + encodeURIComponent(v.subject || "") + "&body=" + enc(pick(v)); }
    function version(d, v) {
      var open = h("a", { class: "btn btn-pri", href: "#", text: "Open Fresh Plain-Text Compose (mailto:)" }), pre = h("pre", { class: "copy", tabindex: "0" });
      paints.push(function () { open.setAttribute("href", mailto(d, v)); pre.textContent = "Subject: " + v.subject + "\n\n" + pick(v); });
      return [v.label ? h("h4", { text: v.label }) : null, h("div", { class: "cd-btns" }, [
        copyBtn("Copy Plain Subject", String(v.subject || "")), copyBtn("Copy Plain Body (Zero Redirects)", function () { return pick(v); }), open
      ]), h("details", { class: "cd-read" }, [h("summary", { text: "Read the words" }), pre])];
    }
    function card(d) {
      var kids = [h("div", { class: "rowhead" }, [h("h3", { text: d.name }), pill("", String(d.time || ""))]), h("p", { class: "sub", text: d.who }),
        h("p", { class: "kv" }, [h("b", { text: "To" }), tos(d).join(", ") || d.toNote || "No email on file"])];
      (d.versions || []).forEach(function (v) { kids = kids.concat(version(d, v)); });
      var more = (d.calls || []).map(function (c) { return h("a", { class: "btn", href: "tel:" + String(c.tel).replace(/[^+\d]/g, ""), text: c.label }); });
      if (d.text) {
        more.push(copyBtn("Copy text note", function () { return pick(d.text); }));
        if (d.wa) { var wa = ext(h("a", { class: "btn", href: "#", text: "Open WhatsApp" })); paints.push(function () { wa.setAttribute("href", "https://wa.me/" + String(d.wa).replace(/\D/g, "") + "?text=" + encodeURIComponent(pick(d.text))); }); more.push(wa); }
      }
      (d.links || []).forEach(function (l) { if (/^https:\/\//.test(l.href)) more.push(ext(h("a", { class: "btn", href: l.href, text: l.label }))); });
      if (more.length) kids.push(h("div", { class: "cd-more" }, more));
      (d.notes || []).forEach(function (n) { kids.push(h("p", { class: "sub", text: n })); });
      return h("article", { class: "card cd" }, kids);
    }
    function one(d) {
      var mark = paints.length;
      try { return card(d); } catch (e) { paints.length = mark; return h("article", { class: "card" }, [h("p", { text: "One deal did not load. Use the launchpad file for it." })]); }
    }
    /* a failed read never wipes good cards: it says how old they are */
    function miss(msg) {
      if (last) { stamp.textContent = msg + " These words are from " + at + "."; return; }
      list.textContent = ""; list.appendChild(h("div", { class: "card" }, [h("p", { text: msg }), h("button", { type: "button", class: "btn", text: "Try again", onclick: load })]));
    }
    function load() {
      var n = ++asked;
      api("closer-deals").then(function (x) {
        if (n !== asked) return;
        if (x.status !== 200 || !x.j.ok) return miss(x.status === 401 ? "Lock, then enter your passcode again to see the deals." : (x.j.msg || "The deals did not load. Try again."));
        at = timeNow(); stamp.textContent = "Checked " + at + ".";
        var now = JSON.stringify(x.j); if (now === last) return;
        last = now; paints = []; list.textContent = "";
        if (x.j.title) box.querySelector("h2").textContent = x.j.title;
        x.j.deals.forEach(function (d) { list.appendChild(one(d)); });
        x.j.hold.forEach(function (o) { list.appendChild(h("article", { class: "card cd-hold" }, [h("div", { class: "rowhead" }, [h("h3", { text: o.label }), pill("warn", "ON HOLD")]), h("p", { class: "sub", text: o.note })])); });
        set(demo);
      }, function () { if (n === asked) miss("No connection. Try again."); });
    }
    RENDER.closerWake = load;
    load();
    return h("div", { class: "wrap cd-wrap" }, [box]);
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden && current === "closer" && RENDER.closerWake) RENDER.closerWake(); });
  /* Day-1 cashier + Scope of Work v3 (BOX-018, BOX-023). The words and the status come from /api/hq; the form and the print page are
     hq-sow.js. Read again on every open, on every return to the app and on Refresh status. A re-read repaints the status and the floors
     only: the form and what is typed in it stay. Nothing typed is saved or sent. */
  function cashierCard() {
    var asked = 0, seen = "", words = "", at = "", opt = { floors: null, copy: copyText, say: toast };
    var cash = h("div", { class: "grid cols", id: "cashier" }, [h("p", { class: "skel", text: "Loading…" })]), form = h("div", { class: "card sow", id: "scope-v3" }, [h("p", { class: "skel", text: "Loading…" })]);
    var stamp = h("p", { class: "sub", role: "status" }), again = h("button", { type: "button", class: "btn cs-again", text: "Refresh status", onclick: function () { stamp.textContent = "Checking…"; load(); } });
    function steps(l) {
      return h("div", { class: "card cs-list" }, [h("h3", { text: l.t }), h("ol", null, (l.steps || []).map(function (x) { return h("li", { text: x }); }))]
        .concat((l.links || []).length ? [h("div", { class: "cd-more" }, l.links.map(function (a) { return ext(h("a", { class: "btn", href: a[1], text: a[0] })); }))] : []));
    }
    function draw(s) {
      cash.textContent = "";
      cash.appendChild(h("div", { class: "card cs-top" }, [h("div", { class: "rowhead" }, [h("h3", { text: s.title }), h("span", { class: "pill " + s.s }, [h("i"), s.label])]), h("p", { text: s.lead })].concat(s.rows.map(function (r) {
        return h("div", { class: "cs-row " + r.s }, [h("i", { "aria-hidden": "true" }), h("div", null, [h("b", { text: r.t }), h("p", { class: "sub", text: r.d })])]); }), [h("p", { class: "sub", text: "Checked " + s.asOf + "." })])));
      cash.appendChild(h("div", { class: "grid" }, (s.lists || []).map(steps)));
    }
    function typed() { return Array.prototype.some.call(form.querySelectorAll("input,select"), function (i) { return i.type === "checkbox" ? i.checked : i.tagName === "SELECT" ? i.selectedIndex > 0 : !!i.value; }); }
    function old(msg) { stamp.textContent = msg + (seen ? " This is from " + at + "." : ""); }
    function load() {
      var n = ++asked;
      api("closer-scope").then(function (x) {
        if (n !== asked) return;
        if (x.status !== 200 || !x.j.ok) return down(x.status === 401 ? "Lock, then enter your passcode again to see this." : "This did not load. Try again.");
        var s = x.j.status, now = JSON.stringify(s), w = JSON.stringify(x.j.sow), first = form.querySelector("input"), keep = words && w !== words && typed();
        if (x.j.floors) opt.floors = x.j.floors;
        if (!words || (w !== words && !keep)) { form.textContent = ""; window.SOW.mount(form, x.j.sow, opt); words = w; }
        else if (first) first.dispatchEvent(new Event("input"));   /* same words: the form re-checks the typed rate against the fresh floors */
        if (s) { if (now !== seen) { draw(s); seen = now; } at = timeNow(); stamp.textContent = "Refreshed " + at + "."; }
        else if (seen) old("The status did not load.");
        else { stamp.textContent = ""; cash.textContent = ""; cash.appendChild(h("div", { class: "card" }, [h("p", { text: "The cashier status did not load. The Scope of Work below still works." })])); }
        if (keep) stamp.textContent += " The Scope of Work has new words. Tap Clear in the form, then Refresh status.";
      }, function () { if (n === asked) down("No connection. Try again."); });
    }
    /* a failed read never wipes a good card or the form */
    function down(msg) {
      if (words) return old(msg);
      stamp.textContent = ""; cash.textContent = ""; form.textContent = "";
      cash.appendChild(h("div", { class: "card" }, [h("p", { text: msg }), h("button", { type: "button", class: "btn", text: "Try again", onclick: load })]));
    }
    var deals = RENDER.closerWake;
    RENDER.closerWake = function () { if (deals) deals(); load(); };
    load();
    return h("div", { class: "wrap cd-wrap" }, [sec("Day-1 cashier", [h("div", { class: "cs-bar" }, [stamp, again]), cash]), sec("Scope of Work v3 · one page", [form], "Fill in the blanks, print one page, sign it, then take the card. What you type here is not saved.")]);
  }
  RENDER.closer = function (v) {
    var outBox = h("div", { class: "grid" }, [h("p", { class: "skel", text: "Loading…" })]), flowBox = h("div", { class: "grid" });
    var stripe = (CFG.quick || []).filter(function (q) { return q.key === "stripe"; })[0];
    v.appendChild(dealsCard());
    v.appendChild(cashierCard());
    v.appendChild(brainCard());
    v.appendChild(h("div", { class: "wrap" }, [
      h("div", { class: "split" }, [
        h("div", { class: "wrap" }, [
          sec("Day 1 close", [h("div", { class: "card law" }, [h("h3", { text: "One-Time Setup + $497 Month 1" }), h("ul", null, (CFG.day1 || []).map(function (l) { return h("li", { text: l }); })),
            stripe ? ext(h("a", { class: "btn btn-pri", href: stripe.url, text: "Open Stripe" })) : null])]),
          sec("Demo, onboarding and scope", [flowBox], "Tap a card to read it. Tap Copy to paste it anywhere.")
        ]),
        sec("Warm outreach", [outBox], "Copy only. Zero auto-sends. You paste and send by hand.")
      ])
    ]));
    board().then(function (doc) {
      outBox.textContent = "";
      Array.prototype.forEach.call(doc.querySelectorAll("#p-outreach article.oq-card"), function (a) { outBox.appendChild(cardFrom(doc, a)); });
      Array.prototype.forEach.call(doc.querySelectorAll("#p-onboarding article.oq-card"), function (a) { flowBox.appendChild(cardFrom(doc, a)); });
      if (!outBox.children.length) boardDown(outBox);
      if (!flowBox.children.length) boardDown(flowBox);
    }).catch(function () { outBox.textContent = ""; boardDown(outBox); });
  };

  /* ---------- boot ---------- */
  initLock();
  $("tabbar").addEventListener("click", function (e) { var b = e.target.closest("button[data-tab]"); if (b) show(b.getAttribute("data-tab")); });
  $("lock-btn").addEventListener("click", lockNow);
  window.addEventListener("hashchange", function () { if (CFG) show((location.hash || "").replace("#", "")); });
  if (getTok()) {
    $("lock-sub").textContent = "Opening…";
    api("boot").then(function (x) {
      $("lock-sub").textContent = "Enter your passcode";
      if (x.status === 200 && x.j.ok) { voice("auth", x.j.voice, kept()); start(x.j.config); } else { clearTok(); showLock(); }
    }).catch(function () { $("lock-sub").textContent = "Enter your passcode"; lockMsg("No connection. Try again."); });
  }
})();
