"use client";

import { Button, PageHeader } from "@/components/ui";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <PageHeader
        title="This page could not load"
        subtitle="Dispatch could not reach its server. Wait a moment, then try again."
      />
      <div className="flex flex-wrap gap-3">
        <Button onClick={reset}>Try again</Button>
        <Button href="/" variant="outline">
          Go to the home page
        </Button>
      </div>
    </main>
  );
}
