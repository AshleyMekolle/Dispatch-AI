import type { Execution, Workflow } from "@/lib/api";
import { plainReason } from "@/lib/failure-reasons";
import { readEmailPlan } from "@/lib/plan";

export type ResultRow = {
  email: string;
  name: string | null;
  outcome: "sent" | "failed" | "unconfirmed" | "not_attempted";
  reason: string | null;
};

export type RunResult = {
  sent: number;
  failed: number;
  /** Gmail or Dispatch cannot say whether these were sent. */
  unconfirmed: number;
  notAttempted: number;
  rows: ResultRow[];
  /** Why the whole run stopped, when it was not about one person. */
  stopped: string | null;
};

type StoredResult = { email: string; status: string; error?: string };

/** The server could not tell whether the email went out. */
const UNCONFIRMED = /did not confirm|stopped unexpectedly/i;

function failure(error: string | null | undefined): Pick<ResultRow, "outcome" | "reason"> {
  return {
    outcome: UNCONFIRMED.test(error ?? "") ? "unconfirmed" : "failed",
    reason: plainReason(error),
  };
}

/** One row per person on the plan. Null for tasks that are not email. */
export function readRunResult(workflow: Workflow, execution: Execution): RunResult | null {
  const step = workflow.steps[0];
  const outcome = execution.steps[0];
  const plan = step ? readEmailPlan(step) : null;
  if (!plan || !outcome) return null;

  const stepError = outcome.error_message;
  let rows: ResultRow[];
  let stopped: string | null = null;

  if (step.action_type === "send_email") {
    const sent = outcome.result?.sent === true;
    rows = plan.recipients.map(({ email, name }) => ({
      email,
      name,
      ...(sent ? { outcome: "sent", reason: null } : failure(stepError)),
    }));
  } else {
    const stored = new Map(
      ((outcome.result?.results as StoredResult[] | undefined) ?? []).map((r) => [
        r.email.toLowerCase(),
        r,
      ]),
    );
    if (stepError) stopped = plainReason(stepError);
    // After a rate limit the server stops, and leaves everyone else unrecorded.
    rows = plan.recipients.map(({ email, name }) => {
      const result = stored.get(email.toLowerCase());
      if (!result && UNCONFIRMED.test(stepError ?? "")) {
        return {
          email,
          name,
          outcome: "unconfirmed",
          reason: "This email may have been sent. Check your Gmail Sent folder.",
        };
      }
      if (!result) {
        return {
          email,
          name,
          outcome: "not_attempted",
          reason: "The run stopped before reaching this person.",
        };
      }
      const sent = result.status === "sent";
      return {
        email,
        name,
        ...(sent ? { outcome: "sent", reason: null } : failure(result.error)),
      };
    });
  }

  const count = (o: ResultRow["outcome"]) => rows.filter((r) => r.outcome === o).length;
  return {
    sent: count("sent"),
    failed: count("failed"),
    unconfirmed: count("unconfirmed"),
    notAttempted: count("not_attempted"),
    rows,
    stopped,
  };
}
