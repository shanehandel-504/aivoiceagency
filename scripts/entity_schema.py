#!/usr/bin/env python3
# =============================================================================
# scripts/entity_schema.py  ·  v3.1 · 2026-12-14 AIC knowsAbout · v3 2026-12-13  (v2 2026-12-12 · v1 RECOVERY: 2026-10-28)
# -----------------------------------------------------------------------------
# ONE entity graph on every page a machine reads, on all three sites.
#
# Every sitemap page ends up with exactly one stamp region in <head>:
#
#   <!-- ENTITY:GRAPH -->
#   <script type="application/ld+json">{"@context":...,"@graph":[...]}</script>
#   <!-- /ENTITY:GRAPH -->
#
# The graph inside is THE GRAPH below, the same four nodes on every page of
# aivoiceagency.ai, aichauffeur.ai and ai100x.ai. One difference by host: a page
# prints only its own brand's phone and email (never cross phone numbers), so
# the AVA line never appears on aichauffeur.ai and the limo line never on the
# other two. The same goes for sameAs (Dec 22 2026): it lists the profiles of the
# site's own brand and nothing else. A sister site is another brand, not the same
# thing, so parentOrganization, subOrganization and brand say how they belong together.
#
#   Organization   AI Voice Agency   (parent; brand + subOrganization = the two below)
#   Organization   AI Chauffeur      (parentOrganization = AI Voice Agency)
#   Organization   AI100X            (parentOrganization = AI Voice Agency)
#   LocalBusiness  AI Voice Agency, Kewaskum WI, service-area form: city and
#                  state only, no street and no box (Shane, Dec 11 2026)
#   (Dec 16 2026, Shane: no Person node and no founder field. Zero personal full name in schema.)
#
# The region is the ONLY place these four nodes live. Any older copy of one of
# them elsewhere on the page (an Organization node inside a page @graph, the
# Dec 11 LocalBusiness node on the homepage and the five city hubs, a
# standalone Organization block) is cut out; every other node on the page
# (WebSite, Service, FAQPage, Article, WebPage, BreadcrumbList ...) stays byte
# for byte, and the script proves it by re-parsing each block it touched.
# Other nodes keep pointing at the entity by {"@id": ".../#organization"}.
#
# The same file runs in both repos. Sites are found by their sitemap:
#   sitemap.xml          aivoiceagency.ai or aichauffeur.ai (repo root)
#   ai100x/sitemap.xml   ai100x.ai (its Vercel project is rooted at ai100x/)
#
# USAGE   python3 scripts/entity_schema.py            apply, print every page
#         python3 scripts/entity_schema.py --dry-run  print, write nothing
#         python3 scripts/entity_schema.py --check    exit 1 unless every page
#                                                     already carries the graph
# Standard library only. Line endings of each page are preserved. Idempotent.
# To change the entity (a new profile link, the Google Business Profile share
# link as "hasMap"), edit it HERE, run the script in both repos, commit both.
#
# v3 (Dec 13 2026): token slots for the Google Business Profile share link and
# the 4 Wikidata QIDs. A slot that still holds its TOKEN name prints nothing, so
# the graph stays valid until Shane supplies the real value. To fill one, put
# the real value in its constant below (GBP: the full https share link; QID:
# "Q" + digits), run this script in both repos, commit both.
# Social profile URLs are the Dec 13 set (Drive "1. WORKER #2 BRIEFING").
# =============================================================================

import json
import pathlib
import re
import subprocess
import sys

AVA_ID = "https://aivoiceagency.ai/#organization"
AIC_ID = "https://aichauffeur.ai/#organization"
X_ID = "https://ai100x.ai/#organization"  # Dec 20 2026: was "#org"; every page reference renamed with it
OLD_X_ID = "https://ai100x.ai/#org"
LB_ID = "https://aivoiceagency.ai/#localbusiness"
FOUNDER_ID = "https://aivoiceagency.ai/#founder"
MANAGED_IDS = {AVA_ID, AIC_ID, X_ID, OLD_X_ID, LB_ID, FOUNDER_ID}

