import { ACTIONS } from "@/components/app/workspace/action-registry";
import { LocalTime } from "@/components/local-time";
import { StatusLabel } from "@/components/ui";
import type { ExecutionSummary } from "@/lib/api";
import { formatDuration, RUN_STATUS } from "@/lib/format";

/** Runs as rows that stack on small screens. */
export function RunList({ executions }: { executions: ExecutionSummary[] }) {
  return (
    <ul className="divide-y divide-line">
      {executions.map((e) => {
        const status = RUN_STATUS[e.status];
        const simulated = ACTIONS.some((a) => a.type === e.action_type && !a.live);
        return (
          <li
            key={e.id}
            className="grid gap-x-6 gap-y-1 px-5 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
          >
            <div className="min-w-0">
              <p className="font-medium break-words text-ink">{e.workflow_title}</p>
              <p className="text-detail text-muted">
                <LocalTime iso={e.started_at} />
                {e.completed_at && `, took ${formatDuration(e.started_at, e.completed_at)}`}
              </p>
              {simulated && (
                <p className="text-detail text-muted">
                  Simulated. Nothing was changed in the other app.
                </p>
              )}
            </div>
            <StatusLabel tone={status.tone}>{status.label}</StatusLabel>
          </li>
        );
      })}
    </ul>
  );
}
