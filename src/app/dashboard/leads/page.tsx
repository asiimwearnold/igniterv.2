import DashboardShell from "@/components/dashboard/DashboardShell";
import LeadsPanel from "@/components/dashboard/LeadsPanel";
import { requireDashboardPage } from "@/lib/dashboard-guard";
import AccessDenied from "@/components/dashboard/AccessDenied";

export default async function DashboardLeadsPage() {
  const access = await requireDashboardPage("leads:view");
  if (!access.allowed) {
    return <AccessDenied label="Leads" backHref={access.home} />;
  }
  return (
    <DashboardShell>
      <LeadsPanel />
    </DashboardShell>
  );
}