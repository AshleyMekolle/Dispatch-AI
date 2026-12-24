"use client";

import { useState } from "react";
import { MessageText } from "@/components/plan/message-preview";
import { Button, Field, Notice, Panel, TextareaField } from "@/components/ui";
import type { ReminderDrafts, ReminderTemplate } from "@/lib/api";

export type MessagesError = { title: string; detail: string };

function customers(count: number): string {
  return count === 1 ? "1 customer" : `${count} customers`;
}

/** The owner edits the shared text, unticks customers, and reads each email. */
export function ReviewMessages({
  drafts,
  template,
  unticked,
  outdated,
  loading,
  error,
  onTemplateChange,
  onUntickedChange,
  onUpdate,
  onCreatePlan,
  onBack,
}: {
  drafts: ReminderDrafts;
  template: ReminderTemplate;
  unticked: ReadonlySet<string>;
  /** The messages shown are not the ones that would be used. */
  outdated: boolean;
  loading: boolean;
  error: MessagesError | null;
  onTemplateChange: (template: ReminderTemplate) => void;
  onUntickedChange: (unticked: Set<string>) => void;
  onUpdate: () => void;
  onCreatePlan: (emails: string[]) => void;
  onBack: () => void;
}) {
  const [shownEmail, setShownEmail] = useState(drafts.drafts[0]?.email);
  const shown = drafts.drafts.find((d) => d.email === shownEmail) ?? drafts.drafts[0];

  const sendable = drafts.drafts.filter((d) => !d.problem);
  const chosen = sendable.filter((d) => !unticked.has(d.email)).map((d) => d.email);
  const tooMany = chosen.length > drafts.max_recipients;

  function toggle(email: string, ticked: boolean) {
    const next = new Set(unticked);
    if (ticked) next.delete(email);
    else next.add(email);
    onUntickedChange(next);
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (outdated) onUpdate();
        else onCreatePlan(chosen);
      }}
      className="space-y-6"
    >
      <Panel title="Your message">
        <div className="space-y-5">
          <Field
            label="Subject"
            required
            maxLength={300}
            disabled={loading}
            value={template.subject}
            onChange={(e) => onTemplateChange({ ...template, subject: e.target.value })}
          />
          <TextareaField
            label="Message"
            hint="{{customer_name}} becomes the customer's name, and {{invoices}} becomes the list of what they owe. Keep {{invoices}} in the message."
            required
            rows={10}
            maxLength={10000}
            disabled={loading}
            value={template.body}
            onChange={(e) => onTemplateChange({ ...template, body: e.target.value })}
          />
        </div>
      </Panel>

      {outdated ? (
        <Notice tone="warning" title="Update the messages to see what customers will get">
          The messages prepared earlier are out of date.
        </Notice>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <Panel title="Customers">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4">
              <p role="status">
                {chosen.length} of {customers(drafts.drafts.length)} chosen
              </p>
              <Button
                variant="text"
                onClick={() =>
                  onUntickedChange(
                    new Set(chosen.length > 0 ? sendable.map((d) => d.email) : []),
                  )
                }
              >
                {chosen.length > 0 ? "Untick all" : "Tick all"}
              </Button>
            </div>
            <ul className="max-h-120 divide-y divide-line overflow-y-auto rounded-base border border-line">
              {drafts.drafts.map((draft) => (
                <li
                  key={draft.email}
                  className={`flex items-stretch border-l-4 ${draft === shown ? "border-l-blue bg-paper" : "border-l-transparent"}`}
                >
                  <label className="flex min-w-11 shrink-0 items-center justify-center">
                    <span className="sr-only">Send to {draft.customer_name}</span>
                    <input
                      type="checkbox"
                      className="size-5 accent-blue"
                      disabled={draft.problem !== null}
                      checked={!draft.problem && !unticked.has(draft.email)}
                      onChange={(e) => toggle(draft.email, e.target.checked)}
                    />
                  </label>
                  <button
                    type="button"
                    aria-pressed={draft === shown}
                    onClick={() => setShownEmail(draft.email)}
                    className="min-h-11 min-w-0 flex-1 py-2 pr-3 pl-1 text-left break-words -outline-offset-2 hover:bg-paper"
                  >
                    <span className="block font-medium text-ink">{draft.customer_name}</span>
                    <span className="block text-detail break-all text-muted">{draft.email}</span>
                    <span className="block text-detail text-ink">
                      {draft.invoice_count} overdue, {draft.totals.join(" and ")}
                    </span>
                    {draft.problem && (
                      <span className="block text-detail text-danger">
                        Cannot be sent. {draft.problem}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </Panel>
          {shown && (
            <div className="min-w-0" aria-live="polite">
              <Panel title={`The message ${shown.customer_name} will get`}>
                <MessageText to={shown.email} subject={shown.subject} body={shown.body} />
              </Panel>
            </div>
          )}
        </div>
      )}

      {!outdated && tooMany && (
        <Notice tone="danger" title="Too many customers for one plan">
          One plan can email up to {drafts.max_recipients} customers. Untick at least{" "}
          {chosen.length - drafts.max_recipients}.
        </Notice>
      )}
      {error && (
        <Notice tone="danger" title={error.title}>
          {error.detail}
        </Notice>
      )}

      <div>
        <div className="flex flex-col gap-3 sm:flex-row">
          {outdated ? (
            <Button key="update" type="submit" loading={loading}>
              {loading ? "Updating" : "Update the messages"}
            </Button>
          ) : (
            <Button
              key="create"
              type="submit"
              loading={loading}
              disabled={chosen.length === 0 || tooMany}
            >
              {loading ? "Creating the plan" : `Create a plan for ${customers(chosen.length)}`}
            </Button>
          )}
          <Button variant="outline" onClick={onBack} disabled={loading}>
            Back to the invoices
          </Button>
        </div>
        <p className="mt-2 text-detail text-muted">
          Nothing is sent yet. You approve the plan on the next page.
        </p>
      </div>
    </form>
  );
}
