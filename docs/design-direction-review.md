# Ignite RV turnaround: design direction review

Status: review for the owner. Branch: `design/turnaround` (off `master` `ffbfc62`).
Nothing in `src/` has changed yet; this document and the harness are the whole of step one.

Companion documents: `IGNITE_TURNAROUND_PROMPT.md` (the phases), `SKILL.md` (the design rules,
§10 the owner direction), `docs/row-pattern.md` (the dashboard row spec),
`docs/owner-facts.md` (the owner facts the prompt asks for, as a fill-in file),
`docs/ui-improvement-cadence.md` (the four UI lanes and the 90-day cycle).

## 1. How to see a change before it becomes the design

The prompt asks for before and after screenshots but nothing produced them. Three commands do,
with no new dependency (headless Chrome over CDP, same pattern as `scripts/smoke-mobile.mjs`):

```bash
npm run build && npx next start -p 3011

npm run design:shots -- --label before                    # frozen baseline, run once on master
npm run design:shots -- --label phase-1                   # after a phase
npm run design:compare -- --label phase-1 --against before # drag-divider sheet
node scripts/design-shots.mjs --swatch                     # the action-colour sheet
```

- `design-review/before/` holds 50 full-page shots: `/`, `/marketplace`, `/rent`, one listing,
  `/contact`, `/school`, `/licenses`, `/sell`, `/equipment`, `/mechanics` at 360, 390, 768, 1024 and
  1440px. `design-review/` is gitignored; the sheet references the PNGs beside it.
- `design-review/<label>-vs-before.html` shows each route and width with the baseline on the left
  and the new build on the right under one divider (with a "move every divider together" tick),
  plus height and image-weight deltas per shot.
- Phone widths use the Pixel 8 user agent and service-worker bypass, so `/` does what a first
  visit on a phone does: the server redirects to `/marketplace`. (`/` at 1024px and 1440px stays
  on the home page.) Without the bypass the installed service worker answers later navigations
  from its cache and the redirect disappears — that is a PWA behaviour, not a page regression.
- Fonts and motion are frozen (animations off, videos paused, install sheet dismissed) so two
  shots differ because the design differs, not because a slideshow moved.

## 2. The prompt against the code (verified 30 Dec)

| Prompt says | Where it is true |
| --- | --- |
| Unproven numbers in the hero | `src/lib/site.ts:13-17` `SITE_STATS`: "120+ Cars in stock", "500+ Drivers trained", "8 yrs In Kampala" |
| Invented testimonials, star ARIA | `src/components/Testimonials.tsx` (4 quotes, `Stars`, avatar initials), on home via `src/app/page.tsx:31`; `.testimonial-stars` has `aria-label` but no `role="img"` |
| Social icons with no real profile | `src/components/Footer.tsx:65,71` link to bare `https://instagram.com`, `https://facebook.com` |
| "The Amazon of Kampala motoring" | `src/app/marketplace/page.tsx:34` |
| Keep four "Beyond the Showroom" cards | `src/components/HomeServiceStrip.tsx:46` |
| Phones redirected `/` → `/marketplace` | `src/proxy.ts:37-39` (UA and `sec-ch-ua-mobile`); confirmed in the baseline shots |
| Broken characters in dashboard sources | ~30 strings across `CarsPanel`, `EquipmentPanel`, `MechanicsPanel`, `SellRequestsPanel` ("Savingâ€¦", "Â·", "https://â€¦") |
| `--fire-action` is not there yet | `src/app/globals.css:1-11` defines only `--fire`, `--fire-dark`, `--black`, `--off-white`, `--mid`, `--card-bg` |

Baseline measurements that the phases will move (from the 50 shots):

| route | 390px height | 1440px height | 390px weight |
| --- | --- | --- | --- |
| `/marketplace` | 4875 | 5218 | 729 KB |
| `/` (home, desktop only) | — | 5297 | — |
| `/listing` | 2438 | 2450 | 269 KB |
| `/equipment` | 4034 | 4792 | 363 KB |

Two numbers worth saying out loud: the phone marketplace is **4875px of scroll** before any
change, and a single page PNG of it is 729 KB — the prompt's Phase 3 target ("a vehicle and its
price with at most one short scroll") is a rewrite of that page's opening, not a tidy-up.

## 3. Direction decisions

### 3.1 One action colour — open, see `design-review/action-colour.html`

`SKILL.md` §2 names Fire `#E8440A` as brand **and** primary action; the prompt proposes a second
red `#C23808` for fills. Measured (WCAG 2.1, computed by `scripts/design-shots.mjs`):

