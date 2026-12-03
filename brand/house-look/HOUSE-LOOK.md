# AVA House Look v1 · Dec 3 2026

Shane, Dec 3: the realtor portal polish is the house look for everything new. Emails, PDFs, newsletters, portals, one-pagers. Build from this kit so every new thing looks finished the first time.

Source: `portal-template/portal.css` v2.2, values copied exactly. Lock doc: TEMPLATE-AVA-EMAIL-LOOK-v1. Look at every block: `/brand/house-look/gallery.html`.

**The website is not in this lane.** aivoiceagency.ai marketing pages keep CIRCULANT (Space Grotesk, flat, square corners). House look is for the things we send and the private pages we hand to one person.

## Start from

| Making | Start from |
|---|---|
| Client portal | `portal-template/` (already on this look). New portal = folder + `window.PORTAL` block. |
| Web page for one person, one-pager, web newsletter | Link `house-look.css`, wrap the page in `<body class="hl">`, use the `.hl-*` classes. |
| PDF | Same page as above + `print.css` after it. Print from Chrome: Letter, background graphics ON. |
| Email (brief, newsletter, follow-up) | Copy the shell and the blocks from `email-snippets.html`. Daily brief: `tools/email-brief/template.html`. |

Fonts line for every web file:
`<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@600;700&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">`

## The blocks

`.hl-card` (gray card, white mixed into the black, lit top edge, soft deep shadow) · `.hl-card--raised` · `.hl-card--on` (picked) · `.hl-goal` (card with the glowing left edge) · `.hl-note` · `.hl-num` (raised number circle) inside `.hl-step` · `.hl-btn` (pill, main) · `.hl-btn--ghost` · `.hl-label` · `.hl-chip` · `.hl-field` · `.hl-rail` (the one floating light) · `.hl-sendbar` (sticky Send bar).

## Do

- Black page `#0A0A0F`, gray cards on it. Plus Jakarta Sans headings, Inter body.
- One main button per screen or per email. Pill shape, at least 44px tall.
- Cyan for one action or one light at a time. Green only when something is done. Red only for a real problem.
- Numbers in circles only when the order is real.
- Every link has a way back: a Back link, the site link, or the 414-240-8930 line in the footer.
- Every email gradient sits on a solid color (`bgcolor`), so it still looks right when the gradient is dropped.
- Test at 390 wide before it goes out. No sideways scroll. Words readable on a phone.
- Plain words, grade 5 to 7. "AVA", never "she". "Set" or "decided", never "locked".

## Don't

- No amber, no gold, no orange. No violet.
- No Space Grotesk on these surfaces.
- No emoji as icons. Use the line icons (1.5 stroke).
- No made-up numbers, quotes or results.
- No second main button. No badges for decoration.
- No form box without a visible label.
- Don't edit `house-look.css` for one client. Client changes go in that client's own file.
- Don't use this kit on aivoiceagency.ai marketing pages.

## Check before it ships

1. Opened at 390 wide and at desktop. Looked at, not guessed.
2. Body text contrast 4.5:1 or better.
3. Every link opens, and there is a way back.
4. Email: one test send to Shane only, iPhone Gmail light and dark, images off.
5. PDF: no card split across two pages, background is dark on every page.
