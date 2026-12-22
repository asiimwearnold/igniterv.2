"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useState } from "react";
import { invalidateClientCache } from "@/lib/client-cache";
import { safeNextPath } from "@/lib/safe-next";

export default function PartnerAuthPanel() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = safeNextPath(searchParams.get("next"), "/partner") ?? "/partner";
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const data = new FormData(e.currentTarget);
    const payload = {
      email: String(data.get("email") || ""),
      password: String(data.get("password") || ""),
    };
    setLoading(true);
    try {
      const res = await fetch("/api/partner/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          typeof json.error === "string" ? json.error : "Invalid email or password.",
        );
        return;
      }
      invalidateClientCache();
      router.push(next.startsWith("/partner") ? next : "/partner");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="inner-page">
      <div className="inner-page__hero">
        <div className="inner-page__hero-inner">
          <div className="section-label">Partner portal</div>
          <h1 className="inner-page__title">
            Partner <em>sign in</em>
          </h1>
          <p className="inner-page__sub">
            Sign in to track your approval status and manage your partner
            profile.
          </p>
        </div>
      </div>

      <div className="inner-page__body">
        <div className="sell-form-card" style={{ maxWidth: 460 }}>
          {error && (
            <p
              className="sell-form-error"
              role="alert"
              style={{ marginBottom: "0.75rem", marginTop: 0 }}
            >
              {error}
            </p>
          )}
          <form
            onSubmit={handleSubmit}
            className="sell-form-grid"
            style={{ gridTemplateColumns: "1fr" }}
          >
            <label className="sell-field">
              <span>Email</span>
              <input
                type="email"
                name="email"
                placeholder="you@business.com"
                required
                autoComplete="email"
              />
            </label>
            <label className="sell-field">
              <span>Password</span>
              <input
                type="password"
                name="password"
                placeholder="Your password"
                required
                autoComplete="current-password"
              />
            </label>
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? "Signing in…" : "Sign in"}
            </button>
          </form>
          <p className="sell-note">
            New partner?{" "}
            <Link href="/partners" className="service-link" style={{ marginTop: 0 }}>
              Create a partner account
            </Link>{" "}
            to apply as a mechanic, equipment reseller or driving instructor.
          </p>
        </div>
      </div>
    </div>
  );
}
