'use client';

import {
  Button,
  DateField,
  DatePicker,
  Description,
  FieldError,
  I18nProvider,
  Input,
  Label,
  ListBox,
  Radio,
  RadioGroup,
  Select,
  Spinner,
  TextArea,
  TextField,
  Typography,
} from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { parseDate } from '@internationalized/date';
import {
  IconAlertCircle,
  IconArrowDownLeft,
  IconArrowUpRight,
  IconCheck,
  IconInfoCircle,
  IconPlus,
} from '@tabler/icons-react';
import type { Route } from 'next';
import Link from 'next/link';
import { unstable_rethrow } from 'next/navigation';
import { useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';

import type { CategoryRow } from '@/app/(app)/settings/categories/schema';
import { DatePickerCalendar } from '@/components/date-picker-calendar';
import { cn } from '@/lib/cn';
import { isValidISODate, todayInBogota } from '@/lib/dates';
import {
  formatAmountInput,
  formatCOPDecimal,
  money,
  parseAmountInput,
} from '@/lib/money';
import type { AccountWithCategory } from '@/modules/finance/types';

import { createAccountAction, updateAccountAction } from '../actions';
import {
  type AccountInput,
  type AccountOutput,
  accountSchema,
} from '../schema';

interface AccountFormProps {
  categories: CategoryRow[];
  account?: AccountWithCategory;
}

interface AccountCreationAttempt {
  fingerprint: string;
  payload: AccountOutput & {
    requestId: string;
  };
}

const accountTypes = [
  {
    value: 'ACCOUNT_PAYABLE',
    label: 'Por pagar',
    description: 'Dinero que debes pagar.',
    icon: IconArrowUpRight,
  },
  {
    value: 'ACCOUNT_RECEIVABLE',
    label: 'Por cobrar',
    description: 'Dinero que debes recibir.',
    icon: IconArrowDownLeft,
  },
] as const;

const accountFields = [
  'type',
  'title',
  'counterpartyName',
  'description',
  'categoryId',
  'amount',
  'dueDate',
  'historicalPaidAmount',
  'historicalPaidOn',
] as const;

export const AccountForm = ({ categories, account }: AccountFormProps) => {
  const today = todayInBogota();
  const editing = Boolean(account);

  const attemptRef = useRef<AccountCreationAttempt | null>(null);
  const [uncertain, setUncertain] = useState(false);

  const {
    control,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<AccountInput, unknown, AccountOutput>({
    resolver: zodResolver(accountSchema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: {
      type: account?.type ?? 'ACCOUNT_PAYABLE',
      title: account?.title ?? '',
      counterpartyName: account?.counterparty_name ?? '',
      description: account?.description ?? '',
      categoryId: account?.category_id ?? '',
      amount: account ? formatAmountInput(account.initial_amount) : '',
      dueDate: account?.due_date ?? today,
      historicalPaidAmount: '',
      historicalPaidOn: '',
    },
  });

  const type = useWatch({
    control,
    name: 'type',
  });

  const amount = useWatch({
    control,
    name: 'amount',
  });

  const historicalPaidAmount = useWatch({
    control,
    name: 'historicalPaidAmount',
  });

  const receivable = type === 'ACCOUNT_RECEIVABLE';
  const movement = receivable ? 'cobro' : 'pago';
  const paidLabel = receivable ? 'cobrado' : 'pagado';

  const locked = isSubmitting || uncertain;

  const parsedAmount = parseAmountInput(amount);

  const parsedHistoricalAmount =
    editing || historicalPaidAmount === ''
      ? '0.00'
      : parseAmountInput(historicalPaidAmount);

  const total = parsedAmount !== null ? money(parsedAmount) : null;

  const historical =
    parsedHistoricalAmount !== null ? money(parsedHistoricalAmount) : null;

  const hasHistoricalPayment = historical?.gt(0);

  const preview =
    total !== null &&
    historical !== null &&
    total.gt(0) &&
    historical.gte(0) &&
    historical.lte(total)
      ? {
          total,
          historical,
          remaining: total.minus(historical),
          progress: historical.div(total).mul(100).toNumber(),
        }
      : null;

  const cancelHref = account
    ? `/accounts/${account.id}`
    : '/obligations?view=accounts';

  const onSubmit = async (values: AccountOutput) => {
    clearErrors('root.server');

    if (
      !editing &&
      money(values.historicalPaidAmount).gt(0) &&
      values.historicalPaidOn > today
    ) {
      setError('historicalPaidOn', {
        message: 'La fecha no puede ser posterior a hoy.',
      });

      return;
    }

    try {
      let result: Awaited<ReturnType<typeof createAccountAction>>;

      if (account) {
        result = await updateAccountAction({
          ...values,
          id: account.id,
          dueDate: account.due_date,
        });
      } else {
        const normalizedValues: AccountOutput = {
          ...values,
          historicalPaidOn: money(values.historicalPaidAmount).eq(0)
            ? ''
            : values.historicalPaidOn,
        };

        const fingerprint = JSON.stringify(normalizedValues);
        const previous = attemptRef.current;

        const attempt =
          previous && (uncertain || previous.fingerprint === fingerprint)
            ? previous
            : {
                fingerprint,
                payload: {
                  ...normalizedValues,
                  requestId: crypto.randomUUID(),
                },
              };

        attemptRef.current = attempt;

        result = await createAccountAction(attempt.payload);
      }

      if (result.status === 'error') {
        if (!uncertain) {
          for (const field of accountFields) {
            const message = result.fieldErrors?.[field]?.[0];

            if (message) {
              setError(field, {
                type: 'server',
                message,
              });
            }
          }
        }

        setError('root.server', {
          message: result.message ?? 'No pudimos guardar la cuenta.',
        });

        return;
      }

      // Las acciones de creación y edición redirigen
      // después de guardar correctamente.
      throw new Error('Unexpected account action result');
    } catch (error) {
      unstable_rethrow(error);

      if (!editing) {
        setUncertain(true);
      }

      setError('root.server', {
        message: editing
          ? 'No pudimos confirmar los cambios. Verifica el estado de la cuenta antes de volver a intentarlo.'
          : 'No pudimos confirmar la creación. Puedes reintentar la misma solicitud sin cambiar sus datos.',
      });
    }
  };

  return (
    <I18nProvider locale="es-CO">
      <form
        noValidate
        onSubmit={handleSubmit(onSubmit)}
        className="flex min-w-0 flex-col gap-4"
      >
        {/* Tipo de cuenta */}
        <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-surface p-4 sm:p-5">
          <div className="space-y-1">
            <Typography type="h4" weight="semibold">
              Tipo de cuenta
            </Typography>

            <Typography type="body-sm" color="muted">
              Indica si tienes dinero pendiente por pagar o por recibir.
            </Typography>
          </div>

          <Controller
            name="type"
            control={control}
            render={({ field, fieldState }) => (
              <RadioGroup
                aria-label="Tipo de cuenta"
                name={field.name}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                isDisabled={locked}
                isInvalid={fieldState.invalid}
                isRequired
                variant="secondary"
                validationBehavior="aria"
                className="w-full"
              >
                <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                  {accountTypes.map((option) => {
                    const Icon = option.icon;
                    const selected = field.value === option.value;

                    return (
                      <Radio
                        key={option.value}
                        value={option.value}
                        className="w-full"
                      >
                        <Radio.Content
                          className={cn(
                            'flex w-full cursor-pointer flex-col items-start gap-3 rounded-xl border p-4',
                            'motion-safe:transition-colors',
                            'data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-focus',
                            selected
                              ? 'border-accent bg-accent/5'
                              : 'border-border hover:bg-surface-secondary',
                          )}
                        >
                          <div className="flex w-full items-center justify-between gap-3">
                            <Icon
                              size={22}
                              strokeWidth={1.75}
                              className={cn(
                                selected ? 'text-accent' : 'text-muted',
                              )}
                              aria-hidden="true"
                            />

                            <Radio.Control>
                              <Radio.Indicator />
                            </Radio.Control>
                          </div>

                          <span className="flex flex-col gap-1">
                            <span className="typography--body font-medium text-foreground">
                              {option.label}
                            </span>

                            <span className="typography--body-xs text-muted">
                              {option.description}
                            </span>
                          </span>
                        </Radio.Content>
                      </Radio>
                    );
                  })}
                </div>

                <FieldError>{fieldState.error?.message}</FieldError>
              </RadioGroup>
            )}
          />
        </section>

        {/* Información general */}
        <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-surface p-4 sm:p-5">
          <div className="space-y-1">
            <Typography type="h4" weight="semibold">
              Información general
            </Typography>

            <Typography type="body-sm" color="muted">
              Identifica el compromiso y con quién lo tienes.
            </Typography>
          </div>

          <Controller
            name="title"
            control={control}
            render={({ field, fieldState }) => (
              <TextField
                name={field.name}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                isRequired
                isReadOnly={locked}
                isInvalid={fieldState.invalid}
                validationBehavior="aria"
                className="w-full"
              >
                <Label>Nombre de la cuenta</Label>

                <Input
                  ref={field.ref}
                  variant="secondary"
                  placeholder={
                    receivable
                      ? 'Ej. Diseño de afiches'
                      : 'Ej. Arriendo de diciembre'
                  }
                  className="w-full"
                />

                <FieldError>{fieldState.error?.message}</FieldError>
              </TextField>
            )}
          />

          <div className="grid min-w-0 gap-4 sm:grid-cols-2">
            <Controller
              name="counterpartyName"
              control={control}
              render={({ field, fieldState }) => (
                <TextField
                  name={field.name}
                  value={field.value ?? ''}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  isReadOnly={locked}
                  isInvalid={fieldState.invalid}
                  validationBehavior="aria"
                  className="w-full"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Label>Persona o entidad</Label>

                    <span className="typography--body-xs text-muted">
                      Opcional
                    </span>
                  </div>

                  <Input
                    ref={field.ref}
                    variant="secondary"
                    placeholder="Ej. María o Inmobiliaria"
                    className="w-full"
                  />

                  <FieldError>{fieldState.error?.message}</FieldError>
                </TextField>
              )}
            />

            <Controller
              name="categoryId"
              control={control}
              render={({ field, fieldState }) => (
                <Select
                  name={field.name}
                  value={field.value || 'none'}
                  onChange={(value) => {
                    field.onChange(
                      typeof value === 'string' && value !== 'none'
                        ? value
                        : '',
                    );
                  }}
                  onBlur={field.onBlur}
                  isDisabled={locked}
                  isInvalid={fieldState.invalid}
                  validationBehavior="aria"
                  variant="secondary"
                  fullWidth
                >
                  <Label>Categoría</Label>

                  <Select.Trigger ref={field.ref}>
                    <Select.Value />
                    <Select.Indicator />
                  </Select.Trigger>

                  <Select.Popover>
                    <ListBox>
                      <ListBox.Item id="none" textValue="Sin categoría">
                        Sin categoría
                        <ListBox.ItemIndicator />
                      </ListBox.Item>

                      {categories.map((category) => (
                        <ListBox.Item
                          key={category.id}
                          id={category.id}
                          textValue={category.name}
                        >
                          {category.name}
                          <ListBox.ItemIndicator />
                        </ListBox.Item>
                      ))}
                    </ListBox>
                  </Select.Popover>

                  <FieldError>{fieldState.error?.message}</FieldError>
                </Select>
              )}
            />
          </div>

          <Controller
            name="description"
            control={control}
            render={({ field, fieldState }) => (
              <TextField
                name={field.name}
                value={field.value ?? ''}
                onChange={field.onChange}
                onBlur={field.onBlur}
                isReadOnly={locked}
                isInvalid={fieldState.invalid}
                validationBehavior="aria"
                className="w-full"
              >
                <div className="flex items-center justify-between gap-2">
                  <Label>Descripción</Label>

                  <span className="typography--body-xs text-muted">
                    Opcional
                  </span>
                </div>

                <TextArea
                  ref={field.ref}
                  variant="secondary"
                  rows={3}
                  placeholder="Añade detalles sobre este compromiso."
                  className="w-full resize-none"
                />

                <FieldError>{fieldState.error?.message}</FieldError>
              </TextField>
            )}
          />
        </section>

        {/* Condiciones */}
        <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-surface p-4 sm:p-5">
          <div className="space-y-1">
            <Typography type="h4" weight="semibold">
              Condiciones de la cuenta
            </Typography>

            <Typography type="body-sm" color="muted">
              Define cuánto debes {receivable ? 'recibir' : 'pagar'} y en qué
              fecha.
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
                  <Label>Importe total (COP)</Label>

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
                    typeof field.value === 'string' &&
                    isValidISODate(field.value)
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
                  <Label>Fecha de vencimiento</Label>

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
                      <DatePickerCalendar label="Fecha de vencimiento" />
                    </DatePicker.Popover>
                  )}
                </DatePicker>
              )}
            />
          </div>
        </section>

        {/* Historial previo: solo creación */}
        {!editing && (
          <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-surface p-4 sm:p-5">
            <div className="space-y-1">
              <Typography type="h4" weight="semibold">
                {receivable ? 'Cobros' : 'Pagos'} anteriores
              </Typography>

              <Typography type="body-sm" color="muted">
                Si ya has {paidLabel} parte de esta cuenta, regístralo para
                comenzar con el saldo correcto.
              </Typography>
            </div>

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
                    isReadOnly={locked}
                    isInvalid={fieldState.invalid}
                    validationBehavior="aria"
                    className="w-full"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Label>Importe ya {paidLabel}</Label>

                      <span className="typography--body-xs text-muted">
                        Opcional
                      </span>
                    </div>

                    <Input
                      ref={field.ref}
                      variant="secondary"
                      type="text"
                      inputMode="decimal"
                      placeholder="0"
                      className="w-full tabular-nums"
                    />

                    <FieldError>{fieldState.error?.message}</FieldError>
                  </TextField>
                )}
              />

              {hasHistoricalPayment && (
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
                      <Label>Fecha del {movement}</Label>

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
                        <DatePickerCalendar
                          label={`Fecha del ${movement} anterior`}
                        />
                      </DatePicker.Popover>
                    </DatePicker>
                  )}
                />
              )}
            </div>

            <div className="flex items-start gap-2.5 rounded-xl bg-surface-secondary p-3">
              <IconInfoCircle
                size={18}
                strokeWidth={1.75}
                className="mt-0.5 shrink-0 text-muted"
                aria-hidden="true"
              />

              <Typography type="body-xs" color="muted">
                Los importes anteriores se registrarán como un movimiento
                histórico en la fecha indicada.
              </Typography>
            </div>
          </section>
        )}

        {/* Resumen financiero */}
        <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-surface p-4 sm:p-5">
          <Typography type="h4" weight="semibold">
            Resumen de la cuenta
          </Typography>

          {preview ? (
            <>
              <dl className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <dt className="typography--body-sm text-muted">
                    Importe original
                  </dt>

                  <dd className="typography--body font-medium tabular-nums">
                    {formatCOPDecimal(preview.total.toFixed(2))}
                  </dd>
                </div>

                {!editing && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <dt className="typography--body-sm text-muted">
                      Importe ya {paidLabel}
                    </dt>

                    <dd className="typography--body font-medium tabular-nums">
                      {formatCOPDecimal(preview.historical.toFixed(2))}
                    </dd>
                  </div>
                )}
              </dl>

              <div className="space-y-3 border-t border-border pt-4">
                <div className="space-y-1">
                  <Typography type="body-sm" color="muted">
                    {receivable ? 'Saldo por cobrar' : 'Saldo pendiente'}
                  </Typography>

                  <Typography
                    type="h2"
                    weight="semibold"
                    className="wrap-anywhere tabular-nums"
                  >
                    {formatCOPDecimal(preview.remaining.toFixed(2))}
                  </Typography>
                </div>

                {!editing && hasHistoricalPayment && (
                  <>
                    <div
                      role="progressbar"
                      aria-label="Porcentaje del importe cubierto"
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
                      {preview.remaining.eq(0)
                        ? 'La cuenta se creará completada.'
                        : `Se ha cubierto el ${preview.progress.toLocaleString(
                            'es-CO',
                            {
                              maximumFractionDigits: 1,
                            },
                          )} % del importe original.`}
                    </Typography>
                  </>
                )}
              </div>
            </>
          ) : (
            <Typography type="body-sm" color="muted">
              Ingresa importes válidos para consultar el saldo de la cuenta.
            </Typography>
          )}
        </section>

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

            <p className="typography--body-sm wrap-break-word text-red-600">
              {errors.root.server.message}
            </p>
          </div>
        )}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {!locked && (
            <Link
              href={cancelHref as Route}
              className="button button--ghost button--lg w-full sm:w-auto"
            >
              Cancelar
            </Link>
          )}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="w-full sm:w-auto"
            isPending={isSubmitting}
            isDisabled={isSubmitting}
          >
            {isSubmitting ? (
              <Spinner size="sm" color="current" aria-hidden="true" />
            ) : editing ? (
              <IconCheck size={20} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <IconPlus size={20} strokeWidth={1.75} aria-hidden="true" />
            )}

            {isSubmitting
              ? editing
                ? 'Guardando cambios…'
                : 'Creando cuenta…'
              : uncertain
                ? 'Reintentar creación'
                : editing
                  ? 'Guardar cambios'
                  : 'Crear cuenta'}
          </Button>
        </div>
      </form>
    </I18nProvider>
  );
};
