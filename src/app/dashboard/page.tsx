import DashboardShell from "@/components/dashboard/DashboardShell";
import LeadsPanel from "@/components/dashboard/LeadsPanel";

export default function DashboardPage() {
  return (
    <DashboardShell>
      <LeadsPanel />
    </DashboardShell>
  );
}
