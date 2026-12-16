#!/usr/bin/env python3
"""unified_preview.py · builds the two noindex 2027 color-band previews from one template.

    python3 tools/unified_preview.py

Writes:
  preview-unified/index.html            (aivoiceagency.ai/preview-unified/ · GT3 Vermilion)
  ai100x/preview-unified/index.html     (ai100x.ai/preview-unified/ · Wall Street Cobalt)
and copies the shared stylesheet, scripts and fonts next to the AI100X page, because
ai100x.ai is served from the ai100x/ folder and cannot read the parent site's files.

Never hand-edit the two output pages. Change this file and run it again.
Both pages stay noindex, out of sitemap.xml and the llms files, and unlinked from live pages.
"""
import html, json, math, os, shutil, hashlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V = "20261213v32"

CHECK = '<svg viewBox="0 0 16 16"><path d="M3 8.5l3.2 3.2L13 4.8"/></svg>'
PLAY = '<svg class="ic i1" viewBox="0 0 16 16"><path d="M4 1.8v12.4l10-6.2z"/></svg><svg class="ic i2" viewBox="0 0 16 16"><path d="M3 2h3.6v12H3zM9.4 2H13v12H9.4z"/></svg><svg class="hr" viewBox="0 0 56 56"><circle cx="28" cy="28" r="26"/></svg>'
I_PHONE = '<svg viewBox="0 0 20 20"><path d="M5 3h3l1.5 4-2 1.2a11 11 0 0 0 4.3 4.3L13 10.5l4 1.5v3a2 2 0 0 1-2 2A12 12 0 0 1 3 5a2 2 0 0 1 2-2z"/></svg>'
I_MIC = '<svg viewBox="0 0 20 20"><rect x="7.5" y="2.5" width="5" height="9" rx="2.5"/><path d="M4.5 9.5a5.5 5.5 0 0 0 11 0M10 15v2.5"/></svg>'
I_BACK = '<svg viewBox="0 0 20 20"><path d="M5 3h3l1.5 4-2 1.2a11 11 0 0 0 4.3 4.3L13 10.5l4 1.5v3a2 2 0 0 1-2 2A12 12 0 0 1 3 5a2 2 0 0 1 2-2z"/><path d="M17 3l-4.5 4.5M12.5 4v3.5H16"/></svg>'
I_CLOCK = '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="7"/><path d="M10 6v4l2.6 1.6"/></svg>'
I_BRAIN = '<svg viewBox="0 0 20 20"><path d="M10 2.5l1.8 4.7 4.7 1.8-4.7 1.8L10 15.5l-1.8-4.7L3.5 9l4.7-1.8zM15.5 14v3M14 15.5h3"/></svg>'
I_CHAT = '<svg viewBox="0 0 20 20"><path d="M4 4h12v9H9l-3.5 3v-3H4z"/><path d="M7.5 8.5h5"/></svg>'
I_CAL = '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="4.5" width="14" height="12" rx="2"/><path d="M3 8.5h14M7 2.5v4M13 2.5v4M7.500 12.5l1.8 1.8 3.4-3.6"/></svg>'
I_SWAP = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 7h11l-3-3M17 13H6l3 3"/></svg>'
I_TEXT = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4h12v9H9l-3.5 3v-3H4z"/><path d="M8.5 7v3.5l3-1.750z"/></svg>'

L2 = "Live Transfer With a 10-Second Heads-Up: the caller goes on a short hold, and your team gets a 10-second heads-up on who is calling and why before the call connects. If nobody is free, {A} comes back to the caller."

def cards(b):
    A = b["agent"]
    c = [
        dict(id="cost", t="What does it cost?", k=["cost", "price", "much", "497", "pay", "pricing", "fee"],
             a="$497/month + talk time. Month to month. Keep your existing phone number. One-time setup is scoped on your call and put in writing before you start.", f=["talk", "setup", "stop"]),
        dict(id="number", t="Do I keep my phone number?", k=["number", "contract", "port", "forward", "keep"],
             a="You keep your number and forward it to us. There is no contract. It is month to month, and you can turn it off any time.", f=["cost", "stop"]),
        dict(id="person", t="What if a caller wants a person?", k=["person", "human", "urgent", "upset", "someone", "real"],
             a=L2.format(A=A), f=["levels", "busy"], flow=1),
        dict(id="levels", t="Live Transfer options", k=["transfer", "level", "options", "heads-up", "vip"],
             a="Three Live Transfer options. Level 1 · Instant Live Transfer: straight to your team, no hold. Level 2 · Live Transfer With a 10-Second Heads-Up: a short hold while your team hears who is calling and why. Level 3 · Smart AI Live Transfer: " + A + " reads the whole conversation and gives your team a heads-up made for that call.", f=["person", "cost"], flow=1),
        dict(id="booking", t="Can it set appointments on my calendar?", k=["book", "calendar", "appointment", "schedule", "slot"],
             a=A + " checks your open slots, pulls your rates, books the job and updates your software during the call.", f=["software", "after"], flow=0),
        dict(id="missed", t="What happens when I miss a call?", k=["miss", "after hours", "night", "weekend", "voicemail", "closed"],
             a=A + " backs up your staff on missed calls, nights and weekends. It answers, takes the details and books the job. You can start small, with a simple missed-call and voicemail catcher.", f=["booking", "after"], flow=0),
        dict(id="leads", t="Can it call back new leads fast?", k=["lead", "follow", "form", "ad ", "callback", "call back", "5-second", "speed"],
             a="Add a second agent on the same brain. It calls your new web and ad leads right away and follows up by text.", f=["agents", "cost"]),
        dict(id="busy", t="What if every line is busy?", k=["busy", "overflow", "rush", "hold", "same time", "lines"],
             a="When your lines are busy, " + A + " picks up. It answers multiple callers at the same time. Zero hold music.", f=["person", "missed"], flow=0),
        dict(id="routing", t="Can it send calls to the right person?", k=["department", "right person", "menu", "press 1", "route", "wrong"],
             a="Callers just say what they need. No “press 1, press 2” phone menus. " + A + " sends each call to the right person on your team.", f=["levels"], flow=1),
        dict(id="talk", t="How does talk time work?", k=["talk time", "minute", "meter", "usage", "flat"],
             a="Talk time works like your electric or water meter. You pay for the minutes your agents are on the phone. Slow months stay small. Unlike an electric bill, a bigger talk-time bill means more booked jobs.", f=["extras", "agents"]),
        dict(id="extras", t="If I add options, does my bill jump?", k=["jump", "extra", "add more", "options"],
             a="No. Every agent and option runs on the same usage meter. Heavier extras, like studio voices or extra languages, add a few cents a minute. Not $2 a minute.", f=["talk", "cost"]),
        dict(id="setup", t="What does the one-time setup cover?", k=["setup", "build", "start", "launch", "how long"],
             a="We build " + A + " around your business: your name, your prices, your hours, your calendar and your software. We run practice calls and fix what fails before a customer calls. The setup price is scoped on your call and put in writing before you start.", f=["cost", "test"]),
        dict(id="after", t="What do I see after every call?", k=["see", "dashboard", "screen", "recording", "transcript", "after every call", "text me"],
             a="Every call lands on your Basic Dashboard: a live list of your calls, a recording of each call, a transcript, the appointments " + A + " set and a talk-time meter. It is included free with $497/month + talk time.", f=["office", "cost"], flow=2),
        dict(id="agents", t="How do more agents or locations work?", k=["agents", "locations", "location", "multiple", "stores", "multi", "specialist"],
             a="One $497 a month service fee runs your shared company brain and can power up to 10 specialist agents. Each agent you add has a one-time setup fee, scoped on a call. All your agents share one usage meter.", f=["talk", "stop"]),
        dict(id="stop", t="Can I pause or stop?", k=["pause", "stop", "cancel", "quit", "turn it off", "exit"],
             a="Pause an agent and its usage drops to $0. To stop, give 30 days’ written notice. We export all your leads, data and recordings to you.", f=["number", "cost"]),
        dict(id="software", t="Does it work with my software?", k=["software", "crm", "tools", "connect", "sync"],
             a=A + " puts the job in the software you already use. It checks your open slots and updates your software during the call.", f=["booking", "setup"]),
        dict(id="voice", t="Voices, languages and noise", k=["voice", "language", "spanish", "accent", "noise", "sound"],
             a="Pick a studio-quality voice. Add more languages when your callers need them. It cuts road and shop noise, with no awkward pauses.", f=["extras"]),
        dict(id="repeat", t="Does it remember repeat callers?", k=["repeat", "remember", "history", "again"],
             a="One shared history across calls and texts, so repeat callers do not start over.", f=["after"]),
        dict(id="playbook", t="Will it say things my way?", k=["script", "playbook", "word for word", "my way", "say"],
             a="It follows your exact playbook. It says your required lines word for word and talks in a natural way everywhere else.", f=["setup", "test"]),
        dict(id="test", t="How do you test it?", k=["test", "practice", "spike", "ready", "volume"],
             a="We run practice calls before a single customer calls, and we fix what fails. It answers multiple callers at the same time, so a call spike does not put anyone on hold.", f=["setup"]),
        dict(id="area", t="Does it check my service area?", k=["service area", "address", "zone", "miles", "drive", "map", "zip"],
             a=A + " checks the caller’s address and the drive from your shop before it books. Try it yourself in the map box just below this one.", f=["booking"]),
        dict(id="trade", t="Built for my kind of business", k=["plumb", "hvac", "heating", "roof", "electric", "vet", "clinic", "dental", "auto", "dealership", "shop", "contractor"],
             a="Built around how your business runs: your hours, your service area, your prices. " + A + " backs up your staff on missed calls, overflow, nights and weekends, sets the appointment and puts it on your calendar.", f=["booking", "area", "cost"], flow=0),
        dict(id="office", t="Dashboards and office AI", k=["office", "department", "executive", "command", "consult", "250"],
             a="Basic Dashboard: included free with $497/month + talk time. Office & Department Dashboards and the Pro Executive Command Dashboard: custom build, scoped on your call. Want a plan first? Book the $250 Pro AI Setup Consultation.", f=["after", "cost"]),
        dict(id="limo", t="Limo, black car and charter", k=["limo", "chauffeur", "black car", "charter", "fleet", "airport"],
             a="Limo, black car and charter fleets run on AI Chauffeur, our sister site at aichauffeur.ai. Same team, same $497/month + talk time.", f=["cost"]),
    ]
    for o in b.get("card_over", []):
        for i, x in enumerate(c):
            if x["id"] == o["id"]:
                c[i] = o
                break
        else:
            c.append(o)
    return c

