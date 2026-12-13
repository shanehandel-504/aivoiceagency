# ai100x.ai · Search Console DNS check + Maps key quota · one page

Dec 12 2026 · Thread 3. Shane does part A once (about 5 minutes). Part B is a look-and-confirm.

## A. Put ai100x.ai in Google Search Console (DNS TXT)

1. Open Google Search Console. Tap the property menu (top left), then **Add property**.
2. Pick **Domain** (left box). Type `ai100x.ai`. Tap **Continue**.
3. Google shows one line that starts with `google-site-verification=`. Tap **Copy**.
4. Open the place that holds the DNS for ai100x.ai (the same login where aivoiceagency.ai's DNS lives). Add a record:
   - Type: `TXT`
   - Name / Host: `@` (or leave blank)
   - Value: paste the line from step 3
   - TTL: leave the default
5. Save. Go back to Search Console and tap **Verify**. If it says not found yet, wait 10 minutes and tap Verify again. DNS can take up to an hour.
6. After it turns green: left menu **Sitemaps**, type `sitemap.xml`, tap **Submit**. The full address is `https://ai100x.ai/sitemap.xml`.
7. Leave the TXT record in place for good. Removing it un-verifies the site.

Already done in the repo, ready the moment the PR is live:
- `https://ai100x.ai/robots.txt` (search and AI crawlers welcome, points at the sitemap)
- `https://ai100x.ai/sitemap.xml`
- `https://ai100x.ai/llms.txt` and `https://ai100x.ai/llms-full.txt`
- the IndexNow key file at the site root

After go-live, the three sitemaps to resubmit in Search Console:
- `https://aivoiceagency.ai/sitemap.xml`
- `https://aichauffeur.ai/sitemap.xml`
- `https://ai100x.ai/sitemap.xml`

And one command pings Bing and the answer engines for all three sites (dry run without `--send`):
`python3 tools/indexnow_ping.py --send`

## B. Google Maps key: keep it inside the free tier

The key is already stored in the secrets vault as `GOOGLE_MAPS_API_KEY`. Nothing to buy.

1. **Vercel, all three projects** (aivoiceagency, aichauffeur, ai100x): Settings > Environment Variables has `GOOGLE_MAPS_API_KEY` for Production and Preview. No key on a project means the map box runs in its $0 preset mode there, so nothing breaks.
2. **Google Cloud > APIs & Services > Credentials > the key > Website restrictions**: only these three sites may use it: `https://aivoiceagency.ai/*`, `https://aichauffeur.ai/*`, `https://ai100x.ai/*` (plus the `www.` form of each).
3. **Same screen > API restrictions**: only the Maps APIs the map box calls. Everything else off.
4. **Google Cloud > APIs & Services > each Maps API > Quotas**: set a requests-per-day cap on each one, low enough that a busy day stops at $0 instead of running a bill.
5. **Google Cloud > Billing > Budgets & alerts**: one budget on the project with an email alert at the first dollar.
6. The site adds its own guard on top: the address check answers at most 15 lookups an hour per visitor, then falls back to the preset map.

Two secret names to tidy in the vault (names only, no values here): the CRM token is stored as `GHL_PIT`; the empty `GHL_PRIVATE_INTEGRATION_TOKEN` row is a duplicate name for the same thing and can be removed or pointed at the same value. `N8N_BASE_URL` is an empty row: fill it with the automation server's base address or remove it. No code in this PR reads either empty row.
