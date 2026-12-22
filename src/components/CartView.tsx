"use client";

import Image from "next/image";
import Link from "next/link";
import { useCart } from "@/context/CartContext";
import { formatUGX } from "@/lib/pricing";
import { useIsPhone } from "@/hooks/useIsPhone";
import ActionBar from "./shell/ActionBar";

export default function CartView() {
  const { items, ready, subtotal, setQuantity, removeItem, clear } = useCart();
  const isPhone = useIsPhone();

  if (!ready) {
    return <p className="mp-empty">Loading your cart…</p>;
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

  const itemCount = items.reduce((s, i) => s + i.quantity, 0);

  const itemsList = (
    <div className="cart-items">
      {items.map((item) => (
        <article key={item.id} className="cart-item">
          <Link href={item.href} className="cart-item__img">
            <Image src={item.imageUrl} alt={item.name} fill sizes="120px" />
          </Link>
          <div className="cart-item__body">
            <Link href={item.href} className="cart-item__name">
              {item.name}
            </Link>
            <span className="cart-item__price">{item.priceLabel}</span>
            <div className="cart-qty" role="group" aria-label={`Quantity for ${item.name}`}>
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQuantity(item.id, item.quantity - 1)}
              >
                −
              </button>
              <span>{item.quantity}</span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQuantity(item.id, item.quantity + 1)}
              >
                +
              </button>
            </div>
          </div>
          <div className="cart-item__side">
            <strong>{formatUGX(item.priceValue * item.quantity)}</strong>
            <button
              type="button"
              className="inv-clear-btn"
              onClick={() => removeItem(item.id)}
            >
              Remove
            </button>
          </div>
        </article>
      ))}
      <button type="button" className="inv-clear-btn" onClick={clear}>
        Clear cart
      </button>
    </div>
  );

  const summaryNote = (
    <p className="booking-estimate__note">
      We confirm stock and the final total by phone. Your payment reference and next step
      appear as soon as the order is placed.
    </p>
  );

  if (isPhone) {
    return (
      <div className="cart-phone">
        {itemsList}
        <aside className="cart-summary">
          <div className="booking-estimate">
            <div className="booking-estimate__row">
              <span>Items ({itemCount})</span>
              <strong>{formatUGX(subtotal)}</strong>
            </div>
            <div className="booking-estimate__total">
              <span>Estimated total</span>
              <span>{formatUGX(subtotal)}</span>
            </div>
            {summaryNote}
          </div>
          <Link href="/equipment" className="btn-outline" style={{ width: "100%" }}>
            Continue shopping
          </Link>
        </aside>
        <ActionBar label="Cart actions">
          <Link href="/checkout" className="btn-primary">
            Checkout · {formatUGX(subtotal)}
          </Link>
        </ActionBar>
      </div>
    );
  }

  return (
    <div className="cart-layout">
      {itemsList}

      <aside className="cart-summary">
        <h2>Order summary</h2>
        <div className="booking-estimate">
          <div className="booking-estimate__row">
            <span>Items ({itemCount})</span>
            <strong>{formatUGX(subtotal)}</strong>
          </div>
          <div className="booking-estimate__total">
            <span>Estimated total</span>
            <span>{formatUGX(subtotal)}</span>
          </div>
          {summaryNote}
        </div>
        <Link href="/checkout" className="btn-primary" style={{ width: "100%" }}>
          Proceed to checkout
        </Link>
        <Link href="/equipment" className="btn-outline" style={{ width: "100%" }}>
          Continue shopping
        </Link>
      </aside>
    </div>
  );
}
