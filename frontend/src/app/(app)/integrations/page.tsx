import type { Metadata } from "next";
import { Suspense } from "react";
import { IntegrationsView } from "@/components/app/integrations-view";
import { LoadError } from "@/components/app/load-error";
import { PageHeader } from "@/components/ui";
import { getConnectionsServer } from "@/lib/server-api";

export const metadata: Metadata = { title: "Integrations" };

export default async function IntegrationsPage() {
  const connections = await getConnectionsServer();

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Integrations" subtitle="The account Dispatch sends from." />
      {connections ? (
        <Suspense fallback={null}>
          <IntegrationsView initialConnections={connections} />
        </Suspense>
      ) : (
        <LoadError what="your connections" />
      )}
    </div>
  );
}
