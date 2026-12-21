// Checks that a URL meets Chrome/Android PWA installability basics.
// Usage:
//   npm run pwa:check                          (checks http://localhost:3000)
//   npm run pwa:check -- --url https://your-domain
const args = process.argv.slice(2);
let urlArg = process.env.PWA_URL || "http://localhost:3000";
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--url" && args[i + 1]) urlArg = args[++i];
  else if (args[i].startsWith("--url=")) urlArg = args[i].slice(6);
}

const base = new URL(urlArg);
const origin = base.origin;
const localHosts = ["localhost", "127.0.0.1", "::1", "[::1]"];
const isLocal = localHosts.includes(base.hostname);

let pass = 0, fail = 0;
const ok = (m) => { pass++; console.log(`PASS  ${m}`); };
const bad = (m) => { fail++; console.log(`FAIL  ${m}`); };
const note = (m) => console.log(`NOTE  ${m}`);

function pngSize(buf) {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (buf.length < 24 || !sig.every((b, i) => buf[i] === b)) return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

async function main() {
// 1. Secure context
if (base.protocol === "https:") ok("HTTPS origin");
else if (isLocal) note("localhost over HTTP is only installable on this PC — a phone needs HTTPS (deploy or use an HTTPS tunnel)");
else bad("NOT HTTPS — Android Chrome will not install a PWA from an insecure origin");

// 2. Page + manifest link
const pageRes = await fetch(base.href);
const html = await pageRes.text();
if (pageRes.status === 200) ok(`page ${base.href} -> 200`);
else bad(`page ${base.href} -> ${pageRes.status}`);
const linkMatch = html.match(/<link[^>]+rel="manifest"[^>]*href="([^"]+)"/) || html.match(/<link[^>]+href="([^"]+)"[^>]*rel="manifest"/);
if (!linkMatch) { bad("no <link rel=\"manifest\"> in the HTML head"); return fail; }
const manifestUrl = new URL(linkMatch[1], origin).href;
ok(`manifest link: ${linkMatch[1]}`);

// 3. Manifest content
const mRes = await fetch(manifestUrl);
const m = await mRes.json().catch(() => null);
if (mRes.status !== 200 || !m) { bad(`manifest ${manifestUrl} -> ${mRes.status}`); return fail; }
ok(`manifest fetched (${mRes.headers.get("content-type") || "no type"})`);

const displays = [m.display, ...(m.display_override || [])];
if (m.name && m.short_name) ok(`name "${m.name}" / short_name "${m.short_name}"`);
else bad("manifest needs both name and short_name");
if (displays.some((d) => ["standalone", "fullscreen", "minimal-ui"].includes(d))) ok(`display: ${displays.filter(Boolean).join(", ")}`);
else bad("manifest display must include standalone / fullscreen / minimal-ui");
if (m.theme_color) ok(`theme_color: ${m.theme_color}`);
else bad("manifest missing theme_color");

const scope = new URL(m.scope || "/", origin).href;
const startUrl = new URL(m.start_url || "/", origin);
if (startUrl.href.startsWith(scope)) ok(`start_url ${m.start_url} is inside scope ${m.scope || "/"}`);
else bad(`start_url ${m.start_url} is outside scope ${m.scope || "/"}`);

// 4. Icons: sizes, reachability, real PNG dimensions
const icons = Array.isArray(m.icons) ? m.icons : [];
const anyIcons = icons.filter((i) => (i.purpose || "any").includes("any"));
const maskable = icons.filter((i) => (i.purpose || "").includes("maskable"));
const hasAny = (s) => anyIcons.some((i) => String(i.sizes).split(/\s+/).includes(s));
if (hasAny("192x192")) ok("icon 192x192 (any) present");
else bad("missing 192x192 icon with purpose any");
if (hasAny("512x512")) ok("icon 512x512 (any) present");
else bad("missing 512x512 icon with purpose any");
if (maskable.length) ok("maskable icon present");
else bad("missing maskable icon");
for (const icon of icons) {
  const iUrl = new URL(icon.src, origin).href;
  const iRes = await fetch(iUrl);
  const buf = Buffer.from(await iRes.arrayBuffer());
  const dim = pngSize(buf);
  const expected = String(icon.sizes).split(/\s+/)[0];
  if (iRes.status === 200 && dim && `${dim.width}x${dim.height}` === expected) ok(`icon ${icon.src} ${dim.width}x${dim.height} (${icon.purpose || "any"})`);
  else bad(`icon ${icon.src} -> ${iRes.status}, ${dim ? `${dim.width}x${dim.height}` : "not a PNG"} (expected ${expected})`);
}

// 5. start_url responds
const sRes = await fetch(startUrl.href);
if (sRes.status === 200) ok(`start_url ${m.start_url} -> 200`);
else bad(`start_url ${m.start_url} -> ${sRes.status}`);

// 6. Service worker at the origin root with a fetch handler
let swRes;
try { swRes = await fetch(origin + "/sw.js"); } catch { swRes = null; }
if (swRes && swRes.status === 200) {
  const sw = await swRes.text();
  const js = (swRes.headers.get("content-type") || "").includes("javascript");
  ok(`/sw.js -> 200 (${js ? "javascript" : "wrong content-type"})`);
  if (/addEventListener\(\s*["']fetch["']/.test(sw)) ok("service worker has a fetch handler");
  else bad("service worker has no fetch event listener");
} else {
  bad(`/sw.js -> ${swRes ? swRes.status : "network error"}`);
}

console.log(`\n${pass} passed, ${fail} failed`);
if (fail === 0) {
  console.log("Prerequisites look good. On Android: open the HTTPS URL in Chrome, then");
  console.log("use the Install app button in the app's install sheet, or menu (⋮) → Install app.");
  console.log("On iPhone: Safari → Share → Add to Home Screen.");
  console.log("Phone testing: serve HTTPS — e.g. `npm run dev:https` or an HTTPS tunnel");
  console.log("(`cloudflared tunnel --url http://localhost:3000`) — a phone cannot install from");
  console.log("http://<LAN-IP>. Full guide: docs/pwa-mobile.md. Deep check: `npm run smoke:pwa`.");
} else {
  console.log("Fix the FAIL lines above — Chrome on Android will not offer installation until they pass.");
}
return fail;
}

main()
  .then((failed) => {
    process.exitCode = failed ? 1 : 0;
  })
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
