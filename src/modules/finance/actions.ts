"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { type ActionState, actionError, actionSuccess, fieldErrorsFrom } from "@/lib/action-state";
import { toUserMessage } from "@/lib/errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  accountSchema,
  creditSchema,
  incomeSchema,
  payAccountSchema,
  payInstallmentSchema,
  rescheduleSchema,
  settleCreditSchema,
  updateAccountSchema,
  updateCreditSchema,
  updateIncomeSchema,
} from "./schema";

function refreshFinancialViews() {
  revalidatePath("/", "layout");
}

export async function createCreditAction(input: unknown): Promise<ActionState> {
  const parsed = creditSchema.safeParse(input);
  if (!parsed.success) return actionError("Revisa los datos.", fieldErrorsFrom(parsed.error));
  const data = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { data: creditId, error } = await supabase.rpc("create_credit", {
    p_title: data.title,
    p_creditor_name: data.creditorName,
    p_description: data.description,
    p_category_id: data.categoryId || null,
    p_principal: data.principal,
    p_interest_rate: data.interestRate,
    p_rate_type: data.rateType,
    p_installment_count: data.installmentCount,
    p_start_date: data.startDate,
    p_first_due_date: data.firstDueDate,
    p_historical_paid_installments: data.historicalPaidInstallments,
    p_historical_paid_on: data.historicalPaidOn || null,
    p_request_id: data.requestId,
  });
  if (error) return actionError(toUserMessage(error));
  refreshFinancialViews();
  redirect(`/credits/${creditId}`);
}

export async function updateCreditAction(input: unknown): Promise<ActionState> {
  const parsed = updateCreditSchema.safeParse(input);
  if (!parsed.success) return actionError("Revisa los datos.", fieldErrorsFrom(parsed.error));
  const { id, ...data } = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("update_credit", {
    p_credit_id: id,
    p_title: data.title,
    p_creditor_name: data.creditorName,
    p_description: data.description,
    p_category_id: data.categoryId || null,
    p_principal: data.principal,
    p_interest_rate: data.interestRate,
    p_rate_type: data.rateType,
    p_installment_count: data.installmentCount,
    p_start_date: data.startDate,
    p_first_due_date: data.firstDueDate,
  });
  if (error) return actionError(toUserMessage(error));
  refreshFinancialViews();
  redirect(`/credits/${id}`);
}

export async function deleteCreditAction(creditId: string): Promise<ActionState> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("delete_credit", { p_credit_id: creditId });
  if (error) return actionError(toUserMessage(error));
  refreshFinancialViews();
  redirect("/obligations");
}

export async function payInstallmentAction(input: unknown): Promise<ActionState> {
  const parsed = payInstallmentSchema.safeParse(input);
  if (!parsed.success) return actionError("Datos de pago no válidos.");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("pay_installment", {
    p_installment_id: parsed.data.installmentId,
    p_idempotency_key: parsed.data.idempotencyKey,
  });
  if (error) return actionError(toUserMessage(error));
  refreshFinancialViews();
  return actionSuccess("Pago registrado. Tu historial ya está actualizado.");
}

export async function settleCreditAction(input: unknown): Promise<ActionState> {
  const parsed = settleCreditSchema.safeParse(input);
  if (!parsed.success) return actionError("Datos de liquidación no válidos.");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("settle_credit", {
    p_credit_id: parsed.data.creditId,
    p_idempotency_key: parsed.data.idempotencyKey,
    p_amount: parsed.data.amount,
    p_expected_principal: parsed.data.principalRemaining,
    p_expected_contractual: parsed.data.contractualRemaining,
  });
  if (error) return actionError(toUserMessage(error));
  refreshFinancialViews();
  return actionSuccess("Crédito liquidado. El importe pagado quedó registrado.");
}

export async function createAccountAction(input: unknown): Promise<ActionState> {
  const parsed = accountSchema.safeParse(input);
  if (!parsed.success) return actionError("Revisa los datos.", fieldErrorsFrom(parsed.error));
  const data = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { data: accountId, error } = await supabase.rpc("create_simple_account", {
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
  });
  if (error) return actionError(toUserMessage(error));
  refreshFinancialViews();
  redirect(`/accounts/${accountId}`);
}

