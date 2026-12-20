#!/usr/bin/env python3
# tools/mesh_w3.py · Dec 19 2026 · Wave 3 owner-resource mesh
# One crawlable block of plain <a href> link cards that ties the trade hubs, the
# AI100X hubs, the free /tools/ pages, the /research/ pages and the /answers/
# comparison pages together both ways. Lives between <!-- MESH:W3 --> markers,
# placed just before </main> by plain string find (never a regex over <script>).
# The page's own link is left out. Also writes the Wisconsin corridor note on
# /west-bend and /milwaukee (<!-- WI:CORRIDOR --> markers).
#   python3 tools/mesh_w3.py [--write]
import pathlib, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
A, I, C = "https://aivoiceagency.ai", "https://ai100x.ai", "https://aichauffeur.ai"
GROUPS = [
 ("Answering service by trade", [
   (A+"/plumber-answering-service", "Plumber answering service"),
   (A+"/hvac-answering-service", "HVAC answering service"),
   (A+"/electrician-answering-service", "Electrician answering service"),
   (A+"/home-services", "AI phone agent for home services"),
   (A+"/wisconsin/", "Wisconsin service area")]),
 ("Free tools", [
   (A+"/tools/missed-call-csr-calculator/", "Missed call cost calculator"),
   (A+"/tools/storm-weather-call-surge-readiness/", "Storm call-surge calculator"),
   (A+"/tools/service-area-checker/", "Service area and mileage checker"),
   (A+"/tools/replace-phone-tree-keep-number/", "Replace your phone menu, keep your number"),
   (A+"/tools/servicetitan-after-hours-calls/", "ServiceTitan after-hours calls guide"),
   (A+"/tools/jobber-missed-calls/", "Jobber missed calls guide"),
   (A+"/tools/housecall-pro-phone-answering/", "Housecall Pro phone answering guide"),
   (A+"/tools/5-second-callback-calculator/", "5-second callback calculator"),
   (A+"/tools/solar-roofing-5-second-lead-callback/", "Solar and roofing 5-second callback")]),
 ("Research", [
   (A+"/research/2027-home-services-after-hours-call-benchmark/", "After-hours call benchmark for home services"),
   (I+"/research/2027-5-second-ad-lead-callback-bdc-benchmark/", "5-second ad lead callback benchmark"),
   (C+"/research/2027-chauffeured-fleet-overnight-intake-report/", "Overnight call report for limo fleets")]),
 ("Answers", [
   (A+"/answers/ai-phone-agent-vs-traditional-answering-service/", "AI phone agent vs. answering service"),
   (A+"/answers/ai-phone-agent-vs-answering-service-that-takes-messages/", "AI phone agent vs. a message service"),
   (A+"/answers/servicetitan-after-hours-ai-phone-agent/", "After-hours AI phone agent for ServiceTitan shops"),
   (A+"/answers/jobber-missed-call-ai-phone-agent/", "Missed-call AI phone agent for Jobber shops"),
   (A+"/answers/housecall-pro-ai-phone-agent/", "AI phone agent for Housecall Pro shops"),
   (I+"/answers/ai-phone-room-vs-in-house-appointment-setters/", "AI phone room vs. in-house Appointment Setters")]),
 ("AI phone rooms", [
   (I+"/google-lsa-missed-call-ranking-fix/", "Google LSA missed-call ranking fix"),
   (I+"/5-second-lead-callback/", "5-second lead callback for ad leads")]),
]
# page file -> its own public URL (left out of its block)
PAGES = {
 "plumber-answering-service/index.html": A+"/plumber-answering-service",
 "hvac-answering-service/index.html": A+"/hvac-answering-service",
 "electrician-answering-service/index.html": A+"/electrician-answering-service",
 "home-services/index.html": A+"/home-services",
 "wisconsin/index.html": A+"/wisconsin/",
 "west-bend/index.html": A+"/west-bend",
 "milwaukee/index.html": A+"/milwaukee",
 "ai100x/google-lsa-missed-call-ranking-fix/index.html": I+"/google-lsa-missed-call-ranking-fix/",
 "ai100x/5-second-lead-callback/index.html": I+"/5-second-lead-callback/",
 "research/2027-home-services-after-hours-call-benchmark/index.html": A+"/research/2027-home-services-after-hours-call-benchmark/",
 "ai100x/research/2027-5-second-ad-lead-callback-bdc-benchmark/index.html": I+"/research/2027-5-second-ad-lead-callback-bdc-benchmark/",
 "ai100x/answers/ai-phone-room-vs-in-house-appointment-setters/index.html": I+"/answers/ai-phone-room-vs-in-house-appointment-setters/",
}
for g in GROUPS:
    for u, _ in g[1]:
        rel = None
        if u.startswith(A+"/tools/") or u.startswith(A+"/answers/"):
            rel = u[len(A)+1:] + "index.html"
        if rel and rel not in PAGES:
            PAGES[rel] = u
