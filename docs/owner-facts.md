# Owner facts (fill in, then Phase 1 can tell the truth on every page)

Mirror of the "Owner facts" block in `IGNITE_TURNAROUND_PROMPT.md`. This is the copy the code
reads from (through `src/lib/site.ts`). A blank line means **hide the claim**; the agent lists
every blank in its phase report and never guesses.

| fact | answer | where it shows |
| --- | --- | --- |
| Cars really for sale today |  | hero, trust line, `SITE.stockCount` |
| Monday–Friday opening hours |  | `SITE.hours`, Footer, Contact |
| Saturday opening hours |  | `SITE.hours`, Footer, Contact |
| Reply promise we can keep (e.g. "same working day") |  | trust line, Contact, WhatsApp copy |
| Instagram URL (or "none") |  | `SITE.social`, Footer |
| Facebook URL (or "none") |  | `SITE.social`, Footer |
| "500+ drivers trained": can we prove it? |  | `SITE_CLAIMS` |
| "8 years": can we prove it? |  | `SITE_CLAIMS` |
| "UNEB accredited": can we prove it? |  | `SITE_CLAIMS` |
| Testimonials with the customer's consent (names, quotes) |  | home testimonials section |
| Mechanic ratings and job counts are real |  | `/mechanics`, mechanic profile |
| Approve a darker red for button fills, or dark labels on Fire |  | see `design-review/action-colour.html`, decision 1 in `docs/design-direction-review.md` |