| treatment | label on fill | fill vs page `#0E0E0E` |
| --- | --- | --- |
| A today: `#E8440A` fill, white label | **3.99:1** — fails AA 16px, passes AA large | 4.84:1 |
| B one red: `#E8440A` fill, `#0E0E0E` label | **4.84:1** — passes | 4.84:1 |
| C prompt: `#C23808` fill, white label | **5.44:1** — passes | 3.55:1 (still over 3:1) |

The failure is white text on Fire, not Fire itself. B keeps one red and the brightest fill; C
keeps white labels and loses some fill-to-page separation. Decide from the sheet. Whatever is
chosen lands as **one** token in `globals.css` and one line in `SKILL.md` (Phase 2), never as an
ad-hoc colour on one button.

### 3.2 The palette `SKILL.md` describes is not the palette the code has

The six named colours in `SKILL.md` (`#121213`, `#1C1C1E`, `#F6F3EE`, `#9A9A9F`, `#F2B01E`,
`#2FBF71`) appear in no CSS file. The theme still runs on `#0e0e0e`, `#161616`, `#f5f2ed`,
`#888` and a scatter of one-off greys. The greys that fail 4.5:1 on the page (`#0e0e0e`):

| grey | contrast | where |
| --- | --- | --- |
| `#555` | 2.59 | `board.css` (`.board-col__empty`), `dashboard.css` (`.dashboard-login-hint`) |
| `#666` | 3.36 | `marketplace.css` (`.mp-card__seller`), `dashboard.css` (`.dashboard-agent-role`) |
| `#6f6f6f` | 3.84 | `board.css` (`.board-card__age`, `.board-card__owner`) |
| `#777` | 4.31 | `marketplace.css` (`.listing-spec span`, `.sell-note`, `.booking-estimate__note`) |
| `#888` (`--mid`) | 5.45 | passes |
| `#9A9A9F` (Fog) | 6.89 | passes |

So Phase 2's "grey text meets 4.5:1 (`#9A9A9F`)" is aimed at a value that already passes. The
work is to add the named tokens once in `globals.css` (`--fog: #9A9A9F`, `--flag: #F6F3EE`,
`--go: #2FBF71`, `--signal: #F2B01E`, `--surface: #1C1C1E`, `--asphalt: #121213`) and replace the
failing greys **file by file as each phase touches that file** — no stylesheet rewrite, per the
prompt's own rule.

### 3.3 What the home page becomes (owner direction, 30 Dec)

Today (`src/app/page.tsx`) home is eight sections, including a full inventory browser
(`InventorySection.tsx`, 390 lines: search box, condition/category/budget filters, drawer, grid,
"Show N more", `CarModal`) beside a marketplace that already does all of that better. The owner's
direction (§6): **home sells with images, not with a second marketplace.**

Code facts checked on 30 Dec:

- The hero is **already one static photo** (`HomeHero.tsx:79`); there is no slideshow in `src/`.
  `LandingHighlights.tsx` is imported by nothing and is the only file that mentions a slideshow.
  Decision 2 in §4 is therefore closed, not open.
- `InventorySection` is imported by `page.tsx` only. The `igniterv:search` event it dispatches is
  consumed inside the same file, so deleting the component breaks no listener.
- Cars carry no `brand` field; the make has to come from the name ("Toyota RAV4") or from an
  explicit override. `MarketplaceBrowser` has an equipment make filter (`eqmake`) and a `q`
  search, but **no make filter for cars** — "see all Toyotas" needs one added.
- The live store (`GET /api/cars`, Postgres backend) holds **4 cars: Toyota 3, Subaru 1**, each
  with three photos in `public/uploads/seed/`. The three "Smoke Import Car" records exist only in
  the gitignored local `data/cars.json` the running app no longer serves — no filtering needed in
  product code.

The page becomes:

```
nav
HERO          one real photo | "Buy, Rent or Sell Your Next Ride"   (unchanged, static)
TRUST LINE    {stock} cars · Mon–Sat 8am–6pm · reply the same working day   (once)
BRANDS        image section with a vertical brand rail — see wireframe below
MARKETPLACE   MarketplaceStrip: the six ways in (buy, rent, parts, mechanics, host, sell)
SERVICES      Beyond the Showroom — 4 cards (unchanged)
PROCESS       How it works — buying a car only, 3 steps
CONTACT       visit / call / WhatsApp
```

`Testimonials` and the unproven `SITE_STATS` numbers still leave in Phase 1 (§2). `TrustBar`
folds into the trust line. `MarketplaceStrip` stays unless the owner says otherwise: it is the
route into the other five businesses, not a duplicate of the browser.

