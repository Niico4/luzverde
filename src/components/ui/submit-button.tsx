"use client";

import { useFormStatus } from "react-dom";
import { cn } from "@/lib/cn";
import { buttonClasses } from "./button";

export function SubmitButton({
  children,
  className,
  variant = "primary",
  size = "md",
  pendingLabel = "Guardando…",
  pending: actionPending,
}: {
  children: React.ReactNode;
  className?: string;
  variant?: "primary" | "secondary" | "ghost" | "danger" | "outline";
  size?: "sm" | "md" | "lg" | "icon";
  pendingLabel?: string;
  pending?: boolean;
}) {
  const { pending: formPending } = useFormStatus();
  const pending = actionPending ?? formPending;
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className={buttonClasses(variant, size, cn("w-full", className))}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}

export function SubmitIconButton({
  children,
  label,
  className,
}: {
  children: React.ReactNode;
  label: string;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      aria-label={label}
      disabled={pending}
      aria-busy={pending}
      className={cn(
        "inline-flex size-11 items-center justify-center rounded-full bg-brand text-white disabled:opacity-50",
        className,
      )}
    >
      {children}
    </button>
  );
}
