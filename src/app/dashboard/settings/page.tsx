import DashboardShell from "@/components/dashboard/DashboardShell";
import SettingsPanel from "@/components/dashboard/SettingsPanel";
import { requireDashboardPage } from "@/lib/dashboard-guard";

export default async function DashboardSettingsPage() {
  await requireDashboardPage(null);
  return (
    <DashboardShell>
      <SettingsPanel />
    </DashboardShell>
  );
}
