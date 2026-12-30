# Ignite RV turnaround: design direction review

Status: review for the owner. Branch: `design/turnaround` (off `master` `ffbfc62`).
Nothing in `src/` has changed yet; this document and the harness are the whole of step one.

Companion documents: `IGNITE_TURNAROUND_PROMPT.md` (the phases), `SKILL.md` (the design rules),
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

### 3.3 What the home page becomes

Today (`src/app/page.tsx`) home is eight sections and two car strips. After Phase 1 removes the
testimonials and unproven claims and Phase 3 caps featured at four, the page should read:

```
nav
HERO        one real photo (4:3, under 150 KB) | "Cars, rentals and parts in Kampala"
            [Browse cars] [WhatsApp us]                         <- the memorable element
TRUST LINE  {stock} cars · Mon–Sat 8am–6pm · reply the same working day   (once, not twice)
FEATURED    4 vehicles, the marketplace card, the whole card is the link
SERVICES    Beyond the Showroom — 4 cards (unchanged)
PROCESS     How it works — buying a car only, 3 steps
CONTACT     visit / call / WhatsApp
```

- `MarketplaceStrip` folds into `InventorySection`; `TrustBar` folds into the trust line.
- The auto-playing slideshow goes: it is the heaviest thing on the first screen (Phase 5's
  150 KB image budget) and `SKILL.md` §6 would require a visible pause and a reduced-motion stop.
  One static hero photo carries the same story. **Confirm before Phase 3.**
- Phone never sees this page (the server redirects to `/marketplace`), so phone work is the
  marketplace: search and chips first, then the grid, price on the card, "Price on request" when
  there is none.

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

| # | decision | options | blocks |
| --- | --- | --- | --- |
| 1 | action colour | A today / B Fire fill + dark label / C `#C23808` fill | Phase 2 |
| 2 | hero slideshow | drop for one static photo (recommended) / keep with pause control | Phase 3 |
| 3 | gauge band | keep in the staff shell (recommended) / Today only | Phase 3A |
| 4 | accessibility gate | add `@axe-core/cli` devDependency / hand-rolled `check-a11y.mjs` | Phase 2 done-when |
| 5 | owner facts | fill `docs/owner-facts.md` now / hide every unproven claim until they arrive | Phase 1 |

## 5. Branch and order of work

```
main             0c23f41   untouched until the owner merges
master           ffbfc62   untouched by design work
 └─ design/turnaround            integration branch, this review + harness
     ├─ turnaround/phase-1       one phase per branch, merged after its sheet is accepted
     ├─ turnaround/phase-2
     └─ …
```

Phase 0 is done: baseline shots, the action-colour sheet and this review. Phase 1 starts once
decisions 1–5 have an answer (1 and 5 matter first; 2–4 can wait for their phase). Each phase
ends with `npm run design:compare -- --label phase-N --against before` and a one-page report, and
`master` / `main` only change when the owner merges them.

