# THE FACTORY LINE — DETAIL (moved out of CLAUDE.md on Dec 16 2026)

Loaded at every Claude Code session from `.claude/rules/`, next to the short `CLAUDE.md` at the repo root.
This is the full text of the old CLAUDE.md, word for word below this note. It is the design brain and the
record of dated rulings. **Where it disagrees with the short `CLAUDE.md`, the short file wins** (it is newer).
A reference to "CLAUDE.md § N" in a tool, hook or report means the section of that number in this file.

**v7.0 SYNC (Dec 17 2026).** The short `CLAUDE.md` now carries v7.0: the 3-notebook Gemini rooms and `<20%` Context-Chop Law,
the numbered Drive spine mirrored to `OneDrive\Desktop\PASTE\`, the BILLING LAW (Day-1 Stripe = One-Time Setup + `$497` Month 1 only;
`0` free minutes, `0` prepaid wallet, talk time post-paid off the meter), the HOURS RULE (no visible `1:00 PM – 7:00 PM CT` / `1–7 PM`
text anywhere public; backend `openHours` stay), the PRIVACY RULE (no founder last name anywhere public), the words law
("Live Transfer" Levels 1–3, "AI phone agent", "Appointment Setters", "Hear what your phone can sound like"), and the Claude-Only +
Avatar Video Studio Law. Below, read these old lines as history, not law: any "Live Handoff" wording (replaced by Live Transfer on
Dec 11), "No setup fee is shown" (now "One-time setup scoped on your call"), "sample call" wording (say "recorded call"), the
`===== SHANE READBACK =====` block format (now a `READBACK` text block starting `Turn log.`), and any wallet, deposit or free-minute idea.

**v7.1 SYNC (Dec 18 2026).** The short `CLAUDE.md` now carries v7.1: section 6 is the Zero-Claude-Code Video Rendering Law (Claude renders zero frames; renders run in Google Flow, Higgsfield, HeyGen Studio Avatar IV and ElevenLabs), plus the permanent HOLD LIST and the AD-TEXT DIGITS rule in section 7. Read every older line below that has Claude, Remotion, HyperFrames or `ava-orb-studio` rendering video as history, not law.

**v8.4 SYNC (Dec 21 2026, BOX-001).** Shane's Dec 21 GO BUILD is newer than the square-corner, no-pill and no-gradient lines below (section 2 tokens, section 3 constraints, the Dec 12 evening band rules) and wins on the three homepages and the post-call pages: soft pills, tonal 1px cards, text-message bubbles, `+` pill drawers and one focal aurora light per screen. The client-only `$250` rule also replaces every older line that lists the `$250 Pro AI Setup Consultation` as a front-door offer. Full detail: the `BOX-001 KIT` section at the end of this file. GO BUILD also counted as the homepage un-freeze.

**v11.1 SYNC (Dec 25 2026).** Shane un-froze every page. Read § POLISH FREEZE, § HOMEPAGE FREEZE LAW and every other page-freeze line below as history, not law. The live rule is `AGENTS.md` section 3.

**STANDING GO SYNC (Dec 28 2026).** Shane: "both accounts may merge website changes when every check passes, an undo is saved and the claim board is clear", and "the standing GO covers price cards too". Read every line below that makes a website merge wait for his typed `GO`, for `swap root` or for one account as history, not law. The live rule is `AGENTS.md` section 3. Sends, spending, deletes, phone agents and new schedules still wait for his typed word.

**v11.3 SYNC (Dec 26 2026).** Shane's cloud-only order. Read every line below that has a brain file or report mirrored to `PASTE` or saved through a `G:` drive folder as history, not law. The live rule is the Cloud-Only Save Law in the short `CLAUDE.md`, section 0A: save straight to cloud Drive through the connector, reopen it from the cloud, then say saved.

---

## § SKILL ROUTER (ratified 2026-08-06, RUN S1)

Skills stopped being suggestions. This section is the routing law; § 0 PRECEDENCE still
ranks it — Shane's direct instruction beats it, and the rest of this file beats any skill
it loads. Human-readable map of what's installed: `.claude/skills/SKILLS-INDEX.md`.

**LAW — invocation is mandatory, not inferred.** If a task matches a row in the routing
table, READ those `SKILL.md` files BEFORE producing any output. Not "consider." Not "if it
seems relevant." Read them. If a listed file is missing, print
`RUN INCOMPLETE — missing skill: [name]` and continue with what exists.

**LAW — declare the loadout.** The FIRST LINE of every response states it:
`SKILLS: [names loaded]`. No exceptions. When a turn genuinely loads nothing, the line
reads `SKILLS: none — [why]`. A silent turn is a routing failure.

**MACHINE-ENFORCED since RUN S2.** This is no longer discipline. `.claude/settings.json`
runs a `Stop` hook — `.claude/hooks/loadout-guard.py` — that reads the turn's own
transcript and **blocks the reply** if its first surfaced line does not open with
`SKILLS:`. Thinking does not count; only text the user can see. The guard fails **open**
on any unexpected condition (unreadable transcript, no assistant text, `stop_hook_active`)
because a guard that halts the session over its own bug is worse than no guard. Audit
trail: `.claude/hooks/loadout-guard.log` (gitignored, last 200 lines).

**Name collision — be specific.** Two different skills answer to `circulant-design`: the
local house one in `.claude/skills/`, and a plugin-provided `anthropic-skills:circulant-design`
that claims all three brands. They are not the same file and do not say the same thing. When
routing, name the scoped one you mean; for chauffeur work the correct skill is
`chauffeur-design`, not either `circulant-design`.

### ROUTING TABLE

| Task | Load — in this order | Notes |
|---|---|---|
| Any page, HTML, CSS, component, re-skin, visual change **on the AVA parent** (aivoiceagency.ai) | `frontend-design` + `ui-ux-pro-max` + `taste` + `circulant-landing` | Then run § 1 ENGINE PIPELINE steps 3→5. |
| Any **AI Chauffeur** surface (aichauffeur.ai) | **Not this repo.** Since Oct 22 2026 aichauffeur.ai lives in `shanehandel-504/aichauffeur` (C:\Users\offic\Desktop\aichauffeur), with its own CLAUDE.md, tools and gates. Start that session there. | |
| Any new build, feature, or ambiguous request | `grilling` **FIRST** — cross-examine until intent is unambiguous — then the Superpowers set: `brainstorming` → `writing-plans` → `subagent-driven-development` / `dispatching-parallel-agents` | No code before shared understanding. |
| Social post, caption, reel, thumbnail, ad creative | `social-post` (+ `ava-factory` when the reel is actually being rendered) | |
| Search or AI-answer work: page audit, depth, titles, FAQ, schema, internal links, llms files | `principal-seo-aeo-audit` | Added Dec 22 2026 (Shane's overnight brief). Start with `python3 scripts/seo_full_audit.py`. |
| Before ANY commit | `verification-before-completion` + the self-review loop below | Non-negotiable. |
| Voice agent / Retell prompt work | **STOP.** See PROMPT AUTHORITY LOCK below. | Claude Code does not author agent dialogue. |

- PASTE files for Claude Code live at C:\Users\offic\Desktop\PASTE\ on the Dell. A claude.ai project doc path is never readable here; ask for the file.

### TWO NAMES THAT DO NOT RESOLVE — read this before routing

Both were verified against the filesystem on 2026-08-06. Routing to the wrong one is a
silent no-op — the skill simply never loads and the run proceeds unguarded.

- **There is no `superpowers` skill.** It was vendored as **14 flat skills** (Claude Code
  only discovers skills one level under `.claude/skills/`). "Load superpowers" means load
  the named ones: `brainstorming` · `writing-plans` · `executing-plans` ·
  `subagent-driven-development` · `dispatching-parallel-agents` · `using-git-worktrees` ·
  `test-driven-development` · `systematic-debugging` · `verification-before-completion` ·
  `requesting-code-review` · `receiving-code-review` · `finishing-a-development-branch` ·
  `writing-skills` · `using-superpowers`.
- **`grill-me` cannot be model-invoked.** Its front-matter carries
  `disable-model-invocation: true`, so it is a stub *Shane types* (`/grill-me`) and it is
  absent from the model's own skill list. The model routes to **`grilling`** — same
  interrogation, the door that opens. § 1 ENGINE PIPELINE row 1 lists both; the
  model-side name is `grilling`.

### SELF-REVIEW LOOP — before any commit

Render, do not reason about it. Evidence before assertions.

1. Render at **390×844 AND desktop**. Actually rendered, actually looked at.
2. Verify the fold — what is above it, and does it state the page's one job.
3. Verify contrast **≥4.5:1** on body text. Measured, not eyeballed.
4. Verify spacing rhythm against § 3 (and § 4's 64px homepage override).
5. Verify **no cancelled/overridden CSS selectors**, no console errors, no horizontal
   overflow at 390px.
6. Fix every defect found. **Then** commit.

### PROMPT AUTHORITY LOCK

Voice-agent dialogue — Retell prompts, AVA's spoken lines, greetings, objection handling,
call scripts — is **not Claude Code's to author.** On any such request: stop, say so, and
hand it back. Reading, auditing, diffing, version-checking, and reporting on an existing
prompt are all fine. Writing or rewriting what AVA *says* is not.

---

## § 0 · PRECEDENCE

1. **Shane, in this conversation.** A direct instruction beats every line below.
2. **This file.** CIRCULANT wins every conflict — with skills, with harvested rulebooks, with your own taste.
3. **Skills** (`.claude/skills/`) — how to work. See § SKILL STACK.
4. **Default model behavior** — last.

Freeze beats everything except an explicit un-freeze from Shane (§ POLISH FREEZE).

---

## § 1 · ENGINE PIPELINE

Strict order. Every build task. No skipping, no reordering, no "this one is simple."

| # | Stage | Skill | Gate — do not advance until |
|---|---|---|---|
| 1 | **Grill** | `grilling` *(`/grill-me` is a human-typed stub — `disable-model-invocation: true`, not model-loadable)* | Intent is unambiguous. Cross-examine objectives one question at a time, each with your recommended answer. Look up *facts* yourself (filesystem, git, live site); put *decisions* to Shane. **No code before shared understanding.** |
| 2 | **Map** | superpowers stack — **see § SKILL ROUTER for the 14 explicit names** (entry path: `brainstorming` → `writing-plans` → `subagent-driven-development` / `dispatching-parallel-agents`) | An execution map exists: task split, subagent boundaries, and a test plan with named verification commands. |
| 3 | **Reason** | `ui-ux-pro-max` | Layout + typography reasoning done — spacing scale, grid, fold order, hierarchy, touch targets, motion timing. **PHYSICALLY BOUND to § 2**: its palette, font, radius, and stack output is DISCARDED on sight. |
| 4 | **Strip** | `taste` + `frontend-design` | AI-slop defaults removed: generic gradients, badge rows, template card grids, stock-illustration energy, centered-hero-over-mesh, numbered 01/02/03 markers that encode nothing. |
| 5 | **Self-review** | `verification-before-completion` | Rendered at **390×844 AND desktop**. Checked: fold, contrast, spacing, broken tags, console errors, horizontal overflow. Defects fixed. **Then** commit. |

**One pass, zero manual polish rounds.** Step 5 is not optional and is not "I looked at the code."
It means the page was actually rendered and actually inspected. Evidence before assertions.

---

## § 2 · CIRCULANT TOKENS

The canonical palette for every **new** surface. Verified AA — measured, not assumed.

### Dark (default)

| Role | Hex | On void | On panel |
|---|---|---|---|
| Background (void) | `#0A0A0F` | — | — |
| Panels | `#12121A` | — | — |
| Line / hairline | `#23232E` | border only | border only |
| Text | `#EEF0F4` | 17.31:1 ✓ | 16.33:1 ✓ |
| Muted | `#7E8299` | 5.21:1 ✓ | 4.92:1 ✓ |
| Accent | `#00D4FF` | 11.16:1 ✓ | 10.52:1 ✓ |

