# HANDOFF · Reissued Prompt 1 · updated Dec 24 2026, 3:35 PM CT. Shane lifted the hold at 3:25 PM CT

Newest state is this top part. Shane is moving to a new account. Nothing is merged and nothing is live. Shane has not typed a GO.

## Branches (both pushed)
- aivoiceagency: `claude/project-thread-gn9hyj`, cut from main `1cb8a250`.
- aichauffeur: `claude/living-box-preview-1224`, cut from main `6428b1ca`. No branch was assigned there, so this one was made for the job.
- No pull request is open in either repo.

## Done
- Step 1: buyer-facing bugs fixed. `reissue-1224` 24 of 24 (old code fails 22).
- Step 2: price rule, second chat engine locked and OFF, honest Future of AI examples. 55 of 55 questions (25 before).
- Step 3: `/preview-living-box/` pages built on all three sites, noindex. One price card rule is in both CLAUDE.md files and Override 8 (PASTE and Drive, old copy kept).
- Step 4: one booking sends one event. HQ gets "Real bookings", counted by appointment id from the calendar, read only (`api/_hq/bookings.js`). It needs GHL_PIT and GHL_LOCATION_ID in hosting, else it shows a dash.
- Step 4: the three 7:36 AM drafts are in the shanehandel Gmail. Gmail refuses labels on drafts, so the subject now starts "[HOLD — DO NOT SEND]". Nothing sent or deleted. An unused label "HOLD - DO NOT SEND" was made there.
- Step 4: lead and appointment check is in PASTE only: `03-SALES-CONTRACTS-CONSULTING/2026-12-24-PRIVATE-LEAD-AND-APPOINTMENT-CHECK.md`.

## Checked at the end
Black-box 0 new hits on both repos, words guard clean, overrides guard PASS on both, llms-verify --local GREEN (Node then crashed while closing, exit 127), 55 of 55, 12 api files.
Tests: reissue 24, price 10, bookings 8, hq sign-in 30, hq inbox 62, mail desk 46, hardening 81, all pass. Provider, calls-plain and console tests exit 0.
Four older tests fail the same way on the live code: `pr240-bugs` 1, 5 and 6, and `blitz-1220` 8. Not touched.

## Finished after the hold
Browser checks (on the Dell), pictures, proof report, notes and two draft pull requests: aivoiceagency 341, aichauffeur 172.

## Left to do
1. Shane's typed GO for the merge. Then refresh the `?v=` marks (`tools/ask-band-mount.mjs --refresh --write`; tracking.js too), merge both, set `GHL_PIT` and `GHL_LOCATION_ID` in hosting for the HQ booking tile.
2. Shane picks the proposed form words and warm replies (proof report).
3. Reissued Prompt 2 (solar) runs next on this account, on Shane's word at 3:28 PM CT.

## Undo
Nothing is live, so there is nothing to undo on the sites. Override 8: restore "00-SHANE-LOCKED-OVERRIDES (old, replaced Dec 24 3-25 PM).md".

---
Older notes below.

# Handoff note · reissued Prompt 1 (Dec 24 2026, 2:53 PM CT) · keep this file current

Nothing here is merged to main. Live sites are unchanged. Merge, deploy and any indexed-page change wait on Shane's typed GO.

Branches
- aivoiceagency (AVA + AI100X): claude/project-thread-gn9hyj, cut from main 1cb8a250
- aichauffeur: claude/living-box-preview-1224, cut from main 6428b1ca

Done
- Step 1 code fixes a to h written in both repos (reply cleaner, question timer, chat id by turn, server-checked history, top-button call count, calendar steps aside, buyer radar filters, mount tool, clear chat, plain-text button, web sources, passcode refresh, single mic line)
- Hidden living Ask box previews built: tools/living-brain-build.mjs, then tools/living-box-build.mjs. 8 pages under preview-living-box/ on the three sites. First full desktop test on the Left PC passed, 37 checks.
- 47 stored answers cleaned of a price nobody asked for (preview set only)

Next
- Step 2 done too: 55-question score 25 to 55, price rule + tests, provider hardened and off, Future of AI clear match (all on the branch)
- Mail desk test fixtures (From header, read-only getAll)
- Provider hardening, price-intent guard, website-box price answer, 55-question before and after, Future of AI clear-match rule
- noindex headers for /preview-living-box in the three vercel.json files, one-price-card rule in the overrides file and both CLAUDE.md
- /hq/ booking count once, lead match in the CRM (look-only), hold label on three drafts
- Gates, Left PC phone checks, contact sheets, Drive report, notes
- Then the reissued Prompt 2 (solar), previews only, live swap Jan 7 or later on GO
- Parked until after Jan 6: Talk and Reveal, Stitch Loop
