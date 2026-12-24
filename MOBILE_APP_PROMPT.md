# Task: make Ignite RV feel like a real mobile app (PWA) on phones

## Your role
You are a senior mobile product engineer working in this repository (`igniterv.2`). Ignite RV is a Kampala car marketplace and driving school. The mobile web UI currently feels like a desktop website squeezed onto a phone. Your job is to make it behave and feel like an installed app.

## How to work
1. Read `AGENTS.md` first. This Next.js version differs from what you may remember, so check `node_modules/next/dist/docs/` before using a Next API.
2. Do **one phase at a time**. After each phase, run `npm run typecheck`, `npm run lint` and `npm run build`, report the results, then stop and wait for me.
3. Before editing, read every file you plan to change and list them with a short plan.
4. Give me complete files, never fragments or "rest unchanged" comments.
5. If you cannot run or see something, say so. Do not claim it works.
6. Phones are `max-width: 768px`. Desktop must look and behave as before.
7. Keep existing URLs, API field names, dark theme, fire orange (`#e8440a`), Bebas Neue and DM Sans. Add no UI framework.

Files to know:
- Shell: `src/components/SiteLayout.tsx`, `Nav.tsx`, `MobileTabBar.tsx`, `src/app/mobile.css`, `src/app/layout.tsx`
- Screens: `SellPage.tsx`, `AuthPanel.tsx`, `MarketplaceBrowser.tsx`, `ListingDetail.tsx`, `AccountDashboard.tsx`, `src/components/dashboard/*`
- PWA: `src/app/manifest.ts`, `public/sw.js`, `src/components/PwaManager.tsx`, `src/proxy.ts`

## Design approach: apply to every screen
**One screen, one job.** The main content or first input is visible without scrolling. No marketing hero, "On this page" menu or website footer on phones.

**Screen anatomy**
- Top app bar (56px): back button on inner screens, short title, at most two icon actions.
- Scrolling content with 16px side padding.
- Bottom: either the tab bar (top-level screens) or one fixed action bar (flows and detail screens), never both.

**Navigation**
- Tabs: Shop, Rent, Parts, Sell, Account. Each tab remembers its scroll position and filters.
- Detail screens and flows are "pushed" screens: back button, no tab bar.
- The phone's Back button closes the open sheet first, then goes back one step, then one screen. It must never lose typed data.
- Secondary links (School, Licences, Mechanics, Services, Contact) live in the menu drawer or the Account screen.

**Interaction**
- Touch targets at least 48×48px with 8px between them.
- Pressed state on everything tappable within 100ms. Nothing depends on hover.
- Choices and filters open in bottom sheets. Use chips or segmented controls for 2–5 options.
- Inputs: 16px text or larger, 52px high, visible label, correct `type`, `inputMode`, `autoComplete` and `enterKeyHint`.
- Errors appear under the field, in plain words. Focus the first invalid field.
- Loading uses skeletons. Buttons show progress and block double taps.
- Success and failure use a toast or a full result screen.
- Every list has loading, empty, error and offline states.

**Visual**
- 8px spacing grid. Text sizes: 22 (title), 16 (body), 13 (secondary). Nothing under 12px.
- Use Bebas Neue for screen titles and prices only.
- Use `@tabler/icons-react`, not emoji.
- Respect `env(safe-area-inset-*)`, `100dvh` and `prefers-reduced-motion`. The keyboard must not cover the focused input or the action button.

## Phase 0: fix what is broken
1. Fonts fall back to Times New Roman. `globals.css` reads `--font-dm-sans` on `:root`, but `layout.tsx` sets it on `<body>`. Move the two font `className` variables to `<html>` and add `suppressHydrationWarning`.
2. `data/` holds customer and staff records and is tracked by Git. Add it to `.gitignore` and untrack it without deleting local files. Ask me how a fresh install should get seed data. Do not rewrite Git history yourself; give me the steps.
3. `public/sw.js` caches every successful page navigation, including `/account`, `/partner` and `/dashboard`, and logout does not clear it. Never cache signed-in pages, clear page caches on logout, and bump `VERSION`.

**Done when:** DM Sans and Bebas Neue render, and after logging out and going offline no private page can be opened.

## Phase 1: app shell
Build reusable pieces and use them everywhere: `AppBar`, `ActionBar`, `BottomSheet`, `Toast`, `Skeleton`, `FormField`, `StepFlow`. Make the tab bar and back behaviour follow the rules above. Disable the bottom tab bar while the keyboard is open.

