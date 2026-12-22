#!/usr/bin/env python3
# =============================================================================
# tools/legal_ai100x.py  ·  BOX-027 (Shane, Dec 22 2026)
# -----------------------------------------------------------------------------
# https://ai100x.ai/privacy, /terms and /sms-policy on their own address, so an
# AI100X visitor never lands on another site. The rules are the same ones we
# keep on aivoiceagency.ai: this tool copies those three pages, puts the AI100X
# name and addresses on them, and wraps them in the AI100X header and footer.
# Fees, dates of billing, opt-out words, rights and limits are never touched.
#
#   terms.html           ->  ai100x/terms/index.html
#   privacy/index.html   ->  ai100x/privacy/index.html
#   sms-policy.html      ->  ai100x/sms-policy/index.html
#
# Every change is an exact, counted replacement. If a source page moves under
# it, the tool stops and names the line instead of writing a half-right page.
#
# RUN IT after any change to those three pages or to the ai100x/index.html
# header or footer:
#   python3 tools/legal_ai100x.py            write the three pages
#   python3 tools/legal_ai100x.py --check    exit 1 if any of them is behind
# =============================================================================
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT / "tools"), str(ROOT / "scripts")]
import entity_schema  # noqa: E402  (owner of the ENTITY:GRAPH block)

HOST = "ai100x.ai"
UPDATED = "December 22, 2026"
IMG = "https://ai100x.ai/assets/og-ai100x-20261216.png?v=20261216b"
CSS = "/assets/css/legal-2027.css?v=box027a"


def read(rel):
    return (ROOT / rel).read_bytes().decode("utf-8").replace("\r\n", "\n")


def between(rel, start, end):
    t = read(rel)
    if t.count(start) != 1:
        sys.exit(f"{rel} moved: expected 1 of {start[:80]!r}, found {t.count(start)}. Bring tools/legal_ai100x.py up to date.")
    a = t.index(start) + len(start)
    return t[a:t.index(end, a)].strip("\n")


def swap(rel, text, pairs):
    for old, new, n in pairs:
        c = text.count(old)
        if c != n:
            sys.exit(f"{rel} moved: expected {n} of {old[:90]!r}, found {c}. Bring tools/legal_ai100x.py up to date.")
        text = text.replace(old, new)
    left = re.findall(r"aivoiceagency\.ai(?!\">shane@|\")[^<]{0,40}|\bAVA\b[^<]{0,40}", text.replace("shane@aivoiceagency.ai", ""))
    if left:
        sys.exit(f"{rel}: words from the other site are still on the AI100X page: {left[:4]}")
    return text


PAGES = [
    {
        "src": "terms.html", "path": "terms", "name": "Terms of Service",
        "body": ('<div class="page-wrap">', "</div>\n\n<!-- BRIDGE:FOOTER -->"),
        "title": "Terms of Service | AI100X",
        "desc": "Terms of Service for AI100X, an AI Voice Agency property. Month to month, how billing works, and how to stop.",
        "swaps": [
            ('  <div class="last-updated">Last updated: December 21, 2026</div>', f'  <p class="lg-date">Last updated: {UPDATED}</p>', 1),
            ('services provided by AI Voice Agency ("Company,"', 'services provided by AI100X, an AI Voice Agency property ("Company,"', 1),
            ("our website at aivoiceagency.ai and", "our website at ai100x.ai and", 1),
            ('<a href="https://aivoiceagency.ai">aivoiceagency.ai</a>', '<a href="https://ai100x.ai/">ai100x.ai</a>', 1),
        ],
    },
    {
        "src": "privacy/index.html", "path": "privacy", "name": "Privacy Policy",
        "body": ('<main class="pv-wrap pv-body">', "</main>"),
        "title": "Privacy Policy | AI100X",
        "desc": "What AI100X collects, why we collect it, how our text messages work, and how to stop hearing from us. Plain English.",
        "swaps": [
            ('  <p class="pv-eyebrow">Legal</p>\n', "", 1),
            ('<p class="pv-lede">', '<p class="lg-lead">', 1),
            ('<p class="pv-stamp">Last updated: October 31, 2026</p>', f'<p class="lg-date">Last updated: {UPDATED}</p>', 1),
            ('AI Voice Agency ("we," "us," "our") runs AVA, an AI phone agent that answers calls for local service businesses.',
             'AI100X ("we," "us," "our") is an AI Voice Agency property. We run AI phone agents that answer calls for businesses with more than one location.', 1),
            ('<a href="/book?brand=ava">aivoiceagency.ai/book</a>', '<a href="/book/?brand=ai100x">ai100x.ai/book</a>', 2),
            ("when AVA handles a call, we keep the recording and the written transcript so we can improve how AVA answers",
             "when our AI phone agent handles a call, we keep the recording and the written transcript so we can improve how it answers", 1),
            ("To make AVA better at answering calls.", "To make our AI phone agents better at answering calls.", 1),
            ("your AVA Discovery Call", "your Discovery Call", 1),
            ("Fill out a form on aivoiceagency.ai that", "Fill out a form on ai100x.ai that", 1),
            ("<p>AVA may record calls", "<p>Our AI phone agents may record calls", 1),
            ('<a href="https://aivoiceagency.ai">aivoiceagency.ai</a>', '<a href="https://ai100x.ai/">ai100x.ai</a>', 1),
            ('<a href="/sms-policy.html">', '<a href="/sms-policy">', 1),
            ('<div class="pv-sms">', '<div class="lg-box">', 1),
            ('<div class="pv-panel">', '<div class="lg-box">', 2),
            ('<ul class="pv-contact">', '<ul class="lg-contact">', 1),
            ('<span class="pv-contact-label">', '<span class="lg-label">', 3),
        ],
    },
    {
        "src": "sms-policy.html", "path": "sms-policy", "name": "SMS Policy",
        "body": ('<div class="page-wrap">', "</div>\n\n<!-- BRIDGE:FOOTER -->"),
        "title": "SMS &amp; A2P Messaging Policy | AI100X",
        "desc": "The AI100X text message policy: what we send, how you say yes, and how to stop.",
        "swaps": [
            ('  <div class="section-label">// SMS Policy</div>\n', "", 1),
            ('  <div class="last-updated">Last updated: May 13, 2026</div>', f'  <p class="lg-date">Last updated: {UPDATED}</p>', 1),
            ('operated by AI Voice Agency ("we," "us," "AVA") under', 'operated by AI Voice Agency for AI100X ("we," "us") under', 1),
            ('<div class="compliance-callout">\n    AI Voice Agency uses its', '<div class="lg-box">\n    AI100X uses the AI Voice Agency', 1),
            ("your AVA Discovery Call and setup", "your Discovery Call and setup", 1),
            ("Submit a contact form on aivoiceagency.ai that", "Submit a contact form on ai100x.ai that", 1),
        ],
    },
]


