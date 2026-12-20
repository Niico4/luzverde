'use server';

import { redirect } from 'next/navigation';

import {
  type ActionState,
  actionError,
  actionSuccess,
  fieldErrorsFrom,
} from '@/lib/action-state';
import { toUserMessage } from '@/lib/errors';
import { refreshAppViews } from '@/lib/revalidation';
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

  refreshAppViews();

  if (!accountId) {
    return actionError(
      'No pudimos confirmar la cuenta creada. Revisa tus cuentas antes de intentarlo nuevamente.',
    );
  }

  redirect(`/accounts/${accountId}`);
}

export async function updateAccountAction(
  input: unknown,
): Promise<ActionState> {
  const parsed = updateAccountSchema.safeParse(input);

  if (!parsed.success) {
    return actionError('Revisa los datos.', fieldErrorsFrom(parsed.error));
  }

  const { id, ...data } = parsed.data;
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.rpc('update_simple_account', {
    p_account_id: id,
    p_title: data.title,
    p_description: data.description,
    p_counterparty_name: data.counterpartyName,
    p_category_id: data.categoryId || null,
    p_type: data.type,
    p_amount: data.amount,
    p_due_date: data.dueDate,
  });

  if (error) {
    return actionError(toUserMessage(error));
  }

  refreshAppViews();

  redirect(`/accounts/${id}`);
}

export async function deleteAccountAction(
  accountId: string,
): Promise<ActionState> {
  const parsed = deleteAccountSchema.safeParse({
    id: accountId,
  });

  if (!parsed.success) {
    return actionError('La cuenta no es válida.');
  }

  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.rpc('delete_simple_account', {
    p_account_id: parsed.data.id,
  });

  if (error) {
    return actionError(toUserMessage(error));
  }

  refreshAppViews();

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

  refreshAppViews();

  return actionSuccess('Movimiento registrado correctamente.');
}

export async function rescheduleAccountAction(
  input: unknown,
): Promise<ActionState> {
  const parsed = rescheduleAccountActionSchema.safeParse(input);

  if (!parsed.success) {
    return actionError('Revisa la nueva fecha.', fieldErrorsFrom(parsed.error));
  }

  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.rpc('reschedule_simple_account', {
    p_account_id: parsed.data.accountId,
    p_new_due_date: parsed.data.newDueDate,
    p_reason: parsed.data.reason,
    p_request_id: parsed.data.requestId,
  });

  if (error) {
    return actionError(toUserMessage(error));
  }

  refreshAppViews();

  return actionSuccess(
    'Cuenta reprogramada. La fecha anterior queda en el historial.',
  );
}
