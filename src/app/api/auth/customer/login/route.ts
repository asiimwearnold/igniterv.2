import { NextResponse } from "next/server";
import { toPublicCustomer, verifyCustomerLogin } from "@/lib/customers-store";
import { setCustomerSessionCookie } from "@/lib/customer-auth";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";
import { customerLoginSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = customerLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 400 });
    }
    const attempt = rateLimit(
      `login:customer:${clientKey(request)}:${parsed.data.email.toLowerCase()}`,
      15,
      10 * 60 * 1000,
    );
    if (!attempt.ok) return tooManyRequests(attempt.retryAfterSeconds);

    const customer = await verifyCustomerLogin(
      parsed.data.email,
      parsed.data.password,
    );
    if (!customer) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }
    await setCustomerSessionCookie(customer.id);
    return NextResponse.json({ customer: toPublicCustomer(customer) });
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
