import type { Metadata } from "next";
import { ActionPicker } from "@/components/app/workspace/action-picker";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Templates" };

export default function TemplatesPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Templates" subtitle="Ready-made tasks. Choose one to fill in the details." />
      <ActionPicker hrefFor={(type) => `/automations?action=${type}`} />
    </div>
  );
}
