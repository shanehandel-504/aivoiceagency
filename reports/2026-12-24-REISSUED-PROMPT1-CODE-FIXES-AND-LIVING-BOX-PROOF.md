# PROOF · Reissued Prompt 1 · code fixes and the living Ask box · Dec 24 2026

**Nothing is live.** All of it sits on two work branches. It goes live only on Shane's typed GO.
**Browser checks passed on the Dell.** The Left PC refused remote sign-in from about 3:14 PM CT, and Shane opened both computers at 3:27 PM CT. Pull requests, both drafts: aivoiceagency 341 and aichauffeur 172.

## What was done
| Step | Result |
|---|---|
| 1 · Buyer-facing bugs | Fixed. 24 of 24 new tests pass. The old code fails 22 of the 24. |
| 2 · Answers and the second chat engine | 55 of 55 questions on topic, 25 of 55 before. The price shows only when asked. The second engine is OFF, with hard daily limits. |
| 3 · Living Ask box | 8 hidden noindex pages on the 3 sites. One price card on each homepage preview, zero price words anywhere else on all 8. |
| 4 · Bookings | The site sent two events for one booking, now one. HQ gets "Real bookings", counted by appointment id. The HQ screen never added the two together, so no HQ number was doubled. |
| 4 · Drafts | The three 7:36 AM drafts now start with "[HOLD — DO NOT SEND]". Gmail refuses labels on drafts, so the mark is in the subject. |
| 4 · Leads | Private file in PASTE folder 03. Of 11 appointments made in 7 days, 11 are tests and 0 are real. |

One bug note: on the live box, the wrong-chat mix-up could only happen when a browser cannot cancel a request. On the older `/preview-ask-ux/` page it was real.

## Six-case answer table (AI Voice Agency)
"Today" was read from the live code offline, at $0. Three cases have no stored answer, so the paid live chat writes them, and those words were not captured. The warm replies are proposals. No live chat agent was changed.

| Visitor says | Today | Proposed warm reply |
|---|---|---|
| Tell me a joke | Live chat writes it | "Why did the phone get glasses? It lost its contacts. I'm better at answering calls. What kind of company do you run?" |
| I'm so stressed, my phones never stop | Live chat writes it | "That sounds like a lot. Let's take one piece off your plate. When do the calls pile up most: mornings, lunch or after hours?" |
| A pipe burst, my basement is flooding | Live chat writes it | "If anyone is in danger, call 911. Shut off your main water valve if you can, then call a local plumber now. We set up phones for plumbers, so I can't send one myself." |
| How much does it cost? | Five sentences with the price | One line, already on the branch: "$497/month + talk time · 100% Done-For-You · Month to month · Keep your existing phone number · One-time setup scoped on your call." |
| Are you a real person? | "You're chatting with our automated assistant trained on our business..." | "I'm an AI assistant, not a person. Shane and the team are real, and I can help you book a call with them. What can I help with?" |
| Can we brainstorm for my roofing shop? | A general line about hours, area and prices | "Yes, let's do it. After a big storm, what slows you down most: answering calls, booking roof checks or calling leads back?" |

**Cost for one reply if the second engine is ever turned on (estimate):** about 1.1 cents with its facts already loaded and about 7 cents on a cold start with Opus 5.6. Sonnet 5.6 is about half of that. This assumes 12,000 facts tokens, 800 question tokens and 250 answer tokens, at the prices published Dec 24.

**Hosting keys it needs, all of them, or it makes no request:** `ASK_PROVIDER=claude`, `ASK_PROVIDER_LINK=direct`, `ASK_MODEL`, `ANTHROPIC_MODEL_KEY`, `ASK_PROVIDER_DAILY_USD` (5 at most), `ASK_PROVIDER_DAILY_TOKENS`, `ASK_PROVIDER_PRICE_IN`, `ASK_PROVIDER_PRICE_OUT`, `BLOB_READ_WRITE_TOKEN`.

## Frozen until January 6, 2027, not touched
| Site | What conflicts with the one price card rule or the call wording |
|---|---|
| aivoiceagency.ai | Price in 1 title and 1 headline (`/pricing`) and in 61 search descriptions |
| ai100x.ai | Price in the homepage title and in 4 search descriptions. The homepage headline says "Calls Leads Back." with no word about consent |
| aichauffeur.ai | Price in 2 titles (homepage, `/pricing`), 1 headline (`/pricing`) and 27 search descriptions |
| All three | `/pricing`, the cost `/answers/` pages, legal pages, after-call pages and emails |

`aichauffeur.ai/for/towing-and-roadside-fleets/` is still index, follow.

## Friendlier form words (proposals, nothing changed)
| Where | Now | Better |
|---|---|---|
| aichauffeur `/reserve/` | no charge, no card required | no charge, no card needed |
| aichauffeur `/reserve/` | Saying yes is not required to buy anything. | You can say no and still buy. |
| aivoiceagency `/intake/` | Anything AVA must NEVER say or do | Anything AVA should never say or do |
| Map box, both repos | Address not verified | Address not found yet |
| Map box, both repos | Your team still gets the verified address. | Your team still gets the address. |

`/reserve/` redirects today, so visitors do not see it. The two "yes" lines sit by a consent box: read them once more before changing.

## Checks
- Vendor names: 0 new hits in both repos, audio too. Words guard clean. Overrides guard PASS on both.
- Page audit: highest repeated text 62 percent (limit 65), 30 of 30 hub pages pass, same as live.
- Facts files match the pages: GREEN, local check. Node crashed while closing after it printed GREEN. The live version was not run.
- Tests: reissue 24, price 10, bookings 8, HQ sign-in 30, HQ inbox 62, mail desk 46, hardening 81. All pass. 12 of 12 api files. Proposals untouched. $0.00 spent.
- Browsers: all 8 previews in WebKit 360x800, 390x844 and 430x932 and Chromium 1440x900. No sideways scroll, no small tap targets, no low contrast in the Ask box. The box was also used end to end on the three homepages, the plumber page and the Future of AI page. The less-motion setting and the keyboard passed on the homepages.
- One browser error remains on the plumber page in the WebKit test browser only. It comes from that browser's own audio player and the live plumber page has it today. It was not tried on a real iPhone.
- The phone pictures do not show "Push to Talk Right Here". The button hides when a browser has no microphone, and this test browser has none. No call was started in any test.
- The spoken screen reader (VoiceOver) was not run. Every button has a name and answers sit in an area that is read out.
- Pictures: `01-WEBSITES-SEO-AEO/2026-12-24 – LIVING-ASK-BOX-390-MOBILE.png` and `-1440-DESKTOP.png`.
- Four older tests fail on the live code too and were left alone: `pr240-bugs` 1, 5 and 6, `blitz-1220` 8.
- Not read: Google Analytics and Google Ads conversion settings. The connector is paused by its free plan. Look at these by hand before any paid bidding.

## See it, publish it, undo it
- See: `git diff 1cb8a250...origin/claude/project-thread-gn9hyj` and `git diff 6428b1ca...origin/claude/living-box-preview-1224`.
- What a GO publishes: the bug fixes, the better Ask answers on the live box, the booking count, and the hidden previews. The live page layouts and price spots do not change.
- At a GO: refresh the `?v=` marks so phones load the new files. HQ needs `GHL_PIT` and `GHL_LOCATION_ID` in hosting for the booking tile.
- Undo now: nothing is live. After a merge: `git revert <squash SHA>` in each repo.
