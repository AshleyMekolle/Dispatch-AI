import { fillTemplate, type Segment } from "@/lib/template";
import type { EmailPlan, Recipient } from "@/lib/plan";

function Filled({ segments }: { segments: Segment[] }) {
  return segments.map((segment, i) => {
    if (segment.kind === "text") return <span key={i}>{segment.text}</span>;
    if (segment.kind === "filled") {
      return (
        <span key={i} className="underline decoration-blue decoration-2 underline-offset-4">
          {segment.text}
        </span>
      );
    }
    return (
      <span
        key={i}
        className={`font-medium ${segment.kind === "blank" ? "text-warning" : "text-danger"}`}
      >
        [{segment.kind === "blank" ? "empty" : "no column"}: {segment.text}]
      </span>
    );
  });
}

/** The message one person will get, with their details filled in. */
export function MessagePreview({
  plan,
  recipient,
}: {
  plan: Pick<EmailPlan, "personalized" | "subject" | "body">;
  recipient: Recipient;
}) {
  const render = (text: string) =>
    plan.personalized ? <Filled segments={fillTemplate(text, recipient.values)} /> : text;

  return (
    <div className="min-w-0 rounded-base border border-line bg-paper px-4 py-3 break-words">
      <p className="text-detail text-muted">
        To <span className="text-ink">{recipient.email}</span>
      </p>
      <p className="mt-1 font-medium text-ink">{render(plan.subject)}</p>
      <p className="mt-3 border-t border-line pt-3 whitespace-pre-wrap text-ink">
        {render(plan.body)}
      </p>
      {plan.personalized && (
        <p className="mt-3 text-detail text-muted">Underlined words come from your list.</p>
      )}
    </div>
  );
}
