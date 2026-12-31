# Phase report: home brand showcase

Branch `turnaround/home-brands` off `design/turnaround` (30 Dec 2026). Direction: `SKILL.md` §10,
`docs/design-direction-review.md` §3.3 and §6. Compare sheet:
`design-review/home-brands-vs-before.html` (`npm run design:compare -- --label home-brands --against before`).

## What changed

| file | change |
| --- | --- |
| `src/lib/brand.ts` (new) | `carBrand(car)` = `car.brand ?? first word of name`, `BRAND_ORDER`, `groupByBrand(cars)` (available cars only, preferred brands first, featured then newest inside a brand) |
| `src/lib/types.ts` | `CarRecord.brand?: string` for an explicit make (needed for two-word makes like "Land Rover") |
| `src/components/BrandShowcase.tsx` (new) | the image section: vertical brand rail (`role="tablist"`, ArrowUp/Down/Home/End), stage with one 4:3 photo, name + price, pager dots, "See all N …" into `/marketplace?make=…`, skeleton, "Photo coming soon", hides itself with no cars |
| `src/app/page.tsx` | `InventorySection` → `BrandShowcase` |
| `src/components/MarketplaceBrowser.tsx` | `make` filter for cars: `make?=` URL param, facet with counts, active chip, reset on view change and clear-all. Parts are matched through `fitmentMake`, so a brand picked on home narrows both shelves in the "all" view |
| `src/app/globals.css` | `--action-fill` / `--action-ink` pair, provisional option B (Fire fill, dark label, 4.84:1) until decision 1 is made |
| `src/app/pages.css` | the `.brand-*` rules (1120px section, 176px rail, stage capped at 520px tall) |
| `scripts/smoke-mobile.mjs` | dropped the `.inv-filter-toggle` touch-target row (the control is gone with the section) |
| deleted | `src/components/InventorySection.tsx`, `src/components/CarModal.tsx` (both only used by home), and 105 CSS rules (`inventory-*`, `inv-filter*`, `cars-*`, `car-card*`, `car-info*`, `car-spec*`, `car-modal__*`, `skeleton-card`) — 15.3 KB across `globals.css`, `mobile.css`, `pages.css`, `theme.css` |

Rules that other screens still use were kept: `inv-pill`, `inventory-pills`, `inventory-select`,
`inv-clear-btn` (AccountDashboard, AuthPanel, CartView, MarketplaceBrowser, MechanicsBrowser,
ResellerListings), `car-img__photo` (CarsPanel, EquipmentPanel, MarketplaceBrowser) and
`car-modal__cta-*` (BookingWizard, CheckoutView, ListingDetail, PartnerPortal, SellPage, …).

## Measured before → after (50 shots, same harness)

| route | width | height | Δ height | weight | Δ weight |
| --- | --- | --- | --- | --- | --- |
| `/` | 768 | 1875 → 1300 | **−575** | 516 → 327 KB | **−189 KB** |
| `/` | 1024 | 6207 → 5820 | **−387** | 1122 → 1116 KB | −6 KB |
| `/` | 1440 | 5297 → 5385 | +88 | 1330 → 1346 KB | +16 KB |
| `/marketplace` | 1024 | 7000 | 0 | 1099 → 1098 KB | −1 KB |
| `/marketplace` | 1440 | 5218 | 0 | 1199 → 1196 KB | −3 KB |
| `/rent` | 1024 | 2335 | 0 | 701 → 696 KB | −5 KB |
| `/rent` | 1440 | 2358 | 0 | 687 → 684 KB | −2 KB |

Every other route is unchanged in height (360/390 `/` are the phone redirect to `/marketplace`).
The +88px at 1440 is the stage: one 840×520 photo plus caption and footer link replaces the 3×3
grid, and the section is capped at 1120px so the photo never becomes a full-width banner.

## Geometry (measured in the built app, not by eye)

| width | section | rail | stage | photo | horizontal overflow |
| --- | --- | --- | --- | --- | --- |
| 390 | 390×425 | 20 + 104 | 136 + 234 | 234×176 | 0 |
| 768 | 768×709 | 20 + 104 | 136 + 612 | 612×459 | 0 |
| 1024 | 1024×826 | 40 + 176 | 240 + 744 | 744×520 | 0 |
| 1440 | 1120×843 | 200 + 176 | 400 + 840 | 840×520 | 0 |

Rail tabs read `Toyota 3 | Subaru 1`, the active tab computes to `rgb(232, 68, 10)` on
`rgb(14, 14, 14)` (Fire fill, dark label), the stage image is loaded (`naturalWidth > 0`), and
`/marketplace?make=Toyota` shows facets `Category, Make, Condition, Price, Listing type, Quality &
trust, Explore`, the `Make: Toyota` chip, and lists the three Toyotas followed by the four parts
whose fitment is Toyota.

