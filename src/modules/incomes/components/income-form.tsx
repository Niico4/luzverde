'use client';

import {
  Button,
  Checkbox,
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
  IconCalendar,
  IconCheck,
  IconInfoCircle,
  IconPlus,
  IconRepeat,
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
import type { IncomeWithCategory } from '@/modules/finance/types';

import { createIncomeAction, updateIncomeAction } from '../actions';
import { getIncomeFrequencyLabel } from '../presentation';
import { type IncomeInput, type IncomeOutput, incomeSchema } from '../schema';

interface IncomeFormProps {
  categories: CategoryRow[];
  income?: IncomeWithCategory;
  cancelHref?: Route;
}

interface CreationAttempt {
  fingerprint: string;
  payload: IncomeOutput & {
    requestId: string;
  };
}

const frequencies = [
  {
    key: 'MONTHLY',
    label: 'Mensual',
    description:
      'Se generarán ingresos mensuales según el calendario de la recurrencia.',
  },
  {
    key: 'SEMIMONTHLY',
    label: 'Quincenal',
    description: 'Se generarán ingresos el día 15 y el último día de cada mes.',
  },
  {
    key: 'WEEKLY',
    label: 'Semanal',
    description: 'Se generarán ingresos cada semana.',
  },
] as const;

const incomeTypes = [
  {
    value: 'single',
    label: 'Único',
    description: 'Una sola vez',
    icon: IconCalendar,
  },
  {
    value: 'recurring',
    label: 'Recurrente',
    description: 'Periódicamente',
    icon: IconRepeat,
  },
] as const;

export const IncomeForm = ({
  categories,
  income,
  cancelHref = income
    ? (`/incomes/${income.id}` as Route)
    : ('/incomes' as Route),
}: IncomeFormProps) => {
  const today = todayInBogota();
  const editing = Boolean(income);
  const wasReceived = income?.state === 'received';

  const attemptRef = useRef<CreationAttempt | null>(null);

  const [uncertain, setUncertain] = useState(false);

  const {
    control,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<IncomeInput, unknown, IncomeOutput>({
    resolver: zodResolver(incomeSchema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: {
      title: income?.title ?? '',
      description: income?.description ?? '',
      categoryId: income?.category_id ?? '',
      amount: income ? String(income.amount) : '',
      scheduledDate: income?.scheduled_date ?? '',
      isRecurring: income ? income.is_recurring : null,
      frequency: income?.recurring_frequency ?? '',
      received: wasReceived,
      confirmReceived: false,
    },
  });

  const isRecurring = useWatch({
    control,
    name: 'isRecurring',
  });

  const frequency = useWatch({
    control,
    name: 'frequency',
  });

  const received = useWatch({
    control,
    name: 'received',
  });

  const scheduledDate = useWatch({
    control,
    name: 'scheduledDate',
  });

  const confirmReceived = useWatch({
    control,
    name: 'confirmReceived',
  });

  const locked = isSubmitting || uncertain;

  const belongsToSeries = Boolean(
    income?.is_recurring ||
      income?.recurring_frequency ||
      income?.parent_recurring_id ||
      income?.recurrence_anchor ||
      income?.generated_period,
  );

  const frequencyDescription = frequencies.find(
    (item) => item.key === frequency,
  )?.description;

  const onSubmit = async (values: IncomeOutput) => {
    clearErrors('root.server');

    if (editing && uncertain) {
      return;
    }

    if (
      !editing &&
      !uncertain &&
      values.received &&
      values.scheduledDate > todayInBogota()
    ) {
      setError('scheduledDate', {
        message: 'La fecha debe ser hoy o anterior si ya recibiste el ingreso.',
      });

      return;
    }

    if (editing && wasReceived && !values.confirmReceived) {
      setError('confirmReceived', {
        message: 'Confirma que deseas modificar este ingreso.',
      });

      return;
    }

    try {
      if (income) {
        const result = await updateIncomeAction({
          ...values,
          id: income.id,
          isRecurring: income.is_recurring,
          frequency: income.recurring_frequency ?? '',
        });

        if (result.status === 'error') {
          setError('root.server', {
            message: result.message ?? 'No pudimos actualizar el ingreso.',
          });

          return;
        }

        if (result.status !== 'success') {
          throw new Error('Unexpected update income result');
        }

        return;
      }

      const normalizedValues: IncomeOutput = {
        ...values,
        frequency: values.isRecurring ? values.frequency : '',
        confirmReceived: false,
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

      const result = await createIncomeAction(attempt.payload);

      if (result.status === 'error') {
        setError('root.server', {
          message: result.message ?? 'No pudimos crear el ingreso.',
        });

        return;
      }

      if (result.status === 'success') {
        attemptRef.current = null;
        return;
      }

      throw new Error('Unexpected create income result');
    } catch (error) {
      unstable_rethrow(error);

      setUncertain(true);

      setError('root.server', {
        message: editing
          ? 'No pudimos confirmar los cambios. Actualiza la página y verifica el ingreso antes de volver a editarlo.'
          : 'No pudimos confirmar la creación. Puedes reintentar la misma solicitud sin modificar sus datos.',
      });
    }
  };

  return (
    <I18nProvider locale="es-CO">
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="flex min-w-0 flex-col gap-5"
        noValidate
      >
        {/* Datos del ingreso */}
        <section className="min-w-0 space-y-5 rounded-2xl border border-border bg-surface p-4 sm:p-5">
          <div className="space-y-1">
            <Typography type="h4" weight="semibold">
              Datos del ingreso
            </Typography>

            <Typography type="body-sm" color="muted">
              Información básica del dinero que esperas recibir.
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
                isDisabled={locked}
                isInvalid={fieldState.invalid}
                validationBehavior="aria"
                className="w-full"
              >
                <Label>Nombre del ingreso</Label>

                <Input
                  ref={field.ref}
                  variant="secondary"
                  placeholder="Ej. Salario"
                  maxLength={120}
                />

                <FieldError>{fieldState.error?.message}</FieldError>
              </TextField>
            )}
          />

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
                isDisabled={locked}
                isInvalid={fieldState.invalid}
                validationBehavior="aria"
                className="w-full"
              >
                <Label>Importe</Label>

                <Input
                  ref={field.ref}
                  variant="secondary"
                  inputMode="decimal"
                  placeholder="2500000"
                  className="tabular-nums"
                />

                <Description>Pesos colombianos (COP).</Description>

                <FieldError>{fieldState.error?.message}</FieldError>
              </TextField>
            )}
          />

          <div className="grid min-w-0 gap-4 sm:grid-cols-2">
            <Controller
              name="categoryId"
              control={control}
              render={({ field, fieldState }) => (
                <Select
                  name={field.name}
                  value={field.value || 'none'}
                  onChange={(value) =>
                    field.onChange(
                      value === 'none' || value === null ? '' : String(value),
                    )
                  }
                  isDisabled={locked}
                  isInvalid={fieldState.invalid}
                  variant="secondary"
                  fullWidth
                >
                  <Label>Categoría</Label>

                  <Select.Trigger ref={field.ref} onBlur={field.onBlur}>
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

            <Controller
              name="scheduledDate"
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
                  maxValue={!editing && received ? parseDate(today) : undefined}
                  granularity="day"
                  shouldForceLeadingZeros
                  isRequired
                  isDisabled={locked}
                  isInvalid={fieldState.invalid}
                  validationBehavior="aria"
                  className="w-full"
                >
                  <Label>Fecha prevista de recepción</Label>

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
                    <DatePickerCalendar label="Fecha prevista de recepción" />
                  </DatePicker.Popover>
                </DatePicker>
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
                isDisabled={locked}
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
                  maxLength={600}
                  placeholder="Agrega información adicional"
                  className="w-full resize-none"
                />

                <FieldError>{fieldState.error?.message}</FieldError>
              </TextField>
            )}
          />
        </section>

        {/* Recurrencia */}
        <section className="min-w-0 space-y-5 rounded-2xl border border-border bg-surface p-4 sm:p-5">
          <div className="space-y-1">
            <Typography type="h4" weight="semibold">
              Recurrencia
            </Typography>

            <Typography type="body-sm" color="muted">
              Define si recibirás este dinero una sola vez o periódicamente.
            </Typography>
          </div>

          {editing ? (
            <div className="flex items-start gap-3 rounded-xl border border-border bg-surface-secondary p-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-surface text-muted">
                {belongsToSeries ? (
                  <IconRepeat size={22} strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <IconCalendar
                    size={22}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                )}
              </div>

              <div className="min-w-0 space-y-1">
                <Typography type="body-sm" weight="medium">
                  {belongsToSeries ? 'Ingreso recurrente' : 'Ingreso único'}
                </Typography>

                {belongsToSeries && frequency && (
                  <Typography type="body-xs" color="muted">
                    {getIncomeFrequencyLabel(frequency)}
                  </Typography>
                )}

                <Typography type="body-xs" color="muted">
                  {belongsToSeries
                    ? 'La edición conserva la configuración de la recurrencia.'
                    : 'El tipo de ingreso no se puede modificar.'}
                </Typography>
              </div>
            </div>
          ) : (
            <>
              <Controller
                name="isRecurring"
                control={control}
                render={({ field, fieldState }) => (
                  <RadioGroup
                    name={field.name}
                    aria-label="Tipo de ingreso"
                    value={
                      field.value === true
                        ? 'recurring'
                        : field.value === false
                          ? 'single'
                          : ''
                    }
                    onChange={(value) => {
                      const recurring = value === 'recurring';

                      field.onChange(recurring);

                      if (!recurring) {
                        setValue('frequency', '', {
                          shouldDirty: true,
                        });

                        clearErrors('frequency');
                      }
                    }}
                    onBlur={field.onBlur}
                    isRequired
                    isDisabled={locked}
                    isInvalid={fieldState.invalid}
                    validationBehavior="aria"
                    className="grid grid-cols-2 gap-3"
                  >
                    {incomeTypes.map((item) => {
                      const selected =
                        field.value === (item.value === 'recurring');

                      const Icon = item.icon;

                      return (
                        <Radio
                          key={item.value}
                          value={item.value}
                          className={cn(
                            'w-full min-w-0 rounded-xl border motion-safe:transition-colors',
                            fieldState.invalid && field.value === null
                              ? 'border-danger'
                              : selected
                                ? 'border-accent bg-accent/5'
                                : 'border-border hover:bg-surface-secondary',
                          )}
                        >
                          <Radio.Content className="flex! w-full min-w-0 flex-col! items-stretch! gap-3! p-3">
                            <div className="flex w-full items-center justify-between gap-2">
                              <Icon
                                size={24}
                                strokeWidth={1.75}
                                className={cn(
                                  selected ? 'text-accent' : 'text-muted',
                                )}
                                aria-hidden="true"
                              />

                              <Radio.Control className="shrink-0">
                                <Radio.Indicator />
                              </Radio.Control>
                            </div>

                            <div className="flex min-w-0 flex-col gap-1">
                              <span className="typography--body font-medium text-foreground">
                                {item.label}
                              </span>

                              <span className="typography--body-xs text-muted">
                                {item.description}
                              </span>
                            </div>
                          </Radio.Content>
                        </Radio>
                      );
                    })}

                    <FieldError className="col-span-2">
                      {fieldState.error?.message}
                    </FieldError>
                  </RadioGroup>
                )}
              />

              {isRecurring && (
                <Controller
                  name="frequency"
                  control={control}
                  render={({ field, fieldState }) => (
                    <Select
                      name={field.name}
                      value={field.value || null}
                      onChange={(value) =>
                        field.onChange(value ? String(value) : '')
                      }
                      placeholder="Selecciona una frecuencia"
                      isRequired
                      isDisabled={locked}
                      isInvalid={fieldState.invalid}
                      variant="secondary"
                      fullWidth
                    >
                      <Label>Frecuencia</Label>

                      <Select.Trigger ref={field.ref} onBlur={field.onBlur}>
                        <Select.Value />
                        <Select.Indicator />
                      </Select.Trigger>

                      <Select.Popover>
                        <ListBox>
                          {frequencies.map((item) => (
                            <ListBox.Item
                              key={item.key}
                              id={item.key}
                              textValue={item.label}
                            >
                              {item.label}
                              <ListBox.ItemIndicator />
                            </ListBox.Item>
                          ))}
                        </ListBox>
                      </Select.Popover>

                      <FieldError>{fieldState.error?.message}</FieldError>
                    </Select>
                  )}
                />
              )}

              {isRecurring && frequencyDescription && (
                <div className="flex items-start gap-2.5 rounded-xl bg-surface-secondary p-3">
                  <IconInfoCircle
                    size={18}
                    strokeWidth={1.75}
                    className="mt-0.5 shrink-0 text-muted"
                    aria-hidden="true"
                  />

                  <Typography type="body-xs" color="muted">
                    {frequencyDescription}
                  </Typography>
                </div>
              )}
            </>
          )}
        </section>

        {/* Recepción */}
        {!editing && (
          <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-surface p-4 sm:p-5">
            <Typography type="h4" weight="semibold">
              Recepción del ingreso
            </Typography>

            <Controller
              name="received"
              control={control}
              render={({ field }) => (
                <Checkbox
                  name={field.name}
                  isSelected={Boolean(field.value)}
                  onChange={(selected) => {
                    field.onChange(selected);

                    if (!selected) {
                      clearErrors('scheduledDate');
                    }
                  }}
                  isDisabled={locked}
                  variant="secondary"
                >
                  <Checkbox.Content className="items-start gap-3">
                    <Checkbox.Control className="mt-0.5 shrink-0">
                      <Checkbox.Indicator />
                    </Checkbox.Control>

                    <div className="min-w-0 space-y-1">
                      <Label>Ya recibí este dinero</Label>

                      <span className="typography--body-sm block text-muted">
                        Inclúyelo en tus ingresos reales.
                      </span>
                    </div>
                  </Checkbox.Content>
                </Checkbox>
              )}
            />

            {received && (
              <div
                className={cn(
                  'flex items-start gap-2.5 rounded-xl p-3',
                  typeof scheduledDate === 'string' && scheduledDate > today
                    ? 'bg-warning/10 text-amber-600'
                    : 'bg-surface-secondary text-muted',
                )}
              >
                <IconInfoCircle
                  size={18}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0"
                  aria-hidden="true"
                />

                <p className="typography--body-xs">
                  La fecha prevista debe ser hoy o anterior para registrar el
                  ingreso como recibido.
                </p>
              </div>
            )}
          </section>
        )}

        {/* Confirmación de edición */}
        {editing && wasReceived && (
          <section className="min-w-0 space-y-4 rounded-2xl border border-warning/30 bg-warning/5 p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <IconInfoCircle
                size={22}
                strokeWidth={1.75}
                className="mt-0.5 shrink-0 text-amber-600"
                aria-hidden="true"
              />

              <div className="min-w-0 space-y-1">
                <Typography type="h4" weight="semibold">
                  Modificar un ingreso recibido
                </Typography>

                <Typography type="body-sm" color="muted">
                  Este ingreso ya fue registrado como recibido. Los cambios
                  pueden modificar tus métricas financieras reales.
                </Typography>
              </div>
            </div>

            <Controller
              name="confirmReceived"
              control={control}
              render={({ field, fieldState }) => (
                <Checkbox
                  name={field.name}
                  isSelected={Boolean(field.value)}
                  onChange={(selected) => {
                    field.onChange(selected);

                    if (selected) {
                      clearErrors('confirmReceived');
                    }
                  }}
                  isDisabled={locked}
                  isInvalid={fieldState.invalid}
                  variant="secondary"
                >
                  <Checkbox.Content className="items-start gap-2.5">
                    <Checkbox.Control className="mt-0.5 shrink-0">
                      <Checkbox.Indicator />
                    </Checkbox.Control>

                    <Label className="typography--body-sm font-normal">
                      Entiendo las consecuencias y quiero modificar este
                      ingreso.
                    </Label>
                  </Checkbox.Content>
                </Checkbox>
              )}
            />

            {errors.confirmReceived?.message && (
              <p role="alert" className="typography--body-xs text-red-600">
                {errors.confirmReceived.message}
              </p>
            )}
          </section>
        )}

        {/* Error de la operación */}
        {errors.root?.server?.message && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-danger/20 bg-danger/5 p-3"
          >
            <IconAlertCircle
              size={20}
              strokeWidth={1.75}
              className="mt-0.5 shrink-0 text-red-600"
              aria-hidden="true"
            />

            <p className="typography--body-sm wrap-break-word text-red-600">
              {errors.root.server.message}
            </p>
          </div>
        )}

        {/* Acciones */}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {!locked && (
            <Link
              href={cancelHref}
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
            isDisabled={
              isSubmitting ||
              (editing && uncertain) ||
              (editing && wasReceived && !confirmReceived)
            }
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
                : 'Creando ingreso…'
              : uncertain && !editing
                ? 'Reintentar creación'
                : editing
                  ? 'Guardar cambios'
                  : 'Crear ingreso'}
          </Button>
        </div>
      </form>
    </I18nProvider>
  );
};
