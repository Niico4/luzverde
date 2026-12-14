'use client';

import { AlertDialog, Button, Spinner, Typography, toast } from '@heroui/react';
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

          toast.success(result.message ?? 'Pago registrado correctamente.');
        }
      } catch (error) {
        unstable_rethrow(error);

        setError(
          'No pudimos confirmar el resultado del registro. Verifica el estado de la cuota o vuelve a intentar la misma operación.',
        );
      }
    });
  };

  return (
    <AlertDialog isOpen={isOpen} onOpenChange={handleOpenChange}>
      <Button
        type="button"
        variant="primary"
        size="md"
        fullWidth
        isDisabled={isPending || completed}
      >
        <IconCheck size={18} strokeWidth={1.75} aria-hidden="true" />
        Registrar pago
      </Button>

      <AlertDialog.Backdrop
        isDismissable={false}
        isKeyboardDismissDisabled={isPending}
      >
        <AlertDialog.Container placement="auto" size="md">
          <AlertDialog.Dialog aria-describedby={descriptionId}>
            <AlertDialog.Header>
              <AlertDialog.Icon className="bg-accent/10 text-accent">
                <IconWallet size={24} strokeWidth={1.75} aria-hidden="true" />
              </AlertDialog.Icon>

              <AlertDialog.Heading>Registrar pago</AlertDialog.Heading>
            </AlertDialog.Header>

            <AlertDialog.Body className="space-y-4">
              <Typography
                id={descriptionId}
                type="body-sm"
                color="muted"
                className="wrap-break-word"
              >
                Confirma el pago de la siguiente cuota de{' '}
                <strong className="font-medium text-foreground">
                  {installment.title}
                </strong>
                .
              </Typography>

              <div className="min-w-0 space-y-3 rounded-xl border border-border bg-surface p-4">
                <div className="space-y-1">
                  <Typography type="body-sm" color="muted">
                    Importe de la cuota
                  </Typography>

                  <Typography
                    type="h2"
                    className="wrap-break-word tabular-nums"
                  >
                    {formatCOPDecimal(installment.total_amount)}
                  </Typography>
                </div>

                <dl className="space-y-3 border-t border-border pt-3">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="typography--body-sm text-muted">Cuota</dt>

                    <dd className="typography--body-sm font-medium tabular-nums">
                      {installment.installment_number} de{' '}
                      {installment.installment_count}
                    </dd>
                  </div>

                  <div className="flex items-start justify-between gap-3">
                    <dt className="typography--body-sm text-muted">
                      Vencimiento
                    </dt>

                    <dd className="typography--body-sm text-right font-medium tabular-nums">
                      <time dateTime={installment.due_date}>
                        {formatDateLong(installment.due_date)}
                      </time>
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <dt className="typography--body-sm text-muted">
                      Fecha de registro
                    </dt>

                    <dd className="typography--body-sm font-medium">Hoy</dd>
                  </div>
                </dl>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 p-3">
                <IconInfoCircle
                  size={18}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0 text-amber-600"
                  aria-hidden="true"
                />

                <div className="min-w-0 space-y-1">
                  <Typography
                    type="body-sm"
                    weight="medium"
                    className="text-amber-600"
                  >
                    Confirma únicamente si ya realizaste el pago.
                  </Typography>

                  <Typography type="body-xs" color="muted">
                    LuzVerde registra el movimiento en tu historial financiero,
                    pero no transfiere dinero. Una vez registrado, el pago no se
                    puede editar.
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
            </AlertDialog.Body>

            <AlertDialog.Footer>
              <Button
                type="button"
                slot="close"
                variant="outline"
                isDisabled={isPending}
                autoFocus
              >
                Cancelar
              </Button>

              <Button
                type="button"
                variant="primary"
                isPending={isPending}
                isDisabled={isPending || completed}
                onPress={handlePayment}
              >
                {isPending ? (
                  <Spinner size="sm" color="current" aria-hidden="true" />
                ) : (
                  <IconCheck size={18} strokeWidth={1.75} aria-hidden="true" />
                )}

                {isPending ? 'Registrando…' : 'Confirmar pago'}
              </Button>
            </AlertDialog.Footer>
          </AlertDialog.Dialog>
        </AlertDialog.Container>
      </AlertDialog.Backdrop>
    </AlertDialog>
  );
};
