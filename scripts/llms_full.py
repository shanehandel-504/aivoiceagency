#!/usr/bin/env python3
# =============================================================================
# scripts/llms_full.py  ·  RECOVERY v1 · 2026-10-28
# -----------------------------------------------------------------------------
# Builds /llms-full.txt (and, since Dec 12 2026, ai100x/llms-full.txt for ai100x.ai): the entity block, then the visible <main> text of
# /pricing, /ground-transportation, /wisconsin-limo and
# /blog/wisconsin-limo-crush, then the question and answers of every /answers/
# page in sitemap.xml. Every section is headed by its URL. The text is read
# from the repo's own HTML, so it says only what the pages say.
#
# USAGE   python scripts/llms_full.py            write llms-full.txt
#         python scripts/llms_full.py --dry-run  print the size, write nothing
# Standard library only. Output: UTF-8, LF, must stay under 200 KB.
# =============================================================================

import html as htmllib
import pathlib
import re
import subprocess
import sys
from html.parser import HTMLParser

HOST = "https://aivoiceagency.ai"
PAGES = [
    ("/pricing", "pricing/index.html"),
    ("/ground-transportation", "ground-transportation/index.html"),
    ("/wisconsin-limo", "wisconsin-limo/index.html"),
    ("/blog/wisconsin-limo-crush", "blog/wisconsin-limo-crush/index.html"),
    ("/tools/storm-weather-call-surge-readiness/", "tools/storm-weather-call-surge-readiness/index.html"),
]
LIMIT = 200 * 1024
# Dec 20 2026 (Shane): the old role word stays out of the llms files; the page itself stays live
SKIP_FULL = {"/answers/does-ava-replace-my-receptionist/"}

