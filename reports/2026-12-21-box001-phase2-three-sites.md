# BOX-001 Phase 2 · three distinct Screen-1 sites · Dec 21 2026

Shane's GO BUILD, 5:46 PM CT. Baselines: aivoiceagency `main` 51cf09a5 · aichauffeur `main` 5c2fccb.
Spend $0.00 · 0 voice edits · 0 video frames · 0 sends · 0 file deletions · 12 `api/` functions.
Squash SHAs, main-before SHAs and the one-line reverts are at the top of 00-SHARED-NOTES, in the sync feed and in
`00-LIVE-BRAIN/2026-12-21-BLUEPRINT/BOX-005-BOX001-BUILD-AND-ROLLBACK-LOG.md` (they do not exist until the merge).

## What a visitor now sees

- **aivoiceagency.ai** · warm-white page. Headline "Answers Every Call. Books the Job." A Voice Capsule: one recorded call to play,
  three rule chips that slide the outcome into a "Setup example" card, and "Call My Phone in 5 Seconds". Band 2 asks "Is the
  Caller in Your Area?" with four 1-tap towns, a typed address or ZIP, an optional own-shop address and a `Google Maps` credit.
- **aichauffeur.ai** · dark obsidian and gold page. Eyebrow "For limo and black-car owners". Headline "Quotes Your Rates. Books
  Reservations." A dark-map Route and Rate Simulator: 1-tap trips, a gold route line that draws once, a ticking Sedan example
  fare, "Show Tolls and the Empty Drive Back", the labeled example flight line, and the 414-775-0019 call bridge. `id="hear"`
  stays on the recorded-calls band, so `/videos` still lands there.
- **ai100x.ai** · pearl page with a dark navy Command Deck. Headline "Answers Every Location. Calls Leads Back." Type a business
  name (Google Places lookup after 2 letters), watch a three-branch call-routing trace, optional live drive times and a rooftop
  check for roofing and solar picks, then the 5-step callback preview and the cell-number callback.

## Shared kit (three identical copies: `assets/`, `ai100x/assets/`, aichauffeur `assets/`)

`css/aurora-2027.css` · `js/aurora-governor.js` · `css/tm-cards-2027.css` · `css/home-screen1-2027.css` · `js/home-screen1-2027.js`.
One focal light per screen (6 to 10 percent, 8 second breath, 32 second color turn, 1.6x only during real audio, a browser call
or a live Google check, still under reduced motion). Text-message bubbles and `+` pill drawers. Fewer than 60 words per band.
Idle loops parked with an `animation:none` block at the end of the stylesheet that owned each one. The four-color finish
switcher is off `/site/` and off the three aichauffeur fleet pages.

## Endpoints (no new files)

`api/maps-quote.js` and `api/maps-twist.js` only. Caps unchanged: matrix 45, routes 300, traffic 150, address checks 160,
places 250, solar 150 (tolls 30 and weather 250 untouched). Places, matrix and solar counters now use the shared store.
Inputs are checked before a cap unit is spent. Typed text goes by POST. `node tools/box001-maps-check.mjs`: 89 of 89, 0 network calls.

## Mesh, sweep and QA fixes

- "I run…" row on all three roots with `?utm_source=<ava|aic|ai100x>&utm_medium=cross_brand&utm_campaign=box001`.
- Mid-page bridges: AVA jobs band and `/ground-transportation` to AI Chauffeur · AVA price band to AI100X · AI100X `/book`
  "1 Location" tap to `aivoiceagency.ai/book`.
- 3-brand footer with "You are here", stamped on 106 AVA pages and 110 AI Chauffeur pages. Deal rooms untouched.
- `$250` sweep (`tools/box001-250-sweep.py`, dry run first): 145 AVA and AI100X files and 8 AI Chauffeur pages in lane. Left on
  purpose: the one client-gated FAQ answer on each `/pricing`, the llms lines, the two `CLAUDE.md` files and the six city
  pages with "$250 to $400" repair-price examples.
- Duet 5:23 PM residuals: limoexpress wording, the AI Chauffeur pricing FAQ heading, both titles, `/watch` wording,
  the AI100X research page line, `/overview` and its PDF source, `/book` keeps "2–4 Locations".
- Sitemap `<lastmod>` comes from the repo's commit hook: every page whose HTML changed in this build carries tonight's date
  (the footer stamp touched most pages), and untouched URLs keep their old date. 36 URLs had content changes beyond the footer
  (18 AVA, 8 AI100X, 10 AI Chauffeur); those are the ones sent to IndexNow.

## Post-call pages and emails

- `assets/portal-2027/portal.js` and `portal.css` (three copies): recording player first, "Your Call in 3 Quick Points",
  the closed "Read Every Word (Full Transcript)" pill, a hidden film slot, an on-tap Google map, the 3-Move Setup Game Plan
  and one "Book Your Discovery Call" button. `assets/video/explainer.json` is `approved: false` with empty slots.
- Three post-call automations carry the 3-line tonal email card with a plain-text twin. Rollback version ids are in BOX-005.

## Gates run before the merge

- `blackbox_guard` 0/0 and audio 0 (both repos) · AI Chauffeur `words-guard` and `call-guard` clean · `llms-verify --local` GREEN x3.
- JSON-LD on 164 changed AVA pages: 0 Person, 0 VideoObject (the one parse miss is `templates/city.html`, a template with merge fields).
- Left-PC Playwright, stand-in data: three homepages at wk390, wk360 and ch1440 pass status, console, network, sideways scroll,
  words, hero height (634 / 628 / 642 px at 390), one h1, tap sizes, at most 2 looping animations and 1 lit card per scroll
  stop, plus full tap-throughs. Eleven post-call pages pass all 33 renders.
- Measured contrast on the rendered pages: body text 7.0 or better on all three; button labels 4.83 (AVA, as specified),
  5.75 (AI100X), 7.26 (AI Chauffeur, obsidian on gold).

## Not shipped or not measured

- No live Google call was made by this build. Live answers were exercised only against stand-in data.
- The dark Google map style needs a Cloud map-style id; the drawn dark and gold sketch shows until `darkMapId` exists.
- Terms pages are unchanged. Draft wording waits in BOX-005 for Shane's words OK.
- The `/go/` landing-page stamper (`tools/stamp-go.py`, aichauffeur) reads its players from the old homepage markup; point it
  at a saved copy before its next run.
- `preview-simple/` copies keep the Dec 20 look on purpose.
