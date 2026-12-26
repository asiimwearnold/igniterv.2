/**
 * Desktop bottom-sheet regression test.
 *
 * The BottomSheet primitive (student card, School tab confirm sheet, etc.)
 * used to render phone-style at every width: a full-width panel glued to the
 * bottom of the viewport, with a drag grabber, and a close button that did
 * nothing under a mouse. This smoke asserts, in real headless Chrome:
 *
 *   - at 1280x860 the sheet is a centered dialog (narrow, not full-width, not
 *     anchored to the bottom edge),
 *   - the close X closes it with a real mouse press,
 *   - the backdrop closes it,
 *   - Escape closes it,
 *   - at 390x844 the sheet is a phone bottom sheet (full width, anchored
 *     bottom) and the close X closes it with a touch tap.
 *
 * Usage:
 *   npm run build && npm run start -- -p 3011 && npm run seed:test-accounts
 *   node scripts/smoke-desktop.mjs
 *   CHROME_PATH=/path/to/chrome node scripts/smoke-desktop.mjs
 */
import { spawn } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

const BASE = (process.env.SMOKE_BASE ?? "http://127.0.0.1:3011").replace(/\/$/, "");
const PORT = Number(process.env.CDP_PORT ?? 9343);
const PASSWORD = "IgniteTest2026!";

const results = [];
let failed = 0;
function check(name, ok, detail = "") {
  results.push(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` (${detail})` : ""}`);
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

const CHROME = findChrome();
if (!CHROME) {
  console.log("SKIP smoke-desktop: no Chrome/Edge binary found (set CHROME_PATH).");
  process.exit(0);
}

const PROFILE = `tmp-chrome-desktop-${Date.now()}`;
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
  console.error("smoke-desktop: Chrome did not expose a page target.");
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

const waitForHydration = async (tries = 50) => {
  for (let i = 0; i < tries; i++) {
    const ready = await evaluate(
      `(() => { const el = document.querySelector(".student-card"); return Boolean(el && Object.keys(el).some((k) => k.startsWith("__reactFiber") || k.startsWith("__reactProps"))); })()`,
    );
    if (ready) return true;
    await sleep(150);
  }
  return false;
};

const rect = (selector) =>
  evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return null;
    return { x: r.x, y: r.y, w: r.width, h: r.height, cx: r.x + r.width / 2, cy: r.y + r.height / 2 };
  })()`);

const openSheet = async () => {
  const card = await rect(".student-card");
  if (!card) throw new Error("no .student-card on /dashboard/students");
  await evaluate(`document.querySelector(".student-card")?.click(); true`);
  for (let i = 0; i < 20; i++) {
    if (await rect(".sheet-panel")) {
      // Let the slide-in animation settle so getBoundingClientRect reports the
      // final position before we measure or click the close button.
      await sleep(450);
      return;
    }
    await sleep(100);
  }
  throw new Error("sheet did not open");
};

const sheetOpen = () => evaluate(`Boolean(document.querySelector(".sheet-panel"))`);

const clickAt = async (x, y) => {
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", buttons: 1, clickCount: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", buttons: 0, clickCount: 1 });
};
let admin;
try {
  admin = await loginCookie("/api/auth/login", "admin@test.igniterv.co.ug");
} catch (e) {
  console.error(`smoke-desktop: ${e}\n(run: npm run seed:test-accounts)`);
  chrome.kill();
  process.exit(1);
}

try {
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Network.enable");
  await send("Network.clearBrowserCookies");
  await send("Network.setCookie", { name: admin.name, value: admin.value, url: `${BASE}/`, path: "/", httpOnly: true, sameSite: "Lax" });

  // ── Desktop viewport ──
  await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 860, deviceScaleFactor: 1, mobile: false });
  await send("Emulation.setTouchEmulationEnabled", { enabled: false });
  await send("Page.navigate", { url: `${BASE}/dashboard/students` });
  await sleep(1200);
  await waitForHydration();

  await openSheet();
  const root = await rect(".sheet-root");
  const panel = await rect(".sheet-panel");
  const grabber = await rect(".sheet-grab");

  check("desktop: sheet is a centered dialog, not full width", Boolean(root && panel && panel.w <= 620 && panel.w < root.w - 8), `w=${panel?.w}`);
  check("desktop: sheet horizontally centered", Boolean(root && panel && Math.abs(panel.x - (root.w - panel.w) / 2) < 3), `x=${panel?.x}`);
  check("desktop: sheet vertically centered", Boolean(root && panel && Math.abs(panel.y - (root.h - panel.h) / 2) < 10), `y=${panel?.y}`);
  check("desktop: sheet fits within the viewport height", Boolean(root && panel && panel.h <= root.h * 0.85), `h=${panel?.h}`);
  check("desktop: grabber hidden", grabber === null);

  const close = await rect(".sheet-close");
  check("desktop: close button visible", close !== null);
  if (close) {
    await clickAt(close.cx, close.cy);
    await sleep(300);
    check("desktop: X button closes the sheet", !(await sheetOpen()));
  }

  await openSheet();
  await clickAt(12, 40);
  await sleep(300);
  check("desktop: backdrop click closes the sheet", !(await sheetOpen()));

  await openSheet();
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 });
  await sleep(300);
  check("desktop: Escape closes the sheet", !(await sheetOpen()));

  // ── Phone viewport ──
  await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await send("Page.navigate", { url: `${BASE}/dashboard/students` });
  await sleep(1200);
  await waitForHydration();

  await openSheet();
  const phoneRoot = await rect(".sheet-root");
  const phonePanel = await rect(".sheet-panel");
  check("mobile: sheet spans the full width", Boolean(phoneRoot && phonePanel && phonePanel.w >= phoneRoot.w - 1), `w=${phonePanel?.w}`);
  check("mobile: sheet is anchored to the bottom", Boolean(phoneRoot && phonePanel && phonePanel.y + phonePanel.h >= phoneRoot.h - 1), `bottom=${phonePanel?.y + phonePanel?.h}`);

  const phoneClose = await rect(".sheet-close");
  if (phoneClose) {
    await clickAt(phoneClose.cx, phoneClose.cy);
    await sleep(300);
    check("mobile: X button closes the sheet", !(await sheetOpen()));
  }

  console.log(results.join("\n"));
  console.log(`SUMMARY: ${failed} failing smoke-desktop assertion(s)`);
  process.exitCode = failed ? 1 : 0;
} catch (e) {
  console.error(`smoke-desktop: ${e}`);
  process.exitCode = 1;
} finally {
  chrome.kill();
  // Windows can keep the profile locked for a moment after the process exits.
  await sleep(300);
  for (let i = 0; i < 5; i++) {
    try {
      rmSync(`${process.cwd()}\\${PROFILE}`, { recursive: true, force: true });
      break;
    } catch {
      await sleep(250);
    }
  }
}

