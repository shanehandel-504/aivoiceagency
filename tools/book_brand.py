#!/usr/bin/env python3
# =============================================================================
# tools/book_brand.py  ·  ONE FUNNEL  ·  2026-12-12
# -----------------------------------------------------------------------------
# One shared AVA Discovery Call calendar for all three brands, with the brand
# riding along so the CRM can tell where a booking came from.
#
#   1. Every booking link becomes a brand-tagged link:
#        aivoiceagency.ai   /book                        ->  /book?brand=ava
#        aichauffeur.ai     /book/                       ->  /book/?brand=aic
#        ai100x.ai          /book/                       ->  /book/?brand=ai100x
#      Only <a href> is touched. <link rel=canonical>, og:url, sitemap and llms
#      lines keep the clean URL, so search engines see one booking page a site.
#   2. The booking page of the site embeds SHARED_CALENDAR (below), and passes
#      brand + utm_source / utm_medium / utm_campaign / utm_content to it.
#      A visitor's own ?brand= (ava | aic | ai100x) wins over the site default.
#
# THE TOKEN (§ 7 TOKENIZATION LAW): the calendar id lives on ONE line, here.
# It was copied by script from the embed that is live on aivoiceagency.ai/book
# (never typed, never pasted from a brief). Before go-live, confirm it against
# the CRM itself on the Dell:
#   doppler run --project ava-prod --config prd -- node tools/ghl-booking-map.mjs --audit
# This tool reads and writes repo files only. It never calls the CRM.
#
# The same file runs in both repos (site read off sitemap.xml's host).
# USAGE   python3 tools/book_brand.py            apply
#         python3 tools/book_brand.py --check    exit 1 if anything would change
# Idempotent: run it again after any merge or re-stamp that brings old links back.
# =============================================================================

import pathlib
import re
import subprocess
import sys

SHARED_CALENDAR = "aCIv7rUnCGrysobt6Mlg"   # AVA Discovery Call (the embed live on aivoiceagency.ai/book)
WIDGET = "https://api.leadconnectorhq.com/widget/booking/"

SITES = {
    "aivoiceagency.ai": dict(brand="ava", link="/book?brand=ava"),
    "aichauffeur.ai": dict(brand="aic", link="/book/?brand=aic"),
}
# Never rewritten: history, reports, private boards, other lanes' previews.
SKIP = re.compile(
    r"^(legacy|reports|infra|docs|audits|runs|retell-backups|config-snapshots|voice-stack|"
    r"archive|ops|hq|cockpit|work|\.claude|scripts|automation|bricks|preview[^/]*|ai100x/(legacy|cockpit|preview[^/]*))/"
)
# Generators that print booking links: kept in step so a re-stamp does not undo this.
SOURCES = ("tools/stamp.py", "tools/stamp_chauffeur.py", "tools/stamp-go.py", "tools/go-template.html",
           "tools/go-thanks-template.html", "tools/glass_preview_tpl.html")

A_TAG = re.compile(r"<a\b[^>]*>", re.I | re.S)


# BOX-021 (Shane, Dec 22 2026): the one shared calendar wears each brand's own color. The
# widget reads its look from its address. It needs default=false and 8-digit colors; leave
# either out and it falls back to its own blue. aichauffeur.ai sends its deep gold (6.4:1 on
# white, so white words on it read too). It used to send ink and leave the gold to the
# calendar's own custom CSS, but on Dec 28 2026 the live calendar loaded no custom CSS at all,
# so every open time there was a plain black box.
HUES = {"ava": "C41C1C", "aic": "7D5818", "ai100x": "0052FF"}


def theme(brand):
    return (f"&default=false&primaryColor=%23{HUES[brand]}FF&backgroundColor=%23FFFFFFFF"
            "&buttonText=Book%20My%20Call&showCalendarTitle=false")


def utm(host, brand):
    return f"?brand={brand}&utm_source={host}&utm_medium=website&utm_campaign=discovery-call&utm_content={brand}{theme(brand)}"


def relink(text, host, rel):
    site = SITES[host]
    in_100x = rel.startswith("ai100x/")
    own = re.escape("https://" + host)

    def fix(m):
        tag = m.group(0)
        if in_100x:   # BOX-024: ai100x.ai books on its own page, built by tools/book_ai100x.py
            return re.sub(r'(href=\\?["\'])(?:https://(?:aivoiceagency|ai100x)\.ai)?/book/?(\?brand=[a-z0-9]+)?(\\?["\'])',
                          r"\1/book/?brand=ai100x\3", tag)
        return re.sub(r'(href=\\?["\'])(%s)?/book/?(\?brand=[a-z0-9]+)?(\\?["\'])' % own,
                      lambda h: h.group(1) + (h.group(2) or "") + site["link"] + h.group(4), tag)

    return A_TAG.sub(fix, text)


