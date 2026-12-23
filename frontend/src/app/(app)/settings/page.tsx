import { ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { Card } from "@/components/ui";
import { getSession } from "@/lib/session";

const ROLE_LABELS = { OWNER: "Owner", ADMIN: "Admin", MEMBER: "Member" } as const;

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 py-3.5 sm:flex-row sm:items-baseline sm:gap-6">
      <dt className="w-40 shrink-0 text-[13px] font-medium text-muted">{label}</dt>
      <dd className="min-w-0 break-words text-[14px] text-ink">{value}</dd>
    </div>
  );
}

export default async function SettingsPage() {
  const session = await getSession();

  return (
    <div className="mx-auto max-w-3xl px-6 py-8 sm:px-8">
      <PageHeader title="Settings" subtitle="Your account and workspace." />

      <div className="space-y-5">
        <Card className="p-6">
          <h2 className="text-[15px] font-semibold tracking-tight text-ink">Your account</h2>
          <dl className="mt-2 divide-y divide-line/70">
            <Row label="Name" value={session?.fullName ?? "Unknown"} />
            <Row label="Email" value={session?.email ?? "Unknown"} />
            <Row label="Role" value={session ? ROLE_LABELS[session.role] : "Unknown"} />
          </dl>
        </Card>

        <Card className="p-6">
          <h2 className="text-[15px] font-semibold tracking-tight text-ink">Workspace</h2>
          <dl className="mt-2 divide-y divide-line/70">
            <Row label="Workspace name" value={session?.organizationName ?? "Unknown"} />
          </dl>
        </Card>

        <Card className="flex items-start gap-3.5 p-6">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight text-ink">
              Approval is always required
            </h2>
            <p className="mt-1 text-[13.5px] leading-relaxed text-muted">
              An automation never runs until someone approves its plan. This is enforced by the
              server and cannot be turned off.
            </p>
          </div>
        </Card>

        <p className="text-[13px] leading-relaxed text-faint">
          Editing your profile and notification settings is not built yet.
        </p>
      </div>
    </div>
  );
}