# ---- TOKEN SLOTS (Dec 13 2026). Unfilled = left out of the graph. ----------
GBP_SHARE_LINK = "GBP_SHARE_LINK_TOKEN"      # 5.0-star Google Business Profile share link (hasMap + sameAs)
WIKIDATA_QID_1 = "WIKIDATA_QID_1_TOKEN"      # AI Voice Agency
WIKIDATA_QID_2 = "WIKIDATA_QID_2_TOKEN"      # AI Chauffeur
WIKIDATA_QID_3 = "WIKIDATA_QID_3_TOKEN"      # AI100X


def gbp():
    """The GBP share link as a list, or [] while the slot still holds its token."""
    return [GBP_SHARE_LINK] if GBP_SHARE_LINK.startswith("https://") else []


def wikidata(qid):
    """The Wikidata entity URL as a list, or [] while the slot still holds its token."""
    return ["https://www.wikidata.org/wiki/" + qid] if re.fullmatch(r"Q[0-9]+", qid) else []


def profile_urls(brand):
    """Filled https urls for one brand from tools/entity-profiles.json (Dec 19 2026). Empty slots stay out."""
    import json as _json
    import os as _os
    f = _os.path.join(_os.path.dirname(_os.path.dirname(_os.path.abspath(__file__))), "tools", "entity-profiles.json")
    try:
        rows = _json.load(open(f, encoding="utf-8")).get(brand, [])
    except (OSError, ValueError):
        return []
    return [r["url"] for r in rows if str(r.get("url", "")).startswith("https://")]


def merged(base, brand):
    """base sameAs list plus filled profile urls, order kept, no repeats."""
    out = []
    for u in list(base) + profile_urls(brand):
        if u not in out:
            out.append(u)
    return out


# The Dec 13 AI Voice Agency company profiles (Organization + LocalBusiness).
AVA_SOCIAL = [
    "https://www.facebook.com/AIVoiceAgency",
    "https://www.instagram.com/aivoiceagency.ai",
    "https://www.tiktok.com/@aivoiceagency.ai",
    "https://www.youtube.com/@aivoiceagency",
    "https://www.linkedin.com/company/aivoiceagency",
    "https://x.com/AIVoiceAgency",
]

ADDRESS = {  # city and state only: no street, no box (Shane, Dec 11 2026)
    "@type": "PostalAddress",
    "addressLocality": "Kewaskum",
    "addressRegion": "WI",
    "addressCountry": "US",
}

def sales_contact(phone):
    # Dec 20 2026 (Shane): the 24/7 live test line is also the sales line. US + Wisconsin, no street or box, no founder name.
    return [{"@type": "ContactPoint", "contactType": "sales",
             "description": "24/7 Live Interactive AI Phone Agent Test Line & Sales",
             "telephone": phone, "areaServed": AREA, "availableLanguage": ["English"],
             "hoursAvailable": {"@type": "OpeningHoursSpecification",
                                "dayOfWeek": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
                                "opens": "00:00", "closes": "23:59"}}]


# Dec 20 2026: the same served area on every Organization, and one shared line that tells the three brands apart.
# Dec 20 2026 (Wave 5): the United States (all 50 states) + Wisconsin + the 8 home-market cities.
AREA_CITIES = ["Kewaskum", "West Bend", "Milwaukee", "Waukesha", "Madison", "Green Bay", "Sheboygan", "Fond du Lac"]
AREA = [{"@type": "Country", "name": "United States"}, {"@type": "State", "name": "Wisconsin"}] + [
    {"@type": "City", "name": c, "containedInPlace": {"@type": "State", "name": "Wisconsin"}} for c in AREA_CITIES]
DISAMBIG = (
    "AI Voice Agency, AI Chauffeur and AI100X are one company based in Kewaskum, Wisconsin. "
    "AI Voice Agency is the parent company. AI Chauffeur is its brand for limousine, black car and "
    "chauffeured transportation companies. AI100X is its brand for larger and multi-location businesses. "
    "It serves businesses across the United States."
)


WI_CITIES = [
    "Milwaukee", "Waukesha", "West Bend", "Kewaskum", "Madison", "Green Bay", "Wauwatosa",
    "West Allis", "Brookfield", "Menomonee Falls", "Germantown", "Mequon", "Racine",
    "Kenosha", "Sheboygan", "Fond du Lac", "Oshkosh", "Appleton",
]

