/**
 * Smoke test: every user-facing catalog/content page renders the shared sidebar
 * (Explore department links + page section anchors where applicable) and the
 * old horizontal department pill rail is gone.
 *
 * Usage:
 *   npm run build && npx next start -p 3011
 *   node scripts/smoke-sidebar.mjs            # SMOKE_BASE=http://localhost:3011
 */
const BASE = process.env.SMOKE_BASE ?? "http://localhost:3011";

const EXPLORE_HREFS = [
  '/marketplace"',
  '/marketplace?mode=buy"',
  '/rent"',
  '/equipment"',
  '/mechanics"',
  '/hosts"',
  '/sell"',
  '/partners"',
  '/account"',
];

/** Pages with "On this page" anchor links. */
const sectionPages = [
  {
    path: "/hosts",
    ids: ['id="host-calc"', 'id="host-plans"', 'id="apply"', 'id="host-faq"'],
  },
  {
    path: "/partners",
    ids: ['id="who-can-join"', 'id="partner-apply"', 'id="approved-partners"'],
  },
  { path: "/sell", ids: ['id="sell-form"', 'id="sell-steps"'] },
  { path: "/services", ids: ['id="services"', 'id="services-cta"'] },
  { path: "/school", ids: ['id="school-packages"', 'id="school-enroll"'] },
  {
    path: "/licenses",
    ids: ['id="license-steps"', 'id="license-faq"', 'id="license-apply"'],
  },
  {
    path: "/contact",
    ids: ['id="contact-channels"', 'id="contact-form"', 'id="contact-visit"'],
  },
];

/** Catalog pages: filter sidebar + Explore block. */
const catalogPages = ["/marketplace", "/rent", "/equipment", "/mechanics"];

/** Account/transaction pages: Explore block wrapper. */
const wrappedPages = ["/cart", "/checkout", "/compare", "/account"];

const results = [];
let failed = 0;

function check(name, ok, detail = "") {
  results.push(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` â€” ${detail}` : ""}`);
  if (!ok) failed += 1;
}

async function get(path, cookie = "") {
  const res = await fetch(`${BASE}${path}`, {
    redirect: "follow",
    headers: cookie ? { cookie } : undefined,
  });
  return { status: res.status, html: await res.text() };
}

/** Sign in as the seeded test buyer so /account does not redirect to /login. */
async function customerCookie() {
  const res = await fetch(`${BASE}/api/auth/customer/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      email: "buyer@test.igniterv.co.ug",
      password: "IgniteTest2026!",
    }),
  });
  if (!res.ok) return "";
  const list =
    typeof res.headers.getSetCookie === "function"
      ? res.headers.getSetCookie()
      : [res.headers.get("set-cookie") ?? ""];
  return list
    .map((c) => c.split(";")[0].trim())
    .filter(Boolean)
    .join("; ");
}

function commonChecks(label, html) {
  check(`${label}: no legacy dept-rail`, !html.includes("dept-rail"));
  const exploreCount = EXPLORE_HREFS.filter((h) => html.includes(`href="${h}`)).length;
  check(
    `${label}: Explore links (${exploreCount}/${EXPLORE_HREFS.length})`,
    exploreCount === EXPLORE_HREFS.length,
  );
  check(`${label}: sidebar <aside> present`, html.includes('class="mp-sidebar'));
  check(`${label}: mobile filter button present`, html.includes("mp-filters-btn"));
}

// 1. Catalog pages: shared sidebar with facets + Explore.
for (const path of catalogPages) {
  const { status, html } = await get(path);
  check(`${path}: HTTP ${status}`, status === 200);
  commonChecks(path, html);
  check(`${path}: <summary>Explore</summary>`, html.includes(">Explore</summary>"));
}

// 2. Content pages: "On this page" anchors + Explore + matching ids.
for (const page of sectionPages) {
  const { status, html } = await get(page.path);
  check(`${page.path}: HTTP ${status}`, status === 200);
  commonChecks(page.path, html);
  check(`${page.path}: Page menu aside`, html.includes('aria-label="Page menu"'));
  check(
    `${page.path}: mobile Sections toggle`,
    html.includes("mp-filters-btn") && html.includes(">Sections<"),
  );
  check(`${page.path}: On this page`, html.includes(">On this page</summary>"));
  for (const id of page.ids) {
    check(`${page.path}: anchor target ${id}`, html.includes(id));
  }
}

// 3. Wrapped account/transaction pages: Explore block.
const cookie = await customerCookie();
check("test buyer sign-in for /account", cookie.length > 0);
for (const path of wrappedPages) {
  const { status, html } = await get(path, path === "/account" ? cookie : "");
  check(`${path}: HTTP ${status}`, status === 200);
  commonChecks(path, html);
  check(`${path}: Page menu aside`, html.includes('aria-label="Page menu"'));
  check(
    `${path}: mobile Sections toggle`,
    html.includes("mp-filters-btn") && html.includes(">Sections<"),
  );
}

// 4. Listing detail: sidebar wraps the detail page.
{
  const { status, html } = await get("/marketplace");
  check(`/marketplace: HTTP ${status}`, status === 200);
  const match = html.match(/href="(\/listings\/[^"]+)"/);
  if (!match) {
    check("listing detail: slug found on /marketplace", false);
  } else {
    const slug = match[1].replaceAll("&amp;", "&");
    const detail = await get(slug);
    check(`${slug}: HTTP ${detail.status}`, detail.status === 200);
    commonChecks(slug, detail.html);
    check(`${slug}: Page menu aside`, detail.html.includes('aria-label="Page menu"'));
    check(
      `${slug}: mobile Sections toggle`,
      detail.html.includes("mp-filters-btn") && detail.html.includes(">Sections<"),
    );
  }
}

console.log(results.join("\n"));
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);