The brand section:

```
DESKTOP ≥1024
┌────────────────────────────────────────────────────────────┐
│  Shop by brand                            All 7 cars →     │
│  ┌───────────┐  ┌───────────────────────────────────────┐  │
│  │ Toyota 3  │  │                                       │  │
│  │ Subaru 1  │  │   photo 4:3, lazy, under 150 KB       │  │
│  │ Nissan    │  │                                       │  │
│  │ Mercedes  │  └───────────────────────────────────────┘  │
│  │    ▾      │  Toyota RAV4 · UGX 85,000,000   ● ○ ○       │
│  └───────────┘  See all Toyotas →                          │
└────────────────────────────────────────────────────────────┘

PHONE 360 (the server redirect sends phones to /marketplace; this is what a
narrow browser window and a future home-for-phones see)
┌──────────────────────┐
│ Shop by brand        │
│ ┌─────┐ ┌──────────┐ │
│ │Toyota │  photo   │ │
│ │Subaru │ 4:3      │ │
│ │  ▾    │──────────│ │
│ └─────┘ RAV4 · 85M  │
│          ● ○ ○       │
└──────────────────────┘
```

- **Rail**: vertical, 96px column, 44px+ buttons with the brand name and its count, its own scroll
  with snap so a long brand list never pushes the photo. Active button uses the chosen action
  colour (§3.1) with the dark label. `role="tablist" aria-orientation="vertical"`, ArrowUp/Down,
  Home/End, `aria-selected`.
- **Stage**: that brand's cars, one large photo, caption (name · price), pager dots when a brand
  has several, **no auto-advance** (`SKILL.md` §6). A photo opens the listing page, not
  `CarModal`. "See all N Toyotas →" goes to `/marketplace?make=Toyota`.
- **Brands**: `src/lib/brand.ts` exports `carBrand(car)` (`car.brand ?? name.split(" ")[0]`) and a
  display order; `brand?: string` joins `CarRecord` for explicit overrides. Only brands with at
  least one available car appear, and the section hides itself entirely when there are none.
- **States**: skeleton rail + stage while loading; "Photo coming soon" placeholder when a car has
  no photo. Two brands must look deliberate, not like a list that failed to load.
- **Deletions in the same wave**: `InventorySection.tsx` and only those `inv-*` / `inventory-*`
  rules proven unused afterwards (`.car-card`, `.car-card--premium` are shared with the
  marketplace grid and stay).
- **Phone never sees this page** (the server redirects `/` → `/marketplace`), so the phone work
  that matters remains the marketplace: search and chips first, then the grid, price on the card,
  "Price on request" when there is none.

### 3.4 Trust facts get one home

`src/lib/site.ts` grows into the single source: `SITE.social` (only real URLs), `SITE.hours` per
day, `SITE.replyPromise`, optional `SITE.stockCount` (from listing data when a read-only source
exists, else the owner fact) and `SITE_CLAIMS: { text, proven }[]` where `proven: false` hides the
claim instead of deleting the copy. `docs/owner-facts.md` is the fill-in file; a blank line means
hide, never guess.

### 3.5 The gauge band stays in the shell

The prompt's Phase 3A says "show the gauge banner on Today only". The band is not a Today panel:
it sits in `src/components/dashboard/DashboardShell.tsx:361`, so it renders on **every** dashboard
page, has photo mode and crop focus (`WORKLOAD_BAND_PLAN.md` Phase 2c done) and is guarded by
`smoke:band`. Recommendation: keep it as the staff shell's identity (the strongest pit-lane element
the product has) and take the rest of Phase 3A — one record view with `?item=ID`, one pinned
primary action, reject/delete behind a `⋯` sheet, phone cards under 112px.

### 3.6 States the prompt names but does not assign

"Photo coming soon" (Phase 1) and "Price on request" (Phase 3) are new visual states, and
`SKILL.md` §3 requires loading, empty, error and offline for every list. Assign: placeholder and
price-on-request to Phase 3; the four list states to whichever phase touches the list.

### 3.7 The Phase 2 acceptance gate needs a tool

"an axe scan at 375 and 1440px shows no serious or critical violations" — no axe package is
installed and the prompt forbids new dependencies without asking. Either add `@axe-core/cli` as a
devDependency and run it against the same headless Chrome, or write `scripts/check-a11y.mjs` in
the existing CDP style covering only the four rules the prompt names (label association, heading
order, computed contrast, target size). The first is more honest; the second adds nothing.

