# Design notes: detail-page dots, student account, staff dashboard

You are working in `igniterv.2` (Next.js, TypeScript, plain CSS). The mobile Sell flow, sign-in and account list are the quality bar: one job per screen, one primary action, calm spacing. These notes come from running the latest build at 390×844 as a student and as an admin.

## How to work
1. Read `AGENTS.md` first. Check `node_modules/next/dist/docs/` before using a Next API.
2. Do the parts **in order, one at a time**. After each, run `npm run typecheck`, `npm run lint`, `npm run build`, report the results, then stop and wait for me.
3. Read every file before editing it. Give me complete files, not fragments.
4. Phones are `max-width: 768px`. Desktop must look the same as now.
5. Keep the dark theme, orange `#e8440a`, Bebas Neue (titles, prices, big numbers only) and DM Sans. Use `@tabler/icons-react`. Add no UI library. Reuse `src/components/shell/*` (`BottomSheet`, `ActionBar`, `Toast`, `Skeleton`, `FormField`).
6. If you cannot run or see something, say so. Do not claim it works.

---

## Part 1: misaligned dots (small fix, do first)

There are two different problems, and both are on the car page. The part page only has the first one.

### 1a. Stray white dots on the key-spec tiles (car and part pages)
The tiles under the price (Year / Mileage / Type / Colour, or Fits / Years / Brand / Condition) show a white dot at the left edge of every tile. These are default list bullets. `ListingDetail.tsx` renders them as `<ul className="listing-facts">` with `<li className="listing-fact">`, and `mobile.css` (around line 2532) never removes the markers. Computed `list-style-type` is `disc`.

Fix:
- `.listing-facts { list-style: none; margin: 0; padding: 0; }` and `.listing-fact { list-style: none; }`.
- Then search every phone screen for other `ul` / `ol` without `list-style: none` that should not show bullets (check `school-path`, `ld-rows`, `listing-section` lists). Real bullet lists, such as the highlights with check icons, keep their own marker style.

### 1b. Photo-pager dots (car page, 3 photos)
Measured at 390px: the dots (181–209px) sit in the same bottom strip as two pills: the green "88/100 · Meets standard" inspection pill (left, 11–191px wide) and the "1 / 3" counter (right). Problems:
- The inspection pill is 180px wide and **overlaps the first dot**.
- The dots are 6px high with `bottom: 0.7rem`, so their centre is about 9px **lower** than the centre of the pills (340px vs 331px).
- The active dot grows with `transform: scale(1.25)`, which shifts it off the line.

Fix:
- Put the strip in one flex row at the bottom of the photo: `display:flex; align-items:center; justify-content:space-between; padding:0 .7rem .7rem`, with `[inspect pill] [dots] [counter]` as three children, all vertically centred on one line (pills 24px high).
- Shorten the inspection pill on phones to icon + `88/100` (full wording stays on the detail section below).
- Dots: 6px circles with 6px gaps; the active dot is an 18×6 pill (change `width`, no `scale`). Keep `pointer-events: none`.
- Dots only show for 2–8 photos. With one photo (every part today) show no dots.

**Done when:** no bullet on any tile; on a car with 3 photos the dots sit in the exact horizontal centre, on the same line as both pills, with no overlap at 360px width. Show me 360 and 390 screenshots.

---

## Part 2: student account redesign

### What's wrong today (account → School, with a Standard Package enrolment)
- The School screen reuses the generic "garage card" built for orders. It stacks: a tiny orange label, "10% complete", a thin bar, "2 of 21 steps · Next: Practical lesson 1", a status pill, then a **flat 21-row checklist, always open**. It reads as a database dump, not a learning path.
- The next lesson (what the student should do now) is a grey sentence, not an action.
- The 16 practical lessons are 16 identical rows ("Practical lesson 1…16") with grey circles that look tappable. Students cannot complete them; the instructor does, and nothing says so.
- Theory steps use a tiny text link "Mark done".
- "Available courses" sits directly below, with the same weight, and the course you are already in is listed again with an "Enrolled" pill. Prices are in small grey text and every "Enroll" is the same low-contrast outline button.
- Tapping Enroll enrols immediately. There is no confirmation, no summary, and no way to cancel from the screen.
- Empty state is a dashed box of text. The Licence screen is a single card whose title is the raw status ("documents review"), with no sense of the stages ahead.
- The account home only lists School and Licence rows. Nothing shows progress or what to do next.
- There are two enrolment paths (`/school` page form and the account catalogue) that look unrelated.

