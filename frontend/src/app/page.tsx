import Link from "next/link";
import { PublicPage } from "@/components/landing/public-page";
import { MessagePreview } from "@/components/plan/message-preview";
import { ResultRows, ResultTotals } from "@/components/plan/run-results";
import { Button, Docket, DocketRow, Stamp } from "@/components/ui";
import { readEmailPlan } from "@/lib/plan";
import { SAMPLE_BULK_PARAMS, samplePlan } from "@/lib/sample-plan";
import { SITE } from "@/lib/site";
import type { ResultRow } from "@/lib/run-result";

const PLAN = readEmailPlan(
  samplePlan("send_bulk_email", "Send a bulk email", SAMPLE_BULK_PARAMS).steps[0],
)!;

const RESULTS: ResultRow[] = [
  { name: "Maria", email: "maria@example.com", outcome: "sent", reason: null },
  {
    name: "Joseph",
    email: "joseph@example.com",
    outcome: "failed",
    reason: "Gmail had a problem on its side.",
  },
  { name: "Aline", email: "aline@example.com", outcome: "sent", reason: null },
];

const STEPS = [
  {
    title: "Set up the email",
    text: "Write one email, or upload a spreadsheet and write a message that fills in each person's details.",
  },
  {
    title: "Review the plan",
    text: "See who is on the list, which rows have problems, and the message each person will get.",
  },
  {
    title: "Approve, then send",
    text: "Your approval locks the plan. Then you press send, and the emails go out from your Gmail account.",
  },
];

const TRUST = [
  {
    title: "No approval, no sending",
    text: "The server refuses to run a plan that has not been approved. It does not rely on a button in the page.",
  },
  {
    title: "What you approve is what runs",
    text: "An approved plan cannot be edited. To change something, you make a new plan and approve that one.",
  },
  {
    title: "It cannot read your inbox",
    text: "Dispatch asks Google for permission to send email and to see which account is connected. Nothing else.",
  },
];

function SectionTitle({ children }: { children: string }) {
  return <h2 className="font-display text-title font-bold text-ink">{children}</h2>;
}

export default function Home() {
  return (
    <PublicPage>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-10 sm:px-6 sm:py-16 lg:grid-cols-2 lg:gap-16">
        <div>
          <h1 className="font-display text-hero-sm font-bold text-ink md:text-hero">
            You approve it.
            <br />
            Then it sends.
          </h1>
          <p className="mt-5 max-w-md text-body text-ink">
            See every recipient and every message before a single email leaves your account.
          </p>
          <div className="mt-7">
            <Button href="/demo">Try the demo</Button>
          </div>
          <p className="mt-3 text-detail text-muted">No account needed. The demo sends nothing.</p>
        </div>

        <figure className="min-w-0">
          <Docket
            title="Send a bulk email"
            detail="Gmail, to 3 people"
            status="Waiting for your approval"
            stub={
              <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="font-medium text-ink">Nothing has been sent.</p>
                <Stamp approved={false} />
              </div>
            }
          >
            <DocketRow label="To">
              <ul>
                {PLAN.recipients.map((r) => (
                  <li key={r.email} className="break-words">
                    {r.name} <span className="text-detail text-muted">{r.email}</span>
                  </li>
                ))}
              </ul>
            </DocketRow>
            <DocketRow label="Maria gets">
              <MessagePreview plan={PLAN} recipient={PLAN.recipients[0]} />
            </DocketRow>
          </Docket>
          <figcaption className="mt-2 text-detail text-muted">
            A sample plan with made-up people.
          </figcaption>
        </figure>
      </section>

      <section id="how-it-works" className="border-y border-line bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <SectionTitle>How it works</SectionTitle>
          <ol className="mt-6 grid gap-8 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="border-t-2 border-dashed border-field pt-4">
                <h3 className="font-display text-section font-bold text-ink">
                  {i + 1}. {s.title}
                </h3>
                <p className="mt-2 text-muted">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl items-start gap-8 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[2fr_3fr] lg:gap-16">
        <div>
          <SectionTitle>See what happened to each person</SectionTitle>
          <p className="mt-3 text-muted">
            After a run, every person on the list has their own row. If an email did not go out, the
            row says why. A failure for one person does not stop the rest, unless Gmail&apos;s sending
            limit is reached.
          </p>
        </div>
        <figure className="min-w-0">
          <Docket title="Send a bulk email" detail="Gmail, 3 emails in this plan" status="Finished">
            <ResultTotals sent={2} failed={1} />
            <ResultRows rows={RESULTS} />
          </Docket>
          <figcaption className="mt-2 text-detail text-muted">
            Sample results, not a real run.
          </figcaption>
        </figure>
      </section>

      <section className="border-t border-line bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <SectionTitle>Why you can trust the send button</SectionTitle>
          <dl className="mt-6 grid gap-8 md:grid-cols-3">
            {TRUST.map((t) => (
              <div key={t.title}>
                <dt className="font-medium text-ink">{t.title}</dt>
                <dd className="mt-1 text-muted">{t.text}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-10 max-w-2xl text-ink">
            Dispatch is a portfolio project by {SITE.author.name}, not a commercial service.{" "}
            <Link
              href="/case-study"
              className="font-medium text-blue underline underline-offset-4 hover:text-blue-strong"
            >
              Read the case study
            </Link>{" "}
            for how it was built and what it does not do yet.
          </p>
        </div>
      </section>
    </PublicPage>
  );
}
