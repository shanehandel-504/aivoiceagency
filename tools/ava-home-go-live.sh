#!/usr/bin/env bash
# ava-home-go-live.sh · one command to put the staged five-spot Living AVA on the three homepages (Dec 26 2026, v11.2).
# RUN ONLY ON THE OWNER'S TYPED GO, with his shape pick. Without --go it is a dry run and changes nothing.
#
#   bash tools/ava-home-go-live.sh --shape fox|flick|comet|wink --mode A|B [--aic ../aichauffeur]         dry run
#   bash tools/ava-home-go-live.sh --shape fox --mode A --go [--aic ../aichauffeur]                       the real thing
#
# What --go does, in order, and it stops at the first step that fails:
#   1. Checks both staged pull requests are open, and that this checkout and the aichauffeur checkout sit on the staged branches.
#   2. Writes the pick into the three homepages (<html data-aa-shape data-aa-mode>), runs the guards, commits and pushes.
#      Sets the sitemap <lastmod> of the three homepage addresses to now, and of no other page.
#   3. Squash-merges both pull requests, each pinned to the exact commit that was just checked.
#   4. Sends only the changed addresses to IndexNow and writes the 8:45 AM CT Search Console queue file.
#   5. Prints the main SHA before, the squash SHA and the one-line git revert for each repo, and saves them to out/.
# It needs the hidden preview pull request merged first: the staged branch carries the same component files.
set -euo pipefail
OWNER=shanehandel-504; AVA_BRANCH=claude/ava-awakens-v3-homepage-stage; AIC_BRANCH=claude/project-thread-wndqbd
SHAPE=""; MODE=""; GO=0; AIC="../aichauffeur"
while [ $# -gt 0 ]; do case "$1" in --shape) SHAPE="$2"; shift 2;; --mode) MODE="$2"; shift 2;; --aic) AIC="$2"; shift 2;; --go) GO=1; shift;; *) echo "unknown argument: $1" >&2; exit 2;; esac; done
case "$SHAPE" in fox|flick|comet|wink) ;; *) echo "say the pick: --shape fox|flick|comet|wink" >&2; exit 2;; esac
case "$MODE" in A|B) ;; *) echo "say the mode: --mode A|B" >&2; exit 2;; esac
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; AIC="$(cd "$ROOT" && cd "$AIC" && pwd)"; TODAY="$(TZ=America/Chicago date +%F)"
pr() { gh api "repos/$OWNER/$1/pulls?state=open&head=$OWNER:$2&per_page=5" --jq '.[0] | "\(.number) \(.head.sha) \(.base.sha)"'; }
say() { printf '%s\n' "$*"; }
read -r AVA_PR AVA_HEAD _ <<<"$(pr aivoiceagency "$AVA_BRANCH")"; read -r AIC_PR AIC_HEAD _ <<<"$(pr aichauffeur "$AIC_BRANCH")"
[ -n "${AVA_PR:-}" ] && [ "$AVA_PR" != "null" ] || { echo "no open staged pull request on aivoiceagency ($AVA_BRANCH)" >&2; exit 1; }
[ -n "${AIC_PR:-}" ] && [ "$AIC_PR" != "null" ] || { echo "no open staged pull request on aichauffeur ($AIC_BRANCH)" >&2; exit 1; }
[ "$(git -C "$ROOT" rev-parse --abbrev-ref HEAD)" = "$AVA_BRANCH" ] || { echo "this checkout is not on $AVA_BRANCH" >&2; exit 1; }
[ "$(git -C "$AIC" rev-parse --abbrev-ref HEAD)" = "$AIC_BRANCH" ] || { echo "the aichauffeur checkout is not on $AIC_BRANCH" >&2; exit 1; }
git -C "$ROOT" fetch -q origin main "$AVA_BRANCH"; git -C "$AIC" fetch -q origin main "$AIC_BRANCH"
AVA_BEFORE="$(git -C "$ROOT" rev-parse origin/main)"; AIC_BEFORE="$(git -C "$AIC" rev-parse origin/main)"
# main may have moved (the hidden preview merge): take it in, keeping the staged side where both touched a line
git -C "$ROOT" merge-base --is-ancestor origin/main HEAD || { [ "$GO" = 1 ] && git -C "$ROOT" merge --no-edit -X ours origin/main || say "note: aivoiceagency main has moved, --go will merge it in first"; }
git -C "$AIC" merge-base --is-ancestor origin/main HEAD || { [ "$GO" = 1 ] && git -C "$AIC" merge --no-edit -X ours origin/main || say "note: aichauffeur main has moved, --go will merge it in first"; }
say "pick: shape $SHAPE, mode $MODE · aivoiceagency PR $AVA_PR · aichauffeur PR $AIC_PR"
say "main before: aivoiceagency $AVA_BEFORE · aichauffeur $AIC_BEFORE"
if [ "$GO" != 1 ]; then say "dry run: nothing changed. Add --go on the owner's typed GO."; exit 0; fi

