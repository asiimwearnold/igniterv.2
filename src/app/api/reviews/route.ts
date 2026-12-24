import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireCustomer } from "@/lib/customer-auth";
import { getReviews, upsertReview } from "@/lib/reviews-store";
import { getCarById } from "@/lib/cars-store";
import { getEquipmentById } from "@/lib/equipment-store";
import { getMechanicById } from "@/lib/mechanics-store";
import type { ReviewTargetType } from "@/lib/types";
import { reviewSchema } from "@/lib/validation";

/** Cache public review reads for 30s; POST (write) is never cached. */
export const revalidate = 30;

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const targetType = searchParams.get("targetType") as ReviewTargetType | null;
    const targetId = searchParams.get("targetId");

    if (targetType && targetId) {
      const reviews = await getReviews({ targetType, targetId });
      const average =
        reviews.length > 0
          ? Math.round(
              (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length) * 10,
            ) / 10
          : 0;
      return NextResponse.json({
        reviews,
        summary: { average, count: reviews.length },
      });
    }

    return NextResponse.json({ reviews: await getReviews() });
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const customer = await requireCustomer();
    const body = await request.json();
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid review" },
        { status: 400 },
      );
    }
    const d = parsed.data;

    let exists = false;
    if (d.targetType === "mechanic") {
      exists = Boolean(await getMechanicById(d.targetId));
    } else {
      exists = Boolean(
        (await getCarById(d.targetId)) || (await getEquipmentById(d.targetId)),
      );
    }
    if (!exists) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    const review = await upsertReview({
      targetType: d.targetType,
      targetId: d.targetId,
      customerId: customer.id,
      customerName: customer.name,
      rating: d.rating,
      title: d.title || undefined,
      body: d.body,
    });
    // Mechanic profiles server-render their reviews — refresh the cached page.
    if (d.targetType === "mechanic") {
      revalidatePath("/mechanics/[slug]", "page");
    }
    return NextResponse.json({ review }, { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Unauthorized" ? 401 : 500 },
    );
  }
}
