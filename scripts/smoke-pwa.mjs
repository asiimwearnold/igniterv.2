/**
 * PWA + mobile-app-shell smoke test.
 *  A) HTTP: manifest fields, PNG icon/screenshot dimensions, sw.js headers,
 *     apple/viewport meta tags, and the phone landing (phone / → /marketplace,
 *     desktop + crawlers stay on home).
 *  B) Headless Chrome (CDP): installability errors (must be none), service
 *     worker activated + controlling, server redirects survive the worker,
 *     offline routing (cached page + /offline fallback + offline pill), then
 *     phone emulation (390×844): bottom tab bar (Shop · Rent · Parts · Sell ·
 *     Account), 44px app-bar targets, category shelves → "See all" → single-column
 *     results grid, hidden website copy, no horizontal overflow, slide-in
 *     drawer, install sheet (auto once per session + manual).
 *
 * Usage:
 *   npm run build && npx next start -p 3011 && node scripts/smoke-pwa.mjs
 *   CHROME_PATH=/path/to/chrome node scripts/smoke-pwa.mjs
 */
import { spawn } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

const BASE = (process.env.SMOKE_BASE ?? "http://127.0.0.1:3011").replace(/\/$/, "");
const PORT = Number(process.env.CDP_PORT ?? 9336);
const UA_MOBILE =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

