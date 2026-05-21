import { redirect } from "next/navigation";
import { getSessionAgent } from "@/lib/auth";
import DashboardShell from "@/components/dashboard/DashboardShell";
import AgentsPanel from "@/components/dashboard/AgentsPanel";

export default async function DashboardAgentsPage() {
  const agent = await getSessionAgent();
  if (!agent || agent.role !== "admin") {
    redirect("/dashboard");
  }
  return (
    <DashboardShell>
      <AgentsPanel />
    </DashboardShell>
  );
}