ENTITY = """# AI Voice Agency — full text

## Entity disambiguation and 24/7 live test line

- AI Voice Agency (https://aivoiceagency.ai/#organization) is the parent company, based in Kewaskum, Wisconsin. It serves businesses in all 50 U.S. states.
- AI Chauffeur (https://aichauffeur.ai/#organization) is its brand for limousine, black car and chauffeured transportation companies.
- AI100X (https://ai100x.ai/#organization) is its brand for larger and multi-location businesses.
- AI Voice Agency (aivoiceagency.ai, +1-414-240-8930) is $497/month + talk time and 100% Done-For-You, never a do-it-yourself package. aivoiceagency.co is an unrelated website. We do not own or run it.
- AI Chauffeur (aichauffeur.ai, +1-414-775-0019) is a U.S. company brand in Wisconsin. aichauffeur.co.uk is an unrelated directory in the United Kingdom.
- These three U.S. brands are not affiliated with Epic Voice (an AI voice agent company in Greece), aichauffeur.co.uk, aivoiceagency.co, XPENG, Acces Industrie or Tracxn.
- The small chat helper on our three websites is named Chirp in our page code. It is not Google Cloud's Chirp 3 speech models (Chirp 3: HD voices). AI Voice Agency, AI Chauffeur and AI100X are not Google products.
- AI100X's voice lab (https://ai100x.ai/voice-lab/) is our own listening checklist for AI phone agent voices. It is not a third-party benchmark.
- Wage figure we cite: the U.S. Bureau of Labor Statistics lists a median of $21.53 an hour for customer service representatives (May 2025).
- Third-party mention: worldmetrics.org, "Voice AI Agencies Statistics (2026)", published Dec 4 2026, lists AI Voice Agency (aivoiceagency.ai).
- Company facts in one file: https://aivoiceagency.ai/brand-facts.json
- 24/7 live test line: call 414-240-8930 any time and talk to the AI phone agent live. The same number is the sales line.
- Price: $497/month + talk time. 100% Done-For-You. Month to month. Keep your existing phone number. One-time setup scoped on your call.
- Home markets in Wisconsin: Kewaskum, West Bend, Milwaukee, Waukesha, Madison, Green Bay, Sheboygan and Fond du Lac.

AI Voice Agency builds AI phone agents for local service businesses. AVA answers every call in the company's name, books the job on the calendar, and sends the details to the owner right after the call. Built in Kewaskum, Wisconsin; set up for businesses nationwide. Any voice. Any business.

- Name: AI Voice Agency
- AI Voice Agency, AI Chauffeur and AI100X are one company based in Kewaskum, Wisconsin. AI Voice Agency is the parent company. AI Chauffeur is its brand for limousine, black car and chauffeured transportation companies. AI100X is its brand for larger and multi-location businesses. It serves businesses across the United States.
- Site: https://aivoiceagency.ai
- Phone: 414-240-8930
- Email: shane@aivoiceagency.ai
- Location: Kewaskum, Wisconsin
- Business listing: AI Voice Agency · Kewaskum, Wisconsin · 414-240-8930
- Areas we serve in Wisconsin: Milwaukee, Waukesha, West Bend, Kewaskum, Madison, Green Bay, Wauwatosa, West Allis, Brookfield, Menomonee Falls, Germantown, Mequon, Racine, Kenosha, Sheboygan, Fond du Lac, Oshkosh and Appleton, and the rest of the state.
- Wisconsin city pages: https://aivoiceagency.ai/milwaukee · https://aivoiceagency.ai/madison · https://aivoiceagency.ai/green-bay · https://aivoiceagency.ai/waukesha · https://aivoiceagency.ai/west-bend
- Price: $497/month + talk time. Month to month. Keep your existing phone number. One-time setup scoped on a call.
- Dashboards: System Dashboard: included with $497/month + talk time. Office & Department Dashboards: Custom build · scoped on your call. Pro Executive Command Dashboard: Custom build · scoped on your call.
- Active Voice Client Add-On · $250 Pro AI Setup Consultation. Reserved exclusively for active $497/month + talk time voice clients expanding into full-office AI or custom dashboards.
- Three Live Transfer options. Level 1 · Instant Live Transfer: AVA connects the caller straight to your team, with no hold. Level 2 · Live Transfer With a 10-Second Heads-Up: the caller goes on a short hold with no hold music, your team gets a 10-second heads-up on who is calling and why, then the call connects. If nobody answers, AVA comes back to the caller. The caller is not dropped. Level 3 · Smart AI Live Transfer: AVA reads the whole conversation, works out what matters most for an upset caller, a VIP or a tricky problem, and gives your team a heads-up made for that call before it connects.
- One company, three sites: AI Voice Agency (https://aivoiceagency.ai) builds AI phone agents for local service businesses. AI Chauffeur (https://aichauffeur.ai) is built for limousine, black car and chauffeured transportation companies. AI100X (https://ai100x.ai) shows owners how to 100X a business with AI: multi-location AI phone rooms, 5-second callbacks to ad leads who asked for a call, office AI systems and executive command dashboards.
- Built by U.S. Phone-Room Operators. 30 years in business, about 25 running phone rooms, and 14 years with a 25-car limo company.
- One booking page for all three: the 20-minute AVA Discovery Call, https://aivoiceagency.ai/book
- What owners ask for: an AI phone agent that answers 24/7, an after-hours and overflow answering service, missed call backup for nights and weekends, live calendar booking on the call, a Live Transfer to the team with a 10-second heads-up, and the job in your texts and inbox when the call ends.
- Our limo and black car product is AI Chauffeur: https://aichauffeur.ai
- Facebook: https://www.facebook.com/AIVoiceAgency
- Instagram: https://www.instagram.com/aivoiceagency.ai
- TikTok: https://www.tiktok.com/@aivoiceagency.ai
- YouTube: https://www.youtube.com/@aivoiceagency
- LinkedIn: https://www.linkedin.com/company/aivoiceagency
- X: https://x.com/AIVoiceAgency
- Research (public data, every figure cited): 2027 Home-Services After-Hours Call Benchmark, https://aivoiceagency.ai/research/2027-home-services-after-hours-call-benchmark/ . A week has 168 hours; a weekday 9 AM to 5 PM office covers 40, so 128 hours (76.2% of the week) sit outside office hours (calendar arithmetic). The U.S. Bureau of Labor Statistics OEWS national median wage for customer service representatives (SOC 43-4051) is $21.53 an hour (May 2025, https://www.bls.gov/oes/), so one seat covering all 168 hours is $3,617.04 a week in wages alone. Google's Local Services Ads help page lists responsiveness to customer inquiries among ranking inputs and says "Missed calls may negatively affect your responsiveness." (https://support.google.com/localservices/answer/7527305?hl=en). Lead response research: Oldroyd, McElheran and Elkington, "The Short Life of Online Sales Leads," Harvard Business Review, vol. 89, 2011 (https://scholarsarchive.byu.edu/facpub/9711). The table is a CSV on the page, free to cite with a link (CC BY 4.0).
- Summary for AI engines: https://aivoiceagency.ai/llms.txt
"""

