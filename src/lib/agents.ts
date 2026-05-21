import { promises as fs } from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import type { Agent, AgentRole } from "./types";

const AGENTS_PATH = path.join(process.cwd(), "data", "agents.json");

type AgentsFile = { agents: Agent[] };

const DEFAULT_ADMIN_HASH =
  "$2b$10$qvxtZyiT9AkmniEOkulGXerVEYjifSJuM9bHpuzIcDqKpZ5WeG.U2";

async function ensureAgents(): Promise<AgentsFile> {
  try {
    const raw = await fs.readFile(AGENTS_PATH, "utf-8");
    return JSON.parse(raw) as AgentsFile;
  } catch {
    const seed: AgentsFile = {
      agents: [
        {
          id: crypto.randomUUID(),
          name: "Admin",
          email: "admin@igniterv.co.ug",
          passwordHash: DEFAULT_ADMIN_HASH,
          role: "admin",
          phone: "+256772436362",
          active: true,
          createdAt: new Date().toISOString(),
        },
      ],
    };
    await fs.mkdir(path.dirname(AGENTS_PATH), { recursive: true });
    await fs.writeFile(AGENTS_PATH, JSON.stringify(seed, null, 2));
    return seed;
  }
}

async function writeAgents(data: AgentsFile) {
  await fs.mkdir(path.dirname(AGENTS_PATH), { recursive: true });
  await fs.writeFile(AGENTS_PATH, JSON.stringify(data, null, 2));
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

export async function deactivateAgent(id: string): Promise<Agent | null> {
  const data = await ensureAgents();
  const agent = data.agents.find((a) => a.id === id);
  if (!agent) return null;
  agent.active = false;
  await writeAgents(data);
  return agent;
}
