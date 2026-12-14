'use client';

import { IconInfoCircle } from '@tabler/icons-react';
import { useRef } from 'react';

import { Field, FormError } from '@/components/ui/field';
import { Input, Select, Textarea } from '@/components/ui/input';
import { SubmitButton } from '@/components/ui/submit-button';
import { todayInBogota } from '@/lib/dates';
import { createRequestId, useActionForm } from '@/lib/use-action-form';
import {
  createAccountAction,
  updateAccountAction,
} from '@/modules/finance/actions';
import type { AccountWithCategory, CategoryRow } from '@/modules/finance/types';
import { accountSchema } from '../finance/schema';

export function AccountForm({
  categories,
  account,
}: {
  categories: CategoryRow[];
  account?: AccountWithCategory;
}) {
  const today = todayInBogota();
  const requestIdRef = useRef<string | null>(null);
  const editing = Boolean(account);

  const { form, state, submit, pending } = useActionForm(
    accountSchema,
    async (values) => {
      requestIdRef.current ??= createRequestId();
      if (editing && account) {
        return updateAccountAction({ ...values, id: account.id });
      }
      return createAccountAction({
        ...values,
        requestId: requestIdRef.current,
      });
    },
    {
      type: account?.type ?? 'ACCOUNT_PAYABLE',
      title: account?.title ?? '',
      counterpartyName: account?.counterparty_name ?? '',
      description: account?.description ?? '',
      categoryId: account?.category_id ?? '',
      amount: account ? String(account.initial_amount) : '',
      dueDate: account?.due_date ?? today,
      historicalPaidAmount: '0',
      historicalPaidOn: '',
    },
  );

  const {
    register,
    watch,
    formState: { errors },
  } = form;

  const type = watch('type');
  const historical = String(watch('historicalPaidAmount') ?? '');

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <FormError
        message={state.status === 'error' ? state.message : undefined}
      />

      <div className="form-section">
        <h2 className="text-[15px] font-semibold text-ink">Tipo de cuenta</h2>
        <div className="grid grid-cols-2 gap-3">
          <label
            className={`cursor-pointer rounded-2xl border p-3 text-sm ${
              type === 'ACCOUNT_PAYABLE'
                ? 'border-brand bg-mint-soft text-brand-dark'
                : 'border-line bg-surface text-ink-soft'
            }`}
          >
            <input
              type="radio"
              value="ACCOUNT_PAYABLE"
              className="sr-only"
              {...register('type')}
            />
            <span className="block font-semibold">Por pagar</span>
            <span className="mt-0.5 block text-[12px]">
              Una deuda que debes cubrir.
            </span>
          </label>
          <label
            className={`cursor-pointer rounded-2xl border p-3 text-sm ${
              type === 'ACCOUNT_RECEIVABLE'
                ? 'border-brand bg-mint-soft text-brand-dark'
                : 'border-line bg-surface text-ink-soft'
            }`}
          >
            <input
              type="radio"
              value="ACCOUNT_RECEIVABLE"
              className="sr-only"
              {...register('type')}
            />
            <span className="block font-semibold">Por cobrar</span>
            <span className="mt-0.5 block text-[12px]">
              Dinero que alguien te debe.
            </span>
          </label>
        </div>
      </div>

      <div className="form-section">
        <h2 className="text-[15px] font-semibold text-ink">
          Datos de la cuenta
        </h2>
        <Field label="Nombre" htmlFor="title" error={errors.title?.message}>
          <Input
            id="title"
            placeholder="Ej. Arriendo de junio"
            {...register('title')}
          />
        </Field>
        <Field
          label="Persona o entidad"
          htmlFor="counterpartyName"
          optional
          error={errors.counterpartyName?.message}
        >
          <Input
            id="counterpartyName"
            placeholder="Ej. María o Inmobiliaria"
            {...register('counterpartyName')}
          />
        </Field>
        <Field
          label="Categoría"
          htmlFor="categoryId"
          error={errors.categoryId?.message}
        >
          <Select id="categoryId" {...register('categoryId')}>
            <option value="">Sin categoría</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label="Descripción"
          htmlFor="description"
          optional
          error={errors.description?.message}
        >
          <Textarea id="description" rows={2} {...register('description')} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Monto total"
            htmlFor="amount"
            error={errors.amount?.message}
          >
            <Input
              id="amount"
              inputMode="decimal"
              placeholder="500000"
              {...register('amount')}
            />
          </Field>
          <Field
            label="Vencimiento"
            htmlFor="dueDate"
            error={errors.dueDate?.message}
          >
            <Input
              id="dueDate"
              type="date"
              readOnly={editing}
              {...register('dueDate')}
            />
          </Field>
        </div>
      </div>

      {!editing ? (
        <div className="form-section">
          <div className="flex items-start gap-2">
            <IconInfoCircle
              size={18}
              className="mt-0.5 shrink-0 text-ink-faint"
            />
            <div>
              <h2 className="text-[15px] font-semibold text-ink">
                Pagos ya realizados
              </h2>
              <p className="text-[13px] text-ink-soft">
                Si ya abonaste parte de esta cuenta, regístralo para partir del
                saldo correcto.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="Monto ya pagado"
              htmlFor="historicalPaidAmount"
              optional
              error={errors.historicalPaidAmount?.message}
            >
              <Input
                id="historicalPaidAmount"
                inputMode="decimal"
                placeholder="0"
                {...register('historicalPaidAmount')}
              />
            </Field>
            {historical && historical !== '0' ? (
              <Field
                label="Fecha del pago"
                htmlFor="historicalPaidOn"
                error={errors.historicalPaidOn?.message}
              >
                <Input
                  id="historicalPaidOn"
                  type="date"
                  max={today}
                  {...register('historicalPaidOn')}
                />
              </Field>
            ) : null}
          </div>
        </div>
      ) : null}

      <SubmitButton
        pending={pending}
        pendingLabel={editing ? 'Guardando cambios…' : 'Crear cuenta'}
      >
        {editing ? 'Guardar cambios' : 'Crear cuenta'}
      </SubmitButton>
    </form>
  );
}
