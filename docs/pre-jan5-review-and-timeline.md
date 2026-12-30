# Ignite RV: system review and pre-5-Jan timeline

> Prepared 26 Dec 2026 against repo HEAD `21f3c84` ("Feat: Mechanics browser").
> Every claim is tagged: `verified` (read from code today, with file:line), `documented` (written in a plan doc but not yet in code), or `decision` (needs a human call before it can be done).

## 0. Scope, method, and what was recoverable from prior sessions

### Subject

- `igniterv` (this repo): Next.js 16 App Router, React 19, TypeScript, plain CSS, JSON persistence with an optional Postgres `documents` table, `data/*.json` + `uploads/` on a persistent volume.
- The written plans are the authoritative record of what is still open: `docs/v1.0-user-flows-audit-and-plan.md` (Phases 0 to 6), `ADMIN_MOBILE_REDESIGN_NOTES.md` (Tasks 1 to 7), `ROLES_AND_ACCESS_REVIEW.md` (V1-38 / V1-39), plus `MOBILE_APP_PROMPT.md`, `MARKETPLACE_CARDS_PROMPT.md`, `STUDENT_AND_STAFF_DESIGN_NOTES.md`, `docs/in-app-calling.md`, `docs/trip-telemetry.md`, `docs/pwa-mobile.md`, `docs/android-app-plan.md`.

### Not in scope

- `C:\Users\asiim\Documents\ChatGPT\Ignite Alpha` is a different product (an AI-agent command centre on Neon Postgres + Supabase Auth + Inngest + E2B). It shares only the "Ignite" name. Its own open work (dirty tree, uncommitted approvals/tasks/webhooks/inngest code) is excluded from this review unless you say otherwise.

### Chat history is not the source of truth here

I exhausted the Cursor stores on this machine. The task list cannot be reconstructed from chat history because it was never persisted as full transcripts:

| Store | Finding |
|---|---|
| `AppData/Roaming/Cursor/User/globalStorage/conversation-search.db` | `conversation_fts_content` holds only 17,170 characters across 20 rows of AI-written summaries; rows 6 to 19 are empty. Nothing about Ignite RV tasks. |
| Only Ignite RV chat on record | "Next.js app setup for Igniterv" (Jun 2026, 89 events, 3 user prompts: scaffold the app, add a dashboard, improve the UI with phone +256 772 436 362). Historical; no open-item list. |
| `AppData/Roaming/Cursor/ai-tracking/ai-code-tracking.db` | `conversation_summaries` has 0 rows; only `ai_code_hashes` (225) and 2 scored commits. |
| `state.vscdb` (global + 3 workspaces) | No transcript text; only theme/auth/storage metadata. |

Conclusion: the "prior tasks" are the committed docs. The review below reconstructs the incomplete list from those docs and verifies each item against today's code.

### Evidence convention

- `verified` = the code path exists and was read today (file:line cited).
- `documented` = a plan doc describes it but no code implements it yet.
- `decision` = blocked on a choice you own (credentials, platform, scope).

---

## Part A: System review

### A1. Runtime and data

| Item | State |
|---|---|
| Framework | Next.js 16 App Router, React 19, TypeScript, plain CSS (`dashboard.css`, `globals.css`). `verified` |
| Middleware rename | `src/proxy.ts` is the Next 16 rename of `middleware.ts`. `verified` (`docs/pwa-mobile.md:13`) |
| Persistence | `src/lib/json-db.ts` reads/writes `data/*.json`; when `DATABASE_URL` is set, stores persist to a Postgres `documents` table instead of the local filesystem. `verified` |
| Migration path | `npm run migrate-json-to-db` (`scripts/migrate-json-to-db.mjs`). `verified` (`package.json`) |
| Uploads | Served from `/api/uploads/[...path]`; uploads land in `uploads/` on the persistent volume. `verified` |
| Instance model | Single-instance Node. V1-39 documents that multi-instance (Vercel serverless) is not supported without the Postgres documents table + a scheduler. `documented` |
| Scheduler | No `/api/cron` route or background timer exists anywhere. Expiry/cleanup jobs have nowhere to run. `verified` (see A3) |
| Secrets | `AUTH_SECRET` required in production; bootstrap-admin vars create the first staff account on an empty `data/`. `verified` (`docs/deploy-runbook.md`, `.env.example`) |