### Semantic — meaning, never decoration

| Role | Hex | Means | Contrast |
|---|---|---|---|
| Booked-Green | `#2EE6A8` | live · success · captured · on-call | 12.23:1 ✓ |
| Amber | `#FFB020` | warning · mixed · partial | 10.80:1 ✓ |
| Miss-Red | `#FF3B4E` | missed · at-risk · lost | 5.63:1 ✓ |
| Neutral | `#8A93A6` | inactive · not-yet · n/a | 6.40:1 ✓ |

A semantic color may only appear when its meaning is literally true on screen. Green is never
"a nice green." Red is never "an attention color."

### Light mode

| Role | Hex | Contrast on Paper |
|---|---|---|
| Paper | `#F7F8FA` | — |
| Ink | `#14161C` | 17.02:1 ✓ |
| Deep Cyan | `#0090C8` | **3.39:1 — LARGE-TEXT / UI-COMPONENT ONLY** |

**Deep Cyan is not a body-copy color.** ≥24px, or ≥18.66px bold, or a non-text UI element
(border, icon, control). For body-weight links on Paper, use Ink with an underline.

### Type

**Space Grotesk only.** No second family, no display pairing, no serif accent. Weights 300 / 400 / 600 / 700.

### `line` token note

`#23232E` is carried forward from the live system and is **required**, not optional: § 3 bans
shadows and elevation, so a hairline rule is the only device left that separates a panel from the
void (panel-on-void is 1.06:1 — invisible without it).

### Legacy ledger — what's already live

55+ stamped pages ship the pre-X values and are under § POLISH FREEZE. **Do not mass-recolor.**

| Legacy | CIRCULANT-X | Rule |
|---|---|---|
| panel `#10131A` | `#12121A` | New surfaces use X. Existing pages keep legacy until that page is rebuilt. |
| dim `#9AA1AD` | muted `#7E8299` | ″ |
| `--live #00E676` | Booked-Green `#2EE6A8` | ″ |
| gold `#FFB800` = money | **BANNED** (§ 3) | Never in a new build. Remove existing instances only when that page is already being touched — never as a sweep. |
| violet `#8B5CF6` = badge | **BANNED** (§ 3) | ″ |

The old **ACCENT LAW** (cyan=brand · green=live · gold=money · violet=badge) is **SUPERSEDED** by
this section for new work, and remains an accurate description of what is currently on the wire.

---

## § 3 · DESIGN CONSTRAINTS

- **Flat UI.** No shadows, no elevation ladders, no glassmorphism, no skeuomorphic depth. (Existing nav glass is grandfathered — nav only.)
- **Sharp 90° corners.** `border-radius: 0`.
- **Vast negative space.** Section rhythm ≥96px desktop / ≥48px mobile. Whitespace is the layout, not the leftover.
- **60-30-10 balance.** 60% void, 30% panel/structure, 10% accent. Accent is a seasoning.
- **AA contrast 4.5:1** on all body text. Verified, not eyeballed.
- **Max 2 accents per section.** (Tighter than the old 3-per-screen rule.)

**BANNED, no exceptions:**
multi-hue gradients · badges / pills-as-ornament · rounded template cards · floating decorative orbs ·
the color gold on AVA surfaces · emoji used as icons · placeholder-only form labels · removed focus rings.

---

## § 4 · HARD LAWS

- **Vanilla HTML/CSS/JS only.** No React, Tailwind, npm, Framer, build systems. THREE.js r128 via CDN only — do not upgrade.
- **Mobile-first.** Every build gets a **390×844** fold check before it is called done.
- **AVA is never "she" or "her."** Always "AVA," by name.
- **"locked" / "locked in" is banned** in our own copy — use "set" or "decided." (Natural booking language is fine *inside* clearly-labeled sample call dialogue.)
- **No fabricated stats, testimonials, metrics, ROI, or proof.** Ever. If it isn't sourced or recorded, it doesn't ship. Sourced set in use: AgentZap 47% / 73%-higher · ServiceTitan 10–14.1% · ~50→~3 shops 2PM-vs-2AM.
- **Pricing surfaces anchor on $497.** Never "100 free minutes." Never a free-trial claim.
- **Grade 5–7 readability** on all public copy. Zero jargon. A plumber reads it at 2AM on a cracked phone screen.
- **Orphan fixes are CSS line-breaking only — never `&nbsp;`.** Use `text-wrap:balance`/`pretty`, a `max-width` in `ch`/`em`, or an explicit `<br>` at a chosen breakpoint. A hard space is invisible in the source, survives copy-paste into a CRM, and welds two words together at every viewport to fix one.
- **Homepage component height law: ≤680px is the HARD CEILING.** The four mode numbers are *targets*, not the law — a mode may land under its target, but nothing may exceed 680. Measure the rendered component, do not compute it from the CSS.
- **Homepage desktop section rhythm = 64px** (ratified 2026-07-25). This is the homepage's own ratified value and it *overrides* the ≥96px general section rhythm in § 3 for that page only. Every other surface stays on 96px desktop / 48px mobile.