### Design: "My learning" as an app screen

**Account home (students).** Above the activity list, a **Continue learning** card: course name, a progress ring (Bebas percent in the middle), `Next: Practical lesson 1`, and a primary orange button `Continue`. It opens the School screen. If not enrolled: a card `Start your driving course` with a `Choose a course` button.

**School screen when enrolled** (top to bottom):
1. **Summary header:** ring (10%), course name, `2 of 21 steps`, and a status chip.
2. **Next up card** (highlighted with an orange left edge): the title of the next step, its duration, one line of description, and one primary action:
   - theory step → `Mark as done` (opens the step sheet)
   - practical step → `Message your instructor` (WhatsApp prefilled with the student's name, course and lesson), plus the line "Your instructor marks this lesson complete."
   - assessment / licence step → `View details`
3. **Your path**, grouped into phases from `step.kind`: **Theory**, **Practical**, **Assessment**, **Licence**. Each phase is a collapsible row showing `2/2` and a small bar. Completed phases collapse with a check. The current phase is open. Later phases show a lock icon and stay collapsed.
   - Inside a phase, use a vertical timeline: a node and line on the left (done = filled orange check, current = ringed, upcoming = outline), title on the right, duration in muted 13px.
   - The practical phase shows a segmented mini-bar of 16 small segments and only the **current + next 2** lessons; "Show all 16" expands the rest.
   - Tapping a theory step opens a bottom sheet: title, description, duration, `Mark as done`. This replaces the tiny link. Undo is a toast action.
   - Instructor-only steps show a small lock icon and "Instructor" label. Remove the circles that look tappable.
4. **Help row:** `Call school` and `WhatsApp` buttons (use the existing contact numbers).
5. **Other courses** (collapsed, below the path): small rows with name and price. The enrolled course is not listed again.

**School screen when not enrolled:** the course catalogue is the whole screen. Each course is a card: name (Bebas), price (Bebas 24px, orange), "21 steps · theory + 16 lessons", a `Most popular` badge for the featured one, and a full-width primary `Choose` button. Choosing opens a **bottom sheet** with what's included, the price, the student's phone (prefilled from the account), and `Confirm enrolment`. Only the confirm button creates the enrolment. Show a success screen (course, next step, `Start learning`).

**Completed state:** replace the next-up card with a short congratulation and a button `Continue to licence`, which opens `?tab=license`.

**Licence screen:** show a horizontal-free vertical stepper of the stages already used by staff (Submitted → Documents review → UNEB registered → Theory passed → Practical scheduled → Practical passed → URA submitted → Licence issued) with the current stage highlighted and `Applied 25 Dec 2026` under the title. Capitalise stage names. Link the licence step in the course path to this screen.

**Empty states** use a simple icon, one sentence and one button, not a dashed box.

**Rules:**
- Do not change the data model or enrolment API contracts. The student can still only complete `theory` steps (`PATCH /api/account/enrollments/[id]` returns 403 for others, keep it that way). Check `src/app/api/account/enrollments` before adding a cancel action, and ask me first if a new endpoint is needed.
- Build `ProgressRing`, `PhaseSection`, `PathTimeline` and `StepSheet` as small components in `src/components/school/` and keep `AccountDashboard.tsx` from growing; move the school and licence tabs out of it.
- All touch targets 48px. Nothing under 12px text. Add skeletons while loading.

**Done when:** at 390×844 the School screen shows the summary, the next-up card and the start of the path within the first screen; a student with 2/21 steps sees Theory collapsed as done, Practical open with 3 lessons visible; theory completes from a sheet with an undo toast; enrolling needs a confirm step; no course appears twice.

---

## Part 3: staff dashboard (phones)

### What works
The old wide tables are now cards, nothing scrolls sideways, and Cars, Payments, Payouts, Audit and Settings are fairly calm.

### What's wrong
- **The dashboard home is just the Leads list.** It is 5 screens long, has 32 small tap targets and 16 texts under 12px. There is no "what needs my attention today".
- **Navigation** is one hamburger over about 18 pages. Staff cannot see where they are or switch between the three or four pages they use all day.
- **Every panel uses the same card:** 6–8 rows of `LABEL ........ value`. The right-hand column is narrow and right-aligned, so long values are squeezed, clipped or overlapped:
  - Hosts: the car name runs into "UGX 220,000/day".
  - Mechanics bookings: "Test Premio · UBE 222T" overlaps "Diagnostics & inspection".
  - Providers: emails are cut off and the type/services column wraps one word per line.
  - Leads: the details text is cut mid-sentence.
- **Two native dropdowns on every lead** ("Unassigned", "New") are always visible, and so is a big button stack. The card is mostly controls.
- **Approve / Reject / Delete sit side by side** with the same weight (Sell Requests, Hosts, Providers). Delete is one mis-tap from Approve.
- **Settings shows an `.env.local` template** (SMTP, WhatsApp, Twilio variable names) as a code block. This is developer documentation, not a phone screen, and it invites secrets to be pasted into chat or screenshots.
- **Small targets and text:** Customers 15 / 12, Providers 16 / 9, Leads 32 / 16 (small taps / text under 12px).
- **Seed data:** `scripts/seed-test-accounts.mjs` creates a school enrolment as a submission, but the account School tab and staff Students panel read `enrollments-store`, so seeded students show "No students enrolled yet". Make the seed create a real enrolment (with some steps completed) so these screens can be tested.

### Design

**1. Staff bottom tab bar (phones):** `Today · Leads · Bookings · Listings · More`. The drawer remains for desktop. Show only tabs the signed-in role may use. **More** is a screen of grouped rows:
- School: Students, Licences
- People: Customers, Partners, Mechanics, Hosts, Sales agents
- Money: Payments, Payouts
- Marketplace: Vehicles, Equipment, Sell requests, Orders
- System: Calls, Audit, Settings

Page titles use the same top bar as customer screens (back arrow on inner pages, bell, one overflow menu for Sign out).

**2. Today (the new dashboard home):**
- Row of tappable counters (Awaiting contact, Pending reviews, Bookings to confirm, Licences in progress). Tapping opens the matching filtered list.
- **Needs action** list: one compact row per item that is waiting on staff (sell requests to review, host applications, partner approvals, mechanic bookings to confirm, licences at the documents stage), newest first, each with who, what, how long it has waited, and a chevron. Cap at 10 with "See all".
- Recent activity below. Move the current Leads list to its own `Leads` tab and page.

**3. One staff card pattern** (`StaffCard`) used by every panel:
```
┌───────────────────────────────┐
│ Test Seller           [Pending]│  name (16px, bold) + one status chip
│ Sell listing · Honda CR-V 2018 │  what (14px, 1–2 lines)
│ UGX 38,000,000 · 25 Dec        │  key figure + date (13px muted)
│ [ Approve ]            [ Call ]│  one primary + Call/WhatsApp
└───────────────────────────────┘
```
- Everything else (full details, assign, change status, reject, delete) opens in a **bottom sheet** when the card is tapped or the `⋯` is pressed.
- Status changes use a chip that opens a sheet of options, not a native select on every card.
- **Delete and Reject live only in the sheet**, in red, with a confirm step. Never beside Approve.
- Long text always gets the full card width on its own line. Remove the two-column label/value layout and right-aligned values everywhere.
- Add the same filter chip row and search box to every list; chips 44px high.
- Show an empty state and a skeleton for every list.

**4. Students panel (new school board):** card = student name, course, a thin progress bar, `Next: Practical lesson 3`. Tapping opens a sheet with the path in phases (same timeline as the student) and one big button `Complete lesson` for the current practical step, with date and instructor fields. Keep the status select inside the sheet.

**5. Settings:** keep Account and Change password. Move the notification configuration to a collapsed "Developer" section that is only shown on desktop or behind an extra tap, and never print variable examples with placeholder secrets on phones.

**6. Small fixes:** raise all dashboard text to 12px or more; all touch targets 44px; add `inputmode="tel"` and `autocomplete` where staff type phone numbers.

**Done when** (390×844): Today shows counters and "Needs action" within the first screen; the five main tabs are always visible; no dashboard page has overlapping or clipped text; Approve and Delete are never adjacent; every dashboard page has 0 text under 12px and 0 targets under 40px; the Students panel can complete a practical lesson from the sheet.

---

## Report back
For each part: files changed, 390×844 screenshots before and after, what you tested, what you could not test, open questions.
