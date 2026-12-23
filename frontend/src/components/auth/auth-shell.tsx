import type { ReactNode } from "react";
import Link from "next/link";
import { Card } from "@/components/ui";
import { Logo } from "@/components/logo";

const STEPS = [
  { title: "Choose a task", text: "Pick what you want done, like sending an email." },
  { title: "Check the plan", text: "See exactly what will happen before anything runs." },
  { title: "Approve it", text: "Nothing runs until you say so." },
];

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-canvas">
      <div className="hidden w-[46%] max-w-xl shrink-0 flex-col justify-between bg-primary lg:flex">
        <div className="p-10">
          <Logo href="/" inverted />
        </div>
        <div className="px-10">
          <p className="max-w-sm text-2xl leading-snug font-semibold tracking-tight text-white">
            Get repetitive work done without learning automation.
          </p>
          <ol className="mt-8 max-w-sm space-y-5">
            {STEPS.map((step, i) => (
              <li key={step.title} className="flex gap-4">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-white/30 text-[13px] font-medium text-white">
                  {i + 1}
                </span>
                <span>
                  <span className="block text-[15px] font-medium text-white">{step.title}</span>
                  <span className="mt-0.5 block text-[13.5px] leading-relaxed text-white/70">
                    {step.text}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </div>
        <p className="p-10 text-[13px] text-white/70">
          A portfolio project by{" "}
          <a
            href="https://portfolio-zeta-nine-4lg1fq4hy0.vercel.app/"
            className="underline underline-offset-2 hover:text-white"
          >
            Mekolle Ashley
          </a>
          .
        </p>
      </div>

      <main id="main" className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex justify-center lg:hidden">
            <Logo />
          </div>
          <Card className="p-7">
            <h1 className="text-[19px] font-semibold tracking-tight text-ink">{title}</h1>
            <p className="mt-1.5 text-[13.5px] text-muted">{subtitle}</p>
            <div className="mt-6">{children}</div>
          </Card>
          <p className="mt-6 text-center text-[13px] text-muted">{footer}</p>
          <p className="mt-3 text-center text-[13px] text-muted">
            Just looking?{" "}
            <Link href="/demo" className="font-medium text-primary hover:text-primary-hover">
              Try the demo
            </Link>{" "}
            without an account.
          </p>
        </div>
      </main>
    </div>
  );
}
