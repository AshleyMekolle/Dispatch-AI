import type { ReactNode } from "react";
import { PublicPage } from "@/components/landing/public-page";
import { PageHeader } from "@/components/ui";

export function LegalLayout({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: ReactNode;
}) {
  return (
    <PublicPage>
      <article className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-16">
        <PageHeader title={title} subtitle={`Last updated ${updated}`} />
        <div className="space-y-4 break-words text-ink [&_a]:text-blue [&_a]:underline [&_a]:underline-offset-4 [&_a:hover]:text-blue-strong [&_h2]:mt-10 [&_h2]:font-display [&_h2]:text-section [&_h2]:font-bold [&_strong]:font-medium [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">
          {children}
        </div>
      </article>
    </PublicPage>
  );
}