# ---- Dec 13 2026 · 2027 UI: emerald LIVE 24/7 orb badge + brand thinking spinners (preview pages only)
UI27 = ('<style>'
  '.t27 .eye.live27{display:inline-flex;align-items:center;gap:12px;padding:8px 16px 8px 8px;border-radius:999px;background:rgba(16,185,129,.10);border:1px solid rgba(16,185,129,.35);color:#047857;font-weight:600;letter-spacing:.04em;font-size:12.5px;line-height:1.3}'
  '.t27 .orb27{position:relative;flex:none;width:22px;height:22px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#6EE7B7,#10B981 55%,#047857);box-shadow:0 0 0 3px rgba(16,185,129,.18)}'
  '.t27 .orb27 i{position:absolute;inset:-5px;border-radius:50%;border:2px solid rgba(16,185,129,.55)}'
  'body.t27.motion-ok .orb27{animation:o27p 1.8s ease-in-out infinite}'
  'body.t27.motion-ok .orb27 i{animation:o27h 1.8s ease-out infinite}'
  '@keyframes o27p{0%,100%{transform:scale(1)}50%{transform:scale(1.12)}}'
  '@keyframes o27h{0%{transform:scale(.7);opacity:.9}100%{transform:scale(1.7);opacity:0}}'
  '.t27 .sp27{width:28px;height:28px;flex:none;overflow:visible}'
  '.t27 .think.busy .sp27 .w{animation:s27w .9s ease-in-out infinite;transform-box:fill-box;transform-origin:center}'
  '.t27 .think.busy .sp27 .rot{animation:s27r 2.4s linear infinite;transform-origin:20px 20px}'
  '.t27 .think.busy .sp27 .n{animation:s27n 1.2s ease-in-out infinite}'
  '.t27 .think.busy .sp27 .l{stroke-dasharray:4 4;animation:s27l .8s linear infinite}'
  '@keyframes s27w{0%,100%{transform:scaleY(.35)}50%{transform:scaleY(1)}}'
  '@keyframes s27r{to{transform:rotate(360deg)}}'
  '@keyframes s27n{0%,100%{opacity:.3}50%{opacity:1}}'
  '@keyframes s27l{to{stroke-dashoffset:-8}}'
  '@media (prefers-reduced-motion:reduce){.t27 .orb27,.t27 .orb27 i,.t27 .sp27 *{animation:none!important}}'
  '</style>')
def _wave():
    bars = []
    for k in range(12):
        a = k * math.pi / 6
        x, y = 20 + 13 * math.sin(a), 20 - 13 * math.cos(a)
        h = (4, 7, 5, 8)[k % 4]
        bars.append('<rect class="w" x="%.2f" y="%.2f" width="2.4" height="%d" rx="1.2" transform="rotate(%d %.2f %.2f)" style="animation-delay:%.2fs"/>' % (x - 1.2, y - h / 2, h, k * 30, x, y, k * .075))
    return ('<svg class="sp27" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="none" stroke="#E63926" stroke-opacity=".18" stroke-width="1.5"/>'
            '<g class="rot"><path d="M20 2a18 18 0 0 1 18 18" fill="none" stroke="#E63926" stroke-width="2" stroke-linecap="round"/></g>'
            '<g fill="#E63926">' + "".join(bars) + '</g><circle cx="20" cy="20" r="3" fill="#E63926"/></svg>')
def _switch():
    pts = [(8, 8), (20, 6), (32, 8), (6, 20), (34, 20), (8, 32), (20, 34), (32, 32)]
    lines = "".join('<line class="l" x1="20" y1="20" x2="%d" y2="%d" style="animation-delay:%.2fs"/>' % (x, y, k * .1) for k, (x, y) in enumerate(pts))
    nodes = "".join('<circle class="n" cx="%d" cy="%d" r="2.6" style="animation-delay:%.2fs"/>' % (x, y, k * .15) for k, (x, y) in enumerate(pts))
    return ('<svg class="sp27" viewBox="0 0 40 40" aria-hidden="true"><rect x="1" y="1" width="38" height="38" rx="9" fill="none" stroke="#0052FF" stroke-opacity=".2" stroke-width="1.5"/>'
            '<g stroke="#0052FF" stroke-width="1.3" stroke-linecap="round">' + lines + '</g><g fill="#0052FF">' + nodes + '</g>'
            '<rect x="15" y="15" width="10" height="10" rx="2.5" fill="#0052FF"/></svg>')
