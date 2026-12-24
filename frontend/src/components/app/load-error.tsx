import { Notice } from "@/components/ui";

/** Shown when the server could not be reached, so it never looks like "empty". */
export function LoadError({ what }: { what: string }) {
  return (
    <Notice tone="danger" title={`We could not load ${what}`}>
      Nothing was changed. Refresh the page to try again.
    </Notice>
  );
}
