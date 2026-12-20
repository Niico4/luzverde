'use client';

import {
  Button,
  I18nProvider,
  Spinner,
  Typography,
  toast,
} from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { IconAlertCircle, IconCheck, IconPlus } from '@tabler/icons-react';
import type { Route } from 'next';
import Link from 'next/link';
import { unstable_rethrow } from 'next/navigation';
import { useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';

import { isValidISODate, todayInBogota } from '@/lib/dates';
import type { CategoryRow } from '@/modules/categories/schema';
import type { CreditWithCategory } from '@/modules/finance/types';

import { createCreditAction, updateCreditAction } from '../actions';
import { useCreditPreview } from '../hooks/use-credit-preview';
import { type CreditInput, type CreditOutput, creditSchema } from '../schema';
import { CreditGeneralFields } from './credit-general-fields';
import { CreditHistoryFields } from './credit-history-fields';
import { CreditModeSelector } from './credit-mode-selector';
import { CreditPlanSummary } from './credit-plan-summary';
import { CreditTermsFields } from './credit-terms-fields';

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
  const [uncertain, setUncertain] = useState(false);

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
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = form;

  const [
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

  const onSubmit = async (values: CreditOutput) => {
    clearErrors('root.server');

    try {
      let result: Awaited<ReturnType<typeof createCreditAction>>;

      if (credit) {
        result = await updateCreditAction({
          ...values,
          id: credit.id,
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

        setError('root.server', { message });

        toast.danger(message);

        return;
      }

      // Las acciones de creación y edición redirigen
      // después de guardar correctamente.
      throw new Error('Unexpected credit action result');
    } catch (error) {
      unstable_rethrow(error);

      if (!editing) {
        setUncertain(true);
      }

      const message = editing
        ? 'No pudimos confirmar los cambios. Verifica el estado del crédito antes de volver a intentarlo.'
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

          const activeElement = document.activeElement;

          // Confirma los campos numéricos de cantidades
          // antes de que React Hook Form valide sus valores.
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
                No pudimos guardar el crédito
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

        <div className="grid min-w-0 items-start gap-4 @min-[860px]:grid-cols-[minmax(0,1fr)_320px] @min-[1100px]:grid-cols-[minmax(0,1fr)_360px]">
          <div className="flex min-w-0 flex-col gap-4">
            <Controller
              name="mode"
              control={control}
              render={({ field, fieldState }) => (
                <CreditModeSelector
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

            <CreditGeneralFields
              form={form}
              categories={categories}
              locked={locked}
            />

            <CreditTermsFields
              form={form}
              mode={mode}
              today={today}
              locked={locked}
            />

            {!editing && (
              <CreditHistoryFields form={form} today={today} locked={locked} />
            )}
          </div>

          <aside className="flex min-w-0 flex-col gap-3 @min-[860px]:sticky @min-[860px]:top-24">
            <CreditPlanSummary
              mode={mode}
              preview={preview.state}
              installmentCount={String(installmentCount ?? '')}
              firstDueDate={firstDueDate ?? ''}
              historicalPaidInstallments={historical}
              onRetry={preview.retry}
            />

            <div className="grid min-w-0 gap-2">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                isPending={isSubmitting}
                isDisabled={isSubmitting}
              >
                {isSubmitting ? (
                  <Spinner size="sm" color="current" aria-hidden="true" />
                ) : editing ? (
                  <IconCheck size={18} strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <IconPlus size={18} strokeWidth={1.75} aria-hidden="true" />
                )}

                {isSubmitting
                  ? 'Guardando crédito…'
                  : uncertain
                    ? 'Reintentar creación'
                    : editing
                      ? 'Guardar cambios'
                      : 'Crear crédito'}
              </Button>

              {!locked && (
                <Link
                  href={cancelHref}
                  className="button button--ghost button--lg w-full"
                >
                  Cancelar
                </Link>
              )}
            </div>
          </aside>
        </div>
      </form>
    </I18nProvider>
  );
};
