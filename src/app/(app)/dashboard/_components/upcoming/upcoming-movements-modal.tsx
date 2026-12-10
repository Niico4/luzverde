'use client';

import { Button, Modal } from '@heroui/react';
import { IconArrowRight } from '@tabler/icons-react';
import type { ReactNode } from 'react';

interface UpcomingMovementsModalProps {
  count: number;
  period: string;
  children: ReactNode;
}

export const UpcomingMovementsModal = ({
  count,
  period,
  children,
}: UpcomingMovementsModalProps) => {
  return (
    <Modal>
      <Button
        variant="ghost"
        className="text-accent mt-3 min-h-11 w-full justify-between rounded-xl px-3 text-sm font-medium"
      >
        Ver los {count} movimientos
        <IconArrowRight size={18} aria-hidden="true" />
      </Button>

      <Modal.Backdrop>
        <Modal.Container placement="auto" scroll="inside" size="lg">
          <Modal.Dialog>
            <Modal.CloseTrigger
              aria-label="Cerrar próximos movimientos"
              className="text-muted size-11 bg-transparent hover:bg-neutral-100"
            />

            <Modal.Header className="pr-12">
              <Modal.Heading className="typography typography--h2">
                Próximos movimientos
              </Modal.Heading>

              <p className="typography typography--body-sm text-muted">
                {period} · {count} movimientos pendientes
              </p>
            </Modal.Header>

            <Modal.Body>{children}</Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
};
