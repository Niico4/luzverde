'use client';

import {
  DateField,
  DatePicker,
  Description,
  FieldError,
  Input,
  Label,
  ListBox,
  NumberField,
  Select,
  TextField,
  Typography,
} from '@heroui/react';
import { parseDate } from '@internationalized/date';
import { IconInfoCircle } from '@tabler/icons-react';
import { useId, useState } from 'react';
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
import type { CreditMode } from './credit-mode-selector';

const INSTALLMENT_OPTIONS = [3, 6, 9, 12, 18, 24, 36, 48, 60, 72, 84, 120];

const CUSTOM_INSTALLMENTS = 'custom';

interface CreditTermsFieldsProps {
  form: CreditFormInstance;
  mode: CreditMode;
  today: string;
  locked?: boolean;
}

export const CreditTermsFields = ({
  form,
  mode,
  today,
  locked = false,
}: CreditTermsFieldsProps) => {
  const {
    control,
    getValues,
    clearErrors,
    formState: { isSubmitting },
  } = form;

  const disabled = locked || isSubmitting;

  const isKnown = mode === 'KNOWN';

  const installmentHelpId = useId();

  const startDate = useWatch({
    control,
    name: 'startDate',
  });

  const minimumFirstDueDate = toCalendarDate(startDate)?.add({
    days: 1,
  });

  const [customInstallments, setCustomInstallments] = useState(() => {
    const count = getValues('installmentCount');

    return (
      count != null &&
      count !== '' &&
      !INSTALLMENT_OPTIONS.includes(Number(count))
    );
  });

  return (
    <section className={SECTION_CLASS_NAME}>
      <header className="space-y-1">
        <Typography type="h2">Condiciones del crédito</Typography>

        <Typography type="body-sm" color="muted">
          {isKnown
            ? 'Indica el importe acordado y la duración del crédito.'
            : 'Ingresa las condiciones financieras de tu contrato.'}
        </Typography>
      </header>

      <div className="grid min-w-0 gap-4 sm:grid-cols-2">
        <Controller
          key={mode}
          name={isKnown ? 'knownInstallmentAmount' : 'principal'}
          control={control}
          render={({ field, fieldState }) => (
            <TextField
              name={field.name}
              value={String(field.value ?? '')}
              onChange={field.onChange}
              isRequired
              isDisabled={disabled}
              isInvalid={fieldState.invalid}
              validationBehavior="aria"
              className="w-full min-w-0"
            >
              <div className="flex items-center gap-1">
                <Label>
                  {isKnown
                    ? 'Valor de cada cuota (COP)'
                    : 'Capital inicial (COP)'}
                </Label>

                <FieldHelp
                  ariaLabel={
                    isKnown
                      ? 'Información sobre el valor de cada cuota'
                      : 'Información sobre el capital inicial'
                  }
                >
                  {isKnown
                    ? 'Importe acordado para cada mes, incluidos los cargos que formen parte de la cuota.'
                    : 'Importe original que te prestaron, sin sumar intereses ni comisiones.'}
                </FieldHelp>
              </div>

              <Input
                ref={field.ref}
                onBlur={field.onBlur}
                type="text"
                inputMode="decimal"
                variant="secondary"
                placeholder={isKnown ? 'Ej. 185000' : 'Ej. 5000000'}
                className="w-full tabular-nums"
              />

              <FieldError>{fieldState.error?.message}</FieldError>
            </TextField>
          )}
        />

        <Controller
          name="installmentCount"
          control={control}
          render={({ field, fieldState }) => (
            <div className="min-w-0 space-y-3">
              <Select
                name={customInstallments ? undefined : field.name}
                placeholder="Selecciona un plazo"
                value={
                  customInstallments
                    ? CUSTOM_INSTALLMENTS
                    : field.value == null || field.value === ''
                      ? null
                      : String(field.value)
                }
                onChange={(value) => {
                  if (typeof value !== 'string') return;

                  const isCustom = value === CUSTOM_INSTALLMENTS;

                  setCustomInstallments(isCustom);
                  clearErrors('installmentCount');

                  if (isCustom) {
                    field.onChange('');
                    return;
                  }

                  field.onChange(value);
                }}
                onBlur={field.onBlur}
                isRequired
                isDisabled={disabled}
                isInvalid={!customInstallments && fieldState.invalid}
                validationBehavior="aria"
                variant="secondary"
                fullWidth
                className="min-w-0"
              >
                <div className="flex items-center gap-1">
                  <Label>Número de cuotas</Label>

                  <FieldHelp ariaLabel="Información sobre el número de cuotas">
                    Si tu plazo no aparece en la lista, selecciona Otro plazo.
                  </FieldHelp>
                </div>

                <Select.Trigger
                  ref={!customInstallments ? field.ref : undefined}
                  aria-describedby={
                    !customInstallments ? installmentHelpId : undefined
                  }
                >
                  <Select.Value />
                  <Select.Indicator />
                </Select.Trigger>

                <Select.Popover>
                  <ListBox>
                    {INSTALLMENT_OPTIONS.map((count) => (
                      <ListBox.Item
                        key={count}
                        id={String(count)}
                        textValue={`${count} cuotas`}
                      >
                        <span className="tabular-nums">{count} cuotas</span>

                        <ListBox.ItemIndicator />
                      </ListBox.Item>
                    ))}

                    <ListBox.Item
                      id={CUSTOM_INSTALLMENTS}
                      textValue="Otro plazo"
                    >
                      Otro plazo
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  </ListBox>
                </Select.Popover>

                {!customInstallments && (
                  <FieldError>{fieldState.error?.message}</FieldError>
                )}
              </Select>

              {!customInstallments && (
                <Typography id={installmentHelpId} type="body-xs" color="muted">
                  Incluye las cuotas que ya pagaste.
                </Typography>
              )}

              {customInstallments && (
                <NumberField
                  name={field.name}
                  value={toNumber(field.value)}
                  onChange={(value) => field.onChange(toNumberInput(value))}
                  onBlur={field.onBlur}
                  minValue={1}
                  maxValue={MAX_INSTALLMENTS}
                  step={1}
                  formatOptions={INTEGER_FORMAT}
                  commitBehavior="validate"
                  isRequired
                  isDisabled={disabled}
                  isInvalid={fieldState.invalid}
                  validationBehavior="aria"
                  variant="secondary"
                  fullWidth
                >
                  <Label>Cuotas personalizadas</Label>

                  <NumberField.Group>
                    <NumberField.DecrementButton />

                    <NumberField.Input
                      ref={field.ref}
                      data-credit-number
                      placeholder="Ej. 15"
                      className="tabular-nums"
                    />

                    <NumberField.IncrementButton />
                  </NumberField.Group>

                  <Description>
                    Entre 1 y 360 cuotas mensuales. Incluye las cuotas que ya
                    pagaste.
                  </Description>

                  <FieldError>{fieldState.error?.message}</FieldError>
                </NumberField>
              )}
            </div>
          )}
        />
      </div>

      {!isKnown && (
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          <Controller
            name="interestRate"
            control={control}
            render={({ field, fieldState }) => (
              <TextField
                name={field.name}
                value={String(field.value ?? '')}
                onChange={field.onChange}
                isRequired
                isDisabled={disabled}
                isInvalid={fieldState.invalid}
                validationBehavior="aria"
                className="w-full min-w-0"
              >
                <div className="flex items-center gap-1">
                  <Label>Tasa de interés (%)</Label>

                  <FieldHelp ariaLabel="Información sobre la tasa de interés">
                    Ingresa el porcentaje que figura en tu contrato. Por
                    ejemplo, 24 para una tasa del 24 %.
                  </FieldHelp>
                </div>

                <Input
                  ref={field.ref}
                  onBlur={field.onBlur}
                  type="text"
                  inputMode="decimal"
                  variant="secondary"
                  placeholder="Ej. 24"
                  className="w-full tabular-nums"
                />

                <Description>Hasta 6 decimales.</Description>

                <FieldError>{fieldState.error?.message}</FieldError>
              </TextField>
            )}
          />

          <Controller
            name="rateType"
            control={control}
            render={({ field, fieldState }) => (
              <Select
                name={field.name}
                value={field.value ?? null}
                placeholder="Selecciona el tipo de tasa"
                onChange={(value) => {
                  if (value === 'EA' || value === 'PERIODIC') {
                    field.onChange(value);
                  }
                }}
                onBlur={field.onBlur}
                isRequired
                isDisabled={disabled}
                isInvalid={fieldState.invalid}
                validationBehavior="aria"
                variant="secondary"
                fullWidth
                className="min-w-0"
              >
                <div className="flex items-center gap-1">
                  <Label>Tipo de tasa</Label>

                  <FieldHelp ariaLabel="Información sobre el tipo de tasa">
                    La tasa efectiva anual (EA) corresponde a un año y la
                    efectiva mensual a un mes. Selecciona la unidad indicada en
                    tu contrato.
                  </FieldHelp>
                </div>

                <Select.Trigger ref={field.ref}>
                  <Select.Value />
                  <Select.Indicator />
                </Select.Trigger>

                <Select.Popover>
                  <ListBox>
                    <ListBox.Item id="EA" textValue="Efectiva anual (EA)">
                      Efectiva anual (EA)
                      <ListBox.ItemIndicator />
                    </ListBox.Item>

                    <ListBox.Item id="PERIODIC" textValue="Efectiva mensual">
                      Efectiva mensual
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  </ListBox>
                </Select.Popover>

                <FieldError>{fieldState.error?.message}</FieldError>
              </Select>
            )}
          />
        </div>
      )}

      <div className="grid min-w-0 gap-4 sm:grid-cols-2">
        {(
          [
            {
              name: 'startDate',
              label: 'Fecha de inicio',
              help: 'Fecha en la que adquiriste el crédito, aunque ya haya pasado.',
            },
            {
              name: 'firstDueDate',
              label: 'Primer vencimiento',
              help: 'Fecha en la que debías o debes pagar la primera cuota. Las siguientes se programan mensualmente.',
            },
          ] as const
        ).map(({ name, label, help }) => (
          <Controller
            key={name}
            name={name}
            control={control}
            render={({ field, fieldState }) => (
              <DatePicker
                name={field.name}
                value={toCalendarDate(field.value)}
                placeholderValue={parseDate(today)}
                onChange={(value) => field.onChange(value?.toString() ?? '')}
                onBlur={field.onBlur}
                minValue={
                  name === 'firstDueDate' ? minimumFirstDueDate : undefined
                }
                granularity="day"
                shouldForceLeadingZeros
                isRequired
                isDisabled={disabled}
                isInvalid={fieldState.invalid}
                validationBehavior="aria"
                className="w-full min-w-0"
              >
                <div className="flex items-center gap-1">
                  <Label>{label}</Label>

                  <FieldHelp
                    ariaLabel={`Información sobre ${label.toLowerCase()}`}
                  >
                    {help}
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
                  <DatePickerCalendar label={label} />
                </DatePicker.Popover>
              </DatePicker>
            )}
          />
        ))}
      </div>

      <div className="flex items-start gap-2.5 rounded-xl bg-background p-3">
        <IconInfoCircle
          size={18}
          strokeWidth={1.75}
          className="mt-0.5 shrink-0 text-muted"
          aria-hidden="true"
        />

        <Typography type="body-xs" color="muted">
          {isKnown
            ? 'Las cuotas se programarán mensualmente con el importe que indiques.'
            : 'El plan utiliza el sistema de amortización francés, con tasa fija y cuotas mensuales. No incluye seguros, comisiones ni intereses de mora.'}
        </Typography>
      </div>
    </section>
  );
};