B, E = "<!-- MESH:W3 -->", "<!-- /MESH:W3 -->"
CSS = ('<style id="mw3-css">.mw3{background:#FFFFFF;border-top:1px solid #E3E3DE;padding:40px 16px;color:#090A0D;'
       'font-family:"Geist",system-ui,-apple-system,"Segoe UI",Helvetica,Arial,sans-serif}.mw3-in{max-width:1120px;margin:0 auto}'
       '.mw3 h2{margin:0 0 6px;font-size:clamp(22px,4.6vw,30px);line-height:1.2;font-weight:800;letter-spacing:-.02em;color:#090A0D;text-transform:none}'
       '.mw3 .mw3-s{margin:0 0 18px;font-size:16px;line-height:1.5;color:#344054}'
       '.mw3 h3{margin:22px 0 10px;font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#475467}'
       '.mw3 ul{list-style:none;margin:0;padding:0;display:grid;gap:8px;grid-template-columns:1fr}'
       '.mw3 a{display:flex;align-items:center;min-height:48px;padding:10px 14px;border:1px solid #E3E3DE;border-radius:10px;'
       'background:#FFFFFF;color:#090A0D;font-size:16px;font-weight:600;line-height:1.3;text-decoration:none;overflow-wrap:anywhere}'
       '.mw3 a:hover{border-color:#090A0D;text-decoration:underline}.mw3 a:focus-visible{outline:2px solid #1D4ED8;outline-offset:2px}'
       '@media(min-width:768px){.mw3 ul{grid-template-columns:repeat(2,1fr)}}@media(min-width:1024px){.mw3{padding:64px 32px}.mw3 ul{grid-template-columns:repeat(3,1fr)}}</style>')

def block(self_url):
    parts = []
    for h, links in GROUPS:
        ls = [(u, t) for u, t in links if u.rstrip("/") != self_url.rstrip("/")]
        if ls:
            parts.append(f'<h3>{h}</h3><ul>' + "".join(f'<li><a href="{u}" data-event="mesh_link_w3">{t}</a></li>' for u, t in ls) + '</ul>')
    return (f'{B}\n{CSS}\n<section class="mw3" aria-labelledby="mw3h"><div class="mw3-in"><h2 id="mw3h">Free tools and answers for owners</h2>'
            f'<p class="mw3-s">Guides, calculators and plain answers. No form.</p>{"".join(parts)}</div></section>\n{E}\n')

WI_B, WI_E = "<!-- WI:CORRIDOR -->", "<!-- /WI:CORRIDOR -->"
WI = {
 "west-bend/index.html": ("Washington County and nearby towns",
   ["We answer for shops in West Bend, Kewaskum, Jackson, Hartford, Germantown and Slinger.",
    "We are built in Kewaskum, right up the road.",
    "A January freeze splits pipes all over the county at once.",
    "AVA answers many calls at the same time. Each caller gets booked or sent to your on-call tech."]),
 "milwaukee/index.html": ("Milwaukee metro and nearby towns",
   ["We answer for shops in Milwaukee, Mequon, Brookfield, Waukesha and Germantown.",
    "We also cover Sheboygan, Fond du Lac, Madison and Green Bay.",
    "A cold snap brings no-heat calls all night long.",
    "AVA answers many calls at the same time. Each caller gets booked or sent to your on-call tech."]),
}
def wi_block(h, lines):
    return (f'{WI_B}\n<section class="mw3" aria-label="{h}"><div class="mw3-in"><h2>{h}</h2>'
            + "".join(f'<p class="mw3-s">{x}</p>' for x in lines)
            + '<ul><li><a href="https://aivoiceagency.ai/wisconsin/" data-event="wi_corridor_link">See our Wisconsin service area</a></li></ul></div></section>\n' + WI_E + '\n')

def put(html, b, e, want, anchor="</main>"):
    i = html.find(b)
    if i != -1:
        j = html.find(e, i)
        if j == -1:  # bare placeholder in a new page
            return html[:i] + want + html[i+len(b):].lstrip("\n")
        j += len(e)
        if html[j:j+1] == "\n": j += 1
        return html[:i] + want + html[j:]
    assert html.count(anchor) == 1, anchor
    return html.replace(anchor, want + anchor, 1)

def main():
    write = "--write" in sys.argv
    n = 0
    for rel, url in PAGES.items():
        p = ROOT / rel
        if not p.is_file():
            print("missing", rel); continue
        h = p.read_text(encoding="utf-8")
        new = h
        if rel in WI:
            new = put(new, WI_B, WI_E, wi_block(*WI[rel]))
        new = put(new, B, E, block(url))
        if new != h:
            n += 1
            if write: p.write_text(new, encoding="utf-8")
        print(("write " if new != h else "same  ") + rel)
    print(n, "pages", "written" if write else "would change")

if __name__ == "__main__":
    main()
