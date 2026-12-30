/**
 * Design review shots and before/after comparison for the turnaround.
 *
 * Three modes, no new dependency (headless Chrome over CDP, Node 24 WebSocket):
 *
 *   node scripts/design-shots.mjs --shots --label before
 *       full-page screenshots of the public routes at 360, 390, 768, 1024 and
 *       1440px into design-review/<label>/ plus shots.json
 *   node scripts/design-shots.mjs --compare --label phase-1 --against before
 *       writes design-review/<label>-vs-<against>.html: per route and width the
 *       before shot and the after shot under a drag divider, plus height and
 *       weight deltas
 *   node scripts/design-shots.mjs --swatch
 *       writes design-review/action-colour.html: the three candidate primary
 *       button treatments with their measured contrast ratios
 *
 * Usage:
 *   npm run build && npx next start -p 3011
 *   npm run design:shots -- --label before
 *   npm run design:compare -- --label phase-1 --against before
 *
 * Options: --base http://127.0.0.1:3011, --out design-review,
 *          --widths 360,390,768,1024,1440, --routes /,/marketplace,...
 * Env: SMOKE_BASE, CDP_PORT (default 9351), CHROME_PATH.
 *
 * Shots are read-only: they never sign in, never write to the app and never
 * touch data/. Phone widths (under 600px) use the Pixel 8 UA so the `/` server
 * redirect to `/marketplace` and the phone shell behave as on a real phone.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const argv = process.argv.slice(2);
const has = (name) => argv.some((a) => a === `--${name}` || a.startsWith(`--${name}=`));
const option = (name, fallback) => {
  const i = argv.findIndex((a) => a === `--${name}` || a.startsWith(`--${name}=`));
  if (i < 0) return fallback;
  const a = argv[i];
  if (a.includes("=")) return a.slice(a.indexOf("=") + 1);
  return argv[i + 1] ?? fallback;
};

const MODE = has("swatch") ? "swatch" : has("compare") ? "compare" : "shots";
const BASE = (option("base", process.env.SMOKE_BASE ?? "http://127.0.0.1:3011")).replace(/\/$/, "");
const OUT = option("out", "design-review");
const WIDTHS = option("widths", "360,390,768,1024,1440").split(",").map((n) => Number(n.trim())).filter(Boolean);
const MAX_HEIGHT = 16000;

/** The routes the turnaround prompt names, plus the ones later phases touch. */
const DEFAULT_ROUTES = [
  ["home", "/"],
  ["marketplace", "/marketplace"],
  ["rent", "/rent"],
  ["listing", "/listings/toyota-rav4--rav4"],
  ["contact", "/contact"],
  ["school", "/school"],
  ["licenses", "/licenses"],
  ["sell", "/sell"],
  ["equipment", "/equipment"],
  ["mechanics", "/mechanics"],
];

