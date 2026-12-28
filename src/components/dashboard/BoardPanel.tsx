"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type DragEvent, type FormEvent } from "react";
import { IconRefresh, IconSearch } from "@tabler/icons-react";
import BottomSheet, { markSheetNavigation } from "@/components/shell/BottomSheet";
import { Skeleton } from "@/components/shell/Skeleton";
import { toast } from "@/components/shell/Toast";
import { useIsPhone } from "@/hooks/useIsPhone";
import {
  BOARD_STAGES,
  QUEUE_META,
  QUEUE_ORDER,
  STAGE_LABELS,
  type BoardActionId,
  type BoardItem,
  type BoardPayload,
  type BoardQueue,
  type BoardStage,
} from "@/lib/board";
import { formatUGX } from "@/lib/pricing";
import { licenseStageLabels } from "@/lib/types";
import InspectionFields, { inspectionInputFromForm } from "./InspectionFields";
import LeadDetailDrawer from "./LeadDetailDrawer";
import PhoneContact from "./PhoneContact";
import {
  ACTION_META,
  dropAction,
  primaryAction,
  runBoardAction,
  type ActionInput,
} from "./board-actions";

type QuickFilter = "none" | "new" | "money" | "followups" | "stuck" | "done_week";

const WAITING_LABELS: Record<string, string> = {
  payment: "Awaiting payment",
  transfer: "Transfer pending",
  appointment: "Awaiting appointment",
  external: "With UNEB / URA",
  customer: "Awaiting customer",
};

const LICENCE_STAGES: string[] = [
  "submitted",
  "documents_review",
  "uneb_registered",
  "theory_passed",
  "practical_scheduled",
  "practical_passed",
  "ura_submitted",
  "license_issued",
  "rejected",
];

const ENROLLMENT_STATUSES = ["active", "paused", "completed", "cancelled"] as const;

function ageLabel(ms: number): string {
  const mins = Math.round(ms / 60000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  return `${Math.round(hrs / 24)}d`;
}

function ageTone(item: BoardItem): "fresh" | "warn" | "late" | "muted" {
  if (item.stage === "done" || item.stage === "closed") return "muted";
  if (item.ageMs > 5 * 86400000) return "late";
  if (item.ageMs > 48 * 3600000) return "warn";
  return "fresh";
}

function moneyText(item: BoardItem): string | null {
  if (item.moneyLabel) return item.moneyLabel;
  if (typeof item.amount === "number") return formatUGX(item.amount);
  return null;
}

type CardProps = {
  item: BoardItem;
  busy: boolean;
  dragging: boolean;
  draggable: boolean;
  onOpen: () => void;
  onAction: (action: BoardActionId) => void;
  onDragStart: () => void;
  onDragEnd: () => void;
};

function BoardCard({ item, busy, dragging, draggable, onOpen, onAction, onDragStart, onDragEnd }: CardProps) {
  const primary = primaryAction(item);
  const money = moneyText(item);
  const tone = ageTone(item);
  return (
    <article
      className={`board-card${dragging ? " is-dragging" : ""}`}
      data-queue={item.queue}
      data-stage={item.stage}
      draggable={draggable}
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", item.key);
        e.dataTransfer.effectAllowed = "move";
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
        }
      }}
      tabIndex={0}
      role="button"
      aria-label={`${QUEUE_META[item.queue].label}: ${item.title} (${item.stateLabel})`}
    >
      <header className="board-card__top">
        <span className="board-card__queue">{QUEUE_META[item.queue].label}</span>
        <span className={`board-card__age board-card__age--${tone}`}>{ageLabel(item.ageMs)}</span>
      </header>
      <h3 className="board-card__title">{item.title}</h3>
      {item.subtitle && <p className="board-card__sub">{item.subtitle}</p>}
      <p className="board-card__who">
        {item.who}
        {money ? <span className="board-card__money"> · {money}</span> : null}
      </p>
      <div className="board-card__chips">
        <span className="board-chip board-chip--state">{item.stateLabel}</span>
        {item.moneyPending && <span className="board-chip board-chip--warn">{WAITING_LABELS.payment}</span>}
        {item.waitingReason && item.waitingReason !== "payment" && (
          <span className="board-chip board-chip--warn">{WAITING_LABELS[item.waitingReason]}</span>
        )}
        {item.followUpDue && <span className="board-chip board-chip--warn">Follow-up due</span>}
        {item.chips
          .filter(Boolean)
          .slice(0, 3)
          .map((chip) => (
            <span key={chip} className="board-chip">
              {chip}
            </span>
          ))}
      </div>
      {item.progress && (
        <div className="board-progress" aria-hidden="true">
          <span>
            <i
              style={{
                width: `${Math.min(100, Math.round((item.progress.current / item.progress.total) * 100))}%`,
              }}
            />
          </span>
        </div>
      )}
      <div className="board-card__foot">
        <span className="board-card__owner">{item.assigneeName ?? (item.ticket && item.queue === "lead" ? "Unassigned" : "")}</span>
        {primary && (
          <button
            type="button"
            className="btn-primary board-card__cta"
            disabled={busy}
            onClick={(e) => {
              e.stopPropagation();
              onAction(primary);
            }}
          >
            {busy ? "Saving…" : ACTION_META[primary].label}
          </button>
        )}
      </div>
    </article>
  );
}

