import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "min-h-12 w-full rounded-2xl border border-transparent bg-surface-input px-4 text-base text-ink placeholder:text-ink-faint focus:border-brand focus:bg-surface focus:outline-none disabled:opacity-60",
        className,
      )}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      className={cn(
        "min-h-24 w-full resize-y rounded-2xl border border-transparent bg-surface-input px-4 py-3 text-base text-ink placeholder:text-ink-faint focus:border-brand focus:bg-surface focus:outline-none disabled:opacity-60",
        className,
      )}
      {...props}
    />
  );
}

export function Select({ className, ...props }: ComponentProps<"select">) {
  return (
    <select
      className={cn(
        "min-h-12 w-full appearance-none rounded-2xl border border-transparent bg-surface-input px-4 pr-10 text-base text-ink focus:border-brand focus:bg-surface focus:outline-none disabled:opacity-60",
        className,
      )}
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%236F727A' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
        backgroundRepeat: "no-repeat",
        backgroundPosition: "right 14px center",
        ...props.style,
      }}
      {...props}
    />
  );
}
