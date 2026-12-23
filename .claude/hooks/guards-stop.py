#!/usr/bin/env python3
"""Stop hook · Dec 20 2026 (Shane's 4:10 PM brief).
Runs the black-box guard, the Shane overrides guard (Dec 23 2026) and, where this repo has one, the words guard
before a turn may end.
Any hit -> exit 2 with the hit list on stderr, so the turn goes on and the hit gets fixed.
Fails open (exit 0) on a second stop in a row (stop_hook_active) or if a guard cannot run,
so a broken guard never traps the session."""
import json, os, subprocess, sys
root = os.environ.get("CLAUDE_PROJECT_DIR") or os.getcwd()
try:
    if json.load(sys.stdin).get("stop_hook_active"):
        sys.exit(0)
except Exception:
    pass
bad = []
for g in ("tools/blackbox_guard.py", "tools/words-guard.py", "tools/shane-overrides-guard.mjs"):
    p = os.path.join(root, g)
    if not os.path.isfile(p):
        continue
    try:
        r = subprocess.run(["node" if g.endswith(".mjs") else sys.executable, p], cwd=root, capture_output=True, text=True, timeout=100,
                           encoding="utf-8", errors="replace")
    except Exception:
        continue
    if r.returncode != 0:
        bad.append(f"{g} exit {r.returncode}:\n" + (r.stdout + r.stderr)[-2500:])
if bad:
    sys.stderr.write("GUARD HIT · fix before ending the turn\n\n" + "\n\n".join(bad))
    sys.exit(2)
sys.exit(0)