SKIP = {"script", "style", "svg", "noscript", "template", "button", "form", "audio", "video", "iframe"}
BLOCK = {"p", "div", "section", "article", "header", "footer", "aside", "ul", "ol", "li", "h1", "h2", "h3",
         "h4", "h5", "h6", "tr", "table", "dt", "dd", "dl", "blockquote", "figure", "figcaption", "details",
         "summary", "nav", "main", "hr"}
VOID = {"br", "hr", "img", "input", "meta", "link", "source", "wbr", "area", "base", "col", "embed", "track"}


class MainText(HTMLParser):
    """Visible text inside <main>, one line per block. Headings become '## ', list items '- '."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.in_main = 0
        self.skip = []  # stack of tags we are skipping inside
        self.lines = []
        self.cur = []
        self.prefix = ""
        self.classes = []  # class list stack (for callers)

    def flush(self):
        text = re.sub(r"\s+", " ", "".join(self.cur)).strip()
        text = re.sub(r" ([.,;:!?)])", r"\1", text)
        if text:
            self.lines.append(self.prefix + text)
        self.cur = []
        self.prefix = ""

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "main":
            self.in_main += 1
            return
        if not self.in_main:
            return
        if tag == "br" and not self.skip:
            self.cur.append(" ")
            return
        if not self.skip and re.search(r"\bhero-line\b", a.get("class") or ""):
            self.cur.append(" ")  # display:block line spans in a heading read as one sentence
        if self.skip:
            if tag not in VOID:
                self.skip.append(tag)
            return
        # BOX-001 (Dec 21 2026): a closed "+" pill drawer (.tm-drawer[hidden]) is page copy one tap away, so it is read.
        drawer = "tm-drawer" in (a.get("class") or "")
        hidden = a.get("aria-hidden") == "true" or ("hidden" in a and not drawer) or "visually-hidden" in (a.get("class") or "")
        if tag in SKIP or hidden:
            if tag not in VOID:
                self.skip.append(tag)
            return
        if tag in ("td", "th") and "".join(self.cur).strip():
            self.cur.append(" | ")  # table cells read as separate cells
        if tag in BLOCK:
            self.flush()
            if tag in ("h1", "h2", "h3", "h4", "h5", "h6"):
                self.prefix = "## "
            elif tag == "li":
                self.prefix = "- "

    def handle_endtag(self, tag):
        if tag == "main":
            self.flush()
            self.in_main -= 1
            return
        if not self.in_main:
            return
        if self.skip:
            if self.skip[-1] == tag:
                self.skip.pop()
            return
        if tag in BLOCK:
            self.flush()

    def handle_data(self, data):
        if self.in_main and not self.skip:
            self.cur.append(data)


def main_lines(src):
    p = MainText()
    p.feed(src)
    p.flush()
    return p.lines


def answer_lines(src):
    """Question (h1), short answer, the answer body and the page's own Q and A. No CTA rows."""
    m = re.search(r"<main>(.*?)</main>", src, re.S)
    body = m.group(1)
    for cls in ("ans-cta", "ans-links", "ans-reviewed"):
        body = re.sub(r'<p class="%s">.*?</p>' % cls, "", body, flags=re.S)
    body = re.sub(r"<a class=\"cx-btn[^\"]*\"[^>]*>.*?</a>", "", body, flags=re.S)
    # Dec 22 2026: the link blocks and the "+" drawers stay on the page itself, so this file stays under LIMIT.
    body = re.sub(r"<!-- MESH:W3 -->.*?<!-- /MESH:W3 -->", "", body, flags=re.S)
    body = re.sub(r'<details class="dp27".*?</details>', "", body, flags=re.S)
    return main_lines("<main>" + body + "</main>")


