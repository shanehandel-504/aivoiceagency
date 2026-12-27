# Overnight schedules, Wave 4B (installed Dec 26 2026 on Shane's typed GO)

One schedule per slot. These replace the five Dec 25 Left PC tasks in `../ava2-left-pc/`, which were switched OFF in the
Left PC Claude desktop app on Dec 26 2026 (0 deleted; flip them back on in its Scheduled tab to undo).

| Time (CT) | Where it runs | Name | Brief | Writes |
|---|---|---|---|---|
| 1:37 AM | Cloud, Account #2 | seo-01-overnight-branch-and-pr-factory | seo-01-overnight-branch-and-pr-factory.md | One draft pull request on `claude/overnight-seo-YYYYMMDD`, one drop |
| 3:12 AM | Cloud, Account #2 | seo-02-unauthenticated-serp-and-citation-diff | seo-02-unauthenticated-serp-and-citation-diff.md | Four state files on `claude/overnight-seo-state`, one drop |
| 5:37 AM | Cloud, Account #2 | seo-03-open-feed-buyer-and-cash-card-drafter | seo-03-open-feed-buyer-and-cash-card-drafter.md | Up to three draft cards in Drive `00-AI-DROPS/cockpit-inbox/`, one drop |
| 7:05 AM | Cloud, Account #2 | seo-0705-read-only-canary | seo-0705-read-only-canary.md | One drop. One owner alert only on drift |
| 8:45 AM | Left PC desktop app | seo-04-webkit-gsc-flush-and-morning-go-card | seo-04-webkit-gsc-flush-and-morning-go-card.md | Search Console asks, change-only IndexNow, the 15-line morning card, one owner alert |

Four cloud runs a night (the cap is 15 in 24 hours). Every brief carries its own limits, because a cloud run starts with no memory:
0 merges to `main`, `claude/*` branches only, draft pull requests only, 0 sends or posts, $0.00 paid spend, 0 file deletes,
0 new files under `api/` (12 is the cap), 0 `<video>` tags.

Queue state lives on the branch `claude/overnight-seo-state` (a rolling draft pull request, never merged by a schedule):
`tools/page-gap-spec.json` (what seo-01 upgrades next) and `tools/gsc-priority-queue.json` (what seo-04 asks Google for).
The briefs in this folder are copies of what each schedule holds. Change a schedule and its copy together.

Off switch: pause the four cloud schedules in the Claude scheduled tasks list for Account #2, and switch the 8:45 AM task off in
the Left PC desktop app's Scheduled tab.
