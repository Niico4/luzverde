"use client";

import { Switch } from "@base-ui/react/switch";
import { cn } from "@/lib/cn";

export function Toggle({
  checked,
  onCheckedChange,
  id,
  label,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  id?: string;
  label: string;
}) {
  return (
    <Switch.Root
      id={id}
      checked={checked}
      onCheckedChange={onCheckedChange}
      aria-label={label}
      className={cn(
        "relative inline-flex h-11 w-12 shrink-0 items-center rounded-full before:absolute before:inset-x-0 before:h-7 before:rounded-full before:bg-surface-input before:transition-colors data-[checked]:before:bg-brand",
      )}
    >
      <Switch.Thumb className="relative block size-5 translate-x-1 rounded-full bg-white shadow transition-transform data-[checked]:translate-x-6" />
    </Switch.Root>
  );
}
