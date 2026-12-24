"use client";

import { useId } from "react";
import { Upload } from "lucide-react";

/** Chooses one CSV or Excel file. The whole box is the click target. */
export function FilePicker({
  label,
  hint,
  loading,
  chosen,
  onChoose,
}: {
  label: string;
  hint: string;
  loading: boolean;
  /** Whether a file is already in use. */
  chosen: boolean;
  onChoose: (file: File) => void;
}) {
  const hintId = useId();
  return (
    <div>
      <p className="mb-1 font-medium text-ink">{label}</p>
      <label className="flex min-h-11 items-center gap-3 rounded-base border border-dashed border-field px-4 py-4 text-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-blue hover:border-ink">
        <Upload className="size-5 shrink-0 text-muted" aria-hidden="true" />
        <span className="min-w-0 break-words" role="status">
          {loading
            ? "Reading your file"
            : chosen
              ? "Choose a different file"
              : "Choose a CSV or Excel (.xlsx) file"}
        </span>
        <input
          type="file"
          accept=".csv,.xlsx"
          className="sr-only"
          aria-describedby={hintId}
          disabled={loading}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = ""; // allow choosing the same file again after fixing it
            if (file) onChoose(file);
          }}
        />
      </label>
      <p id={hintId} className="mt-1 text-detail text-muted">
        {hint}
      </p>
    </div>
  );
}