pick() { # the pick goes on the <html> tag of one homepage
  python3 - "$1" "$SHAPE" "$MODE" <<'PY'
import io, re, sys
p, shape, mode = sys.argv[1:4]
s = io.open(p, encoding='utf-8').read()
m = re.search(r'<html lang="en" data-brand="(ava|aic|ai100x)"(?: data-aa-shape="[a-z]+" data-aa-mode="[AB]")?>', s)
if not m: sys.exit('no <html> tag to mark in ' + p)
s = s.replace(m.group(0), '<html lang="en" data-brand="%s" data-aa-shape="%s" data-aa-mode="%s">' % (m.group(1), shape, mode), 1)
io.open(p, 'w', encoding='utf-8', newline='\n').write(s)
PY
}
stamp() { # today's date on one homepage address in one sitemap, and on no other page
  python3 - "$1" "$2" "$(date -u +%Y-%m-%dT%H:%M:%S+00:00)" <<'PY'
import io, re, sys
p, loc, now = sys.argv[1:4]
s = io.open(p, encoding='utf-8').read()
t, n = re.subn(r'(<loc>' + re.escape(loc) + r'</loc>\s*<lastmod>)[^<]*(</lastmod>)', r'\g<1>' + now + r'\g<2>', s)
if n != 1: sys.exit('could not date %s in %s' % (loc, p))
io.open(p, 'w', encoding='utf-8', newline='\n').write(t)
PY
}
cd "$ROOT"; git config core.hooksPath .githooks
pick index.html; pick ai100x/index.html
node tools/shane-overrides-guard.mjs; python3 tools/blackbox_guard.py; node scripts/llms-verify.mjs --local; python3 scripts/seo_full_audit.py --gate
git add index.html ai100x/index.html; git commit -q -m "Living AVA on the homepages: the owner's pick ($SHAPE, mode $MODE)"
stamp sitemap.xml https://aivoiceagency.ai/; stamp ai100x/sitemap.xml https://ai100x.ai/
git add sitemap.xml ai100x/sitemap.xml; git commit -q -m "Sitemap dates for the two homepages"
git push -q origin "$AVA_BRANCH"; AVA_HEAD="$(git rev-parse HEAD)"
cd "$AIC"; git config core.hooksPath .githooks
pick index.html
node tools/shane-overrides-guard.mjs; python3 tools/blackbox_guard.py; python3 tools/words-guard.py; node scripts/llms-verify.mjs --local
git add index.html; git commit -q -m "Living AVA on the homepage: the owner's pick ($SHAPE, mode $MODE)"
stamp sitemap.xml https://aichauffeur.ai/
git add sitemap.xml; git commit -q -m "Sitemap date for the homepage"
git push -q origin "$AIC_BRANCH"; AIC_HEAD="$(git rev-parse HEAD)"

merge() { gh api -X POST "repos/$OWNER/$1/pulls/$2/ccr/ready_for_review" >/dev/null 2>&1 || true
  gh api -X PUT "repos/$OWNER/$1/pulls/$2/merge" -f merge_method=squash -f sha="$3" --jq .sha; }
AVA_SQUASH="$(merge aivoiceagency "$AVA_PR" "$AVA_HEAD")"; AIC_SQUASH="$(merge aichauffeur "$AIC_PR" "$AIC_HEAD")"
mkdir -p "$ROOT/out"; Q="$ROOT/out/gsc-priority-queue-$TODAY-ava-home.json"
cd "$ROOT"; git fetch -q origin main; git checkout -q --detach origin/main
node scripts/post-go-index-sync.mjs --base "$AVA_BEFORE" --send --queue "$Q"
cd "$AIC"; git fetch -q origin main; git checkout -q --detach origin/main
node scripts/post-go-index-sync.mjs --base "$AIC_BEFORE" --send --queue "$Q"
{ say "AVA homepages live · $TODAY · pick: shape $SHAPE, mode $MODE"
  say "aivoiceagency (aivoiceagency.ai + ai100x.ai): main before $AVA_BEFORE · squash $AVA_SQUASH · undo: git revert $AVA_SQUASH"
  say "aichauffeur (aichauffeur.ai): main before $AIC_BEFORE · squash $AIC_SQUASH · undo: git revert $AIC_SQUASH"
  say "Search Console queue for the 8:45 AM CT run: $Q"
  say "next: node scripts/llms-verify.mjs --live in both repos, then log these lines in 00-SHARED-NOTES and the drop."; } | tee "$ROOT/out/ava-home-go-live-$TODAY.txt"
