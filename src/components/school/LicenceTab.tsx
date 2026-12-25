import Link from "next/link";
import { IconCheck, IconFileDescription } from "@tabler/icons-react";
import { licenseStageLabels, type LicenseStage } from "@/lib/types";
import { dateLabel } from "./date";

export type LicenceDisplay = {
  id: string;
  licenseType: "learner" | "provisional" | "full" | "renewal";
  stage: LicenseStage;
  createdAt: string;
  nationalIdOnFile?: boolean;
};

const STAGE_ORDER: LicenseStage[] = [
  "submitted",
  "documents_review",
  "uneb_registered",
  "theory_passed",
  "practical_scheduled",
  "practical_passed",
  "ura_submitted",
  "license_issued",
];

const LICENCE_TYPE_LABEL: Record<LicenceDisplay["licenseType"], string> = {
  learner: "Learner permit",
  provisional: "Provisional licence",
  full: "Full licence",
  renewal: "Licence renewal",
};

/** Vertical licence-progress stepper (same stages staff track). */
export default function LicenceTab({ applications }: { applications: LicenceDisplay[] }) {
  if (applications.length === 0) {
    return (
      <div className="school-empty">
        <IconFileDescription size={28} stroke={1.6} aria-hidden />
        <p>No licence application yet.</p>
        <Link href="/licenses" className="btn-primary">
          Start an application
        </Link>
      </div>
    );
  }

  return (
    <div className="licence-panel">
      {applications.map((app) => {
        const currentIdx = STAGE_ORDER.indexOf(app.stage);
        return (
          <article key={app.id} className="licence-card">
            <div className="licence-card__head">
              <div>
                <span className="licence-card__kind">
                  {LICENCE_TYPE_LABEL[app.licenseType]} · ref {app.id.slice(0, 8).toUpperCase()}
                </span>
                <h3>{app.stage === "rejected" ? "Rejected" : licenseStageLabels[app.stage]}</h3>
                <p>Applied {dateLabel(app.createdAt)}</p>
              </div>
              <span
                className={`status-badge${app.stage === "rejected" ? " status-badge--cancelled" : " status-badge--active"}`}
              >
                {app.stage === "rejected" ? "Rejected" : licenseStageLabels[app.stage]}
              </span>
            </div>

            <ol className="licence-steps">
              {STAGE_ORDER.map((stage, i) => {
                const state =
                  app.stage === "rejected"
                    ? "upcoming"
                    : i < currentIdx
                      ? "done"
                      : i === currentIdx
                        ? "current"
                        : "upcoming";
                return (
                  <li key={stage} className={`licence-step is-${state}`}>
                    <span className="licence-step__node" aria-hidden>
                      {state === "done" ? <IconCheck size={14} stroke={3} /> : null}
                    </span>
                    <span className="licence-step__label">{licenseStageLabels[stage]}</span>
                  </li>
                );
              })}
            </ol>
          </article>
        );
      })}
    </div>
  );
}