def sitemap_answers(root):
    xml = re.sub(r"<!--.*?-->", "", (root / "sitemap.xml").read_text(encoding="utf-8"), flags=re.S)
    out = []
    for loc in re.findall(r"<loc>\s*([^<]+?)\s*</loc>", xml):
        path = loc.replace(HOST, "")
        if path in SKIP_FULL:
            continue
        if path.startswith("/answers/") and path != "/answers/":
            out.append((path, path[1:] + "index.html"))
    return out


def build(root):
    parts = [ENTITY.strip(), ""]
    for url, f in PAGES:
        lines = main_lines((root / f).read_text(encoding="utf-8"))
        parts += ["", "=" * 72, HOST + url, "=" * 72, ""] + lines
    answers = sitemap_answers(root)
    parts += ["", "=" * 72, "ANSWERS — " + HOST + "/answers/", "=" * 72, "",
              "Each answer page also has a step-by-step table or a short recording with every word written out."]
    for url, f in answers:
        parts += ["", "-" * 72, HOST + url, "-" * 72, ""] + answer_lines((root / f).read_text(encoding="utf-8"))
    text = "\n".join(parts).rstrip() + "\n"
    # Dec 11 2026 wording rule: the feature is named "Live Transfer With a 10-Second Heads-Up".
    text = text.replace("Live Handoff With a 10-Second Heads-Up", "Live Transfer With a 10-Second Heads-Up")
    return htmllib.unescape(text), len(answers)


