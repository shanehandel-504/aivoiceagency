#!/usr/bin/env python3
"""Build the staged after-call visual map draft: preview-unified/visual-map/index.html

Draft only. It is a noindex page with demo data, so the layout can be reviewed on a phone.
The live after-call page flow is not touched by this file. Run: python3 tools/visual_map_preview.py
"""
import html, json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
E = html.escape
V = "20261212u"

L1 = "Level 1 · Instant Live Transfer"
L2 = "Level 2 · Live Transfer With a 10-Second Heads-Up"
L3 = "Level 3 · Smart AI Live Transfer"

# node = (title, body, meta, phase, kind)   kind: "" | "ok" (a booked / connected outcome) | "dark"
TIERS = [
    dict(
        id="single_shop", tab="One Location", name="Northside Heating", sub="One shop, one main number. Demo company.",
        offer=["$497/month + talk time", "Month to month", "Keep your existing phone number", "System Dashboard included · Custom company & department dashboards available"],
        flow=[
            [("A call comes in on your existing business number", "", "")],
            [("Your team is free", "Your staff answers like always.", ""), ("Busy, after hours or the weekend", "AVA picks up in your business name.", "")],
            [("Wants an appointment or estimate", "Checks open slots and books your calendar during the call.", "ok"),
             ("Has an everyday question", "Answers from your approved hours, service area and prices.", ""),
             ("Urgent, or asks for a person", L2 + ".", "")],
            [("Your team picks up", "They already know who is calling and why.", "ok"), ("Nobody is free", "AVA comes back to the caller and sets a priority callback.", "")],
            [("Owner text + System Dashboard", "Recording, transcript, booked slot and talk-time meter for every call.", "dark")],
        ],
        zones=[
            ("Zone 1 · Your front door", [
                ("Your existing number", "You keep your number. Turn on busy, no-answer and after-hours forwarding to AVA. Turn it off any time.", "Phase 1 · included in $497/month + talk time", 1, ""),
                ("Your company brain", "Your real hours, your service area, your approved prices and answers. Built around how your business runs.", "Phase 1 · set up on your call", 1, ""),
            ]),
            ("Zone 2 · What AVA does on the call", [
                ("Books the calendar", "Checks your open slots and sets the appointment while the caller is still on the phone.", "Phase 1", 1, "ok"),
                ("Answers everyday questions", "Hours, service area, prices you approved. A clean note is saved for your team.", "Phase 1", 1, ""),
            ]),
            ("Zone 3 · When a caller needs a person", [
                (L1, "The caller asks for a person. The call goes straight to your team. No hold.", "Phase 2", 2, ""),
                (L2, "A short hold. Your team gets a 10-second heads-up on who is calling and why. If nobody is free, AVA comes back to the caller.", "Phase 2", 2, ""),
            ]),
            ("Zone 4 · What you see", [
                ("Owner text after each call", "A short text with what the caller needed and what happened.", "Phase 1", 1, ""),
                ("System Dashboard", "Included with $497/month + talk time. Calls, recordings, transcripts, appointments and your talk-time meter.", "Phase 1", 1, "dark"),
                ("Office & Department Dashboards", "Custom build · scoped on your call.", "Phase 3", 3, ""),
            ]),
        ],
        phases=["Phase 1 · Missed calls, nights & weekends", "Phase 2 · Live Transfer", "Phase 3 · More screens"],
    ),
    dict(
        id="multi_location", tab="Multi-Location", name="Lakeshore Home Services", sub="Four locations on one shared company brain. Demo company.",
        offer=["$497/month + talk time", "Up to 10 specialist agents on one shared brain", "Keep every location's phone number", "System Dashboard included · Custom company & department dashboards available", "Office & Department Dashboards · Custom build · scoped on your call"],
        flow=[
            [("Calls come in on every location's existing number", "", "")],
            [("One shared company brain", "Works out which location and which kind of call. No phone menus.", "")],
            [("New job or estimate", "Books the right location's calendar.", "ok"),
             ("Question about an open job", "Answers from that location's notes and logs it.", ""),
             ("Asks for a person", "Picks the right Live Transfer level for that call.", "")],
            [(L1, "Straight to the right desk.", ""), (L2, "Heads-up first. AVA comes back if nobody answers.", ""), (L3, "A heads-up made for that call.", "")],
            [("One screen per location, one for the office", "Every call, quote, and transfer lands on one live screen.", "dark")],
        ],
        zones=[
            ("Zone 1 · Every front door", [
                ("Each location's number", "Every location keeps its own local number and forwards busy, no-answer and after-hours calls.", "Phase 1", 1, ""),
                ("Smart call routing", "Callers just say what they need. The shared brain finds the right location and desk.", "Phase 1", 1, ""),
            ]),
            ("Zone 2 · Specialist agents", [
                ("Appointment setter", "Books the right location's calendar during the call.", "Phase 1", 1, "ok"),
                ("Dispatch and service desk", "Takes the details for an open job and routes it to the right desk.", "Phase 2", 2, ""),
                ("Form and ad lead callback", "Calls back new form leads fast, only when the lead ticked the consent box.", "Phase 2", 2, ""),
            ]),
            ("Zone 3 · Live Transfer", [
                (L1, "Simple asks go straight to the right desk. No hold.", "Phase 2", 2, ""),
                (L2, "Short hold, 10-second heads-up for your team, and AVA comes back to the caller if nobody answers.", "Phase 2", 2, ""),
                (L3, "For upset callers, VIPs and tricky problems. Your team gets a heads-up made for that call.", "Phase 2", 2, ""),
            ]),
            ("Zone 4 · Dashboards", [
                ("System Dashboard", "Included with $497/month + talk time.", "Phase 1", 1, ""),
                ("Office & Department Dashboards", "A screen for each team: dispatch, sales, billing, support. Custom build · scoped on your call.", "Phase 3", 3, ""),
                ("Pro Executive Command Dashboard", "One owner screen across every location. Custom build · scoped on your call.", "Phase 3", 3, "dark"),
            ]),
        ],
        phases=["Phase 1 · First location", "Phase 2 · Live Transfer & callbacks", "Phase 3 · Every location & dashboards"],
    ),
    dict(
        id="enterprise_dealership", tab="15-Store Dealer Group", name="15-Store Dealer Group", sub="Sales, service, parts and a central appointment team. Demo company.",
        offer=["Shared company brain · $497/month + talk time to start on store one", "Keep every store's local phone numbers", "System Dashboard included · Custom company & department dashboards available", "Office & Department and Pro Executive Command Dashboards · Custom build · scoped on your call"],
        flow=[
            [("15 store main lines", "Overflow, nights and closed days.", ""), ("Consented web and ad lead forms", "Only leads who ticked the consent box.", ""), ("Website chat and talk box", "", "")],
            [("Central AI phone room · one shared dealer group brain", "Finds the store and the department in plain English. No “press 1” phone menus.", "")],
            [("Sales", "Confirms the model and trade interest. Books the showroom visit.", "ok"),
             ("Ad form lead", "Fast callback on consented leads. Says up front it is an AI phone agent.", "ok"),
             ("Service and recall", "Books the bay and texts the appointment.", "ok"),
             ("Parts", "Takes the part ask and routes it to the counter.", "")],
            [(L1, "Parts and cashier counter.", ""), (L2, "Service advisor or appointment team.", ""), (L3, "Sales desk or store manager.", ""),
             ("Nobody is free", "AVA comes back to the caller and sets a priority callback.", "")],
            [("Store and department dashboards", "Sales, service and parts each get a live screen.", ""), ("Pro Executive Command Dashboard", "All 15 stores on one owner screen.", "dark")],
        ],
        zones=[
            ("Zone 1 · 15-store front door", [
                ("15 existing local numbers", "Every store keeps its numbers. No number moves.", "Phase 1 · store one first", 1, ""),
                ("Website talk and chat box", "Shoppers type or talk at the top of the site.", "Phase 2", 2, ""),
                ("Smart call routing", "Callers say what they need. The shared brain finds the store and department.", "Phase 1", 1, ""),
            ]),
            ("Zone 2 · Department appointment setters", [
                ("Sales appointment setter", "Confirms the vehicle and trade interest and books the showroom visit.", "Phase 2", 2, "ok"),
                ("Consented ad-lead callback", "Calls new form leads back fast, only with consent on file, and says up front it is an AI phone agent.", "Phase 2", 2, ""),
                ("Service bay booker", "Books maintenance and recall visits and texts the appointment.", "Phase 1", 1, "ok"),
                ("Parts counter screener", "Takes the part ask and sends it to the counter or the quote log.", "Phase 2", 2, ""),
            ]),
            ("Zone 3 · Live Transfer", [
                (L1, "Parts and cashier calls go straight through.", "Phase 2", 2, ""),
                (L2, "The advisor hears who is calling, the vehicle and the need before the call connects.", "Phase 2", 2, ""),
                (L3, "The manager gets a heads-up made for that call: upset callers, VIPs and big-ticket deals.", "Phase 2", 2, ""),
                ("Comes back to the caller", "If nobody answers, AVA comes back to the caller and sets a priority callback.", "Phase 2", 2, ""),
            ]),
            ("Zone 4 · Dealership dashboards", [
                ("System Dashboard", "Included with $497/month + talk time.", "Phase 1", 1, ""),
                ("Office & Department Dashboards", "Live screens for sales, service lane, parts and the appointment team. Custom build · scoped on your call.", "Phase 3", 3, ""),
                ("Pro Executive Command Dashboard", "All 15 stores, calls and appointments on one owner screen. Custom build · scoped on your call.", "Phase 3", 3, "dark"),
            ]),
        ],
        phases=["Phase 1 · One flagship store", "Phase 2 · Live Transfer & callbacks", "Phase 3 · All 15 stores & command dashboard"],
    ),
]

