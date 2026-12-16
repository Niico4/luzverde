'use client';

import { AlertDialog, Button, Spinner, Typography, toast } from '@heroui/react';
import {
  IconArrowDownLeft,
  IconCheck,
  IconCircleCheck,
} from '@tabler/icons-react';
import { unstable_rethrow, useRouter } from 'next/navigation';
import { useId, useState, useTransition } from 'react';

import { formatCOPDecimal } from '@/lib/money';

import { receiveIncomeAction } from '../actions';

interface ReceiveIncomeDialogProps {
  income: {
    id: string;
    title: string;
    amount: string;
  };
}

export const ReceiveIncomeDialog = ({ income }: ReceiveIncomeDialogProps) => {
  const router = useRouter();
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

  const handleReceive = () => {
    if (isPending || completed || uncertain) return;

    setError(null);

    startTransition(async () => {
      try {
        const result = await receiveIncomeAction(income.id);

        if (result.status === 'error') {
          setError(result.message ?? 'No pudimos registrar el ingreso.');

          return;
        }

        if (result.status === 'success') {
          setCompleted(true);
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
          'No pudimos confirmar la recepción. Actualiza la página y verifica el estado del ingreso antes de volver a intentarlo.',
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

        {completed
          ? 'Ingreso recibido'
          : uncertain
            ? 'Verificar recepción'
            : 'Registrar ingreso recibido'}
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
              <AlertDialog.Icon status="accent">
                <IconArrowDownLeft
                  size={26}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </AlertDialog.Icon>

              <AlertDialog.Heading>
                ¿Registrar ingreso recibido?
              </AlertDialog.Heading>
            </AlertDialog.Header>

            <AlertDialog.Body className="space-y-4">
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

              <div className="space-y-2 rounded-xl border border-border bg-surface-secondary p-4">
                <Typography type="body-sm" color="muted">
                  Importe recibido
                </Typography>

                <p className="typography--h2 font-semibold wrap-anywhere tabular-nums">
                  {formatCOPDecimal(income.amount)}
                </p>
              </div>

              <div className="flex items-start gap-2.5 text-muted">
                <IconCircleCheck
                  size={18}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0"
                  aria-hidden="true"
                />

                <Typography type="body-xs" color="muted">
                  El ingreso se registrará como recibido y actualizará tus
                  métricas financieras.
                </Typography>
              </div>

              {error && (
                <p
                  role="alert"
                  className="typography--body-sm wrap-break-word text-red-600"
                >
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
                variant="primary"
                isPending={isPending}
                isDisabled={isPending || completed || uncertain}
                onPress={handleReceive}
              >
                {isPending ? (
                  <Spinner size="sm" color="current" aria-hidden="true" />
                ) : (
                  <IconCheck size={18} strokeWidth={1.75} aria-hidden="true" />
                )}

                {isPending ? 'Registrando…' : 'Confirmar recepción'}
              </Button>
            </AlertDialog.Footer>
          </AlertDialog.Dialog>
        </AlertDialog.Container>
      </AlertDialog.Backdrop>
    </>
  );
};
