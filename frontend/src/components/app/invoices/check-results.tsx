import { Button, EmptyState, Notice, StatusLabel, type StatusTone } from "@/components/ui";
import type { CheckedInvoice, InvoiceCheck, InvoiceGroup } from "@/lib/api";
import { formatDay } from "@/lib/format";

const GROUPS: { group: InvoiceGroup; label: string; tone: StatusTone; about: string }[] = [
  {
    group: "OVERDUE",
    label: "Overdue",
    tone: "warning",
    about: "These customers can get a reminder.",
  },
  {
    group: "BLOCKED",
    label: "Blocked",
    tone: "danger",
    about: "These rows have a problem. Fix them in your file, then upload it again.",
  },
  { group: "SKIPPED", label: "Skipped", tone: "off", about: "These rows need no reminder." },
  { group: "NOT_DUE", label: "Not due", tone: "waiting", about: "Due today or later." },
];

function InvoiceRow({ row }: { row: CheckedInvoice }) {
  return (
    <li className="grid gap-x-6 gap-y-0.5 px-5 py-3 sm:grid-cols-[4.5rem_minmax(0,2fr)_minmax(0,3fr)]">
      <p className="text-detail text-muted sm:pt-0.5">Row {row.row_number}</p>
      <div className="min-w-0 break-words">
        <p className="font-medium text-ink">{row.customer_name || "No customer name"}</p>
        <p className="text-detail text-muted">
          {row.invoice_number ? `Invoice ${row.invoice_number}` : "No invoice number"}
        </p>
      </div>
      <div className="min-w-0 text-detail break-words text-ink sm:pt-0.5">
        {row.reason ?? (
          <>
            <p>{row.amount}</p>
            <p className="text-muted">Due {row.due_date && formatDay(row.due_date)}</p>
          </>
        )}
      </div>
    </li>
  );
}

/** Every row of the file, in its one group. */
export function CheckResults({
  check,
  loading,
  error,
  onContinue,
  onChangeColumns,
  onNewFile,
}: {
  check: InvoiceCheck;
  loading: boolean;
  error: string | null;
  onContinue: () => void;
  onChangeColumns: () => void;
  onNewFile: () => void;
}) {
  const overdue = check.counts.OVERDUE;
  const blocked = check.counts.BLOCKED;

  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-base border border-line bg-line sm:grid-cols-4">
        {GROUPS.map(({ group, label, tone }) => (
          <div key={group} className="bg-surface px-5 py-4">
            <dt>
              <StatusLabel tone={tone}>{label}</StatusLabel>
            </dt>
            <dd className="font-display text-title font-bold text-ink">{check.counts[group]}</dd>
          </div>
        ))}
      </dl>

      {overdue > 0 ? (
        <div className="rounded-base border border-line bg-surface px-5 py-4">
          <h2 className="text-detail text-muted">Total overdue</h2>
          <ul className="flex flex-wrap gap-x-8 gap-y-1">
            {check.overdue_totals.map((total) => (
              <li key={total} className="font-display text-section font-bold break-all text-ink">
                {total}
              </li>
            ))}
          </ul>
          {check.overdue_totals.length > 1 && (
            <p className="mt-1 text-detail text-muted">
              Different currencies are not added together.
            </p>
          )}
        </div>
      ) : (
        <EmptyState
          title={blocked > 0 ? "No reminders can be prepared" : "Nothing is overdue"}
          action={<Button onClick={onNewFile}>Upload a different file</Button>}
        >
          {blocked > 0
            ? "No readable invoice in this file is overdue, but some rows have problems. Fix them and upload the file again."
            : `No unpaid invoice in this file was due before ${formatDay(check.today)}.`}
        </EmptyState>
      )}

      {GROUPS.filter(({ group }) => check.counts[group] > 0).map(({ group, label, about }) => (
        <details
          key={group}
          open={group === "OVERDUE" || group === "BLOCKED"}
          className="rounded-base border border-line bg-surface"
        >
          <summary className="min-h-11 px-5 py-3 -outline-offset-2 hover:bg-paper">
            <h2 className="inline font-display text-section font-bold text-ink">
              {label} ({check.counts[group]})
            </h2>
          </summary>
          <p className="px-5 pb-3 text-detail text-muted">{about}</p>
          <ul
            tabIndex={0}
            aria-label={`${label} rows`}
            className="max-h-96 divide-y divide-line overflow-y-auto border-t border-line -outline-offset-2"
          >
            {check.rows
              .filter((row) => row.group === group)
              .map((row) => (
                <InvoiceRow key={row.row_number} row={row} />
              ))}
          </ul>
        </details>
      ))}

      {error && (
        <Notice tone="danger" title="The messages could not be prepared">
          {error}
        </Notice>
      )}
      <div className="flex flex-col gap-3 sm:flex-row">
        {overdue > 0 && (
          <Button onClick={onContinue} loading={loading}>
            {loading ? "Preparing" : "Review the messages"}
          </Button>
        )}
        <Button variant="outline" onClick={onChangeColumns} disabled={loading}>
          Change the columns
        </Button>
      </div>
    </div>
  );
}
