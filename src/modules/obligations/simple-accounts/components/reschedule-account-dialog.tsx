'use client';

import {
  Button,
  DateField,
  DatePicker,
  FieldError,
  I18nProvider,
  Label,
  Modal,
  Spinner,
  TextArea,
  TextField,
  Typography,
  toast,
} from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { parseDate } from '@internationalized/date';
import {
  IconAlertCircle,
  IconCalendarTime,
  IconCheck,
  IconInfoCircle,
} from '@tabler/icons-react';
import { unstable_rethrow } from 'next/navigation';
import { useId, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import type { z } from 'zod';

import { DatePickerCalendar } from '@/components/date-picker-calendar';
import { formatDateLong, isValidISODate } from '@/lib/dates';

import { rescheduleAccountAction } from '../actions';
import { rescheduleSchema } from '../schema';

const rescheduleFormSchema = rescheduleSchema.pick({
  newDueDate: true,
  reason: true,
});

type RescheduleInput = z.input<typeof rescheduleFormSchema>;
type RescheduleOutput = z.output<typeof rescheduleFormSchema>;

interface ReschedulePayload {
  accountId: string;
  newDueDate: string;
  reason: string;
  requestId: string;
}

interface RescheduleAccountDialogProps {
  account: {
    id: string;
    due_date: string;
  };
}

export const RescheduleAccountDialog = ({
  account,
}: RescheduleAccountDialogProps) => {
  const descriptionId = useId();
  const attemptRef = useRef<ReschedulePayload | null>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [uncertain, setUncertain] = useState(false);

  const {
    control,
    handleSubmit,
    setError,
    clearErrors,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RescheduleInput, unknown, RescheduleOutput>({
    resolver: zodResolver(rescheduleFormSchema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: {
      newDueDate: '',
      reason: '',
    },
  });

  const handleOpenChange = (open: boolean) => {
    if (isSubmitting) return;

    if (!uncertain) {
      clearErrors('root.server');

      if (!open) {
        reset();
      }
    }

    setIsOpen(open);
  };

  const onSubmit = async (values: RescheduleOutput) => {
    clearErrors('root.server');

    if (!uncertain && values.newDueDate === account.due_date) {
      setError('newDueDate', {
        message: 'Selecciona una fecha diferente a la actual.',
      });

      return;
    }

    const previous = attemptRef.current;
    const reason = values.reason ?? '';

    const isSameAttempt =
      previous?.accountId === account.id &&
      previous.newDueDate === values.newDueDate &&
      previous.reason === reason;

    const payload: ReschedulePayload =
      previous && (uncertain || isSameAttempt)
        ? previous
        : {
            accountId: account.id,
            newDueDate: values.newDueDate,
            reason,
            requestId: crypto.randomUUID(),
          };

    attemptRef.current = payload;

    try {
      const result = await rescheduleAccountAction(payload);

      if (result.status === 'error') {
        setError('root.server', {
          message: result.message ?? 'No pudimos reprogramar la cuenta.',
        });

        return;
      }

      if (result.status === 'success') {
        attemptRef.current = null;

        setUncertain(false);
        setIsOpen(false);

        reset();

        toast.success(result.message ?? 'Cuenta reprogramada correctamente.');
      }
    } catch (error) {
      unstable_rethrow(error);

      setUncertain(true);

      setError('root.server', {
        message:
          'No pudimos confirmar la reprogramación. Verifica el estado de la cuenta o vuelve a intentar la misma operación.',
      });
    }
  };

  return (
    <I18nProvider locale="es-CO">
      <Button
        type="button"
        variant="outline"
        size="md"
        fullWidth
        isDisabled={isSubmitting}
        onPress={() => handleOpenChange(true)}
      >
        <IconCalendarTime size={18} strokeWidth={1.75} aria-hidden="true" />
        Reprogramar
      </Button>

      <Modal.Backdrop
        isOpen={isOpen}
        onOpenChange={handleOpenChange}
        isDismissable={false}
        isKeyboardDismissDisabled={isSubmitting}
      >
        <Modal.Container placement="auto" size="md">
          <Modal.Dialog aria-describedby={descriptionId}>
            <Modal.Header>
              <Modal.Icon className="bg-accent/10 text-accent">
                <IconCalendarTime
                  size={24}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </Modal.Icon>

              <Modal.Heading>Reprogramar cuenta</Modal.Heading>

              <Typography id={descriptionId} type="body-sm" color="muted">
                Actualiza la fecha de vencimiento de este compromiso.
              </Typography>
            </Modal.Header>

            <form
              noValidate
              onSubmit={handleSubmit(onSubmit)}
              className="flex min-h-0 min-w-0 flex-col gap-4"
            >
              <Modal.Body className="space-y-4">
                <div className="space-y-1 rounded-xl border border-border bg-surface p-4">
                  <Typography type="body-sm" color="muted">
                    Vencimiento actual
                  </Typography>

                  <Typography
                    type="h3"
                    weight="semibold"
                    className="tabular-nums"
                  >
                    <time dateTime={account.due_date}>
                      {formatDateLong(account.due_date)}
                    </time>
                  </Typography>
                </div>

                <Controller
                  name="newDueDate"
                  control={control}
                  render={({ field, fieldState }) => (
                    <DatePicker
                      name={field.name}
                      value={
                        typeof field.value === 'string' &&
                        isValidISODate(field.value)
                          ? parseDate(field.value)
                          : null
                      }
                      placeholderValue={parseDate(account.due_date)}
                      onChange={(value) =>
                        field.onChange(value?.toString() ?? '')
                      }
                      onBlur={field.onBlur}
                      granularity="day"
                      shouldForceLeadingZeros
                      isRequired
                      isDisabled={isSubmitting || uncertain}
                      isInvalid={fieldState.invalid}
                      validationBehavior="aria"
                      className="w-full"
                    >
                      <Label>Nueva fecha de vencimiento</Label>

                      <DateField.Group variant="secondary" fullWidth>
                        <DateField.Input className="tabular-nums">
                          {(segment) => <DateField.Segment segment={segment} />}
                        </DateField.Input>

                        <DateField.Suffix>
                          <DatePicker.Trigger ref={field.ref}>
                            <DatePicker.TriggerIndicator />
                          </DatePicker.Trigger>
                        </DateField.Suffix>
                      </DateField.Group>

                      <FieldError>{fieldState.error?.message}</FieldError>

                      <DatePicker.Popover>
                        <DatePickerCalendar label="Nueva fecha de vencimiento" />
                      </DatePicker.Popover>
                    </DatePicker>
                  )}
                />

                <Controller
                  name="reason"
                  control={control}
                  render={({ field, fieldState }) => (
                    <TextField
                      name={field.name}
                      value={field.value ?? ''}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      isDisabled={isSubmitting || uncertain}
                      isInvalid={fieldState.invalid}
                      validationBehavior="aria"
                      className="w-full"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Label>Motivo</Label>

                        <span className="typography--body-xs text-muted">
                          Opcional
                        </span>
                      </div>

                      <TextArea
                        ref={field.ref}
                        variant="secondary"
                        rows={3}
                        placeholder="Ej. Acordamos un nuevo plazo"
                        className="w-full resize-none"
                      />

                      <FieldError>{fieldState.error?.message}</FieldError>
                    </TextField>
                  )}
                />

                <div className="flex items-start gap-2.5 rounded-xl bg-surface-secondary p-3">
                  <IconInfoCircle
                    size={18}
                    strokeWidth={1.75}
                    className="mt-0.5 shrink-0 text-muted"
                    aria-hidden="true"
                  />

                  <Typography type="body-xs" color="muted">
                    La fecha anterior se conservará en el historial. Este cambio
                    no modifica el saldo pendiente ni los movimientos
                    registrados.
                  </Typography>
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

              <Modal.Footer className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  isDisabled={isSubmitting}
                  onPress={() => handleOpenChange(false)}
                >
                  {uncertain ? 'Cerrar' : 'Cancelar'}
                </Button>

                <Button
                  type="submit"
                  variant="primary"
                  isPending={isSubmitting}
                  isDisabled={isSubmitting}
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
                    ? 'Reprogramando…'
                    : uncertain
                      ? 'Reintentar reprogramación'
                      : 'Reprogramar'}
                </Button>
              </Modal.Footer>
            </form>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </I18nProvider>
  );
};
