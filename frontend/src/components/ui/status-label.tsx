import { Ban, Check, Clock, LoaderCircle, Minus, TriangleAlert, X } from "lucide-react";
import type { ReactNode } from "react";

export type StatusTone = "success" | "danger" | "warning" | "waiting" | "running" | "neutral" | "off";

const TONES = {
  success: { icon: Check, className: "text-success" },
  danger: { icon: X, className: "text-danger" },
  warning: { icon: TriangleAlert, className: "text-warning" },
  waiting: { icon: Clock, className: "text-muted" },
  running: { icon: LoaderCircle, className: "text-blue" },
  neutral: { icon: Minus, className: "text-muted" },
  off: { icon: Ban, className: "text-muted" },
};

/** A status is always a word. The icon and color only support it. */
export function StatusLabel({ tone, children }: { tone: StatusTone; children: ReactNode }) {
  const { icon: Icon, className } = TONES[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 text-detail font-medium ${className}`}>
      <Icon
        className={`size-4 shrink-0 ${tone === "running" ? "animate-spin" : ""}`}
        aria-hidden="true"
      />
      {children}
    </span>
  );
}
