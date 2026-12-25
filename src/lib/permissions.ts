import type { AgentRole } from "./types";

/**
 * Single source of truth for what each staff role may do in the dashboard.
 *
 * This reproduces the role model in `ROLES_AND_ACCESS_REVIEW.md` §4: every
 * dashboard API guard and every navigation item must read from this table
 * (via `can` / `canCapability` / `rolesWith`) so the menu and the server can
 * never drift apart again.
 *
 * `admin` always maps to the highest capability; the three shorthand groups
 * below are expanded per-capability so a future role can be granted a single
 * capability without inheriting a whole group.
 */
export type Resource =
  | "leads"
  | "customers"
  | "bookings"
  | "orders"
  | "mechanic_bookings"
  | "hosts"
  | "partners"
  | "sell_requests"
  | "licences"
  | "students"
  | "inventory"
  | "equipment"
  | "payments"
  | "payouts"
  | "agents"
  | "calls"
  | "audit";

export type Action = "view" | "edit" | "delete" | "assign";

export type Capability = `${Resource}:${Action}`;

const ADMIN: AgentRole[] = ["admin"];
const OPS: AgentRole[] = ["admin", "ops_agent"];
const SALES: AgentRole[] = ["admin", "sales_agent"];
const ALL: AgentRole[] = ["admin", "sales_agent", "ops_agent"];

const CAPABILITIES: Partial<Record<Capability, AgentRole[]>> = {
  // Leads: sales owns the inbox (own + unassigned); only admin assigns.
  "leads:view": SALES,
  "leads:edit": SALES,
  "leads:assign": ADMIN,
  // Customers: every staff role can look up the people they talk to.
  "customers:view": ALL,
  // Rental bookings: ops fulfilment queue only.
  "bookings:view": OPS,
  "bookings:edit": OPS,
  // Orders: ops fulfilment queue only.
  "orders:view": OPS,
  "orders:edit": OPS,
  // Mechanic bookings: ops fulfilment queue only.
  "mechanic_bookings:view": OPS,
  "mechanic_bookings:edit": OPS,
  // Host applications: ops review/inspection queue.
  "hosts:view": OPS,
  "hosts:edit": OPS,
  "hosts:delete": OPS,
  // Partners (including the mechanics directory): ops review queue.
  "partners:view": OPS,
  "partners:edit": OPS,
  "partners:delete": OPS,
  // Sell requests: ops review/inspection queue.
  "sell_requests:view": OPS,
  "sell_requests:edit": OPS,
  "sell_requests:delete": OPS,
  // Licences: sales sees status read-only; ops advances stages.
  "licences:view": ALL,
  "licences:edit": OPS,
  // Students: ops-only list; sales sees status read-only on the customer record.
  "students:view": OPS,
  "students:edit": OPS,
  // Inventory (cars): sales read-only to quote; ops edits; only admin deletes.
  "inventory:view": ALL,
  "inventory:edit": OPS,
  "inventory:delete": ADMIN,
  // Equipment: same read-only/ops/admin split.
  "equipment:view": ALL,
  "equipment:edit": OPS,
  "equipment:delete": ADMIN,
  // Payments: ops confirms; refunds are re-checked admin-only at the route.
  "payments:view": OPS,
  "payments:edit": OPS,
  // Payouts: ops reads the ledger; only admin approves/marks paid.
  "payouts:view": OPS,
  "payouts:edit": ADMIN,
  // Agents: admin only.
  "agents:view": ADMIN,
  "agents:edit": ADMIN,
  "agents:delete": ADMIN,
  // Calls: any staff member may call a customer; only admin sees the log.
  "calls:view": ADMIN,
  "calls:edit": ALL,
  // Audit: admin only.
  "audit:view": ADMIN,
};

/** True when `role` may perform `action` on `resource`. */
export function can(role: AgentRole, resource: Resource, action: Action): boolean {
  return (CAPABILITIES[`${resource}:${action}`] ?? []).includes(role);
}

/** Same as `can`, but takes a full `"resource:action"` capability string. */
export function canCapability(role: AgentRole, capability: Capability | null): boolean {
  if (!capability) return true;
  const [resource, action] = capability.split(":") as [Resource, Action];
  return can(role, resource, action);
}

/** Every role allowed to perform `action` on `resource`. */
export function rolesWith(resource: Resource, action: Action): AgentRole[] {
  return [...(CAPABILITIES[`${resource}:${action}`] ?? [])];
}
