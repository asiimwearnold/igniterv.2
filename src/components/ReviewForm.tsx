"use client";

import { FormEvent, useState } from "react";
import type { Review, ReviewTargetType } from "@/lib/types";
import { invalidateClientCache } from "@/lib/client-cache";

/**
 * Write-a-review form shared by listing pages and mechanic profiles. One
 * review per customer per target: submitting again updates the existing one.
 */
export default function ReviewForm({
  targetType,
  targetId,
  targetName,
  reviews,
  meName,
  onReviews,
  onLogin,
  onSuccess,
}: {
  targetType: ReviewTargetType;
  targetId: string;
  /** Used in the body placeholder ("Share your experience with …"). */
  targetName: string;
  reviews: Review[];
  meName: string;
  onReviews: (reviews: Review[]) => void;
  onLogin: () => void;
  /** Phone sheet: close and confirm with a toast instead of the inline note. */
  onSuccess?: () => void;
}) {
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMsg("");
    setBusy(true);
    const res = await fetch("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetType,
        targetId,
        rating,
        title: title.trim() || undefined,
        body: body.trim(),
      }),
    });
    setBusy(false);
    if (res.status === 401) {
      onLogin();
      return;
    }
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMsg(typeof json.error === "string" ? json.error : "Could not save your review.");
      return;
    }
    const saved = json.review as Review;
    invalidateClientCache("/api/reviews");
    onReviews([saved, ...reviews.filter((r) => r.customerId !== saved.customerId)]);
    setTitle("");
    setBody("");
    setMsg("Review published — thank you.");
    onSuccess?.();
  }

  return (
    <form className="car-modal__form review-form" onSubmit={submit}>
      <p className="car-modal__form-intro">
        Reviewing as <strong>{meName}</strong>. Submitting again updates your review.
      </p>
      <label className="sell-field">
        <span>Rating</span>
        <select value={rating} onChange={(e) => setRating(Number(e.target.value))}>
          {[5, 4, 3, 2, 1].map((n) => (
            <option key={n} value={n}>
              {n} star{n > 1 ? "s" : ""}
            </option>
          ))}
        </select>
      </label>
      <input
        type="text"
        name="title"
        placeholder="Headline (optional)"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={120}
      />
      <textarea
        name="body"
        rows={3}
        placeholder={`Share your experience with the ${targetName}…`}
        required
        minLength={2}
        value={body}
        onChange={(e) => setBody(e.target.value)}
      />
      {msg && (
        <p
          className={msg.startsWith("Review") ? "sell-note" : "sell-form-error"}
          role="status"
        >
          {msg}
        </p>
      )}
      <button type="submit" className="btn-primary" disabled={busy}>
        {busy ? "Saving…" : "Publish review ↗"}
      </button>
    </form>
  );
}
