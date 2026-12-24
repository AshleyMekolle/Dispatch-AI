"use client";

import { useId, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";

const controlClass =
  "w-full rounded-base border border-field bg-surface px-3 py-2 text-body text-ink placeholder:text-muted hover:border-ink";

type Shared = { label: string; hint?: string };

type FieldProps = Shared &
  (
    | ({ multiline?: false } & InputHTMLAttributes<HTMLInputElement>)
    | ({ multiline: true } & TextareaHTMLAttributes<HTMLTextAreaElement>)
  );

/** A labeled text input, or a textarea with `multiline`. */
export function Field({ label, hint, ...props }: FieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;

  let control;
  if (props.multiline) {
    const { multiline: _multiline, ...rest } = props;
    control = (
      <textarea
        id={id}
        rows={7}
        aria-describedby={hintId}
        className={`${controlClass} resize-y`}
        {...rest}
      />
    );
  } else {
    const { multiline: _multiline, ...rest } = props;
    control = (
      <input
        id={id}
        aria-describedby={hintId}
        className={`${controlClass} min-h-11`}
        {...rest}
      />
    );
  }

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-body font-medium text-ink">
        {label}
      </label>
      {control}
      {hint && (
        <p id={hintId} className="mt-1 text-detail text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}
