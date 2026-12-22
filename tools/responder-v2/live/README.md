# Live responder and Approve & Send (n8n source)

Two n8n workflows. Both were created switched off and unpublished on Dec 22 2026. Neither has ever run in n8n.
The rules and the words are not here. They live on our server: `api/_hq/responder-core.js` (rules, house lines) and `api/_hq/responder-desk.js` (the steps these files call).

| File | Workflow | n8n id | What it does |
|---|---|---|---|
| `responder.sdk.js` | `WF-AVA-LIVE-LLM-RESPONDER-v2.2-LIVE · STAGE-A` | `5SkBupsmRml8j4mK` | A message comes in. Stops our follow-ups, reads the CRM, asks our server, saves a card, a note and tags. Has no step that sends. |
| `sender.sdk.js` | `WF-HQ-APPROVE-SEND-v1` | `rYD7z7Gl6YrrhXSp` | The owner taps Approve on `/hq/`. Claims the card once, stops test cards, takes a last look, sends one reply, reports back. |

## Before anyone switches one on

- The server part must be live first. Both workflows only ask it what to do.
- The owner's typed yes comes first, once for the responder and once for the sender.
- n8n Variables used, by name: `HQ_FEED_URL` `HQ_FEED_SECRET` `RESPONDER_SHARED_SECRET` `OUR_NUMBERS` `OWNER_ALERT_CONTACT_ID` `AI_PAUSED_UNTIL_FIELD_ID` `OWNER_SMS_FROM` `AIC_SMS_FROM`. Check that all eight are filled. The sender refuses to send without the owner id, our numbers or a from number. The responder answers 401 without its secret and 503 without the server address, but a blank owner id, numbers list or pause field only makes it draft for people it should skip.
- Test with a `ZZ-TEST` message and a made-up number. A test makes no note, tag, stop row or Do Not Disturb, and its card can only reach the stand-in.

## Changing a workflow

Edit the file, run the tests, then update the same workflow id in n8n. Do not edit in n8n only: this file is the source.
`MODEL_ID_HERE` and `MODEL_NAME_HERE` in `responder.sdk.js` are placeholders. Fill them in the update call, not in the file.

    node --test tools/tests/responder-desk.test.mjs

The tests read both files and run them offline with stand-in tables. Nothing goes over the network.

## Rolling back

1. Responder: point the CRM webhook back at the old address, then switch `5SkBupsmRml8j4mK` off. The old one, `WF-AVA-LIVE-LLM-RESPONDER-v2.2-STAGE-A` (`a5xLmTcG7KQ4aysA`), was left on and was not changed.
2. Sender: switch `rYD7z7Gl6YrrhXSp` off. From that moment nothing can leave from the board.
3. Server: `git revert` the commit that added `api/_hq/responder-desk.js`. The old responder does not use it.
