import type { Metadata } from "next";
import { PageHeader, Panel } from "@/components/ui";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Settings" };

const ROLE_LABELS = { OWNER: "Owner", ADMIN: "Admin", MEMBER: "Member" } as const;

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="py-3 first:pt-0 last:pb-0 sm:flex sm:gap-6">
      <dt className="shrink-0 text-detail text-muted sm:w-36 sm:pt-0.5">{label}</dt>
      <dd className="min-w-0 break-words text-ink">{value}</dd>
    </div>
  );
}

export default async function SettingsPage() {
  const session = await getSession();

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Settings"
        subtitle="Your account and workspace. These details cannot be edited yet."
      />
      <div className="space-y-6">
        <Panel title="Your account">
          <dl className="divide-y divide-line">
            <Row label="Name" value={session?.fullName ?? "Not known"} />
            <Row label="Email" value={session?.email ?? "Not known"} />
            <Row label="Role" value={session ? ROLE_LABELS[session.role] : "Not known"} />
          </dl>
        </Panel>
        <Panel title="Workspace">
          <dl>
            <Row label="Workspace name" value={session?.organizationName ?? "Not known"} />
          </dl>
        </Panel>
        <Panel title="Approval">
          <p className="text-ink">
            A plan never runs until someone approves it. The server enforces this, and it cannot be
            turned off.
          </p>
        </Panel>
      </div>
    </div>
  );
}
