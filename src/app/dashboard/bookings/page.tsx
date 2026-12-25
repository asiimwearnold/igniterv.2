import DashboardShell from "@/components/dashboard/DashboardShell";
import BookingsPanel from "@/components/dashboard/BookingsPanel";
import { requireDashboardPage } from "@/lib/dashboard-guard";
import AccessDenied from "@/components/dashboard/AccessDenied";

export default async function DashboardBookingsPage() {
  const access = await requireDashboardPage("bookings:view");
  if (!access.allowed) {
    return <AccessDenied label="Bookings" backHref={access.home} />;
  }
  return (
    <DashboardShell>
      <BookingsPanel />
    </DashboardShell>
  );
}
