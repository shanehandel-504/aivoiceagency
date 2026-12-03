# Portal design system · light look (B) · look-test branch only

Status: PREVIEW, Dec 2 2026 (run ava-solar-live-and-look). Not on main. Live portals still use the dark look in
`portal.css`. Source specs: `PASTE\ava-portal-look\CODEX-ANSWER.txt` + `GEMINI-ANSWER.txt` (both picked B).
Working copy: `/look-test/look.css` (`html[data-look="b"]`), preview at `/look-test/b/`.

## Law
- One look per page. Never flip between dark and light on one scroll. The Send bar uses the page canvas.
- Cyan `#00D4FF` is a FILL only (Send, number badge, checked box, Record while recording), always with a dark label
  and a 1px `#141820` outline. Cyan on white is 1.77:1, so it never stands alone as a line or as text.
- Done keeps white fill and full-strength text: border `#141820` + 1px inset line + "Done". No dimming, no strike.
- Corners 0 (CIRCULANT § 3; the specs' 12–16px radius is overruled). Flat: no shadows except the 1px inset state lines.
- Space Grotesk only (400/500/600/700). No mono micro-labels: no information text below 16px.

## Colour tokens
| Token | Hex | Use | Contrast |
|---|---|---|---|
| `--void` canvas | `#F4F6F8` | page, Send bar | — |
| `--panel` card | `#FFFFFF` | cards, text box, secondary buttons | — |
| `--text` | `#141820` | headings, body, labels, labels on cyan | 16.41:1 on canvas · 17.78:1 on card · 10.04:1 on cyan |
| `--muted` | `#485363` | help, status, placeholder | 7.20:1 canvas · 7.80:1 card |
| `--line` | `#727987` | card and control borders | 4.37:1 card · 4.04:1 canvas (UI ≥3:1) |
| `--accent` | `#00D4FF` | fills only, outlined dark | — |
| `--track` | `#DEE4EA` | progress track | — |
| `--fill` | `#141820` | progress fill, file bars | 13.88:1 on track |
| `--focus` | `#141820` | 3px outline, 3px offset | 17.78:1 card |
| `--hover` | `#EEF0F4` | secondary button hover (hover devices only) | — |
| `--err` | `#B3261E` | error text, starts with "Error:" | 6.54:1 card |

## Type scale (rem on a 16px root; root stays 100%)
| Role | Size / line | Weight |
|---|---|---|
| Page title | 32 / 40px | 700, -0.02em |
| Task heading | 22 / 28px | 600, -0.01em, 6px top pad to line up with the badge |
| Body, typed answer | 18 / 28px | 400 |
| Labels, help, status, file names | 16 / 24px | 500–600 |
| Buttons | 16 / 24px (Send 18px) | 600 |
| Task number | 20 / 28px, tabular | 700, `01`–`10` |

## Layout
- Column max 720px. Card padding 20px, 16px between cards, 1px border.
- Card head: grid `40px minmax(0,1fr)`, column gap 12px; number in a 40×40 cyan badge with a 1px dark border.
- Text box min 140px, 14px padding. Controls ≥48px tall, 12px apart. Send ≥56px.
- Card list grid is `minmax(0,1fr)` so a long file name can never widen the page at 390px.
- Motion: colour/border only, 120–150ms, off under `prefers-reduced-motion`.

## Dark look (A) for reference
canvas `#0A0A0F` · card `#13151C` · border `#727987` · text `#EEF0F4` · muted `#B9C1CF` · labels on cyan `#0A0A0F` ·
progress and focus cyan · done border cyan. Same type scale and layout.
