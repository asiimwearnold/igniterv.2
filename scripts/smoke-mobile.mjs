/**
 * Mobile app-shell smoke test — every route at 390×844 (Pixel 8 UA).
 *
 * Complements smoke-pwa.mjs (which covers install/offline/drawer behaviour):
 * this sweeps ALL public, customer, partner and staff pages and asserts
 *   - no page-level horizontal overflow,
 *   - every site page keeps the 5-tab bottom bar + active tab + 44px app bar
 *     + compact footer + bottom padding above the tab bar,
 *   - the partner pages (/partners, /partner/login, /partner) keep the tab bar,
 *   - dashboard pages hide the site tab bar, drop its bottom padding, and
 *     scroll wide tables inside their card instead of clipping columns,
 *   - secondary controls meet the phone touch-target minimums.
 *
 * Usage:
 *   npm run build && npx next start -p 3011 && node scripts/smoke-mobile.mjs
 *   CHROME_PATH=/path/to/chrome node scripts/smoke-mobile.mjs
 * Requires the seeded test accounts (npm run seed:test-accounts).
 */
import { spawn } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

const BASE = (process.env.SMOKE_BASE ?? "http://127.0.0.1:3011").replace(/\/$/, "");
const PORT = Number(process.env.CDP_PORT ?? 9342);
const UA =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const PASSWORD = "IgniteTest2026!";

const results = [];
let failed = 0;
function check(name, ok, detail = "") {
  results.push(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failed += 1;
}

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

/** Sign in through the real API; returns the session cookie as name=value. */
async function loginCookie(path, email) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  if (!res.ok) throw new Error(`login ${path} ${email}: HTTP ${res.status}`);
  const raw = res.headers.getSetCookie?.() ?? [res.headers.get("set-cookie") ?? ""];
  const first = raw.map((c) => c.split(";")[0]).find((c) => c.includes("="));
  if (!first) throw new Error(`login ${path}: no set-cookie`);
  const idx = first.indexOf("=");
  return { name: first.slice(0, idx), value: first.slice(idx + 1) };
}

/** Phone touch-target minimums: [selector, minWidth, minHeight]. */
const TARGETS = [
  [".logo", 0, 36],
  [".side-link", 0, 36],
  [".mp-filter summary", 0, 36],
  [".mp-check", 0, 36],
  [".mp-sidebar__close", 40, 40],
  [".mp-tab", 0, 40],
  [".mp-tool-btn", 36, 36],
  [".mp-filters-btn", 0, 36],
  [".mp-shelves__all", 0, 36],
  [".mp-shelf__see-all", 0, 36],
  [".mp-browse-back", 0, 36],
  [".side-menu-btn", 0, 36],
  [".garage-signout", 0, 36],
  [".footer-social a", 36, 36],
  [".footer-link", 0, 32],
  [".hero-phone", 0, 36],
  [".hero-whatsapp-link", 0, 36],
  [".inv-pill", 0, 36],
  [".inv-filter-toggle", 0, 36],
  [".dashboard-menu-btn", 44, 44],
  [".dashboard-logout", 0, 36],
  [".notif__trigger", 40, 40],
  [".filter-btn", 0, 36],
  [".upload-btn", 0, 36],
  [".status-select", 0, 36],
  [".dashboard-nav a", 0, 40],
  [".dashboard-sidebar-close", 36, 36],
  [".dashboard-site-link", 0, 36],
];

