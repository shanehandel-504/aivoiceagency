# ava-call-page · DONE · Sat Nov 28 2026

Run folder: C:\Users\offic\OneDrive\Desktop\PASTE\ava-call-page\ (STATUS.txt, DECISIONS.txt, ROLLBACK.txt, CHECK.txt, SELFCHECK-1.txt, SELFCHECK-2.txt)

## Status

```
DONE
ava-call-page · re-entry 2 (FIX-2) closed Sat Nov 28 2026, 9:00 PM CT (Dell clock) · Next owner: AVA MAIN
LIVE since 8:56 PM CT: every AVA after-call text links the caller's own page at https://aivoiceagency.ai/your-call/<code> (with a company: /your-call/<slug>-<6 code>); the raw .wav link is out of the caller text; the owner text ends Recording and every word: <link>.
Published: WF-AVA-CALL-PAGE 647PC8LupcLbQa4H active (version 5d98245e) · vercel.json merge 647cfda on main · AVA2-POSTCALL v3 MilS0SYtT95hvME1 version 9a736f8f (served nodes and wiring = the tested graph) · checker PASS 8:44 PM.
Proof on live (8:57 PM TEST-path call DEMO-POOL-01 to 8930, 68 s): after-call run 31563 saved /your-call/zz-test-plumbing-FQ5ZFY; ZZ sink 31564 got the caller text with the link; owner text tw0VK5ZagfSwFzhea2bR and owner email 1a2253ceaee0d20f carry the link; 0 errors.
Live pages: that link 200 (text/html, no-store, noindex; company heading, Discovery Call card Sun, Nov 29 · 11:00 AM Central, recording plays, number masked); unknown code 404 with the AVA page; aichauffeur.ai/trip page still 200.
Done lines 1 to 14 met (12: the booked text keeps today's words, so a booked caller's company shows only in the link; D16, open for Shane).
Rollback (ROLLBACK.txt): publish_workflow MilS0SYtT95hvME1 7221a1f2-da6a-4552-8428-8fd029fd0358 · deactivate 647PC8LupcLbQa4H · git revert --no-edit -m 1 647cfda and push.
Money: Retell 36.7 cents of 5 dollars · n8n 53 of 60 test runs (read from n8n), 0 errors, no Error Sentry run · Claude API 0.
SHANE'S ONE CHECK: call 414-240-8930 once from your own phone, open the text, tap the link (your number is on the owner list, so the link comes in the owner text).
```

## Readback

```
===== SHANE READBACK — COPY ALL =====
PLAIN ENGLISH
AVA callers now get a text with a link to their own call page on aivoiceagency.ai. It looks like the AI Chauffeur trip page in AVA's colors: the recording, every word of the call (AVA left, caller right), the Discovery Call card when they booked, and three stacked buttons (Book a custom build call, Call AVA, See how AVA works). The caller's number shows only its last four digits. If the caller gave a company, the link, the text and the heading carry the name. Your owner text now ends with Recording and every word: <link>. It went live at 8:56 PM after the checker's PASS; a test call at 8:57 PM proved the whole path.

DONE (live)
- Call page workflow 647PC8LupcLbQa4H: active 8:55 PM. Proof: AVA page 200, AI Chauffeur trip page 200 before and after.
- aivoiceagency.ai/your-call/: live 8:55 PM (merge 647cfda). Proof: the proof call's page 200, unknown code 404 with the AVA page.
- After-call workflow v3 MilS0SYtT95hvME1: live 8:56 PM (version 9a736f8f). Proof: served nodes and wiring equal the tested graph; run 31563 on the proof call.
- Proof call: ZZ sink 31564 (caller text with the link), owner text tw0VK5ZagfSwFzhea2bR, owner email 1a2253ceaee0d20f.

IDS AND ONE-LINE ROLLBACK
- After-call: publish_workflow MilS0SYtT95hvME1 version 7221a1f2-da6a-4552-8428-8fd029fd0358
- Page: deactivate 647PC8LupcLbQa4H
- Site: git revert --no-edit -m 1 647cfda, then push main

WHAT'S NEXT
- Your one check: call 414-240-8930, open the text, tap the link.
- Next owner: AVA MAIN.

GOTCHAS
1. Your call: a caller who books and gave a company gets today's booked text, with the company only in the link. Naming it there would be new words.
2. The transportation and AI Chauffeur caller texts are unchanged: no page link, and the transportation one still has an em dash. That is a words run.
3. If a page ever fails to save, the caller text is held and your owner text says Text skipped, the call page did not save.
4. Never give another n8n workflow the webhook path :code or :id: route-parameter paths collide by path and method.
5. The live after-call workflow is now visible to the n8n connector, which the one-line rollback needs.
```