RECAP = dict(
    q=[("What the caller needed", "No heat. The furnace will not start."),
       ("When they need it", "Today, before the kids get home."),
       ("What happened", "Appointment set for today, 4:00 PM. Owner text sent.")],
    steps=["Open your System Dashboard to hear the recording.", "Pick the Live Transfer level you want for urgent calls.", "Book your AVA Discovery Call and we map the rest of your calls."],
)

ARROW = '<svg class="vm-arrow" viewBox="0 0 24 28" aria-hidden="true"><path d="M12 1v22M5 17l7 7 7-7" vector-effect="non-scaling-stroke"/></svg>'

CSS = """
.vm{padding:36px 0 96px}
.vm h1{font-size:clamp(28px,4.2vw,48px);max-width:20ch}
.vm .lead{margin-top:12px}
.vm-note{margin-top:18px;border-radius:0 8px 8px 0;padding:10px 14px;border-left:3px solid var(--acc);background:#fff;font-size:15px;font-weight:500;color:var(--ink);max-width:70ch}
.vm-row{display:flex;flex-wrap:wrap;gap:8px;min-width:0}
.vm .chip{white-space:normal;text-align:left;max-width:100%}
.vm-tiers{margin-top:28px}
.vm-card{margin-top:20px;background:#fff;border:1px solid var(--rule);border-radius:var(--r-card);padding:18px}
@media (min-width:1024px){.vm-card{padding:28px}}
.vm-card h2{font-size:clamp(20px,2.4vw,28px)}
.vm-card .vm-sub{margin-top:6px;color:var(--body);font-size:16px}
.vm-recap{display:grid;gap:12px;margin:18px 0 0}
@media (min-width:860px){.vm-recap{grid-template-columns:repeat(3,minmax(0,1fr))}}
.vm-recap div{border:1px solid var(--rule);border-radius:var(--r-tile);padding:14px;background:var(--day)}
.vm-recap dt{font-family:var(--mono);font-size:12px;font-weight:500;letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}
.vm-recap dd{margin:6px 0 0;font-size:16px;font-weight:600;color:var(--ink);line-height:1.35}
.vm-steps{margin:18px 0 0;padding:0;list-style:none;counter-reset:s;display:grid;gap:8px}
.vm-steps li{counter-increment:s;display:flex;gap:12px;align-items:flex-start;font-size:16px;color:var(--ink)}
.vm-steps li::before{content:counter(s);flex:none;width:26px;height:26px;border-radius:50%;background:var(--ink);color:#fff;font-size:13px;font-weight:600;display:grid;place-items:center}
.vm-head{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:16px}
.vm-offer{margin:16px 0 0;padding:0;list-style:none;display:flex;flex-wrap:wrap;gap:6px 18px;font-size:14px;font-weight:500;color:var(--ink)}
.vm-offer li{display:flex;align-items:center;gap:8px}
.vm-offer li::before{content:"";width:6px;height:6px;border-radius:50%;background:var(--acc)}
.vm-panel{margin-top:20px}
.vm-flow{display:grid;justify-items:center;gap:0}
.vm-frow{display:grid;gap:10px;width:100%;grid-template-columns:1fr}
@media (min-width:860px){.vm-frow{grid-template-columns:repeat(var(--n),minmax(0,1fr));max-width:calc(var(--n)*300px)}}
.vm-node{display:block;width:100%;text-align:left;border:1.5px solid var(--ctl);border-radius:var(--r-tile);background:#fff;padding:12px 14px;min-height:48px;font:inherit;color:var(--ink);cursor:pointer}
.vm-node b{display:block;font-size:15px;line-height:1.3;font-weight:600}
.vm-node span{display:block;margin-top:4px;font-size:14px;line-height:1.4;color:var(--body)}
.vm-node.ok{border-color:#16A34A;background:#ECFDF5}
.vm-node.ok b{color:#065F46}
.vm-node.dark{background:var(--obs);border-color:var(--obs)}
.vm-node.dark b{color:#fff}.vm-node.dark span{color:#D5D9E2}
.vm-node:hover,.vm-node.sel{border-color:var(--ink);outline:2px solid var(--ink);outline-offset:1px}
.vm-arrow{width:24px;height:28px;margin:6px 0;fill:none;stroke:#1D4ED8;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.vm-tools{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px}
.vm-zoom{display:inline-flex;align-items:center;gap:8px}
.vm-zoom button{width:48px;height:48px;border-radius:50%;border:1.5px solid var(--ctl);background:#fff;font-size:22px;line-height:1;color:var(--ink);cursor:pointer}
.vm-zoom span{font-family:var(--mono);font-size:13px;min-width:44px;text-align:center;color:var(--muted)}
.vm-stage{display:grid;gap:16px;background-color:#F8FAFC;background-image:radial-gradient(#CBD5E1 1px,transparent 1px);background-size:20px 20px;border:1px solid var(--rule);border-radius:var(--r-card);padding:14px}
@media (min-width:1024px){.vm-stage{grid-template-columns:minmax(0,1fr) 320px;align-items:start}}
.vm-stage>*{min-width:0}
.vm-scroll{overflow:auto;min-width:0}
.vm-card,.vm-tier{min-width:0}.vm-head>div{min-width:0}
.vm-canvas{display:grid;gap:14px}
@media (min-width:860px){.vm-canvas{grid-template-columns:repeat(2,minmax(0,1fr))}}
.vm-zone{border:1px dashed var(--ctl);border-radius:var(--r-tile);padding:12px;background:rgba(255,255,255,.72)}
.vm-zone h3{font-family:var(--mono);font-size:12px;font-weight:500;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);margin-bottom:10px}
.vm-zone .vm-node+.vm-node{margin-top:8px}
.vm-canvas[data-phase="1"] .vm-node:not([data-p="1"]),.vm-canvas[data-phase="2"] .vm-node:not([data-p="2"]),.vm-canvas[data-phase="3"] .vm-node:not([data-p="3"]){opacity:.4}
.vm-drawer{background:#fff;border:1px solid var(--rule);border-radius:var(--r-tile);padding:16px}
@media (min-width:1024px){.vm-drawer{position:sticky;top:16px}}
.vm-drawer .dtag{font-family:var(--mono);font-size:12px;font-weight:500;letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}
.vm-drawer h3{margin-top:8px;font-size:19px;line-height:1.25}
.vm-drawer p{margin-top:8px;font-size:16px;color:var(--body)}
.vm-drawer .meta{margin-top:12px;padding-top:12px;border-top:1px solid var(--rule);font-size:14px;font-weight:500;color:var(--ink)}
.vm-phases{margin:16px 0 0;padding:0;list-style:none;display:grid;gap:8px}
@media (min-width:860px){.vm-phases{grid-template-columns:repeat(3,minmax(0,1fr))}}
.vm-phases li{border:1px solid var(--rule);border-radius:var(--r-tile);padding:12px 14px;background:#fff;font-size:15px;font-weight:600;color:var(--ink)}
.vm-src{display:none}
[hidden]{display:none!important}
@media print{
  .t27 .nav,.vm-tiers,.vm-tabs,.vm-tools,.vm-note,.vm-cta{display:none!important}
  .vm{padding:0}.vm-card{border:0;padding:0;break-inside:avoid}
  .vm-panel[hidden]{display:block!important}
  .vm-tier[hidden]{display:none!important}
  .vm-canvas{zoom:1!important}.vm-node{break-inside:avoid}
}
"""

