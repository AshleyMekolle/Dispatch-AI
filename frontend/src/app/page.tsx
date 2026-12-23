import { Fragment } from "react";
import Link from "next/link";
import {
  ArrowRight,
  FileSpreadsheet,
  History,
  ListChecks,
  Lock,
  Mail,
  MessageSquareText,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { Nav } from "@/components/landing/nav";
import { Footer } from "@/components/landing/footer";
import { HeroDemo } from "@/components/landing/hero-demo";
import { SampleRun } from "@/components/landing/sample-run";
import { Badge, Button } from "@/components/ui";
import { AppIcon } from "@/components/app-icon";
import { ACTIONS } from "@/components/app/workspace/action-registry";
import { INTEGRATIONS } from "@/lib/data";
import { SITE } from "@/lib/site";

const STATUS = [
  {
    title: "Works today",
    tone: "success" as const,
    text: "Sign-in and workspaces, approval before every run, real Gmail sending (one email or a whole spreadsheet), and a record of every run.",
  },
  {
    title: "Simulated",
    tone: "pending" as const,
    text: "Google Calendar and Notion. You can create and approve these tasks, but nothing changes in those apps.",
  },
  {
    title: "Not built yet",
    tone: "neutral" as const,
    text: "Typing a request in your own words, other apps, background jobs, and retries.",
  },
];

const STEPS = [
  {
    n: "01",
    icon: MessageSquareText,
    title: "Choose",
    text: "Pick a task, like emailing a list of customers, and fill in a short form.",
  },
  {
    n: "02",
    icon: ListChecks,
    title: "Check",
    text: "Dispatch shows the plan in plain words: who it goes to, what it says, and which app it uses.",
  },
  {
    n: "03",
    icon: Zap,
    title: "Approve and run",
    text: "Nothing runs until you approve. Then you see a result for every step, including what failed and why.",
  },
];

const FEATURES = [
  {
    icon: ShieldCheck,
    title: "Approval before every run",
    text: "The server refuses to run anything that has not been approved. It is not just a button in the interface.",
  },
  {
    icon: Lock,
    title: "Plans that cannot change",
    text: "Once approved, a plan is frozen. What you approved is exactly what runs.",
  },
  {
    icon: Mail,
    title: "Real Gmail sending",
    text: "Connect your Google account and send from your own address. Your login stays with Google.",
  },
  {
    icon: FileSpreadsheet,
    title: "Spreadsheet in, personal emails out",
    text: "Upload a CSV or Excel file. Names and other columns are filled into each message.",
  },
  {
    icon: ListChecks,
    title: "A result for every person",
    text: "See who got the email and why any failed. One bad row does not stop the rest.",
  },
  {
    icon: History,
    title: "A record of every run",
    text: "The History page lists each run with its status and time.",
  },
];

const planned = INTEGRATIONS.filter((i) => i.status === "planned");
const gmail = INTEGRATIONS.find((i) => i.app === "Gmail")!;

export default function Home() {
  return (
    <div className="min-h-screen">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to content
      </a>
      <Nav />

      <main id="main">
        {/* Hero */}
        <section className="pt-32 pb-20 sm:pt-36">
          <div className="mx-auto max-w-6xl px-6 text-center">
            <a
              href={SITE.author.portfolio}
              target="_blank"
              rel="noopener noreferrer"
              className="mb-7 inline-flex items-center gap-1 rounded-full border border-line bg-surface px-3.5 py-1.5 text-[13px] font-medium text-muted transition-colors hover:text-ink"
            >
              Designed and built by <span className="text-ink">{SITE.author.name}</span>
            </a>
            <h1 className="mx-auto max-w-3xl text-[38px] leading-[1.08] font-semibold tracking-[-0.03em] text-ink sm:text-[48px] md:text-[60px]">
              {SITE.headline}
            </h1>
            <p className="mx-auto mt-6 max-w-xl text-[17px] leading-relaxed text-muted">
              Dispatch helps small business owners get routine work done without learning
              automation. Today you choose a task and fill in a short form, then check the plan
              and approve it.
            </p>
            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button href="/demo" size="lg">
                Try the demo
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
              <Button href="/case-study" variant="secondary" size="lg">
                Read the case study
              </Button>
            </div>
            <p className="mt-4 text-[13px] text-muted">
              The demo needs no account and sends nothing.
            </p>

            <div className="mx-auto mt-14 grid max-w-4xl gap-4 text-left md:grid-cols-3">
              {STATUS.map((s) => (
                <div key={s.title} className="rounded-2xl border border-line bg-surface p-5">
                  <Badge tone={s.tone}>{s.title}</Badge>
                  <p className="mt-3 text-[13.5px] leading-relaxed text-muted">{s.text}</p>
                </div>
              ))}
            </div>

            <div className="mt-14">
              <HeroDemo />
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="product" className="scroll-mt-20 py-20">
          <div className="mx-auto max-w-6xl px-6">
            <div className="mx-auto mb-14 max-w-2xl text-center">
              <p className="mb-3 text-[13px] font-semibold tracking-[0.12em] text-primary uppercase">
                How it works
              </p>
              <h2 className="text-3xl font-semibold tracking-[-0.02em] text-ink md:text-[38px] md:leading-tight">
                Three steps, and you stay in control
              </h2>
            </div>
            <div className="flex flex-col gap-5 md:flex-row md:items-stretch md:gap-4">
              {STEPS.map((s, i) => (
                <Fragment key={s.n}>
                  <div className="flex-1 rounded-2xl border border-line bg-surface p-7">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex size-10 items-center justify-center rounded-xl bg-primary/[0.07] text-primary">
                        <s.icon className="size-[18px]" strokeWidth={1.8} aria-hidden="true" />
                      </span>
                      <span className="text-[13px] font-semibold tracking-wide text-muted">
                        {s.n}
                      </span>
                    </div>
                    <h3 className="mt-4 text-lg font-semibold tracking-tight text-ink">
                      {s.title}
                    </h3>
                    <p className="mt-2 text-[14.5px] leading-relaxed text-muted">{s.text}</p>
                  </div>
                  {i < STEPS.length - 1 && (
                    <div
                      aria-hidden="true"
                      className="hidden shrink-0 items-center justify-center text-line md:flex"
                    >
                      <ArrowRight className="size-5" />
                    </div>
                  )}
                </Fragment>
              ))}
            </div>
          </div>
        </section>

        {/* Result sample */}
        <section className="border-y border-line bg-surface py-20">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 lg:grid-cols-2">
            <div>
              <p className="mb-3 text-[13px] font-semibold tracking-[0.12em] text-primary uppercase">
                Clear results
              </p>
              <h2 className="text-3xl font-semibold tracking-[-0.02em] text-ink md:text-[36px] md:leading-tight">
                Every run tells you what happened
              </h2>
              <p className="mt-4 text-[15.5px] leading-relaxed text-muted">
                After you approve a plan, Dispatch shows a result for each step. For an email
                to a list, that means one line per person, so you know who was reached and why
                anyone was not.
              </p>
            </div>
            <SampleRun />
          </div>
        </section>

        {/* Features */}
        <section className="py-20">
          <div className="mx-auto max-w-6xl px-6">
            <div className="mx-auto mb-14 max-w-2xl text-center">
              <p className="mb-3 text-[13px] font-semibold tracking-[0.12em] text-primary uppercase">
                What works today
              </p>
              <h2 className="text-3xl font-semibold tracking-[-0.02em] text-ink md:text-[38px] md:leading-tight">
                Built around trust
              </h2>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f) => (
                <div key={f.title} className="rounded-2xl border border-line bg-surface p-6">
                  <span className="inline-flex size-9 items-center justify-center rounded-lg bg-primary/[0.07] text-primary">
                    <f.icon className="size-[18px]" strokeWidth={1.8} aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 text-[15px] font-semibold tracking-tight text-ink">
                    {f.title}
                  </h3>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{f.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Integrations */}
        <section id="integrations" className="scroll-mt-20 border-y border-line bg-surface py-20">
          <div className="mx-auto max-w-6xl px-6">
            <div className="mx-auto mb-12 max-w-2xl text-center">
              <p className="mb-3 text-[13px] font-semibold tracking-[0.12em] text-primary uppercase">
                Integrations
              </p>
              <h2 className="text-3xl font-semibold tracking-[-0.02em] text-ink md:text-[38px] md:leading-tight">
                One app works today
              </h2>
            </div>

            <h3 className="mb-3 text-[13px] font-semibold tracking-wide text-muted uppercase">
              Available
            </h3>
            <div className="flex items-start gap-4 rounded-2xl border border-line bg-canvas/50 p-5">
              <AppIcon app={gmail.app} size="lg" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <p className="text-[15px] font-semibold text-ink">{gmail.app}</p>
                  <Badge tone="success">Available</Badge>
                </div>
                <p className="mt-1 text-[13.5px] leading-relaxed text-muted">
                  {gmail.description} Connect your own Google account to send.
                </p>
              </div>
            </div>
            <p className="mt-3 text-[13px] leading-relaxed text-muted">
              Google Calendar and Notion tasks exist and can be run, but the run step is
              simulated. They do not change anything in those apps.
            </p>

            <h3 className="mt-10 mb-3 text-[13px] font-semibold tracking-wide text-muted uppercase">
              Planned, not built yet
            </h3>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {planned.map((a) => (
                <li
                  key={a.app}
                  className="flex items-center gap-3 rounded-xl border border-dashed border-line px-4 py-3"
                >
                  <AppIcon app={a.app} size="sm" />
                  <span className="truncate text-sm font-medium text-muted">{a.app}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* What you can do */}
        <section className="py-20">
          <div className="mx-auto max-w-6xl px-6">
            <div className="mb-12 max-w-xl">
              <p className="mb-3 text-[13px] font-semibold tracking-[0.12em] text-primary uppercase">
                Tasks
              </p>
              <h2 className="text-3xl font-semibold tracking-[-0.02em] text-ink md:text-[38px] md:leading-tight">
                What you can do today
              </h2>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {ACTIONS.map((action) => (
                <div
                  key={action.type}
                  className="flex flex-col rounded-2xl border border-line bg-surface p-6"
                >
                  <div className="mb-4 flex items-start justify-between gap-3">
                    <AppIcon app={action.app} size="lg" />
                    <Badge tone={action.live ? "success" : "pending"}>
                      {action.live ? "Runs for real" : "Simulated"}
                    </Badge>
                  </div>
                  <h3 className="text-[15px] font-semibold tracking-tight text-ink">
                    {action.label}
                  </h3>
                  <p className="mt-1.5 flex-1 text-[13.5px] leading-relaxed text-muted">
                    {action.description}
                  </p>
                  <Link
                    href={`/demo?action=${action.type}`}
                    className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-medium text-primary hover:text-primary-hover"
                  >
                    Try it in the demo
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Case study preview */}
        <section className="border-y border-line bg-surface py-20">
          <div className="mx-auto max-w-6xl px-6">
            <div className="grid gap-10 lg:grid-cols-5 lg:items-center">
              <div className="lg:col-span-3">
                <p className="mb-3 text-[13px] font-semibold tracking-[0.12em] text-primary uppercase">
                  Case study
                </p>
                <h2 className="text-3xl font-semibold tracking-[-0.02em] text-ink md:text-[38px] md:leading-tight">
                  How and why I built Dispatch
                </h2>
                <p className="mt-4 max-w-xl text-[15.5px] leading-relaxed text-muted">
                  I built Dispatch for small business owners who are not tech savvy and are
                  overwhelmed by simple daily tasks. The case study covers the problem, how the
                  system fits together, one key design decision, and an honest list of what
                  works and what does not.
                </p>
                <div className="mt-7">
                  <Button href="/case-study">
                    Read the case study
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
              <dl className="grid gap-4 text-[14px] lg:col-span-2">
                {[
                  ["Stack", "Next.js, React, TypeScript, FastAPI, PostgreSQL"],
                  ["Key decision", "Approved plans are frozen, and the server enforces approval"],
                  ["Role", "Sole developer, from design to tests and CI"],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl border border-line bg-canvas/50 px-5 py-4">
                    <dt className="text-[12px] font-semibold tracking-wide text-muted uppercase">
                      {label}
                    </dt>
                    <dd className="mt-1 text-ink">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>

        {/* Closing */}
        <section className="px-6 py-20">
          <div className="mx-auto max-w-6xl rounded-3xl bg-primary px-8 py-14 text-center md:py-16">
            <h2 className="mx-auto max-w-2xl text-3xl font-semibold tracking-[-0.02em] text-white md:text-[38px] md:leading-tight">
              See it for yourself
            </h2>
            <p className="mx-auto mt-4 max-w-md text-[15.5px] text-white/75">
              The demo walks through the whole flow with sample data. Nothing is sent.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href="/demo"
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-white px-5 text-[15px] font-medium text-primary transition-colors hover:bg-white/90"
              >
                Try the demo
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link
                href="/case-study"
                className="inline-flex h-11 items-center rounded-lg border border-white/30 px-5 text-[15px] font-medium text-white transition-colors hover:bg-white/10"
              >
                Read the case study
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
