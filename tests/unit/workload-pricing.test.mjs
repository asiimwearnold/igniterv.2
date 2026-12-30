/**
 * Unit tests for the workload band maths (src/lib/workload.ts) and rental
 * pricing (src/lib/pricing.ts). Both are pure, and both drive numbers a staff
 * member reads on screen, so they are cheaper to pin here than through a browser.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  WORK_QUEUES,
  WORKLOAD_CAPACITY,
  describeWorkload,
  sumCounters,
  workCapacity,
  workTrend,
  workZone,
} from "../../src/lib/workload.ts";
import { calcRentalDays, calcRentalTotal, formatRate, formatUGX } from "../../src/lib/pricing.ts";

test("workZone crosses at 0.4, 0.7 and 0.9", () => {
  assert.equal(workZone(0), "calm");
  assert.equal(workZone(0.39), "calm");
  assert.equal(workZone(0.4), "normal");
  assert.equal(workZone(0.69), "normal");
  assert.equal(workZone(0.7), "busy");
  assert.equal(workZone(0.89), "busy");
  assert.equal(workZone(0.9), "backed_up");
  assert.equal(workZone(3), "backed_up");
});

test("workTrend follows the sign of today's net flow", () => {
  assert.equal(workTrend(2), "rising");
  assert.equal(workTrend(0), "steady");
  assert.equal(workTrend(-1), "falling");
});

test("workCapacity keeps the role redline until the desk is over it", () => {
  assert.equal(workCapacity("sales_agent", 10), WORKLOAD_CAPACITY.sales_agent);
  assert.equal(workCapacity("sales_agent", 15), WORKLOAD_CAPACITY.sales_agent);
  assert.equal(workCapacity("sales_agent", 16), 20);
  assert.equal(workCapacity("admin", 31), 40);
  assert.equal(workCapacity("ops_agent", 25), WORKLOAD_CAPACITY.ops_agent);
});

test("sumCounters adds every queue and treats a missing key as zero", () => {
  const full = Object.fromEntries(WORK_QUEUES.map((queue) => [queue.key, 2]));
  assert.equal(sumCounters(full), WORK_QUEUES.length * 2);
  assert.equal(sumCounters({}), 0);
});

test("describeWorkload reads as a sentence", () => {
  assert.equal(describeWorkload(null), "Workload loading");
  assert.equal(
    describeWorkload({ open: 0, capacity: 30, zone: "calm", netToday: 0 }),
    "Workload light: nothing waiting",
  );
  assert.equal(
    describeWorkload({ open: 28, capacity: 40, zone: "normal", netToday: 3 }),
    "Workload normal: 28 open against a 40 redline, 3 more arrived than cleared today",
  );
  assert.equal(
    describeWorkload({ open: 5, capacity: 30, zone: "calm", netToday: -2 }),
    "Workload light: 5 open against a 30 redline, 2 more cleared than arrived today",
  );
});

test("rental days count calendar days, same-day pickup is one day", () => {
  assert.equal(calcRentalDays("2026-12-30", "2026-12-30"), 1);
  assert.equal(calcRentalDays("2026-12-30", "2027-01-01"), 2);
  assert.equal(calcRentalDays("2027-01-01", "2026-12-30"), 0);
  assert.equal(calcRentalDays("not-a-date", "2027-01-01"), 0);
});

test("rental totals use the weekly rate only when it is cheaper", () => {
  assert.equal(calcRentalTotal(0, 100000), 0);
  assert.equal(calcRentalTotal(3, 100000), 300000);
  assert.equal(calcRentalTotal(7, 100000, 600000), 600000);
  assert.equal(calcRentalTotal(8, 100000, 600000), 700000);
  assert.equal(calcRentalTotal(3, 100000, 400000), 300000);
});

test("money formatting matches the rest of the dashboard", () => {
  assert.equal(formatUGX(85000000), "UGX 85,000,000");
  assert.equal(formatRate(250000), "UGX 250,000/day");
  assert.equal(formatRate(1500000, "/week"), "UGX 1,500,000/week");
});