Verdict: **ship with caveat**. The persistence model is sound for a single instance; the missing scheduler is the one structural gap (see A3 / Ch 5).

### A2. Identity, roles, and access

| Item | State |
|---|---|
| Three realms | Staff (`/api/auth/login`), customer (`/api/auth/customer/login`), partner (`/api/partner/login`), each with its own cookie. `verified` (API route tree) |
| Staff roles | `AgentRole = "admin" \| "sales_agent" \| "ops_agent"`. `verified` (`src/lib/types.ts:31`) |
| Partner roles | mechanic, instructor, reseller (portal at `/partner`). `verified` (`src/lib/types.ts:27`, `/api/partner/*`) |
| Capabilities | `src/lib/permissions.ts` maps `resource:action` to roles and is the single source for menu/nav visibility. `verified` (`permissions.ts:43-116`) |
| Rate limiting | Login/request endpoints are rate limited. `verified` (`src/lib/rate-limit.ts`) |
| Redirect safety | `?next=` is validated by `safeNextPath()` (`src/lib/safe-next.ts`). `verified` |
| Logout hygiene | Logout deletes the page cache so the next person on a shared device cannot reopen the previous customer's screens. `verified` (`docs/pwa-mobile.md:137`) |
| Password reset | **No self-serve reset for any realm.** Only change-password (`/api/account/password`) and the operator tool `npm run reset-password`. Zero hits for `forgot` / `resetPassword` in `src`. `verified` |
| Account uniqueness / recovery | Not implemented. `verified` (see V1-38 in `ROLES_AND_ACCESS_REVIEW.md`) |

Verdict: **ship with caveat**. The model is coherent and permission-gated, but the absence of account recovery is the one item that will bite real users (see Ch 6).

### A3. Money: payments, payouts, reseller

| Item | State |
|---|---|
| Payment methods | `manual`, `stripe`, plus **type-only** `mtn_momo` and `airtel_money`. `verified` (`src/lib/types.ts:425-429`) |
| Registered providers | Only `manual` and `stripe` adapters exist. The `index.ts` comment states Mobile Money "plugs in here once the provider is chosen". `verified` (`src/lib/payments/index.ts:1-14`) |
| Entity types | `order \| booking \| car_reservation`. `verified` (`src/lib/types.ts:431`) |
| Checkout / webhook | `POST /api/payments/[id]/checkout`, `POST /api/payments/webhook/[provider]` (raw body, signature, idempotent). `verified` |
| Ops controls | `GET/PATCH /api/dashboard/payments` (list, `mark_paid`, `refund`, audited). `verified` |
| Payouts | Payout store + dashboard panel + `POST /api/partner/payouts`; audit events `payout.created` / `payout.approve` / `payout.paid`. `verified` |
| Reseller ledger | `providerId` on sell requests and published equipment feeds vendor payouts; partner Orders/Listings tabs exist. `verified` (`types.ts:580`, `/api/partner/orders`, `/api/partner/listings`) |
| Expiry sweep | **Missing.** The 10-day reservation/order/deposit expiry from the v1.0 plan has no cron to run it. `documented` (`docs/v1.0-user-flows-audit-and-plan.md`), `verified` absence of scheduler |

Verdict: **ship with caveat for card/collection flows; blocked for Mobile Money**. Stripe + manual cover card and cash; MoMo is a deliberate `decision` (pick an aggregator first), and the expiry sweep needs a scheduler.

### A4. Marketplace lifecycle