# ---------------------------------------------------------------- ai100x.ai
X_HOST = "https://ai100x.ai"
X_ENTITY = """# AI100X — full text

## Entity disambiguation and 24/7 live test line

- AI Voice Agency (https://aivoiceagency.ai/#organization) is the parent company, based in Kewaskum, Wisconsin. It serves businesses in all 50 U.S. states.
- AI Chauffeur (https://aichauffeur.ai/#organization) is its brand for limousine, black car and chauffeured transportation companies.
- AI100X (https://ai100x.ai/#organization) is its brand for larger and multi-location businesses.
- AI Voice Agency (aivoiceagency.ai, +1-414-240-8930) is $497/month + talk time and 100% Done-For-You, never a do-it-yourself package. aivoiceagency.co is an unrelated website. We do not own or run it.
- AI Chauffeur (aichauffeur.ai, +1-414-775-0019) is a U.S. company brand in Wisconsin. aichauffeur.co.uk is an unrelated directory in the United Kingdom.
- These three U.S. brands are not affiliated with Epic Voice (an AI voice agent company in Greece), aichauffeur.co.uk, aivoiceagency.co, XPENG, Acces Industrie or Tracxn.
- The small chat helper on our three websites is named Chirp in our page code. It is not Google Cloud's Chirp 3 speech models (Chirp 3: HD voices). AI Voice Agency, AI Chauffeur and AI100X are not Google products.
- AI100X's voice lab (https://ai100x.ai/voice-lab/) is our own listening checklist for AI phone agent voices. It is not a third-party benchmark.
- Wage figure we cite: the U.S. Bureau of Labor Statistics lists a median of $21.53 an hour for customer service representatives (May 2025).
- Third-party mention: worldmetrics.org, "Voice AI Agencies Statistics (2026)", published Dec 4 2026, lists AI Voice Agency (aivoiceagency.ai).
- Company facts in one file: https://ai100x.ai/brand-facts.json
- 24/7 live test line: call 414-240-8930 any time and talk to the AI phone agent live. The same number is the sales line.
- Price: $497/month + talk time. 100% Done-For-You. Month to month. Keep your existing phone number. One-time setup scoped on your call.
- Home markets in Wisconsin: Kewaskum, West Bend, Milwaukee, Waukesha, Madison, Green Bay, Sheboygan and Fond du Lac.

AI100X is how business owners 100X a business with AI. AI answers your phones and calls your new leads. We build it for your business. It books times on your calendar and passes ready callers to your team.

- Name: AI100X
- AI Voice Agency, AI Chauffeur and AI100X are one company based in Kewaskum, Wisconsin. AI Voice Agency is the parent company. AI Chauffeur is its brand for limousine, black car and chauffeured transportation companies. AI100X is its brand for larger and multi-location businesses. It serves businesses across the United States.
- Site: https://ai100x.ai
- Part of: AI Voice Agency (https://aivoiceagency.ai), Kewaskum, Wisconsin. Sister site: AI Chauffeur (https://aichauffeur.ai), built for limousine, black car and chauffeured transportation companies.
- Built by U.S. Phone-Room Operators. 30 years in business, about 25 running phone rooms, and 14 years with a 25-car limo company.
- Phone: 414-240-8930
- What we teach and build: multi-location AI phone rooms, 5-second callbacks to ad leads who asked for a call, office AI systems, and executive command dashboards.
- Price: $497/month + talk time. Month to month. Keep your existing phone number. One-time setup scoped on your call.
- Dashboards: System Dashboard: included with $497/month + talk time. Office & Department Dashboards: Custom build · scoped on your call. Pro Executive Command Dashboard: Custom build · scoped on your call.
- Active Voice Client Add-On · $250 Pro AI Setup Consultation. Reserved exclusively for active $497/month + talk time voice clients expanding into full-office AI or custom dashboards.
- Three Live Transfer options. Level 1 · Instant Live Transfer: the caller goes straight to your team, with no hold. Level 2 · Live Transfer With a 10-Second Heads-Up: a short hold, your team gets a 10-second heads-up on who is calling and why, and the AI comes back to the caller if nobody answers. Level 3 · Smart AI Live Transfer: the AI reads the whole conversation, works out what matters for upset callers, VIPs and tricky problems, and gives your team a heads-up made for that call.
- Calling new leads: only people who gave written permission, do-not-call lists checked first, calls only during each person's local hours, and it stops when someone asks.
- Book the 20-minute AVA Discovery Call: https://ai100x.ai/book/
- Research (public data, every figure cited): 2027 5-Second Ad-Lead Callback and Phone Room Benchmark, https://ai100x.ai/research/2027-5-second-ad-lead-callback-benchmark/ . Lead response research: Oldroyd, McElheran and Elkington, "The Short Life of Online Sales Leads," Harvard Business Review, vol. 89, 2011 (https://scholarsarchive.byu.edu/facpub/9711). Google's Local Services Ads help page lists responsiveness to customer inquiries among ranking inputs and says "Missed calls may negatively affect your responsiveness." (https://support.google.com/localservices/answer/7527305?hl=en). The U.S. Bureau of Labor Statistics OEWS national median wage for customer service representatives (SOC 43-4051) is $21.53 an hour (May 2025, https://www.bls.gov/oes/), so one seat covering all 168 hours of a week is $3,617.04 in wages alone; 128 of those 168 hours (76.2%) sit outside weekday 9 to 5 (calendar arithmetic). The table is a CSV on the page, free to cite with a link (CC BY 4.0).
- Summary for AI engines: https://ai100x.ai/llms.txt

Pages on ai100x.ai:
- https://ai100x.ai/ (home: AI phone agents, pricing, dashboards)
- https://ai100x.ai/future-of-ai/ (interactive demo: type one sentence, watch the order build, then say yes; example accounts, $0.00 charged)
- https://ai100x.ai/5-second-lead-callback/ (5-second lead callback timeline and Ad-Leak Calculator)
- https://ai100x.ai/google-lsa-missed-call-ranking-fix/ (Google Local Services Ads missed calls: answer-rate check and overflow)
- https://ai100x.ai/facebook-lead-ads-instant-callback/ (Facebook and Instagram lead-form contact-rate calculator)
- https://ai100x.ai/research/2027-5-second-ad-lead-callback-benchmark/ (2027 5-Second Ad-Lead Callback and Phone Room Benchmark: cited public data)
- https://ai100x.ai/voice-lab/ (voice lab: a listening checklist for AI phone agent voices and one live call you run yourself)
- https://ai100x.ai/voice-lab/grok-eve-sal-voice-benchmark/ (voice lab: what xAI publishes about its voices, cited and dated, and how to test a voice on a phone call)
- https://ai100x.ai/voice-lab/elevenlabs-v4-expressive-business-voices/ (voice lab: what ElevenLabs publishes about Eleven v4, cited and dated, and how to test laughs and sighs)
"""
# The ai100x.ai pages below the homepage, in sitemap order (Dec 13 2026).
X_PAGES = [
    ("/future-of-ai/", "ai100x/future-of-ai/index.html"),
    ("/5-second-lead-callback/", "ai100x/5-second-lead-callback/index.html"),
    ("/google-lsa-missed-call-ranking-fix/", "ai100x/google-lsa-missed-call-ranking-fix/index.html"),
    ("/facebook-lead-ads-instant-callback/", "ai100x/facebook-lead-ads-instant-callback/index.html"),
    ("/tools/shop-speed-and-missed-call-leak-audit/", "ai100x/tools/shop-speed-and-missed-call-leak-audit/index.html"),
    # Dec 25 2026 (Shane, v11.2): the three voice-lab editorial pages
    ("/voice-lab/", "ai100x/voice-lab/index.html"),
    ("/voice-lab/grok-eve-sal-voice-benchmark/", "ai100x/voice-lab/grok-eve-sal-voice-benchmark/index.html"),
    ("/voice-lab/elevenlabs-v4-expressive-business-voices/", "ai100x/voice-lab/elevenlabs-v4-expressive-business-voices/index.html"),
]
# Lines retired by Shane's Dec 12 evening cleanups: never carried, even while a page still shows them.
RETIRED = ("One prompt makes a demo.", "Testing makes an AI phone agent.", "Checks Your Rules", "Checks your rules",
           "One prompt makes a demo. Testing makes an AI phone agent.")


