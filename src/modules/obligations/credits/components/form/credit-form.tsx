'use client';

import {
  Button,
  I18nProvider,
  Spinner,
  Typography,
  toast,
} from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  IconAlertCircle,
  IconArrowUpRight,
  IconCheck,
  IconPlus,
  IconRefresh,
} from '@tabler/icons-react';
import type { Route } from 'next';
import Link from 'next/link';
import { unstable_rethrow } from 'next/navigation';
import { useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';

import { cn } from '@/lib/cn';
import { isValidISODate, todayInBogota } from '@/lib/dates';
import type { CategoryRow } from '@/modules/categories/schema';
import type { CreditWithCategory } from '@/modules/finance/types';

import { createCreditAction, updateCreditAction } from '../../actions';
import { useCreditPreview } from '../../hooks/use-credit-preview';
import {
  type CreditInput,
  type CreditOutput,
  creditSchema,
} from '../../schema';
import { CreditAmountSection } from './amount-section';
import { CreditIdentitySection } from './identity-section';
import { CreditPlanSummary } from './preview-section';
import { CreditTypeSection } from './type-section';

interface CreditFormProps {
  categories: CategoryRow[];
  credit?: CreditWithCategory;
}

interface CreditCreationAttempt {
  fingerprint: string;
  payload: CreditOutput & {
    requestId: string;
  };
}

export const CreditForm = ({ categories, credit }: CreditFormProps) => {
  const today = todayInBogota();
  const editing = Boolean(credit);

  const attemptRef = useRef<CreditCreationAttempt | null>(null);
  const originalRevision = useRef(credit?.edit_revision);
  const [uncertain, setUncertain] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [historyEnabled, setHistoryEnabled] = useState(false);

  const form = useForm<CreditInput, unknown, CreditOutput>({
    resolver: zodResolver(creditSchema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: {
      title: credit?.title ?? '',
      creditorName: credit?.creditor_name ?? '',
      description: credit?.description ?? '',
      categoryId: credit?.category_id ?? '',
      mode: credit?.mode ?? 'KNOWN',
      principal: credit?.principal_amount ?? '',
      interestRate: credit?.interest_rate ?? '',
      knownInstallmentAmount: credit?.known_installment_amount ?? '',
      ...(credit?.rate_type ? { rateType: credit.rate_type } : {}),
      installmentCount: credit ? String(credit.installment_count) : '',
      startDate: credit?.start_date ?? '',
      firstDueDate: credit?.first_due_date ?? '',
      historicalPaidInstallments: '0',
      historicalPaidOn: '',
    },
  });

  const {
    control,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = form;

  const [
    title,
    creditorName,
    selectedMode,
    principal,
    interestRate,
    rateType,
    knownInstallmentAmount,
    installmentCount,
    startDate,
    firstDueDate,
    historicalPaidInstallments,
  ] = useWatch({
    control,
    name: [
      'title',
      'creditorName',
      'mode',
      'principal',
      'interestRate',
      'rateType',
      'knownInstallmentAmount',
      'installmentCount',
      'startDate',
      'firstDueDate',
      'historicalPaidInstallments',
    ],
  });

  const mode = selectedMode ?? 'KNOWN';
  const historical = Number(historicalPaidInstallments ?? 0);

  const hasValidSchedule =
    Boolean(startDate) &&
    Boolean(firstDueDate) &&
    isValidISODate(startDate ?? '') &&
    isValidISODate(firstDueDate ?? '') &&
    (firstDueDate ?? '') > (startDate ?? '');

  const preview = useCreditPreview({
    mode,
    principal,
    interestRate,
    rateType,
    knownInstallmentAmount,
    installmentCount,
    firstDueDate: hasValidSchedule ? (firstDueDate ?? '') : '',
  });

  const cancelHref = (
    credit ? `/credits/${credit.id}` : '/obligations?view=credits'
  ) as Route;

  const locked = isSubmitting || uncertain;
  const saveBlocked = editing && (conflict || uncertain);

  const handleHistoryChange = (enabled: boolean) => {
    if (locked) return;

    setHistoryEnabled(enabled);

    if (!enabled) {
      setValue('historicalPaidInstallments', '0', {
        shouldDirty: true,
      });

      setValue('historicalPaidOn', '', {
        shouldDirty: true,
      });

      clearErrors(['historicalPaidInstallments', 'historicalPaidOn']);
    }
  };

  const onSubmit = async (values: CreditOutput) => {
    if (saveBlocked) return;
    clearErrors('root.server');

    if (!editing && historyEnabled && values.historicalPaidInstallments < 1) {
      setError(
        'historicalPaidInstallments',
        {
          type: 'validate',
          message: 'Indica al menos una cuota pagada.',
        },
        { shouldFocus: true },
      );

      return;
    }

    try {
      let result: Awaited<ReturnType<typeof updateCreditAction>>;

      if (credit) {
        result = await updateCreditAction({
          ...values,
          id: credit.id,
          expectedRevision: originalRevision.current,
        });
      } else {
        const fingerprint = JSON.stringify(values);
        const previous = attemptRef.current;

        const attempt =
          previous && (uncertain || previous.fingerprint === fingerprint)
            ? previous
            : {
                fingerprint,
                payload: {
                  ...values,
                  requestId: crypto.randomUUID(),
                },
              };

        attemptRef.current = attempt;

        result = await createCreditAction(attempt.payload);
      }

      if (result.status === 'error') {
        const message = result.message ?? 'No pudimos guardar el crédito.';

        if (credit && result.reason === 'conflict') setConflict(true);
        if (credit && result.reason === 'uncertain') setUncertain(true);
        setError('root.server', { message });
        toast.danger(message);

        return;
      }

      // Las acciones redirigen después de guardar correctamente.
      throw new Error('Unexpected credit action result');
    } catch (error) {
      unstable_rethrow(error);

      setUncertain(true);

      const message = editing
        ? 'No pudimos confirmar los cambios. Consulta el crédito antes de volver a editarlo.'
        : 'No pudimos confirmar la creación. Puedes reintentar la misma solicitud sin cambiar sus datos.';

      setError('root.server', { message });
      toast.danger(message);
    }
  };

  return (
    <I18nProvider locale="es-CO">
      <form
        aria-label="Datos del crédito"
        aria-busy={isSubmitting}
        onSubmit={(event) => {
          if (isSubmitting) {
            event.preventDefault();
            return;
          }

          if (saveBlocked) {
            event.preventDefault();
            return;
          }

          const activeElement = document.activeElement;

          // Confirma el valor de los NumberField antes de validar.
          if (
            activeElement instanceof HTMLInputElement &&
            activeElement.hasAttribute('data-credit-number')
          ) {
            activeElement.blur();
          }

          void handleSubmit(onSubmit)(event);
        }}
        noValidate
        className="@container min-w-0 space-y-4"
      >
        {errors.root?.server?.message && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4"
          >
            <IconAlertCircle
              size={20}
              strokeWidth={1.75}
              className="mt-0.5 shrink-0 text-red-600"
              aria-hidden="true"
            />

            <div className="min-w-0 space-y-1">
              <Typography
                type="body-sm"
                weight="semibold"
                className="text-red-600"
              >
                {conflict
                  ? 'Este crédito cambió'
                  : editing && uncertain
                    ? 'No pudimos confirmar el resultado'
                    : 'No pudimos guardar el crédito'}
              </Typography>

              <Typography
                type="body-sm"
                className="wrap-break-word text-red-600"
              >
                {errors.root.server.message}
              </Typography>
            </div>
          </div>
        )}

        {credit && (conflict || uncertain) && (
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <Link
              href={`/credits/${credit.id}`}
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

        <div className="flex min-w-0 flex-col gap-4">
          <Controller
            name="mode"
            control={control}
            render={({ field, fieldState }) => (
              <CreditTypeSection
                name={field.name}
                value={mode}
                onChange={(value) => {
                  clearErrors([
                    'principal',
                    'interestRate',
                    'rateType',
                    'knownInstallmentAmount',
                  ]);

                  field.onChange(value);
                }}
                onBlur={field.onBlur}
                editing={editing}
                disabled={locked}
                error={fieldState.error?.message}
              />
            )}
          />

          <CreditIdentitySection
            form={form}
            categories={categories}
            locked={locked}
          />

          <CreditAmountSection
            form={form}
            mode={mode}
            today={today}
            locked={locked}
            historyEnabled={historyEnabled}
            onHistoryChange={handleHistoryChange}
          />

          <CreditPlanSummary
            title={title ?? ''}
            creditorName={creditorName ?? ''}
            mode={mode}
            preview={preview.state}
            installmentCount={String(installmentCount ?? '')}
            firstDueDate={firstDueDate ?? ''}
            historicalPaidInstallments={historical}
            onRetry={preview.retry}
          />
        </div>

        <div className="grid grid-cols-2 gap-3 sm:flex sm:justify-end">
          {!locked && (
            <Link
              href={cancelHref as Route}
              className="button button--outline button--lg flex w-full items-center justify-center sm:w-auto"
            >
              Cancelar
            </Link>
          )}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            className={cn('w-full sm:w-auto', locked && 'col-span-2')}
            isPending={isSubmitting}
            isDisabled={isSubmitting || saveBlocked}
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
                : 'Creando crédito'
              : uncertain
                ? 'Reintentar creación'
                : editing
                  ? 'Guardar cambios'
                  : 'Crear crédito'}
          </Button>
        </div>
      </form>
    </I18nProvider>
  );
};
