"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useCart } from "@/context/CartContext";
import { formatUGX } from "@/lib/pricing";
import { fetchJsonCachedOptional } from "@/lib/client-cache";
import { useIsPhone } from "@/hooks/useIsPhone";
import ActionBar from "./shell/ActionBar";
import FormField from "./shell/FormField";

type Customer = { id: string; name: string; email: string; phone: string };
type OrderResult = {
  id: string;
  total: number;
  fulfilment: "pickup" | "delivery";
};
type PaymentInfo = {
  id: string;
  ref: string;
  amount: number;
  status: string;
  method: string;
  instructions?: string;
  redirectUrl?: string;
};

export default function CheckoutView() {
  const { items, ready, subtotal, clear } = useCart();
  const isPhone = useIsPhone();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [checked, setChecked] = useState(false);
  const [fulfilment, setFulfilment] = useState<"pickup" | "delivery">("pickup");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState<OrderResult | null>(null);
  const [payment, setPayment] = useState<PaymentInfo | null>(null);

  useEffect(() => {
    let active = true;
    fetchJsonCachedOptional<{ customer: Customer | null }>(
      "/api/auth/customer/me",
      { customer: null },
      3000,
    )
      .then((json) => {
        if (!active) return;
        setCustomer(json.customer ?? null);
        setChecked(true);
      })
      .catch(() => {
        if (active) setChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const data = new FormData(e.currentTarget);
    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((i) => ({ listingId: i.id, quantity: i.quantity })),
          fulfilment,
          deliveryAddress:
            fulfilment === "delivery"
              ? String(data.get("deliveryAddress") || "")
              : undefined,
          phone: String(data.get("phone") || ""),
          notes: String(data.get("notes") || "") || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          typeof json.error === "string"
            ? json.error
            : "Could not place your order. Please try again.",
        );
        return;
      }
      const placed = json.order as OrderResult;
      setOrder(placed);
      setPayment((json.payment as PaymentInfo | null) ?? null);
      clear();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (order) {
    return (
      <div className="sell-success">
        <h3>Order request received ✓</h3>
        <p>
          Reference <strong>{order.id.slice(0, 8).toUpperCase()}</strong> · Estimated total{" "}
          <strong>{formatUGX(order.total)}</strong> ·{" "}
          {order.fulfilment === "delivery" ? "Delivery" : "Pick-up at Nakawa"}.
        </p>
        {payment && (
          <p>
            Payment reference <strong>{payment.ref}</strong> ·{" "}
            <strong>{formatUGX(payment.amount)}</strong>
          </p>
        )}
        {payment?.redirectUrl ? (
          <>
            <p>
              Pay securely online now, or pay later from your account — your order is
              reserved either way.
            </p>
            <div className="car-modal__cta-row" style={{ marginTop: "0.5rem" }}>
              <a href={payment.redirectUrl} className="btn-primary car-modal__cta-btn">
                Pay now · {formatUGX(payment.amount)}
              </a>
              <Link
                href="/account?tab=orders"
                className="car-modal__cta-btn car-modal__cta-btn--outline"
              >
                Pay later in your account
              </Link>
            </div>
          </>
        ) : (
          <>
            <p>
              {payment?.instructions ??
                `Our team will call you to confirm stock, total and the ${
                  order.fulfilment === "delivery" ? "delivery slot" : "pick-up time"
                }. You pay on collection or delivery.`}
            </p>
            <div className="car-modal__cta-row" style={{ marginTop: "0.5rem" }}>
              <Link href="/account?tab=orders" className="btn-primary car-modal__cta-btn">
                View in your account
              </Link>
              <Link
                href="/equipment"
                className="car-modal__cta-btn car-modal__cta-btn--outline"
              >
                Keep shopping
              </Link>
            </div>
          </>
        )}
      </div>
    );
  }

  if (!ready || !checked) {
    return <p className="mp-empty">Preparing checkout…</p>;
  }

  if (items.length === 0) {
    return (
      <div className="mp-empty">
        <p>Your cart is empty.</p>
        <Link href="/equipment" className="btn-outline">
          Shop parts &amp; accessories
        </Link>
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="sell-success">
        <h3>Sign in to request your order</h3>
        <p>
          Orders are saved to your account so you can track status. Sign in or create a free
          account to continue.
        </p>
        <div className="car-modal__cta-row">
          <Link href="/login?next=/checkout" className="btn-primary car-modal__cta-btn">
            Sign in
          </Link>
          <Link
            href="/register?next=/checkout"
            className="car-modal__cta-btn car-modal__cta-btn--outline"
          >
            Create account
          </Link>
        </div>
      </div>
    );
  }

  if (isPhone) {
    return (
      <div className="checkout-phone">
        <div className="cart-summary">
          <div className="booking-estimate">
            {items.map((item) => (
              <div key={item.id} className="booking-estimate__row">
                <span>
                  {item.name} × {item.quantity}
                </span>
                <strong>{formatUGX(item.priceValue * item.quantity)}</strong>
              </div>
            ))}
            <div className="booking-estimate__total">
              <span>Estimated total</span>
              <span>{formatUGX(subtotal)}</span>
            </div>
          </div>
          <Link href="/cart" className="btn-outline" style={{ width: "100%" }}>
            Edit cart
          </Link>
        </div>

        <form id="checkout-form" className="sell-form-card" onSubmit={handleSubmit}>
          <h2 className="mech-form-title">Order details</h2>
          <p className="sell-note" style={{ marginTop: 0, marginBottom: "1rem" }}>
            Ordering as <strong>{customer.name}</strong> ({customer.email})
          </p>
          <div className="checkout-phone__fields">
            <FormField id="checkout-phone" label="Phone number">
              <input
                id="checkout-phone"
                type="tel"
                name="phone"
                defaultValue={customer.phone}
                required
                minLength={9}
              />
            </FormField>
            <FormField id="checkout-fulfilment" label="Fulfilment">
              <select
                id="checkout-fulfilment"
                value={fulfilment}
                onChange={(e) => setFulfilment(e.target.value as "pickup" | "delivery")}
              >
                <option value="pickup">Pick up at Nakawa</option>
                <option value="delivery">Deliver to my address</option>
              </select>
            </FormField>
            {fulfilment === "delivery" && (
              <FormField id="checkout-address" label="Delivery address">
                <input
                  id="checkout-address"
                  name="deliveryAddress"
                  placeholder="Area, street, landmark"
                  required
                  minLength={5}
                />
              </FormField>
            )}
            <FormField id="checkout-notes" label="Notes" optional>
              <textarea
                id="checkout-notes"
                name="notes"
                rows={2}
                placeholder="Fitment notes, preferred time…"
              />
            </FormField>
          </div>
          {error && (
            <p className="sell-form-error" role="alert">
              {error}
            </p>
          )}
          <p className="sell-note">
            We confirm stock and the final total by phone before pick-up or delivery. Your
            payment reference and next step appear as soon as the order is placed.
          </p>
        </form>

        <ActionBar label="Checkout actions">
          <button
            type="submit"
            form="checkout-form"
            className="btn-primary"
            disabled={submitting}
          >
            {submitting ? "Placing order…" : `Request order · ${formatUGX(subtotal)}`}
          </button>
        </ActionBar>
      </div>
    );
  }

  return (
    <div className="cart-layout">
      <form className="sell-form-card" onSubmit={handleSubmit}>
        <h2 className="mech-form-title">Order details</h2>
        <p className="sell-note" style={{ marginTop: 0, marginBottom: "1rem" }}>
          Ordering as <strong>{customer.name}</strong> ({customer.email})
        </p>
        <div className="sell-form-grid">
          <label className="sell-field">
            <span>Phone number</span>
            <input
              type="tel"
              name="phone"
              defaultValue={customer.phone}
              required
              minLength={9}
            />
          </label>
          <label className="sell-field">
            <span>Fulfilment</span>
            <select
              value={fulfilment}
              onChange={(e) => setFulfilment(e.target.value as "pickup" | "delivery")}
            >
              <option value="pickup">Pick up at Nakawa</option>
              <option value="delivery">Deliver to my address</option>
            </select>
          </label>
          {fulfilment === "delivery" && (
            <label className="sell-field sell-field--full">
              <span>Delivery address</span>
              <input
                name="deliveryAddress"
                placeholder="Area, street, landmark"
                required
                minLength={5}
              />
            </label>
          )}
          <label className="sell-field sell-field--full">
            <span>Notes (optional)</span>
            <textarea name="notes" rows={2} placeholder="Fitment notes, preferred time…" />
          </label>
        </div>
        {error && (
          <p className="sell-form-error" role="alert">
            {error}
          </p>
        )}
        <div className="sell-form-actions">
          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? "Placing order…" : "Request order ↗"}
          </button>
        </div>
        <p className="sell-note">
          We confirm stock and the final total by phone before pick-up or delivery. Your
          payment reference and next step appear as soon as the order is placed.
        </p>
      </form>

      <aside className="cart-summary">
        <h2>Your order</h2>
        <div className="booking-estimate">
          {items.map((item) => (
            <div key={item.id} className="booking-estimate__row">
              <span>
                {item.name} × {item.quantity}
              </span>
              <strong>{formatUGX(item.priceValue * item.quantity)}</strong>
            </div>
          ))}
          <div className="booking-estimate__total">
            <span>Estimated total</span>
            <span>{formatUGX(subtotal)}</span>
          </div>
        </div>
        <Link href="/cart" className="btn-outline" style={{ width: "100%" }}>
          Edit cart
        </Link>
      </aside>
    </div>
  );
}
