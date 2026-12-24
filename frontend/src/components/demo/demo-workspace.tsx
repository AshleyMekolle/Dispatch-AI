"use client";

import { useEffect, useRef, useState } from "react";
import { ActionForm } from "@/components/app/workspace/action-form";
import { ActionPicker } from "@/components/app/workspace/action-picker";
import { actionFor, type ActionType } from "@/components/app/workspace/action-registry";
import { PlanReview } from "@/components/plan/plan-review";
import { RunResults } from "@/components/plan/run-results";
import { Button, PageHeader } from "@/components/ui";
import type { Execution, Workflow } from "@/lib/api";
import { readEmailPlan } from "@/lib/plan";
import {
  SAMPLE_BULK_PARAMS,
  SAMPLE_FAILURE_EMAIL,
  SAMPLE_RECIPIENTS,
  SAMPLE_SKIPPED_ROWS,
  SAMPLE_VALUES,
  samplePlan,
} from "@/lib/sample-plan";

type Phase = "picker" | "form" | "review" | "approved" | "running" | "done";

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Builds a result in the same shape the server returns. Nothing is sent. */
function sampleRun(workflow: Workflow): Execution {
  const step = workflow.steps[0];
  const plan = readEmailPlan(step);
  const results = (plan?.recipients ?? []).map((r) => {
    if (r.missing.length > 0) {
      return {
        email: r.email,
        status: "failed",
        error: `Missing template variable(s): ${r.missing.join(", ")}`,
      };
    }
    if (r.email === SAMPLE_FAILURE_EMAIL) {
      return {
        email: r.email,
        status: "failed",
        error: "Gmail API request failed with status 503",
      };
    }
    return { email: r.email, status: "sent" };
  });
  return {
    id: "sample-run",
    status: "SUCCESS",
    started_at: null,
    completed_at: null,
    steps: [
      {
        id: "sample-run-step",
        action_type: step.action_type,
        provider: step.provider,
        status: "SUCCESS",
        result: step.action_type === "send_email" ? { sent: true } : { results },
        error_message: null,
      },
    ],
  };
}

function initialPlan(actionType: ActionType): Workflow {
  return samplePlan(
    actionType,
    actionFor(actionType).label,
    actionType === "send_bulk_email" ? SAMPLE_BULK_PARAMS : SAMPLE_VALUES[actionType],
  );
}

export function DemoWorkspace({ initialAction }: { initialAction: ActionType }) {
  const [phase, setPhase] = useState<Phase>("review");
  const [workflow, setWorkflow] = useState<Workflow>(() => initialPlan(initialAction));
  const [execution, setExecution] = useState<Execution | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const actionType = workflow.steps[0].action_type as ActionType;
  const isBulk = actionType === "send_bulk_email";

  const screen = phase === "approved" || phase === "running" ? "review" : phase;
  const previousScreen = useRef(screen);
  useEffect(() => {
    if (previousScreen.current === screen) return;
    previousScreen.current = screen;
    window.scrollTo({ top: 0, behavior: "instant" });
    headingRef.current?.focus({ preventScroll: true });
  }, [screen]);

  function start(type: ActionType) {
    setWorkflow(initialPlan(type));
    setExecution(null);
    setPhase("review");
  }

  function approve() {
    setWorkflow((w) => ({ ...w, status: "APPROVED" }));
    setPhase("approved");
  }

  async function run() {
    setPhase("running");
    await sleep(900);
    setExecution(sampleRun(workflow));
    setPhase("done");
  }

  if (phase === "done" && execution) {
    return (
      <div className="mx-auto max-w-4xl">
        <PageHeader
          headingRef={headingRef}
          title="Sample results"
          subtitle={
            isBulk
              ? "This is how a finished run looks. Joseph's email fails on purpose, so you can see a reason."
              : "This is how a finished run looks."
          }
        />
        <RunResults
          workflow={workflow}
          execution={execution}
          actions={
            <>
              <Button onClick={() => start(actionType)}>Start the demo again</Button>
              <Button variant="outline" onClick={() => setPhase("picker")}>
                Try another task
              </Button>
            </>
          }
        />
      </div>
    );
  }

  if (phase === "picker") {
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader
          headingRef={headingRef}
          title="Choose a sample task"
          subtitle="Each one opens a plan that is ready to review."
        />
        <ActionPicker onPick={start} />
      </div>
    );
  }

  if (phase === "form") {
    const { params } = workflow.steps[0];
    const initialValues = Object.fromEntries(
      Object.entries(params).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
    );
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader
          headingRef={headingRef}
          title={actionFor(actionType).label}
          subtitle="Change anything you like, then review the plan again."
        />
        <ActionForm
          actionType={actionType}
          initialValues={initialValues}
          sampleRecipients={isBulk ? SAMPLE_RECIPIENTS : undefined}
          backLabel="Back to the plan"
          onBack={() => setPhase("review")}
          onSubmit={(next) => {
            setWorkflow(samplePlan(actionType, actionFor(actionType).label, next));
            setPhase("review");
          }}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        headingRef={headingRef}
        title="Review your plan"
        subtitle="A sample task is ready. Check who gets an email and what it says, then approve it."
      />
      <PlanReview
        workflow={workflow}
        phase={phase}
        approving={false}
        skippedRows={isBulk ? SAMPLE_SKIPPED_ROWS : []}
        onApprove={approve}
        onRun={run}
        onStartOver={() => setPhase("picker")}
        onEdit={() => setPhase("form")}
      />
    </div>
  );
}
