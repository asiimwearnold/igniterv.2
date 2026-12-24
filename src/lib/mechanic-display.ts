import type { Mechanic } from "./types";

/** Two-letter avatar initials for a mechanic or garage name. */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/**
 * Mobile mechanics travel to the customer ("we come to you"). The mechanic
 * record has no explicit flag, so this reads the specialty / garage name.
 */
export function isMobileMechanic(mechanic: Mechanic): boolean {
  return /mobile/i.test(`${mechanic.specialty} ${mechanic.garage}`);
}
