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
  IconArrowUpRight,
  IconCalendarTime,
  IconCheck,
  IconInfoCircle,
  IconRefresh,
} from '@tabler/icons-react';
import Link from 'next/link';
import { unstable_rethrow } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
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
  expectedRevision: string;
}

interface RescheduleAccountDialogProps {
  account: {
    id: string;
    due_date: string;
    edit_revision: string;
  };
}

export const RescheduleAccountDialog = ({
  account,
}: RescheduleAccountDialogProps) => {
  const descriptionId = useId();
  const attemptRef = useRef<ReschedulePayload | null>(null);
  const originalRevision = useRef(account.edit_revision);
  const reloadRef = useRef<HTMLButtonElement>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [conflict, setConflict] = useState(false);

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
  const locked = isSubmitting || uncertain || conflict;

  useEffect(() => {
    if (conflict && isOpen) reloadRef.current?.focus();
  }, [conflict, isOpen]);

  const handleOpenChange = (open: boolean) => {
    if (isSubmitting) return;

    if (!uncertain && !conflict) {
      clearErrors('root.server');

      if (!open) {
        reset();
      }
    }

    setIsOpen(open);
  };

  const onSubmit = async (values: RescheduleOutput) => {
    if (conflict) return;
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
      previous.expectedRevision === originalRevision.current &&
      previous.newDueDate === values.newDueDate &&
      previous.reason === reason;

    const payload: ReschedulePayload =
      previous && (uncertain || isSameAttempt)
        ? previous
        : {
            accountId: account.id,
            expectedRevision: originalRevision.current,
            newDueDate: values.newDueDate,
            reason,
            requestId: crypto.randomUUID(),
          };

    attemptRef.current = payload;

    try {
      const result = await rescheduleAccountAction(payload);

      if (result.status === 'error') {
        if (result.reason === 'conflict') {
          setConflict(true);
          attemptRef.current = null;
        }
        if (result.reason === 'uncertain') setUncertain(true);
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
              onSubmit={(event) => {
                if (conflict) {
                  event.preventDefault();
                  return;
                }
                void handleSubmit(onSubmit)(event);
              }}
              className="flex min-h-0 min-w-0 flex-col gap-4"
            >
              <Modal.Body className="min-h-0 space-y-5 overflow-y-auto">
                <div className="min-w-0 space-y-1">
                  <Typography type="body-sm" color="muted">
                    Vencimiento actual
                  </Typography>

                  <Typography
                    type="h3"
                    weight="semibold"
                    className="wrap-break-word tabular-nums"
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
                      isDisabled={locked}
                      isInvalid={fieldState.invalid}
                      validationBehavior="aria"
                      className="w-full"
                    >
                      <Label isRequired>Nueva fecha de vencimiento</Label>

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
                      isDisabled={locked}
                      isInvalid={fieldState.invalid}
                      validationBehavior="aria"
                      className="w-full"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Label>Motivo</Label>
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

                <div className="flex items-start gap-2.5">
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

                {(conflict || uncertain) && (
                  <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                    <Link
                      href={`/accounts/${account.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="button button--outline button--md"
                    >
                      <IconArrowUpRight
                        size={17}
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      Consultar versión vigente
                    </Link>
                    <Button
                      ref={reloadRef}
                      type="button"
                      variant="ghost"
                      onPress={() => window.location.reload()}
                    >
                      <IconRefresh
                        size={17}
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      Descartar propuesta y recargar
                    </Button>
                  </div>
                )}
              </Modal.Body>

              <Modal.Footer className="grid grid-cols-2 gap-2 border-t border-border pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 w-full sm:w-auto"
                  isDisabled={isSubmitting}
                  onPress={() => handleOpenChange(false)}
                >
                  {uncertain || conflict ? 'Cerrar' : 'Cancelar'}
                </Button>

                <Button
                  type="submit"
                  variant="primary"
                  className="min-h-11 w-full sm:w-auto"
                  isPending={isSubmitting}
                  isDisabled={isSubmitting || conflict}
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
                      ? 'Reintentar'
                      : 'Confirmar'}
                </Button>
              </Modal.Footer>
            </form>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </I18nProvider>
  );
};
