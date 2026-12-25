# Installing Ignite RV on a phone (PWA) & the mobile app shell

Ignite RV ships as an installable PWA. On phones (≤ 768px) the site renders a
dedicated app shell — compact top app bar (cart + menu), slide-in menu drawer,
bottom tab bar (Shop · Rent · Parts · Sell · Account), bottom-sheet install
prompt and an offline screen — and once installed it runs full-screen
(`display: standalone`) with dark status bar, safe-area padding for notches and
offline browsing.

## The phone app is functionality-first

- **Phones land on the marketplace, not the home page.** The **proxy**
  (`src/proxy.ts`, the Next.js 16 rename of `middleware.ts`) answers a phone
  `GET /` with a 302 to `/marketplace` (detected from `sec-ch-ua-mobile` or a
  mobile UA; crawlers, tablets and desktop keep the marketing home). The
  manifest `start_url` is `/marketplace?source=pwa` so installed launches skip
  the redirect hop. The service worker follows the redirect explicitly
  (`redirect: "follow"`, `cache: "no-store"`) and hands it back to the browser
  so the URL updates — on a real phone the worker's own fetch carries the
  phone's mobile UA, which is what the proxy needs to see.
- **Category shelves.** While browsing (no search, filters or custom sort)
  `/marketplace`, `/rent` and `/equipment` show horizontally scrolling category
  rails — Featured, For rent, SUVs / Sedans / Trucks, and one rail per parts
  category — with mandatory snap scrolling and one card per view (a sliver of
  the next card peeks in as the swipe affordance). **See all** on a shelf
  applies that category and switches to the single-column results grid; **View
  all N** shows everything; **← Categories** returns to the rails. Any search,
  filter or sort change switches to the grid automatically.
- **No website copy on phones.** Browse screens hide their marketing hero;
  content pages show a compact title bar (eyebrow + blurb hidden); the
  "Sections / Explore" sidebar chip is removed (tabs + drawer replace it);
  card blurbs, FAQs and "how it works" prose are hidden; the footer is a slim
  strip (©, Install app, Partner/Staff login); the bottom tab bar covers
  navigation. Desktop keeps the full marketing pages.
- **Home is desktop-only on phones.** If a narrow desktop window still renders
  `/`, the marketing sections are hidden and the hero is condensed; the
  inventory grid stays.

## Why installation "doesn't show up" on a phone

Browsers only allow installing a PWA from a **secure context (HTTPS)**.
`http://localhost:3000` works on the PC because `localhost` is trusted — but a
phone opening `http://192.168.x.x:3000` over Wi‑Fi is **not** a secure context:
no service worker, no install prompt, no home-screen app.

The in-app install sheet now tells visitors this explicitly ("Installing needs a
secure https:// address") instead of failing silently.

## How to install on a phone

### Android (Chrome / Edge / Samsung Internet)
1. Open the site over **HTTPS** (a deployed domain, or a tunnel — see below).
2. Chrome shows the install sheet → tap **Install app**; or use **⋮ → Install
   app / Add to Home screen**.
3. The Ignite RV icon appears on the home screen; it opens full-screen.

### iPhone / iPad (Safari)
1. Open the site over **HTTPS** in **Safari** (not Chrome/WhatsApp/Facebook).
2. Tap **Share → Add to Home Screen → Add**.
3. Ignite RV opens standalone from the home screen. (iOS 16.4+ also needs HTTPS
   for the app's offline capability.)

### If the link was opened inside WhatsApp / Instagram / Facebook
In-app browsers cannot install PWAs. The install sheet tells the visitor to tap
**⋮ → Open in Chrome** (or Safari) and install from there.

## Testing on a phone from this machine (HTTPS options)

| Option | Command | Notes |
| --- | --- | --- |
| HTTPS dev server | `npm run dev:https` (or `NEXT_PUBLIC_ENABLE_SW=1 npm run dev:https`) | Next generates a self-signed cert. Android/iOS must trust the cert for the SW to register; on Android Chrome you can alternatively open `chrome://flags/#unsafely-treat-insecure-origin-as-secure`, add `https://<LAN-IP>:3000` and relaunch. |
| HTTPS tunnel (easiest) | e.g. `cloudflared tunnel --url http://localhost:3000` (or ngrok) | Gives a real `https://…` URL your phone can open with zero cert setup. Works with `npm run dev` if `NEXT_PUBLIC_ENABLE_SW=1` is set, or with a production `npm run build && npm run start`. |
| Production | any HTTPS host (`npm run build && npm run start` behind TLS) | Required for real users. `npm run pwa:check -- --url https://your-domain` verifies the installability basics. |

> **Phone access to the dev server (HMR / dev assets):** Next.js 16 blocks
> cross-origin dev resources (`/_next/webpack-hmr`, `/_next/*` dev assets)
> unless the origin host is listed in `allowedDevOrigins`
> (`node_modules/next/dist/docs/.../allowedDevOrigins.md`). `next.config.ts`
> builds that list at startup from this machine's LAN IPv4 addresses (e.g.
> `192.168.1.3`) plus `*.local`; extra hosts (an HTTPS tunnel, a custom
> hostname) go in `ALLOWED_DEV_ORIGINS`, e.g.
> `ALLOWED_DEV_ORIGINS=tunnel.example.com` in `.env.local`. Restart
> `npm run dev:https` after changing it. If the browser console still shows
> *"Blocked cross-origin request to Next.js dev resource /_next/webpack-hmr
> from …"*, the running dev server predates the config — restart it. (The LAN
> IP changes with DHCP, which is why it is detected instead of hard-coded.)

