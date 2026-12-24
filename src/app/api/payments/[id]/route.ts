import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { requireCustomer } from "@/lib/customer-auth";
import { getPaymentById, toPublicPayment } from "@/lib/payments-store";

/** A customer can read only their own payment. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const customer = await requireCustomer();
    const { id } = await params;
    const payment = await getPaymentById(id);
    if (!payment || payment.customerId !== customer.id) {
      return NextResponse.json({ error: "Payment not found" }, { status: 404 });
    }
    return NextResponse.json(toPublicPayment(payment));
  } catch (e) {
    return apiError(e);
  }
}
