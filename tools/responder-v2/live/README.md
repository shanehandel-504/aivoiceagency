# Live responder and Approve & Send (n8n source)

Two n8n workflows, both created on Dec 22 2026. The responder is on since Dec 23 2026, 2:13 AM Central: it writes drafts and has no step that sends. Its first five `ZZ-TEST` messages ran clean. The sender is off and has never run.
The rules and the words are not here. They live on our server: `api/_hq/responder-core.js` (rules, house lines) and `api/_hq/responder-desk.js` (the steps these files call).

| File | Workflow | n8n id | What it does |
|---|---|---|---|
| `responder.sdk.js` | `WF-AVA-LIVE-LLM-RESPONDER-v2.2-LIVE · STAGE-A` | `5SkBupsmRml8j4mK` | A message comes in. Stops our follow-ups, handles an opt-out, reads the CRM, asks our server, saves a card, a note and tags. Has no step that sends. |
| `sender.sdk.js` | `WF-HQ-APPROVE-SEND-v1` | `rYD7z7Gl6YrrhXSp` | The owner taps Approve on `/hq/`. Claims the card once, stops test cards, takes a last look, sends one reply, reports back. |

## How an opt-out is handled

1. The Guard spots a plain STOP by itself, before our server is called. The row goes on the shared stop list and Do Not Disturb goes on right away, even when the server is down or the hourly limit is reached.
2. Any other clear wording is found by the server's first read. The same steps run before the 4-second wait.
3. Each try is checked: the saved row must come back with its own id, and the CRM must answer 2xx. Up to three tries. The note says only what really happened.
4. The last step, `Raise the alarm`, ends the run in an error when something that matters failed. The error workflow then tells a person.

At the end of a run the responder deletes its own `in` rows of the same contact once they are 48 hours old. It never deletes a `pause` row, because that row is the proof that a 24-hour pause is over, and it never deletes from the stop list.

## Before anyone switches one on

- The server part must be live first. Both workflows only ask it what to do.
- The owner's typed yes comes first, once for the responder and once for the sender.
- n8n Variables used, by name: `HQ_FEED_URL` `HQ_FEED_SECRET` `RESPONDER_SHARED_SECRET` `OUR_NUMBERS` `OWNER_ALERT_CONTACT_ID` `AI_PAUSED_UNTIL_FIELD_ID` `OWNER_SMS_FROM` `AIC_SMS_FROM`. Check that all eight are filled. `AI_PAUSED_UNTIL_FIELD_ID` was empty on Dec 23 2026, so the responder falls back to the id of the contact box "AI paused until" written in `Pack for the desk`. The sender refuses to send without the owner id, our numbers or a from number. The responder answers 401 without its secret and 503 without the server address, but a blank owner id, numbers list or pause field only makes it draft for people it should skip.
- Test with a `ZZ-TEST` message and a made-up number. A test makes no note, no tag and no Do Not Disturb, and its card can only reach the stand-in. A test STOP does leave one row on the stop list, marked `test = true`. When it is not clear if a message is a test, it is treated as one.

## Changing a workflow

Edit the file, run the tests, then update the same workflow id in n8n. Do not edit in n8n only: this file is the source.
`MODEL_ID_HERE` and `MODEL_NAME_HERE` in `responder.sdk.js` and in `tools/gmail-drafter/live/drafter.sdk.js` (the Gmail drafter, `AcE8QvOwEHMSWyHB`) are placeholders. The real values are set in the workflows. Leave that field alone in an update, and never copy it into a file.
A step's own "retry" setting works only when the step reports an error. So a web step that retries has `neverError: false`, and a table step is checked and tried again by the wires.

    node --test tools/tests/responder-desk.test.mjs tools/tests/mail-desk.test.mjs tools/tests/pr240-bugs.test.mjs
    node tools/responder-v2/live/drill.mjs <a folder outside the repo>

The tests read all three files and run them offline with stand-in tables. Nothing goes over the network.
The drill sends 21 made-up `ZZ-TEST` messages through all 8 channels and the Gmail drafter to a local copy of the board, takes pictures, writes `drill-proof.json` and clears its own cards. The model's words in it are stand-ins and are labeled so.

## Rolling back

1. Responder: point the CRM webhook back at the old address, then switch `5SkBupsmRml8j4mK` off. The old one, `WF-AVA-LIVE-LLM-RESPONDER-v2.2-STAGE-A` (`a5xLmTcG7KQ4aysA`), was left on and was not changed.
2. Sender: switch `rYD7z7Gl6YrrhXSp` off. From that moment nothing can leave from the board.
3. Server: `git revert` the commit that added `api/_hq/responder-desk.js`. The old responder does not use it.
