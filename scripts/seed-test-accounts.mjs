// Seeds demo/test accounts + records for every Ignite RV workflow (v1.0 QA).
//
//   npm run seed:test-accounts            # create/reset test accounts + demo records
//   npm run seed:test-accounts -- --clean # remove ONLY test records (real data untouched)
//
// Idempotent: safe to re-run. Test records are identified by the email domain
// "@test.igniterv.co.ug", ids starting with "test-", and the demo mechanic id
// "mech-prov-tstme1". See docs/v1.0-user-flows-audit-and-plan.md § Test accounts.
import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";

const DATA = process.env.DATA_DIR ?? path.join(process.cwd(), "data");
fs.mkdirSync(DATA, { recursive: true });
const DOMAIN = "@test.igniterv.co.ug";
const TEST_PASSWORD = "IgniteTest2026!";
const CLEAN = process.argv.includes("--clean");

const read = (name, fallback) => {
  try { return JSON.parse(fs.readFileSync(path.join(DATA, name), "utf8")); }
  catch { return fallback; }
};
const write = (name, data) => fs.writeFileSync(path.join(DATA, name), JSON.stringify(data, null, 2));
const isTestEmail = (e) => String(e ?? "").toLowerCase().endsWith(DOMAIN);
const isTestId = (id) => String(id ?? "").startsWith("test-");
const now = new Date().toISOString();
const plusDays = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const passwordHash = bcrypt.hashSync(TEST_PASSWORD, 10);

function upsert(list, match, entry) {
  const idx = list.findIndex(match);
  if (idx >= 0) { list[idx] = { ...list[idx], ...entry }; return list[idx]; }
  list.push(entry);
  return entry;
}

if (CLEAN) {
  let removed = 0;
  const cleanList = (file, key, pred) => {
    const data = read(file, { [key]: [] });
    const list = data[key] ?? [];
    const kept = list.filter((item) => !pred(item));
    removed += list.length - kept.length;
    write(file, { ...data, [key]: kept });
  };
  cleanList("customers.json", "customers", (c) => isTestEmail(c.email));
  cleanList("agents.json", "agents", (a) => isTestEmail(a.email));
  cleanList("providers.json", "providers", (p) => isTestEmail(p.email));
  cleanList("mechanics.json", "mechanics", (m) => m.id === "mech-prov-tstme1");
  cleanList("sell-requests.json", "sellRequests", (r) => isTestId(r.id));
  cleanList("host-applications.json", "applications", (a) => isTestId(a.id));
  cleanList("mechanic-bookings.json", "bookings", (b) => isTestId(b.id));
  cleanList("bookings.json", "bookings", (b) => isTestId(b.id));
  cleanList("orders.json", "orders", (o) => isTestId(o.id));
  cleanList("store.json", "submissions", (s) => isTestId(s.id) || s.metadata?.test === "1" || isTestEmail(s.email));
  cleanList("enrollments.json", "enrollments", (e) => isTestId(e.id) || isTestEmail(e.email));
  console.log(`Removed ${removed} test record(s). Real data untouched.`);
  process.exit(0);
}

// ── Accounts: customers ─────────────────────────────────────────────────────
const customersData = read("customers.json", { customers: [] });
const customers = customersData.customers ?? [];
for (const c of [
  { id: "test-cust-buyer", name: "Test Buyer", email: `buyer${DOMAIN}`, phone: "+256700100001", purposes: ["buy_parts"] },
  { id: "test-cust-renter", name: "Test Renter", email: `renter${DOMAIN}`, phone: "+256700100002", purposes: ["rent", "mechanic_service"] },
  { id: "test-cust-seller", name: "Test Seller", email: `seller${DOMAIN}`, phone: "+256700100003", purposes: ["sell"] },
  { id: "test-cust-host", name: "Test Host Owner", email: `owner${DOMAIN}`, phone: "+256700100004", purposes: ["host"] },
  { id: "test-cust-student", name: "Test Student", email: `student${DOMAIN}`, phone: "+256700100005", purposes: ["driving_school", "license"] },
]) {
  upsert(customers, (x) => x.id === c.id || x.email === c.email, {
    ...c, passwordHash, createdAt: now, updatedAt: now,
  });
}
write("customers.json", { ...customersData, customers });

