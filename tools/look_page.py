"""Build /look/ — the 1-tap preview launchpad (noindex). Shane types aivoiceagency.ai/look once in
Safari and taps between every live noindex preview without going through a search page.
Run: python3 tools/look_page.py  (writes look/index.html)."""
import os
from html import escape as E

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AVA, X, AIC = "https://aivoiceagency.ai", "https://ai100x.ai", "https://aichauffeur.ai"

GROUPS = [
    ("Flagships and maps", [
        (AVA + "/preview-unified/", "AI Voice Agency", "New homepage preview · Vermilion"),
        (X + "/preview-unified/", "AI100X", "New homepage preview · Cobalt"),
        (AIC + "/preview-unified/", "AI Chauffeur", "New homepage preview · Forged Gold"),
        (AVA + "/preview-unified/your-call-map/", "Your call map", "After-call page · 3 business sizes"),
        (AVA + "/preview-unified/visual-map/", "Visual map", "Same draft, first link"),
    ]),
    ("Free tools and calculators", [
        (AVA + "/preview-seo/service-area-checker/", "Service area checker", "Is the address inside your area"),
        (AVA + "/preview-seo/missed-call-csr-calculator/", "Missed call calculator", "What missed calls cost"),
        (AVA + "/preview-seo/replace-phone-tree-keep-number/", "Replace your phone tree", "Keep your number"),
        (AVA + "/preview-seo/servicetitan-after-hours-calls/", "ServiceTitan after hours", "Night and weekend calls"),
        (AVA + "/preview-seo/jobber-missed-calls/", "Jobber missed calls", "Calls that slip past the schedule"),
        (AVA + "/preview-seo/housecall-pro-phone-answering/", "Housecall Pro answering", "Phone answering for your crew"),
        (AVA + "/preview-seo/speed-to-lead-calculator/", "Speed to lead calculator", "What a faster callback is worth"),
        (AVA + "/preview-seo/solar-roofing-5-second-lead-callback/", "Solar and roofing callback", "5-second lead callback"),
    ]),
]

CSS = """
@font-face{font-family:"Geist";src:url("/fonts/geist-variable.woff2") format("woff2");font-weight:100 900;font-display:swap}
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;font-family:"Geist",system-ui,-apple-system,"Segoe UI",Helvetica,Arial,sans-serif;font-size:17px;line-height:1.5;color:#090A0D;background:#F8F9FA;-webkit-font-smoothing:antialiased}
.wrap{max-width:880px;margin:0 auto;padding:40px 20px 64px}
.eye{font-size:13px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:#475467;margin:0}
h1{font-size:clamp(32px,6vw,48px);line-height:1.05;letter-spacing:-.02em;margin:10px 0 8px}
.lead{color:#344054;margin:0 0 32px}
h2{font-size:15px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:#475467;margin:32px 0 12px}
ul{list-style:none;margin:0;padding:0;display:grid;gap:10px}
@media (min-width:768px){ul{grid-template-columns:1fr 1fr}}
a.go{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:64px;padding:12px 18px;background:#FFFFFF;border:1.5px solid #DCDCD5;border-radius:12px;text-decoration:none;color:#090A0D}
a.go:hover{border-color:#090A0D}
a.go:focus-visible{outline:3px solid #E63926;outline-offset:2px}
a.go b{display:block;font-size:18px;font-weight:600}
a.go span{display:block;font-size:15px;color:#475467}
a.go i{font-style:normal;font-size:22px;color:#E63926}
.host{font-size:13px;color:#475467;margin-top:2px}
.note{margin-top:36px;font-size:15px;color:#475467}
"""


def page():
    o = ['<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">',
         '<title>Preview Launchpad | AI Voice Agency</title>',
         '<meta name="robots" content="noindex, nofollow">',
         '<meta name="referrer" content="no-referrer">',
         '<link rel="preload" href="/fonts/geist-variable.woff2" as="font" type="font/woff2" crossorigin>',
         '<link rel="icon" href="/favicon.svg" type="image/svg+xml">',
         '<style>%s</style>\n</head>\n<body>\n<main class="wrap">' % CSS,
         '<p class="eye">Preview launchpad · not public</p><h1>Every preview, one tap.</h1>',
         '<p class="lead">Tap any page. Use the back button to come here again. These pages stay hidden from search until you say go.</p>']
    n = 0
    for head, items in GROUPS:
        o.append('<h2>%s</h2><ul>' % E(head))
        for url, name, sub in items:
            n += 1
            host = url.split("/")[2]
            o.append('<li><a class="go" href="%s"><span><b>%s</b><span>%s</span><span class="host">%s</span></span><i aria-hidden="true">&rarr;</i></a></li>' % (E(url), E(name), E(sub), E(host)))
        o.append('</ul>')
    o.append('<p class="note">%d previews across aivoiceagency.ai, ai100x.ai and aichauffeur.ai.</p>' % n)
    o.append('</main>\n</body>\n</html>\n')
    return "\n".join(o), n


if __name__ == "__main__":
    s, n = page()
    d = os.path.join(ROOT, "look")
    os.makedirs(d, exist_ok=True)
    open(os.path.join(d, "index.html"), "w", encoding="utf-8").write(s)
    print("wrote look/index.html", len(s), "bytes,", n, "links")
