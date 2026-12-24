"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { ArrowLeft } from "lucide-react";
import { FilePicker, Notice, PageHeader } from "@/components/ui";
import {
  ApiError,
  checkInvoices,
  createReminderPlan,
  draftReminders,
  readInvoiceColumns,
  type InvoiceCheck,
  type InvoiceColumns,
  type InvoiceOptions,
  type ReminderDrafts,
  type ReminderTemplate,
  type Workflow,
} from "@/lib/api";
import { formatDay } from "@/lib/format";
import { CheckResults } from "./check-results";
import { MatchColumns } from "./match-columns";
import { ReviewMessages, type MessagesError } from "./review-messages";

type Step = "upload" | "columns" | "check" | "messages";

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "Try again.";
}

/** Upload, match columns, check, and review messages. Ends with a new plan. */
export function InvoiceFlow({
  headingRef,
  onBack,
  onCreated,
}: {
  /** Shared with the workspace, which focuses the heading when this opens. */
  headingRef: RefObject<HTMLHeadingElement | null>;
  onBack: () => void;
  onCreated: (workflow: Workflow) => void;
}) {
  const [step, setStep] = useState<Step>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [columns, setColumns] = useState<InvoiceColumns | null>(null);
  const [options, setOptions] = useState<InvoiceOptions>(() => ({
    mapping: {},
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    date_order: null,
  }));
  const [askDateOrder, setAskDateOrder] = useState(false);
  const [check, setCheck] = useState<InvoiceCheck | null>(null);
  const [drafts, setDrafts] = useState<ReminderDrafts | null>(null);
  const [template, setTemplate] = useState<ReminderTemplate | null>(null);
  const [unticked, setUnticked] = useState<ReadonlySet<string>>(new Set());
  const [mustUpdate, setMustUpdate] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<MessagesError | null>(null);

  const previousStep = useRef(step);
  useEffect(() => {
    if (previousStep.current === step) return;
    previousStep.current = step;
    window.scrollTo({ top: 0, behavior: "instant" });
    headingRef.current?.focus({ preventScroll: true });
  }, [step, headingRef]);

  function goTo(next: Step) {
    setError(null);
    setStep(next);
  }

  /** Runs one request at a time and shows its error on the current screen. */
  async function attempt(errorTitle: string, action: () => Promise<void>) {
    setLoading(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError({ title: errorTitle, detail: messageOf(err) });
    } finally {
      setLoading(false);
    }
  }

  function chooseFile(chosen: File) {
    return attempt("That file could not be read", async () => {
      // Keep a copy in memory. Browsers refuse to send a file again after it
      // has been edited, and every later step must check this same content.
      const copy = new File([await chosen.arrayBuffer()], chosen.name);
      const found = await readInvoiceColumns(copy);
      setFile(copy);
      setColumns(found);
      setOptions((o) => ({ ...o, mapping: found.suggested_mapping, date_order: null }));
      setAskDateOrder(false);
      setUnticked(new Set());
      goTo("columns");
    });
  }

  function runCheck() {
    if (!file) return;
    return attempt("The invoices could not be checked", async () => {
      const result = await checkInvoices(file, options);
      if (result.date_order_needed) {
        setAskDateOrder(true);
        return;
      }
      setCheck(result);
      // Prepare the messages again, from the last text the server accepted.
      if (drafts) setTemplate({ subject: drafts.subject, body: drafts.body });
      setDrafts(null);
      goTo("check");
    });
  }

  function loadDrafts() {
    if (!file) return;
    return attempt("The messages could not be prepared", async () => {
      const result = await draftReminders(file, options, template ?? undefined);
      setDrafts(result);
      setTemplate({ subject: result.subject, body: result.body });
      setMustUpdate(false);
      goTo("messages");
    });
  }

  function createPlan(emails: string[]) {
    if (!file || !drafts) return;
    return attempt("The plan was not created", async () => {
      try {
        const { subject, body, review_id } = drafts;
        onCreated(
          await createReminderPlan(file, options, {
            subject,
            body,
            review_id,
            selected_emails: emails,
          }),
        );
      } catch (err) {
        // The day changed, so different invoices may be overdue now.
        if (err instanceof ApiError && err.status === 409) setMustUpdate(true);
        throw err;
      }
    });
  }

  if (step === "messages" && drafts && template) {
    const edited = template.subject !== drafts.subject || template.body !== drafts.body;
    return (
      <div className="mx-auto max-w-4xl">
        <PageHeader
          headingRef={headingRef}
          title="Review the messages"
          subtitle="Step 4 of 5. Each customer gets one email with all their overdue invoices."
        />
        <ReviewMessages
          drafts={drafts}
          template={template}
          unticked={unticked}
          outdated={edited || mustUpdate}
          loading={loading}
          error={error}
          onTemplateChange={setTemplate}
          onUntickedChange={setUnticked}
          onUpdate={loadDrafts}
          onCreatePlan={createPlan}
          onBack={() => goTo("check")}
        />
      </div>
    );
  }

  if (step === "check" && check) {
    return (
      <div className="mx-auto max-w-4xl">
        <PageHeader
          headingRef={headingRef}
          title="Check your invoices"
          subtitle={`Step 3 of 5. Overdue means due before ${formatDay(check.today)}.`}
        />
        <CheckResults
          check={check}
          loading={loading}
          error={error?.detail ?? null}
          onContinue={() => (drafts ? goTo("messages") : loadDrafts())}
          onChangeColumns={() => goTo("columns")}
          onNewFile={() => goTo("upload")}
        />
      </div>
    );
  }

  if (step === "columns" && file && columns) {
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader
          headingRef={headingRef}
          title="Match your columns"
          subtitle="Step 2 of 5. Tell Dispatch which column holds each detail."
        />
        <MatchColumns
          fileName={file.name}
          columns={columns}
          options={options}
          askDateOrder={askDateOrder}
          loading={loading}
          error={error?.detail ?? null}
          onChange={setOptions}
          onSubmit={runCheck}
          onBack={() => goTo("upload")}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        headingRef={headingRef}
        title="Send invoice reminders"
        subtitle="Step 1 of 5. Upload your invoices. Nothing is sent until you approve a plan."
      />
      <div className="space-y-6 rounded-base border border-line bg-surface p-4 sm:p-6">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-11 items-center gap-1.5 text-blue underline underline-offset-4 hover:text-blue-strong"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Choose a different task
        </button>
        <FilePicker
          label="Invoice list"
          hint="It needs a customer name, email, invoice number, amount still owed, currency and due date. The first row must have the column names."
          loading={loading}
          chosen={false}
          onChoose={chooseFile}
        />
        {error && (
          <Notice tone="danger" title={error.title}>
            {error.detail}
          </Notice>
        )}
      </div>
    </div>
  );
}
