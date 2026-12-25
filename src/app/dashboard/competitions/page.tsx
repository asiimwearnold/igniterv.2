import DashboardShell from "@/components/dashboard/DashboardShell";
import CompetitionsPanel from "@/components/dashboard/CompetitionsPanel";
import { requireDashboardPage } from "@/lib/dashboard-guard";
import AccessDenied from "@/components/dashboard/AccessDenied";

export default async function CompetitionsPage() {
  const access = await requireDashboardPage("students:view");
  if (!access.allowed) {
    return <AccessDenied label="Competitions" backHref={access.home} />;
  }
  return (
    <DashboardShell>
      <CompetitionsPanel />
    </DashboardShell>
  );
}