| Item | State |
|---|---|
| Sell request flow | `SellRequestStatus = pending \| published \| unpublished \| rejected \| closed`, with photos, swap deals, and payment options. `verified` (`types.ts:542-588`) |
| Car reservations | `car_reservation` exists **only** as a `PaymentEntityType`; there is no reservation store, route, or UI. `verified` (`types.ts:431`; grep shows no other occurrence) |
| Rentals + deposits | Shipped. Bookings carry `deposit` and the booking route creates a payment for `total + deposit`. `verified` (`types.ts:188`, `src/app/api/bookings/route.ts:109`, `scripts/smoke-stock-bookings.mjs:191-202`) |
| Host earnings / portal | **Missing.** No host portal (only `POST /api/host/apply`), no earnings ledger, no payout statements, no plan-fee invoice. `documented` (`docs/v1.0-user-flows-audit-and-plan.md` V1-19/V1-20) |
| Reseller marketplace | Listings/import/orders routes exist for reseller partners. `verified` |
| Reviews | `POST /api/reviews` + `GET /api/reviews/summary`; no verified-purchase gating. `verified` |

Verdict: **partial ship**. Sell + rental deposit + reseller are live; car reservations and the host earnings loop are the two real gaps (see Part C).

### A5. Service delivery (mechanic, school, competitions, equipment)

| Item | State |
|---|---|
| Mechanic bookings | `MechanicBookingStatus = pending \| confirmed \| in_progress \| completed \| cancelled`, with quotes and repair reports. `verified` (`types.ts:268-297`) |
| Dispatch / assignment | **Missing.** No assign/dispatch state on mechanic bookings; `assignedAgentId` exists only for lead submissions, not jobs. `verified` (`types.ts:625`, grep) |
| Partner jobs API | Not present; mechanic bookings are the only mechanic surface. `verified` |
| School / licences | Enrolments + licence pipeline routes exist (`/api/dashboard/enrollments`, `/api/dashboard/licenses`). `verified` |
| Competitions | Account join + dashboard management routes exist. `verified` |
| Equipment | Public + dashboard + import/upload routes, stock checks, fitment validation. `verified` (`smoke-equipment.mjs`) |

Verdict: **ship with caveat**. Self-serve bookings work; the dispatch/assignment layer (assign a job to a partner, track it through completion) is the missing piece (see Part C).

### A6. Communication

| Item | State |
|---|---|
| Notifications | Role-scoped staff bell; `audienceForSubmissionType` + `audiencesForRole` route new tickets to admin/sales/ops. `verified` (`src/lib/notifications-store.ts:16,52`) |
| Email / WhatsApp | SMTP (Gmail) + WhatsApp via CallMeBot or Twilio, with `POST /api/dashboard/notify-test` for a test send. `verified` (`.env.example`, route tree) |
| In-app calling | WebRTC call routes exist (`/api/calls/*`): create, signal, accept, decline, end, incoming. `verified` (route tree) |
| TURN | Documented but unset. `NEXT_PUBLIC_TURN_*` in `.env.example`; without it, calls only work on friendly NAT (not reliable on mobile data). `documented` (`docs/in-app-calling.md`) |
| Web Push | **Missing.** SW is registered (`PwaManager.tsx:82`) but there is no `pushManager` subscription, no VAPID keys, no push-send route. Closed-app call ringing is impossible today. `verified` (grep) |

Verdict: **ship with caveat, gated on infra**. Voice is built but cannot reliably ring a phone with the app closed until TURN + Web Push land (Ch 4).

### A7. Telemetry and mobile

| Item | State |
|---|---|
| Trip telemetry | Rental GPS provider exists; defaults to a clearly-labelled simulated provider until `TRACCAR_URL` + `TRACCAR_TOKEN` are set. `verified` (`.env.example`) |
| PWA | SW, install prompt, offline/update handling, `dev:https`, install docs for Android/iOS/WhatsApp. `verified` (`docs/pwa-mobile.md`, `scripts/check-pwa.mjs`) |
| Android TWA | Documented via `/.well-known/assetlinks.json` + `ANDROID_PACKAGE_NAME` / `ANDROID_CERT_SHA256`; no evidence the signed AAB/TWA wrapper is produced yet. `documented` (`docs/android-app-plan.md`) |