## Harness fixes this branch needed

Three real defects in `scripts/design-shots.mjs`, all found because the listing photo came out
missing at 1024px:

1. `Page.navigate` resolves before the new document commits, so the settle check could pass
   against the *previous* page and capture the new route half-painted. It now waits for the URL
   to be the requested route (with the `/` → `/marketplace` phone redirect allowed).
2. `img.complete` is true for a broken image and for a lazy one that has not started. The settle
   check now also requires `naturalWidth > 0` once `currentSrc` is set, and runs again after the
   freeze.
3. The freeze style was injected after load, and that whole-document restyle made Chrome's
   headless rasteriser drop a large photo from the next frames (the page was correct; the PNG was
   ~300 KB short for a second or more). The freeze style is now installed at document start via
   `Page.addScriptToEvaluateOnNewDocument`, and a shot is re-captured until two captures agree in
   size, keeping the largest.

Known variance that is not ours: `/listings/toyota-rav4--rav4` at 390px lands on 2307 or 2438px
tall on repeated runs of the same build (two probe runs back to back differed by 131px); 360, 1024
and 1440 are stable. Worth a look when a phase touches the listing page.

## Verification

- `npm run typecheck` exit 0; `npm run lint` 0 problems; `npm run test:unit` 18/18 pass.
- `npm run build` OK, `node --check scripts/design-shots.mjs` OK.
- 50 fresh shots + compare sheet; braces balanced in every stylesheet after the prune.
- Not run on this branch: the browser smoke suites (`smoke:*`). They need the app up for several
  minutes each and nothing they assert lives on the desktop home page; the next branch
  (`turnaround/row-pattern`) touches the dashboards and will run `smoke:roles`, `smoke:mobile`,
  `smoke:desktop` and `smoke:comms`.

## Pre-merge checks (30 Dec, `design/turnaround` at `f444b11`)

CI-equivalent run on the integrated branch, production build on port 3011:

- `npm run typecheck`, `npm run lint`, `npm run test:unit`, `npm run build`: clean.
- Passed: `smoke:sidebar`, `smoke:compare`, `smoke:pwa`, `smoke:desktop`, `smoke:roles` 181/181,
  `smoke:comms` 24/24, `smoke:payments`, `smoke:reseller`, `smoke:stock`, `smoke:trip` 9/9,
  `smoke:competitions` 5/5, `smoke:imports` 14/14, `smoke:mechanics` 28/28, `smoke:equipment`
  68/68, `smoke:band` 0 failing on the rerun, `pwa:check`.
- `smoke:mobile` **362/368**: the six failures are all the customer account hub (rows empty, deep
  link to School, buyer Orders badge). Nothing in this branch touches that screen and no
  `.acct-*` rule was pruned. The same suite against a `master` (`ffbfc62`) build gives the
  identical 362/368 with the same six lines, so it is a local data state, not this branch.
  Cause: the app runs against the hosted Postgres (`DATABASE_URL` in `.env.local`) while
  `seed:test-accounts` writes `data/*.json`; CI has no `DATABASE_URL` and seeds JSON fresh.
- `smoke:accounts` **15/19**: four 409s because the smoke's own customer
  (`acct-smoke-solo@test.igniterv.co.ug`) already exists in that database from an earlier run.
- `smoke:band` failed once on an earlier stored theme (`stored=subaru`), then 0 failing on the
  rerun: state left by a previous run, not code.
- `smoke:seams`: all 15 seam checks pass, then Node aborts at exit on
  `!(handle->flags & UV_HANDLE_CLOSING)` (`src\win\async.c:76`) — a Windows Node teardown crash,
  reproduced twice; the checks themselves are green.
- Not run: `smoke:worker` (needs `WORKER_SECRET`, unset locally).

The PR's CI is the authoritative run for the four items above: it seeds its own JSON data.

## Open, deliberately

- Decision 1 (action colour) still open: the rail uses `--action-fill: var(--fire)` with
  `--action-ink: #0e0e0e` (option B, 4.84:1). Flipping to A or C is one line in `globals.css`.
- `MarketplaceStrip` untouched: the owner's note named the inventory grid only.
- Two brands is what the live store has (Toyota 3, Subaru 1). The rail is sized for ten; the
  section hides itself when there are no cars.
- `car-modal` (bare) and `.car-img` rules survive because their sub-classes are shared; a later
  pass can split them.
