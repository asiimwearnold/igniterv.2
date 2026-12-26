# Admin / staff dashboard on phones: bug, findings and redesign

You are working in `igniterv.2` (Next.js, TypeScript, plain CSS). This is based on the latest build (staff shell, Today panel, `permissions.ts`) run at 390×844 with touch input, logged in as the admin.

## How to work
1. Read `AGENTS.md` first. Check `node_modules/next/dist/docs/` before using a Next API.
2. One task at a time, in order. After each: `npm run typecheck`, `npm run lint`, `npm run build`, report, then stop and wait for me.
3. Read each file before editing it. Give complete files, not fragments. Desktop dashboard must look and work as it does now.
4. Keep the dark theme, orange `#e8440a`, Bebas Neue (titles, big numbers) and DM Sans. Use `@tabler/icons-react`, not emoji, in new UI. Reuse `src/components/shell/*`.
5. If you cannot run or see something, say so. Do not claim it works.

---

## 1. The "More" links do nothing (bug, fix first)

**Reproduced:** on a phone, tap **More**, then any of the 16 rows (Customers, Agents, Payments, Settings…). The sheet closes and you stay on Today. The tab-bar items (Leads, Bookings, Listings) and the links on Today work. Only links **inside a bottom sheet** fail.

**Cause:** `BottomSheet` pushes a history entry when it opens. When it closes, its cleanup calls `history.back()` if the URL is still the one it opened on. A link inside the sheet starts navigation and closes the sheet in the same moment, so the cleanup runs *before* the URL changes and the `history.back()` undoes the navigation. The server even answers the page request (200); the browser is just sent back.

**Fix (already verified):** I applied it in a clone and re-ran the test: all 16 rows navigate in under 1 second, and Back from Customers returns to Today with the sheet closed. Use these two complete files, unchanged: `BottomSheet.tsx` → `src/components/shell/BottomSheet.tsx` and `DashboardShell.tsx` → `src/components/dashboard/DashboardShell.tsx`. The change is:
- `BottomSheet.tsx` exports `markSheetNavigation()` (sets a short-lived flag) and the cleanup skips `history.back()` while it is set.
- The More `Link`s call `markSheetNavigation()` before closing, and use `replace` so the sheet's own history entry becomes the new page.

**Also add a regression test** to `scripts/smoke-mobile.mjs`: open the staff dashboard at 390×844 with touch, tap **More**, tap every row, and assert the URL changes to that row's `href` within 3 seconds, then assert Back returns to the previous page. Any future link placed inside a `BottomSheet` must call `markSheetNavigation()` first.

---

## 2. Why the dashboard still feels unusable

The new shell (Today, bottom tabs) is a real improvement. Everything inside it still has the old structure.

1. **17 rows hide behind "More".** The tabs show only 4 of 22 destinations. Bookings is a tab, but Orders, Sell requests, Payments (all "things waiting for me") are in a flat list inside the sheet, with the last five rows below the fold. An admin has no map of the product.
2. **The same job lives on several screens.** To clear "things waiting for me" you visit Leads, Bookings, Sell requests, Orders, Hosts, Partners, Licences and Payments, each with its own layout and filters.
3. **Today shows items twice and links to lists, not items.** "Test Seller · Sell listing" appears once as a lead and again as a sell request. Every lead-type row opens `/dashboard/leads` (the list), not that lead, so you must hunt for the card again. Tapping a counter opens the list but does not apply the matching filter.
4. **The screens have no title bar.** The header is a bell and a **Sign out** button with empty space; the page name appears 80px lower, and the only `<h1>` on every page is the "IGNITE RV" logo. There is no back arrow on inner pages and no search. Sign out is one tap away at the top and again in More.
5. **The panels are still desktop cards.** Leads is 5 screens long with 17 native `<select>` boxes, 32 touch targets under 40px and 8 clipped texts before any real data; Partners has 15 clipped texts; Customers has 15 small targets. Each panel opens with 4–6 big stat tiles and a paragraph of explanation before the first item.
6. **The shell is rebuilt on every page.** Each `page.tsx` renders its own `<DashboardShell>` and `dashboard/layout.tsx` is only a wrapper, so the header, tab bar and More sheet remount on every navigation and filters and scroll are lost.

---

## 3. Redesign: five tabs, one inbox, hubs instead of a long list

**Principle:** an admin on a phone does three things: *decide* (approve, confirm, reply), *find* (a person, a listing, an order) and *check* (money and activity). Build the app around those, not around database tables.

### 3.1 Tabs by role (max 5, built from `permissions.ts`)
| | Tab 1 | Tab 2 | Tab 3 | Tab 4 | Tab 5 |
|---|---|---|---|---|---|
| **Admin** | Today | **Inbox** | Catalogue | People | Menu |
| **Ops** | Today | **Work queue** | Catalogue | People (partners, hosts, students) | Menu |
| **Sales** | Today | **Leads** | Customers | Catalogue (view only) | Menu |

Hide any tab or segment the role cannot `view`. The same screen component serves Inbox, Work queue and Leads, filtered by permission.

