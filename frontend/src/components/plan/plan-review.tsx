"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button, Docket, DocketRow, Notice, Stamp, StatusLabel } from "@/components/ui";
import type { RecipientRowIssue, Workflow } from "@/lib/api";
import { formatDay, isoDayIn } from "@/lib/format";
import {
  describeSkippedRow,
  emails,
  people,
  readEmailPlan,
  type EmailPlan,
  type RecipientCheck,
} from "@/lib/plan";
import { actionFor, type ActionType } from "@/components/app/workspace/action-registry";
import { MessagePreview } from "./message-preview";

function RecipientStatus({ recipient }: { recipient: RecipientCheck }) {
  if (recipient.missing.length > 0) return <StatusLabel tone="danger">Will not send</StatusLabel>;
  if (recipient.blank.length > 0) return <StatusLabel tone="warning">Has a gap</StatusLabel>;
  return <StatusLabel tone="success">Ready</StatusLabel>;
}

function RecipientsAndPreview({ plan }: { plan: EmailPlan }) {
  const [selected, setSelected] = useState(0);
  const recipient = plan.recipients[selected] ?? plan.recipients[0];
  if (!recipient) return null;
  const label = recipient.name ?? recipient.email;

  if (plan.recipients.length === 1) {
    return (
      <div className="px-5 py-4">
        <h3 className="mb-2 font-medium text-ink">The message {label} will get</h3>
        <MessagePreview plan={plan} recipient={recipient} />
      </div>
    );
  }

  return (
    <div className="grid gap-6 px-5 py-4 lg:grid-cols-2">
      <div className="min-w-0">
        <h3 className="font-medium text-ink">All {plan.recipients.length} recipients</h3>
        <p className="mb-2 text-detail text-muted">Choose a person to see their message.</p>
        <ul className="max-h-80 divide-y divide-line overflow-y-auto rounded-base border border-line">
          {plan.recipients.map((r, i) => (
            <li key={r.email}>
              <button
                type="button"
                aria-pressed={i === selected}
                onClick={() => setSelected(i)}
                className={`flex min-h-11 w-full items-center justify-between gap-3 border-l-4 px-3 py-2 text-left -outline-offset-2 hover:bg-paper ${
                  i === selected ? "border-blue bg-paper" : "border-transparent"
                }`}
              >
                <span className="min-w-0">
                  <span className="block font-medium break-words text-ink">{r.name ?? r.email}</span>
                  {r.name && (
                    <span className="block text-detail break-all text-muted">{r.email}</span>
                  )}
                </span>
                <span className="shrink-0">
                  <RecipientStatus recipient={r} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="min-w-0" aria-live="polite">
        <h3 className="font-medium text-ink">The message {label} will get</h3>
        <p className="mb-2 text-detail text-muted">
          Person {selected + 1} of {plan.recipients.length}
        </p>
        <MessagePreview plan={plan} recipient={recipient} />
      </div>
    </div>
  );
}

function onDayMayChange(notify: () => void) {
  const timer = setInterval(notify, 60_000);
  window.addEventListener("focus", notify);
  return () => {
    clearInterval(timer);
    window.removeEventListener("focus", notify);
  };
}

/** The day the invoices were checked, with a warning once that day is over. */
function CheckedOn({ on, timezone }: { on: string; timezone: string }) {
  const today = useSyncExternalStore(
    onDayMayChange,
    () => isoDayIn(timezone),
    () => on,
  );
  return (
    <div className="space-y-3">
      <p>
        {formatDay(on)}{" "}
        <span className="text-muted">({timezone.replaceAll("_", " ")} time)</span>
      </p>
      {today > on && (
        <Notice tone="warning" title="This list was checked on an earlier day">
          Some customers may have paid since then. Start over with a fresh invoice list to be sure.
        </Notice>
      )}
    </div>
  );
}

export type ReviewPhase = "review" | "approved" | "running";

/** The docket a person checks, approves, and then sends. */
export function PlanReview({
  workflow,
  phase,
  approving,
  skippedRows = [],
  gmailMissing = false,
  error,
  refused = false,
  onApprove,
  onRun,
  onStartOver,
  onEdit,
}: {
  workflow: Workflow;
  phase: ReviewPhase;
  approving: boolean;
  skippedRows?: RecipientRowIssue[];
  gmailMissing?: boolean;
  error?: string | null;
  /** The server refused to run this plan, so sending is no longer offered. */
  refused?: boolean;
  onApprove: () => void;
  onRun: () => void;
  onStartOver: () => void;
  onEdit?: () => void;
}) {
  const step = workflow.steps[0];
  const action = actionFor(step.action_type as ActionType);
  const plan = readEmailPlan(step);
  const approved = workflow.status === "APPROVED";
  const stubRef = useRef<HTMLParagraphElement>(null);
  const approvedAt = useRef(0);

  useEffect(() => {
    if (!approved) return;
    approvedAt.current = Date.now();
    stubRef.current?.focus();
  }, [approved]);

  function run() {
    // The send button appears where the approve button was. Ignore the second
    // half of a double click so approving can never also send.
    if (Date.now() - approvedAt.current < 700) return;
    onRun();
  }

  const count = plan?.recipients.length ?? 0;
  const problemCount =
    (plan?.problems.length ?? 0) + (skippedRows.length > 0 ? 1 : 0) + (gmailMissing ? 1 : 0);
  const runLabel = plan ? `Send ${emails(plan.sendable)}` : "Run this task";
  const nothingToSend = plan !== null && plan.sendable === 0;

  let stubText = {
    title: "Nothing has been sent.",
    detail: "Approving locks this plan. You send it in the next step.",
  };
  if (approved) {
    stubText = {
      title: "Plan approved. Nothing has been sent yet.",
      detail: "It can no longer be changed. Send it when you are ready.",
    };
  }
  if (refused) {
    stubText = {
      title: "This plan cannot be sent from here.",
      detail: "History shows what has already been run.",
    };
  }
  if (phase === "running") {
    stubText = {
      title: plan ? `Sending ${emails(plan.sendable)}` : "Running",
      detail: "This can take a minute for a long list. Keep this page open.",
    };
  }

  return (
    <Docket
      title={workflow.title}
      detail={plan ? `Gmail, to ${people(count)}` : action.app}
      status={phase === "running" ? "Sending" : approved ? "Approved" : "Waiting for your approval"}
      stub={
        <div className="space-y-5">
          {error && (
            <Notice tone="danger" title="That did not work">
              {error}
            </Notice>
          )}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p ref={stubRef} tabIndex={-1} role="status" className="font-medium text-ink">
                {stubText.title}
              </p>
              <p className="text-detail text-muted">{stubText.detail}</p>
            </div>
            <Stamp approved={approved} animate />
          </div>
          {nothingToSend && !approved && (
            <p className="text-danger">
              This plan cannot be approved because none of its emails can be sent.
            </p>
          )}
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {refused ? (
              <Button href="/history">Open History</Button>
            ) : approved ? (
              <Button key="run" onClick={run} loading={phase === "running"}>
                {phase === "running" ? "Sending" : runLabel}
              </Button>
            ) : (
              <Button key="approve" onClick={onApprove} loading={approving} disabled={nothingToSend}>
                Approve this plan
              </Button>
            )}
            {onEdit && !approved && (
              <Button variant="outline" onClick={onEdit} disabled={approving}>
                Edit the message
              </Button>
            )}
            <Button
              variant="text"
              onClick={onStartOver}
              disabled={approving || phase === "running"}
            >
              Start over
            </Button>
          </div>
        </div>
      }
    >
      {plan ? (
        <>
          <DocketRow label="Emails">
            <span className="font-display text-title font-bold">{plan.sendable}</span>{" "}
            <span className="text-muted">
              to send{plan.sendable !== count && `, out of ${people(count)} on the list`}
            </span>
          </DocketRow>
          <DocketRow label="Subject">
            {plan.subject ?? "Different for each customer. See their message."}
          </DocketRow>
          {plan.checked && (
            <DocketRow label="Checked on">
              <CheckedOn {...plan.checked} />
            </DocketRow>
          )}
          <DocketRow label="Problems">
            {problemCount === 0 ? (
              <StatusLabel tone="success">None found</StatusLabel>
            ) : (
              <div className="space-y-3">
                {gmailMissing && (
                  <Notice tone="danger" title="Gmail is not connected" live={false}>
                    Nothing can be sent until you{" "}
                    <a
                      href="/integrations"
                      target="_blank"
                      rel="noopener"
                      className="font-medium text-blue underline underline-offset-2 hover:text-blue-strong"
                    >
                      connect Gmail (opens a new tab)
                    </a>
                    . Then come back here.
                  </Notice>
                )}
                {plan.problems.map((p) => (
                  <Notice key={p.title + p.detail} tone={p.tone} title={p.title} live={false}>
                    {p.detail}
                  </Notice>
                ))}
                {skippedRows.length > 0 && (
                  <Notice
                    tone="warning"
                    title={`${skippedRows.length === 1 ? "1 row was" : `${skippedRows.length} rows were`} left out`}
                    live={false}
                  >
                    <ul className="max-h-40 overflow-y-auto">
                      {skippedRows.map((row) => (
                        <li key={row.row_number}>{describeSkippedRow(row)}</li>
                      ))}
                    </ul>
                  </Notice>
                )}
              </div>
            )}
          </DocketRow>
          <RecipientsAndPreview plan={plan} />
        </>
      ) : (
        action.fields.map((field) => (
          <DocketRow key={field.name} label={field.label}>
            <span className="whitespace-pre-wrap">{String(step.params[field.name] ?? "")}</span>
          </DocketRow>
        ))
      )}
    </Docket>
  );
}