### 3.8 Already done — do not redo, do not undo the guard

- Board queue chips already scroll in one row (`5f771ff`); `smoke:mobile` fails if they wrap
  (`{"pills":11,"rows":1,"scrollable":true,"overflowX":"auto"}`).
- Order status cannot move illegally: `PATCH /api/dashboard/orders` goes through `transition()`
  and answers 409 for a backwards move (`tests/unit`, `smoke:comms`).
- `smoke:accounts` seeds its own guest booking; `smoke:mobile` visits `/dashboard/board`.

### 3.9 Rule conflict to resolve in Phase 1

"Do not change … authentication" vs "only a 401 says Invalid email or password". Scope it to the
sign-in page's status-to-message mapping (read the response code, change the sentence); no API
change. If the API would have to change, stop and ask.

## 4. Open decisions for the owner

| # | decision | options | state |
| --- | --- | --- | --- |
| 1 | action colour | A today / B Fire fill + dark label / C `#C23808` fill | **closed 30 Dec for the merge**: no answer arrived, so **B** ships (Fire fill, `#0e0e0e` label, 4.84:1) with the brand rail on it. Flipping to A or C is one line in `globals.css` (`--action-fill` / `--action-ink`) |
| 2 | hero slideshow | — | **closed 30 Dec**: the hero is already one static photo (`HomeHero.tsx:79`); no slideshow exists |
| 3 | gauge band | keep in the staff shell (recommended) / Today only | **open**, blocks Phase 3A |
| 4 | accessibility gate | add `@axe-core/cli` devDependency / hand-rolled `check-a11y.mjs` | **open**, blocks the Phase 2 done-when |
| 5 | owner facts | fill `docs/owner-facts.md` now / hide every unproven claim until they arrive | **open**, blocks Phase 1 |

## 5. Branch and order of work

```
main             0c23f41   updated by PR from master only (PRs #1–#12 so far)
master           897a746   direction + home-brands + ui-cadence merged, 30 Dec
 └─ design/turnaround            integration branch, this review + harness
     ├─ turnaround/direction      365b71d merged · owner direction (SKILL.md §10, §6, docs/row-pattern.md)
     ├─ turnaround/ui-cadence     f444b11 merged · the four UI lanes and the 90-day cycle
     ├─ turnaround/home-brands    5a9ec35 merged · the brand showcase replaces the home inventory grid
     ├─ turnaround/row-pattern    next · shared dashboard row pattern, signed-in compare shots
     ├─ turnaround/phase-1        trust: testimonials, unproven claims, failing greys
     ├─ turnaround/phase-2        forms and readability (needs decisions 4 and 5)
     └─ …
```

How a branch reaches main, standing:

```
turnaround/<work>  --ff or rebase-->  design/turnaround  --ff-only-->  master  --PR-->  main
```

Never push to `main`; never force-push `master` or `main`; every branch ends with its report in
`docs/phase-reports/` and, if it touches code, a green CI run on the PR to `main`.

Phase 0 is done: baseline shots, the action-colour sheet and this review. The owner's order of
work (30 Dec) is **direction → home brand showcase → dashboard rows → compare-sheet diff
tooling**, with the phases of `IGNITE_TURNAROUND_PROMPT.md` continuing from there. Each branch
ends with `npm run design:compare -- --label <branch> --against before` and a one-page report in
`docs/phase-reports/` (`home-brands.md` is the first).

## 6. Owner direction (30 Dec)

Recorded verbatim in intent, and made standing: the same words are in `SKILL.md` §10 so every
session reads them before touching UI.

> "I want a modern clean UI, best for mobile use and desktop/browser. For example, since we have
> an almost reliable marketplace, our inventory section on Home should instead turn into an image
> section: a highlight vertical-scroll button that selects a car brand. When you log into the
> dashboards, especially in areas where rows have been used, you can refer online, into templates:
> check out some of the best row designs."

What that means for the code:

1. **Modern, clean, phone-first and desktop-equal.** New UI is judged at 360, 390, 768, 1024 and
   1440px on the compare sheet, not on one width.
2. **Home shows images, not a second marketplace.** The home inventory grid becomes a brand image
   section with a vertical rail (`§3.3` for the wireframe and the data facts).
3. **Dashboard rows follow one shared pattern**, written out in `docs/row-pattern.md` with the
   references (IBM Carbon data table, Linear, Stripe) and the phone card shape.
4. **The marketplace bears the phone traffic** — the server redirects a phone at `/` there — so
   the marketplace, not home, is where phone work counts most.

