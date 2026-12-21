import { NextResponse } from "next/server";
import { requireCustomer } from "@/lib/customer-auth";
import { toPublicCustomer, updateCustomerProfile } from "@/lib/customers-store";
import { customerProfileSchema } from "@/lib/validation";

export async function GET() {
  try {
    const customer = await requireCustomer();
    return NextResponse.json({ customer: toPublicCustomer(customer) });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Unauthorized" ? 401 : 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const customer = await requireCustomer();
    const body = await request.json();
    const parsed = customerProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid profile details" },
        { status: 400 },
      );
    }
    const updated = await updateCustomerProfile(customer.id, parsed.data);
    if (!updated) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }
    return NextResponse.json({ customer: toPublicCustomer(updated) });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Unauthorized" ? 401 : 500 },
    );
  }
}
