import bcrypt from "bcryptjs";
import { readJson, updateJson, writeJson } from "./json-db";
import type { Agent, AgentRole } from "./types";

const FILE = "agents.json";

type AgentsFile = { agents: Agent[] };
const empty = (): AgentsFile => ({ agents: [] });

const DEFAULT_ADMIN_HASH =
  "$2b$10$veZ9LkIlY4z.CqzEltIurOamULwq5cVJoBxbzXlFSKE9uWyDqJiz.";

/**
 * Seed the first admin(s) when the store is empty. Production never seeds a
 * known password: the first admin comes from the ADMIN_BOOTSTRAP_* env vars
 * or `npm run seed:test-accounts` in QA. Development keeps a convenience admin.
 */
async function buildSeedAgents(): Promise<Agent[]> {
  const agents: Agent[] = [];
  const bootstrapEmail = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
  const bootstrapPassword = process.env.ADMIN_BOOTSTRAP_PASSWORD;
  if (bootstrapEmail && bootstrapPassword) {
    agents.push({
      id: crypto.randomUUID(),
      name: process.env.ADMIN_BOOTSTRAP_NAME?.trim() || "Admin",
      email: bootstrapEmail,
      passwordHash: await bcrypt.hash(bootstrapPassword, 10),
      role: "admin",
      phone: process.env.ADMIN_BOOTSTRAP_PHONE?.trim() || undefined,
      active: true,
      createdAt: new Date().toISOString(),
    });
  } else if (process.env.NODE_ENV !== "production") {
    agents.push({
      id: crypto.randomUUID(),
      name: "Admin",
      email: "admin@igniterv.co.ug",
      passwordHash: DEFAULT_ADMIN_HASH,
      role: "admin",
      phone: "+256772436362",
      active: true,
      createdAt: new Date().toISOString(),
    });
  }
  return agents;
}

async function ensureAgents(): Promise<AgentsFile> {
  const data = await readJson(FILE, empty);
  if (data.agents.length > 0) return data;
  const seed = await buildSeedAgents();
  if (seed.length === 0) return data;
  let result: AgentsFile = data;
  await updateJson(FILE, empty, (current) => {
    if (current.agents.length > 0) {
      result = current;
      return current;
    }
    result = { agents: [...current.agents, ...seed] };
    return result;
  });
  return result;
}

async function writeAgents(data: AgentsFile) {
  await writeJson(FILE, data);
}

export async function getAgents(): Promise<Agent[]> {
  const data = await ensureAgents();
  return data.agents.filter((a) => a.active);
}

export async function getAgentById(id: string): Promise<Agent | null> {
  const data = await ensureAgents();
  return data.agents.find((a) => a.id === id) ?? null;
}

export async function getAgentByEmail(email: string): Promise<Agent | null> {
  const data = await ensureAgents();
  return (
    data.agents.find(
      (a) => a.email.toLowerCase() === email.toLowerCase() && a.active,
    ) ?? null
  );
}

export async function verifyAgentLogin(
  email: string,
  password: string,
): Promise<Agent | null> {
  const agent = await getAgentByEmail(email);
  if (!agent) return null;
  const ok = await bcrypt.compare(password, agent.passwordHash);
  return ok ? agent : null;
}

export async function createAgent(input: {
  name: string;
  email: string;
  password: string;
  role: AgentRole;
  phone?: string;
}): Promise<Agent> {
  const data = await ensureAgents();
  if (data.agents.some((a) => a.email.toLowerCase() === input.email.toLowerCase())) {
    throw new Error("Email already exists");
  }
  const agent: Agent = {
    id: crypto.randomUUID(),
    name: input.name,
    email: input.email.toLowerCase(),
    passwordHash: await bcrypt.hash(input.password, 10),
    role: input.role,
    phone: input.phone,
    active: true,
    createdAt: new Date().toISOString(),
  };
  data.agents.push(agent);
  await writeAgents(data);
  return agent;
}

export async function updateAgentPassword(id: string, password: string) {
  const data = await ensureAgents();
  const agent = data.agents.find((a) => a.id === id);
  if (!agent) return null;
  agent.passwordHash = await bcrypt.hash(password, 10);
  await writeAgents(data);
  return agent;
}

/**
 * Store the gauge theme picked on the workload band knob. The caller validates
 * the slug against the theme registry; this only writes it.
 */
export async function setAgentTheme(id: string, theme: string) {
  const data = await ensureAgents();
  const agent = data.agents.find((a) => a.id === id);
  if (!agent) return null;
  agent.theme = theme;
  await writeAgents(data);
  return agent;
}

export async function deactivateAgent(id: string): Promise<Agent | null> {
  const data = await ensureAgents();
  const agent = data.agents.find((a) => a.id === id);
  if (!agent) return null;
  agent.active = false;
  await writeAgents(data);
  return agent;
}
