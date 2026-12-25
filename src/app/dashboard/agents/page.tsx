import DashboardShell from "@/components/dashboard/DashboardShell";
import AgentsPanel from "@/components/dashboard/AgentsPanel";
import { requireDashboardPage } from "@/lib/dashboard-guard";
import AccessDenied from "@/components/dashboard/AccessDenied";

export default async function DashboardAgentsPage() {
  const access = await requireDashboardPage("agents:view");
  if (!access.allowed) {
    return <AccessDenied label="Agents" backHref={access.home} />;
  }
  return (
    <DashboardShell>
      <AgentsPanel />
    </DashboardShell>
  );
}
