import DashboardShell from "@/components/dashboard/DashboardShell";
import StudentsPanel from "@/components/dashboard/StudentsPanel";
import { requireDashboardPage } from "@/lib/dashboard-guard";
import AccessDenied from "@/components/dashboard/AccessDenied";

export default async function StudentsPage() {
  const access = await requireDashboardPage("students:view");
  if (!access.allowed) {
    return <AccessDenied label="Students" backHref={access.home} />;
  }
  return (
    <DashboardShell>
      <StudentsPanel />
    </DashboardShell>
  );
}
