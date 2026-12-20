"""Wave 6 (Dec 20 2026): $497.00 Service + Offer JSON-LD, answer-first capsules,
comparison tables and /videos transcripts. Idempotent: every block carries a w6 marker.

Usage: python tools/wave6_build.py <repo-root> ava|aic
"""
import json, re, sys
from pathlib import Path

ROOT = Path(sys.argv[1])
BRAND = sys.argv[2]
OFFER_DESC = ("$497/month + talk time · 100% Done-For-You · Month to month · "
              "Keep your existing phone number · One-time setup scoped on your call")

CAP_CSS = ('<style id="cap45-css">.cap45{background:#FFFFFF;color:#0A0A0F;padding:32px 16px;margin:0}'
           '.cap45-in{max-width:760px;margin:0 auto;border-left:4px solid var(--cap45-ac);padding:4px 0 4px 16px;text-align:left}'
           '.cap45 h2{font-size:clamp(22px,4.6vw,30px);line-height:1.2;margin:0 0 12px;color:#0A0A0F;letter-spacing:0;text-transform:none;font-weight:700;text-wrap:balance}'
           '.cap45 p{font-size:17px;line-height:1.6;margin:0;color:#0A0A0F;max-width:62ch}'
           '.cap45 a{color:#0A0A0F;text-decoration:underline;font-weight:700;overflow-wrap:anywhere}'
           '.cap45 a[href^="tel:"]{white-space:nowrap}@media (min-width:1024px){.cap45{padding:48px 24px}}</style>')

CMP_CSS = ('<style id="cmp6-css">.cmp6{background:#FFFFFF;color:#0A0A0F;padding:8px 16px 32px;margin:0}'
           '.cmp6-in{max-width:960px;margin:0 auto}'
           '.cmp6 h2{font-size:clamp(20px,4vw,26px);line-height:1.25;margin:0 0 12px;color:#0A0A0F;font-weight:700;letter-spacing:0;text-transform:none;text-wrap:balance}'
           '.cmp6-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch;border:1px solid #C9CDD6}'
           '.cmp6 table{border-collapse:collapse;width:100%;min-width:560px;font-size:15px;line-height:1.45;color:#0A0A0F}'
           '.cmp6 caption{text-align:left;font-size:14px;color:#3F4350;padding:0 0 8px;caption-side:top}'
           '.cmp6 th,.cmp6 td{border-bottom:1px solid #C9CDD6;padding:10px 12px;text-align:left;vertical-align:top}'
           '.cmp6 thead th{font-weight:700;background:#F1F3F6}.cmp6 tbody th{font-weight:600;white-space:nowrap}'
           '.cmp6 td.us{font-weight:600}.cmp6 p.cmp6-n{font-size:15px;margin:12px 0 0;color:#3F4350}'
           '.cmp6 a{color:#0A0A0F;text-decoration:underline;font-weight:700}.cmp6 a[href^="tel:"]{white-space:nowrap}'
           '.cmp6-sw{display:none}@media (max-width:700px){.cmp6-sw{display:inline}}@media (min-width:1024px){.cmp6{padding:8px 24px 48px}}</style>')

if BRAND == "ava":
    TEL, TELTXT, ORG = "tel:+14142408930", "414-240-8930", "https://aivoiceagency.ai/#organization"
    ROWS = [
        ("Who builds it", "We build it for you, start to finish", "They take messages for you", "You build and fix it yourself"),
        ("The job", "Booked on the call, on your calendar", "A message you call back later", "Only if you set it up"),
        ("Urgent calls", "Live Transfer to your team", "A message for you", "Depends on your setup"),
        ("Before launch", "Tested with practice calls", "A script the service reads", "You test it yourself"),
        ("Your phone number", "Keep your existing number", "Calls forward to the service", "Often a new number"),
        ("Price", "$497/month + talk time · Month to month", "Plans vary by service", "Software fee plus your time"),
    ]
    COLS = ("100% Done-For-You Operator Build", "Message-only answering service", "DIY voice bot builder")