Verdict: **ship with caveat**. The PWA is solid; real GPS and the Android wrapper are infra decisions (Ch 4 / Part C).

### A8. Staff experience at 390x844 (against `ADMIN_MOBILE_REDESIGN_NOTES.md`)

The notes fix a live bug and then redesign the phone shell. Today's code matches the notes' "before" state on every point:

| Note | Today's code |
|---|---|
| T1 "More links do nothing" (notes §1) | **Still live.** `BottomSheet.tsx` has no `markSheetNavigation` export (only the default component at line 33); its cleanup still calls `history.back()` (`BottomSheet.tsx:92-95`). The More rows are still `<Link onClick={() => setMoreOpen(false)}>` (`DashboardShell.tsx:248-253`). No smoke test covers More-row navigation. `verified` |
| T2 persistent shell (§3.6) | Still per-page: **19** dashboard `page.tsx` files render `<DashboardShell>`; `dashboard/layout.tsx` is only a `<div className="dashboard-root">` wrapper. `verified` |
| T3 tabs + Menu (§3.1/3.2) | Still the old 4-tab bar + a flat grouped "More" sheet (not the 8-row Menu, no Catalogue/People hubs, no Inbox). `verified` (`DashboardShell.tsx:241-264`) |
| T4 Inbox + honest Today | No `/api/dashboard/inbox` or `search` route. `verified` (22 subroutes listed, neither exists) |
| T5 StaffCard + detail | Not implemented; panels remain desktop cards with native selects. `documented` |
| T6 global search | Not implemented; no search endpoint. `verified` |
| T7 polish | Not verified; partial (`install-sheet`, `mp-check` filter sheet exist and are smoke-tested, but `touch-action` / pressed states / loading/empty/error coverage is incomplete). `verified` partial |

Verdict: **blocked for phone usability**. One bug and six redesign tasks are outstanding. The fix for T1 is already written in the notes and was verified in a clone; T2 to T6 are the mobile redesign (Ch 3, Ch 7, Ch 8).

### A9. Quality gates and ops

| Item | State |
|---|---|
| CI | Typecheck, lint, build, seed, then **10** smoke suites (`.github/workflows/ci.yml`). `verified` |
| CI parity gap | `smoke:mechanics`, `smoke:accounts`, `smoke:equipment`, and `pwa:check` exist in `package.json` but are **not** in CI. `verified` |
| Lint | `eslint` + an em-dash prohibition enforced by `scripts/sweep-dashes.mjs` and a lint rule. `verified` |
| Backup / migrate | `npm run backup` (`scripts/backup-data.mjs`) and `npm run migrate-json-to-db`. `verified` |
| Deploy | `docs/deploy-runbook.md` (single-instance Node, persistent volume, `AUTH_SECRET`, bootstrap-admin). `verified` |
| Versioning | **No git tags exist** (`git tag` is empty); working tree is dirty (`M AGENTS.md`, untracked `.cursor/`, `SKILL.md`). `verified` |

Verdict: **ship with caveat**. Quality gates are good but incomplete (CI runs 10 of 14 suites) and there is no release marker (no tag, dirty tree). Ch 0 and Ch 2 close these.

---

## Part B: Ordered timeline (26 Dec to 5 Jan)

Ordering is the agreed "balanced" sequence: bug fix and baseline first, then the persistent shell, then the phone/ops chapter, then money integrity and account recovery, then the heavier redesign chapters, and a final verification + sign-off day. Every chapter ends in a verifiable state and cites the command that proves it.

