/**
 * Workload band gauge knob regression test.
 *
 * The band between the app bar and the page head holds car-themed gauge art.
 * A knob on the right picks the car logo, and the backdrop is that logo's
 * gauge. This smoke asserts, in real headless Chrome:
 *
 *   - the backdrop image and the knob badge belong to the stored theme,
 *   - clicking the knob cycles Toyota, Mercedes-Benz, Subaru and the active
 *     detent follows,
 *   - the pick survives a reload (stored on the agent, read by the layout),
 *   - a detent radio picks a theme directly,
 *   - an unknown slug is rejected with 400 and not stored,
 *   - the knob is a 44px tap target on a phone and a tap cycles the theme,
 *   - reduced motion turns the knob transition and the drift off,
 *   - the shared backdrop photo: only an admin can set or clear it, an upload
 *     fills the card behind the theme's marks (overlay.svg at reduced
 *     opacity, frosted knob), the knob still swaps the overlay over the
 *     photo, replacing deletes the old file, a renamed non-image is rejected
 *     and removing restores the theme artwork,
 *   - the crop focus: an upload starts centred, PATCH moves the slice the card
 *     shows (the marks stay put), invalid values are refused and a new photo
 *     resets the focus.
 *
 * Leaves the admin test account on the default theme. A photo that was already
 * stored is snapshotted at the start and uploaded back, with its focus, in
 * finally; when there was none the run leaves none.
 *
 * Usage:
 *   npm run build && npm run start -- -p 3011 && npm run seed:test-accounts
 *   node scripts/smoke-band.mjs
 *   CHROME_PATH=/path/to/chrome node scripts/smoke-band.mjs
 */
import { spawn } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

const BASE = (process.env.SMOKE_BASE ?? "http://127.0.0.1:3011").replace(/\/$/, "");
const PORT = Number(process.env.CDP_PORT ?? 9344);
const PASSWORD = "IgniteTest2026!";
const THEMES = ["toyota", "mercedes", "subaru"];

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
  console.log("SKIP smoke-band: no Chrome/Edge binary found (set CHROME_PATH).");
  process.exit(0);
}

