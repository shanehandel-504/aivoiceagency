# /hq/ gate (AVA HQ owner app)

Local, $0, no outside calls. The mock server mirrors the hosting routes for `/hq/`, `/api/hq`, `/api/domain-check`
and `/site/<slug>`, and fakes every Pulse check. It never POSTs `/api/callback` (a POST there rings a phone).

    node scripts/hq-gate/server.js &          # http://localhost:8765, test passcode 246810 (local only)
    node scripts/hq-gate/gate.js              # Chromium 390x844 + 1440x900, prints JSON, PNGs in scripts/hq-gate/shots

Live run: `BASE=https://aivoiceagency.ai PIN=<real passcode> node scripts/hq-gate/gate.js` (never commit the passcode).
Pass = status 200, noindex header, blank locked page, 0 console errors, 0 sideways scroll, contrast 6.2:1 or better.

Inbox checks (BOX-008): the mock server seeds five Inbox cards in memory (text, site form, unknown channel, a running 24-hour AI pause,
a Gmail draft). `inbox` in the output lists what the tab showed. `poll.pass` must be `true`: with the page clock stopped, the app reads
the feed once at unlock, once every 30 seconds on every tab, never on a plain tab switch, never while hidden or locked, and once on
coming back. The gate exits 1 when that fails.
