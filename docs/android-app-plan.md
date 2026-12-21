# Ignite RV — Android App Plan

The web app is now a full **installable PWA** (manifest, service worker, icons,
offline page, install prompt). That is deliberately the foundation for the
Android app: we ship one codebase and wrap it, instead of rebuilding the
marketplace in native code.

## What ships today (PWA — done)

| Piece | Location | Purpose |
| --- | --- | --- |
| Web app manifest | `src/app/manifest.ts` → `/manifest.webmanifest` | Name, icons, standalone display, theme `#0e0e0e`, `start_url` `/marketplace?source=pwa` (phones open on the marketplace), shortcuts for Rent / Buy / Sell / Host / Garage |
| Icons | `public/icons/` (`icon-192/512`, `maskable-192/512`, `apple-touch-icon`) | Installable on Android, iOS, desktop. Regenerate with `node scripts/generate-pwa-icons.mjs` |
| Service worker | `public/sw.js` | Precache pages + offline fallback, network-first navigations, cache-first images/static assets, never caches `/api/` or `/dashboard` |
| Offline page | `src/app/offline/page.tsx` | Shown when a navigation fails with no cache |
| Install prompt | `src/components/PwaManager.tsx` | Captures `beforeinstallprompt`, shows a dismissible "Install Ignite RV" banner (7-day snooze); shows iOS Share → Add to Home Screen steps on Safari |
| Android asset links | `src/app/.well-known/assetlinks.json/route.ts` | Serves `/.well-known/assetlinks.json` once `ANDROID_PACKAGE_NAME` + `ANDROID_CERT_SHA256` env vars are set |
| Root metadata | `src/app/layout.tsx` | Manifest link, theme-color, `viewport-fit=cover`, apple-touch-icon, standalone status bar |

Users who visit on Android Chrome get the native install prompt / our banner and
get an app icon in their launcher that opens full-screen (no browser bars),
works offline for cached pages, and uses the same login, garage and bookings.

---

## Recommended path: Phase 1 — Trusted Web Activity (TWA) on Google Play

**Why first:** lowest cost, zero duplicated features, Play Store presence in
days, and every web deploy updates the app instantly (no store review). A TWA
is a thin native Android shell (one `Activity`) that renders our PWA full-screen
and verifies ownership via Digital Asset Links.

### Prerequisites

1. **Production HTTPS domain** — e.g. `https://igniterv.co.ug` (TWA requires
   HTTPS with a valid certificate; set `NEXT_PUBLIC_APP_URL` accordingly).
2. **Deploy this codebase** so `/manifest.webmanifest`, `/sw.js` and
   `/offline` are live on that domain.
3. **Node 18+**, **JDK 17**, Android SDK command-line tools (Bubblewrap can
   install them on first run).

### Build steps (one-time)

```bash
# 1. Install the Bubblewrap CLI
npm install -g @bubblewrap/cli

# 2. Initialise the Android project from the live manifest
mkdir android && cd android
bubblewrap init --manifest https://igniterv.co.ug/manifest.webmanifest
#    Package name: ug.co.igniterv.app   (recommended, matches the .co.ug domain)
#    App name:     Ignite RV
#    Accept defaults for display, theme #e8440a, background #0e0e0e

# 3. Create the signing key (keep it safe + backed up — needed for every update)
keytool -genkeypair -v -keystore igniterv-release.keystore -alias igniterv \
  -keyalg RSA -keysize 2048 -validity 10000

# 4. Build the Android App Bundle for Play
bubblewrap build
#    Produces app-release-bundle.aab (upload to Play) and app-release-signed.apk (sideload test)

# 5. Print the certificate fingerprint used in asset links
bubblewrap fingerprint
```

### Wire the Digital Asset Links (no code change needed)

Set these env vars on the production host:

```env
ANDROID_PACKAGE_NAME=ug.co.igniterv.app
ANDROID_CERT_SHA256=<Play App Signing SHA-256>[,<upload-key SHA-256>]
```

