import Link from "next/link";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui";

const LINKS = [
  { label: "How it works", href: "/#how-it-works" },
  { label: "Case study", href: "/case-study" },
];

export function Nav() {
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Logo />
        <div className="flex items-center gap-6">
          <nav aria-label="Main" className="hidden md:block">
            <ul className="flex gap-6">
              {LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-ink hover:text-blue">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <Button href="/login" variant="outline">
            Sign in
          </Button>
        </div>
      </div>
    </header>
  );
}
