import { NextResponse } from "next/server";
import { getReviewSummaries } from "@/lib/reviews-store";

export const revalidate = 60;

export async function GET() {
  try {
    return NextResponse.json(await getReviewSummaries());
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
