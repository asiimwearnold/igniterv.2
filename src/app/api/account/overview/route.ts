import { NextResponse } from "next/server";
import { requireCustomer } from "@/lib/customer-auth";
import { toPublicCustomer } from "@/lib/customers-store";
import { getBookings } from "@/lib/bookings-store";
import { getMechanicBookings } from "@/lib/mechanics-store";
import { getOrdersByCustomer } from "@/lib/orders-store";
import { getPaymentsByCustomer, toPublicPayment } from "@/lib/payments-store";
import { getProviderByCustomerId } from "@/lib/providers-store";
import { getSavedListings, getSavedSearches } from "@/lib/account-store";
import { getReviews } from "@/lib/reviews-store";
import { getCarById } from "@/lib/cars-store";
import { getEquipmentById } from "@/lib/equipment-store";
import { getLicenseApplications, getSubmissions } from "@/lib/store";
import { getEnrollmentsByCustomer } from "@/lib/enrollments-store";
import { getSellRequests } from "@/lib/sell-store";
import { getHostApplications } from "@/lib/host-store";
import { listCustomerNotifications } from "@/lib/customer-notifications-store";
import { belongsToCustomer } from "@/lib/customer-link";
import { listTrips } from "@/lib/telemetry-store";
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
      payments,
      enrollments,
      allTrips,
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
      getPaymentsByCustomer(customer.id),
      getEnrollmentsByCustomer(customer),
      listTrips(),
    ]);

    const mine = (record: { customerId?: string; email?: string; phone?: string }) =>
      belongsToCustomer(customer, record);

    const bookings = allBookings.filter(mine);
    const mechanicBookings = allMechanicBookings.filter(mine);
    const reviews = allReviews.filter((r) => r.customerId === customer.id);
    const mySubmissions = allSubmissions.filter(mine);
    const inquiries = mySubmissions.filter((s) => INQUIRY_TYPES.has(s.type));
    // The NIN never leaves the server through the account API: staff see it
    // in the dashboard; the customer only sees that one is on file.
    const licenseApplications = allLicenses.filter(mine).map((app) => {
      const { nationalId, ...safe } = app;
      return { ...safe, nationalIdOnFile: Boolean(nationalId) };
    });
    const sellRequests = allSellRequests.filter(mine);
    const hostApplications = allHostApplications.filter(mine);

    // Lightweight trip flags so the rentals tab can show a "Live trip" chip
    // without an extra round-trip; the full live view is served per booking.
    const myBookingIds = new Set(bookings.map((b) => b.id));
    const tripFlags: Record<string, { active: boolean; provider: string }> = {};
    for (const { bookingId, trip } of allTrips) {
      if (!myBookingIds.has(bookingId)) continue;
      tripFlags[bookingId] = {
        active: Boolean(trip.startedAt) && !trip.endedAt,
        provider: trip.provider,
      };
    }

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

    // A partner account created while signed in as this customer (reseller link).
    const linkedProvider = await getProviderByCustomerId(customer.id).catch(() => null);
    const { notifications, unread: notificationsUnread } =
      await listCustomerNotifications(customer.id);

    return NextResponse.json({
      customer: toPublicCustomer(customer),
      bookings,
      reseller: linkedProvider
        ? {
            id: linkedProvider.id,
            businessName: linkedProvider.businessName,
            status: linkedProvider.status,
            kind: linkedProvider.kind,
          }
        : null,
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
      payments: payments.map(toPublicPayment),
      trips: tripFlags,
      notifications,
      notificationsUnread,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Unauthorized" ? 401 : 500 },
    );
  }
}