JS = """
(function(){
  var root=document.getElementById('vm');if(!root)return;
  function all(s,c){return [].slice.call((c||root).querySelectorAll(s));}
  function press(list,on){list.forEach(function(b){var y=b===on;b.setAttribute('aria-pressed',String(y));b.classList.toggle('on',y);});}
  var tierBtns=all('[data-tier]');
  tierBtns.forEach(function(b){b.addEventListener('click',function(){press(tierBtns,b);all('.vm-tier').forEach(function(t){t.hidden=t.id!=='tier-'+b.dataset.tier;});});});
  all('.vm-tier').forEach(function(t){
    var tabs=all('[role="tab"]',t),panels=all('.vm-panel',t),canvas=t.querySelector('.vm-canvas'),ro=t.querySelector('.vm-zoom span'),scale=1;
    tabs.forEach(function(b){b.addEventListener('click',function(){tabs.forEach(function(x){var y=x===b;x.setAttribute('aria-selected',String(y));x.classList.toggle('on',y);});panels.forEach(function(p){p.hidden=p.dataset.view!==b.dataset.view;});});});
    var ph=all('[data-phase]',t).filter(function(e){return e.tagName==='BUTTON';});
    ph.forEach(function(b){b.addEventListener('click',function(){press(ph,b);canvas.dataset.phase=b.dataset.phase;});});
    all('[data-zoom]',t).forEach(function(z){z.addEventListener('click',function(){scale=Math.min(1.25,Math.max(0.75,+(scale+(+z.dataset.zoom)).toFixed(2)));canvas.style.zoom=scale;ro.textContent=Math.round(scale*100)+'%';});});
    var d=t.querySelector('.vm-drawer');
    t.addEventListener('click',function(e){var n=e.target.closest('.vm-node');if(!n||!d)return;all('.vm-node.sel',t).forEach(function(x){x.classList.remove('sel');});n.classList.add('sel');
      d.querySelector('.dtag').textContent=n.dataset.tag||'How it works';d.querySelector('h3').textContent=n.dataset.title;d.querySelector('p').textContent=n.dataset.body||'';d.querySelector('.meta').textContent=n.dataset.meta||'';
      if(n.closest('.vm-flow')){var wb=tabs.filter(function(x){return x.dataset.view==='board';})[0];if(wb)wb.click();}
      if(window.innerWidth<1024)d.scrollIntoView({block:'nearest',behavior:'smooth'});});
  });
  var pr=document.getElementById('vm-print');if(pr)pr.addEventListener('click',function(){window.print();});
})();
"""