GRAPH = [
    {
        "@type": "Organization",
        "@id": AVA_ID,
        "name": "AI Voice Agency",
        "url": "https://aivoiceagency.ai",
        "logo": "https://aivoiceagency.ai/og-image.png",
        "description": (
            "AI Voice Agency builds AI phone agents for local service businesses. AVA answers "
            "every call in the company's name, books the job on the calendar, and sends the "
            "details to the owner right after the call. Built in Kewaskum, Wisconsin; set up for "
            "businesses nationwide. Any voice. Any business."
        ),
        "telephone": "+1-414-240-8930",
        "email": "shane@aivoiceagency.ai",
        "contactPoint": sales_contact("+1-414-240-8930"),
        "address": ADDRESS,
        "areaServed": AREA,
        "disambiguatingDescription": DISAMBIG,
        "knowsAbout": [
            "AI phone agents",
            "24/7 call answering and overflow",
            "missed call backup for nights and weekends",
            "Live Transfer With a 10-Second Heads-Up",
            "live calendar booking by phone",
            "multi-location AI phone rooms",
            "AI phone agents for limousine and black car companies",
            "5-second callbacks for new ad leads",
        ],
        "brand": [
            {"@type": "Brand", "name": "AVA", "url": "https://aivoiceagency.ai"},
            {"@type": "Brand", "name": "AI Chauffeur", "url": "https://aichauffeur.ai"},
            {"@type": "Brand", "name": "AI100X", "url": "https://ai100x.ai"},
        ],
        "subOrganization": [{"@id": AIC_ID}, {"@id": X_ID}],
        "sameAs": merged(AVA_SOCIAL + gbp() + wikidata(WIKIDATA_QID_1), "ava"),
    },
    {
        "@type": "Organization",
        "@id": AIC_ID,
        "name": "AI Chauffeur",
        "url": "https://aichauffeur.ai",
        "logo": "https://aichauffeur.ai/assets/brand/lockup-short.svg",
        "description": (
            "Built for limousine, black car & chauffeured transportation companies. It answers "
            "calls in your company's name, quotes from your rate sheet in your service area, books "
            "the trip, and sends dispatch the trip sheet with the recording and transcript right "
            "after the call. Built in Wisconsin, set up for operators nationwide."
        ),
        "knowsAbout": [
            "AI phone agents for limousine and black car companies",
            "Executive black car and corporate travel reservations",
            "Charter bus and motor coach quotes",
            "Trucking and freight dispatch calls for FMCSA-registered fleets with 5 to 50 trucks",
            "Towing and roadside call intake",
            "Courier and same-day delivery quotes",
            "Mobile field service fleets",
            "Google Maps mileage, tolls and drive time on the call",
            "Live Transfer With a 10-Second Heads-Up",
        ],
        "telephone": "+1-414-775-0019",
        "email": "dispatch@aichauffeur.ai",
        "contactPoint": sales_contact("+1-414-775-0019"),
        "address": ADDRESS,
        "parentOrganization": {"@id": AVA_ID},
        "brand": {"@type": "Brand", "name": "AI Chauffeur", "url": "https://aichauffeur.ai"},
        "areaServed": AREA,
        "disambiguatingDescription": DISAMBIG,
        "sameAs": merged([
            "https://www.instagram.com/aichauffeur",
            "https://www.youtube.com/@aichauffeur",
            "https://www.facebook.com/profile.php?id=61595146328236",
        ] + wikidata(WIKIDATA_QID_2), "aic"),
    },
    {
        "@type": "Organization",
        "@id": X_ID,
        "name": "AI100X",
        "url": "https://ai100x.ai",
        "logo": "https://ai100x.ai/icon-512.png",
        "description": (
            "AI answers your phones and calls your new leads. We build it for your business. "
            "It books times on your calendar and passes ready callers to your team."
        ),
        "telephone": "+1-414-240-8930",
        "contactPoint": sales_contact("+1-414-240-8930"),
        "address": ADDRESS,
        "parentOrganization": {"@id": AVA_ID},
        "brand": {"@type": "Brand", "name": "AI100X", "url": "https://ai100x.ai"},
        "areaServed": AREA,
        "disambiguatingDescription": DISAMBIG,
        "sameAs": merged(wikidata(WIKIDATA_QID_3), "ai100x"),
    },
    {
        "@type": "LocalBusiness",
        "@id": LB_ID,
        "name": "AI Voice Agency",
        "url": "https://aivoiceagency.ai/",
        "telephone": "+1-414-240-8930",
        "image": "https://aivoiceagency.ai/og-image.png",
        "logo": "https://aivoiceagency.ai/og-image.png",
        "description": (
            "AI Voice Agency builds AI phone agents for Wisconsin businesses. AVA backs up your "
            "team on missed calls, overflow, nights and weekends."
        ),
        "priceRange": "$497/month + talk time",
        "address": ADDRESS,
        "areaServed": [{"@type": "Country", "name": "United States"}, {"@type": "State", "name": "Wisconsin"}]
        + [{"@type": "City", "name": c} for c in WI_CITIES],
        "parentOrganization": {"@id": AVA_ID},
        "sameAs": merged(AVA_SOCIAL + gbp(), "ava"),
        **({"hasMap": GBP_SHARE_LINK} if gbp() else {}),
    },
]