const AUDIT = `(() => {
  const vw = window.innerWidth;
  const de = document.documentElement;
  const vis = (el) => {
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const rectOf = (el) => { const r = el.getBoundingClientRect(); return { w: r.width, h: r.height }; };
  const box = (sel) => {
    const el = document.querySelector(sel);
    return el && vis(el) ? rectOf(el) : null;
  };
  const targets = {};
  for (const [sel] of ${JSON.stringify(TARGETS.map((t) => [t[0]]))}) {
    let minW = Infinity, minH = Infinity, count = 0;
    for (const el of document.querySelectorAll(sel)) {
      if (!vis(el)) continue;
      const r = rectOf(el);
      minW = Math.min(minW, r.w);
      minH = Math.min(minH, r.h);
      count += 1;
    }
    if (count) targets[sel] = { minW: Math.round(minW), minH: Math.round(minH), count };
  }
  const tabbarEl = document.querySelector(".mobile-tabbar");
  const tabbar = tabbarEl && vis(tabbarEl) ? rectOf(tabbarEl) : null;
  const footerEl = document.querySelector("footer.footer-premium");
  const footer = footerEl && vis(footerEl) ? rectOf(footerEl) : null;
  const wraps = [...document.querySelectorAll(".dashboard-table-wrap")];
  const tables = {
    count: wraps.length,
    clipping: wraps.filter((w) => w.scrollWidth > w.clientWidth + 1 && !["auto", "scroll"].includes(getComputedStyle(w).overflowX)).length,
    scrollable: wraps.filter((w) => ["auto", "scroll"].includes(getComputedStyle(w).overflowX)).length,
  };
  const shelvesEl = document.querySelector(".mp-shelves");
  const gridEl = document.querySelector(".mp-grid");
  const rails = [...document.querySelectorAll(".mp-shelf__rail")].filter(vis);
  const shelves = {
    visible: Boolean(shelvesEl && vis(shelvesEl)),
    count: rails.length,
    scrollable: rails.filter((r) => r.scrollWidth > r.clientWidth + 1).length,
    gridVisible: Boolean(gridEl && vis(gridEl)),
    gridCols: gridEl && vis(gridEl) ? getComputedStyle(gridEl).gridTemplateColumns.split(" ").filter(Boolean).length : 0,
  };
  const shown = (sel) => {
    const el = document.querySelector(sel);
    return Boolean(el && vis(el));
  };
  return {
    url: location.pathname + location.search,
    vw, sw: de.scrollWidth,
    overflowX: de.scrollWidth > vw + 1,
    tabbar: tabbar ? { h: Math.round(tabbar.h), w: Math.round(tabbar.w) } : null,
    tabs: document.querySelectorAll(".mobile-tabbar__item").length,
    active: document.querySelector(".mobile-tabbar__item.is-active span")?.textContent ?? null,
    navToggle: box(".nav-toggle"),
    footerH: footer ? Math.round(footer.h) : 0,
    bodyPadB: parseInt(getComputedStyle(document.body).paddingBottom, 10) || 0,
    drawerBtn: Boolean(document.querySelector(".nav-toggle")),
    dashboardShell: Boolean(document.querySelector(".dashboard-shell")),
    tables,
    shelves,
    prose: {
      hero: shown(".inner-page__hero"),
      sub: shown(".inner-page__sub"),
      sideChip: shown(".side-menu-btn"),
      footerGrid: shown(".footer-premium__grid"),
    },
    targets,
  };
})()`;

const CHROME = findChrome();
if (!CHROME) {
  console.log("SKIP smoke-mobile: no Chrome/Edge binary found (set CHROME_PATH).");
  process.exit(0);
}

const PROFILE = `tmp-chrome-mobile-${Date.now()}`;
const chrome = spawn(
  CHROME,
  [
    "--headless=new", "--disable-gpu", "--no-sandbox", "--no-first-run",
    "--no-default-browser-check", `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${process.cwd()}\\${PROFILE}`, "--window-size=1280,900", "about:blank",
  ],
  { stdio: "ignore" },
);