// ── Accounts: staff (agents) ────────────────────────────────────────────────
const agentsData = read("agents.json", { agents: [] });
const agents = agentsData.agents ?? [];
for (const a of [
  { id: "test-agent-admin", name: "Test Admin", email: `admin${DOMAIN}`, role: "admin", phone: "+256700100010" },
  { id: "test-agent-sales", name: "Test Sales Agent", email: `sales${DOMAIN}`, role: "sales_agent", phone: "+256700100011" },
  { id: "test-agent-ops", name: "Test Ops / Inspector", email: `ops${DOMAIN}`, role: "ops_agent", phone: "+256700100012" },
]) {
  upsert(agents, (x) => x.id === a.id || x.email === a.email, {
    ...a, passwordHash, active: true, createdAt: now,
  });
}
write("agents.json", { ...agentsData, agents });

// ── Accounts: partners (providers) ──────────────────────────────────────────
const providersData = read("providers.json", { providers: [] });
const providers = providersData.providers ?? [];
for (const p of [
  {
    id: "test-prov-mechanic", kind: "mechanic", businessName: "Test Garage Nakawa",
    contactName: "Test Mechanic", email: `mechanic${DOMAIN}`, phone: "+256700100021",
    location: "Nakawa, Kampala",
    description: "Demo garage for testing the mechanic partner workflow.",
    services: ["Full service & oil change", "Diagnostics & inspection", "Brakes & suspension"],
    priceFrom: 60000, status: "approved", publishedId: "mech-prov-tstme1",
    subscription: { plan: "direct", status: "active", currentPeriodEnd: new Date(Date.now() + 30 * 86400000).toISOString() },
    createdAt: now, updatedAt: now, reviewedAt: now,
  },
  {
    id: "test-prov-reseller", kind: "equipment_reseller", businessName: "Test Auto Parts & Gear",
    contactName: "Test Reseller", email: `reseller${DOMAIN}`, phone: "+256700100022",
    location: "Kikuubo, Kampala",
    description: "Demo reseller for testing the third-party vendor workflow.",
    services: ["Parts", "Tyres & Wheels", "Accessories"],
    priceFrom: 45000, status: "approved", createdAt: now, updatedAt: now, reviewedAt: now,
  },
  {
    id: "test-prov-instructor", kind: "driving_instructor", businessName: "Test Driving Academy",
    contactName: "Test Instructor", email: `instructor${DOMAIN}`, phone: "+256700100023",
    location: "Najjera, Kampala",
    description: "Demo instructor waiting for approval (test the Partners approval flow).",
    services: ["Learner lessons", "Defensive driving"],
    priceFrom: 80000, status: "pending", createdAt: now, updatedAt: now,
  },
]) {
  upsert(providers, (x) => x.id === p.id || x.email === p.email, { ...p, passwordHash });
}
write("providers.json", { ...providersData, providers });

// The approved mechanic partner's public directory record (id matches publishedId).
const mechanicsData = read("mechanics.json", { mechanics: [] });
const mechanics = mechanicsData.mechanics ?? [];
upsert(mechanics, (m) => m.id === "mech-prov-tstme1", {
  id: "mech-prov-tstme1", name: "Test Mechanic", garage: "Test Garage Nakawa",
  specialty: "Demo garage for testing the mechanic partner workflow",
  services: ["Full service & oil change", "Diagnostics & inspection", "Brakes & suspension"],
  location: "Nakawa, Kampala", rating: 0, reviews: 0, jobsDone: 0, priceFrom: 60000,
  phone: "+256700100021", available: true, featured: false, createdAt: now, updatedAt: now,
});
write("mechanics.json", { ...mechanicsData, mechanics });

// ── Demo workflow records ───────────────────────────────────────────────────
const cars = read("cars.json", { cars: [] }).cars ?? [];
const equipment = read("equipment.json", { equipment: [] }).equipment ?? [];
const rav4 = cars.find((c) => c.id === "rav4") ?? { dailyRate: 250000, rentalDeposit: 500000 };
const roofBox = equipment.find((e) => e.id === "eq-roof-box");
const jumpStarter = equipment.find((e) => e.id === "eq-jump-starter");