function routesFromArg() {
  const raw = option("routes", "");
  if (!raw) return DEFAULT_ROUTES;
  return raw
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => [p === "/" ? "home" : p.replace(/^\//, "").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, ""), p]);
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// WCAG relative luminance and contrast, used by the swatch sheet so the numbers
// on the page are measured, never typed in by hand.
function luminance(hex) {
  const channels = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
const ratio = (a, b) => contrast(a, b).toFixed(2);
const verdict = (r, min) => (r >= min ? "passes" : "fails");

/* ── Mode: swatch (the action-colour decision sheet) ─────────────────────── */

const FIRE = "#E8440A";
const DEEP = "#C23808";
const INK = "#0E0E0E";
const WHITE = "#FFFFFF";
const PAGE = "#0E0E0E"; // today's --black; the sheet is drawn on it
const TREATMENTS = [
  { id: "A", name: "Today: Fire fill, white label", fill: FIRE, label: WHITE, note: "What the site does now. No change." },
  { id: "B", name: "One red: Fire fill, dark label", fill: FIRE, label: INK, note: "Same Fire everywhere; only the label on a filled Fire control turns dark." },
  { id: "C", name: "Prompt: deeper fill, white label", fill: DEEP, label: WHITE, note: "New --fire-action #C23808 for fills; Fire #E8440A stays for text and graphics on dark." },
];

function swatch() {
  const cols = TREATMENTS.map((t) => {
    const onFill = contrast(t.label, t.fill);
    const fillVsPage = contrast(t.fill, PAGE);
    return `
    <section class="col">
      <h2><span class="tag">${t.id}</span> ${esc(t.name)}</h2>
      <p class="note">${esc(t.note)}</p>
      <div class="surface">
        <div class="row">
          <span class="btn" style="background:${t.fill};color:${t.label}">Browse cars</span>
          <span class="btn" style="background:${t.fill};color:${t.label}">WhatsApp us</span>
        </div>
        <div class="row">
          <span class="pill" style="background:${t.fill};color:${t.label}">For sale</span>
          <span class="pill" style="background:${t.fill};color:${t.label}">All</span>
          <span class="pill pill--quiet" style="border-color:${t.fill};color:${t.fill}">Rent</span>
        </div>
        <div class="row">
          <a class="link" style="color:${t.fill}">See all cars</a>
        </div>
        <div class="price" style="color:${t.fill}">UGX 48,000,000</div>
        <div class="meta">2019 &middot; Petrol &middot; Automatic</div>
      </div>
      <table class="ratios">
        <tr><th>Label on fill</th><td class="num">${onFill.toFixed(2)}:1</td><td>${verdict(onFill, 4.5)} AA 16px, ${verdict(onFill, 3)} AA large</td></tr>
        <tr><th>Fill against page</th><td class="num">${fillVsPage.toFixed(2)}:1</td><td>${verdict(fillVsPage, 3)} non-text 3:1</td></tr>
      </table>
      <p class="hexes">fill <code>${t.fill}</code> &middot; label <code>${t.label}</code></p>
    </section>`;
  }).join("\n");

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ignite RV &middot; action colour decision sheet</title>
<style>
  @font-face { font-family: "DM Sans"; src: url("../src/app/fonts/DMSans-Variable.woff2") format("woff2"); font-weight: 300 600; font-display: swap; }
  @font-face { font-family: "Bebas Neue"; src: url("../src/app/fonts/BebasNeue-Regular.woff2") format("woff2"); font-weight: 400; font-display: swap; }
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 32px; background: ${PAGE}; color: #F5F2ED; font-family: "DM Sans", system-ui, sans-serif; }
  h1 { font-family: "Bebas Neue", sans-serif; font-weight: 400; font-size: 40px; letter-spacing: 0.02em; margin: 0 0 8px; }
  .lede { color: #9A9A9F; max-width: 88ch; line-height: 1.5; margin: 0 0 6px; }
  .lede code, .hexes code { background: #1C1C1E; padding: 1px 5px; border-radius: 4px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 24px; margin-top: 24px; }
  .col { background: #161616; border: 1px solid #242424; border-radius: 12px; padding: 20px; }
  .col h2 { font-size: 16px; font-weight: 600; margin: 0 0 4px; display: flex; gap: 8px; align-items: baseline; }
  .tag { display: inline-flex; width: 22px; height: 22px; align-items: center; justify-content: center; border-radius: 999px; background: #1C1C1E; color: #F6F3EE; font-size: 13px; border: 1px solid #2a2a2a; }
  .note { color: #9A9A9F; font-size: 13px; line-height: 1.5; margin: 0 0 16px; min-height: 3em; }
  .surface { display: grid; gap: 14px; padding: 16px; background: ${PAGE}; border-radius: 8px; }
  .row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .btn { font-size: 16px; font-weight: 600; padding: 14px 20px; border-radius: 8px; display: inline-block; }
  .pill { font-size: 13px; font-weight: 600; padding: 6px 12px; border-radius: 999px; display: inline-block; }
  .pill--quiet { background: transparent; border: 1px solid; }
  .link { font-size: 16px; font-weight: 600; text-decoration: underline; text-underline-offset: 3px; }
  .price { font-family: "Bebas Neue", sans-serif; font-size: 32px; letter-spacing: 0.01em; line-height: 1; }
  .meta { font-size: 13px; color: #9A9A9F; }
  .ratios { width: 100%; border-collapse: collapse; margin: 16px 0 8px; font-size: 13px; }
  .ratios th, .ratios td { text-align: left; padding: 6px 0; border-bottom: 1px solid #242424; vertical-align: top; }
  .ratios th { color: #9A9A9F; font-weight: 500; width: 38%; }
  .num { font-weight: 600; white-space: nowrap; padding-right: 8px !important; }
  .hexes { color: #9A9A9F; font-size: 12px; margin: 0; }
  .legend { margin-top: 24px; color: #9A9A9F; font-size: 13px; line-height: 1.6; max-width: 90ch; }
</style>
</head>
<body>
<h1>Action colour: three treatments</h1>
<p class="lede">SKILL.md says Fire <code>#E8440A</code> is the brand <em>and</em> the primary action, but a white label on it measures ${ratio(WHITE, FIRE)}:1, under the 4.5:1 AA floor for 16px text. That is why the turnaround prompt proposes a second red <code>#C23808</code>. Each column is rendered in the real fonts and sizes; the ratios are computed from the hex values by <code>scripts/design-shots.mjs</code>.</p>
<p class="lede">Drawn on today&rsquo;s page colour <code>#0E0E0E</code>. SKILL.md&rsquo;s Asphalt <code>#121213</code> gives ${ratio(FIRE, "#121213")}:1 for Fire and ${ratio(DEEP, "#121213")}:1 for the deeper red.</p>
<div class="grid">${cols}
</div>
<p class="legend">Thresholds: AA normal text 4.5:1 &middot; AA large text (24px+, or 18.66px+ bold) 3:1 &middot; non-text UI edges 3:1. Option B keeps one red and changes only the label colour on filled Fire controls, so the filled area stays the brightest fire on the page. Option C keeps white labels and darkens the fill, so the fill sits closer to the page (${ratio(DEEP, PAGE)}:1) while Fire stays for text and graphics on dark.</p>
</body>
</html>`;
  mkdirSync(OUT, { recursive: true });
  const file = join(OUT, "action-colour.html");
  writeFileSync(file, html, "utf8");
  console.log(`wrote ${file}`);
  for (const t of TREATMENTS) {
    console.log(`  ${t.id}  label on fill ${ratio(t.label, t.fill)}:1  fill vs page ${ratio(t.fill, PAGE)}:1`);
  }
}

/* ── Mode: compare (before / after contact sheet) ────────────────────────── */

const kb = (n) => `${Math.round(n / 1024)} KB`;
const delta = (from, to) => {
  const d = to - from;
  if (d === 0) return "no change";
  const pct = from ? Math.round((d / from) * 100) : 0;
  return `${d > 0 ? "+" : ""}${d}${pct ? ` (${pct > 0 ? "+" : ""}${pct}%)` : ""}`;
};

function readShots(label) {
  const file = join(OUT, label, "shots.json");
  if (!existsSync(file)) {
    console.error(`design-shots: no ${file}\n  run: npm run design:shots -- --label ${label}`);
    process.exit(1);
  }
  return JSON.parse(readFileSync(file, "utf8"));
}

function compare() {
  const label = option("label", "");
  const against = option("against", "before");
  if (!label) {
    console.error("design-shots: --compare needs --label <this> (and --against <baseline>, default before)");
    process.exit(1);
  }
  const now = readShots(label);
  const base = readShots(against);
  const key = (s) => `${s.path}@${s.width}`;
  const baseByKey = new Map(base.shots.map((s) => [key(s), s]));

  const blocks = [];
  const rows = [];
  for (const s of now.shots) {
    const b = baseByKey.get(key(s));
    if (!b) continue;
    rows.push(
      `<tr><td>${esc(s.path)}</td><td class="num">${s.width}</td><td class="num">${b.height}</td><td class="num">${s.height}</td><td>${delta(b.height, s.height)}</td><td class="num">${kb(b.bytes)}</td><td class="num">${kb(s.bytes)}</td><td>${delta(b.bytes, s.bytes)}</td></tr>`,
    );
    blocks.push(`
    <figure class="shot">
      <figcaption>
        <span class="route">${esc(s.path)}</span>
        <span class="w">${s.width}px</span>
        <span class="dims">${b.height} &rarr; ${s.height}px (${delta(b.height, s.height)})</span>
      </figcaption>
      <div class="cmp">
        <img class="before" src="${esc(against)}/${esc(b.file)}" alt="before: ${esc(s.path)} at ${s.width}px" loading="lazy">
        <img class="after" src="${esc(label)}/${esc(s.file)}" alt="after: ${esc(s.path)} at ${s.width}px" loading="lazy">
        <input type="range" min="0" max="100" value="50" aria-label="drag to reveal before and after">
        <span class="edge"></span>
      </div>
      <p class="links"><a href="${esc(against)}/${esc(b.file)}" target="_blank">before full size</a> &middot; <a href="${esc(label)}/${esc(s.file)}" target="_blank">after full size</a></p>
    </figure>`);
  }

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ignite RV &middot; ${esc(label)} vs ${esc(against)}</title>
<style>
  :root { color-scheme: dark; --ink: #f5f2ed; --fog: #9a9a9f; --line: #242424; --fire: #e8440a; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 24px; background: #0e0e0e; color: var(--ink); font-family: system-ui, -apple-system, "Segoe UI", sans-serif; font-size: 14px; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  .meta { color: var(--fog); margin: 0 0 16px; }
  .controls { display: flex; gap: 8px; align-items: center; margin: 0 0 16px; color: var(--fog); }
  table { border-collapse: collapse; margin: 0 0 28px; font-size: 13px; }
  th, td { text-align: left; padding: 5px 12px 5px 0; border-bottom: 1px solid var(--line); }
  th { color: var(--fog); font-weight: 500; }
  .num { text-align: right; white-space: nowrap; }
  .grid { display: grid; gap: 20px; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); align-items: start; }
  .shot { margin: 0; border: 1px solid var(--line); border-radius: 10px; overflow: hidden; background: #161616; }
  figcaption { display: flex; gap: 10px; flex-wrap: wrap; align-items: baseline; padding: 10px 12px; }
  .route { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 13px; }
  .w { color: var(--fire); font-weight: 600; }
  .dims { color: var(--fog); font-size: 12px; }
  .cmp { position: relative; max-height: 70vh; overflow: auto; background: #0e0e0e; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
  .cmp img { display: block; width: 100%; height: auto; }
  .cmp .before { position: relative; }
  .cmp .after { position: absolute; inset: 0; clip-path: inset(0 0 0 50%); }
  .cmp input[type="range"] { position: sticky; bottom: 0; width: 100%; margin: 0; accent-color: var(--fire); display: block; }
  .cmp .edge { position: absolute; top: 0; bottom: 0; left: 50%; width: 1px; background: var(--fire); pointer-events: none; }
  .links { margin: 0; padding: 8px 12px; color: var(--fog); font-size: 12px; }
  .links a { color: var(--fog); }
  .empty { color: var(--fog); }
</style>
</head>
<body>
<h1>${esc(label)} vs ${esc(against)}</h1>
<p class="meta">${now.shots.length} new shots against ${base.shots.length} baseline shots &middot; new: ${esc(now.capturedAt)} &middot; baseline: ${esc(base.capturedAt)} &middot; drag a divider: left is ${esc(against)}, right is ${esc(label)}.</p>
<label class="controls"><input type="checkbox" id="sync"> move every divider together</label>
<table>
  <tr><th>route</th><th class="num">px</th><th class="num">height before</th><th class="num">height after</th><th>change</th><th class="num">weight before</th><th class="num">weight after</th><th>change</th></tr>
  ${rows.join("\n  ") || '<tr><td colspan="8" class="empty">no route and width matched between the two labels</td></tr>'}
</table>
${blocks.length ? `<div class="grid">${blocks.join("\n")}</div>` : '<p class="empty">Nothing to compare: capture both labels at the same widths and routes.</p>'}
<script>
  var sync = document.getElementById("sync");
  var inputs = Array.prototype.slice.call(document.querySelectorAll(".cmp input[type=range]"));
  inputs.forEach(function (input) {
    var box = input.parentNode;
    var after = box.querySelector(".after");
    var edge = box.querySelector(".edge");
    var paint = function () {
      after.style.clipPath = "inset(0 0 0 " + input.value + "%)";
      edge.style.left = input.value + "%";
    };
    input.addEventListener("input", function () {
      paint();
      if (sync && sync.checked) {
        inputs.forEach(function (other) {
          if (other === input) return;
          other.value = input.value;
          other.dispatchEvent(new Event("input"));
        });
      }
    });
    paint();
  });
</script>
</body>
</html>`;

  const file = join(OUT, `${label}-vs-${against}.html`);
  writeFileSync(file, html, "utf8");
  console.log(`wrote ${file}`);
  console.log(`  ${rows.length} matched shot(s), ${now.shots.length - rows.length} new shot(s) with no baseline`);
}

/* ── Mode: shots (full-page screenshots through headless Chrome) ──────────── */

const PHONE_UA =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const DESKTOP_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const SETTLE = `(() => {
  const imgs = [...document.images];
  // An image that failed, or a lazy one that has started but not finished, is
  // not settled: complete alone is true for a broken image and for one whose
  // load has not begun (currentSrc empty), so check the natural size too.
  return document.readyState === "complete" && document.fonts.status === "loaded"
    && imgs.every((i) => i.complete && (!i.currentSrc || i.naturalWidth > 0));
})()`;

/**
 * Freeze motion before the first paint. Injecting the style on load instead
 * restyles the whole document a moment later and Chrome's headless rasteriser
 * then drops a large photo from the next frames (a listing's main image went
 * missing, about 300 KB short, for a second or more). Applied at document
 * start there is no late restyle at all.
 */
const FREEZE_STYLE = `(() => {
  const add = () => {
    const s = document.createElement("style");
    s.textContent = "*,*::before,*::after{animation:none !important;transition:none !important;}";
    (document.head || document.documentElement).appendChild(s);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", add, { once: true });
  else add();
})()`;

/** Stop video and dismiss the install sheet so shots are stable. */
const PREFREEZE = `(() => {
  document.querySelector(".install-sheet__later")?.click();
  for (const v of document.querySelectorAll("video")) v.pause();
  return true;
})()`;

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

async function shots() {
  const label = option("label", "before");
  const routes = routesFromArg();
  const dir = join(OUT, label);
  mkdirSync(dir, { recursive: true });

  const CHROME = findChrome();
  if (!CHROME) {
    console.error("design-shots: no Chrome/Edge binary found (set CHROME_PATH).");
    process.exit(1);
  }
  const PORT = Number(process.env.CDP_PORT ?? 9351);
  const profile = `tmp-chrome-design-${Date.now()}`;
  const chrome = spawn(
    CHROME,
    [
      "--headless=new", "--disable-gpu", "--no-sandbox", "--no-first-run",
      "--no-default-browser-check", "--remote-allow-origins=*", "--disable-dev-shm-usage",
      "--hide-scrollbars", "--force-color-profile=srgb",
      "--remote-debugging-address=127.0.0.1", `--remote-debugging-port=${PORT}`,
      `--user-data-dir=${join(process.cwd(), profile)}`, "--window-size=1280,900", "about:blank",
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
    console.error("design-shots: Chrome did not expose a page target.");
    chrome.kill();
    process.exit(1);
  }

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.onopen = res;
    ws.onerror = rej;
  });
  let nextId = 1;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    }
  };
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      const id = nextId++;
      pending.set(id, resolve);
      ws.send(JSON.stringify({ id, method, params }));
    });
  const evaluate = async (expression) => {
    const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 300));
    return r.result?.result?.value;
  };

  const taken = [];
  try {
    await send("Page.enable");
    await send("Runtime.enable");
    // The app is a PWA: once the service worker is installed it answers later
    // navigations from its cache, which hides the server's phone redirect on
    // `/`. Bypass it and the HTTP cache so every shot is what a first visit
    // actually returns.
    await send("Network.enable");
    await send("Network.setCacheDisabled", { cacheDisabled: true });
    await send("Network.setBypassServiceWorker", { bypass: true });
    // The freeze style goes in before the first paint of every navigation.
    await send("Page.addScriptToEvaluateOnNewDocument", { source: FREEZE_STYLE });
    for (const width of WIDTHS) {
      const phone = width < 600;
      await send("Emulation.setDeviceMetricsOverride", {
        width,
        height: phone ? 844 : 900,
        deviceScaleFactor: 1,
        mobile: phone,
      });
      await send("Emulation.setTouchEmulationEnabled", { enabled: phone, maxTouchPoints: phone ? 5 : 1 });
      await send("Emulation.setUserAgentOverride", {
        userAgent: phone ? PHONE_UA : DESKTOP_UA,
        platform: phone ? "Linux armv81" : "Win32",
      });

      for (const [slug, path] of routes) {
        await send("Page.navigate", { url: BASE + path });
        // Page.navigate resolves before the new document commits, so waiting
        // for SETTLE straight away can pass against the *previous* page and
        // catch this one half-painted (a listing photo missing). Wait for the
        // URL to be this route first: "/" may land on /marketplace on a phone.
        for (let i = 0; i < 120; i++) {
          await sleep(100);
          const at = await evaluate("location.pathname + location.search");
          if (at === path || (path === "/" && typeof at === "string" && at.startsWith("/marketplace"))) break;
        }
        let settled = false;
        for (let i = 0; i < 60; i++) {
          await sleep(250);
          if (await evaluate(SETTLE)) {
            settled = true;
            break;
          }
        }
        await evaluate(PREFREEZE);
        // The freeze style and the install-sheet dismissal can trigger layout
        // and late image work; settle once more before the capture.
        for (let i = 0; i < 15; i++) {
          await sleep(200);
          if (await evaluate(SETTLE)) break;
        }

        const metrics = await send("Page.getLayoutMetrics");
        const size = metrics.result?.cssContentSize ?? metrics.result?.contentSize ?? { width, height: 900 };
        const height = Math.min(Math.ceil(size.height), MAX_HEIGHT);
        const clip = { x: 0, y: 0, width: Math.ceil(size.width), height, scale: 1 };
        // Chrome's headless rasteriser drops a large photo for a moment after
        // the freeze style lands: the <img> is loaded and visible, the PNG
        // just lacks it (about 300 KB short, seen on a listing photo) and it
        // comes back a second later. Capture until two in a row agree on size
        // and keep the largest, so a dropped frame never becomes the shot.
        const captureOnce = async () => {
          const r = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip });
          return r.result?.data ? Buffer.from(r.result.data, "base64") : null;
        };
        await sleep(700);
        let bytes = await captureOnce();
        for (let attempt = 0; attempt < 4 && bytes; attempt++) {
          await sleep(400);
          const again = await captureOnce();
          if (!again) break;
          const stable = Math.abs(again.length - bytes.length) <= Math.max(4000, bytes.length * 0.01);
          if (again.length > bytes.length) bytes = again;
          if (stable) break;
        }
        if (!bytes) {
          console.log(`  FAIL  ${path} @ ${width}px: no image data`);
          continue;
        }
        const file = `${slug}-${width}.png`;
        writeFileSync(join(dir, file), bytes);
        const landed = await evaluate("location.pathname + location.search");
        taken.push({ slug, path, finalUrl: landed, width, file, height, bytes: bytes.length, settled });
        console.log(
          `  ${path} @ ${width}px -> ${file} (${height}px, ${kb(bytes.length)})${landed === path ? "" : ` [landed ${landed}]`}`,
        );
      }
    }
  } finally {
    ws.close();
    chrome.kill();
    await sleep(500);
    // Windows keeps a lock on the Chrome profile for a moment after the kill;
    // a leftover tmp-chrome-design-* folder is harmless (gitignored), a failed
    // run that never wrote shots.json is not.
    for (let i = 0; i < 5; i++) {
      try {
        rmSync(join(process.cwd(), profile), { recursive: true, force: true });
        break;
      } catch {
        await sleep(500);
      }
    }
  }

  const file = join(dir, "shots.json");
  writeFileSync(
    file,
    JSON.stringify({ label, base: BASE, capturedAt: new Date().toISOString(), widths: WIDTHS, shots: taken }, null, 1),
    "utf8",
  );
  const totalKb = Math.round(taken.reduce((sum, s) => sum + s.bytes, 0) / 1024);
  console.log(`wrote ${file}: ${taken.length} shot(s), ${totalKb} KB in ${dir}`);
  console.log(`next: npm run design:compare -- --label ${label} --against before`);
}

if (MODE === "swatch") swatch();
else if (MODE === "compare") compare();
else await shots();