let target = null;
for (let i = 0; i < 80 && !target; i++) {
  await sleep(200);
  try {
    const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    target = list.find((t) => t.type === "page");
  } catch {}
}
if (!target) {
  console.error("smoke-mobile: Chrome did not expose a page target.");
  chrome.kill();
  process.exit(1);
}

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let nextId = 1;
const pending = new Map();
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
};
const send = (method, params = {}) =>
  new Promise((resolve) => { const id = nextId++; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async (expression) => {
  const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 300));
  return r.result?.result?.value;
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

let customer, student, partner, staff;
try {
  customer = await loginCookie("/api/auth/customer/login", "buyer@test.igniterv.co.ug");
  student = await loginCookie("/api/auth/customer/login", "student@test.igniterv.co.ug");
  partner = await loginCookie("/api/partner/login", "mechanic@test.igniterv.co.ug");
  staff = await loginCookie("/api/auth/login", "admin@test.igniterv.co.ug");
} catch (e) {
  console.error(`smoke-mobile: ${e}\n(run: npm run seed:test-accounts)`);
  chrome.kill();
  process.exit(1);
}

await send("Page.enable");
await send("Runtime.enable");
await send("Network.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
await send("Emulation.setUserAgentOverride", { userAgent: UA, platform: "Linux armv81" });

let cookieKey = "";
async function setSession(cookies) {
  // Names alone are not enough: buyer and student share the same cookie name.
  const key = cookies.map((c) => `${c.name}=${c.value}`).join(",");
  if (key === cookieKey) return;
  cookieKey = key;
  await send("Network.clearBrowserCookies");
  for (const c of cookies) {
    await send("Network.setCookie", { name: c.name, value: c.value, url: `${BASE}/`, path: "/", httpOnly: true, sameSite: "Lax" });
  }
}

// kind: "site" = SiteLayout page (bottom tab bar), "dashboard" = staff area.
// tab: expected active bottom-tab label ("" = none highlighted).
const ROUTES = [
  ["home", "/", [], "site", "Shop"],
  ["marketplace", "/marketplace", [], "site", "Shop"],
  ["marketplace-buy", "/marketplace?mode=buy", [], "site", "Shop"],
  ["listing", "/listings/toyota-rav4--rav4", [], "site", "Shop"],
  ["rent", "/rent", [], "site", "Rent"],
  ["equipment", "/equipment", [], "site", "Parts"],
  ["mechanics", "/mechanics", [], "site", ""],
  ["sell", "/sell", [], "site", "Sell"],
  ["services", "/services", [], "site", ""],
  ["hosts", "/hosts", [], "site", ""],
  ["partners", "/partners", [], "site", ""],
  ["school", "/school", [], "site", ""],
  ["licenses", "/licenses", [], "site", ""],
  ["contact", "/contact", [], "site", ""],
  ["compare", "/compare", [], "site", ""],
  ["cart", "/cart", [], "site", ""],
  ["login", "/login", [], "site", "Account"],
  ["register", "/register", [], "site", "Account"],
  ["partner-login", "/partner/login", [], "site", ""],
  ["offline", "/offline", [], "site", ""],
  ["not-found", "/no-such-page", [], "site", ""],
  ["account", "/account", [customer], "site", "Account"],
  ["account-school", "/account?tab=school", [student], "site", "Account"],
  ["garage-legacy", "/garage", [customer], "site", "Account"],
  ["checkout", "/checkout", [customer], "site", ""],
  ["partner-portal", "/partner", [partner], "site", ""],
  ["dashboard-login", "/dashboard/login", [], "dashboard", ""],
  ["dashboard", "/dashboard", [staff], "dashboard", ""],
  ["dash-bookings", "/dashboard/bookings", [staff], "dashboard", ""],
  ["dash-orders", "/dashboard/orders", [staff], "dashboard", ""],
  ["dash-cars", "/dashboard/cars", [staff], "dashboard", ""],
  ["dash-equipment", "/dashboard/equipment", [staff], "dashboard", ""],
  ["dash-mechanics", "/dashboard/mechanics", [staff], "dashboard", ""],
  ["dash-hosts", "/dashboard/hosts", [staff], "dashboard", ""],
  ["dash-providers", "/dashboard/providers", [staff], "dashboard", ""],
  ["dash-sell-requests", "/dashboard/sell-requests", [staff], "dashboard", ""],
  ["dash-licenses", "/dashboard/licenses", [staff], "dashboard", ""],
  ["dash-agents", "/dashboard/agents", [staff], "dashboard", ""],
  ["dash-settings", "/dashboard/settings", [staff], "dashboard", ""],
];

try {
  for (const [, path, cookies, kind, expectedTab] of ROUTES) {
    await setSession(cookies);
    await send("Page.navigate", { url: BASE + path });
    await sleep(2000);
    // keep the install bottom sheet out of the measurements
    await evaluate(`document.querySelector(".install-sheet__later")?.click(); true`);
    await sleep(200);
    const m = await evaluate(AUDIT);
    const landed = m.url === path ? "" : ` (landed on ${m.url})`;

    check(`${path}: no horizontal overflow${landed}`, !m.overflowX, `scrollWidth ${m.sw} / viewport ${m.vw}`);

    if (kind === "site") {
      const tabOk = Boolean(m.tabbar) && m.tabbar.h >= 60 && m.tabs === 5 && (m.active ?? "") === expectedTab;
      check(`${path}: bottom tab bar`, tabOk, `h=${m.tabbar?.h ?? 0} tabs=${m.tabs} active=${m.active ?? "none"} expected=${expectedTab || "none"}`);
      check(`${path}: 44px app-bar menu`, Boolean(m.navToggle) && m.navToggle.w >= 44 && m.navToggle.h >= 44, m.navToggle ? `${Math.round(m.navToggle.w)}x${Math.round(m.navToggle.h)}` : "missing");
      check(`${path}: slim app footer`, m.footerH > 0 && m.footerH <= 220, `${m.footerH}px`);
      check(`${path}: padded above tab bar`, m.bodyPadB >= 62, `${m.bodyPadB}px`);
      check(
        `${path}: no marketing prose (hero blurb, Sections chip, footer grid)`,
        !m.prose.sub && !m.prose.sideChip && !m.prose.footerGrid,
        JSON.stringify(m.prose),
      );
      if (path === "/") {
        check("/: phone home redirects to /marketplace", m.url === "/marketplace", m.url);
      }
      if (["/marketplace", "/rent", "/equipment", "/mechanics"].includes(path)) {
        check(`${path}: no marketing hero (opens on the browser UI)`, !m.prose.hero);
      }
      if (["/marketplace", "/rent", "/equipment"].includes(path)) {
        const shelfOk = m.shelves.visible && m.shelves.count >= 1 && m.shelves.scrollable >= 1 && !m.shelves.gridVisible;
        check(`${path}: category shelves scroll horizontally`, shelfOk, JSON.stringify(m.shelves));
      }
    } else {
      check(`${path}: staff area hides the site tab bar`, m.tabs === 0 && !m.tabbar, `tabs=${m.tabs}`);
      check(`${path}: no dead tab-bar bottom padding`, m.bodyPadB === 0, `${m.bodyPadB}px`);
      if (m.dashboardShell) {
        const menu = m.targets[".dashboard-menu-btn"];
        check(`${path}: 44px dashboard menu`, Boolean(menu) && menu.minW >= 44 && menu.minH >= 44, menu ? `${menu.minW}x${menu.minH}` : "missing");
        check(
          `${path}: tables scroll inside their card (never clipped)`,
          m.tables.clipping === 0 && (m.tables.count === 0 || m.tables.scrollable === m.tables.count),
          `tables=${m.tables.count} scrollable=${m.tables.scrollable} clipped=${m.tables.clipping}`,
        );
      }
    }

    const misses = [];
    for (const [sel, minW, minH] of TARGETS) {
      const t = m.targets[sel];
      if (!t) continue;
      if (t.minW < minW || t.minH < minH) misses.push(`${sel} ${t.minW}x${t.minH} needs ${minW}x${minH}`);
    }
    check(`${path}: touch targets`, misses.length === 0, misses.join("; "));
  }

  // ── Category shelves interaction (phone browse → results grid → shelves) ──
  await setSession([]);
  await send("Page.navigate", { url: BASE + "/marketplace" });
  await sleep(1800);
  await waitForHydration();
  await evaluate(`document.querySelector(".install-sheet__later")?.click(); true`);
  await sleep(200);
  const s1 = await evaluate(AUDIT);
  check(
    "shelves: /marketplace browse shows category rails, grid hidden",
    s1.shelves.visible && s1.shelves.count >= 3 && s1.shelves.scrollable >= 1 && !s1.shelves.gridVisible,
    JSON.stringify(s1.shelves),
  );

  const shelfLabel = await evaluate(`(() => {
    const shelf = [...document.querySelectorAll(".mp-shelf")].find(
      (el) => el.getAttribute("aria-label") !== "For rent" && el.querySelector(".mp-shelf__see-all"),
    );
    if (!shelf) return "";
    const label = shelf.getAttribute("aria-label") ?? "";
    shelf.querySelector(".mp-shelf__see-all")?.click();
    return label;
  })()`);
  await sleep(700);
  const s2 = await evaluate(AUDIT);
  check(
    `shelves: "See all" (${shelfLabel || "?"}) filters into the 2-up results grid`,
    Boolean(shelfLabel) && !s2.shelves.visible && s2.shelves.gridVisible && s2.shelves.gridCols === 2 && s2.url.includes("cat="),
    JSON.stringify({ shelves: s2.shelves, url: s2.url }),
  );

  await send("Page.navigate", { url: BASE + "/marketplace" });
  await sleep(1800);
  await waitForHydration();
  await evaluate(`document.querySelector(".mp-shelves__all")?.click(); true`);
  await sleep(700);
  const s3 = await evaluate(AUDIT);
  check(
    'shelves: "View all" shows the 2-up grid + "← Categories"',
    s3.shelves.gridVisible && s3.shelves.gridCols === 2 && !s3.shelves.visible && Boolean(s3.targets[".mp-browse-back"]),
    JSON.stringify(s3.shelves),
  );
  await evaluate(`document.querySelector(".mp-browse-back")?.click(); true`);
  await sleep(700);
  const s4 = await evaluate(AUDIT);
  check(
    'shelves: "← Categories" returns to the category rails',
    s4.shelves.visible && !s4.shelves.gridVisible,
    JSON.stringify(s4.shelves),
  );

  // ── Account: purpose-aware sections + legacy /garage redirect ──
  const accountTabs = `[...document.querySelectorAll(".mp-tabs .mp-tab")].map((t) => t.textContent.replace(/\\d+$/, "").trim())`;
  await setSession([student]);
  await send("Page.navigate", { url: BASE + "/account" });
  await sleep(1800);
  await waitForHydration();
  const studentView = await evaluate(`(() => ({
    path: location.pathname + location.search,
    tabs: ${accountTabs},
    active: document.querySelector(".mp-tabs .mp-tab.active")?.textContent.replace(/\\d+$/, "").trim() ?? null,
    hasEnrollment: document.body.innerText.includes("Standard Package"),
  }))()`);
  check(
    "account: student lands on School with School + Licence tabs (no Orders)",
    studentView.tabs.includes("School") &&
      studentView.tabs.includes("Licence") &&
      !studentView.tabs.includes("Orders") &&
      studentView.active === "School" &&
      studentView.hasEnrollment,
    JSON.stringify(studentView),
  );

  await setSession([customer]);
  await send("Page.navigate", { url: BASE + "/account" });
  await sleep(1800);
  await waitForHydration();
  const buyerView = await evaluate(`(() => ({
    tabs: ${accountTabs},
    active: document.querySelector(".mp-tabs .mp-tab.active")?.textContent.replace(/\\d+$/, "").trim() ?? null,
  }))()`);
  check(
    "account: buyer lands on Orders (no School tab)",
    buyerView.active === "Orders" && !buyerView.tabs.includes("School"),
    JSON.stringify(buyerView),
  );

  await send("Page.navigate", { url: BASE + "/garage" });
  await sleep(1600);
  const legacyPath = await evaluate(`location.pathname`);
  check("/garage redirects to /account", legacyPath === "/account", String(legacyPath));
} catch (e) {
  check("smoke-mobile run completed", false, String(e));
}

console.log(results.join("\n"));
console.log(`\n${results.length - failed}/${results.length} mobile checks passed`);
ws.close();
chrome.kill();
await sleep(300);
try { rmSync(`${process.cwd()}\\${PROFILE}`, { recursive: true, force: true }); } catch {}
process.exit(failed ? 1 : 0);
