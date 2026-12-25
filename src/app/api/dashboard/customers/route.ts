import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { getCustomers, toPublicCustomer } from "@/lib/customers-store";
import { getSubmissions } from "@/lib/store";

/** GET — every registered customer account (for the dashboard Customers screen). */
export async function GET() {
  try {
    const agent = await requirePermission("customers", "view");
    const [customers, submissions] = await Promise.all([
      getCustomers(),
      getSubmissions(),
    ]);

    // Latest activity per customer: their own record, or their most recent
    // ticket (a lead/booking/order/enrolment is mirrored as a submission).
    const lastActivity = new Map<string, string>();
    for (const c of customers) lastActivity.set(c.id, c.updatedAt ?? c.createdAt);
    for (const s of submissions) {
      if (!s.customerId) continue;
      const cur = lastActivity.get(s.customerId);
      if (!cur || s.createdAt > cur) lastActivity.set(s.customerId, s.createdAt);
    }

    const list = [...customers].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

    // Sales sees name, phone, interests and last activity only (no email) —
    // the customer list is a call/follow-up tool, not a data export
    // (ROLES_AND_ACCESS_REVIEW.md Task 4).
    if (agent.role === "sales_agent") {
      return NextResponse.json(
        list.map((c) => ({
          id: c.id,
          name: c.name,
          phone: c.phone,
          purposes: c.purposes ?? [],
          lastActivityAt: lastActivity.get(c.id),
        })),
      );
    }

    return NextResponse.json(
      list.map((c) => ({
        ...toPublicCustomer(c),
        lastActivityAt: lastActivity.get(c.id),
      })),
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    const status = msg === "Unauthorized" ? 401 : msg === "Forbidden" ? 403 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
