# Ignite RV

Kampala's car marketplace: buy or rent cars, shop parts & accessories, sell or
host a car, book mechanics, and join the driving school or licence processing —
with a staff dashboard, partner portal and installable PWA.

Built with **Next.js 16 (App Router)**, React 19, TypeScript and plain CSS.
Persistence is JSON files under `data/` plus uploads under `uploads/` (no
external database) — this runs as a single Node instance; see
[`docs/deploy-runbook.md`](docs/deploy-runbook.md).

## Features

- **Storefront** — marketplace (buy), rentals, equipment/parts store with
  fitment filters, mechanics directory, host plans, school, licences, services,
  contact, compare, cart and checkout.
- **Customer account (`/account`)** — orders, enquiries, rentals, service
  bookings, school, licence, sell requests, host applications, saved items,
  reviews and profile; card payments or pay-on-collection with a payment
  reference; cancel pending rentals.
- **Staff dashboard (`/dashboard`)** — role-guarded (admin / sales / ops): leads
  tickets, orders, payments, payouts, bookings, sell requests (inspection gate),
  hosts, partners, mechanics, inventory (cars + equipment), licences, agents,
  audit log and in-app notifications bell.
- **Partner portal (`/partner`)** — mechanic/reseller/instructor profiles; for
  equipment resellers: listings (submit/edit/unpublish), orders and payout
  statements; phone hub layout.
- **Payments** — provider-agnostic (`manual` by default, Stripe when keys are
  set): payments, refunds, webhook route, vendor payout ledger (T+2 business
  days).
- **PWA / mobile** — manifest, service worker, offline page, install prompt;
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
| `seed:test-accounts` | Seed/reset QA accounts + demo records (`--clean` removes them) |
| `reset-password` | Reset a staff password (`npm run reset-password -- email [pw]`) |
| `backup` | Copy `data/` + `uploads/` to `backups/<timestamp>/` |
| `smoke:sidebar` | Public pages smoke (136 checks) |
| `smoke:payments`, `smoke:reseller`, `smoke:stock` | Flow smokes: payments, reseller/payouts, stock + booking payments |
| `smoke:compare`, `smoke:pwa`, `smoke:mobile` | Browser smoke tests (headless Chrome via CDP) |

Smoke scripts run against a running server (`SMOKE_BASE`, default
`http://localhost:3011`). CI (`.github/workflows/ci.yml`) builds, seeds and runs
the suites on every push.

## Environment

All configuration is environment variables — documented with comments in
[`.env.example`](.env.example): `NEXT_PUBLIC_APP_URL`, `AUTH_SECRET` (required),
first-boot admin (`ADMIN_BOOTSTRAP_*`), SMTP + WhatsApp alerts, payments
(`PAYMENTS_PROVIDER`, `STRIPE_*`), commission (`EQUIPMENT_COMMISSION_PCT`) and
Android TWA asset links. See the runbook for the full checklist.

## Documentation

- [`docs/deploy-runbook.md`](docs/deploy-runbook.md) — deploy, env, backups,
  verification, rollback, security checklist
- [`docs/v1.0-user-flows-audit-and-plan.md`](docs/v1.0-user-flows-audit-and-plan.md)
  — flow audit, v1.0 plan and execution log
- [`docs/pwa-mobile.md`](docs/pwa-mobile.md) — PWA install + phone app shell
- [`docs/trip-telemetry.md`](docs/trip-telemetry.md) — rental GPS telemetry + end-of-trip cost (Traccar / simulated)
- [`docs/android-app-plan.md`](docs/android-app-plan.md) — Android TWA plan
