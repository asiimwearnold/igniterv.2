import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";

const [, , emailArg, passwordArg] = process.argv;
const file = path.join(process.cwd(), "data", "agents.json");

if (!emailArg) {
  console.error("Usage: npm run reset-password -- <email> [new-password]");
  console.error("If new-password is omitted, DASHBOARD_PASSWORD from .env.local is used.");
  process.exit(1);
}

const password = passwordArg || process.env.DASHBOARD_PASSWORD;
if (!password) {
  console.error("No password given and DASHBOARD_PASSWORD is not set.");
  process.exit(1);
}
if (password.length < 6) {
  console.error("Password must be at least 6 characters.");
  process.exit(1);
}

let data;
try {
  data = JSON.parse(fs.readFileSync(file, "utf-8"));
} catch {
  console.error(`Could not read ${file}. Start the app once to seed it, or create the file.`);
  process.exit(1);
}

const agents = data.agents ?? [];
const agent = agents.find(
  (a) => a.email.toLowerCase() === emailArg.toLowerCase(),
);

if (!agent) {
  console.error(`No agent found with email "${emailArg}".`);
  console.error(
    "Existing agents: " + (agents.map((a) => `${a.email} (${a.role})`).join(", ") || "none"),
  );
  process.exit(1);
}

agent.passwordHash = bcrypt.hashSync(password, 10);
agent.active = true;
fs.writeFileSync(file, JSON.stringify(data, null, 2));

console.log(`Password updated for ${agent.email} (${agent.role}).`);
console.log("Sign in at /dashboard/login with that email and the new password.");
