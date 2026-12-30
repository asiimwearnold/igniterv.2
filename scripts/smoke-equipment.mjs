/**
 * Smoke test: the equipment page is a parts store, not a rental catalog.
 * Checks the data model (fitment + import fields, no rental fields), store
 * facets, parts-only copy, part illustrations, store detail page, bookings
 * guard, dashboard save round-trip and the seller-publish path.
 *
 * Usage:
 *   npm run build && npx next start -p 3011 && node scripts/smoke-equipment.mjs
 */
const BASE = process.env.SMOKE_BASE ?? "http://localhost:3011";
const PASSWORD = "IgniteTest2026!";

const results = [];
let failed = 0;

function check(name, ok, detail = "") {
  results.push(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failed += 1;
}

async function get(path, cookie = "") {
  const res = await fetch(`${BASE}${path}`, {
    redirect: "follow",
    headers: cookie ? { cookie } : undefined,
  });
  const type = res.headers.get("content-type") ?? "";
  return { status: res.status, type, text: await res.text() };
}

async function login(email) {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  if (!res.ok) return "";
  const list = res.headers.getSetCookie?.() ?? [res.headers.get("set-cookie") ?? ""];
  return list.map((c) => c.split(";")[0].trim()).filter(Boolean).join("; ");
}

// ── 1. Equipment API shape ──────────────────────────────────────────────────
const EQUIPMENT = await get("/api/equipment");
let items = [];
try {
  items = JSON.parse(EQUIPMENT.text);
} catch {
  items = [];
}
check("/api/equipment: HTTP 200 array", EQUIPMENT.status === 200 && Array.isArray(items));
check("/api/equipment: 20 parts", items.length === 20, `${items.length} items`);

const categories = [
  "exterior", "lighting", "bumpers", "tyres", "wheel-caps",
  "engine-parts", "interior", "electronics", "tools", "car-care",
];
const foundCategories = new Set(items.map((i) => i.category));
check(
  "all 10 part categories populated",
  categories.every((c) => foundCategories.has(c)),
  [...foundCategories].join(", "),
);
const missingFitment = items.filter(
  (i) =>
    !i.vehicleType ||
    !i.vehicleMake ||
    !i.yearFrom ||
    !i.yearTo ||
    !i.importDate ||
    !i.partNumber ||
    (i.vehicleMake !== "Universal" && !i.vehicleModel),
);
check(
  "every part has type/make/model/years/import/part number",
  missingFitment.length === 0,
  missingFitment.map((i) => i.id).join(", "),
);
const rentalFields = ["listingMode", "dailyRate", "weeklyRate", "rentalDeposit", "inspection"];
check(
  "no rental/inspection fields on equipment",
  items.every((i) => rentalFields.every((k) => !(k in i))),
);
const nonPartImages = items.filter((i) => !i.imageUrl.startsWith("/uploads/equipment/"));
check(
  "every part uses a /uploads/equipment/ illustration",
  nonPartImages.length === 0,
  nonPartImages.map((i) => i.id).join(", "),
);

// ── 2. /equipment SSR page ──────────────────────────────────────────────────
const equipmentPage = await get("/equipment");
const html = equipmentPage.text;
check("/equipment: HTTP 200", equipmentPage.status === 200);
for (const summary of [
  "Category", "Vehicle type", "Car make", "Model", "Model year",
  "Condition", "Price", "Import date",
]) {
  check(`/equipment: facet "${summary}"`, html.includes(`<summary>${summary}</summary>`));
}
for (const forbidden of [
  "For Rent", "Daily rate", "Inspected cars only", "Listing type", "Rent from",
]) {
  check(`/equipment: no "${forbidden}"`, !html.includes(forbidden));
}
for (const label of [
  "Car Lights", "Bumpers &amp; Grilles", "Tyres", "Wheel Caps &amp; Rims",
  "Engine Parts", "Exterior &amp; Trim", "Interior &amp; Comfort",
  "Electronics &amp; Audio", "Tools &amp; Recovery", "Car Care",
]) {
  check(`/equipment: category "${label}"`, html.includes(label));
}
const fitLines = (html.match(/Fits /g) ?? []).length;
check("/equipment: fitment lines on cards", fitLines >= 20, `${fitLines} "Fits" lines`);
check("/equipment: import recency sort offered", html.includes("Newest imports"));
check(
  "/equipment: buy-only CTA (no rent CTA on parts)",
  html.includes("View &amp; buy") && !html.includes("Rent from"),
);
check("/equipment: stock line", html.includes("In stock ·"));
check(
  "/equipment: no car seed photos",
  !html.includes("/uploads/seed/") && !html.includes("%2Fuploads%2Fseed%2F"),
);
const imgMatch = html.match(/\/_next\/image\?url=[^"\\ ]+/);
if (imgMatch) {
  const url = imgMatch[0].replaceAll("&amp;", "&");
  const img = await fetch(`${BASE}${url}`);
  const type = img.headers.get("content-type") ?? "";
  check(
    "/equipment: SVG illustration served by image optimizer",
    img.status === 200 && type.includes("svg"),
    `HTTP ${img.status} ${type}`,
  );
} else {
  check("/equipment: optimized illustration URL present", false);
}

// ── 3. Part detail page ────────────────────────────────────────────────────
const listingLink = html.match(/href="(\/listings\/[^"]+)"/);
if (!listingLink) {
  check("/equipment: listing link found", false);
} else {
  const slug = listingLink[1];
  const detail = await get(slug);
  const d = detail.text;
  check(`${slug}: HTTP 200`, detail.status === 200);
  for (const text of [
    "Back to parts store", "Fitment:", "Fits", "Model years", "Part no.",
    "Imported", "Origin", "Warranty", "Add to cart", "In Stock",
  ]) {
    check(`${slug}: shows "${text}"`, d.includes(text));
  }
  check(`${slug}: no "Book rental"`, !d.includes("Book rental"));
  check(`${slug}: no "For Rent"`, !d.includes("For Rent"));
}

// ── 4. Marketplace still mixes cars + parts with car rent behavior ──────────
const marketplace = await get("/marketplace");
const m = marketplace.text;
check("/marketplace: HTTP 200", marketplace.status === 200);
check("/marketplace: Listing type facet kept for cars", m.includes("<summary>Listing type</summary>"));
check("/marketplace: car rent price line kept", m.includes("Rent from"));
check("/marketplace: car sale filter kept", m.includes("For sale"));
check("/marketplace: parts tab present", m.includes("Car parts &amp; accessories"));
check("/marketplace: parts listed alongside cars", m.includes("Tail Light Cluster"));

// ── 5. Bookings API rejects part rentals ───────────────────────────────────
const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
const dayAfter = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
const bookingRes = await fetch(`${BASE}/api/bookings`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    kind: "equipment_rental",
    itemId: "eq-tyre-set",
    customerName: "Smoke Test",
    phone: "+256700000000",
    startDate: tomorrow,
    endDate: dayAfter,
  }),
});
const bookingJson = await bookingRes.json().catch(() => ({}));
check(
  "bookings: equipment rental rejected (400)",
  bookingRes.status === 400 && String(bookingJson.error).includes("not rented"),
  `${bookingRes.status} ${bookingJson.error ?? ""}`,
);

