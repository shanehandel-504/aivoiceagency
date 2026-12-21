# 2026-12-21 · Monday sprint · videos off, QA residuals, 3-Quick-Points emails

Run by AVA MAIN on Mon Dec 21 2026, 3:34 PM to about 4:35 PM CT. Spend: $0.00. Sends: 0.

## What shipped

| Item | State | Proof |
|---|---|---|
| 0 video players on public and post-call pages (3 brands) | LIVE | 48 of 48 renders clean at 390, 360 and 1440; explainer slots empty; 0 video schema |
| Duet 2:23 PM QA and SERP copy residuals, both repos | LIVE | aivoiceagency `94c3cebb`, aichauffeur `5c2fccb` |
| llms check on all 3 sites, black-box guard, audio black-box | GREEN, 0/0, 0 | run on live after merge |
| Search ping (IndexNow) | 200 on all 3 sites | 122 + 9 + 88 URLs |
| Post-call and checklist emails in the 3-Quick-Points format | LIVE on 3 automation workflows | pinned test, 0 sends, published versions read back |
| Outreach cards, 3 one-page PDFs, 4 unsent drafts | audited | 3 price lines on the cards fixed; PDFs and drafts pass; drafts stay unsent |
| Tuesday Dec 22 1:00 PM slot | OPEN on both booking calendars | test booking marked free, kept, not deleted |
| Comment-DM LIMO draft workflow | Instagram trigger on the AI Chauffeur account | all comment workflows still Draft |
| Contact sheets | saved | Drive `01-WEBSITES-SEO-AEO`, two files dated 2026-12-21 |
| Pointer note for 131 loose Drive root uploads | saved | Drive `00-AI-DROPS`, 0 moves, 0 deletes |

## Rollbacks

- aivoiceagency: `git revert 94c3cebb` (main before it: `f34b9e34`). Follow-up merge SHA is in 00-SHARED-NOTES.
- aichauffeur: `git revert 5c2fccb` (main before it: `fbbaba6`).
- Automation workflows: publish the prior version id of each. Ids and full exports are in `PASTE\n8n-backups-2026-12-21-sprint\` and in 01-CURRENT-STATE.

## Waiting on Shane

- Disk cleanup on the Dell (31 merged worktree folders and the package cache). Deletes are held for Shane's own hand.
- Delete of the test calendar event, now marked free.
- The category change request on the software directories, and the listing description fix.
- Wording on the AI Chauffeur terms page (refund and cancel lines).

## READBACK

```text
Turn log. Monday sprint, December twenty-first, about one hour of work, zero dollars spent, zero messages sent to anyone. Videos are off. All three sites and all three post-call pages now carry zero video players, and the recorded call audio players are untouched. I fixed the leftover copy from the afternoon check on both sites, merged both live, and checked forty-eight page renders on phone and desktop from the Left computer. All forty-eight came back clean. The llms check is green on all three sites, the black box guard is zero and zero, and the search ping was accepted on all three. The emails are upgraded. The checklist email, the owner email on the main line and the owner email on the limo line now open with three quick points, what the caller asked for, what the agent did, and what happens next, with one button to the recording and full transcript. I backed up every workflow first, tested with pinned data, and read back the published versions. The audit passed. The three one-page handouts are clean, the four new drafts are clean and still unsent, and I fixed three price lines on the outreach cards. Tuesday at one is open again on both booking calendars. I confirmed the booking was your own test, marked it free and labeled it, and left the delete for you. The limo comment workflow now listens on the limo Instagram account and is still a draft. Both contact sheets and a pointer note for one hundred thirty-one loose uploads are in Drive. Rollbacks are one revert per site and one publish per workflow, all logged in shared notes. Four things wait on you. The disk cleanup on the Dell, because deletes stay in your hands. The delete of that test event. The category request on the software directories, where the listing text also needs one phrase fixed. And the refund wording on the limo terms page. Next step, tomorrow at eight fifteen, the search queue runs with the limo cost answer first.
```
