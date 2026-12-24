import type { Metadata } from "next";
import { Suspense } from "react";
import { Workspace } from "@/components/app/workspace";

export const metadata: Metadata = { title: "New task" };

export default function AutomationsPage() {
  return (
    <Suspense fallback={null}>
      <Workspace />
    </Suspense>
  );
}
