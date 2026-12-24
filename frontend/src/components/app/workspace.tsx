"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button, PageHeader } from "@/components/ui";
import { PlanReview } from "@/components/plan/plan-review";
import { RunResults } from "@/components/plan/run-results";
import {
  ApiError,
  approveWorkflow,
  createWorkflow,
  executeWorkflow,
  listConnections,
  type Execution,
  type RecipientRowIssue,
  type Workflow,
} from "@/lib/api";
import { InvoiceFlow } from "./invoices/invoice-flow";
import { ActionForm } from "./workspace/action-form";
import { ActionPicker } from "./workspace/action-picker";
import { actionFor, isPickable, type ActionType } from "./workspace/action-registry";

type Phase = "picker" | "form" | "review" | "approved" | "running" | "done";

export function Workspace() {
  const requested = useSearchParams().get("action");
  const requestedAction = isPickable(requested) ? requested : null;

  const [phase, setPhase] = useState<Phase>(requestedAction ? "form" : "picker");
  const [actionType, setActionType] = useState<ActionType | null>(requestedAction);
  const [workflow, setWorkflow] = useState<Workflow | null>(null);
  const [skippedRows, setSkippedRows] = useState<RecipientRowIssue[]>([]);
  const [execution, setExecution] = useState<Execution | null>(null);
  const [gmailMissing, setGmailMissing] = useState(false);
  const [approving, setApproving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refused, setRefused] = useState(false);
  const runningRef = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Checked again when the person comes back from connecting Gmail in another
  // tab. If the check itself fails, say nothing rather than guess.
  const checkGmail = useCallback(() => {
    listConnections()
      .then((list) => setGmailMissing(!list.some((c) => c.provider === "GMAIL")))
      .catch(() => {});
  }, []);

  useEffect(() => {
    checkGmail();
    window.addEventListener("focus", checkGmail);
    return () => window.removeEventListener("focus", checkGmail);
  }, [checkGmail]);

  const screen = phase === "approved" || phase === "running" ? "review" : phase;
  const previousScreen = useRef(screen);
  useEffect(() => {
    if (previousScreen.current === screen) return;
    previousScreen.current = screen;
    window.scrollTo({ top: 0, behavior: "instant" });
    headingRef.current?.focus({ preventScroll: true });
  }, [screen]);

  function reset() {
    if (runningRef.current) return;
    setPhase("picker");
    setActionType(null);
    setWorkflow(null);
    setSkippedRows([]);
    setExecution(null);
    setError(null);
    setRefused(false);
  }

  async function handleSubmit(params: Record<string, unknown>, skipped: RecipientRowIssue[]) {
    if (!actionType) return;
    setWorkflow(await createWorkflow(actionType, params));
    setSkippedRows(skipped);
    setError(null);
    setPhase("review");
  }

  async function handleApprove() {
    if (!workflow) return;
    setApproving(true);
    setError(null);
    try {
      setWorkflow(await approveWorkflow(workflow.id));
      setPhase("approved");
    } catch (err) {
      setError(err instanceof Error ? err.message : "This plan could not be approved.");
    } finally {
      setApproving(false);
    }
  }

  async function handleRun() {
    if (!workflow || runningRef.current) return;
    runningRef.current = true;
    setPhase("running");
    setError(null);
    try {
      setExecution(await executeWorkflow(workflow.id));
      setPhase("done");
    } catch (err) {
      // A 4xx answer means nothing was sent by this request. Any other failure
      // can happen after the server has already started sending.
      const answered = err instanceof ApiError && err.status < 500;
      setRefused(answered && err.status === 409);
      setError(
        answered
          ? err.message
          : "Dispatch could not confirm what happened, and some emails may already have been sent. Check your Gmail Sent folder and History. A plan that has started cannot be sent twice.",
      );
      setPhase("approved");
    } finally {
      runningRef.current = false;
    }
  }

  if (phase === "done" && workflow && execution) {
    return (
      <div className="mx-auto max-w-4xl">
        <PageHeader headingRef={headingRef} title="Results" subtitle="What happened to each email." />
        <RunResults
          workflow={workflow}
          execution={execution}
          actions={
            <>
              <Button onClick={reset}>Set up another task</Button>
              <Button href="/history" variant="outline">
                See all runs
              </Button>
            </>
          }
        />
      </div>
    );
  }

  if (screen === "review" && workflow) {
    return (
      <div className="mx-auto max-w-4xl">
        <PageHeader
          headingRef={headingRef}
          title="Review your plan"
          subtitle={
            workflow.steps[0].action_type === "send_invoice_reminders"
              ? "Step 5 of 5. Check who gets a reminder, approve the plan, then send it."
              : "Check who gets an email and what it says."
          }
        />
        <PlanReview
          workflow={workflow}
          phase={phase as "review" | "approved" | "running"}
          approving={approving}
          skippedRows={skippedRows}
          gmailMissing={gmailMissing}
          error={error}
          refused={refused}
          onApprove={handleApprove}
          onRun={handleRun}
          onStartOver={reset}
        />
      </div>
    );
  }

  if (phase === "form" && actionType === "send_invoice_reminders") {
    return (
      <InvoiceFlow
        headingRef={headingRef}
        onBack={reset}
        onCreated={(created) => {
          setWorkflow(created);
          setPhase("review");
        }}
      />
    );
  }

  if (phase === "form" && actionType) {
    const action = actionFor(actionType);
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader
          headingRef={headingRef}
          title={action.label}
          subtitle="You check everything on the next page. Nothing is sent from here."
        />
        <ActionForm key={actionType} actionType={actionType} onBack={reset} onSubmit={handleSubmit} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        headingRef={headingRef}
        title="What do you want to send?"
        subtitle="You will see every recipient and message before anything is sent."
      />
      <ActionPicker
        onPick={(type) => {
          setActionType(type);
          setPhase("form");
        }}
      />
    </div>
  );
}
