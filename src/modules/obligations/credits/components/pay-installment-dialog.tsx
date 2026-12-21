'use client';

import { Button, Modal, Spinner, Typography, toast } from '@heroui/react';
import {
  IconAlertCircle,
  IconCheck,
  IconInfoCircle,
  IconWallet,
} from '@tabler/icons-react';
import { unstable_rethrow } from 'next/navigation';
import { useId, useRef, useState, useTransition } from 'react';

import { formatDateLong } from '@/lib/dates';
import { formatCOPDecimal } from '@/lib/money';

import { payInstallmentAction } from '../actions';

interface PayInstallmentDialogProps {
  installment: {
    id: string;
    installment_number: number;
    installment_count: number;
    total_amount: string;
    due_date: string;
    title: string;
  };
}

export const PayInstallmentDialog = ({
  installment,
}: PayInstallmentDialogProps) => {
  const descriptionId = useId();
  const idempotencyKeyRef = useRef<string | null>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleOpenChange = (open: boolean) => {
    if (isPending) return;

    if (open) {
      setError(null);
    }

    setIsOpen(open);
  };

  const handlePayment = () => {
    if (isPending || completed) return;

    setError(null);

    const idempotencyKey = idempotencyKeyRef.current ?? crypto.randomUUID();

    idempotencyKeyRef.current = idempotencyKey;

    startTransition(async () => {
      try {
        const result = await payInstallmentAction({
          installmentId: installment.id,
          idempotencyKey,
        });

        if (result.status === 'error') {
          setError(result.message ?? 'No pudimos registrar el pago.');
          return;
        }

        if (result.status === 'success') {
          setCompleted(true);
          setIsOpen(false);
          idempotencyKeyRef.current = null;

          toast.success(result.message ?? 'Pago registrado correctamente.');
          return;
        }

        throw new Error('Unexpected installment payment result');
      } catch (error) {
        unstable_rethrow(error);

        setError(
          'No pudimos confirmar el resultado del registro. Verifica el estado de la cuota o vuelve a intentar la misma operación.',
        );
      }
    });
  };

  return (
    <>
      <Button
        type="button"
        variant="primary"
        size="md"
        fullWidth
        isDisabled={isPending || completed}
        onPress={() => handleOpenChange(true)}
      >
        <IconCheck size={18} strokeWidth={1.75} aria-hidden="true" />
        Registrar pago
      </Button>

      <Modal.Backdrop
        isOpen={isOpen}
        onOpenChange={handleOpenChange}
        isDismissable={false}
        isKeyboardDismissDisabled={isPending}
      >
        <Modal.Container
          placement="auto"
          size="md"
          className="max-sm:items-end max-sm:justify-end max-sm:p-0"
        >
          <Modal.Dialog
            aria-describedby={descriptionId}
            className="max-sm:m-0! max-sm:max-h-[92dvh]! max-sm:w-full! max-sm:max-w-none! max-sm:rounded-t-2xl! max-sm:rounded-b-none!"
          >
            <Modal.Header>
              <Modal.Icon className="bg-accent/10 text-accent">
                <IconWallet size={24} strokeWidth={1.75} aria-hidden="true" />
              </Modal.Icon>

              <Modal.Heading>Registrar pago</Modal.Heading>

              <Typography
                id={descriptionId}
                type="body-sm"
                color="muted"
                className="wrap-break-word"
              >
                Confirma el pago de una cuota de{' '}
                <strong className="font-medium text-foreground">
                  {installment.title}
                </strong>
                .
              </Typography>
            </Modal.Header>

            <Modal.Body className="min-h-0 space-y-5 overflow-y-auto">
              <div className="min-w-0 space-y-1">
                <Typography type="body-sm" color="muted">
                  Importe de la cuota
                </Typography>

                <Typography
                  type="h2"
                  weight="semibold"
                  className="wrap-anywhere tabular-nums"
                >
                  {formatCOPDecimal(installment.total_amount)}
                </Typography>
              </div>

              <div className="space-y-3 rounded-xl bg-surface-secondary p-3.5">
                <Typography type="body-sm" weight="medium">
                  Detalles de la cuota
                </Typography>

                <dl className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <dt className="typography--body-sm text-muted">Cuota</dt>

                    <dd className="typography--body-sm font-medium tabular-nums">
                      {installment.installment_number} de{' '}
                      {installment.installment_count}
                    </dd>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <dt className="typography--body-sm text-muted">
                      Vencimiento
                    </dt>

                    <dd className="typography--body-sm text-right font-medium tabular-nums">
                      <time dateTime={installment.due_date}>
                        {formatDateLong(installment.due_date)}
                      </time>
                    </dd>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <dt className="typography--body-sm text-muted">
                      Fecha de registro
                    </dt>

                    <dd className="typography--body-sm font-medium">Hoy</dd>
                  </div>
                </dl>
              </div>

              <div className="flex items-start gap-2.5">
                <IconInfoCircle
                  size={18}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0 text-muted"
                  aria-hidden="true"
                />

                <div className="min-w-0 space-y-1">
                  <Typography type="body-sm" weight="medium">
                    Registra solo movimientos que ya se realizaron.
                  </Typography>

                  <Typography type="body-xs" color="muted">
                    Se guardará con la fecha de hoy y no podrás editarlo.
                    LuzVerde no transfiere dinero.
                  </Typography>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3"
                >
                  <IconAlertCircle
                    size={18}
                    strokeWidth={1.75}
                    className="mt-0.5 shrink-0 text-red-600"
                    aria-hidden="true"
                  />

                  <Typography
                    type="body-sm"
                    className="wrap-break-word text-red-600"
                  >
                    {error}
                  </Typography>
                </div>
              )}
            </Modal.Body>

            <Modal.Footer className="grid grid-cols-2 gap-2 border-t border-border pt-4 sm:flex sm:justify-end">
              <Button
                type="button"
                variant="outline"
                className="min-h-11 w-full sm:w-auto"
                isDisabled={isPending}
                onPress={() => handleOpenChange(false)}
              >
                Cancelar
              </Button>

              <Button
                type="button"
                variant="primary"
                className="min-h-11 w-full sm:w-auto"
                isPending={isPending}
                isDisabled={isPending || completed}
                onPress={handlePayment}
              >
                {isPending ? (
                  <Spinner size="sm" color="current" aria-hidden="true" />
                ) : (
                  <IconCheck size={18} strokeWidth={1.75} aria-hidden="true" />
                )}

                {isPending ? 'Registrando…' : 'Confirmar'}
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </>
  );
};
