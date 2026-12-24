import type { ReactNode } from "react";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { SkipLink } from "@/components/skip-link";
import { PageHeader } from "@/components/ui";

const linkClass = "font-medium text-blue underline underline-offset-4 hover:text-blue-strong";

export function AuthShell({
  title,
  subtitle,
  children,
  other,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  other: { question: string; label: string; href: string };
}) {
  return (
    <div className="min-h-screen">
      <SkipLink />
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center px-4 sm:px-6">
          <Logo />
        </div>
      </header>
      <main id="main" className="mx-auto max-w-md px-4 py-10 sm:py-16">
        <PageHeader title={title} subtitle={subtitle} />
        <div className="rounded-base border border-line bg-surface p-4 sm:p-6">{children}</div>
        <p className="mt-6 text-muted">
          {other.question}{" "}
          <Link href={other.href} className={linkClass}>
            {other.label}
          </Link>
        </p>
        <p className="mt-2 text-muted">
          Only looking?{" "}
          <Link href="/demo" className={linkClass}>
            Try the demo
          </Link>{" "}
          without an account.
        </p>
      </main>
    </div>
  );
}
