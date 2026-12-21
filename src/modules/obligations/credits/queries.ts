import 'server-only';

import { z } from 'zod';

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

const settlementQuoteSchema = z.object({
  principal_remaining: moneyText.nullable(),
  contractual_remaining: moneyText,
});

export async function getCreditDetail(creditId: string) {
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

  const [installmentPayments, settlementPayments, categoryOptions] =
    await Promise.all([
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

      getCategoryOptions('CREDIT', creditRow.category_id),
    ]);

  const allPayments = [
    ...paymentRowSchema
      .array()
      .parse(readResult(installmentPayments, 'cargar los pagos de cuotas')),

    ...paymentRowSchema
      .array()
      .parse(readResult(settlementPayments, 'cargar los pagos de liquidación')),
  ].sort((a, b) => (a.business_date < b.business_date ? 1 : -1));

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
    categoryOptions,
  };
}

export type CreditDetail = NonNullable<
  Awaited<ReturnType<typeof getCreditDetail>>
>;
