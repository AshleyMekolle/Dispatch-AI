"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, Menu, X } from "lucide-react";
import { Logo } from "@/components/logo";
import { SkipLink } from "@/components/skip-link";
import type { SessionUser } from "@/lib/session";

const NAV = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "New task", href: "/automations" },
  { label: "Templates", href: "/templates" },
  { label: "History", href: "/history" },
  { label: "Integrations", href: "/integrations" },
  { label: "Analytics", href: "/analytics" },
];

const itemClass =
  "flex min-h-11 w-full items-center px-4 text-left text-body text-ink hover:bg-paper hover:text-blue";

export function AppShell({ user, children }: { user: SessionUser; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState<"nav" | "account" | null>(null);
  const headerRef = useRef<HTMLElement>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      setOpen(null);
      openerRef.current?.focus();
    }
    function onOutside(e: Event) {
      if (!headerRef.current?.contains(e.target as Node)) setOpen(null);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onOutside);
    document.addEventListener("focusin", onOutside);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onOutside);
      document.removeEventListener("focusin", onOutside);
    };
  }, [open]);

  function toggle(menu: "nav" | "account", e: React.MouseEvent<HTMLButtonElement>) {
    openerRef.current = e.currentTarget;
    setOpen((current) => (current === menu ? null : menu));
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const isCurrent = (href: string) => pathname.startsWith(href);
  const close = () => setOpen(null);

  const accountItems = (
    <>
      <div className="px-4 py-3 text-detail break-words text-muted">
        <p className="font-medium text-ink">{user.fullName}</p>
        <p>{user.email}</p>
        <p>{user.organizationName}</p>
      </div>
      <Link
        href="/settings"
        onClick={close}
        aria-current={isCurrent("/settings") ? "page" : undefined}
        className={itemClass}
      >
        Settings
      </Link>
      <button type="button" onClick={handleLogout} className={itemClass}>
        Sign out
      </button>
    </>
  );

  return (
    <div className="min-h-screen">
      <SkipLink />
      <header ref={headerRef} className="relative z-40 border-b border-line bg-surface">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-6 px-4 sm:px-6">
          <Logo href="/dashboard" />

          <nav aria-label="Main" className="hidden flex-1 self-stretch lg:block">
            <ul className="flex h-full gap-1">
              {NAV.map((item) => (
                <li key={item.href} className="flex">
                  <Link
                    href={item.href}
                    aria-current={isCurrent(item.href) ? "page" : undefined}
                    className={`-mb-px flex items-center border-b-2 px-3 text-body ${
                      isCurrent(item.href)
                        ? "border-blue font-medium text-ink"
                        : "border-transparent text-muted hover:text-ink"
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="relative hidden lg:block">
            <button
              type="button"
              onClick={(e) => toggle("account", e)}
              aria-expanded={open === "account"}
              className="flex min-h-11 max-w-48 items-center gap-1.5 rounded-base px-2 text-body text-ink hover:text-blue"
            >
              <span className="sr-only">Account: </span>
              <span className="truncate">{user.fullName}</span>
              <ChevronDown className="size-4 shrink-0" aria-hidden="true" />
            </button>
            {open === "account" && (
              <div className="absolute top-full right-0 w-64 divide-y divide-line overflow-hidden rounded-base border border-field bg-surface">
                {accountItems}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={(e) => toggle("nav", e)}
            aria-expanded={open === "nav"}
            className="flex min-h-11 items-center gap-2 rounded-base border border-field px-3 font-medium text-ink lg:hidden"
          >
            {open === "nav" ? (
              <X className="size-5" aria-hidden="true" />
            ) : (
              <Menu className="size-5" aria-hidden="true" />
            )}
            Menu
          </button>
        </div>

        {open === "nav" && (
          <nav
            aria-label="Main"
            className="absolute inset-x-0 top-full max-h-[calc(100vh-4rem)] divide-y divide-line overflow-y-auto border-y border-field bg-surface lg:hidden"
          >
            <ul className="py-1">
              {NAV.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={close}
                    aria-current={isCurrent(item.href) ? "page" : undefined}
                    className={`${itemClass} ${isCurrent(item.href) ? "font-medium underline decoration-blue decoration-2 underline-offset-4" : ""}`}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
            {accountItems}
          </nav>
        )}
      </header>
      <main id="main" className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        {children}
      </main>
    </div>
  );
}
