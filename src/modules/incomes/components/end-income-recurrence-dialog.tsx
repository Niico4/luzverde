'use client';

import { AlertDialog, Button, Spinner, Typography, toast } from '@heroui/react';
import {
  IconCircleCheck,
  IconInfoCircle,
  IconRepeat,
} from '@tabler/icons-react';
import { unstable_rethrow } from 'next/navigation';
import { useId, useState, useTransition } from 'react';

import { endIncomeRecurrenceAction } from '../actions';

interface EndIncomeRecurrenceDialogProps {
  income: {
    id: string;
    title: string;
  };
}

export const EndIncomeRecurrenceDialog = ({
  income,
}: EndIncomeRecurrenceDialogProps) => {
  const descriptionId = useId();

  const [isOpen, setIsOpen] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleOpenChange = (open: boolean) => {
    if (isPending) return;

    if (!uncertain) {
      setError(null);
    }

    setIsOpen(open);
  };

  const handleEndRecurrence = () => {
    if (isPending || completed || uncertain) return;

    setError(null);

    startTransition(async () => {
      try {
        const result = await endIncomeRecurrenceAction(income.id);

        if (result.status === 'error') {
          setError(result.message ?? 'No pudimos finalizar la recurrencia.');

          return;
        }

        if (result.status === 'success') {
          setCompleted(true);
          setIsOpen(false);

          toast.success('Recurrencia finalizada correctamente.');

          return;
        }

        throw new Error('Unexpected recurrence action result');
      } catch (error) {
        unstable_rethrow(error);

        setUncertain(true);

        setError(
          'No pudimos confirmar el resultado. Actualiza la página y verifica el estado de la recurrencia.',
        );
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

      <AlertDialog.Backdrop
        isOpen={isOpen}
        onOpenChange={handleOpenChange}
        isDismissable={false}
        isKeyboardDismissDisabled={isPending}
      >
        <AlertDialog.Container placement="auto" size="sm">
          <AlertDialog.Dialog aria-describedby={descriptionId}>
            <AlertDialog.Header>
              <AlertDialog.Icon status="warning">
                <IconRepeat size={24} strokeWidth={1.75} aria-hidden="true" />
              </AlertDialog.Icon>

              <AlertDialog.Heading>¿Finalizar recurrencia?</AlertDialog.Heading>
            </AlertDialog.Header>

            <AlertDialog.Body className="space-y-4">
              <Typography
                id={descriptionId}
                type="body-sm"
                color="muted"
                className="wrap-break-word"
              >
                Dejarán de generarse nuevos ingresos correspondientes a{' '}
                <strong className="font-medium text-foreground">
                  {income.title}
                </strong>
                .
              </Typography>

              <div className="space-y-3 rounded-xl border border-border bg-surface p-3">
                <div className="flex items-start gap-2.5">
                  <IconCircleCheck
                    size={18}
                    strokeWidth={1.75}
                    className="mt-0.5 shrink-0 text-success"
                    aria-hidden="true"
                  />

                  <div className="min-w-0 space-y-1">
                    <Typography type="body-sm" weight="medium">
                      Ingresos recibidos
                    </Typography>

                    <Typography type="body-xs" color="muted">
                      Se conservarán en tu historial financiero.
                    </Typography>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 border-t border-border pt-3">
                  <IconInfoCircle
                    size={18}
                    strokeWidth={1.75}
                    className="mt-0.5 shrink-0 text-amber-600"
                    aria-hidden="true"
                  />

                  <div className="min-w-0 space-y-1">
                    <Typography type="body-sm" weight="medium">
                      Próximas ocurrencias
                    </Typography>

                    <Typography type="body-xs" color="muted">
                      Se retirarán las ocurrencias pendientes de la serie.
                    </Typography>
                  </div>
                </div>
              </div>

              {error && (
                <p role="alert" className="typography--body-sm text-red-600">
                  {error}
                </p>
              )}
            </AlertDialog.Body>

            <AlertDialog.Footer>
              <Button
                type="button"
                variant="outline"
                isDisabled={isPending}
                onPress={() => handleOpenChange(false)}
                autoFocus
              >
                {uncertain ? 'Cerrar' : 'Cancelar'}
              </Button>

              <Button
                type="button"
                variant="danger"
                isPending={isPending}
                isDisabled={isPending || completed || uncertain}
                onPress={handleEndRecurrence}
              >
                {isPending ? (
                  <Spinner size="sm" color="current" aria-hidden="true" />
                ) : (
                  <IconRepeat size={18} strokeWidth={1.75} aria-hidden="true" />
                )}

                {isPending ? 'Finalizando…' : 'Finalizar recurrencia'}
              </Button>
            </AlertDialog.Footer>
          </AlertDialog.Dialog>
        </AlertDialog.Container>
      </AlertDialog.Backdrop>
    </>
  );
};
