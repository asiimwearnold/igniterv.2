# In-app calling — production setup

Staff can now call any registered customer account from the dashboard
(`/dashboard/customers`, plus the **Call** button on Leads rows when a lead
resolves to a customer account). Calls run over WebRTC inside Ignite RV — the
customer's device rings, they accept/decline, and both sides talk in-app. No
phone numbers or external apps.

This doc covers the two pieces you still need for it to work reliably at scale:
**TURN** (make calls work on mobile networks) and **Web Push** (ring when the
customer's site/PWA is closed). Neither is wired yet.

---

## 1. TURN — required for calls on mobile data

### Why
The app currently only configures a public STUN server
(`src/lib/webrtc.ts`). STUN works on same-network / friendly NAT, but fails on
many mobile carriers (symmetric NAT), where the ICE candidates can't establish a
direct peer connection. A TURN relay fixes this by proxying media when direct
connections are impossible.

### Configure
Set these in Vercel (project → Settings → Environment Variables) — they are
already documented in `.env.example`:

```
NEXT_PUBLIC_TURN_URL=turn:turn.example.com:3478
NEXT_PUBLIC_TURN_USERNAME=igniterv
NEXT_PUBLIC_TURN_CREDENTIAL=change-me
```

The values are read in `src/lib/webrtc.ts` (`getIceServers`). Because they are
`NEXT_PUBLIC_*`, they are inlined into the client bundle at build time — set
them **before** deploying, and redeploy after changing them.

`NEXT_PUBLIC_TURN_URL` may be a comma-separated list of URIs (e.g.
`turn:…:3478,turns:…:5349`) — `getIceServers` passes the whole string as `urls`.

### Pick a TURN provider
- **Twilio Network Traversal** — cheap, static long-term credentials, easy.
- **Metered / Xirsys / Cloudflare Calls** — hosted TURN with REST or static creds.
- **coturn** (self-host) — full control; run `turnserver` with `--static-auth-secret`
  and mint HMAC credentials, or static `--user`.

### CSP note
WebRTC ICE/STUN/TURN traffic is **not** governed by `Content-Security-Policy`
`connect-src` (there is no CSP directive for WebRTC), so the production CSP in
`next.config.ts` (`connect-src 'self'`) does **not** need a TURN entry. No
change required there. If you later add a third-party **signaling** service that
uses `fetch`/WebSocket from the browser, add its host to `connect-src`.

### Verify
Call from a phone on cellular data (not Wi-Fi). If it rings but audio is silent
or one-way on mobile yet works on Wi-Fi, TURN is missing or misconfigured.

---

## 2. Web Push — ring when the site/PWA is closed

Currently the incoming-call overlay only shows while the customer has the site or
PWA open (a 3 s poll against `/api/calls/incoming`). "WhatsApp-style" ringing
with the app closed needs Push + Notifications. Not yet implemented; the shape:

### 2a. VAPID keys
Generate once and store in Vercel:

```
# openssl ecparam -genkey -name prime256v1 -out /tmp/vapid.pem
# openssl ec -in /tmp/vapid.pem -pubout -outform DER | tail -c 65 | base64 | tr -d '=\n' | tr '/+' '_-'   # public
# openssl ec -in /tmp/vapid.pem -outform DER | tail -c +8 | head -c 32 | base64 | tr -d '=\n' | tr '/+' '_-' # private
VAPID_PUBLIC_KEY=…
VAPID_PRIVATE_KEY=…
VAPID_SUBJECT=mailto:sales@igniterv.co.ug
```

### 2b. Subscribe customers
In the customer account area (or `PwaManager`), after sign-in:

1. Ask for permission: `Notification.requestPermission()`.
2. Get the SW registration and call
   `registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) })`.
3. `POST /api/account/push-subscription` with the subscription JSON; store it on
   the customer record (new `pushSubscriptions: PushSubscriptionJSON[]` field on
   `Customer`, or a dedicated `push-subscriptions.json` store).

### 2c. Send the push when a call starts
In `createCallSession` (`src/lib/calls-store.ts`), after the session is created,
look up the callee customer's subscriptions and send a Web Push (`web-push` npm
package) with:

```
{ title: "Ignite RV", body: `${caller.name} is calling…`, data: { callId: session.id } }
```

Note: `createCallSession` is also used for mechanic→customer booking calls, so
this gives partners the same background-ringing behavior for free.

### 2d. Handle it in the service worker
In `public/sw.js`, add a `push` listener that shows the notification, and a
`notificationclick` listener that focuses/opens the app (which then picks the
ringing call up via the existing `/api/calls/incoming` poll).

```
self.addEventListener("push", (e) => {
  const d = e.data?.json() ?? {};
  e.waitUntil(self.registration.showNotification(d.title ?? "Ignite RV", {
    body: d.body ?? "Incoming call", data: d.data, tag: `call-${d.data?.callId}`,
    requireInteraction: true,
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = e.notification.data?.callId ? `/?call=${e.notification.data.callId}` : "/";
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true })
    .then((list) => list.find((c) => c.focus()) || clients.openWindow(url)));
});
```

`requireInteraction: true` keeps the notification until the user taps it, so it
behaves like an incoming call instead of a transient toast.

### 2e. `web-push` on the server
Add the `web-push` dependency (it runs server-side only; import it lazily inside
the push helper so the client bundle never loads it). Call
`webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY)`
once at module load.

### Caveats
- **iOS/Safari**: Web Push requires the app to be installed to the home screen
  (Add to Home Screen) and iOS 16.4+. Not available in Safari tabs.
- **Desktop**: Chrome/Edge/Firefox support it in ordinary tabs.
- Push payload size is small (~4 KB) — keep the body short.

---

## 3. Verification checklist

1. `npm run typecheck`, `npm run lint`, `npm run build`.
2. **Two-browser call**: staff at `/dashboard/customers` → Call; customer
   (incognito) signed in at `/` → incoming overlay → Accept → two-way audio.
   Test mute, hang-up from each side, decline, caller-cancel (overlay dismisses),
   and the 90 s ring timeout.
3. **Leads Call button**: a lead with an `account.customerId` shows **Call**;
   a partner-only or guest lead does not.
4. **Regression**: customer→mechanic call and mechanic→customer (booking) call
   still work.
5. **Postgres path**: deploy with `DATABASE_URL` set and confirm a
   `call_sessions` row moves `ringing → accepted → ended` and stale rows are
   pruned.
6. **Mobile**: place a call over cellular data to confirm TURN.

