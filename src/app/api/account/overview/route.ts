import { NextResponse } from "next/server";
import { requireCustomer } from "@/lib/customer-auth";
import { toPublicCustomer } from "@/lib/customers-store";
import { getBookings } from "@/lib/bookings-store";
import { getMechanicBookings } from "@/lib/mechanics-store";
import { getOrdersByCustomer } from "@/lib/orders-store";
import { getSavedListings, getSavedSearches } from "@/lib/account-store";
import { getReviews } from "@/lib/reviews-store";
import { getCarById } from "@/lib/cars-store";
import { getEquipmentById } from "@/lib/equipment-store";
import { getLicenseApplications, getSubmissions } from "@/lib/store";
import { getSellRequests } from "@/lib/sell-store";
import { getHostApplications } from "@/lib/host-store";
import { belongsToCustomer } from "@/lib/customer-link";
import { listingHref } from "@/lib/slug";

/** Submission types shown as "enquiries" (not tied to a booking/order record). */
const INQUIRY_TYPES = new Set([
  "car_inquiry",
  "equipment_inquiry",
  "test_drive",
  "financing",
  "trade_in",
]);

export async function GET() {
  try {
    const customer = await requireCustomer();
    const [
      allBookings,
      allMechanicBookings,
      orders,
      savedListings,
      savedSearches,
      allReviews,
      allSubmissions,
      allLicenses,
      allSellRequests,
      allHostApplications,
    ] = await Promise.all([
      getBookings(),
      getMechanicBookings(),
      getOrdersByCustomer(customer.id),
      getSavedListings(customer.id),
      getSavedSearches(customer.id),
      getReviews(),
      getSubmissions(),
      getLicenseApplications(),
      getSellRequests(),
      getHostApplications(),
    ]);

    const mine = (record: { customerId?: string; email?: string; phone?: string }) =>
      belongsToCustomer(customer, record);

    const bookings = allBookings.filter(mine);
    const mechanicBookings = allMechanicBookings.filter(mine);
    const reviews = allReviews.filter((r) => r.customerId === customer.id);
    const mySubmissions = allSubmissions.filter(mine);
    const enrollments = mySubmissions.filter(
      (s) => s.type === "enrollment" || s.type === "license_help",
    );
    const inquiries = mySubmissions.filter((s) => INQUIRY_TYPES.has(s.type));
    const licenseApplications = allLicenses.filter(mine);
    const sellRequests = allSellRequests.filter(mine);
    const hostApplications = allHostApplications.filter(mine);

    const enrichedSaved = await Promise.all(
      savedListings.map(async (saved) => {
        const item =
          saved.kind === "car"
            ? await getCarById(saved.listingId)
            : await getEquipmentById(saved.listingId);
        return {
          ...saved,
          listing: item
            ? {
                name: item.name,
                imageUrl: item.imageUrl,
                price: item.price,
                available: item.available !== false,
                href: listingHref(item.name, item.id),
              }
            : null,
        };
      }),
    );

    return NextResponse.json({
      customer: toPublicCustomer(customer),
      bookings,
      mechanicBookings,
      orders,
      savedListings: enrichedSaved,
      savedSearches,
      reviews,
      enrollments,
      inquiries,
      licenseApplications,
      sellRequests,
      hostApplications,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Unauthorized" ? 401 : 500 },
    );
  }
}