---

## § 4A · ONLY SAY WHAT WE CAN DO (Shane, Dec 13 2026, permanent house law)

Never print what our product does NOT do on any public page of aivoiceagency.ai, aichauffeur.ai or ai100x.ai (visible copy, JSON-LD, meta, `/llms.txt`, `/llms-full.txt`, Ask-box answers). No "Zero active dispatching", "Reservations, FAQs & Missed-Call Backup Only", "It does not dispatch", "no dispatch automation", "doesn't take an actual run", "Demo dashboard with a demo company", "demo mode" or "will connect when live". Say the capability instead (for example "Need a mid-trip change or dispatcher? Instant Live Transfer With a 10-Second Heads-Up to your team."). Every claim must still be true: never claim a capability the product does not have.

## § 5 · PROTECTED ANCHORS

Verbatim. Never touch without a CEO order. **Re-verified against production 2026-07-29
(RUN 9.5)** — every row below was confirmed by fetching the live page, not by reading the repo.

| # | Anchor | Where it lives — verified on prod |
|---|---|---|
| A1 | `3AM. GOOGLE WAS LISTENING.` | **OFF THE HOMEPAGE since Oct 1 2026** (CEO order, Sep 30 ruling: nobody outside the trade reads it). Still LIVE as the `/lsa` `<title>` + OG/meta and in the footer "Insights" links. Do not put it back on the homepage. **Dec 22 2026 (Shane, BOX-027 Appendix A titles):** off the `/lsa` title and share cards too; the owner-worded title replaces it. |
| A2 | `Every missed call hands the job to the next name on the map →` | **OFF THE HOMEPAGE since Oct 1 2026** (left with A1). Not live on any page; held in reserve. |
| A3 | `One call. Sixteen agents.` | **LIVE — `/backstage`, `/watch`, `/staging/xray`** (`.bs-theater-sub`). **Not on the homepage** — the 16-agent theater moved off it in RUN 4. Any claim that A3 sits in `index.html` is stale. **RETIRED Dec 22 2026 (Shane, 2:34 AM CT brief: `0` "Sixteen agents"):** off `/backstage` and `/watch`; do not put it back. |
| A4 | `AVA answers calls and books jobs.` | **LIVE — homepage metadata only**: `meta[name=description]`, `og:title`, `twitter:title` (`index.html:7,15,21`). It is **not** the homepage `<title>` (that reads "AI Receptionist That Books Appointments 24/7 \| AI Voice Agency") and **not** the H1. The `<h1>` form survives only at `/staging/xray.html:116`. |

