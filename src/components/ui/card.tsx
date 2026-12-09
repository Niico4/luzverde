import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export function Card({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn("rounded-3xl border border-line bg-surface p-4 shadow-card", className)}
      {...props}
    />
  );
}

export function Badge({
  tone = "neutral",
  className,
  ...props
}: ComponentProps<"span"> & {
  tone?: "neutral" | "success" | "warning" | "danger" | "info" | "brand" | "mint";
}) {
  const tones: Record<string, string> = {
    neutral: "bg-surface-subtle text-ink-soft",
    success: "bg-success/10 text-[#12703b]",
    warning: "bg-warning/20 text-[#8a5a00]",
    danger: "bg-danger/10 text-error",
    info: "bg-info/10 text-[#1b6f9e]",
    brand: "bg-brand/10 text-brand-dark",
    mint: "bg-mint-soft text-brand-dark",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 rounded-2xl bg-surface-subtle p-4">
      <div className="row-span-2 flex size-10 items-center justify-center rounded-2xl bg-mint-soft text-brand-dark">
        {icon}
      </div>
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      <p className="col-start-2 mt-1 text-sm text-ink-soft">{description}</p>
      {action ? <div className="col-start-2 mt-2">{action}</div> : null}
    </div>
  );
}

export function SectionHeader({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-ink">{title}</h2>
      {action}
    </div>
  );
}

export function Progress({
  value,
  tone = "brand",
}: {
  value: number;
  tone?: "brand" | "mint" | "warning";
}) {
  const tones = { brand: "bg-brand", mint: "bg-mint", warning: "bg-warning" };
  return (
    <div
      className="h-1.5 w-full overflow-hidden rounded-full bg-surface-input"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value)}
    >
      <div
        className={cn("h-full rounded-full", tones[tone])}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}
