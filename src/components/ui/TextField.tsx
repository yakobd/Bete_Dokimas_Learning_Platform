import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";

export const fieldClasses =
  "mt-1.5 block w-full rounded-xl border-[1.5px] border-line bg-white px-3.5 py-[11px] font-normal text-charcoal " +
  "outline-none focus:border-gold focus:ring-[3px] focus:ring-gold/25 placeholder:text-muted/70";

function FieldLabel({ label, hint, error, children }: { label: ReactNode; hint?: ReactNode; error?: ReactNode; children: ReactNode }) {
  return (
    <label className="mb-3.5 block text-[0.88rem] font-semibold text-navy">
      {label}
      {children}
      {hint ? <small className="mt-1 block font-normal text-muted">{hint}</small> : null}
      {error ? <small className="mt-1 block font-medium text-bad">{error}</small> : null}
    </label>
  );
}

export function TextField({
  label,
  hint,
  error,
  className = "",
  ...props
}: { label: ReactNode; hint?: ReactNode; error?: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <FieldLabel label={label} hint={hint} error={error}>
      <input aria-invalid={error ? true : undefined} className={`${fieldClasses} ${className}`} {...props} />
    </FieldLabel>
  );
}

export function TextAreaField({
  label,
  hint,
  error,
  className = "",
  ...props
}: { label: ReactNode; hint?: ReactNode; error?: ReactNode } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <FieldLabel label={label} hint={hint} error={error}>
      <textarea aria-invalid={error ? true : undefined} className={`${fieldClasses} ${className}`} {...props} />
    </FieldLabel>
  );
}