def chrome():
    """The header and footer the AI100X homepage carries, minus the lines that belong to that page only."""
    home = "ai100x/index.html"
    header = "<header" + between(home, "<header", "</header>") + "</header>"
    footer = "<footer" + between(home, "<footer", "</footer>") + "</footer>"
    header = swap(home, header, [('href="#top" aria-label="AI100X, top of page"', 'href="/" aria-label="AI100X home"', 1)])
    maps = ' <span translate="no">Google Maps</span>™ is a trademark of Google LLC.'
    fam = '<p class="fam">Platform family: <span style="white-space:nowrap">aivoiceagency.ai · aichauffeur.ai · ai100x.ai</span></p>'
    if footer.count(maps) != 1 or footer.count(fam) != 1:
        sys.exit("ai100x/index.html footer moved. Bring tools/legal_ai100x.py up to date.")
    return header, footer.replace(maps, ""), re.search(r'/assets/css/clean-2027\.css\?v=(\w+)', read(home)).group(1)


def build():
    header, footer, tok = chrome()
    out = {}
    for p in PAGES:
        body = swap(p["src"], between(p["src"], *p["body"]), p["swaps"])
        url = f"https://{HOST}/{p['path']}/"
        plain = p["title"].replace("&amp;", "&")
        ld = json.dumps({"@context": "https://schema.org", "@graph": [
            {"@type": "WebPage", "@id": url + "#webpage", "url": url, "name": plain, "isPartOf": {"@id": "https://ai100x.ai/#website"}},
            {"@type": "WebSite", "@id": "https://ai100x.ai/#website", "name": "AI100X", "url": "https://ai100x.ai/", "publisher": {"@id": entity_schema.X_ID}},
            {"@type": "BreadcrumbList", "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": "Home", "item": "https://ai100x.ai/"},
                {"@type": "ListItem", "position": 2, "name": p["name"], "item": url}]}]}, ensure_ascii=False)
        graph = entity_schema.region("\n", HOST).strip("\n")
        out[f"ai100x/{p['path']}/index.html"] = f"""<!DOCTYPE html>
<!-- Built by tools/legal_ai100x.py from {p['src']}. Change that page, then run the tool. -->
<html lang="en" data-brand="ai100x">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{p['title']}</title>
<meta name="robots" content="index, follow">
<meta name="description" content="{p['desc']}">
<link rel="canonical" href="{url}">
<meta name="theme-color" content="#F4F7FC">
<link rel="icon" href="/favicon.ico?v=20261215b" sizes="any">
<link rel="icon" href="/favicon.svg?v=20261215b" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=20261215b" sizes="180x180">
<meta property="og:type" content="website">
<meta property="og:url" content="{url}">
<meta property="og:site_name" content="AI100X">
<meta property="og:title" content="{p['title']}">
<meta property="og:description" content="{p['desc']}">
<meta property="og:image" content="{IMG}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{p['title']}">
<meta name="twitter:description" content="{p['desc']}">
<meta name="twitter:image" content="{IMG}">
<script type="application/ld+json">{ld}</script>
<link rel="preload" href="/preview-unified/fonts/geist-variable.woff2" as="font" type="font/woff2" crossorigin>
<script src="https://aivoiceagency.ai/js/tracking.js?v=20261214c" async></script>
<style>@font-face{{font-family:"Geist";src:url("/preview-unified/fonts/geist-variable.woff2") format("woff2");font-weight:100 900;font-display:swap}}</style>
<link rel="stylesheet" href="/assets/css/clean-2027.css?v={tok}">
<link rel="stylesheet" href="{CSS}">
{graph}
</head>
<body class="cl" data-brand="ai100x">
<a class="skip" href="#main">Skip to the page</a>
{header}
<main id="main">
<section class="band cb t-pearl first"><div class="wrap lg">
{body}
</div></section>
</main>
{footer}
</body>
</html>
"""
    return out


def main():
    check, behind = "--check" in sys.argv[1:], []
    pages = build()
    for rel, text in pages.items():
        path = ROOT / rel
        if path.exists() and path.read_bytes().replace(b"\r\n", b"\n") == text.encode("utf-8"):
            continue
        behind.append(rel)
        if not check:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(text.encode("utf-8"))
    print(f"ai100x.ai legal pages: {'behind' if check else 'wrote'} {len(behind)} of {len(pages)}" + (": " + ", ".join(behind) if behind else ""))
    return 1 if check and behind else 0


if __name__ == "__main__":
    sys.exit(main())
