import DashboardShell from "@/components/dashboard/DashboardShell";
import StudentsPanel from "@/components/dashboard/StudentsPanel";

export default function StudentsPage() {
  return (
    <DashboardShell>
      <StudentsPanel />
    </DashboardShell>
  );
}
