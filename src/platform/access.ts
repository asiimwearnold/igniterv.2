import {
  can as staffCanBase,
  type Action,
  type Capability,
  type Resource,
} from "@/lib/permissions";
import type { AgentRole, ProviderKind } from "@/lib/types";

/**
 * Access model, second pass (docs/v3.0-architecture-review.md §2.4).
 *
 * `lib/permissions.ts` answers "what can this staff role do". This module
 * answers the same question for every actor on the platform: staff, customers,
 * partners and visitors. One table feeds the nav, the board, the API guards and
 * (in M7) the read-only affordance in the UI, so those surfaces cannot drift.
 *
 * Scope rule: a capability listed as `own` only passes when the caller passes
 * `resourceOwnerId` and it matches the actor. Missing ownership fails closed;
 * callers must say which record they are asking about.
 */

export type Actor =
  | { kind: "staff"; role: AgentRole }
  | { kind: "customer"; id: string }
  | { kind: "partner"; id: string; partnerKind: ProviderKind }
  | { kind: "visitor" };

/** Surfaces that exist for staff but are not in the staff resource table yet. */
export type StaffExtraCapability =
  | "board:view"
  | "inbox:view"
  | "inbox:edit"
  | "settings:view"
  | "notifications:view"
  | "preferences:view"
  | "preferences:edit"
  | "stats:view"
  | "trips:view"
  | "competitions:view"
  | "competitions:edit"
  | "subscriptions:view"
  | "subscriptions:edit";

export type CustomerCapability =
  | "orders:view"
  | "bookings:view"
  | "bookings:edit"
  | "mechanic_bookings:view"
  | "mechanic_bookings:edit"
  | "payments:view"
  | "reviews:edit"
  | "messages:view"
  | "messages:edit"
  | "saved:edit"
  | "profile:edit";

export type PartnerCapability =
  | "mechanic_bookings:view"
  | "mechanic_bookings:edit"
  | "orders:view"
  | "payouts:view"
  | "inventory:view"
  | "inventory:edit"
  | "profile:edit"
  | "storefronts:edit"
  | "messages:view"
  | "messages:edit";

export type VisitorCapability = "catalog:view" | "leads:create";

export type AccessCapability =
  | Capability
  | StaffExtraCapability
  | CustomerCapability
  | PartnerCapability
  | VisitorCapability;

const ALL_STAFF: AgentRole[] = ["admin", "sales_agent", "ops_agent"];

const STAFF_EXTRA: Record<StaffExtraCapability, AgentRole[]> = {
  "board:view": ALL_STAFF,
  "inbox:view": ALL_STAFF,
  "inbox:edit": ALL_STAFF,
  "settings:view": ALL_STAFF,
  "notifications:view": ALL_STAFF,
  "preferences:view": ALL_STAFF,
  "preferences:edit": ALL_STAFF,
  "stats:view": ALL_STAFF,
  "trips:view": ["admin", "ops_agent"],
  "competitions:view": ["admin", "ops_agent"],
  "competitions:edit": ["admin", "ops_agent"],
  "subscriptions:view": ["admin", "ops_agent"],
  "subscriptions:edit": ["admin", "ops_agent"],
};

/** Customer capabilities, all scoped to the caller's own records. */
const CUSTOMER: Record<CustomerCapability, "own" | "all"> = {
  "orders:view": "own",
  "bookings:view": "own",
  "bookings:edit": "own",
  "mechanic_bookings:view": "own",
  "mechanic_bookings:edit": "own",
  "payments:view": "own",
  "reviews:edit": "own",
  "messages:view": "own",
  "messages:edit": "own",
  "saved:edit": "own",
  "profile:edit": "own",
};

/** Partner capabilities. A partner only ever sees its own jobs and listings. */
const PARTNER: Record<PartnerCapability, "own" | "all"> = {
  "mechanic_bookings:view": "own",
  "mechanic_bookings:edit": "own",
  "orders:view": "own",
  "payouts:view": "own",
  "inventory:view": "own",
  "inventory:edit": "own",
  "profile:edit": "own",
  "storefronts:edit": "own",
  "messages:view": "own",
  "messages:edit": "own",
};

const VISITOR: VisitorCapability[] = ["catalog:view", "leads:create"];

function staffCapability(role: AgentRole, capability: string): boolean {
  if (capability in STAFF_EXTRA) {
    return STAFF_EXTRA[capability as StaffExtraCapability].includes(role);
  }
  const [resource, action] = capability.split(":") as [Resource, Action];
  if (!resource || !action) return false;
  return staffCanBase(role, resource, action);
}

export type CanOptions = {
  /** Owner id of the record being touched. Required for `own` scope checks. */
  resourceOwnerId?: string;
};

/**
 * True when `actor` may exercise `capability`.
 *
 * Staff are answered by the staff table (`permissions.ts`) plus the extra
 * surfaces above. Customers and partners only get `own` scope, so the caller
 * must name the record; a missing `resourceOwnerId` returns false.
 */
export function can(
  actor: Actor,
  capability: AccessCapability,
  options: CanOptions = {},
): boolean {
  const { resourceOwnerId } = options;
  switch (actor.kind) {
    case "staff":
      return staffCapability(actor.role, capability);
    case "customer": {
      const scope = CUSTOMER[capability as CustomerCapability];
      if (!scope) return false;
      return scope === "all" || (Boolean(resourceOwnerId) && resourceOwnerId === actor.id);
    }
    case "partner": {
      const scope = PARTNER[capability as PartnerCapability];
      if (!scope) return false;
      return scope === "all" || (Boolean(resourceOwnerId) && resourceOwnerId === actor.id);
    }
    case "visitor":
      return (VISITOR as string[]).includes(capability);
    default:
      return false;
  }
}

/** Every capability a staff role holds, for UI affordances and smoke tests. */
export function staffCapabilities(role: AgentRole): string[] {
  const out: string[] = [];
  for (const capability of Object.keys(STAFF_EXTRA)) {
    if (STAFF_EXTRA[capability as StaffExtraCapability].includes(role)) out.push(capability);
  }
  return out;
}

/** Capabilities that require an ownership check (used by smoke:seams). */
export function ownsOnlyCapabilities(): string[] {
  return [
    ...Object.keys(CUSTOMER).filter((c) => CUSTOMER[c as CustomerCapability] === "own"),
    ...Object.keys(PARTNER).filter((c) => PARTNER[c as PartnerCapability] === "own"),
  ];
}