// ── 6. Dashboard equipment save round-trip (fitment fields) ────────────────
const adminCookie = await login("admin@test.igniterv.co.ug");
check("admin sign-in", adminCookie.length > 0);
const tempId = "test-eq-smoke-1";
const saveRes = await fetch(`${BASE}/api/dashboard/equipment`, {
  method: "POST",
  headers: { "content-type": "application/json", cookie: adminCookie },
  body: JSON.stringify({
    id: tempId,
    name: "Smoke Test Fog Lamp",
    subtitle: "Smoke test · removable",
    category: "lighting",
    condition: "new",
    brand: "SmokeParts",
    partNumber: "SMK-FOG-1",
    vehicleType: "SUV",
    vehicleMake: "Toyota",
    vehicleModel: "RAV4",
    yearFrom: 2016,
    yearTo: 2021,
    importDate: "2026-11-01",
    countryOfOrigin: "Japan",
    warranty: "6 months",
    fitmentNotes: "Smoke test fitment note",
    price: "UGX 123,000",
    priceValue: 123000,
    specs: ["Smoke spec"],
    imageUrl: "/uploads/equipment/part-generic.svg",
    stock: 1,
    available: true,
    featured: false,
  }),
});
const saved = await saveRes.json().catch(() => ({}));
check(
  "dashboard: save equipment with fitment/import fields (201)",
  saveRes.status === 201 &&
    saved.vehicleMake === "Toyota" &&
    saved.partNumber === "SMK-FOG-1" &&
    saved.importDate === "2026-11-01" &&
    saved.category === "lighting",
  `${saveRes.status} ${saved.error ?? ""}`,
);
const delRes = await fetch(`${BASE}/api/dashboard/equipment?id=${tempId}`, {
  method: "DELETE",
  headers: { cookie: adminCookie },
});
check("dashboard: delete test equipment", delRes.status === 200);

// ── 7. Seller submits a part → ops publishes → appears in the store ────────
const sellRes = await fetch(`${BASE}/api/sell`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    kind: "equipment",
    name: "Smoke Test Tail Light",
    category: "lighting",
    condition: "new",
    brand: "SmokeParts",
    partNumber: "SMK-TL-9",
    vehicleType: "SUV",
    vehicleMake: "Toyota",
    vehicleModel: "RAV4",
    yearFrom: 2016,
    yearTo: 2021,
    importDate: "2026-11-01",
    countryOfOrigin: "Japan",
    warranty: "6 months",
    priceValue: 123000,
    sellerName: "Smoke Seller",
    phone: "+256700000001",
  }),
});
const sold = await sellRes.json().catch(() => ({}));
check(
  "sell: part request accepted (201)",
  sellRes.status === 201 && Boolean(sold.id),
  `${sellRes.status} ${sold.error ?? ""}`,
);

