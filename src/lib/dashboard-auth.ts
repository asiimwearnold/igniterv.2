import { cookies } from "next/headers";
import {
  AGENT_SESSION_MS,
  getAgentIdFromToken,
  verifySessionToken,
} from "./session-token";
import { getAgentById } from "./agents";
import type { Agent } from "./types";

const COOKIE_NAME = "igniterv_session";

export async function getDashboardAgent(): Promise<Agent | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!(await verifySessionToken(token, AGENT_SESSION_MS))) return null;
  const id = getAgentIdFromToken(token);
  if (!id) return null;
  const agent = await getAgentById(id);
  // A deactivated agent's existing cookie must stop working immediately,
  // matching getSessionAgent() in ./auth.
  if (!agent || !agent.active) return null;
  return agent;
}