`/.well-known/assetlinks.json` then returns the `delegate_permission/common.handle_all_urls`
statement. **Important:** if you enable Play App Signing (default for new
apps), Google re-signs the bundle — use the **Play App Signing certificate
SHA-256** from Play Console → *Test and release → Setup → App signing*, plus
the upload key fingerprint if you also test locally. Without a matching
fingerprint the app opens with a "Custom Tab" address bar instead of
full-screen.

Verify:

```bash
curl https://igniterv.co.ug/.well-known/assetlinks.json
```

### Play Console checklist

- **App content:** privacy policy URL (needs a `/privacy` page), data safety
  form (we collect name/phone/bookings — declare it), content rating
  questionnaire, target audience (18+), ads: none.
- **Store listing:** short description, full description, 2–8 phone
  screenshots (take them from the installed PWA), 512×512 hi-res icon, feature
  graphic 1024×500.
- **Testing:** upload to Internal testing first, install via the opt-in link,
  verify: install without address bar, login persists, checkout & host
  application submit, offline page appears in airplane mode.
- **Release:** promote to Production (review typically 1–7 days for new apps).

### Deep links

Bubblewrap's default intent filter already routes every URL under the
manifest `scope` (`/`) to the app, so a link like
`https://igniterv.co.ug/listings/toyota-prado--abc123` opens inside the app
once installed. No extra code needed.

### Updating the app

- **UI/content/business logic changes:** just deploy the website — the app
  picks it up on next load (bump `VERSION` in `public/sw.js` only when the
  precache list changes, so old cached assets get purged).
- **Shell changes** (icon, name, splash screen, Play policy target SDK bump):
  re-run `bubblewrap update` + `bubblewrap build` and upload a new bundle
  (bump `appVersionCode`).

---

## Phase 2 — Native capabilities with Capacitor (only when needed)

