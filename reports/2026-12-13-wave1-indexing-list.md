# 2026-12-13 · Wave 1 · Search Console "Request Indexing" priority list (aivoiceagency.ai)

Brand: AI Voice Agency. Paste each URL into Search Console > URL Inspection > Request Indexing, in this order.
Every URL below is in `sitemap.xml` and returns the canonical form shown (no trailing slash on city hubs, trailing slash on `/tools/`).

| # | URL | Why it is here |
|---|---|---|
| 1 | https://aivoiceagency.ai/ | New 2027 homepage (swapped Dec 11) |
| 2 | https://aivoiceagency.ai/milwaukee | City hub, biggest Wisconsin market |
| 3 | https://aivoiceagency.ai/green-bay | City hub |
| 4 | https://aivoiceagency.ai/west-bend | City hub, home county |
| 5 | https://aivoiceagency.ai/madison | City hub |
| 6 | https://aivoiceagency.ai/waukesha | City hub |
| 7 | https://aivoiceagency.ai/tools/service-area-checker/ | Free tool, first in the footer tool row |
| 8 | https://aivoiceagency.ai/tools/missed-call-csr-calculator/ | Free tool, second in the footer tool row |
| 9 | https://aivoiceagency.ai/tools/replace-phone-tree-keep-number/ | Free tool, third in the footer tool row |
| 10 | https://aivoiceagency.ai/tools/servicetitan-after-hours-calls/ | Free tool, fourth in the footer tool row |

Notes
- "Top 4 tools" = the first four in the homepage footer's Free tools row (the tools went live Dec 12, so Search Console has no click data yet to rank them by).
- Search Console allows roughly 10 to 12 manual requests a day per property, so this list fits one day.
- City hubs 2 to 6 are also Wave 1 theme pages: request them again after the Wave 1 branch merges, so Google re-crawls the new look.
- Sweep run Dec 13 2026 on branch `claude/wave1-subpages-1213`: "without per-minute" / "no per-minute" (case-insensitive) across 178 served .html pages, 257 JSON-LD blocks, `llms.txt`, `llms-full.txt`, `ai100x/llms.txt`, `ai100x/llms-full.txt` = **0 hits**. Nothing to fix.
