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
  category — with snap scrolling and peeking cards. **See all** on a shelf
  applies that category and switches to the 2-up results grid; **View all N**
  shows everything; **← Categories** returns to the rails. Any search, filter
  or sort change switches to the grid automatically.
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

## Verification tooling

- `npm run pwa:check -- --url <origin>` — HTTP installability checklist for Chrome/Android
  (manifest, icons with real PNG dimensions, start_url, service worker, HTTPS).
- `npm run smoke:pwa` (needs `next start -p 3011` + Chrome/Edge) — 90 checks:
  manifest/icons/screenshots + headers, phone `/` → `/marketplace` (302) while
  desktop and crawlers stay on home, `Page.getInstallabilityErrors` (must be
  empty), service worker activation + control, server redirects through the
  worker, **offline routing** (cached page with query string, self-contained
  offline screen for uncached routes, offline pill, online recovery), and the
  phone shell at 390×844 (Shop · Rent · Parts · Sell · Account tab bar, 44px
  app-bar targets, category shelves → "See all" → 2-up results grid, hidden
  website copy, drawer, install sheet once-per-session + manual, desktop layout
  untouched).
- `npm run smoke:mobile` (needs `next start -p 3011`, Chrome/Edge and the seeded
  test accounts) — 273 checks across **all 39 routes** at 390×844 (public,
  customer, partner and staff): phone `/` lands on `/marketplace`, no horizontal
  overflow, 5-tab bottom bar + active tab on every site page (including
  `/partners`, `/partner/login` and the partner portal), 44px app-bar menu, slim
  app footer, padding above the tab bar, no marketing prose (hero blurb,
  Sections chip, footer grid), category shelves scrolling horizontally on
  `/marketplace`, `/rent` and `/equipment`, shelf "See all" → filtered 2-up
  grid → "← Categories" round-trip, and touch-target minimums for secondary
  controls (sidebar links, filter rows, marketplace tabs, shelf controls, card
  save/compare tools, footer links, inventory pills). Staff pages must hide the
  site tab bar, drop its bottom padding, keep a 44px menu button, and scroll
  wide tables inside their card instead of clipping columns. Account checks log
  in as the seeded student (lands on the School tab with School + Licence tabs)
  and the seeded buyer (lands on Orders with no School tab); `/garage` lands on
  `/account`.
