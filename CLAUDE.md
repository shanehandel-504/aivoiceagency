# CLAUDE.md — HARD HOUSE RULES (aivoiceagency.ai + ai100x.ai)

Auto-read at every Claude Code session. Do not delete. **Keep this file under 130 lines.**
Every hard house rule lives here, short. The long detail (design tokens, tables, API notes, dated rulings)
lives word for word in `.claude/rules/factory-line-detail.md`, which loads with this file.
Where the two disagree, this file wins. Memory files are soft context. This file is law.

## 0 · Precedence

1. Shane, in this conversation. 2. This file. 3. `.claude/rules/`. 4. Skills. 5. Default model behavior.

## 1 · Every reply

- First line: `SKILLS: [names loaded]` or `SKILLS: none — [why]`. The Stop hook `.claude/hooks/loadout-guard.py` blocks a reply without it.
- A task that matches the routing table in the detail file: read those `SKILL.md` files before any output.
- **100% Can-Do Positive-Only.** Lead with what we can build, ship and win. No "can't" or STOP sections, no critique of Shane's prompt, no prompt-feedback tail. Guardrails are enforced quietly inside the build.
- Shane does not read long text. Execute in one shot. End with ONE `===== SHANE READBACK — COPY ALL =====` block: plain English, about 60 seconds. Nothing after it.
- Full status, SHAs and rollbacks go to the top of `00-SHARED-NOTES · MAIN + DUET · newest on top` and to Drive `00-AI-DROPS` for the Master Architect.
- Evidence before claims: run `verification-before-completion` before any commit or any "done".

## 2 · The offer and the words (every public surface, word for word)

- **`$497/month + talk time`** · Month to month · Keep your existing phone number · One-time setup scoped on your call · Basic Dashboard "Included free with $497/month + talk time" · Up to 10 specialist AI phone agents on one shared brain · Office & Executive Dashboards "Custom build · scoped on your call" · `$250 Pro AI Setup Consultation`.
- Zero per-minute cent numbers. Talk time is one shared meter, like an electric meter. No free trial, no "100 free minutes", no dollar price on a custom dashboard.
- Front and center: **"100% Done-For-You"** and **"Built on Enterprise-Grade Voice Infrastructure"**.
- Always **"Appointment Setters"**. Never "appointment centers".
- Always **"Live Transfer"**: Level 1 · Instant Live Transfer · Level 2 · Live Transfer With a 10-Second Heads-Up · Level 3 · Smart AI Live Transfer. Never "whisper", a bare "warm transfer" or "handoff".
- Never in our copy: "AI receptionist", "sample call" (say "recorded call"), "speed-to-lead", "simple", "standard jobs", "API", "locked in", "guaranteed". AVA is "AVA" or "it", never "she" or "her".
- **Only say what we can do.** Never print what the product does not do. Every claim stays true: no made-up stats, testimonials, ROI or proof.
- Bio line (AVA + AI100X), word for word: "Built by U.S. Phone-Room Operators — 30 years in business, 25 years running high-volume phone rooms."
- **PRIVACY RULE (Shane, Dec 16 2026, permanent):** ZERO "Shane Handel" personal full name on public pages, schema, or llms files. No `Person` node and no `founder` name field in JSON-LD. `/shane` stays noindex and shows "Shane · Founder" only. Copyright reads "© 2026 AI Voice Agency". Footers say "Serving All 50 U.S. States"; the Wisconsin city links sit in the closed "Regional Service Hubs +" details; LocalBusiness `areaServed` lists United States first.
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

## 5 · Always Push Live (site, page, visual and tool work)

- Gates, all green first: `blackbox_guard` 0/0 · `llms-verify` GREEN · body contrast 5.2:1 or better, measured · Playwright at 390x844 and 1440x900 with 0 console errors and 0 sideways scroll.
- Then squash-merge to `main` and deploy. No draft PR waiting on a second yes.
- Log the squash SHA, the `main` SHA before it and the one-line `git revert <sha>` at the top of 00-SHARED-NOTES and in the Gemini drop.
- Auto-Visual Proof: 390px and 1440px PNGs saved to Drive `AI-VOICE-AGENCY-HQ > 01-WEBSITES-SEO-AEO`.
- New designs stage on a noindex path on our own domain. Never send Shane PR code or a login-gated preview link.
- One push = one complete unit. No more than 5 pushes an hour.

## 6 · Claude-Only Video Law (Shane, Dec 16 2026, permanent)

- Claude owns 100% of video: scripting, motion-UI explainers, social shorts and rendering, on the Dell and on the Left PC over native SSH (`ssh left`).
- ChatGPT and Codex are retired from every video workflow for good. No video ticket goes to them. Old tickets sit in `archived-chatgpt-retired\` (archived, never deleted).
- Tool chain: the Remotion plugin · `C:\AI-HQ\video\ava-orb-studio` · `ava-video-factory` · `ava-short-director` · HyperFrames · the six `higgsfield-*` skills (planning and prompt writing).
- `$0` gate: write `QUOTE.txt` first (tool, credits, dollars). Zero paid credits without Shane's typed OK. Local renders cost `$0`.
- Every cut: on-screen words match the live homepages (section 2) · silent-safe · voiced mix at `-14 LUFS` · metadata stripped · black-box 0/0.
- Public pages carry business setup explainer video only. Never a pretend phone-call skit, a dialer screen or a fake caller.
- Proof cuts go to the noindex `/command-board/#videos` tab. No public post or upload without Shane's typed yes.

## 7 · Hard safety

- Never send, post, spend or delete without Shane's typed yes. Never auto-send an email, text or DM. Never spend above the cap.
- Deal rooms (`/proposal/…`) and the live post-call text pages (`/your-call/`, `/trip/`, `/your-plan/`) change only when Shane's brief names them.
- Phone agents: Claude Code never writes, edits or tests a phone agent or what it says (PROMPT AUTHORITY LOCK). That work belongs to AVA BUILD. Reading and auditing are fine.
- Owner rail: the owner-alert contact is never an upsert target · our own numbers route to the zz-test contact · opaque IDs are re-fetched from the API, never trusted from pasted text.
- Secrets live in the key vault, never in code, commits or node bodies. Never `git add -A`. Never a prospect or client name in a tracked file.
- Automations use `{{booking_link}}`. Site CTAs point to `/book`. One call name everywhere: "AVA Discovery Call".
- Never regex-splice HTML that holds `<script>`. Syntax-check inline scripts.

## 8 · Build laws

- Vanilla HTML/CSS/JS only. No React, no Tailwind, no build system. Edit with `str_replace`, never a full-file rewrite.
- Mobile-first: 390x844 fold check, 48px tap targets, zero sideways scroll, one URL with full phone and desktop parity.
- Live 2027 pages: full-bleed solid bands, 0px blur, one signature palette per site, never crossed (AVA vermilion · AI Chauffeur forged gold · AI100X cobalt). Hex values and contrast floors are in the detail file and project memory.
- Live roots since Dec 15 2026: `/` and `ai100x/` are the done-for-you pages. Root assets mirror the `/preview-simple/` copies: change both together. Root copy changes redo `llms.txt` and `llms-full.txt`.
- Nav, footer and the price strip are stamp-owned (`tools/stamp.py`). Run the stamp tool only when the task names it.
- Grade 5 to 7 reading level. Orphan fixes are CSS only, never `&nbsp;`.
- aichauffeur.ai is its own repo (`shanehandel-504/aichauffeur`) with its own `CLAUDE.md`. Never cross brand tokens or phone numbers.
- Control phrases, design tokens, message format law, phone-platform API notes and every dated ruling: see the detail file.
