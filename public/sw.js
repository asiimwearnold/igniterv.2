/* Ignite RV service worker — hand-written, no build step.
   Bump VERSION to purge old caches after a deploy. */
const VERSION = "v5";
const PAGE_CACHE = `ignite-pages-${VERSION}`;
const STATIC_CACHE = `ignite-static-${VERSION}`;
const IMG_CACHE = `ignite-img-${VERSION}`;

/* Auth-sensitive or per-customer pages: never written to PAGE_CACHE. A
   navigation to one of them always goes to the network; offline it falls back
   to the self-contained offline screen (never a stale snapshot, and never the
   browser's own error page). */
const PRIVATE_PATHS = [
  "/dashboard",
  "/partner",
  "/account",
  "/garage",
  "/cart",
  "/checkout",
  "/login",
  "/register",
];

function isPrivatePath(pathname) {
  return PRIVATE_PATHS.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/* Logging out must drop every cached page so the next person on this device
   cannot see the previous customer's screens. The POST itself still goes to
   the network untouched. */
const LOGOUT_PATHS = [
  "/api/auth/customer/logout",
  "/api/auth/logout",
  "/api/partner/logout",
];

const PRECACHE_PAGES = [
  "/",
  "/marketplace",
  "/rent",
  "/equipment",
  "/mechanics",
  "/sell",
  "/hosts",
  "/partners",
  "/manifest.webmanifest",
];
const PRECACHE_STATIC = [
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/maskable-192.png",
  "/icons/maskable-512.png",
  "/icons/apple-touch-icon.png",
];

/* Self-contained offline fallback (inline CSS/JS only — no Next.js chunks, so
   it always renders offline even on a first launch with an empty asset cache). */
const OFFLINE_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"/>
<meta name="theme-color" content="#0e0e0e"/>
<title>You're Offline — Ignite RV</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: "DM Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0e0e0e; color: #f5f2ed; min-height: 100dvh; display: flex; flex-direction: column; padding: env(safe-area-inset-top) 1.25rem calc(1.5rem + env(safe-area-inset-bottom)); }
  .bar { display: flex; align-items: center; justify-content: space-between; padding: 1rem 0; border-bottom: 1px solid #1e1e1e; }
  .logo { font-weight: 800; letter-spacing: .06em; font-size: 1.15rem; }
  .logo span { color: #e8440a; }
  .tag { font-size: .62rem; letter-spacing: .14em; text-transform: uppercase; color: #e8440a; font-weight: 700; }
  main { flex: 1; display: flex; flex-direction: column; justify-content: center; align-items: center; gap: .85rem; max-width: 420px; width: 100%; margin: 0 auto; padding: 2rem 0; text-align: center; }
  .icon { width: 76px; height: 76px; border-radius: 50%; background: rgba(232,68,10,.12); border: 1px solid rgba(232,68,10,.35); display: flex; align-items: center; justify-content: center; }
  h1 { font-size: 2.1rem; line-height: 1.05; letter-spacing: .01em; }
  h1 em { color: #e8440a; font-style: normal; }
  p { color: #a8a8a8; font-size: .9rem; line-height: 1.6; }
  .actions { display: flex; flex-direction: column; gap: .6rem; width: 100%; margin-top: .5rem; }
  .btn { display: flex; align-items: center; justify-content: center; min-height: 48px; border-radius: 10px; font-weight: 700; font-size: .9rem; text-decoration: none; cursor: pointer; font-family: inherit; border: none; }
  .primary { background: #e8440a; color: #fff; }
  .ghost { background: #161616; color: #f5f2ed; border: 1px solid #2a2a2a; }
  .links { display: grid; grid-template-columns: 1fr 1fr; gap: .6rem; width: 100%; margin-top: .35rem; }
  .links a { display: flex; align-items: center; justify-content: center; min-height: 44px; border-radius: 10px; background: #131313; border: 1px solid #242424; color: #cfcfcf; text-decoration: none; font-size: .8rem; font-weight: 600; }
</style>
</head>
<body>
  <div class="bar">
    <span class="logo">IGNITE <span>RV</span></span>
    <span class="tag">Offline</span>
  </div>
  <main>
    <div class="icon" aria-hidden="true">
      <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#e8440a" stroke-width="1.8" stroke-linecap="round"><path d="M3 12h3l2-5 4 10 2-5h7"/><path d="M3 3l18 18"/></svg>
    </div>
    <div class="tag">No Connection</div>
    <h1>You're <em>Offline</em></h1>
    <p>Check your data or Wi-Fi connection and try again. Pages you visited recently can still open from the app's cache.</p>
    <div class="actions">
      <button type="button" class="btn primary" onclick="location.reload()">Try again</button>
      <a class="btn ghost" href="/marketplace">Browse the marketplace</a>
    </div>
    <div class="links">
      <a href="/marketplace">Shop cars</a>
      <a href="/rent">Rent a car</a>
      <a href="/equipment">Shop parts</a>
      <a href="/sell">Sell your car</a>
    </div>
  </main>
</body>
</html>`;

function offlineHtmlResponse() {
  return new Response(OFFLINE_HTML, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const pages = await caches.open(PAGE_CACHE);
      await Promise.allSettled(PRECACHE_PAGES.map((url) => pages.add(url)));
      const statics = await caches.open(STATIC_CACHE);
      await Promise.allSettled(PRECACHE_STATIC.map((url) => statics.add(url)));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([PAGE_CACHE, STATIC_CACHE, IMG_CACHE]);
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((key) => !keep.has(key)).map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

async function cachedPage(request, url) {
  // 1. Exact match for this navigation (query string included).
  const exact = await caches.match(request);
  if (exact) return exact;
  // 2. Same path without query string (e.g. /marketplace?mode=buy offline).
  return caches.match(new Request(url.origin + url.pathname));
}

self.addEventListener("fetch", (event) => {
  const { request } = event;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const path = url.pathname;

  // Logout: let the POST through untouched, then purge cached pages.
  if (request.method === "POST" && LOGOUT_PATHS.includes(path)) {
    event.respondWith(
      (async () => {
        try {
          return await fetch(request);
        } finally {
          await caches.delete(PAGE_CACHE).catch(() => false);
        }
      })(),
    );
    return;
  }

  if (request.method !== "GET") return;

  // Never intercept APIs, HMR or well-known endpoints.
  if (
    path.startsWith("/api/") ||
    path.startsWith("/_next/webpack-hmr") ||
    path.startsWith("/.well-known/")
  ) {
    return;
  }

  // 1. Page navigations: network-first; offline → same cached page (query
  //    ignored), otherwise the self-contained offline screen. Private paths
  //    are never cached and never served from the cache.
  if (request.mode === "navigate") {
    const isPrivate = isPrivatePath(path);
    event.respondWith(
      (async () => {
        try {
          // A navigation request's own redirect mode is "manual", which makes
          // fetch(request) fail on a 30x. Follow the redirect explicitly so
          // server redirects still work through the worker (phones: / →
          // /marketplace from proxy.ts).
          const fresh = await fetch(request.url, {
            credentials: "same-origin",
            redirect: "follow",
            // Bypass the browser HTTP cache so a stale response for the same
            // URL (e.g. a desktop "/" cached before switching to a phone UA)
            // never skips server redirects like / → /marketplace.
            cache: "no-store",
          });
          if (fresh && fresh.redirected) {
            // Hand the redirect back to the browser so the URL bar updates;
            // redirected responses cannot be cached anyway.
            return Response.redirect(fresh.url, 302);
          }
          if (fresh && fresh.ok && !isPrivate) {
            const cache = await caches.open(PAGE_CACHE);
            cache.put(request, fresh.clone()).catch(() => {});
          }
          return fresh;
        } catch {
          if (!isPrivate) {
            try {
              const cached = await cachedPage(request, url);
              if (cached) return cached;
            } catch {
              /* cache unavailable — fall through to the offline screen */
            }
          }
          return offlineHtmlResponse();
        }
      })(),
    );
    return;
  }

  // 2. Images: cache-first, refresh in background.
  if (
    path.startsWith("/_next/image") ||
    path.startsWith("/uploads/") ||
    path.startsWith("/icons/") ||
    path.startsWith("/screenshots/")
  ) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(IMG_CACHE);
        const cached = await cache.match(request);
        const network = fetch(request)
          .then((res) => {
            if (res && res.ok) cache.put(request, res.clone()).catch(() => {});
            return res;
          })
          .catch(() => undefined);
        return (
          cached ||
          (await network) ||
          new Response(null, { status: 504, statusText: "Offline" })
        );
      })(),
    );
    return;
  }

  // 3. Build assets & fonts: cache-first (hashed, immutable).
  if (
    path.startsWith("/_next/static/") ||
    /\.(?:css|js|woff2?|ttf|png|jpg|jpeg|svg|webp|ico)$/.test(path)
  ) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(STATIC_CACHE);
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const fresh = await fetch(request);
          if (fresh && fresh.ok) cache.put(request, fresh.clone()).catch(() => {});
          return fresh;
        } catch {
          return new Response(null, { status: 504, statusText: "Offline" });
        }
      })(),
    );
  }
});