If the business later needs features the web cannot do well on Android, wrap
the same Next.js app with [Capacitor](https://capacitorjs.com) instead of TWA,
or keep the TWA and add web push. Candidate features and plugins:

| Need | Why web/TWA falls short | Capacitor plugin |
| --- | --- | --- |
| **Push notifications** (booking confirmed, car approved, payout sent) | Web push depends on Chrome subscription management; weaker on some OEMs | `@capacitor/push-notifications` (FCM) — backend sender reuses our existing `notifications.ts` events |
| **Camera / gallery** for host car photos & inspection reports | Works in Chrome, but native gives better compression & multi-select | `@capacitor/camera` |
| **Native share** of listings | Web Share API works in Chrome, not everywhere | `@capacitor/share` |
| **Play Billing** for host plan subscription / inspection fees | Web checkout (Mobile Money) already works; Play billing applies to *digital* goods only — physical services are exempt | `@capacitor-community/in-app-purchases` (only if we add digital goods) |
| **Biometric login** | Nice-to-have | `@capacitor/biometrics` |

Capacitor setup is ~1 day: `npm i @capacitor/core @capacitor/cli @capacitor/android`,
`npx cap init "Ignite RV" ug.co.igniterv.app --web-dir=out` (or point the
WebView at the live site with `server.url`), `npx cap add android`,
`npx cap sync`, build with Android Studio.

Note: for push + native actions we should add **token-based API auth**
(Bearer JWT alongside the current HMAC cookie session) so native clients are
not tied to WebView cookies. Our REST surface (`/api/cars`, `/api/equipment`,
`/api/mechanics`, `/api/host/apply`, `/api/orders`, `/api/account/overview`)
was designed for this from v2.0.

---

## Phase 3 — Fully native (React Native / Expo) — only if warranted

Trigger points to revisit this: mobile is >80% of traffic **and** the TWA
cannot deliver a core flow (e.g. heavy real-time chat, background location for
mechanics, complex offline sync). The existing JSON API layer and typed domain
models (`src/lib/types.ts`) would port directly to an Expo app; expect 4–8
weeks for parity of the marketplace, garage, cart/checkout and host flows, and
two codebases to maintain afterwards. Not recommended before the payments +
SMS OTP phase is live.

---

## Suggested timeline

| Week | Milestone |
| --- | --- |
| Done | PWA installable (manifest, icons, SW, offline, install banner) |
| 1 | Custom domain + HTTPS live, Play Console account created (one-time US$25), privacy policy page, screenshots |
| 2 | Bubblewrap build, asset-links env configured, internal testing on 2–3 real phones |
| 3 | Closed testing (Play requires 12 testers / 14 days for brand-new personal developer accounts), fix findings |
| 4 | Production rollout to Google Play |
| Later | Capacitor phase for push notifications (after payments/notifications backend is live) |

## Local testing tips

- Desktop Chrome DevTools → **Application → Manifest** shows installability
  issues; **Lighthouse → PWA** audit must pass.
- To preview offline: DevTools → Network → Offline, or phone Airplane mode;
  navigate to a cached page or `/offline`.
- Test the TWA locally without Play: `bubblewrap install` (sideloads
  `app-release-signed.apk` via adb).

## "It installs on Windows but not on Android" — troubleshooting

Android Chrome is stricter than desktop Chrome. Work through this list in
order — the first two explain almost every case:

1. **HTTPS is mandatory on Android.** `http://localhost:3000` is treated as a
   secure context *on your PC* (which is why Windows installs), but
   `http://192.168.x.x:3000` on a phone is **not** — Chrome will not register
   the service worker and will not offer installation. The phone must open an
   `https://` URL (deployed site, or an HTTPS tunnel to your PC).
2. **The service worker must be registered.** The app registers `/sw.js` in
   production builds only (`NODE_ENV === "production"`). If you are running
   `npm run dev`, no service worker exists, so Android refuses to install —
   even over HTTPS. Either test the production build (`npm run build && npm run
   start`) or start dev with the opt-in flag:

   ```powershell
   $env:NEXT_PUBLIC_ENABLE_SW="1"; npm run dev
   ```

3. **Open the site in Chrome, not inside WhatsApp/Facebook/Instagram.** Links
   shared in chat apps open in an in-app browser that cannot install PWAs. Tap
   ⋮ → **Open in Chrome** first. (The app now shows a banner with these steps
   when it detects an in-app browser.)
4. **Use Chrome's Install entry, not a shortcut.** Chrome on Android: open the
   site → the "Install Ignite RV" banner → **Install**, or menu **⋮ → Install
   app** / **Add to Home screen → Install**. Samsung Internet: menu → **Add
   page to → Home screen**. Firefox Android does not support PWA install — use
   Chrome. The footer **Install app** button also triggers this flow (it shows
   per-browser instructions when the native prompt is unavailable).
5. **First load sometimes needs a refresh.** Chrome evaluates installability
   after the service worker activates. If the banner/Install option does not
   appear on the very first visit, reload once.
6. **Run the checker against the URL the phone actually opens:**

   ```powershell
   npm run pwa:check -- --url https://your-tunnel-or-domain
   ```

   It verifies HTTPS, manifest link/fields, real PNG icons at 192/512 +
   maskable, a reachable `start_url`, and `/sw.js` with a fetch handler. All
   lines should say PASS; on `http://localhost` it warns because a phone cannot
   use that URL.

   For a quick phone test from your PC:

   ```powershell
   npm run build
   npm run start                      # production build serves the SW
   npx localtunnel --port 3000        # or: cloudflared tunnel --url http://localhost:3000
   # open the printed https://… URL in Chrome on the Android phone
   ```

   Both devices need internet access and the PC must stay awake for the tunnel
   to stay up. Also confirm the phone is not on a captive/blocked network that
   prevents the tunnel URL from loading.

7. **Remote debugging (optional):** connect the phone by USB, enable USB
   debugging, open `chrome://inspect` on the PC → inspect the page → DevTools
   **Application → Manifest** shows the exact installability error, and
   **Application → Service Workers** shows whether `/sw.js` is activated.