**Homepage hero, verified Oct 1 2026:** `<h1>` = `AVA answers your phone. Every call. Books the job.` ·
sub = `Play a sample call. The job ticket fills in while AVA is still on the phone.` The page is a
conversion page built around five recorded sample calls (`css/calls.css`, `js/calls.js`,
`/audio/samples/v3/`; v2 kept, additive law) — limousine, plumbing, heating, dental, live transfer. The pre-change homepage is kept at `legacy/index-3am-2026-10-01.html`.
**Dec 11 2026 swap root (Shane's typed go):** `/` is now the 2027 homepage (white and black bands, Geist, own header, the shared stamped footer). It was promoted from `/preview-2027/`, which stays as a noindex copy. The Oct 1 calls homepage is kept at `legacy/index-calls-2026-12-11.html` (noindex). `tools/stamp.py` treats `index.html` as kind `home2027`: footer and cache token only.
Anchor drift is a real failure mode: this table was wrong for a week before RUN 9.5.
**Re-verify against prod before citing a row, and stamp the date when you do.**

---

## § 6 · COPY SOURCE

**Google Wording Canon v2.0** — Notion "GOOGLE PROTECTION MASTER" — is the sole copy authority.

- **"Google says" = verbatim quotes only.** If it is not a direct quote from Google's own documentation, it is not "Google says." Paraphrase is attribution fraud.
- **Behavior-chain claims on broad surfaces.** Describe the mechanism (missed call → engagement signal → ranking pressure), never a promised outcome.
- Never claim a ranking result, a placement, or an algorithmic guarantee.

---

## § 7 · TOKENIZATION LAW

- All GHL / n8n message templates use `{{booking_link}}`. **Never hardcode a calendar or domain URL in an automation.**
- Site CTAs point to `/book`.
- One swap at the token, not 40 edits across workflows.

---

## § 9 · OWNER RAIL LAW (ratified 2026-07-26, RUN 6.5)

- **Owner-alert contacts are never upsert targets.** The GHL row the system alerts
  Shane on is dedicated, tagged `zz-internal` / `owner-alerts` / `do-not-drip`, and no
  code path may upsert into it. **Every GHL-touching run asserts this before it finishes.**
  RUN 6 found the alert target and a demo-lead row were the *same record*: a lead could
  redirect the owner's alerts, and lead-facing copy was reaching the owner.
- **Before any upsert, our own numbers route to the zz-test contact.** `OUR_NUMBERS`
  covers every Retell line, the published SMS line, and both owner cells. A call from
  one of them never creates or mutates a real lead.
- **Opaque IDs are re-fetched from the API, never trusted from pasted text.** This
  includes contact ids, calendar ids, agent ids, and workflow ids. A brief that quotes an
  id is a hint, not a source. RUN 6 caught `aCIv7rUnCGrysobt6MIg` vs `…Mlg`; RUN 6.5
  caught a brief that named the wrong phone on the right contact. **Verify the value,
  not just the id.**
- **Sensitive automation values live in n8n Variables, never in the repo and never in a
  node body.** Keys in use: `OWNER_ALERT_CONTACT_ID` · `ZZ_TEST_CONTACT_ID` ·
  `OWNER_SMS_FROM` · `OWNER_ALERT_EMAIL` · `OUR_NUMBERS`. Tools name the KEY only.
- **Every active n8n workflow carries an error workflow.** `OPS — Error Sentry`
  (`SlnAeMrVRORsF0w7`) is attached to all of them and **must stay ACTIVE** — an inactive
  error workflow is silently never invoked, which is the exact failure mode it exists to
  prevent. Alerts dedupe to one per workflow per 6h.
- **Amendment 2026-10-29 (NIGHT RUN B, Shane's ruling): the owner record.** GHL keys
  contacts by phone, so a second record holding the owner's cell would collide. The one
  GHL record that holds the owner's cell **is** the owner record, and
  `OWNER_ALERT_CONTACT_ID` points at it. It carries only `owner-alert` / `zz-internal` /
  `do-not-drip` (the live tag is `owner-alert`, singular) and the note
  "OWNER — not a lead". DND is on for every channel except SMS: GHL has no marketing-only
  DND, and SMS DND would silence the alerts. It is enrolled in no GHL workflow or campaign,
  no drip, booking or reminder workflow may fire on it, and it is never an upsert target.
  Call alerts reach it through `OWNER-ALERT v1` (`zv4tViyB5EVW8Uhy`). Two more variable keys
  are in use: `OWNER_ALERT_URL` · `OWNER_TEST_NUMBERS`.

---

## § 8 · BRAND B — AI CHAUFFEUR

**Moved Oct 22 2026: aichauffeur.ai is its own repo, `shanehandel-504/aichauffeur`; its law lives in that repo's `DESIGN-SYSTEM.md`** — Signal v1.6 and its § 12 rulings (Sep 13 2026: AI Chauffeur is the agent's only name on that host, green marks its money buttons, the demo is the button at /try). Where this section disagrees, that file wins.

**Direction for future builds** (not yet on the wire):
leather-black base · crisp white lettering · deep muted amber indicators · a 3D bow-tie mark that
doubles as an acoustic waveform · dark luxury minimalist.

**Currently live** at aichauffeur.ai (do not recolor without an explicit brand run):
bg `#06080F` · text `#EEF2FA` · Electric Blue `#3B82F6` / bright `#60A5FA` · Instrument Serif (display,
italic for emphasis) · Inter (body) · JetBrains Mono. KILLED: brown, gold, lime, matrix green, pure white text.

AVA parent (cyan) and AI Chauffeur (blue) are separate brands. Never cross tokens.

---

## § SKILL STACK

Installed in `.claude/skills/` — vendored, not plugin-linked, so the brain survives a fresh clone.
Provenance, licenses, and local modifications: `.claude/skills/VENDOR.md`.
Plain-English map of all 24: `.claude/skills/SKILLS-INDEX.md`. **Firing is governed by
§ SKILL ROUTER** — this table describes the stack, the router commands it.

| Skill | Fires at | Note |
|---|---|---|
| `grill-me` · `grilling` | Pipeline 1 | `grill-me` is a stub; it runs `grilling`. |
| `brainstorming` · `writing-plans` · `executing-plans` · `subagent-driven-development` · `dispatching-parallel-agents` · `verification-before-completion` · `systematic-debugging` · `test-driven-development` · `requesting-code-review` · `receiving-code-review` · `using-git-worktrees` · `finishing-a-development-branch` · `writing-skills` · `using-superpowers` | Pipeline 2 + 5 | Superpowers, 14 skills. |
| `ui-ux-pro-max` | Pipeline 3 | Bound to § 2. Search: `python .claude/skills/ui-ux-pro-max/scripts/search.py "<query>" --domain <domain>` |
| `taste` · `frontend-design` | Pipeline 4 | Both bound to § 2. |
| `circulant-landing` | Building a landing page | House skill — landing anatomy, CTA patterns, terminal loader. |
| `social-post` | Writing a post | House skill — caption structures, prove-work law, pin comment. |
| `circulant-design` · `circulant-funnel` · `ava-factory` | Pre-existing | Untouched by RUN 0 v2. |

Every vendored design skill carries a `CIRCULANT BINDING` block. Do not remove it, and do not
upgrade a vendored skill without re-reading its binding against this file.

---

## STACK

- Vanilla HTML/CSS/JS only — see § 4.
- Single-file architecture (CSS + JS embedded in HTML)
- Use `str_replace` for edits, never full-file rewrites
- Vercel auto-deploys from `main`
- Repo: `shanehandel-504/aivoiceagency` · Domain: aivoiceagency.ai (parent, cyan) / aichauffeur.ai (vertical, blue)
- Personal Cockpit lives at `/cockpit/` — do not surface in main nav
- Cache armor: `tools/stamp.py` writes `?v=<hash>` + `__ASSET_V` across registered pages. New pages must be registered in `PAGES` (or `VERSION_ONLY` for chrome-free landers) or they never bust.
- Shared nav / footer / breadcrumbs / call bar are **stamp.py-owned**. Editing a marker region inline without also editing `tools/stamp.py` gets reverted on the next stamp run.

## GLOW GATE (perf pattern)

Decorative + pulse animations sit behind `body.glow-ready`, added on window `load` in `funnel.js`,
so they never compete with the LCP paint. Any new decorative motion MUST be behind this gate,
zero-layout-shift (transform / opacity / shadow only), and reduced-motion-safe.
**LCP ≤400ms · CLS 0.00.**

## HOMEPAGE ANALYTICS — `[data-event]` beacons

Fired on click by `funnel.js` (no-op if `window.va` absent):
`tel_tap_nav` · `tel_tap_hero` · `hear_ava_nav` · `hear_ava_hero` · `book_click_hero` ·
`call_me_submit_pod` · `call_me_submit_gate` · `book_click_gate` · `sticky_talk_ava` ·
`book_click_sticky` · `book_click_footer`
Add a `data-event` on every new CTA. Names are `verb_noun_location`.
Tracking spine is `js/tracking.js` — the ONE tracking file. Never add a per-page snippet.
It self-tags as internal (`NOTRACK`) on webdriver / `ava_internal` / `?notrack=1`.

## PRICING (surface only when asked)

Source: claude/FACT-SHEET-v3.6-2026-11-20.md (project doc; a copy in OneDrive\Desktop\AVA PROJECT FILES on the Dell). Updated 2026-11-20 by AVA MAIN's run ava-price-containment.

- AVA — $497/mo. It includes putting every job in your CRM. No setup fee is shown or said anywhere (Shane, Nov 20 2026, 4:27 PM).
- RETIRED Nov 20 2026, never printed or said again: "AVA with your CRM, $997 a month plus $997 setup" and "AVA $497 setup". AVA has no Starter or Growth tier.
- AVA extras (the auto attendant and the add-ons) and bigger builds are priced on the AVA Discovery Call.
- AI Chauffeur — $497/month + talk time, month to month, keep your existing phone number, one-time setup scoped on a call (matches the live aichauffeur.ai home, Dec 13 2026). RETIRED: $997/mo + $997 setup and $1,697/mo + $1,697 setup.
- Add-ons (more than 50 languages, flight tracking, a website talk button) — priced on a quote
- Talk time (Shane, Dec 13 2026, replaces the Oct 23 49-cent rule): public pages print ZERO per-minute cent numbers. Say "$497/month + talk time" and explain talk time like an electric meter: one shared meter across up to 10 AI phone agents, you pay for the minutes your agents are on the phone, heavier extras add only a little. No cents, no "a minute" rate, on any card, hero, FAQ or llms file.
- AI Chauffeur names limo software only (the ten in the aichauffeur repo's llms.txt). Never HubSpot or HighLevel on that host.
- Refund: if we can't connect the software within 30 days, a full refund within 10 days.

## PHONE — 414-240-8930 only

- **414-240-8930** — the public AVA line. The ONLY voice number in marketing copy, schema, and footer.
- Private numbers (personal cells, internal/routing lines) NEVER in the repo or in commits.
- SMS: 350-220-5305 is the published text-us line (footer only).
- Owner direct line (…6562): private; never in the repo, the board or public copy

## PUSH DISCIPLINE

- One push = one complete unit of work, not one tweak
- Hard cap: 5 pushes per hour
- Local preview FIRST
- Before any push: have I batched all related changes?
- **Publish-always** (back since Dec 28 2026 under Shane's standing GO, `AGENTS.md` section 3) — finish the unit, push it live, end with a DONE table + the production URL.
  If it is NOT live, first line = `RUN INCOMPLETE — what / why / next step` in caps.

## FORBIDDEN WORDS

- "locked" / "locked in" — use "set" or "decided"
- "she" / "her" for AVA — always "AVA"
- "Certainly!" / "Great question!" / "I understand"
- "confirmed" / "payment required" / "guaranteed" — banned in marketing CLAIMS about AVA's service. Natural booking language IS allowed inside clearly-labeled sample call dialogue.
- **"booked" is APPROVED — it is the catchphrase** (CEO ruling, Oct 2 2026). A reservation entered is booked; dispatch confirming the driver is a separate, later step and is never called "confirmed" in our copy. Use it in sample calls, result cards, heroes and social. It never describes a real action that failed: a real write is called booked only after it succeeded.

## GUARDRAILS

- No fake proof, ROI, or testimonials until verified
- No keys in code or commits — keys live in the Drive AICHAUFFEUR KEYS doc
- Never `git add -A` — untracked backups (`voice-stack/**`) are a secret risk. Use `git add -u` or an explicit path list.
- Never a prospect or client business name in a tracked file. The list lives on the Dell only, outside every repo and outside OneDrive: `C:\Users\offic\private-names\names-never-publish.txt`. A tool that needs it reads it there and stops if the file is missing or empty.
- Don't pitch the two operators on that list until Wisconsin operators validate AVA on real calls
- Demo language: captured / routed / dispatcher will confirm

## AUTOMATION

- Drip engine = **n8n**. The 7-day follow-up runs on n8n, NOT GHL workflows.
- Email/SMS drip templates are authored inside the n8n drip workflow (not committed here).
- Live-call lead form posts to the n8n `ava-call` webhook (`funnel.js`).

## VERTICAL POSITIONING

- First vertical: corporate transportation (limo, NEMT, charter, black car)
- Validation gate: Wisconsin operators must validate before broader pitches
- Voice samples: two (real, recorded). A third sample shows a placeholder — fix or delete. Sample-call names are public on purpose (served pages, recordings); that list holds them only so the scans can find them

## OUTPUT FORMAT

- Traffic lights: green / yellow / red — action / consider / stop
- Tag markers: `[CREATIVE]` `[SPEC]` `[INNOVATION]` `[META]`
- Solution first, zero filler, developer-grade output only
- See **PROMPT-FOOTER KILL** — no run, report, or response carries a prompt-critique tail.

## CONTROL PHRASES

- **SHIP IT** → execute per Shipping Protocol
- **SCOPE THIS** → write the full diff plan before any edit
- **BATCH IT** → consolidate pending edits into one commit
- **100X MODE** → max output, no filters
- **FULL AUTHORITY** → execute without asking

## SHANE READBACK LAW

- Every run ends with ONE fenced block: `===== SHANE READBACK — COPY ALL =====`
- Contents: plain-English summary a non-coder can follow · DONE table (what shipped, live, proof) · IDs / one-line rollback per checkpoint · what's next · gotchas.
- **NOTHING comes after the block.** Mirror it to `/reports/YYYY-MM-DD-<mission>.md`.
- The block **ends on the last gotcha.** See PROMPT-FOOTER KILL — no critique tail.

## ONE-REPO-LANE LAW

`shanehandel-504/aivoiceagency` → Vercel (auto-deploy from `main`) is the ONLY lane for
aivoiceagency.ai. No second deploy target, no parallel branch shipping the same page.
One push = one live unit.

## POLISH FREEZE (homepage)

After THE FINAL CUT (2026-07-09), the homepage (`index.html` + `/assets/funnel.*` + `ava-pod.js` /
`ava-theater.js`) is **FROZEN**. Bug fixes only. New features / redesigns require an explicit
un-freeze from Shane. `/lsa` is likewise frozen as authored.

**Oct 1 2026 — explicit CEO un-freeze, used once.** The homepage was rebuilt as a conversion page
(hero, four recorded sample calls with a synced job ticket, "where the job goes", one price card).
The status rail, the 3AM strip, the 16-agent replay and the three-tier pricing left the page; the
theater still lives at `/backstage` and `/watch`. `feed.css` / `feed.js` no longer load on `/`.
The freeze applies again to the new page: bug fixes only until Shane says otherwise.
Homepage pricing law (Oct 1 2026): ONE base price on the page ($497 a month), the AI Chauffeur
line under it ($497/month + talk time, Dec 13 2026), no per-minute rate, no price for CRM or integration work, and
never the word "custom".

---

## MESSAGE FORMAT LAW (Jul 28 2026 · v1.1 Oct 31 2026)

Governs every outbound message — SMS, email, owner alert, booking receipt, post-call summary.
Ratified RUN 7-CODE.

- **Every outbound message does ONE job.** One ask, one outcome. If it needs two, it is two messages.
- **Owner alerts open status-led.** First line is the outcome — `BOOKED` / `MISSED` / `VOICEMAIL` /
  `FOLLOW-UP` — details after. The status is readable from a lock screen without opening anything.
- **One canonical name on every surface: "AVA Discovery Call."** Never "setup call," "demo," "intro call" or "strategy call." It becomes 20 minutes when the new AVA phone agent goes live (FACT-SHEET v3.6: the booking rail moves AVA from 15 to 20 minutes then); until then the GHL `AVA Demo Call` calendar (`aCIv7rUnCGrysobt6Mlg`) keeps its 15-minute slot. Site words about the call change only in a words run with Shane's words ok.
- **Booking receipts include:** `Hear AVA anytime: 414-240-8930.`
- **SMS:** `Reply STOP to opt out` on **first touch only** — never on every message in a sequence.
- **CTA phrasing varies across any sequence.** No two messages in the same sequence share an
  identical CTA sentence.
- **Never fabricate stats, dollar amounts, or testimonials.** Never "100 free minutes." Never
  "locked in." **Caller-facing copy never says "Shane"** — the owner is named only in owner-facing
  messages.
- Exception: SHANE-ASSISTANT (Shane's own 305 line) names Shane out loud. Approved by Shane Oct 27 2026. Every AVA and AI Chauffeur line keeps the rule.

Nav and footer CTAs are stamp.py-owned. Change the string in `tools/stamp.py`, then re-stamp —
an inline edit is reverted on the next stamp run.

## HOMEPAGE FREEZE LAW (Jul 28 2026)

After RUN 9's claim fix, **homepage copy and design are frozen for 30 days — through
Aug 27 2026.** Changes come only from measured behavior on the four conversion events:

| Event | Fires on |
|---|---|
| `hero_call_ava` | tel: click on CALL AVA LIVE |
| `hero_watch_demo` | WATCH AVA BOOK IT click |
| `pricing_cta_click` | any CTA inside the pricing section |
| `booking_complete` | `/booked` — already imported to Google Ads. **Never duplicate it.** |

All four are wired in `js/tracking.js` to GA4 (`G-ZJZD091SMC`) and Meta Pixel
(`1029719056532809`), routed through `ga()` / `fbCustom()` so the `NOTRACK` self-tag
silences internal traffic.

- **No taste-driven homepage edits during the freeze.** "It would read better" is not a
  reason; a number is.
- A change requires a named event, a measured problem, and the expected direction of movement.
- Bug fixes, security fixes and factual corrections are always allowed — a false claim is a
  bug, not a redesign.
- This freeze is narrower than § POLISH FREEZE and does not replace it. Where both apply, both
  must be satisfied.

---

## RETELL API RULES (Aug 17 2026)

Three Retell list endpoints are deprecated. **Never call them again**, in a committed tool or a
throwaway session script:

| Never | Use instead |
|---|---|
| `POST /v2/list-calls` | `POST /v3/list-calls` |
| `GET /list-agents` | `POST /v2/list-agents` |
| `GET /list-phone-numbers` | `GET /v2/list-phone-numbers` |
| `POST /v2/create-web-call` | `POST /v3/create-web-call` |
| `GET /list-test-case-definitions` | `GET /v2/list-test-case-definitions` |

**Read a transcript in two steps.** `/v3/list-calls` deliberately omits `transcript`,
`transcript_object`, `transcript_with_tool_calls` and `recording_url`. Take the `call_id` from the
list, then `GET /v2/get-call/{call_id}` for the detail. There is no `/v1/get-call` and no bare
`/get-call` — both 404. (Retell's own list-calls doc page cites `/v1/get-call/{call_id}`; that is a
documentation error, verified against the wire 2026-08-17.)

**The replacements are not drop-ins. Three shape changes, each of which fails SILENTLY.**

1. **Every new list returns an object, not a bare array.** `{items, pagination_key, has_more}` —
   `/v2/list-phone-numbers` returns `{items, has_more}`. A path-only swap leaves `.find` / `.filter`
   / `.length` reading an object, so a correctly-bound number reads as absent and a live rail prints
   empty. Unwrap `.items` and page on `pagination_key` while `has_more`.
2. **`/v3/list-calls` tightened `filter_criteria`.** The v2 forms return HTTP 400:
   - `direction` → `{type:'enum', op:'in', value:['inbound']}` — **not** a bare array.
   - `start_timestamp` → `{type:'number', op:'eq'|'ne'|'gt'|'ge'|'lt'|'le', value:<ms>}`
     or `{type:'range', op:'bt', value:[lo, hi]}` — **not** `{lower_threshold}`.
   - `agent_id` still accepts a bare array. `sort_order` and `limit` are unchanged.
3. **`/v2/list-agents` is a DIFFERENT LIST, and it is a POST.** Legacy `/list-agents` returned one
   row **per agent version** and **capped at 100 rows** — which was silently hiding agents on this
   account. v2 returns one row **per agent** and carries **no `version`, `is_published` or
   `webhook_url`**. Any audit that reads those fields must enumerate with `POST /v2/list-agents`,
   then hydrate each agent with `GET /get-agent/{agent_id}`. Per-version history is
   `GET /list-agent-versions/{agent_id}` — it returns `{items, has_more}`; unwrap `.items`.
   (`GET /get-agent-versions/{agent_id}` was removed 2026-09-15; `/list-agent-versions` is the
   path that worked on 2026-09-26.)

**`get-agent` still returns the DRAFT, not what answers the phone.** A number serves
`latest_published`. This migration does not change that trap — see the version-coupling rules in § 8
work and `tools/codex-read/retell-read.mjs`, which labels the distinction on every agent read.

**`tools/codex-read/_http.mjs` is a read-only transport and stays that way.** Because Retell moved
two READ operations onto POST, it exports `postList()` with a hard allowlist —
`/v2/list-agents` and `/v3/list-calls` only. Anything else throws `READ-ONLY GUARD`. Extend the
allowlist only for a genuinely read-only endpoint; never to issue a write.

Deprecated endpoints still return HTTP 200 today. **A green run is not evidence you are compliant** —
grep before you claim it.

## PROMPT-FOOTER KILL (Jul 29 2026)

**Never end any run, report, receipt, or prompt with "how could this prompt be better" or any
prompt-critique section. Banned on all surfaces.**

Ratified RUN 9.5, CEO order. Scope is total: the SHANE READBACK block, `/reports/*.md` mirrors,
Notion receipts, commit bodies, and ordinary chat replies. It also covers every rewording of the
same move — "how could this prompt be better," "prompt feedback," "to get a better result next
time," "what would have helped," a "meta" note grading the brief. The readback ends on the last
gotcha. Nothing follows it.

This supersedes the OUTPUT FORMAT and SHANE READBACK LAW lines that previously required it.
Older files under `/reports/` still carry the section as authored — they are the historical
record and are **not** retro-edited. Every report from 2026-07-29 forward ships clean.

---

## APPENDIX A — FOLDED STRUCTURAL RULES

Surveyed from [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md) (`664b3e7`,
74 brand DESIGN.md rulebooks). Only brand-agnostic **layout and typography** discipline was folded in.
Everything that collided with CIRCULANT — border-radius scales, elevation/shadow ladders, decorative
depth, multi-hue gradient surfaces — was **dropped, not merged**. CIRCULANT wins every conflict.

**Spacing** — 4px base unit. Scale: 4 · 8 · 12 · 16 · 24 · 32 · 48 · 96. Section gap 96px desktop /
48px mobile. Card interior padding 24px; CTA banner padding 48px. Nothing lands off-scale.

**Grid** — max content width 1280px, centered. Card grids collapse 3-up → 2-up → 1-up
(desktop → tablet → mobile). Hero media spans full content width; it is the protagonist.

**Whitespace** — on a dark canvas, the void *is* the whitespace. Sections separate by surface change
and hairline rule, not by empty gaps. Never add a divider where a change of surface already reads.

**Type hierarchy** — one H1 per page, and it states the page's single job. Body base 16px minimum,
line-height 1.5, measure 60–75 characters. Nothing below 12px, ever. Weight and size carry hierarchy;
color does not.

**Structure encodes meaning** — eyebrows, numbering, dividers, and labels must be true about the
content. Numbered markers (01 / 02 / 03) only when the content genuinely is an ordered sequence.

**Touch + responsive** — targets ≥44×44px with ≥8px spacing. Breakpoint 768px. Viewport meta present,
zoom never disabled, **zero horizontal scroll at 390px**. Reserve space for media — CLS stays 0.00.

**Motion** — 150–300ms. Motion conveys meaning or it does not exist. Never animate width/height
(transform/opacity only). Reduced-motion always respected. Behind the GLOW GATE.

**Forms** — visible labels always. Errors adjacent to their field, never only at the top. Helper text
before the mistake, not after.

## WEBSITE WORDING RULE (Shane, Dec 10 2026, permanent)

- Every feature or capability named on aivoiceagency.ai, aichauffeur.ai and ai100x.ai starts from the wording in Shane's five saved reference docs in Google Drive (the phone platform's main page, "The go-to Voice AI platform speaks for itself", "Enterprise-grade security and reliability", the tell-1 page, "AI voice agent FAQs"), then is rewritten in plain 6th-to-7th-grade owner English in our own words.
- White label: never name the platform vendor on a public page. No developer talk (no "deterministic + generative", "code execution", "concurrency burst", "IVR").
- Live Transfer rule (Shane, Dec 11 2026; replaces the Dec 10 "Live Handoff" wording): customer pages say "Live Transfer", never "live handoff". Name the three options in fifth-grade English: Level 1 · Instant Live Transfer (straight to the team, no hold); Level 2 · Live Transfer With a 10-Second Heads-Up (short hold, the team gets a 10-second heads-up on who is calling and why, and the agent comes back to the caller if nobody answers); Level 3 · Smart AI Live Transfer (the agent reads the whole conversation, works out what matters for upset callers, VIPs and tricky problems, and gives the team a heads-up made for that call before connecting). Never "whisper" and never a bare "warm transfer" on a customer page.
- Also Dec 11 2026: always "appointment setters" (never "appointment centers"); never "hoping someone picks up"; the consultation line is always "$250 Pro AI Setup Consultation".
- Price cards list the nine options (Dec 10, 6:54 PM version): 24/7 call answering and overflow; Live Transfer With a 10-Second Heads-Up; live calendar booking and software sync; follows your exact playbook; remembers repeat callers; fast replies and noise canceling; smart call routing; top studio voices and extra languages; stress-tested before launch and ready for call spikes. Fifth-grade English.
- Exact per-minute cents stay off public price cards. The card carries a plain "How talk time works" box.
- Talk time is explained as an electric or water meter (Dec 10 late ruling): one $497 a month service fee runs the shared company brain and can power up to 10 specialist agents; each added agent has a one-time setup fee scoped on a call; all active agents share one usage meter; a paused agent's usage drops to $0; a report per agent every month; 30 days' written notice to stop, with final usage settled and a full lead and data export.
- The sitewide price strip (tools/stamp.py) reads "$497/month + talk time · Month to Month · Keep Your Existing Phone Number" with the tap-open "See How Pricing & Talk Time Work" breakdown.
- Price line: "$497/month plus talk time. Month to month. One-time setup scoped on your call." No setup price. Never "simple builds".
- New wording is shown to Shane as before and after for "words ok" before anything goes live.

## BLACK-BOX LAW (Shane, Dec 12 2026, permanent)

Answer customer questions generously on **what** our AI phone agents and systems do for a business. **Never** explain **how we build**, and never name an internal AI model, builder or backend tool on any public surface: pages, temp pages, ask boxes, info boxes, llms files, schema, social posts, profiles, captions, ads.

- **Deny-list (exact, one list everywhere):** `Gemini`, `Carbon`, `Neon`, `Claude`, `Claude Code`, `Opus`, `Fable`, `Duet`, `ChatGPT`, `Codex`, `Grok`, `Perplexity`, `Retell`, `Tell-1`, `Conductor`, `n8n`, `GoHighLevel`, `Doppler`, `Vercel`, `Higgsfield`, `HyperFrames`, `onetake`, `OpenMotion`, `git worktree`, `system prompt`, `prompt engineering`. The guards also catch `HighLevel`, `Anthropic` and `OpenAI`. Common words on the list (`Carbon`, `Neon`, `Opus`, `Fable`, `Duet`, `Conductor`, `Codex`, `Grok`) match only in their capitalized brand spelling.
- **Allowed:** customer-owned tools, such as Google Maps, Google Calendar, ServiceTitan, Jobber, Housecall Pro, Book Rides Online, WhatsApp Business, Facebook Lead Ads.
- **Fallback card**, word for word, whenever a visitor asks how it is built or names a listed tool: "Our systems run on proprietary enterprise voice infrastructure — tell me about your phone volume or locations and I'll map how it works for your team."
- **Where it is enforced:** `tools/blackbox_guard.py` (served pages + llms files; same file in both repos, only its KNOWN list differs), `api/_ask/blackbox.js` + `api/ask.js` (question gate, prompt rule, reply filter), `assets/js/everything-box.js`, `assets/js/free-info-box.js` (AVA repo), `assets/js/everything-box-aic.js` and `tools/words-guard.py` (AIC repo). Change every copy together.
- **KNOWN** lines in the guard are pages that were already live on Dec 12 2026. They are reported, not failed, until a words-ok sweep gives them new words. Add one only with Shane's say.
- Internal files (this file, tools, reports, handoff notes) may name our tools; nothing a customer can read may.

## DASHBOARD PRICE RULE (Shane, Dec 11 2026, permanent)

- No dollar prices on custom dashboards, anywhere: pages, temp pages, llms files, copy docs.
- **Dec 28 2026 (Shane, Prompt 4B, newest word):** never say "free" about a dashboard. The line everywhere is "System Dashboard included · Custom company & department dashboards available". The two lines below are history for the names; the no-dollar rule stands.
- Basic Dashboard reads "Included free with $497/month + talk time".
- Office & Department Dashboards and the Pro Executive Command Dashboard read "Custom build · scoped on your call". Never a dollar figure or a range.
- "$497/month + talk time" and "$250 Pro AI Setup Consultation" stay as they are.

## LIVE TEMP PAGE RULE (Shane, Dec 11 2026, permanent)

- Never ask Shane to open GitHub pull request code or a login-gated Vercel preview link to review a design. He reviews on his phone in Safari with zero logins.
- Every new website draft publishes to a clean temp path on our own real domain (`/preview-2027/`, `/next/` and the like) once Shane says go. The temp page carries `<meta name="robots" content="noindex, nofollow">`, stays out of `sitemap.xml` and the llms files, and is not linked from any live page.
- The live root `/` and every other live page stay untouched while a temp page is up.
- Once Shane sees the temp page and types "swap root", `/` flips in one commit, with the rollback commit saved in 00-SHARED-NOTES.
- A private client or prospect portal never goes in this repo or on a public path.

## AUTO-VISUAL PROOF RULE (Shane, Dec 11 2026, permanent)

**Dec 17 2026:** upgraded to the AUTO-DEMO CONTACT-SHEET ATLAS FOR GEMINI in the short `CLAUDE.md` § 5 (two stitched, labeled 390 and 1440 contact sheets after every visual, homepage, SMS-page or `/for/` build). The lines below are the history.

- Every website change that goes live gets visual proof, made by the builder without being asked.
- Run the 390px and 1440px checks first (status 200, no sideways scroll, no console errors).
- Capture a 390px PNG and a 1440px PNG of each changed page, plus one clean 15-second mobile scroll `.mp4` that shows the change and any animation.
- Save the files in Drive `AI-VOICE-AGENCY-HQ > 01-WEBSITES-SEO-AEO`, named "YYYY-MM-DD – plain name".
- Log the live URLs, the file names and the one-commit rollback SHAs at the top of 00-SHARED-NOTES.
- Shane never has to open GitHub or a preview link to see proof. He opens the live page or the Drive files.

## HOMEPAGE CANVAS AND CALL FLOW (Dec 11 2026, Shane's typed go)

- Homepage canvases are tinted, never stark `#FFFFFF`: aivoiceagency.ai Warm Stone Paper `#F6F6F3` (hairlines `#E4E4DE`, alternate bands `#ECECE7`); ai100x.ai Cool Ice Mist `#F3F5F9`. Cards are `#FFFFFF`, spotlight cards `#0D0F14`, ink `#0A0A0F`, body copy `#344054` / `#475467` at weight 400 or more.
- The call-flow section is the icon call-flow drop (`.cfd`, id `callflow`): Call Comes In, three white pills, three black action buttons with `aria-pressed`. Its script redraws the curved lines from the real pill positions on load and resize; keep that when editing. No raw diagram code on public pages.
- `llms.txt` lines must match live page text word for word (`node scripts/llms-verify.mjs --local`).

## DEC 12 RULES (Shane, Dec 12 2026, permanent)

Six standing rules from Shane's Dec 12 brief. Shane's word in the session still wins (§ 0).

1. **Can-do-only replies.** Replies to Shane lead with what we can build, what ships next and how we win. No "what we can't do" or STOP sections. Every technical, compliance and brand guardrail in this file is still enforced, quietly, inside the build and its checks.
2. **Plan complete first, then up to 5 parallel threads.** Write the full spec before any code. Then run up to 5 isolated `git worktree` sessions at once, one lane each, with no two lanes touching the same file. Never remove or reuse a worktree another session is using. Each lane ends as its own PR; it merges under the standing GO (`AGENTS.md` section 3).
3. **Plain business English on live pages.** Visible customer copy says **Live Transfer** (all three levels, see WEBSITE WORDING RULE) and everyday owner words: "Built around how your business runs", "Your hours, your service area, your prices". No visible "handoff" and no visible "set rules" / "your rules" style wording. Rich SEO and AEO phrases go in `<title>`/`<meta>`, JSON-LD schema and `/llms.txt` + `/llms-full.txt`, never in visible copy. llms lines that quote a page still match that page word for word.
4. **One footer per brand and one funnel.** **Replaced Dec 22 2026 (Shane, BOX-021):** visitors stay on the site they landed on. No "I run…" row and no cross-brand cards. Each footer names the active brand only and ends with at most one 13px plain-text line, `Platform family: aivoiceagency.ai · aichauffeur.ai · ai100x.ai` (no links). `/book` and the post-call text pages carry no family line and no link to a sister site. The shared schema graph and the one shared calendar and CRM stay. Older text: Every page on aivoiceagency.ai, aichauffeur.ai and ai100x.ai carries the same 3-brand footer bar linking all three sites, the same `Organization` + `LocalBusiness` + `sameAs` schema graph (no `Person` node: Dec 16 2026 privacy rule in CLAUDE.md), and points to ONE shared AVA Discovery Call calendar and CRM funnel. Footer markup stays stamp-owned (`tools/stamp.py` / the AIC stamp tool), never hand-edited per page.
5. **Address check = Box #2.** The Google Maps route / place / address check sits right under the hero and the `$497/month + talk time` price bar on aichauffeur.ai, and is a featured block on aivoiceagency.ai and ai100x.ai. No key = $0 preset mode; live keys stay inside the free-tier guard.
6. **One URL, adaptive design, no smoked-glass haze.** Single-URL responsive CSS with 100% content, heading and schema parity between phone and desktop (Google indexes the phone view). Under 768px: bright daylight, thumb-first, 48px touch targets. 1024px and up: bold full-bleed architectural layout. No glass blur or haze layers.

## DEC 12 EVENING STANDARDS (Shane, Dec 12 2026 evening, permanent)

From Shane's Dec 12 evening EXECUTE ONLY brief. The same block sits in the aivoiceagency and aichauffeur repos so every worktree reads one rulebook. Scope: the 2027 unified build (`theme-2027.css`, `/preview-unified/`, and every page converted to it). There it replaces the older palette, font-color and canvas values in this file (§ 2 tokens, the Dec 11 homepage canvas tints, and the "no gold" line for aichauffeur.ai only). Pages not yet converted keep what they ship. Shane's word in the session still wins (§ 0).

1. **Full-bleed hard-split color bands.** Every band is `100vw`, edge to edge, and cuts razor-sharp into the next band. `0px` blur. No `backdrop-filter`, no smoked-glass haze, no soft fades between bands. Band order on a homepage:
   1. Crisp Daylight: Top Chat Box hero + offer
   2. Solid Obsidian: Box #2 3D Google Maps + live board
   3. Tinted Daylight: 0.4s half-ring audio + call-flow drop
   4. Pure White: pricing + 3-tier dashboards
   5. Bold Signature Accent: 20-minute call closer
   6. Pure White: `$250 Pro AI Setup Consultation` Office-AI bar
   7. Solid Obsidian: one-brand footer (BOX-021, Dec 22 2026)
2. **One signature palette per site. Never cross them.**

   | Site | Name | Daylight | Tint | Obsidian | Accent |
   |---|---|---|---|---|---|
   | aivoiceagency.ai | Porsche GT3 Vermilion | `#F8F9FA` + `#FFFFFF` | Warm Stone `#F2F2EE` | Jet Obsidian `#090A0D` | `#E63926` |
   | aichauffeur.ai | Scottsdale Forged Gold | Soft Alabaster `#F7F5F0` + `#FFFFFF` | Warm Champagne `#EDE8DF` | Midnight Obsidian `#0D0C0A` | `#C58B2B` (zero AVA cyan) |
   | ai100x.ai | Wall Street Cobalt | Cool Ice `#F4F6FA` + `#FFFFFF` | Platinum Mist `#E8EEF7` | Carbon Navy Noir `#0A0D14` | `#0052FF` |

   Verified Signal Emerald `#16A34A` is shared by all three and only marks something that is literally live, verified or booked. Accents carry large type, fills, rules and controls. Body-size copy stays ink on daylight or daylight on obsidian at 4.5:1 or better, measured.
3. **ai100x.ai frame.** "100X Your Business With AI": teach owners how (multi-location AI phone rooms, 5-second consented ad-lead callbacks, Office AI systems, Executive Command Dashboards) and always close into the shared AVA Discovery Call / `$250 Pro AI Setup Consultation` funnel.
4. **Single URL, mobile-first parity (`theme-2027.css`).** Under 768px: crystal-bright, thumb-first, 48px tap targets, LCP under 2.0s. 1024px and up: bold architectural full-bleed. Same URL, with 100% DOM, heading, link and JSON-LD parity between the two.
5. **Enterprise authority strip on all 3 homepages, word for word, no backend vendor name:**
   - Headline: "Built on the enterprise voice infrastructure high-volume contact centers run on."
   - Subline: "Production-grade AI phone agents built, stress-tested, and tuned to handle real call volume — so your team spends its time on the conversations that need a person."
6. **Four copy cleanups, everywhere (roots, previews, llms files):**
   1. Remove "One prompt makes a demo. Testing makes an AI phone agent."
   2. The call-flow drop pill "Checks Your Rules" becomes "Your Hours & Prices". Visible "rules" and "handoff" wording becomes plain owner English ("Built around how your business runs", "Live Transfer").
   3. "Demo dashboard with a demo company. Your calls land on a screen like this." becomes "Every call, quote, and transfer lands on one live screen like this."
   4. The offer reads the same on every page: `$497/month + talk time` · Month to month · Keep your existing phone number · One-time setup scoped on your call · Basic Dashboard ("Included free with $497/month + talk time") · Office & Department Dashboards and Pro Executive Command Dashboard ("Custom build · scoped on your call") · `$250 Pro AI Setup Consultation` · Level 1 · Instant Live Transfer, Level 2 · Live Transfer With a 10-Second Heads-Up, Level 3 · Smart AI Live Transfer. Rich SEO and AEO phrases live in `<meta>`, JSON-LD and `/llms-full.txt`.
7. **Stage first.** New work publishes only to noindex live-domain previews (`/preview-unified/` on all 3 domains, `/preview-seo/` for tool pages). Live `/` roots swap only on Shane's typed words after he reviews on his phone. Lane merge order: 3, 1, 2, 4. Stamp-owned regions (footer, schema, CSS links) change through the stamp tool (`tools/stamp.py` here, `tools/stamp_chauffeur.py` in aichauffeur), one lane per region.

## PORTAL SPLICE LAW (Shane, Dec 14 2026 hotfix, permanent)

Never regex-splice or pass raw `$` replacement strings into HTML containing `<script>`; always syntax-check inline scripts and assert `!innerText.includes('function ')` + `left >= 16` at `390x844` on the real served URL.

## STANDING-GO DEPLOY GATE (Shane, Dec 28 2026) · replaces the Dec 25 typed-GO gate

**Dec 28 2026:** Shane's standing GO lets both accounts merge website changes (see `AGENTS.md` section 3). The gates, rollback and safety lines below still stand.

When Shane asks for a website, page, visual or tool update, and the automated gates pass, squash-merge to `main` and deploy live right away. Do not leave the work in a draft PR waiting for a second "yes". This replaces the "merging waits on Shane's typed go" lines above for site work.

- **Gates (all must pass first):** `blackbox_guard` 0/0 · `llms-verify` GREEN · body text contrast >= 5.2:1 · Playwright at 390x844 and 1440x900 with 0 console errors and 0 sideways scroll (plus `words-guard` on aichauffeur.ai).
- **Rollback:** log the squash SHA, the `main` SHA before it and the one-line `git revert <sha>` at the top of 00-SHARED-NOTES and in the Gemini drop.
- **Hard safety exceptions, unchanged:** never auto-send emails, texts or DMs to prospects or anyone else, and never spend paid ad or API money above the cap. Live phone agents and n8n workflows keep their own rules (AVA BUILD / Conductor).

## VIDEO LAW (Shane, Dec 14 2026 8:48 PM CT, permanent)

- Public pages on aivoiceagency.ai, aichauffeur.ai and ai100x.ai carry **business setup explainer video only**, in the clean light motion-UI style (ElevenLabs-style): how the service is set up and what the owner gets.
- **Never** a pretend phone-call skit, an incoming-call dialer screen, or a fake caller acting out a call on a public page. Real recorded calls stay in the audio players (Recorded Calls Studio) where they are labeled.
- The 35-second "See it in 35 seconds" card was taken off the aivoiceagency.ai and ai100x.ai homepages on Dec 15 2026 (aichauffeur.ai never carried it). Homepage order: Everything Box and the `$497/month + talk time` offer → 3D Google Maps → call flow / Recorded Calls Studio → price.
- All 15 existing video files stay archived on the noindex `/command-board/#videos` tab for internal reference. Do not re-embed them on public pages.

## BOX-001 KIT (Shane, Dec 21 2026, permanent until he says otherwise)

The look of the three homepages and the post-call pages. Same block sits in the aichauffeur repo's `DESIGN-SYSTEM.md`.

**Files (three copies each, kept identical: `assets/`, `ai100x/assets/`, aichauffeur `assets/`).**
`css/aurora-2027.css` · `js/aurora-governor.js` · `css/tm-cards-2027.css` · `css/home-screen1-2027.css` · `js/home-screen1-2027.js`.
Each site adds its own Screen-1 file on top: `voice-capsule-2027` (aivoiceagency.ai), `command-deck-2027` (ai100x.ai), `route-sim-2027` (aichauffeur.ai).
`home-bands-2027.*` stays only for the noindex `/preview-simple/` copies.

**Tokens (measured, not guessed).**

| Site | Canvas | Card | Tucked pill | Ink | Quiet | Line | Button | Aurora |
|---|---|---|---|---|---|---|---|---|
| aivoiceagency.ai | `#F7F8FA` | `#FFFFFF` | `#EFF2F7` | `#14161C` | `#4A5262` (7.39) | `#D5DBE5` | `#D92D20` with white words (4.83); `#E63926` only on active rims and rule chips | `#2F7BFF` `#19C2D8` `#8E7CFF` |
| aichauffeur.ai | `#0A0D12` (`#0A0A0F` deepest) | `#11141C` `#161A24` | `#161A24` | `#F2EEE6` | `#A8AFBD` | `#262B38` | gold `#C9933B` with obsidian `#0A0A0F` words (never white on gold) | `#C9933B` `#E8C27A` `#8A6524` |
| ai100x.ai | `#F5F7FB` | `#FFFFFF` | `#ECF0F8` | `#0B1020` | `#46506A` | `#D6DEEE` | `#0052FF` with white words (5.75); wordmark `#0043D1` | `#0052FF` `#4D8DFF` `#00C2FF` |

AI100X Command Deck: `#0B1430`, ink `#EAF0FF`, quiet `#A9B7D9`, light cobalt `#7FA6FF`.

**Shape rule.** Buttons, chips and pills are full pills. Cards 20px. Drawers 16px. Inputs 14px. Bubbles 18px with a 6px tail corner.
Depth is a tone shift and a 1px line. Zero drop shadows (an inset 1px ring on a pressed chip or a focused input is fine).

**One focal light.** At most one `.au` card is lit per screen: 6 to 10 percent opacity, one breath in 8 seconds, one color turn in 32 seconds,
only `opacity` and `transform` animate. `auState(el, 'work')` eases it to 1.6x while real audio plays, a browser call runs or a live Google
check runs, then it settles. With "reduce motion" on it is a still 8 percent ring. Nothing else on a page loops. Idle live dots, orbs, waves,
cursor blinks and the four-color finish switcher were parked or removed on Dec 21 2026 (an `animation:none` block at the end of the stylesheet
that owned each loop). Motion that runs only while real work happens may stay.

**Words per band.** Every `<section class="band">` shows fewer than 60 words with all drawers closed (`node tools/box001-band-words.mjs <page>`
before a push; the Left-PC render gate counts again in a real browser). Copy is short bubbles (`.tm` > `.tm-b.in` / `.tm-b.out`) plus `+` pills
(`.tm-pills` > `button[aria-expanded][aria-controls]`) that open a `.tm-drawer` already in the page. One open per band. Zero "API" and zero
developer words in bubbles, pills and drawers. Drawers name customer tools freely.

**Screen 1.** Hero band 680px or less at 390 wide. Order: slim header, two-line headline, the site's one focal capsule, the quiet line
`$497/month + talk time · 100% Done-For-You · Month to month · Keep your existing phone number`, nothing after it.
The "I run…" row came off all three homepages on Dec 22 2026 (Shane, BOX-021). AI100X Screen 1 is now: headline, one plain subhead, three scenario
pills, one two-bubble outcome card, one recorded call bar with its real length, and the morphing `Call My Phone in 5 Seconds` button.

**The client-only $250 rule.** The only public door is `Book Your Discovery Call` for `$497/month + talk time`. The `$250 Pro AI Setup
Consultation` shows once, as a client-gated FAQ answer on `/pricing`, in the llms files and in the two repo `CLAUDE.md` files.

**Google widgets.** Zero new files under `api/` (12 is the cap). Caps stay matrix 45, routes 300, traffic 150, address checks 160, places 250,
solar 150. Every widget paints a labeled "Typical example" first, names `Google Maps` with `translate="no"` and prints the credit line inside
the same box. Typed text goes to the endpoints by POST, never in a URL.
