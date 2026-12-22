---
name: principal-seo-aeo-audit
description: Use for any search or AI-answer work on aivoiceagency.ai, ai100x.ai or aichauffeur.ai - auditing pages, adding page depth, titles, FAQ or schema, internal links, llms files, or getting pages back into Google.
---

# Principal SEO + AEO audit

One pass that says what is wrong, fixes it at the source file, and proves it. Same skill in both repos.
`CLAUDE.md` wins every conflict: offer words, black-box law, privacy, one brand per page, video law.

## 1. Look first (reads files, never the network, $0)

    python3 scripts/seo_full_audit.py            every page: hard fails, soft notes, totals
    python3 scripts/seo_full_audit.py --links    who links to each page, fewest first
    python3 scripts/seo_quality_audit.py         word count, overlap with other pages, table, capsule, Offer

A hard FAIL blocks the merge. A NOTE is a judgment call: fix it or say why it stays.

Then read Search Console before you pick pages: clicks and views by page for the last 28 days against the
28 before, plus the index state of the pages that lost views. Put the dates of Google's own updates next to
any drop. Same dates are timing, not proof. Never write "Google did this" without a source.

## 2. What a finished page has

| Part | Rule |
|---|---|
| Title | 50 to 60 characters, the words owners type. No phone digits. Never change a title that is winning (`/milwaukee`, `/madison`) |
| Description | 130 to 155 characters, price in it on money pages |
| Quick answer | 45 to 55 words near the top. Direct answer first, offer line, one tap-to-call link |
| Depth | 450+ words in the HTML. Extra words sit in closed native `<details>`, under 60 visible words a band |
| Own words | Under 65% the same as any sister page. City pages name real local places, codes and jobs |
| Table | A real `<table>`. Compare columns name a type of service, never a company |
| FAQ | Every question and answer in FAQPage is on the page, same words |
| Call | Transcript in the HTML next to the player, AudioObject with the real length and one shared `@id` |
| Links | At least three from the body of other pages on the same site |
| Date | "Last updated" only when the words were really checked again |

## 3. Fix at the source, never by hand in 40 pages

| Change | Tool |
|---|---|
| Quick answer, table, FAQ, Offer | words in `tools/depth27.json`, then `tools/depth27_mount.py --write` |
| Same-site link blocks | `tools/mesh_w3.py --write` |
| Tables on phones | `tools/stack_tables.py --write` |
| Date line | `tools/last_updated.py --write` |
| Header, footer, cache tokens | `tools/stamp.py` (aivoiceagency repo), `tools/stamp_chauffeur.py` (aichauffeur repo) |
| Entity graph | `scripts/entity_schema.py` |
| `brand-facts.json`, all three sites | `scripts/brand_facts.py --write` in the aivoiceagency repo |
| `llms-full.txt` | `scripts/llms_full.py` in the aivoiceagency repo; by hand in aichauffeur |

Each mount tool has `--check`: 0 pages to write means the pages match the words file.

## 4. Lines that never move

- True and checkable, or it does not ship. No made-up number, review, client or result. A figure needs a source on the page.
- Say what the product does. No company names in a comparison. No refund promise.
- `VideoObject` 0, `Person` 0, visible clock hours 0, founder last name 0, our own tool names 0.
- `/proposal/*` and `/site/*` stay shut. 12 files at most in `api/`.
- Links stay on the site the visitor landed on.
- No keyword stuffing and no word-swap city pages. If two pages say the same thing, make one of them say more.

## 5. Prove it, then merge

    python3 tools/blackbox_guard.py              0/0
    node scripts/llms-verify.mjs --local         GREEN (llms lines match the pages word for word)
    node tools/faq-schema-verify.mjs             GREEN
    python3 scripts/entity_schema.py --check     0 to touch
    python3 scripts/seo_full_audit.py --gate     exit 0
    node scripts/stamp-sitemap.mjs --check       only pages whose own words changed move their date

In aichauffeur also run `tools/words-guard.py` and `tools/call-guard.py`. Then a real browser at 390 and 1440:
0 console errors, 0 sideways scroll, and look at the pages with your own eyes.

After the merge: `node scripts/llms-verify.mjs --live`, then one IndexNow ping with only the changed pages.
Never submit the same list twice. Log the merge SHA, the SHA before it and the `git revert` line.
