# Roles, access and flow review: Ignite RV

I logged in as every seeded role (admin, sales agent, ops agent, buyer, seller, host owner, renter, student, mechanic, equipment reseller, instructor) on a production build, opened every dashboard/account/partner page, and called every `/api/dashboard/*`, `/api/partner/*` and `/api/account/*` endpoint with each account (reads, plus writes with an empty body: **403 = blocked**, **400/404 = the guard let the request through**).

## 1. Who exists today

| Identity | Login page | Session | What it is |
|---|---|---|---|
| Customer (buyer, seller, host, renter, student) | `/login` | customer cookie | One account type. What it sees depends on the "purposes" ticked at sign-up. |
| Partner (mechanic, equipment reseller, driving instructor) | `/partner/login` | partner cookie | A **separate** email + password store. `mechanic@` cannot sign in as a customer. |
| Staff: Admin, Sales agent, Ops agent | `/dashboard/login` | staff cookie | Three roles inside one dashboard. |

The three sessions are properly separated: customers and partners get 401 on every staff API, and staff cannot open `/account` or `/partner`. **That part is sound.** The problems are inside the staff roles and in how partners and customers relate.

## 2. What the three staff roles can really do (tested)

Navigation shows each role a short menu. The server does not agree with that menu.

| Area | Sales: sees in menu | Sales: can read (API) | Sales: can write | Ops: sees in menu | Ops: can read (API) | Ops: can write |
|---|---|---|---|---|---|---|
| Leads (tickets) | Yes | Yes (own + unassigned) | Yes | **No** | **Yes** | No (403) |
| Customers (all phones/emails) | Yes | Yes | n/a | Yes | Yes | n/a |
| Rental bookings | No | **Yes** | No | Yes | Yes | Yes |
| Orders | No | **Yes** | No | Yes | Yes | Yes |
| Mechanic bookings, Hosts, Partners, Sell requests | No | **Yes** | No | Yes | Yes | Yes |
| Licences | **Yes** | Yes | **No (403)** | Yes | Yes | Yes |
| Students / enrolments | No | **Yes** | **Yes** (progress) | Yes | Yes | Yes |
| Inventory + equipment (create/edit/price) | Yes | Yes | **Yes** | Yes | Yes | Yes |
| Payments | No | No | No | Yes | Yes | **Yes** (confirm/refund) |
| Payouts | No | No | No | Yes | Yes | No (admin only) |
| Assign leads, Agents, Call log, Audit | No | No | No | No | No | No (admin only) |

Admin can do everything.

## 3. Inconsistencies found

**A. The menu hides things the server still allows.**
1. Only `/dashboard/agents` has a page-level guard. Every other staff page renders for every staff role if you type the URL. A sales agent can open Rental Bookings and see customers, phone numbers and booking revenue.
2. A sales agent who opens `/dashboard/payments` sees **"No payments yet."** The API said 403 and the panel swallowed it. That is a lie, not "no access".
3. The dashboard home is always the Leads list. Ops has no Leads in the menu but lands on it anyway, and can read every lead.
4. Sales is shown **Licences** but every action returns 403. It is a read-only page with no sign that it is read-only.

**B. Roles are not separated by job.**
5. Any staff role can create and edit inventory and equipment (price, availability). Only deleting is admin. Sales can therefore change a car's price. Ops can mark payments received or refunded, and only payouts are admin-only.
6. Sales can change a student's progress (`PATCH /api/dashboard/enrollments/[id]`) although Students is not in their menu.
7. Every staff role sees **all customers**, with phone and email and what they signed up for.

**C. One thing, two inboxes, no owner.**
8. A sell request, host application, partner application, mechanic booking, rental booking, order or enrolment becomes a **lead ticket** (sales inbox) **and** a request in its own ops panel. The same item has two statuses (the Leads card shows "Pending review" from the ops side). Sales cannot approve it and ops cannot see the lead activity, so nobody owns the item from start to finish.
9. Leads are visible to every sales agent when unassigned, and any of them can act on it. Only admin can assign. There is no "claim this lead".

**D. Students and instructors don't line up.**
10. The student's path says practical lessons are completed by an instructor, but instructors cannot do anything: the instructor portal has **Overview and Profile only**. Today only staff can complete lessons, including sales (item 6).

**E. Customer accounts show different products to different people.**
11. What a customer sees is decided by checkboxes ticked at sign-up. A seller sees only *My listings* and *Profile* (no Saved items, no way to buy back). A student sees *School, Licence, Profile* only. A buyer sees Orders, Enquiries, Bookings, Saved. A person who wants to buy and sell must remember to edit purposes. These should come from what the person **does**, not what they ticked once.

**F. Three logins for one person.**
12. A mechanic who also buys parts needs two accounts (customer and partner) with separate passwords. Partner registration optionally links to a customer id, but the partner login does not use it. The public footer also shows "Partner login" and "Staff login" to every visitor.

## 4. The role model to implement

**Principle: each role owns a job, sees only what that job needs, and every screen says what it can and cannot do.**

### Customer (one account, no purposes checkboxes)
Always: Shop, Cart, Orders, Saved, Profile. Added automatically when the person does something:
- placed an enquiry or booking → *Enquiries / Bookings*
- listed a car or part → *My listings*
- applied to host → *Hosting*
- enrolled → *School* (a **student is just a customer with an enrolment**) and *Licence* once an application exists

Remove "purposes" from sign-up. Keep one optional question ("What brings you here?") only to pick the first tab to show.

### Partner (business tools only, separate portal)
- Mechanic: Requests (accept / decline / complete), Profile, Payouts.
- Equipment reseller: Listings, Orders, Payouts, Profile (unchanged).
- Driving instructor: **Students** (only the ones assigned to them), Today's lessons, Mark lesson complete, Profile. Add this; it is the missing half of the school flow.

