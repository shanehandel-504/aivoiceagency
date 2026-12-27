#!/usr/bin/env python3
"""offer-month-schema.py: say "per month" in the price schema (Dec 27 2026).

Most pages carry the offer in JSON-LD as a bare number:
    {"@type": "Offer", "price": "497.00", "priceCurrency": "USD", ...}
A reader of the schema alone cannot tell that it is a monthly fee. This tool adds one
priceSpecification to every such Offer, and nothing else:
    "priceSpecification": {"@type": "UnitPriceSpecification", "price": "497.00",
                           "priceCurrency": "USD", "unitCode": "MON", "unitText": "MONTH"}

It works on the text of the Offer object only (it finds the object's own braces and adds
the new key before the closing one), so the rest of the script block, its spacing and
the page around it stay byte for byte. Every changed block is parsed again and compared
with the old one: the only difference allowed is the new key.

    python3 tools/offer-month-schema.py --check            # list pages that still lack it, exit 1 if any
    python3 tools/offer-month-schema.py --write            # add it
    python3 tools/offer-month-schema.py --write --only book/index.html

Scope: the pages in the sitemaps this repo serves. --skip leaves named pages alone.
Visible page words are never touched, so the one-price-card rule is not in play.
"""
import argparse
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BLOCK = re.compile(r'(<script[^>]*type=["\']application/ld\+json["\'][^>]*>)(.*?)(</script>)', re.S | re.I)
SPEC = {"@type": "UnitPriceSpecification", "price": "497.00", "priceCurrency": "USD", "unitCode": "MON", "unitText": "MONTH"}


def sitemaps():
    out = []
    for rel, base in (("sitemap.xml", ""), ("ai100x/sitemap.xml", "ai100x")):
        p = os.path.join(ROOT, rel)
        if os.path.exists(p):
            out.append((p, base))
    return out


def page_file(loc, base):
    path = re.sub(r"^https?://[^/]+", "", loc).split("?")[0].split("#")[0].strip("/")
    for cand in ((path + "/index.html") if path else "index.html", path + ".html", path):
        f = os.path.join(base, cand) if base else cand
        if cand and os.path.isfile(os.path.join(ROOT, f)):
            return f.replace(os.sep, "/")
    return None


def pages():
    seen = []
    for sm, base in sitemaps():
        for loc in re.findall(r"<loc>\s*([^<\s]+)\s*</loc>", open(sm, encoding="utf-8").read()):
            f = page_file(loc, base)
            if f and f not in seen:
                seen.append(f)
    return seen


def obj_span(text, at):
    """The {...} that holds position `at`: (start, end) with end just past the closing brace."""
    def scan(i, step):
        depth, in_str = 0, False
        while 0 <= i < len(text):
            c = text[i]
            if in_str:
                if c == '"' and not escaped(text, i):
                    in_str = False
            elif c == '"':
                in_str = True
            elif c == ("}" if step < 0 else "{"):
                depth += 1
            elif c == ("{" if step < 0 else "}"):
                if depth == 0:
                    return i
                depth -= 1
            i += step
        return -1
    start = scan(at - 1, -1)
    if start < 0:
        return None
    # walk forward from the opening brace to its partner
    depth, in_str, i = 0, False, start
    while i < len(text):
        c = text[i]
        if in_str:
            if c == "\\":
                i += 2
                continue
            if c == '"':
                in_str = False
        elif c == '"':
            in_str = True
        elif c == "{":
            depth += 1
        elif c == "}":
            depth -= 1
            if depth == 0:
                return start, i + 1
        i += 1
    return None


def escaped(text, i):
    n = 0
    i -= 1
    while i >= 0 and text[i] == "\\":
        n += 1
        i -= 1
    return n % 2 == 1


def needs(o):
    if not isinstance(o, dict):
        return False
    t = o.get("@type")
    if "Offer" not in (t if isinstance(t, list) else [t]):
        return False
    if not re.fullmatch(r"497(\.00?)?", str(o.get("price", ""))):
        return False
    return "priceSpecification" not in o


def strip_spec(o):
    """The same data with every priceSpecification we may have added taken out again (for the before/after compare)."""
    if isinstance(o, dict):
        return {k: strip_spec(v) for k, v in o.items() if not (k == "priceSpecification" and v == dict(SPEC, price=v.get("price")) )}
    if isinstance(o, list):
        return [strip_spec(v) for v in o]
    return o


def fix_block(body):
    """-> (new body, how many offers changed)."""
    done, pos = 0, 0
    while True:
        m = re.search(r'"@type"\s*:\s*"Offer"', body[pos:])
        if not m:
            break
        at = pos + m.start()
        span = obj_span(body, at)
        pos = at + len(m.group(0))
        if not span:
            continue
        raw = body[span[0]:span[1]]
        try:
            o = json.loads(raw)
        except ValueError:
            continue
        if not needs(o):
            continue
        spec = dict(SPEC, price=str(o["price"]) if "." in str(o["price"]) else "497.00")
        tight = '","' in raw or '":"' in raw
        spec_txt = json.dumps(spec, separators=(",", ":") if tight else (", ", ": "), ensure_ascii=False)
        key = '"priceSpecification":' + ("" if tight else " ") + spec_txt
        inner_end = span[1] - 1
        tail = len(body[:inner_end]) - len(body[:inner_end].rstrip())      # white space before the closing brace stays where it is
        cut = inner_end - tail
        body = body[:cut] + ("," if tight else ", ") + key + body[cut:]
        done += 1
        pos = cut + len(key)
    return body, done


def run(files, write):
    lack, changed, bad = [], 0, []
    for rel in files:
        p = os.path.join(ROOT, rel)
        src = open(p, encoding="utf-8", newline="").read()
        n_page = 0

        def one(m):
            nonlocal n_page
            try:
                before = json.loads(m.group(2))
            except ValueError:
                return m.group(0)
            new, n = fix_block(m.group(2))
            if not n:
                return m.group(0)
            try:
                after = json.loads(new)
            except ValueError:
                bad.append(rel + ": block would not parse after the change")
                return m.group(0)
            if strip_spec(after) != before:
                bad.append(rel + ": more than the new key would change")
                return m.group(0)
            n_page += n
            return m.group(1) + new + m.group(3)

        out = BLOCK.sub(one, src)
        if n_page:
            lack.append((rel, n_page))
            if write:
                open(p, "w", encoding="utf-8", newline="").write(out)
                changed += 1
    return lack, changed, bad


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--write", action="store_true")
    ap.add_argument("--only", action="append", default=[])
    ap.add_argument("--skip", action="append", default=[])
    a = ap.parse_args()
    files = a.only or pages()
    skip = set(a.skip)
    files = [f for f in files if f not in skip]
    lack, changed, bad = run(files, a.write)
    for rel, n in lack:
        print(("+ " if a.write else "- ") + rel + "  (" + str(n) + ")")
    for b in bad:
        print("! " + b)
    print("%d pages read | %d %s | %d skipped by name | %d problems" % (
        len(files), len(lack), "changed" if a.write else "lack the monthly price line", len(skip), len(bad)))
    return 1 if bad or (lack and not a.write) else 0


if __name__ == "__main__":
    sys.exit(main())