// Sell requests: one car waiting for the inspection gate, one equipment item.
const sellData = read("sell-requests.json", { sellRequests: [] });
const sellRequests = sellData.sellRequests ?? [];
for (const s of [
  {
    id: "test-sell-car-1", kind: "car", name: "Test Honda CR-V 2018", category: "suv",
    condition: "used", year: 2018, priceValue: 38000000, price: "UGX 38,000,000",
    description: "Demo car uploaded by Test Seller — publish it from Sell Requests to test the inspection gate.",
    sellerName: "Test Seller", phone: "+256700100003", email: `seller${DOMAIN}`,
    customerId: "test-cust-seller",
    status: "pending", createdAt: now, updatedAt: now,
  },
  {
    id: "test-sell-eq-1", kind: "equipment", name: "Test Roof Rack Bars", category: "exterior",
    condition: "new", priceValue: 180000, price: "UGX 180,000",
    brand: "Test Parts", partNumber: "TP-RRB-01", vehicleType: "SUV",
    vehicleMake: "Toyota", vehicleModel: "RAV4", yearFrom: 2016, yearTo: 2021,
    importDate: "2026-11-15", countryOfOrigin: "Japan", warranty: "6 months",
    description: "Demo equipment from Test Auto Parts & Gear — parts publish without an inspection gate.",
    sellerName: "Test Auto Parts & Gear", phone: "+256700100022", email: `reseller${DOMAIN}`,
    status: "pending", createdAt: now, updatedAt: now,
  },
]) {
  upsert(sellRequests, (x) => x.id === s.id, s);
}
write("sell-requests.json", { ...sellData, sellRequests });

// Host application waiting for the inspection + approval gate.
const hostData = read("host-applications.json", { applications: [] });
const hostApps = hostData.applications ?? [];
upsert(hostApps, (x) => x.id === "test-host-pending", {
  id: "test-host-pending", ownerName: "Test Host Owner", phone: "+256700100004",
  email: `owner${DOMAIN}`, customerId: "test-cust-host",
  planId: "steady", carName: "Test Host Land Cruiser Prado",
  carYear: 2019, carCategory: "suv", carCondition: "used", expectedDailyRate: 220000,
  hasInsurance: true, notes: "Demo host application — approve it to test the inspection gate.",
  status: "pending", createdAt: now, updatedAt: now,
});
write("host-applications.json", { ...hostData, applications: hostApps });

// Mechanic bookings: one drop-off job awaiting a repair report, one field/pickup job.
const mBookingsData = read("mechanic-bookings.json", { bookings: [] });
const mBookings = mBookingsData.bookings ?? [];
for (const b of [
  {
    id: "test-mbooking-1", mechanicId: "mech-prov-tstme1",
    mechanicName: "Test Mechanic (Test Garage Nakawa)", customerId: "test-cust-renter",
    customerName: "Test Renter", phone: "+256700100002", email: `renter${DOMAIN}`,
    vehicle: "Toyota RAV4 · UBD 111T", serviceType: "Full service & oil change",
    preferredDate: plusDays(2), preferredTime: "8am – 10am", serviceLocation: "drop_off",
    notes: "Demo booking — open Repair report to test the post-repair inspection gate.",
    status: "confirmed", createdAt: now, updatedAt: now,
  },
  {
    id: "test-mbooking-2", mechanicId: "mech-prov-tstme1",
    mechanicName: "Test Mechanic (Test Garage Nakawa)", customerId: "test-cust-buyer",
    customerName: "Test Buyer", phone: "+256700100001", email: `buyer${DOMAIN}`,
    vehicle: "Test Premio · UBE 222T", serviceType: "Diagnostics & inspection",
    preferredDate: plusDays(1), preferredTime: "10am – 12pm", serviceLocation: "pickup",
    notes: "Demo field job (mechanic must travel to the customer) — see dispatch plan in v1.0 doc.",
    status: "in_progress", createdAt: now, updatedAt: now,
  },
]) {
  upsert(mBookings, (x) => x.id === b.id, b);
}
write("mechanic-bookings.json", { ...mBookingsData, bookings: mBookings });

