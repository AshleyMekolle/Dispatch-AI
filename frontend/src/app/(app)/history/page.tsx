import type { Metadata } from "next";
import { HistoryView } from "@/components/app/history-view";
import { LoadError } from "@/components/app/load-error";
import { PageHeader } from "@/components/ui";
import { getExecutionsServer } from "@/lib/server-api";

export const metadata: Metadata = { title: "History" };

export default async function HistoryPage() {
  const executions = await getExecutionsServer();

  return (
    <>
      <PageHeader
        title="History"
        subtitle="Every run in your workspace, newest first. Finished means Dispatch went through the whole plan. Results per person are shown only right after a run."
      />
      {executions ? <HistoryView executions={executions} /> : <LoadError what="your runs" />}
    </>
  );
}
