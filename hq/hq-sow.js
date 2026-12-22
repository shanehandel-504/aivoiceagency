/* AVA HQ · Scope of Work form + one-page print (BOX-018, Dec 22 2026) · vanilla JS, no packages.
   Rendering only. The words come from /api/hq after the passcode, so nothing here holds an agreement or a price floor.
   What you type stays in this page's memory: it is never saved, sent or posted. The launchpad file carries this same script. */
(function (root) {
  "use strict";
  var TOK = /\{\{(\w+)\}\}/g;
  function num(v) { var n = parseFloat(String(v == null ? "" : v).replace(/[$,¢\s]/g, "")); return isFinite(n) && n >= 0 ? n : null; }
  function cash(n) { return n.toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); }
  function val(sow, v, k) {
    if (k === "due") { var s = num(v.setup); return s == null ? "" : cash(s + 497); }
    var f = sow.fields.filter(function (x) { return x.k === k; })[0] || {}, raw = v[k];
    if (f.kind === "check") return !!raw;
    if (f.kind === "money") { var n = num(raw); return n == null ? "" : cash(n); }
    if (f.kind === "cents") { var c = num(raw); return c == null ? "" : String(c); }
    return String(raw == null ? "" : raw).trim();
  }
  /* one line -> parts: { t } plain · { b } bold · { k } a blank or its value */
  function parts(line) {
    var out = [], bold = false;
    line.split("**").forEach(function (chunk, i) {
      bold = i % 2 === 1; var last = 0; TOK.lastIndex = 0;
      chunk.replace(TOK, function (m, k, at) { if (at > last) out.push({ t: chunk.slice(last, at), b: bold }); out.push({ k: k, b: bold }); last = at + m.length; return m; });
      if (last < chunk.length) out.push({ t: chunk.slice(last), b: bold });
    });
    return out;
  }
  function plain(sow, line, v, blank, strong) {
    var s = parts(line).map(function (p) {
      if (p.t != null) return p.b && strong ? "**" + p.t + "**" : p.t;
      var x = val(sow, v, p.k); if (x === true) return "[x]"; if (x === false) return "[ ]";
      return x || blank(p.k);
    }).join("");
    return strong ? s.replace(/\*\*\*\*/g, "") : s;
  }
  function lines(sow, v, o) {
    var B = o.blank, S = !!o.md, H = S ? "**" : "", out = [];
    function L(s) { out.push(plain(sow, s, v, B, S)); }
    out.push((S ? "# " : "") + sow.title, "", sow.sub, "");
    sow.head.forEach(function (row) { row.forEach(function (c) { out.push((S ? "- " : "") + H + c[0] + ":" + H + " " + plain(sow, c[1], v, B, S)); }); });
    sow.sections.forEach(function (s, i) {
      out.push("", (S ? "### " : "") + (i + 1) + " · " + s.t, "");
      s.p.forEach(function (p) { if (S) out.push("- " + plain(sow, p, v, B, S)); else L(p.replace(/\*\*/g, "")); });
      if (s.initials) out.push((S ? "- " : "") + "Client initials: ________");
    });
    out.push("", (S ? "### " : "") + "Signatures", "");
    sow.signs.forEach(function (r) { out.push((S ? "- " : "") + r.map(function (c) { return plain(sow, c, v, B, false) + ": ______________"; }).join("   ")); });
    return out;
  }
  function text(sow, v) { return lines(sow, v || {}, { blank: function () { return "__________"; } }).join("\n").replace(/\n{3,}/g, "\n\n") + "\n"; }

  /* ---------- paper ---------- */
  function el(tag, cls, kids) { var e = document.createElement(tag); if (cls) e.className = cls; (kids || []).forEach(function (c) { if (c != null) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); }); return e; }
  function put(sow, box, line, v) {
    if (/\}\}$/.test(line)) box.classList.add("sow-fill");   /* a line that ends in a blank runs to the edge of the paper */
    parts(line).forEach(function (p) {
      var n;
      if (p.t != null) n = document.createTextNode(p.t);
      else {
        var x = val(sow, v, p.k), f = sow.fields.filter(function (y) { return y.k === p.k; })[0] || {};
        if (typeof x === "boolean") { n = el("i", "sow-tick" + (x ? " on" : "")); n.setAttribute("aria-label", x ? "chosen" : "not chosen"); }
        else if (x) n = el("span", "sow-val", [x]);
        else { n = el("span", "sow-gap"); n.style.minWidth = (f.w || 6) + "em"; }
      }
      box.appendChild(p.b ? el("b", "", [n]) : n);
    });
    return box;
  }
  function sheet(sow, v) {
    var s = el("article", "sow-paper", [el("header", "", [el("h1", "", [sow.title]), el("p", "", [sow.sub])])]);
    var hd = el("div", "sow-head"); sow.head.forEach(function (row) { row.forEach(function (c) { hd.appendChild(put(sow, el("p", row.length === 1 ? "wide" : "", [el("b", "", [c[0] + ": "])]), c[1], v)); }); }); s.appendChild(hd);
    var ol = el("ol", "sow-secs"); sow.sections.forEach(function (x) {
      var li = el("li", "", [el("h2", "", [x.t, x.initials ? el("span", "sow-ini", ["Client initials ", el("span", "sow-gap")]) : null])]);
      x.p.forEach(function (p) { li.appendChild(put(sow, el("p"), p, v)); }); ol.appendChild(li);
    }); s.appendChild(ol);
    var sg = el("div", "sow-signs"); sow.signs.forEach(function (r) { r.forEach(function (c, i) { sg.appendChild(put(sow, el("p", r.length === 2 && !i ? "wide" : ""), c, v)); }); }); s.appendChild(sg);
    return s;
  }
  var was = null;
  function clear() { var s = document.getElementById("sow-sheet"); if (s) s.parentNode.removeChild(s); document.documentElement.classList.remove("sow-print"); if (was != null) { document.title = was; was = null; } }
  function print(sow, v) {
    clear();
    var s = el("div", "", [sheet(sow, v)]); s.id = "sow-sheet"; document.body.appendChild(s);
    document.documentElement.classList.add("sow-print"); was = document.title;
    document.title = sow.title + (val(sow, v, "client") ? " · " + val(sow, v, "client") : "");
    /* a phone prints in the background, so the page is put back on the next tap, not on a timer */
    setTimeout(function () { document.addEventListener("pointerdown", clear, { once: true, capture: true }); }, 0);
    window.print();
  }

  /* ---------- form ---------- */
  function mount(box, sow, opt) {
    opt = opt || {}; var v = {}, inputs = {}, btn = opt.btn || "btn", pri = opt.pri || "btn-pri", say = opt.say || function () {};
    function b(label, cls, fn) { var x = el("button", cls, [label]); x.type = "button"; x.addEventListener("click", function () { fn(x); }); return x; }
    var due = el("p", "sow-due"), warn = el("p", "sow-warn"); due.setAttribute("role", "status"); warn.setAttribute("role", "status");
    function paint() {
      var s = num(v.setup), r = num(v.rate);
      due.textContent = s == null ? "Due on Day 1: One-Time Setup + $497." : "Due on Day 1: $" + cash(s) + " + $497 = $" + cash(s + 497) + ".";
      var f = opt.floors, low = f && (v.brand === f.fleetBrand ? f.fleet : f.trade);
      warn.textContent = r != null && low && r < low.min ? "Below your floor for this line: " + low.band + "." : r != null && r < 1 ? "Type cents, like 45. Not 0.45." : "";
      warn.hidden = !warn.textContent;
    }
    var grid = el("div", "sow-form");
    sow.fields.forEach(function (f) {
      var id = (opt.id || "sow") + "-" + f.k, i, wrap;
      if (f.kind === "select") { i = el("select"); f.opts.forEach(function (o) { i.appendChild(el("option", "", [o])); }); v[f.k] = f.opts[0]; }
      else { i = el("input"); i.type = f.kind === "check" ? "checkbox" : f.kind === "money" || f.kind === "cents" ? "text" : f.kind || "text"; if (f.kind === "money" || f.kind === "cents") i.inputMode = "decimal"; i.autocomplete = "off"; if (f.ph) i.placeholder = f.ph; }
      i.id = id; inputs[f.k] = i;
      i.addEventListener(f.kind === "check" || f.kind === "select" ? "change" : "input", function () { v[f.k] = f.kind === "check" ? i.checked : i.value; paint(); });
      var lab = el("label", "", [f.l]); lab.htmlFor = id;
      wrap = f.kind === "check" ? el("div", "sow-f sow-c", [i, lab]) : el("div", "sow-f" + (f.wide ? " sow-w" : ""), [lab, i]);
      grid.appendChild(wrap);
    });
    box.appendChild(grid); box.appendChild(due); box.appendChild(warn);
    box.appendChild(el("div", "sow-btns", [
      b("Print or save as PDF", btn + " " + pri, function () { print(sow, v); }),
      b("Copy the words", btn, function (x) { (opt.copy || function (t) { if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { say("Copied"); }, function () { say("Copy did not work"); }); })(text(sow, v), x); }),
      b("Print a blank one", btn, function () { print(sow, {}); }),
      b("Clear", btn, function () { Object.keys(inputs).forEach(function (k) { var i = inputs[k]; if (i.type === "checkbox") { i.checked = false; v[k] = false; } else if (i.tagName === "SELECT") { i.selectedIndex = 0; v[k] = i.value; } else { i.value = ""; v[k] = ""; } }); clear(); paint(); say("Cleared"); })
    ]));
    paint();
  }
  var api = { mount: mount, text: text, lines: lines, sheet: sheet, print: print, clear: clear };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.SOW = api;
})(this);
