import { NextResponse } from "next/server";
import { getSessionCustomer } from "@/lib/customer-auth";
import { toPublicCustomer } from "@/lib/customers-store";

export async function GET() {
  const customer = await getSessionCustomer();
  return NextResponse.json({
    customer: customer ? toPublicCustomer(customer) : null,
  });
}
