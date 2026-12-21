import { NextResponse } from "next/server";
import { requireCustomer } from "@/lib/customer-auth";
import { changeCustomerPassword } from "@/lib/customers-store";
import { customerPasswordSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const customer = await requireCustomer();
    const body = await request.json();
    const parsed = customerPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid password" },
        { status: 400 },
      );
    }
    const result = await changeCustomerPassword(
      customer.id,
      parsed.data.currentPassword,
      parsed.data.newPassword,
    );
    if (result === "wrong_password") {
      return NextResponse.json(
        { error: "Your current password is incorrect." },
        { status: 400 },
      );
    }
    if (result !== "ok") {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Unauthorized" ? 401 : 500 },
    );
  }
}
