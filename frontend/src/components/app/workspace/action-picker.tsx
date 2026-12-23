import { ArrowRight } from "lucide-react";
import { AppIcon } from "@/components/app-icon";
import { Badge } from "@/components/ui";
import { ACTIONS, type ActionType } from "./action-registry";

export function ActionPicker({ onPick }: { onPick: (type: ActionType) => void }) {
  return (
    <div className="grid gap-3.5 sm:grid-cols-2">
      {ACTIONS.map((action) => (
        <button
          key={action.type}
          onClick={() => onPick(action.type)}
          className="group flex flex-col items-start gap-3 rounded-2xl border border-line bg-surface p-5 text-left shadow-card transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
        >
          <span className="flex w-full items-start justify-between gap-3">
            <AppIcon app={action.app} size="lg" />
            <Badge tone={action.live ? "success" : "pending"}>
              {action.live ? "Runs for real" : "Simulated"}
            </Badge>
          </span>
          <span>
            <span className="block text-[14.5px] font-semibold tracking-tight text-ink">
              {action.label}
            </span>
            <span className="mt-1 block text-[13px] leading-relaxed text-muted">
              {action.description}
            </span>
          </span>
          <span className="mt-auto flex items-center gap-1 pt-1 text-[12.5px] font-medium text-primary">
            Start
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </button>
      ))}
    </div>
  );
}
