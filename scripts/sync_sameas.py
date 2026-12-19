#!/usr/bin/env python3
"""sync_sameas.py · off-site profile slots for the Organization sameAs lists (Dec 19 2026).

Reads tools/entity-profiles.json. Reports filled and open slots per brand, checks each filled url
is https and not repeated, and shows the sameAs list scripts/entity_schema.py will stamp.
  python3 scripts/sync_sameas.py            report only (default, writes nothing)
  python3 scripts/sync_sameas.py --write    then runs scripts/entity_schema.py to restamp the graph
Fill a url only after the live profile is checked by hand. Never a founder last name, never a private number.
"""
import importlib.util
import json
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROFILES = os.path.join(ROOT, "tools", "entity-profiles.json")


def main():
    data = json.load(open(PROFILES, encoding="utf-8"))
    spec = importlib.util.spec_from_file_location("es", os.path.join(ROOT, "scripts", "entity_schema.py"))
    es = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(es)
    graph = {n["@id"]: n for n in es.GRAPH} if hasattr(es, "GRAPH") else {}
    ids = {"ava": es.AVA_ID, "aic": es.AIC_ID, "ai100x": es.X_ID}
    bad = 0
    for brand in ("ava", "aic", "ai100x"):
        rows = data.get(brand, [])
        seen = set()
        filled = [r for r in rows if r.get("url")]
        print(f"{brand}: {len(filled)} filled, {len(rows) - len(filled)} open")
        for r in rows:
            u = r.get("url", "")
            if not u:
                print(f"   open    {r['slot']}")
                continue
            ok = u.startswith("https://") and u not in seen
            seen.add(u)
            bad += 0 if ok else 1
            print(f"   {'ok ' if ok else 'BAD'}     {r['slot']:<24} {u}")
        node = graph.get(ids[brand])
        if node:
            print(f"   schema sameAs: {len(node.get('sameAs', []))} urls")
    if bad:
        print(f"{bad} bad url(s): fix tools/entity-profiles.json first")
        return 1
    if "--write" in sys.argv:
        return subprocess.call([sys.executable, os.path.join(ROOT, "scripts", "entity_schema.py")])
    print("report only. Run with --write to restamp the entity graph.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
