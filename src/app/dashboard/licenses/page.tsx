import DashboardShell from "@/components/dashboard/DashboardShell";
import LicensesPanel from "@/components/dashboard/LicensesPanel";
import { requireDashboardPage } from "@/lib/dashboard-guard";
import AccessDenied from "@/components/dashboard/AccessDenied";

export default async function DashboardLicensesPage() {
  const access = await requireDashboardPage("licences:view");
  if (!access.allowed) {
    return <AccessDenied label="Licenses" backHref={access.home} />;
  }
  return (
    <DashboardShell>
      <LicensesPanel />
    </DashboardShell>
  );
}
