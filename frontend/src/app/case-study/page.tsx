import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Nav } from "@/components/landing/nav";
import { Footer } from "@/components/landing/footer";
import { ArchitectureDiagram } from "@/components/case-study/architecture-diagram";
import { Button } from "@/components/ui";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Case study",
  description:
    "How and why Mekolle Ashley built Dispatch: the problem, the architecture, one key decision, and an honest list of what works and what does not.",
};

const external = { target: "_blank", rel: "noopener noreferrer" } as const;

const TOOLS = [
  {
    group: "Frontend",
    items: "Next.js 15, React 19, TypeScript, Tailwind CSS v4, Framer Motion",
  },
  {
    group: "Backend",
    items:
      "Python 3.13, FastAPI, SQLAlchemy 2 (async), Pydantic v2, Alembic, structlog, httpx, openpyxl",
  },
  {
    group: "Data and security",
    items: "PostgreSQL 17, JWT access tokens, bcrypt, Fernet encryption for OAuth tokens",
  },
  {
    group: "Quality",
    items: "pytest, ruff, ESLint, GitHub Actions, Docker Compose",
  },
];

const WORKS = [
  "Sign-up and sign-in with short-lived access tokens and rotating refresh tokens. Reusing a revoked refresh token revokes all of that user's tokens.",
  "Workspaces. Every list and lookup is scoped to the signed-in user's workspace.",
  "Create, review, approve and run a task, with every run stored.",
  "Gmail: connect with Google OAuth (tokens are encrypted in the database and refreshed before they expire), send one email, or send a personal email to each row of a CSV or Excel file.",
  "Spreadsheet checks before anything is sent: file type and size, a required email column, bad addresses, empty rows and duplicates are reported instead of sent to.",
  "Personalisation with {{column}} placeholders. A missing value fails only that person, and a rate-limit response from Gmail stops the batch.",
  "A result for every recipient, plus a History page, a dashboard and analytics built from stored runs.",
  "A backend test suite of 68 tests (pytest) with the Google APIs mocked, and CI that runs lint, tests and a production build.",
];

const LIMITS = [
  "Typing a request in your own words is not built. Today you choose a task and fill a form. There is no AI model in the project.",
  "Google Calendar and Notion tasks are simulated. They return a result that says so and change nothing in those apps.",
  "Each automation is a single step. Multi-step plans are not built.",
  "Runs happen inside the web request. There is no background worker, no cancel button and no retry screen. The bulk sender has retry-safe logic (it skips people already emailed when it is given a previous result), but nothing in the app triggers a retry yet.",
  "A bulk send is limited to 500 recipients per automation, although the upload check accepts larger files.",
  "There is no screen to edit a plan. To change one you start a new plan.",
  "The progress animation is staged in the browser after the run finishes. The run itself is not streamed live.",
  "Settings are read-only. There is no password reset, email verification or account deletion screen.",
  "Backend tests run on in-memory SQLite, not PostgreSQL, and CI does not run the migrations against PostgreSQL. There are no frontend tests.",
  "Gmail is tested with the Google API mocked, not against a live account in the automated tests. Unless Google has verified the app, only accounts listed as test users can connect Gmail. That is why the demo exists.",
  "Redis is provisioned in Docker Compose but nothing uses it yet.",
];

const NEXT = [
  "Add AI plan generation so people can type a request in their own words, with a strict schema for the plan. The approval step would stay the safety check, because a model would only propose a plan.",
  "Build real Calendar and Notion executors behind the same executor interface.",
  "Support multi-step plans, then add a background worker with retries and a cancel button.",
  "Run the migrations and tests on PostgreSQL in CI, and add end-to-end tests with Playwright.",
  "Add rate limiting, email verification and password reset.",
  "Replace the dashboard's list-based counts with a small statistics endpoint.",
];

function H2({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="scroll-mt-24 text-[26px] font-semibold tracking-[-0.02em] text-ink">
      {children}
    </h2>
  );
}

