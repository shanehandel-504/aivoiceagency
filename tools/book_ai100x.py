#!/usr/bin/env python3
# =============================================================================
# tools/book_ai100x.py  ·  BOX-024 (Shane, Dec 22 2026)
# -----------------------------------------------------------------------------
# https://ai100x.ai/book/ on its own address, with its own name and footer. The
# AI100X site is served from the ai100x/ folder as a separate project, so it
# cannot reach /book/ of aivoiceagency.ai. This tool builds that page from the
# one booking page we keep, so the calendar scripts never drift apart:
#
#   book/index.html                     ->  ai100x/book/index.html
#   the six stylesheets that page loads ->  ai100x/assets/css/book-2027.css
#   assets/js/book-energy-2027.js       ->  ai100x/assets/js/book-energy-2027.js
#
# Every change is an exact, counted replacement. If book/index.html moves under
# it, the tool stops and names the line instead of writing a half-right page.
#
# RUN IT after any change to book/index.html, a stamp run, or an edit to
# assets/circulant.css, guide.css, bridge.css, css/theme-2027.css,
# css/theme-2027-sub.css or assets/css/book-energy-2027.css:
#   python3 tools/book_ai100x.py            write the three files
#   python3 tools/book_ai100x.py --check    exit 1 if any of them is behind
# =============================================================================
import hashlib
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT / "tools"), str(ROOT / "scripts")]
import book_brand  # noqa: E402  (one calendar id, one address builder)
import entity_schema  # noqa: E402  (owner of the ENTITY:GRAPH block)

HOST, BRAND = "ai100x.ai", "ai100x"
PAGE, CSS, JS = "ai100x/book/index.html", "ai100x/assets/css/book-2027.css", "ai100x/assets/js/book-energy-2027.js"
BEFORE = ("assets/circulant.css", "assets/guide.css")          # loaded above the page's own <style>
AFTER = ("assets/bridge.css", "css/theme-2027.css", "css/theme-2027-sub.css", "assets/css/book-energy-2027.css")

TITLE = "Book Your Discovery Call · 20 Minutes | AI100X"
DESC = "Book your Discovery Call with AI100X. 20 minutes on the phone: we go over your calls, your locations, and your full price."
SHORT = "Book your Discovery Call. 20 minutes on the phone."
IMG = "https://ai100x.ai/assets/og-ai100x-20261216.png?v=20261216b"
FOOTER = """<!-- BOOK:FOOTER100X -->
<footer class="bfoot bfoot-book">
  <p><span class="nb">&copy; 2026 AI100X &middot; Kewaskum, Wisconsin &middot;</span> <a href="tel:+14142408930" data-event="tel_tap_footer_nap">(414) 240-8930</a></p>
  <p><a href="/privacy">Privacy</a> &middot; <a href="/terms">Terms</a> &middot; <a href="/sms-policy">SMS Policy</a></p>
</footer>
<!-- /BOOK:FOOTER100X -->"""


def read(rel):
    return (ROOT / rel).read_bytes().decode("utf-8").replace("\r\n", "\n")


def token(text):
    return hashlib.sha1(text.encode("utf-8")).hexdigest()[:8]


class Page:
    def __init__(self, text):
        self.t = text

    def swap(self, old, new, n=1):
        c = self.t.count(old)
        if c != n:
            sys.exit(f"book/index.html moved: expected {n} of {old[:90]!r}, found {c}. Bring tools/book_ai100x.py up to date.")
        self.t = self.t.replace(old, new)

    def cut(self, start, end, new=""):
        """Swap one block, from a unique opening string through the first closing string after it."""
        if self.t.count(start) != 1:
            sys.exit(f"book/index.html moved: expected 1 of {start[:90]!r}, found {self.t.count(start)}. Bring tools/book_ai100x.py up to date.")
        a = self.t.index(start)
        b = self.t.index(end, a) + len(end)
        got, self.t = self.t[a:b], self.t[:a] + new + self.t[b:]
        return got


