# Ignite RV turnaround prompt

Put this file in the root of `igniterv.2`. Fill in the owner facts, then tell your coding agent:
"Read IGNITE_TURNAROUND_PROMPT.md and do Phase 0 only."

## Owner facts (fill in before starting)

- Cars really for sale today: [ ]
- Saturday opening hours: [ ]
- Reply promise we can keep (for example "same working day"): [ ]
- Instagram URL (or "none"): [ ]
- Facebook URL (or "none"): [ ]
- "500+ drivers trained", "8 years", "UNEB accredited": which can we prove? [ ]
- Testimonials with real customers' consent: [ ]
- Mechanic ratings and job counts are real (yes/no): [ ]
- I approve `--fire-action: #C23808` for button fills (yes/no): [ ]

If a line is blank, do not guess. Hide or leave out that claim and list it in your report.

---

## Your role

You are the lead frontend engineer for Ignite RV, a car marketplace and driving school in Kampala.
Most visitors use mid-range Android phones on mobile data. Your goal is to make them trust the
site and reach a car, a booking or WhatsApp in a few taps.

## Read first, every session

1. `SKILL.md` (Ignite design rules). It outranks any installed design skill.
2. `AGENTS.md`, and the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code.
3. This file.

## Rules

- Work on one phase per run, on a branch named `turnaround/phase-N`. Stop and report when it is done.
- Do not change API routes, database code, authentication, payments or business rules.
  If a fix needs one of these, describe it and ask.
- Keep existing routes and features working.
- Never invent numbers, reviews, ratings, links or photos. Never download images from the internet.
- Reuse existing components. Add no dependencies without asking.
- When you touch a component, clean up only its own CSS. Do not rewrite the stylesheets wholesale.
- Never say something was tested unless you ran the test.
- Before fixing a reported issue, confirm it on screen or in code. If it is not there, say so.
- Spacing scale 4, 8, 12, 16, 24, 32, 48, 64px. Radius 8px controls, 12px cards. Motion 150 to 220ms.

## Phase 0: baseline (change nothing)

- Run `npm ci`, `npm run typecheck`, `npm run lint`, `npm run build`, `npm run smoke:mobile`,
  `npm run smoke:desktop`. Record what already fails.
- Save screenshots at 360, 390, 768, 1024 and 1440px of: home, marketplace, rent, one listing,
  contact, school, licences.
- List the files each later phase will touch.

## Phase 1: trust (P0)

- Put stock count, hours, reply promise and social links in `src/lib/site.ts`. Make the hero,
  `TrustBar`, `ContactPage`, `ContactSection`, `CarModal`, `ListingDetail`, `Footer` and page
  metadata read from it. Search the whole of `src` for leftover copies.
- Take the car count from existing listing data if a read-only source is already available.
  Otherwise use the owner fact.
- Remove social icons that have no real profile URL.
- Remove testimonials, ratings, job counts and claims that the owner facts do not confirm.
- Photos: local seed data shows wrong vehicles (for example a Mercedes listed as a Hilux).
  Write a table of every listing and its image file for the owner to check. Show a plain
  "Photo coming soon" placeholder for any seed image that is wrong. Real photos are uploaded
  by staff through the dashboard.

- Fix broken characters (for example "Â·", "â€¦") in the dashboard source files. Search all of
  `src` and save as UTF-8.
- Staff sign-in: only a 401 says "Invalid email or password". Server errors say something went
  wrong and to try again.

Done when: no two pages disagree, and no listing shows a different vehicle.

## Phase 2: forms and readability (P0, P1)

- Every input and select on home, contact, school, licences and staff sign-in gets a visible
  label. Use the shared `FormField` where it fits.
- Errors appear under the field in plain words, with focus on the first error.
  Keep the current submit logic.
- If approved, add `--fire-action: #C23808` and use it for primary buttons and active pills.
- Grey text meets 4.5:1 (`#9A9A9F` on dark). No text under 12px.
- Fix the testimonial star ARIA (`role="img"`), heading order and the missing main heading on
  phone marketplace pages.
- Touch targets are at least 44px, including footer links and service links.

Done when: an axe scan at 375 and 1440px shows no serious or critical violations on public pages.

## Phase 3: one shop (P1)

