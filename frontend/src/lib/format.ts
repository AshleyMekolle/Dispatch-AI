import type { ExecutionStatus } from "@/lib/api";
import type { StatusTone } from "@/components/ui";

/** The API sends UTC times without a zone, which browsers would read as local. */
export function parseApiDate(iso: string): Date {
  return new Date(/(Z|[+-]\d{2}:?\d{2})$/i.test(iso) ? iso : `${iso}Z`);
}

export function formatDuration(startedAt: string | null, completedAt: string | null): string {
  if (!startedAt || !completedAt) return "Not known";
  const ms = parseApiDate(completedAt).getTime() - parseApiDate(startedAt).getTime();
  if (ms < 0) return "Not known";
  if (ms < 1000) return "under 1 s";
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds} s`;
  return `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
}

/**
 * A bulk run is stored as SUCCESS once it has gone through the list, even if
 * some emails failed, so it is called "Finished" and never "Sent".
 */
export const RUN_STATUS: Record<ExecutionStatus, { label: string; tone: StatusTone }> = {
  SUCCESS: { label: "Finished", tone: "success" },
  FAILED: { label: "Failed", tone: "danger" },
  RUNNING: { label: "Running", tone: "running" },
  PENDING: { label: "Waiting", tone: "waiting" },
  CANCELLED: { label: "Cancelled", tone: "off" },
};