SPIN = {"ava": _wave(), "x": _switch()}

BRANDS = {
    "ava": dict(
        out="preview-unified/index.html", brand="ava", host="aivoiceagency.ai", name="AI Voice Agency", mark='AI Voice Agency', agent="AVA",
        css="/css/theme-2027.css", js="/assets/js/", fonts="/fonts/", audio="/audio/samples/v4/", home="/", site="",
        talk_src="/js/desktop-call.js", theme="#F8F9FA",
        title="2027 preview · AI Voice Agency",
        eye="LIVE 24/7 · AVA AI PHONE AGENT · FIRST RING", spin="ava",
        h1="Answers your phones. Sets appointments. Backs up your team 24/7.",
        lead="Built around how your business runs — your hours, your service area, your prices.",
        book="/book?brand=ava", book_label="Book My AVA Discovery Call",
        pills=[("Plumbing & HVAC", "I run a plumbing and HVAC company. How would AVA help?", "trade"), ("Roofing & Electrical", "I run a roofing and electrical company. How would AVA help?", "trade"), ("Vet & Local Clinic", "I run a vet clinic. How would AVA help?", "trade"), ("Auto & Dealership", "I run an auto shop. How would AVA help?", "trade"), ("Live Transfer Options", "What are the Live Transfer options?", "levels")],
        config=False,
        map_h2="See how it checks a caller’s address and your service area before booking.",
        map_p="Pick a caller. You see the address check, the drive from the shop and whether the job is inside the service area. It is the same check AVA runs before it sets the appointment.",
        map_mode="zone", map_label="Caller address",
        board_h="Northside Heating", board=[("BOOKED", True, "No heat, furnace will not start", "Today, 4:00 PM"), ("LIVE TRANSFER", False, "Caller asked for the office", "Level 2 · connected"), ("QUOTE", False, "Water heater swap", "Sent by text")],
        hear_p="Five recorded calls. Press play.",
        calls=[("limousine", "Limousine", "Airport trip taken, trip sheet sent"), ("plumbing", "Plumbing", "Urgent leak, visit booked"), ("heating", "Heating and cooling", "No-heat call, same-day slot"), ("dental", "Dental", "New patient, appointment booked"), ("transfer", "A caller who needs a person", "Live Transfer With a 10-Second Heads-Up")],
        teach=None,
        close_h="Twenty minutes. We map your calls.", close_p="The AVA Discovery Call. You talk, we map every kind of call you get.",
        consult_h="Already running AVA? Need help setting up AI for your office?",
        price_eye="AVA · Built around how your business runs",
        callback_note="Want to hear it right now? Call 414-240-8930 and AVA picks up on the first ring.",
    ),
    "ai100x": dict(
        out="ai100x/preview-unified/index.html", brand="ai100x", host="ai100x.ai", name="AI100X", mark='AI100<i>X</i>', agent="The AI",
        css="theme-2027.css", js="", fonts="fonts/", audio="https://aivoiceagency.ai/audio/samples/v4/", home="/", site="https://aivoiceagency.ai",
        talk_src="", theme="#F4F6FA",
        title="2027 preview · AI100X",
        eye="LIVE 24/7 · AI100X MULTI-LOCATION PHONE ROOM & 5-SEC CALLBACK", spin="x",
        h1="Every location answered. Every ad lead called back in 5 seconds.",
        lead="Multi-Location Phone Rooms: one shared AI brain answers every store line 24/7. 5-Second Ad-Lead Callbacks: new web and ad leads who ask for a call get one in about 5 seconds. One $497/month + talk time plan.",
        book="https://aivoiceagency.ai/book?brand=ai100x", book_label="Book My AVA Discovery Call",
        pills=[("4–15 Store Dealership", "I run a dealership group with 4 to 15 stores. How would this work?", "agents"), ("5-Second Ad-Lead Callback", "How does the 5-second ad-lead callback work?", "leads"), ("Multi-Location Trades", "I run a trades company with several locations. How would this work?", "agents"), ("Executive Command Dashboard", "What is the Executive Command Dashboard?", "office")],
        config=True,
        map_h2="See how one shared brain routes callers to the nearest location.",
        map_p="Pick a caller. The shared brain finds the closest store, shows the drive, and names the desk that gets the Live Transfer.",
        map_mode="branch", map_label="Caller city or address",
        board_h="4-store auto group", board=[("BOOKED", True, "Service bay · Waukesha store", "Tue, 8:00 AM"), ("LIVE TRANSFER", False, "Sales floor · West Bend store", "Level 3 · connected"), ("CALLBACK", False, "New ad lead asked for a call", "Called back in seconds")],
        hear_p="Five recorded calls. Press play.",
        calls=[("plumbing", "Plumbing", "Urgent leak, visit booked"), ("heating", "Heating and cooling", "No-heat call, same-day slot"), ("dental", "Dental", "New patient, appointment booked"), ("limousine", "Limousine", "Airport trip taken, trip sheet sent"), ("transfer", "A caller who needs a person", "Live Transfer With a 10-Second Heads-Up")],
        teach=[("Multi-location AI phone rooms", "One shared company brain answers every location’s line. Callers say what they need and reach the right store and the right desk. No phone menus."),
               ("5-second ad-lead callbacks", "A new form or ad lead gets a call in about 5 seconds, while they are still looking at your page. Only leads who ticked a box asking for the call. The agent says up front that it is an automated AI phone agent."),
               ("Office AI systems", "Your notes, prices and how-to steps in one place your team can type or talk to. Built for voice AI customers, once the phones are running."),
               ("Executive Command Dashboards", "One screen for the owner: every call, appointment and transfer across every location. Custom build · scoped on your call.")],
        close_h="Twenty minutes. We map your phone room.", close_p="The AVA Discovery Call. You talk, we map every line, lead source and location.",
        consult_h="Want the plan before the build?",
        price_eye="AI100X · One shared brain, one plan",
        callback_note="Want to hear it right now? Call 414-240-8930 and it picks up on the first ring.",
        card_over=[
            dict(id="leads", t="How does the 5-second callback work?", k=["lead", "follow", "form", "ad ", "callback", "call back", "5-second", "speed"],
                 a="A new form or ad lead gets a call in about 5 seconds, while they are still looking at your page. It only calls leads who ticked a box asking for the call, and it says up front that it is an automated AI phone agent.", f=["agents", "cost"]),
            dict(id="agents", t="How do more agents or locations work?", k=["agents", "locations", "location", "multiple", "stores", "multi", "specialist", "dealership", "rooftop", "group"],
                 a="One $497 a month service fee runs your shared company brain and can power up to 10 specialist agents. Each agent you add has a one-time setup fee, scoped on a call. All your agents share one usage meter, and every location’s callers reach the right store and the right desk.", f=["levels", "office", "talk"]),
            dict(id="area", t="How does it pick the right location?", k=["nearest", "closest", "which store", "address", "zone", "miles", "drive", "map", "zip"],
                 a="The shared brain checks where the caller is and finds the closest location, then books there or sends a Live Transfer to that store’s desk. Try it in the map box just below this one.", f=["agents", "levels"]),
        ],
    ),
}

# ---------------------------------------------------------------- isometric city (the $0 map)
TW, TH, N, OX, OY = 56, 28, 14, 400, 34

