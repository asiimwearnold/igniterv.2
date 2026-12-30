/**
 * Unit tests for the staff capability table (src/lib/permissions.ts).
 *
 * Every dashboard API guard, nav item and board action reads this table, so a
 * widened or narrowed role shows up here before it reaches a route.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { can, canCapability, rolesWith } from "../../src/lib/permissions.ts";

test("sales owns leads and reads the catalogue, but does not fulfil orders", () => {
  assert.equal(can("sales_agent", "leads", "view"), true);
  assert.equal(can("sales_agent", "leads", "edit"), true);
  assert.equal(can("sales_agent", "inventory", "view"), true);
  assert.equal(can("sales_agent", "inventory", "edit"), false);
  assert.equal(can("sales_agent", "orders", "edit"), false);
  assert.equal(can("sales_agent", "payments", "view"), false);
});

test("ops owns fulfilment queues and cannot see leads or admin surfaces", () => {
  assert.equal(can("ops_agent", "orders", "edit"), true);
  assert.equal(can("ops_agent", "bookings", "edit"), true);
  assert.equal(can("ops_agent", "sell_requests", "edit"), true);
  // V2-24: ops still gets a 403 on /dashboard/leads; the board filters the same
  // leads by this capability. Flip this expectation when that finding closes.
  assert.equal(can("ops_agent", "leads", "view"), false);
  assert.equal(can("ops_agent", "agents", "view"), false);
  assert.equal(can("ops_agent", "audit", "view"), false);
  assert.equal(can("ops_agent", "payouts", "edit"), false);
});

test("admin-only capabilities stay admin-only", () => {
  for (const action of ["view", "edit"]) {
    assert.equal(can("admin", "agents", action), true);
  }
  assert.equal(can("admin", "payouts", "edit"), true);
  assert.equal(can("admin", "audit", "view"), true);
  assert.deepEqual(rolesWith("leads", "assign"), ["admin"]);
  assert.deepEqual(rolesWith("payouts", "edit"), ["admin"]);
});

test("every staff role reads customers and the catalogue", () => {
  for (const role of ["admin", "sales_agent", "ops_agent"]) {
    assert.equal(can(role, "customers", "view"), true, `${role} customers:view`);
    assert.equal(can(role, "inventory", "view"), true, `${role} inventory:view`);
    assert.equal(can(role, "equipment", "view"), true, `${role} equipment:view`);
  }
});

test("a page with no capability is open, and rolesWith hands out copies", () => {
  assert.equal(canCapability("ops_agent", null), true);

  const roles = rolesWith("orders", "edit");
  roles.push("sales_agent");
  assert.deepEqual(rolesWith("orders", "edit"), ["admin", "ops_agent"]);
});
