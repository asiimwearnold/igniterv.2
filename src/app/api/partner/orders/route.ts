import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { getOrders } from "@/lib/orders-store";
import { requireProvider } from "@/lib/provider-auth";

export type PartnerOrderLine = {
  orderId: string;
  orderRef: string;
  createdAt: string;
  status: string;
  paymentStatus?: string;
  fulfilment: string;
  customerName: string;
  item: {
    listingId: string;
    name: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  };
};

/** GET — order lines containing this reseller's items (never other vendors'). */
export async function GET() {
  try {
    const provider = await requireProvider();
    if (provider.kind !== "equipment_reseller") throw new Error("Forbidden");
    const orders = await getOrders();
    const lines: PartnerOrderLine[] = [];
    for (const order of orders) {
      for (const item of order.items) {
        if (item.kind !== "equipment" || item.providerId !== provider.id) continue;
        lines.push({
          orderId: order.id,
          orderRef: order.id.slice(0, 8).toUpperCase(),
          createdAt: order.createdAt,
          status: order.status,
          paymentStatus: order.paymentStatus,
          fulfilment: order.fulfilment,
          customerName: order.customerName,
          item: {
            listingId: item.listingId,
            name: item.name,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            lineTotal: item.lineTotal,
          },
        });
      }
    }
    return NextResponse.json(lines);
  } catch (e) {
    return apiError(e);
  }
}
