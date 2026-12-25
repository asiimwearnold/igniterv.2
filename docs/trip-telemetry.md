# Trip telemetry — rental GPS & end-of-trip cost

Rental bookings now carry **live GPS/trip telemetry**: current position, speed,
distance travelled, and an **end-of-trip cost** (excess distance + late return).
Customers see it in their account's rental tab; ops see it in the dashboard
Bookings panel. There is **no live tracker hardware wired yet** — the app ships
a **simulated** provider out of the box, with a **Traccar** adapter behind the
same interface for when real devices (or the Traccar Client phone app) are
connected.

---

## 1. Architecture

One provider-agnostic interface (`src/lib/telemetry.ts`) is the only thing the
rest of the app knows about:

- `TelemetryProvider.getHistory(deviceId, from, to)` → `TripSample[]`
- `TelemetryProvider.getTripSummary(deviceId, from, to)` → `TripSummary | null`

Two implementations:

| Provider | When used | Notes |
| --- | --- | --- |
| `mock` | `TRACCAR_URL`/`TRACCAR_TOKEN` unset (default) | Deterministic Kampala route, clearly labelled **simulated** |
| `traccar` | both env vars set | Real device / phone-app feed via Traccar's REST API |

Selection is `selectedProviderName()`: traccar if both env vars are set, else
mock. `buildTripView()` resolves samples + a live summary + the cost for a
booking, so the customer and ops endpoints return the exact same shape.

Persistence is `src/lib/telemetry-store.ts` (`data/trip-telemetry.json`, or the
Postgres `documents` table when `DATABASE_URL` is set): a map of
`bookingId → { provider, deviceId, startedAt, endedAt, odometer, summary }`.
Samples are **not** persisted — they are resolved from the provider on read, so
the store stays tiny.

Endpoints:

| Route | Who | Purpose |
| --- | --- | --- |
| `GET /api/account/bookings/[id]/trip` | renter (owner only) | live trip + cost |
| `GET /api/dashboard/trips` | ops | all active trips |
| `POST /api/dashboard/bookings/[id]/trip` | ops | `start` / `end` / `simulate` |
| `GET /api/account/overview` | customer | adds a lightweight `trips` flag map |

---

## 2. Field & unit mapping

Our `TripSample` normalises everything to **km/h and km**. Traccar (and most
trackers, following NMEA 0183 semantics) report **speed in knots** and
**distance in metres**, so the adapter converts:

| Traccar / NMEA | Our field | Note |
| --- | --- | --- |
| `latitude`, `longitude` (WGS84 deg) | `lat`, `lng` | GeoJSON (RFC 7946) is lon-first if we ever export |
| `speed` (knots) | `speedKph` | × 1.852 |
| `course` (0–360°) | `courseDeg` | |
| `altitude` (m) | `altitudeM` | |
| `accuracy` (m) | `accuracyM` | |
| `valid` | `valid` | invalid fixes are dropped before distance maths |
| `fixTime` | `at` (ISO 8601) | |
| `ReportTrips.distance` (m) | `summary.distanceKm` | ÷ 1000, used by the cost calculator |
| `ReportTrips.duration` (s) | `summary.durationS` | |

Standards this leans on: **NMEA 0183** (`$GGA`/`$RMC`/`$VTG` — the field set
every receiver speaks; IEC 61162-1 is the equivalent international standard),
**GeoJSON RFC 7946** for any track export, and the **Traccar** OpenAPI spec
(`GET /api/positions`, `GET /api/reports/trips`, `/api/socket` WebSocket).

---

## 3. Connecting real telemetry (Traccar)

Traccar is a free, Apache-2.0, self-hostable GPS server that accepts ~180
device protocols (Teltonika, GT06, H02, …) **and** the simple **OsmAnd** HTTP
protocol used by the official **Traccar Client** app (Android + iOS) — so a
renter's phone can be the tracker with no hardware.

### Self-host

```bash
docker run -d --name traccar -p 8082:8082 -p 5055:5055 traccar/traccar:latest
```

- **REST API** — `http://<host>:8082/api` (default port 8082). Auth: Basic,
  API key, or a session token (`POST /api/session/token`).
- **Device ingest** — port `5055` (OsmAnd HTTP GET, e.g.
  `/?id=<device>&lat=..&lon=..&speed=..&timestamp=..`).

### Wire it up

1. Create a **device per rental** in Traccar (Dashboard → Devices → Add).
2. Set `TRACCAR_URL` and `TRACCAR_TOKEN` (a user access token) in the app.
3. For the phone path: the customer installs **Traccar Client**, points it at
   your server, and enters the device identifier. For hardware: a Teltonika /
   GT06 unit reports over TCP/UDP to the same server.

**Booking → device mapping:** for the mock provider the `deviceId` is the
booking id. For Traccar, map the booking to a Traccar device id when the trip
is started — extend `telemetry-store.startTrip` to look it up from your own
registry. The adapter never leaks the provider id to the browser.

### Future: WebSocket

Traccar's docs recommend `/api/socket` over polling `/positions`. The current
adapter polls on read; swap `traccarProvider.getHistory` for a socket feed when
live push is needed.

---

## 4. End-of-trip cost

`src/lib/trip-pricing.ts` is pure and unit-testable. Total = **base rental
(booked) + excess distance + late return**:

- **Included** — `includedKmPerDay` (default `100`) × rental days.
- **Excess** — `max(0, distanceKm − included) × excessKmRate`. Default rate
  `dailyRate / 100` per km.
- **Late return** — whole hours after the scheduled end date (23:59), at
  `lateHourRate` (default `dailyRate / 24` per hour).

Listings can override `includedKmPerDay`, `excessKmRate` and `lateHourRate` on
the car record. Defaults are derived from the daily rate, so no configuration
is required for the calculator to work.

---

## 5. Privacy & retention

A renter's live position is personal data. The read endpoint is scoped to the
**renter of record** (`belongsToCustomer`) and to **ops**; provider credentials
stay server-side; only the last 200 samples are returned per read; and the
store keeps no sample history at all — only trip meta + a frozen summary. Show
a location-sharing notice in the customer rental UI (Part 3).

---

## 6. Verify

- **Default (mock):** start a rental (`Simulate` on a confirmed/active booking
  in Dashboard → Bookings), then open the account rentals tab — the trip card
  shows speed, distance, elapsed and a cost preview labelled *simulated*.
- **Traccar:** set `TRACCAR_URL` + `TRACCAR_TOKEN`, start a trip, and confirm
  `GET /api/account/bookings/[id]/trip` returns real positions (speed in km/h).
