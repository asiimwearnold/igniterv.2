import DashboardShell from "@/components/dashboard/DashboardShell";
import CarsPanel from "@/components/dashboard/CarsPanel";
import { requireDashboardPage } from "@/lib/dashboard-guard";
import AccessDenied from "@/components/dashboard/AccessDenied";

export default async function DashboardCarsPage() {
  const access = await requireDashboardPage("inventory:view");
  if (!access.allowed) {
    return <AccessDenied label="Inventory" backHref={access.home} />;
  }
  return (
    <DashboardShell>
      <CarsPanel />
    </DashboardShell>
  );
}
