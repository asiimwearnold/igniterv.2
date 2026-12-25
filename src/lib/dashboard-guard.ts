import { redirect } from "next/navigation";
import { getSessionAgent } from "./auth";
import { can, type Action, type Capability, type Resource } from "./permissions";

export type DashboardAccess = { allowed: boolean; home: string };

/**
 * Server-side page guard: a signed-out visitor is redirected to the staff
 * login; a signed-in role without the capability is handed a 403 screen (see
 * `AccessDenied`) instead of a silently empty panel. `capability: null` means
 * "any signed-in staff member".
 */
export async function requireDashboardPage(
  capability: Capability | null,
): Promise<DashboardAccess> {
  const agent = await getSessionAgent();
  if (!agent) redirect("/dashboard/login");

  const home = agent.role === "sales_agent" ? "/dashboard/leads" : "/dashboard";
  if (!capability) return { allowed: true, home };

  const [resource, action] = capability.split(":") as [Resource, Action];
  return { allowed: can(agent.role, resource, action), home };
}
