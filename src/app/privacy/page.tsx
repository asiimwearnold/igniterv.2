import type { Metadata } from "next";
import Link from "next/link";
import SiteLayout from "@/components/SiteLayout";
import PageSidebarLayout from "@/components/PageSidebarLayout";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy Policy — Ignite RV",
  description:
    "How Ignite RV collects, uses, stores and protects your personal data under Uganda's Data Protection and Privacy Act, 2019.",
};

export default function PrivacyPage() {
  return (
    <SiteLayout>
      <div className="inner-page">
        <div className="inner-page__hero">
          <div className="inner-page__hero-inner">
            <div className="section-label">Legal</div>
            <h1 className="inner-page__title">
              Privacy <em>Policy</em>
            </h1>
            <p className="inner-page__sub">
              Last updated: December 2026 · Applies to Ignite RV at igniterv.co.ug and
              the Ignite RV app.
            </p>
          </div>
        </div>
        <div className="inner-page__body">
          <PageSidebarLayout
            active="contact"
            sections={[
              { href: "#what-we-collect", label: "What we collect" },
              { href: "#how-we-use", label: "How we use it" },
              { href: "#sharing", label: "Who we share it with" },
              { href: "#storage", label: "Storage & security" },
              { href: "#your-rights", label: "Your rights" },
              { href: "#privacy-contact", label: "Contact us" },
            ]}
          >
            <article className="legal-card">
              <section id="what-we-collect">
                <h2>1. What we collect</h2>
                <ul>
                  <li>
                    <strong>Account details</strong> — your name, email address, phone
                    number and a hashed password when you create a customer or partner
                    account.
                  </li>
                  <li>
                    <strong>Request and order details</strong> — the items you order,
                    rent or book, delivery addresses, preferred dates, notes and the
                    phone number you give us for confirmation.
                  </li>
                  <li>
                    <strong>Listing details</strong> — when you sell or list a car, part
                    or host application, the vehicle or part information and photos you
                    upload.
                  </li>
                  <li>
                    <strong>Payment records</strong> — a payment reference, amount,
                    method and status (for example paid on collection or paid through
                    our online payment provider). We do not store card numbers; card
                    payments are handled by the payment provider.
                  </li>
                  <li>
                    <strong>Technical data</strong> — the session cookie that keeps you
                    signed in, and cart/compare choices saved in your browser. We do
                    not use advertising trackers.
                  </li>
                </ul>
              </section>

              <section id="how-we-use">
                <h2>2. How we use it</h2>
                <ul>
                  <li>
                    To confirm stock, prices, pick-up or delivery and bookings by phone
                    or WhatsApp.
                  </li>
                  <li>
                    To manage your orders, rentals, bookings, listings, inspections and
                    service requests.
                  </li>
                  <li>
                    To send service messages about your requests (for example order or
                    booking status).
                  </li>
                  <li>
                    To keep the marketplace safe — fraud prevention, review of listings
                    and audit of staff actions.
                  </li>
                  <li>
                    To pay our partners and hosts, and to meet our tax and accounting
                    obligations.
                  </li>
                </ul>
              </section>

              <section id="sharing">
                <h2>3. Who we share it with</h2>
                <p>We share only what is needed to deliver the service you asked for:</p>
                <ul>
                  <li>
                    the reseller, host, mechanic or garage involved in your order,
                    rental or service booking (your name and contact details);
                  </li>
                  <li>
                    payment providers and mobile money operators when you pay online,
                    and to pay vendors and hosts;
                  </li>
                  <li>our staff who manage orders, bookings, inspections and support;</li>
                  <li>law enforcement or regulators where the law requires it.</li>
                </ul>
                <p>We do not sell your personal data.</p>
              </section>

              <section id="storage">
                <h2>4. Storage &amp; security</h2>
                <p>
                  Data is stored on our servers in Uganda or on infrastructure we
                  operate. Passwords are stored as one-way hashes, sessions use
                  HTTP-only cookies, and access to the staff dashboard is role-limited
                  and audited. We keep your data for as long as your account is active
                  and for the period required by tax and record-keeping law, then
                  delete or anonymise it.
                </p>
              </section>

              <section id="your-rights">
                <h2>5. Your rights</h2>
                <p>
                  Under the Uganda Data Protection and Privacy Act, 2019 you can ask for
                  a copy of your data, correct it, ask us to delete it, object to
                  certain uses, and withdraw consent for optional messages. To exercise
                  any right, contact us using the details below. If you are not
                  satisfied you may complain to the Personal Data Protection Office
                  (PDPO) in Uganda.
                </p>
              </section>

              <section id="privacy-contact">
                <h2>6. Contact us</h2>
                <p>
                  Ignite RV · {SITE.address} ·{" "}
                  <a href={`tel:${SITE.phoneTel}`}>{SITE.phoneDisplay}</a> ·{" "}
                  <a href={`mailto:${SITE.email}`}>{SITE.email}</a>. See also our{" "}
                  <Link href="/terms">Terms of Use</Link>.
                </p>
              </section>
            </article>
          </PageSidebarLayout>
        </div>
      </div>
    </SiteLayout>
  );
}
