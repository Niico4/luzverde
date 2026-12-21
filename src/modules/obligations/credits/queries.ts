import 'server-only';

import { cache } from 'react';
import { z } from 'zod';

import { compareISODate } from '@/lib/dates';
import { readResult } from '@/lib/supabase/read-result';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import {
  getCategoryOptions,
  loadCategories,
} from '@/modules/categories/queries';
import { withCategory } from '@/modules/categories/with-category';
import {
  creditRowSchema,
  installmentRowSchema,
  moneyText,
  paymentRowSchema,
} from '@/modules/finance/read-contracts';
import type { PaymentRow } from '@/modules/finance/types';
import { aggregateMoneyText } from '@/modules/finance/validation';

const settlementQuoteSchema = z.object({
  principal_remaining: moneyText.nullable(),
  contractual_remaining: aggregateMoneyText,
});

const recordedAtPattern =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?(Z|[+-]\d{2}:\d{2})$/;

function parseRecordedAt(value: string) {
  const match = recordedAtPattern.exec(value);
  if (!match) throw new Error('Instante de registro inválido.');

  const instant = new Date(0);
  instant.setUTCFullYear(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
  );
  instant.setUTCHours(Number(match[4]), Number(match[5]), Number(match[6]), 0);

  const fraction = (match[7] ?? '').replace(/0+$/, '');
  const zone = match[8];
  if (!zone) throw new Error('Instante de registro inválido.');

  const offsetSeconds =
    zone === 'Z'
      ? 0
      : (zone.startsWith('-') ? -1 : 1) *
        (Number(zone.slice(1, 3)) * 3600 + Number(zone.slice(4, 6)) * 60);

  return {
    epochSeconds: instant.getTime() / 1000 - offsetSeconds,
    fraction,
  };
}

function compareRecordedAt(a: string, b: string) {
  const left = parseRecordedAt(a);
  const right = parseRecordedAt(b);
  if (left.epochSeconds !== right.epochSeconds) {
    return left.epochSeconds < right.epochSeconds ? -1 : 1;
  }

  const length = Math.max(left.fraction.length, right.fraction.length);
  const leftFraction = left.fraction.padEnd(length, '0');
  const rightFraction = right.fraction.padEnd(length, '0');
  return leftFraction < rightFraction
    ? -1
    : leftFraction > rightFraction
      ? 1
      : 0;
}

/**
 * Los pagos de cuotas y las liquidaciones comparten business_date (fecha
 * calendario YYYY-MM-DD en America/Bogota) y recorded_at (timestamptz). Las
 * fechas de negocio se comparan tal cual con compareISODate; recorded_at se
 * normaliza a segundos UTC conservando la fracción de segundo para no perder
 * precisión.
 */
export function compareCreditPayments(
  a: Pick<PaymentRow, 'id' | 'business_date' | 'recorded_at'>,
  b: Pick<PaymentRow, 'id' | 'business_date' | 'recorded_at'>,
) {
  const byBusinessDate = compareISODate(a.business_date, b.business_date);
  if (byBusinessDate !== 0) return -byBusinessDate;

  const byRecordedAt = compareRecordedAt(a.recorded_at, b.recorded_at);
  if (byRecordedAt !== 0) return -byRecordedAt;

  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
}

export const getCreditDetail = cache(async (creditId: string) => {
  if (!creditRowSchema.shape.id.safeParse(creditId).success) return null;

  const supabase = await createSupabaseServerClient();

  const [categories, creditResult, installmentsResult, quoteResult] =
    await Promise.all([
      loadCategories(supabase),

      supabase
        .from('credits_decimal')
        .select('*')
        .eq('id', creditId)
        .maybeSingle(),

      supabase
        .from('installments_decimal')
        .select('*')
        .eq('credit_id', creditId)
        .order('installment_number', { ascending: true }),

      supabase
        .rpc('get_credit_settlement_quote', {
          p_credit_id: creditId,
        })
        .single(),
    ]);

  const creditRow = creditRowSchema
    .nullable()
    .parse(readResult(creditResult, 'cargar el crédito'));

  const installments = installmentRowSchema
    .array()
    .parse(readResult(installmentsResult, 'cargar las cuotas'));

  const settlementQuote = settlementQuoteSchema.parse(
    readResult(quoteResult, 'calcular la liquidación'),
  );

  if (!creditRow) return null;

  const [installmentPayments, settlementPayments] = await Promise.all([
    installments.length > 0
      ? supabase
          .from('payments_decimal')
          .select('*,installments!inner()')
          .eq('installments.credit_id', creditId)
          .order('business_date', { ascending: false })
      : Promise.resolve({ data: [], error: null }),

    supabase
      .from('payments_decimal')
      .select('*')
      .eq('credit_id', creditId)
      .order('business_date', { ascending: false }),
  ]);

  const allPayments = [
    ...paymentRowSchema
      .array()
      .parse(readResult(installmentPayments, 'cargar los pagos de cuotas')),

    ...paymentRowSchema
      .array()
      .parse(readResult(settlementPayments, 'cargar los pagos de liquidación')),
  ].sort(compareCreditPayments);

  return {
    credit: withCategory(creditRow, categories),
    settlementQuote,
    installments,
    payments: allPayments.map((payment) => ({
      ...payment,
      account_type: null,
      account_title: null,
      credit_title: creditRow.title,
    })),
  };
});

export async function getCreditForEdit(creditId: string) {
  if (!creditRowSchema.shape.id.safeParse(creditId).success) return null;

  const supabase = await createSupabaseServerClient();

  const creditResult = await supabase
    .from('credits_decimal')
    .select('*')
    .eq('id', creditId)
    .maybeSingle();

  const creditRow = creditRowSchema
    .nullable()
    .parse(readResult(creditResult, 'cargar el crédito'));

  if (!creditRow) return null;

  const [installmentPayments, settlementPayments, paidInstallments] =
    await Promise.all([
      supabase
        .from('payments_decimal')
        .select('id,installments!inner()')
        .eq('installments.credit_id', creditId)
        .limit(1)
        .maybeSingle(),

      supabase
        .from('payments_decimal')
        .select('id')
        .eq('credit_id', creditId)
        .limit(1)
        .maybeSingle(),

      supabase
        .from('installments_decimal')
        .select('id')
        .eq('credit_id', creditId)
        .in('state', ['paid', 'paid_late'])
        .limit(1)
        .maybeSingle(),
    ]);

  const hasInstallmentPayments =
    readResult(installmentPayments, 'comprobar los pagos de cuotas') !== null;
  const hasSettlementPayments =
    readResult(settlementPayments, 'comprobar los pagos de liquidación') !==
    null;
  const hasPaidInstallments =
    readResult(paidInstallments, 'comprobar las cuotas pagadas') !== null;
  const hasPayments =
    hasInstallmentPayments || hasSettlementPayments || hasPaidInstallments;

  const canEdit = creditRow.state === 'active' && !hasPayments;

  const categoryOptions = canEdit
    ? await getCategoryOptions('CREDIT', creditRow.category_id)
    : [];

  return {
    credit: {
      ...creditRow,
      category:
        categoryOptions.find(({ id }) => id === creditRow.category_id) ?? null,
    },
    canEdit,
    categoryOptions,
  };
}

export type CreditDetail = NonNullable<
  Awaited<ReturnType<typeof getCreditDetail>>
>;
