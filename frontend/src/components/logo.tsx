import Link from "next/link";

/** A small docket: header line, row, tear line. */
export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center gap-2 text-ink">
      <svg viewBox="0 0 28 28" className="size-7 shrink-0" aria-hidden="true">
        <rect width="28" height="28" rx="6" className="fill-yellow" />
        <g className="stroke-ink" strokeWidth="2.5" fill="none">
          <path d="M7 8.5h14M7 13.5h9" />
          <path d="M7 20h14" strokeDasharray="3.5 1.75" />
        </g>
      </svg>
      <span className="font-display text-section font-bold">Dispatch</span>
    </Link>
  );
}