> The service worker is registered in **production builds** always, and in dev
> only when `NEXT_PUBLIC_ENABLE_SW=1` is set (so dev hot-reload isn't cached).
> The install sheet appears on phones once per browser session, and returns
> 7 days after "Not now". It is hidden automatically when already installed.

## Troubleshooting: "buttons don't work on my phone" (dead menu / dead tabs)

If the phone shows the app shell but the **menu (hamburger) button does nothing**
— while the logo and bottom-tab links still navigate — the page's JavaScript
chunks failed to load. That is the classic symptom of a **stale server left
running from before a rebuild**: a `next start` process started before
`npm run build` keeps serving old HTML that points at hashed JS chunks which no
longer exist on disk, so React never hydrates and every control with an
`onClick` is dead (plain `<a>` links still work, which is why only the menu
appears broken).

Check in 30 seconds (any port your phone uses):

```powershell
node -e "fetch('http://127.0.0.1:3000/').then(r=>r.text()).then(async h=>{const m=h.match(/\/_next\/static\/[^\"']+?\.js/);console.log(m[0], (await fetch('http://127.0.0.1:3000'+m[0])).status)})"
```

Every chunk URL must return `200`. If `/` fails or chunks return 404, stop every
old server (check `Get-NetTCPConnection -State Listen` for 3000/3011), then:

```powershell
npm run build
npm run start -- -p 3000   # or the port your phone opens
```

Reload once on the phone. The service worker revalidates `/sw.js` and bypasses
the HTTP cache for navigations, so the fresh build is picked up on the next
load.

## Hardening (Phase 0 of the native-app pass)

- **Fonts resolve.** The self-hosted font CSS variables now sit on `<html>`, where
  `globals.css` resolves `--font-bebas`/`--font-dm` (`:root`). Putting them on
  `<body>` made both variables invalid on `<html>`, so the whole site fell back
  to a serif font. `smoke:mobile` now asserts the computed body/heading families
  are loaded font faces, not fallbacks.
- **`data/` is runtime state, not source.** Untracked and ignored. Every store
  self-seeds its JSON file from defaults on first read (`json-db.readJson`
  writes the fallback when the file is missing), so a fresh checkout works with
  an empty `data/` folder. Seed the demo accounts with `npm run seed:test-accounts`.
- **Service worker v5.** `/account`, `/cart`, `/checkout`, `/login`, `/register`,
  `/garage`, `/dashboard` and `/partner` are never written to the page cache.
  Offline, a navigation to one of them shows the self-contained offline screen
  instead of a stale snapshot or the browser error page. A successful
  `POST /api/auth/*/logout` deletes the page cache so the next person on the
  device cannot open the previous customer's screens.
- **`?next=` is validated.** `safeNextPath()` (`src/lib/safe-next.ts`) only
  accepts plain same-origin paths; `//evil.com`, `/\evil.com`, absolute URLs and
  control characters fall back to the default landing.

## Native app shell (Phase 1)

Phones now behave like a screen-based app rather than web pages in an app
frame. URLs, data and APIs are identical to the desktop site — only the
presentation differs.

**Screen model (`src/lib/app-shell.ts` — the single source of truth):**
- **Tab roots** — `/marketplace`, `/rent`, `/equipment`, `/sell`, `/account`:
  logo app bar + bottom tab bar. Tab switches cross-fade; the tab bar stays.
- **Pushed screens** — everything else (`/listings/*`, `/cart`, `/checkout`,
  `/login`, `/register`, `/mechanics`, `/mechanics/*`, `/school`, `/licences`,
  `/hosts`, `/partners`, `/services`, `/contact`, `/partner*`, `/compare`, 404,
  offline):
  56px **AppBar with a 48px back chevron + short screen title**, an optional
  cart action, and **no bottom tab bar**. The body drops the tab-bar padding.
- **Back** pops one screen (`history.back()`). Open a pushed screen from a
  shared link / shortcut (empty in-app stack in `sessionStorage`) and Back goes
  to the screen's parent (listing → `/marketplace`, checkout → `/cart`,
  auth → `/account`).

