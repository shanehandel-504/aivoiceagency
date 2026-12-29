# PORTAL TEMPLATE — how to make the next client portal in under 10 minutes

Built Dec 2 2026 (run ava-tonight-pages, FIX-2). First page on it: `/tanya-boruch/`.
Every portal shares two files and never copies them:

| File | What it is |
|---|---|
| `portal-template/portal.css` | the look: template v2 (see the v2 section at the bottom) |
| `portal-template/portal.js` | everything that moves: pick menu or to-do cards, scroll light, Record, Add files, PDF viewer, Send bar |
| `portal-template/pdf-pages.py` | turns the client's PDF into page pictures for the in-page viewer |
| `api/portal.js` | relay to n8n "AVA portal intake" (`FZ2u4fMrnuptD1eq`); the n8n URL lives only in Vercel env `PORTAL_INTAKE_URL` |

A new portal = **one new folder + one data block**. Nothing else is written.

## The steps

1. **Pick the address.** `first-last`, lower case, e.g. `jane-doe`. This is also the portal `key`.
2. **Make the Drive folder** for the client's uploads (Shane's Drive, any name). Copy its id from the URL.
3. **Add one line to n8n.** Open "AVA portal intake" → `Config` node → add `'jane-doe': '<folder id>',` inside `FOLDERS`.
   Export the workflow first (n8n-guard: the export is the rollback), then save and publish.
   Do this before anyone gets the page: since Dec 28 2026 a key that is not in `FOLDERS` is turned away and nothing is
   saved, so a client's file can never land in another client's folder.
4. **Copy the page.** `cp -r tanya-boruch jane-doe` (only `index.html` and the `pdf/` folder are needed) and delete the old `pdf/*.jpg`.
5. **Make the PDF pages.** Put the client's PDF somewhere served (e.g. `/jane/ideas.pdf`), then from the repo root:
   `python portal-template/pdf-pages.py jane/ideas.pdf jane-doe/pdf` — paste the printed list into `pdf.pages`.
   No PDF? Set `pdf: null` and the card disappears.
6. **Fill the data block** in `jane-doe/index.html` (the only part that changes):

   | Field | Fill with |
   |---|---|
   | `key` | the folder name, exactly (`jane-doe`) |
   | `storage` | a new short key, e.g. `jd-portal-v1`. Never change it after the page is live, or her saved ticks disappear |
   | `title`, `lede` | the client's greeting and the one-paragraph how-to. Words go through Shane (Tower + banned list) |
   | `pdf` | `{ title, file, download, pages }` |
   | `items` | one `{ slug, t }` per to-do line. `slug` names the files: line 8 + slug `open-house` → `08-open-house-photo-1.jpg`, `08-open-house-voice-1.m4a` |
   | `free` | the last open box (`anything-else`) |
   | `filesTitle`, `filesHint` | the bottom drop area words |
   | `doneLine` | what shows after Send |
   | `phone` | `414-240-8930` (the only public line) |

   Also change `<title>` if wanted. Keep `<meta name="robots" content="noindex,nofollow,noarchive">`.
7. **Hide it from Google.** In `vercel.json` add the two header rules for `/jane-doe` and `/jane-doe/(.*)` (copy the
   `/tanya-boruch` pair). Never add the page to `sitemap.xml`, `llms.txt`, `tools/stamp.py` or any nav.
8. **Test before anyone sees it.** Push to a preview branch, open `<preview>/jane-doe/?zz=1` on a phone:
   type one answer, Record a few seconds, Add a file on one line, drop one file at the bottom, open and close the PDF, Send.
   Check the Drive folder: the files plus a doc titled `ZZ TEST · Portal: ...`, shared to shane@aivoiceagency.ai.
9. **Ship** to main with explicit paths only (`git add jane-doe vercel.json`; never `git add -A`). Bump `?v=` on the two
   template links only when `portal.css` / `portal.js` changed.

## How it behaves (so you can answer the client)

- Ticks and typing save on her phone as she goes (localStorage). Files and voice notes go to Drive the moment she picks
  or stops them, with a bar per file; Send waits for anything still going, then files the typed answers as one Google Doc
  and Drive emails Shane a "shared with you" notice.
