'use client';

import {
  DateField,
  DatePicker,
  FieldError,
  Label,
  NumberField,
  Switch,
  Typography,
} from '@heroui/react';
import { parseDate } from '@internationalized/date';
import { IconInfoCircle } from '@tabler/icons-react';
import { useState } from 'react';
import { Controller, useWatch } from 'react-hook-form';

import { DatePickerCalendar } from '@/components/date-picker-calendar';
import { FieldHelp } from '@/components/field-help';

import {
  type CreditFormInstance,
  INTEGER_FORMAT,
  MAX_INSTALLMENTS,
  SECTION_CLASS_NAME,
  toCalendarDate,
  toNumber,
  toNumberInput,
} from '../credit-form-utils';

interface CreditHistoryFieldsProps {
  form: CreditFormInstance;
  today: string;
  locked?: boolean;
}

export const CreditHistoryFields = ({
  form,
  today,
  locked = false,
}: CreditHistoryFieldsProps) => {
  const {
    control,
    setValue,
    clearErrors,
    formState: { isSubmitting },
  } = form;

  const disabled = locked || isSubmitting;

  const [showHistory, setShowHistory] = useState(false);

  const [installmentCount, historicalPaidInstallments] = useWatch({
    control,
    name: ['installmentCount', 'historicalPaidInstallments'],
  });

  const historical = Number(historicalPaidInstallments ?? 0);
  const count = Number(installmentCount);

  const maxHistorical =
    Number.isInteger(count) && count >= 1
      ? Math.min(count, MAX_INSTALLMENTS)
      : MAX_INSTALLMENTS;

  const handleHistoryChange = (selected: boolean) => {
    setShowHistory(selected);

    if (!selected) {
      setValue('historicalPaidInstallments', '0', {
        shouldDirty: true,
      });

      setValue('historicalPaidOn', '', {
        shouldDirty: true,
      });

      clearErrors(['historicalPaidInstallments', 'historicalPaidOn']);
    }
  };

  return (
    <section className={SECTION_CLASS_NAME}>
      <header className="flex items-center justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <Typography type="h2">¿Ya has pagado algunas cuotas?</Typography>

          <Typography type="body-sm" color="muted">
            Registra los pagos que hiciste antes de agregar este crédito a
            LuzVerde.
          </Typography>
        </div>

        <Switch
          aria-label="Registrar pagos anteriores"
          isSelected={showHistory}
          onChange={handleHistoryChange}
          isDisabled={disabled}
          className="shrink-0"
        >
          <Switch.Content>
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
          </Switch.Content>
        </Switch>
      </header>

      {showHistory && (
        <div className="space-y-4 border-t border-border pt-4">
          <div className="grid min-w-0 gap-4 sm:grid-cols-2">
            <Controller
              name="historicalPaidInstallments"
              control={control}
              render={({ field, fieldState }) => (
                <NumberField
                  name={field.name}
                  value={toNumber(field.value)}
                  onChange={(value) => {
                    field.onChange(toNumberInput(value));

                    if (!Number.isFinite(value) || value <= 0) {
                      setValue('historicalPaidOn', '', {
                        shouldDirty: true,
                      });

                      clearErrors('historicalPaidOn');
                    }
                  }}
                  onBlur={field.onBlur}
                  minValue={0}
                  maxValue={maxHistorical}
                  step={1}
                  formatOptions={INTEGER_FORMAT}
                  commitBehavior="validate"
                  isDisabled={disabled}
                  isInvalid={fieldState.invalid}
                  validationBehavior="aria"
                  variant="secondary"
                  fullWidth
                  className="min-w-0"
                >
                  <div className="flex items-center gap-1">
                    <Label>Cuotas ya pagadas</Label>

                    <FieldHelp ariaLabel="Información sobre las cuotas pagadas">
                      Número de cuotas completas que has pagado desde el inicio
                      del crédito.
                    </FieldHelp>
                  </div>

                  <NumberField.Group>
                    <NumberField.DecrementButton />

                    <NumberField.Input
                      ref={field.ref}
                      data-credit-number
                      className="tabular-nums"
                    />

                    <NumberField.IncrementButton />
                  </NumberField.Group>

                  <FieldError>{fieldState.error?.message}</FieldError>
                </NumberField>
              )}
            />

            {historical > 0 && (
              <Controller
                name="historicalPaidOn"
                control={control}
                render={({ field, fieldState }) => (
                  <DatePicker
                    name={field.name}
                    value={toCalendarDate(field.value)}
                    placeholderValue={parseDate(today)}
                    onChange={(value) =>
                      field.onChange(value?.toString() ?? '')
                    }
                    onBlur={field.onBlur}
                    maxValue={parseDate(today)}
                    granularity="day"
                    shouldForceLeadingZeros
                    isRequired
                    isDisabled={disabled}
                    isInvalid={fieldState.invalid}
                    validationBehavior="aria"
                    className="w-full min-w-0"
                  >
                    <div className="flex items-center gap-1">
                      <Label>Fecha del último pago</Label>

                      <FieldHelp ariaLabel="Información sobre la Fecha del último pago">
                        Indica cuándo realizaste tu último pago. Utilizaremos
                        esta fecha como referencia para registrar las cuotas
                        anteriores.
                      </FieldHelp>
                    </div>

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
                      <DatePickerCalendar label="Fecha del último pago" />
                    </DatePicker.Popover>
                  </DatePicker>
                )}
              />
            )}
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
                Historial reconstruido
              </Typography>

              <Typography type="body-xs" color="muted">
                Las cuotas anteriores se registrarán con el importe de su plan y
                una misma fecha del último pago. Esto no reconstruye las fechas
                individuales de cada pago.
              </Typography>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
