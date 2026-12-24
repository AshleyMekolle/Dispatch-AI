import type { ReactNode } from "react";
import { Docket, Notice, Stamp, StatusLabel } from "@/components/ui";
import type { Execution, Workflow } from "@/lib/api";
import { emails } from "@/lib/plan";
import { readRunResult, type ResultRow } from "@/lib/run-result";

const OUTCOMES = {
  sent: { tone: "success", label: "Sent" },
  failed: { tone: "danger", label: "Failed" },
  unconfirmed: { tone: "warning", label: "Not confirmed" },
  not_attempted: { tone: "off", label: "Not attempted" },
} as const;

function Total({ value, label, className }: { value: number; label: string; className: string }) {
  return (
    <div>
      <dt className="text-detail text-muted">{label}</dt>
      <dd className={`font-display text-hero-sm font-bold ${className}`}>{value}</dd>
    </div>
  );
}

export function ResultTotals({
  sent,
  failed,
  unconfirmed = 0,
  notAttempted = 0,
}: {
  sent: number;
  failed: number;
  unconfirmed?: number;
  notAttempted?: number;
}) {
  return (
    <dl className="flex flex-wrap gap-x-12 gap-y-3 px-5 py-4">
      <Total value={sent} label="Sent" className="text-success" />
      <Total value={failed} label="Failed" className={failed > 0 ? "text-danger" : "text-ink"} />
      {unconfirmed > 0 && (
        <Total value={unconfirmed} label="Not confirmed" className="text-warning" />
      )}
      {notAttempted > 0 && (
        <Total value={notAttempted} label="Not attempted" className="text-ink" />
      )}
    </dl>
  );
}

export function ResultRows({ rows }: { rows: ResultRow[] }) {
  return (
    <ul className="divide-y divide-line">
      {rows.map((row) => {
        const outcome = OUTCOMES[row.outcome];
        return (
          <li
            key={row.email}
            className="grid gap-x-6 gap-y-1 px-5 py-3 sm:grid-cols-[minmax(0,2fr)_8.5rem_minmax(0,3fr)] sm:items-center"
          >
            <div className="min-w-0">
              <p className="font-medium break-words text-ink">{row.name ?? row.email}</p>
              {row.name && <p className="text-detail break-all text-muted">{row.email}</p>}
            </div>
            <StatusLabel tone={outcome.tone}>{outcome.label}</StatusLabel>
            {row.reason && <p className="min-w-0 text-detail break-words text-ink">{row.reason}</p>}
          </li>
        );
      })}
    </ul>
  );
}

/** What happened, with one row per person. */
export function RunResults({
  workflow,
  execution,
  actions,
}: {
  workflow: Workflow;
  execution: Execution;
  actions: ReactNode;
}) {
  const result = readRunResult(workflow, execution);
  const step = execution.steps[0];

  return (
    <Docket
      title={workflow.title}
      detail={result ? `Gmail, ${emails(result.rows.length)} in this plan` : undefined}
      status="Finished"
      stub={
        <div className="flex flex-col gap-5 sm:flex-row-reverse sm:items-center sm:justify-between">
          <Stamp approved={workflow.status === "APPROVED"} />
          <div className="flex flex-col gap-3 sm:flex-row">{actions}</div>
        </div>
      }
    >
      {result ? (
        <>
          <ResultTotals {...result} />
          {result.stopped && (
            <div className="px-5 py-4">
              <Notice tone="danger" title={
                  result.unconfirmed > 0
                    ? "The run stopped unexpectedly"
                    : "The run stopped before sending"
                }>
                {result.stopped}
              </Notice>
            </div>
          )}
          <ResultRows rows={result.rows} />
        </>
      ) : (
        <p className="px-5 py-4">
          {step?.error_message ??
            (typeof step?.result?.message === "string" ? step.result.message : "The run finished.")}
        </p>
      )}
    </Docket>
  );
}