const PROFILE = `tmp-chrome-band-${Date.now()}`;
const chrome = spawn(
  CHROME,
  [
    "--headless=new", "--disable-gpu", "--no-sandbox", "--no-first-run",
    "--no-default-browser-check", "--remote-allow-origins=*", "--disable-dev-shm-usage",
    "--remote-debugging-address=127.0.0.1", `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${process.cwd()}\\${PROFILE}`, "--window-size=1440,900", "about:blank",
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
  console.error("smoke-band: Chrome did not expose a page target.");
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

const SETTLE = 600;

const state = () =>
  evaluate(`(() => {
    const band = document.querySelector(".work-band");
    const art = document.querySelector(".work-band__art");
    const overlay = document.querySelector(".work-band__overlay");
    const plate = document.querySelector(".work-band__plate");
    const dial = document.querySelector(".gauge-knob__dial");
    const radios = [...document.querySelectorAll(".gauge-knob__mark input")];
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; };
    return {
      theme: band ? band.getAttribute("data-theme") : null,
      photo: Boolean(band && band.classList.contains("work-band--photo")),
      artSrc: art ? art.getAttribute("src") : null,
      // next/image resolves runtime upload URLs to absolute; compare paths.
      artPath: art ? new URL(art.getAttribute("src"), location.href).pathname : null,
      artLoaded: Boolean(art && art.naturalWidth),
      overlaySrc: overlay ? overlay.getAttribute("src") : null,
      overlayPath: overlay ? new URL(overlay.getAttribute("src"), location.href).pathname : null,
      overlayLoaded: Boolean(overlay && overlay.naturalWidth),
      overlayOpacity: overlay ? getComputedStyle(overlay).opacity : null,
      artPosition: art ? getComputedStyle(art).objectPosition : null,
      overlayPosition: overlay ? getComputedStyle(overlay).objectPosition : null,
      plateDisplay: plate ? getComputedStyle(plate).display : null,
      dialBackdrop: dial ? getComputedStyle(dial).backdropFilter : null,
      faceSrc: document.querySelector(".gauge-knob__face img")?.getAttribute("src") ?? null,
      checked: radios.filter((x) => x.checked).map((x) => x.value),
      radios: radios.length,
      dial: r(dial),
      band: r(band),
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  })()`);

async function goto(path) {
  await send("Page.navigate", { url: `${BASE}${path}` });
  await sleep(1200);
  for (let i = 0; i < 30; i++) {
    if (await evaluate(`Boolean(document.querySelector(".work-band__art"))`)) break;
    await sleep(300);
  }
  await sleep(700);
}

const clickDial = () => evaluate(`document.querySelector(".gauge-knob__dial").click(); true`);

const patchTheme = (slug) =>
  evaluate(`fetch("/api/dashboard/preferences", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ theme: ${JSON.stringify(slug)} }),
  }).then((r) => r.status)`);

const cookieHeader = (cookie) => (cookie ? { cookie: `${cookie.name}=${cookie.value}` } : undefined);

const getPrefs = async (cookie = admin) => {
  const res = await fetch(`${BASE}/api/dashboard/preferences`, { headers: cookieHeader(cookie) });
  return res.json().catch(() => ({}));
};

/** Upload a base64 image to the shared backdrop endpoint (cookie null = anonymous). */
async function uploadBackdrop(base64, { cookie = admin, name = "band.jpg", type = "image/jpeg" } = {}) {
  const form = new FormData();
  form.append("file", new Blob([Buffer.from(base64, "base64")], { type }), name);
  const res = await fetch(`${BASE}/api/dashboard/preferences/backdrop`, {
    method: "POST",
    headers: cookieHeader(cookie),
    body: form,
  });
  const json = await res.json().catch(() => ({}));
  return {
    status: res.status,
    backdrop: json.backdrop ?? null,
    focus: json.backdropFocus ?? null,
    error: json.error ?? null,
  };
}

/** Move the crop focus (0-100). `value` is sent verbatim to test bad payloads. */
async function patchFocus(value, cookie = admin) {
  const res = await fetch(`${BASE}/api/dashboard/preferences/backdrop`, {
    method: "PATCH",
    headers: { "content-type": "application/json", ...cookieHeader(cookie) },
    body: JSON.stringify({ focus: value }),
  });
  const json = await res.json().catch(() => ({}));
  return {
    status: res.status,
    backdrop: json.backdrop ?? null,
    focus: json.backdropFocus ?? null,
    error: json.error ?? null,
  };
}

async function deleteBackdrop(cookie = admin) {
  const res = await fetch(`${BASE}/api/dashboard/preferences/backdrop`, {
    method: "DELETE",
    headers: cookieHeader(cookie),
  });
  return res.status;
}

/** Draw a stand-in speedometer photo in the open page and return its JPEG as base64. */
async function makePhoto(from, to) {
  return evaluate(`(() => {
    const c = document.createElement("canvas");
    c.width = 640; c.height = 200;
    const g = c.getContext("2d");
    const grad = g.createLinearGradient(0, 0, 640, 200);
    grad.addColorStop(0, ${JSON.stringify(from)});
    grad.addColorStop(1, ${JSON.stringify(to)});
    g.fillStyle = grad;
    g.fillRect(0, 0, 640, 200);
    g.fillStyle = "#f5f2ed";
    g.beginPath(); g.arc(470, 150, 80, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#0b0b0b";
    g.beginPath(); g.arc(470, 150, 58, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#ff4b40"; g.lineWidth = 6;
    g.beginPath(); g.moveTo(470, 150); g.lineTo(520, 98); g.stroke();
    return c.toDataURL("image/jpeg", 0.9).split(",")[1];
  })()`);
}

let admin;
try {
  admin = await loginCookie("/api/auth/login", "admin@test.igniterv.co.ug");
} catch (e) {
  console.error(`smoke-band: ${e}\n(run: npm run seed:test-accounts)`);
  chrome.kill();
  process.exit(1);
}

/** Photo stored before the run (live data), put back in finally. */
let priorPhoto = null;

try {
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Network.enable");
  await send("Network.clearBrowserCookies");
  await send("Network.setCookie", { name: admin.name, value: admin.value, url: `${BASE}/`, path: "/", httpOnly: true, sameSite: "Lax" });

  const anon = await fetch(`${BASE}/api/dashboard/preferences`);
  check("api: preferences requires a session", anon.status === 401, `status=${anon.status}`);

  // A real admin photo may be live: keep its bytes and focus so the run can
  // put it back instead of deleting someone's upload.
  const beforePrefs = await getPrefs();
  if (typeof beforePrefs.backdrop === "string" && beforePrefs.backdrop) {
    const fileRes = await fetch(`${BASE}${beforePrefs.backdrop}`);
    const ext = beforePrefs.backdrop.split(".").pop()?.toLowerCase() ?? "jpg";
    priorPhoto = {
      base64: Buffer.from(await fileRes.arrayBuffer()).toString("base64"),
      name: `prior.${ext}`,
      type: ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg",
      focus: typeof beforePrefs.backdropFocus === "number" ? beforePrefs.backdropFocus : 50,
    };
  }

  // Start from no photo so the art-only assertions below are deterministic.
  await deleteBackdrop();

  await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send("Emulation.setTouchEmulationEnabled", { enabled: false });
  await goto("/dashboard/cars");

  check("api: PATCH stores the theme", (await patchTheme(THEMES[0])) === 200);
  await goto("/dashboard/cars");

  const first = await state();
  check(
    "band: backdrop and knob badge match the stored theme",
    first.theme === THEMES[0] &&
      first.artLoaded &&
      first.artSrc === "/gauge/toyota/backdrop.svg" &&
      first.faceSrc === "/gauge/toyota/logo.svg",
    `theme=${first.theme} art=${first.artSrc}`,
  );
  check("band: three detent radios, first checked", first.radios === THEMES.length && first.checked.join() === THEMES[0], `checked=${first.checked}`);
  check("band: height stays in range, no horizontal overflow", Boolean(first.band) && first.band.h >= 190 && first.band.h <= 240 && first.overflowX === 0, `h=${first.band?.h} ox=${first.overflowX}`);
  check("band: knob dial is a comfortable desktop target", Boolean(first.dial) && first.dial.w >= 60, `w=${first.dial?.w}`);

  await clickDial();
  await sleep(SETTLE);
  const second = await state();
  check(
    "knob: click cycles to the next theme",
    second.theme === THEMES[1] && second.artSrc === "/gauge/mercedes/backdrop.svg" && second.faceSrc === "/gauge/mercedes/logo.svg",
    `theme=${second.theme}`,
  );
  check("knob: the active detent follows", second.checked.join() === THEMES[1], `checked=${second.checked}`);

  await clickDial();
  await sleep(SETTLE);
  const third = await state();
  check("knob: continues to the third theme", third.theme === THEMES[2] && third.artSrc === "/gauge/subaru/backdrop.svg", `theme=${third.theme}`);

  await goto("/dashboard/board");
  const stored = await state();
  check("knob: the pick survives a reload", stored.theme === THEMES[2] && stored.artSrc === "/gauge/subaru/backdrop.svg", `theme=${stored.theme}`);

  await evaluate(`document.querySelectorAll(".gauge-knob__mark input")[0].click(); true`);
  await sleep(SETTLE);
  const picked = await state();
  check("knob: a detent picks that theme directly", picked.theme === THEMES[0] && picked.checked.join() === THEMES[0], `theme=${picked.theme}`);

  const badStatus = await patchTheme("not-a-car");
  const afterBad = await evaluate(`fetch("/api/dashboard/preferences").then((r) => r.json())`);
  check("api: unknown slug rejected and not stored", badStatus === 400 && afterBad?.theme === THEMES[0], `status=${badStatus} stored=${afterBad?.theme}`);

  // ── Shared backdrop photo: one card background, admin only ────────────────
  const photoA = await makePhoto("#1f2a36", "#8a2a12");
  const photoB = await makePhoto("#123a2a", "#3a6ad0");

  const anonUpload = await uploadBackdrop(photoA, { cookie: null });
  check("backdrop: anonymous upload is refused", anonUpload.status === 401, `status=${anonUpload.status}`);

  const sales = await loginCookie("/api/auth/login", "sales@test.igniterv.co.ug");
  const salesUpload = await uploadBackdrop(photoA, { cookie: sales });
  const salesFocus = await patchFocus(30, sales);
  const salesDelete = await deleteBackdrop(sales);
  check(
    "backdrop: only an admin can set, move or clear the photo",
    salesUpload.status === 403 && salesFocus.status === 403 && salesDelete === 403,
    `post=${salesUpload.status} patch=${salesFocus.status} delete=${salesDelete}`,
  );

  const firstUpload = await uploadBackdrop(photoA);
  check(
    "backdrop: admin upload returns the stored photo URL, focus centred",
    firstUpload.status === 200 &&
      /^\/api\/uploads\/gauge\/band-[a-z0-9-]+\.jpg$/.test(firstUpload.backdrop ?? "") &&
      firstUpload.focus === 50,
    `status=${firstUpload.status} url=${firstUpload.backdrop} focus=${firstUpload.focus} error=${firstUpload.error}`,
  );
  const prefsWithPhoto = await getPrefs();
  check(
    "backdrop: preferences expose it and the theme is untouched",
    prefsWithPhoto.backdrop === firstUpload.backdrop &&
      prefsWithPhoto.backdropFocus === 50 &&
      prefsWithPhoto.theme === THEMES[0],
    `backdrop=${prefsWithPhoto.backdrop} focus=${prefsWithPhoto.backdropFocus} theme=${prefsWithPhoto.theme}`,
  );

  // ── Crop focus: the card shows a slice of the photo, the slider picks it ──
  const focusSet = await patchFocus(34);
  const prefsAfterFocus = await getPrefs();
  check(
    "backdrop: the focus slider saves the vertical position",
    focusSet.status === 200 &&
      focusSet.focus === 34 &&
      focusSet.backdrop === firstUpload.backdrop &&
      prefsAfterFocus.backdropFocus === 34,
    `status=${focusSet.status} focus=${focusSet.focus} stored=${prefsAfterFocus.backdropFocus}`,
  );
  const focusHigh = await patchFocus(101);
  const focusFraction = await patchFocus(33.5);
  const focusText = await patchFocus("50");
  const prefsAfterBadFocus = await getPrefs();
  check(
    "backdrop: an out-of-range or non-integer focus is refused, the slice stands",
    focusHigh.status === 400 &&
      focusFraction.status === 400 &&
      focusText.status === 400 &&
      prefsAfterBadFocus.backdropFocus === 34,
    `high=${focusHigh.status} fraction=${focusFraction.status} text=${focusText.status} stored=${prefsAfterBadFocus.backdropFocus}`,
  );

  await goto("/dashboard/board");
  const withPhoto = await state();
  check(
    "band: the photo fills the card behind the theme's marks",
    withPhoto.photo &&
      withPhoto.artPath === firstUpload.backdrop &&
      withPhoto.artLoaded &&
      withPhoto.overlayPath === "/gauge/toyota/overlay.svg" &&
      withPhoto.overlayLoaded,
    `photo=${withPhoto.photo} art=${withPhoto.artSrc} overlay=${withPhoto.overlaySrc}`,
  );
  check(
    "band: the stored focus moves the photo's crop, the marks stay anchored",
    withPhoto.artPosition === "50% 34%" && withPhoto.overlayPosition === "72% 100%",
    `art=${withPhoto.artPosition} overlay=${withPhoto.overlayPosition}`,
  );
  check(
    "band: photo mode keeps the marks faint, the knob frosted",
    Math.abs(Number(withPhoto.overlayOpacity) - 0.26) < 0.01 &&
      withPhoto.plateDisplay === "none" &&
      /blur/.test(withPhoto.dialBackdrop ?? ""),
    `overlayOpacity=${withPhoto.overlayOpacity} plate=${withPhoto.plateDisplay} dialBackdrop=${withPhoto.dialBackdrop}`,
  );
  check(
    "band: the photo covers the whole band, no overflow",
    Boolean(withPhoto.band) &&
      withPhoto.band.h >= 190 &&
      withPhoto.band.h <= 240 &&
      withPhoto.overflowX === 0,
    `h=${withPhoto.band?.h} ox=${withPhoto.overflowX}`,
  );

  await clickDial();
  await sleep(SETTLE);
  const photoNextTheme = await state();
  check(
    "band: the knob swaps the overlay over the photo, the photo stays",
    photoNextTheme.theme === THEMES[1] &&
      photoNextTheme.photo &&
      photoNextTheme.overlayPath === "/gauge/mercedes/overlay.svg" &&
      photoNextTheme.artPath === firstUpload.backdrop,
    `theme=${photoNextTheme.theme} overlay=${photoNextTheme.overlaySrc}`,
  );

  const secondUpload = await uploadBackdrop(photoB);
  const oldPhotoStatus = (await fetch(`${BASE}${firstUpload.backdrop}`)).status;
  check(
    "backdrop: replacing swaps the URL, deletes the old file, resets focus",
    secondUpload.status === 200 &&
      secondUpload.backdrop !== firstUpload.backdrop &&
      secondUpload.focus === 50 &&
      oldPhotoStatus === 404,
    `url=${secondUpload.backdrop} focus=${secondUpload.focus} oldFile=${oldPhotoStatus}`,
  );

  const badUpload = await uploadBackdrop(Buffer.from("not really a jpeg").toString("base64"));
  const afterBadUpload = await getPrefs();
  check(
    "backdrop: a renamed non-image is rejected, the stored photo stands",
    badUpload.status === 400 && afterBadUpload.backdrop === secondUpload.backdrop,
    `status=${badUpload.status} stored=${afterBadUpload.backdrop}`,
  );

  await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await send("Emulation.setTouchEmulationEnabled", { enabled: true });
  await goto("/dashboard/cars");
  const phone = await state();
  check("phone: knob dial is a 44px tap target", Boolean(phone.dial) && phone.dial.w >= 44 && phone.dial.h >= 44, `w=${phone.dial?.w} h=${phone.dial?.h}`);
  check("phone: band stays compact, no overflow", Boolean(phone.band) && phone.band.h === 132 && phone.overflowX === 0, `h=${phone.band?.h} ox=${phone.overflowX}`);
  check(
    "phone: the photo still fills the card behind the marks",
    phone.photo &&
      phone.artPath === secondUpload.backdrop &&
      phone.artLoaded &&
      phone.overlayPath === "/gauge/mercedes/overlay.svg" &&
      phone.overlayLoaded,
    `photo=${phone.photo} overlay=${phone.overlaySrc}`,
  );

  const cx = phone.dial.x + phone.dial.w / 2;
  const cy = phone.dial.y + phone.dial.h / 2;
  await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: cx, y: cy }] });
  await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await sleep(SETTLE);
  const tapped = await state();
  check("phone: tapping the knob cycles the theme", tapped.theme !== phone.theme, `from=${phone.theme} to=${tapped.theme}`);

  await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  await goto("/dashboard");
  const reduced = await evaluate(`(() => ({
    rim: getComputedStyle(document.querySelector(".gauge-knob__rim")).transitionDuration,
    drift: getComputedStyle(document.querySelector(".work-band__backdrop")).animationName,
  }))()`);
  check("reduced motion: knob transition and drift are off", reduced.rim === "0s" && reduced.drift === "none", JSON.stringify(reduced));

  const clearedStatus = await deleteBackdrop();
  const afterClear = await getPrefs();
  const focusWithoutPhoto = await patchFocus(20);
  await goto("/dashboard");
  const cleared = await state();
  check(
    "backdrop: removing goes back to the theme's own artwork",
    clearedStatus === 200 &&
      afterClear.backdrop === null &&
      afterClear.backdropFocus === null &&
      !cleared.photo &&
      cleared.artSrc === `/gauge/${cleared.theme}/backdrop.svg` &&
      cleared.overlaySrc === null &&
      cleared.artLoaded,
    `status=${clearedStatus} photo=${cleared.photo} art=${cleared.artSrc} focus=${afterClear.backdropFocus}`,
  );
  check(
    "backdrop: a focus with no photo set is a 404",
    focusWithoutPhoto.status === 404,
    `status=${focusWithoutPhoto.status} error=${focusWithoutPhoto.error}`,
  );
  const goneStatus = (await fetch(`${BASE}${secondUpload.backdrop}`)).status;
  check("backdrop: the removed file is gone", goneStatus === 404, `status=${goneStatus}`);

  await patchTheme(THEMES[0]);
} catch (e) {
  check("run completed", false, String(e?.message ?? e).slice(0, 200));
} finally {
  // Put back a photo that was live before the run; otherwise leave none.
  try {
    if (priorPhoto) {
      const restored = await uploadBackdrop(priorPhoto.base64, {
        name: priorPhoto.name,
        type: priorPhoto.type,
      });
      if (restored.status === 200 && priorPhoto.focus !== 50) {
        await patchFocus(priorPhoto.focus);
      }
    } else {
      await deleteBackdrop();
    }
  } catch {}
  chrome.kill();
  await sleep(300);
  try { rmSync(PROFILE, { recursive: true, force: true }); } catch {}
  for (const line of results) console.log(line);
  console.log(`SUMMARY: ${failed} failing smoke-band assertion(s)`);
  process.exit(failed ? 1 : 0);
}



