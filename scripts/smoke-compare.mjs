/**
 * Browser smoke test for the compare flow (headless Chrome via CDP):
 * add two cars from /marketplace cards → compare bar appears → "Compare now"
 * is NOT covered by the WhatsApp float → clicking it opens /compare with a
 * two-column table → direct /compare reuses the saved shortlist → removing a
 * column updates the URL/list → no browser errors.
 *
 * Usage:
 *   npm run build && npx next start -p 3011 && node scripts/smoke-compare.mjs
 *   CHROME_PATH=/path/to/chrome node scripts/smoke-compare.mjs
 */
import { spawn } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

const BASE = process.env.SMOKE_BASE ?? "http://127.0.0.1:3011";
const PORT = Number(process.env.CDP_PORT ?? 9333);

const candidates = [
  process.env.CHROME_PATH,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].filter(Boolean);
const CHROME = candidates.find((p) => existsSync(p));

if (!CHROME) {
  console.log("SKIP smoke-compare: no Chrome/Edge binary found (set CHROME_PATH).");
  process.exit(0);
}

const results = [];
let failed = 0;
function check(name, ok, detail = "") {
  results.push(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failed += 1;
}

// Always start from a clean profile: on Windows the previous run's profile
// can stay locked, and stale compare state would make the clicks toggle off.
const PROFILE = `${process.cwd()}\\tmp-chrome-compare-profile`;
try {
  rmSync(PROFILE, { recursive: true, force: true });
} catch {
  /* best-effort */
}

// Warm the first SSR render of /marketplace before Chrome boots, so a cold
// prod server's slow first paint is not charged against the wait budget below.
try {
  await fetch(`${BASE}/marketplace`).catch(() => {});
} catch {
  /* the checks below still report a missing card if this failed */
}

let chromeErrors = "";
const chrome = spawn(
  CHROME,
  [
    "--headless=new", "--disable-gpu", "--no-sandbox",
    "--no-first-run", "--no-default-browser-check",
    "--remote-allow-origins=*", "--disable-dev-shm-usage",
    "--remote-debugging-address=127.0.0.1",
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${PROFILE}`,
    "--window-size=1400,1000", "about:blank",
  ],
  { stdio: ["ignore", "ignore", "pipe"] },
);
chrome.stderr?.on("data", (d) => {
  chromeErrors = (chromeErrors + d.toString()).slice(-4000);
});

let target = null;
for (let i = 0; i < 120 && !target; i++) {
  await sleep(200);
  try {
    const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
    const list = await res.json();
    target = list.find((t) => t.type === "page" || t.type === "tab");
  } catch {}
}
if (!target) {
  console.error("smoke-compare: Chrome did not expose a page target.");
  if (chromeErrors) console.error("Chrome stderr:\n" + chromeErrors);
  chrome.kill();
  process.exit(1);
}

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });

let nextId = 1;
const pending = new Map();
const browserErrors = [];
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); return; }
  if (msg.method === "Runtime.exceptionThrown") {
    const d = msg.params.exceptionDetails;
    browserErrors.push("EXCEPTION: " + (d?.exception?.description ?? d?.text ?? "unknown"));
  }
  if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") {
    browserErrors.push("CONSOLE ERROR: " + msg.params.args.map((a) => a.value ?? a.description ?? "").join(" "));
  }
};

function send(method, params = {}) {
  const id = nextId++;
  return new Promise((resolve) => {
    pending.set(id, resolve);
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const r = await send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (r.result?.exceptionDetails) {
    throw new Error(JSON.stringify(r.result.exceptionDetails));
  }
  return r.result?.result?.value;
}

async function waitFor(selector, tries = 40) {
  for (let i = 0; i < tries; i++) {
    const n = await evaluate(`document.querySelectorAll(${JSON.stringify(selector)}).length`);
    if (n > 0) return n;
    await sleep(400);
  }
  return 0;
}

/** Poll a predicate until true (better than a fixed delay for async clicks). */
async function waitUntil(fn, tries = 25) {
  for (let i = 0; i < tries; i++) {
    if (await fn()) return true;
    await sleep(400);
  }
  return false;
}

/** Wait until React has attached to the marketplace DOM (clicks before hydration are no-ops). */
async function waitForHydration(tries = 50) {
  for (let i = 0; i < tries; i++) {
    const ready = await evaluate(
      `(() => { const el = document.querySelector(".mp-searchbar, .mp-card"); return Boolean(el && Object.keys(el).some((k) => k.startsWith("__reactFiber") || k.startsWith("__reactProps"))); })()`,
    );
    if (ready) return true;
    await sleep(150);
  }
  return false;
}

async function goto(path, settle = 3200) {
  await send("Page.navigate", { url: BASE + path });
  for (let i = 0; i < 20; i++) {
    const ready = await evaluate(`document.readyState`).catch(() => "loading");
    if (ready === "complete") break;
    await sleep(200);
  }
  await sleep(settle);
  await evaluate(`document.documentElement.style.scrollBehavior = "auto"; true`);
}

async function clickSelector(selector, index = 0) {
  const box = await evaluate(`new Promise((res) => {
    const el = document.querySelectorAll(${JSON.stringify(selector)})[${index}];
    if (!el) return res(null);
    el.scrollIntoView({ block: "center", behavior: "instant" });
    requestAnimationFrame(() => {
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const hit = document.elementFromPoint(x, y);
      res({
        x, y,
        label: el.getAttribute("aria-label") || el.textContent.trim().slice(0, 40),
        hitTag: hit?.tagName ?? null,
        hitClass: hit?.className?.toString().slice(0, 60) ?? "",
        hitHref: hit?.closest?.("a")?.getAttribute("href") ?? "",
      });
    });
  })`);
  if (!box) return { ok: false };
  for (const type of ["mousePressed", "mouseReleased"]) {
    await send("Input.dispatchMouseEvent", { type, x: box.x, y: box.y, button: "left", clickCount: 1 });
  }
  await sleep(900);
  return { ok: true, ...box };
}

async function snapshot() {
  return evaluate(`(() => {
    let stored = null;
    try { stored = JSON.parse(localStorage.getItem("igniterv_compare_v1") || "null"); } catch {}
    const bar = document.querySelector(".compare-bar");
    return {
      href: location.pathname + location.search,
      stored: Array.isArray(stored) ? stored.map((s) => s.id) : stored,
      barVisible: Boolean(bar),
      barText: bar ? bar.innerText.replace(/\\s+/g, " ").trim() : "",
      table: Boolean(document.querySelector(".compare-table")),
      cols: Array.from(document.querySelectorAll(".compare-table thead .compare-card__name")).map((e) => e.textContent),
      emptyText: (document.querySelector(".mp-empty")?.innerText || "").replace(/\\s+/g, " ").trim(),
    };
  })()`);
}

try {
  await send("Runtime.enable");
  await send("Page.enable");

  // 1. Add two cars from the /marketplace cards
  await goto("/marketplace");
  await waitFor(".mp-card", 40);
  await waitForHydration();
  await evaluate(`try { localStorage.removeItem("igniterv_compare_v1"); } catch {}`);
  // Visible results grid only — the phone category shelves are also in the DOM
  // (hidden on desktop) and hold duplicate cards for the same listings.
  const sel = '.mp-grid .mp-card .mp-tool-btn[aria-label*="compare" i]';
  const before = await evaluate(
    `({ href: location.href, cards: document.querySelectorAll(".mp-card").length, compareBtns: document.querySelectorAll(${JSON.stringify(sel)}).length })`,
  );
  const hasTwo = await waitUntil(
    async () => (await evaluate(`document.querySelectorAll(${JSON.stringify(sel)}).length`)) >= 2,
    30,
  );
  check(
    "marketplace: grid rendered with at least 2 compare buttons",
    hasTwo,
    JSON.stringify(before),
  );
  if (!hasTwo) {
    check("smoke-compare script completed", false, "not enough compare buttons to continue");
    throw new Error("abort: marketplace grid did not render 2 compare buttons");
  }
  await evaluate(`document.querySelectorAll(${JSON.stringify(sel)})[0].click()`);
  await waitUntil(
    async () => (await evaluate(`JSON.parse(localStorage.getItem("igniterv_compare_v1") || "[]").length`)) === 1,
    20,
  );
  await evaluate(`document.querySelectorAll(${JSON.stringify(sel)})[1].click()`);
  await waitUntil(
    async () => (await evaluate(`JSON.parse(localStorage.getItem("igniterv_compare_v1") || "[]").length`)) === 2,
    20,
  );
  const s1 = await snapshot();
  check(
    "marketplace: 2 items saved to compare list",
    Array.isArray(s1.stored) && s1.stored.length === 2,
    JSON.stringify(s1.stored),
  );
  check(
    "marketplace: compare bar visible with 2/4",
    s1.barVisible && s1.barText.includes("(2/4)"),
    s1.barText,
  );

  // 2. "Compare now" must be clickable (not covered by the WhatsApp float)
  const go = await clickSelector(".compare-bar__go", 0);
  check(
    "compare bar: Compare now receives the click (no overlay)",
    go.ok && go.hitTag === "A" && go.hitHref.startsWith("/compare?ids="),
    `hit ${go.hitTag}.${go.hitClass} → ${go.hitHref}`,
  );
  await sleep(2600);
  const s2 = await snapshot();
  check("/compare: navigates with ids in URL", s2.href.startsWith("/compare?ids="), s2.href);
  check("/compare: comparison table rendered", s2.table, `cols: ${s2.cols.join(" | ")}`);
  check("/compare: both compared items shown", s2.cols.length === 2, s2.cols.join(" | "));

  // 3. Visiting /compare directly reuses the saved compare list
  await goto("/compare", 3500);
  const s3 = await snapshot();
  check(
    "direct /compare: uses saved shortlist",
    s3.table && s3.cols.length === 2,
    s3.cols.join(" | "),
  );

  // 4. Removing a column updates URL + saved list and explains next step
  const rm = await clickSelector(".compare-remove", 0);
  check(
    "compare table: remove button clickable",
    rm.ok && rm.hitTag === "BUTTON",
    `hit ${rm.hitTag}.${rm.hitClass}`,
  );
  await sleep(900);
  const s4 = await snapshot();
  check(
    "remove: saved list shrinks to 1",
    Array.isArray(s4.stored) && s4.stored.length === 1,
    JSON.stringify(s4.stored),
  );
  check("remove: URL keeps only the remaining id", s4.href.startsWith("/compare?ids="), s4.href);
  check(
    "remove: single-item guidance shown",
    !s4.table &&
      s4.emptyText.includes("1 listing selected") &&
      s4.emptyText.includes("Add one more"),
    s4.emptyText.slice(0, 120),
  );

  check("browser: no JS errors", browserErrors.length === 0, browserErrors.join(" || "));
} catch (err) {
  check("smoke-compare script completed", false, err?.message ?? String(err));
} finally {
  try {
    ws.close();
  } catch {}
  chrome.kill();
  try {
    const { rmSync } = await import("node:fs");
    rmSync(`${process.cwd()}\\tmp-chrome-compare-profile`, {
      recursive: true,
      force: true,
    });
  } catch {
    /* profile cleanup is best-effort */
  }
}

console.log(results.join("\n"));
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);


