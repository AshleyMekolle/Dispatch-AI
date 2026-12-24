import type { ReactNode } from "react";

/**
 * The paper dispatch docket: yellow header, plain rows, a dashed tear line,
 * then the stub that holds the approval. Used by the landing page, the demo
 * and the signed-in app.
 */
export function Docket({
  title,
  detail,
  status,
  children,
  stub,
  headingLevel: Heading = "h2",
}: {
  title: string;
  detail?: ReactNode;
  /** Plain words, always ink on yellow. */
  status?: string;
  children: ReactNode;
  stub?: ReactNode;
  headingLevel?: "h2" | "h3";
}) {
  return (
    <section
      aria-label={title}
      className="min-w-0 overflow-hidden rounded-base border border-field bg-surface"
    >
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1 bg-yellow px-5 py-4 text-ink">
        <div className="min-w-0">
          <Heading className="font-display text-section font-bold">{title}</Heading>
          {detail && <div className="text-detail">{detail}</div>}
        </div>
        {status && <p className="text-detail font-medium">{status}</p>}
      </header>
      <div className="divide-y divide-line">{children}</div>
      {stub && <div className="border-t-2 border-dashed border-field px-5 py-5">{stub}</div>}
    </section>
  );
}

/** One labeled line on the docket. */
export function DocketRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="px-5 py-3 sm:flex sm:gap-6">
      <p className="shrink-0 text-detail text-muted sm:w-28 sm:pt-0.5">{label}</p>
      <div className="min-w-0 flex-1 break-words text-ink">{children}</div>
    </div>
  );
}

/**
 * The approval mark. Pass `approved` only once approval is confirmed. Until
 * then the space is an empty box, so the docket does not jump when it lands.
 */
export function Stamp({ approved, animate = false }: { approved: boolean; animate?: boolean }) {
  if (!approved) {
    return (
      <span className="inline-flex h-14 w-40 shrink-0 items-center justify-center rounded-base border border-dashed border-field text-detail text-muted">
        Not approved yet
      </span>
    );
  }
  return (
    <span
      className={`inline-flex h-14 w-40 shrink-0 -rotate-4 items-center justify-center rounded-base border-2 border-blue p-0.5 text-blue ${animate ? "animate-stamp" : ""}`}
    >
      <span className="flex size-full items-center justify-center rounded-base border border-blue font-display text-section font-bold">
        Approved
      </span>
    </span>
  );
}
