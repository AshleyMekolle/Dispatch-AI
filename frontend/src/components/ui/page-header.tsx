import type { ReactNode, Ref } from "react";

export function PageHeader({
  title,
  subtitle,
  action,
  headingRef,
}: {
  title: string;
  subtitle?: ReactNode;
  action?: ReactNode;
  /** Lets multi-step screens move focus to the new heading. */
  headingRef?: Ref<HTMLHeadingElement>;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1
          ref={headingRef}
          tabIndex={headingRef ? -1 : undefined}
          className="font-display text-title font-bold break-words text-ink"
        >
          {title}
        </h1>
        {subtitle && <div className="mt-1 max-w-2xl text-body text-muted">{subtitle}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
