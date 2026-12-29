'use client';

import { Button, I18nProvider, Spinner } from '@heroui/react';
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
import { useForm, useWatch } from 'react-hook-form';

import { cn } from '@/lib/cn';
import { todayInBogota } from '@/lib/dates';
import { formatAmountInput, formatCOPDecimal, money } from '@/lib/money';
import type { CategoryRow } from '@/modules/categories/schema';
import type { AccountWithCategory } from '@/modules/finance/types';
import { AccountPreviewSection } from '@/modules/obligations/simple-accounts/components/form/preview-section';

import { createAccountAction, updateAccountAction } from '../../actions';
import type { AccountInput, AccountOutput } from '../../schema';
import { AccountAmountSection } from './amount-section';
import { calculateAccountPreview, createAccountResolver } from './form-logic';
import { AccountIdentitySection } from './identity-section';
import { AccountTypeSection } from './type-section';

interface AccountFormProps {
  categories: CategoryRow[];
  account?: AccountWithCategory;
  metadataOnly?: boolean;
}

interface AccountCreationAttempt {
  fingerprint: string;
  payload: AccountOutput & {
    requestId: string;
  };
}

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

export const SimpleAccountForm = ({
  categories,
  account,
  metadataOnly = false,
}: AccountFormProps) => {
  const today = todayInBogota();
  const editing = Boolean(account);

  const attemptRef = useRef<AccountCreationAttempt | null>(null);
  const originalRevision = useRef(account?.edit_revision);
  const [uncertain, setUncertain] = useState(false);
  const [conflict, setConflict] = useState(false);

  const [includePreviousPayment, setIncludePreviousPayment] = useState(false);

  const {
    control,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<AccountInput, unknown, AccountOutput>({
    resolver: createAccountResolver({
      editing,
      includePreviousPayment,
    }),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: {
      type: account?.type ?? 'ACCOUNT_PAYABLE',
      title: account?.title ?? '',
      counterpartyName: account?.counterparty_name ?? '',
      description: account?.description ?? '',
      categoryId: account?.category_id ?? '',
      amount: account ? formatAmountInput(account.initial_amount) : '',
      dueDate: account?.due_date ?? '',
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

  const watchedTitle = useWatch({ control, name: 'title' });
  const watchedCounterpartyName = useWatch({
    control,
    name: 'counterpartyName',
  });
  const watchedDueDate = useWatch({ control, name: 'dueDate' });

  const locked = isSubmitting || uncertain;
  const saveBlocked = editing && (conflict || uncertain);

  const preview = calculateAccountPreview({
    amount,
    historicalPaidAmount,
    editing,
    includePreviousPayment,
  });

  const hasHistoricalPayment =
    !editing && includePreviousPayment && Boolean(preview?.historical.gt(0));

  const cancelHref = account
    ? `/accounts/${account.id}`
    : '/obligations?view=accounts';

  const onSubmit = async (values: AccountOutput) => {
    if (saveBlocked) return;
    clearErrors('root.server');

    if (
      !editing &&
      !uncertain &&
      includePreviousPayment &&
      money(values.historicalPaidAmount).gt(0) &&
      values.historicalPaidOn > todayInBogota()
    ) {
      setError('historicalPaidOn', {
        message: 'La fecha no puede ser posterior a hoy.',
      });

      return;
    }

    try {
      let result: Awaited<ReturnType<typeof updateAccountAction>>;

      if (account) {
        result = await updateAccountAction({
          ...values,
          id: account.id,
          dueDate: account.due_date,
          expectedRevision: originalRevision.current,
        });
      } else {
        const normalizedValues: AccountOutput = {
          ...values,
          historicalPaidAmount: includePreviousPayment
            ? values.historicalPaidAmount
            : '0.00',
          historicalPaidOn:
            includePreviousPayment && money(values.historicalPaidAmount).gt(0)
              ? values.historicalPaidOn
              : '',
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
        if (account && result.reason === 'conflict') setConflict(true);
        if (account && result.reason === 'uncertain') setUncertain(true);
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

      setUncertain(true);

      setError('root.server', {
        message: editing
          ? 'No pudimos confirmar los cambios. Consulta la cuenta antes de volver a editarla.'
          : 'No pudimos confirmar la creación. Puedes reintentar la misma solicitud sin cambiar sus datos.',
      });
    }
  };

  return (
    <I18nProvider locale="es-CO">
      <form
        noValidate
        onSubmit={(event) => {
          if (saveBlocked) {
            event.preventDefault();
            return;
          }
          void handleSubmit(onSubmit)(event);
        }}
        className="flex min-w-0 flex-col gap-5"
      >
        <AccountTypeSection control={control} locked={locked || metadataOnly} />

        <AccountIdentitySection
          control={control}
          type={type}
          categories={categories}
          locked={locked}
        />

        <AccountAmountSection
          control={control}
          type={type}
          today={today}
          editing={editing}
          locked={locked || metadataOnly}
          includePreviousPayment={includePreviousPayment}
          onPreviousPaymentChange={(selected) => {
            if (locked) return;

            setIncludePreviousPayment(selected);

            if (!selected) {
              clearErrors(['historicalPaidAmount', 'historicalPaidOn']);
            }
          }}
        />

        <AccountPreviewSection
          type={type}
          title={watchedTitle ?? ''}
          counterpartyName={watchedCounterpartyName}
          dueDate={watchedDueDate}
          editing={editing}
          total={preview ? formatCOPDecimal(preview.total) : undefined}
          historical={
            preview ? formatCOPDecimal(preview.historical) : undefined
          }
          remaining={preview ? formatCOPDecimal(preview.remaining) : undefined}
          hasPreviousPayment={hasHistoricalPayment}
        />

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

        {account && (conflict || uncertain) && (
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
              type="button"
              variant="ghost"
              onPress={() => window.location.reload()}
            >
              <IconRefresh size={17} strokeWidth={1.75} aria-hidden="true" />
              Descartar borrador y recargar
            </Button>
          </div>
        )}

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
