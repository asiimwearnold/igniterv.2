# Ignite RV — Deploy & Operations Runbook

This app is a **single-instance Next.js server** with file-based persistence.
Read the top section before choosing hosting — serverless platforms (Vercel,
Netlify functions) will lose data and uploads.

## 1. Architecture constraints

| Piece | Where it lives | Implication |
| --- | --- | --- |
| App | `next build` → `next start` (Node 24) | One long-lived Node process |
| Data | `data/*.json` (gitignored, self-seeds on first read) | Persistent volume, backed up nightly |
| Uploads | `uploads/<kind>/` served by `/api/uploads/[...path]` | Persistent volume, backed up nightly |
| Session / rate limit / stock queue | In-process memory | **Only one instance** may write to a data dir |
| Service worker / PWA | `public/sw.js` | Served from the app with no-cache headers |

If you ever need more than one instance, move `data/` + `uploads/` to a shared
database/object store first (see `docs/v1.0-user-flows-audit-and-plan.md` V1-39).

## 2. Environment checklist

Copy `.env.example` to `.env.local` (or set env vars in the process manager).

| Variable | Required | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_APP_URL` | ✅ | Public origin (e.g. `https://igniterv.co.ug`) — used in emails, robots, sitemap, payment return URLs |
| `AUTH_SECRET` | ✅ in production | Long random string (`openssl rand -base64 48`). The app refuses to sign sessions without it and rejects the dev default. Rotating it signs everyone out |
| `ADMIN_BOOTSTRAP_EMAIL` + `ADMIN_BOOTSTRAP_PASSWORD` | First boot only | Creates the first staff admin when `data/agents.json` is missing. **Production never seeds a default password.** Remove both vars after the first start and change the password in Dashboard → Agents |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `NOTIFY_EMAIL` | Recommended | Staff lead alerts + customer order/booking confirmations and payment receipts. Without SMTP those emails are skipped (flows still work) |
| `NOTIFY_WHATSAPP`, `CALLMEBOT_API_KEY` or `TWILIO_*` | Optional | Staff lead alerts by WhatsApp |
| `PAYMENTS_PROVIDER` | Optional | `manual` (default) or `stripe`. A selected-but-unconfigured provider logs a warning and falls back to manual |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | For Stripe | Webhook URL: `https://<origin>/api/payments/webhook/stripe` |
| `EQUIPMENT_COMMISSION_PCT` | Optional | Reseller commission for payouts (default `12`) |
| `ANDROID_PACKAGE_NAME`, `ANDROID_CERT_SHA256` | For the Android TWA | Served at `/.well-known/assetlinks.json` |
| `TRACCAR_URL`, `TRACCAR_TOKEN` | Optional | Rental GPS telemetry. Unset → simulated provider. Set both → Traccar (see `docs/trip-telemetry.md`) |
| `DASHBOARD_PASSWORD` | No | Legacy default for `npm run reset-password` only |

Never commit `.env.local`. `.env.example` is the shared reference.

## 3. First deployment

```bash
# 1. Install + build (Node 24)
npm ci
npm run build

# 2. Set env vars (see above), then start one instance
npm run start -- -p 3000

# 3. First admin: either bootstrap via env (ADMIN_BOOTSTRAP_*) or, for QA only:
#    npm run seed:test-accounts   # creates *@test.igniterv.co.ug accounts + demo data — never on prod
```

Put a reverse proxy (Caddy/Nginx) in front for HTTPS. The app already sends
security headers (CSP, HSTS, nosniff, frame options) — see `next.config.ts`.

## 4. Verify after every deploy

```bash
# HTTP smoke (public pages + content)
npm run smoke:sidebar       # 136 checks
# Flow smoke against the deployed build (needs test accounts seeded in staging)
SMOKE_BASE=https://staging.example.com npm run smoke:payments
SMOKE_BASE=https://staging.example.com npm run smoke:reseller
SMOKE_BASE=https://staging.example.com npm run smoke:stock
```

Also confirm by hand once per release:

- `curl -sI https://<origin>/` shows `content-security-policy` and `strict-transport-security`
- `/privacy` and `/terms` load and are linked from the footer
- Wrong staff password 16× returns `429` with `Retry-After` (login rate limit)
- `/dashboard` → Orders, Payments, Payouts, Sell Requests tables render as cards on a phone
- `/cart`, `/checkout`, `/compare` use the phone layouts at 390 px

## 5. Releases & restarts

```bash
npm run backup                       # 1. snapshot data/ + uploads/ first
git pull                             # 2. new code
npm ci && npm run build              # 3. build
# 4. restart the single `next start` process (pm2 / systemd / supervisor)
npm run typecheck && npm run lint    # optional local check
```

Brief downtime while the process restarts is expected; bookings/orders created
during the gap are never lost because writes only happen when the server is up.

## 6. Backups & restore

`npm run backup` copies `data/` and `uploads/` into `backups/<timestamp>/`
(gitignored). Use `--out <dir>` to write to a backup disk / off-site path.

Schedule it nightly (cron example; use Task Scheduler on Windows):

```cron
30 2 * * * cd /srv/igniterv && /usr/bin/npm run backup -- --out /var/backups/igniterv >> /var/log/igniterv-backup.log 2>&1
```

**Restore drill (quarterly):**

1. Stop the server.
2. Copy the backup's `data/` and `uploads/` over the project's folders.
3. Start the server and run the smoke scripts.
4. Confirm a recent order/booking/photo is present in the dashboard.

Copy the `backups/` folder off the server as well — a backup on the same disk
does not survive disk failure.

## 7. Scheduled work (status)

There are **no cron endpoints yet**. Time-based work is currently manual:

- Unpaid order payments: staff mark payments paid or cancel the order
  (cancelling restores stock and expires the payment).
- Reseller payouts: created when an order is completed; admin approves and
  marks paid in Dashboard → Payouts.
- Booking holds do not expire automatically.

When cron/scheduler work is added it should be a protected route called by cron
or a small worker in the same process (single-instance rule above).

## 8. Rollback

1. Stop the server.
2. Check out the previous release tag and `npm ci && npm run build`.
3. If the bad release changed data shape, restore the last backup (section 6).
4. Start and re-run the smoke checks.

## 9. Security checklist

- [ ] `AUTH_SECRET` set to a long random value (not the example)
- [ ] Bootstrap admin password changed after first login; bootstrap env vars removed
- [ ] No QA test accounts (`*@test.igniterv.co.ug`) in the production `data/`
- [ ] SMTP uses an app password, not the mailbox password
- [ ] `data/` and `uploads/` are not exposed by the reverse proxy (only the Node app serves them)
- [ ] HTTPS enforced at the proxy; the app's HSTS + CSP headers are on
- [ ] Stripe webhook secret set (if Stripe is enabled) and endpoint reachable
- [ ] Nightly backups running and copied off-box
- [ ] `npm audit` reviewed before each release

## 10. Android TWA (Play Store wrapper)

Set `ANDROID_PACKAGE_NAME` and `ANDROID_CERT_SHA256` on the production host;
`GET /.well-known/assetlinks.json` serves the Digital Asset Links for the
Bubblewrap/TWA build. See `docs/android-app-plan.md`.