function SheetForm({
  item,
  action,
  busy,
  agents,
  onSubmit,
  onBack,
}: {
  item: BoardItem;
  action: BoardActionId;
  busy: boolean;
  agents: { id: string; name: string }[];
  onSubmit: (input: ActionInput) => void;
  onBack: () => void;
}) {
  const meta = ACTION_META[action];
  const nextLicenceStage =
    LICENCE_STAGES[Math.max(0, Math.min(LICENCE_STAGES.length - 2, LICENCE_STAGES.indexOf(item.state) + 1))];

  function handle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const input: ActionInput = {};
    if (meta.form === "inspection") {
      input.inspection = inspectionInputFromForm(fd);
    } else if (meta.form === "note") {
      input.note = String(fd.get("note") ?? "").trim() || undefined;
    } else if (meta.form === "repair") {
      const rawCost = String(fd.get("cost") ?? "").trim();
      const cost = rawCost ? Number(rawCost) : undefined;
      input.repair = {
        summary: String(fd.get("summary") ?? "").trim(),
        parts: String(fd.get("parts") ?? "").trim() || undefined,
        cost: cost !== undefined && Number.isFinite(cost) ? cost : undefined,
        inspection: inspectionInputFromForm(fd),
      };
    } else if (meta.form === "stage") {
      input.stage = String(fd.get("stage") ?? "");
      input.note = String(fd.get("notes") ?? "").trim() || undefined;
    } else if (meta.form === "assign") {
      input.agentId = String(fd.get("agentId") ?? "") || null;
    } else if (meta.form === "enrollment") {
      input.enrollmentStatus = String(fd.get("enrollmentStatus") ?? "");
    }
    onSubmit(input);
  }

  return (
    <form className="board-form" onSubmit={handle}>
      {meta.hint && <p className="board-form__hint">{meta.hint}</p>}
      {meta.form === "inspection" && (
        <div className="cars-edit-grid">
          <InspectionFields />
        </div>
      )}
      {meta.form === "note" && (
        <label className="cars-edit-field">
          <span>Note</span>
          <textarea name="note" rows={3} placeholder="Optional" />
        </label>
      )}
      {meta.form === "repair" && (
        <div className="cars-edit-grid">
          <label className="cars-edit-field cars-edit-field--full">
            <span>Work done</span>
            <textarea name="summary" rows={3} required minLength={3} />
          </label>
          <label className="cars-edit-field">
            <span>Parts replaced</span>
            <input name="parts" />
          </label>
          <label className="cars-edit-field">
            <span>Cost (UGX)</span>
            <input name="cost" type="number" min={0} inputMode="numeric" />
          </label>
          <InspectionFields />
        </div>
      )}
      {meta.form === "stage" && (
        <>
          <label className="cars-edit-field">
            <span>Stage</span>
            <select name="stage" defaultValue={nextLicenceStage}>
              {LICENCE_STAGES.map((s) => (
                <option key={s} value={s}>
                  {licenseStageLabels[s as keyof typeof licenseStageLabels] ?? s}
                </option>
              ))}
            </select>
          </label>
          <label className="cars-edit-field">
            <span>Notes</span>
            <textarea name="notes" rows={2} />
          </label>
        </>
      )}
      {meta.form === "assign" && (
        <label className="cars-edit-field">
          <span>Owner</span>
          <select name="agentId" defaultValue={item.ticket?.assignedAgentId ?? ""}>
            <option value="">Unassigned</option>
            {agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {meta.form === "enrollment" && (
        <label className="cars-edit-field">
          <span>Enrolment status</span>
          <select name="enrollmentStatus" defaultValue={item.state}>
            {ENROLLMENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="board-form__foot">
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? "Saving…" : meta.label}
        </button>
        <button type="button" className="btn-outline" onClick={onBack}>
          Back
        </button>
      </div>
    </form>
  );
}

export default function BoardPanel() {
  const isPhone = useIsPhone();
  const [data, setData] = useState<BoardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [queue, setQueue] = useState<BoardQueue | "all">("all");
  const [quick, setQuick] = useState<QuickFilter>("none");
  const [search, setSearch] = useState("");
  const [showClosed, setShowClosed] = useState(false);
  const [phoneStage, setPhoneStage] = useState<BoardStage>("new");
  const [sheet, setSheet] = useState<{ item: BoardItem; action?: BoardActionId } | null>(null);
  const [lead, setLead] = useState<BoardItem | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [overStage, setOverStage] = useState<BoardStage | null>(null);

  const applyPayload = useCallback((json: BoardPayload) => {
    setData(json);
    setError(null);
  }, []);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard/board");
      if (!res.ok) {
        throw new Error(res.status === 401 ? "Session expired. Sign in again." : `Could not load the board (${res.status}).`);
      }
      applyPayload((await res.json()) as BoardPayload);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the board.");
    } finally {
      setLoading(false);
    }
  }, [applyPayload]);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard/board")
      .then((res) => {
        if (!res.ok) {
          throw new Error(res.status === 401 ? "Session expired. Sign in again." : `Could not load the board (${res.status}).`);
        }
        return res.json() as Promise<BoardPayload>;
      })
      .then((json) => {
        if (active) applyPayload(json);
      })
      .catch((e: unknown) => {
        if (active) setError(e instanceof Error ? e.message : "Could not load the board.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applyPayload]);

  const items = useMemo(() => data?.items ?? [], [data]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const weekAgo = Date.parse(data?.generatedAt ?? "") - 7 * 86400000;
    return items.filter((it) => {
      if (it.stage === "closed" && !showClosed) return false;
      if (queue !== "all" && it.queue !== queue) return false;
      if (
        q &&
        !`${it.title} ${it.subtitle} ${it.who} ${it.phone} ${it.stateLabel} ${it.id}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      if (quick === "new" && it.stage !== "new") return false;
      if (quick === "money" && !it.moneyPending) return false;
      if (quick === "followups" && !it.followUpDue) return false;
      if (quick === "stuck" && !(it.stage !== "done" && it.stage !== "closed" && it.ageMs > 72 * 3600000)) {
        return false;
      }
      if (quick === "done_week" && !(it.stage === "done" && Date.parse(it.updatedAt) >= weekAgo)) {
        return false;
      }
      return true;
    });
  }, [items, data, queue, quick, search, showClosed]);

  const stageCounts = useMemo(() => {
    const c: Record<BoardStage, number> = { new: 0, working: 0, waiting: 0, done: 0, closed: 0 };
    for (const it of visible) c[it.stage] += 1;
    return c;
  }, [visible]);

  const queueCounts = useMemo(() => {
    const c = {} as Record<BoardQueue, number>;
    for (const q of QUEUE_ORDER) c[q] = 0;
    for (const it of items) {
      if (it.stage === "closed" && !showClosed) continue;
      c[it.queue] += 1;
    }
    return c;
  }, [items, showClosed]);

  async function run(item: BoardItem, action: BoardActionId, input: ActionInput = {}) {
    setBusyKey(item.key);
    const res = await runBoardAction(action, item, input);
    setBusyKey(null);
    if (res.ok) {
      toast(ACTION_META[action].label, "success");
      setSheet(null);
      await load();
    } else {
      toast(res.error ?? "Action failed.", "error");
    }
  }

  function trigger(item: BoardItem, action: BoardActionId) {
    const meta = ACTION_META[action];
    if (meta.form === "none") {
      void run(item, action);
      return;
    }
    if (meta.form === "confirm") {
      if (typeof window === "undefined" || window.confirm(meta.confirm ?? meta.label)) {
        void run(item, action);
      }
      return;
    }
    setSheet({ item, action });
  }

  function onDrop(stage: BoardStage, e: DragEvent<HTMLElement>) {
    e.preventDefault();
    setOverStage(null);
    const key = dragKey || e.dataTransfer.getData("text/plain");
    setDragKey(null);
    const item = items.find((i) => i.key === key);
    if (!item) return;
    const action = dropAction(item, stage);
    if (!action) {
      toast(`${QUEUE_META[item.queue].label} · ${item.stateLabel} cannot move to ${STAGE_LABELS[stage]}.`, "error");
      return;
    }
    if (ACTION_META[action].form !== "none" && ACTION_META[action].form !== "confirm") {
      setSheet({ item, action });
      return;
    }
    trigger(item, action);
  }

  const kpis: { key: QuickFilter; label: string; value: number }[] = [
    { key: "new", label: "Needs review", value: data?.counts.byStage.new ?? 0 },
    { key: "money", label: "Awaiting payment", value: data?.counts.awaitingPayment ?? 0 },
    { key: "followups", label: "Follow-ups due", value: data?.counts.followUpsDue ?? 0 },
    { key: "stuck", label: "Stuck > 3 days", value: data?.counts.stuck ?? 0 },
    { key: "done_week", label: "Done this week", value: data?.counts.doneThisWeek ?? 0 },
  ];

  const columns: BoardStage[] = showClosed ? BOARD_STAGES : BOARD_STAGES.filter((s) => s !== "closed");
  const phoneColumns: BoardStage[] = columns;

  if (error && !data) {
    return (
      <div className="board-error">
        <h1 className="board-title">Task board</h1>
        <p>{error}</p>
        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            setLoading(true);
            void load();
          }}
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="board-head">
        <div>
          <h1 className="board-title">Task board</h1>
          <p className="board-sub">
            Every queue in one place: review, assign and move work without leaving the board.
          </p>
        </div>
        <button type="button" className="board-refresh" onClick={() => void load()}>
          <IconRefresh size={15} stroke={1.8} aria-hidden /> Refresh
        </button>
      </div>

      {loading && !data ? (
        <div className="board-skel" aria-hidden="true">
          <div className="board-skel__kpis">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} style={{ height: "64px" }} />
            ))}
          </div>
          <div className="board-skel__cols">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} style={{ height: "320px" }} />
            ))}
          </div>
        </div>
      ) : (
        <>
          <div className="board-kpis" role="group" aria-label="Board highlights">
            {kpis.map((k) => (
              <button
                key={k.key}
                type="button"
                className={`board-kpi${quick === k.key ? " is-active" : ""}`}
                aria-pressed={quick === k.key}
                onClick={() => setQuick((cur) => (cur === k.key ? "none" : k.key))}
              >
                <span className="board-kpi__value">{k.value}</span>
                <span className="board-kpi__label">{k.label}</span>
              </button>
            ))}
          </div>

          <div className="board-tools">
            <div className="board-chips" role="group" aria-label="Filter by queue">
              <button
                type="button"
                className={`board-chipbtn${queue === "all" ? " is-active" : ""}`}
                aria-pressed={queue === "all"}
                onClick={() => setQueue("all")}
              >
                All <span>{items.filter((i) => (i.stage === "closed" ? showClosed : true)).length}</span>
              </button>
              {QUEUE_ORDER.filter((q) => queueCounts[q] > 0 || queue === q).map((q) => (
                <button
                  key={q}
                  type="button"
                  className={`board-chipbtn${queue === q ? " is-active" : ""}`}
                  aria-pressed={queue === q}
                  onClick={() => setQueue(q)}
                >
                  {QUEUE_META[q].plural} <span>{queueCounts[q]}</span>
                </button>
              ))}
            </div>
            <div className="board-tools__right">
              <label className="board-search">
                <IconSearch size={15} stroke={1.8} aria-hidden />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, phone, item…"
                  aria-label="Search the board"
                />
              </label>
              <button
                type="button"
                className={`board-chipbtn${showClosed ? " is-active" : ""}`}
                aria-pressed={showClosed}
                onClick={() => setShowClosed((v) => !v)}
              >
                Closed <span>{data?.counts.byStage.closed ?? 0}</span>
              </button>
            </div>
          </div>

          {isPhone ? (
            <div className="board-phone">
              <div className="board-stages" role="tablist" aria-label="Stages">
                {phoneColumns.map((stage) => (
                  <button
                    key={stage}
                    type="button"
                    role="tab"
                    aria-selected={phoneStage === stage}
                    className={`board-stagechip${phoneStage === stage ? " is-active" : ""}`}
                    onClick={() => setPhoneStage(stage)}
                  >
                    {STAGE_LABELS[stage]} <span>{stageCounts[stage]}</span>
                  </button>
                ))}
              </div>
              <div className="board-list">
                {visible
                  .filter((it) => it.stage === phoneStage)
                  .map((item) => (
                    <BoardCard
                      key={item.key}
                      item={item}
                      busy={busyKey === item.key}
                      dragging={false}
                      draggable={false}
                      onOpen={() => setSheet({ item })}
                      onAction={(action) => trigger(item, action)}
                      onDragStart={() => {}}
                      onDragEnd={() => {}}
                    />
                  ))}
                {visible.filter((it) => it.stage === phoneStage).length === 0 && (
                  <p className="dashboard-empty">Nothing in {STAGE_LABELS[phoneStage].toLowerCase()}.</p>
                )}
              </div>
            </div>
          ) : (
            <div className={`board-columns board-columns--${columns.length}`}>
              {columns.map((stage) => {
                const col = visible.filter((it) => it.stage === stage);
                return (
                  <section
                    key={stage}
                    className={`board-col${overStage === stage ? " is-over" : ""}`}
                    data-stage={stage}
                    aria-label={STAGE_LABELS[stage]}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = "move";
                      if (overStage !== stage) setOverStage(stage);
                    }}
                    onDragLeave={(e) => {
                      if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
                      setOverStage((s) => (s === stage ? null : s));
                    }}
                    onDrop={(e) => onDrop(stage, e)}
                  >
                    <header className="board-col__head">
                      <h2>{STAGE_LABELS[stage]}</h2>
                      <span className="board-col__count">{stageCounts[stage]}</span>
                    </header>
                    <div className="board-col__list">
                      {col.map((item) => (
                        <BoardCard
                          key={item.key}
                          item={item}
                          busy={busyKey === item.key}
                          dragging={dragKey === item.key}
                          draggable
                          onOpen={() => setSheet({ item })}
                          onAction={(action) => trigger(item, action)}
                          onDragStart={() => setDragKey(item.key)}
                          onDragEnd={() => {
                            setDragKey(null);
                            setOverStage(null);
                          }}
                        />
                      ))}
                      {col.length === 0 && <p className="board-col__empty">Nothing here</p>}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}
      {sheet && (
        <BottomSheet
          open
          onClose={() => setSheet(null)}
          title={
            sheet.action
              ? ACTION_META[sheet.action].label
              : `${QUEUE_META[sheet.item.queue].label} · ${sheet.item.stateLabel}`
          }
          label="Card actions"
        >
          <div className="board-sheet">
            <div className="board-sheet__summary">
              <h3 className="board-sheet__title">{sheet.item.title}</h3>
              {sheet.item.subtitle && <p className="board-sheet__sub">{sheet.item.subtitle}</p>}
              <p className="board-sheet__line">
                {sheet.item.who}
                {moneyText(sheet.item) ? ` · ${moneyText(sheet.item)}` : ""} · {ageLabel(sheet.item.ageMs)} old
              </p>
              {sheet.item.phone && (
                <p className="board-sheet__line">
                  <PhoneContact phone={sheet.item.phone} name={sheet.item.who} />
                </p>
              )}
              {sheet.item.followUpAt && <p className="board-sheet__line">Follow-up: {sheet.item.followUpAt}</p>}
              {sheet.item.assigneeName && <p className="board-sheet__line">Owner: {sheet.item.assigneeName}</p>}
            </div>

            {sheet.action ? (
              <SheetForm
                item={sheet.item}
                action={sheet.action}
                busy={busyKey === sheet.item.key}
                agents={data?.agents ?? []}
                onSubmit={(input) => void run(sheet.item, sheet.action as BoardActionId, input)}
                onBack={() => setSheet({ item: sheet.item })}
              />
            ) : (
              <div className="board-sheet__actions">
                {sheet.item.actions.length === 0 && (
                  <p className="board-sheet__note">No actions available for your role on this card.</p>
                )}
                {sheet.item.actions.map((action) => (
                  <button
                    key={action}
                    type="button"
                    className={`board-act board-act--${ACTION_META[action].tone}`}
                    disabled={busyKey === sheet.item.key}
                    onClick={() => trigger(sheet.item, action)}
                  >
                    {ACTION_META[action].label}
                  </button>
                ))}
                <div className="board-sheet__links">
                  <Link
                    href={sheet.item.href}
                    className="btn-outline"
                    onClick={() => {
                      markSheetNavigation();
                      setSheet(null);
                    }}
                  >
                    Open in {QUEUE_META[sheet.item.queue].plural}
                  </Link>
                  {sheet.item.ticket && (
                    <button
                      type="button"
                      className="btn-outline"
                      onClick={() => {
                        setLead(sheet.item);
                        setSheet(null);
                      }}
                    >
                      Lead details &amp; notes
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </BottomSheet>
      )}

      {lead?.ticket && (
        <LeadDetailDrawer lead={lead.ticket} onClose={() => setLead(null)} onChanged={() => void load()} />
      )}
    </>
  );
}


