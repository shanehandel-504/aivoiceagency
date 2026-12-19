#!/usr/bin/env python3
# =============================================================================
# scripts/video_schema.py  ·  GUARDED VideoObject JSON-LD  ·  2026-12-19
# -----------------------------------------------------------------------------
# Reads assets/video/explainer.json (the same file portal.js v13 reads) and
# writes one VideoObject JSON-LD block per brand ONLY when that brand has a real
# https .mp4 AND a real https .jpg/.jpeg/.png/.webp poster. Empty slot = no
# schema, no file change. Today every slot is empty, so it emits 0.
#
#   python3 scripts/video_schema.py            dry run: print what would emit
#   python3 scripts/video_schema.py --write    write the blocks into the pages
#   python3 scripts/video_schema.py --check    exit 1 if a page is out of step
#
# The block lives between <!-- VIDEO:SCHEMA --> markers inside <head>, so a
# rerun replaces it and an emptied slot removes it. Only the brand home page
# that shows the explainer gets it (TARGETS), and only when that page is index,follow
# and serves a visible <video> player (player_page guard, Dec 19 2026). Never touches <script> bodies
# other than its own marker region. Video law: business setup explainer only.
# =============================================================================
import json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "assets" / "video" / "explainer.json"
# brand -> (page file in a repo checkout, site origin, description); ORG = the publisher @id each site's graph uses
ORG = {"ava": "https://aivoiceagency.ai/#organization", "ai100x": "https://ai100x.ai/#org", "aic": "https://aichauffeur.ai/#organization"}
TARGETS = {
    "ava": (ROOT / "index.html", "https://aivoiceagency.ai",
            "A recorded AI phone agent call, then a 30-second walkthrough of how AI Voice Agency sets up a 100% Done-For-You AI phone agent for your business."),
    "ai100x": (ROOT / "ai100x" / "index.html", "https://ai100x.ai",
               "A recorded consented callback four seconds after a web form, then a 30-second walkthrough of how AI100X sets up a multi-location AI phone room on one shared brain."),
    "aic": (ROOT.parent / "aichauffeur" / "index.html", "https://aichauffeur.ai",
            "A recorded AI phone agent call with an airport pickup quote, then a 30-second walkthrough of how AI Chauffeur sets up a 100% Done-For-You AI phone agent for your fleet."),
}
UPLOAD_DATE = "2026-12-19"
MP4 = re.compile(r"^https://[^\s\"'<>]+\.mp4(\?[^\s\"'<>]*)?$", re.I)
IMG = re.compile(r"^https://[^\s\"'<>]+\.(jpe?g|png|webp)(\?[^\s\"'<>]*)?$", re.I)
BEGIN, END = "<!-- VIDEO:SCHEMA -->", "<!-- /VIDEO:SCHEMA -->"
REGION = re.compile(re.escape(BEGIN) + r".*?" + re.escape(END) + r"\n?", re.S)


def ready(slot):
    return bool(slot) and bool(MP4.match(slot.get("mp4", "").strip())) and bool(IMG.match(slot.get("poster", "").strip()))


# Dec 19 2026 guard: a VideoObject only goes on an index,follow page that serves a visible <video> player
# in its own HTML (outside our marker region). A page without a player gets none, so Search Console never
# flags a missing video. A <video> inside a hidden element or added later by script does not count.
ROBOTS = re.compile(r'<meta\s+name=["\']robots["\']\s+content=["\']([^"\']*)["\']', re.I)
VIDEO = re.compile(r"<video\b[^>]*>", re.I)


def player_page(html):
    body = REGION.sub("", html)
    m = ROBOTS.search(body)
    if m and re.search(r"noindex|nofollow", m.group(1), re.I):
        return False, "not index,follow"
    for v in VIDEO.finditer(body):
        if not re.search(r"\bhidden\b|display\s*:\s*none", v.group(0), re.I):
            return True, "visible <video> served"
    return False, "no visible <video> in served HTML"


def block(brand, slot):
    _, origin, desc = TARGETS[brand]
    node = {"@context": "https://schema.org", "@type": "VideoObject",
            "name": slot.get("title") or "How It Gets Set Up for You", "description": desc,
            "thumbnailUrl": [slot["poster"].strip()], "contentUrl": slot["mp4"].strip(),
            "uploadDate": slot.get("uploadDate") or UPLOAD_DATE, "inLanguage": "en-US",
            "publisher": {"@id": ORG[brand]}}
    if slot.get("mp4Wide") and MP4.match(slot["mp4Wide"].strip()):
        node["contentUrl"] = slot["mp4Wide"].strip()
    if slot.get("posterWide") and IMG.match(slot["posterWide"].strip()):
        node["thumbnailUrl"] = [slot["posterWide"].strip()]
    if slot.get("duration"):
        node["duration"] = slot["duration"]
    return f'{BEGIN}\n<script type="application/ld+json">{json.dumps(node, ensure_ascii=False)}</script>\n{END}\n'


def main():
    mode = "--write" if "--write" in sys.argv else "--check" if "--check" in sys.argv else "dry"
    data = json.loads(SRC.read_text(encoding="utf-8"))
    emitted, drift = 0, 0
    for brand, (page, origin, _) in TARGETS.items():
        slot = data.get(brand) or {}
        want = block(brand, slot) if ready(slot) else ""
        emitted += bool(want)
        if not page.is_file():
            print(f"{brand:7} {'READY' if want else 'empty'}  page not in this checkout: {page}")
            continue
        html = page.read_text(encoding="utf-8")
        if want:
            has_player, why = player_page(html)
            if not has_player:
                print(f"{brand:7} READY  guard: {why} ({origin}/), no VideoObject")
                want = ""
                emitted -= 1
        have = REGION.search(html)
        have = have.group(0) if have else ""
        if have == want:
            print(f"{brand:7} {'READY' if want else 'empty'}  in step ({origin}/)")
            continue
        drift += 1
        print(f"{brand:7} {'READY' if want else 'empty'}  {'would write' if mode != '--write' else 'writing'} ({origin}/)")
        if mode == "--write":
            html = REGION.sub("", html) if have else html
            if want:
                html = html.replace("</head>", want + "</head>", 1)
            page.write_text(html, encoding="utf-8")
    print(f"VideoObject blocks emitted: {emitted}")
    return 1 if (mode == "--check" and drift) else 0


if __name__ == "__main__":
    sys.exit(main())
