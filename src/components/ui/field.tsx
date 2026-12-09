import { cloneElement, isValidElement, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
  className,
  optional,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
  optional?: boolean;
}) {
  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={htmlFor} className="text-sm font-medium text-ink">
          {label}
          {optional ? <span className="ml-1 font-normal text-ink-faint">(opcional)</span> : null}
        </label>
      </div>
      {htmlFor &&
      isValidElement<{ id?: string; "aria-invalid"?: boolean; "aria-describedby"?: string }>(
        children,
      ) &&
      children.props.id === htmlFor
        ? cloneElement(children, {
            "aria-invalid": !!error,
            "aria-describedby": error ? `${htmlFor}-error` : hint ? `${htmlFor}-hint` : undefined,
          })
        : children}
      {error ? (
        <p
          id={htmlFor ? `${htmlFor}-error` : undefined}
          className="text-[13px] text-error"
          role="alert"
        >
          {error}
        </p>
      ) : hint ? (
        <p id={htmlFor ? `${htmlFor}-hint` : undefined} className="text-[13px] text-ink-soft">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="rounded-2xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-error"
    >
      {message}
    </div>
  );
}

export function FormSuccess({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <div
      role="status"
      className="rounded-2xl border border-success/20 bg-success/5 px-4 py-3 text-sm text-[#12703b]"
    >
      {message}
    </div>
  );
}