def iso(i, j, z=0):
    return (OX + (i - j) * TW / 2, OY + (i + j) * TH / 2 - z)

def pts(ps):
    return " ".join("%.1f,%.1f" % p for p in ps)

def rnd(i, j, salt=""):
    return int(hashlib.md5(("%d:%d:%s" % (i, j, salt)).encode()).hexdigest()[:6], 16) / 0xFFFFFF

def city(home, pins, zone_r, homes=None):
    """home=(i,j) · pins=[(id,label,(i,j),from_ij)] · homes=[(label,(i,j))] extra always-on pins."""
    o = ['<svg class="iso" viewBox="0 0 800 480" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Drawn map of the service area"><g class="cam">']
    a, b_, c_, d = iso(0, 0), iso(N, 0), iso(N, N), iso(0, N)
    o.append('<polygon class="slab-l" points="%s"/>' % pts([d, c_, (c_[0], c_[1] + 14), (d[0], d[1] + 14)]))
    o.append('<polygon class="slab-r" points="%s"/>' % pts([b_, c_, (c_[0], c_[1] + 14), (b_[0], b_[1] + 14)]))
    o.append('<polygon class="slab" points="%s"/>' % pts([a, b_, c_, d]))
    roads = [2, 5, 9, 12]
    for r in roads:
        cls = "st m" if r in (5, 9) else "st"
        p, q = iso(r + .5, 0), iso(r + .5, N); o.append('<path class="%s" d="M%.1f %.1fL%.1f %.1f"/>' % (cls, p[0], p[1], q[0], q[1]))
        p, q = iso(0, r + .5), iso(N, r + .5); o.append('<path class="%s" d="M%.1f %.1fL%.1f %.1f"/>' % (cls, p[0], p[1], q[0], q[1]))
    if zone_r:
        cx, cy = iso(*home)
        o.append('<ellipse class="zone" cx="%.1f" cy="%.1f" rx="%.1f" ry="%.1f"/>' % (cx, cy, zone_r * TW * .7071, zone_r * TH * .7071))
    for s in range(2 * N - 1):
        for i in range(N):
            j = s - i
            if j < 0 or j >= N or i in roads or j in roads:
                continue
            r = rnd(i, j)
            if r < .16:
                continue
            centre = 1 - min(1, math.hypot(i - home[0], j - home[1]) / 8)
            h = 6 + r * 20 + centre * centre * 46 * rnd(i, j, "h")
            m = .16
            p00, p10, p11, p01 = iso(i + m, j + m), iso(i + 1 - m, j + m), iso(i + 1 - m, j + 1 - m), iso(i + m, j + 1 - m)
            up = lambda p: (p[0], p[1] - h)
            o.append('<polygon class="bl" points="%s"/>' % pts([p01, p11, up(p11), up(p01)]))
            o.append('<polygon class="br" points="%s"/>' % pts([p10, p11, up(p11), up(p10)]))
            o.append('<polygon class="bt" points="%s"/>' % pts([up(p00), up(p10), up(p11), up(p01)]))
    data = {}
    for pid, label, ij, frm in pins:
        x0, y0 = iso(*frm); x1, y1 = iso(*ij)
        mx, my = (x0 + x1) / 2, (y0 + y1) / 2 - 46 - abs(x1 - x0) * .12
        o.append('<path class="route" id="route-%s" pathLength="1" d="M%.1f %.1fQ%.1f %.1f %.1f %.1f"/>' % (pid, x0, y0, mx, my, x1, y1))
        data[pid] = dict(x=round(x1, 1), y=round(y1, 1), hx=round(x0, 1), hy=round(y0, 1))
    def pin(cls, pid, label, ij, r=7):
        x, y = iso(*ij)
        end = x > 560
        ishome = "home" in cls
        tx, ty, anc = ((-12 if end else 12), -30, (' text-anchor="end"' if end else "")) if ishome else (0, -48, ' text-anchor="middle"')
        return ('<g class="pin %s"%s transform="translate(%.1f %.1f)"><path d="M0 0V-30"/><circle class="%s" cy="-34" r="%d"/><text x="%d" y="%d"%s>%s</text></g>'
                % (cls, (' id="pin-%s"' % pid) if pid else "", x, y, "h" if ishome else "c", r, tx, ty, anc, html.escape(label)))
    for label, ij in (homes or []):
        o.append(pin("home", "", label, ij))
    for pid, label, ij, frm in pins:
        o.append(pin("", pid, label, ij))
    o.append("</g></svg>")
    hx, hy = iso(*home)
    return "".join(o), data, (round(hx, 1), round(hy, 1))

def ava_map():
    H = (6.5, 6.5)
    W, S = (-.7071, .7071), (.7071, .7071)
    def at(d, v):
        n = math.hypot(*v); return (H[0] + d * v[0] / n, H[1] + d * v[1] / n)
    spots = [("brookfield", "Brookfield, WI", 15, 21, at(2.5, W), 43.0606, -88.1065),
             ("waukesha", "Waukesha, WI", 19, 25, at(3.2, (-.3, 1)), 43.0117, -88.2315),
             ("racine", "Racine, WI", 29, 35, at(4.9, (1, .55)), 42.7261, -87.7829),
             ("lakecountry", "Lake Country, WI", 34, 40, at(5.6, (-1, .25)), 43.1117, -88.4993),
             ("madison", "Madison, WI", 79, 80, at(6.4, W), 43.0731, -89.4012)]
    svg, xy, home = city(H, [(s[0], s[1].split(",")[0], s[4], H) for s in spots], 4.2, homes=[("Shop", H)])
    presets = {s[0]: dict(addr=s[1], miles=s[2], minutes=s[3], lat=s[5], lng=s[6], **xy[s[0]]) for s in spots}
    cfg = dict(mode="zone", api="/api/maps-quote", acc="#E63926", radius=25, shop=dict(label="Milwaukee, WI", lat=43.0389, lng=-87.9065, x=home[0], y=home[1]),
               words=dict(inside="Inside Service Area — Ready to Set Appointment", outside="Outside the service area · Owner gets a text"), presets=presets)
    chips = [(s[0], s[1]) for s in spots]
    help_ = "Example shop: Milwaukee, WI, with a 25-mile service area. Built for HVAC, plumbing, electrical and every field trade. Your own area goes in when we build your AI phone agent."
    return svg, cfg, chips, help_

def x_map():
    stores = {"Milwaukee": ((8.2, 6.2), 43.0389, -87.9065), "Waukesha": ((5.2, 8.6), 43.0117, -88.2315), "West Bend": ((5.6, 3.0), 43.4253, -88.1834), "Madison": ((1.6, 10.4), 43.0731, -89.4012)}
    callers = [("brookfield", "Brookfield, WI", "Waukesha", 7, 13, (6.4, 7.6), 43.0606, -88.1065, "Level 2 Live Transfer · service desk"),
               ("kewaskum", "Kewaskum, WI", "West Bend", 8, 12, (5.0, 1.6), 43.5208, -88.2290, "Level 1 Live Transfer · parts counter"),
               ("sunprairie", "Sun Prairie, WI", "Madison", 12, 19, (2.6, 8.8), 43.1836, -89.2137, "Level 3 Live Transfer · sales floor"),
               ("wauwatosa", "Wauwatosa, WI", "Milwaukee", 6, 13, (7.2, 7.0), 43.0495, -88.0076, "Level 2 Live Transfer · service desk")]
    svg, xy, home = city((6.5, 6.5), [(c[0], c[1].split(",")[0], c[5], stores[c[2]][0]) for c in callers], 0, homes=[(k + " store", v[0]) for k, v in stores.items()])
    presets = {c[0]: dict(addr=c[1], miles=c[3], minutes=c[4], branch=c[2] + " store", transfer=c[8], lat=c[6], lng=c[7], **xy[c[0]]) for c in callers}
    cfg = dict(mode="branch", api="https://aivoiceagency.ai/api/maps-quote", acc="#0052FF", radius=25, shop=dict(label="the Milwaukee store", lat=43.0389, lng=-87.9065, x=home[0], y=home[1]),
               words=dict(inside="Inside the service area — ready to set the appointment", outside="Outside the service area · Owner gets a text"), presets=presets)
    chips = [(c[0], "Caller in " + c[1].split(",")[0]) for c in callers]
    help_ = "Example group: four Wisconsin stores on one shared brain. Miles and minutes are rounded. Your own locations go in when we build your AI phone agents."
    return svg, cfg, chips, help_