def node(t, body, kind, meta="", phase="", tag=""):
    return ('<button type="button" class="vm-node%s" data-title="%s" data-body="%s" data-meta="%s" data-tag="%s"%s><b>%s</b>%s</button>'
            % ((" " + kind) if kind else "", E(t, True), E(body, True), E(meta, True), E(tag, True), (' data-p="%d"' % phase) if phase else "", E(t), ("<span>%s</span>" % E(body)) if body else ""))


def mermaid(t):
    out = ["flowchart TD"]
    prev = None
    for i, row in enumerate(t["flow"]):
        ids = []
        for j, (title, _b, _k) in enumerate(row):
            nid = "N%d_%d" % (i, j)
            out.append('    %s["%s"]' % (nid, title.replace('"', "'")))
            ids.append(nid)
        if prev:
            out.append("    %s --> %s" % (" & ".join(prev), " & ".join(ids)))
        prev = ids
    return "\n".join(out)


def tier(t, first):
    o = ['<section class="vm-tier" id="tier-%s"%s>' % (t["id"], "" if first else " hidden")]
    o.append('<div class="vm-card"><div class="vm-head"><div><p class="eye"><span class="live-dot"></span>Built around how your business runs</p><h2 style="margin-top:10px">Your Call &amp; Live Transfer Map · %s</h2><p class="vm-sub">%s</p></div>' % (E(t["name"]), E(t["sub"])))
    o.append('<div class="vm-row vm-tabs" role="tablist" aria-label="Map view"><button type="button" class="chip on" role="tab" aria-selected="true" data-view="flow">Call-Flow Map</button><button type="button" class="chip" role="tab" aria-selected="false" data-view="board">Interactive Whiteboard</button></div></div>')
    o.append('<ul class="vm-offer">%s</ul>' % "".join("<li>%s</li>" % E(x) for x in t["offer"]))
    # view 1
    o.append('<div class="vm-panel" data-view="flow"><div class="vm-flow">')
    for i, row in enumerate(t["flow"]):
        if i:
            o.append(ARROW)
        o.append('<div class="vm-frow" style="--n:%d">%s</div>' % (len(row), "".join(node(a, b, k, tag="Call-flow step") for a, b, k in row)))
    o.append('</div><script type="text/plain" class="vm-src">%s</script></div>' % E(mermaid(t)))
    # view 2
    o.append('<div class="vm-panel" data-view="board" hidden><div class="vm-tools"><div class="vm-row" role="group" aria-label="Show one rollout phase"><button type="button" class="chip on" data-phase="all" aria-pressed="true">All Phases</button>%s</div>'
             % "".join('<button type="button" class="chip" data-phase="%d" aria-pressed="false">%s</button>' % (i + 1, E(p)) for i, p in enumerate(t["phases"])))
    o.append('<div class="vm-zoom" aria-label="Zoom"><button type="button" data-zoom="-0.25" aria-label="Zoom out">−</button><span>100%</span><button type="button" data-zoom="0.25" aria-label="Zoom in">+</button></div></div>')
    o.append('<div class="vm-stage"><div class="vm-scroll"><div class="vm-canvas" data-phase="all">')
    for zt, nodes in t["zones"]:
        o.append('<div class="vm-zone"><h3>%s</h3>%s</div>' % (E(zt), "".join(node(a, b, k, m, p, zt) for a, b, m, p, k in nodes)))
    zi = [n for n in t["zones"][2][1] if n[0] == L2][0]
    o.append('</div></div><aside class="vm-drawer" aria-live="polite"><span class="dtag">Tap any box to see how it works</span><h3>%s</h3><p>%s</p><div class="meta">%s</div></aside></div>' % (E(zi[0]), E(zi[1]), E(zi[2])))
    o.append('<ul class="vm-phases">%s</ul></div>' % "".join("<li>%s</li>" % E(p) for p in t["phases"]))
    o.append('</div></section>')
    return "".join(o)