const results = [];
let failed = 0;
function check(name, ok, detail = "") {
  results.push(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failed += 1;
}

function pngSize(buf) {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (buf.length < 24 || !sig.every((b, i) => buf[i] === b)) return null;
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

// ── A. HTTP-level PWA assets ────────────────────────────────────────────────
async function httpChecks() {
  const page = await fetch(`${BASE}/`);
  const html = await page.text();
  check("/: HTTP 200", page.status === 200);
  check("head: manifest link", /<link[^>]+rel="manifest"[^>]+href="\/manifest\.webmanifest"/.test(html));
  check("head: viewport-fit=cover", /name="viewport"[^>]+viewport-fit=cover/.test(html));
  check("head: dark theme-color #0e0e0e", /name="theme-color"[^>]+content="#0e0e0e"/i.test(html));
  check("head: apple-mobile-web-app-capable", html.includes('name="apple-mobile-web-app-capable"'));
  check("head: apple-touch-icon", /rel="apple-touch-icon"[^>]+href="\/icons\/apple-touch-icon\.png"/.test(html));
  check("head: pre-paint standalone bootstrap", html.includes("display-mode: standalone"));

  const mRes = await fetch(`${BASE}/manifest.webmanifest`);
  const manifest = await mRes.json().catch(() => null);
  const mType = mRes.headers.get("content-type") ?? "";
  check("/manifest.webmanifest: HTTP 200 JSON", mRes.status === 200 && Boolean(manifest), mType);
  check("/manifest.webmanifest: manifest content-type", mType.includes("manifest"));
  if (!manifest) return;

  check("manifest: name + short_name", Boolean(manifest.name && manifest.short_name));
  check("manifest: display standalone", manifest.display === "standalone");
  check("manifest: theme/background are dark app chrome", manifest.theme_color === "#0e0e0e" && manifest.background_color === "#0e0e0e");
  check("manifest: start_url within scope", String(manifest.start_url).startsWith("/") && manifest.scope === "/");
  check("manifest: start_url opens the marketplace", String(manifest.start_url).startsWith("/marketplace"), String(manifest.start_url));
  check("manifest: launch_handler navigate-existing", manifest.launch_handler?.client_mode === "navigate-existing");
  check("manifest: shortcuts ≥ 5 (incl. Parts)", Array.isArray(manifest.shortcuts) && manifest.shortcuts.length >= 5 && manifest.shortcuts.some((s) => s.url === "/equipment"));

  const icons = Array.isArray(manifest.icons) ? manifest.icons : [];
  const anyIcons = icons.filter((i) => (i.purpose || "any").includes("any"));
  const maskable = icons.filter((i) => (i.purpose || "").includes("maskable"));
  check("manifest: 192 + 512 any icons", anyIcons.some((i) => i.sizes === "192x192") && anyIcons.some((i) => i.sizes === "512x512"));
  check("manifest: maskable icons", maskable.length > 0);
  for (const icon of icons) {
    const res = await fetch(`${BASE}${icon.src}`);
    const dim = pngSize(Buffer.from(await res.arrayBuffer()));
    check(`icon ${icon.src} is a real PNG`, res.status === 200 && Boolean(dim), dim ? `${dim.w}x${dim.h}` : "not PNG");
  }

  const shots = Array.isArray(manifest.screenshots) ? manifest.screenshots : [];
  check("manifest: 2 narrow screenshots", shots.length >= 2 && shots.every((s) => s.form_factor === "narrow"));
  for (const shot of shots) {
    const res = await fetch(`${BASE}${shot.src}`);
    const dim = pngSize(Buffer.from(await res.arrayBuffer()));
    const okDim = dim && dim.w > 0 && `${dim.w}x${dim.h}` === shot.sizes;
    check(`screenshot ${shot.src} exists at ${shot.sizes}`, res.status === 200 && Boolean(okDim), dim ? `${dim.w}x${dim.h}` : "missing");
  }

  const swRes = await fetch(`${BASE}/sw.js`);
  const sw = await swRes.text();
  check("/sw.js: 200 javascript", swRes.status === 200 && (swRes.headers.get("content-type") ?? "").includes("javascript"));
  check("/sw.js: no-store cache header", (swRes.headers.get("cache-control") ?? "").includes("no-cache"));
  check("/sw.js: Service-Worker-Allowed /", swRes.headers.get("service-worker-allowed") === "/");
  check(
    "/sw.js: has fetch handler + self-contained offline screen (v5)",
    /addEventListener\(\s*["']fetch["']/.test(sw) &&
      sw.includes('VERSION = "v5"') &&
      sw.includes("OFFLINE_HTML") &&
      sw.includes("PRIVATE_PATHS") &&
      sw.includes("LOGOUT_PATHS"),
  );

  const iconRes = await fetch(`${BASE}/icons/icon-192.png`);
  check("icons: long-lived cache header", (iconRes.headers.get("cache-control") ?? "").includes("immutable"));

  // Phone landing: / → /marketplace. Desktop and crawlers keep the home page.
  const phoneRoot = await fetch(`${BASE}/`, {
    redirect: "manual",
    headers: { "user-agent": UA_MOBILE, "sec-ch-ua-mobile": "?1" },
  });
  check(
    "phones: / redirects to /marketplace",
    phoneRoot.status === 302 && String(phoneRoot.headers.get("location")).endsWith("/marketplace"),
    `${phoneRoot.status} ${phoneRoot.headers.get("location")}`,
  );
  const desktopRoot = await fetch(`${BASE}/`, {
    redirect: "manual",
    headers: {
      "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
      "sec-ch-ua-mobile": "?0",
    },
  });
  check("desktop: / still serves the home page", desktopRoot.status === 200, `HTTP ${desktopRoot.status}`);
  const botRoot = await fetch(`${BASE}/`, {
    redirect: "manual",
    headers: { "user-agent": `${UA_MOBILE} (compatible; Googlebot/2.1; +http://www.google.com/bot.html)` },
  });
  check("crawlers: / is not redirected (mobile SEO stays on home)", botRoot.status === 200, `HTTP ${botRoot.status}`);
}

// ── B. Headless Chrome checks ───────────────────────────────────────────────
function findChrome() {
  return [
    process.env.CHROME_PATH,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ].filter(Boolean).find((p) => existsSync(p));
}

const CHROME = findChrome();
if (!CHROME) {
  console.log("SKIP smoke-pwa browser checks: no Chrome/Edge binary found (set CHROME_PATH).");
  console.log(results.join("\n"));
  console.log(`\n${results.length - failed}/${results.length} HTTP checks passed`);
  process.exit(failed ? 1 : 0);
}

const PROFILE = `tmp-chrome-pwa-${Date.now()}`;
const chrome = spawn(
  CHROME,
  [
    "--headless=new", "--disable-gpu", "--no-sandbox", "--no-first-run",
    "--no-default-browser-check", "--remote-allow-origins=*", "--disable-dev-shm-usage",
    "--remote-debugging-address=127.0.0.1", `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${process.cwd()}\\${PROFILE}`, "--window-size=1280,900", "about:blank",
  ],
  { stdio: "ignore" },
);

let target = null;
for (let i = 0; i < 60 && !target; i++) {
  await sleep(200);
  try {
    const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
    const list = await res.json();
    target = list.find((t) => t.type === "page" || t.type === "tab");
  } catch {}
}
if (!target) {
  console.error("smoke-pwa: Chrome did not expose a page target.");
  chrome.kill();
  process.exit(1);
}

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let nextId = 1;
const pending = new Map();
/** When true, every network fetch the service worker makes fails (real offline). */
let swOffline = false;
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.method === "Fetch.requestPaused" && msg.sessionId) {
    const params = swOffline
      ? { requestId: msg.params.requestId, errorReason: "InternetDisconnected" }
      : { requestId: msg.params.requestId };
    send(swOffline ? "Fetch.failRequest" : "Fetch.continueRequest", params, msg.sessionId);
    return;
  }
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
};
const send = (method, params = {}, sessionId) =>
  new Promise((resolve) => {
    const id = nextId++;
    pending.set(id, resolve);
    ws.send(JSON.stringify(sessionId ? { id, method, params, sessionId } : { id, method, params }));
  });
const evaluate = async (expression) => {
  const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails));
  return r.result?.result?.value;
};
const waitFor = async (selector, tries = 30) => {
  for (let i = 0; i < tries; i++) {
    const n = await evaluate(`document.querySelectorAll(${JSON.stringify(selector)}).length`);
    if (n > 0) return n;
    await sleep(350);
  }
  return 0;
};
/** Wait until React has attached to the DOM (clicks do nothing before hydration). */
const waitForHydration = async (tries = 50) => {
  for (let i = 0; i < tries; i++) {
    const ready = await evaluate(
      `(() => { const el = document.querySelector(".nav-toggle"); return Boolean(el && Object.keys(el).some((k) => k.startsWith("__reactFiber") || k.startsWith("__reactProps"))); })()`,
    );
    if (ready) return true;
    await sleep(150);
  }
  return false;
};
const navigate = async (path, settle = 2600) => {
  await send("Page.navigate", { url: BASE + path });
  await sleep(settle);
};

