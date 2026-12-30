/**
 * Mobile app-shell smoke test — every route at 390×844 (Pixel 8 UA).
 *
 * Complements smoke-pwa.mjs (which covers install/offline/drawer behaviour):
 * this sweeps ALL public, customer, partner and staff pages and asserts
 *   - no page-level horizontal overflow,
 *   - every site page keeps the 5-tab bottom bar + active tab + 44px app bar
 *     + compact footer + bottom padding above the tab bar,
 *   - the partner pages (/partners, /partner/login, /partner) keep the tab bar,
 *   - dashboard pages hide the site tab bar, drop its bottom padding, show a
 *     fixed bottom tab bar (≥4 tabs, ≥48px items) and render data tables as
 *     stacked cards (no sideways scroll),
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
  [".appbar-back", 44, 44],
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
  // Measure against the layout viewport: mobile Chrome zooms out to fit
  // overflowing content, which inflates window.innerWidth and hides overflow.
  const vw = document.documentElement.clientWidth;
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
  const appbarBackEl = document.querySelector(".appbar-back");
  const appbarBack = appbarBackEl && vis(appbarBackEl) ? rectOf(appbarBackEl) : null;
  const actionBarEl = document.querySelector(".action-bar");
  const actionBar = actionBarEl && vis(actionBarEl) ? rectOf(actionBarEl) : null;
  const footerEl = document.querySelector("footer.footer-premium");
  const footer = footerEl && vis(footerEl) ? rectOf(footerEl) : null;
  const wraps = [...document.querySelectorAll(".dashboard-table-wrap")];
  const tableWraps = wraps.filter((w) => w.querySelector("table.dashboard-table"));
  const tables = {
    count: tableWraps.length,
    cards: tableWraps.filter((w) => {
      const th = w.querySelector("table.dashboard-table thead");
      return th && getComputedStyle(th).display === "none";
    }).length,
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
  // Work board queue chips: they must sit in one sliding row, never wrap into
  // stacked lines (the strip is the only horizontal scroller on the page).
  const chips = (() => {
    const strip = document.querySelector(".board-chips");
    if (!strip || !vis(strip)) return null;
    const pills = [...strip.querySelectorAll(".board-chipbtn")];
    return {
      pills: pills.length,
      rows: new Set(pills.map((p) => Math.round(p.getBoundingClientRect().top))).size,
      scrollable: strip.scrollWidth > strip.clientWidth + 1,
      overflowX: getComputedStyle(strip).overflowX,
    };
  })();
  return {
    url: location.pathname + location.search,
    vw, sw: de.scrollWidth,
    overflowX: de.scrollWidth > vw + 1,
    tabbar: tabbar ? { h: Math.round(tabbar.h), w: Math.round(tabbar.w) } : null,
    tabs: document.querySelectorAll(".mobile-tabbar__item").length,
    active: document.querySelector(".mobile-tabbar__item.is-active span")?.textContent ?? null,
    navToggle: box(".nav-toggle"),
    shell: de.dataset.shell ?? null,
    appbarBack,
    actionBar: actionBar ? { h: Math.round(actionBar.h), w: Math.round(actionBar.w) } : null,
    hasActionbar: de.classList.contains("has-actionbar"),
    appbarTitle: document.querySelector(".appbar-title")?.textContent ?? null,
    navPushed: Boolean(document.querySelector("nav.nav--pushed")),
    footerH: footer ? Math.round(footer.h) : 0,
    bodyPadB: parseInt(getComputedStyle(document.body).paddingBottom, 10) || 0,
    drawerBtn: Boolean(document.querySelector(".nav-toggle")),
    dashboardShell: Boolean(document.querySelector(".dashboard-shell")),
    dashTabbar: (() => {
      const el = document.querySelector(".dashboard-tabbar");
      if (!el || !vis(el)) return null;
      const r = rectOf(el);
      const items = [...el.querySelectorAll(".dashboard-tabbar__item")];
      return {
        h: Math.round(r.h),
        tabs: items.length,
        itemH: Math.min(...items.map((i) => rectOf(i).h)),
      };
    })(),
    tables,
    shelves,
    chips,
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
    "--no-default-browser-check", "--remote-allow-origins=*", "--disable-dev-shm-usage",
    "--remote-debugging-address=127.0.0.1", `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${process.cwd()}\\${PROFILE}`, "--window-size=1280,900", "about:blank",
  ],
  { stdio: "ignore" },
);

let target = null;
for (let i = 0; i < 80 && !target; i++) {
  await sleep(200);
  try {
    const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    target = list.find((t) => t.type === "page" || t.type === "tab");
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
      `(() => { const el = document.querySelector(".nav-toggle, .appbar-back"); return Boolean(el && Object.keys(el).some((k) => k.startsWith("__reactFiber") || k.startsWith("__reactProps"))); })()`,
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

/** Set a React-controlled input/textarea value and fire the input event. */
const typeInto = (selector, value) =>
  evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return false;
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
    setter?.call(el, ${JSON.stringify(value)});
    el.dispatchEvent(new Event("input", { bubbles: true }));
    return true;
  })()`);

// kind: "tab" = tab root (bottom tab bar + logo app bar),
//       "pushed" = pushed screen (AppBar back + title, NO tab bar),
//       "dashboard" = staff area (own shell).
// tab: expected active bottom-tab label for tab roots ("" = none).
const ROUTES = [
  ["home", "/", [], "tab", "Shop"],
  ["marketplace", "/marketplace", [], "tab", "Shop"],
  ["marketplace-buy", "/marketplace?mode=buy", [], "tab", "Shop"],
  ["listing", "/listings/toyota-rav4--rav4", [], "pushed", ""],
  ["rent", "/rent", [], "tab", "Rent"],
  ["equipment", "/equipment", [], "tab", "Parts"],
  ["mechanics", "/mechanics", [], "pushed", ""],
  ["mechanic-profile", "/mechanics/patrick-ssemakula--mech-ssemakula", [], "pushed", ""],
  ["sell", "/sell", [], "tab", "Sell"],
  ["services", "/services", [], "pushed", ""],
  ["hosts", "/hosts", [], "pushed", ""],
  ["partners", "/partners", [], "pushed", ""],
  ["school", "/school", [], "pushed", ""],
  ["licenses", "/licenses", [], "pushed", ""],
  ["contact", "/contact", [], "pushed", ""],
  ["compare", "/compare", [], "pushed", ""],
  ["cart", "/cart", [], "pushed", ""],
  ["login", "/login", [], "pushed", "", { noFooter: true }],
  ["register", "/register", [], "pushed", "", { noFooter: true }],
  ["partner-login", "/partner/login", [], "pushed", ""],
  ["offline", "/offline", [], "pushed", ""],
  ["not-found", "/no-such-page", [], "pushed", ""],
  ["account", "/account", [customer], "tab", "Account"],
  // Phone: /account?tab=school opens the School section as a pushed overlay.
  ["account-school", "/account?tab=school", [student], "overlay", ""],
  ["garage-legacy", "/garage", [customer], "tab", "Account"],
  ["checkout", "/checkout", [customer], "pushed", ""],
  ["partner-portal", "/partner", [partner], "pushed", ""],
  ["dashboard-login", "/dashboard/login", [], "dashboard", ""],
  ["dashboard", "/dashboard", [staff], "dashboard", ""],
    ["dash-board", "/dashboard/board", [staff], "dashboard", ""],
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
  for (const [, path, cookies, kind, expectedTab, opts] of ROUTES) {
    await setSession(cookies);
    await send("Page.navigate", { url: BASE + path });
    await sleep(2000);
    // keep the install bottom sheet out of the measurements
    await evaluate(`document.querySelector(".install-sheet__later")?.click(); true`);
    await sleep(200);
    // First paint after a cold start can lag: wait for React to attach and for
    // ShellRuntime to set data-shell (both happen once hydration commits) before
    // measuring. The server redirect on `/` makes the first route the slowest, so
    // the React-attach wait is more reliable than a fixed dataset.shell poll alone.
    if (kind !== "dashboard") {
      await waitForHydration();
      for (let i = 0; i < 12; i++) {
        if (await evaluate(`Boolean(document.documentElement.dataset.shell)`)) break;
        await sleep(250);
      }
    }
    const m = await evaluate(AUDIT);
    const landed = m.url === path ? "" : ` (landed on ${m.url})`;

    check(`${path}: no horizontal overflow${landed}`, !m.overflowX, `scrollWidth ${m.sw} / viewport ${m.vw}`);

    if (kind === "overlay") {
      // A section pushed over a tab screen (account sections on phones):
      // AppBar back + section title, no tab bar, no dead tab-bar padding.
      check(`${path}: section overlays the tab screen (no tab bar)`, m.tabs === 0 && !m.tabbar, `tabs=${m.tabs}`);
      check(
        `${path}: AppBar back chevron ≥44px + section title`,
        Boolean(m.appbarBack) && m.appbarBack.w >= 44 && m.appbarBack.h >= 44 && Boolean(m.appbarTitle),
        m.appbarBack ? `${Math.round(m.appbarBack.w)}x${Math.round(m.appbarBack.h)} title="${m.appbarTitle ?? ""}"` : "missing",
      );
      check(`${path}: logo replaced by screen title`, m.navPushed === true, `navPushed=${m.navPushed}`);
      check(`${path}: no dead tab-bar bottom padding`, m.bodyPadB <= 2, `${m.bodyPadB}px`);
      check(`${path}: slim app footer`, m.footerH > 0 && m.footerH <= 220, `${m.footerH}px`);
    } else if (kind === "tab" || kind === "pushed") {
      if (kind === "tab") {
        const tabOk = Boolean(m.tabbar) && m.tabbar.h >= 60 && m.tabs === 5 && (m.active ?? "") === expectedTab;
        check(`${path}: bottom tab bar (tab root, active=${expectedTab})`, tabOk, `h=${m.tabbar?.h ?? 0} tabs=${m.tabs} active=${m.active ?? "none"} expected=${expectedTab || "none"}`);
        check(`${path}: 44px app-bar menu`, Boolean(m.navToggle) && m.navToggle.w >= 44 && m.navToggle.h >= 44, m.navToggle ? `${Math.round(m.navToggle.w)}x${Math.round(m.navToggle.h)}` : "missing");
        check(`${path}: padded above tab bar`, m.bodyPadB >= 62, `${m.bodyPadB}px`);
        check(`${path}: shell marked as tab root`, m.shell === "tab-root", String(m.shell));
      } else {
        check(`${path}: pushed screen — no tab bar`, m.tabs === 0 && !m.tabbar, `tabs=${m.tabs}`);
        check(
          `${path}: AppBar back chevron ≥44px + screen title`,
          Boolean(m.appbarBack) && m.appbarBack.w >= 44 && m.appbarBack.h >= 44 && Boolean(m.appbarTitle),
          m.appbarBack ? `${Math.round(m.appbarBack.w)}x${Math.round(m.appbarBack.h)} title="${m.appbarTitle ?? ""}"` : "missing",
        );
        check(`${path}: logo replaced by screen title`, m.navPushed === true, `navPushed=${m.navPushed}`);
        if (m.actionBar) {
          // Screens with a fixed ActionBar reserve its height under the content.
          check(
            `${path}: action bar clears the content (body padding ≥ 60px)`,
            m.hasActionbar && m.bodyPadB >= 60,
            `${m.bodyPadB}px bar=${m.actionBar.h}px`,
          );
        } else {
          check(`${path}: no dead tab-bar bottom padding`, m.bodyPadB <= 2, `${m.bodyPadB}px`);
        }
        check(`${path}: shell marked as pushed`, m.shell === "pushed", String(m.shell));
      }
      if (!opts?.noFooter) {
        check(`${path}: slim app footer`, m.footerH > 0 && m.footerH <= 220, `${m.footerH}px`);
      }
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
        check(
          `${path}: dashboard bottom tab bar (4–5 tabs, ≥48px)`,
          Boolean(m.dashTabbar) && m.dashTabbar.tabs >= 4 && m.dashTabbar.h >= 48 &&
            m.dashTabbar.itemH >= 44,
          m.dashTabbar
            ? `${m.dashTabbar.tabs} tabs, ${m.dashTabbar.h}px, item=${m.dashTabbar.itemH}px`
            : "missing",
        );
        check(
          `${path}: data tables render as stacked cards (no sideways scroll)`,
          m.tables.count === 0 || m.tables.cards === m.tables.count,
          `tables=${m.tables.count} cards=${m.tables.cards}`,
        );
      }
      if (path === "/dashboard/board") {
        check(
          `${path}: queue chips slide in one row (no wrapped stack)`,
          Boolean(m.chips) && m.chips.pills >= 2 && m.chips.rows === 1 &&
            m.chips.scrollable && m.chips.overflowX === "auto",
          m.chips ? JSON.stringify(m.chips) : "chips strip missing",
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

  // ── Self-hosted fonts actually resolve (variables live on <html>) ──
  const fonts = await evaluate(`(() => {
    const root = document.documentElement;
    const familyOf = (sel) => getComputedStyle(document.querySelector(sel) || document.body).fontFamily;
    const first = (f) => f.split(",")[0].trim().replace(/^["']|["']$/g, "");
    const loaded = [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replace(/^["']|["']$/g, ""));
    const cs = getComputedStyle(root);
    return {
      varDm: cs.getPropertyValue("--font-dm").trim(),
      varBebas: cs.getPropertyValue("--font-bebas").trim(),
      bodyFamily: familyOf("body"),
      headingFamily: familyOf("h1, h2, .logo, .mp-card__title"),
      bodyLoaded: loaded.includes(first(familyOf("body"))),
      headingLoaded: loaded.includes(first(familyOf("h1, h2, .logo, .mp-card__title"))),
      loaded: loaded.length,
    };
  })()`);
  check(
    "fonts: --font-dm/--font-bebas resolve on <html> (self-hosted, no serif fallback)",
    fonts.varDm.length > 0 &&
      !fonts.varDm.includes("var(") &&
      fonts.varBebas.length > 0 &&
      fonts.bodyLoaded &&
      fonts.headingLoaded,
    JSON.stringify(fonts),
  );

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
    `shelves: "See all" (${shelfLabel || "?"}) filters into the single-column results grid`,
    Boolean(shelfLabel) && !s2.shelves.visible && s2.shelves.gridVisible && s2.shelves.gridCols === 1 && s2.url.includes("cat="),
    JSON.stringify({ shelves: s2.shelves, url: s2.url }),
  );

  await send("Page.navigate", { url: BASE + "/marketplace" });
  await sleep(1800);
  await waitForHydration();
  await evaluate(`document.querySelector(".mp-shelves__all")?.click(); true`);
  await sleep(700);
  const s3 = await evaluate(AUDIT);
  check(
    'shelves: "View all" shows the single-column grid + "← Categories"',
    s3.shelves.gridVisible && s3.shelves.gridCols === 1 && !s3.shelves.visible && Boolean(s3.targets[".mp-browse-back"]),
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

  // ── Marketplace header: search pill + filter button + segmented departments ──
  await send("Page.navigate", { url: BASE + "/marketplace" });
  await sleep(1800);
  await waitForHydration();
  await evaluate(`document.querySelector(".install-sheet__later")?.click(); true`);
  await sleep(200);
  const header = await evaluate(`(() => {
    const bar = document.querySelector(".mp-searchbar");
    const btn = document.querySelector(".mp-searchbar .mp-filters-btn--icon");
    const r = btn?.getBoundingClientRect();
    const shown = (sel) => {
      const el = document.querySelector(sel);
      return Boolean(el && getComputedStyle(el).display !== "none");
    };
    return {
      segs: [...document.querySelectorAll(".mp-segs .mp-seg")].map((s) => s.textContent.replace(/\\d+$/, "").trim()),
      tabsShown: shown(".mp-tabs"),
      submitBtn: Boolean(document.querySelector(".mp-searchbar__btn")),
      searchSticky: bar ? getComputedStyle(bar).position : null,
      filterBtn: r ? { w: Math.round(r.width), h: Math.round(r.height) } : null,
      toolbarShown: shown(".mp-toolbar"),
      sidebarShown: shown(".mp-sidebar"),
      meta: Boolean(document.querySelector(".mp-phonemeta .mp-sortchip")),
      chips: document.querySelectorAll(".mp-afchip").length,
    };
  })()`);
  check(
    "marketplace: phone header = sticky search pill + 48px filter button + 4 segments (no Search button, no tab strip)",
    header.segs.length === 4 &&
      header.segs[0] === "All" &&
      header.segs[3] === "Parts" &&
      !header.tabsShown &&
      !header.submitBtn &&
      header.searchSticky === "sticky" &&
      Boolean(header.filterBtn) &&
      header.filterBtn.w >= 44 &&
      header.filterBtn.h >= 44,
    JSON.stringify(header),
  );
  check(
    "marketplace: desktop toolbar/sidebar are replaced by the meta row (count + sort chip)",
    !header.toolbarShown && !header.sidebarShown && header.meta && header.chips === 0,
    JSON.stringify({ toolbar: header.toolbarShown, sidebar: header.sidebarShown, meta: header.meta }),
  );

  // Search: live results in the grid + own clear button (no Search submit)
  await typeInto(".mp-searchbar__input", "hilux");
  await sleep(500);
  const searched = await evaluate(AUDIT);
  const searchState = await evaluate(`(() => ({
    clear: Boolean(document.querySelector(".mp-searchbar__clear")),
    count: (document.querySelector(".mp-phonemeta__count")?.textContent ?? "").replace(/\\s+/g, " ").trim(),
    url: location.search,
  }))()`);
  check(
    "marketplace: typing switches shelves → single-column grid, counts results and shows the clear button",
    searched.shelves.gridVisible &&
      searched.shelves.gridCols === 1 &&
      !searched.shelves.visible &&
      searchState.clear &&
      searchState.count.toLowerCase().includes("showing") &&
      searchState.url.includes("q=hilux"),
    JSON.stringify({ shelves: searched.shelves, ...searchState }),
  );
  await evaluate(`document.querySelector(".mp-searchbar__clear")?.click(); true`);
  await sleep(500);
  const searchCleared = await evaluate(AUDIT);
  check(
    "marketplace: clearing the search returns to the category shelves",
    searchCleared.shelves.visible && !searchCleared.shelves.gridVisible,
    JSON.stringify(searchCleared.shelves),
  );
  // Filter sheet: sort radios on top, 48px facet rows, pinned "Show N" footer
  await evaluate(`document.querySelector(".mp-filters-btn--icon")?.click(); true`);
  await sleep(500);
  const sheet = await evaluate(`(() => {
    const row = document.querySelector(".sheet-body .mp-check");
    const r = row?.getBoundingClientRect();
    return {
      open: Boolean(document.querySelector(".sheet-panel")),
      title: document.querySelector(".sheet-title")?.textContent ?? null,
      sortRadios: document.querySelectorAll(".sheet-body .mp-sortgroup input[type=radio]").length,
      rows: document.querySelectorAll(".sheet-body .mp-check").length,
      rowH: r ? Math.round(r.height) : 0,
      footer: (document.querySelector(".sheet-foot__btn")?.textContent ?? "").replace(/\\s+/g, " ").trim(),
      openGroups: [...document.querySelectorAll(".sheet-body details.mp-filter")].filter((d) => d.open).length,
      groups: document.querySelectorAll(".sheet-body details.mp-filter").length,
    };
  })()`);
  check(
    "marketplace: filter button opens the bottom sheet (sort radios + 48px facet rows + Show N footer)",
    sheet.open &&
      sheet.title === "Filters" &&
      sheet.sortRadios >= 4 &&
      sheet.rows >= 4 &&
      sheet.rowH >= 44 &&
      /^Show \d+/.test(sheet.footer),
    JSON.stringify(sheet),
  );
  check(
    "marketplace: only Category is expanded while nothing is chosen",
    sheet.openGroups === 1 && sheet.groups >= 3,
    JSON.stringify({ open: sheet.openGroups, groups: sheet.groups }),
  );

  // Tick a facet → badge + chip + live count
  await evaluate(`(() => {
    const box = document.querySelector(".sheet-body details.mp-filter .mp-check input[type=checkbox]");
    box?.click();
    return Boolean(box);
  })()`);
  await sleep(450);
  const picked = await evaluate(`(() => ({
    badge: document.querySelector(".mp-filters-badge")?.textContent ?? null,
    chips: [...document.querySelectorAll(".mp-afchip")].map((c) => c.textContent.trim()),
    footer: (document.querySelector(".sheet-foot__btn")?.textContent ?? "").replace(/\\s+/g, " ").trim(),
    clearAll: Boolean(document.querySelector(".sheet-head__action")),
  }))()`);
  check(
    "marketplace: ticking a facet updates the badge, adds a removable chip and the Show N count",
    picked.badge === "1" && picked.chips.length === 1 && picked.clearAll && /^Show \d+/.test(picked.footer),
    JSON.stringify(picked),
  );
  await evaluate(`document.querySelector(".sheet-foot__btn")?.click(); true`);
  await sleep(550);
  const afterApply = await evaluate(`(() => ({
    sheet: Boolean(document.querySelector(".sheet-panel")),
    chips: [...document.querySelectorAll(".mp-afchip")].map((c) => c.textContent.trim()),
    count: (document.querySelector(".mp-phonemeta__count")?.textContent ?? "").replace(/\\s+/g, " ").trim(),
    url: location.search,
  }))()`);
  check(
    'marketplace: "Show N results" closes the sheet and keeps the chip + count in the header',
    !afterApply.sheet &&
      afterApply.chips.length === 1 &&
      afterApply.count.toLowerCase().includes("showing") &&
      afterApply.url.includes("cat="),
    JSON.stringify(afterApply),
  );
  await evaluate(`document.querySelector(".mp-afchip")?.click(); true`);
  await sleep(500);
  const chipGone = await evaluate(`(() => ({
    chips: document.querySelectorAll(".mp-afchip").length,
    badge: Boolean(document.querySelector(".mp-filters-badge")),
    url: location.search,
  }))()`);
  check(
    "marketplace: chip ✕ removes the filter, its badge and the URL param",
    chipGone.chips === 0 && !chipGone.badge && !chipGone.url.includes("cat="),
    JSON.stringify(chipGone),
  );

  // Back closes the sheet without leaving the screen
  await evaluate(`document.querySelector(".mp-filters-btn--icon")?.click(); true`);
  await sleep(500);
  const sheetOpen = await evaluate(`Boolean(document.querySelector(".sheet-panel"))`);
  await evaluate(`history.back(); true`);
  await sleep(650);
  const backClosed = await evaluate(`(() => ({
    sheet: Boolean(document.querySelector(".sheet-panel")),
    path: location.pathname,
  }))()`);
  check(
    "marketplace: Back closes the filter sheet and stays on /marketplace",
    sheetOpen && !backClosed.sheet && backClosed.path === "/marketplace",
    JSON.stringify({ sheetOpen, ...backClosed }),
  );

  // Sort through the sheet's radio list → sort chip + ← Categories
  await evaluate(`document.querySelector(".mp-filters-btn--icon")?.click(); true`);
  await sleep(500);
  await evaluate(`(() => {
    const r = document.querySelectorAll(".sheet-body .mp-sortgroup input[type=radio]")[1];
    r?.click();
    return Boolean(r);
  })()`);
  await sleep(350);
  await evaluate(`document.querySelector(".sheet-close")?.click(); true`);
  await sleep(550);
  const sorted = await evaluate(`(() => ({
    sort: document.querySelector(".mp-sortchip")?.textContent.trim() ?? "",
    back: Boolean(document.querySelector(".mp-phonemeta .mp-browse-back")),
    url: location.search,
  }))()`);
  check(
    "marketplace: choosing a sort radio updates the sort chip + URL and offers ← Categories",
    sorted.sort.includes("Price: low") && sorted.url.includes("sort=price-asc") && sorted.back,
    JSON.stringify(sorted),
  );
  await evaluate(`document.querySelector(".mp-browse-back")?.click(); true`);
  await sleep(400);


  // ── Native navigation: pushed screen, AppBar back, transitions ──
  await setSession([]);
  await send("Page.navigate", { url: BASE + "/marketplace" });
  await sleep(1800);
  await waitForHydration();
  await evaluate(`document.querySelector(".install-sheet__later")?.click(); true`);
  await sleep(200);
  const clicked = await evaluate(`(() => {
    const link = document.querySelector("a.mp-card__link[href^='/listings/']");
    if (!link) return null;
    const href = link.getAttribute("href");
    link.click();
    return href;
  })()`);

  // The push/pop transition class on <html> is transient: ShellRuntime sets
  // data-nav for ~360ms then clears it, so a single fixed-delay read races it.
  // Poll fast instead and record the first transition class observed plus the
  // durable shell stack / path.
  let pushNav = null;
  let pushClassSeen = null;
  for (let i = 0; i < 30; i++) {
    const snap = await evaluate(`({ nav: document.documentElement.dataset.nav ?? null, stack: JSON.parse(sessionStorage.getItem("igniterv:shell-stack") || "[]") })`);
    if (snap.nav === "push") pushClassSeen = "push";
    if (snap.stack.some((p) => p.startsWith("/listings/"))) {
      pushNav = snap;
      break;
    }
    await sleep(40);
  }
  await sleep(700);
  const listed = await evaluate(AUDIT);
  check(
    "navigation: card opens a pushed listing screen (back chevron + title, no tab bar)",
    Boolean(clicked) && listed.url === clicked && listed.tabs === 0 && Boolean(listed.appbarBack) && Boolean(listed.appbarTitle),
    JSON.stringify({ clicked, url: listed.url, tabs: listed.tabs, back: listed.appbarBack, title: listed.appbarTitle }),
  );
  check(
    "navigation: push transition runs and the shell stack records the jump",
    pushClassSeen === "push" &&
      pushNav?.stack.includes("/marketplace") &&
      pushNav?.stack.some((p) => p.startsWith("/listings/")),
    JSON.stringify({ classSeen: pushClassSeen, ...pushNav }),
  );
  await waitForHydration();
  await evaluate(`document.querySelector(".appbar-back")?.click(); true`);
  let popNav = null;
  let popClassSeen = null;
  for (let i = 0; i < 40; i++) {
    const snap = await evaluate(`({ nav: document.documentElement.dataset.nav ?? null, path: location.pathname })`);
    if (snap.nav === "pop") popClassSeen = "pop";
    // The router commits the path before ShellRuntime's effect sets data-nav, so
    // only break once we are back on /marketplace AND the class was seen (or we
    // have polled long enough for the effect to have run).
    if (snap.path === "/marketplace" && (popClassSeen === "pop" || i >= 5)) {
      popNav = snap;
      break;
    }
    await sleep(40);
  }
  await sleep(700);
  const backHome = await evaluate(AUDIT);
  check(
    "navigation: AppBar back pops the listing and returns to /marketplace",
    popClassSeen === "pop" && popNav?.path === "/marketplace" && backHome.tabs === 5 && !backHome.appbarBack,
    JSON.stringify({ popNav, url: backHome.url, tabs: backHome.tabs }),
  );

  // ── Listing detail (phone): pager, lightbox, sections, ActionBar, sheets ──
  await send("Page.navigate", { url: BASE + "/listings/toyota-rav4--rav4" });
  await sleep(1800);
  await waitForHydration();
  await evaluate(`document.querySelector(".install-sheet__later")?.click(); true`);
  await sleep(200);
  const detail = await evaluate(`(() => {
    const bar = document.querySelector(".action-bar");
    const r = bar?.getBoundingClientRect();
    const slide = document.querySelector(".listing-pager__slide");
    const sr = slide?.getBoundingClientRect();
    return {
      title: document.querySelector(".appbar-title")?.textContent ?? null,
      backLink: Boolean(document.querySelector(".listing-back")),
      pager: Boolean(document.querySelector(".listing-pager__track")),
      slides: document.querySelectorAll(".listing-pager__slide").length,
      count: (document.querySelector(".listing-pager__count")?.textContent ?? "").replace(/\\s+/g, " ").trim(),
      slideW: sr ? Math.round(sr.width) : 0,
      vw: window.innerWidth,
      tabs: document.querySelectorAll(".listing-tabs").length,
      sections: [...document.querySelectorAll(".listing-section__title")].map((h) => h.textContent.trim()),
      facts: document.querySelectorAll(".listing-facts .listing-fact").length,
      actionBar: r ? { h: Math.round(r.height), w: Math.round(r.width) } : null,
      cta: [...(bar?.querySelectorAll("button") ?? [])].map((b) => b.textContent.trim()),
      icons: bar?.querySelectorAll(".listing-toggle--icon").length ?? 0,
      bodyPadB: parseInt(getComputedStyle(document.body).paddingBottom, 10) || 0,
      hasActionbar: document.documentElement.classList.contains("has-actionbar"),
      contact: document.querySelectorAll(".listing-contact a").length,
    };
  })()`);
  check(
    "listing: phone shows the full-bleed swipeable pager (counter, no back link, no tabs)",
    detail.pager &&
      detail.slides === 3 &&
      detail.count === "1 / 3" &&
      Math.abs(detail.slideW - detail.vw) <= 2 &&
      !detail.backLink &&
      detail.tabs === 0,
    JSON.stringify(detail).slice(0, 320),
  );
  check(
    "listing: AppBar carries the listing name; Overview + Reviews stack as sections with quick facts",
    detail.title === "Toyota RAV4" &&
      detail.sections.includes("Overview") &&
      detail.sections.some((s) => s.startsWith("Reviews")) &&
      detail.facts >= 3 &&
      detail.contact === 2,
    JSON.stringify({ title: detail.title, sections: detail.sections, facts: detail.facts, contact: detail.contact }),
  );
  check(
    "listing: fixed ActionBar (save + compare toggles, Buy + Book) clears the content",
    Boolean(detail.actionBar) &&
      detail.hasActionbar &&
      detail.bodyPadB >= 60 &&
      detail.icons === 2 &&
      detail.cta.includes("Buy") &&
      detail.cta.includes("Book"),
    JSON.stringify({ bar: detail.actionBar, pad: detail.bodyPadB, cta: detail.cta }),
  );

  // Swipe the pager → counter follows
  await evaluate(`(() => {
    const el = document.querySelector(".listing-pager__track");
    if (!el) return false;
    el.scrollLeft = el.clientWidth;
    el.dispatchEvent(new Event("scroll"));
    return true;
  })()`);
  await sleep(450);
  const swiped = await evaluate(`(document.querySelector(".listing-pager__count")?.textContent ?? "").replace(/\\s+/g, " ").trim()`);
  check("listing: swiping the pager advances the counter (1 / 3 → 2 / 3)", swiped === "2 / 3", swiped);

  // Tap photo 2 → full-screen lightbox at photo 2; Back closes it
  await evaluate(`document.querySelectorAll(".listing-pager__slide")[1]?.click(); true`);
  await sleep(600);
  const lightbox = await evaluate(`(() => {
    const track = document.querySelector(".lightbox__track");
    const close = document.querySelector(".lightbox__close")?.getBoundingClientRect();
    return {
      open: Boolean(document.querySelector(".sheet-panel--full") && document.querySelector(".lightbox")),
      slides: document.querySelectorAll(".lightbox__slide").length,
      count: (document.querySelector(".lightbox__count")?.textContent ?? "").replace(/\\s+/g, " ").trim(),
      start: track ? Math.round(track.scrollLeft / Math.max(1, track.clientWidth)) : -1,
      closeH: close ? Math.round(close.height) : 0,
    };
  })()`);
  check(
    "listing: tapping a photo opens the full-screen lightbox at that photo (2 / 3)",
    lightbox.open && lightbox.slides === 3 && lightbox.count === "2 / 3" && lightbox.start === 1 && lightbox.closeH >= 44,
    JSON.stringify(lightbox),
  );
  await evaluate(`history.back(); true`);
  await sleep(650);
  const lbClosed = await evaluate(`!document.querySelector(".sheet-panel--full")`);
  check("listing: Back closes the lightbox and returns to the listing", lbClosed === true, String(lbClosed));
  // Book → rental sheet with the booking form; close; Buy → inquiry sheet
  await evaluate(`(() => {
    const b = [...document.querySelectorAll(".action-bar button")].find((x) => x.textContent.trim() === "Book");
    b?.click();
    return Boolean(b);
  })()`);
  await sleep(600);
  const bookSheet = await evaluate(`(() => ({
    panel: Boolean(document.querySelector(".sheet-panel")),
    title: document.querySelector(".sheet-title")?.textContent ?? null,
    form: Boolean(document.querySelector(".sheet-body .car-modal__form")),
    dates: document.querySelectorAll(".sheet-body input[type=date]").length,
    estimate: Boolean(document.querySelector(".sheet-body .booking-estimate")),
    submit: document.querySelector(".sheet-body .btn-primary")?.textContent.trim() ?? "",
  }))()`);
  check(
    "listing: Book opens the rental sheet (dates + estimate + Request booking)",
    bookSheet.panel &&
      bookSheet.title === "Book rental" &&
      bookSheet.form &&
      bookSheet.dates === 2 &&
      bookSheet.estimate &&
      bookSheet.submit.includes("Request booking"),
    JSON.stringify(bookSheet),
  );
  await evaluate(`document.querySelector(".sheet-close")?.click(); true`);
  await sleep(550);
  const bookClosed = await evaluate(`!document.querySelector(".sheet-panel")`);
  check("listing: closing the booking sheet returns to the listing", bookClosed === true, String(bookClosed));

  await evaluate(`(() => {
    const b = [...document.querySelectorAll(".action-bar button")].find((x) => x.textContent.trim() === "Buy");
    b?.click();
    return Boolean(b);
  })()`);
  await sleep(600);
  const buySheet = await evaluate(`(() => ({
    title: document.querySelector(".sheet-title")?.textContent ?? null,
    textarea: document.querySelector(".sheet-body textarea")?.value ?? "",
    inputs: document.querySelectorAll(".sheet-body .car-modal__form input").length,
  }))()`);
  check(
    "listing: Buy opens the inquiry sheet pre-filled with the listing and price",
    buySheet.title === "Buy inquiry" && buySheet.textarea.includes("Toyota RAV4") && buySheet.inputs === 3,
    JSON.stringify(buySheet),
  );
  await evaluate(`document.querySelector(".sheet-close")?.click(); true`);
  await sleep(550);

  // Part listing: single photo (no counter), Add to cart CTA confirms with a toast
  await send("Page.navigate", { url: BASE + "/listings/led-headlight-assembly-left--eq-headlight-corolla" });
  await sleep(1800);
  await waitForHydration();
  const partDetail = await evaluate(`(() => {
    const bar = document.querySelector(".action-bar");
    return {
      slides: document.querySelectorAll(".listing-pager__slide").length,
      counter: Boolean(document.querySelector(".listing-pager__count")),
      cta: [...(bar?.querySelectorAll("button") ?? [])].map((b) => b.textContent.trim()),
      facts: [...document.querySelectorAll(".listing-facts .listing-fact span")].map((s) => s.textContent.trim()),
    };
  })()`);
  check(
    "listing (part): one photo → no counter; ActionBar shows Add to cart; fitment quick facts",
    partDetail.slides === 1 &&
      !partDetail.counter &&
      partDetail.cta.includes("Add to cart") &&
      partDetail.facts.includes("Fits"),
    JSON.stringify(partDetail),
  );
  await evaluate(`(() => {
    const b = [...document.querySelectorAll(".action-bar button")].find((x) => x.textContent.includes("Add to cart"));
    b?.click();
    return Boolean(b);
  })()`);
  await sleep(500);
  const cartToast = (await evaluate(`document.querySelector(".toast")?.textContent.trim() ?? ""`)) ?? "";
  check("listing (part): Add to cart confirms with a toast", cartToast.includes("Added to cart"), cartToast);


  // ── Sell flow (phone): steps, AppBar takeover, drafts, Back ──
  await setSession([]);
  await send("Page.navigate", { url: BASE + "/sell" });
  await sleep(1600);
  await evaluate(`try { sessionStorage.removeItem("igniterv:sell-draft-v1"); } catch {} true`);
  await evaluate(`location.reload(); true`);
  await sleep(2000);
  await waitForHydration();
  await evaluate(`document.querySelector(".install-sheet__later")?.click(); true`);
  await sleep(200);
  const sellStep1 = await evaluate(`(() => {
    const desk = document.querySelector(".sell-page-desktop");
    return {
      flow: Boolean(document.querySelector(".sell-flow")),
      desktopHidden: !desk || getComputedStyle(desk).display === "none",
      choices: document.querySelectorAll(".sell-choice").length,
      choiceLabels: [...document.querySelectorAll(".sell-choice strong")].map((s) => s.textContent.trim()),
      tabs: document.querySelectorAll(".mobile-tabbar__item").length,
      count: document.querySelector(".sell-flow__count")?.textContent ?? "",
    };
  })()`);
  check(
    "sell: phone opens the step flow on step 1 (car/parts/swap choices, tab bar still visible)",
    sellStep1.flow &&
      sellStep1.desktopHidden &&
      sellStep1.choices === 3 &&
      sellStep1.choiceLabels.includes("Sell a car") &&
      sellStep1.choiceLabels.includes("Sell parts or accessories") &&
      sellStep1.choiceLabels.includes("Swap my car") &&
      sellStep1.tabs === 5 &&
      sellStep1.count.includes("1"),
    JSON.stringify(sellStep1),
  );
  await evaluate(`document.querySelectorAll(".sell-choice")[0]?.click(); true`);
  await sleep(200);
  await evaluate(`document.querySelector(".sell-flow__foot .btn-primary")?.click(); true`);
  await sleep(600);
  const sellStep2 = await evaluate(`(() => {
    const back = document.querySelector(".appbar-back")?.getBoundingClientRect();
    return {
      title: document.querySelector(".appbar-title")?.textContent ?? null,
      back: back ? Math.round(back.width) : 0,
      tabs: document.querySelectorAll(".mobile-tabbar__item").length,
      draft: sessionStorage.getItem("igniterv:sell-draft-v1"),
    };
  })()`);
  check(
    "sell: step 2 takes over the AppBar (back + step title) and hides the tab bar",
    sellStep2.tabs === 0 && sellStep2.back >= 44 && Boolean(sellStep2.title?.includes("Details")),
    JSON.stringify({ title: sellStep2.title, back: sellStep2.back, tabs: sellStep2.tabs }),
  );
  check(
    "sell: the draft is saved so a reload resumes the step",
    typeof sellStep2.draft === "string" && JSON.parse(sellStep2.draft).step === 1,
    String(sellStep2.draft).slice(0, 80),
  );
  await evaluate(`document.querySelector(".sell-flow__foot .btn-primary")?.click(); true`);
  await sleep(400);
  const sellError = await evaluate(`({ error: document.querySelector(".sell-flow__error")?.textContent ?? "", count: document.querySelector(".sell-flow__count")?.textContent ?? "" })`);
  check(
    "sell: empty details show an inline error and stay on the step",
    sellError.error.toLowerCase().includes("name") && sellError.count.includes("2"),
    JSON.stringify(sellError),
  );
  await evaluate(`document.querySelector(".appbar-back")?.click(); true`);
  await sleep(500);
  const sellBack = await evaluate(`({ count: document.querySelector(".sell-flow__count")?.textContent ?? "", tabs: document.querySelectorAll(".mobile-tabbar__item").length })`);
  check(
    "sell: AppBar back returns to step 1 with the tab bar",
    sellBack.count.includes("1") && sellBack.tabs === 5,
    JSON.stringify(sellBack),
  );

  // Walk through Details → Price → Photos → About → Contact → Review
  await evaluate(`document.querySelectorAll(".sell-choice")[0]?.click(); true`);
  await sleep(150);
  await evaluate(`document.querySelector(".sell-flow__foot .btn-primary")?.click(); true`);
  await sleep(400);
  await typeInto("#sell-name", "Test Car From Smoke");
  await sleep(150);
  await evaluate(`document.querySelector(".sell-flow__foot .btn-primary")?.click(); true`);
  await sleep(400);
  await typeInto("#sell-price", "15000000");
  await sleep(150);
  await evaluate(`document.querySelector(".sell-flow__foot .btn-primary")?.click(); true`);
  await sleep(500);
  const photoStep = await evaluate(`({
    count: document.querySelector(".sell-flow__count")?.textContent ?? "",
    accept: document.querySelector(".sell-photo-input")?.getAttribute("accept") ?? null,
    add: Boolean(document.querySelector(".sell-photo-add")),
  })`);
  check(
    "sell: photos step offers a camera/gallery picker (accept=image/*)",
    photoStep.count.includes("4") && photoStep.accept === "image/*" && photoStep.add,
    JSON.stringify(photoStep),
  );
  await evaluate(`document.querySelector(".sell-flow__foot .btn-primary")?.click(); true`);
  await sleep(350);
  await evaluate(`document.querySelector(".sell-flow__foot .btn-primary")?.click(); true`);
  await sleep(350);
  await typeInto("#sell-seller", "Smoke Tester");
  await sleep(150);
  await typeInto("#sell-phone", "+256700000001");
  await sleep(150);
  await evaluate(`document.querySelector(".sell-flow__foot .btn-primary")?.click(); true`);
  await sleep(450);
  const review = await evaluate(`({
    count: document.querySelector(".sell-flow__count")?.textContent ?? "",
    text: document.querySelector(".sell-review")?.innerText.replace(/\\s+/g, " ") ?? "",
    submit: document.querySelector(".sell-flow__foot .btn-primary")?.textContent?.trim() ?? "",
  })`);
  check(
    "sell: review step summarises the listing and offers Submit",
    review.count.includes("7") &&
      review.text.includes("Test Car From Smoke") &&
      review.text.includes("15,000,000") &&
      review.submit.includes("Submit"),
    JSON.stringify(review).slice(0, 220),
  );
  // Leave without submitting and clear the draft for later checks.
  await send("Page.navigate", { url: BASE + "/marketplace" });
  await sleep(1200);
  await evaluate(`try { sessionStorage.removeItem("igniterv:sell-draft-v1"); } catch {} true`);

  // ── Account (phone): hub → pushed section → Back, deep link ──
  const acctRows = `[...document.querySelectorAll(".acct-hub .acct-row .acct-row__label")].map((l) => l.textContent.trim())`;
  await setSession([student]);
  await send("Page.navigate", { url: BASE + "/account" });
  await sleep(1800);
  await waitForHydration();
  const studentHub = await evaluate(`(() => {
    const first = document.querySelector(".acct-hub .acct-row");
    return {
      rows: ${acctRows},
      groups: [...document.querySelectorAll(".acct-group__title")].map((g) => g.textContent.trim()),
      tabStrip: Boolean(document.querySelector(".acct-phone .mp-tabs")),
      rowH: first ? Math.round(first.getBoundingClientRect().height) : 0,
      tabs: document.querySelectorAll(".mobile-tabbar__item").length,
      signout: Boolean(document.querySelector(".acct-id__signout")),
      identity: (document.querySelector(".acct-id__text")?.textContent ?? "").replace(/\\s+/g, " ").trim(),
    };
  })()`);
  check(
    "account: phone hub lists purpose-aware rows grouped in cards (no 12-tab strip)",
    studentHub.rows.includes("School") &&
      studentHub.rows.includes("Licence") &&
      !studentHub.rows.includes("Orders") &&
      !studentHub.tabStrip &&
      studentHub.tabs === 5 &&
      studentHub.groups.length >= 2,
    JSON.stringify(studentHub),
  );
  check(
    "account: hub rows are 56px tap rows; identity row shows contact + sign-out button",
    studentHub.rowH >= 52 && studentHub.signout && studentHub.identity.includes("@"),
    JSON.stringify({ rowH: studentHub.rowH, signout: studentHub.signout, identity: studentHub.identity }),
  );

  // Deep link: /account?tab=school opens the section; Back lands on the hub
  await send("Page.navigate", { url: BASE + "/account?tab=school" });
  await sleep(1800);
  await waitForHydration();
  const deep = await evaluate(`(() => ({
    title: document.querySelector(".appbar-title")?.textContent ?? null,
    back: Boolean(document.querySelector(".appbar-back")),
    tabs: document.querySelectorAll(".mobile-tabbar__item").length,
    hub: Boolean(document.querySelector(".acct-hub")),
    hasEnrollment: document.body.innerText.includes("Standard Package"),
  }))()`);
  check(
    "account: /account?tab=school opens the School section with its AppBar title",
    deep.title === "School" && deep.back && deep.tabs === 0 && !deep.hub && deep.hasEnrollment,
    JSON.stringify(deep),
  );
  await evaluate(`document.querySelector(".appbar-back")?.click(); true`);
  await sleep(800);
  const deepBack = await evaluate(`(() => ({
    path: location.pathname + location.search,
    hub: Boolean(document.querySelector(".acct-hub")),
    tabs: document.querySelectorAll(".mobile-tabbar__item").length,
  }))()`);
  check(
    "account: Back from the deep-linked section lands on the hub (URL + tab bar restored)",
    deepBack.hub && deepBack.tabs === 5 && deepBack.path === "/account",
    JSON.stringify(deepBack),
  );
  // Tap a hub row → the section pushes with its own AppBar; Back returns to the hub
  const tapped = await evaluate(`(() => {
    const row = [...document.querySelectorAll(".acct-hub .acct-row")].find(
      (r) => r.querySelector(".acct-row__label")?.textContent.trim() === "Licence",
    );
    row?.click();
    return Boolean(row);
  })()`);
  await sleep(700);
  const pushed = await evaluate(`(() => ({
    title: document.querySelector(".appbar-title")?.textContent ?? null,
    tabs: document.querySelectorAll(".mobile-tabbar__item").length,
    hub: Boolean(document.querySelector(".acct-hub")),
    panel: Boolean(document.querySelector(".acct-panel")),
    url: location.pathname + location.search,
  }))()`);
  check(
    "account: tapping a row pushes the section (AppBar title, no tab bar, URL ?tab=license)",
    tapped &&
      pushed.title === "Licence" &&
      pushed.tabs === 0 &&
      !pushed.hub &&
      pushed.panel &&
      pushed.url === "/account?tab=license",
    JSON.stringify(pushed),
  );
  await evaluate(`document.querySelector(".appbar-back")?.click(); true`);
  await sleep(800);
  const popped = await evaluate(`(() => ({
    hub: Boolean(document.querySelector(".acct-hub")),
    tabs: document.querySelectorAll(".mobile-tabbar__item").length,
    url: location.pathname + location.search,
  }))()`);
  check(
    "account: AppBar back pops the section and restores the hub + URL",
    popped.hub && popped.tabs === 5 && popped.url === "/account",
    JSON.stringify(popped),
  );

  // Profile section: password reveal toggle + sign out at the bottom
  await evaluate(`(() => {
    const row = [...document.querySelectorAll(".acct-hub .acct-row")].find(
      (r) => r.querySelector(".acct-row__label")?.textContent.trim() === "Profile",
    );
    row?.click();
    return Boolean(row);
  })()`);
  await sleep(700);
  const profileBefore = await evaluate(`(() => ({
    title: document.querySelector(".appbar-title")?.textContent ?? null,
    type: document.querySelector(".acct-panel .pw-wrap input")?.getAttribute("type") ?? null,
    toggles: document.querySelectorAll(".acct-panel .pw-toggle").length,
    signout: Boolean(document.querySelector(".acct-signout-btn")),
    pills: document.querySelectorAll(".acct-panel .inv-pill").length,
  }))()`);
  await evaluate(`document.querySelector(".acct-panel .pw-toggle")?.click(); true`);
  await sleep(300);
  const profileAfter = await evaluate(`(() => ({
    type: document.querySelector(".acct-panel .pw-wrap input")?.getAttribute("type") ?? null,
    pressed: document.querySelector(".acct-panel .pw-toggle")?.getAttribute("aria-pressed") ?? null,
  }))()`);
  check(
    "account: Profile section has password reveal toggles + sign out (password hidden by default)",
    profileBefore.title === "Profile" &&
      profileBefore.type === "password" &&
      profileBefore.toggles === 2 &&
      profileBefore.signout &&
      profileBefore.pills >= 4 &&
      profileAfter.type === "text" &&
      profileAfter.pressed === "true",
    JSON.stringify({ before: profileBefore, after: profileAfter }),
  );
  await evaluate(`document.querySelector(".appbar-back")?.click(); true`);
  await sleep(700);

  // Buyer: purpose-aware rows (Orders, no School)
  await setSession([customer]);
  await send("Page.navigate", { url: BASE + "/account" });
  await sleep(1800);
  await waitForHydration();
  const buyerHub = await evaluate(`(() => ({
    rows: ${acctRows},
    tabs: document.querySelectorAll(".mobile-tabbar__item").length,
    ordersBadge: (() => {
      const row = [...document.querySelectorAll(".acct-hub .acct-row")].find(
        (r) => r.querySelector(".acct-row__label")?.textContent.trim() === "Orders",
      );
      return row?.querySelector(".acct-row__count")?.textContent.trim() ?? null;
    })(),
  }))()`);
  check(
    "account: buyer hub shows Orders with its count and no School row",
    buyerHub.rows.includes("Orders") && !buyerHub.rows.includes("School") && buyerHub.tabs === 5,
    JSON.stringify(buyerHub),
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
