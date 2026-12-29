@AGENTS.md
**READ `00-SHANE-LOCKED-OVERRIDES.md` FIRST EVERY RUN.** (Cloud Drive `00-LIVE-BRAIN/`, read through the Drive connector, never a PC copy. Newest word wins; `tools/shane-overrides-guard.mjs` holds the pages to it.)
# CLAUDE.md — HARD HOUSE RULES (aivoiceagency.ai + ai100x.ai)
Auto-read at every Claude Code session. Do not delete. **Keep this file plus `AGENTS.md` under 150 lines.** Synced to **v11.1 (Dec 25 2026)**: Shane's newest word wins.
Every hard house rule lives here, short. The long detail (design tokens, tables, API notes, dated rulings)
lives word for word in `.claude/rules/factory-line-detail.md`, which loads with this file.
Where the two disagree, this file wins. Memory files are soft context. This file is law.

## 0 · Precedence
1. Shane, in this conversation. 2. `00-SHANE-LOCKED-OVERRIDES.md`. 3. This file and `AGENTS.md`. 4. `.claude/rules/`. 5. Skills. 6. Default model behavior.

## 0A · Rooms, Drive spine and memory (v11.1)
- Rooms, computers, claim board and first-turn line: `AGENTS.md`. `AVA MAIN` = business HQ, sites, deal rooms, `/hq/`, automations and video scripts. `Claude Duet` = chief of staff, never edits code or agents.
- Read next: `00-LIVE-BRAIN/00-RULES.md`, `01-TRUE-TODAY.md`, line 2 of `02-MEMO-LOG.md`, `00-START-HERE.md`, the overrides, `00-CLAIM-BOARD.md`, then the top of `00-SHARED-NOTES · MAIN + DUET · newest on top` (+ IN FLIGHT BOARD), `00-LIVE-BRAIN/01-CURRENT-STATE.md`, `00-SHANE-MASTER-BRAIN-BOOK.md`, `00-MASTER-INDEX.md`.
- File only inside the numbered Drive spine `AI-VOICE-AGENCY-HQ/` (`00-LIVE-BRAIN` · `00-CHAT-VAULT` · `00-AI-DROPS` · `01-WEBSITES-SEO-AEO` · `02-VOICE-ENGINEERING` · `03-SALES-CONTRACTS-CONSULTING` · `04-PROFILES-AND-CITATIONS` · `05-VIDEO-AND-SOCIAL-LEFT-PC` · `06-CLIENTS` · `07-FUTURE-OF-AI` · `99-ARCHIVE-AND-FUTURE`). Zero loose Docs. Zero in-app PDFs for listen notes. Replaced brain docs are renamed `(old, replaced <date time>)`, never deleted.
- **CLOUD-ONLY SAVE LAW (Shane, Dec 26 2026, v11.3):** read and write brain files and reports only straight to cloud Google Drive (`00-LIVE-BRAIN/`, `00-AI-DROPS/`) through the signed-in Drive connector. Never write to `G:\My Drive\` or `Desktop\PASTE\` and wait for desktop sync. After every cloud create or edit, reopen the file from cloud Drive in a separate read and check four things: the body is not empty, the folder is right, the byte count or hash matches, the END line is there. Only then say saved. The mobile brain is `00-RULES.md` (line 1 `RULES_DATE`), `01-TRUE-TODAY.md` (changes only when a real fact changes) and `02-MEMO-LOG.md` (line 2 `NEWEST_MEMO`), plus the untouched numbered memos in `00-AI-DROPS/`. Files for Shane's phone go in `00-CLOUD-PASTE/`.

## 1 · Every reply
- First line: `SKILLS: [names loaded]` or `SKILLS: none — [why]`. The Stop hook `.claude/hooks/loadout-guard.py` blocks a reply without it.
- A task that matches the routing table in the detail file: read those `SKILL.md` files before any output.
- **100% Can-Do Positive-Only.** Lead with what we can build, ship and win. No "can't" or STOP sections, no critique of Shane's prompt, no prompt-feedback tail. Guardrails are enforced quietly inside the build.
- Shane listens, he does not read. Execute in one shot. End with ONE `READBACK`: a `text` code block, one spoken paragraph starting `Turn log.`, every number spelled out as words, zero symbols, zero links, 1 to 3 minutes, carrying every decision, rollback, cost and next step. Nothing after it.
- Full status, SHAs and rollbacks go to the top of `00-SHARED-NOTES · MAIN + DUET · newest on top` and to Drive `00-AI-DROPS` for the Master Architect.
- Evidence before claims: run `verification-before-completion` before any commit or any "done".
- **USAGE RULE (Shane, Dec 28 2026, permanent):** Burn available Claude usage allowance at full pace on thorough verification, code polish, and browser checks; never tell Shane to save or ration usage credits.

## 2 · The offer and the words (every public surface, word for word)
- **`$497/month + talk time`** · Month to month · Keep your existing phone number · One-time setup scoped on your call · "System Dashboard included · Custom company & department dashboards available" (Shane, Dec 28 2026: never "free" on a dashboard) · Up to 10 specialist AI phone agents on one shared brain · Custom dashboards are a "Custom build · scoped on your call". **Client-only add-on (Shane, Dec 21 2026):** "Active Voice Client Add-On · $250 Pro AI Setup Consultation. Reserved exclusively for active $497/month + talk time voice clients expanding into full-office AI or custom dashboards." It shows as ONE FAQ answer on `/pricing` and in the llms files. Zero `$250` pitch on any hero, band, `/book` page, footer strip or CTA: `Book Your Discovery Call` is the only public entry door.
- Zero per-minute cent numbers. Talk time is one shared meter, like an electric meter. No free trial, no dollar price on a custom dashboard. **ONE PRICE CARD PER PRICED PAGE (Shane, Dec 25 2026, v11.1):** each priced page shows the price in one card only, marked `data-ava-price-card="1"` (homepage card: `"Put It on Your Phones." (ai100x.ai: "One done-for-you phone room for every location.")`), with the electric-or-water-bill talk time lines inside it; zero `$497`, "Custom build", "scoped on your call" or cold `$250` anywhere else on the page, and never in, on, over or under an Ask box, which gives the price only when asked. `/book`, `/future-of-ai/` and `/voice-live/` hold 0 cards. `/pricing`, cost `/answers/`, legal and after-call pages keep theirs. `tools/shane-overrides-guard.mjs` counts it (`tools/one-price-card.mjs` rewrites a page to it). Price cards change under the standing GO (Shane, Dec 28 2026; `AGENTS.md` section 3).
- **BILLING LAW (Shane, Dec 16–17 2026):** Day-1 Stripe card = One-Time Setup + `$497` Month 1 ONLY. `0` free minutes, `0` prepaid talk-time wallet, `0` deposit. Talk time bills post-paid off the meter. Never print or say a wallet, a deposit or free minutes.
- Front and center: **"100% Done-For-You"** and **"Built on Enterprise-Grade Voice Infrastructure"**.
- Always **"Appointment Setters"**. Never "appointment centers".
- Always **"Live Transfer"**: Level 1 · Instant Live Transfer · Level 2 · Live Transfer With a 10-Second Heads-Up · Level 3 · Smart AI Live Transfer. Never "whisper", "warm transfer", "live handoff" or "handoff".
- Always "AI phone agent" and "Hear what your phone can sound like". Never in our copy: "AI receptionist", "sounds human", "sample" (say "recorded call"), "speed-to-lead", "simple", "standard jobs", "API", "unlimited", "locked in", "guaranteed", retired `25D` solar claims, invented client counts, results or savings. AVA is "AVA" or "it", never "she" or "her".
- **Only say what we can do.** Never print what the product does not do. Every claim stays true: no made-up stats, testimonials, ROI or proof.
- Bio line (AVA + AI100X), word for word: "Built by U.S. Phone-Room Operators — 30 years in business, 25 years running high-volume phone rooms."
- **HOURS RULE (Shane, Dec 16–17 2026):** ZERO visible `1:00 PM – 7:00 PM CT` or `1–7 PM` text on public pages, widgets, calendar descriptions, templates or responder replies. Backend calendar `openHours` stay `1:00–7:00 PM CT` (always send `openHours` in a calendar PUT).
- **PRIVACY RULE (Shane, Dec 16 2026, permanent):** ZERO founder last name on public pages, schema, llms files, deal rooms, outreach templates, public PDFs or videos: `Shane · Founder · <Brand>` only. No `Person` node and no `founder` name field in JSON-LD. `/shane` stays noindex and shows "Shane · Founder" only. Copyright reads "© 2026 AI Voice Agency" (the ai100x.ai homepage: "© 2026 AI100X", Shane, Dec 22 2026). Footers say "Serving All 50 U.S. States"; the Wisconsin city links sit in the closed "Regional Service Hubs +" details; LocalBusiness `areaServed` lists United States first. **Social display names (Shane, Dec 20 2026, 4:18 PM):** the full name is allowed on social profile display names only. It stays 0/0 on websites, JSON-LD, G2, voice prompts and video frames.
- Phone: 414-240-8930 is the only voice number in public copy. Private numbers never enter the repo.

## 3 · 0/0 Black-Box Law
- Answer freely on WHAT our AI phone agents do. Never say HOW we build. Zero internal AI, voice or automation vendor names on any customer surface: pages, llms files, schema, ask boxes, social, video.
- Deny-list: `Gemini`, `Carbon`, `Neon`, `Claude`, `Claude Code`, `Opus`, `Fable`, `Duet`, `ChatGPT`, `Codex`, `Grok`, `Perplexity`, `Retell`, `Tell-1`, `Conductor`, `n8n`, `GoHighLevel`, `HighLevel`, `Doppler`, `Vercel`, `Higgsfield`, `HyperFrames`, `onetake`, `OpenMotion`, `Anthropic`, `OpenAI`, `git worktree`, `system prompt`, `prompt engineering`.
- `python tools/blackbox_guard.py` must print 0/0 before any push.
- Customer-owned tools are named freely: `Google Maps` (with `translate="no"`), Google Calendar, ServiceTitan, Jobber, Housecall Pro.
- Fallback card, word for word: "Our systems run on proprietary enterprise voice infrastructure — tell me about your phone volume or locations and I'll map how it works for your team."
- Internal files (this file, tools, reports) may name our tools. Nothing a customer can read may.

## 4 · Shane's Google-Search 5th-Grade Workflow (customer copy)
"Before writing or updating customer-facing website headings, tabs, or pillar copy, run live Google web searches to check real owner search phrasing, then translate every visible sentence into crisp 5th-grade buyer English averaging under 9 words per sentence — zero 'API', zero 'speed-to-lead', zero 'simple/standard jobs'."

1. Search the phrases real owners type. Save the queries and the words they use.
2. Write each visible line in those words. One idea a sentence.
3. Count it: average under 9 words a sentence, grade 5 reading level.
4. Rich SEO and AEO phrases go in `<title>`, meta, JSON-LD and the llms files, never in visible copy.
5. `llms.txt` lines that quote a page match it word for word (`node scripts/llms-verify.mjs --local`).

## 5 · Standing-GO deploy gate (site, page, visual and tool work)
- Gates, all green first: `blackbox_guard` 0/0 · `shane-overrides-guard` PASS · `llms-verify` GREEN · body contrast 5.2:1 or better, measured · Playwright at 390x844 and 1440x900 with 0 console errors and 0 sideways scroll.
- Then a branch and a PR. Either account squash-merges to `main` under Shane's standing GO of Dec 28 2026 (`AGENTS.md` section 3): every check passes, the undo is saved and the claim board is clear.
- Cloud Routines do not run these on their own. Each routine's prompt must name `node tools/shane-overrides-guard.mjs`, `python scripts/seo_full_audit.py --gate` and `node scripts/llms-verify.mjs --live`.
- After a merge, log the squash SHA, the `main` SHA before it and the one-line `git revert <sha>` at the top of 00-SHARED-NOTES and in the Gemini drop.
- **AUTO-DEMO CONTACT-SHEET ATLAS FOR GEMINI (Shane, Dec 17 2026; replaces Auto-Visual Proof):** after every visual, homepage, SMS-page or `/for/` build, run a headless Playwright click-through and stitch two labeled contact sheets, `<date> – CONTACT-SHEET-390-MOBILE.png` and `<date> – CONTACT-SHEET-1440-DESKTOP.png` (3x3 or 2x4 grid, dark title bar per tile: the 3 roots with laser-glaze buttons, `/your-call/` continuity card, `/for/roger/`, `/for/kewaskum-vet/`, `/for/pinnacle/`, `/preview-casting/` top pick bar). Save both to Drive `AI-VOICE-AGENCY-HQ > 01-WEBSITES-SEO-AEO`.
- A design Shane wants to see first goes on a noindex path on our own domain. Never send Shane PR code or a login-gated preview link.
- One push = one complete unit. No more than 5 pushes an hour.

## 6 · Zero-Claude-Code Video Rendering Law (Shane, Dec 18 2026, v7.1, permanent)
- Claude renders zero video frames. Claude scripts, word-checks, writes `QUOTE.txt`, runs the `-14 LUFS` + metadata-strip + black-box 0/0 gates and stages GHL Social Planner Drafts.
- **"MANDATORY MONDAY DEC 21 VIDEO REDO LAW (SHANE'S HARD OWNER ORDER): Tonight's videos look bad because FFmpeg composited 85% flat static summary cards with a tiny 15% bottom-left presenter box covered by TikTok/Reels UI overlays. BANNED PERMANENTLY: Zero Claude Code video generation, zero FFmpeg flat text-card slideshows, zero Nano Banana static red/dark text slides, and zero tiny 15% corner-PiP boxes. TOMORROW'S FULL VIDEO REDO MUST USE ONLY SHANE'S PAID ~$300/MO FULL STUDIO STACK: Higgsfield AI Full Studio & Ad Maker (Cinema Studio 3.0, Marketing/Ads Studio, Kling, Seedance full-frame real scenes & actors) + ElevenLabs Full Studio (ElevenCreative Studio, Voice Changer/Design, SFX, Lip-Sync) + Blender & RunPod (true 3D/GPU rendering)."** (Shane, Dec 20 2026, 11:22 PM CT. Newest word: where an older video line names other tools, this one wins. Tonight's posted, scheduled and website videos stay up until the redo replaces them.) Older line, history: Rendering runs only in Google Flow (Nano Banana 3 start frames → Omni Flash 1.2 or Veo 3.1 clips, 8–15 s, 1080p), Higgsfield (Kling 3.0 / 4.0), HeyGen Studio Avatar IV and ElevenLabs (voice).
- Local render folders (Remotion, HyperFrames, `C:\AI-HQ\video\ava-orb-studio`, `ava-video-factory`, avatar-booking-studio) stay archived: kept, never deleted, never used for new cuts. ChatGPT and Codex stay retired from video (`archived-chatgpt-retired\`).
- `$0` gate: `QUOTE.txt` first (tool, credits, dollars). Zero paid credits without Shane's typed OK.
- Every cut: on-screen words match the live homepages (section 2) · silent-safe · one center-safe caption track · `-14 LUFS` · metadata stripped · black-box 0/0.
- Public pages carry business setup explainer video only. Never a pretend phone-call skit, a dialer screen or a fake caller.
- Proof cuts go to the noindex `/command-board/#videos` tab (feeds `/hq/`) and to the CRM Social Planner as `Draft` only. No public post or upload without Shane's typed yes.

