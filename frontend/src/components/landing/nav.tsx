import Link from "next/link";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui";

const links = [
  { label: "How it works", href: "/#product" },
  { label: "Integrations", href: "/#integrations" },
  { label: "Case study", href: "/case-study" },
];

export function Nav() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-line bg-canvas">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-10">
          <Logo />
          <nav aria-label="Main" className="hidden items-center gap-7 md:flex">
            {links.map((l) => (
              <Link
                key={l.label}
                href={l.href}
                className="text-sm font-medium text-muted transition-colors hover:text-ink"
              >
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-2">
          <Button href="/login" variant="ghost" size="md">
            Sign in
          </Button>
          <Button href="/demo" size="md">
            Try the demo
          </Button>
        </div>
      </div>
    </header>
  );
}
