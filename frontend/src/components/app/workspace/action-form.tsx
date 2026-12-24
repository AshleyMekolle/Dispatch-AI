"use client";

import { useId, useState } from "react";
import { ArrowLeft, Upload } from "lucide-react";
import { MessagePreview } from "@/components/plan/message-preview";
import { Button, Field, Notice, TextareaField } from "@/components/ui";
import {
  parseRecipients,
  type NormalizedRecipient,
  type RecipientParseResult,
  type RecipientRowIssue,
} from "@/lib/api";
import { describeSkippedRow, people } from "@/lib/plan";
import { isUsableColumn } from "@/lib/template";
import { actionFor, type ActionType } from "./action-registry";

/** The most people the server accepts in one plan. */
const MAX_RECIPIENTS = 500;

const NO_RECIPIENTS: NormalizedRecipient[] = [];

export function ActionForm({
  actionType,
  initialValues = {},
  sampleRecipients,
  backLabel = "Choose a different task",
  onBack,
  onSubmit,
}: {
  actionType: ActionType;
  initialValues?: Record<string, string>;
  /** The demo passes a fixed list, shown in place of the file upload. */
  sampleRecipients?: NormalizedRecipient[];
  backLabel?: string;
  onBack: () => void;
  onSubmit: (
    params: Record<string, unknown>,
    skippedRows: RecipientRowIssue[],
  ) => void | Promise<void>;
}) {
  const action = actionFor(actionType);
  const [values, setValues] = useState<Record<string, string>>(initialValues);
  const [fileName, setFileName] = useState<string | null>(null);
  const [parseResult, setParseResult] = useState<RecipientParseResult | null>(null);
  const [parsing, setParsing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ title: string; detail: string } | null>(null);
  // Which field a column button adds to: wherever the person was last typing.
  const [lastFocusedField, setLastFocusedField] = useState<"subject" | "body">("body");
  const uploadHintId = useId();

  const isBulkEmail = actionType === "send_bulk_email";
  const recipients = sampleRecipients ?? parseResult?.recipients ?? NO_RECIPIENTS;
  const columns = [...new Set(recipients.flatMap((r) => Object.keys(r.variables)))];
  const usableColumns = columns.filter(isUsableColumn);
  const unusableColumns = columns.filter((c) => !isUsableColumn(c));
  const firstRecipient = recipients[0];

  async function handleRecipientFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow choosing the same file again after fixing it
    if (!file) return;
    setError(null);
    setParsing(true);
    setFileName(file.name);
    try {
      setParseResult(await parseRecipients(file));
    } catch (err) {
      setParseResult(null);
      setFileName(null);
      setError({
        title: "That file could not be read",
        detail: err instanceof Error ? err.message : "Try a different file.",
      });
    } finally {
      setParsing(false);
    }
  }

  function insertColumn(name: string) {
    setValues((v) => {
      const current = v[lastFocusedField] ?? "";
      const separator = current && !/\s$/.test(current) ? " " : "";
      return { ...v, [lastFocusedField]: `${current}${separator}{{${name}}}` };
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (isBulkEmail && recipients.length === 0) {
      setError({
        title: "There is no one to send to",
        detail: "Upload a list with at least one valid email address.",
      });
      return;
    }
    if (isBulkEmail && recipients.length > MAX_RECIPIENTS) {
      setError({
        title: "This list is too long",
        detail: `One plan can send to ${MAX_RECIPIENTS} people, and this list has ${recipients.length}. Split it into smaller files.`,
      });
      return;
    }

    let params: Record<string, unknown> = values;
    if (isBulkEmail) {
      params = {
        recipients: recipients.map((r) => ({ email: r.email, ...r.variables })),
        subject: values.subject ?? "",
        body: values.body ?? "",
      };
    } else if (actionType === "create_calendar_event" && values.start_time) {
      params = { ...values, start_time: new Date(values.start_time).toISOString() };
    }

    setLoading(true);
    try {
      await onSubmit(params, parseResult?.issues ?? []);
    } catch (err) {
      setError({
        title: "The plan was not created",
        detail: err instanceof Error ? err.message : "Try again.",
      });
      setLoading(false);
    }
  }

  function setValue(name: string, value: string) {
    setValues((v) => ({ ...v, [name]: value }));
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 rounded-base border border-line bg-surface p-4 sm:p-6"
    >
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-11 items-center gap-1.5 text-blue underline underline-offset-4 hover:text-blue-strong"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {backLabel}
      </button>

      {action.fields.map((field) => {
        if (field.kind === "recipients") {
          return (
            <div key={field.name} className="space-y-3">
              {sampleRecipients ? (
                <div>
                  <p className="mb-1 font-medium text-ink">{field.label}</p>
                  <ul className="divide-y divide-line rounded-base border border-line">
                    {sampleRecipients.map((r) => (
                      <li key={r.email} className="px-3 py-2 break-words">
                        {r.variables.name}{" "}
                        <span className="text-detail text-muted">
                          {r.email}
                          {r.variables.company && `, ${r.variables.company}`}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1 text-detail text-muted">
                    A sample list. With an account, you upload your own CSV or Excel file.
                  </p>
                </div>
              ) : (
                <div>
                  <p className="mb-1 font-medium text-ink">{field.label}</p>
                  <label className="flex min-h-11 items-center gap-3 rounded-base border border-dashed border-field px-4 py-4 text-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-blue hover:border-ink">
                    <Upload className="size-5 shrink-0 text-muted" aria-hidden="true" />
                    <span className="min-w-0 break-words">
                      {parsing
                        ? "Reading your file"
                        : parseResult
                          ? "Choose a different file"
                          : "Choose a CSV or Excel (.xlsx) file"}
                    </span>
                    <input
                      type="file"
                      accept=".csv,.xlsx"
                      className="sr-only"
                      aria-describedby={uploadHintId}
                      onChange={handleRecipientFile}
                      disabled={parsing}
                    />
                  </label>
                  <p id={uploadHintId} className="mt-1 text-detail text-muted">
                    The file needs a column called email. Other columns, such as name or company,
                    can be used in your message.
                  </p>
                </div>
              )}

              {parseResult && (
                <Notice
                  tone={parseResult.issue_count > 0 ? "warning" : "success"}
                  title={
                    parseResult.issue_count > 0
                      ? `${people(parseResult.valid_count)} ready, ${parseResult.issue_count} ${parseResult.issue_count === 1 ? "row" : "rows"} left out`
                      : `${people(parseResult.valid_count)} ready`
                  }
                >
                  <p>From {fileName}.</p>
                  {parseResult.issue_count > 0 && (
                    <ul className="mt-1 max-h-40 overflow-y-auto">
                      {parseResult.issues.map((issue) => (
                        <li key={issue.row_number}>{describeSkippedRow(issue)}</li>
                      ))}
                    </ul>
                  )}
                </Notice>
              )}
            </div>
          );
        }

        const isSubject = field.name === "subject";
        const shared = {
          label: field.label,
          placeholder: field.placeholder,
          required: true,
          value: values[field.name] ?? "",
          onFocus: isBulkEmail
            ? () => setLastFocusedField(isSubject ? "subject" : "body")
            : undefined,
        };
        return field.kind === "textarea" ? (
          <TextareaField
            key={field.name}
            {...shared}
            maxLength={10000}
            onChange={(e) => setValue(field.name, e.target.value)}
          />
        ) : (
          <Field
            key={field.name}
            {...shared}
            type={field.kind}
            maxLength={field.kind === "text" ? 300 : undefined}
            onChange={(e) => setValue(field.name, e.target.value)}
          />
        );
      })}

      {isBulkEmail && columns.length > 0 && (
        <div>
          <p className="font-medium text-ink">Add a detail from your list</p>
          <p className="text-detail text-muted">
            It is added to the end of the {lastFocusedField === "subject" ? "subject" : "message"},
            and each person sees their own.
          </p>
          {usableColumns.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {usableColumns.map((name) => (
                <Button key={name} variant="outline" onClick={() => insertColumn(name)}>
                  {`{{${name}}}`}
                </Button>
              ))}
            </div>
          )}
          {unusableColumns.length > 0 && (
            <p className="mt-2 text-detail text-warning">
              Cannot be used: {unusableColumns.map((c) => `"${c}"`).join(", ")}. Rename the column in
              your file with only letters, numbers and underscores, then upload it again.
            </p>
          )}
        </div>
      )}

      {isBulkEmail && firstRecipient && (values.subject || values.body) && (
        <div>
          <p className="mb-2 font-medium text-ink">
            Preview for {firstRecipient.variables.name || firstRecipient.email}
          </p>
          <MessagePreview
            plan={{ personalized: true, subject: values.subject ?? "", body: values.body ?? "" }}
            recipient={{
              email: firstRecipient.email,
              name: null,
              values: { ...firstRecipient.variables, email: firstRecipient.email },
            }}
          />
        </div>
      )}

      {error && (
        <Notice tone="danger" title={error.title}>
          {error.detail}
        </Notice>
      )}
      <Button type="submit" loading={loading} disabled={parsing}>
        Review the plan
      </Button>
    </form>
  );
}
