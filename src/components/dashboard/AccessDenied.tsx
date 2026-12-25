import Link from "next/link";

/**
 * Shown when a signed-in staff member opens a dashboard area they cannot view.
 * A real "no access" message, never a silently empty list (ROLES_AND_ACCESS_REVIEW.md §3A.2).
 */
export default function AccessDenied({
  label,
  backHref,
}: {
  label: string;
  backHref: string;
}) {
  return (
    <div className="dashboard-login">
      <div className="dashboard-login-card">
        <h1>
          IGNITE <span>RV</span>
        </h1>
        <p className="dashboard-error">You don&apos;t have access to {label}.</p>
        <p>Ask an administrator if you need this area.</p>
        <p>
          <Link
            href={backHref}
            style={{ color: "#e8440a", textDecoration: "underline" }}
          >
            ← Back to your dashboard
          </Link>
        </p>
      </div>
    </div>
  );
}
