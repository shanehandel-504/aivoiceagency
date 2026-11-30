# Prospect page template (v5 pattern)

The pattern from `/tanya` v5. It is not linked from anywhere and carries `noindex, nofollow`.
Copy `index.html` to `/<slug>/index.html`, fill every slot, and add the four assets. One page per prospect, first name only.

## Slots

| Slot | What goes there |
|---|---|
| `{{SLUG}}` | Folder and URL path, lowercase, e.g. `jane` → aivoiceagency.ai/jane |
| `{{FIRST_NAME}}` | First name only. It shows in the nav ("For …") and the eyebrow ("…'s page") |
| `{{PAGE_TITLE}}` | `<title>` |
| `{{OG_TITLE}}` · `{{OG_DESCRIPTION}}` | Link preview text |
| `{{H1_LINE_1}}` · `{{H1_LINE_2}}` | H1, white line then cyan line |
| `{{LEDE}}` | One sentence under the H1 (hidden at 820 px and below) |
| `{{IDEAS_H2_A}}` · `{{IDEAS_H2_B}}` | Ideas section H2, plain part then cyan part |
| `{{IDEAS_INTRO}}` | Intro paragraph under that H2 |
| `{{DIAL_1}}`…`{{DIAL_3}}` and `{{DIAL_n_SMALL}}` | The three mild-to-wild dial boxes and their small lines |
| `{{IDEAS_JSON}}` | JS array of ideas: `[["01","Title","One-paragraph description",1], …]`. Write it as a JS literal |
| `{{TOP_THREE_INDEXES}}` | JS array of the three idea indexes shown first, e.g. `[0,1,3]`. The first two get the "Money now" tag |
| `{{REPLY_ASK}}` | The bold reply box line |
| `{{DEMO_SCENARIO}}` | What to ask the demo line about, in the "Hear a voice agent" box |
| `{{VIDEO_FILE}}` | Voice-note video file name inside `/<slug>/` (vertical 720×1558) |
| `{{PDF_FILE}}` | PDF file name inside `/<slug>/` |

## Assets in `/<slug>/`

- the video, plus `poster.jpg` (the video's first frame)
- the PDF, plus `pdf-page1.jpg` (page 1 rendered to JPG, about 640 px wide, with PyMuPDF)
- `waveform.json`: `{"duration":<s>,"peaks":[0..1 × 180]}`, RMS per bucket of the video audio read with ffmpeg (s16le, mono, 8 kHz), normalized to the 98th percentile

## Fixed parts (do not change per prospect)

Demo line `tel:+14142408930`, the GHL calendar id, the side rail, the spine, the docked call bar, and the motion rules (glow-ready gate, cycles of 6 s or more, reduced motion means still).
Every word on the page must be approved by Shane before it ships.
