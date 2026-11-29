# seo-bricks-ship-ava · Sun Nov 29 2026

Run file: `OneDrive\Desktop\PASTE\PASTE-CC-seo-bricks-ship-ava-v1-2026-11-29.txt` (written by AIC MAIN, Sat Nov 28 9:55 PM CT, on Shane's 9:43 PM go).
Run folder: `OneDrive\Desktop\PASTE\seo-bricks-ship-ava` (STATUS, DECISIONS, NEEDS-SHANE, HANDOFF, proofs, source copies).
Launched 7:20 AM CT. Model Opus 5.5.

```
===== SHANE READBACK - COPY ALL =====
WHAT HAPPENED
32 AVA answer pages were written but never put on the site (#9, #11, #12, #14, #15 and #18 to #44).
23 of them are live now on aivoiceagency.ai. 9 wait for your words.
Most of them carried an old line about the "AVA with your CRM" plan (that plan ended Nov 20).
That line came out. The approved line "Every job lands on your calendar, in your CRM, your texts and your inbox."
was already on each of those pages. No new words were written.
The HVAC, electrician and roofing pages that show up for those searches got a new title and description,
made only from words already on each page. No price in them.

DONE
| What                                   | Live | Proof                                                        |
| 23 answer pages + the /answers/ list   | yes  | 24/24 answer 200, self canonical, no noindex, in sitemap      |
| Search engines told (IndexNow)         | yes  | 200 OK, 24 addresses, repo tool scripts/indexnow-ping.mjs     |
| 3 trade page titles + descriptions     | yes  | new title and description read back live on all 3            |
| 9 pages held                           | no   | NEEDS-SHANE.txt in the run folder lists the exact lines       |

IDS AND ROLLBACK
Pages: main 57c0cdd (deploy dpl_CJV5XRH39w2KkdKAp1hNMjMN42N2). Titles: main e95e27b (deploy dpl_2Wbg1f5hcLwcxGwZJjgwp7pVJMEW).
Before the run: main 1a9c5bf (deploy dpl_7hHCBxTZDdx9nkmKDzbMNuRbRkoZ).
Roll back titles only: git revert --no-edit e95e27b. Roll back everything: git revert --no-edit e95e27b 57c0cdd. Push to main.

WHAT IS NEXT
1. Your words for the 9 held pages (NEEDS-SHANE.txt): the CRM page, the four "what does it cost" pages, the storm page,
   and three pages that say AVA quotes an after-hours or night rate. If AVA does quote a night rate today, three ship as written.
2. The answer page writer still writes the old CRM plan line. Its template needs that line removed, or every new page needs the same cut.
3. Link previews on the three trade pages still show the old text (og and twitter tags were outside this run).

GOTCHAS
- The press labels its button "Book the AVA strategy call" on all 35 answer pages; the call's name is "AVA Discovery Call". One string in scripts/brick.mjs, then a rebuild.
- The bricks live only in Slack #bots now; the Nov 12 paste is a claude.ai project doc this Dell cannot read.
- The sitemap hook stamps its own clock: commit with GIT_COMMITTER_DATE pinned or lastmod drifts by a second.
- scripts/llms_full.py also rewrites older lines; insert only the new block when a run may touch only its own pages.
```
