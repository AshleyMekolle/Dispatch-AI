"use client";

import { useSyncExternalStore } from "react";
import { parseApiDate } from "@/lib/format";

const subscribe = () => () => {};

/** Shows a time in the reader's own time zone once the page is in the browser. */
export function LocalTime({ iso }: { iso: string | null }) {
  const inBrowser = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  if (!iso) return <>Not started</>;
  const date = parseApiDate(iso);
  const text = date.toLocaleString(inBrowser ? undefined : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: inBrowser ? undefined : "UTC",
  });
  return <time dateTime={date.toISOString()}>{text}</time>;
}
