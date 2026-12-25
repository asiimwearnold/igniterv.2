import DashboardShell from "@/components/dashboard/DashboardShell";
import HostsPanel from "@/components/dashboard/HostsPanel";
import { requireDashboardPage } from "@/lib/dashboard-guard";
import AccessDenied from "@/components/dashboard/AccessDenied";

export default async function DashboardHostsPage() {
  const access = await requireDashboardPage("hosts:view");
  if (!access.allowed) {
    return <AccessDenied label="Hosts" backHref={access.home} />;
  }
  return (
    <DashboardShell>
      <HostsPanel />
    </DashboardShell>
  );
}
