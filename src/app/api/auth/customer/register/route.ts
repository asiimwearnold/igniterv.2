import { NextResponse } from "next/server";
import { registerCustomer, toPublicCustomer } from "@/lib/customers-store";
import { claimCustomerRecords } from "@/lib/customer-link";
import { setCustomerSessionCookie } from "@/lib/customer-auth";
import { customerRegisterSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = customerRegisterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid registration details" },
        { status: 400 },
      );
    }
    const customer = await registerCustomer(parsed.data);
    // Attach any guest records (bookings, enrolments, licence, sell, host…)
    // created earlier with the same email or phone to this new account.
    await claimCustomerRecords(customer).catch(() => 0);
    await setCustomerSessionCookie(customer.id);
    return NextResponse.json({ customer: toPublicCustomer(customer) }, { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error";
    const status = msg.includes("already exists") ? 409 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
