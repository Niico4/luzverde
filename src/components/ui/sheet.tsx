"use client";

import { Dialog } from "@base-ui/react/dialog";
import { IconX } from "@tabler/icons-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Sheet({
  trigger,
  title,
  description,
  children,
  footer,
  side = "bottom",
  onOpenChange,
}: {
  trigger: ReactNode;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  side?: "bottom" | "right";
  onOpenChange?: (open: boolean) => void;
}) {
  return (
    <Dialog.Root onOpenChange={onOpenChange}>
      <Dialog.Trigger render={trigger as React.ReactElement} />
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/25 transition-opacity data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <Dialog.Viewport className="sheet-viewport fixed inset-0 z-50 flex items-end justify-center sm:items-center">
          <Dialog.Popup
            className={cn(
              "flex max-h-[min(92dvh,calc(100dvh-var(--safe-top)))] w-full flex-col overflow-hidden bg-surface shadow-float outline-none transition-transform duration-200 data-[ending-style]:translate-y-6 data-[starting-style]:translate-y-6 sm:max-w-lg sm:rounded-3xl",
              side === "bottom"
                ? "sheet-safe-bottom rounded-t-3xl sm:rounded-3xl"
                : "sheet-safe-bottom h-full max-h-none rounded-none sm:rounded-3xl",
            )}
          >
            <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
              <div>
                <Dialog.Title className="text-lg font-semibold text-ink">{title}</Dialog.Title>
                {description ? (
                  <Dialog.Description className="mt-1 text-sm text-ink-soft">
                    {description}
                  </Dialog.Description>
                ) : null}
              </div>
              <Dialog.Close
                aria-label="Cerrar"
                className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink-soft hover:bg-surface-subtle"
              >
                <IconX size={20} />
              </Dialog.Close>
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5">{children}</div>
            {footer ? <div className="border-t border-line px-5 py-4">{footer}</div> : null}
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function ConfirmDialog({
  trigger,
  title,
  description,
  confirmLabel,
  onConfirm,
  destructive,
  children,
}: {
  trigger: ReactNode;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void | Promise<void>;
  destructive?: boolean;
  children?: ReactNode;
}) {
  return (
    <Dialog.Root>
      <Dialog.Trigger render={trigger as React.ReactElement} />
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/25" />
        <Dialog.Viewport className="fixed inset-0 z-50 flex items-center justify-center p-5">
          <Dialog.Popup className="w-full max-w-sm rounded-3xl bg-surface p-5 shadow-float outline-none">
            <Dialog.Title className="text-lg font-semibold text-ink">{title}</Dialog.Title>
            <Dialog.Description className="mt-2 text-sm text-ink-soft">
              {description}
            </Dialog.Description>
            {children ? <div className="mt-4">{children}</div> : null}
            <div className="mt-6 flex gap-3">
              <Dialog.Close className="inline-flex min-h-11 flex-1 items-center justify-center rounded-2xl border border-line bg-surface px-4 text-[15px] font-medium text-ink">
                Cancelar
              </Dialog.Close>
              <Dialog.Close
                onClick={() => void onConfirm()}
                className={cn(
                  "inline-flex min-h-11 flex-1 items-center justify-center rounded-2xl px-4 text-[15px] font-medium text-white",
                  destructive ? "bg-error" : "bg-brand",
                )}
              >
                {confirmLabel}
              </Dialog.Close>
            </div>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