| # | Date | Chapter | Depends on | Done when |
|---|---|---|---|---|
| Ch 0 | Sat 26 Dec | Freeze and baseline | none | all gates below green and recorded |
| Ch 1 | Sat 26 Dec | More-links bug + regression test | Ch 0 | all 16 More rows navigate; Back returns to Today |
| Ch 2 | Sun 27 Dec | CI parity + repo hygiene | Ch 1 | CI runs all 14 suites; `v1.0.0-rc1` tagged |
| Ch 3 | Mon 28 Dec | Persistent staff shell + app bar | Ch 2 | tab bar does not remount; one `<h1>` per screen |
| Ch 4 | Tue 29 Dec | Phone works as a phone (TURN + Web Push + Traccar) | Ch 2 | call over mobile data; push with app closed; non-simulated trip |
| Ch 5 | Wed 30 Dec | Money integrity + expiry sweep | Ch 2 | `smoke:payments`/`reseller`/`stock` green + dated expiry fixture |
| Ch 6 | Thu 31 Dec | Account recovery (or recorded decision) | Ch 2 | `smoke:accounts` covers reset + expiry, or decision recorded |
| buffer | Fri 1 Jan | Holiday | - | - |
| Ch 7 | Sat 2 Jan | Inbox + honest Today | Ch 3 | a sell listing appears once; every row deep-links to its item |
| Ch 8 | Sun 3 Jan | Global search + StaffCard/detail | Ch 7 | phone search respects `permissions.ts`; Leads < 3 screens |
| Ch 9 | Mon 4 Jan | Walkthrough + runbook rehearsal + deploy + tag | Ch 4-8 | runbook steps pass; `v1.0.0` tagged |
| buffer | Tue 5 Jan | Sign-off | - | - |

### Ch 0. Freeze and baseline (Sat 26 Dec)

- Record the dirty tree as-is (do not commit yet): `M AGENTS.md`, untracked `.cursor/`, `SKILL.md`.
- Run and record the full gate, including the four suites CI does not run today.

Proving command:

```
npm run typecheck
npm run lint
npm run build
npm run smoke:sidebar && npm run smoke:compare && npm run smoke:pwa && npm run smoke:mobile && npm run smoke:desktop
npm run smoke:payments && npm run smoke:reseller && npm run smoke:stock
npm run smoke:roles && npm run smoke:trip && npm run smoke:competitions && npm run smoke:imports
npm run smoke:mechanics && npm run smoke:accounts && npm run smoke:equipment && npm run pwa:check
```

Done when: every command above is green, and any failures are written into the review with a one-line cause. Baseline numbers feed Ch 9.

### Ch 1. More-links bug + regression test (Sat 26 Dec)

- Apply the pre-verified fix from `ADMIN_MOBILE_REDESIGN_NOTES.md` §1:
  - `BottomSheet.tsx` exports `markSheetNavigation()` (a short-lived flag) and its cleanup skips `history.back()` while the flag is set.
  - The More `Link`s in `DashboardShell.tsx` call `markSheetNavigation()` before closing, and use `replace` so the sheet's own history entry becomes the new page.
- Add a regression test to `scripts/smoke-mobile.mjs`: open the staff dashboard at 390x844 with touch, tap More, tap every row, assert the URL changes within 3 s, then assert Back returns to Today.

Proving command: `npm run smoke:mobile`

Done when: all 16 rows navigate in under 1 s and Back from a row returns to Today with the sheet closed.

### Ch 2. CI parity and repo hygiene (Sun 27 Dec)

- Add `smoke:mechanics`, `smoke:accounts`, `smoke:equipment`, and `pwa:check` to `.github/workflows/ci.yml`.
- Add `.cursor/` to `.gitignore` (it is untracked today and not ignored).
- Decide and commit the `AGENTS.md` change.
- Run `npm run backup` and confirm it produces a dated snapshot under `backups/`.

Proving command: `git status --short` is clean apart from the new doc; `git tag v1.0.0-rc1` succeeds.

