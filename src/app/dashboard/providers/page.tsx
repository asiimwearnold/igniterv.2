import DashboardShell from "@/components/dashboard/DashboardShell";
import ProvidersPanel from "@/components/dashboard/ProvidersPanel";
import { requireDashboardPage } from "@/lib/dashboard-guard";
import AccessDenied from "@/components/dashboard/AccessDenied";

export default async function DashboardProvidersPage() {
  const access = await requireDashboardPage("partners:view");
  if (!access.allowed) {
    return <AccessDenied label="Partners" backHref={access.home} />;
  }
  return (
    <DashboardShell>
      <ProvidersPanel />
    </DashboardShell>
  );
}
