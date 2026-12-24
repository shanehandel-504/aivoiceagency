# HANDOFF · Reissued Prompt 1 · stopped Dec 24 2026, 3:26 PM CT, on Shane's word ("hold for a second", 3:24 PM CT)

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

## Not tested
- No browser check of today's final pages or the changed live Ask box files. The Left PC answers ping but SSH on port 22 times out since about 3:14 PM. The prompt puts all renders on Left. Only one early Chromium 1440 run on the AVA home passed, before later changes.
- `seo_quality_audit.py` and `llms-verify --live` not run.
- Google Analytics and Google Ads conversion settings could not be read: the Windsor connector is paused by its free plan, and GSC Wizard has no Analytics property linked.

## Left to do
1. Left PC: WebKit 360x800, 390x844, 430x932 and Chromium 1440x900 on the 8 previews, reduced motion, keyboard, contact sheets.
2. Six-case answer table with cost per turn. Frozen-exceptions table (include the ai100x H1 "Calls Leads Back.").
3. Friendly gate words, found in visitor forms:
   - aichauffeur `reserve/`: "no charge, no card required" -> "no charge, no card needed"; "Saying yes is not required to buy anything." -> "You can say no and still buy."
   - aivoiceagency `intake/`: "Anything AVA must NEVER say or do" -> "Anything AVA should never say or do"
   - `map3d-box2*.js`: "Address not verified" -> "Address not found yet"; "Your team still gets the verified address." -> "Your team still gets the address."
   These are proposals only. No page was changed.
4. Before a GO: refresh the `?v=` marks (`tools/ask-band-mount.mjs --refresh --write`; tracking.js too), since shared files changed.
5. Proof report, 01-CURRENT-STATE, sync feed, shared notes, draft pull requests, readback.
6. Reissued Prompt 2 (solar): not started.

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
