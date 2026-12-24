import type { Metadata } from "next";
import { DemoWorkspace } from "@/components/demo/demo-workspace";
import { isPickable } from "@/components/app/workspace/action-registry";
import { Logo } from "@/components/logo";
import { SkipLink } from "@/components/skip-link";
import { Button } from "@/components/ui";

export const metadata: Metadata = {
  title: "Demo",
  description:
    "Review a sample bulk email plan, approve it, and see the results per person. Sample data. Nothing is sent.",
};

export default async function DemoPage({
  searchParams,
}: {
  searchParams: Promise<{ action?: string }>;
}) {
  const { action } = await searchParams;

  return (
    <div className="min-h-screen">
      <SkipLink />
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Logo />
          <Button href="/signup" variant="outline">
            Create account
          </Button>
        </div>
      </header>
      <p className="sticky top-0 z-30 border-b border-field bg-surface px-4 py-2 text-center font-medium text-ink">
        Sample data. Nothing is sent.
      </p>
      <main id="main" className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <DemoWorkspace initialAction={isPickable(action) ? action : "send_bulk_email"} />
      </main>
    </div>
  );
}
