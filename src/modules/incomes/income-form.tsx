'use client';

import { useRef } from 'react';

import { Field, FormError } from '@/components/ui/field';
import { Input, Select, Textarea } from '@/components/ui/input';
import { SubmitButton } from '@/components/ui/submit-button';
import { todayInBogota } from '@/lib/dates';
import { createRequestId, useActionForm } from '@/lib/use-action-form';
import {
  createIncomeAction,
  updateIncomeAction,
} from '@/modules/finance/actions';
import type { CategoryRow, IncomeWithCategory } from '@/modules/finance/types';
import { incomeSchema } from '@/modules/finance/validation';

export function IncomeForm({
  categories,
  income,
}: {
  categories: CategoryRow[];
  income?: IncomeWithCategory;
}) {
  const today = todayInBogota();
  const requestIdRef = useRef<string | null>(null);
  const editing = Boolean(income);

  const { form, state, submit, pending } = useActionForm(
    incomeSchema,
    async (values) => {
      requestIdRef.current ??= createRequestId();
      if (editing && income) {
        return updateIncomeAction({ ...values, id: income.id });
      }
      return createIncomeAction({ ...values, requestId: requestIdRef.current });
    },
    {
      title: income?.title ?? '',
      description: income?.description ?? '',
      categoryId: income?.category_id ?? '',
      amount: income ? String(income.amount) : '',
      scheduledDate: income?.scheduled_date ?? today,
      isRecurring: income?.is_recurring ?? false,
      frequency: income?.recurring_frequency ?? '',
      received: income?.state === 'received',
      confirmReceived: false,
    },
  );

  const {
    register,
    watch,
    formState: { errors },
  } = form;

  const isRecurring = watch('isRecurring');
  const received = watch('received');

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <FormError
        message={state.status === 'error' ? state.message : undefined}
      />

      <div className="form-section">
        <h2 className="text-[15px] font-semibold text-ink">
          Datos del ingreso
        </h2>
        <Field label="Nombre" htmlFor="title" error={errors.title?.message}>
          <Input
            id="title"
            placeholder="Ej. Salario de diciembre"
            {...register('title')}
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
        <div className="grid grid-cols-2 gap-3">
          <Field label="Monto" htmlFor="amount" error={errors.amount?.message}>
            <Input
              id="amount"
              inputMode="decimal"
              placeholder="2500000"
              {...register('amount')}
            />
          </Field>
          <Field
            label="Fecha esperada"
            htmlFor="scheduledDate"
            error={errors.scheduledDate?.message}
          >
            <Input
              id="scheduledDate"
              type="date"
              {...register('scheduledDate')}
            />
          </Field>
        </div>
        <Field
          label="Descripción"
          htmlFor="description"
          optional
          error={errors.description?.message}
        >
          <Textarea id="description" rows={2} {...register('description')} />
        </Field>
      </div>

      <div className="form-section">
        {editing ? (
          <p className="text-sm text-ink-soft">
            {isRecurring
              ? 'La edición conserva el calendario de la serie.'
              : 'Ingreso único'}
          </p>
        ) : (
          <label className="flex items-start justify-between gap-4">
            <span>
              <span className="block text-[15px] font-medium text-ink">
                Se repite
              </span>
              <span className="block text-[13px] text-ink-soft">
                Genera automáticamente las próximas fechas del ingreso.
              </span>
            </span>
            <input
              type="checkbox"
              className="mt-1 size-5 rounded border-line accent-[#00866A]"
              {...register('isRecurring')}
            />
          </label>
        )}
        {isRecurring && !editing ? (
          <Field
            label="Frecuencia"
            htmlFor="frequency"
            error={errors.frequency?.message}
          >
            <Select id="frequency" {...register('frequency')}>
              <option value="">Selecciona una frecuencia</option>
              <option value="MONTHLY">Mensual</option>
              <option value="SEMIMONTHLY">
                Quincenal (día 15 y último día)
              </option>
              <option value="WEEKLY">Semanal</option>
            </Select>
          </Field>
        ) : null}

        {!editing ? (
          <label className="flex items-start justify-between gap-4 border-t border-line pt-4">
            <span>
              <span className="block text-[15px] font-medium text-ink">
                Ya lo recibí
              </span>
              <span className="block text-[13px] text-ink-soft">
                Cuenta como dinero real disponible desde hoy.
              </span>
            </span>
            <input
              type="checkbox"
              className="mt-1 size-5 rounded border-line accent-[#00866A]"
              {...register('received')}
            />
          </label>
        ) : null}
        {received && !editing ? (
          <p className="text-[13px] text-ink-soft">
            Solo puedes marcar como recibido un ingreso con fecha de hoy o
            anterior.
          </p>
        ) : null}
        {editing && income?.state === 'received' ? (
          <label className="flex items-start gap-3 rounded-2xl bg-warning/10 p-3">
            <input
              type="checkbox"
              className="mt-0.5 size-4 rounded border-line accent-[#00866A]"
              {...register('confirmReceived')}
            />
            <span className="text-[13px] text-[#8a5a00]">
              Este ingreso ya fue recibido. Confirma que quieres editarlo; los
              cambios ajustan tus métricas reales.
            </span>
          </label>
        ) : null}
      </div>

      <SubmitButton
        pending={pending}
        pendingLabel={editing ? 'Guardando cambios…' : 'Crear ingreso'}
      >
        {editing ? 'Guardar cambios' : 'Crear ingreso'}
      </SubmitButton>
    </form>
  );
}