else:
    TEL, TELTXT, ORG = "tel:+14147750019", "414-775-0019", "https://aichauffeur.ai/#organization"
    ROWS = [
        ("Who builds it", "We build it for you, start to finish", "They take messages for you", "You build and fix it yourself"),
        ("The ride", "Booked on the call", "A message you call back later", "Only if you set it up"),
        ("Urgent calls", "Live Transfer to your team", "A message for you", "Depends on your setup"),
        ("Before launch", "Tested with practice calls", "A script the service reads", "You test it yourself"),
        ("Your phone number", "Keep your existing number", "Calls forward to the service", "Often a new number"),
        ("Price", "$497/month + talk time · Month to month", "Plans vary by service", "Software fee plus your time"),
    ]
    COLS = ("100% Done-For-You build", "Message-only answering service", "DIY voice bot builder")


def table_html(title, cap):
    head = "".join(f'<th scope="col">{c}</th>' for c in ("",) + COLS)
    body = "".join(f'<tr><th scope="row">{r[0]}</th><td class="us">{r[1]}</td><td>{r[2]}</td><td>{r[3]}</td></tr>' for r in ROWS)
    return (f'<!-- w6:cmp --><section class="cmp6" aria-label="Comparison"><div class="cmp6-in"><h2>{title}</h2>'
            f'<div class="cmp6-scroll"><table><caption>{cap} <span class="cmp6-sw">Swipe to see all three.</span></caption><thead><tr>{head}</tr></thead><tbody>{body}</tbody></table></div>'
            f'<p class="cmp6-n">Hear what your phone can sound like, 24/7: <a href="{TEL}" data-event="tel_tap_compare">{TELTXT}</a>.</p>'
            f'</div></section><!-- /w6:cmp -->')


WB_TOWNS = ["West Bend", "Kewaskum", "Jackson", "Germantown", "Hartford", "Slinger"]


def county_html():
    rows = "".join(f'<tr><th scope="row">{t}</th><td>Your team picks up</td><td class="us">AVA answers, books the job and texts you</td><td>Live Transfer to your on-call tech</td></tr>' for t in WB_TOWNS)
    return ('<!-- w6:county --><section class="cmp6" aria-label="Washington County call forwarding"><div class="cmp6-in">'
            '<h2>Washington County: 3-ring call forwarding</h2><div class="cmp6-scroll"><table>'
            '<caption>Your number stays the same. Calls you miss after 3 rings go to AVA. <span class="cmp6-sw">Swipe to see every column.</span></caption>'
            '<thead><tr><th scope="col">Town</th><th scope="col">Rings 1 to 3</th><th scope="col">After ring 3</th><th scope="col">Urgent call</th></tr></thead>'
            f'<tbody>{rows}</tbody></table></div>'
            f'<p class="cmp6-n">Set it up on your Discovery Call. Hear it live: <a href="{TEL}" data-event="tel_tap_county">{TELTXT}</a>.</p>'
            '</div></section><!-- /w6:county -->')


def capsule_html(q, text):
    n = len(re.sub(r"<[^>]+>", " ", text).split())
    assert 45 <= n <= 55, (q, n)
    return (f'<!-- w6:cap --><section class="cap45" id="quick-answer" style="--cap45-ac:#00D4FF" aria-label="Quick answer">'
            f'<div class="cap45-in"><h2>{q}</h2><p>{text}</p></div></section><!-- /w6:cap -->')


def offer_ld(url, name):
    g = {"@context": "https://schema.org", "@type": "Service", "@id": url + "#w6-service", "name": name,
         "serviceType": "AI phone agent", "url": url, "provider": {"@id": ORG}, "areaServed": "US",
         "offers": {"@type": "Offer", "price": "497.00", "priceCurrency": "USD", "description": OFFER_DESC,
                    "url": url}}
    return '<script type="application/ld+json" id="w6-offer">' + json.dumps(g, ensure_ascii=False) + '</script>'


def end_of_section_after(s, idx):
    j = s.find("</section>", idx)
    return j + len("</section>") if j >= 0 else -1