def book_page(text, host):
    """Point the site's booking page at SHARED_CALENDAR with the brand attached."""
    brand = SITES[host]["brand"]
    q = utm(host, brand)
    # every widget URL (iframe src / data-src, noscript, full-screen links) -> shared id + brand
    text = re.sub(re.escape(WIDGET) + r'[A-Za-z0-9]+(\?[^"\']*)?(?=["\'])', WIDGET + SHARED_CALENDAR + q.replace("&", "&amp;"), text)
    text = re.sub(r'id="[A-Za-z0-9]+_booking"', f'id="{SHARED_CALENDAR}_booking"', text)
    return text


BRAND_JS = """<!-- BOOK:BRAND -->
<script>
/* ONE FUNNEL (tools/book_brand.py). A visitor who lands with ?brand=ava|aic|ai100x
   books under that brand; anyone else books under this site's own. The page's own
   utm_source, utm_medium, utm_term and ai_referral_engine (set by
   assets/js/ava-analytics-2027.js) ride into the calendar so the booking form's
   hidden fields record where the lead came from. */
(function(){
  var q = new URLSearchParams(location.search);
  var m = /^(ava|aic|ai100x)$/.exec(q.get('brand') || '');
  var b = m && m[1] !== '%(brand)s' ? m[1] : null;
  var keep = ['utm_source', 'utm_medium', 'utm_term', 'ai_referral_engine'].filter(function(k){ return q.get(k); });
  if (!b && !keep.length) return;
  var HUE = { ava: 'C41C1C', aic: '7D5818', ai100x: '0052FF' };
  var swap = function(u){
    if (b) u = u.replace(/brand=%(brand)s/, 'brand=' + b).replace(/utm_content=%(brand)s/, 'utm_content=' + b)
      .replace(/primaryColor=[^&]*/, 'primaryColor=%%23' + HUE[b] + 'FF'); /* this brand's own color on the shared calendar */
    keep.forEach(function(k){
      var v = encodeURIComponent(q.get(k)), re = new RegExp('([?&])' + k + '=[^&]*');
      u = re.test(u) ? u.replace(re, '$1' + k + '=' + v) : u + (u.indexOf('?') > -1 ? '&' : '?') + k + '=' + v;
    });
    return u;
  };
  var nodes = document.querySelectorAll('iframe[src*="widget/booking"],iframe[data-src*="widget/booking"],a[href*="widget/booking"]');
  for (var i = 0; i < nodes.length; i++) {
    var n = nodes[i];
    ['src','data-src','href'].forEach(function(a){ var v = n.getAttribute(a); if (v && v.indexOf('widget/booking') > -1) n.setAttribute(a, swap(v)); });
  }
})();
</script>
<!-- /BOOK:BRAND -->"""
BRAND_RE = re.compile(r"<!-- BOOK:BRAND -->.*?<!-- /BOOK:BRAND -->\n?", re.S)


def main():
    check = "--check" in sys.argv[1:]
    root = pathlib.Path(subprocess.run(["git", "rev-parse", "--show-toplevel"], capture_output=True, text=True, check=True).stdout.strip())
    host = re.search(r"<loc>https?://([^/<]+)", (root / "sitemap.xml").read_text(encoding="utf-8")).group(1)
    if host not in SITES:
        print(f"no site for host {host}")
        return 2
    files = subprocess.run(["git", "ls-files", "*.html", "site.js"] + list(SOURCES), capture_output=True, text=True, cwd=root).stdout.split()
    changed, links = [], 0
    for rel in files:
        if SKIP.match(rel) or (rel.startswith("tools/") and rel not in SOURCES):
            continue
        path = root / rel
        raw = path.read_bytes().decode("utf-8")
        new = relink(raw, host, rel)
        if rel == "site.js":
            new = new.replace('a[href="/book"]', 'a[href^="/book"]')
        if rel == "book/index.html":
            new = book_page(BRAND_RE.sub("", new), host)
            # the swap script sits right after the last calendar iframe that is not inside <noscript>
            frames = [m for m in re.finditer(r"<iframe\b[^>]*widget/booking[^>]*>\s*</iframe>", new, re.S)
                      if new.rfind("<noscript", 0, m.start()) <= new.rfind("</noscript>", 0, m.start())]
            end = frames[-1].end()
            new = new[:end] + "\n" + (BRAND_JS % {"brand": SITES[host]["brand"]}).rstrip("\n") + new[end:]
        links += len(re.findall(r'href=\\?["\'][^"\']*/book/?\?brand=', new))
        if new != raw:
            changed.append(rel)
            if not check:
                path.write_bytes(new.encode("utf-8"))
    print(f"{host}: {links} brand-tagged booking links | {'would change' if check else 'changed'} {len(changed)} files")
    return 1 if (check and changed) else 0


if __name__ == "__main__":
    sys.exit(main())
