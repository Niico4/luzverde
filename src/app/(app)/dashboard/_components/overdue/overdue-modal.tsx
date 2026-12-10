'use client';

import { Button, Modal } from '@heroui/react';
import { IconChevronRight } from '@tabler/icons-react';
import type { ReactNode } from 'react';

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
  const actionLabel = type === 'Pago' ? 'Revisar pagos' : 'Revisar cobros';

  return (
    <Modal>
      <Button
        variant="ghost"
        aria-label={`${actionLabel}: ${title}`}
        className="group text-danger-soft-foreground data-[hovered=true]:bg-danger/10 data-[pressed=true]:bg-danger/15 min-h-11 w-auto gap-1.5 px-2 text-sm font-medium"
      >
        {actionLabel}

        <IconChevronRight
          size={16}
          aria-hidden="true"
          className="motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
        />
      </Button>

      <Modal.Backdrop>
        <Modal.Container
          placement="auto"
          scroll="inside"
          size="lg"
          className="max-sm:p-0"
        >
          <Modal.Dialog className="max-h-[85dvh] gap-3 overflow-hidden max-sm:mt-auto max-sm:mb-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-t-3xl max-sm:rounded-b-none max-sm:px-4 max-sm:pt-5 max-sm:pb-4">
            <Modal.CloseTrigger aria-label="Cerrar" className="size-11" />

            <Modal.Header className="shrink-0 gap-3 sm:gap-4">
              <Modal.Heading className="typography--h2 pr-12">
                {title}
              </Modal.Heading>

              <div className="bg-danger-soft space-y-1 rounded-xl p-3 sm:p-4">
                <p className="typography--body-sm text-danger-soft-foreground font-medium">
                  {totalLabel}
                </p>

                <p className="text-foreground text-2xl font-semibold tracking-tight wrap-anywhere tabular-nums sm:text-3xl">
                  {total}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="typography--h3 text-foreground">Vencimientos</h3>

                <span className="typography--body-xs text-muted">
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
