import {
  DateField,
  DatePicker,
  Description,
  FieldError,
  Input,
  Label,
  Switch,
  TextField,
  Typography,
} from '@heroui/react';
import { parseDate } from '@internationalized/date';
import type { UseFormReturn } from 'react-hook-form';
import { Controller } from 'react-hook-form';

import { DatePickerCalendar } from '@/components/date-picker-calendar';
import { FieldHelp } from '@/components/field-help';
import { isValidISODate } from '@/lib/dates';

import type { AccountInput, AccountOutput } from '../../schema';

type AccountType = AccountInput['type'];
type AccountControl = UseFormReturn<
  AccountInput,
  unknown,
  AccountOutput
>['control'];

interface AccountAmountSectionProps {
  control: AccountControl;
  type: AccountType;
  today: string;
  editing: boolean;
  locked: boolean;
  includePreviousPayment: boolean;
  onPreviousPaymentChange: (selected: boolean) => void;
}

export const AccountAmountSection = ({
  control,
  type,
  today,
  editing,
  locked,
  includePreviousPayment,
  onPreviousPaymentChange,
}: AccountAmountSectionProps) => {
  const receivable = type === 'ACCOUNT_RECEIVABLE';
  const copy = receivable
    ? {
        amountLabel: 'Importe total por cobrar (COP)',
        amountHelp:
          'Es el importe completo que deben pagarte, incluso si ya recibiste una parte.',
        dueDateLabel: 'Fecha límite de cobro',
        dueDateHelp:
          'Fecha en la que esperas recibir el dinero. Puede ser una fecha pasada si la cuenta está vencida.',
        previousTitle: '¿Ya recibiste una parte?',
        previousDescription:
          'Registra lo que ya recibiste para calcular cuánto te falta por cobrar.',
        historicalAmountLabel: 'Importe ya recibido',
        historicalAmountHelpLabel: 'Información sobre el importe ya recibido',
        historicalAmountHelp:
          'Es el dinero que ya recibiste de esta cuenta. Lo descontaremos del importe total.',
        historicalDateLabel: 'Fecha del cobro',
        historicalDateHelpLabel:
          'Información sobre la fecha del cobro anterior',
        historicalDateHelp:
          'Selecciona el día en que realmente recibiste el dinero. No puede ser una fecha futura.',
      }
    : {
        amountLabel: 'Importe total por pagar (COP)',
        amountHelp:
          'Es el importe completo que debes pagar, incluso si ya pagaste una parte.',
        dueDateLabel: 'Fecha límite de pago',
        dueDateHelp:
          'Fecha en la que debes pagar el dinero. Puede ser una fecha pasada si la cuenta está vencida.',
        previousTitle: '¿Ya pagaste una parte?',
        previousDescription:
          'Registra lo que ya pagaste para calcular cuánto te falta por pagar.',
        historicalAmountLabel: 'Importe ya pagado',
        historicalAmountHelpLabel: 'Información sobre el importe ya pagado',
        historicalAmountHelp:
          'Es el dinero que ya pagaste de esta cuenta. Lo descontaremos del importe total.',
        historicalDateLabel: 'Fecha del pago',
        historicalDateHelpLabel: 'Información sobre la fecha del pago anterior',
        historicalDateHelp:
          'Selecciona el día en que realmente pagaste el dinero. No puede ser una fecha futura.',
      };

  return (
    <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <div className="space-y-1">
        <Typography type="h4" weight="semibold">
          Importe y vencimiento
        </Typography>

        <Typography type="body-sm" color="muted">
          Indica el valor completo y cuándo{' '}
          {receivable ? 'esperas cobrarlo' : 'debes pagarlo'}.
        </Typography>
      </div>

      <div className="grid min-w-0 gap-4 sm:grid-cols-2">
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
              isReadOnly={locked}
              isInvalid={fieldState.invalid}
              validationBehavior="aria"
              className="w-full"
            >
              <div className="flex items-center gap-1.5">
                <Label isRequired>{copy.amountLabel}</Label>
                <FieldHelp ariaLabel="Ayuda sobre el importe total">
                  {copy.amountHelp}
                </FieldHelp>
              </div>

              <Input
                ref={field.ref}
                variant="secondary"
                type="text"
                inputMode="decimal"
                placeholder="Ej. 500000"
                className="w-full tabular-nums"
              />

              <Description>Sin separadores de miles.</Description>

              <FieldError>{fieldState.error?.message}</FieldError>
            </TextField>
          )}
        />

        <Controller
          name="dueDate"
          control={control}
          render={({ field, fieldState }) => (
            <DatePicker
              name={field.name}
              value={
                typeof field.value === 'string' && isValidISODate(field.value)
                  ? parseDate(field.value)
                  : null
              }
              onChange={(value) => field.onChange(value?.toString() ?? '')}
              onBlur={field.onBlur}
              placeholderValue={parseDate(today)}
              granularity="day"
              shouldForceLeadingZeros
              isRequired
              isReadOnly={editing || locked}
              isInvalid={fieldState.invalid}
              validationBehavior="aria"
              className="w-full"
            >
              <div className="flex items-center gap-1.5">
                <Label isRequired>{copy.dueDateLabel}</Label>
                <FieldHelp ariaLabel="Ayuda sobre el vencimiento">
                  {copy.dueDateHelp}
                </FieldHelp>
              </div>

              <DateField.Group variant="secondary" fullWidth>
                <DateField.Input className="tabular-nums">
                  {(segment) => <DateField.Segment segment={segment} />}
                </DateField.Input>

                {!editing && (
                  <DateField.Suffix>
                    <DatePicker.Trigger ref={field.ref}>
                      <DatePicker.TriggerIndicator />
                    </DatePicker.Trigger>
                  </DateField.Suffix>
                )}
              </DateField.Group>

              {editing && (
                <Description>
                  Para cambiar esta fecha, utiliza Reprogramar.
                </Description>
              )}

              <FieldError>{fieldState.error?.message}</FieldError>

              {!editing && (
                <DatePicker.Popover>
                  <DatePickerCalendar label={copy.dueDateLabel} />
                </DatePicker.Popover>
              )}
            </DatePicker>
          )}
        />
      </div>

      {!editing && (
        <div className="min-w-0 space-y-4 border-t border-border pt-4">
          <Switch
            isSelected={includePreviousPayment}
            onChange={onPreviousPaymentChange}
            isDisabled={locked}
            className="w-full"
          >
            <Switch.Content className="flex w-full flex-row-reverse items-center justify-between gap-4">
              <Switch.Control className="shrink-0">
                <Switch.Thumb />
              </Switch.Control>

              <span className="flex min-w-0 flex-1 flex-col gap-1 text-left">
                <Label className="typography--body-sm font-medium">
                  {copy.previousTitle}
                </Label>
                <Description className="typography--body-xs text-muted">
                  {copy.previousDescription}
                </Description>
              </span>
            </Switch.Content>
          </Switch>

          {includePreviousPayment && (
            <div className="grid min-w-0 gap-4 sm:grid-cols-2">
              <Controller
                name="historicalPaidAmount"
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
                    className="w-full"
                  >
                    <div className="flex items-center gap-1.5">
                      <Label isRequired>{copy.historicalAmountLabel}</Label>

                      <FieldHelp ariaLabel={copy.historicalAmountHelpLabel}>
                        {copy.historicalAmountHelp}
                      </FieldHelp>
                    </div>

                    <Input
                      ref={field.ref}
                      variant="secondary"
                      type="text"
                      inputMode="decimal"
                      placeholder="Ej. 100000"
                      className="w-full tabular-nums"
                    />

                    <FieldError>{fieldState.error?.message}</FieldError>
                  </TextField>
                )}
              />

              <Controller
                name="historicalPaidOn"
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
                    onChange={(value) =>
                      field.onChange(value?.toString() ?? '')
                    }
                    onBlur={field.onBlur}
                    placeholderValue={parseDate(today)}
                    maxValue={parseDate(today)}
                    granularity="day"
                    shouldForceLeadingZeros
                    isRequired
                    isReadOnly={locked}
                    isInvalid={fieldState.invalid}
                    validationBehavior="aria"
                    className="w-full"
                  >
                    <div className="flex items-center gap-1.5">
                      <Label isRequired>{copy.historicalDateLabel}</Label>

                      <FieldHelp ariaLabel={copy.historicalDateHelpLabel}>
                        {copy.historicalDateHelp}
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
                      <DatePickerCalendar label={copy.historicalDateLabel} />
                    </DatePicker.Popover>
                  </DatePicker>
                )}
              />
            </div>
          )}
        </div>
      )}
    </section>
  );
};
