'use client';

import {
  Button,
  Checkbox,
  DateField,
  DatePicker,
  FieldError,
  I18nProvider,
  Input,
  Label,
  ListBox,
  Select,
  Spinner,
  TextArea,
  TextField,
} from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { parseDate } from '@internationalized/date';
import {
  IconAlertCircle,
  IconArrowUpRight,
  IconCalendar,
  IconCheck,
  IconPlus,
  IconRefresh,
  IconRepeat,
} from '@tabler/icons-react';
import type { Route } from 'next';
import Link from 'next/link';
import { unstable_rethrow } from 'next/navigation';
import { useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';

import { DatePickerCalendar } from '@/components/date-picker-calendar';
import { FieldHelp } from '@/components/field-help';
import type { ActionState } from '@/lib/action-state';
import { isValidISODate, todayInBogota } from '@/lib/dates';
import type { CategoryRow } from '@/modules/categories/schema';
import {
  SelectionCardGroup,
  type SelectionCardOption,
} from '@/modules/components/selection-card-group';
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

// Misma intención visual que las secciones de Obligations.
// Sustituir por el token compartido al extraer SECTION_CLASS_NAME.
const SECTION_CLASS_NAME =
  'min-w-0 space-y-5 rounded-2xl border border-border bg-surface p-4 sm:p-5';

const incomeFields = [
  'title',
  'amount',
  'categoryId',
  'scheduledDate',
  'description',
  'isRecurring',
  'frequency',
  'confirmReceived',
] as const satisfies readonly (keyof IncomeInput)[];

const incomeTypes = [
  {
    value: 'single',
    label: 'Una sola vez',
    description: 'Un ingreso puntual.',
    icon: IconCalendar,
  },
  {
    value: 'recurring',
    label: 'Periódicamente',
    description: 'Un ingreso que se repite.',
    icon: IconRepeat,
  },
] as const satisfies readonly SelectionCardOption[];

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
  const originalRevision = useRef(income?.edit_revision);

  const [uncertain, setUncertain] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const [confirmAbandon, setConfirmAbandon] = useState(false);
  const [conflict, setConflict] = useState(false);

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

  const saving = isSubmitting || isRetrying;
  const locked = saving || uncertain;

  const belongsToSeries = Boolean(
    income?.is_recurring ||
      income?.recurring_frequency ||
      income?.parent_recurring_id ||
      income?.recurrence_anchor ||
      income?.generated_period,
  );

  const showSaveError = (result: ActionState) => {
    if (!uncertain) {
      for (const field of incomeFields) {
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
      message:
        result.message ??
        (editing
          ? 'No pudimos actualizar el ingreso.'
          : 'No pudimos crear el ingreso.'),
    });
  };

  const showUncertainCreation = () => {
    setUncertain(true);

    setError('root.server', {
      message:
        'La creación podría haberse completado. Puedes reintentar la solicitud original sin cambiar sus datos.',
    });
  };

  const submitCreation = async (attempt: CreationAttempt) => {
    try {
      const result = await createIncomeAction(attempt.payload);

      if (result.status === 'error') {
        if (result.reason === 'uncertain') {
          showUncertainCreation();
        } else {
          showSaveError(result);
        }

        return;
      }

      if (result.status === 'success') {
        attemptRef.current = null;
        return;
      }

      throw new Error('Unexpected create income result');
    } catch (error) {
      unstable_rethrow(error);
      showUncertainCreation();
    }
  };

  const retryCreation = async () => {
    const attempt = attemptRef.current;

    if (!attempt || !uncertain || saving) return;

    setConfirmAbandon(false);
    setIsRetrying(true);
    clearErrors('root.server');

    try {
      await submitCreation(attempt);
    } finally {
      setIsRetrying(false);
    }
  };

  const onSubmit = async (values: IncomeOutput) => {
    if (uncertain || (editing && conflict)) return;

    clearErrors('root.server');

    if (!editing && values.received && values.scheduledDate > todayInBogota()) {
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
          expectedRevision: originalRevision.current,
          isRecurring: income.is_recurring,
          frequency: income.recurring_frequency ?? '',
        });

        if (result.status === 'error') {
          showSaveError(result);

          if (result.reason === 'conflict') {
            setConflict(true);
          }

          if (result.reason === 'uncertain') {
            setUncertain(true);
          }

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
        previous && previous.fingerprint === fingerprint
          ? previous
          : {
              fingerprint,
              payload: {
                ...normalizedValues,
                requestId: crypto.randomUUID(),
              },
            };

      attemptRef.current = attempt;

      await submitCreation(attempt);
    } catch (error) {
      unstable_rethrow(error);

      if (!editing) {
        showUncertainCreation();
        return;
      }

      setUncertain(true);

      setError('root.server', {
        message:
          'No pudimos confirmar los cambios. Actualiza la página y verifica el ingreso antes de volver a editarlo.',
      });
    }
  };

  return (
    <I18nProvider locale="es-CO">
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="flex w-full min-w-0 flex-col gap-5"
        noValidate
      >
        {/* Información del ingreso */}
        <section className={SECTION_CLASS_NAME}>
          <header className="space-y-1">
            <h2 className="typography--h4 font-semibold">
              Información del ingreso
            </h2>

            <p className="typography--body-sm text-muted">
              {editing
                ? 'Actualiza los datos de este ingreso.'
                : 'Registra el importe y la fecha en que esperas recibirlo.'}
            </p>
          </header>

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
                className="min-w-0"
              >
                <Label isRequired>Nombre del ingreso</Label>

                <Input
                  ref={field.ref}
                  variant="secondary"
                  placeholder="Ej. Salario de diciembre"
                  maxLength={120}
                />

                <FieldError>{fieldState.error?.message}</FieldError>
              </TextField>
            )}
          />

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
                  className="min-w-0"
                >
                  <div className="flex items-center gap-1.5">
                    <Label isRequired>Importe (COP)</Label>

                    <FieldHelp ariaLabel="Información sobre el importe del ingreso">
                      Es el dinero que esperas recibir, sin separadores de
                      miles. Por ejemplo, escribe 2500000.
                    </FieldHelp>
                  </div>

                  <Input
                    ref={field.ref}
                    type="text"
                    inputMode="decimal"
                    variant="secondary"
                    placeholder="Ej. 2500000"
                    className="w-full tabular-nums"
                  />

                  <FieldError>{fieldState.error?.message}</FieldError>
                </TextField>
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
                  className="min-w-0"
                >
                  <div className="flex items-center gap-1.5">
                    <Label isRequired>Fecha prevista</Label>

                    <FieldHelp ariaLabel="Información sobre la fecha prevista">
                      Es el día en que esperas recibir este dinero. No significa
                      que ya lo hayas recibido.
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
                    <DatePickerCalendar label="Fecha prevista" />
                  </DatePicker.Popover>
                </DatePicker>
              )}
            />
          </div>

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
                onBlur={field.onBlur}
                isDisabled={locked}
                isInvalid={fieldState.invalid}
                validationBehavior="aria"
                variant="secondary"
                fullWidth
                className="min-w-0"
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
        </section>

        {/* Recurrencia */}
        {editing ? (
          <section className={SECTION_CLASS_NAME}>
            <header className="space-y-1">
              <h2 className="typography--h4 font-semibold">Recurrencia</h2>
              <p className="typography--body-sm text-muted">
                La configuración de la serie no se modifica aquí.
              </p>
            </header>

            <div className="flex items-start gap-3 rounded-xl bg-background p-3">
              {belongsToSeries ? (
                <IconRepeat
                  size={20}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0 text-muted"
                  aria-hidden="true"
                />
              ) : (
                <IconCalendar
                  size={20}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0 text-muted"
                  aria-hidden="true"
                />
              )}

              <div className="min-w-0 space-y-1">
                <p className="typography--body-sm font-medium text-foreground">
                  {belongsToSeries ? 'Ingreso de una serie' : 'Ingreso único'}
                </p>
                {belongsToSeries && frequency && (
                  <p className="typography--body-xs text-muted">
                    {getIncomeFrequencyLabel(frequency)}
                  </p>
                )}
              </div>
            </div>
          </section>
        ) : (
          <>
            <Controller
              name="isRecurring"
              control={control}
              render={({ field, fieldState }) => (
                <SelectionCardGroup
                  title="¿Se repite este ingreso?"
                  description="Elige si recibirás este dinero una vez o periódicamente."
                  ariaLabel="Tipo de ingreso"
                  name={field.name}
                  value={
                    field.value === true
                      ? 'recurring'
                      : field.value === false
                        ? 'single'
                        : ''
                  }
                  options={incomeTypes}
                  onChange={(value) => {
                    const recurring = value === 'recurring';
                    field.onChange(recurring);

                    if (!recurring) {
                      setValue('frequency', '', { shouldDirty: true });
                      clearErrors('frequency');
                    }
                  }}
                  onBlur={field.onBlur}
                  disabled={locked}
                  required
                  invalid={fieldState.invalid}
                  error={fieldState.error?.message}
                />
              )}
            />

            {isRecurring && (
              <section className={SECTION_CLASS_NAME}>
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
                      onBlur={field.onBlur}
                      placeholder="Selecciona una frecuencia"
                      isRequired
                      isDisabled={locked}
                      isInvalid={fieldState.invalid}
                      validationBehavior="aria"
                      variant="secondary"
                      fullWidth
                      className="min-w-0"
                    >
                      <div className="flex items-center gap-1.5">
                        <Label isRequired>¿Cada cuánto se repite?</Label>
                        <FieldHelp ariaLabel="Información sobre la frecuencia">
                          <p>Mensual: cada mes según la fecha de referencia.</p>
                          <p className="mt-2">
                            Quincenal: el día 15 y el último día del mes.
                          </p>
                          <p className="mt-2">Semanal: cada siete días.</p>
                        </FieldHelp>
                      </div>

                      <Select.Trigger ref={field.ref}>
                        <Select.Value />
                        <Select.Indicator />
                      </Select.Trigger>

                      <Select.Popover>
                        <ListBox>
                          <ListBox.Item id="MONTHLY" textValue="Mensual">
                            Mensual
                            <ListBox.ItemIndicator />
                          </ListBox.Item>
                          <ListBox.Item id="SEMIMONTHLY" textValue="Quincenal">
                            Quincenal
                            <ListBox.ItemIndicator />
                          </ListBox.Item>
                          <ListBox.Item id="WEEKLY" textValue="Semanal">
                            Semanal
                            <ListBox.ItemIndicator />
                          </ListBox.Item>
                        </ListBox>
                      </Select.Popover>

                      <FieldError>{fieldState.error?.message}</FieldError>
                    </Select>
                  )}
                />
              </section>
            )}
          </>
        )}

        {/* Estado y detalles */}
        <section className={SECTION_CLASS_NAME}>
          <header className="space-y-1">
            <h2 className="typography--h4 font-semibold">Estado y detalles</h2>

            <p className="typography--body-sm text-muted">
              {editing
                ? 'Añade información que te ayude a reconocer este ingreso.'
                : 'Indica si ya recibiste el dinero y añade notas si las necesitas.'}
            </p>
          </header>

          {!editing && (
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
                  className="w-full"
                >
                  <Checkbox.Content className="items-start gap-3">
                    <Checkbox.Control className="mt-0.5 shrink-0">
                      <Checkbox.Indicator />
                    </Checkbox.Control>

                    <div className="min-w-0 space-y-1">
                      <Label>Ya recibí este dinero</Label>

                      <span className="typography--body-xs block text-muted">
                        Se incluirá en tus ingresos reales.
                      </span>
                    </div>
                  </Checkbox.Content>
                </Checkbox>
              )}
            />
          )}

          {!editing &&
            received &&
            typeof scheduledDate === 'string' &&
            scheduledDate > today && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-xl bg-warning/10 p-3"
              >
                <IconAlertCircle
                  size={18}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0 text-amber-600"
                  aria-hidden="true"
                />

                <p className="typography--body-xs text-amber-600">
                  Selecciona una fecha de hoy o anterior para registrar el
                  ingreso como recibido.
                </p>
              </div>
            )}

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
                className="min-w-0"
              >
                <Label>Notas adicionales</Label>

                <TextArea
                  ref={field.ref}
                  variant="secondary"
                  rows={3}
                  maxLength={600}
                  placeholder="Ej. Detalles importantes de este ingreso."
                  className="w-full resize-y"
                />

                <FieldError>{fieldState.error?.message}</FieldError>
              </TextField>
            )}
          />
        </section>

        {/* Confirmación de edición de ingreso recibido */}
        {editing && wasReceived && (
          <section className="space-y-4 rounded-2xl border border-warning/30 bg-warning/5 p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <IconAlertCircle
                size={20}
                strokeWidth={1.75}
                className="mt-0.5 shrink-0 text-amber-600"
                aria-hidden="true"
              />

              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-1.5">
                  <p className="typography--body-sm font-semibold">
                    Estás editando un ingreso recibido
                  </p>

                  <FieldHelp ariaLabel="Consecuencias de modificar un ingreso recibido">
                    Modificar el importe o la fecha de un ingreso recibido puede
                    recalcular tus métricas financieras históricas.
                  </FieldHelp>
                </div>

                <p className="typography--body-xs text-muted">
                  Estos cambios pueden afectar tus totales reales.
                </p>
              </div>
            </div>

            <Controller
              name="confirmReceived"
              control={control}
              render={({ field, fieldState }) => (
                <div className="space-y-1">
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
                        Entiendo y quiero guardar los cambios.
                      </Label>
                    </Checkbox.Content>
                  </Checkbox>

                  {fieldState.error?.message && (
                    <p
                      role="alert"
                      className="typography--body-xs text-red-600"
                    >
                      {fieldState.error.message}
                    </p>
                  )}
                </div>
              )}
            />
          </section>
        )}

        {/* Resultado de la operación */}
        {errors.root?.server?.message && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-danger/20 bg-danger/5 p-4"
          >
            <IconAlertCircle
              size={20}
              strokeWidth={1.75}
              className="mt-0.5 shrink-0 text-red-600"
              aria-hidden="true"
            />

            <div className="min-w-0 space-y-1">
              <p className="typography--body-sm font-semibold text-red-600">
                {conflict
                  ? 'Este ingreso cambió'
                  : uncertain
                    ? 'No pudimos confirmar el resultado'
                    : 'No se pudo guardar'}
              </p>

              <p className="typography--body-sm wrap-break-word text-red-600">
                {errors.root.server.message}
              </p>
            </div>
          </div>
        )}

        {/* Recuperación de creación incierta */}
        {!editing && uncertain && (
          <section className="space-y-4 rounded-2xl border border-border bg-surface p-4 sm:p-5">
            <div className="space-y-1">
              <p className="typography--body-sm font-semibold">
                ¿Qué puedes hacer ahora?
              </p>

              <p className="typography--body-xs text-muted">
                Reintentar conserva exactamente la solicitud original para
                evitar duplicados accidentales.
              </p>
            </div>

            <Link
              href="/incomes"
              target="_blank"
              rel="noopener noreferrer"
              className="button button--outline button--md"
            >
              <IconArrowUpRight
                size={17}
                strokeWidth={1.75}
                aria-hidden="true"
              />
              Revisar ingresos
            </Link>

            <div className="space-y-3 border-t border-border pt-4">
              <Checkbox
                isSelected={confirmAbandon}
                onChange={setConfirmAbandon}
                isDisabled={saving}
              >
                <Checkbox.Content className="items-start gap-2.5">
                  <Checkbox.Control className="mt-0.5 shrink-0">
                    <Checkbox.Indicator />
                  </Checkbox.Control>

                  <Label className="typography--body-xs font-normal">
                    Entiendo que el ingreso anterior podría existir y quiero
                    iniciar una creación nueva.
                  </Label>
                </Checkbox.Content>
              </Checkbox>

              <Button
                type="button"
                variant="outline"
                isDisabled={saving || !confirmAbandon}
                onPress={() => {
                  if (saving || !confirmAbandon) return;

                  attemptRef.current = null;
                  setConfirmAbandon(false);
                  setUncertain(false);
                  clearErrors('root.server');
                }}
              >
                Abandonar intento y editar datos
              </Button>
            </div>
          </section>
        )}

        {/* Recuperación de edición */}
        {income && (conflict || uncertain) && (
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <Link
              href={`/incomes/${income.id}`}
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
              type="button"
              variant="ghost"
              onPress={() => window.location.reload()}
            >
              <IconRefresh size={17} strokeWidth={1.75} aria-hidden="true" />
              Descartar borrador y recargar
            </Button>
          </div>
        )}

        {/* Acciones */}
        <div className="grid grid-cols-2 gap-3 sm:flex sm:justify-end">
          {!locked && (
            <Link
              href={cancelHref}
              className="button button--outline button--lg flex w-full items-center justify-center sm:w-auto"
            >
              Cancelar
            </Link>
          )}

          <Button
            type={!editing && uncertain ? 'button' : 'submit'}
            onPress={!editing && uncertain ? retryCreation : undefined}
            variant="primary"
            size="lg"
            className="w-full sm:w-auto"
            isPending={saving}
            isDisabled={
              saving ||
              (editing && (uncertain || conflict)) ||
              (editing && wasReceived && !confirmReceived)
            }
          >
            {saving ? (
              <Spinner size="sm" color="current" aria-hidden="true" />
            ) : editing ? (
              <IconCheck size={20} strokeWidth={1.75} aria-hidden="true" />
            ) : uncertain ? (
              <IconRefresh size={20} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <IconPlus size={20} strokeWidth={1.75} aria-hidden="true" />
            )}

            {saving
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