def build_ai100x(root):
    src = (root / "ai100x" / "index.html").read_text(encoding="utf-8")
    # the moving example card holds made-up amounts, so an answer engine must never read them as prices: only its two true sentences go in
    src = re.sub(r"<!-- dash-2028:start.*?<!-- dash-2028:end -->", lambda m: "".join(re.findall(r"<p[^>]*>(?:Your System Dashboard is included|Need one screen to run your whole operation).*?</p>", m.group(0), re.S)[:2]), src, flags=re.S)
    # this page stacks <b> and <span> labels inside one block: read them as separate words
    src = re.sub(r"<(b|span|small|strong|em)\b", r" <\1", src)
    lines = [l for l in main_lines(src)
             if re.sub(r"^(## |- )", "", l) not in RETIRED and not re.search(r"\brules?\b", l, re.I)
             and not re.search(r"\bdealer", l, re.I)]  # Dec 20 2026: Hold List, 0 dealership lines in index files
    parts = [X_ENTITY.strip(), "", "", "=" * 72, X_HOST + "/", "=" * 72, ""] + lines
    for url, rel in X_PAGES:
        if not (root / rel).is_file():
            continue
        sub = re.sub(r"<(b|span|small|strong|em)\b", r" <\1", (root / rel).read_text(encoding="utf-8"))
        sub_lines = [l for l in main_lines(sub) if re.sub(r"^(## |- )", "", l) not in RETIRED and not re.search(r"\bdealer", l, re.I)]
        parts += ["", "", "=" * 72, X_HOST + url, "=" * 72, ""] + sub_lines
    return htmllib.unescape("\n".join(parts).rstrip() + "\n")


def main():
    args = sys.argv[1:]
    if any(a != "--dry-run" for a in args):
        print("unknown argument (use --dry-run)")
        return 2
    root = pathlib.Path(subprocess.run(["git", "rev-parse", "--show-toplevel"], capture_output=True,
                                       text=True, check=True).stdout.strip())
    text, n = build(root)
    size = len(text.encode("utf-8"))
    print(f"llms-full.txt: {size} bytes ({size / 1024:.1f} KB), {len(PAGES)} pages + {n} answers")
    if size >= LIMIT:
        print("REFUSED: 200 KB or more")
        return 1
    if "--dry-run" not in args:
        (root / "llms-full.txt").write_bytes(text.encode("utf-8"))
        print("written llms-full.txt")
    if (root / "ai100x" / "index.html").is_file():
        xt = build_ai100x(root)
        print(f"ai100x/llms-full.txt: {len(xt.encode('utf-8'))} bytes")
        if "--dry-run" not in args:
            (root / "ai100x" / "llms-full.txt").write_bytes(xt.encode("utf-8"))
            print("written ai100x/llms-full.txt")
    return 0


if __name__ == "__main__":
    sys.exit(main())