def patch(rel, url, name, table=None, capsule=None, county=False):
    p = ROOT / rel
    s = p.read_text(encoding="utf-8")
    o = s
    # 1) normalize existing 497 offers to 497.00
    s = re.sub(r'("price"\s*:\s*)"497"', r'\1"497.00"', s)
    # 2) Service + Offer block when the page has no Offer at all
    if '"Offer"' not in s and 'id="w6-offer"' not in s:
        s = s.replace("</head>", offer_ld(url, name) + "\n</head>", 1)
    # 3) capsule right after the hero section
    if capsule and "w6:cap" not in s and 'class="cap45"' not in s:
        h1 = s.find("<h1")
        k = end_of_section_after(s, h1)
        s = s[:k] + "\n" + capsule_html(*capsule) + s[k:]
        if 'id="cap45-css"' not in s:
            s = s.replace("</head>", CAP_CSS + "\n</head>", 1)
    # 4) comparison table after the capsule (or after the hero)
    blocks = ""
    if table and "w6:cmp" not in s:
        blocks += table_html(*table)
    if county and "w6:county" not in s:
        blocks += county_html()
    if blocks:
        m = re.search(r'<section class="cap45".*?</section>(<!-- /w6:cap -->)?', s, re.S)
        k = m.end() if m else end_of_section_after(s, s.find("<h1"))
        s = s[:k] + "\n" + blocks + s[k:]
        if 'id="cmp6-css"' not in s:
            s = s.replace("</head>", CMP_CSS + "\n</head>", 1)
    if s != o:
        p.write_text(s, encoding="utf-8", newline="")
        print("patched", rel)
    else:
        print("same   ", rel)


T_AVA = ("AI phone agent vs. answering service vs. DIY bot", "How the three ways to answer your phone compare.")
if BRAND == "ava":
    A = "https://aivoiceagency.ai"
    patch("index.html", A + "/", "AI phone agent for small businesses")
    patch("pricing/index.html", A + "/pricing", "AVA AI phone agent pricing")
    patch("overview.html", A + "/overview", "AVA AI phone agent overview", T_AVA,
          ("What is AVA?", 'AVA is a 100% Done-For-You AI phone agent. It answers every call, 24/7. It books the job on your calendar and texts you the details. Urgent calls Live Transfer to your team. $497/month + talk time. Month to month. Keep your existing phone number. Hear it live at <a href="tel:+14142408930" data-event="tel_tap_capsule">414-240-8930</a>.'))
    patch("live/index.html", A + "/live", "Live AI phone agent test line", T_AVA)
    patch("home-services/index.html", A + "/home-services", "AI phone agent for home services", T_AVA)
    patch("electrician-answering-service/index.html", A + "/electrician-answering-service", "Electrician answering service", T_AVA)
    patch("plumber-answering-service/index.html", A + "/plumber-answering-service", "Plumber answering service", T_AVA)
    patch("hvac-answering-service/index.html", A + "/hvac-answering-service", "HVAC answering service", T_AVA)
    patch("west-bend/index.html", A + "/west-bend", "West Bend AI phone agent", T_AVA, county=True)
    patch("waukesha/index.html", A + "/waukesha", "Waukesha AI phone agent", T_AVA,
          ("Who answers the phone for Waukesha businesses?", 'AVA does. It is a 100% Done-For-You AI phone agent. It answers every call, 24/7. It books the job and texts you the details. Urgent calls Live Transfer to your team. $497/month + talk time. Month to month. Keep your existing phone number. Hear it live at <a href="tel:+14142408930" data-event="tel_tap_capsule">414-240-8930</a>.'))
    patch("wisconsin/index.html", A + "/wisconsin/", "Wisconsin AI phone agent", T_AVA)
    patch("ai100x/index.html", "https://ai100x.ai/", "AI phone rooms")
    patch("ai100x/5-second-lead-callback/index.html", "https://ai100x.ai/5-second-lead-callback/", "5-second lead callback", T_AVA)
    patch("ai100x/google-lsa-missed-call-ranking-fix/index.html", "https://ai100x.ai/google-lsa-missed-call-ranking-fix/", "Google LSA missed call fix", T_AVA)
    patch("watch/index.html", A + "/watch", "Watch AVA answer and book")
    patch("videos/index.html", A + "/videos", "Recorded AI phone agent calls")
else:
    A = "https://aichauffeur.ai"
    T = ("AI Chauffeur vs. answering service vs. DIY bot", "How the three ways to answer your limo line compare.")
    patch("index.html", A + "/", "AI phone agent for limo and black car")
    patch("pricing/index.html", A + "/pricing/", "AI Chauffeur pricing")
    patch("limo-answering-service/index.html", A + "/limo-answering-service/", "Limo answering service", T)
    patch("what-it-does/index.html", A + "/what-it-does/", "What AI Chauffeur does")
