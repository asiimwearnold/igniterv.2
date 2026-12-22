"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { IconEye, IconEyeOff } from "@tabler/icons-react";
import { PURPOSES, purposeLabels, type Purpose } from "@/lib/types";
import { invalidateClientCache } from "@/lib/client-cache";
import { safeNextPath } from "@/lib/safe-next";
import { useIsPhone } from "@/hooks/useIsPhone";
import { setScreenOverride } from "@/components/shell/screen-store";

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

type Details = { name: string; email: string; phone: string; password: string };

export default function AuthPanel({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isPhone = useIsPhone();
  const nextParam = searchParams.get("next");
  const safeNext = safeNextPath(nextParam);
  const intentParam = searchParams.get("intent");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [purposes, setPurposes] = useState<Purpose[]>(
    isPurpose(intentParam) ? [intentParam] : purposesFromNext(safeNext),
  );
  const [showPw, setShowPw] = useState(false);
  /** Phone register: step 1 = details, step 2 = purposes. */
  const [step, setStep] = useState<1 | 2>(1);
  const [details, setDetails] = useState<Details>({
    name: "",
    email: "",
    phone: "",
    password: "",
  });

  // Phone: clean full-screen auth — AppBar title, no tab bar (footer hidden by CSS).
  useEffect(() => {
    if (!isPhone) {
      setScreenOverride(null);
      return;
    }
    setScreenOverride({
      back: false,
      hideTabBar: true,
      title: mode === "login" ? "Sign in" : "Create account",
    });
    return () => setScreenOverride(null);
  }, [isPhone, mode]);

  function togglePurpose(p: Purpose) {
    setPurposes((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  }

  async function submitAccount(payload: Record<string, unknown>) {
    setError("");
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
      // safeNext only allows same-origin paths — no "//evil.com" redirects.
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

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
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
    await submitAccount(payload);
  }

  const query = new URLSearchParams();
  if (safeNext) query.set("next", safeNext);
  if (intentParam) query.set("intent", intentParam);
  const suffix = query.toString() ? `?${query.toString()}` : "";
  const switchHref = mode === "login" ? `/register${suffix}` : `/login${suffix}`;

  function passwordToggle() {
    return (
      <button
        type="button"
        className="auth-pw__toggle"
        aria-label={showPw ? "Hide password" : "Show password"}
        aria-pressed={showPw}
        onClick={() => setShowPw((v) => !v)}
      >
        {showPw ? (
          <IconEyeOff size={18} stroke={1.8} aria-hidden />
        ) : (
          <IconEye size={18} stroke={1.8} aria-hidden />
        )}
      </button>
    );
  }

  function purposePills() {
    return (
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
    );
  }

  if (isPhone) {
    return (
      <div className="auth-phone">
        <div className="auth-phone__brand">
          IGNITE <span>RV</span>
        </div>
        {mode === "login" ? (
          <>
            <h1 className="auth-phone__title">Welcome back</h1>
            <p className="auth-phone__sub">
              Sign in to track orders, bookings, school, licence and saved items.
            </p>
            <form
              onSubmit={handleSubmit}
              className="sell-form-grid"
              style={{ gridTemplateColumns: "1fr" }}
            >
              {error && (
                <p className="sell-form-error" role="alert">
                  {error}
                </p>
              )}
              <label className="sell-field">
                <span>Email</span>
                <input
                  type="email"
                  name="email"
                  placeholder="you@example.com"
                  required
                  autoComplete="email"
                />
              </label>
              <label className="sell-field">
                <span>Password</span>
                <div className="auth-pw">
                  <input
                    type={showPw ? "text" : "password"}
                    name="password"
                    placeholder="Your password"
                    required
                    autoComplete="current-password"
                  />
                  {passwordToggle()}
                </div>
              </label>
              <button type="submit" className="btn-primary" disabled={loading}>
                {loading ? "Signing in…" : "Sign in"}
              </button>
            </form>
          </>
        ) : step === 1 ? (
          <>
            <h1 className="auth-phone__title">Create your account</h1>
            <p className="auth-phone__sub">
              Free account — order parts, book rentals &amp; services, and track everything
              in one place.
            </p>
            <form
              className="sell-form-grid"
              style={{ gridTemplateColumns: "1fr" }}
              onSubmit={(e) => {
                e.preventDefault();
                setStep(2);
              }}
            >
              <label className="sell-field">
                <span>Full name</span>
                <input
                  name="name"
                  placeholder="e.g. Amina Nakato"
                  required
                  minLength={2}
                  autoComplete="name"
                  value={details.name}
                  onChange={(e) => setDetails({ ...details, name: e.target.value })}
                />
              </label>
              <label className="sell-field">
                <span>Email</span>
                <input
                  type="email"
                  name="email"
                  placeholder="you@example.com"
                  required
                  autoComplete="email"
                  value={details.email}
                  onChange={(e) => setDetails({ ...details, email: e.target.value })}
                />
              </label>
              <label className="sell-field">
                <span>Phone number</span>
                <input
                  type="tel"
                  name="phone"
                  placeholder="+256 7XX XXX XXX"
                  required
                  minLength={9}
                  autoComplete="tel"
                  value={details.phone}
                  onChange={(e) => setDetails({ ...details, phone: e.target.value })}
                />
              </label>
              <label className="sell-field">
                <span>Password</span>
                <div className="auth-pw">
                  <input
                    type={showPw ? "text" : "password"}
                    name="password"
                    placeholder="At least 8 characters"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={details.password}
                    onChange={(e) => setDetails({ ...details, password: e.target.value })}
                  />
                  {passwordToggle()}
                </div>
              </label>
              <button type="submit" className="btn-primary">
                Continue
              </button>
            </form>
          </>
        ) : (
          <>
            <h1 className="auth-phone__title">What do you want to do?</h1>
            <p className="auth-phone__sub">
              {details.name.split(" ")[0] ? `${details.name.split(" ")[0]}, pick` : "Pick"}{" "}
              what you&apos;re here for — we&apos;ll open the right section of your account.
              You can change this later.
            </p>
            <div className="sell-form-grid" style={{ gridTemplateColumns: "1fr" }}>
              {error && (
                <p className="sell-form-error" role="alert">
                  {error}
                </p>
              )}
              <div className="sell-field">{purposePills()}</div>
              <button
                type="button"
                className="btn-primary"
                disabled={loading}
                onClick={() => submitAccount({ ...details, purposes })}
              >
                {loading ? "Creating account…" : "Create account"}
              </button>
              <div className="auth-phone__row">
                <button
                  type="button"
                  className="btn-outline"
                  disabled={loading}
                  onClick={() => {
                    setStep(1);
                    setError("");
                  }}
                >
                  ← Back
                </button>
                <button
                  type="button"
                  className="service-link"
                  disabled={loading}
                  onClick={() => submitAccount({ ...details, purposes: [] })}
                >
                  Skip for now
                </button>
              </div>
              <p className="sell-note" style={{ marginTop: 0 }}>
                Run a garage, resell parts or teach driving?{" "}
                <Link href="/partners" className="service-link" style={{ marginTop: 0 }}>
                  Create a partner account ↗
                </Link>
              </p>
            </div>
          </>
        )}
        <p className="sell-note">
          {mode === "login" ? "New to Ignite RV? " : "Already have an account? "}
          <Link href={switchHref} className="service-link" style={{ marginTop: 0 }}>
            {mode === "login" ? "Create an account" : "Sign in instead"}
          </Link>
        </p>
      </div>
    );
  }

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
              : "Create a free account to order parts, book car rentals and services, join the driving school and track everything in one place."}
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
              <div className="auth-pw">
                <input
                  type={showPw ? "text" : "password"}
                  name="password"
                  placeholder={mode === "register" ? "At least 8 characters" : "Your password"}
                  required
                  minLength={mode === "register" ? 8 : 1}
                  autoComplete={mode === "register" ? "new-password" : "current-password"}
                />
                {passwordToggle()}
              </div>
            </label>

            {mode === "register" && (
              <div className="sell-field">
                <span>What do you want to do on Ignite RV? (optional)</span>
                {purposePills()}
              </div>
            )}

            {mode === "register" && (
              <p className="sell-note" style={{ marginTop: 0 }}>
                Run a garage, resell parts or teach driving?{" "}
                <Link href="/partners" className="service-link" style={{ marginTop: 0 }}>
                  Create a partner account ↗
                </Link>
              </p>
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
