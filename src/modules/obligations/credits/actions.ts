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
  type CreditOutput,
  createCreditActionSchema,
  deleteCreditSchema,
  payInstallmentSchema,
  settleCreditSchema,
  updateCreditSchema,
} from './schema';

const toCreditRpcParams = (data: CreditOutput) => ({
  p_title: data.title,
  p_creditor_name: data.creditorName,
  p_description: data.description,
  p_category_id: data.categoryId || null,
  p_mode: data.mode,
  p_known_installment_amount:
    data.mode === 'KNOWN' ? data.knownInstallmentAmount : null,
  p_principal: data.mode === 'CALCULATED' ? data.principal : null,
  p_interest_rate: data.mode === 'CALCULATED' ? data.interestRate : null,
  p_rate_type: data.mode === 'CALCULATED' ? data.rateType : null,
  p_installment_count: data.installmentCount,
  p_start_date: data.startDate,
  p_first_due_date: data.firstDueDate,
});

export async function createCreditAction(input: unknown): Promise<ActionState> {
  const parsed = createCreditActionSchema.safeParse(input);

  if (!parsed.success) {
    return actionError('Revisa los datos.', fieldErrorsFrom(parsed.error));
  }

  const data = parsed.data;
  const supabase = await createSupabaseServerClient();

  const { data: creditId, error } = await supabase.rpc('create_credit', {
    ...toCreditRpcParams(data),
    p_historical_paid_installments: data.historicalPaidInstallments,
    p_historical_paid_on: data.historicalPaidOn || null,
    p_request_id: data.requestId,
  });

  if (error) {
    return actionError(toUserMessage(error));
  }

  refreshCurrentRoute();

  if (!creditId) {
    return actionError(
      'No pudimos confirmar el crédito creado. Revisa tus créditos antes de intentarlo nuevamente.',
    );
  }

  redirect(`/credits/${creditId}`);
}

export async function updateCreditAction(
  input: unknown,
): Promise<ActionState & { reason?: 'conflict' | 'uncertain' }> {
  const parsed = updateCreditSchema.safeParse(input);

  if (!parsed.success) {
    return actionError('Revisa los datos.', fieldErrorsFrom(parsed.error));
  }

  const data = parsed.data;
  const supabase = await createSupabaseServerClient();

  const { error, status } = await supabase.rpc('update_credit', {
    p_credit_id: data.id,
    ...toCreditRpcParams(data),
    p_expected_revision: data.expectedRevision,
  });

  if (error) {
    if (status === 0 || status === 408 || status >= 500) {
      return {
        ...actionError(
          'No pudimos confirmar los cambios. Consulta el crédito antes de volver a editarlo.',
        ),
        reason: 'uncertain',
      };
    }
    if (error.message === 'CREDIT_EDIT_CONFLICT') {
      return { ...actionError(toUserMessage(error)), reason: 'conflict' };
    }
    return actionError(toUserMessage(error));
  }

  refreshCurrentRoute();

  redirect(`/credits/${data.id}`);
}

export async function deleteCreditAction(
  input: unknown,
): Promise<ActionState & { reason?: 'conflict' | 'uncertain' }> {
  const parsed = deleteCreditSchema.safeParse(input);

  if (!parsed.success) {
    return actionError('El crédito no es válido.');
  }

  const supabase = await createSupabaseServerClient();

  const { error, status } = await supabase.rpc('delete_credit', {
    p_credit_id: parsed.data.id,
    p_expected_revision: parsed.data.expectedRevision,
  });

  if (error) {
    if (status === 0 || status === 408 || status >= 500) {
      return {
        ...actionError(
          'No pudimos confirmar la eliminación. Consulta el crédito antes de volver a intentarlo.',
        ),
        reason: 'uncertain',
      };
    }
    if (error.message === 'CREDIT_DELETE_CONFLICT') {
      return { ...actionError(toUserMessage(error)), reason: 'conflict' };
    }
    return actionError(toUserMessage(error));
  }

  refreshCurrentRoute();

  redirect('/obligations?view=credits');
}

export async function payInstallmentAction(
  input: unknown,
): Promise<ActionState> {
  const parsed = payInstallmentSchema.safeParse(input);

  if (!parsed.success) {
    return actionError(
      'Datos de pago no válidos.',
      fieldErrorsFrom(parsed.error),
    );
  }

  const data = parsed.data;
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.rpc('pay_installment', {
    p_installment_id: data.installmentId,
    p_idempotency_key: data.idempotencyKey,
  });

  if (error) {
    return actionError(toUserMessage(error));
  }

  refreshCurrentRoute();

  return actionSuccess('Pago registrado. Tu historial ya está actualizado.');
}

export async function settleCreditAction(input: unknown): Promise<ActionState> {
  const parsed = settleCreditSchema.safeParse(input);

  if (!parsed.success) {
    return actionError(
      'Datos de liquidación no válidos.',
      fieldErrorsFrom(parsed.error),
    );
  }

  const data = parsed.data;
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.rpc('settle_credit', {
    p_credit_id: data.creditId,
    p_idempotency_key: data.idempotencyKey,
    p_amount: data.amount,
    p_expected_principal: data.principalRemaining,
    p_expected_contractual: data.contractualRemaining,
  });

  if (error) {
    return actionError(toUserMessage(error));
  }

  refreshCurrentRoute();

  return actionSuccess(
    'Crédito liquidado. El importe pagado quedó registrado.',
  );
}
