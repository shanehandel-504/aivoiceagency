# Morning Brief email · template v1 · Dec 3 2026

One HTML email, built once. Shane's daily brief and every client's daily brief come from this same file.

## Files
- `template.html` · the email. Tables and inline styles only, 600 px wide, phone first, dark CIRCULANT look.
- `sample-data.json` · Shane's real numbers for Thu Dec 3 (both brands). The shape every brief must follow.
- `render.js` · fills the template with a data block. Plain JavaScript, no packages.
- `envelope.gif` · our own opening-envelope mark (520 x 240, shown at 260 x 120, 33 KB, plays once). First frame is a clean closed envelope, so Outlook still looks finished.
- `make_envelope.py` · rebuilds the GIF (Python + Pillow).

## Make a client copy
1. Copy `sample-data.json` to `clients/<client>.json`.
2. Change: `for_line`, `money_move`, the `brands` list (one card per business line, its own `accent` color), `systems`, and `footer` buttons.
3. Optional client logo: point `envelope_url` at the client's own header image (520 x 240, dark background baked in).
4. Never touch `template.html` for a client. Same file for everyone.

## Data rules
- Every number is read from a real source, or the tile says `not checked`. Missing data never becomes 0.
- Status words: `working` (green `#2EE6A8`), `broken` (red `#FF3B4E`), `not checked` (gray `#8A93A6`). Never amber.
- Plain words, sixth to seventh grade. No IDs, no phone numbers or emails of prospects.
- Waiting items carry their own button link, most money first.

## Sending (n8n)
- Code node: `fill(templateText, data)` from `render.js`. Gmail node: type HTML, subject from `data.subject`.
- Turn OFF "Append n8n attribution" so the email ends with "AVA Team".
- Keep the filled HTML under 80 KB (Gmail clips near 102 KB). Today's sample: 26 KB.
- Dark mode: `<meta name="color-scheme" content="light only">` keeps the dark look in iPhone Gmail (2026 update). No gradient tricks.

## Check before turning on the schedule
One test send to Shane only. Open on iPhone Gmail with the phone in light and in dark mode, and with images off. All buttons open. Old plain email keeps running one week as backup.