## 7 · Hard safety
- Never send, post, spend or delete without Shane's typed yes. Never auto-send an email, text or DM. Never spend above the cap.
- Deal rooms (`/proposal/…`) and the live post-call text pages (`/your-call/`, `/trip/`, `/your-plan/`) change only when Shane's brief names them.
- Phone agents: Claude Code never writes, edits or tests a phone agent or what it says (PROMPT AUTHORITY LOCK). That work belongs to AVA BUILD. Reading and auditing are fine.
- Inbound responder `WF-AVA-LIVE-LLM-RESPONDER`: `STAGE_MODE=true` (Stage-A drafts to contact notes `[STAGED AI REPLY]` + `/hq/`) until Shane types the Stage-B go. Deterministic STOP, black-box 0/0, `$497`/`$250`-only price lock, Smart Shane Escalation (`needs-shane-now` + `ai_paused_24h`).
- Owner rail: the owner-alert contact is never an upsert target · our own numbers route to the zz-test contact · opaque IDs are re-fetched from the API, never trusted from pasted text.
- Secrets live in the key vault, never in code, commits or node bodies. Never `git add -A`. Never a prospect or client name in a tracked file.
- Automations use `{{booking_link}}`. Site CTAs point to `/book`. One call name everywhere: "AVA Discovery Call".
- Never regex-splice HTML that holds `<script>`. Syntax-check inline scripts.
- **HOLD LIST (Shane, Dec 18 2026, v7.1, permanent):** personal and friend contacts, motorcycle dealerships and car dealerships are excluded from every outreach list, example and target file. Never print an excluded name anywhere.
- **AD-TEXT DIGITS (Shane, Dec 18 2026, v7.1):** zero phone digits in ad headlines, descriptions or captions. Digits live only in the Google call asset.

