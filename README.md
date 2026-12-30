# Ignite RV

Kampala's car marketplace: buy or rent cars, shop parts & accessories, sell or
host a car, book mechanics, and join the driving school or licence processing —
with a staff dashboard, partner portal and installable PWA.

Built with **Next.js 16 (App Router)**, React 19, TypeScript and plain CSS.
Persistence is JSON files under `data/` plus uploads under `uploads/`; when
`DATABASE_URL` is set the same stores persist to a Postgres `documents` table,
and call sessions use their own Postgres tables. The app runs as a single Node
instance today (rate limiting, session revocation and stock reservation are
in-process); see [`docs/deploy-runbook.md`](docs/deploy-runbook.md).

## Features

- **Storefront**: marketplace (buy), rentals, equipment/parts store with
  fitment filters, mechanics directory, host plans, school, licences, services,
  contact, compare, cart and checkout.
- **Customer account (`/account`)**: updates (per-order, rental, service,
  listing and host notifications with unread count), orders, enquiries, rentals,
  service bookings, school, licence, sell requests, host applications, saved
  items, reviews and profile; card payments or pay-on-collection with a payment
  reference; cancel pending rentals.
- **Staff dashboard (`/dashboard`)**: role-guarded (admin / sales / ops): a work
  board over every queue, today view, leads tickets with activity, orders,
  payments, payouts, bookings, sell requests (inspection gate), hosts, partners,
  mechanics, inventory (cars + equipment), students, competitions, licences,
  call log, agents, audit log, settings, in-app notifications bell and a
  workload band (generated gauge themes, optional shared backdrop).
- **Partner portal (`/partner`)**: mechanic/reseller/instructor accounts. Resellers
  manage listings (submit/edit/unpublish), orders and payout statements;
  mechanics see a request inbox (accept or decline, call the customer) and their
  public profile link; instructors have an overview and profile.
- **Payments**: provider-agnostic (`manual` by default, Stripe when keys are
  set): payments, refunds, webhook route, vendor payout ledger (T+2 business
  days). Mobile Money is a type-only placeholder until an aggregator is chosen.
- **PWA / mobile**: manifest, service worker, offline page, install prompt;
  phone layouts for marketplace, listing detail, sell flow, account, cart,
  checkout, compare, login/register, partner portal and dashboard data tables.

## Quick start

```bash
npm install
cp .env.example .env.local     # fill in AUTH_SECRET etc. (see the file)
npm run dev                    # http://localhost:3000
```

Production-style run:

```bash
npm run build
npm run start -- -p 3000
```

QA test accounts + demo data (never on production):

```bash
npm run seed:test-accounts     # password for every @test.igniterv.co.ug account: IgniteTest2026!
```

## Scripts

| Script | Purpose |
| --- | --- |
| `dev` / `dev:https` | Next dev server (HTTPS for phone testing on the LAN) |
| `build` / `start` | Production build / single-instance server |
| `typecheck`, `lint` | `tsc --noEmit`, ESLint |
| `test:unit` | Node test runner over the pure seams (`tests/unit`: transitions, permissions, workload, pricing) |
| `design:shots`, `design:compare` | Design review: full-page shots at 360–1440px and a before/after drag-divider sheet in `design-review/` (gitignored); see `docs/design-direction-review.md` |
| `seed:test-accounts` | Seed/reset QA accounts + demo records (`--clean` removes them) |
| `reset-password` | Reset a staff password (`npm run reset-password -- email [pw]`) |
| `backup` | Copy `data/` + `uploads/` to `backups/<timestamp>/` |
| `smoke:sidebar` | Public pages smoke (136 checks) |
| `smoke:payments`, `smoke:reseller`, `smoke:stock` | Flow smokes: payments, reseller/payouts, stock + booking payments |
| `smoke:roles` | Every dashboard route and page against the capability table (`permissions.ts`) |
| `smoke:equipment`, `smoke:mechanics`, `smoke:accounts`, `smoke:competitions`, `smoke:imports`, `smoke:trip` | Feature smokes: parts store, mechanic bookings, customer account, competitions, Excel imports, trip telemetry |
| `smoke:compare`, `smoke:pwa`, `smoke:mobile`, `smoke:desktop`, `smoke:band` | Browser smoke tests (headless Chrome via CDP) |
| `smoke:seams` | Seam invariants: event union, transition tables, access extras, worker guard |
| `smoke:comms` | Status change → customer notification end to end (orders, bookings, isolation, mark read) |
| `smoke:worker` | M2 sweeps via `/api/worker/run`: bookings/payments expiry, payouts due, SLA escalation (needs `WORKER_SECRET`) |
| `worker` | Run due background jobs through `/api/worker/run` (`--list`, `--job <name>`; needs `WORKER_SECRET`) |
| `pwa:check` | Manifest, service worker and offline assets |
| `gauge:art` | Regenerate the workload band gauge art under `public/gauge/` |
| `templates:build` | Rebuild the Excel import templates |
| `migrate-json-to-db` | Copy `data/*.json` into the Postgres `documents` table |

Smoke scripts run against a running server (`SMOKE_BASE`, default
`http://localhost:3011`). CI (`.github/workflows/ci.yml`) runs the unit tests,
builds, seeds, starts the server and runs all 19 smoke suites plus `pwa:check`
on every push. `smoke:worker` and `npm run worker` need `WORKER_SECRET`.

## Environment

All configuration is environment variables: documented with comments in
[`.env.example`](.env.example): `NEXT_PUBLIC_APP_URL`, `AUTH_SECRET` (required),
first-boot admin (`ADMIN_BOOTSTRAP_*`), SMTP + WhatsApp alerts, payments
(`PAYMENTS_PROVIDER`, `STRIPE_*`), commission (`EQUIPMENT_COMMISSION_PCT`) and
Android TWA asset links. See the runbook for the full checklist.

## Documentation

- [`docs/deploy-runbook.md`](docs/deploy-runbook.md): deploy, env, backups,
  verification, rollback, security checklist
- [`docs/v3.0-architecture-review.md`](docs/v3.0-architecture-review.md): ADR-001,
  as-built map, target architecture, the V2 gap register and the M0 to M7 phases
- [`docs/v1.0-user-flows-audit-and-plan.md`](docs/v1.0-user-flows-audit-and-plan.md)
 : flow audit, v1.0 plan and execution log
- [`docs/pre-jan5-review-and-timeline.md`](docs/pre-jan5-review-and-timeline.md):
  26 Dec system review and the 26 Dec to 5 Jan timeline
- [`docs/pwa-mobile.md`](docs/pwa-mobile.md): PWA install + phone app shell
- [`docs/trip-telemetry.md`](docs/trip-telemetry.md): rental GPS telemetry + end-of-trip cost (Traccar / simulated)
- [`docs/in-app-calling.md`](docs/in-app-calling.md): in-app calling (WebRTC, TURN, push)
- [`docs/android-app-plan.md`](docs/android-app-plan.md): Android TWA plan
- [`docs/ui-improvement-cadence.md`](docs/ui-improvement-cadence.md): the four UI lanes (shape,
  interaction, phone scroll, web and desktop) and the 90-day UI improvement cycle
