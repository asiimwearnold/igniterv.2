import { cookies } from "next/headers";
import { getAgentIdFromToken, verifySessionToken } from "./session-token";
import { getAgentById } from "./agents";
import type { Agent } from "./types";

const COOKIE_NAME = "igniterv_session";

export async function getDashboardAgent(): Promise<Agent | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!(await verifySessionToken(token))) return null;
  const id = getAgentIdFromToken(token);
  if (!id) return null;
  return getAgentById(id);
}
