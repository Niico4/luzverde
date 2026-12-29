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
  createAccountActionSchema,
  deleteAccountSchema,
  payAccountSchema,
  rescheduleAccountActionSchema,
  updateAccountSchema,
} from './schema';

export async function createAccountAction(
  input: unknown,
): Promise<ActionState> {
  const parsed = createAccountActionSchema.safeParse(input);

  if (!parsed.success) {
    return actionError('Revisa los datos.', fieldErrorsFrom(parsed.error));
  }

  const data = parsed.data;
  const supabase = await createSupabaseServerClient();

  const { data: accountId, error } = await supabase.rpc(
    'create_simple_account',
    {
      p_title: data.title,
      p_description: data.description,
      p_counterparty_name: data.counterpartyName,
      p_category_id: data.categoryId || null,
      p_type: data.type,
      p_amount: data.amount,
      p_due_date: data.dueDate,
      p_historical_paid_amount: data.historicalPaidAmount,
      p_historical_paid_on: data.historicalPaidOn || null,
      p_request_id: data.requestId,
    },
  );

  if (error) {
    return actionError(toUserMessage(error));
  }

  refreshCurrentRoute();

  if (!accountId) {
    return actionError(
      'No pudimos confirmar la cuenta creada. Revisa tus cuentas antes de intentarlo nuevamente.',
    );
  }

  redirect(`/accounts/${accountId}`);
}

export async function updateAccountAction(
  input: unknown,
): Promise<ActionState & { reason?: 'conflict' | 'uncertain' }> {
  const parsed = updateAccountSchema.safeParse(input);

  if (!parsed.success) {
    return actionError('Revisa los datos.', fieldErrorsFrom(parsed.error));
  }

  const { id, ...data } = parsed.data;
  const supabase = await createSupabaseServerClient();

  const { error, status } = await supabase.rpc('update_simple_account', {
    p_account_id: id,
    p_title: data.title,
    p_description: data.description,
    p_counterparty_name: data.counterpartyName,
    p_category_id: data.categoryId || null,
    p_type: data.type,
    p_amount: data.amount,
    p_due_date: data.dueDate,
    p_expected_revision: data.expectedRevision,
  });

  if (error) {
    if (status === 0 || status === 408 || status >= 500) {
      return {
        ...actionError(
          'No pudimos confirmar los cambios. Consulta la cuenta antes de volver a editarla.',
        ),
        reason: 'uncertain',
      };
    }
    if (error.message === 'SIMPLE_ACCOUNT_EDIT_CONFLICT') {
      return { ...actionError(toUserMessage(error)), reason: 'conflict' };
    }
    return actionError(toUserMessage(error));
  }

  refreshCurrentRoute();

  redirect(`/accounts/${id}`);
}

export async function deleteAccountAction(
  input: unknown,
): Promise<ActionState & { reason?: 'conflict' | 'uncertain' }> {
  const parsed = deleteAccountSchema.safeParse(input);

  if (!parsed.success) {
    return actionError('La cuenta no es válida.');
  }

  const supabase = await createSupabaseServerClient();

  const { error, status } = await supabase.rpc('delete_simple_account', {
    p_account_id: parsed.data.id,
    p_expected_revision: parsed.data.expectedRevision,
  });

  if (error) {
    if (status === 0 || status === 408 || status >= 500) {
      return {
        ...actionError(
          'No pudimos confirmar la eliminación. Consulta la cuenta antes de volver a intentarlo.',
        ),
        reason: 'uncertain',
      };
    }
    if (error.message === 'SIMPLE_ACCOUNT_DELETE_CONFLICT') {
      return { ...actionError(toUserMessage(error)), reason: 'conflict' };
    }
    return actionError(toUserMessage(error));
  }

  refreshCurrentRoute();

  redirect('/obligations?view=accounts');
}

export async function payAccountAction(input: unknown): Promise<ActionState> {
  const parsed = payAccountSchema.safeParse(input);

  if (!parsed.success) {
    return actionError(
      'Revisa el monto del movimiento.',
      fieldErrorsFrom(parsed.error),
    );
  }

  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.rpc('pay_simple_account', {
    p_account_id: parsed.data.accountId,
    p_amount: parsed.data.amount,
    p_idempotency_key: parsed.data.idempotencyKey,
  });

  if (error) {
    return actionError(toUserMessage(error));
  }

  refreshCurrentRoute();

  return actionSuccess('Movimiento registrado correctamente.');
}

export async function rescheduleAccountAction(
  input: unknown,
): Promise<ActionState & { reason?: 'conflict' | 'uncertain' }> {
  const parsed = rescheduleAccountActionSchema.safeParse(input);

  if (!parsed.success) {
    return actionError('Revisa la nueva fecha.', fieldErrorsFrom(parsed.error));
  }

  const supabase = await createSupabaseServerClient();

  const { error, status } = await supabase.rpc('reschedule_simple_account', {
    p_account_id: parsed.data.accountId,
    p_new_due_date: parsed.data.newDueDate,
    p_reason: parsed.data.reason,
    p_expected_revision: parsed.data.expectedRevision,
    p_request_id: parsed.data.requestId,
  });

  if (error) {
    if (status === 0 || status === 408 || status >= 500) {
      return {
        ...actionError(
          'No pudimos confirmar la reprogramación. Puedes reintentar exactamente la misma solicitud o consultar la cuenta.',
        ),
        reason: 'uncertain',
      };
    }
    if (error.message === 'SIMPLE_ACCOUNT_RESCHEDULE_CONFLICT') {
      return { ...actionError(toUserMessage(error)), reason: 'conflict' };
    }
    return actionError(toUserMessage(error));
  }

  refreshCurrentRoute();

  return actionSuccess(
    'Cuenta reprogramada. La fecha anterior queda en el historial.',
  );
}
