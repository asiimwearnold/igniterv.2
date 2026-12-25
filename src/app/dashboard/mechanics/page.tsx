import DashboardShell from "@/components/dashboard/DashboardShell";
import MechanicsPanel from "@/components/dashboard/MechanicsPanel";
import { requireDashboardPage } from "@/lib/dashboard-guard";
import AccessDenied from "@/components/dashboard/AccessDenied";

export default async function DashboardMechanicsPage() {
  const access = await requireDashboardPage("partners:view");
  if (!access.allowed) {
    return <AccessDenied label="Mechanics" backHref={access.home} />;
  }
  return (
    <DashboardShell>
      <MechanicsPanel />
    </DashboardShell>
  );
}
