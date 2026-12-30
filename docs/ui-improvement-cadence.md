# UI improvement cycle (every 90 days)

Written 30 Dec 2026. The owner's note that day on the home brand branch: the improvements "seem
to be limited to graphical improvements, things like shape of cards, user interaction, reduced
scroll time on mobile, consideration for web ... seem to have been skipped". The graphical pass
was real; the other four lanes had no standing slot, so they were skipped. This file is the slot.

Companion documents: `IGNITE_TURNAROUND_PROMPT.md` (the phases and the report rule),
`SKILL.md` (the design rules and the standing owner direction), `docs/row-pattern.md` (the row
shape), `docs/design-direction-review.md`.

## 1. What the home brand pass did, and what it left alone

| lane | `turnaround/home-brands` (30 Dec 2026) |
| --- | --- |
| shape of cards, rows and controls | **no.** Home layout only. The dashboards keep the default table and the old `.dash-cell` shape; controls keep their geometry |
| interaction | **one control** — the brand rail and the `make` filter. No states, focus, keyboard, feedback or tap-depth pass anywhere else |
| reduced scroll time on a phone | **no.** `/marketplace` at 390px is untouched, and the server sends a phone at `/` straight there. Home's own drop (1875 → 1300px at 768, 6207 → 5820 at 1024) is desktop and tablet only |
| web and desktop consideration | **no.** No hover, density, sticky header or keyboard work at 768, 1024 or 1440 |

Nothing in the phase report had to answer those four questions, so a branch that changed colour
and layout passed as finished. That is what §2 and §4 fix.

## 2. The four lanes

Every UI pass — a turnaround phase, a cycle, a single-component polish — is reported against all
four. "Not touched" is an allowed answer; an unasked question is not.

### L1 Shape

What counts: the geometry of cards, rows and controls, not their colour. A card is a title, one
meta line, one status and one primary action (`SKILL.md` §4). A dashboard row is 48px (60px with
an identity meta line), one chip, one primary action, the rest behind `⋯`
(`docs/row-pattern.md`). Radius 8px on controls, 12px on cards; spacing on the 4/8/12/16/24/32/48/64
scale; touch targets 44px with 8px between.

Gates, already standing in `SKILL.md`: `npm run smoke:mobile` passes, no interactive target under
44px, no card carrying more than four things.

### L2 Interaction

What counts: what happens on tap, click and key. Four list states (loading, empty, error,
offline); pressed feedback inside 100ms; nothing hover-only; visible focus; the same thing
reachable by keyboard on desktop; destructive actions confirmed in the same words as the button;
the whole card or row is the tap target. Taps to the goal (a listing, a call, WhatsApp, a
booking) counted, not estimated.

Gates: `npm run smoke:desktop` passes, and the taps-to-goal count for the screen does not rise
between the start and the end of a cycle.

### L3 Phone scroll

What counts: how far a person on a cheap Android has to scroll and tap on the screens phones
actually reach. Phone traffic lands on `/marketplace`, not home, so that is where the lane lives.
Measured: page height in screens at 390px, position of the first result card, position of the
primary action, total image bytes, DOM node count.

Gates, standing: a screen usable in under 2s on throttled 4G, at most 1,500 DOM nodes, first
visible image under about 150 KB, 0px horizontal overflow.

Numeric targets — screens to the first result card, page height cap, taps to a call or WhatsApp —
are **provisional until the Cycle 2 kickoff**, where they are set once from the measured baseline.
No target is written here that was not measured.

### L4 Web and desktop

What counts: 768, 1024 and 1440px. Hover and focus affordances, density (rows and cards earn
their height), sticky headers where a list is long, tabular figures right-aligned in number
columns, no image stretched past its useful width, keyboard order, 0px horizontal overflow.

Gates: `npm run design:shots` and `smoke:desktop` pass; no route grows in height without a line
in the report saying why.

## 3. The 90-day calendar

Cycles are 90 days, anchored on 30 Dec 2026. Each cycle has a **lead lane**; the other three are
measured at the kickoff and at the close so none sits idle for nine months.

| cycle | dates | lead lane |
| --- | --- | --- |
| 1 | 30 Dec 2026 → 30 Mar 2027 | finish the turnaround phases in flight, build the budget probe (§5) |
| 2 | 30 Mar → 28 Jun 2027 | **L3 phone scroll** — `/marketplace`, the listing page |
| 3 | 28 Jun → 26 Sep 2027 | **L2 interaction** — states, sheets, `⋯` menus, tap depth, forms |
| 4 | 26 Sep → 25 Dec 2027 | **L4 web and desktop** — density, hover, sticky headers, keyboard |
| 5 | 25 Dec 2027 → 24 Mar 2028 | **L1 shape** — cards, phone cards, the row pattern on the remaining panels |
| 6 | 24 Mar → 22 Jun 2028 | phone scroll, then interaction, then web and desktop, then shape — the rotation repeats |
| 7 | 22 Jun → 20 Sep 2028 | |
| 8 | 20 Sep → 19 Dec 2028 | |
| 9 | 19 Dec 2028 → 19 Mar 2029 | |

A cycle that finds nothing above gate writes one line saying so. It never skips the measurement.

## 4. The ritual

1. **Day 0, kickoff (one session).** Run `npm run design:shots -- --label cycle-N-start` and the
   budget probe. Open `docs/phase-reports/cycle-N.md` with the four-lane table and pick **at most
   three** items that are above gate.
2. **Work** on `turnaround/cycle-N`, one lane at a time. A failing gate blocks the merge, not the
   report.
3. **Day 90, close.** Rerun both, fill the before → after numbers, and close the cycle on those
   numbers. A lane that was not picked still gets its two numbers.

The report keeps the repo's phase-report shape (`IGNITE_TURNAROUND_PROMPT.md`, "Report after
every phase") plus:

```markdown
| lane | gate | start | end | verdict |
| --- | --- | --- | --- | --- |
| L1 shape | | | | |
| L2 interaction | | | | |
| L3 phone scroll | | | | |
| L4 web and desktop | | | | |
```

## 5. How it is measured

Already in the repo and used as-is:

- `npm run design:shots -- --label <name>` — full-page shots at 360/390/768/1024/1440 with height
  and image weight per shot.
- `npm run design:compare -- --label <name> --against before` — before/after drag-divider sheet.
- `npm run smoke:mobile`, `npm run smoke:desktop` — touch targets, the desktop sheet.

Still to build, first item of Cycle 1, on `turnaround/ui-budget`:

- `scripts/ui-budget.mjs` (`npm run ui:budget -- --label <name>`), no new dependency, same
  headless-Chrome-over-CDP pattern as `scripts/design-shots.mjs`. Per route × width it records:
  height in screens, position of the first result card, taps to the primary action through
  accessible names, DOM node count, largest image bytes, smallest interactive target, horizontal
  overflow. Output: `design-review/budget/<label>.json` plus a printed table.

Until that exists, L2 and L3 are reported from the shots plus a hand count, and the report says so.

## 6. What the owner sees

One page per cycle (`docs/phase-reports/cycle-N.md`) and one compare sheet. The owner picks from
the three items if the lead lane offers a choice; everything else is the engineer's call.

