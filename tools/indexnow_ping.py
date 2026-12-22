#!/usr/bin/env python3
# =============================================================================
# tools/indexnow_ping.py  ·  3-SITE INDEX PING  ·  2026-12-12
# -----------------------------------------------------------------------------
# After a go-live: tell IndexNow (Bing, Yandex, Seznam, Naver and the answer
# engines that read from them) that the pages of all three sites changed, and
# print the three sitemaps to resubmit by hand in Google Search Console
# (Google does not take IndexNow).
#
#   aivoiceagency.ai   sitemap.xml            (this repo)
#   ai100x.ai          ai100x/sitemap.xml     (this repo, its own Vercel project)
#   aichauffeur.ai     ../aichauffeur/sitemap.xml when that repo sits beside this
#                      one, else the live https://aichauffeur.ai/sitemap.xml
#
# SAFE BY DEFAULT: with no flag it is a dry run. It builds and checks every
# list and sends NOTHING. A real ping needs --send, typed on purpose, and only
# after the pages are live:
#
#   python3 tools/indexnow_ping.py                    dry run, all three sites
#   python3 tools/indexnow_ping.py --host=ai100x.ai   dry run, one site
#   python3 tools/indexnow_ping.py --send             ping all three (after go-live)
#   python3 tools/indexnow_ping.py --since=2026-12-22T05:00:00Z   only pages whose sitemap <lastmod> is that new (add --send)
#
# Before it posts, --send fetches https://<host>/<key>.txt and refuses unless
# the body is the key: IndexNow answers 403 without that file, and a 403 reads
# like a network fault. Every URL must sit on its own host, and a private path
# (work, hq, cockpit, legacy, preview, api, reports) is never submitted.
# Standard library only. Exit 0 = all good, 1 = something refused or rejected.
# =============================================================================

import datetime
import json
import pathlib
import re
import sys
import urllib.error
import urllib.request

ENDPOINT = "https://api.indexnow.org/indexnow"
KEY = "69c6723b4b145a13877f1c954bdb0e09"   # public by design: it is served at /<key>.txt on each site
UA = "indexnow-ping/1.0"
ROOT = pathlib.Path(__file__).resolve().parent.parent
# Dec 19 2026: /tools/ pages are public index,follow calculators, so /tools/ left this list.
# A genuine noindex page is caught by NOINDEX below (its own robots meta), never by its folder name.
PRIVATE = re.compile(r"^/(work|hq|cockpit|legacy|preview[^/]*|api|reports|docs|staging|proposal|for/partner-[^/]*)(/|$)")
NOINDEX = re.compile(r'<meta\s+name=["\']robots["\'][^>]*content=["\'][^"\']*noindex', re.I)

SITES = [
    dict(host="aivoiceagency.ai", local=ROOT / "sitemap.xml", web=ROOT),
    dict(host="ai100x.ai", local=ROOT / "ai100x" / "sitemap.xml", web=ROOT / "ai100x"),
    dict(host="aichauffeur.ai", local=ROOT.parent / "aichauffeur" / "sitemap.xml", web=ROOT.parent / "aichauffeur"),
]


def http(url, data=None):
    req = urllib.request.Request(url, data=data, headers={"User-Agent": UA, "Content-Type": "application/json; charset=utf-8"})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status, r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8", "replace")
    except Exception as e:  # network down, DNS, proxy
        return 0, str(e)


def moment(text):
    """A sitemap date as a real point in time, so -06:00 and Z dates compare right. A bare day counts from midnight UTC."""
    t = datetime.datetime.fromisoformat(text.strip().replace("Z", "+00:00"))
    return t if t.tzinfo else t.replace(tzinfo=datetime.timezone.utc)


def sitemap_urls(site, since=None):
    if site["local"].is_file():
        xml, src = site["local"].read_text(encoding="utf-8"), str(site["local"].relative_to(ROOT.parent))
    else:
        status, xml = http(f"https://{site['host']}/sitemap.xml")
        src = f"https://{site['host']}/sitemap.xml (live, HTTP {status})"
        if status != 200:
            return None, src
    xml = re.sub(r"<!--.*?-->", "", xml, flags=re.S)
    if since is None:
        return [u.strip() for u in re.findall(r"<loc\b[^>]*>(.*?)</loc>", xml, flags=re.S)], src
    urls = []
    for row in re.findall(r"<url>(.*?)</url>", xml, flags=re.S):
        loc, mod = re.search(r"<loc\b[^>]*>(.*?)</loc>", row, re.S), re.search(r"<lastmod>(.*?)</lastmod>", row, re.S)
        if loc and mod and moment(mod.group(1)) >= since:
            urls.append(loc.group(1).strip())
    return urls, src


def is_noindex(site, url):
    """True when the page's own file in the repo carries a robots noindex meta."""
    path = re.sub(r"^https://[^/]+", "", url).strip("/")
    base = site["web"] / path if path else site["web"]
    for f in (base / "index.html", base.with_suffix(".html") if path else base / "index.html"):
        if f.is_file():
            return bool(NOINDEX.search(f.read_text(encoding="utf-8", errors="replace")[:20000]))
    return False


def main():
    args = sys.argv[1:]
    send = "--send" in args
    only = next((a.split("=", 1)[1] for a in args if a.startswith("--host=")), None)
    since = next((moment(a.split("=", 1)[1]) for a in args if a.startswith("--since=")), None)
    bad = [a for a in args if a != "--send" and not a.startswith(("--host=", "--since="))]
    if bad:
        print(f"unknown argument(s): {' '.join(bad)}  (use --send, --host=<site> and/or --since=<date>)")
        return 2
    print("MODE:", "SEND (real ping)" if send else "DRY RUN (nothing is sent; add --send after go-live)")
    ok = True
    for site in SITES:
        host = site["host"]
        if only and host != only:
            continue
        print(f"\n=== {host} ===")
        urls, src = sitemap_urls(site, since)
        print(f"sitemap  {src}")
        if urls is None:
            print("REFUSED  sitemap could not be read")
            ok = False
            continue
        foreign = [u for u in urls if not re.match(rf"^https://{re.escape(host)}(/|$)", u)]
        private = [u for u in urls if PRIVATE.match(re.sub(r"^https://[^/]+", "", u) or "/")]
        private += [u for u in urls if u not in private and is_noindex(site, u)]
        if foreign or private:
            for u in foreign:
                print(f"REFUSED  off-host URL in sitemap: {u}")
            for u in private:
                print(f"REFUSED  private or noindex path in sitemap: {u}")
            ok = False
            continue
        print(f"urls     {len(urls)} on {host}" + (f" changed since {since.isoformat()}" if since else ""))
        if not urls:
            print("NOTHING  no page on this site changed since then")
            continue
        if not send:
            continue
        status, body = http(f"https://{host}/{KEY}.txt")
        if status != 200 or body.strip() != KEY:
            print(f"REFUSED  key file https://{host}/{KEY}.txt answered HTTP {status}; it must return the key")
            ok = False
            continue
        payload = json.dumps({"host": host, "key": KEY, "keyLocation": f"https://{host}/{KEY}.txt", "urlList": urls}).encode("utf-8")
        status, body = http(ENDPOINT, payload)
        good = status in (200, 202)
        print(f"{'ACCEPTED' if good else 'REJECTED'} IndexNow HTTP {status} {body[:200]}")
        ok = ok and good
    print("\nGoogle Search Console: resubmit these three by hand (Sitemaps > Add a new sitemap):")
    for site in SITES:
        if not only or site["host"] == only:
            print(f"  https://{site['host']}/sitemap.xml")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
