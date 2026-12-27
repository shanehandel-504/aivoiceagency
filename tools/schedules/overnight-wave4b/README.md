# Overnight schedules, Wave 4B (installed Dec 26 2026 on Shane's typed GO)

One schedule per slot. These replace the five Dec 25 Left PC tasks in `../ava2-left-pc/`, which were switched OFF in the
Left PC Claude desktop app on Dec 26 2026 (0 deleted; flip them back on in its Scheduled tab to undo).

| Time (CT) | Where it runs | Name | Brief | Writes |
|---|---|---|---|---|
| 1:37 AM | Cloud, Account #2 | seo-01-overnight-branch-and-pr-factory | seo-01-overnight-branch-and-pr-factory.md | One draft pull request on `claude/overnight-seo-YYYYMMDD`, one receipt |
| 3:12 AM | Cloud, Account #2 | seo-02-unauthenticated-serp-and-citation-diff | seo-02-unauthenticated-serp-and-citation-diff.md | Four state files on `claude/overnight-seo-state`, the `GSC-QUEUE` copy in Drive `00-CLOUD-PASTE`, one receipt |
| 5:37 AM | Cloud, Account #2 | seo-03-open-feed-buyer-and-cash-card-drafter | seo-03-open-feed-buyer-and-cash-card-drafter.md | Up to three cash cards and two citation cards (drafts) in Drive `00-AI-DROPS/cockpit-inbox/`, one receipt |
| 7:05 AM | Cloud, Account #2 | seo-0705-read-only-canary | seo-0705-read-only-canary.md | One receipt. One owner alert only on drift or when the morning brief flips to held |
| 8:45 AM | Left PC desktop app | seo-04-webkit-gsc-flush-and-morning-go-card | seo-04-webkit-gsc-flush-and-morning-go-card.md | Home-network AI citation checks, Search Console asks (never the same address twice in 7 days), the morning card as a cloud Google Doc, one owner alert |

Four cloud runs a night (the cap is 15 in 24 hours). Every brief carries its own limits, because a cloud run starts with no memory:
0 merges to `main`, `claude/*` branches only, draft pull requests only, 0 sends or posts, $0.00 paid spend, 0 file deletes,
0 new files under `api/` (12 is the cap), 0 `<video>` tags.

Queue state lives on the branch `claude/overnight-seo-state` (a rolling draft pull request, never merged by a schedule):
`tools/page-gap-spec.json` (what seo-01 upgrades next) and `tools/gsc-priority-queue.json` (what seo-04 asks Google for).
The briefs in this folder are copies of what each schedule holds. Change a schedule and its copy together.

Off switch: pause the four cloud schedules in the Claude scheduled tasks list for Account #2, and switch the 8:45 AM task off in
the Left PC desktop app's Scheduled tab.

## Round 2 upgrade (Shane, Dec 27 2026, 1:50 PM CT)

- Same five jobs, same times, 0 new schedules. Every run now ends with ONE receipt saved straight to cloud Drive `00-AI-DROPS` as a native Google Doc, reopened in a separate read and checked for its END line.
- 1:37 AM: AI Chauffeur first. `tools/page-gap-spec.json` now runs the page-one click batch (`c`), then the duplicate pair batches (`d`), then `b06`. The city and trade sets are `held` (0 new city-page churn). A page that an open pull request touches is blocked for that night only.
- 3:12 AM: an answer engine the cloud cannot read is logged `NOT READ`, never 0. IndexNow is change-only from `indexnow.last_main_sha_sent` in the queue file. It writes the nightly `GSC-QUEUE` copy the 8:45 AM run reads first.
- 5:37 AM: limousine and solar job boards, Reservation Agent and Front Desk Receptionist titles, and two off-site citation or review draft cards. Until the upgraded `tools/buyer-radar-feeds.mjs` is on `main`, the run uses the copy on this state branch.
- 7:05 AM: also checks the three night receipts and whether the 7:41 AM email brief will send or is held by its date gate.
- 8:45 AM (Left PC app only): the copy here is the text installed on Dec 27 2026. The thread that owns the cloud-memory move is the one editor of that task.
- This branch is in a public repo. Briefs and state files hold no record ids, sheet ids, keys or business notes.
