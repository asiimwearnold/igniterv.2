# Task: fix the car detail page and redesign the marketplace cards (mobile)

You are working in the `igniterv.2` repository (Next.js, TypeScript, plain CSS). The mobile Sell flow, sign-in, account and dashboard were improved recently and are the quality bar. Match their calm, one-job-per-screen style.

## How to work
1. Read `AGENTS.md` first. Check `node_modules/next/dist/docs/` before using a Next API.
2. Do the tasks **in order, one at a time**. After each, run `npm run typecheck`, `npm run lint`, `npm run build`, report the results, then stop and wait for me.
3. Read each file before editing it. Give me complete files, not fragments.
4. Phones are `max-width: 768px`. Desktop must look the same as now.
5. Keep the dark theme, orange `#e8440a`, Bebas Neue (titles and prices only) and DM Sans. Use `@tabler/icons-react` icons. Add no UI library.
6. If you cannot run or see something, say so. Do not claim it works.

Relevant files: `src/components/MarketplaceBrowser.tsx` (`ListingCard` is near line 1600), `src/components/ListingDetail.tsx`, `src/app/mobile.css`, `src/app/marketplace.css`, `src/components/shell/*`.

---

## Task A: the car detail page has no styles (do this first)

On `/listings/<any-car>`, the price block shows as plain text run together ("Sale priceUGX 28,500,000", "For saleFor rent"). The Specifications section is a bare list ("Year", "2019", "Colour", ...). A stray line of text overlaps the bottom of the photo.

Cause: `ListingDetail.tsx` uses these classes, and **no CSS file defines them**:

`ld-head`, `ld-eyebrow`, `ld-rating`, `ld-tag` (`--fire`, `--sold`), `ld-rows`, `ld-rows__row`, `ld-price`, `ld-price__hero`, `ld-price__fig`, `ld-price__label`, `ld-price__amount`, `ld-price__chips`, `ld-chip` (`--sale`, `--rent`), `ld-price__caption`, `ld-rates`, `ld-rate`, `ld-price__foot`, `ld-more`, `ld-write`, `listing-pager__tags`, `listing-pager__expand`, `listing-pager__dots`.

These are also unstyled elsewhere: `footer-premium__col`, `footer-premium__col--links`, `mech-block` (PartnerJoin), `mp-check--radio` (MarketplaceBrowser). Check for a stylesheet that was never committed (`git status`, `.gitignore`) before writing new CSS.

Write the missing rules in a new `src/app/listing-detail.css`, imported in `layout.tsx` after `marketplace.css`. Desired result on a phone:
- Photo with page dots and a count (1/3) in the corner; the expand button is a 44px circle; no text overlapping the photo.
- Under it: small eyebrow (e.g. "Sedan"), title in Bebas, one muted line (year · fuel · gearbox), rating if any.
- Price: label (small, muted) above the amount (Bebas, 28px, orange). Chips ("For sale", "For rent", "In stock") sit to the right of the amount or wrap under it.
- Rental rates: one row of 2–3 equal tiles, label above value, centred. Deposit note in muted 13px text.
- Specifications: a two-column grid of label (muted 12px caps) over value (16px), with hairline dividers.
- Fixed action bar at the bottom (Save, Compare, Buy, Book): 48px high, safe-area padding, above the content, not hidden by the tab bar.

**Done when:** the detail page for a car and for a part has no unstyled text, and there are no classes left in the list above without a rule. Show me a screenshot at 390×844.

---

## Task B: marketplace cards have too many words

Measured today on `/marketplace?mode=buy` and `/equipment`: a card has **26–30 words**, 8–9 lines of text, up to **four badges on the photo**, and an action line ("View, buy or book →") on every card. Cards are 203px wide and 285–313px tall, so only about 2 fit per screen and the page is 5–6 screens long.

Examples of what is on a car card today:
`CAR · SUV | FOR SALE | FOR RENT | INSPECTED 88 | PRE-OWNED · 48,000 KM | Subaru Forester | UGX 42,000,000 | Rent from UGX 200,000/day | View, buy or book →`

and on a part card:
`EXTERIOR & TRIM | IN STOCK | BRAND NEW · THULE | Roof Rack Cross Bars — Aluminium (Pair) | Fits Toyota RAV4 · 2015–2022 | Imported Nov 2026 | UGX 480,000 | View & buy →`

### Principle
A card answers three questions in about one second: **What is it? What does it cost? Is it for me?** Everything else belongs on the detail page. The whole card is the tap target, so it needs no "View" link.

