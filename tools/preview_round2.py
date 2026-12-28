#!/usr/bin/env python3
"""tools/preview_round2.py · Round 2 (Dec 27 2026) · 2028 funnel (Dec 28 2026)

Makes /preview-round2/ and /preview-master-2028/ on the three sites: a hidden copy of each homepage as it stands on this branch, for a look on a
phone before the typed GO. The copy is the homepage byte for byte except for its head: the robots tag says
noindex, nofollow, noarchive, and the canonical link, the share-card tags and the visitor counting scripts are left out.
vercel.json sends the same robots words as a header. The copy is not in a sitemap or an llms file and no page links to it.

  python3 tools/preview_round2.py --aic ../aichauffeur            check: exit 1 when a copy is out of step
  python3 tools/preview_round2.py --aic ../aichauffeur --write    write the copies
Standard library only.
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
ROBOTS = '<meta name="robots" content="noindex, nofollow, noarchive">'
NAMES = ("preview-round2", "preview-master-2028")
DROP = [
    r'<link rel="canonical"[^>]*>\n?',
    r'<meta property="og:[^>]*>\n?',
    r'<meta name="twitter:[^>]*>\n?',
    r'<script[^>]*src="[^"]*/js/tracking\.js[^"]*"[^>]*></script>\n?',
    r'<script[^>]*src="/_vercel/insights/script\.js"[^>]*></script>\n?',
]


def build(html):
    out, n = re.subn(r'<meta name="robots" content="[^"]*">', ROBOTS, html, count=1)
    if n != 1:
        raise SystemExit("no robots tag to change")
    for rx in DROP:
        out = re.sub(rx, "", out)
    if "noindex, nofollow, noarchive" not in out or 'rel="canonical"' in out:
        raise SystemExit("the copy is not hidden")
    return out


def main():
    args = sys.argv[1:]
    write = "--write" in args
    sites = [ROOT, ROOT / "ai100x"]
    if "--aic" in args:
        sites.append(pathlib.Path(args[args.index("--aic") + 1]).resolve())
    stale = 0
    for site in sites:
        src = (site / "index.html").read_text(encoding="utf-8")
        want = build(src)
        for name in NAMES:
            dst = site / name / "index.html"
            had = dst.read_text(encoding="utf-8") if dst.exists() else ""
            same = had == want
            stale += 0 if same else 1
            if write and not same:
                dst.parent.mkdir(exist_ok=True)
                dst.write_text(want, encoding="utf-8", newline="\n")
            print(("same     " if same else "written  " if write else "stale    ") + str(dst))
    if stale and not write:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