## 7A · v8.3 operating rules (Shane, Dec 20 2026)
- **Hard rules live in `CLAUDE.md` and the `AGENTS.md` it imports.** Since Claude Code 2.1.348, `MEMORY.md` is context, not strict instructions. When both repos (`aivoiceagency` + `aichauffeur`) change together, review with the multi-repo `/diff` tabs and `/code-review --stack`.
- **Browser sign-ins (Dec 18 2026):** Shane saves passkey-locked Saved Logins in Claude's cloud browser (beta; web, Mac, iOS) for non-financial portals only: Upwork (clears the 7 AM Buyer Radar `403` page checks), Bing Places, AlternativeTo, SaaSHub, G2, Capterra. Keep "approve each sign-in" on, never "Always allow". PINs and keys go in by the Secure Form or the Doppler CLI, never in chat text.
- **Files and plugins (Dec 18 2026):** move Drive and PASTE screenshots, posters and Markdown with native Connector File Transfer. At `claude.ai/plugins` keep the legacy `retell-voice-engineer` and `voice-tuning-conductor` OFF. Claude Motion is Team and Enterprise only, and stays skipped under the video law.
- **Social reels (v9.0 Pure Booking, Shane Dec 19 2026, newest word):** short reels show pure two-way Ring-1 booking proof, about 16-24 s, 9:16. Zero price pitches, zero narrator lines, zero phone digits. `C1-C3` are permanently HELD.
- **TWO-COMPUTER LOAD-SPLIT LAW (RIGHT PC DELL + LEFT PC SSH) (Shane, Dec 20 2026):** **Right PC (Dell):** coordinator, git push, `n8n` / API checks, and signed-in Chrome OAuth tabs (GoHighLevel, Retell Conductor). Before browser tasks, reap only orphaned `--headless` Chromium processes (parent gone). Never touch Shane's visible Chrome, `claude.exe` or a live session's workers. **Left PC (`ssh left` / Left Claude Desktop):** mandatory offload engine whenever the Dell's free RAM is under 4.0 GB, and default runner for multi-page Playwright `360/390/1440` sweeps, real-browser `sameAs`/SERP checks, `PASTE\to-left\*` jobs and `FFmpeg 9.1` mastering. Workspace: `C:\AI-HQ\left-runner\`. Check Left's free RAM and tools first: on Dec 20 2026 it had no Node, Python or Playwright, and headless Chrome worked over ssh.

