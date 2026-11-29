# seo-discovery-name-ava · Sun Nov 29 2026

Run file: `OneDrive\Desktop\PASTE\PASTE-CC-seo-discovery-name-ava-v1-2026-11-29.txt` (written by AIC MAIN 12:05 PM CT; Shane's ok 11:07 AM CT: "Turn it to discovery call yeah it's good to go. go forward CEO mode, both sides you're good to go.", twenty minutes approved the same turn).
Run folder: `OneDrive\Desktop\PASTE\seo-discovery-name-ava` (STATUS, DECISIONS D-01 to D-09, NEEDS-SHANE, HANDOFF, proofs, renders).
Launched 12:01 PM CT. Model Opus 5.5.

```
===== SHANE READBACK - COPY ALL =====
WHAT HAPPENED
The call is the "AVA Discovery Call" everywhere on aivoiceagency.ai now. The shared top button and footer link
say "Book the AVA Discovery Call" on 105 pages, and the in-page buttons and lines changed on the homepage,
/pricing, /roi, /deck, /overview, /watch, /backstage, /privacy, the plumber page and /booked ("Your AVA
Discovery Call is set." and the calendar invite). llms.txt and llms-full.txt say Discovery Call and twenty
minutes, never fifteen. The electrician cost answer page (#31) is live. The plumbing cost page (#30) is not:
with only the words in the run file it has 295 words, and the press needs 300.

DONE
| What                                              | Live | Proof                                                  |
| Discovery Call name, nav + footer (105 pages)     | yes  | 107 live pages fetched, 0 "strategy call"              |
| Discovery Call name, in-page lines (11 pages)     | yes  | /, /book, /pricing, /booked read back live             |
| llms.txt + llms-full.txt: name and twenty minutes | yes  | read back live, no "fifteen"                           |
| #31 electrician cost page (300 words)             | yes  | 200, self canonical, no noindex, sitemap, hub, llms    |
| Renders 390 + 1440, nav fit 1101 to 1280          | yes  | 0 overflow, 0 console errors, same as before the run   |
| Search engines told (IndexNow)                    | yes  | 200 OK, 104 addresses                                  |
| #30 plumbing cost page                            | no   | NEEDS-SHANE.txt item 1 (295 words, floor 300)          |

IDS AND ROLLBACK
Live: main f610172, deploy dpl_CXGjkmX9MX5ABJTSCx1aTH9jwgCX READY.
Before the run: main 1185fbe, deploy dpl_8fjQo4KTBJsiK8Q7jFtixCPoQTW3.
Roll back: from a fresh worktree off origin/main, git revert --no-edit f610172, push to main.

WHAT IS NEXT
1. #30 needs about 5 more words from you, or an ok to keep the CRM line twice there, or an ok to build it at
   295 words. The edited draft is ready in the run folder.
2. On #31 the line "Answers every call. Knows your business. Quotes your rates. Books the job." now shows twice,
   first line and second paragraph, because the draft already had it and the run file added it. It needs those
   words to reach 300. About 12 words from you can take the second copy's place.
3. /legacy/index-3am-2026-10-01.html (the old homepage, kept as the archive) is still served without noindex
   and still says "strategy call". Your call: swap it, add noindex, or leave it.

GOTCHAS
- tools/stamp.py sets every ?v= token to the current commit, so a re-stamp touches every page. 11 pages that
  only got a token (staging, /lsa, legacy, templates and others) were put back; only pages with the name swap
  carry new tokens.
- Not changed, outside the site: the n8n and GHL booking texts were not read, and the repo's old message
  scripts (tools/n8n-message-law.mjs, tools/run7-copy-sweep.py) still write "AVA strategy call" if re-run.
- /work/ email mocks and code comments still say "strategy call"; /work/ and /hq/ are blocked in robots.txt.
```
