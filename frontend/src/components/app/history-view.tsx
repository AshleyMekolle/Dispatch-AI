"use client";

import { useMemo, useState } from "react";
import { RunList } from "@/components/app/run-list";
import { Button, EmptyState, Field } from "@/components/ui";
import type { ExecutionStatus, ExecutionSummary } from "@/lib/api";

const FILTERS: { label: string; status: ExecutionStatus | null }[] = [
  { label: "All", status: null },
  { label: "Finished", status: "SUCCESS" },
  { label: "Failed", status: "FAILED" },
  { label: "Running", status: "RUNNING" },
];

export function HistoryView({ executions }: { executions: ExecutionSummary[] }) {
  const [status, setStatus] = useState<ExecutionStatus | null>(null);
  const [query, setQuery] = useState("");

  const filtered = useMemo(
    () =>
      executions.filter(
        (e) =>
          (!status || e.status === status) &&
          e.workflow_title.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    [executions, status, query],
  );

  if (executions.length === 0) {
    return (
      <EmptyState
        title="No runs yet"
        action={<Button href="/automations">Set up a task</Button>}
      >
        A run appears here each time you send an approved plan.
      </EmptyState>
    );
  }

  return (
    <>
      <div className="mb-5 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.label}
              type="button"
              aria-pressed={status === f.status}
              onClick={() => setStatus(f.status)}
              className={`min-h-11 rounded-base border bg-surface px-3 ${
                status === f.status
                  ? "border-2 border-blue font-medium text-blue"
                  : "border-field text-ink hover:border-ink"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="md:w-72">
          <Field
            label="Search by task"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      <p role="status" className="mb-2 text-detail text-muted">
        {filtered.length === 1 ? "1 run" : `${filtered.length} runs`}
        {executions.length >= 500 && ". Only the latest 500 runs are listed"}
      </p>
      {filtered.length === 0 ? (
        <EmptyState
          title="No runs match"
          action={
            <Button
              variant="outline"
              onClick={() => {
                setStatus(null);
                setQuery("");
              }}
            >
              Show all runs
            </Button>
          }
        />
      ) : (
        <div className="rounded-base border border-line bg-surface">
          <RunList executions={filtered} />
        </div>
      )}
    </>
  );
}