## 8 · Build laws
- Vanilla HTML/CSS/JS only. No React, no Tailwind, no build system. Edit with `str_replace`, never a full-file rewrite.
- Mobile-first: 390x844 fold check, 48px tap targets, zero sideways scroll, one URL with full phone and desktop parity.
- Live 2027 pages: full-bleed solid bands, 0px blur, one signature palette per site, never crossed (AVA vermilion · AI Chauffeur forged gold · AI100X cobalt). **Homepages (Shane, Dec 21 2026, BOX-008 `swap root`, newest word):** zero maps, hard `2px` outline borders, full-bleed color cuts between bands, text-message bubbles with `+` pill drawers, fewer than 60 visible words per band, one thin border sheen on the hero capsule and its button, nothing else loops. The BOX-001 aurora look stays on the pages that still load it. Hex values and contrast floors are in the detail file and project memory.
- Live roots since Dec 15 2026: `/` and `ai100x/` are the done-for-you pages. Since the Dec 21 2026 root swap the three homepages share `clean-2027.css/js` (three copies: `assets/`, `ai100x/assets/`, aichauffeur `assets/`: change all three together) and mirror `/preview-clean/`: edit the preview first, then mirror. The BOX-001 roots are kept at `legacy/index-box001-2026-12-21.html`; `/preview-simple/` keeps the Dec 20 look. Root copy changes redo `llms.txt` and `llms-full.txt`.
- Nav, footer and the price strip are stamp-owned (`tools/stamp.py`). Run the stamp tool only when the task names it. **One brand per footer (Shane, Dec 22 2026, BOX-021):** no cross-brand cards, no "I run…" row, at most one plain "Platform family" line at the very bottom.
- Grade 5 to 7 reading level. Orphan fixes are CSS only, never `&nbsp;`.
- aichauffeur.ai is its own repo (`shanehandel-504/aichauffeur`) with its own `CLAUDE.md`. Never cross brand tokens or phone numbers.
- Control phrases, design tokens, message format law, phone-platform API notes and every dated ruling: see the detail file.
