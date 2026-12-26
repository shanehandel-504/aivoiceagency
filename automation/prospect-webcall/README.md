# Browser Talk Live call ceiling (WF-PROSPECT-WEBCALL-v1)

Owner order, Dec 25 2026 (v11.2): a browser Talk Live call may run 12 minutes. It was 5.

What changed on Dec 25 2026 (evening, CT), one additive step and nothing else:

- A Code node named `Call Cap 12 Min` now sits between `Build Call` and `Create Web Call`.
  It sets `req.agent_override.agent.max_call_duration_ms` to `720000` and passes everything else through.
- Same agents, same pinned agent versions, same gate (25 a day, hourly caps), same reply shape. No prompt was touched.
- Published as the version named "Browser call cap 12 minutes". Read back after the publish: the live version is that one.
- Runs in the 24 hours before the change: 0. No test call was fired (a call costs talk time).

The page side matches: `assets/js/tap-talk-2027.js` (`CAP_MS`), `assets/ask-band/future-console.js` and
`preview-living-box/living.js` (`CALL_MS`) all read 12 minutes and show "Continue by typing" at the ceiling.

Rollback, one step: in the workflow's version history, publish the version just before "Browser call cap 12 minutes".
That puts the 5-minute ceiling back. The page timers can stay at 12 (the server ends the call first).

Not changed: `WF-TRY-WEBCALL` (the aichauffeur.ai `/try` page) and the Stripe day-one workflow, which stays inactive and in test mode.
