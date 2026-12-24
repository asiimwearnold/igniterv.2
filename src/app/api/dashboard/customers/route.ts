import { NextResponse } from "next/server";
import { requireAgent } from "@/lib/auth";
import { getCustomers, toPublicCustomer } from "@/lib/customers-store";

/** GET — every registered customer account (for the dashboard Customers screen). */
export async function GET() {
  try {
    await requireAgent();
    const customers = await getCustomers();
    const list = [...customers]
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
      .map(toPublicCustomer);
    return NextResponse.json(list);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    const status = msg === "Unauthorized" ? 401 : msg === "Forbidden" ? 403 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
