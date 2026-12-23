import { Check, ShieldCheck } from "lucide-react";
import { AppIcon } from "@/components/app-icon";
import { LogoMark } from "@/components/logo";

const RECIPIENTS = [
  { name: "Maria", email: "maria@example.com" },
  { name: "Joseph", email: "joseph@example.com" },
  { name: "Aline", email: "aline@example.com" },
];

/**
 * A static picture of the plan-review screen with sample data. It is not
 * interactive and does not pretend to be a live run.
 */
export function HeroDemo() {
  return (
    <figure className="mx-auto w-full max-w-2xl text-left">
      <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-pop">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3">
          <div className="flex items-center gap-2.5">
            <LogoMark className="size-5" />
            <span className="text-[13px] font-medium text-muted">Review your plan</span>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/[0.07] px-2.5 py-1 text-[11px] font-medium text-primary">
            <ShieldCheck className="size-3" aria-hidden="true" />
            Nothing runs until you approve
          </span>
        </div>

        <div className="space-y-4 px-5 py-5">
          <div className="flex items-start gap-3">
            <AppIcon app="Gmail" size="lg" />
            <div>
              <p className="text-[15px] font-semibold tracking-tight text-ink">Send a bulk email</p>
              <p className="mt-0.5 text-[13px] text-muted">Gmail, to 3 people from customers.csv</p>
            </div>
          </div>

          <dl className="space-y-2.5 rounded-xl border border-line bg-canvas/60 px-4 py-3.5 text-[13.5px]">
            <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-4">
              <dt className="w-28 shrink-0 text-muted">Subject you wrote</dt>
              <dd className="font-mono text-[12.5px] text-ink">Welcome, {"{{name}}"}</dd>
            </div>
            <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-4">
              <dt className="w-28 shrink-0 text-muted">Maria will see</dt>
              <dd className="text-ink">Welcome, Maria</dd>
            </div>
          </dl>

          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
            {RECIPIENTS.map((r) => (
              <li key={r.email} className="flex items-center gap-3 bg-surface px-3.5 py-2.5">
                <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-success/12 text-success">
                  <Check className="size-3" strokeWidth={3} aria-hidden="true" />
                </span>
                <span className="text-[13.5px] font-medium text-ink">{r.name}</span>
                <span className="truncate text-[13px] text-muted">{r.email}</span>
              </li>
            ))}
          </ul>

          <div className="flex items-center justify-end gap-2" aria-hidden="true">
            <span className="inline-flex h-9 items-center rounded-lg px-3 text-[13px] font-medium text-muted">
              Start over
            </span>
            <span className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-[13px] font-medium text-white">
              Approve plan
            </span>
          </div>
        </div>
      </div>
      <figcaption className="mt-3 text-center text-[13px] text-faint">
        Sample data. A picture of the plan screen, not a real run.
      </figcaption>
    </figure>
  );
}
