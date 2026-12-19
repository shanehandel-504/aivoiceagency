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
# that shows the explainer gets it (TARGETS). Never touches <script> bodies
# other than its own marker region. Video law: business setup explainer only.
# =============================================================================
import json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "assets" / "video" / "explainer.json"
# brand -> (page file in a repo checkout, site origin, description); ORG = the publisher @id each site's graph uses
ORG = {"ava": "https://aivoiceagency.ai/#organization", "ai100x": "https://ai100x.ai/#org", "aic": "https://aichauffeur.ai/#organization"}
TARGETS = {
    "ava": (ROOT / "index.html", "https://aivoiceagency.ai",
            "How AI Voice Agency sets up a 100% Done-For-You AI phone agent for your business."),
    "ai100x": (ROOT / "ai100x" / "index.html", "https://ai100x.ai",
               "How AI100X sets up a multi-location AI phone room on one shared brain."),
    "aic": (ROOT.parent / "aichauffeur" / "index.html", "https://aichauffeur.ai",
            "How AI Chauffeur sets up a 100% Done-For-You AI phone agent for your fleet."),
}
UPLOAD_DATE = "2026-12-19"
MP4 = re.compile(r"^https://[^\s\"'<>]+\.mp4(\?[^\s\"'<>]*)?$", re.I)
IMG = re.compile(r"^https://[^\s\"'<>]+\.(jpe?g|png|webp)(\?[^\s\"'<>]*)?$", re.I)
BEGIN, END = "<!-- VIDEO:SCHEMA -->", "<!-- /VIDEO:SCHEMA -->"
REGION = re.compile(re.escape(BEGIN) + r".*?" + re.escape(END) + r"\n?", re.S)


def ready(slot):
    return bool(slot) and bool(MP4.match(slot.get("mp4", "").strip())) and bool(IMG.match(slot.get("poster", "").strip()))


def block(brand, slot):
    _, origin, desc = TARGETS[brand]
    node = {"@context": "https://schema.org", "@type": "VideoObject",
            "name": slot.get("title") or "How It Gets Set Up for You", "description": desc,
            "thumbnailUrl": [slot["poster"].strip()], "contentUrl": slot["mp4"].strip(),
            "uploadDate": slot.get("uploadDate") or UPLOAD_DATE, "inLanguage": "en-US",
            "publisher": {"@id": ORG[brand]}}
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