### 3.2 What each tab is
- **Today:** a single "Needs action" list (below) plus a row of 4 tappable counters. Keep the current look; fix the issues in 2.3.
- **Inbox:** every item waiting on a decision, **one row per underlying item**. Filter chips: `All · Leads · Approvals · Bookings & orders · Money`. Approvals = sell requests, host and partner applications, licence reviews. Bookings & orders = rental, mechanic, orders. Money = payments to confirm, payouts due. Each row: who, what, how long it has waited (red after 2 days), owner, one primary button. Tap opens the item detail (3.4).
- **Catalogue:** segments `Cars · Parts · Mechanics`, each with search, a status chip, and a `+` button to add.
- **People:** segments `Customers · Partners · Hosts · Students · Agents`. (Agents only for admin. Competitions becomes a view inside Students.)
- **Menu:** replaces More. At most 8 rows: Money (Payments, Payouts), Call log, Audit, Settings, View website, Sign out. Admin-only rows are hidden for others.

### 3.3 Screen anatomy (every dashboard screen)
```
┌ [←]  Title                 [🔍] [🔔] ┐  app bar, 56px, real <h1> = the title
├ segment chips (hub screens) ─────────┤  44px high, horizontal scroll, remembers choice
├ filter chips + count ────────────────┤  replaces the stat tiles and native dropdowns
├ list of StaffCards ──────────────────┤
└ bottom tab bar ──────────────────────┘
```
- The app bar replaces today's header: page title, back arrow on inner screens, search icon, bell. **Remove Sign out from the header.**
- Stat tiles become tappable filter chips with counts (for example `New 7 · Called 2 · Students 1`).
- The explanation paragraphs under titles go away (keep them as help in the `ⓘ` sheet).
- Search (🔍) opens a full-screen search across customers (name, phone, email), leads, listings (name, plate), orders and bookings (reference). Results are grouped; tapping opens the item. Staff can find someone by phone number in two taps.
- Pull-to-refresh and a skeleton on every list; empty state with an icon and one sentence.

### 3.4 One card, one detail pattern
Card:
```
Test Seller                    [Pending]
Sell listing · Honda CR-V 2018
UGX 38,000,000 · waiting 2 days · Owner: Unassigned
[ Inspect & publish ]                [ Call ]
```
- One status chip, one primary action, Call/WhatsApp. No two-column label/value rows, no selects on the card.
- Tapping the card opens a **detail screen** (full screen with a back arrow, not a drawer on top of a list): header summary, timeline/notes, then an action bar fixed at the bottom with the primary action; other actions (assign, change status, reject, delete) in a `⋯` sheet. Reject and Delete always ask for confirmation and are never next to the primary action.
- Status and assignee are changed with a chip that opens an option sheet, not a native `<select>` on every card.
- Show the **owner** and **how long it has waited** on every card.

### 3.5 Make Today and Inbox honest
- Build one `NeedsActionItem` per underlying thing. If a sell listing exists as both a lead ticket and a sell request, show **one** row with two small tags (`Lead`, `Review`) and route to the item detail, where both the conversation and the review live.
- Every row and counter deep-links to the item or the pre-filtered list (`/dashboard/inbox?kind=approvals`, `?open=<id>`). A counter must apply its filter.
- Sort by longest waiting first.

### 3.6 One persistent shell
Move `<DashboardShell>` out of the 22 `page.tsx` files into `src/app/dashboard/layout.tsx`. Pages render only their panel. Keep the per-page `requireDashboardPage(...)` permission check and `AccessDenied` screen in the page (or a nested layout). The tab bar, app bar and Menu stop remounting, and the selected segment, filters and scroll position are preserved when going back. Add `loading.tsx` skeletons per section.

---

## 4. Tasks (do in order)

1. **Apply the two fixed files from section 1** and add the More-links regression test. Done when all 16 rows navigate and Back works.
2. **Persistent shell (3.6)** and the new app bar (3.3): real `<h1>` page titles, back arrow, search icon, bell, no Sign out in the header. Done when the tab bar does not flicker between pages and every screen has exactly one `<h1>`.
3. **Menu and tabs (3.1, 3.2):** five tabs built from `permissions.ts`; replace More with Menu (max 8 rows); hub segments for Catalogue and People. Done when no role has more than 5 tabs and every page that was reachable before is reachable in two taps or fewer.
4. **Inbox and honest Today (3.2, 3.5):** unified Inbox with chips, one row per item, owner and waiting time, deep links that apply filters, counters that filter. Done when a seller's listing appears once, and tapping any row lands on that item.
5. **StaffCard and detail screen (3.4)** on Leads, Bookings, Orders, Sell requests, Hosts, Partners first; then Customers, Mechanics, Licences, Students. Remove the always-visible selects. Done when Leads is under 3 screens for the seeded data, with 0 native selects on the list, 0 targets under 44px and 0 text under 12px.
6. **Global search (3.3):** one endpoint that searches customers, leads, listings and orders the caller is allowed to view (check `permissions.ts` on the server, not just the UI). Done when a sales agent can search a phone number and open that customer, and cannot see ops-only results.
7. **Polish:** `touch-action: manipulation` on all buttons and links; visible pressed states; every list has a loading, empty and error state; `inputmode`/`autocomplete` on phone and email fields; update `scripts/smoke-mobile.mjs` and `scripts/smoke-roles.mjs` to the new screens.

## Report back
For each task: files changed, 390×844 screenshots before and after, what you tested (state whether you used touch input), what you could not test, open questions.