**Motion (`ShellRuntime`, mounted once in `RootLayout` so it survives the
per-page `SiteLayout`):** pushed screens slide in from the right, Back slides
back from the left, tab switches cross-fade (CSS animations on the app bar +
main column; disabled under `prefers-reduced-motion`; desktop keeps its old
page fade). Tab roots remember their scroll offset; Back restores the previous
screen's scroll; forward navigation starts at the top.

**Primitives (`src/components/shell/`):**
- `BottomSheet` — rises from the bottom, drag-to-dismiss, backdrop tap,
  Escape, scroll lock, focus restore, and **Back closes it** (one history
  entry; never closes the app). Optional `headerAction` (e.g. "Clear all"), a
  pinned `footer` (e.g. "Show N results") and `size="full"` for media viewers
  (no grabber/drag, the body gets the whole screen — the photo lightbox).
- `ActionBar` — fixed bottom CTA bar for pushed screens (portalled, lifted
  above the keyboard).
- `Toast` — app toasts via `toast(message, tone)` + one `<Toaster />`.
- `Skeleton` — shimmer placeholders (`SkeletonListingCard`, `SkeletonGrid`,
  `SkeletonLines`).
- `FormField` — label + control + hint/error wrapper (`aria-describedby`
  friendly).
- `useKeyboardInset` — `visualViewport` → `--kb-inset` + `kb-open`; the tab bar
  hides while typing and the action bar/sheet lift above the keyboard.
- Tokens on phones: `--appbar-h: 56px`, `--actionbar-h: 68px`, `--tap: 48px`,
  `--tabbar-h: 62px`; no phone type below 12px; inputs stay 16px (no iOS zoom).

Devices that are not phones (desktop) never see the pushed AppBar block, the
action bar or the shell motion.

## Sell flow + photos (Phase 2)

`/sell` on phones is a seven-step flow — **What → Details → Price → Photos →
About → Contact → Review** — submitting through the same `POST /api/sell`
endpoint with the same `sellRequestSchema` payload the desktop form uses. The
desktop sell page is untouched (it is simply hidden on phones).

- Step 1 keeps the tab bar (it is the Sell tab). Steps 2+ take over the AppBar
  with a back chevron and a step title (`Details · 2/7`, …), hide the tab bar,
  and drop its reserved padding (`html[data-override="no-tabbar"]`).
- The phone Back button / AppBar chevron walks one step at a time (one history
  entry per step); step 1 Back leaves the screen normally.
- The draft is saved to `sessionStorage` (`igniterv:sell-draft-v1`) on every
  change, so a reload or an accidental exit resumes the same step and values.
  It is cleared on submit.
- Empty/invalid fields show an inline error and keep the user on the step.
- **Photos**: up to 6, picked from the camera or gallery (`accept="image/*"`),
  downscaled in the browser to ≤1600px JPEG, then uploaded to the shared
  `POST /api/uploads` (JPG/PNG/WebP verified by magic bytes, ≤5 MB). The
  returned URLs go into `imageUrls[]`, an optional array on the shared sell
  schema and `SellRequest` record.
- **Storage**: runtime uploads live in the gitignored `<project>/uploads/`
  folder and are served by `GET /api/uploads/[...path]` — not `public/`, because
  Next only serves public files it knew about at build time (an upload written
  after `next build` 404s from `public/`). The staff dashboard's car photo
  upload uses the same helper, so it works in production too. Seed images stay
  tracked in `public/uploads/seed/`.