# ---------------------------------------------------------------- page
E = html.escape

def page(b):
    A = b["agent"]
    cs = cards(b)
    pains = [("busy", "Cover calls when we are busy"), ("missed", "Cover nights and weekends"), ("booking", "Set appointments on our calendar"), ("person", "Connect urgent callers with Live Transfer"), ("leads", "Call back new form leads fast"), ("after", "Give me one screen for every call")]
    data = dict(
        steps=["Connecting to Calendar...", "Checking Area & Pricing...", "Live Transfer Ready"],
        placeholders=["Ask anything about your phones…", "How does %s back up my team when every line is busy?" % ("AVA" if b["brand"] == "ava" else "it"), "What happens when a caller wants to talk to a person?", "How do I keep my existing phone number?", "How does talk time work across multiple agents or locations?", "What do I see on my phone and dashboard after every call?"],
        cards=cs,
        fallback="That one is best answered on a real call. Call 414-240-8930 and ask it out loud, or book your AVA Discovery Call and we will map it to your business.",
        fallbackUps=["cost", "person", "number"],
        capped="That is a lot of questions for one visit. The fastest answers now: call 414-240-8930, or book your AVA Discovery Call.",
        callbackNote=b["callback_note"])
    svg, mcfg, chips, mhelp = ava_map() if b["brand"] == "ava" else x_map()
    tel = '<a class="btn pri" href="tel:+14142408930" data-event="tel_tap_%s">Call AVA Live — 414-240-8930</a>'
    bk = '<a class="btn sec" href="' + b["book"] + '" data-event="book_click_%s">' + b["book_label"] + '</a>'
    cta = lambda where: '<div class="cta">' + tel % where + bk % where + '</div>'
    S = b["site"]
    out = []
    w = out.append
    w('<!DOCTYPE html>\n<html lang="en" data-brand="%s">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">' % b["brand"])
    w('<title>%s</title>\n<meta name="robots" content="noindex, nofollow">\n<meta name="theme-color" content="%s">' % (E(b["title"]), b["theme"]))
    w('<link rel="preload" href="%sgeist-variable.woff2" as="font" type="font/woff2" crossorigin>' % b["fonts"])
    w('<style>@font-face{font-family:"Geist";src:url("%sgeist-variable.woff2") format("woff2");font-weight:100 900;font-display:swap}@font-face{font-family:"JetBrains Mono";src:url("%sjetbrains-mono.woff2") format("woff2");font-weight:100 800;font-display:swap}</style>' % (b["fonts"], b["fonts"]))
    w('<link rel="stylesheet" href="%s?v=%s">%s\n</head>\n<body class="t27">\n<a class="skip" href="#main">Skip to the page</a>' % (b["css"], V, UI27))
    # nav
    w('<nav class="pvbar" aria-label="Preview pages"><div class="wrap"><span>Preview</span><a href="https://aivoiceagency.ai/preview-unified/"%s>AVA</a><a href="https://ai100x.ai/preview-unified/"%s>AI100X</a><a href="https://aichauffeur.ai/preview-unified/">AI Chauffeur</a><a href="https://aivoiceagency.ai/look/">All 13 previews</a></div></nav>' % ((' aria-current="page"', '') if b["brand"] == "ava" else ('', ' aria-current="page"')))
    w('<header class="nav"><div class="wrap"><a class="brand" href="#top" aria-label="%s">%s</a><nav aria-label="Main"><a href="#flow">How It Works</a><a href="#livecheck">Live Map</a><a href="#price">Pricing &amp; Dashboards</a><a href="tel:+14142408930" data-event="tel_tap_nav">Call Live</a><a class="btn pri" href="%s" data-event="book_click_nav">Book Discovery Call</a></nav></div></header>' % (E(b["name"]), b["mark"], b["book"]))
    w('<main id="main">')
    # ---- band 1
    w('<section class="band b-day hero" id="top"><div class="wrap">')
    w('<div class="hero-top"><p class="eye live27"><span class="orb27" aria-hidden="true"><i></i></span><span>%s</span></p><h1>%s</h1><p class="lead">%s</p></div>' % (E(b["eye"]), E(b["h1"]), E(b["lead"])))
    w('<p class="warm" id="eb-warm" aria-live="polite"></p>')
    w('<div class="eb" id="eb" data-ask-live="off"%s>' % ((' data-talk-src="%s?v=%s"' % (b["talk_src"], V)) if b["talk_src"] else ""))
    w('<form class="eb-row eb2" id="askf" autocomplete="off"><label class="sr" for="askq">Ask a question about your phones</label><textarea id="askq" rows="2" maxlength="280" enterkeyhint="send" placeholder="%s"></textarea>'
      '<div class="eb-act"><a class="chip" href="tel:+14142408930" data-talk data-event="talk_ava_box">%sTalk to AVA</a><button type="button" class="chip" data-callback aria-expanded="false" aria-controls="eb-cb">%sCall Me Back</button><button class="btn pri eb-ask" type="submit" data-event="ask_send_hero">Ask</button></div></form>' % (E(data["placeholders"][0]), I_MIC, I_BACK))
    w('<div class="drawer" id="eb-cb" hidden><h3>Get one live demo call</h3><p>Type your number. Our AI phone agent calls you once so you can hear it work.</p><label class="f" for="eb-tel">Your US phone number</label><input id="eb-tel" type="tel" inputmode="tel" autocomplete="tel" placeholder="414-555-0123">'
      '<label class="consent"><input type="checkbox" id="eb-consent"><span>Yes — call my number right now for one live demo call from our automated AI phone agent. Standard carrier rates apply.</span></label>'
      '<button type="button" class="btn pri" id="eb-cb-go" aria-disabled="true">Call Me Now</button><p class="note" id="eb-cb-note" aria-live="polite"></p>')
    if b["brand"] == "ai100x":
        w('<p class="fine">How the 5-second callback runs for your own leads:</p><ol class="ticker"><li><span>Lead received</span><span class="mono">0.0s</span></li><li><span>Dialing the lead’s phone</span><span class="mono">4.8s</span></li><li><span>Live call connected</span><span class="mono">answered</span></li></ol>')
    w('</div>')
    if b["config"]:
        w('<span class="eb-label" id="cfg-l">Tell it about your business</span><div class="eb-modes" role="group" aria-labelledby="cfg-l" data-config>'
          '<label class="sr" for="cfg-a">Kind of business</label><select class="chip" id="cfg-a"><option>Trade company</option><option>Dealership group</option><option>Fleet</option></select>'
          '<label class="sr" for="cfg-b">Number of locations</label><select class="chip" id="cfg-b"><option>1 location</option><option>2–5 locations</option><option>6–15+ locations</option></select></div>')
    w('<span class="eb-label" id="pl-l">Tap a starter</span><div class="eb-pills" role="group" aria-labelledby="pl-l">%s</div>' % "".join('<button type="button" class="chip" aria-pressed="false" data-ask="%s" data-card="%s">%s</button>' % (E(q), c, E(l)) for l, q, c in b["pills"]))
    w('<fieldset><legend class="eb-label">Or tick what you need. Pick as many as you like.</legend><div class="pains">%s</div></fieldset>' % "".join('<label class="pain"><input type="checkbox" value="%s"><span class="bx" aria-hidden="true">%s</span><span>%s</span></label>' % (v, CHECK, E(l)) for v, l in pains))
    ring = SPIN[b.get("spin", "ava")]
    w('<div class="think" id="eb-think" hidden><button type="button" class="think-b" aria-expanded="false" aria-controls="eb-steps">%s<span class="think-t">Working on it</span></button><ol class="think-l" id="eb-steps"></ol></div>' % ring)
    w('<div class="ans" id="eb-ans" aria-live="polite"></div></div>')
    w('<div class="offer"><p class="offer-t"><b>$497/month + talk time</b><span>Month to month</span><span>Keep your existing phone number</span><span>Basic Dashboard included free</span></p>%s</div>' % cta("hero"))
    w('<p class="fine">One-time setup scoped on your call. <a href="#price">See how talk time works</a></p>')
    w('</div></section>')
    w('<script type="application/json" id="eb-data">%s</script>' % json.dumps(data, ensure_ascii=False).replace("</", "<\\/"))
    # ---- band 2
    w('<section class="band b-obs on-dark" id="livecheck" aria-labelledby="lq-h"><div class="wrap">')
    w('<div class="auth rv"><h2>Built on the enterprise voice infrastructure high-volume contact centers run on.</h2><p>Production-grade AI phone agents built, stress-tested, and tuned to handle real call volume — so your team spends its time on the conversations that need a person.</p></div>')
    w('<div class="box2"><div class="b2-a"><p class="eye">Try it</p><h2 id="lq-h" style="margin-top:14px">%s</h2><p class="lead">%s</p>' % (E(b["map_h2"]), E(b["map_p"])))
    w('<div class="presets" role="group" aria-label="Pick a caller">%s</div>' % "".join('<button type="button" class="chip" data-id="%s" aria-pressed="false">%s</button>' % (i, E(l)) for i, l in chips))
    w('<form class="lqf" novalidate><label for="lq-addr">Or type your own · %s</label><div class="r"><input id="lq-addr" type="text" autocomplete="off" maxlength="120" placeholder="City or street address"><button class="btn pri" type="submit">Check</button></div></form>' % E(b["map_label"]))
    w('<p class="lq-help">%s</p>' % E(mhelp))
    w('</div><div class="b2-s"><div class="stage">%s<div class="mount" hidden></div><div class="badge" aria-live="polite"></div></div><p class="src"></p></div>' % svg)
    w('<div class="b2-b"><div class="board" data-board><div class="board-h"><span>%s</span><span>Example day</span></div><ul>%s</ul></div>' % (E(b["board_h"]), "".join('<li><span class="tag%s">%s</span><b>%s</b><span class="mono">%s</span></li>' % (" ok" if ok else "", E(t), E(x), E(y)) for t, ok, x, y in b["board"])))
    w('<p class="cap">Every call, quote, and transfer lands on one live screen like this.</p></div>')
    w('</div></div></section>')
    w('<script type="application/json" id="lq-data">%s</script>' % json.dumps(mcfg, ensure_ascii=False))
    # live call chips: pop out in step with the recording (bands-2027.js), reset when it stops
    lchips = ('<div class="lchips" data-lchips aria-live="polite"><p class="lchips-h">Press play. Watch the call work.</p><ol>%s</ol></div>' % "".join(
        '<li data-at="%s"%s><span class="lc-dot" aria-hidden="true"></span>%s</li>' % (at, extra, lab) for at, extra, lab in [
            ("0.08", "", "Caller Need"), ("0.28", "", "Your Hours &amp; Prices"), ("0.48", "", "Address Verified"),
            ("0.70", ' data-book="Appointment Set" data-transfer="Level 2 Live Transfer"', "Appointment Set"), ("0.90", "", "Owner Text Sent")]))
    # ---- band 3
    w('<section class="band b-tint" id="flow"><div class="wrap">')
    w('<div class="split"><div class="rv"><h2>Hear what your phone can sound like.</h2><p class="lead" style="margin-top:16px">%s</p><ul class="calls">%s</ul>%s</div>' % (E(b["hear_p"]), "".join(
        '<li><button type="button" class="call" aria-pressed="false" data-src="%s%s.m4a" data-end="%s"><span class="pb" aria-hidden="true">%s</span><span><span class="n">%s</span><span class="d">%s</span></span><span class="tm mono"></span></button><div class="bar"><i></i></div></li>' % (b["audio"], f, "transfer" if f == "transfer" else "book", PLAY, E(n), E(d)) for f, n, d in b["calls"]), lchips))

    outs = [["Booked", "The job goes on your calendar while the caller is still on the phone."], ["Live Transfer", "A short hold. Your team gets a 10-second heads-up on who is calling and why. If nobody is free, %s comes back to the caller." % ("AVA" if b["brand"] == "ava" else "the AI")], ["Owner text", "You get a text with what the caller needed and a link to the recording."]]
    w('<div class="rv"><h2 style="font-size:clamp(24px,2.6vw,34px);margin-bottom:20px">Follow one call.</h2><div class="cfd" id="callflow" data-cfd data-on="0" data-out="%s">' % E(json.dumps(outs, ensure_ascii=False)))
    w('<div class="cfd-top"><span class="cfd-ic" aria-hidden="true">%s</span><span><b>Call Comes In</b><span>Day, night, overflow, or weekend</span></span></div>' % I_PHONE)
    w('<svg class="cfd-w w1" viewBox="0 0 300 52" preserveAspectRatio="none" aria-hidden="true"><path vector-effect="non-scaling-stroke" d="M150 0C150 32 50 20 50 52"/><path vector-effect="non-scaling-stroke" d="M150 0V52"/><path vector-effect="non-scaling-stroke" d="M150 0C150 32 250 20 250 52"/></svg>')
    w('<div class="cfd-row"><div class="cfd-pill"><span class="cfd-ic" aria-hidden="true">%s</span>Your Hours &amp; Prices</div><div class="cfd-pill"><span class="cfd-ic" aria-hidden="true">%s</span>Your Company Brain</div><div class="cfd-pill"><span class="cfd-ic" aria-hidden="true">%s</span>Quotes &amp; Answers</div></div>' % (I_CLOCK, I_BRAIN, I_CHAT))
    w('<svg class="cfd-w w2" viewBox="0 0 300 36" preserveAspectRatio="none" aria-hidden="true"><path vector-effect="non-scaling-stroke" d="M50 0V36"/><path vector-effect="non-scaling-stroke" d="M150 0V36"/><path vector-effect="non-scaling-stroke" d="M250 0V36"/></svg>')
    w('<div class="cfd-row" role="group" aria-label="Pick what happens next"><button type="button" class="cfd-act" aria-pressed="true" data-event="flow_pick_book">%sBook on Calendar</button><button type="button" class="cfd-act" aria-pressed="false" data-event="flow_pick_transfer">%sLive Transfer (10-Sec Heads-Up)</button><button type="button" class="cfd-act" aria-pressed="false" data-event="flow_pick_text">%sOwner Text + Recording</button></div>' % (I_CAL, I_SWAP, I_TEXT))
    w('<div class="cfd-out" aria-live="polite"><b data-cfd-k>%s</b><span data-cfd-t>%s</span></div><p class="cfd-hint">Tap a black button to follow that path.</p></div></div></div>' % (outs[0][0], E(outs[0][1])))
    if b["teach"]:
        import seo_preview_wave2 as W2
        w('<div class="sub">%s</div>' % W2.fib_block(['speed', 'appt', 'cover', 'missed', 'script'], 'Free business answers and calculators.', 'Run the numbers on your own leads, calls and coverage. Plain answers, no login, nothing to buy.', band=False))
        w('<div class="sub"><div class="head rv"><p class="eye">100X your business with AI</p><h2>Four ways owners put AI to work.</h2><p class="lead">Start with the phones. Add the next piece when you are ready. Every piece runs on the same shared brain.</p></div><div class="teach">%s</div></div>' % "".join('<article class="rv"><h3>%s</h3><p>%s</p></article>' % (E(t), E(p)) for t, p in b["teach"]))
    hop = lambda xs: '<div class="hop" aria-hidden="true">' + "<i></i>".join('<span%s>%s</span>' % (' class="f"' if f else "", E(x)) for x, f in xs) + "</div>"
    w('<div class="sub"><div class="head rv"><h2>When a caller needs a person.</h2><p class="lead">Three Live Transfer options. We set the right one for each kind of call when we build your AI phone agent.</p></div><div class="levels">')
    w('<article class="lv rv"><p class="k">Level 1</p><h3>Instant Live Transfer</h3>%s<p>The caller asks for a person. %s sends the call straight to your team’s phone. No hold. Best for simple asks, like “Can I talk to the office?”</p></article>' % (hop([("Caller", 0), ("Your team", 1)]), A))
    w('<article class="lv rv"><p class="k">Level 2</p><h3>Live Transfer With a 10-Second Heads-Up</h3>%s<p>The caller goes on a short hold. Your team gets a 10-second heads-up on who is calling and why before the call connects. If nobody is free, %s comes back to the caller.</p></article>' % (hop([("Caller", 0), ("Short hold", 0), ("10-sec heads-up", 1), ("Your team", 0)]), "AVA" if b["brand"] == "ava" else "the AI"))
    w('<article class="lv rv"><p class="k">Level 3</p><h3>Smart AI Live Transfer</h3>%s<p>%s reads the whole conversation and works out what really matters, like an upset caller, a VIP or a tricky problem. Your team gets a heads-up made for that call before it connects. The caller does not have to say it all twice.</p></article>' % (hop([("Caller", 0), ("Full-call summary", 1), ("Your team", 0)]), A))
    w('</div><p class="after">Every level is built so the caller is never left hanging.</p></div>')
    w('</div></section>')
    # ---- explainer band (Dec 12 night brief): 35s motion-UI explainer, silent autoplay in view, tap for sound
    med = "/assets/video/" if b["brand"] == "ava" else ""
    w('<section class="band b-obs on-dark xvb" id="explainer" aria-labelledby="xv-h"><div class="wrap">')
    w('<div class="head rv"><p class="eye">See it in 35 seconds</p><h2 id="xv-h">One call, start to finish.</h2><p class="lead">The call comes in, %s checks your area, books the job or makes a Live Transfer, and you get the text.</p></div>' % ("AVA" if b["brand"] == "ava" else "the AI"))
    w('<div class="xvw" data-xv><figure class="xv"><video muted playsinline loop preload="none" poster="%sava-explainer-35s-16x9.webp?v=%s" width="1280" height="720" aria-label="35-second explainer: one call, start to finish"><source src="%sava-explainer-35s-16x9.mp4?v=%s" type="video/mp4"></video></figure>' % (med, V, med, V))
    w('</div>')  # Dec 13: strictly muted visual loop, no sound button (the call chips carry live audio)
    w('</div></section>')
    # ---- band 4
    w('<section class="band b-white" id="price"><div class="wrap">')
    w('<div class="pgrid"><div class="rv"><p class="eye">%s</p><p class="big"><b>$497</b><span>/ month + talk time</span></p><ul class="terms"><li>Month to month</li><li>Keep your existing phone number</li><li>One-time setup scoped on your call</li></ul>%s<p class="fine">Full price in writing before you start.</p></div>' % (E(b["price_eye"]), cta("price")))
    w('<div class="meter rv"><h3>How talk time works</h3><dl><div><dt>One $497 a month shared brain</dt><dd>One service fee runs your shared company brain. That is everything your business knows, kept in one place.</dd></div><div><dt>Up to 10 specialist agents</dt><dd>Each AI phone agent does one job. Each agent you add has a one-time setup fee, scoped on a call.</dd></div><div><dt>One meter, like electric or water</dt><dd>All your agents share one usage meter. Pause an agent and its usage drops to $0. Unlike an electric bill, a bigger talk-time bill means more booked jobs.</dd></div><div><dt>Monthly reports and a clean exit</dt><dd>A performance report for each agent every month. To stop, give 30 days’ written notice. We export all your leads, data and recordings to you.</dd></div></dl></div></div>')
    nine = [("24/7 Call Answering & Overflow", "Backs up your staff on missed calls, rushes, nights and weekends."), ("Live Transfer With a 10-Second Heads-Up", "Short hold, no hold music. Your team gets a 10-second heads-up on who is calling and why before the call connects."), ("Live Calendar Booking & Software Sync", "Checks your open slots, pulls your rates, books the job and updates your software during the call."), ("Follows Your Exact Playbook", "Says your required lines word for word. Talks in a natural way everywhere else."), ("Remembers Repeat Callers", "One shared history across calls and texts, so repeat callers do not start over."), ("Fast Replies & Noise Canceling", "Cuts road and shop noise. No awkward pauses."), ("Smart Call Routing", "Callers just say what they need. No “press 1, press 2” phone menus."), ("Top Studio Voices & Extra Languages", "Pick a studio-quality voice. Add more languages when your callers need them."), ("Stress-Tested Before Launch & Ready for Call Spikes", "We run practice calls before a single customer calls. Answers multiple callers at the same time. Zero hold music.")]
    w('<p class="nine-h">What connects into your shared brain</p><div class="nine">%s</div>' % "".join('<div><h3>%s</h3><p>%s</p></div>' % (E(t), E(p)) for t, p in nine))
    w('<div class="sub" id="dashboards"><div class="head rv"><h2>One screen. Your whole business.</h2><p class="lead">Start with the phones. Grow when you are ready.</p></div><div class="tiers">')
    tiers = [("inc", "Included free", "Basic Dashboard", "Included free with $497/month + talk time", ["A live list of your calls", "A recording of each call", "A View Transcript tab for each call", "The appointments %s set" % ("AVA" if b["brand"] == "ava" else "your agents"), "A talk-time meter, so you always know your usage"], "pri", "Start With the Phones", "basic"),
             ("", "The next step up", "Office & Department Dashboards", "Custom build · scoped on your call", ["Everything in Basic", "A screen for each team: dispatch, sales, billing, support", "Works with the customer software you already use", "Your own company Everything Box: type, talk or search to find anything in your business info and how-to notes"], "sec", "Plan My Office Dashboard", "office"),
             ("spot on-dark", "The full setup", "Pro Executive Command Dashboard", "Custom build · scoped on your call", ["Everything in Office & Department", "A private Passcode Owner Dashboard, opened only with your passcode", "Fresh every day: your next moves, your emails to answer, your calendar", "Your Everything Box by voice or by text"], "pri", "Plan My Command Dashboard", "pro")]
    for cls, tg, h, pl, items, bc, bl, ev in tiers:
        w('<details class="tier %s" open><summary><span class="tg">%s</span><h3>%s</h3><span class="pl">%s</span></summary><div class="in"><ul>%s</ul><a class="btn %s" href="%s" data-event="book_click_dash_%s">%s</a></div></details>' % (cls, E(tg), E(h), E(pl), "".join("<li>%s</li>" % E(i) for i in items), bc, b["book"], ev, E(bl)))
    w('</div><p class="dnote">Every plan starts with the same thing: an AI phone agent that backs up your staff. <b>$497/month + talk time.</b> Month to month. Keep your existing phone number. One-time setup is scoped on a call.</p></div>')
    faq = [("Why $497 plus talk time and not one flat bill?", "A flat bill has to be priced for your busiest month, so you overpay in the slow ones. Talk time works like your electric or water meter. You pay for the minutes your agents are on the phone. Slow months stay small. Unlike an electric bill, a bigger talk-time bill means more booked jobs."), ("If I add more options, does my bill jump?", "No. Every agent and option runs on the same usage meter. Heavier extras, like studio voices or extra languages, add a few cents a minute. Not $2 a minute."), ("What does the one-time setup cover?", "We build your AI phone agent around your business: your name, your prices, your hours, your calendar and your software. We run practice calls and fix what fails before a customer calls. The setup price is scoped on your call and put in writing before you start."), ("Do I keep my phone number? Is there a contract?", "You keep your number and forward it to us. There is no contract. It is month to month, and you can turn it off any time.")]
    w('<div class="faq"><h2>Pricing questions</h2><div>%s</div></div>' % "".join('<details><summary>%s</summary><p>%s</p></details>' % (E(q), E(a)) for q, a in faq))
    w('</div></section>')
    # ---- band 5
    w('<section class="band b-acc on-acc closer"><div class="wrap"><h2>%s</h2><div class="side"><div class="cta"><a class="btn pri" href="tel:+14142408930" data-event="tel_tap_close">Call AVA Live — 414-240-8930</a><a class="btn sec" href="%s" data-event="book_click_close">%s</a></div><p>%s</p></div></div></section>' % (E(b["close_h"]).replace(". ", ".<br>", 1), b["book"], b["book_label"], E(b["close_p"])))
    # ---- band 6
    w('<section class="band b-white consult"><div class="wrap"><div><h3>%s</h3><p>$250 Pro AI Setup Consultation · Full office AI builds scoped on your call, for voice AI customers</p></div><a class="btn sec" href="%s" data-event="book_click_consult">Book My $250 Consultation</a></div></section>' % (E(b["consult_h"]), b["book"]))
    w('</main>')
    # ---- band 7 · universal 3-brand footer
    cur = lambda h: ' aria-current="page"' if h == b["host"] else ""
    w('<footer class="band b-obs on-dark f360" aria-label="AI Voice Agency 3-brand footer"><div class="wrap">')
    w('<div class="f360-label">SERVING ALL 50 U.S. STATES · THREE DONE-FOR-YOU AI PHONE PLATFORMS</div><nav class="f360-brands" aria-label="Our platforms">'
      '<a class="f360-card" href="https://aivoiceagency.ai/"%s><strong>AI Voice Agency</strong><span>Service Businesses, Trades &amp; Offices Nationwide → 100% Done-For-You 24/7 AI phone system that answers missed calls, sets appointments &amp; closes deals.</span></a>'
      '<a class="f360-card" href="https://aichauffeur.ai/"%s><strong>AI Chauffeur</strong><span>Limo, Black Car, Charter, Towing &amp; Trucking Fleets Nationwide → Live <span translate="no" style="display:inline">Google Maps</span> mileage, tolls &amp; 24/7 rate-sheet reservations.</span></a>'
      '<a class="f360-card" href="https://ai100x.ai/"%s><strong>AI100X</strong><span>For Larger Businesses, Multi-Location Franchises &amp; Call Centers → Appointment-Setting Phone Rooms, AI Auto-Dialers, AI Auto-Attendant &amp; 5-Second Lead Callbacks.</span></a></nav>' % (cur("aivoiceagency.ai"), cur("aichauffeur.ai"), cur("ai100x.ai")))
    w('<div class="f360-row"><div class="f360-nap"><span>AI Voice Agency · Built by U.S. Phone-Room Operators · Serving All 50 U.S. States</span><span>Live demo lines: <a href="tel:+14142408930">414-240-8930</a> (Local &amp; Multi-Location) · <a href="tel:+14147750019">414-775-0019</a> (Limo &amp; Fleet)</span></div><a class="btn pri" href="%s" data-event="book_click_footer">Book Discovery Call</a></div>' % b["book"])
    w('<nav class="f360-links" aria-label="More"><a href="%s/pricing">Pricing</a><a href="%s/milwaukee">Milwaukee</a><a href="%s/madison">Madison</a><a href="%s/green-bay">Green Bay</a><a href="%s/privacy">Privacy</a><a href="%s/terms.html">Terms</a><a href="%s/sms-policy.html">SMS policy</a></nav>' % ((S,) * 7))
    w('<p class="f360-legal">© 2026 AI Voice Agency · A Circulant Systems company</p></div></footer>')
    w('<div class="thumb"><a class="btn pri" href="tel:+14142408930" data-event="tel_tap_sticky">Call Live</a><a class="btn sec" href="%s" data-event="book_click_sticky">Book Discovery Call</a></div>' % b["book"])
    for f in ("everything-box.js", "map3d-box2-2027.js", "bands-2027.js") + (("free-info-box.js",) if b["teach"] else ()):
        w('<script src="%s%s?v=%s" defer></script>' % (b["js"], f, V))
    w('</body>\n</html>\n')
    return "\n".join(out)

