'use client';

import { Button, Modal } from '@heroui/react';
import { IconArrowRight } from '@tabler/icons-react';
import type { ReactNode } from 'react';

import type { MaintenanceStatus } from '@/modules/finance/maintenance-contracts';

interface UpcomingMovementsModalProps {
  count: number;
  period: string;
  maintenanceStatus: MaintenanceStatus;
  children: ReactNode;
}

export const UpcomingMovementsModal = ({
  count,
  period,
  maintenanceStatus,
  children,
}: UpcomingMovementsModalProps) => {
  const isUnconfirmed = maintenanceStatus === 'unconfirmed';

  return (
    <Modal>
      <Button
        variant="ghost"
        className="group min-h-11 w-full justify-between rounded-xl px-2 text-sm font-medium text-accent tabular-nums data-[hovered=true]:bg-default"
      >
        {isUnconfirmed
          ? 'Ver movimientos disponibles'
          : `Ver los ${count} movimientos`}

        <IconArrowRight
          size={18}
          strokeWidth={1.75}
          aria-hidden="true"
          className="shrink-0 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
        />
      </Button>

      <Modal.Backdrop>
        <Modal.Container
          placement="auto"
          scroll="inside"
          size="lg"
          className="max-sm:p-0"
        >
          <Modal.Dialog className="max-h-[85dvh] gap-4 overflow-hidden max-sm:mt-auto max-sm:mb-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-t-3xl max-sm:rounded-b-none max-sm:px-4 max-sm:pt-5 max-sm:pb-4">
            <Modal.CloseTrigger
              aria-label="Cerrar próximos movimientos"
              className="size-11"
            />

            <Modal.Header className="shrink-0 pr-12">
              <Modal.Heading className="typography--h2">
                Próximos movimientos
              </Modal.Heading>

              <p className="typography--body-sm text-muted tabular-nums">
                {period} · {count}{' '}
                {isUnconfirmed
                  ? 'movimientos disponibles'
                  : 'movimientos pendientes'}
              </p>

              {isUnconfirmed && (
                <p className="typography--body-xs font-medium text-warning-soft-foreground">
                  Podrían faltar algunos ingresos previstos.
                </p>
              )}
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
