# 2026-12-25 · AVA #2 MAIN · v11.2 live deploy, living widget, one price card, voice lab

Tag: `[AVA 2 · ACCOUNT #2 · LEFT PC · ACTING MAIN]`. Ran in the cloud workspace, not on the Left PC. Owner briefs: Prompt C and Prompt C-Finisher (Dec 25 2026). Acting-MAIN handover ends Tue Dec 29 2026, 10:00 AM CT.

## Live now (merged about 7:10 PM CT, Dec 25 2026)

| Repo | Pull request | `main` before | Squash on `main` | One-line undo |
|---|---|---|---|---|
| aivoiceagency (aivoiceagency.ai + ai100x.ai) | 343 | `b027f0b` | `30a3332` | `git revert 30a3332` |
| aichauffeur (aichauffeur.ai) | 174 | `078db6d` | `5961c4d` | `git revert 5961c4d` |

Both carry draft PRs 341 and 172 in full, so those two are now superseded (left open, nothing deleted).

## What shipped
1. Play and talk: one owner for sound and the mic; a play counts only when sound really moves; a failed play offers "Try Play again" and the transcript; a cold page is silent with 0 mic asks and 0 call tokens.
2. Living icon above the Talk Live capsule, press burst from the touch point, one idle nudge after 45 quiet seconds, thinking-steps pill, phone plan card, empty stage-two slot. Pause-motion control; reduced motion honored.
3. Consent card: two separate boxes, both empty by default, each with its own dated receipt; plan view and download need no opt-in; brand contact cards with no person in them.
4. One price card per priced page with the electric-or-water-bill talk time lines; the overrides guard counts it. `/book` and `/future-of-ai/` hold 0.
5. Ask boxes speak as our company on all three sites. Solar pages scrubbed.
6. Three voice lab pages on ai100x.ai and a closed directory band above the footer on the three homepages.
7. Browser Talk Live runs up to 12 minutes on the page and on the server (see `automation/prospect-webcall/README.md`), then offers typing.
8. Ask live brain with a cached prefix, a daily cap and a quiet fallback: built, OFF until its two settings are added on the host. Nightly batch engine: built, dry by default.
9. Checkout button in the plan card: built, hidden until its hook is set, test mode by default. The day-one billing workflow was not touched and stays inactive.
10. `/preview-living-widget/` on the three sites (noindex).

## Proof (cloud run)
- aivoiceagency: overrides guard 255 pages, 0 breaks · black-box 0/0 · search gate 0 FAIL · llms check green (local and live) · `api/*.js` 12 · 0 video tags · tool tests 506 of 512 pass, 2 skipped, and the 4 failures also fail on the `main` from before this work.
- aichauffeur: overrides guard 135 pages, 0 breaks · black-box 0/0 · words guard clean · call guard clean · search gate 0 FAIL · llms check green (local and live) · sitemap dates in step · tool tests 66 of 66.
- Browser sweep, three sites at 390, 360 and 1440: 1,143 of 1,143 checks pass. Phone screens were emulated in Chromium. A real WebKit pass on the Left PC is still open.
- Preview deploys green on all three host projects before the merge. After the merge: 14 of 14 live addresses answer 200 (three homepages, three voice lab pages, three previews, pricing, both book pages, the widget script, a contact card); one price card on each homepage; 0 video tags.
- IndexNow after the merge: 109 addresses (aivoiceagency.ai), 12 (ai100x.ai), 79 (aichauffeur.ai), all accepted. Sitemap dates moved only on pages whose words changed.
- Morning queue: `tools/gsc-priority-queue-2026-12-26.json` (top ten, the cached-copy check on the retired benchmark address, then the changed pages).

## Staged, not installed
- Five Left-PC overnight schedules: prompt files in `tools/schedules/ava2-left-pc/`. They need the Left PC desktop app to install.
- Website voice pack from the Social room is in Drive (`05-VIDEO-AND-SOCIAL-LEFT-PC/audio-widget-2026-12-25/`). Not mounted: its label gate has not run and the owner has not confirmed the voice by ear. The live pages play the existing clean audio; the manifest loader binds the masters when they are approved.

## Open for the owner
- Add the Ask live-brain settings and the plan and checkout hooks on the host when wanted. Live billing stays off until the typed GO LIVE BILLING.
- "Open Messages" on the consent card stays hidden until a text line is named in the manifest.
- Voice lab: the voice pills and a printed daily cap wait on a voice field in the call request. The server cap of 25 a day is in force.
- `tools/living-box-build.mjs` no longer matches the new homepages; `/preview-living-widget/` replaces `/preview-living-box/` as the working preview. `/preview-clean/` is one step behind the roots.
- Drive spine: the connector cannot edit `00-START-HERE.md`, `00-CLAIM-BOARD.md` or the sync feed in place, so the v11.2 handover, the claim release and the state lines were filed as new dated files next to them.