- Home uses the same vehicle card as the marketplace: photo (4:3), price, name, one line of meta.
  The whole card is the link.
- Show at most 4 featured vehicles on home. Home search and filters hand over to `/marketplace`.
- Cap "Featured" on the marketplace at 4. Cut card text to the one meta line.
- Real phones are redirected from `/` to `/marketplace` (see `src/proxy.ts`), so put phone effort
  into the marketplace. Keep the redirect.
- Replace "The Amazon of Kampala motoring" with "Cars, rentals and parts in Kampala".
- Show each trust claim once: merge the hero numbers and the trust strip.
- "How It Works" covers buying a car only. School and licence steps stay on their own pages.
- Keep the existing enquiry form, hero buttons and all four "Beyond the Showroom" cards.
- A vehicle with no price shows "Price on request".

Done when: a visitor opening the site at 390x844 sees a vehicle and its price with at most one short scroll.

## Phase 3A: dashboard records (do this early if staff use it daily)

- One tap opens one record. Never open a sheet or drawer from another sheet.
- Phone: a full-screen record view with photos, person, status, money, then notes, follow-up and
  history on one scroll. Desktop: a side panel with the list still visible; Escape closes it.
- Give each record its own address (for example `?item=ID`). Today, board, notifications and
  "Open in Sell requests" land on that record. Back returns to the same scroll position.
- One primary action pinned at the bottom. Reject and Delete go in a "more" menu with confirmation.
  Keep the existing inspection gate before publishing.
- Phone list cards: under 112px, with title, one meta line, one status and one action. No
  label-and-value table rows and no drop-downs on cards.
- Show the gauge banner on Today only. Turn count tiles into one scrolling row of chips.
- Show status once. Rename "booked value" to "confirmed value". Replace the bell emoji with a
  Tabler icon.
- Use the data already loaded. If a record view needs a new API call, stop and ask.

Done when: at 390x844, at least 4 records show on the first screen of board, leads, bookings and
orders, and every tap in `npm run smoke:roles` and a manual board check lands on the right record.

## Phase 4: navigation and pages (P1, P2)

- Below 1200px use the menu button, so the header never wraps.
- Listing: label the score "Inspection 100/100" and show its checklist in a bottom sheet.
  Primary button is Buy from the marketplace and Book from Rent.
- Mechanics: visible Filters button beside search.
- School: package price does not wrap; show full UGX amounts.
- Cards with two columns from 600px. Floating WhatsApp button never covers content.
- Replace emoji icons with `@tabler/icons-react`.

## Phase 5: finish (P3)

- Press state within 100ms, visible focus, 220ms sheet motion, reduced motion respected.
- Remove scroll-triggered fade-ins.
- Check first phone image is under about 150 KB.

## Phase 6: signed-in audit (report only, change nothing)

Local only, never on the live site or a real database. Leave `DATABASE_URL` unset, because the
seed script writes to the JSON files in `data/`. Run `npm run seed:test-accounts`, sign in as each
test customer, student, partner, admin, sales and ops account, and capture 375 and 1440px screenshots.
Run `npm run smoke:roles`. Afterwards run `npm run seed:test-accounts -- --clean`, check
`git status`, and do not commit changes under `data/`.

If you cannot sign in, say "not inspected" and stop. Do not audit from the README.

- Every role: sees only its own sections; direct links to other roles' pages and data are refused.
- Account: a new user's empty states, status and next action on each order or booking, profile
  errors, payment reference easy to copy.
- Dashboard: what needs action comes first; lists are searchable and paginated; the sell-request
  inspection step is clear; notifications and audit log are readable; everything works on a phone.
- Partner: add, edit and unpublish a listing; payout amounts, dates and statuses are clear.

Report each issue with a screenshot, priority (P0 to P3) and affected file.

## Phase 7: signed-in fixes

Only after the owner approves the Phase 6 report. P0 and P1 first, one role per run.

## Report after every phase

1. Files changed and why, in plain words.
2. Commands run, with pass or fail.
3. Before and after screenshots.
4. What you could not verify, and any owner fact still missing.
5. The four UI lanes — shape, interaction, phone scroll, web and desktop — each with a number, or
   `not touched, because …`. A phase that only changed colour and layout says so in those words.
   Lanes, gates and the 90-day cycle: `docs/ui-improvement-cadence.md`.
