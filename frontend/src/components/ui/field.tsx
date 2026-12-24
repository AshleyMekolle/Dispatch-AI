"use client";

import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";

const controlClass =
  "w-full rounded-base border border-field bg-surface px-3 py-2 text-body text-ink placeholder:text-muted hover:border-ink";

type Shared = { label: string; hint?: string };

function useFieldIds(hint?: string) {
  const id = useId();
  return { id, hintId: hint ? `${id}-hint` : undefined };
}

function Labeled({
  label,
  hint,
  id,
  hintId,
  children,
}: Shared & { id: string; hintId?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-body font-medium text-ink">
        {label}
      </label>
      {children}
      {hint && (
        <p id={hintId} className="mt-1 text-detail text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

export function Field({
  label,
  hint,
  ...props
}: Shared & InputHTMLAttributes<HTMLInputElement>) {
  const { id, hintId } = useFieldIds(hint);
  return (
    <Labeled label={label} hint={hint} id={id} hintId={hintId}>
      <input
        id={id}
        aria-describedby={hintId}
        className={`${controlClass} min-h-11`}
        {...props}
      />
    </Labeled>
  );
}

export function SelectField({
  label,
  hint,
  children,
  ...props
}: Shared & SelectHTMLAttributes<HTMLSelectElement>) {
  const { id, hintId } = useFieldIds(hint);
  return (
    <Labeled label={label} hint={hint} id={id} hintId={hintId}>
      <select
        id={id}
        aria-describedby={hintId}
        className={`${controlClass} min-h-11`}
        {...props}
      >
        {children}
      </select>
    </Labeled>
  );
}

export function TextareaField({
  label,
  hint,
  ...props
}: Shared & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const { id, hintId } = useFieldIds(hint);
  return (
    <Labeled label={label} hint={hint} id={id} hintId={hintId}>
      <textarea
        id={id}
        rows={7}
        aria-describedby={hintId}
        className={`${controlClass} resize-y`}
        {...props}
      />
    </Labeled>
  );
}
