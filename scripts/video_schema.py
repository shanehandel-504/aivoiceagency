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
ORG = {"ava": "https://aivoiceagency.ai/#organization", "ai100x": "https://ai100x.ai/#organization", "aic": "https://aichauffeur.ai/#organization"}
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
            "name": slot.get("title") or "How It Gets Set Up for You", "description": slot.get("description") or desc,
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


# Wave 3 (Dec 19 2026): the public player pages. Each page gets one @graph of VideoObjects, one per player it
# serves, with both thumbnails (16:9 + 9:16), the caption text as transcript, and three Clip key moments.
# The player guard above still applies: no visible <video> on an index,follow page = no block.
PAGE_TARGETS = {
    ROOT / "watch" / "index.html": ("https://aivoiceagency.ai/watch", ["ava"]),
    ROOT / "videos" / "index.html": ("https://aivoiceagency.ai/videos", ["ava", "aic", "ai100x"]),
}
UPLOAD_TS = "2026-12-20T23:30:00-06:00"
# (start second, name) per film; keep in step with the captions
CLIPS = {
    "ava": [(0, "What an AI phone agent is"), (11, "How it books the job"), (17, "When a caller needs a person")],
    "aic": [(0, "Caller asks for a black SUV"), (11, "Golf bags and flight details"), (18, "Trip booked and trip sheet sent")],
    "ai100x": [],
}


def secs(slot):
    return int(re.sub(r"\D", "", slot.get("duration") or "PT30S") or 30)


def vtt_text(url):
    rel = url.split("aivoiceagency.ai/", 1)[-1] if "aivoiceagency.ai/" in url else ""
    f = ROOT / rel
    if not rel or not f.is_file():
        return ""
    out = []
    for line in f.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line == "WEBVTT" or "-->" in line or line.isdigit():
            continue
        out.append(line)
    return " ".join(out)


def page_block(page_url, brands, data):
    nodes = []
    for brand in brands:
        slot = data.get(brand) or {}
        if not ready(slot):
            continue
        _, _, desc = TARGETS[brand]
        wide = (slot.get("mp4Wide") or slot["mp4"]).strip()
        thumbs = [t.strip() for t in (slot.get("posterWide"), slot.get("poster")) if t and IMG.match(t.strip())]
        node = {"@type": "VideoObject", "@id": f"{page_url}#video-{brand}",
                "name": slot.get("title") or "How It Gets Set Up for You", "description": slot.get("description") or desc,
                "thumbnailUrl": thumbs, "contentUrl": wide, "uploadDate": UPLOAD_TS,
                "duration": slot.get("duration") or "PT30S", "inLanguage": "en-US",
                "isFamilyFriendly": True, "publisher": {"@id": ORG["ava"]},
                "embedUrl": f"{page_url}?xv={brand}"}
        tx = vtt_text(slot.get("vttWide") or slot.get("vtt") or "")
        if tx:
            node["transcript"] = tx
        node["hasPart"] = [{"@type": "Clip", "name": n, "startOffset": a, "endOffset": b,
                            "url": f"{page_url}?xv={brand}&t={a}"} for (a, n), b in zip(CLIPS[brand], [c[0] for c in CLIPS[brand]][1:] + [secs(slot)])]
        nodes.append(node)
    if not nodes:
        return ""
    g = {"@context": "https://schema.org", "@graph": nodes}
    return f'{BEGIN}\n<script type="application/ld+json">{json.dumps(g, ensure_ascii=False)}</script>\n{END}\n'


def run_pages(mode, data):
    emitted = drift = 0
    for page, (url, brands) in PAGE_TARGETS.items():
        if not page.is_file():
            continue
        html = page.read_text(encoding="utf-8")
        ok, why = player_page(html)
        want = page_block(url, brands, data) if ok else ""
        emitted += want.count('"VideoObject"')
        m = REGION.search(html)
        have = m.group(0) if m else ""
        if have == want:
            print(f"page    {url}  in step ({why})")
            continue
        drift += 1
        print(f"page    {url}  {'writing' if mode == '--write' else 'would write'} ({why})")
        if mode == "--write":
            html = REGION.sub("", html) if have else html
            if want:
                html = html.replace("</head>", want + "</head>", 1)
            page.write_text(html, encoding="utf-8")
    return emitted, drift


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
    pe, pd = run_pages(mode, data)
    print(f"VideoObject blocks emitted: {emitted} home + {pe} on player pages")
    return 1 if (mode == "--check" and (drift or pd)) else 0


if __name__ == "__main__":
    sys.exit(main())