- The result screen (not a toast alone) confirms the reference number and
  offers List another / Browse marketplace / WhatsApp.

## Marketplace, listing detail and account (Phase 3)

Three more phone screens were rebuilt as app screens. Same URLs, same APIs,
same Zod schemas — the desktop DOM and CSS paths are unchanged.

**Marketplace / rent / parts header (phones)**
- The sticky row is one **search pill** (leading icon, own ✕ clear button,
  `enterKeyHint="search"`, native webkit clear suppressed) plus a **48px filter
  button** with a count badge. The old "Search" submit button and the sort
  `<select>` are gone on phones (search was already live on every keystroke).
- **Departments** are a 4-segment control — All · Buy · Rent · Parts (with
  counts) — that fits 360px without scrolling; it is not shown on the locked
  views (`/rent`, `/equipment`) or while the keyboard is open (`html.kb-open`).
- **Active-filter chips**: one removable chip per facet selection (Category,
  Condition, Price band, Listing type, Inspected, equipment fitment/import)
  with **Clear all**. Search text stays in the field. The chip row and the
  badge both come from one `activeChips` memo, so they never disagree.
- A thin **meta row** shows the result count (also in browse mode), `Save
  search` when filtering, and a **sort chip** that opens the filter sheet.
  `← Categories` replaces the count when a sort or "View all" is active.
- Browsing is unchanged: category shelves with `View all N →` / `See all →`.
  Typing, filtering or sorting switches to the single-column grid as before.

**Filter sheet (phones)** — replaces the sideways sidebar drawer
- The facet markup is shared with the desktop `<aside>` (`renderFacets`), so
  both stay in sync. On phones it renders inside `BottomSheet`: **Sort by**
  radio rows on top, then the facet groups as accordions (a group with a
  selection stays open; only Category starts open), 48px rows, the website
  `SidebarExplore` dropped, **Clear all** in the header and a pinned
  **`Show N results`** footer that closes the sheet. Drag, backdrop tap, Escape
  and **Back** all close it. `.marketplace-section .mp-sidebar` is hidden on
  phones (the 769–900px tablet drawer is untouched).

**Listing detail (`/listings/*`)**
- The AppBar title becomes the **listing name** (via `setScreenOverride`); the
  text "← Back to marketplace" link is hidden on phones.
- **Full-bleed swipeable gallery**: scroll-snap track with a `2 / 3` counter
  (rAF-throttled scroll listener) and an inspection badge overlay. Tapping a
  photo opens a **full-screen lightbox** (`BottomSheet size="full"`, starts at
  the tapped photo, swipeable, ✕ or Back closes it). Desktop keeps the main
  image + thumb strip.
- Under the price: 3 compact rate cards, then **quick-fact tiles** (Year,
  Mileage, Type, Colour / Fits, Years, Brand, Condition) built by
  `quickFacts()` — the full spec grid remains in Overview.
- **Tabs are replaced by stacked sections** (Overview, Reviews) plus a contact
  row (WhatsApp / Call with Tabler icons, no emoji).
- **Fixed `ActionBar`**: save + compare icon toggles and the listing's primary
  CTA — `Add to cart` (disabled when out of stock), `Inquire to buy`,
  `Book rental`, or `Buy` + `Book` for cars that are both. Add-to-cart confirms
  with a toast on phones.
- **Buy inquiry / Book rental** open in bottom sheets from the ActionBar using
  the existing `BuyTab` and `BookingForm` components (same endpoints), so the
  booking success screen renders inside the sheet. Desktop tabs are untouched.

**Account (logged in)**
- The 12-tab desktop strip becomes a **hub**: identity row (email · phone +
  48px sign-out button) and **grouped cards** — Your activity / Saved / You —
  with one 56px row per section (icon, label, count badge, chevron) driven by
  the same purpose-aware `visibleTabs`.
- Tapping a row **pushes the section**: AppBar back + section title, tab bar
  hidden, URL synced to `/account?tab=<key>` (`replaceState`, the same call the
  marketplace uses for its filters), and Back returns to the hub. Deep links
  such as `/account?tab=school` (signup / purpose landing) open the section
  directly with Back landing on the hub.
