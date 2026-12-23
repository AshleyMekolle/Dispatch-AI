import { ArrowDown } from "lucide-react";

function Node({
  title,
  detail,
  tone = "default",
}: {
  title: string;
  detail: string;
  tone?: "default" | "real" | "simulated";
}) {
  const border =
    tone === "real"
      ? "border-success/40 bg-success/[0.05]"
      : tone === "simulated"
        ? "border-dashed border-line bg-canvas/60"
        : "border-line bg-surface";
  return (
    <div className={`w-full rounded-xl border px-4 py-3 text-center ${border}`}>
      <p className="text-[14px] font-semibold text-ink">{title}</p>
      <p className="mt-0.5 text-[12.5px] leading-snug text-muted">{detail}</p>
    </div>
  );
}

function Down() {
  return (
    <div className="flex justify-center py-1.5 text-faint" aria-hidden="true">
      <ArrowDown className="size-4" />
    </div>
  );
}

/** Plain HTML so it stays readable at any width. The list below is the text version. */
export function ArchitectureDiagram() {
  return (
    <figure>
      <div className="mx-auto max-w-xl rounded-2xl border border-line bg-canvas/50 p-5 sm:p-6">
        <Node
          title="Browser"
          detail="Next.js 15 pages: home, demo, case study, and the signed-in app"
        />
        <Down />
        <Node
          title="Next.js server"
          detail="Middleware refreshes the session. A proxy adds the cookie token and forwards to the API."
        />
        <Down />
        <Node
          title="FastAPI"
          detail="Routers, then services, then repositories. Approval is enforced in the service layer."
        />
        <div className="mt-1.5 grid grid-cols-1 gap-x-4 sm:grid-cols-2">
          <div>
            <Down />
            <Node title="PostgreSQL" detail="Workflows, versions, steps, runs, events, encrypted tokens" />
          </div>
          <div>
            <Down />
            <Node title="Executor registry" detail="Maps each task type to a real executor, if one exists" />
          </div>
        </div>
        <div className="mt-1.5 grid grid-cols-1 gap-x-4 sm:grid-cols-2">
          <div className="hidden sm:block" aria-hidden="true" />
          <div>
            <Down />
            <div className="space-y-2">
              <Node tone="real" title="Gmail executor" detail="Calls Google OAuth and the Gmail API" />
              <Node
                tone="simulated"
                title="No executor"
                detail="Calendar and Notion return a simulated result"
              />
            </div>
          </div>
        </div>
      </div>
      <figcaption className="mt-4 text-[13.5px] leading-relaxed text-muted">
        In words: the browser talks to the Next.js server, which forwards requests to FastAPI.
        FastAPI saves everything in PostgreSQL. When a plan runs, the executor registry picks
        the Gmail executor for email tasks, which calls Google. Calendar and Notion tasks have
        no executor yet, so they return a simulated result.
      </figcaption>
    </figure>
  );
}
