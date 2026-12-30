---
name: ignite-design
description: Design and engineering rules for Ignite RV (Kampala car marketplace and driving school). Read before touching any UI, page, component, list or dashboard screen in the igniterv.2 repository.
---

# Ignite RV design skill

Read this fully before every UI task. It is the standard your work is judged against. If a task conflicts with it, say so before building.

## 1. Who this is for
- **Buyers, renters and students in Kampala**, almost all on phones, often on mobile data and mid-range Android, many reaching us through WhatsApp.
- **Staff** (admin, sales, ops) who run the business from a phone between calls.
- **Partners** (mechanics, resellers, instructors) who check jobs and payouts on the go.

The job of every screen: help one person finish one thing in a few taps, and trust us while they do it. Trust is the product: real photos, honest prices, clear status, a human on WhatsApp.

## 2. Design direction: "pit lane"
Ignite RV's world is cars, the road and race day. Use that vocabulary instead of generic dark-mode SaaS.
- **Palette (named values; adjust only with approval):** Asphalt `#121213` (base), Garage `#1C1C1E` (surfaces), Fire `#E8440A` (brand and primary action), Signal `#F2B01E` (events, warnings, "new"), Flag `#F6F3EE` (text on dark), Fog `#9A9A9F` (secondary text), Go `#2FBF71` (success, available).
- **One memorable element per screen.** Everything else stays quiet. On home it is the slideshow. On a listing it is the photo. On the student screen it is the progress ring. On the admin Today screen it is the number that needs you.
- **Signature devices:** a number-plate style chip for registration plates and unique ids; a speedometer-style ring for progress; thin pit-board dividers. Use them where the content really is a plate or a progress value, never as decoration.
- **Type:** Bebas Neue for screen titles, prices and big numbers only. DM Sans for everything else. Sentence case for labels and buttons. Do not use all-caps for labels, eyebrows above headings, or tracked-out small caps.
- **Avoid the templated look:** identical rounded cards for everything, one shadow on all of them, gradient washes, an arrow at the end of every button, middle-dot strings of metadata everywhere, emoji as icons. Use `@tabler/icons-react`.

## 3. Layout and interaction (phones first)
- Design at 360 and 390px wide. Desktop must not regress.
- Every screen: app bar (title is the page `<h1>`, back arrow on inner screens), content, bottom tab bar or one fixed action bar. Never both.
- 8px spacing grid. Text sizes 22 (title), 16 (body), 13 (secondary). Nothing under 12px. Line length under 80 characters.
- Touch targets at least 44px, with 8px between them. Pressed state within 100ms. No hover-only behaviour. Respect `env(safe-area-inset-*)`, `100dvh` and `prefers-reduced-motion`.
- Choices open in bottom sheets (`src/components/shell/BottomSheet.tsx`). **Any link inside a sheet must call `markSheetNavigation()` first**, or the sheet will undo the navigation.
- Forms: one question or one small group per screen, 52px inputs at 16px+ font, correct `type`, `inputMode`, `autoComplete`, `enterKeyHint`. Errors under the field, in plain words, with focus on the first error.
- Every list has four states: loading (skeleton), empty (icon, one sentence, one action), error (what happened and how to fix it) and offline.

## 4. Cards: at most four things
A card shows: a title, one line of meta, one status, one primary action. Everything else lives on the detail screen. No selects, toggles or row-of-buttons on a list card. Secondary actions go behind a `⋯` sheet; destructive ones always ask for confirmation and never sit beside the primary action. The whole card is the tap target.

## 5. Scale rules (non-negotiable for lists)
Assume every collection will hold 1,000,000 rows.
- **Never** fetch or render a whole collection. List endpoints take `limit` (default 20, max 50), `cursor`, `q`, and filters, and return `{ items, nextCursor, total }` from indexed queries.
- Show counts and totals from aggregate queries, not by counting a fetched array.
- Default views are **queues** (what needs action now, oldest first), not archives. Closed and old items live behind an Archive filter.
- Find by search first (phone, name, plate, reference), scroll second. Keep at most 1,500 DOM nodes on a screen; if more than 100 rows are loaded, window the list.
- A write changes one row, never rewrites a whole collection.
- Budget: list API p95 under 300 ms at 100,000 rows; screen usable in under 2 s on throttled 4G.

## 6. Motion
Motion answers an action (opening a sheet, confirming a change) or draws attention to one thing. No scroll-triggered fade-ins on every section. Auto-playing motion (the home slideshow) must pause on touch, offer a visible pause control and stop completely under `prefers-reduced-motion`.

## 7. Images and data cost
Real photos only (staff upload their own or licensed images; never hotlink or copy images from the internet). Use `next/image` with phone-sized `sizes`, WebP/AVIF, lazy loading below the fold, reserved aspect ratios (no layout shift), meaningful alt text. First visible image under about 150 KB on phones.

## 8. Words
Plain, sentence case, active voice. A button says what happens ("Approve listing", "Call customer"), and the confirmation uses the same words ("Listing approved"). Say "Customers", not "accounts"; "Waiting for you", not "Pending status". Errors say what went wrong and what to do. Never fake a loading state or an empty state: if the user lacks permission, say so.

## 9. Working method
1. Plan first: a short token list (colors, type, layout, ASCII wireframe) and say what makes this screen specific to Ignite RV, not generic.
2. Build.
3. Check at 360×800 and 390×844 with touch input. Take screenshots and critique them. Remove one decoration before finishing.
4. Run `npm run typecheck`, `npm run lint`, `npm run build` and the smoke scripts. Report what you tested and what you could not.
5. Update `scripts/smoke-mobile.mjs` and `scripts/smoke-roles.mjs` when screens or access change.
6. Report every UI pass against the four lanes — shape, interaction, phone scroll, web and desktop — each with a number or `not touched, because …`. Lanes, gates and the 90-day cycle: `docs/ui-improvement-cadence.md`.

## 10. Owner direction (standing, 30 Dec 2026)
The owner's bar for the turnaround. It holds on every branch, not only in the phase that
introduced it.
- **Modern, clean, and right on both phone and desktop.** 360 and 390px first, desktop equal
  second: never accept a screen that works at one width and reads badly at the other. Judge new
  UI on the compare sheet at 360, 390, 768, 1024 and 1440px.
- **Home sells with images, not with a second marketplace.** The browser lives on
  `/marketplace`. On home the inventory grid gives way to an image section: a prominent vertical
  rail of brand buttons selects a brand, and that brand's real photos carry the section. A photo
  opens its listing; "see all" hands over to the marketplace filtered by brand.
- **Dashboard rows must look like the best list rows on the web**, not a spreadsheet in a dark
  theme. One shared pattern, specified in `docs/row-pattern.md`: identity first, one status, one
  primary action, everything else behind `⋯`, right-aligned tabular numbers, 48px rows, real
  phone cards instead of label/value stacks. Reference points: the IBM Carbon data table
  (persistent overflow menu, inline icons only when a row has fewer than three actions,
  skeletons not spinners), Linear's issue list, Stripe's dashboard tables.
- **Fewer things, done better.** §2's one memorable element per screen still rules: three
  polished surfaces beat ten rough ones.
