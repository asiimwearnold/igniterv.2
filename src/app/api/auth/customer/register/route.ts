import { NextResponse } from "next/server";
import { registerCustomer, toPublicCustomer } from "@/lib/customers-store";
import { setCustomerSessionCookie } from "@/lib/customer-auth";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";
import { customerRegisterSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const gate = rateLimit(`register:customer:${clientKey(request)}`, 10, 10 * 60 * 1000);
    if (!gate.ok) return tooManyRequests(gate.retryAfterSeconds);
    const body = await request.json();
    const parsed = customerRegisterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid registration details" },
        { status: 400 },
      );
    }
    const customer = await registerCustomer(parsed.data);
    // Guest records are not stamped onto the new account here: nothing proves
    // the registrant owns the email or phone they typed. The account overview
    // still shows unclaimed guest records that match BOTH the account email
    // and phone (see belongsToCustomer).
    await setCustomerSessionCookie(customer.id);
    return NextResponse.json({ customer: toPublicCustomer(customer) }, { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error";
    const status = msg.includes("already exists") ? 409 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
