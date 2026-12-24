import { LoaderCircle } from "lucide-react";

export default function Loading() {
  return (
    <p role="status" className="flex items-center gap-2 py-10 text-muted">
      <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
      Loading
    </p>
  );
}
