"use client";

import { useMemo, useState } from "react";
import { Button, Notice, SelectField } from "@/components/ui";
import type { DateOrder, InvoiceColumns, InvoiceOptions } from "@/lib/api";
import { formatDay, isoDayIn } from "@/lib/format";

const FIELDS = [
  { name: "customer_name", label: "Customer name" },
  { name: "email", label: "Email" },
  { name: "invoice_number", label: "Invoice number" },
  {
    name: "amount_due",
    label: "Amount still owed",
    hint: "Not the invoice total, if part of it has been paid.",
  },
  { name: "currency", label: "Currency" },
  { name: "due_date", label: "Due date" },
  {
    name: "status",
    label: "Status (optional)",
    hint: "Rows marked paid, void or cancelled are skipped.",
  },
];

function timezones(current: string): string[] {
  return [...new Set([current, "UTC", ...Intl.supportedValuesOf("timeZone")])].sort();
}

/** The owner confirms which column is which, and which day counts as today. */
export function MatchColumns({
  fileName,
  columns,
  options,
  askDateOrder,
  loading,
  error,
  onChange,
  onSubmit,
  onBack,
}: {
  fileName: string;
  columns: InvoiceColumns;
  options: InvoiceOptions;
  askDateOrder: boolean;
  loading: boolean;
  error: string | null;
  onChange: (options: InvoiceOptions) => void;
  onSubmit: () => void;
  onBack: () => void;
}) {
  const [zones] = useState(() => timezones(options.timezone));
  const firstRow = columns.sample_rows[0];
  const usedTwice = useMemo(() => {
    const used = Object.values(options.mapping).filter(Boolean);
    return used.find((column, i) => used.indexOf(column) !== i);
  }, [options.mapping]);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="space-y-6 rounded-base border border-line bg-surface p-4 sm:p-6"
    >
      <p className="break-words">
        From {fileName}, {columns.total_rows} {columns.total_rows === 1 ? "row" : "rows"}.
      </p>

      <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
        {FIELDS.map((field) => {
          const column = options.mapping[field.name] ?? "";
          const example = column && firstRow?.[column];
          return (
            <SelectField
              key={field.name}
              label={field.label}
              hint={[field.hint, example && `First row: ${example}`].filter(Boolean).join(" ")}
              required={field.name !== "status"}
              value={column}
              onChange={(e) =>
                onChange({
                  ...options,
                  mapping: { ...options.mapping, [field.name]: e.target.value },
                })
              }
            >
              <option value="">
                {field.name === "status" ? "No status column" : "Choose a column"}
              </option>
              {columns.columns.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </SelectField>
          );
        })}
      </div>

      <SelectField
        label="Your timezone"
        hint={`Today is ${formatDay(isoDayIn(options.timezone))} there. Invoices due before today are overdue.`}
        value={options.timezone}
        onChange={(e) => onChange({ ...options, timezone: e.target.value })}
      >
        {zones.map((zone) => (
          <option key={zone} value={zone}>
            {zone.replaceAll("_", " ")}
          </option>
        ))}
      </SelectField>

      {askDateOrder && (
        <fieldset className="rounded-base border border-warning px-4 pt-2 pb-3">
          <legend className="px-1 font-medium text-ink">
            In your file, what does 03/04/2026 mean?
          </legend>
          <p role="status" className="text-detail text-muted">
            Some due dates can be read two ways, so Dispatch needs you to choose.
          </p>
          {(
            [
              ["DAY_FIRST", "3 April 2026 (day first)"],
              ["MONTH_FIRST", "4 March 2026 (month first)"],
            ] satisfies [DateOrder, string][]
          ).map(([value, label]) => (
            <label key={value} className="flex min-h-11 items-center gap-3">
              <input
                type="radio"
                name="date_order"
                required
                className="size-5 shrink-0 accent-blue"
                checked={options.date_order === value}
                onChange={() => onChange({ ...options, date_order: value })}
              />
              {label}
            </label>
          ))}
        </fieldset>
      )}

      {usedTwice && (
        <Notice tone="warning" title="One column is used twice">
          &quot;{usedTwice}&quot; is chosen more than once. Each column can only be used once.
        </Notice>
      )}
      {error && (
        <Notice tone="danger" title="The invoices could not be checked">
          {error}
        </Notice>
      )}
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button type="submit" loading={loading} disabled={Boolean(usedTwice)}>
          {loading ? "Checking" : "Check the invoices"}
        </Button>
        <Button variant="outline" onClick={onBack} disabled={loading}>
          Use a different file
        </Button>
      </div>
    </form>
  );
}