async function mobileMode() {
  await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  await send("Emulation.setUserAgentOverride", { userAgent: UA_MOBILE, platform: "Linux armv81" });
}
async function desktopMode() {
  await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await send("Emulation.setTouchEmulationEnabled", { enabled: false });
  await send("Emulation.setUserAgentOverride", { userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36", platform: "Win32" });
}

try {
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Network.enable");
  await httpChecks();

  // ── Installability + service worker (desktop, secure localhost) ──
  await desktopMode();
  await navigate("/", 3000);
  const sw = await evaluate(`(async () => {
    if (!("serviceWorker" in navigator)) return { supported: false };
    try {
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 15000)),
      ]);
      for (let i = 0; i < 60 && reg.active && reg.active.state !== "activated"; i++) {
        await new Promise((r) => setTimeout(r, 150));
      }
      return { supported: true, scope: reg.scope, active: reg.active?.state ?? null, controller: Boolean(navigator.serviceWorker.controller) };
    } catch (e) { return { supported: true, error: String(e) }; }
  })()`);
  check("service worker activated on /", sw.active === "activated" && String(sw.scope).endsWith("/"), JSON.stringify(sw));
  await navigate("/", 2800);
  check("service worker controls the page after reload", await evaluate(`Boolean(navigator.serviceWorker.controller)`));

  // Server redirects must survive the worker: /garage (signed out) redirects to
  // /login on any UA, proving the worker follows the redirect and hands it back
  // so the URL updates (on phones the same path carries / → /marketplace).
  await navigate("/garage", 2800);
  const swRedirect = await evaluate(`({ path: location.pathname, search: location.search })`);
  check(
    "service worker: server redirect is followed and the URL updates (/garage → /login)",
    swRedirect.path === "/login" && swRedirect.search.includes("next="),
    JSON.stringify(swRedirect),
  );

  const manifestInfo = await send("Page.getAppManifest");
  const mErrors = manifestInfo.result?.errors ?? [];
  check("Page.getAppManifest: no manifest errors", mErrors.length === 0, JSON.stringify(mErrors).slice(0, 160));
  const installability = await send("Page.getInstallabilityErrors");
  const installErrors = installability.result?.installabilityErrors ?? [];
  check("Chrome reports the app as installable (no installability errors)", installErrors.length === 0, JSON.stringify(installErrors).slice(0, 220));

  // ── Offline routing through the service worker ──
  // CDP page network emulation does not cover the service worker's own network
  // context. Attach to the /sw.js worker target and intercept its fetches so
  // we can fail them (simulating real offline for the worker).
  const swSessions = [];
  const swTargets = (await send("Target.getTargets")).result?.targetInfos ?? [];
  for (const t of swTargets.filter((x) => x.type === "service_worker" && String(x.url).includes("/sw.js"))) {
    const attached = await send("Target.attachToTarget", { targetId: t.targetId, flatten: true });
    const sid = attached.result?.sessionId;
    if (sid) {
      swSessions.push(sid);
      await send("Fetch.enable", { patterns: [{ urlPattern: "*" }] }, sid);
    }
  }
  check("service worker target reachable for offline emulation", swSessions.length > 0, `${swSessions.length} session(s)`);

  const setOffline = async (offline) => {
    swOffline = offline;
    await send("Network.emulateNetworkConditions", {
      offline,
      latency: 0,
      downloadThroughput: offline ? 0 : -1,
      uploadThroughput: offline ? 0 : -1,
      connectionType: offline ? "none" : "wifi",
    });
  };

  await navigate("/marketplace", 3000);
  await setOffline(true);
  await evaluate(`window.dispatchEvent(new Event("offline")); true`);
  await sleep(600);
  check("offline: status pill shown", await evaluate(`Boolean(document.querySelector(".app-pill--offline"))`));

  await setOffline(true);
  await navigate("/marketplace?mode=buy", 2600);
  const offlineMarket = await evaluate(`({ cards: document.querySelectorAll(".mp-card").length, pill: Boolean(document.querySelector(".app-pill--offline")), onLine: navigator.onLine, controller: Boolean(navigator.serviceWorker.controller) })`);
  check("offline: network is actually offline (page + service worker)", offlineMarket.onLine === false && offlineMarket.controller === true, JSON.stringify(offlineMarket));
  check("offline: cached /marketplace?mode=buy renders from the app cache", offlineMarket.cards > 0, JSON.stringify(offlineMarket));
  check("offline: pill stays visible on cached page", offlineMarket.pill);

  await setOffline(true);
  await navigate("/school", 2600);
  const offlineText = await evaluate(`document.body.innerText.replace(/\\s+/g, " ").slice(0, 400)`);
  check(
    "offline: uncached page shows the self-contained offline screen",
    offlineText.includes("You're Offline") && offlineText.includes("Browse the marketplace"),
    offlineText.slice(0, 120),
  );
  check(
    "offline: offline screen offers Shop / Rent / Parts / Sell shortcuts",
    await evaluate(`document.querySelectorAll(".links a").length === 4`),
  );

  await setOffline(false);
  await evaluate(`window.dispatchEvent(new Event("online")); true`);
  await sleep(600);
  check("online: offline pill clears when back online", await evaluate(`!document.querySelector(".app-pill--offline")`));

  // ── Private pages never enter the page cache; logout purges it ──
  await navigate("/cart", 2200);
  await navigate("/login", 2200);
  const cachedPaths = await evaluate(
    `(async () => { const c = await caches.open("ignite-pages-v5"); return (await c.keys()).map((r) => new URL(r.url).pathname); })()`,
  );
  check(
    "cache: private pages (/cart, /login) are never stored",
    Array.isArray(cachedPaths) && !cachedPaths.includes("/cart") && !cachedPaths.includes("/login"),
    Array.isArray(cachedPaths) ? cachedPaths.join(",") : String(cachedPaths),
  );

  await setOffline(true);
  await navigate("/cart", 2600);
  const offlineCart = await evaluate(`document.body.innerText.replace(/\\s+/g, " ").slice(0, 200)`);
  check(
    "offline: private page shows the offline screen, not a cached page",
    offlineCart.includes("You're Offline"),
    offlineCart.slice(0, 80),
  );

  await setOffline(false);
  const pagesBeforeLogout = await evaluate(
    `(async () => (await (await caches.open("ignite-pages-v5")).keys()).length)()`,
  );
  await evaluate(`fetch("/api/auth/customer/logout", { method: "POST" }).then((r) => r.ok)`);
  await sleep(500);
  const pagesAfterLogout = await evaluate(
    `(async () => (await (await caches.open("ignite-pages-v5")).keys()).length)()`,
  );
  check(
    "logout: POST /api/auth/customer/logout purges cached pages",
    pagesBeforeLogout > 0 && pagesAfterLogout === 0,
    `${pagesBeforeLogout} → ${pagesAfterLogout}`,
  );

  // ── Phone emulation (390×844) ──
  await mobileMode();
  await navigate("/marketplace", 3000);
  await waitFor(".mp-card");
  let sheetAuto = false;
  for (let i = 0; i < 14; i++) {
    await sleep(450);
    if (await evaluate(`Boolean(document.querySelector(".install-sheet"))`)) { sheetAuto = true; break; }
  }
  const sheetText = sheetAuto
    ? await evaluate(`document.querySelector(".install-sheet")?.innerText.replace(/\\s+/g, " ").slice(0, 160)`)
    : "";
  check("install sheet auto-opens once on the first phone visit", sheetAuto && sheetText.includes("Get the Ignite RV app"), sheetText.slice(0, 90));
  if (sheetAuto) {
    await evaluate(`document.querySelector(".install-sheet__later")?.click(); true`);
    await sleep(400);
    check(
      "install sheet: 'Not now' dismisses and is remembered",
      await evaluate(`Boolean(localStorage.getItem("igniterv:pwa-install-dismissed")) && !document.querySelector(".install-sheet")`),
    );
  }
  await navigate("/marketplace", 4300);
  check("install sheet: does not re-open on later page loads", !(await evaluate(`Boolean(document.querySelector(".install-sheet"))`)));

  const pages = [
    ["/marketplace", "Shop"],
    ["/rent", "Rent"],
    ["/equipment", "Parts"],
    ["/sell", "Sell"],
  ];
  for (const [path, activeTab] of pages) {
    await navigate(path, 2200);
    const m = await evaluate(`(() => {
      const de = document.documentElement;
      const box = (sel) => document.querySelector(sel)?.getBoundingClientRect();
      const toggle = box(".nav-toggle");
      const cart = box(".nav-mobile-actions a[href='/cart']");
      const tabbar = box(".mobile-tabbar");
      const grid = document.querySelector(".mp-grid");
      const searchbar = document.querySelector(".mp-searchbar");
      const heroSearch = document.querySelector(".mp-hero-search");
      const wa = document.querySelector(".whatsapp-float");
      return {
        overflowX: de.scrollWidth > window.innerWidth + 1,
        toggle: toggle ? Math.round(toggle.width) : 0,
        cart: cart ? Math.round(cart.width) : 0,
        tabbarH: tabbar ? Math.round(tabbar.height) : 0,
        tabs: document.querySelectorAll(".mobile-tabbar__item").length,
        active: document.querySelector(".mobile-tabbar__item.is-active span")?.textContent ?? null,
        whatsappHidden: !wa || getComputedStyle(wa).display === "none",
        ctaGone: !document.querySelector(".mobile-cta-bar"),
        footerH: Math.round(document.querySelector("footer")?.getBoundingClientRect().height || 0),
        gridCols: grid ? getComputedStyle(grid).gridTemplateColumns.split(" ").filter(Boolean).length : 0,
        searchSticky: searchbar ? getComputedStyle(searchbar).position : null,
        heroSearchHidden: !heroSearch || getComputedStyle(heroSearch).display === "none",
        bodyPadBottom: parseInt(getComputedStyle(document.body).paddingBottom, 10) || 0,
      };
    })()`);
    check(`${path}: no horizontal overflow`, m.overflowX === false);
    check(
      `${path}: bottom tab bar (5 tabs, active=${activeTab ?? "none"})`,
      m.tabbarH >= 60 && m.tabs === 5 && m.active === activeTab,
      `h=${m.tabbarH} tabs=${m.tabs} active=${m.active}`,
    );
    check(`${path}: 44px app-bar targets`, m.toggle >= 44 && m.cart >= 44, `menu=${m.toggle} cart=${m.cart}`);
    check(`${path}: floating web widgets removed`, m.whatsappHidden && m.ctaGone);
    check(`${path}: compact app footer`, m.footerH > 0 && m.footerH <= 420, `${m.footerH}px`);
    check(`${path}: content padded above tab bar`, m.bodyPadBottom >= 62, `${m.bodyPadBottom}px`);
    if (path === "/marketplace") {
      const shelfState = await evaluate(`(() => {
        const vis = (el) => Boolean(el && getComputedStyle(el).display !== "none" && el.getBoundingClientRect().height > 0);
        const rails = [...document.querySelectorAll(".mp-shelf__rail")];
        return {
          shelves: Boolean(document.querySelector(".mp-shelves") && vis(document.querySelector(".mp-shelves"))),
          rails: rails.filter(vis).length,
          scrollable: rails.filter(vis).filter((r) => r.scrollWidth > r.clientWidth + 1).length,
          gridHidden: !vis(document.querySelector(".mp-grid")),
        };
      })()`);
      check(
        "/marketplace: category shelves shown while browsing",
        shelfState.shelves && shelfState.rails >= 2 && shelfState.scrollable >= 1 && shelfState.gridHidden,
        JSON.stringify(shelfState),
      );
      check("/marketplace: search bar sticky", m.searchSticky === "sticky", String(m.searchSticky));
      check("/marketplace: duplicate hero search hidden", m.heroSearchHidden);
      await waitForHydration();
      await evaluate(`(() => {
        const shelf = [...document.querySelectorAll(".mp-shelf")].find(
          (el) => el.getAttribute("aria-label") !== "For rent" && el.querySelector(".mp-shelf__see-all"),
        );
        shelf?.querySelector(".mp-shelf__see-all")?.click();
        return true;
      })()`);
      await sleep(700);
      const afterShelf = await evaluate(`(() => {
        const vis = (el) => Boolean(el && getComputedStyle(el).display !== "none" && el.getBoundingClientRect().height > 0);
        const grid = document.querySelector(".mp-grid");
        return {
          gridVisible: vis(grid),
          cols: grid ? getComputedStyle(grid).gridTemplateColumns.split(" ").filter(Boolean).length : 0,
          shelvesGone: !document.querySelector(".mp-shelves"),
          hasCat: location.search.includes("cat="),
        };
      })()`);
      check(
        "/marketplace: shelf 'See all' → filtered single-column results grid",
        afterShelf.gridVisible && afterShelf.cols === 1 && afterShelf.shelvesGone && afterShelf.hasCat,
        JSON.stringify(afterShelf),
      );
    }
    if (path === "/sell") {
      const chipHidden = await evaluate(`(() => {
        const el = document.querySelector(".side-menu-btn");
        return !el || getComputedStyle(el).display === "none";
      })()`);
      check("/sell: website 'Sections' chip hidden on phones", chipHidden);
    }
  }

  // ── Pushed screens: AppBar back + title, no tab bar ──
  for (const path of ["/login", "/cart"]) {
    await navigate(path, 2200);
    const pushed = await evaluate(`(() => {
      const de = document.documentElement;
      const back = document.querySelector(".appbar-back")?.getBoundingClientRect();
      return {
        overflowX: de.scrollWidth > window.innerWidth + 1,
        tabs: document.querySelectorAll(".mobile-tabbar__item").length,
        tabbar: Boolean(document.querySelector(".mobile-tabbar")),
        back: back ? Math.round(back.width) : 0,
        title: document.querySelector(".appbar-title")?.textContent ?? null,
        shell: de.dataset.shell ?? null,
        padBottom: parseInt(getComputedStyle(document.body).paddingBottom, 10) || 0,
      };
    })()`);
    check(`${path}: pushed screen (no tab bar)`, pushed.tabs === 0 && !pushed.tabbar && pushed.shell === "pushed", JSON.stringify(pushed));
    check(`${path}: AppBar back chevron ≥44px + title`, pushed.back >= 44 && Boolean(pushed.title), JSON.stringify({ back: pushed.back, title: pushed.title }));
    check(`${path}: no dead tab-bar bottom padding`, pushed.padBottom <= 2, `${pushed.padBottom}px`);
    check(`${path}: no horizontal overflow`, pushed.overflowX === false);
  }

  // ── Slide-in drawer + manual install sheet ──
  await navigate("/marketplace", 2500);
  await evaluate(`document.querySelector(".nav-toggle")?.click(); true`);
  await sleep(500);
  const drawer = await evaluate(`(() => {
    const d = document.querySelector(".nav-drawer");
    if (!d) return null;
    const r = d.getBoundingClientRect();
    const install = d.querySelector(".nav-drawer__install")?.getBoundingClientRect();
    return {
      visible: r.width > 200 && r.right <= window.innerWidth + 1,
      links: d.querySelectorAll(".nav-drawer__link").length,
      bodyOverflow: document.body.style.overflow,
      hasContact: Boolean(d.querySelector(".nav-drawer__contact--wa")),
      hasInstall: Boolean(install),
      installBottom: install ? Math.round(install.bottom) : 0,
      innerH: window.innerHeight,
    };
  })()`);
  check("drawer: slide-in panel with 11 grouped links", Boolean(drawer?.visible && drawer.links === 11), JSON.stringify(drawer));
  check("drawer: locks page scroll while open", drawer?.bodyOverflow === "hidden");
  check(
    "drawer: Call/WhatsApp + Install app fit on screen",
    Boolean(drawer?.hasContact && drawer.hasInstall && drawer.installBottom <= drawer.innerH),
    `install bottom=${drawer?.installBottom}/${drawer?.innerH}`,
  );

  await evaluate(`document.querySelector(".nav-drawer__install")?.click(); true`);
  await sleep(600);
  check(
    "install sheet: opens from menu 'Install the app' and unlocks scroll",
    await evaluate(`Boolean(document.querySelector(".install-sheet")) && document.body.style.overflow !== "hidden"`),
  );
  await evaluate(`document.querySelector(".install-sheet__close")?.click(); true`);
  await sleep(300);
  check("install sheet: closes with ✕", !(await evaluate(`Boolean(document.querySelector(".install-sheet"))`)));

  // ── Desktop layout untouched ──
  await desktopMode();
  await navigate("/", 2500);
  const desk = await evaluate(`(() => {
    const vis = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return false;
      const s = getComputedStyle(el);
      return s.display !== "none" && el.getBoundingClientRect().width > 0;
    };
    return { desktopNav: vis(".nav-desktop"), tabbar: vis(".mobile-tabbar"), mobileActions: vis(".nav-mobile-actions"), whatsapp: vis(".whatsapp-float") };
  })()`);
  check(
    "desktop: original nav kept, app shell hidden",
    desk.desktopNav && !desk.tabbar && !desk.mobileActions && desk.whatsapp,
    JSON.stringify(desk),
  );
} catch (err) {
  check("smoke-pwa browser checks completed", false, err?.message ?? String(err));
}

ws.close();
chrome.kill();
await sleep(300);
try {
  rmSync(`${process.cwd()}\\${PROFILE}`, { recursive: true, force: true });
} catch {
  /* profile cleanup is best-effort */
}

console.log(results.join("\n"));
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);