def page():
    o = ['<!doctype html><html lang="en" data-brand="ava"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
         '<title>After-Call Visual Map · Draft | AI Voice Agency</title><meta name="robots" content="noindex, nofollow">',
         '<meta name="description" content="Draft of the after-call visual map: recap card, call-flow map and interactive whiteboard.">',
         '<link rel="preload" href="/fonts/geist-variable.woff2" as="font" type="font/woff2" crossorigin>',
         '<link rel="stylesheet" href="/css/theme-2027.css?v=%s"><style>%s</style></head><body class="t27">' % (V, CSS),
         '<header class="nav"><div class="wrap"><a class="brand" href="/preview-unified/" aria-label="AI Voice Agency">AI VOICE AGENCY</a><nav aria-label="Main"><a class="btn pri" href="/book?brand=ava">Book Discovery Call</a></nav></div></header>',
         '<main class="band b-day vm" id="vm"><div class="wrap">',
         '<p class="eye">After-call page · draft with demo data</p><h1 style="margin-top:12px">Your call, mapped on one screen.</h1>',
         '<p class="lead">After a call, the owner gets one link. It shows what the caller needed, what happened, and how every call can run from here.</p>',
         '<p class="vm-note">Draft for review. Demo companies and demo call details. The live after-call page is unchanged.</p>',
         '<div class="vm-card"><h2>Three things from this call</h2><dl class="vm-recap">%s</dl><h2 style="margin-top:22px;font-size:19px">Your next three steps</h2><ol class="vm-steps">%s</ol></div>'
         % ("".join("<div><dt>%s</dt><dd>%s</dd></div>" % (E(a), E(b)) for a, b in RECAP["q"]), "".join("<li>%s</li>" % E(s) for s in RECAP["steps"])),
         '<div class="vm-row vm-tiers" role="group" aria-label="Pick a business size">%s<button type="button" class="chip" id="vm-print">Save / Print PDF</button></div>'
         % "".join('<button type="button" class="chip%s" data-tier="%s" aria-pressed="%s">%s</button>' % (" on" if i == 0 else "", t["id"], "true" if i == 0 else "false", E(t["tab"])) for i, t in enumerate(TIERS))]
    for i, t in enumerate(TIERS):
        o.append(tier(t, i == 0))
    o.append('<div class="cta vm-cta" style="margin-top:28px"><a class="btn pri" href="tel:+14142408930">Call AVA Live — 414-240-8930</a><a class="btn sec" href="/book?brand=ava">Book My AVA Discovery Call</a></div>')
    o.append('</div></main><script>%s</script></body></html>' % JS)
    return "\n".join(o)


if __name__ == "__main__":
    s = page()
    # Same draft at two noindex paths: /visual-map/ (Dec 12) and /your-call-map/ (Wave 2 brief name).
    for sub in ("visual-map", "your-call-map"):
        d = os.path.join(ROOT, "preview-unified", sub)
        os.makedirs(d, exist_ok=True)
        open(os.path.join(d, "index.html"), "w", encoding="utf-8").write(s)
        print("wrote preview-unified/%s/index.html" % sub, len(s))
