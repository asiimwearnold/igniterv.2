import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { requireCustomer } from "@/lib/customer-auth";
import { getPaymentById, toPublicPayment } from "@/lib/payments-store";
import { retryPayment } from "@/lib/payments-service";

/**
 * Re-open a pending payment: refreshes the provider checkout link (or the
 * manual instructions) for the customer who owns it.
 */
export async function POST(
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
    if (payment.status === "paid" || payment.status === "refunded") {
      return NextResponse.json(
        { error: "This payment is already settled." },
        { status: 409 },
      );
    }
    const updated = await retryPayment(payment, {
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
    });
    return NextResponse.json(toPublicPayment(updated));
  } catch (e) {
    return apiError(e);
  }
}
