'use client';

import { Button, Modal, Spinner, Typography, toast } from '@heroui/react';
import {
  IconAlertCircle,
  IconArrowDownLeft,
  IconCheck,
  IconCircleCheck,
  IconRefresh,
} from '@tabler/icons-react';
import { unstable_rethrow, useRouter } from 'next/navigation';
import { useId, useRef, useState, useTransition } from 'react';

import { formatCOPDecimal } from '@/lib/money';

import { receiveIncomeAction } from '../actions';

interface ReceiveIncomeDialogProps {
  income: {
    id: string;
    title: string;
    amount: string;
  };
}

interface ReceiveAttempt {
  id: string;
  expectedAmount: string;
  idempotencyKey: string;
}

export const ReceiveIncomeDialog = ({ income }: ReceiveIncomeDialogProps) => {
  const router = useRouter();
  const descriptionId = useId();

  const [isOpen, setIsOpen] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const submitting = useRef(false);
  const attempt = useRef<ReceiveAttempt | null>(null);

  const handleOpenChange = (open: boolean) => {
    if (submitting.current || isPending) return;

    if (!uncertain && !needsRefresh) {
      setError(null);
    }

    setIsOpen(open);
  };

  const handleReceive = () => {
    if (submitting.current || isPending || completed || needsRefresh) {
      return;
    }

    setError(null);

    // Conservamos el mismo payload para los reintentos.
    const payload = attempt.current ?? {
      id: income.id,
      expectedAmount: income.amount,
      idempotencyKey: crypto.randomUUID(),
    };

    attempt.current = payload;
    submitting.current = true;

    startTransition(async () => {
      try {
        const result = await receiveIncomeAction(payload);

        if (result.status === 'error') {
          if (result.reason === 'uncertain') {
            setUncertain(true);
            setError(
              'No pudimos confirmar la recepción. Puedes reintentar la misma solicitud sin cambiar el importe.',
            );
            return;
          }

          if (result.reason === 'refresh') {
            setNeedsRefresh(true);
            setUncertain(false);
          }

          setError(result.message ?? 'No pudimos registrar el ingreso.');

          return;
        }

        if (result.status === 'success') {
          setCompleted(true);
          setUncertain(false);
          setIsOpen(false);

          toast.success('Ingreso registrado como recibido.');

          router.refresh();
          return;
        }

        throw new Error('Unexpected receive income result');
      } catch (error) {
        unstable_rethrow(error);

        setUncertain(true);

        setError(
          'No pudimos confirmar la recepción. Puedes reintentar la misma solicitud sin cambiar el importe.',
        );
      } finally {
        submitting.current = false;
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

        {completed
          ? 'Ingreso recibido'
          : needsRefresh
            ? 'Actualizar ingreso'
            : uncertain
              ? 'Verificar recepción'
              : 'Registrar ingreso recibido'}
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
                <IconArrowDownLeft
                  size={24}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </Modal.Icon>

              <Modal.Heading>Registrar ingreso recibido</Modal.Heading>

              <Typography
                id={descriptionId}
                type="body-sm"
                color="muted"
                className="wrap-break-word"
              >
                Confirma que ya recibiste el dinero correspondiente a{' '}
                <strong className="font-medium text-foreground">
                  {income.title}
                </strong>
                .
              </Typography>
            </Modal.Header>

            <Modal.Body className="min-h-0 space-y-5 overflow-y-auto">
              <div className="min-w-0 space-y-1">
                <Typography type="body-sm" color="muted">
                  Importe recibido
                </Typography>

                <Typography
                  type="h2"
                  weight="semibold"
                  className="wrap-anywhere tabular-nums"
                >
                  {formatCOPDecimal(
                    attempt.current?.expectedAmount ?? income.amount,
                  )}
                </Typography>
              </div>

              <div className="flex items-start gap-3 rounded-xl bg-surface-secondary p-3.5">
                <IconCircleCheck
                  size={20}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0 text-success"
                  aria-hidden="true"
                />

                <div className="min-w-0 space-y-1">
                  <Typography type="body-sm" weight="medium">
                    ¿Qué sucederá al confirmar?
                  </Typography>

                  <Typography type="body-xs" color="muted">
                    El ingreso quedará registrado como recibido y se incluirá en
                    tus totales reales y métricas financieras.
                  </Typography>
                </div>
              </div>

              {needsRefresh && (
                <div className="flex items-start gap-2.5 rounded-xl bg-surface-secondary p-3.5">
                  <IconRefresh
                    size={19}
                    strokeWidth={1.75}
                    className="mt-0.5 shrink-0 text-muted"
                    aria-hidden="true"
                  />

                  <div className="min-w-0 space-y-1">
                    <Typography type="body-sm" weight="medium">
                      Los datos del ingreso cambiaron
                    </Typography>

                    <Typography type="body-xs" color="muted">
                      Actualiza la página para consultar la información vigente
                      antes de intentar otra operación.
                    </Typography>
                  </div>
                </div>
              )}

              {uncertain && !needsRefresh && (
                <div className="flex items-start gap-2.5 rounded-xl bg-surface-secondary p-3.5">
                  <IconAlertCircle
                    size={19}
                    strokeWidth={1.75}
                    className="mt-0.5 shrink-0 text-amber-600"
                    aria-hidden="true"
                  />

                  <div className="min-w-0 space-y-1">
                    <Typography type="body-sm" weight="medium">
                      Recepción pendiente de verificación
                    </Typography>

                    <Typography type="body-xs" color="muted">
                      Reintentar conserva el importe y la solicitud original
                      para evitar registros duplicados.
                    </Typography>
                  </div>
                </div>
              )}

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

                  <p className="typography--body-sm wrap-break-word text-red-600">
                    {error}
                  </p>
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
                autoFocus
              >
                {uncertain || needsRefresh ? 'Cerrar' : 'Cancelar'}
              </Button>

              <Button
                type="button"
                variant="primary"
                className="min-h-11 w-full sm:w-auto"
                isPending={isPending}
                isDisabled={isPending || completed}
                onPress={
                  needsRefresh ? () => window.location.reload() : handleReceive
                }
              >
                {isPending ? (
                  <Spinner size="sm" color="current" aria-hidden="true" />
                ) : needsRefresh ? (
                  <IconRefresh
                    size={18}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                ) : (
                  <IconCheck size={18} strokeWidth={1.75} aria-hidden="true" />
                )}

                {isPending
                  ? 'Registrando…'
                  : needsRefresh
                    ? 'Actualizar'
                    : uncertain
                      ? 'Reintentar'
                      : 'Confirmar'}
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </>
  );
};
