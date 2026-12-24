import Link from "next/link";
import type { ReactNode } from "react";
import { LoaderCircle } from "lucide-react";

type ButtonProps = {
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  type?: "button" | "submit";
  /** Use one "primary" per screen. Everything else is "outline" or "text". */
  variant?: "primary" | "outline" | "text";
  /** Shows a spinner and blocks clicks while a request is in progress. */
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
};

const base =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-base border px-4 py-2 text-center text-body font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60";

const variants = {
  primary: "border-blue bg-blue text-surface hover:border-blue-strong hover:bg-blue-strong",
  outline: "border-field bg-surface text-ink hover:border-ink",
  text: "border-transparent text-blue underline underline-offset-4 hover:text-blue-strong",
};

export function Button({
  children,
  href,
  onClick,
  type = "button",
  variant = "primary",
  loading = false,
  disabled = false,
  fullWidth = false,
}: ButtonProps) {
  const className = `${base} ${variants[variant]} ${fullWidth ? "w-full" : ""}`;
  if (href) {
    return (
      <Link href={href} className={className}>
        {children}
      </Link>
    );
  }
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={className}
    >
      {loading && <LoaderCircle className="size-4 shrink-0 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}