### New car card (target: 8–10 words)
```
┌──────────────────┐
│ [photo 4:3]    ♡ │   one badge max, bottom-left of photo
│ [✓ 88]           │
├──────────────────┤
│ UGX 42,000,000   │   price, Bebas 20px, orange
│ Subaru Forester  │   name, 15px, 1 line, ellipsis
│ 2019 · 48,000 km │   meta, 13px muted
│ Rent 200K/day    │   only if rentable, 13px green
└──────────────────┘
```
Rules:
- **Photo badge (at most one), by priority:** Sold → "Sold"; otherwise inspection → small shield icon + score ("88"); otherwise nothing. Drop "Car · SUV", "For sale", "For rent", and the words "Inspected" / "Certified" (use the icon; show the word on the detail page).
- **Meta line:** `year · mileage`. Show "New" instead when the car is brand new. Never write "Pre-owned" or "0 km (Brand New)".
- **Rent line:** show only when `forRent` and `dailyRate` exist, as `Rent 200K/day` (compact thousands). If a car is rent-only, show this as the price and omit the sale price.
- **Remove from the card:** "Sold by Ignite RV · Nakawa", the "View, buy or book →" footer, the spec chips, the subtitle.
- **Heart:** keep, top-right of the photo, 44×44 hit area.
- **Compare:** remove the button from the card. Move it to the detail page and to a multi-select mode (long-press a card, or a "Compare" toggle in the filter sheet). Keep the existing compare bar and `/compare` page working.

### New part card (target: 8–10 words)
```
┌──────────────────┐
│ [photo 1:1]    ♡ │   badge only for exceptions
├──────────────────┤
│ UGX 480,000      │
│ Roof Rack Cross  │   name, up to 2 lines
│ Bars — Aluminium │
│ Fits RAV4 15–22  │   13px muted, 1 line
│              [+] │   48px round "add to cart" button
└──────────────────┘
```
Rules:
- **Badge only when something is wrong or urgent:** "Out of stock" or "Only 3 left" (stock ≤ 3). "In stock" is the default, so show nothing.
- Drop the category badge (the category chips above already filter), "Brand new" (parts are new by default; show "Used" only when used), the brand line (brand goes in the name or on the detail page), "Imported Nov 2026", and the footer link.
- **Fitment:** one line, shortened: `Fits RAV4 15–22`. If it fits several models, show `Fits 3 models`. Universal parts show `Universal fit`.
- **Add to cart [+]:** bottom-right, 48px circle, orange. Tapping it adds one item, shows a toast ("Added to cart" with Undo), and does not navigate. If the cart already has the item, show a quantity stepper instead. Use the existing `CartProvider`.

### Layout
- Cards sit in a **two-column grid** with 12px gaps and 16px side padding. Card height about 230px (cars) and 250px (parts).
- Photos use `object-fit: cover` and a skeleton while loading.
- Pressed state: `transform: scale(0.98)` for 100ms. No hover rules on phones.
- Text sizes: price 20px Bebas, name 15px, meta 13px. Nothing under 12px.
- Keep the long labels for screen readers: the card link keeps a full `aria-label` (name, price, condition, rental rate).
- Desktop keeps today's richer card. Put the compact version behind `@media (max-width: 768px)`, or make a `variant="compact"` prop. Do not duplicate data fetching.

**Done when:** a phone card has at most 10 words and at most 4 lines of text; 4 cards are visible within the first two screens; Subaru Forester shows at most one badge on the photo; the part card has an add-to-cart button that works without leaving the page; `/compare` still works from the detail page.

---

## Task C: calmer browsing (after B)

- On the **All** tab, today's category shelves show the same car in Featured, For rent and SUVs, and the page is 5.8 screens long. Replace the shelves on phones with one two-column grid, with category chips (All, SUVs, Sedans, Trucks) as the only filter row. Keep "Sort and filter" as a bottom sheet.
- The **Buy**, **Rent** and **Parts** tabs already show one list: apply the same grid.
- Shelves (horizontal rails) are fine on the **home** screen only, with at most 6 cards.
- Show a result count ("24 listings") once, next to Sort.
- Make filter chips 44px high.

**Done when:** `/marketplace` is at most 3.5 screens for 24 listings, no car appears twice on the page, and the grid has no sideways scrolling.

---

## Task D: three more pages to simplify (after C)

1. **Mechanics**: each card has two stacked full-width buttons ("View profile", "Book service") and 27 text items under 12px. Make the whole card open the profile, keep one "Book" button, and raise small text to 12px or more. The "Book a mechanic" form that sits at the bottom of the list should open from "Book" as a step flow, like Sell.
2. **Services**: 12 big tiles in one column (4.3 screens). Use a two-column grid of tappable tiles, name only, with the action text removed.
3. **Hosts**: 4.7 screens with 25 items under 12px. Show one plan at a time as a swipeable card or a segmented control (Kickoff / Steady / Fleet Pro / Hands-off), with the earnings calculator in a sheet.

---

## Report back
For each task: files changed, a 390×844 screenshot, the word count of one car card and one part card, what you tested, what you could not test.
