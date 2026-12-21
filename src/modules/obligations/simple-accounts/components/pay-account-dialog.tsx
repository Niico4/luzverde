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
  IconArrowDownLeft,
  IconArrowUpRight,
  IconCheck,
  IconInfoCircle,
} from '@tabler/icons-react';
import { unstable_rethrow } from 'next/navigation';
import { useId, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import type { z } from 'zod';

import { formatAmountInput, formatCOPDecimal, money } from '@/lib/money';

import { payAccountAction } from '../actions';
import { payAccountSchema } from '../schema';

const paymentFormSchema = payAccountSchema.pick({
  amount: true,
});

type PaymentInput = z.input<typeof paymentFormSchema>;
type PaymentOutput = z.output<typeof paymentFormSchema>;

interface PaymentAttempt {
  payload: {
    accountId: string;
    amount: string;
    idempotencyKey: string;
  };
  balance: string;
}

interface PayAccountDialogProps {
  account: {
    id: string;
    title: string;
    remaining_balance: string;
    type: string;
  };
}

export const PayAccountDialog = ({ account }: PayAccountDialogProps) => {
  const descriptionId = useId();
  const attemptRef = useRef<PaymentAttempt | null>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [expectedBalance, setExpectedBalance] = useState<string | null>(null);

  const receivable = account.type === 'ACCOUNT_RECEIVABLE';
  const kind = receivable ? 'cobro' : 'pago';
  const label = `Registrar ${kind}`;

  const DirectionIcon = receivable ? IconArrowDownLeft : IconArrowUpRight;

  const balance = money(account.remaining_balance);

  const waitingForBalance =
    expectedBalance !== null && balance.gt(expectedBalance);

  const {
    control,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PaymentInput, unknown, PaymentOutput>({
    resolver: zodResolver(paymentFormSchema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: {
      amount: formatAmountInput(account.remaining_balance),
    },
  });

  const amount = useWatch({
    control,
    name: 'amount',
  });

  const parsed = paymentFormSchema.safeParse({ amount });

  const paymentAmount = parsed.success ? money(parsed.data.amount) : null;

  const validAmount = paymentAmount?.gt(0) && paymentAmount.lte(balance);

  const preview =
    validAmount && paymentAmount !== null && balance.gt(0)
      ? {
          remaining: balance.minus(paymentAmount),
          progress: paymentAmount.div(balance).mul(100).toNumber(),
        }
      : null;

  const coversBalance = preview?.remaining.eq(0) ?? false;

  const handleOpenChange = (open: boolean) => {
    if (isSubmitting) return;
    if (open && waitingForBalance) return;

    if (!uncertain) {
      clearErrors();

      if (open) {
        setExpectedBalance(null);

        reset({
          amount: formatAmountInput(account.remaining_balance),
        });
      }
    }

    setIsOpen(open);
  };

  const handleFullBalance = () => {
    if (isSubmitting || uncertain || waitingForBalance) return;

    setValue('amount', formatAmountInput(account.remaining_balance), {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  const onSubmit = async (values: PaymentOutput) => {
    if (waitingForBalance) return;

    clearErrors('root.server');

    const submittedAmount = money(values.amount);

    if (!uncertain && submittedAmount.gt(balance)) {
      setError(
        'amount',
        {
          type: 'validate',
          message: 'El importe no puede superar el saldo pendiente.',
        },
        {
          shouldFocus: true,
        },
      );

      return;
    }

    const previous = attemptRef.current;

    const isSameAttempt =
      previous?.payload.accountId === account.id &&
      previous.payload.amount === values.amount;

    const attempt: PaymentAttempt =
      previous && (uncertain || isSameAttempt)
        ? previous
        : {
            payload: {
              accountId: account.id,
              amount: values.amount,
              idempotencyKey: crypto.randomUUID(),
            },
            balance: balance.toFixed(2),
          };

    attemptRef.current = attempt;

    try {
      const result = await payAccountAction(attempt.payload);

      if (result.status === 'error') {
        const fieldError = result.fieldErrors?.amount?.[0];

        if (fieldError && !uncertain) {
          setError(
            'amount',
            {
              type: 'server',
              message: fieldError,
            },
            {
              shouldFocus: true,
            },
          );

          return;
        }

        setError('root.server', {
          message: result.message ?? `No pudimos registrar el ${kind}.`,
        });

        return;
      }

      if (result.status === 'success') {
        const nextBalance = money(attempt.balance)
          .minus(attempt.payload.amount)
          .toFixed(2);

        setExpectedBalance(nextBalance);

        attemptRef.current = null;

        setUncertain(false);
        setIsOpen(false);

        toast.success(
          receivable
            ? 'Cobro registrado correctamente.'
            : 'Pago registrado correctamente.',
        );

        return;
      }

      throw new Error('Unexpected payment action result');
    } catch (error) {
      unstable_rethrow(error);

      setUncertain(true);

      setError('root.server', {
        message:
          `No pudimos confirmar el resultado del ${kind}. ` +
          'Verifica el estado de la cuenta o vuelve a intentar la misma operación.',
      });
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="primary"
        size="md"
        fullWidth
        isDisabled={isSubmitting || waitingForBalance || balance.lte(0)}
        onPress={() => handleOpenChange(true)}
      >
        {waitingForBalance ? (
          <Spinner size="sm" color="current" aria-hidden="true" />
        ) : (
          <DirectionIcon size={18} strokeWidth={1.75} aria-hidden="true" />
        )}

        {waitingForBalance ? 'Actualizando saldo…' : label}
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
                <DirectionIcon
                  size={24}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </Modal.Icon>

              <Modal.Heading>{label}</Modal.Heading>

              <Typography
                id={descriptionId}
                type="body-sm"
                color="muted"
                className="wrap-break-word"
              >
                Registra un movimiento de{' '}
                <strong className="font-medium text-foreground">
                  {account.title}
                </strong>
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
                    {receivable ? 'Saldo por cobrar' : 'Saldo pendiente'}
                  </Typography>

                  <Typography
                    type="h2"
                    weight="semibold"
                    className="wrap-anywhere tabular-nums"
                  >
                    {formatCOPDecimal(account.remaining_balance)}
                  </Typography>
                </div>

                <div className="space-y-2">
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
                        isReadOnly={isSubmitting || uncertain}
                        isInvalid={fieldState.invalid}
                        validationBehavior="aria"
                        className="w-full"
                      >
                        <Label>Importe del {kind} (COP)</Label>

                        <Input
                          ref={field.ref}
                          type="text"
                          inputMode="decimal"
                          variant="secondary"
                          placeholder="Ej. 250000"
                          className="w-full tabular-nums"
                        />

                        <Description>
                          Ingresa el importe que ya pagaste o recibiste.
                        </Description>

                        <FieldError>{fieldState.error?.message}</FieldError>
                      </TextField>
                    )}
                  />

                  {!coversBalance && !uncertain && (
                    <div className="flex justify-end">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-accent"
                        isDisabled={isSubmitting}
                        onPress={handleFullBalance}
                      >
                        Usar saldo completo
                      </Button>
                    </div>
                  )}
                </div>

                {preview && !uncertain && (
                  <div className="min-w-0 space-y-3 rounded-xl bg-surface-secondary p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Typography type="body-sm" color="muted">
                        Saldo después del {kind}
                      </Typography>

                      <Typography
                        type="h4"
                        weight="semibold"
                        className="wrap-anywhere tabular-nums"
                      >
                        {formatCOPDecimal(preview.remaining)}
                      </Typography>
                    </div>

                    <div
                      role="progressbar"
                      aria-label="Porcentaje del saldo que se cubrirá"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={preview.progress}
                      className="h-1.5 overflow-hidden rounded-full bg-border"
                    >
                      <div
                        className="h-full rounded-full bg-accent motion-safe:transition-[width]"
                        style={{
                          width: `${preview.progress}%`,
                        }}
                      />
                    </div>

                    <Typography type="body-xs" color="muted">
                      {coversBalance
                        ? 'La cuenta quedará completada.'
                        : `Se cubrirá el ${preview.progress.toLocaleString(
                            'es-CO',
                            {
                              maximumFractionDigits: 1,
                            },
                          )} % del saldo actual.`}
                    </Typography>
                  </div>
                )}

                <div className="flex items-start gap-2.5">
                  <IconInfoCircle
                    size={18}
                    strokeWidth={1.75}
                    className="mt-0.5 shrink-0 text-muted"
                    aria-hidden="true"
                  />

                  <div className="min-w-0 space-y-1">
                    <Typography
                      type="body-sm"
                      weight="medium"
                      className="text-foreground"
                    >
                      Registra solo movimientos que ya se realizaron.
                    </Typography>

                    <Typography type="body-xs" color="muted">
                      Se guardará con la fecha de hoy y no podrás editarlo.
                      LuzVerde no transfiere dinero.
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
                  isDisabled={isSubmitting || waitingForBalance}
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
                    ? 'Registrando…'
                    : uncertain
                      ? `Reintentar`
                      : `Confirmar`}
                </Button>
              </Modal.Footer>
            </form>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </>
  );
};
