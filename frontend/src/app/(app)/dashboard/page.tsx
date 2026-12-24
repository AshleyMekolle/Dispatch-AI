import type { Metadata } from "next";
import Link from "next/link";
import { Figures } from "@/components/app/figures";
import { LoadError } from "@/components/app/load-error";
import { RunList } from "@/components/app/run-list";
import { LocalTime } from "@/components/local-time";
import { Button, PageHeader, Panel, StatusLabel } from "@/components/ui";
import { getConnectionsServer, getExecutionsServer, getWorkflowsServer } from "@/lib/server-api";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Dashboard" };

const linkClass = "text-blue underline underline-offset-4 hover:text-blue-strong";

export default async function DashboardPage() {
  const [session, workflows, executions, connections] = await Promise.all([
    getSession(),
    getWorkflowsServer(),
    getExecutionsServer(),
    getConnectionsServer(),
  ]);

  const firstName = session?.fullName.split(" ")[0];
  const gmail = connections?.find((c) => c.provider === "GMAIL");
  const header = (
    <PageHeader
      title={firstName ? `Hello, ${firstName}` : "Hello"}
      subtitle="What has happened in your workspace."
      action={<Button href="/automations">Set up a task</Button>}
    />
  );

  if (!workflows || !executions) {
    return (
      <>
        {header}
        <LoadError what="your workspace" />
      </>
    );
  }

  const finished = executions.filter((e) => e.status === "SUCCESS").length;

  return (
    <>
      {header}
      <Figures
        items={[
          { label: "Plans created", value: String(workflows.length) },
          { label: "Runs", value: String(executions.length) },
          { label: "Runs finished", value: String(finished) },
        ]}
      />

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[2fr_1fr]">
        <Panel
          title="Recent runs"
          aside={
            executions.length > 0 && (
              <Link href="/history" className={linkClass}>
                See all
              </Link>
            )
          }
        >
          {executions.length === 0 ? (
            <p className="text-muted">
              No runs yet. A run appears here each time you send an approved plan.
            </p>
          ) : (
            <div className="-mx-5 -my-4">
              <RunList executions={executions.slice(0, 6)} />
            </div>
          )}
        </Panel>

        <div className="grid gap-6">
          <Panel
            title="Gmail"
            aside={
              <Link href="/integrations" className={linkClass}>
                Manage
              </Link>
            }
          >
            {!connections ? (
              <p className="text-muted">We could not check your connection.</p>
            ) : gmail ? (
              <>
                <StatusLabel tone="success">Connected</StatusLabel>
                <p className="mt-1 text-detail break-words text-muted">
                  {gmail.external_account_email}
                </p>
              </>
            ) : (
              <>
                <StatusLabel tone="warning">Not connected</StatusLabel>
                <p className="mt-1 text-detail text-muted">Connect Gmail before you send.</p>
              </>
            )}
          </Panel>

          <Panel title="Recent plans">
            {workflows.length === 0 ? (
              <p className="text-muted">No plans yet.</p>
            ) : (
              <ul className="space-y-3">
                {workflows.slice(0, 4).map((w) => (
                  <li key={w.id}>
                    <p className="break-words text-ink">{w.title}</p>
                    <p className="text-detail text-muted">
                      {w.status === "APPROVED" ? "Approved" : "Not approved"},{" "}
                      <LocalTime iso={w.created_at} />
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