def build():
    p = Page(read("book/index.html"))
    ver = re.search(r"/assets/circulant\.css\?v=(\w+)", p.t).group(1)
    energy = re.search(r"/assets/css/book-energy-2027\.css\?v=(\w+)", p.t).group(1)

    # ---- one stylesheet, same rules in the same order as the page it comes from
    style = p.cut("<style>\n  /* /book runs on the shared token stack", "</style>", "@@CSS@@")
    parts = [(f, read(f)) for f in BEFORE] + [("book/index.html <style>", style[len("<style>"):-len("</style>")])] + [(f, read(f)) for f in AFTER]
    css = ("/* book-2027.css · built by tools/book_ai100x.py for https://ai100x.ai/book/. Do not edit: change the source files and run the tool. */\n"
           + "".join(f"\n/* ==== {name} ==== */\n{text.strip()}\n" for name, text in parts)
           + "\n/* ==== ai100x.ai only: its own cobalt on the live dot, never another site's color ==== */\n.h27 .h27-dot{background:#0052FF}\n"
           "/* the brand script between the headline and the three taps is not on this page, so the panel keeps its own top line */\n"
           "html[data-brand] body .bk-head+.pre-cal{border-top:1px solid var(--kl)!important}\n")
    if css.count("/fonts/geist-variable.woff2") + css.count("/fonts/jetbrains-mono.woff2") != 3:
        sys.exit("the font addresses in the stylesheets moved. Bring tools/book_ai100x.py up to date.")
    css = css.replace("/fonts/geist-variable.woff2", "/preview-unified/fonts/geist-variable.woff2").replace(
        "/fonts/jetbrains-mono.woff2", "/preview-unified/fonts/jetbrains-mono.woff2")
    js = read("assets/js/book-energy-2027.js")

    # ---- head
    p.swap('<html lang="en" data-theme="light" data-t27="wave1">', '<html lang="en" data-theme="light" data-t27="wave1" data-bk="ai100x" data-brand="ai100x">')
    p.swap("Book the AVA Discovery Call · 20 Minutes | AI Voice Agency", TITLE, 3)
    p.swap("Book the AVA Discovery Call. 20 minutes on the phone: we go over your calls, how you want jobs booked, and your full price.", DESC)
    p.swap("Book the AVA Discovery Call. 20 minutes on the phone.", SHORT, 2)
    p.swap('<link rel="canonical" href="https://aivoiceagency.ai/book">', '<link rel="canonical" href="https://ai100x.ai/book/">')
    p.swap('<meta property="og:url" content="https://aivoiceagency.ai/book">', '<meta property="og:url" content="https://ai100x.ai/book/">')
    p.swap('<meta property="og:site_name" content="AI Voice Agency">', '<meta property="og:site_name" content="AI100X">')
    p.swap("https://aivoiceagency.ai/assets/og-ava-20261215.png?v=20261215b", IMG, 2)
    p.cut('<link rel="icon"', ">\n", '<link rel="icon" href="/favicon.svg" type="image/svg+xml">\n')
    p.cut("<script>(function(){try{var t=localStorage.getItem('bs-theme')", "</script>\n<link rel=\"preload\"", '<link rel="preload"')
    p.swap('href="/fonts/space-grotesk.woff2"', 'href="/preview-unified/fonts/geist-variable.woff2"')
    p.cut("<style>@font-face{font-family:'Space Grotesk'", "</style>\n")
    p.cut('<link rel="stylesheet" href="/assets/circulant.css', "@@CSS@@", f'<link rel="stylesheet" href="/assets/css/book-2027.css?v={token(css)}">')
    p.swap(f'<script src="/js/tracking.js?v={ver}" async></script>', '<script src="https://aivoiceagency.ai/js/tracking.js?v=20261214c" async></script>')
    p.swap('"@id": "https://aivoiceagency.ai/#website",\n      "name": "AI Voice Agency",\n      "url": "https://aivoiceagency.ai/",',
           '"@id": "https://ai100x.ai/#website",\n      "name": "AI100X",\n      "url": "https://ai100x.ai/",')
    p.swap('"publisher": {\n        "@id": "https://aivoiceagency.ai/#organization"', f'"publisher": {{\n        "@id": "{entity_schema.X_ID}"')
    p.cut("<!-- BRIDGE:HEAD -->", "<!-- /BRIDGE:HEAD -->\n")
    p.swap("<!-- BRIDGE:CRUMBLD -->\n", "")
    p.swap("<!-- /BRIDGE:CRUMBLD -->\n", "")
    p.swap('"item":"https://aivoiceagency.ai/"}', '"item":"https://ai100x.ai/"}')
    p.swap('"item":"https://aivoiceagency.ai/book"}', '"item":"https://ai100x.ai/book/"}')
    p.cut("<!-- ENTITY:GRAPH -->", "<!-- /ENTITY:GRAPH -->", entity_schema.region("\n", HOST).strip("\n"))
    p.swap(f'<link rel="stylesheet" href="/assets/css/book-energy-2027.css?v={energy}">\n', "")
    push = re.search(r'<script defer src="/assets/js/push-talk-2027\.js\?v=\w+" data-brand="', p.t).group(0)  # Push to talk opens this site's own agent
    p.swap(push + 'ava"', push + BRAND + '"')
    dcall = re.search(r'/js/(desktop-call\.js\?v=\w+)"', p.t).group(1)  # phone links on a computer: the call bar below takes the page's own tag away
    p.swap(push + BRAND + '"', f'<script defer src="/assets/js/{dcall}"></script>\n' + push + BRAND + '"')

    # ---- body
    p.swap("<!-- BRIDGE:NAV -->\n", "")
    p.swap("<!-- /BRIDGE:NAV -->\n", "")
    p.swap('aria-label="AI Voice Agency home"><span class="h27-mark">AI VOICE AGENCY</span>', 'aria-label="AI100X home"><span class="h27-mark">AI100X</span>')
    p.swap('href="/book?brand=ava" data-event="book_click_nav"', 'href="/book/?brand=ai100x" data-event="book_click_nav"')
    p.cut("<!-- BRIDGE:CRUMB -->", "<!-- /BRIDGE:CRUMB -->\n\n")
    p.cut("  <script>(function(){var m=/[?&]brand=(aic|ai100x)", "</script>\n")
    p.swap('title="AVA discovery call calendar"', 'title="AI100X discovery call calendar"')
    amp = lambda q: q.replace("&", "&amp;")
    p.swap(amp(book_brand.utm("aivoiceagency.ai", "ava")), amp(book_brand.utm(HOST, BRAND)))
    p.cut("<!-- BOOK:BRAND -->", "<!-- /BOOK:BRAND -->", book_brand.BRAND_JS % {"brand": BRAND})
    p.cut("<!-- BRIDGE:FOOTER -->", "<!-- /BRIDGE:FOOTER -->", FOOTER)
    p.cut("<!-- Nov 29 2026 · Shane: the back button.", "</script>\n\n")
    p.cut("<!-- BRIDGE:CALLBAR -->", "<!-- /BRIDGE:CALLBAR -->\n")
    ejs = re.search(r'/assets/js/book-energy-2027\.js\?v=(\w+)"', p.t).group(1)  # its own token: the styles can change without the script
    p.swap(f'/assets/js/book-energy-2027.js?v={ejs}"', f'/assets/js/book-energy-2027.js?v={token(js)}"')
    p.swap(f'<script src="/js/back-pill.js?v={ver}" defer></script>\n', "")
    p.swap("<!DOCTYPE html>\n", "<!DOCTYPE html>\n<!-- Built by tools/book_ai100x.py from book/index.html. Change that page, then run the tool. -->\n")
    return {PAGE: p.t, CSS: css, JS: js}


def main():
    check, behind = "--check" in sys.argv[1:], []
    for rel, text in build().items():
        path = ROOT / rel
        if path.exists() and path.read_bytes().replace(b"\r\n", b"\n") == text.encode("utf-8"):
            continue
        behind.append(rel)
        if not check:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(text.encode("utf-8"))
    print(f"ai100x.ai/book/: {'behind' if check else 'wrote'} {len(behind)} of 3 files" + (": " + ", ".join(behind) if behind else ""))
    return 1 if check and behind else 0


if __name__ == "__main__":
    sys.exit(main())