HOSTS = ("aivoiceagency.ai", "aichauffeur.ai", "ai100x.ai")
OPEN, CLOSE = "<!-- ENTITY:GRAPH -->", "<!-- /ENTITY:GRAPH -->"
REGION_RE = re.compile(r"[ \t]*<!-- ENTITY:GRAPH -->.*?<!-- /ENTITY:GRAPH -->[ \t]*\r?\n?", re.S)


# Never cross phone numbers: a page carries only its own brand's line and inbox.
# aivoiceagency.ai and ai100x.ai share the AVA line; aichauffeur.ai has its own.
LINE_OF = {AVA_ID: "ava", X_ID: "ava", LB_ID: "ava", AIC_ID: "aic"}
SITE_LINE = {"aivoiceagency.ai": "ava", "ai100x.ai": "ava", "aichauffeur.ai": "aic"}
# Never cross profiles: only the site's own brand prints sameAs (Dec 22 2026).
SITE_BRAND = {"aivoiceagency.ai": {AVA_ID, LB_ID}, "ai100x.ai": {X_ID}, "aichauffeur.ai": {AIC_ID}}


def graph_for(host):
    out = []
    for node in GRAPH:
        node = dict(node)
        if LINE_OF.get(node["@id"], SITE_LINE[host]) != SITE_LINE[host]:
            node.pop("telephone", None)
            node.pop("email", None)
            node.pop("contactPoint", None)
        if node["@id"] not in SITE_BRAND[host] or not node.get("sameAs"):
            node.pop("sameAs", None)
        out.append(node)
    return out


def region(eol, host):
    body = json.dumps({"@context": "https://schema.org", "@graph": graph_for(host)}, ensure_ascii=False, separators=(",", ":"))
    assert "</" not in body
    return OPEN + eol + '<script type="application/ld+json">' + body + "</script>" + eol + CLOSE + eol


LD_RE = re.compile(
    r'(<script\b[^>]*type\s*=\s*["\']application/ld\+json["\'][^>]*>)(.*?)(</script>)',
    re.S | re.I,
)


def repo_root():
    out = subprocess.run(["git", "rev-parse", "--show-toplevel"], capture_output=True, text=True, check=True)
    return pathlib.Path(out.stdout.strip())


# ------------------------------------------------------------- sitemap -> file
def sitemap_locs(sitemap):
    xml = sitemap.read_text(encoding="utf-8")
    xml = re.sub(r"<!--.*?-->", "", xml, flags=re.S)
    return [l.strip() for l in re.findall(r"<loc\b[^>]*>(.*?)</loc>", xml, flags=re.S)]