- Section content is the same panel JSX as the desktop tabs (`renderPanel`),
  restyled for phones: cards stack (actions become a bottom row), saved
  listings become compact rows, empty states become dashed cards with a 48px
  CTA, loading shows skeleton rows.
- **Profile**: purpose pills wrap, **show/hide password toggles** on both
  password fields, and a **Sign out** button at the bottom (also the icon in
  the hub identity row). Desktop keeps the tab strip and the plain inputs.

## Verification tooling

- `npm run pwa:check -- --url <origin>` — HTTP installability checklist for Chrome/Android
  (manifest, icons with real PNG dimensions, start_url, service worker, HTTPS).
- `npm run smoke:pwa` (needs `next start -p 3011` + Chrome/Edge) — 95 checks:
  manifest/icons/screenshots + headers, phone `/` → `/marketplace` (302) while
  desktop and crawlers stay on home, `Page.getInstallabilityErrors` (must be
  empty), service worker activation + control, server redirects through the
  worker, **offline routing** (cached page with query string, self-contained
  offline screen for uncached routes, offline pill, online recovery), **cache
  privacy** (private pages never stored, offline private page falls back to the
  offline screen, logout purges cached pages), and the
  phone shell at 390×844 (Shop · Rent · Parts · Sell tab roots, 44px app-bar
  targets, pushed `/login` + `/cart` with back chevron + title and no tab bar,
  category shelves → "See all" → single-column results grid, hidden website copy,
  drawer, install sheet once-per-session + manual, desktop layout untouched).
- `npm run smoke:mobile` (needs `next start -p 3011`, Chrome/Edge and the seeded
  test accounts) — 361 checks across **all 40 routes** at 390×844 (public,
  customer, partner and staff): phone `/` lands on `/marketplace`, no
  horizontal overflow, every route classified into its shell kind — tab roots
  (`/marketplace`, `/rent`, `/equipment`, `/sell`, `/account`) show the 5-tab
  bar + active tab + 44px menu + tab-bar padding, pushed screens show the
  AppBar back chevron (≥44px) + screen title with **no tab bar** and no dead
  padding (screens with an `ActionBar` must reserve its height instead),
  overlays (`/account?tab=school`) show the AppBar with no tab bar — plus slim
  app footer, no marketing prose (hero blurb, Sections chip, footer grid),
  self-hosted font resolution, category shelves scrolling horizontally on
  `/marketplace`, `/rent` and `/equipment`, shelf "See all" → filtered
  single-column grid → "← Categories" round-trip, **marketplace header + filter sheet**
  (sticky search pill, 48px filter button, 4 segments, no Search button /
  toolbar / sidebar; typing filters to the grid + clear button; sheet with sort
  radios, 48px facet rows, only Category open, badge + chip + Show N on tick,
  "Show N results" closes it, chip ✕ removes the filter, Back closes the sheet,
  sort radio → sort chip + `← Categories`), **native navigation** (card →
  pushed listing with a push transition + shell stack entry → AppBar back pops
  with a pop transition back to `/marketplace`), **listing detail** (pager
  counter + swipe, AppBar = listing name, Overview/Reviews sections + quick
  facts, ActionBar toggles + CTAs clearing the content, lightbox opens at the
  tapped photo and Back closes it, Book/Buy sheets, part listing with Add to
  cart → toast), **sell flow** (step 1 choices + tab bar, step 2 AppBar
  takeover with back + step title and no tab bar, saved draft, inline
  validation on empty details, AppBar back returning to step 1, the `image/*`
  photo picker on the photos step, review summary with Submit), and
  touch-target minimums for secondary controls. Staff pages must hide the site
  tab bar, drop its bottom padding, and show a fixed **dashboard bottom tab
  bar** (≥4 tabs, ≥48px items) while they scroll wide tables inside their card
  instead of clipping columns. **Account** checks log
  in as the seeded student (hub rows = School + Licence, no Orders, 56px rows,
  identity + sign-out row; `/account?tab=school` deep link opens School and
  Back lands on the hub; row tap pushes a section with the AppBar title and
  `?tab=` URL, Back restores the hub; Profile has password toggles + sign out)
  and the seeded buyer (hub shows Orders with its count, no School);
  `/garage` lands on `/account`.
- `npm run smoke:compare` — 12 checks. Starts from a clean Chrome profile and
  targets the visible results grid only (the phone category shelves are also
  in the DOM, hidden on desktop, with duplicate cards).
