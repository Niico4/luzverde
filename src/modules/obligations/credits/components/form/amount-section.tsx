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
  Switch,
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
} from '../../credit-form-utils';
import type { CreditMode } from './type-section';

const INSTALLMENT_OPTIONS = [3, 6, 9, 12, 18, 24, 36, 48, 60, 72, 84, 120];

const CUSTOM_INSTALLMENTS = 'custom';

interface CreditAmountSectionProps {
  form: CreditFormInstance;
  mode: CreditMode;
  today: string;
  locked?: boolean;
  historyEnabled: boolean;
  onHistoryChange: (enabled: boolean) => void;
}

export const CreditAmountSection = ({
  form,
  mode,
  today,
  locked = false,
  historyEnabled,
  onHistoryChange,
}: CreditAmountSectionProps) => {
  const { control, getValues, setValue, clearErrors } = form;

  const isKnown = mode === 'KNOWN';
  const installmentHelpId = useId();

  const [startDate, installmentCount, historicalPaidInstallments] = useWatch({
    control,
    name: ['startDate', 'installmentCount', 'historicalPaidInstallments'],
  });

  const historical = Number(historicalPaidInstallments ?? 0);
  const count = Number(installmentCount);
  const maxHistorical =
    Number.isInteger(count) && count >= 1
      ? Math.min(count, MAX_INSTALLMENTS)
      : MAX_INSTALLMENTS;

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
        <Typography type="h4" weight="semibold">
          Importe y condiciones
        </Typography>

        <Typography type="body-sm" color="muted">
          {isKnown
            ? 'Indica cuánto pagas, en cuántas cuotas y cuándo comienza el plan.'
            : 'Indica el importe, los intereses y las fechas de tu crédito.'}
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
              onBlur={field.onBlur}
              isRequired
              isReadOnly={locked}
              isInvalid={fieldState.invalid}
              validationBehavior="aria"
              className="min-w-0"
            >
              <div className="flex items-center gap-1.5">
                <Label isRequired>
                  {isKnown
                    ? 'Valor de cada cuota (COP)'
                    : 'Importe del crédito (COP)'}
                </Label>

                <FieldHelp
                  ariaLabel={
                    isKnown
                      ? 'Información sobre el valor de cada cuota'
                      : 'Información sobre el importe del crédito'
                  }
                >
                  {isKnown
                    ? 'El valor mensual acordado, incluidos los cargos que formen parte de la cuota.'
                    : 'El dinero que recibiste originalmente, sin sumar intereses ni comisiones.'}
                </FieldHelp>
              </div>

              <Input
                ref={field.ref}
                type="text"
                inputMode="decimal"
                variant="secondary"
                placeholder={isKnown ? 'Ej. 185000' : 'Ej. 5000000'}
                className="w-full tabular-nums"
              />

              <Description>Sin separadores de miles.</Description>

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

                  field.onChange(isCustom ? '' : value);
                }}
                onBlur={field.onBlur}
                isRequired
                isDisabled={locked}
                isInvalid={!customInstallments && fieldState.invalid}
                validationBehavior="aria"
                variant="secondary"
                fullWidth
                className="min-w-0"
              >
                <div className="flex items-center gap-1.5">
                  <Label isRequired>Número de cuotas</Label>

                  <FieldHelp ariaLabel="Información sobre el número de cuotas">
                    Selecciona el total de cuotas acordadas, incluidas las que
                    ya hayas pagado. Si no aparece tu plazo, elige Otro plazo.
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
                  isDisabled={locked}
                  isInvalid={fieldState.invalid}
                  validationBehavior="aria"
                  variant="secondary"
                  fullWidth
                >
                  <Label isRequired>Cuotas personalizadas</Label>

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
                    Entre 1 y {MAX_INSTALLMENTS} cuotas mensuales.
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
                onBlur={field.onBlur}
                isRequired
                isReadOnly={locked}
                isInvalid={fieldState.invalid}
                validationBehavior="aria"
                className="min-w-0"
              >
                <div className="flex items-center gap-1.5">
                  <Label isRequired>Tasa de interés (%)</Label>

                  <FieldHelp ariaLabel="Información sobre la tasa de interés">
                    Ingresa el porcentaje indicado en tu contrato. Por ejemplo,
                    escribe 24 para una tasa del 24 %. Puedes utilizar hasta 6
                    decimales.
                  </FieldHelp>
                </div>

                <Input
                  ref={field.ref}
                  type="text"
                  inputMode="decimal"
                  variant="secondary"
                  placeholder="Ej. 24"
                  className="w-full tabular-nums"
                />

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
                isDisabled={locked}
                isInvalid={fieldState.invalid}
                validationBehavior="aria"
                variant="secondary"
                fullWidth
                className="min-w-0"
              >
                <div className="flex items-center gap-1.5">
                  <Label isRequired>Tipo de tasa</Label>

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
                isDisabled={locked}
                isInvalid={fieldState.invalid}
                validationBehavior="aria"
                className="w-full min-w-0"
              >
                <div className="flex items-center gap-1.5">
                  <Label isRequired>{label}</Label>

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

      <div className="min-w-0 space-y-4 border-t border-border pt-4">
        <Switch
          isSelected={historyEnabled}
          onChange={onHistoryChange}
          isDisabled={locked}
          className="w-full"
        >
          <Switch.Content className="flex w-full flex-row-reverse items-center justify-between gap-4">
            <Switch.Control className="shrink-0">
              <Switch.Thumb />
            </Switch.Control>

            <span className="flex min-w-0 flex-1 flex-col gap-1 text-left">
              <Label className="typography--body-sm font-medium">
                ¿Ya pagaste algunas cuotas?
              </Label>
              <Description className="typography--body-xs text-muted">
                Registra las cuotas que ya pagaste para calcular cuánto te falta
                por pagar.
              </Description>
            </span>
          </Switch.Content>
        </Switch>

        {historyEnabled && (
          <div className="space-y-4">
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
                        setValue('historicalPaidOn', '', { shouldDirty: true });
                        clearErrors('historicalPaidOn');
                      }
                    }}
                    onBlur={field.onBlur}
                    minValue={1}
                    maxValue={maxHistorical}
                    step={1}
                    formatOptions={INTEGER_FORMAT}
                    commitBehavior="validate"
                    isRequired
                    isDisabled={locked}
                    isInvalid={fieldState.invalid}
                    validationBehavior="aria"
                    variant="secondary"
                    fullWidth
                    className="min-w-0"
                  >
                    <div className="flex items-center gap-1.5">
                      <Label isRequired>Cuotas pagadas</Label>
                      <FieldHelp ariaLabel="Información sobre las cuotas pagadas">
                        Indica cuántas cuotas completas has pagado desde que
                        comenzó el crédito.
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
                      isDisabled={locked}
                      isInvalid={fieldState.invalid}
                      validationBehavior="aria"
                      className="min-w-0"
                    >
                      <div className="flex items-center gap-1.5">
                        <Label isRequired>Fecha del último pago</Label>
                        <FieldHelp ariaLabel="Información sobre la fecha del último pago">
                          Indica cuándo realizaste el último pago. Esta fecha
                          servirá como referencia para registrar las cuotas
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

            {historical > 0 && (
              <div className="flex items-start gap-2.5 rounded-xl bg-background p-3">
                <IconInfoCircle
                  size={18}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0 text-muted"
                  aria-hidden="true"
                />
                <div className="min-w-0 space-y-1">
                  <Typography type="body-sm" weight="medium">
                    Sobre los pagos anteriores
                  </Typography>
                  <Typography type="body-xs" color="muted">
                    Registraremos las cuotas anteriores con los importes del
                    plan y la fecha de tu último pago. No se reconstruirán las
                    fechas individuales de cada movimiento.
                  </Typography>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
