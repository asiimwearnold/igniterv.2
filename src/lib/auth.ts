import { cookies } from "next/headers";
import {
  AGENT_SESSION_MS,
  createSessionToken,
  getAgentIdFromToken,
  verifySessionToken,
} from "./session-token";
import { getAgentById } from "./agents";
import type { Agent } from "./types";
import { can, type Action, type Resource } from "./permissions";

const COOKIE_NAME = "igniterv_session";
const MAX_AGE = 60 * 60 * 24 * 7;

export { verifySessionToken, getAgentIdFromToken, AGENT_SESSION_MS };

export async function setSessionCookie(agentId: string) {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, await createSessionToken(agentId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: MAX_AGE,
    path: "/",
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

/** Resolve the signed-in agent id from the session cookie (no DB read). */
export async function getAgentSessionId(): Promise<string | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!(await verifySessionToken(token, AGENT_SESSION_MS))) return null;
  return getAgentIdFromToken(token);
}

export async function getSessionAgent(): Promise<Agent | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!(await verifySessionToken(token, AGENT_SESSION_MS))) return null;
  const agentId = getAgentIdFromToken(token);
  if (!agentId) return null;
  const agent = await getAgentById(agentId);
  // A deactivated agent's existing cookie must stop working immediately.
  if (!agent || !agent.active) return null;
  return agent;
}

export async function requireAgent(): Promise<Agent> {
  const agent = await getSessionAgent();
  if (!agent) throw new Error("Unauthorized");
  return agent;
}

export async function requireAdmin(): Promise<Agent> {
  const agent = await requireAgent();
  if (agent.role !== "admin") throw new Error("Forbidden");
  return agent;
}

/** Admin or Operations agent — inspections, approvals, fulfilment, dispatch. */
export async function requireOps(): Promise<Agent> {
  const agent = await requireAgent();
  if (agent.role !== "admin" && agent.role !== "ops_agent") {
    throw new Error("Forbidden");
  }
  return agent;
}

/** Admin or Sales agent — customer lead tickets. */
export async function requireSales(): Promise<Agent> {
  const agent = await requireAgent();
  if (agent.role !== "admin" && agent.role !== "sales_agent") {
    throw new Error("Forbidden");
  }
  return agent;
}

/**
 * Resolve the signed-in agent and require `action` on `resource` per the
 * single permission table in `permissions.ts`. Replaces the bespoke
 * `requireAdmin` / `requireOps` / `requireSales` guards in dashboard routes.
 */
export async function requirePermission(
  resource: Resource,
  action: Action,
): Promise<Agent> {
  const agent = await requireAgent();
  if (!can(agent.role, resource, action)) throw new Error("Forbidden");
  return agent;
}