Done when: CI runs all 14 suites, the tag exists, and the working tree is clean.

### Ch 3. Persistent staff shell + app bar (Mon 28 Dec) (notes T2)

- Move `<DashboardShell>` out of the 19 `page.tsx` files into `src/app/dashboard/layout.tsx`; pages render only their panel.
- Keep each page's `requireDashboardPage(...)` check and `AccessDenied` screen in the page or a nested layout.
- Add the new app bar: real `<h1>` page title, back arrow on inner pages, search icon, bell, and remove Sign out from the header.
- Add `loading.tsx` skeletons per section.

Proving command: `npm run smoke:mobile` + `npm run smoke:sidebar`

Done when: the tab bar does not flicker between pages (no remount), every screen has exactly one `<h1>`, and desktop parity is unchanged.

### Ch 4. Phone works as a phone (Tue 29 Dec)

- TURN: provision a TURN server and set `NEXT_PUBLIC_TURN_URL` / `_USERNAME` / `_CREDENTIAL`.
- Web Push: add a `pushManager` subscription flow in the client, store subscriptions server-side, generate VAPID keys, and add a push-send path that wakes the call recipient when the app is closed.
- Telemetry: point `TRACCAR_URL` + `TRACCAR_TOKEN` at a real server, or record the go/no-go.

Proving command: a real call over mobile data (not Wi-Fi), a push notification with the app closed, and a non-simulated trip on the map.

Done when: those three observations hold on a physical phone.

### Ch 5. Money integrity + expiry sweep (Wed 30 Dec)

- Re-verify the money path end to end against the smoke suites.
- Implement the 10-day expiry sweep for pending orders / bookings / deposits. Pick the transport (single-instance timer vs platform cron) and record it; V1-39 currently forbids multi-instance, so a timer inside the single Node process is the low-risk default.
- Record the MoMo go/no-go (do not integrate an aggregator here).

Proving command: `npm run smoke:payments && npm run smoke:reseller && npm run smoke:stock`

Done when: the suites are green and a dated expiry fixture is swept by the scheduler within the expected window.

### Ch 6. Account recovery (Thu 31 Dec)

- Either implement self-serve password reset for staff, customer, and partner realms (token, short TTL, rate limit, reuses `safeNextPath`), or record the explicit decision to defer with the operator path `npm run reset-password` as the documented procedure.
- `MOBILE_APP_PROMPT.md` forbids inventing OTP/social login without approval, so any new flow stays within what is already approved.

Proving command: `npm run smoke:accounts`

Done when: the suite covers reset + link expiry, or the decision is written down with the operator path.

### Ch 7. Inbox + honest Today (Sat 2 Jan) (notes T3/T4)

- Build the unified Inbox with filter chips, one row per underlying item, owner and waiting time, and deep links that apply filters.
- Make Today honest: one `NeedsActionItem` per underlying thing (a sell listing is one row with `Lead` + `Review` tags), counters that apply their filter, longest-waiting first.

Proving command: `npm run smoke:mobile` (extended to cover Inbox)

Done when: a seller's listing appears once, and tapping any row lands on that item.

### Ch 8. Global search + StaffCard/detail (Sun 3 Jan) (notes T5/T6)

- Add one search endpoint across customers, leads, listings, orders, and bookings, filtering by `permissions.ts` on the server (not just the UI).
- Roll out the StaffCard + detail screen pattern to Leads, Bookings, Orders, Sell requests, Hosts, Partners first; then Customers, Mechanics, Licences, Students.

Proving command: `npm run smoke:mobile` + `npm run smoke:roles`

Done when: a sales agent can search a phone number and open that customer but cannot see ops-only results; Leads is under 3 screens with 0 native selects, 0 targets under 44 px, and 0 text under 12 px.

### Ch 9. Walkthrough + rehearsal + deploy + tag (Mon 4 Jan)