- Each card shows TO DO, ANSWERED (typed or a file sent) or DONE (ticked). The ring counts ticks.
- The PDF opens inside the page as pictures (works on iPhone Safari, which only shows page 1 of a PDF in a frame),
  with "← Back" and "Download". The phone's own Back button closes it too.
- `?zz=1` marks the Send as a ZZ TEST in the doc title. Without it the Send is real.
- Mic refused or no recorder: one red line, typing still works. Recording stops on its own at 15 minutes.

## Changing the template

A change to `portal.css` or `portal.js` changes every live portal at once. Render every live portal at 390 and 1440
before pushing, and bump `?v=` in each portal's two links in the same commit.

## Optional blocks (added Dec 2 2026, Tanya v2)

| Field | What it draws |
|---|---|
| `plan` | `{ eyebrow, title, hint, steps:[{t,d}], foot }` drawn right after the header as numbered cards (the game plan). Leave it out and nothing shows. |
| `links`, `linksTitle` | the "Talk to us" block before the footer. Leave `links` out and every portal shows the three defaults (Book a time with Shane, Call AI Voice Agency, Try AI Chauffeur). `links: false` hides it. Each link `{ t, d, href }`; web links open in a new tab, `tel:` links dial. |
| `listTitle`, `listHint` | the heading and one line over the to-do cards. |


## Template v2 (Dec 2 2026, LOADER-TANYA-v4) · the locked look

**Look (portals only; websites keep CIRCULANT fonts):** Plus Jakarta Sans 600/700 headings, Inter 400/500/600 body. Every
portal page loads `family=Plus+Jakarta+Sans:wght@600;700&family=Inter:wght@400;500;600`. Dark #0A0A0F, cyan only on the
rail tip, active dot, focus and the main button; green for done. Shaded cards (14px), thin 1.5px line icons, no emoji.
Scroll light: side rail with one dot per section on desktop (over 900px), a 2px top line + "2 / 5 · Section" pill on a phone.

**Two modes, one template** (`mode`):

| Field | pick (prospect) | work (client, default) |
|---|---|---|
| `client` | "Prepared for [client] · AI Voice Agency" lockup | same |
| `goal` | small box under the greeting | optional |
| `plan` | short stages (keep to 3) | optional |
| `menu` `[{id,t,d}]`, `menuTitle`, `menuHint`, `pickLabel`, `pickedLabel` | numbered menu with "I want this" taps. Ids are stable and match the email numbers | not shown |
| `next` `{title, steps:[...]}` | what happens after she picks | not shown |
| `items` | not shown (kept for later) | the to-do list, one open at a time on a phone |
| `free` | open box with Record | same |
| `files` | hidden unless `files:true` | drop zone shown unless `files:false` |
| `sendLabel`, `doneLine` | Send button and the line after Send | same |

**To-do line kinds** (`items[].kind`): `ask` (default: one answer box with Record built in), `file` (adds Add files),
`access` (one "I sent the invite" tap; `tap`, `doneLabel` change the words). Optional `d` (one line under the title),
`file:true` on an ask line, `placeholder`. Answered = done; there is no separate done tick. Send works part way.

**Moving a prospect to client:** change `mode` to `"work"`, keep only the lines for what they picked. Keep `storage`.

**Test:** `?zz=1&mode=work` (or `mode=pick`) previews the other mode with its own test storage, and marks Send as ZZ TEST.
Local: `python -m http.server 8765` in the repo, then `PASTE\ava-tanya-pick\build\shoot.py http://localhost:8765 <outdir>`
(both modes at 390 and 1440, console errors, links, sideways scroll; /api/portal is stubbed).

**v2.1 (Dec 2, 9:50 PM):** depth polish on every box, button and heading. Phone shows a slim cyan rail on the left (no pill). Default Talk to us cards: Book a time with Shane, Visit AI Voice Agency (aivoiceagency.ai, they call from the site), Visit AI Chauffeur. No phone line in the footer; set `foot` to add a line. Template links use `?v=tpl21`.
