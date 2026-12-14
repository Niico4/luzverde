'use server';

import { redirect } from 'next/navigation';

import {
  type ActionState,
  actionError,
  actionSuccess,
  fieldErrorsFrom,
} from '@/lib/action-state';
import { toUserMessage } from '@/lib/errors';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { refreshFinancialViews } from '@/modules/finance/revalidation';

import {
  deleteIncomeSchema,
  incomeIdSchema,
  incomeSchema,
  updateIncomeSchema,
} from './schema';

export async function createIncomeAction(input: unknown): Promise<ActionState> {
  const parsed = incomeSchema.safeParse(input);

  if (!parsed.success) {
    return actionError('Revisa los datos.', fieldErrorsFrom(parsed.error));
  }

  const data = parsed.data;
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.rpc('create_income', {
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
    return actionError(toUserMessage(error));
  }

  refreshFinancialViews();

  redirect('/incomes');
}

export async function updateIncomeAction(input: unknown): Promise<ActionState> {
  const parsed = updateIncomeSchema.safeParse(input);

  if (!parsed.success) {
    return actionError('Revisa los datos.', fieldErrorsFrom(parsed.error));
  }

  const { id, ...data } = parsed.data;
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.rpc('update_income', {
    p_income_id: id,
    p_title: data.title,
    p_description: data.description,
    p_category_id: data.categoryId || null,
    p_amount: data.amount,
    p_scheduled_date: data.scheduledDate,
    p_is_recurring: data.isRecurring,
    p_frequency: data.isRecurring ? data.frequency || null : null,
    p_confirm_received: data.confirmReceived,
  });

  if (error) {
    return actionError(toUserMessage(error));
  }

  refreshFinancialViews();

  redirect('/incomes');
}

export async function deleteIncomeAction(
  incomeId: string,
  confirmReceived: boolean,
): Promise<ActionState> {
  const parsed = deleteIncomeSchema.safeParse({
    id: incomeId,
    confirmReceived,
  });

  if (!parsed.success) {
    return actionError('Los datos del ingreso no son válidos.');
  }

  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.rpc('delete_income', {
    p_income_id: parsed.data.id,
    p_confirm_received: parsed.data.confirmReceived,
  });

  if (error) {
    return actionError(toUserMessage(error));
  }

  refreshFinancialViews();

  return actionSuccess('Ingreso eliminado.');
}

export async function endIncomeRecurrenceAction(
  incomeId: string,
): Promise<ActionState> {
  const parsed = incomeIdSchema.safeParse({
    id: incomeId,
  });

  if (!parsed.success) {
    return actionError('El ingreso no es válido.');
  }

  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.rpc('end_income_recurrence', {
    p_income_id: parsed.data.id,
  });

  if (error) {
    return actionError(toUserMessage(error));
  }

  refreshFinancialViews();

  return actionSuccess('Recurrencia finalizada.');
}

export async function receiveIncomeAction(
  incomeId: string,
): Promise<ActionState> {
  const parsed = incomeIdSchema.safeParse({
    id: incomeId,
  });

  if (!parsed.success) {
    return actionError('El ingreso no es válido.');
  }

  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.rpc('receive_income', {
    p_income_id: parsed.data.id,
  });

  if (error) {
    return actionError(toUserMessage(error));
  }

  refreshFinancialViews();

  return actionSuccess('Ingreso marcado como recibido.');
}