def main():
    for k, b in BRANDS.items():
        p = os.path.join(ROOT, b["out"])
        os.makedirs(os.path.dirname(p), exist_ok=True)
        open(p, "w", encoding="utf-8").write(page(b))
        print("wrote", b["out"], os.path.getsize(p))
    d = os.path.join(ROOT, "ai100x/preview-unified")
    os.makedirs(os.path.join(d, "fonts"), exist_ok=True)
    shutil.copy(os.path.join(ROOT, "css/theme-2027.css"), os.path.join(d, "theme-2027.css"))
    for f in ("everything-box.js", "map3d-box2-2027.js", "bands-2027.js", "free-info-box.js"):
        shutil.copy(os.path.join(ROOT, "assets/js", f), os.path.join(d, f))
    for f in ("ava-explainer-35s-16x9.mp4", "ava-explainer-35s-16x9.webp"):
        shutil.copy(os.path.join(ROOT, "assets/video", f), os.path.join(d, f))
    for f in ("geist-variable.woff2", "jetbrains-mono.woff2", "GEIST-LICENSE.txt"):
        shutil.copy(os.path.join(ROOT, "fonts", f), os.path.join(d, "fonts", f))
    print("copied shared files to ai100x/preview-unified/")

if __name__ == "__main__":
    main()
