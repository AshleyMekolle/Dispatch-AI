import { CircleCheck, CircleX, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

const TONES = {
  success: { icon: CircleCheck, border: "border-success", text: "text-success" },
  warning: { icon: TriangleAlert, border: "border-warning", text: "text-warning" },
  danger: { icon: CircleX, border: "border-danger", text: "text-danger" },
};

/** A message about something that happened or needs attention. */
export function Notice({
  tone,
  title,
  children,
  live = true,
}: {
  tone: keyof typeof TONES;
  title: string;
  children?: ReactNode;
  /** Announce to screen readers when it appears. Turn off for static content. */
  live?: boolean;
}) {
  const { icon: Icon, border, text } = TONES[tone];
  return (
    <div
      role={live ? (tone === "danger" ? "alert" : "status") : undefined}
      className={`flex items-start gap-3 rounded-base border bg-surface px-4 py-3 ${border}`}
    >
      <Icon className={`mt-0.5 size-5 shrink-0 ${text}`} aria-hidden="true" />
      <div className="min-w-0 break-words">
        <p className={`font-medium ${text}`}>{title}</p>
        {children && <div className="mt-0.5 text-detail text-ink">{children}</div>}
      </div>
    </div>
  );
}
