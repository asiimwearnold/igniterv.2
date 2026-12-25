import DashboardShell from "@/components/dashboard/DashboardShell";
import EquipmentPanel from "@/components/dashboard/EquipmentPanel";
import { requireDashboardPage } from "@/lib/dashboard-guard";
import AccessDenied from "@/components/dashboard/AccessDenied";

export default async function DashboardEquipmentPage() {
  const access = await requireDashboardPage("equipment:view");
  if (!access.allowed) {
    return <AccessDenied label="Equipment" backHref={access.home} />;
  }
  return (
    <DashboardShell>
      <EquipmentPanel />
    </DashboardShell>
  );
}
