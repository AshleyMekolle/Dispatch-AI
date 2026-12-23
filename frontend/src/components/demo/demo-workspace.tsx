"use client";

import { useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { ActionPicker } from "@/components/app/workspace/action-picker";
import { actionFor, type ActionType } from "@/components/app/workspace/action-registry";
import {
  ExecutionPanel,
  summarizeStepResult,
  type Phase,
  type UiStepStatus,
} from "@/components/app/workspace/execution-panel";
import { LogoMark } from "@/components/logo";
import { Button, Field, Textarea } from "@/components/ui";
import type { Execution, ProviderName, Workflow } from "@/lib/api";

/** Made-up people at example.com addresses. Nothing here is real. */
const SAMPLE_RECIPIENTS = [
  { email: "maria@example.com", name: "Maria", company: "Sunrise Bakery" },
  { email: "joseph@example.com", name: "Joseph", company: "Hillside Print Shop" },
  { email: "aline@example.com", name: "Aline", company: "Lakeview Tailors" },
  { email: "daniel@example.com", name: "Daniel", company: "Corner Hardware" },
  { email: "grace@example.com", name: "Grace", company: "Green Door Cafe" },
];

const DEFAULTS: Record<ActionType, Record<string, string>> = {
  send_email: {
    to: "customer@example.com",
    subject: "Your order is ready",
    body: "Hello,\n\nYour order is ready for pickup. Reply to this email if you have any questions.",
  },
  send_bulk_email: {
    subject: "Welcome, {{name}}",
    body: "Hi {{name}},\n\nThank you for choosing us. We are glad to have {{company}} as a customer.",
  },
  create_calendar_event: { title: "Call with supplier", start_time: "2027-01-15T10:00" },
  create_notion_page: {
    title: "Weekly to-do list",
    content: "Order stock\nCall the accountant\nReply to customer messages",
  },
};

const PROVIDERS: Record<ActionType, ProviderName> = {
  send_email: "GMAIL",
  send_bulk_email: "GMAIL",
  create_calendar_event: "GOOGLE_CALENDAR",
  create_notion_page: "NOTION",
};

function renderTemplate(template: string, vars: Record<string, string>) {
  const missing = new Set<string>();
  const text = template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_match, key: string) => {
    if (key in vars) return vars[key];
    missing.add(key);
    return `{{${key}}}`;
  });
  return { text, missing: [...missing] };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function DemoWorkspace({ initialAction }: { initialAction: ActionType | null }) {
  const [phase, setPhase] = useState<Phase>(initialAction ? "form" : "picker");
  const [actionType, setActionType] = useState<ActionType | null>(initialAction);
  const [values, setValues] = useState<Record<string, string>>(
    initialAction ? { ...DEFAULTS[initialAction] } : {},
  );
  const [focused, setFocused] = useState<"subject" | "body">("subject");
  const [workflow, setWorkflow] = useState<Workflow | null>(null);
  const [execution, setExecution] = useState<Execution | null>(null);
  const [stepStatuses, setStepStatuses] = useState<UiStepStatus[]>([]);
  const runningRef = useRef(false);

  const action = actionType ? actionFor(actionType) : null;
  const isBulk = actionType === "send_bulk_email";

  function pick(type: ActionType) {
    setActionType(type);
    setValues({ ...DEFAULTS[type] });
    setFocused("subject");
    setPhase("form");
  }

  function reset() {
    if (runningRef.current) return;
    setPhase("picker");
    setActionType(null);
    setWorkflow(null);
    setExecution(null);
    setStepStatuses([]);
  }

  function insertVariable(name: string) {
    setValues((v) => {
      const current = v[focused] ?? "";
      const separator = current && !current.endsWith(" ") ? " " : "";
      return { ...v, [focused]: `${current}${separator}{{${name}}}` };
    });
  }

  function createPlan(e: React.FormEvent) {
    e.preventDefault();
    if (!action || !actionType) return;
    const params: Record<string, unknown> = isBulk
      ? { recipients: SAMPLE_RECIPIENTS, subject: values.subject, body: values.body }
      : { ...values };
    setWorkflow({
      id: "demo-workflow",
      title: action.label,
      status: "DRAFT",
      version_id: "demo-version",
      created_at: new Date().toISOString(),
      steps: [
        {
          id: "demo-step",
          step_order: 1,
          action_type: actionType,
          provider: PROVIDERS[actionType],
          params,
        },
      ],
    });
    setStepStatuses(["pending"]);
    setExecution(null);
    setPhase("review");
  }

  function approve() {
    setWorkflow((w) => (w ? { ...w, status: "APPROVED" } : w));
    setPhase("approved");
  }

  async function run() {
    if (!workflow || !actionType || runningRef.current) return;
    runningRef.current = true;
    setPhase("running");
    setStepStatuses(["running"]);
    await sleep(900);

    const params = workflow.steps[0].params;
    let message: string;
    if (actionType === "send_bulk_email") {
      let ok = 0;
      const lacking = new Set<string>();
      for (const r of SAMPLE_RECIPIENTS) {
        const subject = renderTemplate(String(params.subject), r);
        const body = renderTemplate(String(params.body), r);
        const missing = [...subject.missing, ...body.missing];
        if (missing.length === 0) ok += 1;
        missing.forEach((m) => lacking.add(m));
      }
      const failed = SAMPLE_RECIPIENTS.length - ok;
      message =
        failed === 0
          ? `Demo only: ${ok} of ${SAMPLE_RECIPIENTS.length} emails would be sent. Nothing was sent.`
          : `Demo only: ${ok} of ${SAMPLE_RECIPIENTS.length} emails would be sent. ${failed} would fail because the list has no "${[...lacking].join(", ")}" column. Nothing was sent.`;
    } else if (actionType === "send_email") {
      message = `Demo only: an email to ${String(params.to)} would be sent. Nothing was sent.`;
    } else if (actionType === "create_calendar_event") {
      message = "Demo only: this event would be added to your calendar. Nothing was changed.";
    } else {
      message = "Demo only: this page would be created in Notion. Nothing was changed.";
    }

    setExecution({
      id: "demo-run",
      status: "SUCCESS",
      started_at: new Date().toISOString(),
      completed_at: new Date().toISOString(),
      steps: [
        {
          id: "demo-run-step",
          action_type: actionType,
          provider: PROVIDERS[actionType],
          status: "SUCCESS",
          result: { simulated: true, message },
          error_message: null,
        },
      ],
    });
    setStepStatuses(["done"]);
    await sleep(200);
    setPhase("done");
    runningRef.current = false;
  }

  const firstRecipient = SAMPLE_RECIPIENTS[0];
  const previewSubject = isBulk ? renderTemplate(values.subject ?? "", firstRecipient) : null;
  const previewBody = isBulk ? renderTemplate(values.body ?? "", firstRecipient) : null;
  const previewMissing = isBulk
    ? [...new Set([...(previewSubject?.missing ?? []), ...(previewBody?.missing ?? [])])]
    : [];

  const showPlanMessage = ["review", "approved", "running", "done"].includes(phase);
  const resultText =
    phase === "done" && action && workflow
      ? summarizeStepResult(
          action,
          workflow.steps[0].params,
          execution?.steps[0]?.result,
          null,
        )
      : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <div className="min-w-0 flex-1 bg-surface">
        {phase === "picker" || !action ? (
          <div className="mx-auto flex max-w-2xl flex-col items-center px-6 py-12 text-center">
            <LogoMark className="size-12" />
            <h1 className="mt-5 text-[26px] font-semibold tracking-tight text-ink md:text-[30px]">
              Try Dispatch with sample data
            </h1>
            <p className="mt-2 max-w-md text-[14.5px] leading-relaxed text-muted">
              Pick a task and walk through the same steps as the real app: fill in the details,
              check the plan, approve it, and see the result.
            </p>
            <div className="mt-10 w-full text-left">
              <ActionPicker onPick={pick} />
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-xl space-y-6 px-6 py-8">
            <div className="flex items-start gap-3">
              <LogoMark className="mt-0.5 size-7" />
              <div className="max-w-[90%] rounded-2xl rounded-tl-md border border-line bg-canvas/70 px-4 py-3 text-[14px] leading-relaxed text-ink">
                {phase === "form" && `${action.label}. Change anything you like, then continue.`}
                {showPlanMessage &&
                  `Your plan for "${action.label}" is ready. Check it in the plan panel. Nothing runs until you approve.`}
              </div>
            </div>

            {phase === "form" && (
              <form
                onSubmit={createPlan}
                className="space-y-3.5 rounded-xl border border-line bg-surface p-4 sm:ml-10"
              >
                <button
                  type="button"
                  onClick={reset}
                  className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-muted transition-colors hover:text-ink"
                >
                  <ArrowLeft className="size-3.5" aria-hidden="true" />
                  Choose a different task
                </button>

                {action.fields.map((field) => {
                  if (field.kind === "recipients") {
                    return (
                      <div key={field.name} className="space-y-2">
                        <span className="block text-[13px] font-medium text-ink">
                          {field.label}
                        </span>
                        <div className="overflow-x-auto rounded-lg border border-line">
                          <table className="w-full min-w-[22rem] text-left text-[12.5px]">
                            <thead>
                              <tr className="border-b border-line bg-canvas/60 text-faint">
                                <th className="px-3 py-2 font-medium">email</th>
                                <th className="px-3 py-2 font-medium">name</th>
                                <th className="px-3 py-2 font-medium">company</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-line/70 text-ink">
                              {SAMPLE_RECIPIENTS.map((r) => (
                                <tr key={r.email}>
                                  <td className="px-3 py-1.5">{r.email}</td>
                                  <td className="px-3 py-1.5">{r.name}</td>
                                  <td className="px-3 py-1.5">{r.company}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <p className="text-xs leading-relaxed text-faint">
                          A sample list. In the real app you upload a CSV or Excel file with an
                          email column, and other columns can be used in your message.
                        </p>
                        <div className="rounded-lg border border-line bg-canvas/40 px-3 py-2.5">
                          <p className="text-[12px] font-medium text-ink">Personalize each email</p>
                          <p className="mt-0.5 text-[12px] leading-relaxed text-muted">
                            Click a column to add it to the subject or message. Dispatch swaps in
                            each person&apos;s own value.
                          </p>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {["name", "company"].map((name) => (
                              <button
                                key={name}
                                type="button"
                                onClick={() => insertVariable(name)}
                                className="cursor-pointer rounded-full border border-line bg-surface px-2.5 py-1 font-mono text-[11.5px] text-primary transition-colors hover:border-primary/40 hover:bg-primary/[0.06]"
                              >
                                {`{{${name}}}`}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  }
                  if (field.kind === "textarea") {
                    return (
                      <label key={field.name} className="block">
                        <span className="mb-1.5 block text-[13px] font-medium text-ink">
                          {field.label}
                        </span>
                        <Textarea
                          required
                          value={values[field.name] ?? ""}
                          onChange={(e) =>
                            setValues((v) => ({ ...v, [field.name]: e.target.value }))
                          }
                          onFocus={isBulk ? () => setFocused("body") : undefined}
                        />
                      </label>
                    );
                  }
                  return (
                    <Field
                      key={field.name}
                      label={field.label}
                      type={field.kind}
                      required
                      value={values[field.name] ?? ""}
                      onChange={(e) => setValues((v) => ({ ...v, [field.name]: e.target.value }))}
                      onFocus={
                        isBulk && field.name === "subject" ? () => setFocused("subject") : undefined
                      }
                    />
                  );
                })}

                {isBulk && previewSubject && previewBody && (
                  <div className="rounded-lg border border-line bg-canvas/60 px-3 py-2.5 text-[13px]">
                    <p className="text-[12px] font-medium text-ink">
                      Preview for {firstRecipient.name}
                    </p>
                    <p className="mt-1.5 text-ink">{previewSubject.text}</p>
                    <p className="mt-1 whitespace-pre-line text-muted">{previewBody.text}</p>
                    {previewMissing.length > 0 && (
                      <p className="mt-2 text-danger">
                        The list has no column called {previewMissing.join(", ")}. Emails using it
                        would not be sent.
                      </p>
                    )}
                  </div>
                )}

                <Button type="submit" className="w-full">
                  Generate plan
                </Button>
              </form>
            )}

            {workflow && action && (
              <div className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-3 text-[14px] leading-relaxed text-white">
                  {action.summarize(workflow.steps[0].params)}
                </div>
              </div>
            )}

            {resultText && (
              <div className="flex items-start gap-3">
                <LogoMark className="mt-0.5 size-7" />
                <div className="max-w-[90%] rounded-2xl rounded-tl-md border border-success/25 bg-success/[0.06] px-4 py-3 text-[14px] leading-relaxed text-ink">
                  <span className="font-semibold text-success">Demo finished.</span> {resultText}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <ExecutionPanel
        className={workflow ? "" : "hidden lg:flex"}
        phase={phase}
        workflow={workflow}
        execution={execution}
        stepStatuses={stepStatuses}
        approving={false}
        onApprove={approve}
        onExecute={run}
        onReset={reset}
      />
    </div>
  );
}

