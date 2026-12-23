import { Check, X } from "lucide-react";

const ROWS = [
  { name: "Maria", email: "maria@example.com", ok: true, note: "Sent" },
  { name: "Joseph", email: "joseph@example.com", ok: true, note: "Sent" },
  { name: "Aline", email: "aline@example.com", ok: false, note: "Not sent. No value for company." },
];

/** Static sample of a bulk-send result, labelled as sample data. */
export function SampleRun() {
  return (
    <figure>
      <div className="rounded-2xl border border-line bg-surface p-6 shadow-raised">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-ink">Bulk email to 3 customers</p>
            <p className="mt-0.5 text-xs text-faint">Sample data, not a real run</p>
          </div>
          <span className="inline-flex items-center rounded-full bg-ink/[0.05] px-2.5 py-1 text-xs font-medium text-muted">
            2 of 3 sent, 1 failed
          </span>
        </div>
        <ul className="divide-y divide-line/70">
          {ROWS.map((row) => (
            <li key={row.email} className="flex items-center gap-3.5 py-3">
              <span
                className={`inline-flex size-[22px] shrink-0 items-center justify-center rounded-full text-white ${
                  row.ok ? "bg-success" : "bg-danger"
                }`}
              >
                {row.ok ? (
                  <Check className="size-3" strokeWidth={3.5} aria-label="Sent" />
                ) : (
                  <X className="size-3" strokeWidth={3.5} aria-label="Failed" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-ink">{row.name}</p>
                <p className="truncate text-xs text-faint">{row.email}</p>
              </div>
              <p className={`text-right text-xs ${row.ok ? "text-muted" : "text-danger"}`}>
                {row.note}
              </p>
            </li>
          ))}
        </ul>
      </div>
      <figcaption className="mt-3 text-[13px] text-faint">
        One missing value fails only that person. The rest still go out.
      </figcaption>
    </figure>
  );
}
