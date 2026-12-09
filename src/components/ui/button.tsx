import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "outline";
type Size = "sm" | "md" | "lg" | "icon";

const base =
  "inline-flex items-center justify-center gap-2 font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 select-none";

const variants: Record<Variant, string> = {
  primary: "bg-brand text-white hover:bg-brand-dark active:bg-brand-dark",
  secondary: "bg-mint-soft text-brand-dark hover:bg-[#d3f2ea]",
  ghost: "bg-transparent text-brand hover:bg-mint-soft",
  danger: "bg-error text-white hover:bg-error/90",
  outline: "border border-line bg-surface text-ink hover:bg-surface-subtle",
};

const sizes: Record<Size, string> = {
  sm: "min-h-11 min-w-11 rounded-xl px-3 text-sm",
  md: "min-h-11 rounded-2xl px-4 text-[15px]",
  lg: "min-h-13 rounded-2xl px-5 text-base",
  icon: "size-11 rounded-full",
};

export function buttonClasses(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(base, variants[variant], sizes[size], className);
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button type={type} className={buttonClasses(variant, size, className)} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClasses(variant, size, className)} {...props} />;
}

export function IconButton({
  label,
  className,
  children,
  ...props
}: ComponentProps<"button"> & { label: string; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      className={cn(
        "inline-flex size-11 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-surface-subtle hover:text-ink",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
