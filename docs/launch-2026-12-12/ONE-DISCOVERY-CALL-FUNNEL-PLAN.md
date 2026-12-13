# One Discovery Call funnel for three brands · plan + what this PR does

Dec 12 2026 · Thread 3. Nothing in the CRM was changed. This PR changes site files only.

## What is live today (read from the sites)

| Site | Booking page | Calendar it embeds |
|---|---|---|
| aivoiceagency.ai | `/book` | the AVA Discovery Call calendar |
| aichauffeur.ai | `/book/` | its own AI Chauffeur discovery call calendar |
| ai100x.ai | none of its own; buttons go to `aivoiceagency.ai/book` | the AVA one |

## What these two PRs do

- Every booking button on all three sites carries its brand: `?brand=ava`, `?brand=aic`, `?brand=ai100x`.
- Both booking pages embed ONE shared calendar: the AVA Discovery Call calendar. Its id sits on one line in `tools/book_brand.py` (the token). It was copied by script from the embed that is live on `aivoiceagency.ai/book`.
- The booking page hands the calendar `brand`, `utm_source` (the site), `utm_medium=website`, `utm_campaign=discovery-call` and `utm_content` (the brand). The CRM keeps those with the contact, so every booked call shows which brand sent it.
- A visitor who arrives with a brand in the link (for example from ai100x.ai) books under that brand.
- Rollback is one revert per repo. To send aichauffeur.ai back to its own calendar alone, change the one token line in that repo and run the tool.

## Before go-live (one check on the Dell, read only)

`doppler run --project ava-prod --config prd -- node tools/ghl-booking-map.mjs --audit`

It lists every calendar and its alert workflow straight from the CRM. Confirm the id on the token line is the active AVA Discovery Call calendar. The cloud room cannot reach the CRM API, so this one read runs on the Dell.

## CRM touches that finish the job (Shane's yes first; none done here)

1. Calendar name the booker sees: "AVA Discovery Call", 20 minutes, so a limo owner and a phone-room owner both read the right thing.
2. Add a hidden form field named `brand` on that calendar so the tag also lands as a contact field (the utm tags already land without it).
3. Reminder texts and emails on that calendar: say "your Discovery Call" and name the brand from the `brand` tag, so an AI Chauffeur booker never gets AVA-only wording.
4. Once a real booking from aichauffeur.ai shows up tagged `aic` on the shared calendar, switch the old AI Chauffeur calendar's own alerts off so the owner gets one alert per booking.
5. The owner-alert contact stays exactly as it is: never an upsert target.