### Staff

| Role | Owns | Can view | Can change |
|---|---|---|---|
| **Admin** | The business | Everything | Everything; assigns leads; manages agents; payouts; refunds |
| **Sales agent** | Leads and customers (talk, quote, follow up, close) | Own + unassigned leads; customers (name, phone, interests); inventory and equipment **read-only** to quote; licence and student status read-only | Lead status, notes, follow-ups, calls; can **claim** an unassigned lead |
| **Ops agent** | Fulfilment (get it done) | Bookings, orders, mechanic bookings, sell requests, hosts, partners, licences, students, inventory | Confirm / complete requests; inspect and publish listings; edit inventory and equipment; advance licence stages; assign instructors; confirm manual payments |

Decisions I recommend (tell me if you disagree before building): **refunds and payouts are admin-only**; **price changes on a live listing need ops or admin**; **sales never edits fulfilment records**.

### What becomes a lead and what does not
| Submission type | Goes to |
|---|---|
| car enquiry, test drive, financing, trade-in, insurance, fleet, corporate training, general lead | **Sales inbox** |
| licence help, enrolment | Sales (first contact), then ops/instructor |
| order, rental booking, mechanic booking | **Ops queue** (sales sees a read-only reference on the customer) |
| sell listing, host application, partner application | **Ops queue** (review/inspection) |

A sales agent can **escalate** a lead to ops with a note. An ops agent can **hand back** a request to sales. Each item has one owner at a time, shown on the card.

## 5. Tasks for the local AI

### How to work
1. Read `AGENTS.md` first. Check `node_modules/next/dist/docs/` before using a Next API.
2. One task at a time. After each: `npm run typecheck`, `npm run lint`, `npm run build`, report, then stop.
3. Read each file before editing. Give complete files. Do not break the desktop dashboard.
4. If you cannot run something, say so. Do not claim it works.

### Task 1: one permission table
Create `src/lib/permissions.ts` with `can(role, resource, action)` where resource is one of `leads, customers, bookings, orders, mechanic_bookings, hosts, partners, sell_requests, licences, students, inventory, equipment, payments, payouts, agents, calls, audit` and action is `view | edit | delete | assign`. Fill it from the table in section 4. Add `requirePermission(resource, action)` to `src/lib/auth.ts` and **replace** every `requireAdmin / requireOps / requireSales / requireAgent` in `src/app/api/dashboard/**` with it. The nav in `DashboardShell.tsx` must also read from this table (delete the hard-coded `roles` arrays).

**Done when:** the matrix in section 2 is reproduced exactly by section 4, including the denials listed in 3A–3B.

### Task 2: guard every dashboard page, and say so when access is denied
- Add a server check in `src/app/dashboard/layout.tsx` (or per route) so a role without `view` on that resource gets a **403 screen** ("You don't have access to Payments. Ask an admin.") with a button back to their home. No silent empty panels.
- In every panel, treat a 403 from the API as "no access", never as an empty list.
- Role landing: admin → Overview; sales → Leads; ops → Work queue (the "Needs action" list from the design notes). Ops must stop landing on Leads.
- Read-only pages (for example Licences for sales) show a "View only" chip and hide edit controls.

### Task 3: one owner per item
- Implement the routing table in section 4: ops-type submissions stop appearing in the sales inbox (keep them reachable from the customer's record, read-only).
- Add **Claim** on unassigned leads (the claiming agent becomes the assignee). Admin can still reassign.
- Add **Escalate to ops** and **Hand back** with a required note; record both in the lead's activity timeline.
- Show the current owner on every lead and request card.

### Task 4: tighten sales writes and data
- Sales: inventory and equipment read-only; no enrolment edits; customers list shows name, phone, interests, last activity only.
- Ops: no lead status changes (already true); confirm payments allowed, refunds admin-only.
- Add a rate limit or audit entry for "view customer phone" if you add a reveal button.

### Task 5: customers and students
- Compute account tabs from activity (orders, enquiries, bookings, listings, hosting, enrolments, licence applications) instead of the purposes checkboxes. Always show Orders, Saved, Profile.
- Remove the purposes step from sign-up and the Profile screen. Migrate existing `purposes` into nothing (they stop mattering); do not delete data.
- A student is a customer with an enrolment: show *School* as soon as an enrolment exists. Show *Licence* once an application exists.

### Task 6: instructor tools
- Add **Students** and **Today's lessons** to the partner portal for instructors, listing only students assigned to that instructor. Add an `instructorId` on the enrolment (staff assigns it in the Students panel).
- Allow an instructor to complete **only practical steps** of their own students. Staff keep a fallback with a required note.
- Remove sales from the enrolment write path (Task 1 covers the guard).

### Task 7: sign-in
- Ask me before changing this: either (a) one `/login` that detects customer, partner or staff by email and sets the right cookie, or (b) keep three logins but link the partner to the customer account so one person uses one password. Until decided, remove "Staff login" and "Partner login" from the public footer on phones and place them under Account → More.

### Task 8: a test that fails when roles drift
Create `scripts/smoke-roles.mjs` that logs in as every seeded account (admin, sales, ops, buyer, seller, owner, renter, student, mechanic, reseller, instructor), then asserts, for every dashboard page and API in the permission table, the exact expected status (200 / 403 / 401 / redirect). Run it in CI. It must fail if anyone adds an API without a permission entry. (Use the browser's `fetch` from a page context: Playwright's request API does not send the `Secure` session cookie over plain http.)

### Report back
For each task: files changed, what you tested, the output of the roles smoke test, anything you couldn't test, open questions.