const opsCookie = await login("ops@test.igniterv.co.ug");
check("ops sign-in", opsCookie.length > 0);
const publishRes = await fetch(`${BASE}/api/dashboard/sell-requests`, {
  method: "PATCH",
  headers: { "content-type": "application/json", cookie: opsCookie },
  body: JSON.stringify({ id: sold.id, action: "publish" }),
});
const published = await publishRes.json().catch(() => ({}));
check(
  "sell: ops publishes part without inspection gate",
  publishRes.status === 200 && Boolean(published.publishedId),
  `${publishRes.status} ${published.error ?? ""}`,
);
if (published.publishedId) {
  const after = await get("/api/equipment");
  const store = JSON.parse(after.text);
  const entry = store.find((i) => i.id === published.publishedId);
  check(
    "sell: published part carries fitment + import + category",
    Boolean(entry) &&
      entry.category === "lighting" &&
      entry.vehicleMake === "Toyota" &&
      entry.vehicleModel === "RAV4" &&
      entry.yearFrom === 2016 &&
      entry.partNumber === "SMK-TL-9" &&
      entry.importDate === "2026-11-01" &&
      !("inspection" in entry) &&
      !("dailyRate" in entry),
    entry ? `${entry.name} — ${entry.subtitle}` : "missing",
  );
  // Cleanup: take it offline, then delete the request (and its listing).
  await fetch(`${BASE}/api/dashboard/sell-requests`, {
    method: "PATCH",
    headers: { "content-type": "application/json", cookie: opsCookie },
    body: JSON.stringify({ id: sold.id, action: "unpublish" }),
  });
  await fetch(
    `${BASE}/api/dashboard/sell-requests?id=${encodeURIComponent(sold.id)}`,
    { method: "DELETE", headers: { cookie: opsCookie } },
  );
}

// ── 8. Car swap: validation, staff actions (publish refused, close) ───────
const badSwapRes = await fetch(`${BASE}/api/sell`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    kind: "swap",
    name: "Smoke Swap Car",
    category: "suv",
    condition: "used",
    year: 2018,
    priceValue: 38000000,
    sellerName: "Smoke Swapper",
    phone: "+256700000002",
  }),
});
check(
  "swap: request without a swap target is refused (400)",
  badSwapRes.status === 400,
  `${badSwapRes.status}`,
);

const swapRes = await fetch(`${BASE}/api/sell`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    kind: "swap",
    name: "Smoke Swap Car",
    category: "suv",
    condition: "used",
    year: 2018,
    priceValue: 38000000,
    swapFor: "Toyota Premio 2016 or newer, automatic",
    swapBudget: 8000000,
    paymentOptions: ["cash", "card"],
    sellerName: "Smoke Swapper",
    phone: "+256700000002",
  }),
});
const swapped = await swapRes.json().catch(() => ({}));
check(
  "swap: request accepted (201)",
  swapRes.status === 201 && Boolean(swapped.id),
  `${swapRes.status} ${swapped.error ?? ""}`,
);

if (swapped.id) {
  const srList = await fetch(`${BASE}/api/dashboard/sell-requests`, {
    headers: { cookie: opsCookie },
  });
  const srJson = await srList.json().catch(() => []);
  const sr = (Array.isArray(srJson) ? srJson : []).find((r) => r.id === swapped.id);
  check(
    "swap: admin list shows kind, target and payment options",
    Boolean(sr) &&
      sr.kind === "swap" &&
      sr.swapFor === "Toyota Premio 2016 or newer, automatic" &&
      Array.isArray(sr.paymentOptions) &&
      sr.paymentOptions.includes("card"),
    sr ? `${sr.kind} / ${sr.swapFor}` : "missing",
  );

  const pubSwap = await fetch(`${BASE}/api/dashboard/sell-requests`, {
    method: "PATCH",
    headers: { "content-type": "application/json", cookie: opsCookie },
    body: JSON.stringify({ id: swapped.id, action: "publish" }),
  });
  check(
    "swap: staff cannot publish a swap request (400)",
    pubSwap.status === 400,
    `${pubSwap.status}`,
  );

  const closeSwap = await fetch(`${BASE}/api/dashboard/sell-requests`, {
    method: "PATCH",
    headers: { "content-type": "application/json", cookie: opsCookie },
    body: JSON.stringify({ id: swapped.id, action: "close" }),
  });
  const closedSwap = await closeSwap.json().catch(() => ({}));
  check(
    "swap: staff marks handled (closed)",
    closeSwap.status === 200 && closedSwap.request?.status === "closed",
    `${closeSwap.status}`,
  );

  await fetch(
    `${BASE}/api/dashboard/sell-requests?id=${encodeURIComponent(swapped.id)}`,
    { method: "DELETE", headers: { cookie: opsCookie } },
  );
}

console.log(results.join("\n"));
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);


