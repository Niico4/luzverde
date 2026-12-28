'use server';

import { redirect } from 'next/navigation';

import {
  type ActionState,
  actionError,
  actionSuccess,
  fieldErrorsFrom,
} from '@/lib/action-state';
import { toUserMessage } from '@/lib/errors';
import { refreshCurrentRoute } from '@/lib/revalidation';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import {
  deleteIncomeSchema,
  endIncomeRecurrenceResultSchema,
  incomeIdSchema,
  incomeSchema,
  receiveIncomeSchema,
  updateIncomeSchema,
} from './schema';

export async function createIncomeAction(
  input: unknown,
): Promise<ActionState & { reason?: 'uncertain' }> {
  const parsed = incomeSchema.safeParse(input);

  if (!parsed.success) {
    return actionError('Revisa los datos.', fieldErrorsFrom(parsed.error));
  }

  const data = parsed.data;
  const supabase = await createSupabaseServerClient();

  const { error, status } = await supabase.rpc('create_income', {
    p_title: data.title,
    p_description: data.description,
    p_category_id: data.categoryId || null,
    p_amount: data.amount,
    p_scheduled_date: data.scheduledDate,
    p_is_recurring: data.isRecurring,
    p_frequency: data.isRecurring ? data.frequency || null : null,
    p_received: data.received,
    p_request_id: data.requestId,
  });

  if (error) {
    // PostgREST returns a SQLSTATE for database rejections. A timeout or
    // gateway failure without one does not tell us whether the write committed.
    const rejectedBeforeExecution = /^PGRST00[0-3]$/.test(error.code);
    const databaseRejected = /^[0-9A-Z]{5}$/.test(error.code);
    if (
      status === 0 ||
      ((status === 408 || status >= 500) &&
        !databaseRejected &&
        !rejectedBeforeExecution)
    ) {
      return {
        ...actionError('No pudimos confirmar la creación.'),
        reason: 'uncertain',
      };
    }
    return actionError(toUserMessage(error));
  }

  refreshCurrentRoute();

  redirect('/incomes');
}

export async function updateIncomeAction(
  input: unknown,
): Promise<ActionState & { reason?: 'conflict' | 'uncertain' }> {
  const parsed = updateIncomeSchema.safeParse(input);

  if (!parsed.success) {
    return actionError('Revisa los datos.', fieldErrorsFrom(parsed.error));
  }

  const { id, ...data } = parsed.data;
  const supabase = await createSupabaseServerClient();

  const { error, status } = await supabase.rpc('update_income', {
    p_income_id: id,
    p_title: data.title,
    p_description: data.description,
    p_category_id: data.categoryId || null,
    p_amount: data.amount,
    p_scheduled_date: data.scheduledDate,
    p_is_recurring: data.isRecurring,
    p_frequency: data.isRecurring ? data.frequency || null : null,
    p_expected_revision: data.expectedRevision,
    p_confirm_received: data.confirmReceived,
  });

  if (error) {
    if (status === 0 || status >= 500) {
      return {
        ...actionError(
          'No pudimos confirmar los cambios. Consulta el ingreso antes de volver a editarlo.',
        ),
        reason: 'uncertain',
      };
    }
    if (error.message === 'INCOME_EDIT_CONFLICT') {
      return { ...actionError(toUserMessage(error)), reason: 'conflict' };
    }
    return actionError(toUserMessage(error));
  }

  refreshCurrentRoute();

  redirect('/incomes');
}

export async function deleteIncomeAction(
  input: unknown,
): Promise<ActionState & { reason?: 'conflict' | 'uncertain' }> {
  const parsed = deleteIncomeSchema.safeParse(input);

  if (!parsed.success) {
    return actionError('Los datos del ingreso no son válidos.');
  }

  const supabase = await createSupabaseServerClient();

  const { error, status } = await supabase.rpc('delete_income', {
    p_income_id: parsed.data.id,
    p_expected_revision: parsed.data.expectedRevision,
    p_confirm_received: parsed.data.confirmReceived,
  });

  if (error) {
    if (status === 0 || status === 408 || status >= 500) {
      return {
        ...actionError(
          'No pudimos confirmar la eliminación. Consulta el ingreso antes de volver a intentarlo.',
        ),
        reason: 'uncertain',
      };
    }
    if (error.message === 'INCOME_DELETE_CONFLICT') {
      return { ...actionError(toUserMessage(error)), reason: 'conflict' };
    }
    return actionError(toUserMessage(error));
  }

  refreshCurrentRoute();

  return actionSuccess('Ingreso eliminado.');
}

export async function endIncomeRecurrenceAction(
  incomeId: string,
): Promise<ActionState & { rootDeleted?: boolean; uncertain?: boolean }> {
  const parsed = incomeIdSchema.safeParse({
    id: incomeId,
  });

  if (!parsed.success) {
    return actionError('El ingreso no es válido.');
  }

  const supabase = await createSupabaseServerClient();

  const { data, error, status } = await supabase.rpc('end_income_recurrence', {
    p_income_id: parsed.data.id,
  });

  if (error) {
    if (status === 0 || status >= 500) {
      return {
        ...actionError(
          'No pudimos confirmar el cierre. Puedes consultar el resultado reintentando.',
        ),
        uncertain: true,
      };
    }
    return actionError(toUserMessage(error));
  }

  const result = endIncomeRecurrenceResultSchema.parse(data);
  refreshCurrentRoute();

  return {
    ...actionSuccess(
      result.already_finalized
        ? 'La recurrencia ya estaba finalizada.'
        : 'Recurrencia finalizada.',
    ),
    rootDeleted: result.root_deleted,
  };
}

export async function receiveIncomeAction(
  input: unknown,
): Promise<ActionState & { reason?: 'refresh' | 'uncertain' }> {
  const parsed = receiveIncomeSchema.safeParse(input);

  if (!parsed.success) {
    return actionError('El ingreso no es válido.');
  }

  const supabase = await createSupabaseServerClient();

  const { error, status } = await supabase.rpc('receive_income', {
    p_income_id: parsed.data.id,
    p_expected_amount: parsed.data.expectedAmount,
    p_idempotency_key: parsed.data.idempotencyKey,
  });

  if (error) {
    if (status === 0 || status >= 500) {
      return {
        ...actionError('No pudimos confirmar la recepción.'),
        reason: 'uncertain',
      };
    }
    if (
      [
        'INCOME_AMOUNT_CHANGED',
        'INCOME_ALREADY_RECEIVED',
        'IDEMPOTENCY_KEY_REUSED',
        'INCOME_NOT_FOUND',
        'FUTURE_INCOME_CANNOT_BE_RECEIVED',
      ].includes(error.message)
    ) {
      return { ...actionError(toUserMessage(error)), reason: 'refresh' };
    }
    if (status === 401 || status === 403) {
      return actionError(
        toUserMessage(
          error,
          'No pudimos autorizar la recepción. Revisa tu sesión.',
        ),
      );
    }
    return actionError(toUserMessage(error));
  }

  refreshCurrentRoute();

  return actionSuccess('Ingreso marcado como recibido.');
}
