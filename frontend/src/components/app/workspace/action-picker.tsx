import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { PICKABLE_ACTIONS, type ActionConfig, type ActionType } from "./action-registry";

const rowClass =
  "flex w-full items-center justify-between gap-4 px-5 py-4 text-left -outline-offset-2 hover:bg-paper";

function RowContent({ action }: { action: ActionConfig }) {
  return (
    <>
      <span className="min-w-0">
        <span className="block font-medium text-blue">{action.label}</span>
        <span className="block text-detail text-muted">{action.description}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-blue" aria-hidden="true" />
    </>
  );
}

/** The list of tasks, as buttons (`onPick`) or as links (`hrefFor`). */
export function ActionPicker(
  props: { actions?: ActionConfig[] } & (
    | { onPick: (type: ActionType) => void }
    | { hrefFor: (type: ActionType) => string }
  ),
) {
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-base border border-field bg-surface">
      {(props.actions ?? PICKABLE_ACTIONS).map((action) => (
        <li key={action.type}>
          {"onPick" in props ? (
            <button type="button" onClick={() => props.onPick(action.type)} className={rowClass}>
              <RowContent action={action} />
            </button>
          ) : (
            <Link href={props.hrefFor(action.type)} className={rowClass}>
              <RowContent action={action} />
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}
