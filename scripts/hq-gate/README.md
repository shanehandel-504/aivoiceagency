# /hq/ gate (AVA HQ owner app)

Local, $0, no outside calls. The mock server mirrors the hosting routes for `/hq/`, `/api/hq`, `/api/domain-check`
and `/site/<slug>`, and fakes every Pulse check. It never POSTs `/api/callback` (a POST there rings a phone).

    node scripts/hq-gate/server.js &          # http://localhost:8765, test passcode 246810 (local only)
    node scripts/hq-gate/gate.js              # Chromium 390x844 + 1440x900, prints JSON, PNGs in scripts/hq-gate/shots

Live run: `BASE=https://aivoiceagency.ai PIN=<real passcode> node scripts/hq-gate/gate.js` (never commit the passcode).
Pass = status 200, noindex header, blank locked page, 0 console errors, 0 sideways scroll, contrast 6.2:1 or better.

Inbox checks (BOX-008): `inbox` in the output lists what the tab showed. `poll.pass` must be `true`: with the page clock stopped, the app
reads the feed once at unlock, once every 30 seconds on every tab, never on a plain tab switch, never while hidden or locked, and once on
coming back. The gate exits 1 when that fails.

Inbox v2.2 checks: the cards are made by the real rules (`api/_hq/responder-core.js`) from made-up messages, so the screen meets the same
reason codes, drafts and labels a real message gets. Nothing is sent anywhere: a stand-in sender inside the mock server claims and reports.
The three sizes (360x800, 390x844, 1440x900) run at the same time, each on a mock server of its own (ports 8771 to 8773) that ends with the
gate. `SIZE=390` runs one size. The whole gate takes about a minute. It fails when:

- a card line we wrote holds a raw code (`topic:setup`, `not_booked`, "Whale"). `/__seed?set=why` makes one card for every kind of reason;
- a send goes out without its Undo on the screen (another channel picked, tab left, page hidden, app locked), or goes out twice;
- a STOP card or an opted-out person gets a big button, a Copy Reply or a place in the counts of replies that wait;
- a refused send does not say why in plain words, or a reply sent by hand cannot be marked as sent.

Closer deals check (BOX-009): `node scripts/hq-gate/closer-deals.js` runs its own mock on port 8766 with made-up businesses. It proves a
signed-out request to `/api/hq?op=closer-deals` gets 401 and no data, the locked page is blank, the three buttons copy plain text, and no
link holds a redirect wrapper. Live, no passcode: `BASE=https://aivoiceagency.ai node scripts/hq-gate/closer-deals.js --signed-out`.
The real deals live in the private lookup store under the key `closer_deals`, never in this repo.

Scope of Work and cashier check (BOX-018): `node scripts/hq-gate/closer-scope.js` runs its own mock on port 8767 with made-up status rows.
It proves a signed-out request to `/api/hq?op=closer-scope` gets 401 and no data, the form fills the one page, the page prints on one US
Letter sheet blank and filled, Refresh status, a tab switch and a return to the app repaint the status and floors without wiping typed words,
a failed read keeps the last good card, typed words are gone after Lock, and the words still load when the private store is down. Live, no passcode:
`BASE=https://aivoiceagency.ai node scripts/hq-gate/closer-scope.js --signed-out`. The words live in `api/_hq/scope.js`. The status rows
live in the private lookup store under the key `closer_cashier`, never in this repo.

Google and AI search numbers check (Dec 22 2026): `node scripts/hq-gate/ai-numbers.js` runs its own mock on port 8768. It proves the Pulse cards show a
figure only when its row in `api/_hq/config.js` (`aiSearch`) has the day it was read and its date range. To add a new read, change the row in
that file: `read`, `range`, `figs`, and `top`. Nothing found: `none`. Not readable: leave `read` out and say why in `why`.
The two Google cards read live, 28 days and read only, once `GOOGLE_CLOUD_SA_JSON` is in hosting; any miss keeps the saved row.

Voice recorder check (Jan 1 2027, Ticket 4): `node scripts/hq-gate/voice.js` runs nine groups in a real Chromium, each with its own server
(ports 8781 to 8789), browser, made-up passcode and made-up Google Drive. `ONLY=offline,desk` runs the named groups. About a minute, $0. It
records from a pretend microphone that plays a rising tone, so a lost or misplaced piece is heard in the finished file (this part needs
ffmpeg), and a real player in the page plays the joined files from the first moment to the last. It covers: no signal and no sign-in, the
browser killed mid-note, a call or a locked screen mid-note, a nearly full and a full phone, bad signal, Drive not connected, a changed
passcode, a sign-in that is over while the phone still has its cookie, two open windows, a last piece that comes late, one SIMULATED hour
(1,200 pieces), every state at four screen sizes with the Unlock key always on the screen, the tap-count cards, and the Inbox warning with
its 4-second Undo on made-up `zz-test-noop` cards. Nothing is sent or called. The card shows three counts: on the phone, uploaded, and
checked in Drive.
It is not an iPhone. These six stay open until they are run on the phone itself: 4.1 twenty minutes in airplane mode, 4.2 a real call
mid-note, 4.3 screen lock and app switch, 4.4 a hard page close, 4.5 a nearly full phone, 4.6 one hour. The server side has its own offline
test: `node --test tools/tests/hq-voice-recorder.test.mjs`. What the live site needs before a note can land in Drive is listed at the top of
`api/_hq/voice-recorder.js`, by setting name only.

Sign-in check (Dec 22 2026): `node scripts/hq-gate/sign-in.js` runs its own mock on port 8769 with a made-up passcode of a random size on
every run. It proves the keypad takes a code of any length up to twelve digits and never says how long the right one is, the Unlock key is on
the screen at every upright size and the page needs no scroll from 360 wide up, Enter sends the code, a wrong try and a wait are said in plain
words, and a device that is already in can make a ten-minute sign-in link for a new one while strangers are held off. It also covers Long code,
Remember off, Lock, a saved older page, and a banner that keeps up on every tab while the app stays open. The count itself has
its own offline test: `node --test tools/tests/hq-sign-in.test.mjs`. Never write the real passcode, its hash or its length in this repo.