def vercel_cfg(root):
    try:
        return json.loads((root / "vercel.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def source_file(root, cfg, host, loc):
    """Same rules as scripts/stamp-sitemap.mjs resolveSource()."""
    m = re.match(r"^https?://([^/]+)(/.*)?$", loc)
    if not m or m.group(1) != host:
        return None, "foreign or unparseable <loc>"
    p = m.group(2) or "/"
    rewrites = [
        r for r in cfg.get("rewrites", [])
        if isinstance(r.get("source"), str) and not re.search(r"[:(*]", r["source"])
        and str(r.get("destination", "")).startswith("/")
        and all(h.get("type") == "host" and h.get("value") == host for h in r.get("has", []))
    ]
    hit = next((r for r in rewrites if r["source"] == p), None)
    if hit:
        cands = [hit["destination"][1:]]
    elif p.endswith("/"):
        cands = [p[1:] + "index.html"]
    elif re.search(r"\.[a-z0-9]+$", p, re.I):
        cands = [p[1:]]
    else:
        cands = [p[1:] + "/index.html", p[1:] + ".html"] if cfg.get("cleanUrls") else [p[1:] + "/index.html"]
    found = [c for c in cands if (root / c).is_file()]
    if len(found) != 1:
        return None, f"no single source file (tried {', '.join(cands)})"
    return found[0], None


# ------------------------------------------------------------- JSON text spans
def _skip_string(s, i):
    i += 1
    while s[i] != '"':
        i += 2 if s[i] == "\\" else 1
    return i + 1


def _value_end(s, i):
    """Index just past the JSON value starting at s[i] (object/array/string/scalar)."""
    if s[i] == '"':
        return _skip_string(s, i)
    if s[i] in "{[":
        depth = 0
        while True:
            c = s[i]
            if c == '"':
                i = _skip_string(s, i)
                continue
            if c in "{[":
                depth += 1
            elif c in "}]":
                depth -= 1
                if depth == 0:
                    return i + 1
            i += 1
    m = re.compile(r"[^,\]}\s]+").match(s, i)
    return m.end()


def graph_element_spans(text):
    """(start, end) of each element of the top-level "@graph" array, or None."""
    i = text.index("{")
    i += 1
    while True:
        while text[i] in " \t\r\n,":
            i += 1
        if text[i] == "}":
            return None
        k_end = _skip_string(text, i)
        key = json.loads(text[i:k_end])
        i = k_end
        while text[i] in " \t\r\n:":
            i += 1
        v_end = _value_end(text, i)
        if key == "@graph":
            spans, j = [], i + 1
            while True:
                while text[j] in " \t\r\n,":
                    j += 1
                if text[j] == "]":
                    return spans
                e = _value_end(text, j)
                spans.append((j, e))
                j = e
        i = v_end


def is_managed(node):
    if not isinstance(node, dict):
        return False
    if node.get("@id") in MANAGED_IDS:
        return True
    t = node.get("@type")
    types = t if isinstance(t, list) else [t]
    # an Organization with no @id that is one of ours by name (older pages)
    return "Organization" in types and "@id" not in node and node.get("name") in ("AI Voice Agency", "AI Chauffeur", "AI100X")


def cut_element(text, s, e):
    """Remove the array element text[s:e] together with one separating comma."""
    j = e
    while text[j] in " \t\r\n":
        j += 1
    if text[j] == ",":
        j += 1
        while text[j] in " \t\r\n":
            j += 1
        return text[:s] + text[j:]
    i = s - 1
    while text[i] in " \t\r\n":
        i -= 1
    if text[i] == ",":
        return text[:i] + text[e:]
    return text[:s] + text[e:]


# ------------------------------------------------------------- one page
def process(html, host):
    eol = "\r\n" if "\r\n" in html else "\n"
    html = REGION_RE.sub("", html)
    notes = []
    out, pos = [], 0
    for b in LD_RE.finditer(html):
        body = b.group(2)
        data = json.loads(body)
        new_body, drop = body, False
        if isinstance(data, dict) and isinstance(data.get("@graph"), list):
            spans = graph_element_spans(body)
            hits = [(s, e) for (s, e) in spans if is_managed(json.loads(body[s:e]))]
            for (s, e) in reversed(hits):
                new_body = cut_element(new_body, s, e)
            if hits:
                keep = [n for n in data["@graph"] if not is_managed(n)]
                after = json.loads(new_body)
                assert after["@graph"] == keep, "a node outside the entity changed"
                assert {k: v for k, v in after.items() if k != "@graph"} == {k: v for k, v in data.items() if k != "@graph"}
                notes.append(f"cut {len(hits)} from @graph")
                drop = not keep
        elif isinstance(data, dict) and is_managed(data):
            drop = True
            notes.append("cut standalone block")
        elif isinstance(data, list) and any(is_managed(x) for x in data):
            return None, "REFUSED: entity node inside a bare JSON-LD array (not handled)"
        if drop:
            end = b.end()
            m = re.compile(r"[ \t]*\r?\n").match(html, end)
            out.append(html[pos:b.start()])
            pos = m.end() if m else end
            # also take the indentation in front of the removed block
            out[-1] = re.sub(r"[ \t]+$", "", out[-1])
        elif new_body != body:
            out.append(html[pos:b.start(2)])
            out.append(new_body)
            pos = b.end(2)
    out.append(html[pos:])
    html = "".join(out)
    head_end = html.lower().find("</head>")
    if head_end < 0:
        return None, "REFUSED: no </head>"
    line_start = html.rfind("\n", 0, head_end) + 1
    if html[line_start:head_end].strip():
        html = html[:head_end] + eol + html[head_end:]
        head_end += len(eol)
        line_start = head_end
    html = html[:line_start] + region(eol, host) + html[line_start:]
    return html, "; ".join(notes) or "region only"


def sites(root):
    found = []
    for sm, base in (("sitemap.xml", ""), ("ai100x/sitemap.xml", "ai100x")):
        if (root / sm).is_file():
            found.append((root / sm, root / base if base else root))
    return found


def unlisted(root, base, seen):
    """Pages of this site that carry the region and are not in its sitemap (noindex previews). Archives stay as they were."""
    names = subprocess.run(["git", "ls-files", "-z", "--", "*.html"], cwd=root, capture_output=True, check=True).stdout.decode("utf-8")
    others = [b for _, b in sites(root) if b != base and base in b.parents]
    for name in filter(None, names.split("\0")):
        path = root / name
        if base not in path.parents or any(b in path.parents for b in others) or not path.exists():
            continue
        f = str(path.relative_to(base))
        if f in seen or {"legacy", "docs", "infra"} & set(path.relative_to(base).parts):
            continue
        if REGION_RE.search(path.read_bytes().decode("utf-8", "replace")):
            yield f


def main():
    args = sys.argv[1:]
    unknown = [a for a in args if a not in ("--dry-run", "--check")]
    if unknown:
        print(f"unknown argument(s): {' '.join(unknown)}  (use --dry-run or --check)")
        return 2
    dry, check = "--dry-run" in args, "--check" in args
    root = repo_root()
    touched, problems, total = [], [], 0
    for sm, base in sites(root):
        locs = sitemap_locs(sm)
        host = re.match(r"^https?://([^/]+)", locs[0]).group(1)
        if host not in HOSTS:
            print(f"no entity for host {host}")
            return 2
        cfg = vercel_cfg(base)
        seen = set()
        files = []
        for loc in locs:
            f, err = source_file(base, cfg, host, loc)
            if err:
                problems.append(f"{loc}: {err}")
            elif str(f) not in seen:
                seen.add(str(f))
                files.append(f)
        extra = list(unlisted(root, base, seen))
        for f in files + extra:
            path = base / f
            rel = str(path.relative_to(root))
            raw = path.read_bytes().decode("utf-8")
            try:
                new, action = process(raw, host)
            except (ValueError, AssertionError) as e:
                problems.append(f"{rel}: {e.__class__.__name__}: {e}")
                continue
            if new is None:
                problems.append(f"{rel}: {action}")
                continue
            changed = new != raw
            print(f"{'~' if changed else '='} {rel:62s} {action if changed else 'unchanged'}")
            if changed:
                touched.append(rel)
                if not dry and not check:
                    path.write_bytes(new.encode("utf-8"))
        total += len(files) + len(extra)
        print(f"{host}: {len(files)} sitemap pages, {len(extra)} more that carry the graph")

    print()
    for p in problems:
        print(f"!! {p}")
    verb = "would touch" if (dry or check) else "touched"
    print(f"{total} pages | {verb} {len(touched)} | problems {len(problems)}")
    if check and (touched or problems):
        return 1
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
