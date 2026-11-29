# seo-bricks-words-ava · Sun Nov 29 2026

Run file: `OneDrive\Desktop\PASTE\PASTE-CC-seo-bricks-words-ava-v1-2026-11-29.txt` (written by AIC MAIN 11:12 AM CT; Shane's words ok 11:07 AM, back button 11:08 AM).
Words: `OneDrive\Desktop\PASTE\SEO-40-PAGES-EXACT-CHANGES-v2-2026-11-29.txt`, sections 8 to 15.
Run folder: `OneDrive\Desktop\PASTE\seo-bricks-words-ava` (STATUS, DECISIONS, NEEDS-SHANE, HANDOFF, proofs, renders, source copies).
Launched 11:09 AM CT. Model Opus 5.5.

```
===== SHANE READBACK - COPY ALL =====
WHAT HAPPENED
Your words went on the site. 6 of the 8 held AVA answer pages are live now: the HVAC and roofing cost pages,
the storm page, the night plumbing page, and the two rate pages. The old CRM plan line became "Every job lands
on your calendar, in your CRM, your texts and your inbox.", and the add-on quote, concurrency and night or
after-hours rate lines came out, exactly as your changes file says.
The call is now the "AVA Discovery Call" on every answer page button (41 pages), the HVAC page button and the
/book page (title, link preview, header). /book has a "Back" button at the top left: it goes back to the page
you came from, or home when you opened it fresh. llms.txt says twenty-minute setup call. The HVAC, electrician
and Milwaukee roofing link previews now match their page titles and descriptions.

DONE
| What                                         | Live | Proof                                                      |
| 6 answer pages + /answers/ list (41)         | yes  | 200, self canonical, no noindex, in sitemap (58/58 checks)  |
| Discovery Call on 35 rebuilt answer pages    | yes  | only the button and review date changed                    |
| /book title, header, previews + Back button  | yes  | Back tested live at 390 and 1440 (screenshots in run folder)|
| llms.txt twenty-minute line                  | yes  | read back live                                             |
| 3 trade page link previews                   | yes  | og + twitter = live title + description                    |
| Search engines told (IndexNow)               | yes  | 200 OK, 46 addresses, scripts/indexnow-ping.mjs            |
| 2 cost pages (#30 plumbing, #31 electrician) | no   | NEEDS-SHANE.txt item 1                                     |

IDS AND ROLLBACK
Live: main 2b5d638, deploy dpl_7YmaN8Hno1gfGwPn5PFUEtb1uyYF READY.
Before the run: main efe4b7e, deploy dpl_53bZXhpbg8dKNhfpNzCxBXbjuU5j.
Roll back: from a fresh worktree off origin/main, git revert --no-edit 2b5d638, push to main.

WHAT IS NEXT
1. #30 and #31: after your CRM swap the approved line stands twice, one sentence apart. Cutting the second copy
   leaves them under the press's 300-word floor. Say: ship them with the line twice, or send about 14 words each,
   or ok a 280-word floor.
2. "AVA strategy call" is still in the shared nav button and footer link on every page (from tools/stamp.py;
   hidden on /book) and in-page on the homepage, /pricing, /booked, /roi, /deck, /overview, /watch, /backstage,
   /privacy, /plumber-answering-service and llms.txt. That was outside this run's file list. One words run fixes it
   with your ok, the frozen homepage included (NEEDS-SHANE.txt item 2 has every line).

GOTCHAS
- Rebuilding a page from its stored brick undoes later hand edits: the scheduling page had gone back to
  "fifteen-minute". Its brick now matches the live words. Check any rebuilt page's diff before shipping.
- The press now takes 2 or 3 FAQ pairs, because your cut left 3 pages with 2.
- The press pings IndexNow itself for any rebuilt page that is already live.
- llms-full.txt still says fifteen-minute in 4 lines of the scheduling page (left as it was; llms_full.py fixes it).
