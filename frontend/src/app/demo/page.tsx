import type { Metadata } from "next";
import Link from "next/link";
import { DemoWorkspace } from "@/components/demo/demo-workspace";
import { ACTIONS, type ActionType } from "@/components/app/workspace/action-registry";
import { Logo } from "@/components/logo";
import { Badge, Button } from "@/components/ui";

export const metadata: Metadata = {
  title: "Demo",
  description:
    "Walk through Dispatch with sample data: fill in a task, check the plan, approve it and see the result. Nothing is sent.",
};

export default async function DemoPage({
  searchParams,
}: {
  searchParams: Promise<{ action?: string }>;
}) {
  const { action } = await searchParams;
  const initialAction = ACTIONS.some((a) => a.type === action)
    ? (action as ActionType)
    : null;

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Logo />
          <div className="flex items-center gap-2">
            <Badge tone="accent" className="hidden sm:inline-flex">
              Demo with sample data
            </Badge>
            <Link
              href="/case-study"
              className="hidden px-2 text-[13px] font-medium text-muted hover:text-ink sm:inline"
            >
              Case study
            </Link>
            <Button href="/signup" variant="secondary" size="sm">
              Create account
            </Button>
          </div>
        </div>
      </header>
      <p className="border-b border-line px-4 py-2.5 text-center text-[13px] text-muted">
        This is a demo with sample data. Nothing is sent and nothing is saved.
      </p>
      <main id="main" className="flex min-h-0 flex-1 flex-col">
        <DemoWorkspace initialAction={initialAction} />
      </main>
    </div>
  );
}
