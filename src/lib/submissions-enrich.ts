import { loadAccountContexts } from "./account-context";
import { getBookings } from "./bookings-store";
import { getHostApplications } from "./host-store";
import { getMechanicBookings } from "./mechanics-store";
import { getOrders } from "./orders-store";
import { getSellRequests } from "./sell-store";
import type { Submission } from "./types";
import {
  bookingStatusLabels,
  hostApplicationStatusLabels,
  mechanicBookingStatusLabels,
  orderStatusLabels,
  sellRequestStatusLabels,
} from "./types";

export type EnrichedSubmission = Submission & {
  account?: ReturnType<Awaited<ReturnType<typeof loadAccountContexts>>>;
  requestStatus?: string;
};

/**
 * Adds the account context and the owning entity's status to a list of tickets
 * with one read per store. The previous per-row version called
 * `resolveAccountContext` + `get*ById` for every ticket, which is an N+1 of
 * store round-trips (measured ~27s for 85 tickets).
 */
export async function enrichSubmissions(
  submissions: Submission[],
): Promise<EnrichedSubmission[]> {
  const [resolveAccount, sellRequests, hostApps, orders, bookings, mechBookings] =
    await Promise.all([
      loadAccountContexts(),
      getSellRequests(),
      getHostApplications(),
      getOrders(),
      getBookings(),
      getMechanicBookings(),
    ]);

  const sellStatus = new Map(sellRequests.map((r) => [r.id, r.status]));
  const hostStatus = new Map(hostApps.map((a) => [a.id, a.status]));
  const orderStatus = new Map(orders.map((o) => [o.id, o.status]));
  const bookingStatus = new Map(bookings.map((b) => [b.id, b.status]));
  const mechStatus = new Map(mechBookings.map((b) => [b.id, b.status]));

  return submissions.map((s) => {
    const m = s.metadata ?? {};
    let requestStatus: string | undefined;
    if (m.sellRequestId) {
      const st = sellStatus.get(m.sellRequestId);
      requestStatus = st ? sellRequestStatusLabels[st] : undefined;
    } else if (m.hostApplicationId) {
      const st = hostStatus.get(m.hostApplicationId);
      requestStatus = st ? hostApplicationStatusLabels[st] : undefined;
    } else if (m.orderId) {
      const st = orderStatus.get(m.orderId);
      requestStatus = st ? orderStatusLabels[st] : undefined;
    } else if (m.bookingId) {
      const st = bookingStatus.get(m.bookingId);
      requestStatus = st ? bookingStatusLabels[st] : undefined;
    } else if (m.mechanicBookingId) {
      const st = mechStatus.get(m.mechanicBookingId);
      requestStatus = st ? mechanicBookingStatusLabels[st] : undefined;
    }
    return { ...s, account: resolveAccount(s), requestStatus };
  });
}
