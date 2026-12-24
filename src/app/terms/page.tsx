import type { Metadata } from "next";
import Link from "next/link";
import SiteLayout from "@/components/SiteLayout";
import PageSidebarLayout from "@/components/PageSidebarLayout";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Terms of Use — Ignite RV",
  description:
    "The terms that apply when you use the Ignite RV marketplace, place orders, book rentals and services, or list a vehicle or part.",
};

export default function TermsPage() {
  return (
    <SiteLayout>
      <div className="inner-page">
        <div className="inner-page__hero">
          <div className="inner-page__hero-inner">
            <div className="section-label">Legal</div>
            <h1 className="inner-page__title">
              Terms of <em>Use</em>
            </h1>
            <p className="inner-page__sub">
              Last updated: December 2026 · Please read these terms before using Ignite
              RV.
            </p>
          </div>
        </div>
        <div className="inner-page__body">
          <PageSidebarLayout
            active="contact"
            sections={[
              { href: "#accounts", label: "Accounts" },
              { href: "#orders-payments", label: "Orders & payments" },
              { href: "#rentals", label: "Rentals & deposits" },
              { href: "#listings", label: "Selling & listings" },
              { href: "#services", label: "Mechanics, school & licences" },
              { href: "#terms-contact", label: "Liability & contact" },
            ]}
          >
            <article className="legal-card">
              <section id="accounts">
                <h2>1. Using Ignite RV &amp; accounts</h2>
                <p>
                  By using igniterv.co.ug or the Ignite RV app you agree to these terms.
                  You are responsible for the accuracy of the details you provide and
                  for keeping your password secure. You must be 18 or older to buy,
                  rent or list a vehicle. We may suspend an account that is used for
                  fraud, abuse or false information.
                </p>
              </section>

              <section id="orders-payments">
                <h2>2. Orders &amp; payments</h2>
                <ul>
                  <li>
                    Placing an order is a request. Our team confirms stock, the final
                    total and pick-up or delivery by phone before it is fulfilled.
                  </li>
                  <li>
                    Parts and accessories can be paid on collection or delivery, or
                    online through our payment provider. Every order shows a payment
                    reference in your account.
                  </li>
                  <li>
                    If an item is unavailable after you pay, we refund the full amount
                    to the same payment method. Before confirmation you may cancel for
                    a full refund; after payment and before handover, refunds are made
                    less any non-refundable provider fees; after handover a 24-hour
                    defect window applies to reported faults.
                  </li>
                  <li>
                    Prices are in Ugandan Shillings (UGX) and may change until an order
                    is confirmed.
                  </li>
                </ul>
              </section>

              <section id="rentals">
                <h2>3. Rentals &amp; deposits</h2>
                <ul>
                  <li>
                    A rental booking is confirmed by our team by phone. The renter must
                    hold a valid driving licence and present it at handover.
                  </li>
                  <li>
                    Bookings may be cancelled before they become active; cancellation
                    terms are confirmed with the booking.
                  </li>
                  <li>
                    Refundable security deposits are returned after the vehicle is
                    checked at return, less any agreed charges for damage, fuel or late
                    return.
                  </li>
                </ul>
              </section>

              <section id="listings">
                <h2>4. Selling &amp; listings</h2>
                <ul>
                  <li>
                    Cars listed through Ignite RV are inspected before they go live;
                    listings that fail inspection are returned with the reasons.
                  </li>
                  <li>
                    You must own the vehicle or part, or be authorised to sell it, and
                    the information and photos you provide must be accurate.
                  </li>
                  <li>
                    Approved resellers may publish parts through the Partner Portal.
                    Commission is agreed at onboarding, deducted from each sale, and
                    payouts are scheduled after the order completes.
                  </li>
                  <li>We may unpublish a listing that breaches these terms.</li>
                </ul>
              </section>

              <section id="services">
                <h2>5. Mechanics, driving school &amp; licences</h2>
                <p>
                  Mechanic bookings are fulfilled by independent garages; you pay the
                  garage after the service unless agreed otherwise. Driving school and
                  licence-processing services are delivered offline and confirmed by
                  our team. Repair work is covered by the garage&apos;s own warranty;
                  Ignite RV records the repair report and inspection in your account.
                </p>
              </section>

              <section id="terms-contact">
                <h2>6. Liability, changes &amp; contact</h2>
                <ul>
                  <li>
                    The marketplace is provided as-is. To the extent permitted by law,
                    Ignite RV is not liable for indirect losses arising from use of the
                    site; nothing in these terms limits liability that cannot be
                    limited by Ugandan law.
                  </li>
                  <li>
                    We may update these terms; the &quot;last updated&quot; date shows
                    when. Continued use after an update means you accept the new
                    terms.
                  </li>
                  <li>
                    These terms are governed by the laws of Uganda. Questions:{" "}
                    {SITE.address} ·{" "}
                    <a href={`tel:${SITE.phoneTel}`}>{SITE.phoneDisplay}</a> ·{" "}
                    <a href={`mailto:${SITE.email}`}>{SITE.email}</a>. See also our{" "}
                    <Link href="/privacy">Privacy Policy</Link>.
                  </li>
                </ul>
              </section>
            </article>
          </PageSidebarLayout>
        </div>
      </div>
    </SiteLayout>
  );
}
