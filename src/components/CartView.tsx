"use client";

import Image from "next/image";
import Link from "next/link";
import { useCart } from "@/context/CartContext";
import { formatUGX } from "@/lib/pricing";

export default function CartView() {
  const { items, ready, subtotal, setQuantity, removeItem, clear } = useCart();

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

  return (
    <div className="cart-layout">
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

      <aside className="cart-summary">
        <h2>Order summary</h2>
        <div className="booking-estimate">
          <div className="booking-estimate__row">
            <span>Items ({items.reduce((s, i) => s + i.quantity, 0)})</span>
            <strong>{formatUGX(subtotal)}</strong>
          </div>
          <div className="booking-estimate__total">
            <span>Estimated total</span>
            <span>{formatUGX(subtotal)}</span>
          </div>
          <p className="booking-estimate__note">
            No online payment yet — we confirm stock and total by phone, then you pay
            on pick-up or delivery.
          </p>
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
