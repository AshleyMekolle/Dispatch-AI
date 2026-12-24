import { ArrowDown } from "lucide-react";

function Node({ title, detail, dashed = false }: { title: string; detail: string; dashed?: boolean }) {
  return (
    <div
      className={`rounded-base border border-field bg-surface px-4 py-3 ${dashed ? "border-dashed" : ""}`}
    >
      <p className="font-medium text-ink">{title}</p>
      <p className="text-detail text-muted">{detail}</p>
    </div>
  );
}

function Down() {
  return (
    <div className="flex justify-center py-1 text-muted" aria-hidden="true">
      <ArrowDown className="size-5" />
    </div>
  );
}

/** Plain HTML so it stays readable at any width. The caption is the text version. */
export function ArchitectureDiagram() {
  return (
    <figure>
      <Node title="Browser" detail="The home page, demo, case study and signed-in app" />
      <Down />
      <Node
        title="Next.js server"
        detail="Refreshes the session, adds the cookie token and forwards requests to the API"
      />
      <Down />
      <Node
        title="FastAPI"
        detail="Routers, then services, then repositories. Approval is enforced in the services."
      />
      <Down />
      <div className="grid items-start gap-3 sm:grid-cols-2">
        <Node title="PostgreSQL" detail="Plans, versions, runs, events and encrypted tokens" />
        <div>
          <Node title="Executor registry" detail="Finds the code that runs each type of task" />
          <Down />
          <div className="space-y-3">
            <Node title="Gmail executor" detail="Calls Google OAuth and the Gmail API" />
            <Node
              dashed
              title="No executor"
              detail="Calendar and Notion return a simulated result"
            />
          </div>
        </div>
      </div>
      <figcaption className="mt-4 text-detail text-muted">
        In words: the browser talks to the Next.js server, which forwards requests to FastAPI.
        FastAPI saves everything in PostgreSQL. When a plan runs, the executor registry picks the
        Gmail executor for email tasks, which calls Google. Calendar and Notion tasks have no
        executor, so they return a simulated result.
      </figcaption>
    </figure>
  );
}