export async function updateAccountAction(input: unknown): Promise<ActionState> {
  const parsed = updateAccountSchema.safeParse(input);
  if (!parsed.success) return actionError("Revisa los datos.", fieldErrorsFrom(parsed.error));
  const { id, ...data } = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("update_simple_account", {
    p_account_id: id,
    p_title: data.title,
    p_description: data.description,
    p_counterparty_name: data.counterpartyName,
    p_category_id: data.categoryId || null,
    p_type: data.type,
    p_amount: data.amount,
    p_due_date: data.dueDate,
  });
  if (error) return actionError(toUserMessage(error));
  refreshFinancialViews();
  redirect(`/accounts/${id}`);
}

export async function deleteAccountAction(accountId: string): Promise<ActionState> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("delete_simple_account", { p_account_id: accountId });
  if (error) return actionError(toUserMessage(error));
  refreshFinancialViews();
  redirect("/obligations");
}

export async function payAccountAction(input: unknown): Promise<ActionState> {
  const parsed = payAccountSchema.safeParse(input);
  if (!parsed.success)
    return actionError("Revisa el monto del pago.", fieldErrorsFrom(parsed.error));
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("pay_simple_account", {
    p_account_id: parsed.data.accountId,
    p_amount: parsed.data.amount,
    p_idempotency_key: parsed.data.idempotencyKey,
  });
  if (error) return actionError(toUserMessage(error));
  refreshFinancialViews();
  return actionSuccess("Pago registrado correctamente.");
}

export async function rescheduleAccountAction(input: unknown): Promise<ActionState> {
  const parsed = rescheduleSchema.safeParse(input);
  if (!parsed.success) return actionError("Revisa la nueva fecha.", fieldErrorsFrom(parsed.error));
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("reschedule_simple_account", {
    p_account_id: parsed.data.accountId,
    p_new_due_date: parsed.data.newDueDate,
    p_reason: parsed.data.reason,
    p_request_id: parsed.data.requestId,
  });
  if (error) return actionError(toUserMessage(error));
  refreshFinancialViews();
  return actionSuccess("Cuenta reprogramada. La fecha anterior queda en el historial.");
}

export async function createIncomeAction(input: unknown): Promise<ActionState> {
  const parsed = incomeSchema.safeParse(input);
  if (!parsed.success) return actionError("Revisa los datos.", fieldErrorsFrom(parsed.error));
  const data = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("create_income", {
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
  if (error) return actionError(toUserMessage(error));
  refreshFinancialViews();
  redirect("/incomes");
}

export async function updateIncomeAction(input: unknown): Promise<ActionState> {
  const parsed = updateIncomeSchema.safeParse(input);
  if (!parsed.success) return actionError("Revisa los datos.", fieldErrorsFrom(parsed.error));
  const { id, ...data } = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("update_income", {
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
  if (error) return actionError(toUserMessage(error));
  refreshFinancialViews();
  redirect("/incomes");
}

export async function deleteIncomeAction(
  incomeId: string,
  confirmReceived: boolean,
): Promise<ActionState> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("delete_income", {
    p_income_id: incomeId,
    p_confirm_received: confirmReceived,
  });
  if (error) return actionError(toUserMessage(error));
  refreshFinancialViews();
  return actionSuccess("Ingreso eliminado.");
}

export async function endIncomeRecurrenceAction(incomeId: string): Promise<ActionState> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("end_income_recurrence", { p_income_id: incomeId });
  if (error) return actionError(toUserMessage(error));
  refreshFinancialViews();
  return actionSuccess("Recurrencia terminada.");
}

export async function receiveIncomeAction(incomeId: string): Promise<ActionState> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("receive_income", { p_income_id: incomeId });
  if (error) return actionError(toUserMessage(error));
  refreshFinancialViews();
  return actionSuccess("Ingreso marcado como recibido.");
}
