'use client';

import {
  Button,
  Description,
  FieldError,
  Input,
  Label,
  Modal,
  Spinner,
  TextField,
  Typography,
  toast,
} from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  IconAlertCircle,
  IconCheck,
  IconInfoCircle,
  IconWallet,
} from '@tabler/icons-react';
import { unstable_rethrow } from 'next/navigation';
import { useId, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import type { z } from 'zod';

import { formatCOPDecimal } from '@/lib/money';

import { settleCreditAction } from '../actions';
import { settleCreditSchema } from '../schema';

const settlementFormSchema = settleCreditSchema.pick({
  amount: true,
});

type SettlementInput = z.input<typeof settlementFormSchema>;
type SettlementOutput = z.output<typeof settlementFormSchema>;
type SettlementPayload = z.output<typeof settleCreditSchema>;

interface SettleCreditDialogProps {
  creditId: string;
  title: string;
  quote: {
    principal_remaining: string | null;
    contractual_remaining: string;
  };
  installmentCount: number;
}

export const SettleCreditDialog = ({
  creditId,
  title,
  quote,
  installmentCount,
}: SettleCreditDialogProps) => {
  const descriptionId = useId();
  const attemptRef = useRef<SettlementPayload | null>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [uncertain, setUncertain] = useState(false);

  const {
    control,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<SettlementInput, unknown, SettlementOutput>({
    resolver: zodResolver(settlementFormSchema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: {
      amount: '',
    },
  });

  const previousAttempt = attemptRef.current;

  const displayedQuote =
    uncertain && previousAttempt
      ? {
          principal_remaining: previousAttempt.principalRemaining,
          contractual_remaining: previousAttempt.contractualRemaining,
        }
      : quote;

  const handleOpenChange = (open: boolean) => {
    if (isSubmitting || (open && completed)) return;

    if (!uncertain) {
      clearErrors('root.server');
    }

    setIsOpen(open);
  };

  const onSubmit = async (values: SettlementOutput) => {
    if (completed) return;

    clearErrors('root.server');

    const previous = attemptRef.current;

    const isSameAttempt =
      previous?.creditId === creditId &&
      previous.amount === values.amount &&
      previous.principalRemaining === quote.principal_remaining &&
      previous.contractualRemaining === quote.contractual_remaining;

    const payload: SettlementPayload =
      previous && (uncertain || isSameAttempt)
        ? previous
        : {
            creditId,
            idempotencyKey: crypto.randomUUID(),
            amount: values.amount,
            principalRemaining: quote.principal_remaining,
            contractualRemaining: quote.contractual_remaining,
          };

    attemptRef.current = payload;

    try {
      const result = await settleCreditAction(payload);

      if (result.status === 'error') {
        setError('root.server', {
          message: result.message ?? 'No pudimos liquidar el crédito.',
        });

        return;
      }

      if (result.status === 'success') {
        setCompleted(true);
        setUncertain(false);
        setIsOpen(false);
        attemptRef.current = null;

        toast.success('Crédito liquidado correctamente.');
        return;
      }

      throw new Error('Unexpected credit settlement result');
    } catch (error) {
      unstable_rethrow(error);

      setUncertain(true);

      setError('root.server', {
        message:
          'No pudimos confirmar el resultado de la liquidación. Verifica el estado del crédito o vuelve a intentar la misma operación.',
      });
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="md"
        fullWidth
        isDisabled={completed || isSubmitting}
        onPress={() => handleOpenChange(true)}
      >
        <IconWallet size={18} strokeWidth={1.75} aria-hidden="true" />
        Liquidar anticipadamente
      </Button>

      <Modal.Backdrop
        isOpen={isOpen}
        onOpenChange={handleOpenChange}
        isDismissable={false}
        isKeyboardDismissDisabled={isSubmitting}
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

              <Modal.Heading>Liquidar crédito</Modal.Heading>

              <Typography
                id={descriptionId}
                type="body-sm"
                color="muted"
                className="wrap-break-word"
              >
                Registra el pago con el que finalizarás{' '}
                <strong className="font-medium text-foreground">{title}</strong>
                .
              </Typography>
            </Modal.Header>

            <form
              noValidate
              onSubmit={handleSubmit(onSubmit)}
              className="flex min-h-0 min-w-0 flex-col"
            >
              <Modal.Body className="min-h-0 space-y-5 overflow-y-auto">
                <div className="min-w-0 space-y-1">
                  <Typography type="body-sm" color="muted">
                    Saldo contractual pendiente
                  </Typography>

                  <Typography
                    type="h2"
                    weight="semibold"
                    className="wrap-anywhere tabular-nums"
                  >
                    {formatCOPDecimal(displayedQuote.contractual_remaining)}
                  </Typography>
                </div>

                <div className="space-y-3 rounded-xl bg-surface-secondary p-3.5">
                  <Typography type="body-sm" weight="medium">
                    Detalles de la liquidación
                  </Typography>

                  <dl className="space-y-2.5">
                    {displayedQuote.principal_remaining !== null && (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <dt className="typography--body-sm text-muted">
                          Capital pendiente
                        </dt>

                        <dd className="typography--body-sm font-medium tabular-nums">
                          {formatCOPDecimal(displayedQuote.principal_remaining)}
                        </dd>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <dt className="typography--body-sm text-muted">
                        Cuotas pendientes
                      </dt>

                      <dd className="typography--body-sm font-medium tabular-nums">
                        {installmentCount}
                      </dd>
                    </div>
                  </dl>
                </div>

                <Controller
                  name="amount"
                  control={control}
                  render={({ field, fieldState }) => (
                    <TextField
                      name={field.name}
                      value={String(field.value ?? '')}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      isRequired
                      isDisabled={isSubmitting || completed}
                      isReadOnly={uncertain}
                      isInvalid={fieldState.invalid}
                      validationBehavior="aria"
                      className="w-full"
                    >
                      <Label>Importe pagado (COP)</Label>

                      <Input
                        ref={field.ref}
                        type="text"
                        inputMode="decimal"
                        variant="secondary"
                        placeholder="Ej. 3300000"
                        className="w-full tabular-nums"
                      />

                      <Description>
                        Ingresa el importe que realmente pagaste para liquidar
                        el crédito.
                      </Description>

                      <FieldError>{fieldState.error?.message}</FieldError>
                    </TextField>
                  )}
                />

                <div className="flex items-start gap-2.5">
                  <IconInfoCircle
                    size={18}
                    strokeWidth={1.75}
                    className="mt-0.5 shrink-0 text-muted"
                    aria-hidden="true"
                  />

                  <div className="min-w-0 space-y-1">
                    <Typography type="body-sm" weight="medium">
                      Este cambio finalizará el crédito.
                    </Typography>

                    <Typography type="body-xs" color="muted">
                      Se registrará un único pago y todas las cuotas pendientes
                      quedarán liquidadas. El calendario original se conservará.
                    </Typography>
                  </div>
                </div>

                {errors.root?.server?.message && (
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
                      {errors.root.server.message}
                    </Typography>
                  </div>
                )}
              </Modal.Body>

              <Modal.Footer className="grid grid-cols-2 gap-2 border-t border-border pt-4 sm:flex sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 w-full sm:w-auto"
                  isDisabled={isSubmitting}
                  onPress={() => handleOpenChange(false)}
                >
                  {uncertain ? 'Cerrar' : 'Cancelar'}
                </Button>

                <Button
                  type="submit"
                  variant="primary"
                  className="min-h-11 w-full sm:w-auto"
                  isPending={isSubmitting}
                  isDisabled={isSubmitting || completed}
                >
                  {isSubmitting ? (
                    <Spinner size="sm" color="current" aria-hidden="true" />
                  ) : (
                    <IconCheck
                      size={18}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  )}

                  {isSubmitting
                    ? 'Liquidando…'
                    : uncertain
                      ? 'Reintentar'
                      : 'Confirmar'}
                </Button>
              </Modal.Footer>
            </form>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </>
  );
};
