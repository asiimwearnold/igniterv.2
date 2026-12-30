import { NextResponse } from "next/server";
import { requireCustomer } from "@/lib/customer-auth";
import {
  listCustomerNotifications,
  markCustomerNotificationsRead,
} from "@/lib/customer-notifications-store";

/**
 * The customer's own notification list (finding V2-08, phase M1).
 *
 * GET: the newest rows plus the unread count for the account "Updates" tab.
 * POST: mark one row (body.id) or every row as read. Rows are written by the
 * comms subscriber on domain events, never from the client.
 */
export async function GET() {
  try {
    const customer = await requireCustomer();
    return NextResponse.json(await listCustomerNotifications(customer.id));
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json({ error: msg }, { status: msg === "Unauthorized" ? 401 : 500 });
  }
}

export async function POST(request: Request) {
  try {
    const customer = await requireCustomer();
    const body = (await request.json().catch(() => ({}))) as { id?: unknown };
    const id = typeof body.id === "string" && body.id ? body.id : undefined;
    const changed = await markCustomerNotificationsRead(customer.id, id);
    const list = await listCustomerNotifications(customer.id);
    return NextResponse.json({ changed, ...list });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json({ error: msg }, { status: msg === "Unauthorized" ? 401 : 500 });
  }
}
