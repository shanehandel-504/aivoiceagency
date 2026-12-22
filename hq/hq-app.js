/* AVA HQ · private owner app (aivoiceagency.ai/hq/) · Dec 16 2026 · vanilla JS, no packages.
   This file holds no passcode, no secret and no prospect details. The passcode is checked on the server
   (/api/hq). Until it passes, the page shows the lock and nothing else is fetched or drawn.
   After unlock: private settings come from /api/hq, and the videos, call recordings and sales cards are
   read live from the command board, so both screens always match. Nothing here sends, posts or spends. */
(function () {
  "use strict";
  var API = "/api/hq", KEY = "avahq.t", PIN_LEN = 6;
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
    var d = $("dots").children, i;
    for (i = 0; i < d.length; i++) d[i].className = i < code.length ? "on" : "";
    $("dots").setAttribute("aria-label", code.length + " of " + PIN_LEN + " digits entered");
  }
  function lockMsg(t) { $("lock-msg").textContent = t || ""; }
  function tryUnlock(pass) {
    if (busy || !pass) return;
    busy = true; lockMsg(""); $("lock-sub").textContent = "Checking…";
    api("unlock", { passcode: pass, remember: $("remember").checked }).then(function (x) {
      busy = false; $("lock-sub").textContent = "Enter your passcode";
      if (x.status === 200 && x.j.ok && x.j.token) { setTok(x.j.token, $("remember").checked); code = ""; dots(); $("longcode").value = ""; start(x.j.config); return; }
      code = ""; dots(); $("longcode").value = "";
      $("dots").classList.remove("shake"); void $("dots").offsetWidth; $("dots").classList.add("shake");
      lockMsg(x.j.msg || "That did not work. Try again.");
    }).catch(function () { busy = false; code = ""; dots(); $("lock-sub").textContent = "Enter your passcode"; lockMsg("No connection. Try again."); });
  }
  function press(k) {
    if (busy) return;
    if (k === "del") code = code.slice(0, -1);
    else if (code.length < PIN_LEN) code += k;
    lockMsg(""); dots();
    if (code.length === PIN_LEN) tryUnlock(code);
  }
  function showLock() {
    $("app").hidden = true; $("lock").hidden = false; document.title = "AVA HQ";
  }
  function initLock() {
    $("pad").addEventListener("click", function (e) { var b = e.target.closest("button[data-k]"); if (b) press(b.getAttribute("data-k")); });
    $("pad-long").addEventListener("click", function () { $("pad").hidden = true; $("dots").hidden = true; $("longform").hidden = false; $("longcode").focus(); });
    $("pad-back").addEventListener("click", function () { $("pad").hidden = false; $("dots").hidden = false; $("longform").hidden = true; });
    $("longform").addEventListener("submit", function (e) { e.preventDefault(); tryUnlock($("longcode").value); });
    document.addEventListener("keydown", function (e) {
      if ($("lock").hidden || !$("longform").hidden || e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^[0-9]$/.test(e.key)) press(e.key); else if (e.key === "Backspace") press("del");
    });
  }
  function lockNow() {
    clearTok(); stopPulse(); inboxOn = false; stopInbox(); pauseAll(); if (window.SOW) window.SOW.clear();
    ["pulse", "inbox", "videos", "calls", "builder", "closer"].forEach(function (n) { var v = $("v-" + n); v.textContent = ""; v.className = "view"; });
    CFG = null; done = {}; boardP = null; current = ""; code = ""; dots(); lockMsg("");
    showLock();
  }

  /* ---------- shell ---------- */
  var NAMES = { pulse: "Pulse", inbox: "Inbox / Drafts", videos: "Videos", calls: "Calls", builder: "Builder", closer: "Closer" };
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
    if (name === "pulse") startPulse(); else stopPulse();
    if (name === "inbox" && inboxTimer) loadInbox();   /* a fresh read on open; the 30-second Inbox poll below runs on every tab */
    if (name === "videos" && RENDER.videosWake) RENDER.videosWake();
  }
  function start(config) {
    CFG = config || {};
    $("lock").hidden = true; $("app").hidden = false;
    show((location.hash || "").replace("#", "") || "pulse");
    inboxOn = true; startInbox();
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/hq/sw.js", { scope: "/hq/" }).catch(function () {});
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
  function loadVisits() {
    if (!CFG || !$("pz-visits")) return;
    api("visits").then(function (x) {
      if (x.status === 401) return lockNow();
      var box = $("pz-visits"); if (!box || !x.j.ok) return;
      var j = x.j, items = j.items || [], t = j.today || {};
      var lp = $("pz-vlive"); lp.className = "pill " + (t.live ? "ok" : ""); lp.textContent = ""; lp.appendChild(h("i")); lp.appendChild(document.createTextNode(t.live ? t.live + " on a page now" : "Nobody on now"));
      var st = $("pz-vstats"); st.textContent = "";
      var aiN = 0, aiTxt = Object.keys(t.ai || {}).map(function (k) { aiN += t.ai[k]; return k + " " + t.ai[k]; }).join(" · ");
      [["Visits", t.visits, "today"], ["Room opens", t.rooms, "deal rooms today"], ["Pricing + book", (t.pricing || 0) + (t.book || 0), "today"]].forEach(function (r) {
        st.appendChild(h("div", { class: "card" }, [h("h3", { text: r[0] }), h("div", { class: "num", text: nfmt(r[1] || 0) }), h("p", { class: "sub", text: r[2] })]));
      });
      // Dec 20 2026 (Wave 5): its own row, counted on every page of the 3 sites.
      var ar = $("pz-vai"); if (ar) { ar.textContent = "";
        [["AI referrals", aiN, aiTxt || "ChatGPT, Perplexity, Gemini, Claude, Copilot"], ["Phone taps", t.tel || 0, "tap-to-call today, all pages"], ["Phone taps from AI", t.aiTel || 0, "taps by AI-search visitors"]].forEach(function (r) {
          ar.appendChild(h("div", { class: "card" }, [h("h3", { text: r[0] }), h("div", { class: "num", text: nfmt(r[1] || 0) }), h("p", { class: "sub", text: r[2] })]));
        }); }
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
    }).catch(function () { var b = $("pz-visits"); if (b && !b.querySelector(".vrow")) { b.textContent = ""; b.appendChild(h("p", { class: "skel", text: "No connection. It tries again in 20 seconds." })); } });
  }
  function pill(kind, text) { return h("span", { class: "pill " + (kind || "") }, [h("i"), text]); }
  var ALL_LINKS = [["Google Colors Studio", "New \u00b7 not public", [["See the Google colors", "All 3 homepages, side by side", "https://aivoiceagency.ai/preview-google-energy/"]]], ["1-Tap Phone Test Lines", "Call and hear it live", [["AVA \u00b7 414-240-8930", "AI Voice Agency line", "tel:+14142408930"], ["AI Chauffeur \u00b7 414-775-0019", "Limo and fleet line", "tel:+14147750019"]]], ["Pick AVA Face & Voice", "$0 casting board", [["Casting board", "8 faces \u00b7 6 voices \u00b7 4 demos", "https://aivoiceagency.ai/preview-casting/"]]], ["Live /for/ Avatar Deal Rooms", "Private \u00b7 hidden from search", [["Roger \u00b7 avatar closer room", "aivoiceagency.ai/for/roger/", "https://aivoiceagency.ai/for/roger/"], ["Kewaskum Vet", "aivoiceagency.ai/for/kewaskum-vet/", "https://aivoiceagency.ai/for/kewaskum-vet/"], ["Sunburst Ski Area", "aivoiceagency.ai/for/sunburst/", "https://aivoiceagency.ai/for/sunburst/"], ["Max Limousine", "aivoiceagency.ai/for/max-limousine/", "https://aivoiceagency.ai/for/max-limousine/"], ["Pinnacle Car Services", "aichauffeur.ai/for/pinnacle/", "https://aichauffeur.ai/for/pinnacle/"], ["LandJet", "aichauffeur.ai/for/landjet/", "https://aichauffeur.ai/for/landjet/"]]], ["Roger Paver Mockup", "Kept as is", [["Roger paver mockup", "aivoiceagency.ai/proposal/roger/", "https://aivoiceagency.ai/proposal/roger/"]]], ["3 Public Sites + Booking", "What customers see", [["AI Voice Agency", "aivoiceagency.ai", "https://aivoiceagency.ai/"], ["AI Chauffeur", "aichauffeur.ai", "https://aichauffeur.ai/"], ["AI100X", "ai100x.ai", "https://ai100x.ai/"], ["Book a Discovery Call", "aivoiceagency.ai/book", "https://aivoiceagency.ai/book"], ["Command Board \u00b7 Live Builder", "aivoiceagency.ai/command-board/#live-builder", "https://aivoiceagency.ai/command-board/#live-builder"]]]];
  function allLinksCard() {
    var kids = [h("h2", { text: "All My Links" }), h("p", { class: "note", text: "Every live and preview link. One tap each. Also at aivoiceagency.ai/look with no passcode." })];
    ALL_LINKS.forEach(function (g) {
      kids.push(h("h3", { class: "al-h", text: g[0] }));
      kids.push(h("div", { class: "grid cols3" }, g[2].map(function (x) { var a = linkRow(x[0], x[1], x[2]); if (/^tel:/.test(x[2])) { a.removeAttribute("target"); a.removeAttribute("rel"); } return a; })));
    });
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
  RENDER.pulse = function (v) {
    var q = (CFG.quick || []).map(function (x) { return linkRow(x.label, x.sub, x.url); });
    v.appendChild(h("div", { class: "wrap" }, [
      h("section", { class: "sec", "aria-label": "Inbox and drafts" }, [h("button", { type: "button", class: "ibstrip", id: "pz-inbox", onclick: function () { show("inbox"); } }, [
        h("span", null, ["Inbox / Drafts", h("small", { id: "pz-inbox-sub", text: "Checking for new messages…" })]), svg(CHEV)])]),
      h("section", { class: "sec", id: "pz-visits-sec" }, [
        h("div", { class: "rowhead" }, [h("h2", { text: "Live visitor & room opens" }), h("span", { class: "pill", id: "pz-vlive" }, [h("i"), "Checking"])]),
        h("div", { class: "stats", id: "pz-vstats" }),
        h("h3", { class: "subhead", text: "AI Referrals & Phone Taps" }),
        h("div", { class: "stats", id: "pz-vai" }),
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
      sec("Systems", [h("div", { class: "grid cols", id: "pz-sys" })]),
      sec("Quick links", [h("div", { class: "grid cols3" }, q)])
    ]));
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
      var ab = CFG.aiBaseline;
      if (ab && ab.rows) sys.appendChild(h("div", { class: "card" }, [
        h("div", { class: "rowhead" }, [h("h3", { text: "AI search baseline" }), pill("ok", ab.asOf)]),
        h("p", { class: "sub", text: "Google AI Overviews and AI Mode · " + ab.range })
      ].concat(ab.rows.map(function (r) {
        return h("p", { class: "sub", text: r.name + ": " + (r.clicks == null ? r.top : nfmt(r.clicks) + " clicks · " + nfmt(r.impressions) + " views · " + r.ctr + " · " + r.share + " · top " + r.top) });
      })).concat([h("p", { class: "sub", text: "Snapshot, read only." })])));
    }).catch(function () { if (rb) rb.textContent = "Refresh"; var s = $("pz-sites"); if (s && !s.querySelector(".card")) { s.textContent = ""; s.appendChild(h("p", { class: "skel", text: "No connection. Tap Refresh." })); } });
  }

  /* ---------- 2 · Inbox / Drafts (Dec 20 2026, /api/hq?op=responder-feed) ----------
     Staged AI replies and Gmail drafts. Nothing here sends: copy the reply, or open the thread and send it yourself. */
  var inboxTimer = 0, inboxOn = false;
  var CH = { SMS: "Text", WHATSAPP: "WhatsApp", IG_DM: "Instagram DM", FB_DM: "Facebook DM", GBP: "Google Profile", FORM: "Site form", EMAIL: "Email", UNKNOWN: "Unknown channel" };
  var BN = { ava: "AI Voice Agency", aic: "AI Chauffeur", ai100x: "AI100X" };
  var KN = { SALES_OR_DEMO_INQUIRY: "Sales or demo inquiry", WARM_PROSPECT_OR_PARTNER: "Warm prospect or partner", OTHER_HUMAN_NOTE: "Personal note" };
  /* One Inbox poll for the whole app (BOX-008): every 30 seconds on every tab, Pulse included, so the badge and the Pulse line
     stay fresh. It stops while the page is hidden and starts again when you come back. startInbox always clears the old
     timer first, so there is never more than one. */
  function stopInbox() { clearInterval(inboxTimer); inboxTimer = 0; }
  function startInbox() { stopInbox(); if (!inboxOn || document.hidden) return; loadInbox(); inboxTimer = setInterval(loadInbox, 30000); }
  document.addEventListener("visibilitychange", startInbox);
  function pauseClock(ms) { return new Date(ms).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" }); }
  function inboxCount(c) {
    var n = (c.needs || 0) + (c.staged || 0) + (c.gmail || 0), b = $("tab-inbox-n"), s = $("pz-inbox-sub");
    if (b) { b.hidden = !n; b.textContent = n > 99 ? "99+" : String(n); b.setAttribute("aria-label", n + " waiting"); }
    if (s) s.textContent = n ? (c.needs || 0) + " need you · " + (c.staged || 0) + " staged replies · " + (c.gmail || 0) + " Gmail drafts" : "All clear. New messages show here.";
  }
  function ibCard(x) {
    var gm = x.kind === "gmail-draft";
    var kids = [
      h("div", { class: "rowhead" }, [h("h3", { text: BN[x.brand] + " · " + (CH[x.channel] || x.channel), translate: "no" }), x.needs && !gm ? pill("bad", "Needs you") : pill("ok", gm ? "Gmail draft ready" : "Staged reply")]),
      h("p", { class: "sub", text: vclock(x.at) + " · " + (gm ? (KN[x.route] || "Email") : x.route === "escalate" ? "Why: " + x.why : "Answer: " + x.why) + (x.test ? " · TEST" : "") })
    ];
    /* The 24-hour AI pause shows only while it runs. After its end time the chip is gone on the next read. */
    if (x.pausedUntil > Date.now()) kids.push(h("p", { class: "sub" }, [pill("warn", "AI paused until " + pauseClock(x.pausedUntil))]));
    if (x.channel === "UNKNOWN") kids.push(h("p", { class: "sub", text: "The sender did not name the channel. Open the thread and answer by hand." }));
    if (x.inbound) kids.push(h("p", { class: "lbl", text: "They wrote" }), h("p", { class: "ibtext", text: x.inbound }));
    if (x.reply) kids.push(h("p", { class: "lbl", text: gm ? "Draft in Gmail" : "Drafted reply" }), h("p", { class: "ibtext ibreply", text: x.reply }));
    else if (x.owner) kids.push(h("p", { class: "ibtext ibreply", text: x.owner }));
    kids.push(h("p", { class: "sub", text: x.guard ? "Guardrail 0/0 pass" : "Guardrail fixed: " + (x.trips || []).join(", ") }));
    var btns = [];
    if (x.reply) btns.push(copyBtn("Copy Reply", x.reply, "btn-pri"));
    if (x.url) btns.push(ext(h("a", { class: "btn", href: x.url, text: gm ? "Open Gmail Thread" : "Open GHL Thread" })));
    btns.push(h("button", { type: "button", class: "btn", text: x.reviewed ? "Mark not reviewed" : "Mark reviewed", onclick: function () {
      api("responder-review", { id: x.id, action: x.reviewed ? "unreviewed" : "reviewed" }).then(function (r) { if (r.j.ok) { toast(x.reviewed ? "Back in the list" : "Reviewed"); loadInbox(); } else toast("That did not save. Try again."); });
    } }));
    kids.push(h("div", { class: "ibbtns" }, btns));
    return h("article", { class: "ibcard" + (x.needs && !gm ? " needs" : "") + (x.reviewed ? " rev" : "") }, kids);
  }
  function loadInbox() {
    if (!CFG) return;
    api("responder-feed").then(function (x) {
      if (x.status === 401) return;
      if (!x.j.ok) return;
      var j = x.j, items = j.items || [], c = j.counts || {};
      inboxCount(c);
      var box = $("ib-cols"); if (!box) return;
      $("ib-mode").textContent = ""; $("ib-mode").appendChild(h("i")); $("ib-mode").appendChild(document.createTextNode(j.mode || "STAGE-A DRAFT MODE · 0 AUTO-SENDS"));
      var open = items.filter(function (i) { return !i.reviewed; }), rev = items.filter(function (i) { return i.reviewed; });
      box.textContent = "";
      [["Needs Shane", open.filter(function (i) { return i.needs && i.kind !== "gmail-draft"; }), "No VIP messages waiting."],
        ["Staged replies", open.filter(function (i) { return !i.needs && i.kind !== "gmail-draft"; }), "No staged replies waiting."],
        ["Gmail drafts", open.filter(function (i) { return i.kind === "gmail-draft"; }), "No Gmail drafts waiting."]].forEach(function (g) {
        box.appendChild(h("section", { class: "ibcol", "aria-label": g[0] }, [h("div", { class: "rowhead" }, [h("h3", { text: g[0] }), h("span", { class: "pill", text: String(g[1].length) })])]
          .concat(g[1].length ? g[1].map(ibCard) : [h("p", { class: "skel", text: g[2] })])));
      });
      var rb = $("ib-rev"); rb.textContent = "";
      if (rev.length) rb.appendChild(h("details", null, [h("summary", { class: "btn", text: "Reviewed (" + rev.length + ")" }), h("div", { class: "ibcols", style: "margin-top:10px" }, rev.map(ibCard))]));
      $("ib-note").textContent = (j.stored ? "Last 50 cards. " : "Saved store not connected, so this shows recent cards only. ") + "Nothing here sends a message. Checked " + new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) + ".";
    }).catch(function () { var n = $("ib-note"); if (n) n.textContent = "No connection. It tries again in 30 seconds."; });
  }
  RENDER.inbox = function (v) {
    v.appendChild(h("div", { class: "wrap" }, [
      h("section", { class: "sec" }, [
        h("div", { class: "ibhead" }, [h("h2", { text: "Inbox / Drafts" }), h("span", { class: "pill ok", id: "ib-mode" }, [h("i"), "STAGE-A DRAFT MODE · 0 AUTO-SENDS"])]),
        h("p", { class: "note", text: "Copy a reply or open the thread, then send it yourself. Gmail drafts wait in the business inbox." }),
        h("div", { class: "ibcols", id: "ib-cols" }, [h("p", { class: "skel", text: "Reading your inbox…" })]),
        h("div", { id: "ib-rev" }),
        h("p", { class: "note", id: "ib-note", text: "" })
      ])
    ]));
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
  function clock() { return new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); }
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
        at = clock(); stamp.textContent = "Checked " + at + ".";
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
        if (s) { if (now !== seen) { draw(s); seen = now; } at = clock(); stamp.textContent = "Refreshed " + at + "."; }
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
      if (x.status === 200 && x.j.ok) start(x.j.config); else { clearTok(); showLock(); }
    }).catch(function () { $("lock-sub").textContent = "Enter your passcode"; lockMsg("No connection. Try again."); });
  }
})();
