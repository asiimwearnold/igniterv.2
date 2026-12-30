# Dashboard row pattern

One pattern for every list row in the staff dashboards, so fifteen panels do not each invent a
table. Written 30 Dec 2026 from the owner's direction (`SKILL.md` §10) and the references listed
at the bottom. Where this file and a panel disagree, this file is right until the owner says
otherwise.

Applies to every `<table className="dashboard-table">` in `src/components/dashboard/` (15 panels
at the time of writing), the phone card rules they fall back to, and any new list the dashboard
gains.

## 1. Desktop row

```
┌──┬───────────────────┬────────────────┬─────────┬────┐
│  │ Toyota RAV4       │ Amina Nakato   │ ● New   │ ⋯  │   48px
│▌ │ 2024 · UGX 85M    │ 12 Dec, 14:20  │         │    │   ▌ 2px Fire = mine / selected
└──┴───────────────────┴────────────────┴─────────┴────┘
   identity (2 lines)   who or what      one chip   overflow
```

| part | rule |
| --- | --- |
| height | 48px single-line rows, 60px when the identity needs its meta line. Never taller. |
| first cell | identity: a name (or date + reference) in Flag `#F5F2ED` at 16px on top, **one** muted meta line under it at 13px fog. Never a third line; the rest goes to the detail view. |
| middle cells | one fact each: who it belongs to, when, the amount. Two short facts may share a cell as `main` + `sub` (the existing `.dash-cell` shape). Three or more means the column is wrong. |
| numbers | right-aligned, `font-variant-numeric: tabular-nums`, currency with the figure first. |
| dates | relative when recent ("2h ago"), absolute when older ("12 Dec"); the exact timestamp always in `title`. |
| status | one chip, sentence case, no colour-only meaning. A row with a chip does not get a second. |
| actions | see §2. |
| hover | row background `#161616`; the row keeps its height and never grows a shadow. |
| selected / mine | 2px Fire bar on the left edge (`.row--mine` today is a background tint: move it to the bar). |
| header | sticky under the panel header; small caps are allowed here (it is a column label, not a sentence label); the sorted column is marked with an arrow. |
| dividers | 1px `#1e1e1e` between rows only. No zebra stripes: they only help past six columns, which is already too many. |
| empty cells | an em dash `—`, not a blank, so a missing value never looks like a rendering bug. |
| truncation | one line per cell with `text-overflow: ellipsis` and the full text in `title`. A row never wraps to four lines on desktop. |

## 2. Actions on a row

From the Carbon guidance (see §6):

- A row with **fewer than three** actions keeps them inline as icon buttons at the end of the row.
- A row with three or more, or with a destructive action, gets **one `⋯` button** at the far right;
  everything else lives behind it. The `⋯` is **always visible**, never hover-only: half the staff
  work from a phone, and hover does not exist there.
- The `⋯` opens a popover on desktop and the existing `BottomSheet` on a phone. Destructive items
  go last, separated, and ask for confirmation with the same words as the button.
- The `⋯` button calls `stopPropagation()`: the row itself opens the detail view (`?item=ID`), and
  the menu must not fire that.
- One primary action is visible per row. If the row is in a queue, that action is why it is there
  ("Call", "Approve", "Assign").

## 3. Phone card (360 and 390px)

The phone gets neither a shrunken table nor today's label/value stack. It gets a card per row:

```
┌──────────────────────────────┐
│ Toyota RAV4          ● New  ⋯│   heading + chip on one line
│ Amina Nakato · 12 Dec, 14:20 │   one meta line
│ [ Call customer           ]  │   one full-width primary action
└──────────────────────────────┘   ~112px, never taller than 132px
```

- Heading is the identity cell, 16px, one line, ellipsis.
- One meta line at 13px, fog; anything else moves to the detail screen.
- One full-width primary action, 44px minimum height. Secondary and destructive actions are in the
  `⋯` sheet, which opens as a `BottomSheet`.
- Target: card under about 112px tall (Phase 3A's number). Anything taller is content that belongs
  on the detail screen.
- `DashboardPhoneTables.tsx` stamps `data-label` on cells for the current stack layout; once a
  panel renders the card shape itself, drop the attribute from that panel instead of keeping both.

## 4. States every list keeps

`SKILL.md` §3 asks for four states per list; for rows they look like this:

- **loading** — skeleton rows at the same 48px / card height, not a spinner in the middle of an
  empty table.
- **empty** — icon, one sentence saying what is missing, one action ("Clear filters").
- **error** — what failed and what to do about it, with a retry.
- **offline** — the last loaded rows, muted, with a bar that says they may be stale.

## 5. How a panel adopts it

1. Read the panel's `<table>` and count the columns. Five is the practical ceiling; the rest move
   into the identity cell's meta line or the detail view.
2. Move every action that is not the single primary into `⋯`; keep inline icon buttons only where
   the row has fewer than three actions and none is destructive.
3. Put the identity in the first cell with exactly one meta line.
4. Right-align numeric cells and add `tabular-nums`.
5. Delete the panel's own one-off row overrides. If it needs an exception, write the exception in
   this file with the reason instead of adding an inline style to the component.
6. Check at 360, 390 and 1440px on the compare sheet (`npm run design:shots` with `--signin`), then
   run the smokes that touch the panel.

Shared CSS lives in `src/app/dashboard/dashboard.css` (desktop rules around lines 256–292, phone
rules around 1412–1520). New row styling goes there, not in a panel.

## 6. References

- **IBM Carbon, data table usage** — https://carbondesignsystem.com/components/data-table/usage/
  (read 30 Dec 2026): five row sizes; the overflow menu is persistent by default, with an
  `overflowMenuOnHover` option that the component disables on touch devices; fewer than three
  actions stay inline as icons; batch selection replaces row menus with a batch bar; skeletons
  instead of spinners while loading; zebra stripes offered for wide tables.
- **Linear issue list** — the density reference: one identity line plus one meta line, one status
  chip, everything else on the detail panel; no zebra; keyboard-first.
- **Stripe dashboard tables** — the money reference: right-aligned tabular figures, status chips
  that do not shout, the row opens the record and is never itself a button inside a button.
- **`ADMIN_MOBILE_REDESIGN_NOTES.md`** — the earlier owner notes for the board cards (one status
  chip, Call/WhatsApp, no `⋯` beside the primary, reject and delete always confirm). §2 and §3
  above are written to agree with it.