// Rental booking for the test renter (future dates so it never blocks real bookings).
const bookingsData = read("bookings.json", { bookings: [] });
const bookings = bookingsData.bookings ?? [];
const rentalDays = 3;
const rentalTotal = Math.round((rav4.dailyRate ?? 250000) * rentalDays);
upsert(bookings, (x) => x.id === "test-booking-1", {
  id: "test-booking-1", kind: "car_rental", itemId: "rav4", itemName: rav4.name ?? "Toyota RAV4",
  customerId: "test-cust-renter", customerName: "Test Renter", phone: "+256700100002",
  email: `renter${DOMAIN}`, startDate: plusDays(10), endDate: plusDays(12), days: rentalDays,
  dailyRate: rav4.dailyRate ?? 250000, total: rentalTotal,
  deposit: rav4.rentalDeposit ?? 500000, pickupLocation: "Nakawa showroom",
  notes: "Demo rental booking.", status: "pending", createdAt: now, updatedAt: now,
});
write("bookings.json", { ...bookingsData, bookings });

// Equipment order request for the test buyer (dashboard → Orders).
const ordersData = read("orders.json", { orders: [] });
const orders = ordersData.orders ?? [];
const orderItems = [roofBox, jumpStarter].filter(Boolean).map((e) => ({
  listingId: e.id, kind: "equipment", name: e.name, imageUrl: e.imageUrl,
  unitPrice: e.priceValue, quantity: 1, lineTotal: e.priceValue,
}));
upsert(orders, (x) => x.id === "test-order-1", {
  id: "test-order-1", customerId: "test-cust-buyer", customerName: "Test Buyer",
  phone: "+256700100001", items: orderItems,
  total: orderItems.reduce((sum, i) => sum + i.lineTotal, 0),
  fulfilment: "delivery", deliveryAddress: "Test Address, Ntinda, Kampala",
  notes: "Demo order — note: orders currently create NO ticket/notification (see audit).",
  status: "requested", createdAt: now, updatedAt: now,
});
write("orders.json", { ...ordersData, orders });

// Lead/ticket rows exactly where the real APIs would create them
// (orders intentionally omitted — that gap is an audit finding).
const storeData = read("store.json", { submissions: [], licenseApplications: [] });
const submissions = storeData.submissions ?? [];
for (const s of [
  {
    id: "test-sub-sell-car", type: "sell_item", role: "customer", name: "Test Seller",
    phone: "+256700100003", email: `seller${DOMAIN}`,
    message: "Wants to sell a car: Test Honda CR-V 2018 — asking UGX 38,000,000.",
    metadata: { sellRequestId: "test-sell-car-1", kind: "car", item: "Test Honda CR-V 2018", test: "1" },
    status: "new", createdAt: now, source: "website",
  },
  {
    id: "test-sub-sell-eq", type: "sell_item", role: "customer", name: "Test Auto Parts & Gear",
    phone: "+256700100022", email: `reseller${DOMAIN}`,
    message: "Wants to sell equipment: Test Roof Rack Bars — asking UGX 180,000.",
    metadata: { sellRequestId: "test-sell-eq-1", kind: "equipment", test: "1" },
    status: "new", createdAt: now, source: "website",
  },
  {
    id: "test-sub-host", type: "host_application", role: "fleet_client", name: "Test Host Owner",
    phone: "+256700100004", email: `owner${DOMAIN}`,
    message: "Wants to rent out Test Host Land Cruiser Prado on the Steady plan (~UGX 220,000/day).",
    metadata: { hostApplicationId: "test-host-pending", plan: "Steady", test: "1" },
    status: "new", createdAt: now, source: "website",
  },
  {
    id: "test-sub-provider", type: "provider_application", role: "partner", name: "Test Instructor",
    phone: "+256700100023", email: `instructor${DOMAIN}`,
    message: "Applied to join as Driving Instructor — Test Driving Academy (Najjera, Kampala).",
    metadata: { providerId: "test-prov-instructor", kind: "driving_instructor", test: "1" },
    status: "new", createdAt: now, source: "website",
  },
  {
    id: "test-sub-mbooking-1", type: "mechanic_booking", role: "customer", name: "Test Renter",
    phone: "+256700100002", email: `renter${DOMAIN}`,
    message: "Mechanic booking: Full service & oil change for Toyota RAV4 · UBD 111T — drop off.",
    metadata: { mechanicBookingId: "test-mbooking-1", test: "1" },
    status: "new", createdAt: now, source: "website",
  },
  {
    id: "test-sub-mbooking-2", type: "mechanic_booking", role: "customer", name: "Test Buyer",
    phone: "+256700100001", email: `buyer${DOMAIN}`,
    message: "Mechanic booking: Diagnostics & inspection for Test Premio · UBE 222T — pickup (field job).",
    metadata: { mechanicBookingId: "test-mbooking-2", test: "1" },
    status: "new", createdAt: now, source: "website",
  },
  {
    id: "test-sub-booking", type: "rental_booking", role: "customer", name: "Test Renter",
    phone: "+256700100002", email: `renter${DOMAIN}`,
    message: `Car rental: ${rav4.name ?? "Toyota RAV4"} — ${plusDays(10)} to ${plusDays(12)} (3 days).`,
    metadata: { bookingId: "test-booking-1", test: "1" },
    status: "new", createdAt: now, source: "website",
  },
]) {
  upsert(submissions, (x) => x.id === s.id, s);
}
// School enrolment for the student account (account → School tab).
upsert(submissions, (x) => x.id === "test-sub-enroll", {
  id: "test-sub-enroll", type: "enrollment", role: "student", name: "Test Student",
  customerId: "test-cust-student", phone: "+256700100005", email: `student${DOMAIN}`,
  message: "Preferred schedule: weekday mornings.",
  metadata: { package: "Standard Package", test: "1" },
  status: "contacted", createdAt: now, source: "website",
});
// Licence application for the student account (account → Licence tab).
const licenses = storeData.licenseApplications ?? [];
upsert(licenses, (x) => x.id === "test-license-1", {
  id: "test-license-1", customerId: "test-cust-student", name: "Test Student",
  phone: "+256700100005", email: `student${DOMAIN}`, nationalId: "CM000000000001",
  licenseType: "learner", stage: "documents_review",
  documents: { nationalId: true, passportPhotos: true, medicalCertificate: false, learnerPermit: false },
  notes: "Demo licence application for the student account.", createdAt: now, updatedAt: now,
});
write("store.json", { ...storeData, submissions, licenseApplications: licenses });