**Done when:** every screen has the same anatomy, and sheets close with Back, backdrop tap and swipe down.

## Phase 2: Sell flow (the model for all forms)
Today the phone shows a hero and three "how it works" cards before one long form. Photos can only be added by typing a URL.

Replace it on phones with a full-screen step flow with a progress bar, one "Continue" button in the action bar, and no tab bar after step 1.

1. **What are you selling?** Two large cards: Car, or Parts and accessories.
2. **Photos.** "Take photo" and "Choose from gallery", up to 6, with previews, remove and set-as-cover. Optional.
3. **Details.** Car: name, category chips, condition segmented control, year. Parts: name, category, condition, vehicle type, make, model, year from, year to, import date (all currently required fields stay required), then brand, part number, country and warranty under "More details".
4. **Price.** Numeric keypad, shown with thousands separators ("UGX 35,000,000"). For cars, a "Also rent it out" switch that reveals the daily rate. Then description.
5. **Contact.** Name, phone (`+256`), optional email, prefilled when signed in.
6. **Review and submit.** Summary with an Edit link per section.
7. **Result.** Reference number, "Track in my account" (signed in), WhatsApp, "List another".

Rules:
- Validate each step before continuing, with the same limits as `sellRequestSchema`.
- Save a draft in `localStorage`, offer to resume it, and clear it after success. Guests can submit without an account.
- "How it works" becomes a small info button that opens a sheet.
- If offline, keep the draft and show "Retry". Never show success until the server confirms it.

Photo upload:
- Resize on the phone to about 1600px JPEG before upload, to save mobile data.
- Create a public upload endpoint. Check file type by content, limit size and count, generate filenames on the server and rate limit it.
- `next start` does not serve files added to `public/` after the build. Store uploads outside `public/` and serve them through a route handler. Ask me about hosting storage before relying on local disk.
- Add an optional `imageUrls` array (max 6) to the schema and store, keep `imageUrl` as the cover, and show the photos in the staff Sell Requests panel and when publishing.

**Done when:** a car and a part can each be submitted with camera photos on a 360px-wide screen, Back moves one step, and a reload restores the draft.

## Phase 3: sign-in and account
- `/login` and `/register` become clean full screens: logo, short title, fields, one primary button, switch link. No hero or footer.
- Add show/hide password. Let password managers autofill.
- Register in two steps: your details, then what you want to do (chips, skippable).
- After sign-in, return to where the user was (`next`). Accept only same-site paths: it must start with `/` and not with `//` or `/\`.
- Sessions already last 30 days. Do not force sign-in to browse or to sell.
- Account becomes a grouped list (Orders, Bookings, Selling, Saved, School, Licence, Help, Sign out), each opening its own screen, replacing the sideways tabs.
- Do not invent forgot-password, OTP or social login. Propose them and ask me first.

## Phase 4: browse and detail screens
- Shop, Rent, Parts: search at the top, category chips, one two-column grid, filters in a sheet. Stop repeating the same car in several rows.
- Car detail: swipeable photos, price, key facts, and a fixed action bar (Buy or Rent, plus WhatsApp). Enquiry and booking open as step flows like Sell.
- Apply `FormField` and `StepFlow` to Hosts, Partners, Mechanics, School, Licences, Contact and Checkout.

## Phase 5: staff dashboard
Replace wide tables with cards on phones: name, status, date and Call / WhatsApp buttons. Tapping a card opens a detail screen with the actions. Use compact rows with thumbnails and search for inventory.

## Phase 6: PWA quality
- The manifest, service worker and install prompt exist: improve them, don't replace them.
- Show the install prompt after a meaningful action, not on first load. Include iOS "Add to Home Screen" instructions.
- Offline: show cached public listings and a clear offline notice. Never cache private API responses.
- Update prompt must not reload while a form is being filled in.
- Lazy-load images with `next/image` sizes that suit phones. Test on slow 4G.

## Final check for every phase
Test at 360×800 and 390×844, in Android Chrome and iOS Safari, both in the browser and installed. Report:
- no sideways page scroll
- primary action reachable with one thumb
- keyboard never hides the active field
- Back behaves as described
- desktop unchanged

Update `scripts/smoke-mobile.mjs` to match the new screens. Finish each phase with: files changed, what you tested, what you could not test, and open questions.
