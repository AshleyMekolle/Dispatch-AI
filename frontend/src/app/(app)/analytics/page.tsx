import type { Metadata } from "next";
import { Figures } from "@/components/app/figures";
import { LoadError } from "@/components/app/load-error";
import { ACTIONS } from "@/components/app/workspace/action-registry";
import { Button, EmptyState, PageHeader, Panel } from "@/components/ui";
import { parseApiDate } from "@/lib/format";
import { getExecutionsServer, getWorkflowsServer } from "@/lib/server-api";

export const metadata: Metadata = { title: "Analytics" };

const DAYS = 14;

function dayLabel(date: Date): string {
  return date.toLocaleDateString("en-GB", { month: "short", day: "numeric" });
}

export default async function AnalyticsPage() {
  const [workflows, executions] = await Promise.all([getWorkflowsServer(), getExecutionsServer()]);
  const header = <PageHeader title="Analytics" subtitle="How often tasks run in your workspace." />;

  if (!workflows || !executions) {
    return (
      <>
        {header}
        <LoadError what="your analytics" />
      </>
    );
  }
  if (executions.length === 0) {
    return (
      <>
        {header}
        <EmptyState
          title="Nothing to show yet"
          action={<Button href="/automations">Set up a task</Button>}
        >
          Numbers appear here after your first run.
        </EmptyState>
      </>
    );
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Array.from({ length: DAYS }, (_, i) => {
    const date = new Date(today);
    date.setDate(date.getDate() - (DAYS - 1 - i));
    return { date, count: 0 };
  });
  for (const e of executions) {
    if (!e.started_at) continue;
    const started = parseApiDate(e.started_at);
    started.setHours(0, 0, 0, 0);
    const day = days.find((d) => d.date.getTime() === started.getTime());
    if (day) day.count += 1;
  }
  const busiest = Math.max(1, ...days.map((d) => d.count));

  // Simulated tasks are listed only when old runs of them exist.
  const byTask = ACTIONS.map((action) => ({
    action,
    count: executions.filter((e) => e.action_type === action.type).length,
  })).filter(({ action, count }) => action.live || count > 0);

  return (
    <>
      {header}
      <Figures
        items={[
          { label: "Plans created", value: String(workflows.length) },
          { label: "Runs", value: String(executions.length) },
          {
            label: "Runs finished",
            value: String(executions.filter((e) => e.status === "SUCCESS").length),
          },
        ]}
      />

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <Panel
          title="Runs per day"
          aside={<p className="text-detail text-muted">Last {DAYS} days</p>}
        >
          <ol className="flex h-44 items-end gap-1 border-b border-field">
            {days.map((d) => (
              <li
                key={d.date.toISOString()}
                className="flex h-full min-w-0 flex-1 flex-col justify-end text-center text-detail text-ink"
              >
                <span className="sr-only">
                  {dayLabel(d.date)}: {d.count}
                </span>
                {d.count > 0 && (
                  <>
                    <span aria-hidden="true">{d.count}</span>
                    <span
                      aria-hidden="true"
                      className="block bg-blue"
                      style={{ height: `${(d.count / busiest) * 80}%` }}
                    />
                  </>
                )}
              </li>
            ))}
          </ol>
          <div aria-hidden="true" className="mt-2 flex justify-between text-detail text-muted">
            <span>{dayLabel(days[0].date)}</span>
            <span>Today</span>
          </div>
        </Panel>

        <Panel title="Runs by task">
          <ul className="space-y-4">
            {byTask.map(({ action, count }) => (
              <li key={action.type}>
                <p className="flex justify-between gap-4 text-ink">
                  <span>
                    {action.label}
                    {!action.live && " (simulated)"}
                  </span>
                  <span className="font-medium">{count}</span>
                </p>
                <div aria-hidden="true" className="mt-1 h-2 bg-line">
                  <div
                    className="h-full bg-blue"
                    style={{ width: `${(count / executions.length) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
