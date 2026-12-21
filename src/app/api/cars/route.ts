import { NextResponse } from "next/server";
import { getCars } from "@/lib/cars-store";

/** Cache the public listing feed for 60s (CDN + server) instead of reading disk per request. */
export const revalidate = 60;

export async function GET() {
  try {
    const cars = await getCars();
    return NextResponse.json(cars);
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