// Real driving-school enrolment (2/21 steps done) for the account School tab
// and the staff Students panel. The enrolment API reads enrollments.json.
const stdPath = [
  { id: "standard-s1" },
  { id: "standard-s2" },
  ...Array.from({ length: 16 }, (_, i) => ({ id: `standard-s${i + 3}` })),
  { id: "standard-s19" },
  { id: "standard-s20" },
  { id: "standard-s21" },
];
const enrollmentsData = read("enrollments.json", { enrollments: [] });
const enrollments = enrollmentsData.enrollments ?? [];
upsert(enrollments, (x) => x.id === "test-enroll-standard", {
  id: "test-enroll-standard",
  customerId: "test-cust-student",
  name: "Test Student",
  phone: "+256700100005",
  email: `student${DOMAIN}`,
  courseId: "standard",
  courseName: "Standard Package ★",
  status: "active",
  steps: stdPath.map((s, i) => ({
    stepId: s.id,
    status: i < 2 ? "completed" : "not_started",
    completedAt: i < 2 ? now : undefined,
  })),
  startedAt: now,
  updatedAt: now,
});
write("enrollments.json", { ...enrollmentsData, enrollments });

// ── Summary ─────────────────────────────────────────────────────────────────
console.log("Seeded test accounts (password for every @test.igniterv.co.ug account):");
console.log(`  ${TEST_PASSWORD}`);
console.log("Customers:  buyer@ / renter@ / seller@ / owner@ / student@test.igniterv.co.ug");
console.log("Staff:      admin@ (admin) / sales@ (sales_agent) / ops@ (ops_agent) test.igniterv.co.ug  (/dashboard/login)");
console.log("Partners:   mechanic@ (approved) / reseller@ (approved) / instructor@ (pending)  (/partner/login)");
console.log("Also seeded: 2 sell requests, 1 host application, 2 mechanic bookings, 1 rental booking, 1 order, 1 school enrolment, 1 licence application, lead tickets.");
console.log("Run with --clean to remove all test records.");



