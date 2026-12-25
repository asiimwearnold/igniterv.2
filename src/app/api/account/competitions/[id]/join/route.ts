import { NextResponse } from "next/server";
import { requireCustomer } from "@/lib/customer-auth";
import { COMPETITIONS } from "@/data/badges";
import { joinCompetition } from "@/lib/competitions-store";

/** POST — a signed-in customer joins a competition. */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const customer = await requireCustomer();
    const { id } = await params;
    if (!COMPETITIONS.some((c) => c.id === id)) {
      return NextResponse.json({ error: "Competition not found" }, { status: 404 });
    }
    const entry = await joinCompetition({
      competitionId: id,
      customerId: customer.id,
      name: customer.name,
      phone: customer.phone,
    });
    return NextResponse.json({ entry });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Unauthorized" ? 401 : 500 },
    );
  }
}