function List({ items }: { items: string[] }) {
  return (
    <ul className="mt-4 list-disc space-y-2.5 pl-5 text-[15.5px] leading-relaxed text-muted marker:text-faint">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

export default function CaseStudyPage() {
  return (
    <div className="min-h-screen">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to content
      </a>
      <Nav />
      <main id="main" className="px-6 pt-28 pb-20">
        <article className="mx-auto max-w-3xl">
          <p className="text-[13px] font-semibold tracking-[0.12em] text-primary uppercase">
            Case study
          </p>
          <h1 className="mt-3 text-[34px] leading-tight font-semibold tracking-[-0.03em] text-ink sm:text-[42px]">
            Dispatch: approve-before-run automation for small businesses
          </h1>
          <p className="mt-4 text-[15.5px] text-muted">
            By{" "}
            <a href={SITE.author.portfolio} {...external} className="font-medium text-ink underline underline-offset-2">
              {SITE.author.name}
            </a>
            , {SITE.author.role}, {SITE.author.location}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button href="/demo">
              Try the demo
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
            <a
              href={SITE.repo}
              {...external}
              className="inline-flex h-9.5 items-center rounded-lg border border-line bg-surface px-4 text-sm font-medium text-ink transition-colors hover:border-[#d8d4cb]"
            >
              View the source code
            </a>
          </div>

          <nav aria-label="On this page" className="mt-10 rounded-2xl border border-line bg-surface p-5">
            <p className="text-[13px] font-semibold text-ink">On this page</p>
            <ol className="mt-3 grid gap-x-6 gap-y-1.5 text-[14px] text-muted sm:grid-cols-2">
              {[
                ["summary", "Summary"],
                ["problem", "The problem"],
                ["role", "My role"],
                ["how", "How it works"],
                ["architecture", "Architecture"],
                ["tools", "Tools"],
                ["decision", "A key decision"],
                ["works", "What works today"],
                ["limits", "Known limitations"],
                ["next", "What I would improve"],
                ["results", "Results"],
              ].map(([id, label]) => (
                <li key={id}>
                  <a href={`#${id}`} className="hover:text-ink">
                    {label}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <div className="mt-14 space-y-14">
            <section aria-labelledby="summary">
              <H2 id="summary">Summary</H2>
              <p className="mt-4 text-[15.5px] leading-relaxed text-muted">
                Dispatch lets a small business owner choose a routine task, check a plan written in
                plain words, and approve it before anything runs. Sending email through Gmail is
                real. Google Calendar and Notion tasks are simulated. I built it alone. The first
                commit is from May 2026 and the most recent feature work is from August 2026.
              </p>
            </section>

            <section aria-labelledby="problem">
              <H2 id="problem">The problem</H2>
              <p className="mt-4 text-[15.5px] leading-relaxed text-muted">
                I built Dispatch for small business owners who are not tech savvy and need help
                with simple but overwhelming day-to-day tasks, such as sending the same message to
                a list of customers. These owners should not have to learn what a trigger or a
                workflow is. The design goal was that the first thing a person does is pick a task
                they already understand, and that nothing happens without their approval.
              </p>
            </section>

            <section aria-labelledby="role">
              <H2 id="role">My role</H2>
              <p className="mt-4 text-[15.5px] leading-relaxed text-muted">
                I am the only developer: product design, frontend, backend, database, tests and CI.
                The git history has a single author.
              </p>
            </section>

            <section aria-labelledby="how">
              <H2 id="how">How it works</H2>
              <ol className="mt-4 list-decimal space-y-2.5 pl-5 text-[15.5px] leading-relaxed text-muted marker:text-faint">
                <li>
                  The user picks a task and fills in a form. The API validates the details for
                  that task type (for example, that every email address is valid).
                </li>
                <li>
                  The server saves a workflow, a version of its plan, the plan&apos;s steps and a
                  hash of the plan, and records audit events.
                </li>
                <li>The user reviews the plan in plain words and approves it.</li>
                <li>
                  When the user runs it, the server refuses unless the plan is approved. It then
                  looks up an executor for each step. Gmail tasks use the Gmail executor. Tasks
                  with no executor return a simulated result.
                </li>
                <li>
                  The result of each step, and an error message if one failed, is stored and shown.
                  For a bulk email that is one result per person.
                </li>
              </ol>
            </section>

            <section aria-labelledby="architecture">
              <H2 id="architecture">Architecture</H2>
              <div className="mt-6">
                <ArchitectureDiagram />
              </div>
              <p className="mt-5 text-[15.5px] leading-relaxed text-muted">
                The backend keeps a strict layering: routers translate HTTP, services hold the
                rules, repositories are the only code that touches the database. Adding a provider
                means writing an executor that follows one interface and registering it. Nothing in
                the run loop changes.
              </p>
            </section>

            <section aria-labelledby="tools">
              <H2 id="tools">Tools</H2>
              <dl className="mt-4 divide-y divide-line/70 rounded-2xl border border-line bg-surface">
                {TOOLS.map((t) => (
                  <div key={t.group} className="flex flex-col gap-1 px-5 py-3.5 sm:flex-row sm:gap-6">
                    <dt className="w-40 shrink-0 text-[13.5px] font-medium text-ink">{t.group}</dt>
                    <dd className="text-[14px] leading-relaxed text-muted">{t.items}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section aria-labelledby="decision">
              <H2 id="decision">A key decision: approved plans are frozen</H2>
              <p className="mt-4 text-[15.5px] leading-relaxed text-muted">
                A plan is stored as a versioned snapshot, not as a field that can be edited later.
                Versions have no &quot;updated at&quot; column. Approving a version sets its status
                once, and approving it again returns a conflict error. Runs point to the version
                they used with a delete-restricted foreign key, so a version that has run can never
                be changed or removed.
              </p>
              <p className="mt-4 text-[15.5px] leading-relaxed text-muted">
                The approval rule lives in the service layer, not in the interface. This is the
                check the run endpoint makes:
              </p>
              <pre className="mt-4 overflow-x-auto rounded-xl border border-line bg-surface p-4 text-[13px] leading-relaxed text-ink">
                <code>{`if version.status != WorkflowVersionStatus.APPROVED:
    raise WorkflowNotApprovedError(workflow_id)`}</code>
              </pre>
              <p className="mt-4 text-[15.5px] leading-relaxed text-muted">
                What this guarantees: what a person approved is exactly what runs, and no client,
                including one that skips the interface, can run an unapproved plan. A test covers
                it (<code className="rounded bg-ink/[0.05] px-1.5 py-0.5 text-[13px]">test_execute_before_approval_conflicts</code>
                ). The cost is that changing a plan means making a new one, and the app has no edit
                screen yet.
              </p>
            </section>

            <section aria-labelledby="works">
              <H2 id="works">What works today</H2>
              <List items={WORKS} />
            </section>

            <section aria-labelledby="limits">
              <H2 id="limits">Known limitations</H2>
              <List items={LIMITS} />
            </section>

            <section aria-labelledby="next">
              <H2 id="next">What I would improve</H2>
              <List items={NEXT} />
            </section>

            <section aria-labelledby="results">
              <H2 id="results">Results</H2>
              <p className="mt-4 text-[15.5px] leading-relaxed text-muted">
                There are no measurable results yet: no usage numbers and no user study. What I can
                show is the working{" "}
                <Link href="/demo" className="font-medium text-primary hover:text-primary-hover">
                  demo
                </Link>
                , the{" "}
                <a href={SITE.repo} {...external} className="font-medium text-primary hover:text-primary-hover">
                  source code
                </a>
                , and the tests.
              </p>
            </section>
          </div>
        </article>
      </main>
      <Footer />
    </div>
  );
}
