"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useState } from "react";
import { PURPOSES, purposeLabels, type Purpose } from "@/lib/types";
import { invalidateClientCache } from "@/lib/client-cache";

/** Which account tab a new customer lands on for their first purpose. */
const PURPOSE_TABS: Record<Purpose, string> = {
  buy_parts: "orders",
  buy_car: "inquiries",
  rent: "bookings",
  sell: "sell",
  host: "host",
  driving_school: "school",
  license: "license",
  mechanic_service: "services",
};

/** Guess the customer's purpose from the page they were heading to. */
function purposesFromNext(next: string | null): Purpose[] {
  if (!next) return [];
  if (next.startsWith("/checkout") || next.startsWith("/cart") || next.startsWith("/equipment")) {
    return ["buy_parts"];
  }
  if (next.startsWith("/rent")) return ["rent"];
  if (next.startsWith("/sell")) return ["sell"];
  if (next.startsWith("/hosts")) return ["host"];
  if (next.startsWith("/school")) return ["driving_school"];
  if (next.startsWith("/licenses")) return ["license"];
  if (next.startsWith("/mechanics")) return ["mechanic_service"];
  if (next.startsWith("/listings")) return ["buy_car"];
  return [];
}

const isPurpose = (value: string | null): value is Purpose =>
  Boolean(value && (PURPOSES as readonly string[]).includes(value));

export default function AuthPanel({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams.get("next");
  const intentParam = searchParams.get("intent");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [purposes, setPurposes] = useState<Purpose[]>(
    isPurpose(intentParam) ? [intentParam] : purposesFromNext(nextParam),
  );

  function togglePurpose(p: Purpose) {
    setPurposes((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const data = new FormData(e.currentTarget);
    const payload =
      mode === "register"
        ? {
            name: String(data.get("name") || ""),
            email: String(data.get("email") || ""),
            phone: String(data.get("phone") || ""),
            password: String(data.get("password") || ""),
            purposes,
          }
        : {
            email: String(data.get("email") || ""),
            password: String(data.get("password") || ""),
          };

    setLoading(true);
    try {
      const res = await fetch(`/api/auth/customer/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          typeof json.error === "string"
            ? json.error
            : mode === "login"
              ? "Invalid email or password."
              : "Could not create your account.",
        );
        return;
      }
      invalidateClientCache();
      // Continue where the visitor was going; otherwise land on the account
      // section that matches their purpose (never a generic "garage").
      const safeNext = nextParam && nextParam.startsWith("/") ? nextParam : null;
      const firstPurpose = purposes[0];
      const landing =
        mode === "register" && !safeNext && firstPurpose
          ? `/account?tab=${PURPOSE_TABS[firstPurpose]}`
          : "/account";
      router.push(safeNext ?? landing);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const query = new URLSearchParams();
  if (nextParam) query.set("next", nextParam);
  if (intentParam) query.set("intent", intentParam);
  const suffix = query.toString() ? `?${query.toString()}` : "";
  const switchHref = mode === "login" ? `/register${suffix}` : `/login${suffix}`;

  return (
    <div className="inner-page">
      <div className="inner-page__hero">
        <div className="inner-page__hero-inner">
          <div className="section-label">Customer account</div>
          <h1 className="inner-page__title">
            {mode === "login" ? (
              <>
                Welcome <em>back</em>
              </>
            ) : (
              <>
                Join Ignite <em>RV</em>
              </>
            )}
          </h1>
          <p className="inner-page__sub">
            {mode === "login"
              ? "Sign in to track your orders, bookings, driving school, licence and saved items in one account."
              : "Create a free account to order parts, book rentals and services, join the driving school and track everything in one place."}
          </p>
        </div>
      </div>

      <div className="inner-page__body">
        <div className="sell-form-card" style={{ maxWidth: 460 }}>
          {error && (
            <p className="sell-form-error" role="alert" style={{ marginBottom: "0.75rem", marginTop: 0 }}>
              {error}
            </p>
          )}
          <form onSubmit={handleSubmit} className="sell-form-grid" style={{ gridTemplateColumns: "1fr" }}>
            {mode === "register" && (
              <label className="sell-field">
                <span>Full name</span>
                <input name="name" placeholder="e.g. Amina Nakato" required minLength={2} autoComplete="name" />
              </label>
            )}
            <label className="sell-field">
              <span>Email</span>
              <input type="email" name="email" placeholder="you@example.com" required autoComplete="email" />
            </label>
            {mode === "register" && (
              <label className="sell-field">
                <span>Phone number</span>
                <input type="tel" name="phone" placeholder="+256 7XX XXX XXX" required minLength={9} autoComplete="tel" />
              </label>
            )}
            <label className="sell-field">
              <span>Password</span>
              <input
                type="password"
                name="password"
                placeholder={mode === "register" ? "At least 8 characters" : "Your password"}
                required
                minLength={mode === "register" ? 8 : 1}
                autoComplete={mode === "register" ? "new-password" : "current-password"}
              />
            </label>

            {mode === "register" && (
              <div className="sell-field">
                <span>What do you want to do on Ignite RV? (optional)</span>
                <div className="inventory-pills" role="group" aria-label="Account purposes">
                  {PURPOSES.map((p) => (
                    <button
                      key={p}
                      type="button"
                      className={`inv-pill${purposes.includes(p) ? " active" : ""}`}
                      aria-pressed={purposes.includes(p)}
                      onClick={() => togglePurpose(p)}
                    >
                      {purposeLabels[p]}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button type="submit" className="btn-primary" disabled={loading}>
              {loading
                ? mode === "login"
                  ? "Signing in…"
                  : "Creating account…"
                : mode === "login"
                  ? "Sign in"
                  : "Create account"}
            </button>
          </form>

          <p className="sell-note">
            {mode === "login" ? "New to Ignite RV? " : "Already have an account? "}
            <Link href={switchHref} className="service-link" style={{ marginTop: 0 }}>
              {mode === "login" ? "Create an account" : "Sign in instead"}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
