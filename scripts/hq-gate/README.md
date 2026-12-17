# /hq/ gate (AVA HQ owner app)

Local, $0, no outside calls. The mock server mirrors the hosting routes for `/hq/`, `/api/hq`, `/api/domain-check`
and `/site/<slug>`, and fakes every Pulse check. It never POSTs `/api/callback` (a POST there rings a phone).

    node scripts/hq-gate/server.js &          # http://localhost:8765, test passcode 246810 (local only)
    node scripts/hq-gate/gate.js              # Chromium 390x844 + 1440x900, prints JSON, PNGs in scripts/hq-gate/shots

Live run: `BASE=https://aivoiceagency.ai PIN=<real passcode> node scripts/hq-gate/gate.js` (never commit the passcode).
Pass = status 200, noindex header, blank locked page, 0 console errors, 0 sideways scroll, contrast 6.2:1 or better.
