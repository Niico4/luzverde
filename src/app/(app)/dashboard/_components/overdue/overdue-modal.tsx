'use client';

import { Button, Modal } from '@heroui/react';
import { IconChevronRight } from '@tabler/icons-react';
import type { ReactNode } from 'react';

import { cn } from '@/lib/cn';

interface OverdueModalProps {
  type: 'Pago' | 'Cobro';
  title: string;
  totalLabel: string;
  total: string;
  children: ReactNode;
}

export const OverdueModal = ({
  type,
  title,
  totalLabel,
  total,
  children,
}: OverdueModalProps) => {
  const isPayment = type === 'Pago';
  const actionLabel = isPayment ? 'Revisar pagos' : 'Revisar cobros';

  return (
    <Modal>
      <Button
        variant="ghost"
        aria-label={`${actionLabel}: ${title}`}
        className={cn(
          'group min-h-11 w-auto justify-center gap-1.5 rounded-lg bg-transparent px-2 text-sm font-medium',
          isPayment
            ? 'text-error data-[hovered=true]:bg-danger/10 data-[pressed=true]:bg-danger/15'
            : 'text-amber-800 data-[hovered=true]:bg-amber-100 data-[pressed=true]:bg-amber-200/50',
        )}
      >
        {actionLabel}

        <IconChevronRight
          size={16}
          aria-hidden="true"
          className="transition-transform motion-safe:group-hover:translate-x-0.5"
        />
      </Button>

      <Modal.Backdrop>
        <Modal.Container
          placement="auto"
          scroll="inside"
          size="lg"
          className="max-sm:p-0"
        >
          <Modal.Dialog
            className={cn(
              'text-foreground max-h-[85dvh] gap-3 overflow-hidden',
              'max-sm:mt-auto max-sm:mb-0 max-sm:w-full max-sm:max-w-none',
              'max-sm:rounded-t-3xl max-sm:rounded-b-none',
              'max-sm:pt-5',
              'max-sm:pr-[max(1rem,var(--safe-right))]',
              'max-sm:pl-[max(1rem,var(--safe-left))]',
              'max-sm:pb-[calc(1rem+var(--safe-bottom))]',
            )}
          >
            <Modal.CloseTrigger
              aria-label="Cerrar"
              className="text-muted size-11 bg-transparent hover:bg-neutral-100"
            />

            <Modal.Header className="shrink-0 gap-3 sm:gap-4">
              <Modal.Heading className="typography typography--h2 pr-12">
                {title}
              </Modal.Heading>

              <div
                className={cn(
                  'space-y-1 rounded-xl p-3 sm:p-4',
                  isPayment ? 'bg-danger/5' : 'bg-amber-50',
                )}
              >
                <p
                  className={cn(
                    'typography typography--body-sm font-medium',
                    isPayment ? 'text-error' : 'text-amber-800',
                  )}
                >
                  {totalLabel}
                </p>

                <p className="text-2xl font-semibold tracking-tight wrap-anywhere text-neutral-700 tabular-nums sm:text-3xl">
                  {total}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="typography typography--h3 text-neutral-700">
                  Vencimientos
                </h3>

                <span className="typography typography--body-xs text-muted">
                  Más antiguos primero
                </span>
              </div>
            </Modal.Header>

            <Modal.Body className="min-h-0 overflow-y-auto overscroll-contain p-0">
              {children}
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
};