- Walk the seeded data as every role (admin, sales, ops, mechanic, instructor, reseller, customer) at 390x844.
- Rehearse `docs/deploy-runbook.md` against the staging environment.
- Deploy, then tag `v1.0.0`.

Proving command: runbook steps pass; `git tag v1.0.0`; `git log -1` shows the release commit.

Done when: the walkthrough and runbook are clean and the tag is pushed.

---

## Part C: Explicitly out of this cut (post-5 Jan)

| Item | Why cut | First enabling step |
|---|---|---|
| Car reservations (buy-to-order hold) | `car_reservation` is only a payment entity type; no flow exists and it is not needed for a 5 Jan launch | Decide the reservation model (deposit amount, TTL), then build the store + route on top of `PaymentEntityType` |
| Host earnings + portal | Hosts can apply and list, but there is no earnings ledger, payout statements, or plan-fee invoice (V1-19/V1-20) | Build the earnings ledger keyed on completed rental bookings, then the `/host` portal |
| Mechanic dispatch / assignment | Bookings exist but there is no assign/dispatch state and no partner jobs API | Add a dispatch state to `MechanicBooking` and an assignment action on `/api/dashboard/mechanics/bookings` |
| MoMo aggregator integration | `mtn_momo` / `airtel_money` are type-only; the aggregator has not been chosen (docs §4.6 #3) | Pick an aggregator (Flutterwave / Pesapal / MTN MoMo), then add a provider adapter in `src/lib/payments` |
| Verified-purchase review gating | Reviews exist but are not tied to a completed order/booking | Add a `verified` flag set by the fulfilment path before allowing a review |
| Android TWA polish | The webview wrapper is documented but not produced | Generate the signed AAB from `docs/android-app-plan.md` and set `ANDROID_*` vars |
| Full Inbox taxonomy for every surface | Inbox covers the decision surfaces; catalogue/people hubs can follow | Deferred to after Ch 8 as a follow-up pass |

---

## D. Decisions register (you own these)

| Decision | Options | Default if not overridden |
|---|---|---|
| Expiry sweep transport (Ch 5) | single-instance timer vs platform cron | single-instance timer (respects V1-39) |
| MoMo aggregator (Ch 5 / Part C) | Flutterwave / Pesapal / MTN MoMo / defer | defer past 5 Jan |
| Password reset scope (Ch 6) | all three realms vs defer with operator path | defer with operator path documented |
| TURN server + VAPID keys + Traccar (Ch 4) | provision vs go-live later | provision during Ch 4 |
| Deployment platform | single-instance Node (runbook) vs Vercel serverless | single-instance Node |

---

## Validation notes (what I checked while writing)

- `git log -1` = `21f3c84` "Feat: Mechanics browser" (26 Dec 2026). `verified`
- `git tag` returns nothing (no release marker). `verified`
- 19 dashboard `page.tsx` files render `<DashboardShell>`; `dashboard/layout.tsx` is a wrapper div. `verified`
- `BottomSheet.tsx` exports only the default component; no `markSheetNavigation`. `verified`
- `/api/dashboard/*` has 22 subroutes and none named `inbox` or `search`; no `/api/cron` anywhere. `verified`
- `PaymentMethod` = manual, stripe, mtn_momo, airtel_money; only manual + stripe adapters registered. `verified` (`types.ts:425-429`, `payments/index.ts:11-14`)
- `PaymentEntityType` = order, booking, car_reservation; `car_reservation` has no other occurrence in `src`. `verified`
- Rentals collect `total + deposit` at booking. `verified` (`smoke-stock-bookings.mjs:191-202`)
- `.gitignore` ignores `data/`, `uploads/`, `backups/`, `.env*`, `*.pem` but not `.cursor/`. `verified`
- CI runs 10 smoke suites; `smoke:mechanics`, `smoke:accounts`, `smoke:equipment`, `pwa:check` are absent from CI. `verified`
