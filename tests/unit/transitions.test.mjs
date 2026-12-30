/**
 * Unit tests for the transition seam (src/platform/transitions.ts).
 *
 * These are the rules PATCH /api/dashboard/orders enforces, so a table change
 * that would let an order go backwards (or leave a finished order) fails here
 * before any browser smoke runs.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BOOKING_TRANSITIONS,
  InvalidTransitionError,
  JOB_TRANSITIONS,
  LISTING_TRANSITIONS,
  ORDER_TRANSITIONS,
  allowedEvents,
  eventForTarget,
  nextStatus,
  nextStatuses,
  transition,
} from "../../src/platform/transitions.ts";

test("orders move forward, including the shortcuts the board offers", () => {
  assert.equal(eventForTarget(ORDER_TRANSITIONS, "requested", "confirmed"), "order.confirmed");
  assert.equal(eventForTarget(ORDER_TRANSITIONS, "requested", "completed"), "order.completed");
  assert.equal(eventForTarget(ORDER_TRANSITIONS, "confirmed", "completed"), "order.completed");
  assert.equal(eventForTarget(ORDER_TRANSITIONS, "ready", "cancelled"), "order.cancelled");
});

test("orders cannot go backwards or leave a finished state", () => {
  assert.equal(eventForTarget(ORDER_TRANSITIONS, "confirmed", "requested"), null);
  assert.equal(eventForTarget(ORDER_TRANSITIONS, "ready", "confirmed"), null);
  assert.equal(eventForTarget(ORDER_TRANSITIONS, "completed", "cancelled"), null);
  assert.equal(eventForTarget(ORDER_TRANSITIONS, "cancelled", "requested"), null);
  assert.deepEqual(nextStatuses(ORDER_TRANSITIONS, "completed"), []);
  assert.deepEqual(nextStatuses(ORDER_TRANSITIONS, "cancelled"), []);
});

test("nextStatuses lists each reachable status once, in table order", () => {
  assert.deepEqual(nextStatuses(ORDER_TRANSITIONS, "requested"), [
    "confirmed",
    "ready",
    "completed",
    "cancelled",
  ]);
  assert.deepEqual(nextStatuses(BOOKING_TRANSITIONS, "pending"), ["confirmed", "cancelled"]);
  assert.deepEqual(nextStatuses(JOB_TRANSITIONS, "confirmed"), ["in_progress", "cancelled"]);
  assert.deepEqual(nextStatuses(LISTING_TRANSITIONS, "published"), ["unpublished"]);
  assert.deepEqual(nextStatuses(LISTING_TRANSITIONS, "rejected"), []);
});

test("allowedEvents and nextStatus read the same table", () => {
  assert.deepEqual(allowedEvents(ORDER_TRANSITIONS, "ready"), ["order.completed", "order.cancelled"]);
  assert.equal(nextStatus(ORDER_TRANSITIONS, "ready", "order.completed"), "completed");
  assert.equal(nextStatus(ORDER_TRANSITIONS, "ready", "order.confirmed"), null);
});

test("transition() writes only when the table allows the move", async () => {
  const writes = [];
  const effects = [];

  const ok = await transition({
    table: ORDER_TRANSITIONS,
    from: "requested",
    event: "order.confirmed",
    apply: async (to) => {
      writes.push(to);
      return { id: "o1", status: to };
    },
    onApplied: ({ to }) => {
      effects.push(to);
    },
  });
  assert.equal(ok.to, "confirmed");
  assert.equal(ok.entity.status, "confirmed");
  assert.deepEqual(writes, ["confirmed"]);
  assert.deepEqual(effects, ["confirmed"]);

  await assert.rejects(
    transition({
      table: ORDER_TRANSITIONS,
      from: "completed",
      event: "order.cancelled",
      apply: async (to) => {
        writes.push(to);
      },
    }),
    (err) => err instanceof InvalidTransitionError && err.status === 409 && err.from === "completed",
  );
  assert.deepEqual(writes, ["confirmed"], "an illegal move must never reach the store");
  assert.deepEqual(effects, ["confirmed"], "an illegal move must not run side effects");
});
