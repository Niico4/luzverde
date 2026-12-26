'use client';

import { Button, Modal, Spinner, Typography, toast } from '@heroui/react';
import {
  IconAlertCircle,
  IconCheck,
  IconCircleCheck,
  IconInfoCircle,
  IconRepeat,
} from '@tabler/icons-react';
import type { Route } from 'next';
import { unstable_rethrow, useRouter } from 'next/navigation';
import { useId, useRef, useState, useTransition } from 'react';

import { endIncomeRecurrenceAction } from '../actions';

interface EndIncomeRecurrenceDialogProps {
  back: Route;
  income: {
    id: string;
    title: string;
  };
}

export const EndIncomeRecurrenceDialog = ({
  income,
  back,
}: EndIncomeRecurrenceDialogProps) => {
  const router = useRouter();
  const descriptionId = useId();

  const [isOpen, setIsOpen] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isPending, startTransition] = useTransition();
  const submitting = useRef(false);

  const handleOpenChange = (open: boolean) => {
    if (isPending || submitting.current) return;

    if (!uncertain) {
      setError(null);
    }

    setIsOpen(open);
  };

  const handleEndRecurrence = () => {
    if (isPending || completed || submitting.current) return;

    submitting.current = true;
    setError(null);

    startTransition(async () => {
      try {
        const result = await endIncomeRecurrenceAction(income.id);

        if (result.status === 'error') {
          if (result.uncertain) {
            setUncertain(true);
          }

          setError(result.message ?? 'No pudimos finalizar la recurrencia.');

          return;
        }

        if (result.status === 'success') {
          setCompleted(true);
          setUncertain(false);
          setIsOpen(false);

          toast.success(
            result.message ?? 'Recurrencia finalizada correctamente.',
          );

          if (result.rootDeleted) {
            router.replace(back);
          }

          return;
        }

        throw new Error('Unexpected recurrence action result');
      } catch (error) {
        unstable_rethrow(error);

        setUncertain(true);

        setError(
          'No pudimos confirmar el cierre. Puedes reintentar para consultar el resultado sin repetir la operación.',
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
        variant="outline"
        size="md"
        fullWidth
        isDisabled={isPending || completed}
        onPress={() => handleOpenChange(true)}
      >
        <IconRepeat size={18} strokeWidth={1.75} aria-hidden="true" />

        {completed ? 'Recurrencia finalizada' : 'Finalizar recurrencia'}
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
              <Modal.Icon className="bg-warning/10 text-amber-600">
                <IconRepeat size={24} strokeWidth={1.75} aria-hidden="true" />
              </Modal.Icon>

              <Modal.Heading>Finalizar recurrencia</Modal.Heading>

              <Typography
                id={descriptionId}
                type="body-sm"
                color="muted"
                className="wrap-break-word"
              >
                Dejarán de generarse nuevos ingresos de{' '}
                <strong className="font-medium text-foreground">
                  {income.title}
                </strong>
                .
              </Typography>
            </Modal.Header>

            <Modal.Body className="min-h-0 space-y-5 overflow-y-auto">
              <div className="space-y-3 rounded-xl bg-surface-secondary p-3.5">
                <Typography type="body-sm" weight="medium">
                  ¿Qué sucederá con tus ingresos?
                </Typography>

                <div className="flex items-start gap-3">
                  <IconCircleCheck
                    size={19}
                    strokeWidth={1.75}
                    className="mt-0.5 shrink-0 text-success"
                    aria-hidden="true"
                  />

                  <div className="min-w-0 space-y-1">
                    <Typography type="body-sm" weight="medium">
                      Ingresos recibidos y vencidos
                    </Typography>

                    <Typography type="body-xs" color="muted">
                      Se conservarán en tu historial financiero.
                    </Typography>
                  </div>
                </div>

                <div className="flex items-start gap-3 border-t border-border pt-3">
                  <IconAlertCircle
                    size={19}
                    strokeWidth={1.75}
                    className="mt-0.5 shrink-0 text-amber-600"
                    aria-hidden="true"
                  />

                  <div className="min-w-0 space-y-1">
                    <Typography type="body-sm" weight="medium">
                      Próximas ocurrencias pendientes
                    </Typography>

                    <Typography type="body-xs" color="muted">
                      Se eliminarán las ocurrencias pendientes desde hoy. Si el
                      ingreso original está pendiente y tiene fecha futura,
                      también se eliminará.
                    </Typography>
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <IconInfoCircle
                  size={18}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0 text-muted"
                  aria-hidden="true"
                />

                <Typography type="body-xs" color="muted">
                  Esta acción detiene la serie y no se puede deshacer. Los
                  ingresos que se conservan seguirán disponibles para consulta.
                </Typography>
              </div>

              {uncertain && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <Typography
                    type="body-sm"
                    weight="medium"
                    className="text-amber-700"
                  >
                    El resultado del cierre aún no está confirmado.
                  </Typography>

                  <Typography type="body-xs" className="mt-1 text-amber-700">
                    Reintentar consultará el resultado de la misma operación. No
                    iniciará un cierre diferente.
                  </Typography>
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
                {uncertain ? 'Cerrar' : 'Cancelar'}
              </Button>

              <Button
                type="button"
                variant="danger"
                className="min-h-11 w-full sm:w-auto"
                isPending={isPending}
                isDisabled={isPending || completed}
                onPress={handleEndRecurrence}
              >
                {isPending ? (
                  <Spinner size="sm" color="current" aria-hidden="true" />
                ) : (
                  <IconCheck size={18} strokeWidth={1.75} aria-hidden="true" />
                )}

                {isPending
                  ? 'Finalizando…'
                  : uncertain
                    ? 'Reintentar'
                    : 'Finalizar'}
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </>
  );
};
